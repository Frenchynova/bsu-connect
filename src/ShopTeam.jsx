import React,{useId,useLayoutEffect,useRef,useState} from 'react';
import {api} from './ui';
import {displayText} from './displayText';
import {ProfileAvatar} from './ProfileSetup';
import {StudentPassLink,passAddress} from './SharedPass';
import Icon from './Icon';

const roles=['Owner','Co-owner'];
const actions={add:'Add co-owner',remove:'Remove co-owner',leave:'Leave team'};

function TeamDialog({shop,user,people,hidden,reload,close}){
  const dialog=useRef(null), heading=useRef(null);
  const id=useId();
  const [handle,setHandle]=useState('');
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const owner=user===shop.owner;
  const manager=owner || shop.canManage;
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{heading.current.focus();},[pending]);
  function review(change){
    setError('');setNotice('');setPending(change);
  }
  async function save(){
    if(busy || !pending)return;
    setBusy(true);setError('');
    try{
      await api('listings/'+encodeURIComponent(shop.id)+'/coowners',pending);
      try{await reload();}
      catch{location.reload();return;}
      if(pending.action==='leave'){close();return;}
      setHandle('');setPending(null);
      setNotice(pending.action==='add'?'Co-owner added.':'Co-owner removed.');
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <dialog ref={dialog} className="teamDialog" aria-labelledby={id}
    onCancel={e=>{e.preventDefault();if(!busy)pending?review(null):close();}}>
    <div className="teamTitle">
      <h2 tabIndex={-1} ref={heading} id={id}>{pending?actions[pending.action]+'?':'Shop team'}</h2>
      <button type="button" aria-label="Close team" disabled={busy} onClick={close}><Icon name="close"/></button>
    </div>
    <p className="teamShopName">{displayText(shop.name)}</p>
    {notice && <p role="status">{notice}</p>}
    {pending?<div className="teamReview">
      {pending.action==='add' && <p><b>@{pending.handle}</b> will be able to edit this shop, change its design, manage products and review or approve every order request. Only you can manage the team or delete the shop.</p>}
      {pending.action==='remove' && <p><b>@{pending.handle}</b> will lose editing access. Their work will stay in this shop.</p>}
      {pending.action==='leave' && <p>You’ll lose editing access. Your work will stay in the shop. The owner can add you again.</p>}
      <div className="teamActions">
        <button type="button" disabled={busy} onClick={()=>review(null)}>Cancel</button>
        <button type="button" className="teamPrimary" disabled={busy} onClick={save}>{busy?'Saving…':actions[pending.action]}</button>
      </div>
    </div>:<>
      <ul>
        {people.map(({handle,pass},index)=><li key={handle}>
          <div>
            <StudentPassLink handle={handle} summary={pass} name={handle===user?'You':'Campus student'}/>
            <small>{roles[index?1:0]}{manager?' · @'+handle:''}{handle===user?' (you)':''}</small>
          </div>
          {owner && index>0 && <button type="button" aria-label={'Remove @'+handle} onClick={()=>review({action:'remove',handle})}>Remove</button>}
        </li>)}
      </ul>
      {hidden>0 && <p>{hidden} {hidden===1?'additional co-owner':'additional co-owners'}{user?' with a private campus pass.':'.'}</p>}
      {!user && <a className="teamSignIn" href={'/login?next='+encodeURIComponent('/?shop='+shop.id)}>Sign in to see shared campus passes</a>}
      {owner && (people.length<6?<form onSubmit={e=>{
        e.preventDefault();
        const value=handle.trim().replace(/^@/,'').toLowerCase();
        if(!/^(?:[a-z0-9_]{3,24}|g\.[a-f0-9]{24})$/.test(value)){setError('Enter the exact username.');return;}
        if(people.some(member=>member.handle===value)){setError('This student is already on the team.');return;}
        review({action:'add',handle:value});
      }}>
        <label><span className="fieldCaption">Co-owner username</span><input type="text" value={handle} onChange={e=>{setHandle(e.target.value);setError('');}}
          autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={27} required placeholder="@username"/></label>
        <small>Ask them to copy their username from Profile under My businesses.</small>
        <button className="teamPrimary" type="submit">Add co-owner</button>
      </form>:<p>You have all five co-owner spots filled.</p>)}
      {manager && !owner && <button type="button" onClick={()=>review({action:'leave'})}>Leave team</button>}
    </>}
    {error && <p role="alert">{error}</p>}
  </dialog>;
}

export default function ShopTeam({shop,user,reload}){
  const [open,setOpen]=useState(false);
  if(!shop.owner)return null;
  const people=[{handle:shop.owner,pass:shop.ownerPass},...(shop.coOwners || [])];
  const count=1+(shop.coOwnerCount ?? people.length-1);
  const manager=user===shop.owner || shop.canManage;
  const visible=people.slice(0,2);
  const extra=count-visible.length;
  const showTeam=()=>setOpen(true);
  return <div className="shopTeam">
    <span>Run by</span>
    {count===1?<StudentPassLink handle={shop.owner} summary={shop.ownerPass} name="a campus student"/>:
      <div className="teamFaces" role="group" aria-label={'Shop team of '+count}>
        {visible.map(({handle,pass},index)=>{
          const name=displayText(pass?.display || roles[index]);
          return pass?<a key={handle} title={name} href={passAddress(handle)} aria-label={name+' · '+roles[index]}>
            <ProfileAvatar name={name} src={pass.avatarUrl}/>
          </a>:<span key={handle} className="teamPrivate" title={name}>
            <span className="profileSeal" aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor">
              <circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0Z"/>
            </svg></span><span className="srOnly">{name}</span>
          </span>;
        })}
        {extra>0 && <button type="button" onClick={showTeam} aria-haspopup="dialog" aria-label={'Show '+extra+' more team members'}>+{extra}</button>}
      </div>}
    {(manager || count>1) && <button type="button" className="teamOpen" aria-haspopup="dialog" onClick={showTeam}>
      {manager?'Manage team':'View team'}
    </button>}
    {open && <TeamDialog shop={shop} user={user} people={people} hidden={count-people.length}
      reload={reload} close={()=>setOpen(false)}/>}
  </div>;
}
