import React,{useEffect,useRef,useState} from 'react';
import Icon from './Icon';
import {api} from './ui';
import {displayText} from './displayText';

const titles={ban:'Account banned',deleteBusiness:'Business removed',deleteProduct:'Listing removed',archive:'Listing archived'};
const statuses={open:'Can appeal',pending:'Under review',accepted:'Approved',declined:'Declined',reversed:'Reversed',expired:'Closed'};
const impact={
  ban:'This will lift the ban. The member will need to sign in again.',
  deleteBusiness:'This will restore the business, its listings, photos and custom design. Cancelled orders stay cancelled.',
  deleteProduct:'This will restore the listing and its photo. Cancelled requests stay cancelled.',
  archive:'This will lift the hold and return the listing to the market.',
};
const date=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dubai'});
const stamp=value=>date.format(new Date(value))+' GST';

function Letter(){
  return <svg className="appealLetter" viewBox="0 0 124 96" fill="none" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="64" cy="86" rx="48" ry="5" fill="#84afe8" opacity=".35"/>
    <g strokeWidth="2" stroke="#163b76" transform="rotate(-9 62 48)">
      <path d="M19 38 57 11Q62 8 68 11L106 38V73Q106 79 99 79H26Q19 79 19 73Z" fill="#3368d8"/>
      <rect x="31" y="14" width="63" height="58" rx="5" fill="#fff"/>
      <path d="M41 26h22m-22 9h40M41 43h31" stroke="#8bb7ff" strokeWidth="4"/>
      <path d="m19 38 44 24 43-24v36q0 5-6 5H25q-6 0-6-5z" fill="#a6ceff"/>
      <path d="M21 77 56 54q6-4 12 0l35 23" fill="#6da6f9"/>
      <path d="m33 74 16-10m5-3 1-.6" stroke="white" strokeWidth="3"/>
    </g>
    <path d="m111 5 3 9 8 3-8 3-3 9-3-9-8-3 8-3ZM10 46l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#2563eb"/>
  </svg>;
}

function AppealCard({row,admin,updated}){
  const [mode,setMode]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const text=useRef(null);
  const pending=row.status==='pending';
  const heading=admin?(mode==='accepted'?'Approve appeal':'Decline appeal'):'Appeal this decision';
  const chars=admin?500:1000;
  useEffect(()=>{if(mode)text.current?.focus();},[mode]);
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    if(!message.trim()){setError('Write a message before sending.');return;}
    setError('');setBusy(true);
    try{
      const path=(admin?'admin/':'')+'appeals/'+encodeURIComponent(row._id);
      await api(path,admin?{decision:mode,response:message.trim()}:{message:message.trim()});
      updated(admin?(mode==='accepted'?'Appeal approved. The decision was reversed.':'Appeal declined. Your reply was sent.'):'Appeal sent. You can check its progress here.');
    }catch(err){setError(err.message);setBusy(false);}
  }
  return <article className="caseCard appealCase" id={'case-'+row._id} tabIndex={-1}>
    <header><b>{statuses[row.status]}</b><time dateTime={row.created}>{stamp(row.created)}</time></header>
    <h2>{titles[row.action]}</h2>
    {row.action!=='ban' && <p className="appealName">{displayText(row.name)}</p>}
    {admin && <p>From {row.member!==row.user && displayText(row.member)+' · '}{row.user.startsWith('g.')?'Member '+row.user.slice(-8):'@'+row.user}</p>}
    <div className="appealReason"><strong>Reason</strong><p>{displayText(row.reason)}</p></div>
    {row.appealText && <div className="appealMessage">
      <strong>{admin?'Member’s appeal':'Your appeal'}</strong>
      <p>{displayText(row.appealText)}</p><small>{stamp(row.appealedAt)}</small>
    </div>}
    {row.response && <div className="appealMessage">
      <strong>{admin?'Reply to member':'Admin reply'}</strong><p>{displayText(row.response)}</p>
      <small>{stamp(row.reviewedAt)}</small>
    </div>}
    {!admin && row.status==='open' && row.deadline && <small>Appeal by {stamp(row.deadline)}. Cancelled orders won’t reopen.</small>}
    {row.status==='expired' && <p>The 30-day appeal window has closed.</p>}
    {!admin && pending && <p className="appealWait">Your appeal is with the admin. Check back here for a reply.</p>}
    {!mode && !admin && row.status==='open' && <div className="appealButtons">
      <button onClick={()=>setMode('appeal')}>Appeal decision</button>
    </div>}
    {!mode && admin && pending && <div className="appealButtons">
      <button onClick={()=>setMode('accepted')}>Approve</button>
      <button className="plain" onClick={()=>setMode('declined')}>Decline</button>
    </div>}
    {mode && <form onSubmit={submit} className="appealForm">
      <h3>{heading}</h3>
      <p>{admin?(mode==='accepted'?impact[row.action]:'The original action will stay in place. The member will see your reply.'):
        'Tell us what happened and why we should reconsider. Leave out passwords and private contact details.'}</p>
      <label><span className="fieldCaption">{admin?'Reply to member':'Your appeal'}</span>
        <textarea ref={text} required rows="4" maxLength={chars} value={message} disabled={busy}
          onChange={e=>setMessage(e.target.value)}/>
      </label>
      <small>{message.length} / {chars}</small>
      {error && <p role="alert">{error}</p>}
      <div className="appealButtons">
        <button disabled={busy}>{busy?'Sending…':admin?(mode==='accepted'?'Confirm approval':'Confirm decline'):'Send appeal'}</button>
        <button disabled={busy} className="plain" type="button" onClick={()=>{setMode('');setMessage('');setError('');}}>Cancel</button>
      </div>
    </form>}
  </article>;
}

