import React,{useEffect,useState} from 'react';

// Uncover the page when it's ready. Never trap a visitor behind a sound choice.
export function Arrival({ready}) {
  const [visible,setVisible]=useState(()=>!sessionStorage.getItem('clip-entered'));
  const [leaving,setLeaving]=useState(false);
  useEffect(()=>{
    if(!visible)return;
    sessionStorage.setItem('clip-entered','1');
    const timer=setTimeout(()=>setLeaving(true),ready?100:1300);
    return ()=>clearTimeout(timer);
  },[visible,ready]);
  useEffect(()=>{
    if(!leaving)return;
    const timer=setTimeout(()=>setVisible(false),460);
    return ()=>clearTimeout(timer);
  },[leaving]);
  return visible && <div className="siteArrival" aria-hidden="true" data-leaving={leaving}>
    <div className="arrivalLockup"><i className="archMark"/>CLIP.</div>
  </div>;
}

export function RouteLoading({label='Opening this page…'}){
  return <div className="routeLoading" role="status"><i className="archMark arrivalMark" aria-hidden="true"/>{label}</div>;
}

export function useReveals(enabled){
  useEffect(()=>{
    if(!enabled || !('IntersectionObserver' in window))return;
    const once=new WeakSet();
    const reveal=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        target.classList.add('clipAppears');
        reveal.unobserve(target);
      }
    },{rootMargin:'0px 0px -3% 0px'});
    function watch(){
      document.querySelectorAll('main [data-reveal],.profileCover,.profilePreview,.productSpread,.canvasStage,.inboxEvents>li').forEach(el=>{
        if(!once.has(el)){once.add(el);reveal.observe(el);}
      });
    }
    watch();
    const changes=new MutationObserver(watch);
    changes.observe(document.querySelector('main'),{childList:true,subtree:true});
    return ()=>{changes.disconnect(); reveal.disconnect();};
  },[enabled]);
}
