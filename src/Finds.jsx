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

export function LoadMore({shelf,pagination,onLoad}){
  return <button type="button" className="marketLoadMore" disabled={Boolean(pagination)} onClick={onLoad}>
    {pagination===shelf?'Loading '+shelf+'…':'Load more '+shelf}
  </button>;
}

export function Finds({page,failed,filters,href,shopLink,pagination,loadMore}){
  const {available,budget}=filters;
  const services=filters.section==='services';
  return <section className="finds marketShelf" aria-labelledby="market-products">
    <div className="marketShelfHeading" data-reveal="">
      <h2 id="market-products">{services?'Services':'Products'}</h2>{page && <p role="status">{page.items.length}{page.next?'+':''}<span className="srOnly"> results</span></p>}
    </div>
    {page ? page.items.length ? <div className="findGrid" data-layout={page.items.length===1?'single':page.items.length>3 && filters.sort==='Newest'?'masonry':'grid'}>{page.items.map(product=><article className="findCard" key={product._id} data-reveal="">
      <div className="findPhoto">{product.hasPhoto?<img src={'/api/products/'+product._id+'/image'} alt={product.alt} loading="lazy"/>:<MissingPhoto name={product.name}/>}
      {product.availability!=='Available' && <span className="marketStock">{product.availability}</span>}</div>
      <div className="findLabel">
        <a className="businessName" {...shopLink(product.shop,'maker-'+product._id)}>{displayText(product.sellerName)} <Icon/></a>
        <a className="findProduct" href={href(product)}><strong>{displayText(product.name)}</strong><span>{displayText(product.price)}</span></a>
      </div>
      {page.items.length===1 && <span className="findLink" aria-hidden="true">{services?'View service':'View product'} <span aria-hidden="true"><Icon/></span></span>}
    </article>)}</div>:
      <div className="marketEmpty marketEmptyCompact">
        <p>{services?'No services match this selection.':available || budget || filters.search.trim() ? 'No products match your search and filters.' : 'There are no products in this selection yet.'}</p>
      </div> : !failed && <p role="status">Loading products…</p>}
    {page?.next && <LoadMore shelf="products" pagination={pagination} onLoad={loadMore}/>}
  </section>;
}
