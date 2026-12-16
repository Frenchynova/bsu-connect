import {displayText} from './displayText';
import Icon from './Icon';
import React,{useEffect,useRef,useState} from 'react';
import {api,Form} from './ui';
import {ProfileAvatar,ProfileCoverImage} from './ProfileSetup';
import PageCanvas from './PageCanvas';

export function passAddress(handle){
  return '/pass/'+encodeURIComponent(handle);
}

export function StudentPassLink({handle,summary,name,showPhoto=true}){
  const label=summary?.display || name || (handle.startsWith('g.')?'Campus student':handle);
  if(!summary)return <span className="studentPassName">{displayText(label)}</span>;
  return <a href={passAddress(handle)} className="studentPassLink">
    {showPhoto && <ProfileAvatar name={label} src={summary.avatarUrl}/>}
    <span>{displayText(label)}</span><span aria-hidden="true"><Icon/></span>
  </a>;
}

function PassReport({handle}){
  const [status,setStatus]=useState('ready');
  const trigger=useRef(null),receipt=useRef(null);
  useEffect(()=>{
    if(status==='sent')receipt.current?.focus();
  },[status]);
  function close(){
    setStatus('ready');
    requestAnimationFrame(()=>trigger.current?.focus());
  }

  return <>
    <div className="profileLinks">
      <button type="button" ref={trigger} aria-expanded={status==='open'} disabled={status!=='ready'}
        onClick={()=>setStatus('open')}>Report campus pass</button>
    </div>
    {status==='open' && <Form title="Report campus pass" submit="Send report" pending="Sending…" cancel={close} onSave={async ({reason})=>{
      await api('reports',{pass:handle,reason});
      setStatus('sent');
    }}>
      <label>Reason<textarea name="reason" required maxLength={200} rows={3}/></label>
    </Form>}
    {status==='sent' && <p ref={receipt} role="status" tabIndex={-1}>Campus pass reported for review.</p>}
  </>;
}

function passReturn(){
  // Only rebuild local destinations. Never copy invite codes or private query strings.
  if(document.referrer){
    const from=new URL(document.referrer);
    if(from.origin===location.origin){
      const group=from.searchParams.get('id'),shop=from.searchParams.get('shop');
      if(from.pathname==='/groups')return group
        ? {href:'/groups?id='+encodeURIComponent(group),label:'Group'}
        : {href:'/groups#my-groups',label:'My groups'};
      if(from.pathname==='/' && shop)return {href:'/?shop='+encodeURIComponent(shop),label:'Shop'};
    }
  }
  return {href:'/account',label:'My profile'};
}

export default function SharedPass({handle,viewer}){
  const back=passReturn();
  const [profile,setProfile]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    api('passes/'+encodeURIComponent(handle))
      .then(data=>{if(active)setProfile(data);})
      .catch(error=>{if(active)setError(error.message);});
    return ()=>{active=false;};
  },[handle]);

  if(error)return <section className="sharedPassShell marketEmpty">
    <h1>Campus pass unavailable</h1>
    {error!=='Campus pass unavailable.' && <p>{error}</p>}
    <a className="plain" href={back.href}><Icon name="left"/> {back.label}</a>
  </section>;
  if(!profile)return <p role="status">Opening campus pass…</p>;

  return <div className="sharedPassShell">
    <nav className="sharedPassPath" aria-label="Campus pass navigation">
      <a href={back.href}><Icon name="left"/> {back.label}</a><span aria-hidden="true">/</span><span>Campus pass</span>
    </nav>
    <PageCanvas key={handle} kind="profile" id={handle} title={profile.display} editable={viewer===profile.handle}>
    <section id="campus-pass" className="profileCover sharedPassCard memberCard" aria-labelledby="shared-pass-name">
      <ProfileCoverImage src={profile.coverUrl}/>
      <div className="profileIdentity">
        <ProfileAvatar name={profile.display} src={profile.avatarUrl}/>
        <div className="studentType"><small>Campus pass · Bath Spa RAK</small><h1 id="shared-pass-name">{displayText(profile.display)}</h1>
          {(profile.course || profile.interest) && <p>{displayText([profile.course,profile.interest].filter(Boolean).join(' · '))}</p>}
        </div>
      </div>
      {viewer===profile.handle ? <>
        {profile.passHidden && <p role="status">Campus pass sharing is paused by moderation.</p>}
        <div className="profileLinks"><a className="plain" href="/account?edit=pass">Edit campus pass <Icon/></a></div>
      </> : <PassReport handle={profile.handle}/>}
    </section>
      {profile.bio && <section className="sharedPassBio" aria-label="Bio"><h2>About</h2><p>{displayText(profile.bio)}</p></section>}
    </PageCanvas>
  </div>;
}
