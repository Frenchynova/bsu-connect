import React, {useEffect, useRef, useState} from 'react';
import EditionGallery, {EditionSheets} from './EditionGallery';

export default function CounterScene({items, outing=false, initialIndex=0, children}) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const engine = useRef(null);
  const callbacks = useRef(items);
  const current = useRef(initialIndex);
  const gesture = useRef(null);
  callbacks.current = items;

  const [index, setIndex] = useState(initialIndex);
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState(false);
  const [want3D,setWant3D]=useState(()=>outing && !matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData);
  const [failed,setFailed]=useState(false);
  const [motion, setMotion] = useState(false);
  const signature = JSON.stringify(items.map(({id,title,meta,photo}) => [id,title,meta,photo]));
  useEffect(() => {
    let dead = false;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const motionEnabled = () => !preference.matches && document.documentElement.dataset.motion !== 'off';
    function syncMotion() {
      const enabled = motionEnabled();
      setMotion(enabled);
      engine.current?.setMotion?.(enabled);
    }
    function followScroll() {
      const bounds = stage.current.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -bounds.top / bounds.height));
      engine.current?.setScroll?.(motionEnabled() ? progress : 0);
    }
    setReady(false);
    setFailed(false);
    setPlan(false);
    syncMotion();
    if(!want3D){
      preference.addEventListener('change',syncMotion);
      window.addEventListener('bsu-motion-change',syncMotion);
      return ()=>{
        preference.removeEventListener('change',syncMotion);
        window.removeEventListener('bsu-motion-change',syncMotion);
      };
    }
    window.addEventListener('bsu-motion-change', syncMotion);
    preference.addEventListener('change', syncMotion);
    window.addEventListener('scroll', followScroll, {passive:true});
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      observer.disconnect();
      import('/campus-counter.js').then(({makeCounter}) => {
        if (dead) return;
        engine.current = makeCounter(canvas.current, callbacks.current, outing, next => {
          current.current = next;
          setIndex(next);
        }, next => callbacks.current[next]?.open());
        engine.current.select(Math.min(current.current,callbacks.current.length-1));
        syncMotion();
        followScroll();
        setReady(true);
      }).catch(() => { if (!dead) {setReady(false);setFailed(true);} });
    });
    observer.observe(stage.current);
    return () => {
      dead = true;
      observer.disconnect();
      window.removeEventListener('bsu-motion-change', syncMotion);
      window.removeEventListener('scroll', followScroll);
      preference.removeEventListener('change', syncMotion);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [signature, outing, want3D]);

  function select(index) {
    const next = (index + items.length) % items.length;
    if (ready && engine.current) engine.current.select(next);
    else {
      current.current = next;
      setIndex(next);
    }
  }

  const item = items[index] || items[0];
  const viewport = <div className="counterViewport" tabIndex={0} role="group" aria-label={outing?'Interactive outings atlas':'Interactive department gallery'}
        onKeyDown={event => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            select(current.current + (event.key === 'ArrowRight' ? 1 : -1));
          } else if (event.key === 'Enter') {
            event.preventDefault();
            item.open();
          }
        }}>
        {want3D && <canvas key={signature} ref={canvas} aria-hidden="true" onWebGLContextLost={() => {setReady(false);setFailed(true);}} style={{visibility:ready?'visible':'hidden'}}/>}
        {!ready && (outing ? <div className="paperDeck" onPointerDown={event => {
          gesture.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }} onPointerCancel={() => { gesture.current = null; }} onPointerUp={event => {
          if (gesture.current === null) return;
          const distance = event.clientX - gesture.current;
          gesture.current = null;
          if (Math.abs(distance) > 24) select(index + (distance < 0 ? 1 : -1));
          else item.open();
        }}>
          <div className="deckRing" style={{transform:'rotateY('+(-index*360/items.length)+'deg)'}}>
            {items.map((entry, i) => <div aria-hidden="true" className="deckCard" key={entry.id}
              style={{transform:'rotateY('+(i*360/items.length)+'deg) translateZ(var(--depth))'}}>
              {entry.photo?<img src={entry.photo} alt="" className="deckPhoto"/>:<i className="archMark"/>}
              <strong>{entry.title}</strong><small>{entry.meta}</small>
            </div>)}
          </div>
        </div> : <EditionSheets items={items} index={index} motion={motion} step={offset => select(current.current + offset)}/>)}
      </div>;

  if (!outing) return <EditionGallery items={items} index={index} select={select} stage={stage} viewport={viewport}
    want3D={want3D} failed={failed} toggle3D={() => setWant3D(value => !value)}>{children}</EditionGallery>;

  return <section className="counterScene immersiveScene mapScene" ref={stage} aria-labelledby="scene-title">
    <div className="sceneArchitecture" aria-hidden="true"><i/><i/><i/></div>
    <div className="counterCopy">
      <h1 id="scene-title">Group <em>outings.</em></h1>
      <p>Private plans for getting together.</p>
    </div>

    <div className="counterExhibit">
      {viewport}

      <div className="stageConsole">
        <div className="sceneSelector" role="group" aria-label="Map stops">
          {items.map((entry,i) => <button key={entry.id} type="button" aria-pressed={index===i} onClick={() => select(i)}>
            {entry.photo && <img src={entry.photo} alt="" width="30" height="36"/>}
            <span className="stopNumber">{i+1}</span>
            <span>{entry.title}</span>
          </button>)}
        </div>
        <div className="counterRail">
          <div className="counterCaption" aria-live="polite"><small>{item.meta}</small><button type="button" onClick={() => item.open()}>{item.title} <span aria-hidden="true">↗</span></button></div>
          <div className="counterControls"><button type="button" onClick={() => select(index-1)} aria-label="Previous exhibit">←</button><button type="button" onClick={() => select(index+1)} aria-label="Next exhibit">→</button></div>
        </div>
      </div>

      {!want3D && <div className="sceneTools"><button type="button" onClick={()=>setWant3D(true)}>Explore in 3D</button></div>}
      {failed && <p className="sceneFallbackNote" role="status">3D is unavailable here. You can still explore using the buttons above.</p>}
      {ready && <div className="sceneTools" role="group" aria-label="Atlas camera">
          <button type="button" aria-label="Rotate atlas left" onClick={() => engine.current?.rotate(-1)}>↶</button>
          <button type="button" aria-label="Rotate atlas right" onClick={() => engine.current?.rotate(1)}>↷</button>
          <button type="button" aria-pressed={plan} onClick={() => { engine.current?.setPlan(!plan);setPlan(!plan); }}>Top-down view</button>
        {motion && <button type="button" onClick={() => engine.current?.replay?.()}>Replay entrance</button>}
      </div>}
    </div>
    <div className="counterActions">{children}<a href="#my-groups">My groups ↓</a></div>
  </section>;
}
