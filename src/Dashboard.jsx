import React,{useEffect,useRef,useState} from 'react';
import Icon from './Icon';
import AdminBusinessEditor from './AdminBusinessEditor';
import {api} from './ui';
import {displayText} from './displayText';

const sections={
  users:{title:'Users',icon:'user',filters:['Active','Banned','Sellers'],hint:'Search names or usernames'},
  businesses:{title:'Businesses',icon:'bag',filters:['Shops','Services','Empty'],hint:'Search businesses or owners'},
  listings:{title:'Listings',icon:'orders',filters:['Available','Sold out','Archived','Moderated'],hint:'Search listings, shops or owners'},
  history:{title:'Action log',icon:'calendar',filters:['Users','Businesses','Listings'],hint:'Search names or reasons'},
};
const labels={
  ban:'Ban account',unban:'Unban account',deleteBusiness:'Delete business',deleteProduct:'Delete listing',
  archive:'Archive listing',restore:'Restore listing',
};
const past={
  editBusiness:'Business edited',
  accepted:'Appeal approved',declined:'Appeal declined',
  ban:'Account banned',unban:'Account unbanned',deleteBusiness:'Business deleted',
  deleteProduct:'Listing deleted',archive:'Listing archived',restore:'Listing restored',
};
const dates=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Dubai'});
const handle=id=>id?.startsWith('g.')?'Member · '+id.slice(-8):'@'+id;
const address=(tab,scope={})=>'/account?'+new URLSearchParams({view:'admin',tab,...scope});
const shopLink=id=>'/?shop='+encodeURIComponent(id);
function initialView(){
  const params=new URLSearchParams(location.search);
  const tab=Object.hasOwn(sections,params.get('tab'))?params.get('tab'):'users';
  const owner=tab==='businesses'?params.get('owner'):'';
  const shop=tab==='listings'?params.get('shop'):'';
  return {tab,scope:owner?{owner}:shop?{shop}:{}};
}

function Folder(){
  return <svg className="deskFolder" viewBox="0 0 190 136" fill="none" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="98" cy="122" rx="67" ry="6" fill="#80ace6" opacity=".34"/>
    <g transform="rotate(-7 90 70)" stroke="#123e78" strokeWidth="2.6">
      <path d="M34 106 24 36Q23 29 30 29H66L80 42H148Q154 42 153 51L149 107Z" fill="#2264dc"/>
      <path d="M44 100V24Q44 18 50 18H124L140 34V99Z" fill="#fff"/>
      <path d="M122 18v18l18-2" fill="#9bcaff"/>
      <path d="M57 34h32m-32 9h46" stroke="#649fed" strokeWidth="4"/>
      <path d="M34 107l8-48q1-6 7-6h112q6 0 4 7l-12 49q-1 6-8 6H42q-9 0-8-8Z" fill="#82bbff"/>
      <path d="M44 88l4-23q0-5 6-5h20m6 0h1" stroke="white" strokeWidth="3.5"/>
      <path d="M109 38v-9a7 7 0 0 1 14 0v19a5 5 0 0 1-10 0V30" stroke="#1753bd" strokeWidth="3.6"/>
    </g>
    <path d="m16 50-4 9-9 4 9 3 4 10 4-10 8-4-9-3zm151-39-3 7-8 4 8 2 3 9 3-9 9-3-9-3Z" fill="#2563eb"/>
    <g transform="rotate(7 96 84)"><rect x="73" y="64" width="46" height="41" rx="7" fill="white" stroke="#154e7b" strokeWidth="2"/>
      <image href="/images/konnekt-dark.png" x="79" y="68" width="34" height="33"/>
    </g>
  </svg>;
}

function Badge({tab,row}){
  const text=tab==='users'?(row.self?'You':row.banned?'Banned':'Active'):
    tab==='businesses'?row.category:row.moderated?'Admin archive':row.availability;
  return <span className="deskBadge" data-hold={row.banned || row.moderated}>{text}</span>;
}

function Entity({tab,row}){
  const user=tab==='users',shop=tab==='businesses';
  const meta=user?handle(row.id):shop?(row.ownerName || 'No owner')+' · '+row.listingCount+' listing'+(row.listingCount===1?'':'s'):
    [row.shopName,row.price].filter(Boolean).join(' · ');
  return <>
    <span className="deskThumb" data-avatar={user} aria-hidden="true">
      {user?Array.from(displayText(row.name,'K'))[0]?.toUpperCase():
        row.hasPhoto?<img loading="lazy" src={'/api/products/'+encodeURIComponent(row.id)+'/image'} alt=""/>:<Icon name={sections[tab].icon}/>}
    </span>
    <span className="deskIdentity"><strong>{displayText(row.name)}</strong><small>{displayText(meta)}</small></span>
    <Badge tab={tab} row={row}/>
  </>;
}

