import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {api} from './ui';
import {displayText} from './displayText';
import {StudentPassLink} from './SharedPass';
import Icon from './Icon';
import {Receipt} from './ShopArt';
import DeliveryArt from './DeliveryArt';

const ordersUrl='/account?view=orders';
const incomingUrl=ordersUrl+'&tab=received';
const orderLink=id=>ordersUrl+'#order-'+encodeURIComponent(id);
const reference=id=>'#'+id.slice(-8).toUpperCase();
const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Dubai'});
const states={pending:'Pending',approved:'Approved',declined:'Declined',cancelled:'Cancelled',completed:'Completed'};
const actions={
  approve:['Approve','Accept this request if you can fulfil it. The buyer will see it as approved.'],
  decline:['Decline','The buyer will see that you declined their request.'],
  cancel:['Cancel order','This closes the order. Both sides will see it as cancelled.'],
  complete:['Mark complete','Only mark this complete after the buyer receives the item or service.'],
};

export function SellerOrdersLink({shop,product}){
  const href=incomingUrl+'&shop='+encodeURIComponent(shop.id)+(product?'&product='+encodeURIComponent(product._id):'');
  return <a className="sellerInbox" href={href}><Icon name="orders"/>Orders
    {shop.pendingOrders>0 && <span>{shop.pendingOrders}<span className="srOnly"> pending</span></span>}
  </a>;
}

// Multiply in whole fils to avoid rounding errors. A price starting with “From” stays an estimate.
function totalPrice(price,quantity){
  const match=/^(From )?AED (\d+)\.(\d{2})$/.exec(price);
  if(!match || quantity<1 || quantity>99 || !Number.isInteger(quantity))return '';
  const fils=(Number(match[2])*100+Number(match[3]))*quantity;
  if(!Number.isSafeInteger(fils))return '';
  return (match[1]||'')+'AED '+(fils/100).toFixed(2);
}

function OrderPicture({id,hasPhoto}){
  const [failed,setFailed]=useState('');
  return <span className="orderPicture" aria-hidden="true">
    {hasPhoto && id!==failed?<img src={'/api/products/'+encodeURIComponent(id)+'/image'} loading="lazy"
      alt="" onError={()=>setFailed(id)}/>:<Icon name="bag"/>}
  </span>;
}

function OrderDialog({title,close,busy,children}){
  const dialog=useRef(null),heading=useRef(null),id=useId();
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{dialog.current.scrollTop=0;heading.current.focus({preventScroll:true});},[title]);
  return <dialog ref={dialog} className="orderSheet" aria-labelledby={id}
    onCancel={event=>{event.preventDefault();if(!busy)close();}}>
    <div className="orderTitle">
      <h2 id={id} tabIndex={-1} ref={heading}>{title}</h2>
      <button type="button" aria-label="Close order" disabled={busy} onClick={close}><Icon name="close"/></button>
    </div>
    {children}
  </dialog>;
}

