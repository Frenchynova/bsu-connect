import {CoffeeBreak} from './DeskArt';
import {displayText} from './displayText';
import Icon from './Icon';
import React,{useState,useEffect,useRef} from 'react';
import QRCode from 'qrcode';
import {api,Form} from './ui';
import {passAddress} from './SharedPass';
const campusDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dubai'});
export function GroupInvite({group,refresh}){
 const [qr,setQR]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [lifetime,setLifetime]=useState('168');
 const [sending,setSending]=useState(false),[sent,setSent]=useState(''),[sendError,setSendError]=useState('');
 const url=group.code?location.origin+'/groups?invite='+encodeURIComponent(group.code):'';
 const expiry=group.invite?.expiresAt;
 const active=Boolean(url && (group.invite?.active ?? true));
 useEffect(()=>{
  let current=true;
  setQR('');
  if(active)QRCode.toDataURL(url,{width:176}).then(src=>{if(current)setQR(src)}).catch(()=>{});
  return ()=>{current=false;};
 },[url,active]);
 async function copy(value,label){
  try{await navigator.clipboard.writeText(value);setMessage(label+' copied.');}
  catch{setMessage('Select the '+label.toLowerCase()+' field to copy it.');}
 }
 async function send(event){
  event.preventDefault();
  const form=event.currentTarget;
  const handle=new FormData(form).get('handle').trim().replace(/^@/,'').toLowerCase();
  setSent('');setSendError('');setSending(true);
  try{
   await api('groups/'+group.id+'/invitations',{handle});
   setSent('Invitation sent to @'+handle+'.');
   form.reset();
  }catch(e){setSendError(e.message);}
  finally{setSending(false);}
 }
 async function change(revoke){
  if(active && !confirm(revoke?'Revoke the link and all pending invitations?':'Replace this link and cancel all pending invitations?'))return;
  setBusy(true);
  setSent('');setSendError('');
  setError('');
  setMessage('');
  try{
   await api('groups/'+group.id+(revoke?'/invite/revoke':'/rotate'),revoke?{}:{ttlHours:Number(lifetime)});
   await refresh();
   setMessage(revoke?'Invitation revoked.':'New invitation created.');
  }catch(error){setError(error.message);}
  finally{setBusy(false);}
 }
 return <details id="group-invite" className="groupInvite" tabIndex={-1}>
  <summary>Invite friends</summary>
  <p>{active?(expiry?'Active until '+campusDate.format(new Date(expiry))+' GST.':'This invitation is active.'):expiry && Date.parse(expiry)<=Date.now()?'This invitation has expired.':'There is no active invitation.'}</p>
  {active && <form className="sendInvite" onSubmit={send}>
   <label>Invite by username
    <input name="handle" required placeholder="@username" autoCapitalize="none" spellCheck={false}
     autoComplete="off" maxLength={27} disabled={sending || busy}
     onChange={()=>{setSent('');setSendError('');}}/>
   </label>
   <button type="submit" disabled={sending || busy}>{sending?'Sending…':'Send invite'}</button>
   {sent && <p role="status"><Icon name="check"/> {sent}</p>}
   {sendError && <p role="alert">{sendError}</p>}
  </form>}
  {active && <div className="inviteSheet">
   {qr && <img src={qr} alt="Group invitation QR code" width="100" height="100"/>}
   <div>
    <label>Invitation link<input readOnly value={url} onFocus={event=>event.target.select()}/></label>
    <label>Invite code<input readOnly value={group.code} onFocus={event=>event.target.select()}/></label>
    <div className="groupTools"><button className="plain" onClick={()=>copy(url,'Link')}>Copy link</button>
     <button className="plain" onClick={()=>copy(group.code,'Code')}>Copy code</button></div>
   </div>
  </div>}
  <div className="inviteAdmin groupTools">
   <label>Link expires after<select value={lifetime} onChange={event=>setLifetime(event.target.value)}>
    <option value="24">1 day</option><option value="168">7 days</option><option value="720">30 days</option>
   </select></label>
   <button disabled={busy || sending} onClick={()=>change(false)}>{active?'Replace invitation':'Create invitation'}</button>
   {active && <button className="dangerAction" disabled={busy || sending} onClick={()=>change(true)}>Revoke invitation</button>}
  </div>
  {message && <p role="status">{message}</p>}
  {error && <p role="alert">{error}</p>}
 </details>;
}
export function calendar(o){
 const escape=s=>String(s).replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replace(/\r?\n/g,'\\n');
 const time=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Konnekt//Outings//EN','BEGIN:VEVENT','UID:'+o._id+'@bsu-connect','DTSTAMP:'+time(Date.now()),'DTSTART:'+time(o.time),'SUMMARY:'+escape(o.title),'LOCATION:'+escape(o.place),'DESCRIPTION:'+escape(o.note||''),'END:VEVENT','END:VCALENDAR'].join('\r\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/calendar'}));const a=document.createElement('a');a.href=url;a.download='campus-outing.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}

const reviewActions={
 dismiss:{label:'Dismiss report',notice:'Report dismissed.'},
 hide:{label:'Hide campus pass',notice:'Campus pass hidden.'},
 restore:{label:'Restore sharing',notice:'Moderation hold removed.'},
};

function PassReportDecision({report,resolve}){
 const [action,setAction]=useState('');
 const actions=report.status==='Hidden'?['restore']:['dismiss','hide'];
 return <article>
  <h3>Campus pass · {report.name}</h3>
  <p>{report.reason}</p>
  {report.status==='Open' && <p><a href={passAddress(report.pass)}>View campus pass <Icon/></a></p>}
  {report.status==='Hidden' && <p>Sharing is paused.</p>}
  {report.decisions?.length>0 && <details>
   <summary>Review history</summary>
   <ul>{[...report.decisions].reverse().map((decision,index)=><li key={index}>
    <strong>{reviewActions[decision.action].label}</strong> · {decision.actor} · <time dateTime={decision.at}>{campusDate.format(new Date(decision.at))} GST</time>
    {decision.reportedReason!==report.reason && <p><strong>Reported concern</strong> {decision.reportedReason}</p>}
    <p>{decision.reason}</p>
   </li>)}</ul>
  </details>}
  {report.status!=='Resolved' && !action && <div className="groupTools">
   {actions.map(value=><button type="button" className="plain" key={value} onClick={()=>setAction(value)}>{reviewActions[value].label}</button>)}
  </div>}
  {action && <Form title={reviewActions[action].label} submit={reviewActions[action].label} cancel={()=>setAction('')}
    onSave={async ({reason})=>{
     await resolve(report,{action,reason,revision:report.revision??0},reviewActions[action].notice);
     setAction('');
    }}>
   <label>Review reason<textarea name="reason" required maxLength={200} rows={3}/></label>
  </Form>}
 </article>;
}

function ProductReportDecision({report,resolve}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function review(archive){
  setBusy(true);
  setError('');
  try{await resolve(report,{archive},archive?'Product archived.':'Report dismissed.');}
  catch(error){setError(error.message);}
  finally{setBusy(false);}
 }
 return <article>
  <h3>Product · {report.name}</h3>
  <p>{report.reason}</p>
  <div className="groupTools">
   <button type="button" className="plain" disabled={busy} onClick={()=>review(false)}>Dismiss report</button>
   <button type="button" className="dangerAction" disabled={busy} onClick={()=>review(true)}>Archive product</button>
  </div>
  {error && <p role="alert">{error}</p>}
 </article>;
}

function ModerationQueue(){
 const [reports,setReports]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const heading=useRef(null);
 useEffect(()=>{
  let current=true;
  api('reports?history=1').then(data=>{if(current)setReports(data);}).catch(error=>{if(current)setError(error.message);});
  return ()=>{current=false;};
 },[]);

 async function resolve(report,fields,message){
  const {report:updated}=await api('reports/'+encodeURIComponent(report._id)+'/resolve',fields);
  setReports(current=>updated?current.map(item=>item._id===report._id?updated:item):current.filter(item=>item._id!==report._id));
  setNotice(message);
  heading.current?.focus({preventScroll:true});
 }

 const active=reports?.filter(report=>report.status!=='Resolved');
 const reviewed=reports?.filter(report=>report.status==='Resolved');
 return <section aria-labelledby="moderation-heading">
  <h2 id="moderation-heading" tabIndex={-1} ref={heading}>Moderation queue</h2>
  {notice && <p role="status">{notice}</p>}
  {error && <p role="alert">{error}</p>}
  {!reports && !error && <p role="status">Loading reports…</p>}
  {active && !active.length && <p>No open reports or hidden passes.</p>}
  {active?.map(report=>report.kind==='pass'?
   <PassReportDecision key={report._id} report={report} resolve={resolve}/>:
   <ProductReportDecision key={report._id} report={report} resolve={resolve}/>)}
  {reviewed?.length>0 && <details>
   <summary>Reviewed campus passes</summary>
   {reviewed.map(report=><PassReportDecision key={report._id} report={report}/>)}
  </details>}
 </section>;
}

export function CampusDesk({data,profile}){
 const {next,polls}=data;
 const [unread,setUnread]=useState(0);
 useEffect(()=>{
   let active=true;
   const sync=event=>{active=false;setUnread(event.detail.outings);};
   window.addEventListener('konnekt-unread',sync);
   api('activity?limit=1').then(result=>{if(active)setUnread(result.unreadCount);}).catch(()=>{});
   return ()=>{active=false;window.removeEventListener('konnekt-unread',sync);};
 },[]);
 return <>
  <section className="deskAgenda">
   <h2>Next up<CoffeeBreak/></h2>
   {next?<a className="deskRow nextPlan" href={'/groups?id='+next.group+'&outing='+next.id}>
     <strong>{displayText(next.title)}</strong><Icon/>
     <span>{displayText(next.place)} · <time dateTime={next.time}>{campusDate.format(new Date(next.time))} GST</time></span>
   </a>:<a className="back" href="/groups">Plan an outing <Icon/></a>}
   {polls.map(p=><a className="deskRow" key={p.id} href={'/groups?id='+p.group+'#poll-'+p.id}>Vote on {displayText(p.title)} <Icon name="right"/></a>)}
   <div className="agendaLinks">
    <a className="plain" href="/groups?view=inbox">Plan updates{unread?' ('+unread+' unread)':''} <Icon/></a>
    <a className="plain" href="/groups?view=inbox&tab=invites">Invites <Icon/></a>
   </div>
  </section>
  {profile?.moderator && <ModerationQueue/>}
 </>;
}
