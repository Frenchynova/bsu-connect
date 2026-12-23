import {displayText} from './displayText';
import Icon from './Icon';
import React, {useEffect, useRef, useState} from 'react';

const prints = ['outing.webp','studio.webp','market.jpg'];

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
  const photo = prints[selected % prints.length];

  return <section className="tripBoard" aria-labelledby="scene-title">
    <div className="tripIntro">
      <div className="ticketTop"><span>Konnekt / RAK</span><span>{current.kind?'Up next':'Private groups'}</span></div>
      <h1 id="scene-title">Outings</h1>
      <div className="tripSelection" aria-live="polite">
        <small>{displayText(current.meta) || ['Make a plan with friends.', 'Already have an invite?', 'Catch up on your plans.'][selected]}</small>
        <button type="button" className="tripAction" onClick={current.open}>{displayText(current.title)} <span aria-hidden="true"><Icon/></span></button>
      </div>
      <div className="ticketCounter">
        {items.length>1 && <button type="button" aria-label="Previous ticket" onClick={()=>select(selected-1)}><Icon name="left"/></button>}
        <span>{number(selected+1)} / {number(items.length)}</span>
        {items.length>1 && <button type="button" aria-label="Next ticket" onClick={()=>select(selected+1)}><Icon name="right"/></button>}
      </div>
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
        {!in3D && <div className="ticketPhoto" key={photo} aria-hidden="true">
          <img src={'/images/'+photo} alt="" draggable={false}/>
          <svg viewBox="0 0 190 85" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <path d="M8 65Q32 77 63 41T90 59Q94 84 119 27Q136 -8 135 26Q135 74 176 23L158 30M176 23L171 44"/>
          </svg>
        </div>}
        {want3D && !failed && <canvas ref={canvas} key={signature} aria-hidden="true"
          style={{visibility:in3D?'visible':'hidden'}}
          onWebGLContextLost={() => {setReady(false);setFailed(true);setWant3D(false);}}/>}
      </div>
      <div className="tripMapTools">
        {in3D && <button type="button" aria-pressed={plan} onClick={() => {
          engine.current?.setPlan(!plan);
          setPlan(!plan);
        }}>Top-down view</button>}
        <button type="button" onClick={toggle3D} disabled={want3D && !ready && !failed}>
          {failed ? 'Retry 3D' : in3D ? 'Show ticket' : want3D ? 'Loading map…' : 'Explore in 3D'}
        </button>
      </div>
      {failed && <p className="tripMapNote" role="status">3D unavailable.</p>}
    </div>
    <div className="ticketStub" aria-hidden="true">
      <span>RAK</span><i/><span>NO. {number(selected+1)}</span>
    </div>
  </section>;
}
