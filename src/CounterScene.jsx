import {RoadTrip} from './CampusArt';
import {Wave} from './KonnektArt';
import {displayText} from './displayText';
import Icon from './Icon';
import React, {useEffect, useRef, useState} from 'react';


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
      engine.current = makeCounter(canvas.current, actions.current, next => {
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

  const swipe = useRef(null);
  const number = n => String(n).padStart(2,'0');

  const mapToggle=<button type="button" className="mapToggle" onClick={toggle3D} aria-busy={want3D && !ready} disabled={want3D && !ready && !failed}>
    {failed ? 'Retry 3D' : in3D ? 'Show ticket' : want3D ? 'Loading map…' : 'Explore in 3D'}
  </button>;

  return <section className="tripBoard" aria-labelledby="scene-title">
    <div className="tripIntro">
      <div className="kCampus"><Icon name="spark"/>{current.kind?'Up next':'Private groups'}<Icon name="spark"/></div>
      <h1 id="scene-title">Outings</h1>
      <div className="tripSelection" aria-live="polite">
        <small>{displayText(current.meta) || ['Make a plan with friends.', 'Already have an invite?', 'Catch up on your plans.'][selected]}</small>
        <button type="button" className="tripAction" onClick={current.open}>{displayText(current.title)} <span aria-hidden="true"><Icon/></span></button>
      </div>
      <div className="tripControlRow">
        {items.length>1 && <div className="ticketCounter">
          <button type="button" aria-label="Previous ticket" onClick={()=>select(selected-1)}><Icon name="left"/></button>
          <span>{number(selected+1)} / {number(items.length)}</span>
          <button type="button" aria-label="Next ticket" onClick={()=>select(selected+1)}><Icon name="right"/></button>
        </div>}
        {mapToggle}
      </div>
      {failed && <small role="status">3D unavailable. You can still browse outings here.</small>}
    </div>
    <div className="tripMap" data-three={in3D} data-stops={items.length}>
      <div className="counterViewport tripViewport" role="group" aria-label={in3D?'Outings map':'Outing tickets'} tabIndex={0}
        onPointerDown={event=>{
          if(!in3D && event.isPrimary && event.button===0){
            swipe.current=event.clientX;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={()=>swipe.current=null}
        onPointerUp={event=>{
          if(in3D || swipe.current===null || !event.isPrimary)return;
          const dx=event.clientX-swipe.current;
          swipe.current=null;
          if(Math.abs(dx)>40)select(selected+(dx<0?1:-1));
        }} onKeyDown={event => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          select(selected + (event.key === 'ArrowRight' ? 1 : -1));
        } else if (event.key === 'Enter') {
          event.preventDefault();
          current.open();
        }
      }}>
        {!in3D && <RoadTrip stop={selected}/>}
        {want3D && !failed && <canvas ref={canvas} key={signature} aria-hidden="true"
          style={{visibility:in3D?'visible':'hidden'}}
          onWebGLContextLost={() => {setReady(false);setFailed(true);setWant3D(false);}}/>}
      </div>
      {in3D && <div className="tripMapTools">
        <button type="button" aria-pressed={plan} onClick={() => {
          engine.current?.setPlan(!plan);
          setPlan(!plan);
        }}>Top-down view</button>
      </div>}
    </div>
    <Wave/>
  </section>;
}