function Manage({tab,row,close,done,edit}){
  const ref=useRef(null),title=useRef(null);
  const [action,choose]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const user=tab==='users',shop=tab==='businesses',remove=action.startsWith('delete');
  const danger=remove || action==='ban';
  const descriptions={
    ban:'This signs the member out on all devices and hides their campus pass. Their businesses and listings stay visible until you remove them separately.',
    unban:'The member can sign back in. This does not restore deleted listings.',
    deleteBusiness:'All listings, photos and customisations will be removed. Active orders will be cancelled. The owner can appeal within 30 days.',
    deleteProduct:'The listing and photo will be removed. Active requests will be cancelled. The owner can appeal within 30 days.',
    archive:'Hide this listing and prevent seller edits until an administrator restores it. Existing orders stay in place.',
    restore:'Return this listing to the market with its stock marked “'+row.restoreTo+'”. The seller can edit it again.',
  };
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useEffect(()=>{title.current?.focus();},[action]);

  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const reason=new FormData(e.currentTarget).get('reason').trim();
    if(!reason){setError('Enter a review reason.');return;}
    setBusy(true);setError('');
    try{
      await api('admin/'+tab+'/'+encodeURIComponent(row.id)+'/action',{action,reason,revision:row.revision});
      done(past[action]+' · '+displayText(row.name));
    }catch(err){setError(err.message);setBusy(false);}
  }

  const choices=user?(row.self?[]:[row.banned?'unban':'ban']):shop?['deleteBusiness']:
    [...(row.moderated?['restore']:row.availability!=='Archived'?['archive']:[]),'deleteProduct'];
  return <dialog className="deskDialog" ref={ref} aria-labelledby="manage-title"
    onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <div className="deskDialogInner">
      <div className="deskLine"><h2 id="manage-title" tabIndex={-1} ref={title}>
        {action?labels[action]:user?'Manage user':shop?'Manage business':'Manage listing'}
      </h2><button type="button" disabled={busy} className="deskIcon" aria-label="Close" onClick={close}><Icon name="close"/></button></div>
      <div className="deskSubject"><Entity tab={tab} row={row}/></div>
      {action?<form onSubmit={submit}>
        <p>{descriptions[action]}</p>
        <label><span className="fieldCaption">Review reason</span>
          <small>The affected member sees this. Leave out private details.</small>
          <textarea name="reason" rows="3" maxLength={200} required disabled={busy}/>
        </label>
        {remove && <label className="deskAck"><input type="checkbox" required disabled={busy}/><span className="fieldCaption">I understand cancelled orders cannot be reopened.</span></label>}
        {error && <p role="alert">{error}</p>}
        <div className="deskConfirm">
          <button className="deskLight" type="button" disabled={busy} onClick={()=>{choose('');setError('');}}>Cancel</button>
          <button className="deskCommit" data-danger={danger} disabled={busy}>{busy?'Saving…':'Confirm '+labels[action].toLowerCase()}</button>
        </div>
      </form>:<>
        <div className="deskLinks">
          {user && row.shared && <a href={'/pass/'+encodeURIComponent(row.id)}>View campus pass</a>}
          {user && <a href={address('businesses',{owner:row.id})}>Owned businesses ({row.businessCount})</a>}
          {shop && <button type="button" className="deskCommit" onClick={edit}><Icon name="edit"/>Edit business</button>}
          {shop && <a href={shopLink(row.id)}>View business</a>}
          {shop && <a href={address('listings',{shop:row.id})}>View listings ({row.listingCount})</a>}
          {!user && !shop && row.availability!=='Archived' && <a href={shopLink(row.shop)+'&product='+encodeURIComponent(row.id)}>View listing</a>}
          {!user && !shop && row.shopName && <a href={shopLink(row.shop)}>View business</a>}
          {!user && row.owner && <a href={address('users',{q:row.owner})}>Find owner · {displayText(row.ownerName || handle(row.owner))}</a>}
        </div>
        {row.self && <p>You’re signed in with this account.</p>}
        {!row.moderated && row.availability==='Archived' && <p>The seller archived this listing. Only the seller can publish it again.</p>}
        <div className="deskChoices">
          {choices.map(choice=><button key={choice} className="deskLight" data-danger={choice==='ban'||choice.startsWith('delete')}
            onClick={()=>choose(choice)}>{labels[choice]}</button>)}
        </div>
      </>}
    </div>
  </dialog>;
}

function LogEntry({row}){
  return <li className="deskLog">
    <strong>{past[row.action]} · {displayText(row.name)}</strong>
    <small>{row.actor} · <time dateTime={row.created}>{dates.format(new Date(row.created))} GST</time></small>
    {row.changes && <div className="deskChangeLog">
      <span>Changed {row.changes.join(', ')}</span>
      {row.previousName!==row.name && <span>Previously “{displayText(row.previousName)}”</span>}
      {row.previousCategory!==row.category && <span>Moved from {row.previousCategory} to {row.category}</span>}
    </div>}
    <p>{displayText(row.reason)}</p>
  </li>;
}

