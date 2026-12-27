import {displayText} from './displayText';
import Icon from './Icon';
import React, { useEffect, useRef, useState } from 'react';
import { api, Field, Form } from './ui';
import {GroupInvite,calendar} from './Campus';
import CounterScene from './CounterScene';
import SummitArt from './SummitArt';
import ConfirmDelete from './ConfirmDelete';
import {StudentPassLink} from './SharedPass';

const dubaiTimezone='Asia/Dubai';
const dubaiDateTime=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:dubaiTimezone});
const dubaiDate=new Intl.DateTimeFormat('en-GB',{month:'short',day:'numeric',timeZone:dubaiTimezone});
const dubaiInputTime=value=>new Date(new Date(value).getTime()+4*60*60*1000).toISOString().slice(0,16);
const toUTC=value=>new Date(value+'+04:00').toISOString();
const displayTime=value=>dubaiDateTime.format(new Date(value))+' GST';
const spots=[
  {name:'Jebel Jais',idea:'Mountain drive',detail:'Views'},
  {name:'Al Qawasim Corniche',idea:'Sunset walk',detail:'Waterfront'},
  {name:'Al Jazeera Al Hamra',idea:'Photo walk',detail:'Heritage'}
];

// Build calendar keys in Dubai time regardless of the device's timezone.
function PlanCalendar({plans,day,choose}){
  const today=dubaiInputTime(Date.now()).slice(0,10);
  const [cursor,setCursor]=useState(()=>new Date((day || today).slice(0,7)+'-01T00:00Z'));
  const year=cursor.getUTCFullYear(),month=cursor.getUTCMonth();
  const shift=delta=>{
    choose('');
    setCursor(new Date(Date.UTC(year,month+delta,1)));
  };
  const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  const monthLabel=cursor.toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  const byDate=new Map();
  for(const item of plans){
    const key=dubaiInputTime(item.time).slice(0,10);
    if(!byDate.has(key))byDate.set(key,[]);
    byDate.get(key).push(item);
  }
  const prefix=cursor.toISOString().slice(0,7);
  const active=day || (today.startsWith(prefix)?today:'');
  const entries=active?(byDate.get(active) || []):plans.filter(item=>dubaiInputTime(item.time).startsWith(prefix));
  return <section className="planCalendar" id="outing-calendar" tabIndex={-1} aria-label="Outings calendar">
    <div className="calendarHeader">
      <h2 aria-live="polite">{monthLabel}</h2>
      <button type="button" aria-label="Previous month" onClick={()=>shift(-1)}><Icon name="left"/></button>
      <button type="button" aria-label="Next month" onClick={()=>shift(1)}><Icon name="right"/></button>
    </div>
    <div className="monthGrid">
      {['Mo','Tu','We','Th','Fr','Sa','Su'].map(label=><span key={label}>{label}</span>)}
      {Array.from({length:count},(_,i)=>{
        const key=cursor.toISOString().slice(0,8)+String(i+1).padStart(2,'0');
        const n=byDate.get(key)?.length;
        return <button type="button" key={key} disabled={key<today} aria-pressed={key===active}
          aria-label={(i+1)+' '+monthLabel+(n?', '+n+' scheduled':'')} data-booked={Boolean(n)}
          aria-current={key===today?'date':undefined} style={i===0?{gridColumnStart:(cursor.getUTCDay()+6)%7+1}:undefined}
          onClick={()=>choose(key)}>{i+1}</button>;
      })}
    </div>
    <div className="calendarPlans" aria-live="polite">
      <small>{active===today?'Today':active?dubaiDate.format(new Date(active)):monthLabel} · GST</small>
      {entries.map(item=><a key={item.id} href={item.href}>
        <strong>{displayText(item.title)} <Icon/></strong><span>{item.kind==='poll'?'Poll · ':''}{displayText(item.groupName)} · {active?dubaiInputTime(item.time).slice(11):displayTime(item.time)}</span>
      </a>)}
      {!entries.length && <span>No plans yet</span>}
    </div>
  </section>;
}

