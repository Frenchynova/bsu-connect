import React, {useEffect, useRef, useState} from 'react';

const pins = [
  {x:20,y:72},
  {x:52,y:47},
  {x:80,y:25},
];

export default function CounterScene({items}) {
  const canvas = useRef(null);
  const engine = useRef(null);
  const actions = useRef(items);
  const choice = useRef(0);
  actions.current = items;

  const [index, setIndex] = useState(0);
  const [want3D, setWant3D] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState(false);
  const signature = JSON.stringify(items.map(({id,title,meta}) => [id,title,meta]));

  useEffect(() => {
    if (!want3D) return;
    let active = true;
    setReady(false);
    setPlan(false);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => engine.current?.setMotion(!reduced.matches && document.documentElement.dataset.motion !== 'off');
    import('/campus-counter.js').then(({makeCounter}) => {
      if (!active) return;
      engine.current = makeCounter(canvas.current, actions.current, true, next => {
        choice.current = next;
        setIndex(next);
      }, next => actions.current[next]?.open());
      engine.current.select(Math.min(choice.current, actions.current.length - 1));
      syncMotion();
      setReady(true);
    }).catch(() => {
      if (active) {
        setReady(false);
        setFailed(true);
        setWant3D(false);
      }
    });
    reduced.addEventListener('change', syncMotion);
    window.addEventListener('bsu-motion-change', syncMotion);
    return () => {
      active = false;
      reduced.removeEventListener('change', syncMotion);
      window.removeEventListener('bsu-motion-change', syncMotion);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [signature, want3D]);

  const selected = Math.min(index, items.length - 1);
  const current = items[selected];
  const in3D = want3D && ready && !failed;

  function select(next) {
    const target = (next + items.length) % items.length;
    choice.current = target;
    setIndex(target);
    engine.current?.select(target);
  }

  function toggle3D() {
    setReady(false);
    setFailed(false);
    setPlan(false);
    setWant3D(!want3D);
  }

  return <section className="tripBoard" aria-labelledby="scene-title">
    <div className="tripIntro">
      <h1 id="scene-title">Outings<span aria-hidden="true">.</span></h1>
      <p>Make plans with your people.</p>
      <div className="tripSelection" aria-live="polite">
        {current.meta && <small>{current.meta}</small>}
        <button type="button" className="tripAction" onClick={current.open}>{current.title} <span aria-hidden="true">↗</span></button>
      </div>
    </div>
    <div className="tripMap" data-three={in3D} data-stops={items.length}>
      <div className="counterViewport tripViewport" role="group" aria-label="Outings map" tabIndex={0} onKeyDown={event => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          select(selected + (event.key === 'ArrowRight' ? 1 : -1));
        } else if (event.key === 'Enter') {
          event.preventDefault();
          current.open();
        }
      }}>
        <div className="tripPlan" aria-hidden="true">
          <div className="tripBlocks"><i/><i/><i/><i/><i/></div>
          <div className="tripRoute"><i/><i/></div>
          <div className="tripCompass">N<span>↑</span></div>
        </div>
        {want3D && !failed && <canvas ref={canvas} key={signature} aria-hidden="true"
          style={{visibility:in3D?'visible':'hidden'}}
          onWebGLContextLost={() => {setReady(false);setFailed(true);setWant3D(false);}}/>}
      </div>
      <div className="tripStops" role="group" aria-label="Map stops">
        {items.map((entry, i) => <button key={entry.id} type="button" className="tripPin" aria-pressed={selected===i}
          aria-label={entry.title} onClick={() => select(i)} style={{'--pin-x':pins[i].x+'%','--pin-y':pins[i].y+'%'}}>
          <span className="tripPinDot" aria-hidden="true"><i/></span>
          <span className="tripPinLabel">{entry.pin || entry.title}</span>
        </button>)}
      </div>
      <div className="tripMapTools">
        {in3D && <button type="button" aria-pressed={plan} onClick={() => {
          engine.current?.setPlan(!plan);
          setPlan(!plan);
        }}>Top-down view</button>}
        <button type="button" onClick={toggle3D} disabled={want3D && !ready && !failed}>
          {failed ? 'Retry 3D' : in3D ? '2D map' : want3D ? 'Loading map…' : 'Explore in 3D'}
        </button>
      </div>
      {failed && <p className="tripMapNote" role="status">Showing the 2D map.</p>}
    </div>
  </section>;
}
