import {StudentPassLink} from './SharedPass';
import React, { useEffect, useState } from 'react';
import {Finds,LoadMore,ProductPage} from './Finds';
import { flushSync } from 'react-dom';
import { api, Field, Form } from './ui';
import MarketCover,{departments} from './MarketCover';
import { ProductPhoto, SearchBox } from './Interactions';

function Cover({ shop }) {
  const [failed,setFailed]=useState([]);
  const image=id=>id && '/api/products/'+id+'/image';
  const source=[image(shop.coverProduct),shop.cover && '/images/'+shop.cover,image(shop.latestPhoto)]
    .find(url=>url && !failed.includes(url));
  if(source)return <img className="cover" src={source} alt="" onError={()=>setFailed(urls=>[...urls,source])}/>;
  const swatch = [...shop.name].reduce((sum,letter)=>sum+letter.codePointAt(0),0) % 4;
  const initials = shop.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('');
  return <span className={'monogram swatch'+swatch} aria-hidden="true"><i className="archMark"/><b>{initials}</b></span>;
}
function BusinessForm({shop, categories, save, cancel, user}) {
  return <Form draftKey={'business:'+user+':'+(shop?.id||'new')} title={shop ? 'Edit business' : 'List your business'} submit={shop ? 'Save changes' : 'Publish business'} onSave={save} cancel={cancel}>
    <Field label="Business name" name="name" maxLength={70} defaultValue={shop?.name}/>
    <label>Category<select name="category" defaultValue={shop?.category}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <Field label="Public contact link (optional)" name="contact" type="url" required={false} placeholder="https://…" defaultValue={shop?.contact || ''}/>
    <label>Shop cover<select name="cover" defaultValue={shop?.coverProduct?'product:'+shop.coverProduct:shop?.cover || ''}><option value="">Latest product photo</option>{shop?.products.filter(p=>p.hasPhoto && p.availability!=='Archived').map(p=><option key={p._id} value={'product:'+p._id}>{p.name} photo</option>)}{[['art.jpg','Art studio'],['food.jpg','Bakery'],['fashion.jpg','Textiles'],['studio.webp','Workshop']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    <label>Your maker story<textarea name="story" maxLength={240} defaultValue={shop?.story}/></label><label><input type="checkbox" name="feature" defaultChecked={!!shop?.story}/>Publish my story in the campus spotlight</label>
    <label>Products or services<textarea required name="description" maxLength={240} defaultValue={shop?.description}/></label>
  </Form>;
}
function ProductForm({item,save,cancel,shopId,user}) {
  const draftKey='product:'+user+':'+shopId+':'+(item?._id||'new');
  const [kind,setKind]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('draft:'+draftKey))?.kind || item?.kind || (item && !item.currency?'Legacy':'Fixed');}catch{return item?.kind||'Fixed';}});
  const [photo,setPhoto]=useState('');
  const [error,setError]=useState('');
  const [reading,setReading]=useState(false);
  const revision=React.useRef(0);
  function choose(event) {
    const file=event.target.files[0], current=++revision.current;
    setPhoto(''); setError(''); setReading(false);
    if(!file) return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>3*1024*1024) {
      setError('Choose a JPEG, PNG or WebP image up to 3 MB.'); return;
    }
    setReading(true);
    const reader=new FileReader();
    reader.onloadend=()=>{ if(current!==revision.current)return; setReading(false); if(reader.error)setError('Photo could not be read.'); else setPhoto(reader.result); };
    reader.readAsDataURL(file);
  }
  return <Form draftKey={draftKey} title={item ? 'Edit product' : 'Add a product or service'} submit="Save product" cancel={cancel} onSave={f=>{
    if(error || reading) throw Error(error || 'Please wait for the photo.');
    return save({...f,photo});
  }}>
    <label>Availability<select name="availability" defaultValue={item?.availability || 'Available'}><option>Available</option><option>Sold out</option><option>Archived</option></select></label>
    <Field label="Product name" name="name" maxLength={70} defaultValue={item?.name}/>
    <label>Pricing<select name={kind==='Legacy'?undefined:'kind'} value={kind} onChange={e=>setKind(e.target.value)}>{kind==='Legacy'&&<option>Legacy</option>}<option>Fixed</option><option>From</option><option>Free</option></select></label>
    {kind==='Legacy'?<Field label="Price" name="price" defaultValue={item.price}/>:kind!=='Free' && <Field label="Price (AED)" name="amount" type="number" step=".01" min="0" max="1000000" defaultValue={item?.amount}/>}
    <Field label="Next pickup date (optional)" type="date" name="pickupDate" required={false} defaultValue={item?.pickupDate}/>
    <Field label="Pickup or turnaround" name="pickup" required={false} maxLength={200} defaultValue={item?.pickup}/>
    <label>Description<textarea required name="description" maxLength={240} defaultValue={item?.description}/></label>
    <label>Product photo (optional, up to 3 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose}/></label>
    {error && <p role="alert">{error}</p>}
    {(photo || item?.hasPhoto) && <><img className="preview" src={photo || '/api/products/'+item._id+'/image'} alt="Selected product preview"/>
    <Field label="Photo description" name="alt" defaultValue={item?.alt} maxLength={180}/></>}
  </Form>;
}
const defaults={search:'',category:'All',available:false,budget:false,sort:'Newest'};
function readMarketRoute(){
  const params=new URLSearchParams(location.search);
  return {
    shop:params.get('shop'), product:params.get('product'), addBusiness:params.has('new'),
    filters:{
      search:(params.get('q') || '').slice(0,100),
      category:params.get('category') || defaults.category,
      available:params.get('stock')==='available',
      budget:params.get('price')==='under-50',
      sort:params.get('sort')==='price'?'Lowest AED price':defaults.sort,
    }
  };
}

