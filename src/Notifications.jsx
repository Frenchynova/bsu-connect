import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {api} from './ui';
import {displayText} from './displayText';
import Icon from './Icon';
import {MailFlight} from './MailFlight';

const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'Asia/Dubai'});
function age(at,now){
  const minutes=Math.floor((Date.parse(now)-Date.parse(at))/60000);
  if(minutes<1)return 'Now';
  if(minutes<60)return minutes+'m';
  return minutes<1440?Math.floor(minutes/60)+'h':date.format(new Date(at));
}

function BellSticker(){
  return <svg className="bellSticker kLoop" viewBox="0 0 92 82" fill="none" aria-hidden="true"
    stroke="#164970" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 34Q16 33 16 24Q17 33 24 34Q16 35 16 44Q15 35 8 34ZM70 12Q76 11 76 4Q77 11 82 12Q76 13 76 20Q75 13 70 12Z" fill="white" strokeWidth="2"/>
    <g transform="rotate(-12 47 42)">
      <path stroke="white" strokeWidth="11" fill="white" d="M48 12c-16 0-21 13-21 26v4l-7 12q-3 6 5 6h14a9 9 0 0 0 18 0h14q8 0 5-6l-7-12v-4C69 25 64 12 48 12Z"/>
      <circle cx="48" cy="59" r="9" fill="#88cbed"/>
      <circle cx="48" cy="14" r="5" fill="white"/>
      <path fill="#90d4f7" d="M22 53q7-6 7-16a19 19 0 0 1 38 0q0 10 7 16Z"/>
      <path fill="#d7effc" d="M23 52h50q7 0 3 8H20q-4-8 3-8Z"/>
      <path d="M35 32q2-6 8-8" stroke="white" strokeWidth="4"/>
      <path d="M40 38v2m16-2v2m-12 2q4 6 8 0M21 17l-4-4m6 9-7 1m57 8 6-3m-6 8 6 2"/>
    </g>
  </svg>;
}