export default function Appeals({admin=false,restricted=false}){
  const [rows,setRows]=useState(null),[history,setHistory]=useState(false),[message,setMessage]=useState('');
  const [error,setError]=useState(''),[version,reload]=useState(0);
  const top=useRef(null);
  useEffect(()=>{
    const req=new AbortController();
    setError('');
    api(admin?'admin/appeals':'appeals',undefined,req.signal).then(data=>{
      if(req.signal.aborted)return;
      const anchor=data.find(row=>'#case-'+row._id===location.hash);
      if(admin && !version && anchor)setHistory(anchor.status!=='pending');
      if(restricted)data.sort((a,b)=>Number(b.action==='ban' && ['open','pending','declined'].includes(b.status))-Number(a.action==='ban' && ['open','pending','declined'].includes(a.status)));
      setRows(data);
    }).catch(err=>{if(!req.signal.aborted)setError(err.message);});
    return ()=>req.abort();
  },[admin,restricted,version]);
  useEffect(()=>{
    if(rows && !version && location.hash.startsWith('#case-'))document.getElementById(location.hash.slice(1))?.focus();
  },[rows,version]);
  function refresh(notice=''){
    setMessage(notice);setRows(null);reload(v=>v+1);
    top.current?.focus();
    window.dispatchEvent(new Event('konnekt-notifications-change'));
  }
  const visible=admin?rows?.filter(row=>(row.status!=='pending')===history):rows;
  return <section className="reviewDesk appealDesk">
    <div className="appealBanner">
      <div>
        {!restricted && <a href={admin?'/account?view=admin':'/account'}>{admin?'Admin dashboard':'My profile'}</a>}
        <h1 ref={top} tabIndex={-1}>{admin?'Appeals':'Decisions & appeals'}</h1>
      </div>
      <Letter/>
    </div>
    {restricted && <p className="appealRestricted">Your account is banned. You can read decisions and appeal here. If approved, sign in again to regain access.</p>}
    <div className="appealTools">
      {admin?<div className="caseTabs">
        <button aria-pressed={!history} onClick={()=>setHistory(false)}>Pending</button>
        <button aria-pressed={history} onClick={()=>setHistory(true)}>Reviewed</button>
      </div>:<strong>Private inbox</strong>}
      <button type="button" className="plain" onClick={()=>refresh()} aria-label="Refresh appeals"><Icon name="refresh"/></button>
    </div>
    {message && <p className="deskNote" role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p role="status">Loading appeals…</p>}
    {visible?.length===0 && <p className="caseCard">{admin?(history?'No reviewed appeals yet.':'No appeals awaiting review.'):'No decisions in your inbox.'}</p>}
    {visible?.map(row=><AppealCard key={row._id} row={row} admin={admin} updated={refresh}/>)}
  </section>;
}
