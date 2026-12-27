import {InstantPrint,Loupe,Sketchbook,Trolley} from './MarketStickers';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {displayText} from './displayText';
import Icon from './Icon';
import ConfirmDelete from './ConfirmDelete';

const stock=['Available','Sold out','Archived'];

export function ShopEditor({title,children}){
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  // Escape, the close icon and Cancel all use the form's unsaved-changes check.
  function cancel(){ref.current.querySelector('[data-form-cancel]')?.click();}
  return <dialog className="shopEditor" aria-label={title} ref={ref}
    onCancel={event=>{event.preventDefault();cancel();}}>
      <div className="editorBar"><h2 tabIndex={-1}>{title}</h2>
      <button type="button" aria-label="Close editor" onClick={cancel}><Icon name="close"/></button>
    </div>
    {children}
  </dialog>;
}

export function ShopLink({id}){
  const [copied,setCopied]=useState(false);
  const [manual,setManual]=useState(false);
  const url=location.origin+'/?shop='+encodeURIComponent(id);
  useEffect(()=>{
    if(!copied)return;
    const timer=setTimeout(()=>setCopied(false),3000);
    return ()=>clearTimeout(timer);
  },[copied]);
  return <>
    <button type="button" className="back shopCopy" onClick={async()=>{
      if(manual){setManual(false);return;}
      try{await navigator.clipboard.writeText(url);setCopied(true);}
      catch{setManual(true);}
    }}><Icon name={copied?'check':'copy'}/><span aria-live="polite">{manual?'Close link':copied?'Link copied':'Copy shop link'}</span></button>
    {manual && <input aria-label="Shop link" readOnly value={url} onFocus={e=>e.target.select()}/>}
  </>;
}

export function StockTools({shopId,product:p,service,featured,edit,manage,remove,busy,full}){
  const archived=p.availability==='Archived';
  const [expanded,setExpanded]=useState(false);
  const extras=<>
    {!full && <a href={'/account?view=orders&tab=received&shop='+encodeURIComponent(shopId)+'&product='+encodeURIComponent(p._id)}>
      <Icon name="orders"/>Item orders
    </a>}
    {!archived && !p.moderated && p.hasPhoto &&
      <button type="button" className="back pinProduct" disabled={busy} onClick={()=>manage(p,featured?'unfeature':'feature')}>
        {featured?'Use latest photo':'Feature as shop cover'}
      </button>}
    <ConfirmDelete kind="product" name={p.name} disabled={busy} remove={()=>remove(p)}/>
  </>;
  return <div className="stockTools" data-full={full}>
    {p.moderated?<span>Hidden by moderation</span>:<>
      <label className="stockChoice" data-stock={p.availability}>
        <span className="srOnly">Stock status for {p.name}</span>
        <select value={p.availability} disabled={busy} onChange={e=>manage(p,'stock',e.target.value)}>
          {stock.map(value=><option key={value}>{value}</option>)}
        </select>
      </label>
      <button type="button" className="plain editItem" disabled={busy} onClick={()=>edit(p._id)}><Icon name="edit"/>Edit<span className={full?'':'srOnly'}> {service?'service':'product'}</span></button>
    </>}
    {!full && <button type="button" className="itemMore" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {expanded?'Less':'More'}<Icon name="chevron"/><span className="srOnly"> options for {p.name}</span>
    </button>}
    {(full || expanded) && <div className="stockExtras">{extras}</div>}
  </div>;
}

export function ShopShelf({products,shop,owner,address,tools,save,busy,add,back}){
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('');
  const service=shop.category==='Services';
  const term=service?'service':'product';
  const filter=search.trim().toLowerCase();
  const shown=products.filter(p=>(!status || p.availability===status) &&
    (!filter || (p.name+' '+p.description).toLowerCase().includes(filter)));
  return <section className="shopShelf" aria-labelledby="shop-products">
    <div className="shelfTop">
      <h2 id="shop-products" tabIndex={-1}>{service?'Services':'Products'} <span>{products.length}</span></h2>
      {owner && products.length>0 && <button type="button" className="marketPrimary" onClick={add} disabled={busy}>
        <Icon name="plus"/>Add {term}
      </button>}
    </div>
    {products.length>0 && (owner || products.length>4) &&
      <div className="shopFilter" role="search" aria-label="Search this shop">
        <label className="shelfSearch"><Icon name="search"/><input type="search" placeholder={'Find a '+term} aria-label={'Find a '+term} value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <label className="filterChoice"><select aria-label="Filter by stock" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">All stock</option>
          {stock.filter(s=>owner || s!=='Archived').map(s=>
            <option value={s} key={s}>{s} ({products.filter(p=>p.availability===s).length})</option>)}
        </select></label>
      </div>}
    {shown.length>0?<div className="productCards shopGrid" data-owner={owner}>
      {shown.map(p=>{
        const featured=p._id===shop.coverProduct;
        const href=address(shop.id,p._id);
        return <article key={p._id} id={'item-'+p._id} tabIndex={-1} data-archived={p.availability==='Archived'}>
          <a href={href} className="itemPhoto" tabIndex={-1} aria-label={'View '+p.name}>
            {p.hasPhoto?<img src={'/api/products/'+p._id+'/image'+(p.revision?'?v='+p.revision:'')} alt={p.alt} loading="lazy"/>:
              <InstantPrint name={displayText(p.name,'Item')}/>}
          </a>
          <div className="itemInfo">
            {featured && <small><Icon name="spark"/> Featured</small>}
            <h3><a href={href}>{displayText(p.name)}</a></h3>
            <strong>{displayText(p.price)}</strong>
            {!owner && p.availability!=='Available' && <span className="marketStock">{p.availability}</span>}
            {!owner && <p>{displayText(p.description)}</p>}
          </div>
          {owner?tools(p):<button type="button" className="saveItem" disabled={busy}
            aria-label={(p.saved?'Unsave ':'Save ')+p.name} aria-pressed={p.saved} onClick={()=>save(p)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8"
              fill={p.saved?'currentColor':'none'} strokeLinejoin="round"><path d="M5 4q0-2 2-2h10q2 0 2 2v18l-7-5-7 5Z"/></svg>
          </button>}
        </article>;
      })}
    </div>:products.length?<div className="marketEmpty marketEmptyCompact">
      <Loupe/>
      <p role="status">No matching {term}s.</p>
      <button type="button" className="plain" onClick={()=>{setSearch('');setStatus('');}}>Clear filters</button>
    </div>:<div className="marketEmpty">
      {service?<Sketchbook/>:<Trolley/>}
      <h3>{owner?'Your shelf is ready':'No '+term+'s listed yet'}</h3>
      {owner?<button className="marketPrimary" type="button" onClick={add}>Add your first {term}</button>
        :<button type="button" className="plain" onClick={back}>Return to marketplace <Icon/></button>}
    </div>}
  </section>;
}
