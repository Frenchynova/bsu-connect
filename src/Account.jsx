import {Keepsakes} from './DeskArt';
import {displayText} from './displayText';
import Icon from './Icon';
import React,{useEffect,useRef,useState} from 'react';
import {ModerationQueue} from './Campus';
import {productUrl} from './Finds';
import {api,CopyUsername,Field,Form} from './ui';
import {displayName,ProfileAvatar,ProfileCoverImage,ProfileEditor} from './ProfileSetup';
import {passAddress} from './SharedPass';
import {MyInterests} from './Interests';
import {InstantPrint} from './MarketStickers';

function Security({hasCode,logout,google}){
  const [code,setCode]=useState('');
  const [issued,setIssued]=useState(hasCode);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [change,setChange]=useState(false);
  const [replacing,setReplacing]=useState(false);
  async function issue(){
    setBusy(true);setError('');setNotice('');
    try{
      const result=await api('auth/recovery-code',{});
      setCode(result.code);setIssued(true);
      setReplacing(false);
      sessionStorage.removeItem('recovery-prompt');
      window.dispatchEvent(new Event('recovery-ready'));
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <details className="security memberPanel memberTools" id="recover" tabIndex={-1}
    onToggle={e=>{
      if(!e.currentTarget.open && location.hash==='#recover'){
        history.replaceState(history.state,'',location.pathname+location.search);
      }
    }}>
    <summary>Account settings <Icon name="chevron"/></summary>
    <button type="button" onClick={logout} className="back">Sign out</button>
    {google?<p>Manage your password and recovery options in your Google account.</p>:<>
      <div className="securityChoices">
        {!change && <button type="button" className="plain" onClick={()=>{setChange(true);setNotice('');}}>Change password</button>}
        {!replacing && <button type="button" disabled={busy} className="plain" onClick={()=>issued ? setReplacing(true) : issue()}>
          {issued?'Replace recovery code':'Generate recovery code'}</button>}
      </div>
      {change && <Form title="Change password" submit="Update password" cancel={()=>setChange(false)}
        onSave={async ({current,password,again})=>{
          if(password!==again)throw Error('New passwords do not match.');
          await api('auth/password',{current,password});
          setChange(false);setNotice('Password changed. You are signed out on other devices.');
        }}>
        <Field name="current" type="password" autoComplete="current-password" maxLength={128} label="Current password"/>
        <Field name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} label="New password (8–128 characters)"/>
        <Field name="again" type="password" autoComplete="new-password" minLength={8} maxLength={128} label="Repeat new password"/>
      </Form>}
      {replacing && <div>
        <p>Replacing your code immediately stops the old one from working.</p>
        <div className="securityChoices"><button type="button" disabled={busy} onClick={()=>setReplacing(false)} className="plain">Cancel</button>
        <button type="button" disabled={busy} onClick={issue}>Replace code</button></div>
      </div>}
      {code && <div className="recoveryReceipt"><p>Save this one-time code somewhere private before leaving this page.</p>
        <input aria-label="Recovery code" value={code} readOnly onFocus={e=>e.target.select()}/>
        <button className="back" onClick={async()=>{
          try{await navigator.clipboard.writeText(code);setNotice('Code copied.');}
          catch{setNotice('Select the code above to copy it.');}
        }}>Copy code</button>
        <button className="back" onClick={()=>{setCode('');setNotice('Code hidden. You can generate a replacement if you need one.');}}>Hide code</button>
      </div>}
      {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    </>}
  </details>;
}

function SavedListings({items,onRemove}){
  const [query,setQuery]=useState('');
  const [expanded,setExpanded]=useState(false);
  const [pending,setPending]=useState(''),[error,setError]=useState('');
  const search=useRef(null);
  const terms=query.trim().toLowerCase().split(/\s+/);
  const results=items.filter(item=>{
    const text=(item.name+' '+item.shopName).toLowerCase();
    return terms.every(term=>text.includes(term));
  });
  function clear(){
    setQuery('');
    search.current?.focus();
  }
  async function remove(id){
    setPending(id);setError('');
    try{
      await api('products/'+id+'/bookmark',{saved:false});
      if(items.length<=4)setQuery('');
      onRemove(id);
    }catch(e){setError(e.message);}
    finally{setPending('');}
  }
  return <section id="saved-finds" tabIndex={-1} aria-labelledby="saved-heading">
    <div className="memberRow">
      <h2 id="saved-heading">Saved listings</h2>
      {items.length>=4 && <div className="savedSearch">
        <Icon name="search"/>
        <input type="search" ref={search} aria-label="Search saved listings" placeholder="Listing or business"
          value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);setExpanded(false);}}/>
        {query && <button type="button" aria-label="Clear saved search" onClick={clear}><Icon name="close"/></button>}
      </div>}
    </div>
    <span role="status" className="srOnly">{results.length} saved {results.length===1?'listing':'listings'}</span>
    {!items.length?<div className="savedEmpty">
      <Keepsakes/>
      <div>
        <p>Save products and services to find them here.</p>
        <a className="back" href="/?section=shopping">Market</a>
        <a className="back" href="/?section=services">Services</a>
      </div>
    </div>:!results.length && <p>No matches. <button type="button" className="back" onClick={clear}>Show all saved listings</button></p>}
    {error && <p role="alert">{error}</p>}
    <div id="saved-grid">
      {(expanded?results:results.slice(0,3)).map(p=>{
        const shop='/?shop='+encodeURIComponent(p.shop);
        const archived=p.availability==='Archived';
        const name=displayText(p.name);
        return <article className="savedRow" key={p._id}>
          <a className="savedProduct" href={archived?shop:productUrl(p)}>
            <span className="savedPicture" aria-hidden="true">
              {p.hasPhoto && !archived?<img loading="lazy" src={'/api/products/'+p._id+'/image'} alt=""/>:<InstantPrint name={name}/>}
            </span>
            <span>{name}</span>
          </a>
          <a className="businessName" href={shop}>{displayText(p.shopName)}</a>
          <span>{displayText(p.price)}</span>
          {p.availability && p.availability!=='Available' && <small>{p.availability}</small>}
          {p.stockChanged && <small>Updated {new Date(p.stockChanged).toLocaleDateString()}</small>}
          <button type="button" disabled={Boolean(pending)} aria-label={'Unsave '+name} onClick={()=>remove(p._id)}>
            <Icon name="bookmark"/>
          </button>
        </article>;
      })}
    </div>
    {results.length>3 && <button type="button" className="plain savedExpand" aria-expanded={expanded} aria-controls="saved-grid"
      onClick={()=>setExpanded(!expanded)}>{expanded?'Show less':'See more'} <Icon name={expanded?'up':'down'}/></button>}
  </section>;
}

