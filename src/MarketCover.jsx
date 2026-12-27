import {interestUrl, tagName} from "./Interests";
import {Sketchbook,Trolley} from './MarketStickers';
import React,{useEffect,useRef,useState} from 'react';
import {Bag,Camera,Sky,Wave} from './KonnektArt';
import {displayText} from './displayText';
import {api} from './ui';
import Spotlight from './Spotlight';
import Icon from './Icon';
import ListingGrid from './ListingGrid';

const topics=[['Newly added',''],['Artists','Art & design'],['Services','Services']];
const allLink=category=>category==='Services'?'/?section=services':'/?section=shopping'+(category?'&category='+encodeURIComponent(category):'');
function shopLink(id){return {href:'/?shop='+encodeURIComponent(id)};}

function Welcome({ready,play}){
  const hero=useRef(null);
  useEffect(()=>{ready?.(true);},[ready]);
  function aim(e){
    if(e.pointerType==='touch' || document.documentElement.dataset.motion==='off')return;
    const box=hero.current.getBoundingClientRect();
    hero.current.style.setProperty('--dx',((e.clientX-box.left)/box.width-.5)*25+'px');
    hero.current.style.setProperty('--dy',((e.clientY-box.top)/box.height-.5)*20+'px');
  }
  function release(){hero.current.style.removeProperty('--dx');hero.current.style.removeProperty('--dy');}
  return <section className="kHero" ref={hero} onPointerMove={aim} onPointerLeave={release} aria-labelledby="campus-title">
    <div className="kScene">
      <Sky/>
      <svg className="phoneSky" viewBox="0 0 400 310" preserveAspectRatio="none" aria-hidden="true">
        <g fill="white">
          <path className="lensShine" d="M37 28Q38 40 48 42Q38 43 37 56Q35 43 25 42Q35 40 37 28Z"/>
          <path className="lensShine" d="M361 139Q362 151 373 154Q362 155 361 167Q359 155 349 154Q359 151 361 139Z"/>
        </g>
        <path d="M342 56l7-16m6 24 14-9M31 148l-13 4m19 8-9 10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
      </svg>
      <a className="kSticker kBag" href="/?section=shopping" aria-label="Browse market" onClick={()=>play('page')}><Bag/></a>
      <div className="kIntro">
        <div className="kCampus"><Icon name="spark"/>Bath Spa University · RAK<Icon name="spark"/></div>
        <h1 id="campus-title">Campus life,<br/><span>Konnekted.</span></h1>
        <a className="kExplore" href="#featured" onClick={()=>play('select')}>Explore listings <Icon name="down"/></a>
      </div>
      <a className="kSticker kCamera" href="/?section=services" aria-label="Explore services" onClick={()=>play('page')}><Camera/></a>
    </div>
    <Wave/>
  </section>;
}

function featuredShop(item){
  const section=item.category==='Services'?'services':'shopping';
  return '/?section='+section+'&shop='+encodeURIComponent(item.shop);
}

export default function MarketCover({bookmarks,catalog,error,Cover,onSceneReady,soundCue}){
  const [topic,setTopic]=useState(''),[result,setResult]=useState(null);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!topic)return;
    let active=true;
    api('listings/catalog?category='+encodeURIComponent(topic)).then(data=>{
      if(active)setResult({topic,data});
    }).catch(e=>{if(active)setResult({topic,error:e.message});});
    return ()=>{active=false;};
  },[topic,attempt]);
  const data=!topic?catalog:result?.topic===topic?result.data:null;
  const issue=topic?result?.topic===topic && result.error:error;
  const items=data?.products.items.slice(0,6);
  const categories=catalog?.categories || [];
  const custom=topic && !topics.some(([,value])=>topic===value);
  function choose(value){soundCue('select');setTopic(value);setResult(null);}
  return <div className="kLanding">
    <Welcome ready={onSceneReady} play={soundCue}/>
    <div className="campusRibbon kLoop" aria-hidden="true"><div>{[0,1].map(n=><span key={n}>{Array.from({length:12},(_,i)=><b key={i}>Stay Konnekted <Icon name="spark"/></b>)}</span>)}</div></div>
    {catalog?.stories?.length>0 && <Spotlight weekly key={catalog.stories.map(s=>s.id).join(',')} stories={catalog.stories} Cover={Cover} shopLink={shopLink}/>}
    <section id="featured" aria-labelledby="k-spotlight" tabIndex={-1}>
      <h2 id="k-spotlight"><Icon name="spark"/>Daily Spotlight<Icon name="spark"/></h2>
      <div className="kTopics" role="group" aria-label="Featured listings">
        {topics.map(([name,value])=><button key={name} onClick={()=>{if(topic!==value)choose(value);}} aria-pressed={topic===value}>{name}</button>)}
        <label data-current={Boolean(custom)}><span>{custom?topic:'Interests'}</span><Icon name="chevron"/>
          <select aria-label="Browse category" value={topic} onChange={e=>choose(e.target.value)}>
            <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      {topic && <a className="followTopic" href={interestUrl(topic)}>Explore {tagName(topic)} <Icon name="right"/></a>}
      {issue?topic && <p role="alert">{issue} <button onClick={()=>{setResult(null);retry(n=>n+1);}}>Retry</button></p>:
        !items?<p className="kWait" role="status">Loading listings…</p>:
        items.length?<ListingGrid key={topic} featured items={items} bookmarks={bookmarks}
          href={item=>featuredShop(item)+'&product='+encodeURIComponent(item._id)}
          shopLink={item=>({href:featuredShop(item)})}/>:
        <div className="kEmpty" role="status">
          {data.sellers.items.length?<><h3>Explore the shops</h3>{data.sellers.items.slice(0,6).map(s=><a key={s.id} {...shopLink(s.id)}>{displayText(s.name)} <Icon/></a>)}</>:
          <>{topic==='Services'?<Sketchbook/>:<Trolley/>}<h3>{topic==='Services'?'Be the first to offer a service.':'Be the first to set up shop.'}</h3>
          <a href={allLink(topic)+'&new=1'}>{topic==='Services'?'Offer a service':'List a business'} <Icon/></a></>}
        </div>}
      {Boolean(items?.length) && <a className="kMore" href={allLink(topic)}>{topic==='Services'?'Browse all services':topic?'More in '+topic:'Explore shops'} <Icon name="right"/></a>}
    </section>

    <footer className="kFoot kLoop"><a className="kHome" href="/" aria-label="Back to Konnekt home"><span className="kWord"/><svg viewBox="0 0 90 14" fill="none" aria-hidden="true"><path d="M4 9Q43 0 86 5L30 11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength="1"/></svg></a>
      <a href="/?section=shopping&new=1">List a business <Icon/></a>
      <a href="/?section=services&new=1">Offer a service <Icon/></a>
      <a href="/?interest=All">Explore interests <Icon/></a>
    </footer>
  </div>;
}
