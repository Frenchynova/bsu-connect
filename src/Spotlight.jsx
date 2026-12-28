import {displayText} from './displayText';
import React,{useEffect,useRef,useState} from 'react';
import Icon from './Icon';

const rotationKey='clip-story-order';
const interval=12000;

// Pick a random order once, then continue through unseen shops across visits in this tab.
function storyOrder(stories,weekly){
  const ids=stories.map(shop=>shop.id);
  if(weekly){
    // Monday in RAK starts a new week. The lead changes while all stories remain browsable.
    const week=Math.floor((Date.now()+4*3600000-4*86400000)/604800000);
    ids.sort();
    const lead=week%ids.length;
    return [...ids.slice(lead),...ids.slice(0,lead)];
  }
  try{
    const saved=JSON.parse(sessionStorage.getItem(rotationKey));
    if(Array.isArray(saved) && saved.length===ids.length && new Set(saved).size===ids.length &&
      saved.every(id=>ids.includes(id)))return saved;
  }catch{/* The carousel also works without session storage. */}
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  return ids;
}

export default function Spotlight({stories,shopLink,Cover,weekly=false}){
  const section=useRef(null);
  const [order]=useState(()=>storyOrder(stories,weekly));
  const [index,setIndex]=useState(0);
  const [visible,setVisible]=useState(false);
  const [paused,setPaused]=useState(false);
  const [hovered,setHovered]=useState(false);
  const [focused,setFocused]=useState(false);
  const [motion,setMotion]=useState(false);
  const count=order.length;
  const shop=stories.find(item=>item.id===order[index]);
  const rotating=count>1 && visible && motion && !paused && !hovered && !focused;
  function togglePlayback(){
    if(paused){
      // If loading photos pushed the story below the fold, bring it back before resuming.
      const rect=section.current.getBoundingClientRect();
      if(rect.top>innerHeight*.7 || rect.bottom<innerHeight*.3){
        section.current.scrollIntoView({block:'center',behavior:'instant'});
      }
      setVisible(!document.hidden);
      setHovered(false);
      setFocused(false);
    }
    setPaused(!paused);
  }
  function move(step){setIndex(i=>(i+step+count)%count);}

  useEffect(()=>{
    if(count<2)return;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let inView=!('IntersectionObserver' in window);
    function sync(){
      setMotion(!reduce.matches && document.documentElement.dataset.motion!=='off');
      setVisible(inView && !document.hidden);
    }
    const observer=inView?null:new IntersectionObserver(([entry])=>{
      inView=entry.intersectionRatio>=.2;
      sync();
    },{threshold:.2});
    observer?.observe(section.current);
    sync();
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('bsu-motion-change',sync);
    reduce.addEventListener('change',sync);
    return ()=>{
      observer?.disconnect();
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('bsu-motion-change',sync);
      reduce.removeEventListener('change',sync);
    };
  },[count]);
  useEffect(()=>{
    if(!visible || weekly)return;
    const next=[...order.slice(index+1),...order.slice(0,index+1)];
    try{sessionStorage.setItem(rotationKey,JSON.stringify(next));}catch{/* Storage is optional. */}
  },[index,visible,order]);
  React.useLayoutEffect(()=>{
    if(!rotating)return;
    const timer=setTimeout(()=>move(1),interval);
    return ()=>clearTimeout(timer);
  },[rotating,index]);

  return <section ref={section} id="maker-spotlight" className="storyShelf" data-weekly={weekly} aria-label={weekly?"Featured shop of the week":"Maker spotlight"}>
    <div className="storyBar">
      <h2>{weekly?"Featured shop of the week":"Maker spotlight"}</h2>
      {count>1 && <div className="storyControls">
        <span>{index+1} / {count}</span>
        <button type="button" aria-label={weekly?"Previous story":"Back one story"} onClick={()=>move(-1)}>{weekly?<Icon name="left"/>:'Back'}</button>
        {motion && <button type="button" aria-label={paused?'Resume stories':'Pause stories'} onClick={togglePlayback}>
          <Icon name={paused?'play':'pause'}/>
        </button>}
        <button type="button" aria-label="Next story" onClick={()=>move(1)}>{weekly?<Icon name="right"/>:'Next'}</button>
      </div>}
    </div>
    <div className="storySpread" aria-live={rotating?'off':'polite'} aria-atomic="true"
      onPointerEnter={e=>{if(e.pointerType==='mouse')setHovered(true);}}
      onPointerLeave={()=>setHovered(false)} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}>
      <a className="storyPhoto" tabIndex={-1} aria-label={'Visit '+shop.name} {...shopLink(shop.id,'story-photo')}><Cover key={shop.id} shop={shop}/></a>
      <div key={shop.id} className="storyWords">
        <small>{shop.category}</small>
        <h3><a {...shopLink(shop.id)}>{displayText(shop.name)}</a></h3>
        <blockquote>{displayText(shop.story)}</blockquote>
        {weekly && <a className="storyVisit" {...shopLink(shop.id,'visit-shop')}>Visit shop <Icon name="right"/></a>}
      </div>
    </div>
  </section>;
}
