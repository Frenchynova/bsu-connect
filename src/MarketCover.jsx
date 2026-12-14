import React,{useEffect,useRef,useState} from 'react';

const departments=['Art & design','Fashion','Food'];
const canAnimate=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.motion!=='off';

export default function MarketCover({category,browse,onSceneReady,soundCue,children}){
  const section=useRef(null),stage=useRef(null),canvas=useRef(null),engine=useRef(null);
  const destination=useRef('overview');
  const [selected,setSelected]=useState(Math.max(0,departments.indexOf(category)));
  const [page,setPage]=useState('market');
  const [motion,setMotion]=useState(canAnimate);
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
  const [enabled,setEnabled]=useState(()=>canAnimate() && matchMedia('(pointer: fine)').matches && !navigator.connection?.saveData);
  const [opened,setOpened]=useState(false);

  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    function syncMotion(){
      const active=canAnimate();
      setMotion(active);
      engine.current?.setMotion(active);
    }
    window.addEventListener('bsu-motion-change',syncMotion);
    preference.addEventListener('change',syncMotion);
    return ()=>{
      window.removeEventListener('bsu-motion-change',syncMotion);
      preference.removeEventListener('change',syncMotion);
    };
  },[]);

  useEffect(()=>{
    if(!enabled)return;
    let active=true;
    import('/campus-folio.js').then(({makeCampusFolio})=>{
      if(!active)return;
      const scene=makeCampusFolio(canvas.current,{onReady:()=>{
        if(active){setReady(true);onSceneReady?.(true);}
      }});
      engine.current=scene;
      scene.setMotion(canAnimate());
      scene.select(destination.current);
    }).catch(()=>{
      if(active){setFailed(true);onSceneReady?.(true);}
    });
    return ()=>{
      active=false;
      engine.current?.dispose();
      engine.current=null;
    };
  },[enabled,onSceneReady]);

  useEffect(()=>{
    if(!ready)return;
    let frame=0;
    function update(){
      const space=section.current.offsetHeight-stage.current.offsetHeight;
      const progress=space>0 ? Math.min(1,Math.max(0,-section.current.getBoundingClientRect().top/space)) : 0;
      engine.current?.setProgress(opened ? 1 : motion ? progress : 0);
    }
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(update);}
    update();
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
    };
  },[ready,motion,opened]);

  function choose(next){
    destination.current=next;
    setPage(next);
    setOpened(true);
    engine.current?.select(next);
    soundCue?.('turn');
  }
  function chooseDepartment(index){
    setSelected((index+departments.length)%departments.length);
    choose('market');
  }
  function stop3D(){
    setReady(false);
    setFailed(true);
    setEnabled(false);
    onSceneReady?.(true);
  }
  const department=departments[selected];
  const poster=opened?'campus-folio-open':'campus-folio';
  return <section className="folioExperience" ref={section} data-immersive={ready && motion} aria-labelledby="folio-title">
    <div className="folioStage" ref={stage}>
      <div className="counterViewport folioViewport" role="group" aria-label="Campus folio" tabIndex={0}
        onKeyDown={event=>{
          if(page!=='market' || !['ArrowLeft','ArrowRight'].includes(event.key))return;
          event.preventDefault();
          chooseDepartment(selected+(event.key==='ArrowRight'?1:-1));
        }}>
        <picture className="folioPoster" aria-hidden="true" data-hidden={ready}>
          <source media="(max-width: 760px)" srcSet={'/images/'+poster+'-phone.webp'}/>
          <img src={'/images/'+poster+'.webp'} alt="" fetchPriority="high"
            onLoad={()=>{if(!enabled)onSceneReady?.(true);}} onError={()=>onSceneReady?.(true)}/>
        </picture>
        {enabled && <canvas ref={canvas} aria-hidden="true" onWebGLContextLost={stop3D} style={{visibility:ready?'visible':'hidden'}}/>}
      </div>
      <div className="folioLayout">
        <div className="folioIntro">
          <p className="folioLabel">Bath Spa RAK</p>
          <h1 id="folio-title">Meet on<br/><em>campus.</em></h1>
          <p className="folioLead">Shop student businesses and make plans with friends.</p>
          <div className="folioLinks">
            <a href="#seller-index" onClick={()=>soundCue?.('select')}>Browse marketplace <span aria-hidden="true">↓</span></a>
            <a href="/groups" onClick={()=>soundCue?.('page')}>Plan an outing <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="folioDirectory">
          <div className="folioSpreads" role="group" aria-label="Campus folio pages">
            <button type="button" aria-pressed={page==='market'} onClick={()=>choose('market')}>Marketplace</button>
            <button type="button" aria-pressed={page==='outings'} onClick={()=>choose('outings')}>Outings</button>
          </div>
          {page==='market' ? <div className="folioPage">
            <div className="folioDepartments" role="group" aria-label="Gallery departments">
              {departments.map((name,index)=><button key={name} type="button" aria-pressed={selected===index} onClick={()=>chooseDepartment(index)}>{name}</button>)}
            </div>
            <button className="folioOpen" type="button" onClick={()=>{soundCue?.('select');browse(department);}}>Browse {department} <span aria-hidden="true">↗</span></button>
            {children}
          </div> : <div className="folioPage folioPlans">
            <p>Pick a place and find a time that works for your group.</p>
            <a className="folioOpen" href="/groups" onClick={()=>soundCue?.('page')}>Open group outings <span aria-hidden="true">↗</span></a>
          </div>}
          <div className="folioMode">
            {!enabled && !failed && <button type="button" onClick={()=>setEnabled(true)}>Explore in 3D</button>}
            {ready && !opened && <button type="button" onClick={()=>choose(page)}>Open the folio</button>}
            {failed && <p role="status">3D is unavailable here. Browse using the links above.</p>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