function Postcard({index}){
  return <svg viewBox="0 0 360 155" aria-hidden="true">
    <circle cx={index===2?72:256} cy="63" r="44" fill="var(--sun)"/>
    {index===0?<g>
      <path fill="var(--ridge)" d="M0 97L41 45L57 54L74 41L114 85L164 16L218 79L224 67L270 113L323 70L360 99V155H0Z"/>
      <path fill="var(--near)" d="M0 155V122L66 79L105 110L158 45L136 106L164 98L203 127L275 79L302 88L360 37V155Z"/>
      <path d="M130 159Q247 132 169 129T224 117" fill="none" stroke="var(--sky)" strokeWidth="3"/>
    </g>:index===1?<g>
      <path fill="var(--ridge)" d="M0 89Q50 55 119 92T253 91T360 80V155H0Z"/>
      <path fill="var(--near)" d="M0 109H360V155H0Z M95 104L131 25V104Z M135 44L160 104H135Z"/>
      {[119,127,135,143,151].map((y,i)=><path key={y} stroke="var(--sky)" strokeWidth="2" d={'M'+(195+i*6)+' '+y+'h'+(120-i*14)}/>)}
    </g>:<g>
      <path fill="var(--ridge)" d="M0 91H45V70H109V107H133V49H210V103H248V79H323V90H360V155H0Z"/>
      <path fill="var(--near)" d="M0 155V119H81V94H163V118H199V41H211V25H223V41H235V25H247V41H259V25H271V115H310V106H360V155Z"/>
      <path fill="var(--sky)" d="M224 155V113Q235 94 246 113V155Z M216 59H223V78H216Z M246 59H253V78H246Z"/>
    </g>}
  </svg>;
}