function OrderForm({product,shop,close,onSent}){
  const [quantity,setQuantity]=useState('1'),[note,setNote]=useState('');
  const [review,setReview]=useState(false),[busy,setBusy]=useState(false);
  const [sent,setSent]=useState(null),[error,setError]=useState('');
  const total=totalPrice(product.price,Number(quantity));
  const step=delta=>setQuantity(String(Math.min(99,Math.max(1,Math.floor(Number(quantity))+delta))));
  async function send(){
    if(busy)return;
    setBusy(true);setError('');
    try{
      const order=await api('listings/'+shop.id+'/products/'+product._id+'/orders',{
        quantity:Number(quantity),note:note.trim(),revision:product.revision??0,
      });
      setSent(order);onSent(order.id);
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <OrderDialog title={sent?'Request sent':review?'Review request':'Order request'} close={close} busy={busy}>
    <div className="orderItem">
      <OrderPicture id={product._id} hasPhoto={product.hasPhoto}/>
      <small>{displayText(shop.name)}</small>
      <strong>{displayText(product.name)}</strong>
      <span>{review?quantity+' × ':''}{displayText(product.price)}</span>
      {review && Number(quantity)>1 && total && <strong>Estimated total · {total}</strong>}
    </div>
    {sent?<div role="status">
      <p>Request {reference(sent.id)} is waiting for approval. Track it in My orders.</p>
      <a className="orderPrimary" href={orderLink(sent.id)}>View my orders <Icon name="right"/></a>
    </div>:review?<div>
      {note.trim() && <p className="orderNote">{displayText(note.trim())}</p>}
      <p>The shop team will see your request and username. Arrange payment and pickup directly with the seller. No payment is taken here.</p>
      <div className="orderActions">
        <button type="button" disabled={busy} onClick={()=>{setError('');setReview(false);}}>Edit</button>
        <button type="button" className="orderPrimary" disabled={busy} onClick={send}>{busy?'Sending…':'Send request'}</button>
      </div>
      {error && <p role="alert">{error} <a href={ordersUrl}>My orders</a> · <a href={location.href}>Refresh listing</a></p>}
    </div>:<form onSubmit={e=>{e.preventDefault();setQuantity(String(Number(quantity)));setReview(true);}}>
      <div className="quantityRow">
        <label htmlFor="order-quantity">Quantity</label>
        <div className="quantityControl">
          <button type="button" aria-label="Decrease quantity" disabled={Number(quantity)<=1} onClick={()=>step(-1)}><Icon name="minus"/></button>
          <input id="order-quantity" type="number" min="1" max="99" step="1" required inputMode="numeric"
            value={quantity} onChange={e=>setQuantity(e.target.value)}/>
          <button type="button" aria-label="Increase quantity" disabled={Number(quantity)>=99} onClick={()=>step(1)}><Icon name="plus"/></button>
        </div>
      </div>
      {total && Number(quantity)>1 && <p className="quantityTotal" role="status">Estimated total · {total}</p>}
      <label>Note for the seller (optional)
        <textarea maxLength={300} rows={3} placeholder="Size, colour or preferred time" value={note} onChange={e=>setNote(e.target.value)}/>
      </label>
      <small>Leave out payment details and private information.</small>
      <div className="orderActions"><button type="submit" className="orderPrimary">Review request <Icon name="right"/></button></div>
    </form>}
  </OrderDialog>;
}

export function OrderButton({product,shop,user,signIn}){
  const [open,setOpen]=useState(false),[sent,setSent]=useState(null);
  const available=product.availability==='Available' && !shop.canManage && !(user && user===shop.owner);
  useEffect(()=>{
    const url=new URL(location.href);
    if(!user || url.searchParams.get('order')!=='1')return;
    url.searchParams.delete('order');
    history.replaceState(history.state,'',url);
    if(available)setOpen(true);
  },[user,product._id,available]);
  if(!available)return null;
  if(!open && sent?.product===product._id)return <a className="orderPrimary" href={orderLink(sent.id)}>View my orders</a>;
  return <>
    <button type="button" className="orderPrimary" aria-haspopup="dialog" onClick={()=>{
      if(user)setOpen(true);
      else signIn('/?shop='+encodeURIComponent(shop.id)+'&product='+encodeURIComponent(product._id)+'&order=1');
    }}>{shop.category==='Services'?'Request service':'Request order'}</button>
    {open && <OrderForm key={product._id} product={product} shop={shop} close={()=>setOpen(false)} onSent={id=>setSent({id,product:product._id})}/>}
  </>;
}

function OrderRow({order:o,incoming,choose,busy}){
  const shopUrl='/?shop='+encodeURIComponent(o.shop);
  const productUrl=shopUrl+'&product='+encodeURIComponent(o.product);
  const allowed=Object.keys(actions).filter(key=>o['can'+key[0].toUpperCase()+key.slice(1)]);
  const total=totalPrice(o.price,o.quantity);
  const cancelled={buyer:'by buyer',seller:'by seller','shop-removed':'after shop closed','listing-removed':'after listing removal'}[o.cancelledBy];
  return <article className="orderRow" data-state={o.status} id={'order-'+o.id} tabIndex={-1}>
    <div className="orderMeta">
      <strong data-status={o.status}>{states[o.status]}{cancelled?' '+cancelled:''}</strong>
      <span className="orderRef">{reference(o.id)}</span>
    </div>
    <div className="orderInfo">
      <OrderPicture id={o.product} hasPhoto={o.hasPhoto}/>
      <div className="orderSummary">
        {o.shopAvailable?<a href={shopUrl}>{displayText(o.shopName)} <Icon/></a>:<span>{displayText(o.shopName)} · Shop closed</span>}
        <h2>{o.productAvailable?<a href={productUrl}>{displayText(o.productName)}</a>:displayText(o.productName)}</h2>
        <span>{o.quantity} × {displayText(o.price)}</span>
        {total && o.quantity>1 && <strong className="orderTotal">Total · {total}</strong>}
        {o.availability!=='Available' && <span className="orderStock">{o.availability}</span>}
      </div>
      {incoming && <div className="orderBuyer"><small>Requested by</small><StudentPassLink handle={o.buyer} summary={o.buyerPass} name={o.buyerName}/></div>}
    </div>
    {o.note && <p className="orderNote"><b>{incoming?'Buyer note':'Your note'}</b>{displayText(o.note)}</p>}
    {incoming && o.status==='pending' && !o.canApprove && <p className="orderHelp">
      {o.canRestock?<><a href={productUrl}>Update stock</a> to approve this request.</>:'This item is unavailable. You can still decline this request.'}
    </p>}
    {!incoming && o.status==='approved' && <p>Arrange pickup or service details directly with the seller.</p>}
    <time className="orderTime" dateTime={o.created}>Requested {date.format(new Date(o.created))} GST</time>
    <div className="orderActions">
      {!incoming && o.contact && <a href={o.contact} target="_blank" rel="noopener noreferrer">Contact seller <Icon/></a>}
      {allowed.map(key=><button key={key} type="button" className={['approve','complete'].includes(key)?'orderPrimary':''}
        disabled={busy} aria-haspopup="dialog" onClick={()=>choose({order:o,action:key})}>{actions[key][0]}</button>)}
    </div>
  </article>;
}

export default function Orders(){
  const query=new URLSearchParams(location.search);
  const incoming=query.get('tab')==='received';
  const [shopId,setShopId]=useState(()=>incoming?query.get('shop') || '':'');
  const [productId,setProductId]=useState(()=>shopId && query.get('product'));
  const [search,setSearch]=useState('');
  const statusRef=useRef(null);
  const [data,setData]=useState(null),[filter,setFilter]=useState('all');
  const [pending,setPending]=useState(null),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [failure,setFailure]=useState('');
  const firstLoad=useRef(true);
  async function load(){
    setError('');setBusy(true);
    try{setData(await api('orders'));}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  useEffect(()=>{void load();},[]);
  useEffect(()=>{
    // Refresh orders when the student returns to the tab, unless a decision is still open or saving.
    if(busy || pending || !data)return;
    function resume(){if(!document.hidden)void load();}
    document.addEventListener('visibilitychange',resume);
    return ()=>document.removeEventListener('visibilitychange',resume);
  },[busy,pending,data]);
  useEffect(()=>{
    if(!data || !firstLoad.current)return;
    firstLoad.current=false;
    if(location.hash.startsWith('#order-'))document.getElementById(location.hash.slice(1))?.focus();
  },[data]);
  async function update(){
    if(busy || !pending)return;
    const {order,action}=pending;
    setBusy(true);setFailure('');
    try{
      const result=await api('orders/'+encodeURIComponent(order.id),{action});
      const shelf=incoming?'received':'sent';
      setData(d=>({...d,[shelf]:d[shelf].map(item=>item.id===result.id?result:item)}));
      setNotice(displayText(order.productName)+' · '+states[result.status]);
      setPending(null);
      await load();
      requestAnimationFrame(()=>{
        const row=document.getElementById('order-'+order.id);
        (row || statusRef.current)?.focus({preventScroll:Boolean(row)});
      });
    }catch(e){setFailure(e.message);}
    finally{setBusy(false);}
  }
  const all=data?.[incoming?'received':'sent'] || [];
  const shops=data?.shops || [];
  const shop=shops.find(s=>s.id===shopId);
  const list=all.filter(o=>(!shopId || o.shop===shopId) && (!productId || o.product===productId));
  const term=search.trim().toLowerCase();
  const matches=list.filter(o=>!term || [o.productName,o.shopName,reference(o.id),incoming && o.buyerName]
    .some(value=>value && value.toLowerCase().includes(term)));
  const count=status=>matches.filter(o=>o.status===status).length;
  const shown=matches.filter(o=>filter==='all' || o.status===filter);
  // Keep the server's newest-first order within each stage of fulfilment.
  if(incoming){
    const rank={pending:0,approved:1};
    shown.sort((a,b)=>(rank[a.status]??2)-(rank[b.status]??2));
  }
  const shopPath=shopId?'/?shop='+encodeURIComponent(shopId):'';
  const productPath=productId?shopPath+'&product='+encodeURIComponent(productId):'';
  const backToProduct=productId && (!list.length || list[0].productAvailable || list[0].availability==='Archived');
  const currentLabel=list[0]?.productName || 'This item';
  function reset(){setSearch('');setFilter('all');setNotice('');}
  function selectShop(id){
    // The response already contains all authorised shops. Keep the current URL shareable.
    reset();setShopId(id);setProductId('');
    history.replaceState(history.state,'',id?incomingUrl+'&shop='+encodeURIComponent(id):incomingUrl);
  }
  return <section className="orderDesk">
    <div className="orderTrail">
      <a className="orderBack" href={shop?(backToProduct?productPath:shopPath):'/account#profile-shops'}><Icon name="left"/>
        {shop?(backToProduct?'Back to item':'Back to shop'):'Profile'}
      </a>
      <button type="button" disabled={busy} onClick={()=>{setNotice('');void load();}}><Icon name="refresh"/>Refresh</button>
    </div>
    <div className="orderBanner">
      <div>
        <h1>{incoming?'Shop orders':'My orders'}</h1>
        {incoming && data && <p>{list.filter(o=>o.status==='pending').length} pending · {list.filter(o=>o.status==='approved').length} approved</p>}
      </div>
      <Receipt/>
    </div>
    <div className="orderToolbar">
      <nav aria-label="Order views">
        <a aria-current={!incoming?'page':undefined} href={ordersUrl}>Sent</a>
        <a aria-current={incoming?'page':undefined} href={incoming?location.pathname+location.search:incomingUrl}>Received {data?.pendingCount>0 && !shopId &&
          <span>{data.pendingCount}<span className="srOnly"> pending</span></span>}</a>
      </nav>
      {incoming && (shops.length>1 || (shopId && data && !shop)) &&
        <select aria-label="Filter by shop" value={shopId} onChange={e=>selectShop(e.target.value)}>
          <option value="">All shops</option>
          {shopId && !shop && <option value={shopId}>Selected shop</option>}
          {shops.map(s=><option value={s.id} key={s.id}>{displayText(s.name)}</option>)}
        </select>}
    </div>
    {productId && <div className="orderScope">
      <span>{displayText(currentLabel)}</span>
      <button type="button" onClick={()=>selectShop(shopId)}>All items <Icon name="close"/></button>
    </div>}
    {Boolean(list.length>1 || filter!=='all' || search) && <div className="orderFilters" role="search" aria-label="Find orders">
      <label>
        <Icon name="search"/><input type="search" value={search} aria-label="Search orders"
          placeholder={incoming?'Item, buyer, #':'Shop, item, #'} onChange={e=>{setSearch(e.target.value);setNotice('');}}/>
      </label>
      <select aria-label="Filter by order status" value={filter} onChange={e=>{setFilter(e.target.value);setNotice('');}}>
        <option value="all">All orders ({matches.length})</option>
        {Object.entries(states).map(([key,label])=><option key={key} value={key}>{label} ({count(key)})</option>)}
      </select>
    </div>}
    {error && <p role="alert">{error}</p>}
    <p className="orderNotice" role="status" ref={statusRef} tabIndex={-1}>{busy && !pending?'Updating orders…':notice}</p>
    {data && !shown.length && <div className="orderEmpty">
      {!list.length && <DeliveryArt/>}
      <h2>{list.length?'No matching orders':incoming?'No incoming requests yet':'No requests sent yet'}</h2>
      {list.length?<button type="button" onClick={reset}>Clear filters</button>:
        incoming?shopId?<a href={incomingUrl}>View all orders <Icon/></a>:<a href="/account#profile-shops">My businesses <Icon/></a>
        :<a href="/?section=shopping">Browse listings <Icon/></a>}
    </div>}
    {shown.map(order=><OrderRow key={order.id} order={order} incoming={incoming} busy={busy}
      choose={change=>{setFailure('');setPending(change);}}/>)}
    {pending && <OrderDialog title={actions[pending.action][0]+'?'} busy={busy} close={()=>setPending(null)}>
      <div className="orderItem">
        <OrderPicture id={pending.order.product} hasPhoto={pending.order.hasPhoto}/>
        <small>{displayText(pending.order.shopName)} · {reference(pending.order.id)}</small>
        <strong>{displayText(pending.order.productName)}</strong>
        {incoming && <span>{displayText(pending.order.buyerName)}</span>}
        <span>{pending.order.quantity} × {displayText(pending.order.price)}</span>
        {pending.order.quantity>1 && totalPrice(pending.order.price,pending.order.quantity) &&
          <strong>Total · {totalPrice(pending.order.price,pending.order.quantity)}</strong>}
      </div>
      {pending.order.note && <p className="orderNote">{displayText(pending.order.note)}</p>}
      <p>{actions[pending.action][1]}</p>
      <div className="orderActions">
        <button type="button" disabled={busy} onClick={()=>setPending(null)}>Go back</button>
        <button type="button" className="orderPrimary" disabled={busy} onClick={update}>{busy?'Saving…':actions[pending.action][0]}</button>
      </div>
      {failure && <p role="alert">{failure} <button type="button" onClick={()=>{setPending(null);void load();}}>Refresh orders</button></p>}
    </OrderDialog>}
  </section>;
}
