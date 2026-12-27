import {displayText} from './displayText';
import Icon from './Icon';
import {MailFlight} from './MailFlight';
import DirectInvites from './DirectInvites';
import React, {useEffect, useState} from 'react';
import {api, CopyUsername, Field, Form} from './ui';

const inboxUrl = '/groups?view=inbox';
const updateDate = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dubai'});

async function previewInvite(value) {
  let code = value.trim();
  if (/^https?:\/\//i.test(code)) code = new URL(code).searchParams.get('invite') || '';
  if (!/^[0-9a-f]{24}$/i.test(code)) throw new Error('Enter the 24-character code or paste the full invitation link.');
  code = code.toLowerCase();
  return {...await api('invite-preview', {code}), code};
}

function InviteInbox({initialCode, visitId, signIn, user}) {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(Boolean(user && initialCode));
  const [ownedGroups, setOwnedGroups] = useState([]);
  const [groupError, setGroupError] = useState('');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api('groups').then(groups => { if (active) setOwnedGroups(groups.filter(group => group.isOwner)); })
      .catch(error => { if (active) setGroupError(error.message); });
    if (initialCode) {
      previewInvite(initialCode)
        .then(data => { if (active) setPreview(data); })
        .catch(error => { if (active) setError(error.message); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [user, initialCode]);

  async function inspect({invitation}) {
    setPreview(await previewInvite(invitation));
    setError('');
  }

  function openGroup(group) {
    const destination = new URLSearchParams({id:group.id});
    if (visitId) destination.set('visit', visitId);
    location.replace('/groups?'+destination);
  }

  async function join() {
    setJoining(true);
    setError('');
    try {
      openGroup(await api('groups/join', {code:preview.code}));
    } catch (error) {
      setError(error.message);
      setJoining(false);
    }
  }

  if (!user) {
    return <div className="inboxEmpty"><MailFlight/><h2>Sign in for invites</h2>
      <button onClick={() => signIn(location.pathname+location.search+location.hash)}>Sign in</button>
    </div>;
  }

  return <div className="inboxInviteGrid">
    <section aria-label="Incoming invitation">
      {!loading && !preview && <DirectInvites key={user} openGroup={openGroup}/>}
      {loading && <p role="status">Looking up your invitation…</p>}
      {error && <p role="alert">{error}</p>}
      {preview ? <article className="inviteTicket">
        <h2>{displayText(preview.name)}</h2>
        {preview.alreadyMember && <p>You’re already a member.</p>}
        {preview.expiresAt && <p className="timeHelp">Link expires {updateDate.format(new Date(preview.expiresAt))} GST.</p>}
        <div className="inboxActions">
          <button disabled={joining} onClick={join}>{joining?'Opening group…':preview.alreadyMember?'Open group':'Accept invitation'}</button>
          <button className="plain" disabled={joining} onClick={() => {setPreview(null);setError('');}}>Another code</button>
        </div>
      </article> : !loading && <Form title="Join a group" submit="Preview invite" pending="Checking invite…" onSave={inspect}>
        <Field label="Invite code or link" name="invitation" autoComplete="off" spellCheck={false} maxLength={2048}/>
      </Form>}
      {!preview && !loading && <CopyUsername user={user} group/>}
    </section>
    <section className="ownerInviteRail" aria-labelledby="owner-invites">
      <h2 id="owner-invites">Invite friends</h2>
      {groupError && <p role="alert">{groupError}</p>}
      {ownedGroups.map(group => <a className="accountLink" key={group.id} href={'/groups?id='+encodeURIComponent(group.id)+'#group-invite'}>{displayText(group.name)} <Icon/></a>)}
      {!groupError && !ownedGroups.length && <a className="plain" href={'/groups?action=create'+(visitId?'&visit='+encodeURIComponent(visitId):'')}>Create a group <Icon/></a>}
    </section>
  </div>;
}

function PlanUpdates({user, signIn}) {
  const [page, setPage] = useState(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const hasUnread = page?.events.some(event => !event.read);
  useEffect(() => {
    if (!user) return;
    let controller;
    function load(){
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      api('activity',undefined,signal).then(data=>{
        if(!signal.aborted){setPage(data);setError('');setNotice('');}
      }).catch(e=>{if(!signal.aborted)setError(e.message);});
    }
    load();
    function synced({detail}){
      setPage(current=>{
        if(!current)return current;
        const read=e=>e.read || (detail.through?e.at<=detail.through:detail.readIds.includes(e.id));
        const changed=current.events.filter(e=>!e.read && read(e)).length;
        return {...current,unreadCount:detail.through?current.events.filter(e=>!read(e)).length:Math.max(0,current.unreadCount-changed),
          events:current.events.map(e=>read(e)?{...e,read:true}:e)};
      });
    }
    window.addEventListener('konnekt-notifications-read',synced);
    function restore(event){if(event.persisted)load();}
    window.addEventListener('pageshow',restore);
    return ()=>{controller.abort();window.removeEventListener('pageshow',restore);window.removeEventListener('konnekt-notifications-read',synced);};
  }, [user]);

  async function refresh(append = false) {
    setError('');
    setNotice('');
    setPending(append?'more':'refresh');
    try {
      const data = await api('activity'+(append?'?before='+encodeURIComponent(page.nextCursor):''));
      setPage(current => append ? {...data, events:[...new Map([...current.events, ...data.events].map(event => [event.id,event])).values()]} : data);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending('');
    }
  }

  async function markRead() {
    if (pending || !hasUnread) return;
    const ids = page.events.filter(event => !event.read).map(event => event.id);
    setPending('read');
    setError('');
    setNotice('');
    try {
      for (let i = 0; i < ids.length; i += 50) {
        const {readIds, unreadCount} = await api('activity/read', {ids:ids.slice(i, i + 50)});
        const marked = new Set(readIds);
        setPage(current => ({
          ...current,
          unreadCount,
          events: current.events.map(event => marked.has(event.id) ? {...event, read:true} : event),
        }));
      }
      setNotice('Shown updates marked as read.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending('');
    }
  }

  if (!user) return <div className="inboxEmpty"><MailFlight/><h2>Sign in for updates</h2>
    <button onClick={() => signIn(location.pathname+location.search)}>Sign in</button>
  </div>;

  return <>
    <div className="inboxUpdateBar">
      <p role="status">{page ? (page.unreadCount ? page.unreadCount+' unread' : 'You’re caught up') : !error ? 'Loading plan updates…' : ''}</p>
      <div className="inboxActions">
        <button className="plain" disabled={Boolean(pending) || (!page && !error)} onClick={() => refresh()}>Refresh</button>
        {page?.events.length > 0 && <button aria-disabled={Boolean(pending) || !hasUnread} onClick={markRead}>Mark shown as read</button>}
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {page?.events.length > 0 && <ol className="inboxEvents">
      {page.events.map(event => <li key={event.id} data-unread={!event.read}>
        <div><small>{displayText(event.groupName)}{!event.read && <span className="inboxUnread">Unread</span>}</small>
          <a href={event.href}>{displayText(event.text)} <span aria-hidden="true"><Icon/></span></a></div>
        <time dateTime={event.at}>{updateDate.format(new Date(event.at))} GST</time>
      </li>)}
    </ol>}
    {page && !page.events.length && <div className="inboxEmpty"><MailFlight/><h2>No updates yet</h2>
      <a className="plain" href={groupsHref()}>My groups <Icon/></a>
    </div>}
    {page?.nextCursor && <button className="plain inboxMore" disabled={Boolean(pending)} onClick={() => refresh(true)}>Load older updates</button>}
  </>;
}

function groupsHref(){
  const visit=new URLSearchParams(location.search).get('visit');
  return '/groups'+(visit?'?visit='+encodeURIComponent(visit):'')+'#my-groups';
}

function InboxLetter(){
  return <svg className="inboxLetter" viewBox="0 0 132 112" aria-hidden="true" fill="none"
    stroke="#14486e" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
    <g transform="rotate(8 64 55)">
      <path d="M20 48 64 15 109 48V95H20Z" fill="#fff" stroke="#fff" strokeWidth="15"/>
      <path d="M20 48 64 15 109 48V95H20Z" fill="#3782b0"/>
      <g className="messageSlip">
        <rect x="32" y="20" width="65" height="64" rx="7" fill="#fff"/>
        <path d="M44 33H72M44 42H84" stroke="#74bce9" strokeWidth="5"/>
        <path d="M44 53H66" stroke="#74bce9" strokeWidth="4"/>
      </g>
      <path d="M20 48 65 74 109 48V95H20Z" fill="#91ceed"/>
      <path d="m20 95 45-29 44 29Z" fill="#bfe6fb"/>
      <path d="M65 81c-24-13-5-25 0-14 6-11 23 1 0 14Z" fill="white" strokeWidth="3"/>
    </g>
    <path className="lensShine" d="M113 10Q114 22 125 23Q114 24 113 36Q112 24 101 23Q112 22 113 10Z" fill="#fff" strokeWidth="2"/>
  </svg>;
}

export default function Inbox({user, signIn}) {
  const params = new URLSearchParams(location.search);
  const code = params.get('invite');
  const visitId = params.get('visit');
  const invites = params.get('tab') === 'invites' || Boolean(code) || params.get('action') === 'join';
  const visit = visitId ? '&visit='+encodeURIComponent(visitId) : '';

  return <section className="outingsInbox" aria-labelledby="inbox-title">
    <a className="back inboxBack" href={visitId?groupsHref():'/groups'}><Icon name="left"/> Outings</a>
    <div className="inboxHeading">
      <InboxLetter/><h1 id="inbox-title">Inbox<span aria-hidden="true">.</span></h1>
    </div>
    <nav className="inboxTabs" aria-label="Outings inbox">
      <a href={inboxUrl+visit} aria-current={!invites?'page':undefined} onClick={e=>{if(!invites)e.preventDefault();}}>Updates</a>
      <a href={inboxUrl+'&tab=invites'+visit} aria-current={invites?'page':undefined} onClick={e=>{if(invites)e.preventDefault();}}>Invites</a>
    </nav>
    <div className="inboxContent">
      {invites ? <InviteInbox initialCode={code} visitId={visitId} user={user} signIn={signIn}/> : <PlanUpdates key={user} user={user} signIn={signIn}/>}
    </div>
  </section>;
}
