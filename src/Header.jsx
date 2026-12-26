import React,{useEffect,useRef,useState} from 'react';
import Icon from './Icon';
import Notifications from './Notifications';
import {displayText} from './displayText';

const links=[
  ['Shopping','bag','/?section=shopping'],
  ['Services','services','/?section=services'],
  ['Outings','compass','/groups'],
];

export default function Header({session,login,setup,logout,path,soundCue,soundOn,setSound,motion,setMotion,reduced}){
  const menu=useRef(null);
  const bar=useRef(null);
  useEffect(()=>{
    const header=bar.current;
    const phone=matchMedia('(max-width: 740px)');
    let last=window.scrollY;
    function scroll(){
      if(!phone.matches)return;
      const top=Math.max(0,window.scrollY);
      const delta=top-last;
      if(top>100 && Math.abs(delta)<12)return;
      header.toggleAttribute('data-away',top>100 && delta>0 && !menu.current.open);
      header.toggleAttribute('data-raised',top>10);
      last=top;
    }
    window.addEventListener('scroll',scroll,{passive:true});
    return ()=>window.removeEventListener('scroll',scroll);
  },[]);
  const [dark,setDark]=useState(()=>document.documentElement.dataset.theme==='dark');
  const [updated,setUpdated]=useState(null);
  const account=updated || session?.identity;
  const [photo,setPhoto]=useState(null);
  useEffect(()=>{
    setPhoto(account?.avatarUrl);
    const changed=event=>setUpdated(event.detail);
    window.addEventListener('konnekt-profile',changed);
    return ()=>window.removeEventListener('konnekt-profile',changed);
  },[account]);
  useEffect(()=>{
    const theme=dark?'dark':'light';
    document.documentElement.dataset.theme=theme;
    document.querySelector('meta[name="theme-color"]').content=dark?'#0b2437':'#f9fcff';
    document.querySelector('link[rel="icon"]').href='/images/konnekt-'+(dark?'light':'dark')+'.png';
    try{localStorage.setItem('konnekt-theme',theme);}catch{}
  },[dark]);
  useEffect(()=>{
    const panel=menu.current;
    const dismiss=e=>{
      if(!panel.open)return;
      if(e.key==='Escape'){panel.open=false;panel.querySelector('summary').focus();}
      else if(!e.key && !panel.contains(e.target))panel.open=false;
    };
    const events=['pointerdown','focusin','keydown'];
    events.forEach(event=>document.addEventListener(event,dismiss));
    return ()=>events.forEach(event=>document.removeEventListener(event,dismiss));
  },[]);
  const params=new URLSearchParams(location.search);
  const active=path==='/groups'?'Outings':path==='/'?
    (params.get('section')==='services' || params.get('category')==='Services'?'Services':
      params.has('section') || params.has('category') || params.has('shop') || params.has('product')?'Shopping':''):'';
  const label=account?.display || 'Profile';
  function toggle(title,value,set,icon,disabled=false){
    return <button type="button" role="switch" aria-checked={value} disabled={disabled} onClick={()=>set(!value)}>
      <Icon name={icon}/>{title}<i aria-hidden="true"/></button>;
  }
  return <header className="kHeader" ref={bar}><div className="kBar">
    <a className="kHome" href="/" aria-label="Konnekt home"><img src={'/images/konnekt-'+(dark?'light':'dark')+'.png'} alt="Konnekt" fetchPriority="high"/></a>
    {!setup && <nav aria-label="Main navigation">{links.map(([name,icon,href])=>
      <a key={name} href={href} aria-current={active===name?'page':undefined} onClick={()=>soundCue('page')}><Icon name={icon}/>{name}</a>)}</nav>}
    <div className="kTools">
    {session?.user && !setup && <Notifications key={session.user} user={session.user} soundCue={soundCue}/>}
    <details ref={menu} className="kAccount">
      <summary aria-label="Profile and settings" title="Profile and settings">
        <span>{photo?<img src={photo} alt="" onError={()=>setPhoto(null)}/>:account?Array.from(displayText(label))[0]?.toUpperCase():<Icon name="user"/>}</span>
        <Icon name="chevron"/>
      </summary>
      <div className="kMenu" onClick={e=>{if(e.target.closest('a'))menu.current.open=false;}}>
        {session?.user && !setup?<><small>{displayText(label)}</small>
          <a href="/account"><Icon name="user"/>Profile</a>
          <a href="/account#saved-finds"><Icon name="bookmark"/>Saved listings</a>
          <a href="/account#profile-shops"><Icon name="bag"/>My business</a>
          <a href="/account?view=orders"><Icon name="orders"/>My orders</a>
          <a href="/groups"><Icon name="compass"/>My outings</a>
          <a href="/groups?view=inbox"><Icon name="inbox"/>Outings inbox</a>
        </>:!login && !setup && <><a href="/login"><Icon name="user"/>Sign in</a>
          <a href="/register"><Icon name="plus"/>Create account</a></>}
        {toggle('Dark mode',dark,setDark,'moon')}
        {toggle('Sound',soundOn,setSound,'sound')}
        {toggle('Motion',motion && !reduced,setMotion,'spark',reduced)}
        {session?.user && <button type="button" onClick={logout}><Icon name="logout"/>Log out</button>}
      </div>
    </details>
    </div>
  </div></header>;
}
