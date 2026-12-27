import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {api} from './ui';
import {displayText} from './displayText';
import Icon from './Icon';
import {MailFlight} from './MailFlight';

const tabs={all:'All',orders:'Orders',invites:'Invites',outings:'Outings'};
const icons={orders:'orders',invites:'inbox',outings:'calendar'};
const empty={
  all:['All quiet for now','Orders, group invites and plan changes will appear here.'],
  orders:['No order news','New requests and order decisions will appear here.'],
  invites:['No open invites','Invitations sent to your username will appear here.'],
  outings:['No plan updates','You’ll see new plans, polls and changes from your groups here.'],
};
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

export default function Notifications({user,soundCue}){
  const [open,setOpen]=useState(false);
  const [type,setType]=useState('all');
  const [page,setPage]=useState(null);
  const [total,setTotal]=useState(0);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const last=useRef(null),request=useRef(null),sheet=useRef(null),list=useRef(null);
  const expanded=useRef(false);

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
    const query=new URLSearchParams(summary?{summary:'1'}:{type});
    if(before)query.set('before',before);
    try{
      const next=await api('notifications?'+query,undefined,signal);
      if(signal.aborted)return;
      if(next.user!==user){location.reload();return;}
      const old=last.current;
      if(old){
        if(next.counts.invites!==old.counts.invites)window.dispatchEvent(new Event('konnekt-invites-updated'));
        if(Object.keys(next.counts).some(key=>next.counts[key]>old.counts[key]) ||
          (next.latest && next.latest>old.asOf))soundCue('notification');
      }
      last.current={counts:next.counts,asOf:next.asOf};
      setTotal(next.unreadCount);
      window.dispatchEvent(new CustomEvent('konnekt-unread',{detail:next.counts}));
      setError('');
      if(summary)return;
      if(before){
        expanded.current=true;
        setPage(current=>({...next,events:[...new Map([...current.events,...next.events].map(row=>[row.id,row])).values()]}));
      }else{
        expanded.current=false;
        setPage(next);
      }
    }catch(e){
      if(!signal.aborted)setError(e.message);
    }finally{if(!signal.aborted)setLoading(false);}
  },[open,type,user,soundCue]);

  useEffect(()=>{
    setPage(null);
    expanded.current=false;
    let refreshTimer;
    const refresh=()=>load('',true);
    const change=()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,180);};
    const resume=event=>{if(event.persisted)refresh();};
    load();
    // Do not jump a student back to the top while they are reading older items.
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
    setOpen(false);setPage(null);setType('all');setError('');
  }
  async function mark(row){
    if(saving)return;
    setSaving(true);
    setError('');
    request.current?.abort();
    try{
      const body=row?{ids:[row.id]}:{through:page.asOf};
      const result=await api('notifications/read',{...body,user});
      const matched=event=>result.through?event.at<=result.through:result.readIds.includes(event.id);
      setPage(current=>current && {...current,events:current.events.map(e=>matched(e)?{...e,read:true}:e)});
      const count=result.through?0:Math.max(0,total-result.readIds.length);
      setTotal(count);
      window.dispatchEvent(new CustomEvent('konnekt-notifications-read',{detail:result}));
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
    // A hash alone cannot reopen an item hidden by a local order filter.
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
          <BellSticker/><h2 id="notice-title">Notifications</h2>
          <button type="button" aria-label="Close notifications" onClick={close}><Icon name="close"/></button>
        </div>
        <div className="noticeTabs" role="group" aria-label="Filter notifications">
          {Object.entries(tabs).map(([key,label])=><button type="button" key={key} aria-pressed={type===key}
            onClick={()=>{if(type!==key){setPage(null);setType(key);}}}>{label}</button>)}
        </div>
        <div className="noticeTools">
          <span role="status">{!page && loading?'Checking…':total?total+' unread':'All caught up'}</span>
          {total>0 && <button type="button" disabled={!page || saving || loading} onClick={()=>mark()}>Mark all read</button>}
          <button type="button" aria-label="Refresh notifications" disabled={saving || loading}
            onClick={()=>{list.current.scrollTop=0;load();}}><Icon name="refresh"/></button>
        </div>
        <div className="noticeScroll" key={type} ref={list}>
          {error && <p role="alert">{error}</p>}
          {page && !page.events.length && !error && <div className="noticeEmpty">
            <MailFlight/><h3>{empty[type][0]}</h3><p>{empty[type][1]}</p>
          </div>}
          {page?.events.map(row=><article key={row.id} className="noticeItem" data-unread={!row.read}>
            <a href={row.href} onClick={e=>follow(e,row)}>
              <i aria-hidden="true"><Icon name={icons[row.type]}/></i>
              <span>
                <small>{displayText(row.title)}<span className="srOnly"> · {tabs[row.type]}{!row.read?' · Unread':''}</span></small>
                <strong>{displayText(row.text)}</strong>
              </span>
              <time dateTime={row.at} title={new Date(row.at).toLocaleString()}>{age(row.at,page.asOf)}</time>
            </a>
            {!row.read && <button type="button" title="Mark as read" aria-label={'Mark as read · '+displayText(row.text)}
              disabled={saving} onClick={()=>mark(row)}><Icon name="check"/></button>}
          </article>)}
          {page?.nextCursor && <button className="noticeMore" type="button" disabled={loading || saving}
            onClick={()=>load(page.nextCursor)}>{loading?'Loading…':'Older notifications'}</button>}
        </div>
      </div>
    </dialog>,document.body)}
  </>;
}