export default function Dashboard(){
  const [{tab,scope},setView]=useState(initialView);
  const [query,setQuery]=useState(()=>new URLSearchParams(location.search).get('q')?.slice(0,100)||'');
  const [status,setStatus]=useState(''),[page,setPage]=useState(1),[version,refresh]=useState(0);
  const [result,setResult]=useState(null),[counts,setCounts]=useState(null);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[selected,select]=useState(null);
  const [editId,setEditId]=useState(null);
  const panel=useRef(null);
  const config=sections[tab];
  const filtered=Boolean(query || status || scope.owner || scope.shop);

  useEffect(()=>{
    const controller=new AbortController();
    const params=new URLSearchParams({...scope,q:query,status,page});
    setResult(null);setError('');
    const url=address(tab,{...scope,...(query && {q:query})});
    history.replaceState(history.state,'',url);
    const timer=setTimeout(()=>{
      api('admin/'+tab+'?'+params,undefined,controller.signal).then(data=>{
        if(controller.signal.aborted)return;
        setResult(data);setCounts(data.counts);
      }).catch(err=>{if(!controller.signal.aborted)setError(err.message);});
    },query?220:0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[tab,scope,page,query,status,version]);

  function switchTab(next){
    setView({tab:next,scope:{}});
    setQuery('');setStatus('');setPage(1);setNotice('');setResult(null);
  }
  function reload(message=''){
    setNotice(message);refresh(v=>v+1);
    window.dispatchEvent(new Event('konnekt-notifications-change'));
  }
  function move(p){
    setPage(p);panel.current.focus({preventScroll:true});panel.current.scrollIntoView({block:'start'});
  }
  function done(message){
    setEditId(null);select(null);reload(message);panel.current.focus();
  }
  return <><section className="adminDesk">
    <div className="deskHero">
      <div><a href="/account">My profile</a><h1>Admin dashboard</h1></div>
      <Folder/>
    </div>
    <div className="deskStats">
      {['users','businesses','listings'].map(key=>
        <button key={key} aria-pressed={tab===key} onClick={()=>switchTab(key)}>
          <span><Icon name={sections[key].icon}/>{sections[key].title}</span><strong>{counts?.[key]??'–'}</strong>
        </button>)}
    </div>
    <div className="deskTools">
      <a href="/account?view=reports"><Icon name="flag"/>Reports {counts?.reports>0 && <b>{counts.reports} open</b>}</a>
      <a href="/account?view=review-appeals"><Icon name="inbox"/>Appeals {counts?.appeals>0 && <b>{counts.appeals}</b>}</a>
      <button onClick={()=>switchTab(tab==='history'?'users':'history')} aria-pressed={tab==='history'}><Icon name="calendar"/>Action log</button>
    </div>
    <section className="deskPanel" tabIndex={-1} ref={panel} aria-label={config.title}>
      <div className="deskLine">
        <h2>{config.title}</h2>
        <button className="deskIcon" aria-label="Refresh dashboard" onClick={()=>reload()}><Icon name="refresh"/></button>
      </div>
      {notice && <p className="deskNote" role="status">{notice}</p>}
      {(scope.owner || scope.shop) && <div className="deskScope">
        <span>{scope.owner?'Owner · '+handle(scope.owner):'Business · '+(result?.items[0]?.shopName || 'Selected business')}</span>
        <button onClick={()=>switchTab(tab)}>Show all</button>
      </div>}
      <div className="deskFilters">
        <label><Icon name="search"/><input type="search" aria-label={config.hint} placeholder={tab==='history'?'Search actions':'Search '+tab} value={query} maxLength={100}
          onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label>
        <label><select value={status} aria-label="Filter results" onChange={e=>{setStatus(e.target.value);setPage(1);}}>
          <option value="">All {tab==='history'?'actions':tab}</option>
          {config.filters.map(s=><option value={s.toLowerCase()} key={s}>{s}</option>)}
        </select><Icon name="chevron"/></label>
      </div>
      {error && <p role="alert">{error}</p>}
      {!result && !error && <p role="status">Loading {config.title.toLowerCase()}…</p>}
      {result && <>
        <small role="status">{result.total} {result.total===1?'result':'results'}</small>
        {result.total===0?<div className="deskEmpty">
          <p>{filtered?'No matches. Try another name or filter.':tab==='history'?'Actions taken here will appear in the log.':'No '+tab+' yet.'}</p>
          {filtered && <button className="deskLight" onClick={()=>switchTab(tab)}>Clear filters</button>}
        </div>:<ul className="deskRows">{result.items.map(row=>tab==='history'?<LogEntry key={row.id} row={row}/>:
          <li key={row.id} className="deskRow">
            <Entity tab={tab} row={row}/>
            <button className="deskLight" aria-label={'Manage '+displayText(row.name)} onClick={()=>select(row)}>Manage</button>
          </li>)}</ul>}
        {result.pages>1 && <div className="deskPages">
          <button className="deskLight" disabled={result.page===1} onClick={()=>move(result.page-1)}>Previous</button>
          <span>{result.page} / {result.pages}</span>
          <button className="deskLight" disabled={result.page===result.pages} onClick={()=>move(result.page+1)}>Next</button>
        </div>}
      </>}
    </section>
    {selected && <Manage row={selected} tab={tab} close={()=>select(null)} done={done}
      edit={()=>{select(null);setEditId(selected.id);}}/>}
  </section>
  {editId && <AdminBusinessEditor id={editId} cancel={()=>setEditId(null)} done={done}/>}
  </>;
}
