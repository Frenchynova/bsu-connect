import React,{useEffect,useState} from 'react';

// Uncover the page when it's ready. Never trap a visitor behind a sound choice.
export function Arrival({ready}) {
  const [visible,setVisible]=useState(()=>!sessionStorage.getItem('konnekt-entered'));
  const [leaving,setLeaving]=useState(false);
  useEffect(()=>{
    if(!visible)return;
    sessionStorage.setItem('konnekt-entered','1');
    const timer=setTimeout(()=>setLeaving(true),ready?100:1300);
    return ()=>clearTimeout(timer);
  },[visible,ready]);
  useEffect(()=>{
    if(!leaving)return;
    const timer=setTimeout(()=>setVisible(false),460);
    return ()=>clearTimeout(timer);
  },[leaving]);
  return visible && <div className="siteArrival" aria-hidden="true" data-leaving={leaving}>
    <div className="arrivalLockup"><img src="/images/konnekt-light.png" alt="Konnekt"/></div>
  </div>;
}

export function RouteLoading({label='Opening this page…'}){
  return <div className="routeLoading" role="status"><span className="kWord" aria-hidden="true"/>{label}</div>;
}

const entrance='[data-reveal],.profileCover,.profilePreview,.productSpread,.canvasStage,.inboxEvents>li';
const artwork='.kLoop,.kHero,#k-spotlight,.tripIntro,.accessStudio,.campusScene,.directoryArt,.ideaSketch,.kRoad,.kReceipt,.kAwning,.inboxLetter,.productCategory';

export function useReveals(enabled){
  useEffect(()=>{
    if(!enabled || !('IntersectionObserver' in window))return;
    // Notification and order sheets can render outside the page via a portal.
    const scope=document.body;
    const root=document.documentElement;
    const visibility=()=>root.toggleAttribute('data-sleep',document.hidden);
    visibility();
    document.addEventListener('visibilitychange',visibility);
    const view=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        const loop=target.matches(artwork);
        if(loop)target.toggleAttribute('data-in-view',isIntersecting);
        if(isIntersecting && target.matches(entrance)){
          target.classList.add('clipAppears');
          if(!loop)view.unobserve(target);
        }
      }
    });
    // Scan just the nodes that change as results, dialogs and profile canvases mount.
    const selector=entrance+','+artwork;
    function watch(node,observe){
      if(node.nodeType!==1)return;
      if(node.matches(selector))observe(node);
      node.querySelectorAll(selector).forEach(observe);
    }
    function add(node){view.observe(node);}
    function remove(node){view.unobserve(node);node.removeAttribute('data-in-view');}
    watch(scope,add);
    const changes=new MutationObserver(records=>{
      for(const record of records){
        record.removedNodes.forEach(n=>watch(n,remove));
        record.addedNodes.forEach(n=>watch(n,add));
      }
    });
    changes.observe(scope,{childList:true,subtree:true});
    return ()=>{
      changes.disconnect();view.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      root.removeAttribute('data-sleep');
      scope.querySelectorAll('[data-in-view]').forEach(remove);
    };
  },[enabled]);
}
