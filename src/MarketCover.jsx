import Icon from './Icon';
import React,{useEffect,useRef,useState} from 'react';
import {mountClip} from './gallery3d';

const departments=[
  ['Fashion','atelier-rail.webp','Clothing on a brass rail'],
  ['Art & design','elephant-study.webp','Elephants on a painted hillside'],
  ['Food','pastry-case.webp','Chocolate-topped croissants']
];
const indexOf=name=>Math.max(0,departments.findIndex(([label])=>label===name));

function Paperclip({stage}){
  const canvas=useRef(null);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const el=stage.current,node=canvas.current;
    let clip,frame,enabled,visible=true,x=0,y=0;
    const render=()=>{
      frame=0;
      if(!enabled || !visible)return;
      const progress=Math.min(1,Math.max(0,-el.getBoundingClientRect().top/el.offsetHeight+.16));
      el.style.setProperty('--fan',progress);
      el.style.setProperty('--tilt-x',x);
      el.style.setProperty('--tilt-y',y);
      clip?.render(x*.45+progress*.95,y*.34);
    };
    const schedule=()=>{if(!frame && visible && enabled)frame=requestAnimationFrame(render);};
    const point=e=>{
      if(!enabled || e.pointerType==='touch')return;
      const box=el.getBoundingClientRect();
      x=(e.clientX-box.left)/box.width-.5;
      y=(e.clientY-box.top)/box.height-.5;
      schedule();
    };
    const reset=()=>{x=0;y=0;schedule();};
    const lost=()=>{node.hidden=true;};
    function sync(){
      enabled=!media.matches && document.documentElement.dataset.motion!=='off';
      if(enabled && !clip && !navigator.connection?.saveData){
        try{clip=mountClip(node);}catch{/* The printed clip remains on the photo. */}
      }
      node.hidden=!enabled || !clip;
      if(!enabled)for(const prop of ['--tilt-x','--tilt-y','--fan'])el.style.removeProperty(prop);
      else schedule();
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();});
    observer.observe(el);
    el.addEventListener('pointermove',point);
    el.addEventListener('pointerleave',reset);
    node.addEventListener('webglcontextlost',lost);
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('bsu-motion-change',sync);
    media.addEventListener('change',sync);
    sync();
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove',point);
      el.removeEventListener('pointerleave',reset);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('bsu-motion-change',sync);
      media.removeEventListener('change',sync);
      node.removeEventListener('webglcontextlost',lost);
      clip?.dispose();
    };
  },[]);
  return <div className="wireClip" aria-hidden="true">
    <canvas ref={canvas} width="320" height="530" hidden/>
    <svg viewBox="0 0 160 265" fill="none">
      <defs><linearGradient id="metal" x2=".94" y2=".24" spreadMethod="repeat">
        <stop stopColor="#464649"/><stop offset=".4" stopColor="#f4f4ef"/><stop offset=".6" stopColor="#767478"/><stop offset="1" stopColor="#e0e1e2"/>
      </linearGradient>
      <path id="wire" d="M28 177V68a46 46 0 0 1 92 0v125a38 38 0 0 1-76 0V76a30 30 0 0 1 60 0v93"/></defs>
      <use href="#wire" stroke="#333430" strokeWidth="13"/><use href="#wire" stroke="url(#metal)" strokeWidth="10"/>
      <use href="#wire" stroke="white" opacity=".66" strokeWidth="2" transform="translate(2 -2)"/>
    </svg>
  </div>;
}

export default function MarketCover({category,browse,onSceneReady,soundCue}){
  const [index,setIndex]=useState(indexOf(category)),stage=useRef(null),gesture=useRef(null),swiped=useRef(false);
  useEffect(()=>{onSceneReady?.(true);},[onSceneReady]);
  useEffect(()=>{if(departments.some(([label])=>label===category))setIndex(indexOf(category));},[category]);
  function choose(n){
    setIndex((n+departments.length)%departments.length);
    soundCue?.('select');
  }
  function finish(e){
    if(!gesture.current)return;
    const dx=e.clientX-gesture.current.x,dy=e.clientY-gesture.current.y;
    gesture.current=null;
    if(Math.abs(dx)>Math.max(26,Math.abs(dy))){
      swiped.current=true;
      choose(index+(dx<0?1:-1));
    }
  }
  return <section className="clipHero" aria-labelledby="campus-title">
    <div className="coverWords">
      <p className="coverLabel"><span aria-hidden="true"><Icon name="asterisk"/></span> Bath Spa University · RAK</p>
      <h1 id="campus-title">Campus,<br/><em>clipped.</em></h1>
      <p>Student shops and plans with friends.</p>
      <a href="#seller-index">Explore market <span aria-hidden="true"><Icon name="down"/></span></a>
    </div>
    <div className="desk" ref={stage}>
      <div className="clippings" role="group" aria-label="Gallery departments"
        onKeyDown={e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){
          e.preventDefault();choose(index+(e.key==='ArrowRight'?1:-1));
        }}}
        onPointerDown={e=>{
          if(!e.isPrimary)return;
          swiped.current=false;
          gesture.current={x:e.clientX,y:e.clientY};
          e.target.setPointerCapture?.(e.pointerId);
        }}
        onPointerCancel={()=>{gesture.current=null;}} onPointerUp={finish}>
        {departments.map(([label,photo,alt],i)=>
          <button key={label} data-slot={(i-index+departments.length)%departments.length} type="button"
            className="clipPhoto" aria-label={i===index?'Browse '+label:label}
            onClick={e=>{if(swiped.current && e.detail)return; i===index?browse(label):choose(i);}}>
            <img draggable="false" fetchPriority={i===index?'high':'auto'} src={'/images/'+photo} alt={alt}/>
            <span>{label} <b aria-hidden="true"><Icon/></b></span>
          </button>)}
        <Paperclip stage={stage}/>
        <svg className="seal" aria-hidden="true" viewBox="0 0 120 120">
          <path d="M60 0 70 13 83 5 87 21 103 17 101 34 116 38 108 51 120 60 108 69 116 82 101 86 103 103 87 99 83 115 70 107 60 120 50 107 37 115 33 99 17 103 19 86 4 82 12 69 0 60 12 51 4 38 19 34 17 17 33 21 37 5 50 13Z" fill="currentColor"/>
          <g fill="none" stroke="#fffdf5" strokeWidth="5" strokeLinecap="round">
            <path d="M32 62C39 94 79 99 89 59M47 40v12m24-12v12"/>
          </g>
        </svg>
      </div>
      <a className="outingStub" href="/groups" onClick={()=>soundCue?.('page')}>
        <span><small>BSU · RAK</small>Outings <Icon/></span><i aria-hidden="true"/>
      </a>
      <div className="browsePrints">
        <button type="button" aria-label="Previous photo" onClick={()=>choose(index-1)}><Icon name="left"/></button>
        <span aria-live="polite">0{index+1} <i aria-hidden="true"/> 03 <span className="srOnly">{departments[index][0]}</span></span>
        <button type="button" aria-label="Next photo" onClick={()=>choose(index+1)}><Icon name="right"/></button>
      </div>
    </div>
  </section>;
}