export default function Notifications({user,admin=false,soundCue}){
  const type='all';
  const [open,setOpen]=useState(false);
  const [page,setPage]=useState(null);
  const [total,setTotal]=useState(0);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const last=useRef(null),request=useRef(null),sheet=useRef(null),list=useRef(null);
  const expanded=useRef(false);
  const hasAppeals=page?.counts?.appeals!==undefined;

  useLayoutEffect(()=>{
    if(!open)return;
    const node=sheet.current;
    node.showModal();
    return ()=>node.close();
  },[open]);

  const load=useCallback(async (before='',quiet=false)=>{
    if(document.hidden)return;
    request.current?.abort();
    const controller=new AbortController();
    const {signal}=controller;
    request.current=controller;
    if(!quiet)setLoading(true);
    const summary=!open || (quiet && (expanded.current || list.current?.scrollTop>0));
    const query=new URLSearchParams({type});
    if(summary)query.set('summary','1');
    if(before)query.set('before',before);
    try{
      const next=await api('notifications?'+query,undefined,signal);
      if(signal.aborted)return;
      if(next.user!==user){location.reload();return;}
      const old=last.current;
      if(old && (next.unreadCount>old.unreadCount || next.latest>old.asOf))soundCue('notification');
      last.current={unreadCount:next.unreadCount,asOf:next.asOf};
      setTotal(next.unreadCount);
      setError('');
      if(summary)return;
      if(before){
        expanded.current=true;
        // Keep the original timestamp so “Mark all read” skips new alerts that arrived during scrolling.
        setPage(current=>({...next,asOf:current.asOf,events:[...new Map([...current.events,...next.events].map(row=>[row.id,row])).values()]}));
      }else{
        expanded.current=false;
        setPage(next);
      }
    }catch(e){
      if(!signal.aborted)setError(e.message);
    }finally{if(!signal.aborted)setLoading(false);}
  },[open,user,soundCue,type]);

  useEffect(()=>{
    setPage(null);
    expanded.current=false;
    let refreshTimer;
    const refresh=()=>load('',true);
    const change=()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,180);};
    const resume=event=>{if(event.persisted)refresh();};
    load();
    // Dispose of the previous timer and pending fetch when the sheet changes mode (React, n.d.).
    const timer=setInterval(refresh,35000);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pageshow',resume);
    window.addEventListener('online',refresh);
    window.addEventListener('konnekt-notifications-change',change);
    return ()=>{
      request.current?.abort();
      clearInterval(timer);clearTimeout(refreshTimer);
      document.removeEventListener('visibilitychange',refresh);
      window.removeEventListener('pageshow',resume);
      window.removeEventListener('online',refresh);
      window.removeEventListener('konnekt-notifications-change',change);
    };
  },[load]);

  function close(){
    setOpen(false);setPage(null);setError('');
  }
  async function mark(row){
    if(saving)return;
    setSaving(true);
    setError('');
    request.current?.abort();
    try{
      const body=row?{ids:[row.id]}:{through:page.asOf,type};
      const result=await api('notifications/read',{...body,user});
      const matched=event=>result.through?event.at<=result.through:result.readIds.includes(event.id);
      setPage(current=>current && {...current,events:current.events.map(e=>matched(e)?{...e,read:true}:e)});
      const count=result.through?0:Math.max(0,total-result.readIds.length);
      setTotal(count);
      window.dispatchEvent(new Event('konnekt-notifications-change'));
    }catch(e){setError(e.message);}
    finally{setSaving(false);setLoading(false);}
  }

  async function follow(event,row){
    if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    if(!row.read)await Promise.race([mark(row),new Promise(resolve=>setTimeout(resolve,1500))]);
    const url=new URL(row.href,location.origin);
    close();
    // Reload this page to clear any local filter hiding the order the student just opened.
    if(url.pathname+url.search===location.pathname+location.search){
      if(url.href!==location.href)history.pushState(null,'',url);
      location.reload();
    }else location.assign(row.href);
  }
  return <>
    <button type="button" className="notifyBell" aria-label={'Notifications, '+total+' unread'}
      aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>
      <Icon name="bell"/>{total>0 && <b aria-hidden="true" key={total}>{total>99?'99+':total}</b>}
    </button>
    <span className="srOnly" aria-live="polite">{total>0?total+' unread notifications':''}</span>
    {open && createPortal(<dialog className="noticeSheet" ref={sheet} aria-labelledby="notice-title"
      onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
      <div className="noticeBody">
        <div className="noticeHeader">
          <BellSticker/><h2 id="notice-title">{admin || hasAppeals || page?.counts?.business!==undefined?'Notifications':'Order updates'}</h2>
          <button type="button" aria-label="Close notifications" onClick={close}><Icon name="close"/></button>
        </div>
        <div className="noticeTools">
          <span role="status">{!page && loading?'Checking…':total?total+' unread':'All caught up'}</span>
          {total>0 && <button type="button" disabled={!page || saving || loading} onClick={()=>mark()}>Mark all read</button>}
          <button type="button" aria-label="Refresh notifications" disabled={saving || loading}
            onClick={()=>{list.current.scrollTop=0;load();}}><Icon name="refresh"/></button>
        </div>
        <div className="noticeScroll" ref={list}>
          {error && <p role="alert">{error}</p>}
          {page && !page.events.length && !error && <div className="noticeEmpty">
            <MailFlight/><h3>No updates yet</h3><p>{admin?'Orders, reports and appeals will appear here.':'Order and account updates will appear here.'}</p>
          </div>}
          {page?.events.map(row=><article key={row.id} className="noticeItem" data-unread={!row.read}>
            <a href={row.href} onClick={e=>follow(e,row)}>
              <i aria-hidden="true"><Icon name={row.type==='reports'?'flag':row.type==='appeals'?'inbox':row.type==='business'?'bag':'orders'}/></i>
              <span>
                <small>{displayText(row.title)}{!row.read && <span className="srOnly"> · Unread</span>}</small>
                <strong style={row.type==='appeals'?{display:'-webkit-box',WebkitLineClamp:4,WebkitBoxOrient:'vertical',overflow:'hidden'}:undefined}>{displayText(row.text)}</strong>
                {row.type==='appeals' && <small>View details</small>}
                {row.type==='business' && <small>View business</small>}
              </span>
              <time dateTime={row.at} title={new Date(row.at).toLocaleString()}>{age(row.at,page.asOf)}</time>
            </a>
            {!row.read && <button type="button" title="Mark as read" aria-label={'Mark as read · '+displayText(row.type==='orders'?row.text:row.title)}
              disabled={saving} onClick={()=>mark(row)}><Icon name="check"/></button>}
          </article>)}
          {page?.nextCursor && <button className="noticeMore" type="button" disabled={loading || saving}
            onClick={()=>load(page.nextCursor)}>{loading?'Loading…':'Older notifications'}</button>}
        </div>
        {admin || hasAppeals?<div style={{display:'grid',gridAutoFlow:'column',gridAutoColumns:'minmax(0,1fr)',flex:'none'}}>
          <a className="noticeOrders" href="/account?view=orders">My orders</a>
          {admin && <a className="noticeOrders" href="/account?view=reports">Reports</a>}
          <a className="noticeOrders" href={admin?'/account?view=review-appeals':'/account?view=appeals'}>Appeals</a>
        </div>:<a className="noticeOrders" href="/account?view=orders">View my orders <Icon name="right"/></a>}
      </div>
    </dialog>,document.body)}
  </>;
}
