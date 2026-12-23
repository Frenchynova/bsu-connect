import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {api} from './ui';
import {displayText} from './displayText';
import {StudentPassLink} from './SharedPass';
import Icon from './Icon';

const ordersUrl='/account?view=orders';
const incomingUrl=ordersUrl+'&tab=received';
const orderLink=id=>ordersUrl+'#order-'+encodeURIComponent(id);
const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Dubai'});
const states={pending:'Pending',approved:'Approved',declined:'Declined',cancelled:'Cancelled',completed:'Completed'};
const actions={
  approve:['Approve','Accept this request if you can fulfil it. The buyer will see it as approved.'],
  decline:['Decline','The buyer will see that you declined their request.'],
  cancel:['Cancel order','This closes the order. Both sides will see it as cancelled.'],
  complete:['Mark complete','Only mark this complete after the buyer receives the item or service.'],
};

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
  const total=product.currency==='AED' && Number.isFinite(product.amount) && product.kind!=='Free'
    ? (product.kind==='From'?'From ':'')+'AED '+(Math.round(product.amount*100)*Number(quantity)/100).toFixed(2):null;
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
      <small>{displayText(shop.name)}</small>
      <strong>{displayText(product.name)}</strong>
      <span>{review?quantity+' × ':''}{displayText(product.price)}</span>
      {review && Number(quantity)>1 && total && <strong>Estimated total · {total}</strong>}
    </div>
    {sent?<div role="status">
      <p>Waiting for the seller to approve your request. Follow its status in My orders.</p>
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
      <label>Quantity<input type="number" min="1" max="99" step="1" required inputMode="numeric"
        value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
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
  if(!open && sent?.product===product._id)return <a className="orderPrimary" href={orderLink(sent.id)}>View my orders <Icon name="right"/></a>;
  return <>
    <button type="button" className="orderPrimary" aria-haspopup="dialog" onClick={()=>{
      if(user)setOpen(true);
      else signIn('/?shop='+encodeURIComponent(shop.id)+'&product='+encodeURIComponent(product._id)+'&order=1');
    }}>{shop.category==='Services'?'Request service':'Request order'} <Icon name="right"/></button>
    {open && <OrderForm key={product._id} product={product} shop={shop} close={()=>setOpen(false)} onSent={id=>setSent({id,product:product._id})}/>}
  </>;
}

function OrderRow({order:o,incoming,choose,busy}){
  const shopUrl='/?shop='+encodeURIComponent(o.shop);
  const productUrl=shopUrl+'&product='+encodeURIComponent(o.product);
  const allowed=Object.keys(actions).filter(key=>o['can'+key[0].toUpperCase()+key.slice(1)]);
  const cancelled={buyer:'by buyer',seller:'by seller','shop-removed':'after shop closed'}[o.cancelledBy];
  return <article className="orderRow" id={'order-'+o.id} tabIndex={-1}>
    <div className="orderMeta">
      <strong data-status={o.status}>{states[o.status]}{cancelled?' '+cancelled:''}</strong>
      <time dateTime={o.created}>{date.format(new Date(o.created))} GST</time>
    </div>
    <div className="orderInfo">
      <div>
        {o.shopAvailable?<a href={shopUrl}>{displayText(o.shopName)} <Icon/></a>:<span>{displayText(o.shopName)} · Shop closed</span>}
        <h2>{o.productAvailable?<a href={productUrl}>{displayText(o.productName)} <Icon/></a>:displayText(o.productName)}</h2>
        <span>{o.quantity} × {displayText(o.price)}</span>
        {o.availability!=='Available' && <span> · {o.availability}</span>}
      </div>
      {incoming && <div className="orderBuyer">Requested by <StudentPassLink handle={o.buyer} summary={o.buyerPass} name={o.buyerName}/></div>}
    </div>
    {o.note && <p className="orderNote">{displayText(o.note)}</p>}
    {!incoming && o.status==='approved' && <p>Arrange pickup or service details directly with the seller.</p>}
    <div className="orderActions">
      {!incoming && o.contact && <a href={o.contact} target="_blank" rel="noopener noreferrer">Contact seller <Icon/></a>}
      {allowed.map(key=><button key={key} type="button" className={['approve','complete'].includes(key)?'orderPrimary':''}
        disabled={busy} aria-haspopup="dialog" onClick={()=>choose({order:o,action:key})}>{actions[key][0]}</button>)}
    </div>
  </article>;
}

export default function Orders(){
  const incoming=new URLSearchParams(location.search).get('tab')==='received';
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
    }catch(e){setFailure(e.message);}
    finally{setBusy(false);}
  }
  const list=data?.[incoming?'received':'sent'] || [];
  const shown=list.filter(o=>filter==='all' || o.status===filter);
  return <section className="orderDesk">
    <a className="orderBack" href="/account#profile-shops"><Icon name="left"/> Profile</a>
    <h1>My orders</h1>
    <div className="orderToolbar">
      <nav aria-label="Order views">
        <a aria-current={!incoming?'page':undefined} href={ordersUrl}>Sent</a>
        <a aria-current={incoming?'page':undefined} href={incomingUrl}>Received {data?.pendingCount>0 && <span>{data.pendingCount}<span className="srOnly"> pending</span></span>}</a>
      </nav>
      <div>
        <select aria-label="Filter by order status" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="all">All orders</option>
          {Object.entries(states).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={()=>{setNotice('');void load();}}>Refresh</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <p className="orderNotice" role="status">{busy && !pending?'Updating orders…':notice}</p>
    {data && !shown.length && <div className="orderEmpty">
      <h2>{list.length?'No matching orders':incoming?'No incoming requests yet':'No requests sent yet'}</h2>
      {list.length?<button type="button" onClick={()=>setFilter('all')}>Show all orders</button>:
        incoming?<a href="/account#profile-shops">My businesses <Icon/></a>:<a href="/#seller-index">Browse listings <Icon/></a>}
    </div>}
    {shown.map(order=><OrderRow key={order.id} order={order} incoming={incoming} busy={busy}
      choose={change=>{setFailure('');setPending(change);}}/>)}
    {pending && <OrderDialog title={actions[pending.action][0]+'?'} busy={busy} close={()=>setPending(null)}>
      <div className="orderItem">
        <small>{displayText(pending.order.shopName)}</small>
        <strong>{displayText(pending.order.productName)}</strong>
        {incoming && <span>{displayText(pending.order.buyerName)}</span>}
        <span>{pending.order.quantity} × {displayText(pending.order.price)}</span>
      </div>
      <p>{actions[pending.action][1]}</p>
      <div className="orderActions">
        <button type="button" disabled={busy} onClick={()=>setPending(null)}>Go back</button>
        <button type="button" className="orderPrimary" disabled={busy} onClick={update}>{busy?'Saving…':actions[pending.action][0]}</button>
      </div>
      {failure && <p role="alert">{failure} <button type="button" onClick={()=>{setPending(null);void load();}}>Refresh orders</button></p>}
    </OrderDialog>}
  </section>;
}