function filterParams({search,category,available,budget,sort}){
  const params=new URLSearchParams();
  if(search.trim())params.set('q',search.trim());
  if(category!==defaults.category)params.set('category',category);
  if(available)params.set('stock','available');
  if(budget)params.set('price','under-50');
  if(sort!==defaults.sort)params.set('sort','price');
  return params;
}

function marketUrl(params){
  return params.size ? '/?'+params : '/';
}

export default function Market({user,signIn}) {
  const [route,setRoute]=useState(readMarketRoute);
  const [catalogState,setCatalogState]=useState(null), [detailState,setDetailState]=useState(null);
  const [requestError,setRequestError]=useState(null), [actionError,setActionError]=useState('');
  const [reloadCount,setReloadCount]=useState(0), [catalogChange,setCatalogChange]=useState(0);
  const [loadingShelf,setLoadingShelf]=useState(null);
  const [notice,setNotice]=useState('');
  const [form,setForm]=useState(user && route.addBusiness ? 'business' : '');
  const {shop:selected,product:requested,filters}=route;
  const {search}=filters;
  const isBrowsing=!selected && !requested;
  const catalogQuery=filterParams(filters).toString();
  const catalogKey=catalogQuery+'|'+catalogChange;
  const detailParams=new URLSearchParams();
  if(selected)detailParams.set('shop',selected);
  if(requested)detailParams.set('product',requested);
  const detailPath='listings/detail?'+detailParams;
  const detailKey=detailPath+'|'+(user || '');
  const currentKey=isBrowsing ? catalogKey : detailKey;
  const catalog=catalogState?.key===catalogKey ? catalogState.data : null;
  const detailData=detailState?.key===detailKey ? detailState.data : null;
  const shop=detailData?.business;
  const detail=detailData?.product;
  const categories=detailData?.categories || catalogState?.data.categories;
  const category=categories?.includes(filters.category) ? filters.category : defaults.category;
  const spotlight=catalog?.spotlight;
  const owner=Boolean(user && shop?.owner===user);
  const error=requestError?.key===currentKey ? requestError.message : '';
  const pagination=loadingShelf?.key===catalogKey ? loadingShelf.shelf : '';
  const returnScroll=React.useRef(0), focusTarget=React.useRef(''), editingSearch=React.useRef(false);
  const visibleKey=React.useRef(currentKey);
  visibleKey.current=currentKey;

  useEffect(()=>{
    if(isBrowsing && catalog)return;
    let active=true;
    const path=isBrowsing ? 'listings/catalog?'+catalogQuery : detailPath;
    async function load(){
      try{
        const data=await api(path);
        if(active)(isBrowsing ? setCatalogState : setDetailState)({key:currentKey,data});
      }catch(e){
        if(active)setRequestError({key:currentKey,message:e.message});
      }
    }
    const delay=isBrowsing && search.trim() ? 180 : 0;
    const timer=setTimeout(load,delay);
    return ()=>{active=false;clearTimeout(timer);};
  },[currentKey,reloadCount]);

  async function loadDetail(){
    const data=await api(detailPath);
    if(visibleKey.current!==detailKey)return;
    setDetailState({key:detailKey,data});
    setActionError('');
  }
  function retry(){
    const shelf=requestError?.shelf;
    setRequestError(null);
    if(shelf)void loadMore(shelf);
    else setReloadCount(value=>value+1);
  }
  async function loadMore(shelf){
    const next=catalog?.[shelf].next;
    if(!next || pagination)return;
    const request={key:catalogKey,shelf};
    setLoadingShelf(request);
    setRequestError(null);
    setActionError('');
    const params=filterParams(filters);
    params.set('shelf',shelf);
    params.set(shelf+'After',next);
    try{
      const page=(await api('listings/catalog?'+params))[shelf];
      setCatalogState(current=>{
        if(current?.key!==catalogKey || current.data[shelf].next!==next)return current;
        const previous=current.data[shelf].items;
        const ids=new Set(previous.map(item=>item._id || item.id));
        return {key:catalogKey,data:{...current.data,
          [shelf]:{items:[...previous,...page.items.filter(item=>!ids.has(item._id || item.id))],next:page.next},
        }};
      });
    }catch(e){
      if(visibleKey.current===catalogKey)setRequestError({key:catalogKey,message:e.message,shelf});
    }finally{
      setLoadingShelf(current=>current===request ? null : current);
    }
  }

  function updateFilters(changes,{replace=false}={}){
    const next={...filters,...changes};
    const params=filterParams(next);
    if(route.addBusiness && form==='business')params.set('new','1');
    const url=marketUrl(params);
    if(url!==location.pathname+location.search){
      if(replace)history.replaceState(history.state,'',url);
      else history.pushState(history.state,'',url);
    }
    setRequestError(null);
    setActionError('');
    setRoute(current=>({...current,filters:next}));
  }
  function changeSearch(value){
    updateFilters({search:value.slice(0,100)},{replace:editingSearch.current});
    editingSearch.current=true;
  }
  function changeFilters(changes){
    editingSearch.current=false;
    updateFilters(changes);
  }
  function address(shopId,productId){
    const params=filterParams(filters);
    if(shopId)params.set('shop',shopId);
    if(productId)params.set('product',productId);
    return marketUrl(params);
  }
  function select(id){
    if(id)returnScroll.current=window.scrollY;
    focusTarget.current=id ? 'shop-back' : 'seller-'+selected;
    editingSearch.current=false;
    history.pushState(history.state,'',address(id));
    const change=()=>{
      flushSync(()=>{
        setRoute(readMarketRoute());
        setForm('');
        setRequestError(null);
        setActionError('');
      });
      if(id)window.scrollTo({top:0,behavior:'instant'});
    };
    if(document.startViewTransition && document.documentElement.dataset.motion!=='off' && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change);
    else change();
  }
  useEffect(()=>{
    const back=()=>{
      editingSearch.current=false;
      focusTarget.current='';
      const next=readMarketRoute();
      setRoute(next);
      setForm(user && next.addBusiness ? 'business' : '');
      setRequestError(null);
      setActionError('');
    };
    window.addEventListener('popstate',back);
    return ()=>window.removeEventListener('popstate',back);
  },[user]);
  useEffect(()=>{
    if(!focusTarget.current || (isBrowsing ? !catalog : !detailData))return;
    const target=document.getElementById(focusTarget.current);
    (target || (isBrowsing && document.getElementById('seller-index')))?.focus({preventScroll:true});
    if(isBrowsing)window.scrollTo({top:returnScroll.current,behavior:'instant'});
    focusTarget.current='';
  },[isBrowsing,catalog,detailData]);
  const shopProducts=shop?.products.filter(product=>owner || product.availability!=='Archived') || [];
  function listBusiness(){
    if(user)setForm('business');
    else {
      const params=filterParams(filters);
      params.set('new','1');
      signIn(marketUrl(params));
    }
  }
  function browse(chosenCategory){
    changeFilters({search:'',category:chosenCategory});
    document.getElementById('seller-index')?.focus();
  }
  function resetSearch(){
    changeFilters(defaults);
    document.getElementById('seller-index')?.focus();
  }
  async function saved(refresh=true){
    setForm('');
    setNotice('Changes saved.');
    setCatalogChange(value=>value+1);
    if(refresh)await loadDetail().catch(e=>setActionError(e.message));
  }
  const activeFilters=[
    search.trim() && ['Search',search.trim(),{search:''}],
    category!==defaults.category && ['Category',category,{category:defaults.category}],
    filters.available && ['Stock','Available now',{available:false}],
    filters.budget && ['Price','Under AED 50',{budget:false}],
    filters.sort!==defaults.sort && ['Sort',filters.sort,{sort:defaults.sort}],
  ].filter(Boolean);
  return <>
    {error && <p role="alert">{error} <button type="button" onClick={retry}>Retry</button></p>}
    {actionError && <p role="alert">{actionError}</p>}
    {notice && <div className="saveNotice" role="status">{notice}<button aria-label="Dismiss confirmation" onClick={()=>setNotice('')}>×</button></div>}
    {!isBrowsing && !detailData ? !error && <p role="status">Loading {requested?'product':'shop'}…</p>
    : requested ? detail
      ? <ProductPage p={detail} shop={shop} user={user} signIn={signIn} reload={loadDetail} marketHref={address()} shopHref={address(shop.id)}/>
      : <section className="marketEmpty"><h1>Product unavailable</h1><p>This product may have been archived by the seller.</p><a className="marketPrimary" href={address(shop?.id)}>{shop?'Return to shop':'Browse marketplace'} ↗</a></section>
    : shop ? <>
      <button id="shop-back" className="back" onClick={()=>select(null)}>← Marketplace</button>
      <section className="detail seller"><div><small>{shop.category}</small><h1>{shop.name}</h1><p>{shop.description}</p>
      {shop.owner && <div className="sellerStudent"><span>Run by</span> <StudentPassLink handle={shop.owner} summary={shop.ownerPass}/></div>}
      {shop.contact && <a className="sellerContact" href={shop.contact} target="_blank" rel="noopener noreferrer">Contact seller ↗</a>}
      {owner && <button className="plain" onClick={()=>setForm('business')}>Edit business</button>}</div>
      <div style={{viewTransitionName:'shop-'+shop.id}}><Cover shop={shop}/></div></section>
      <div className="row"><h2>Products & services</h2>{owner && <button onClick={()=>setForm('newProduct')}>+ Add product</button>}</div>
      {form==='business' && <BusinessForm user={user} shop={shop} categories={categories} cancel={()=>setForm('')} save={async f=>{await api('listings/'+shop.id+'/edit',f);await saved();}}/>}
      {form && form!=='business' && <ProductForm user={user} shopId={shop.id} key={form} item={shop.products.find(p=>p._id===form)} cancel={()=>setForm('')} save={async f=>{
        await api('listings/'+shop.id+'/products'+(form==='newProduct'?'':'/'+form+'/edit'),f);await saved();}}/>}
      {owner && <details><summary>Manage stock ({shop.products.length})</summary>{shop.products.map(p=><p key={p._id}>{p.name} · {p.availability || 'Available'} <button onClick={()=>setForm(p._id)}>Manage</button></p>)}</details>}
      <div className="cards productCards">{shopProducts.map(p=><article key={p._id}>{p.hasPhoto && <ProductPhoto product={p}/>}
        <small>{p.price}</small><h3><a href={address(shop.id,p._id)}>{p.name}</a></h3><p>{p.description}</p><span className="marketStock" data-stock={p.availability}>{p.availability}</span>
        <div className="cardActions"><a className="marketPrimary" href={address(shop.id,p._id)}>View product ↗</a>{p.availability!=='Archived' && <button className="plain" aria-pressed={p.saved} onClick={async()=>{
          if(!user)return signIn(address(shop.id));
          try{await api('products/'+p._id+'/bookmark',{saved:!p.saved});await loadDetail();}
          catch(e){setActionError(e.message);}
        }}>{p.saved?'Unsave product':'Save to bookmarks'}</button>}{owner && <button className="back" onClick={()=>setForm(p._id)}>Edit product</button>}</div></article>)}</div>
      {!shopProducts.length && <div className="marketEmpty">
        <h3>{owner?'Your shelf is ready':'There are no products on this shelf yet'}</h3>
        {owner ? <button className="marketPrimary" type="button" onClick={()=>setForm('newProduct')}>Add your first product</button>
          : <button className="plain" type="button" onClick={()=>select(null)}>Return to marketplace ↗</button>}
      </div>}
    </> : !isBrowsing ? <section className="marketEmpty"><h1>Shop unavailable</h1><a className="marketPrimary" href={address()}>Browse marketplace ↗</a></section> : <>
      <MarketCover browse={browse}><button onClick={listBusiness}>List a business ↗</button></MarketCover>
      {form==='business' && categories && <BusinessForm user={user} categories={categories} cancel={()=>setForm('')} save={async f=>{
        const row=await api('listings',f);select(row.id);await saved(false);}}/>}
      <div className="categoryPhotos" aria-label="Browse shops by category">{departments.map(([name,image])=><button key={name} type="button" onClick={()=>browse(name)}>
        <img src={'/images/'+image} alt="" loading="lazy"/><span>{name} <i aria-hidden="true">↘</i></span>
      </button>)}</div>
      <div className="marketHeading">
        <h2 id="seller-index" tabIndex={-1}>Marketplace</h2>
        <SearchBox value={search} onChange={changeSearch}/>
      </div>
      {categories && <div className="catalog marketFilterBar">
        <div className="chips" role="group" aria-label="Filter by category">{['All',...categories].map(c=><button key={c} type="button" aria-pressed={c===category} onClick={()=>changeFilters({category:c})}>{c}</button>)}</div>
      </div>}
      {activeFilters.length>0 && <div className="marketActiveFilters" role="group" aria-label="Active filters">
        {activeFilters.map(([label,value,changes])=><button type="button" key={label} aria-label={'Remove '+label.toLowerCase()+' filter for '+value} onClick={()=>{
          changeFilters(changes);
          document.getElementById('seller-index')?.focus();
        }}>{value} <span aria-hidden="true">×</span></button>)}
        <button className="plain" type="button" onClick={resetSearch}>Clear all filters</button>
      </div>}
      {categories && catalog?.hasShops!==false && <>
          <Finds page={catalog?.products} failed={Boolean(error)} filters={filters} changeFilters={changeFilters}
            href={product=>address(product.shop,product._id)} pagination={pagination} loadMore={()=>loadMore('products')}/>
          <section className="marketSellers" aria-labelledby="market-shops">
            <div className="marketShelfHeading">
              <div><h2 id="market-shops">Seller directory</h2>{catalog && <p role="status">Showing {catalog.sellers.items.length} {catalog.sellers.items.length===1?'seller':'sellers'}</p>}</div>
              <button className="plain" type="button" onClick={listBusiness}>List a business ↗</button>
            </div>
            {catalog ? catalog.sellers.items.length ? <div className="index">{catalog.sellers.items.map(s=><button id={'seller-'+s.id} className="sellerRow" key={s.id} onClick={()=>select(s.id)}>
              <span className="thumb" style={{viewTransitionName:'shop-'+s.id}}><Cover shop={s}/></span>
              <span><small>{s.category}</small><strong>{s.name}</strong><span>{s.description}</span></span><b aria-hidden="true">↗</b>
            </button>)}</div> : <div className="marketEmpty marketEmptyCompact">
              <p>No sellers match this search and category.</p>
            </div> : !error && <p role="status">Loading sellers…</p>}
            {catalog?.sellers.next && <LoadMore shelf="sellers" pagination={pagination} onLoad={()=>loadMore('sellers')}/>}
          </section>
        </>}
      {catalog?.hasShops===false && <section className="marketEmpty marketFirstSeller">
          <h3>Be the first to list a business</h3>
          <p>Give your Bath Spa RAK classmates a place to discover your work.</p>
          <button className="marketPrimary" type="button" onClick={listBusiness}>List your business ↗</button>
      </section>}
      {Boolean(catalog?.pickups.length) && <section className="weekStrip"><h2>This week on campus</h2>{catalog.pickups.map(p=>
        <a key={p._id} href={address(p.shop,p._id)}>{p.pickupDate} · {p.name} at {p.sellerName} →</a>)}</section>}
      {spotlight && <section className="makerFeature"><Cover shop={spotlight}/><div><small>Maker spotlight</small><h2>{spotlight.name}</h2><blockquote>{spotlight.story}</blockquote><a href={address(spotlight.id)}>Visit the studio →</a></div></section>}
      {catalog?.demo && <p className="muted">Temporary demo · Entries reset when the server stops.</p>}
      {!categories && !error && <p role="status">Loading marketplace…</p>}
    </>}
  </>;
}