function Businesses({services=false,shops}){
  const section=services?'services':'shopping';
  return <section className="memberPanel memberBusiness" id={services?'profile-services':'profile-shops'} tabIndex={-1}>
    <h2><Icon name={services?'services':'bag'}/>{services?'My services':'My businesses'}</h2>
    {shops.map(shop=><a className="memberEntry" key={shop.id} href={'/?shop='+encodeURIComponent(shop.id)}>
      <span>{displayText(shop.name)}</span>
      <small>{shop.isCoOwner?'Co-owner':'Owner'}</small>
    </a>)}
    <a className="back" href={'/?section='+section+'&new=1'}><Icon name="plus"/> {services?'Add service':'Add shop'}</a>
  </section>;
}

export default function Account({user,logout,admin}){
  const [identity,setIdentity]=useState(null);
  const [data,setData]=useState(null),[error,setError]=useState('');
  const [editing,setEditing]=useState(()=>new URLSearchParams(location.search).get('edit')==='pass');
  const [notice,setNotice]=useState(''),[copyFallback,setCopyFallback]=useState(false);
  const google=user.startsWith('g.');
  const display=displayName(identity,user);
  const name=display || (google?'My campus':user);
  const editorButton=useRef(null);
  const shareable=identity?.sharePass && !identity.passHidden;
  const link=location.origin+passAddress(user);

  useEffect(()=>{
    let controller;
    async function load(){
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      try{
        const [profile,desk]=await Promise.all([api('profile',undefined,signal),api('desk',undefined,signal)]);
        if(!signal.aborted){setIdentity(profile);setData(desk);setError('');}
      }catch(e){if(!signal.aborted)setError(e.message);}
    }
    load();
    function restore(event){if(event.persisted)load();}
    window.addEventListener('pageshow',restore);
    return ()=>{controller.abort();window.removeEventListener('pageshow',restore);};
  },[user]);

  // Wait for the profile to load so a link such as #saved-finds has a section to scroll to.
  const ready=Boolean(data);
  useEffect(()=>{
    if(!ready)return;
    function openSection(){
      const target=document.getElementById(location.hash.slice(1));
      if(!target?.closest('.memberPage'))return;
      if(target.id==='recover')target.open=true;
      target.scrollIntoView({block:'start',behavior:'instant'});
    }
    openSection();
    window.addEventListener('hashchange',openSection);
    return ()=>window.removeEventListener('hashchange',openSection);
  },[ready]);

  function closeEditor(){
    if(new URLSearchParams(location.search).get('edit')==='pass')history.replaceState(history.state,'','/account');
    setEditing(false);
    requestAnimationFrame(()=>{
      editorButton.current?.focus({preventScroll:true});
      document.getElementById('my-pass')?.scrollIntoView({block:'start'});
    });
  }
  if(!data)return error?<div role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></div>:<p role="status">Opening your campus pass…</p>;

  const shops=data.shops.filter(shop=>shop.category!=='Services');
  const services=data.shops.filter(shop=>shop.category==='Services');
  const summary=[
    ['Saved',data.saved.length,'saved-finds'],
    ['Shops',shops.length,'profile-shops'],
    ['Services',services.length,'profile-services'],
  ];
  return <div className="memberPage" id="my-pass" tabIndex={-1}>
    {!editing?<div className="memberIntro">
      <div className="memberBanner" data-reveal="">
        <ProfileCoverImage src={identity.coverUrl}/>
        <ProfileAvatar name={name} src={identity.avatarUrl}/>
        <div className="memberPassLinks">
          <a href={passAddress(user)}><Icon name="user"/> View pass</a>
          {shareable && <button className="back" type="button" aria-label="Copy link to campus pass" onClick={async()=>{
            try{await navigator.clipboard.writeText(link);setCopyFallback(false);setNotice('Pass link copied.');}
            catch{setCopyFallback(true);setNotice('Select the pass link to copy it.');}
          }}><Icon name="copy"/> Copy link</button>}
        </div>
      </div>
      <section className="memberPanel memberIdentity" aria-labelledby="member-name">
        <div className="memberRow">
          <h1 id="member-name">{displayText(name)}</h1>
          <button ref={editorButton} type="button" onClick={()=>{setEditing(true);setNotice('');}}><Icon name="edit"/> Edit profile</button>
        </div>
        <p className="memberCourse">{displayText([google?'':('@'+user),identity.course,identity.interest].filter(Boolean).join(' · '))}</p>
        {identity.bio && <p className="profileBio">{displayText(identity.bio)}</p>}
        <small className="passVisibility"><Icon name="spark"/> Campus pass · {shareable?'Shared':identity.passHidden?'Sharing paused':'Only me'}</small>
        {copyFallback && shareable && <input aria-label="Pass link" readOnly value={link} onFocus={e=>e.target.select()}/>}
        {notice && <p role="status">{notice}</p>}
        <nav className="memberStats" aria-label="Profile shortcuts">
          {summary.map(([label,count,id])=><a key={id} href={'#'+id}><b>{count}</b>{count===1?label.replace(/s$/,''):label}</a>)}
        </nav>
      </section>
      <MyInterests/>
    </div>:<section className="profileEditor" aria-label="Edit profile">
      <h1 className="srOnly">Edit profile</h1>
      <ProfileEditor profile={identity} user={user} cancel={closeEditor} onSave={updated=>{
        setIdentity(current=>({...current,...updated}));setCopyFallback(false);
        setNotice('Campus pass updated.');closeEditor();
      }}/>
    </section>}
    {error && <p role="alert">{error}</p>}
    <SavedListings items={data.saved} onRemove={id=>setData(d=>({...d,saved:d.saved.filter(p=>p._id!==id)}))}/>
    <div className="memberSelling">
      <Businesses shops={shops}/>
      <Businesses shops={services} services/>
      <div className="memberOrders">
        <a href="/account?view=orders"><Icon name="orders"/> My orders</a>
        {data.shops.length>0 && <a href="/account?view=orders&tab=received"><Icon name="bag"/> Incoming orders
          {data.pendingOrders>0 && <b>{data.pendingOrders} pending</b>}
        </a>}
        <a href="/account?view=appeals"><Icon name="inbox"/> Decisions &amp; appeals</a>
        <CopyUsername user={user}/>
      </div>
    </div>
    {admin ? <div className="memberPanel deskShortcuts"><a className="reviewEntry" href="/account?view=admin"><Icon name="dashboard"/> Admin dashboard</a><a className="reviewEntry" href="/account?view=reports"><Icon name="flag"/> Reports</a></div> : identity.moderator && <details className="memberPanel memberTools">
      <summary>Moderation <Icon name="chevron"/></summary>
      <ModerationQueue/>
    </details>}
    <Security google={google} logout={logout} hasCode={identity.recovery}/>
  </div>;
}
