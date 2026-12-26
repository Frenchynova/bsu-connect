import React,{useEffect,useRef,useState} from 'react';
import {api} from './ui';
import Icon from './Icon';
import {displayText} from './displayText';

const date=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dubai'});

export default function DirectInvites({openGroup}){
  const [items,setItems]=useState(null);
  const [busy,setBusy]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [reload,setReload]=useState(0);
  const target=useRef(location.hash.slice(1));
  const feedback=useRef(null);

  useEffect(()=>{
    if(busy)return;
    let controller;
    async function load(){
      if(document.hidden)return;
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      try{
        const {invitations}=await api('invitations',undefined,signal);
        if(!signal.aborted){setItems(invitations);setError('');}
      }catch(e){if(!signal.aborted)setError(e.message);}
    }
    function restore(e){if(e.persisted)load();}
    function jump(){target.current=location.hash.slice(1);load();}
    load();
    window.addEventListener('hashchange',jump);
    window.addEventListener('konnekt-invites-updated',load);
    window.addEventListener('pageshow',restore);
    document.addEventListener('visibilitychange',load);
    return ()=>{
      controller?.abort();
      window.removeEventListener('hashchange',jump);
      window.removeEventListener('konnekt-invites-updated',load);
      window.removeEventListener('pageshow',restore);
      document.removeEventListener('visibilitychange',load);
    };
  },[busy,reload]);

  useEffect(()=>{
    if(!items || !target.current.startsWith('invite-'))return;
    const card=document.getElementById(target.current);
    target.current='';
    if(card){
      card.scrollIntoView({block:'center',behavior:'instant'});
      card.focus({preventScroll:true});
    }else setNotice('This invitation is no longer available.');
  },[items]);

  useEffect(()=>{
    if(notice)feedback.current?.focus({preventScroll:true});
  },[notice]);

  async function respond(invite,action){
    setBusy(invite.id);setNotice('');setError('');
    try{
      const result=await api('invitations/'+invite.id,{action});
      if(action==='accept')return openGroup(result.group);
      setItems(list=>list.filter(item=>item.id!==invite.id));
      if(location.hash==='#invite-'+invite.id)history.replaceState(history.state,'',location.pathname+location.search);
      setNotice('Invitation declined.');
    }catch(e){setNotice(e.message);}
    setBusy('');
  }

  return <>
    <div role="status" tabIndex={-1} ref={feedback} className="inviteNotice">{notice}</div>
    {error && <p role="alert">{error} <button className="plain" onClick={()=>setReload(n=>n+1)}>Retry</button></p>}
    {!items && !error && <p role="status">Checking invitations…</p>}
    {items?.map(invite=><article key={invite.id} id={'invite-'+invite.id}
      className="inviteTicket directInvite" tabIndex={-1} aria-labelledby={'group-'+invite.id}>
      <small><Icon name="inbox"/> From {displayText(invite.fromName)}</small>
      <h2 id={'group-'+invite.id}>{displayText(invite.groupName)}</h2>
      {invite.expiresAt && <p className="timeHelp">Expires <time dateTime={invite.expiresAt}>{date.format(new Date(invite.expiresAt))} GST</time></p>}
      <div className="inboxActions">
        <button disabled={!!busy} onClick={()=>respond(invite,'accept')}>Accept</button>
        <button disabled={!!busy} className="plain" onClick={()=>respond(invite,'decline')}>Decline</button>
      </div>
    </article>)}
  </>;
}
