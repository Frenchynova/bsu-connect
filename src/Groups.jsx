import React, { useEffect, useState } from 'react';
import { api, Field, Form } from './ui';
import {GroupInvite,calendar} from './Campus';
import CounterScene from './CounterScene';
import {StudentPassLink} from './SharedPass';

const dubaiTimezone='Asia/Dubai';
const dubaiDateTime=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:dubaiTimezone});
const dubaiDate=new Intl.DateTimeFormat('en-GB',{month:'short',day:'numeric',timeZone:dubaiTimezone});
const dubaiInputTime=value=>new Date(new Date(value).getTime()+4*60*60*1000).toISOString().slice(0,16);
const toUTC=value=>new Date(value+'+04:00').toISOString();
const displayTime=value=>dubaiDateTime.format(new Date(value))+' GST';

function PollForm({save,cancel,visit,visitUnavailable,poll}){
  const [count,setCount]=useState(poll?.options.length || 2);
  return <Form title={poll?'Reschedule poll':'Ask the group'} submit={poll?'Save new options':'Open poll'} cancel={cancel} onSave={fields=>save({
    title:fields.title,options:Array.from({length:count},(_,i)=>({place:fields['place'+i],time:toUTC(fields['time'+i])}))
  })}>
    {poll && <p>Replacing the options clears existing votes for <strong>{poll.title}</strong>. Members can vote again.</p>}
    {visit && <p>Planning a visit for <strong>{visit.name}</strong>.</p>}
    {visitUnavailable && <p role="status">The linked product is unavailable. You can still plan a visit.</p>}
    {!poll && <Field label="Poll title" name="title" defaultValue={visit?('Visit '+visit.name).slice(0,80):''} maxLength={80}/>}
    <p className="timeHelp">Choose times in Dubai (GST, UTC+4).</p>
    {Array.from({length:count},(_,i)=><div className="pollOption" key={i}>
      <Field label={'Place '+(i+1)} name={'place'+i} maxLength={140} defaultValue={poll?.options[i]?.place || visit?.pickup?.slice(0,140)}/>
      <Field label={'Local date and time '+(i+1)} name={'time'+i} type="datetime-local" min={dubaiInputTime(Date.now())}/>
    </div>)}
    <button type="button" className="plain" onClick={()=>setCount(count===2?3:2)}>{count===2?'Add third option':'Remove third option'}</button>
  </Form>;
}
export default function Groups({ user, signIn }) {
  const params=new URLSearchParams(location.search);
  const visitId=params.get('visit'),groupId=params.get('id'),outingId=params.get('outing');
  const invitesHref='/groups?view=inbox&tab=invites'+(visitId?'&visit='+encodeURIComponent(visitId):'');
  const [ticket,setTicket]=useState('');
  const [visit,setVisit]=useState(null),[past,setPast]=useState(false);
  const [groups, setGroups] = useState([]);
  const [group, setGroup] = useState(null);
  const [form, setForm] = useState(user && params.get('action')==='create' ? 'create' : '');
  const [editing,setEditing]=useState(null),[editingPoll,setEditingPoll]=useState(null);
  const [stamped,setStamped]=useState('');
  const [feedback,setFeedback]=useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opening,setOpening]=useState(Boolean(user && (groupId || visitId)));
  async function loadGroups() { setGroups(await api('groups')); }
  useEffect(() => {
    let active=true;
    setGroup(null);
    if (!user) return;
    loadGroups().catch(e=>{if(active)setError(e.message);});
    const groupRequest=groupId ? api('groups/'+encodeURIComponent(groupId)) : Promise.resolve(null);
    const visitRequest=visitId ? api('listings').then(data=>data.businesses.flatMap(shop=>shop.products)
      .find(product=>product._id===visitId && product.availability!=='Archived')).catch(()=>null) : Promise.resolve(null);
    if(groupId || visitId){
      setOpening(true);
      Promise.all([groupRequest,visitRequest]).then(([selectedGroup,product])=>{
        if(!active)return;
        setVisit(product || null);
        if(selectedGroup){
          setGroup(selectedGroup);
          setForm(visitId?'poll':'');
        }
      }).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setOpening(false);});
    }
    return ()=>{active=false;};
  }, [user,groupId,visitId]);
  useEffect(()=>{
    if(!group || form)return;
    let active=true;
    const tick=async()=>{if(document.hidden)return;try{const latest=await api('groups/'+group.id);if(active)setGroup(latest);}catch(e){if(active){setError(e.message);if(e.message==='Group unavailable.')setGroup(null);}}};
    const timer=setInterval(tick,12000);
    return ()=>{active=false;clearInterval(timer);};
  },[group?.id,form]);
  const [featured,setFeatured]=useState([]);
  useEffect(()=>{
    let active=true;
    if(!user || group){setFeatured([]);return;}
    Promise.all(groups.map(g=>api('groups/'+g.id).catch(()=>null))).then(details=>{
      const summaries=details.filter(Boolean).flatMap(g=>{
        const plans=g.outings.filter(o=>!o.cancelled && Date.parse(o.time)>Date.now()).map(o=>({
          kind:'plan',groupName:g.name,time:o.time,id:o._id,title:o.title,meta:g.name+' · '+dubaiDate.format(new Date(o.time)),
          href:'/groups?id='+g.id+'&outing='+o._id
        }));
        const polls=g.polls.filter(p=>p.status==='open').map(p=>({
          kind:'poll',groupName:g.name,time:p.options.filter(option=>!option.expired).map(option=>option.time).sort()[0],
          id:p.id,title:p.title,meta:'Open poll · '+g.name,href:'/groups?id='+g.id+'#poll-'+p.id
        }));
        return [...plans,...polls];
      });
      const list=summaries.sort((a,b)=>a.time.localeCompare(b.time)).slice(0,6);
      if(active)setFeatured(list.map(item=>({...item,open:()=>location.assign(item.href)})));
    });
    return ()=>{active=false;};
  },[groups,group?.id,user]);
  function groupAction(action){if(!user)return signIn('/groups?action='+action);setForm(action);}
  const actions=[
    {id:'create',title:'Start a group',meta:'Private planning',open:()=>groupAction('create')},
    {id:'join',title:'Join your friends',meta:'Group invitation',open:()=>location.assign(invitesHref)},
    {id:'groups',title:'Your groups',meta:'Group directory',open:()=>document.getElementById('my-groups')?.scrollIntoView()}
  ];
  const stations=featured.length?[...featured.slice(0,3),...actions.slice(0,Math.max(0,3-featured.length))]:actions;
  useEffect(()=>{
    if(!group || !location.hash)return;
    const target=document.getElementById(location.hash.slice(1));
    if(target?.tagName==='DETAILS')target.open=true;
    target?.scrollIntoView({block:'start'});
    target?.focus({preventScroll:true});
  },[group?.id]);
  async function open(id) { setGroup(await api('groups/' + id)); setForm(''); setError(''); }
  async function changeGroup(fields) {
    const group = await api('groups', fields);
    const destination=new URLSearchParams({id:group.id});
    if(visitId)destination.set('visit',visitId);
    location.replace('/groups?'+destination);
  }
  async function changePlan(path,body){
    setBusy(true);
    try{
      await api('groups/'+group.id+'/'+path,body);
      if(path.endsWith('/confirm')){setPast(false);setTicket(path.split('/')[1]);}
      await open(group.id);
      if(path.endsWith('/close'))setPast(true);
    }
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function respond(id, answer) {
    setBusy(true);
    try { await api('groups/' + group.id + '/outings/' + id + '/rsvp', { answer }); await open(group.id); setStamped(answer==='Going'?id:''); setFeedback('RSVP saved · '+answer); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const visibleOutings=group?.outings.filter(outing=>outingId
    ? outing._id===outingId
    : Boolean(outing.cancelled || Date.parse(outing.time)<=Date.now())===past) || [];
  const visiblePolls=group?.polls.filter(poll=>location.hash==='#poll-'+poll.id || (poll.status==='closed')===past) || [];
  function memberName(handle){
    const name=group?.profiles?.[handle];
    if(typeof name==='string' && name && name!==handle)return name;
    return handle.startsWith('g.')?'Campus student':'@'+handle;
  }
  return <>
    <nav className="outingsQuick" aria-label="Outings shortcuts">
      <a href="/groups?view=inbox" className="outingsInboxLink"><span aria-hidden="true">&#9993;</span> Outings inbox <b aria-hidden="true">↗</b></a>
      <a href={invitesHref} className="plain">Invites ↗</a>
    </nav>
    {error && <p role="alert">{error}</p>}
    {feedback && <div className="saveNotice" role="status">{feedback}<button aria-label="Dismiss confirmation" onClick={()=>setFeedback('')}>×</button></div>}
    {user && opening ? <p role="status">{groupId?'Opening group…':'Finding the linked product…'}</p> : group ? <>
      <a className="back" href="/groups">← My groups</a>
      <section className="detail"><small>Private group</small><h1>{group.name}</h1>
      <ul className="studentRoster" aria-label="Group members">{group.members.map(handle=><li key={handle}>
        <StudentPassLink handle={handle} summary={group.passes?.[handle]} name={memberName(handle)}/>
      </li>)}</ul>
      <details><summary>Manage membership</summary>{group.members.map(m=><div key={m} className="memberRow">
        {memberName(m)} {m!==user && group.owner===user && ['remove','transfer'].map(action=><button key={action}
          onClick={async()=>{
            const question=action==='remove'?'Remove '+memberName(m)+'?':'Transfer ownership to '+memberName(m)+'?';
            if(!confirm(question))return;
            try{await api('groups/'+group.id+'/membership',{action,target:m});await open(group.id);}catch(e){setError(e.message);}
          }}>{action==='remove'?'Remove':'Transfer ownership'}</button>)}
      </div>)}
      {group.owner!==user && <button onClick={async()=>{if(!confirm('Leave this group?'))return;try{await api('groups/'+group.id+'/membership',{action:'leave',target:user});location.assign('/groups');}catch(e){setError(e.message);}}}>Leave group</button>}</details>
      {group.owner===user && <GroupInvite group={group} refresh={()=>open(group.id)}/>}</section>
      {group.activity?.length>0 && <details><summary>Group timeline</summary>{group.activity.map((e,i)=><p key={i}>{e.text} · {new Date(e.at).toLocaleString()}</p>)}</details>}
      {outingId && <a className="back" href={'/groups?id='+group.id}>← All group plans</a>}
      {!outingId && <><div className="row"><h2>Outing plans</h2><button onClick={() => {setEditing(null);setForm('outing');}}>+ Plan outing</button></div>
      <div className="groupTools"><button className="plain" onClick={()=>setForm('poll')}>Start a poll</button> <button className="back" onClick={()=>open(group.id).catch(e=>setError(e.message))}>Refresh plans</button></div>
      {form==='poll' && <PollForm visit={visit} visitUnavailable={Boolean(visitId && !visit)} cancel={()=>setForm('')} save={async fields=>{await api('groups/'+group.id+'/polls',{...fields,product:visit?._id});await open(group.id);}}/>}
      {visiblePolls.map(p=><article key={p.id} id={'poll-'+p.id} className="outing pollCard" tabIndex={-1}>
        <small>{p.status==='closed'?'Closed poll':p.status==='expired'?'Options expired':'Group vote'}</small><h3>{p.title}</h3>
        {p.status==='expired' && <p>All proposed times have passed. The organiser can add new options or close the poll.</p>}
        {p.options.map((option,i)=><div key={i} className="ballotRow">
          <div><strong>{option.place}</strong><small>{displayTime(option.time)} · {p.totals[i]} works · {p.maybe?.[i]||0} maybe</small></div>
          {p.status==='closed' || option.expired ? <small>{p.status==='closed'?'Voting closed':'Time passed'}</small> :
          <div className="voteChoices" role="group" aria-label={'Availability for '+option.place+' at '+displayTime(option.time)}>
            {['Works','Maybe','Cannot'].map(answer=><button key={answer} disabled={busy} aria-pressed={p.answers?.[i]===answer || (!Object.keys(p.answers||{}).length && p.mine===i && answer==='Works')}
              onClick={()=>changePlan('polls/'+p.id+'/vote',{choice:i,answer})}>{answer}</button>)}
          </div>}
          {option.canConfirm &&
            <button disabled={busy} onClick={()=>changePlan('polls/'+p.id+'/confirm',{choice:i})}>Confirm outing</button>}
        </div>)}
        {p.status!=='closed' && <div className="groupTools planManagement">
          {p.owner===user && <>
            <button className="plain" disabled={busy} onClick={()=>{setEditingPoll(p);setForm('reschedule');}}>Reschedule poll</button>
            <button className="dangerAction" disabled={busy} onClick={()=>{if(confirm('Close this poll for everyone?'))changePlan('polls/'+p.id+'/close',{});}}>Close poll</button>
          </>}
          {p.canTakeOver && <button className="plain" disabled={busy} onClick={()=>changePlan('polls/'+p.id+'/takeover',{})}>Take over poll</button>}
        </div>}
        {form==='reschedule' && editingPoll?.id===p.id && <PollForm poll={p} cancel={()=>setForm('')} save={async fields=>{
          await api('groups/'+group.id+'/polls/'+p.id+'/reschedule',{options:fields.options});
          await open(group.id);
          setFeedback('Poll rescheduled. Members can vote again.');
        }}/>}
      </article>)}
      </>}
      {form === 'outing'  && <Form key={editing?._id || 'new'} title={editing?'Edit outing':'Plan an outing'} submit="Save plan" cancel={() => setForm('')} onSave={async f => {
        await api('groups/' + group.id + '/outings'+(editing?'/'+editing._id+'/edit':''), { ...f, time:toUTC(f.time) });
        setForm(''); await open(group.id);
      }}><Field label="Outing name" name="title" maxLength={80} defaultValue={editing?.title}/><Field label="Meeting place" name="place" maxLength={140} defaultValue={editing?.place}/>
      <Field label="Meeting note" name="note" required={false} maxLength={200} defaultValue={editing?.note}/><Field label="Dubai date and time (GST, UTC+4)" name="time" type="datetime-local" min={dubaiInputTime(Date.now())} defaultValue={editing?dubaiInputTime(editing.time):''}/></Form>}
      {!outingId && <button className="back" onClick={()=>setPast(!past)}>{past?'Upcoming plans':'Past and cancelled plans'}</button>}
      {!visibleOutings.length && <p className="empty">{outingId?'Outing unavailable.':past?'No past or cancelled outings.':'No upcoming outings. Plan one or confirm a group poll.'}</p>}
      {visibleOutings.map(o => <article className={'outing'+(ticket===o._id?' newTicket':'')} key={o._id}><small>{displayTime(o.time)}</small>
        <h3><a href={'/groups?id='+group.id+'&outing='+o._id}>{o.title}</a></h3>{o.product && <a href={'/?product='+o.product}>View campus find →</a>}<div className="outingStudent">{o.place} <span aria-hidden="true">·</span> Planned by <StudentPassLink handle={o.owner} summary={group.passes?.[o.owner]} name={memberName(o.owner)} showPhoto={false}/></div>
        {o.note && <p>{o.note}</p>}{!o.cancelled && Date.parse(o.time)>Date.now() && <div className="buttonRail"><button onClick={()=>calendar(o)}>Add to calendar</button><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(o.place+' Ras Al Khaimah')}>Find meeting point ↗</a></div>}
        {o.cancelled ? <strong className="stock">Cancelled · RSVP closed</strong> : Date.parse(o.time)<=Date.now()?<strong>Completed</strong>:<>
        <div className="groupTools planManagement">
          {o.owner===user && <>
            <button className="plain editPlan" onClick={()=>{setEditing(o);setForm('outing');}}>Edit outing</button>
            <button className="dangerAction" disabled={busy} onClick={()=>{if(confirm('Cancel this outing for everyone?'))changePlan('outings/'+o._id+'/cancel',{});}}>Cancel outing</button>
          </>}
          {o.canTakeOver && <button className="plain" disabled={busy} onClick={()=>changePlan('outings/'+o._id+'/takeover',{})}>Take over outing</button>}
        </div>
        <small>{o.replies.filter(r=>r.answer==='Going').length} going</small>
        {o.replies.some(r=>r.user===user && r.answer==='Going') && <strong className={'stamp '+(stamped===o._id?'land':'')}>Going</strong>}
        <div className="chips" aria-label="Your RSVP">{['Going','Maybe','Declined'].map(a =>
          <button disabled={busy} aria-pressed={o.replies.some(r => r.user === user && r.answer === a)} key={a} onClick={() => respond(o._id,a)}>{a}</button>)}</div>
        {!!o.replies.length && <ul className="outingReplies" aria-label="Responses">{o.replies.map(reply=><li key={reply.user}>
          <StudentPassLink handle={reply.user} summary={group.passes?.[reply.user]} name={memberName(reply.user)} showPhoto={false}/> <span>{reply.answer}</span>
        </li>)}</ul>}
      </>}</article>)}
    </> : <>
      <CounterScene outing items={stations}><button className="cream" onClick={() => user ? setForm('create') : signIn('/groups?action=create')}>+ Create a group</button></CounterScene>
      {featured.some(s=>s.kind) && <section className="planLedger" aria-label="Group activity"><h2>On the board</h2><div>{featured.filter(s=>s.kind).map(s=><button key={s.id} onClick={s.open}><small>{s.kind==='poll'?'Open poll':dubaiDate.format(new Date(s.time))}</small><strong>{s.title}</strong><span>{s.groupName} ↗</span></button>)}</div></section>}
      <div className="row"><h2 id="my-groups">My groups</h2><a className="plain" href={invitesHref}>Join with a code ↗</a></div>
      {!user && groupId && <button onClick={()=>signIn(location.pathname+location.search+location.hash)}>Sign in to open this group</button>}
      {form==='create' && <Form title="Create a private group" submit="Create group" onSave={changeGroup} cancel={()=>setForm('')}>
        <Field label="Group name" name="name" maxLength={60}/>
      </Form>}
      {!user ? <div className="empty">Your groups and invitations are private. {!groupId && <button className="plain" onClick={()=>signIn('/groups')}>Sign in to view groups</button>}</div> : groups.length ?
        <div className="groupDirectory">{groups.map(g => <a key={g.id} href={'/groups?id='+g.id+(visit?'&visit='+encodeURIComponent(visit._id):'')}><i aria-hidden="true">{g.name.trim().slice(0,1)}</i><span><small>Private group</small><strong>{g.name}</strong></span><b aria-hidden="true">↗</b></a>)}</div>
        : !error && <p className="empty">Your groups will appear here. Create one or join with a friend’s invite code.</p>}
    </>}
  </>;
}
