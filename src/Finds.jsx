import {displayText} from './displayText';
import Icon from './Icon';
import {OrderButton,SellerOrdersLink} from './Orders';
import React,{useState} from 'react';
import {api,Form,Field} from './ui';
import {ProductPhoto} from './Interactions';
export const productUrl=p=>'/?shop='+encodeURIComponent(p.shop)+'&product='+encodeURIComponent(p._id);

function MissingPhoto({name}) {
  return <div className="missingPhoto"><span aria-hidden="true">{Array.from(displayText(name,'Item').trim())[0]}</span><small>No photo provided</small></div>;
}
export function ProductPage({p,shop,user,signIn,reload,marketHref,shopHref,tools}){
  const [mode,setMode]=useState(''),[groups,setGroups]=useState([]),[message,setMessage]=useState('');
  const [pending,setPending]=useState('');
  const groupPicker=React.useRef(null);
  React.useEffect(()=>{
    if(mode==='visit'){
      groupPicker.current?.scrollIntoView({block:'nearest'});
      groupPicker.current?.focus({preventScroll:true});
    }
  },[mode]);
  const visitButton=React.useRef(null);
  const visual=React.useRef(null), bookmark=React.useRef(null);
  function animateSave(){
    if(document.documentElement.dataset.motion==='off' || matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const image=visual.current?.querySelector('img');
    if(!image || !bookmark.current || !image.animate)return;
    const from=image.getBoundingClientRect(),to=bookmark.current.getBoundingClientRect();
    const copy=image.cloneNode();copy.removeAttribute('id');copy.alt='';copy.setAttribute('aria-hidden','true');
    Object.assign(copy.style,{position:'fixed',left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',objectFit:'cover',zIndex:10,pointerEvents:'none',transformOrigin:'top left'});
    document.body.append(copy);
    const motion=copy.animate([{opacity:.8,transform:'none'},{opacity:0,transform:'translate('+(to.left-from.left)+'px,'+(to.top-from.top)+'px) scale(.07)'}],{duration:390,easing:'cubic-bezier(.3,.65,.2,1)'});
    motion.onfinish=motion.oncancel=()=>copy.remove();
  }
  React.useEffect(()=>{
    const url=new URL(location.href);
    if(user && p.availability!=='Archived' && url.searchParams.get('action')==='visit'){
      url.searchParams.delete('action');
      history.replaceState(history.state,'',url);
      act('visit');
    }
  },[user]);
  async function act(action){
    if(pending)return;
    if(action===mode){setMode('');setMessage('');return;}
    setPending(action);
    setMessage('');
    try{
      if(action==='share'){
        const shareUrl=new URL(productUrl(p),location.origin).href;
        try{
          await navigator.clipboard.writeText(shareUrl);
          setMode('');setMessage('Product link copied.');
        }catch{
          setMode('share');
        }
        return;
      }
      if(!user){
        const url=new URL(location.href);
        if(action==='visit') url.searchParams.set('action','visit');
        signIn(url.pathname+url.search);
        return;
      }
      if(action==='save'){await api('products/'+p._id+'/bookmark',{saved:!p.saved});if(!p.saved)animateSave();await reload();setMessage(p.saved?'Removed from saved products.':'Saved to your profile.');}
      if(action==='visit'){setGroups(await api('groups'));setMode('visit');}
      if(action==='report')setMode('report');
    }catch(e){setMessage(e.message);}
    finally{setPending('');}
  }
  const service=shop.category==='Services';
  const archived=p.availability==='Archived';
  const owner=Boolean(tools);
  const today=new Date(Date.now()+4*3600000).toISOString().slice(0,10);
  const upcoming=p.pickupDate && p.pickupDate>=today;
  const shareUrl=new URL(productUrl(p),location.origin).href;
  return <>
    <nav className="marketPath" aria-label="Product location">
      <a href={marketHref}><Icon name="left"/> Marketplace</a><span aria-hidden="true">/</span><a href={shopHref}>{displayText(shop.name)}</a>
    </nav>
    <section className="productSpread" data-owner={owner}>
      <div ref={visual} className="productVisual">{p.hasPhoto?<ProductPhoto product={p}/>:<MissingPhoto name={p.name}/>}</div>
      <div className="productDetails">
        <small className="productCategory"><Icon name="spark"/>{shop.category}{shop.coverProduct===p._id?' · Featured':''}</small>
        <h1>{displayText(p.name)}</h1>
        <p className="productFacts"><strong>{displayText(p.price)}</strong><span className="marketStock" data-stock={p.availability || 'Available'}>{p.availability || 'Available'}</span></p>
        <p>{displayText(p.description)}</p>
        {(p.pickup || upcoming || (owner && p.pickupDate)) && <div className="pickupInfo">
          <strong><Icon name="calendar"/>{service?'Availability':'Pickup'}</strong>
          {upcoming?<time dateTime={p.pickupDate}>{new Date(p.pickupDate+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time>
            :owner && p.pickupDate && <span>Date passed. Edit to update it.</span>}
          {p.pickup && <p>{displayText(p.pickup)}</p>}
        </div>}
        {owner && <section className="manageProduct">
          <div className="manageProductTop">
            <h2>Manage {service?'service':'product'}</h2>
            <SellerOrdersLink shop={shop} product={p}/>
          </div>
          {tools}
        </section>}
        {(!owner || p.saved) && <div className="buttonRail marketProductActions">
          {!owner && p.availability==='Available' && <OrderButton product={p} shop={shop} user={user} signIn={signIn}/>}
          {!archived && !owner && shop.contact && <a className="plain contactShop" href={shop.contact} target="_blank" rel="noreferrer">Contact seller <Icon/></a>}
          {!archived && <button className="plain visitFriends" ref={visitButton} disabled={Boolean(pending)} aria-expanded={mode==='visit'} onClick={()=>act('visit')}>{pending==='visit'?'Opening groups…':'Plan a visit with friends'}</button>}
          {(!archived || p.saved) && <button className="saveListing" ref={bookmark} disabled={Boolean(pending)} aria-pressed={p.saved} onClick={()=>act('save')}>{pending==='save'?'Saving…':p.saved?'Unsave product':'Save product'}</button>}
        </div>}
        <div className="marketUtility">
          {!archived && <button type="button" className="back" disabled={Boolean(pending)} aria-expanded={mode==='share'} onClick={()=>act('share')}><Icon name="copy"/> Copy link</button>}
          {owner && !archived && !p.saved && <button type="button" className="back" ref={visitButton} disabled={Boolean(pending)} aria-expanded={mode==='visit'} onClick={()=>act('visit')}>Plan a visit</button>}
          {!archived && !owner && <button type="button" className="back" aria-expanded={mode==='report'} onClick={()=>act('report')}>Report listing</button>}
        </div>
        {mode==='share' && <label className="marketShare">Product link
          <input readOnly value={shareUrl} onFocus={event=>event.currentTarget.select()}/>
        </label>}
        {mode==='visit' && !archived && <section className="visitPicker" ref={groupPicker} tabIndex={-1}>
          <div><h2>Choose your group</h2><button type="button" className="plain" onClick={()=>{setMode('');visitButton.current?.focus();}}>Close</button></div>
          {groups.map(g=><a key={g.id} className="accountLink" href={'/groups?id='+g.id+'&visit='+p._id}>{displayText(g.name)} <Icon name="right"/></a>)}
          <a href={'/groups?action=create&visit='+p._id}>{groups.length?'Create a group':'Create your first group'} <Icon name="right"/></a>
          <a href={'/groups?view=inbox&tab=invites&visit='+p._id}>Join with a code <Icon name="right"/></a>
        </section>}
        {mode==='report' && <Form title="Report this listing" submit="Send report" cancel={()=>setMode('')} onSave={async f=>{await api('reports',{...f,product:p._id});setMode('');setMessage('Report submitted for review.');}}><Field label="Reason" name="reason" maxLength={200}/></Form>}
        {message && <p role="status">{message}</p>}
        <a className="allShopItems" href={shopHref+'#shop-products'}>{owner?(service?'All my services':'All my products'):'More from '+displayText(shop.name)} <Icon name="right"/></a>
      </div>
    </section>
  </>;
}

export function LoadMore({shelf,label,pagination,onLoad}){
  return <button type="button" className="marketLoadMore" disabled={Boolean(pagination)} onClick={onLoad}>
    {pagination===shelf?'Loading '+label+'…':<>More {label} <Icon name="down"/></>}
  </button>;
}

export function Finds({page,failed,filters,href,shopLink,pagination,loadMore,reset,hasSellers,spotlight}){
  const services=filters.section==='services';
  const label=services?'Services':'Products';
  return <section className="directoryShelf" aria-labelledby="market-products">
    <div className="directoryHeading">
      <h2 id="market-products">{services?'Offers':label} {page && <span>{page.items.length}{page.next?'+':''}</span>}</h2>
      <nav aria-label="Market sections">
        {hasSellers && <a href="#market-shops">{services?'Providers':'Shops'} <Icon name="down"/></a>}
        {spotlight && <a href="#maker-spotlight">Spotlight <Icon name="down"/></a>}
      </nav>
    </div>
    <div role="status" className="srOnly">{page?label+' shown: '+page.items.length:!failed?'Searching…':''}</div>
    {page ? page.items.length ? <div className="directoryGrid">{page.items.map((product,i)=>
      <article className="findCard" key={product._id} data-reveal="">
        <div className="findPhoto">{product.hasPhoto
          ?<img src={'/api/products/'+product._id+'/image'} alt={product.alt || ''} loading={i<2?'eager':'lazy'}/>
          :<span className="directoryInitial" aria-hidden="true">{Array.from(displayText(product.name,'Item'))[0]}</span>}
          {product.availability!=='Available' && <span className="marketStock">{product.availability}</span>}
        </div>
        <a className="businessName" {...shopLink(product.shop,'maker-'+product._id)}>{displayText(product.sellerName)} <Icon/></a>
        <a className="findProduct" href={href(product)}>
          <strong>{displayText(product.name)}</strong><span>{displayText(product.price)} <Icon name="right"/></span>
        </a>
      </article>)}</div>:
      <div className="directoryEmpty">
        <Icon name="search"/>
        <h3>{reset?'No '+label.toLowerCase()+' match your search.':'No '+label.toLowerCase()+' listed yet.'}</h3>
        {hasSellers && <p>{services?'Browse the providers below.':'Browse the shops below.'}</p>}
        {reset && <button type="button" onClick={reset}>Show all {label.toLowerCase()}</button>}
      </div> : !failed && <div className="directoryGrid" aria-hidden="true">{[1,2,3,4].map(i=><div key={i} className="directoryLoading"/>)}</div>}
    {page?.next && <LoadMore shelf="products" label={label.toLowerCase()} pagination={pagination} onLoad={loadMore}/>}
  </section>;
}
