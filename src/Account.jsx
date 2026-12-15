import React,{useEffect,useState} from 'react';
import {CampusDesk} from './Campus';
import {productUrl} from './Finds';
import {api} from './ui';
import {displayName,ProfileAvatar,ProfileCoverImage,ProfileEditor} from './ProfileSetup';
import {passAddress} from './SharedPass';
import PageCanvas from './PageCanvas';

export default function Account({user,logout}){
  const [identity,setIdentity]=useState(null);
  const [recovery,setRecovery]=useState('');
  const [data,setData]=useState(null),[error,setError]=useState('');
  const [editing,setEditing]=useState(()=>new URLSearchParams(location.search).get('edit')==='pass'),[notice,setNotice]=useState('');
  const googleAccount=user.startsWith('g.');
  const display=displayName(identity,user);
  const name=display || (googleAccount?'My campus':user);
  const editorButton=React.useRef(null);

  useEffect(()=>{
    let active=true;
    const reportError=error=>{if(active)setError(error.message);};
    api('profile').then(profile=>{if(active)setIdentity(profile);}).catch(reportError);
    Promise.all([api('listings'),api('groups')]).then(([market,groups])=>{
      if(active)setData({
        saved:market.businesses.flatMap(shop=>shop.products.filter(product=>product.saved).map(product=>({...product,shopName:shop.name}))),
        shops:market.businesses.filter(shop=>shop.owner===user),groups
      });
    }).catch(reportError);
    return ()=>{active=false;};
  },[user]);

  function closeEditor(){
    setEditing(false);
    editorButton.current?.focus({preventScroll:true});
  }

  return <PageCanvas key={user} kind="profile" id={user} title={name} editable={Boolean(identity)}>
    <>
    <section className={'profileCover'+(identity?.coverUrl?' hasPassCover':'')}>
    <ProfileCoverImage src={identity?.coverUrl}/>
    <div className="profileImprint" aria-hidden="true"><i className="archMark"/></div><div className="profileIdentity">
    <ProfileAvatar name={name} src={identity?.avatarUrl}/>
    <div><small>My campus pass</small><h1>{name}</h1>
      <p>{[googleAccount?'Signed in with Google':'@'+user,identity?.course,identity?.interest].filter(Boolean).join(' · ')}</p>
      {identity?.bio && <p className="profileBio">{identity.bio}</p>}
      {identity?.passHidden && <p role="status">Campus pass sharing is paused by moderation.</p>}
      {identity && <div className="profilePassActions">
        <button ref={editorButton} type="button" className="profileEdit plain" aria-expanded={editing}
          onClick={()=>{setEditing(!editing);setNotice('');}}>{googleAccount && !display?'Add display name':'Edit campus pass'}</button>
        <a className="profilePassView" href={passAddress(user)}>View campus pass ↗</a>
      </div>}
    </div></div>
    <div className="profileLinks">{data && <nav aria-label="Profile shortcuts">{[[data.saved.length===1?'Saved find':'Saved finds',data.saved.length,'saved-finds'],[data.groups.length===1?'Group':'Groups',data.groups.length,'profile-groups'],[data.shops.length===1?'Shop':'Shops',data.shops.length,'profile-shops']].map(([label,n,id])=><a key={id} href={'#'+id}><strong>{n}</strong>{label}</a>)}</nav>}<button onClick={logout}>Sign out</button></div></section>
    {error && <p role="alert">{error}</p>}
    {notice && <p className="profileUpdate" role="status">{notice}</p>}
    {editing && identity && <section className="profileEditor" aria-label="Edit campus pass">
      <ProfileEditor profile={identity} user={user} cancel={closeEditor} onSave={updated=>{
        setIdentity(current=>({...current,...updated}));
        setNotice('Campus pass updated.');
        closeEditor();
      }}/>
      {!googleAccount && !identity.recovery && <a className="back" href="#recover">Set up your recovery code ↓</a>}
    </section>}
    </>
    {data ? <div className="accountGrid">
    <CampusDesk groups={data.groups} user={user} profile={identity}/><section id="profile-shops"><h2>My businesses</h2>{data.shops.map(s=><a className="accountLink" key={s.id} href={'/?shop='+s.id}>{s.name} ↗</a>)}
      <a className="back" href="/?new=1">+ List a business</a></section>
    <section id="saved-finds"><h2>Saved products</h2>{data.saved.length ? data.saved.map(p=><div className="bookmarkRow" key={p._id}>
      <a href={p.availability==='Archived'?'/?shop='+encodeURIComponent(p.shop):productUrl(p)}>{p.hasPhoto && p.availability!=='Archived' && <img className="savedThumb" src={'/api/products/'+p._id+'/image'} alt=""/>}{p.name} · {p.price}<small>{p.shopName} · {p.availability || 'Available'}{p.stockChanged && ' · Updated '+new Date(p.stockChanged).toLocaleDateString()}</small></a>
      <button className="back" aria-label={'Unsave '+p.name} onClick={async()=>{try{await api('products/'+p._id+'/bookmark',{saved:false});setData(d=>({...d,saved:d.saved.filter(x=>x._id!==p._id)}));}catch(e){setError(e.message);}}}>Remove</button>
      </div>):<p>Products you bookmark in the marketplace appear here. <a href="/">Browse marketplace ↗</a></p>}</section>
    <section id="profile-groups"><h2>My groups</h2>{data.groups.map(g=><a className="accountLink" key={g.id} href={'/groups?id='+g.id}>{g.name} ↗</a>)}
      <a className="back" href="/groups">Open groups ↗</a></section>{!googleAccount && <section><h2 id="recover">Account recovery</h2><p>Keep a one-time recovery code somewhere private in case you forget your password.</p>
      <button className="plain" onClick={async()=>{try{setRecovery((await api('auth/recovery-code',{})).code);sessionStorage.removeItem('recovery-prompt');window.dispatchEvent(new Event('recovery-ready'));}catch(e){setError(e.message);}}}>{recovery?'Replace recovery code':'Generate recovery code'}</button>
      {recovery && <p role="status">Save this code now. It replaces any earlier code.<br/><code>{recovery}</code></p>}</section>}</div> : !error && <p>Loading your account…</p>}</PageCanvas>;
}
