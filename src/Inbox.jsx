import React, {useEffect, useState} from 'react';
import {api, Field, Form} from './ui';

const inboxUrl = '/groups?view=inbox';
const updateDate = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dubai'});

function readInvite(value) {
  const input = value.trim();
  let code = input;
  if (/^https?:\/\//i.test(input)) code = new URL(input).searchParams.get('invite') || '';
  if (!/^[0-9a-f]{24}$/i.test(code)) throw new Error('Enter the 24-character code or paste the full invitation link.');
  return code.toLowerCase();
}

function InviteInbox({initialCode, visitId, signIn, user}) {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(Boolean(user && initialCode));
  const [groups, setGroups] = useState([]);
  const [groupError, setGroupError] = useState('');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api('groups').then(data => { if (active) setGroups(data); })
      .catch(error => { if (active) setGroupError(error.message); });
    if (initialCode) {
      Promise.resolve().then(() => readInvite(initialCode))
        .then(code => api('invite-preview', {code}).then(data => ({...data, code})))
        .then(data => { if (active) setPreview(data); })
        .catch(error => { if (active) setError(error.message); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [user, initialCode]);

  async function inspect({invitation}) {
    const code = readInvite(invitation);
    setPreview({...await api('invite-preview', {code}), code});
    setError('');
  }

  async function join() {
    setJoining(true);
    setError('');
    try {
      const group = await api('groups/join', {code:preview.code});
      const destination = new URLSearchParams({id:group.id});
      if (visitId) destination.set('visit', visitId);
      location.replace('/groups?'+destination);
    } catch (error) {
      setError(error.message);
      setJoining(false);
    }
  }

  if (!user) {
    return <div className="inboxEmpty"><h2>Private group invitations</h2>
      <p>Sign in to preview an invitation or join with a code.</p>
      <button onClick={() => signIn(location.pathname+location.search)}>Sign in to view invites</button>
    </div>;
  }

  return <div className="inboxInviteGrid">
    <section aria-label="Incoming invitation">
      {loading && <p role="status">Looking up your invitation…</p>}
      {error && <p role="alert">{error}</p>}
      {preview ? <article className="inviteTicket">
        <small>Group invitation</small><h2>{preview.name}</h2>
        <p>{preview.alreadyMember?'You’re already a member of this group.':'Accept to see the group’s plans and updates.'}</p>
        {preview.expiresAt && <p className="timeHelp">Link expires {updateDate.format(new Date(preview.expiresAt))} GST.</p>}
        <div className="inboxActions">
          <button disabled={joining} onClick={join}>{joining?'Opening group…':preview.alreadyMember?'Open group':'Accept invitation'}</button>
          <button className="plain" disabled={joining} onClick={() => {setPreview(null);setError('');}}>Use another code</button>
        </div>
      </article> : !loading && <Form title="Check an invitation" submit="Preview invite" pending="Checking invite…" onSave={inspect}>
        <Field label="Invite code or link" name="invitation" autoComplete="off" spellCheck={false} maxLength={2048}/>
      </Form>}
    </section>
    <section className="ownerInviteRail" aria-labelledby="owner-invites">
      <h2 id="owner-invites">Share an invitation</h2>
      <p>Choose a group you organise to manage its link, code, and QR.</p>
      {groupError && <p role="alert">{groupError}</p>}
      {groups.filter(group => group.isOwner).map(group => <a className="accountLink" key={group.id} href={'/groups?id='+encodeURIComponent(group.id)+'#group-invite'}>{group.name} ↗</a>)}
      {!groupError && !groups.some(group => group.isOwner) && <a className="plain" href="/groups?action=create">Create a group ↗</a>}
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
    let active = true;
    api('activity').then(data => { if (active) setPage(data); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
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

  if (!user) return <div className="inboxEmpty"><h2>Your group updates</h2>
    <p>Sign in to see polls, invitations and changes to your plans.</p>
    <button onClick={() => signIn(inboxUrl)}>Sign in to view updates</button>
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
        <div><small>{event.groupName}{!event.read && <span className="inboxUnread">Unread</span>}</small>
          <a href={event.href}>{event.text} <span aria-hidden="true">↗</span></a></div>
        <time dateTime={event.at}>{updateDate.format(new Date(event.at))} GST</time>
      </li>)}
    </ol>}
    {page && !page.events.length && <div className="inboxEmpty"><h2>No plan updates yet</h2>
      <p>Polls, confirmed outings and changes from your groups appear here.</p><a className="plain" href="/groups#my-groups">Open my groups ↗</a>
    </div>}
    {page?.nextCursor && <button className="plain inboxMore" disabled={Boolean(pending)} onClick={() => refresh(true)}>Load older updates</button>}
  </>;
}

export default function Inbox({user, signIn}) {
  const params = new URLSearchParams(location.search);
  const code = params.get('invite');
  const visitId = params.get('visit');
  const invites = params.get('tab') === 'invites' || Boolean(code) || params.get('action') === 'join';
  const visit = visitId ? '&visit='+encodeURIComponent(visitId) : '';

  return <section className="outingsInbox" aria-labelledby="inbox-title">
    <a className="back inboxBack" href="/groups">← Back to Outings</a>
    <div className="inboxHeading">
      <div><h1 id="inbox-title">Outings <em>inbox.</em></h1><p>Group invitations and changes to your plans.</p></div>
      <div className="inboxSeal" aria-hidden="true"><i className="archMark"/></div>
    </div>
    <nav className="inboxTabs" aria-label="Outings inbox">
      <a href={inboxUrl+visit} aria-current={!invites?'page':undefined}>Plan updates</a>
      <a href={inboxUrl+'&tab=invites'+visit} aria-current={invites?'page':undefined}>Invites</a>
    </nav>
    <div className="inboxContent">
      {invites ? <InviteInbox initialCode={code} visitId={visitId} user={user} signIn={signIn}/> : <PlanUpdates key={user} user={user} signIn={signIn}/>}
    </div>
  </section>;
}