function PollForm({save,cancel,visit,visitUnavailable,poll}){
  const [count,setCount]=useState(poll?.options.length || 2);
  return <Form title={poll?'Reschedule poll':'Ask the group'} submit={poll?'Save new options':'Open poll'} cancel={cancel} onSave={fields=>save({
    title:fields.title,options:Array.from({length:count},(_,i)=>({place:fields['place'+i],time:toUTC(fields['time'+i])}))
  })}>
    {poll && <p>New options reset the votes for <strong>{displayText(poll.title)}</strong>.</p>}
    {visit && <p>Planning a visit for <strong>{displayText(visit.name)}</strong>.</p>}
    {visitUnavailable && <p role="status">The linked product is unavailable.</p>}
    {!poll && <Field label="Poll title" name="title" defaultValue={visit?('Visit '+visit.name).slice(0,80):''} maxLength={80}/>}
    <p className="timeHelp">Choose times in Dubai (GST, UTC+4).</p>
    {Array.from({length:count},(_,i)=><div className="pollOption" key={i}>
      <Field label={'Place '+(i+1)} name={'place'+i} maxLength={140} defaultValue={poll?.options[i]?.place || visit?.pickup?.slice(0,140)}/>
      <Field label={'Local date and time '+(i+1)} name={'time'+i} type="datetime-local" min={dubaiInputTime(Date.now())}
        defaultValue={poll?.options[i]?.time?dubaiInputTime(poll.options[i].time):''}/>
    </div>)}
    <button type="button" className="plain" onClick={()=>setCount(count===2?3:2)}>{count===2?'Add third option':'Remove third option'}</button>
  </Form>;
}
export default function Groups({ user, signIn }) {
  const params=new URLSearchParams(location.search);
  const visitId=params.get('visit'),groupId=params.get('id'),outingId=params.get('outing');
  // Closing the visit form cleans up its URL without reopening the group.
  const initialVisit=useRef(visitId).current;
  const visitParam=visitId?'&visit='+encodeURIComponent(visitId):'';
  const groupsHref='/groups'+(visitId?'?visit='+encodeURIComponent(visitId):'')+'#my-groups';
  const inboxHref='/groups?view=inbox'+visitParam;
  const invitesHref=inboxHref+'&tab=invites';
  const [day,setDay]=useState(()=>{
    const value=params.get('day');
    if(!/^\d{4}-\d\d-\d\d$/.test(value) || value<dubaiInputTime(Date.now()).slice(0,10))return '';
    const date=new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)?value:'';
  });
  const [picked,setPicked]=useState(()=>spots.find(s=>s.name===params.get('spot')));
  const soon=dubaiInputTime(Date.now()+30*60*1000);
  const suggestion=!day?'':day+'T17:00'>soon?day+'T17:00':soon.startsWith(day)?soon:'';
  const planQuery=()=>new URLSearchParams({action:'plan',...(picked && {spot:picked.name}),...(day && {day})});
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
  const [directoryReady,setDirectoryReady]=useState(false);
  const jump=useRef(location.hash.slice(1) || (outingId?'outing-'+outingId:''));
  useEffect(()=>{
    if(!feedback)return;
    const timer=setTimeout(()=>setFeedback(''),4500);
    return ()=>clearTimeout(timer);
  },[feedback]);
  useEffect(()=>{
    if(groupId || form || (!picked && !day))return;
    const selected=document.querySelector('.spotCards button[aria-pressed=true],.monthGrid button[aria-pressed=true]:focus');
    const picker=document.querySelector('.planPicker');
    if(!selected || !picker)return;
    const card=selected.getBoundingClientRect();
    const overlap=card.bottom-picker.getBoundingClientRect().top;
    if(card.top>=0 && card.top<innerHeight && overlap>0)window.scrollBy({top:overlap+12,behavior:'instant'});
  },[picked,day,groupId,form]);
  useEffect(() => {
    let active=true;
    setGroup(null);
    if (!user) return;
    if(!groupId)api('groups').then(list=>{if(active)setGroups(list);})
      .catch(e=>{if(active)setError(e.message);})
      .finally(()=>{if(active)setDirectoryReady(true);});
    const groupRequest=groupId ? api('groups/'+encodeURIComponent(groupId)) : Promise.resolve(null);
    const visitRequest=initialVisit ? api('listings/detail?product='+encodeURIComponent(initialVisit))
      .then(({product})=>product?.availability==='Archived'?null:product).catch(()=>null) : Promise.resolve(null);
    if(groupId || initialVisit){
      setOpening(true);
      Promise.all([groupRequest,visitRequest]).then(([selectedGroup,product])=>{
        if(!active)return;
        setVisit(product || null);
        if(selectedGroup){
          setGroup(selectedGroup);
          setPast(selectedGroup.polls.some(p=>p.status==='closed' && jump.current==='poll-'+p.id));
          setForm(outingId?'':initialVisit?'poll':params.get('action')==='plan'?'outing':'');
        }
      }).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setOpening(false);});
    }
    return ()=>{active=false;};
  }, [user,groupId,initialVisit]);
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
        const plans=g.outings.filter(o=>!o.cancelled && Date.parse(o.time)>Date.now() &&
          !o.replies.some(r=>r.user===user && r.answer==='Declined')).map(o=>({
          kind:'plan',groupName:g.name,time:o.time,id:o._id,title:o.title,meta:g.name+' · '+dubaiDate.format(new Date(o.time)),
          href:'/groups?id='+g.id+'&outing='+o._id
        }));
        const polls=g.polls.filter(p=>p.status==='open').map(p=>({
          kind:'poll',groupName:g.name,time:p.options.filter(option=>!option.expired).map(option=>option.time).sort()[0],
          id:p.id,title:p.title,meta:'Open poll · '+g.name,href:'/groups?id='+g.id+'#poll-'+p.id
        }));
        return [...plans,...polls];
      });
      const list=summaries.filter(item=>item.time).sort((a,b)=>a.time.localeCompare(b.time));
      if(active)setFeatured(list.map(item=>({...item,open:()=>location.assign(item.href)})));
    });
    return ()=>{active=false;};
  },[groups,group?.id,user]);
  function startGroup(){
    if(!user){
      const query=planQuery();
      query.set('action','create');
      if(visitId)query.set('visit',visitId);
      return signIn('/groups?'+query);
    }
    setForm('create');
    document.querySelector('#new-group input')?.focus();
  }
  function continuePlan(){
    if(user)return startGroup();
    const query=planQuery();
    if(visitId)query.set('visit',visitId);
    signIn('/groups?'+query+(day?'#outing-calendar':'#trip-ideas'));
  }
  useEffect(()=>{
    if(form==='create')document.querySelector('#new-group input')?.focus();
  },[form,opening]);
  const actions=[
    groups.length && !visitId
      ? {id:'date',title:'Pick a date',pin:'Calendar',open:()=>{location.hash='outing-calendar';}}
      : {id:'create',title:'Create group',pin:'Create',open:startGroup},
    {id:'join',title:'Join with a code',pin:'Join',open:()=>location.assign(invitesHref)},
    {id:'inbox',title:'Open inbox',pin:'Inbox',open:()=>location.assign(inboxHref)}
  ];
  const stations=featured.length?featured.slice(0,3):actions;
  useEffect(()=>{
    if(opening || !jump.current || (groupId?!group:user && !directoryReady))return;
    let target=document.getElementById(jump.current);
    if(!target && jump.current.startsWith('poll-')){
      target=document.getElementById(jump.current.replace('poll-','outing-'));
    }
    jump.current='';
    if(!target?.closest('main'))return;
    if(target.tagName==='DETAILS')target.open=true;
    target.scrollIntoView({block:'start',behavior:'instant'});
    target.focus({preventScroll:true});
  },[group,groupId,opening,user,directoryReady]);
  function closePlan(){
    setForm('');
    if(!groupId)return;
    if(visitId || params.has('action')){
      history.replaceState(history.state,'','/groups?id='+encodeURIComponent(groupId));
      setVisit(null);
      setPicked(null);
      setDay('');
    }
  }
  async function open(id,target='') {
    const updated=await api('groups/'+id);
    jump.current=target;
    setGroup(updated);setError('');
  }
  async function showSavedPlan(target,message){
    closePlan();
    setFeedback(message);
    try{await open(group.id,target);}
    catch{setError('Saved. Refresh the page to see your updated plans.');}
  }
  async function changeGroup(fields) {
    const group = await api('groups', fields);
    const destination=picked || day?planQuery():new URLSearchParams();
    destination.set('id',group.id);
    if(visitId)destination.set('visit',visitId);
    location.replace('/groups?'+destination);
  }
  async function changePlan(path,body){
    setBusy(true);
    try{
      await api('groups/'+group.id+'/'+path,body);
      const [,id,action]=path.split('/');
      let target='';
      if(action==='confirm'){
        setPast(false);setTicket(id);target='outing-'+id;
        setFeedback('Outing confirmed.');
      }else if(action==='close' || action==='cancel'){
        if(!outingId)setPast(true);
        target=(action==='close'?'poll-':'outing-')+id;
        setFeedback(action==='close'?'Poll closed.':'Outing cancelled.');
      }
      await open(group.id,target);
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
  const visiblePolls=outingId?[]:group?.polls.filter(poll=>(poll.status==='closed')===past) || [];
  const hasPlans=Boolean(group?.outings.length || group?.polls.length);
  function memberName(handle){
    const name=group?.profiles?.[handle];
    if(typeof name==='string' && name && name!==handle)return name;
    return handle.startsWith('g.')?'Campus student':'@'+handle;
  }
  return <>
    {error && <p role="alert">{error}</p>}
    {feedback && <div className="saveNotice" role="status">{feedback}<button aria-label="Dismiss confirmation" onClick={()=>setFeedback('')}>×</button></div>}
    {user && opening ? <p role="status">{groupId?'Opening group…':'Finding the linked product…'}</p>
    : user && groupId && !group ? <div className="tripLinks"><a href={groupsHref}><Icon name="left"/> My groups</a>
      <button type="button" className="plain" onClick={()=>location.reload()}>Retry</button></div>
    : group ? <>
      <nav className="tripLinks groupPath" aria-label="Group navigation"><a href={groupsHref}><Icon name="left"/> My groups</a><a href={inboxHref}>Inbox <Icon/></a></nav>
      <section className="detail tripGroup">
      <div className="summitHeading">
        <small>Private group</small>
        {hasPlans && <SummitArt/>}
        <h1>{displayText(group.name)}</h1>
      </div>
      <details><summary>Members ({group.members.length})</summary>
      <ul className="studentRoster" aria-label="Group members">{group.members.map(handle=><li key={handle}>
        <StudentPassLink handle={handle} summary={group.passes?.[handle]} name={memberName(handle)}/>
      </li>)}</ul>
      <details><summary>Manage membership</summary>{group.members.map(m=><div key={m} className="memberRow">
        {displayText(memberName(m))} {m!==user && group.owner===user && ['remove','transfer'].map(action=><button key={action}
          onClick={async()=>{
            const question=action==='remove'?'Remove '+memberName(m)+'?':'Transfer ownership to '+memberName(m)+'?';
            if(!confirm(question))return;
            try{await api('groups/'+group.id+'/membership',{action,target:m});await open(group.id);}catch(e){setError(e.message);}
          }}>{action==='remove'?'Remove':'Transfer ownership'}</button>)}
      </div>)}
      {group.owner!==user && <button onClick={async()=>{if(!confirm('Leave this group?'))return;try{await api('groups/'+group.id+'/membership',{action:'leave',target:user});location.assign('/groups');}catch(e){setError(e.message);}}}>Leave group</button>}</details></details>
      {group.owner===user && <GroupInvite group={group} refresh={()=>open(group.id)}/>}
      {group.owner===user && <details className="groupSettings">
        <summary>Group settings</summary>
        {form==='rename' ? <Form title="Rename group" submit="Save name" cancel={()=>setForm('')}
          onSave={async fields=>{
            const updated=await api('groups/'+group.id+'/rename',fields);
            setGroup(current=>({...current,name:updated.name}));
            setForm('');setFeedback('Group renamed.');
          }}>
          <Field name="name" label="Group name" maxLength={60} defaultValue={group.name}/>
        </Form> : <div className="ownerActions">
          <button type="button" className="plain" disabled={busy || !!form} onClick={()=>setForm('rename')}>Rename group</button>
          <ConfirmDelete kind="group" name={group.name} disabled={busy || !!form} remove={async()=>{
            await api('groups/'+group.id+'/delete',{});
            location.replace('/groups');
          }}/>
        </div>}
      </details>}
      <details><summary>Activity</summary><button type="button" className="back" onClick={()=>open(group.id).catch(e=>setError(e.message))}>Refresh plans</button>
        {group.activity?.map((e,i)=><p key={i}>{displayText(e.text)} · {new Date(e.at).toLocaleString()}</p>)}
      </details></section>
      {outingId && <a className="back allPlans" href={'/groups?id='+group.id+'#group-plans'}><Icon name="left"/> All group plans</a>}
      {!outingId && <><div className="row tripPlanHeading" id="group-plans" tabIndex={-1}><h2>Plans</h2><div className="groupTools">
        <button className="plain" disabled={!!form || busy} onClick={()=>{setPast(false);setForm('poll');}}>Start a poll</button>
        <button disabled={!!form || busy} onClick={() => {setPast(false);setEditing(null);setForm('outing');}}>Plan outing</button>
      </div></div>
      <div role="group" aria-label="Show plans" className="planTabs">
        <button type="button" aria-pressed={!past} disabled={!!form || busy} onClick={()=>setPast(false)}>Upcoming</button>
        <button type="button" aria-pressed={past} disabled={!!form || busy} onClick={()=>setPast(true)}>Past &amp; cancelled</button>
      </div>
      {form==='poll' && <PollForm visit={visit} visitUnavailable={Boolean(visitId && !visit)} cancel={closePlan} save={async fields=>{
        const created=await api('groups/'+group.id+'/polls',{...fields,product:visit?._id});
        await showSavedPlan('poll-'+created.id,'Poll opened.');
      }}/>}
      {visiblePolls.map(p=><article key={p.id} id={'poll-'+p.id} className="outing pollCard" tabIndex={-1}>
        <small>{p.status==='closed'?'Closed poll':p.status==='expired'?'Options expired':'Group vote'}</small><h3>{displayText(p.title)}</h3>
        {p.status==='expired' && <p>All proposed times have passed. The organiser can add new options or close the poll.</p>}
        {p.options.map((option,i)=><div key={i} className="ballotRow">
          <div><strong>{displayText(option.place)}</strong><small>{displayTime(option.time)} · {p.totals[i]} works · {p.maybe?.[i]||0} maybe</small></div>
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
            <button className="plain" disabled={busy || !!form} onClick={()=>{setEditingPoll(p);setForm('reschedule');}}>Reschedule poll</button>
            <button className="dangerAction" disabled={busy} onClick={()=>{if(confirm('Close this poll for everyone?'))changePlan('polls/'+p.id+'/close',{});}}>Close poll</button>
          </>}
          {p.canTakeOver && <button className="plain" disabled={busy} onClick={()=>changePlan('polls/'+p.id+'/takeover',{})}>Take over poll</button>}
        </div>}
        {form==='reschedule' && editingPoll?.id===p.id && <PollForm poll={p} cancel={()=>setForm('')} save={async fields=>{
          await api('groups/'+group.id+'/polls/'+p.id+'/reschedule',{options:fields.options});
          await showSavedPlan('poll-'+p.id,'Poll rescheduled. Members can vote again.');
        }}/>}
      </article>)}
      </>}
      {form === 'outing'  && <Form key={editing?._id || 'new'} title={editing?'Edit outing':'Plan an outing'} submit="Save plan" cancel={closePlan} onSave={async f => {
        const saved=await api('groups/' + group.id + '/outings'+(editing?'/'+editing._id+'/edit':''), { ...f, time:toUTC(f.time) });
        await showSavedPlan('outing-'+saved._id,editing?'Outing updated.':'Outing planned.');
      }}><Field label="Outing name" name="title" maxLength={80} defaultValue={editing?.title ?? picked?.idea}/><Field label="Meeting place" name="place" maxLength={140} defaultValue={editing?.place ?? picked?.name}/>
      <Field label="Meeting note" name="note" required={false} maxLength={200} defaultValue={editing?.note}/><Field label="Dubai date and time (GST, UTC+4)" name="time" type="datetime-local" min={dubaiInputTime(Date.now())} defaultValue={editing?dubaiInputTime(editing.time):suggestion}/></Form>}
      {!form && !visibleOutings.length && !visiblePolls.length && <p className={hasPlans || outingId?'empty':'empty summitEmpty'}>
        {!hasPlans && !outingId && <SummitArt/>}
        {outingId?'Outing unavailable.':past?'No past plans.':'No upcoming outings.'}
      </p>}
      {visibleOutings.map(o => <article id={'outing-'+o._id} tabIndex={-1} className={'outing'+(ticket===o._id?' newTicket':'')} key={o._id}><small>{displayTime(o.time)}</small>
        <h3><a href={'/groups?id='+group.id+'&outing='+o._id}>{displayText(o.title)}</a></h3>{o.product && <a href={'/?product='+o.product}>View campus find <Icon name="right"/></a>}<div className="outingStudent">{displayText(o.place)} <span aria-hidden="true">·</span> Planned by <StudentPassLink handle={o.owner} summary={group.passes?.[o.owner]} name={memberName(o.owner)} showPhoto={false}/></div>
        {o.note && <p>{displayText(o.note)}</p>}{!o.cancelled && Date.parse(o.time)>Date.now() && <div className="buttonRail"><button onClick={()=>calendar(o)}>Add to calendar</button><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(o.place+' Ras Al Khaimah')}>Find meeting point <Icon/></a></div>}
        {o.cancelled ? <strong className="stock">Cancelled · RSVP closed</strong> : Date.parse(o.time)<=Date.now()?<strong>Completed</strong>:<>
        <div className="groupTools planManagement">
          {o.owner===user && <>
            <button className="plain editPlan" disabled={busy || !!form} onClick={()=>{setEditing(o);setForm('outing');}}>Edit outing</button>
            <button className="dangerAction" disabled={busy || !!form} onClick={()=>{if(confirm('Cancel this outing for everyone?'))changePlan('outings/'+o._id+'/cancel',{});}}>Cancel outing</button>
          </>}
          {o.canTakeOver && <button className="plain" disabled={busy} onClick={()=>changePlan('outings/'+o._id+'/takeover',{})}>Take over outing</button>}
        </div>
        <div className="attendance"><small>{o.replies.filter(r=>r.answer==='Going').length} going</small>
        {o.replies.some(r=>r.user===user && r.answer==='Going') && <strong className={'stamp '+(stamped===o._id?'land':'')}>Going</strong>}</div>
        <div className="chips" aria-label="Your RSVP">{['Going','Maybe','Declined'].map(a =>
          <button disabled={busy} aria-pressed={o.replies.some(r => r.user === user && r.answer === a)} key={a} onClick={() => respond(o._id,a)}>{a}</button>)}</div>
        {!!o.replies.length && <ul className="outingReplies" aria-label="Responses">{o.replies.map(reply=><li key={reply.user}>
          <StudentPassLink handle={reply.user} summary={group.passes?.[reply.user]} name={memberName(reply.user)} showPhoto={false}/> <span>{reply.answer}</span>
        </li>)}</ul>}
      </>}</article>)}
    </> : <>
      <CounterScene items={stations}/>
      {user && <nav className="outingJump" aria-label="Outings shortcuts">
        <a href="#my-groups">Groups <Icon name="down"/></a>
        <a href="#outing-calendar">Calendar <Icon name="down"/></a>
        <a href="#trip-ideas">Ideas <Icon name="down"/></a>
        <a href={inboxHref}>Inbox <Icon/></a>
      </nav>}
      {!user && groupId && <button onClick={()=>signIn(location.pathname+location.search+location.hash)}>Sign in to open this group</button>}
      {user && <div className="tripPlanner"><section className="tripGroups" aria-labelledby="my-groups">
        <div className="row"><h2 id="my-groups" tabIndex={-1}>My groups</h2><nav className="tripLinks" aria-label="Group actions">
          {form!=='create' && <button type="button" className="plain" onClick={startGroup}>Create group</button>}
          <a href={invitesHref}>Join with a code</a>
        </nav></div>
        {form==='create' && <div id="new-group"><Form title="Create a private group" submit="Create group" onSave={changeGroup} cancel={()=>{
          setForm('');
          if(params.has('action'))history.replaceState(history.state,'','/groups'+(visitId?'?visit='+encodeURIComponent(visitId):'')+'#my-groups');
        }}>
          <Field label="Group name" name="name" maxLength={60}/>
        </Form></div>}
        {!directoryReady?<p role="status">Loading groups…</p>:groups.length ? <div className="groupDirectory">{groups.map(g => <a key={g.id} href={'/groups?id='+g.id+visitParam}><i aria-hidden="true">{Array.from(displayText(g.name,'Group').trim())[0]}</i><strong>{displayText(g.name)}</strong><b aria-hidden="true"><Icon/></b></a>)}</div>
          : !error && form!=='create' && <p className="empty">No groups yet.</p>}
      </section>
      <PlanCalendar plans={featured} day={day} choose={setDay}/></div>}
      <section className="tripSpots" aria-labelledby="trip-ideas" data-reveal="">
        <h2 id="trip-ideas" tabIndex={-1}>Around RAK</h2>
        <div className="spotCards">{spots.map((spot,i)=><button key={spot.name} type="button" aria-pressed={picked===spot}
          onClick={()=>setPicked(picked===spot?null:spot)}>
          <Postcard index={i}/><span>{spot.detail} / {spot.idea}</span><strong>{spot.name}{'\u00a0'}{picked===spot?<Icon name="check"/>:<Icon/>}</strong>
        </button>)}</div>
      </section>
      {(picked || day) && form!=='create' && <section className="planPicker" aria-label="Start an outing">
        <strong>{picked?.name || 'Plan an outing'}{day && ' · '+dubaiDate.format(new Date(day))}</strong>
        {user && !directoryReady?<span role="status">Loading groups…</span>:groups.length?<form onSubmit={e=>{
          e.preventDefault();
          const query=planQuery();
          query.set('id',new FormData(e.currentTarget).get('group'));
          location.assign('/groups?'+query);
        }}><select name="group" aria-label="Plan with group" required>
          {groups.map(g=><option key={g.id} value={g.id}>{displayText(g.name)}</option>)}
        </select><button>Plan outing</button></form>:<button type="button" onClick={continuePlan}>{user?'Create group':'Sign in to plan'}</button>}
        <button type="button" aria-label="Clear plan selection" onClick={()=>{
          setDay('');setPicked(null);
          if(params.get('action')==='plan'){
            for(const key of ['action','spot','day'])params.delete(key);
            history.replaceState(history.state,'','/groups'+(params.size?'?'+params:'')+location.hash);
          }
        }}>×</button>
      </section>}
    </>}
  </>;
}
