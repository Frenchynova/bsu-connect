import React,{useEffect,useRef,useState} from 'react';

const exhibits=[
  {id:'Art & design',title:'Art & design',meta:'Browse prints and artwork',photo:'/images/elephant-study.webp',alt:'A print of three elephants on a rust hillside'},
  {id:'Fashion',title:'Fashion',meta:'Browse clothes and accessories',photo:'/images/atelier-rail.webp',alt:'Clothing on a brass rail'},
  {id:'Food',title:'Food',meta:'Browse food and drinks',photo:'/images/pastry-case.webp',alt:'Chocolate-topped croissants'},
];
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const motionOn=()=>!reduced() && document.documentElement.dataset.motion!=='off';

export default function MarketCover({category,browse,onSceneReady,soundCue}){
  const initial=Math.max(exhibits.findIndex(item=>item.id===category),0);
  const [index,setIndex]=useState(initial);
  const [use3D,setUse3D]=useState(()=>matchMedia('(pointer: fine)').matches && motionOn() && !navigator.connection?.saveData);
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
  const canvas=useRef(null),engine=useRef(null),selection=useRef(initial),open=useRef(browse),gesture=useRef(null);
  open.current=browse;

  useEffect(()=>{
    if(!use3D){onSceneReady?.(true);return;}
    let active=true;
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>engine.current?.setMotion(motionOn());
    function fallback(){if(active){setFailed(true);setReady(false);onSceneReady?.(true);}}
    import('/campus-counter.js').then(({makeCounter})=>{
      if(!active)return;
      engine.current=makeCounter(canvas.current,exhibits,false,next=>{
        selection.current=next;
        setIndex(next);
      },next=>open.current(exhibits[next].id));
      engine.current.select(selection.current);
      sync();
      setReady(true);
      onSceneReady?.(true);
    }).catch(fallback);
    preference.addEventListener('change',sync);
    window.addEventListener('bsu-motion-change',sync);
    return ()=>{
      active=false;
      preference.removeEventListener('change',sync);
      window.removeEventListener('bsu-motion-change',sync);
      engine.current?.dispose();
      engine.current=null;
    };
  },[use3D,onSceneReady]);

  function select(next){
    const value=(next+exhibits.length)%exhibits.length;
    selection.current=value;
    setIndex(value);
    if(ready)engine.current?.select(value);
    soundCue?.('select');
  }
  const current=exhibits[index];
  return <section className="quadHero" aria-labelledby="quad-title">
    <div className="quadIntro">
      <p className="quadCampus">Bath Spa RAK</p>
      <h1 id="quad-title">Made<br/><span>here.</span></h1>
      <p>Student shops and good plans.</p>
      <div className="quadHeroLinks"><a href="#seller-index">Explore market <span aria-hidden="true">↓</span></a><a href="/groups">Make a plan <span aria-hidden="true">↗</span></a></div>
    </div>
    <div className="quadGallery" data-ready={ready}>
      <div className="quadStage counterViewport" tabIndex={0} role="group" aria-label="Market turntable"
        onKeyDown={event=>{
          if(event.target!==event.currentTarget || !['ArrowLeft','ArrowRight'].includes(event.key))return;
          event.preventDefault();select(index+(event.key==='ArrowRight'?1:-1));
        }}
        onPointerDown={event=>{
          if(event.isPrimary && event.pointerType==='touch' && !ready)gesture.current={x:event.clientX,y:event.clientY};
        }}
        onPointerCancel={()=>{gesture.current=null;}}
        onPointerUp={event=>{
          if(!gesture.current)return;
          const dx=event.clientX-gesture.current.x,dy=event.clientY-gesture.current.y;
          gesture.current=null;
          if(Math.abs(dx)>Math.max(32,Math.abs(dy)))select(index+(dx<0?1:-1));
        }}>
        <div className="quadPlinth" aria-hidden="true"/>
        {use3D && !failed && <canvas ref={canvas} aria-hidden="true" style={{visibility:ready?'visible':'hidden'}} onWebGLContextLost={()=>{
          setFailed(true);setReady(false);onSceneReady?.(true);
        }}/>}
        {!ready && <div className="quadPrints">
          {exhibits.map((item,number)=><figure key={item.id} data-slot={(number-index+exhibits.length)%exhibits.length}>
            <img src={item.photo} alt={number===index?item.alt:''} loading={number===0?'eager':'lazy'} draggable="false"/>
            <figcaption aria-hidden="true">{item.title}</figcaption>
          </figure>)}
        </div>}
      </div>
      <div className="quadGalleryTools">
        <div role="group" aria-label="Gallery departments">
          {exhibits.map((item,number)=><button type="button" aria-pressed={number===index} key={item.id} onClick={()=>select(number)}>{item.title}</button>)}
        </div>
        <button className="quadBrowse" type="button" onClick={()=>browse(current.id)}>Browse {current.title} <span aria-hidden="true">↗</span></button>
        {!use3D && <button className="quadDimension" type="button" onClick={()=>setUse3D(true)}>Explore in 3D</button>}
        {failed && <span className="srOnly" role="status">3D is unavailable. The market choices still work.</span>}
      </div>
    </div>
  </section>;
}
