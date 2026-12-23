import React,{useEffect,useRef,useState} from 'react';
import {Bag,Camera,Sky} from './KonnektArt';
import {displayText} from './displayText';
import {api} from './ui';
import Spotlight from './Spotlight';
import Icon from './Icon';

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
      <a className="kSticker kBag" href="/?section=shopping" aria-label="Browse shopping" onClick={()=>play('page')}><Bag/></a>
      <div className="kIntro">
        <div className="kCampus"><Icon name="spark"/>Bath Spa University · RAK<Icon name="spark"/></div>
        <h1 id="campus-title">Campus life,<br/><span>connected.</span></h1>
        <a className="kExplore" href="#featured" onClick={()=>play('select')}>Explore listings <Icon name="down"/></a>
      </div>
      <a className="kSticker kCamera" href="/groups" aria-label="Explore outings" onClick={()=>play('page')}><Camera/></a>
    </div>
    <svg className="kWave" width="100%" height="30" aria-hidden="true">
      <defs><pattern id="scallops" width="78" height="30" patternUnits="userSpaceOnUse"><path d="M0 8C18 8 20 24 39 24S60 8 78 8V31H0Z" fill="var(--paper)"/></pattern></defs>
      <rect width="100%" height="30" fill="url(#scallops)"/>
    </svg>
  </section>;
}

function Listing({item}){
  const section=item.category==='Services'?'services':'shopping';
  const url='/?section='+section+'&shop='+item.shop+'&product='+item._id;
  const name=displayText(item.name);
  return <article className="kListing" data-reveal="">
    <a className="kPhoto" href={url} tabIndex={-1} aria-label={'Open '+name}>
      {item.hasPhoto?<img src={'/api/products/'+item._id+'/image'} alt={item.alt || name} loading="lazy"/>:<span>{name.slice(0,1)}</span>}
      {item.availability==='Sold out' && <small>Sold out</small>}
    </a>
    <a className="kMaker" href={'/?section='+section+'&shop='+item.shop}>{displayText(item.sellerName)} <Icon/></a>
    <h3><a href={url}>{name}</a></h3>
    <div className="kPrice"><span>{displayText(item.price)}</span><a href={url} aria-label={'View listing for '+name}>View listing <Icon name="right"/></a></div>
  </article>;
}

export default function MarketCover({catalog,error,Cover,onSceneReady,soundCue}){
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
    <section id="featured" aria-labelledby="k-spotlight" tabIndex={-1}>
      <h2 id="k-spotlight"><Icon name="spark"/>Featured spotlight<Icon name="spark"/></h2>
      <div className="kTopics" role="group" aria-label="Featured listings">
        {topics.map(([name,value])=><button key={name} onClick={()=>{if(topic!==value)choose(value);}} aria-pressed={topic===value}>{name}</button>)}
        <label data-current={Boolean(custom)}><span>{custom?topic:'Category'}</span><Icon name="chevron"/>
          <select aria-label="Browse category" value={topic} onChange={e=>choose(e.target.value)}>
            <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      {issue?topic && <p role="alert">{issue} <button onClick={()=>{setResult(null);retry(n=>n+1);}}>Retry</button></p>:
        !items?<p className="kWait" role="status">Loading listings…</p>:
        items.length?<div className="kGrid" key={topic}>{items.map(item=><Listing item={item} key={item._id}/>)}</div>:
        <div className="kEmpty" role="status">
          {data.sellers.items.length?<><h3>Explore the shops</h3>{data.sellers.items.slice(0,6).map(s=><a key={s.id} {...shopLink(s.id)}>{displayText(s.name)} <Icon/></a>)}</>:
          <><h3>{topic==='Services'?'Be the first to offer a service.':'Be the first to set up shop.'}</h3>
          <a href={allLink(topic)+'&new=1'}>{topic==='Services'?'Offer a service':'List a business'} <Icon/></a></>}
        </div>}
      {Boolean(items?.length) && <a className="kMore" href={allLink(topic)}>{topic==='Services'?'Browse all services':topic?'More in '+topic:'Browse all shops'} <Icon name="right"/></a>}
    </section>
    {catalog?.stories?.length>0 && <Spotlight key={catalog.stories.map(s=>s.id).join(',')} stories={catalog.stories} Cover={Cover} shopLink={shopLink}/>}
    <footer className="kFoot"><a className="kHome" href="/" aria-label="Back to Konnekt home"><span className="kWord"/></a>
      <a href="/?section=shopping&new=1">List a business <Icon/></a>
      <a href="/?section=services&new=1">Offer a service <Icon/></a>
      <a href="/groups">Plan an outing <Icon/></a>
    </footer>
  </div>;
}
