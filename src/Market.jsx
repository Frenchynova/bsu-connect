import {displayText} from './displayText';
import Icon from './Icon';
import ShopTeam from './ShopTeam';
import React, { useEffect, useState } from 'react';
import {Finds,LoadMore,ProductPage} from './Finds';
import { flushSync } from 'react-dom';
import { api, Field, Form } from './ui';
import MarketCover from './MarketCover';
import Spotlight from './Spotlight';
import PageCanvas from './PageCanvas';
import ConfirmDelete from './ConfirmDelete';
import { SearchBox } from './Interactions';
import {ShopEditor,ShopLink,ShopShelf,StockTools} from './Shop';

function Cover({ shop }) {
  const [failed,setFailed]=useState([]);
  const image=id=>id && '/api/products/'+id+'/image';
  const source=[image(shop.coverProduct),shop.cover && '/images/'+shop.cover,image(shop.latestPhoto)]
    .find(url=>url && !failed.includes(url));
  if(source)return <img className="cover" src={source} loading="lazy" alt="" onError={()=>setFailed(urls=>[...urls,source])}/>;
  const swatch = [...shop.name].reduce((sum,letter)=>sum+letter.codePointAt(0),0) % 4;
  const initials = displayText(shop.name,'Shop').trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('');
  return <span className={'monogram shopPrint swatch'+swatch} aria-hidden="true"><b>{initials}</b></span>;
}
function BusinessForm({shop, categories, save, cancel, user,services}) {
  return <Form draftKey={'business:'+user+':'+(shop?.id||'new')} title={shop ? 'Edit business' : 'List your business'} submit={shop ? 'Save changes' : 'Publish business'} onSave={save} cancel={cancel}>
    <Field label="Business name" name="name" maxLength={70} defaultValue={shop?.name}/>
    <label>Category<select name="category" defaultValue={shop?.category || (services?'Services':undefined)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Products or services<textarea required name="description" maxLength={240} defaultValue={shop?.description}/></label>
    <Field label="Public contact link (optional)" name="contact" type="url" required={false} placeholder="https://…" maxLength={500} defaultValue={shop?.contact || ''}/>
    <label>Shop cover<select name="cover" defaultValue={shop?.coverProduct?'product:'+shop.coverProduct:shop?.cover || ''}><option value="">Latest product photo</option>{shop?.products.filter(p=>p.hasPhoto && p.availability!=='Archived').map(p=><option key={p._id} value={'product:'+p._id}>Feature {displayText(p.name)}</option>)}{[['art.jpg','Art studio'],['food.jpg','Bakery'],['fashion.jpg','Textiles'],['studio.webp','Workshop']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    {shop?.products.some(p=>p.hasPhoto && p.availability!=='Archived') && <small>Choose a product to pin it first in your shop.</small>}
    <label>Your story (optional)<textarea name="story" maxLength={240} defaultValue={shop?.story}/></label>
    <label className="publishStory"><input type="checkbox" name="feature" defaultChecked={!!shop?.story}/>Publish on my shop and in the spotlight</label>
    <small>Only published stories are saved. Unchecking this box removes your story when you save.</small>
  </Form>;
}
function ProductForm({item,save,cancel,shopId,user,service}) {
  const draftKey='product:'+user+':'+shopId+':'+(item?._id||'new');
  const [kind,setKind]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('draft:'+draftKey))?.kind || item?.kind || (item && !item.currency?'Legacy':'Fixed');}catch{return item?.kind||'Fixed';}});
  const [photo,setPhoto]=useState('');
  const [removed,setRemoved]=useState(false);
  const [error,setError]=useState('');
  const [reading,setReading]=useState(false);
  const revision=React.useRef(0);
  function choose(event) {
    const file=event.target.files[0], current=++revision.current;
    setPhoto(''); setError(''); setReading(false);setRemoved(false);
    if(!file) return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>3*1024*1024) {
      setError('Choose a JPEG, PNG or WebP image up to 3 MB.'); return;
    }
    setReading(true);
    const reader=new FileReader();
    reader.onloadend=()=>{ if(current!==revision.current)return; setReading(false); if(reader.error)setError('Photo could not be read.'); else setPhoto(reader.result); };
    reader.readAsDataURL(file);
  }
  return <Form draftKey={draftKey} title={service?(item?'Edit service':'Add a service'):item?'Edit product':'Add a product'} submit={service?'Save service':'Save product'} cancel={cancel} onSave={f=>{
    if(error || reading) throw Error(error || 'Please wait for the photo.');
    return save({...f,revision:item?.revision ?? 0,photo:removed?null:photo});
  }}>
    <Field label={service?'Service name':'Product name'} name="name" maxLength={70} defaultValue={item?.name}/>
    <label>Availability<select name="availability" defaultValue={item?.availability || 'Available'}><option>Available</option><option>Sold out</option><option>Archived</option></select></label>
    <small>Archive to hide this listing. Choose Available to list it again.</small>
    <label>Pricing<select name={kind==='Legacy'?undefined:'kind'} value={kind} onChange={e=>setKind(e.target.value)}>{kind==='Legacy'&&<option>Legacy</option>}<option>Fixed</option><option>From</option><option>Free</option></select></label>
    {kind==='Legacy'?<Field label="Price" name="price" defaultValue={item.price}/>:kind!=='Free' && <Field label="Price (AED)" name="amount" inputMode="decimal" type="number" step=".01" min="0" max="1000000" defaultValue={item?.amount}/>}
    <label>Description<textarea required name="description" maxLength={240} defaultValue={item?.description}/></label>
    <Field label={service?'Next available date (optional)':'Next pickup date (optional)'} type="date" name="pickupDate" required={false} defaultValue={item?.pickupDate}/>
    <Field label={service?'Location or turnaround (optional)':'Pickup or turnaround (optional)'} name="pickup" required={false} maxLength={200} defaultValue={item?.pickup}/>
    <label>{service?'Service':'Product'} photo (optional, up to 3 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose}/></label>
    {error && <p role="alert">{error}</p>}
    {item?.hasPhoto && !photo && <button type="button" className="back" onClick={()=>setRemoved(!removed)}>{removed?'Undo photo removal':'Remove photo'}</button>}
    {removed && <p role="status">Saving removes the photo from this product and any shop cover using it.</p>}
    {!removed && (photo || item?.hasPhoto) && <><img className="preview" src={photo || '/api/products/'+item._id+'/image'} alt="Selected product preview"/>
    <Field label="Photo description" name="alt" defaultValue={item?.alt} maxLength={180}/></>}
  </Form>;
}
const defaults={search:'',category:'All',available:false,budget:false,sort:'Newest'};
function readMarketRoute(){
  const params=new URLSearchParams(location.search);
  return {
    home:!location.search && !['#seller-index','#market-products','#market-shops','#maker-spotlight'].includes(location.hash),
    shop:params.get('shop'), product:params.get('product'), addBusiness:params.has('new'),
    filters:{
      section:['shopping','services'].includes(params.get('section'))?params.get('section'):'',
      search:(params.get('q') || '').slice(0,100),
      category:params.has('section') && params.get('category')==='Services'?'All':params.get('category') || defaults.category,
      available:params.get('stock')==='available',
      budget:params.get('price')==='under-50',
      sort:params.get('sort')==='price'?'Lowest AED price':defaults.sort,
    }
  };
}

function filterParams({section,search,category,available,budget,sort}){
  const params=new URLSearchParams();
  if(section)params.set('section',section);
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

function Filters({count,children}){
  const ref=React.useRef(null);
  useEffect(()=>{
    const element=ref.current;
    // WebKit can move focus to the main container while pressing a checkbox.
    // Dismiss on outside presses or keyboard focus moving to another control.
    const dismiss=event=>{
      if(event.type==='focusin' && event.target.tabIndex<0)return;
      if(!element.contains(event.target))element.open=false;
    };
    document.addEventListener('pointerdown',dismiss);
    document.addEventListener('focusin',dismiss);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss);
      document.removeEventListener('focusin',dismiss);
    };
  },[]);
  function close(){
    ref.current.open=false;
    ref.current.querySelector('summary').focus();
  }
  return <details ref={ref} className="quadFacets" onKeyDown={event=>{if(event.key==='Escape')close();}}>
    <summary><svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 20 20" aria-hidden="true"><path d="M1 6h4m4 0h10M1 14h10m4 0h4"/><circle cx="7" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg>Filters{count?' ('+count+')':''}</summary>
    <div className="quadFacetPanel">{children}<button type="button" onClick={close}>Done</button></div>
  </details>;
}

export default function Market({user,signIn,onSceneReady,soundCue}) {
  const [route,setRoute]=useState(readMarketRoute);
  const initialSection=React.useRef(location.hash.slice(1));
  const [catalogState,setCatalogState]=useState(null), [detailState,setDetailState]=useState(null);
  const [requestError,setRequestError]=useState(null), [actionError,setActionError]=useState('');
  const [reloadCount,setReloadCount]=useState(0), [catalogChange,setCatalogChange]=useState(0);
  const [loadingShelf,setLoadingShelf]=useState(null);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [shelfVersion,setShelfVersion]=useState(0);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),3800);
    return ()=>clearTimeout(timer);
  },[notice]);
  const [form,setForm]=useState(user && route.addBusiness ? 'business' : '');
  const {shop:selected,product:requested,filters}=route;
  const {search}=filters;
  const services=filters.section==='services';
  const landing=route.home;
  const isBrowsing=!selected && !requested;
  useEffect(()=>{
    if(route.addBusiness && !user)signIn(location.pathname+location.search);
  },[route.addBusiness,user]);
  const catalogQuery=landing?'featured=1':filterParams(filters).toString();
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
  const service=shop?.category==='Services';
  const categories=detailData?.categories || catalogState?.data.categories;
  const category=categories?.includes(filters.category) ? filters.category : defaults.category;
  const stories=catalog?.stories || (catalog?.spotlight?[catalog.spotlight]:[]);
  const owner=Boolean(user && (shop?.canManage || shop?.owner===user));
  const error=requestError?.key===currentKey ? requestError.message : '';
  const pagination=loadingShelf?.key===catalogKey ? loadingShelf.shelf : '';
  const previousLink=React.useRef(null), focusTarget=React.useRef(''), editingSearch=React.useRef(false);
  const visibleKey=React.useRef(currentKey);
  visibleKey.current=currentKey;

  // Deep links need the shelves mounted before there is enough page to scroll.
  useEffect(()=>{
    if(!catalog || !initialSection.current)return;
    const id=initialSection.current;
    initialSection.current='';
    if(['seller-index','market-products','market-shops','maker-spotlight'].includes(id)){
      const section=document.getElementById(id) || document.getElementById('seller-index');
      section?.scrollIntoView({block:'start',behavior:'instant'});
    }
  },[catalog]);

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
    const url=params.size?marketUrl(params):'/?section=shopping';
    if(url!==location.pathname+location.search){
      if(replace)history.replaceState(history.state,'',url);
      else history.pushState(history.state,'',url);
    }
    setRequestError(null);
    setActionError('');
    setRoute(current=>({...current,home:false,filters:next}));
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
    if(!params.size && shop)params.set('section',service?'services':'shopping');
    if(shopId)params.set('shop',shopId);
    if(productId)params.set('product',productId);
    return marketUrl(params);
  }
  function shopLink(id,origin='story-link'){
    return {id:origin,href:address(id),onClick:event=>{
      if(event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
      event.preventDefault();
      select(id,origin);
    }};
  }
  function select(id,origin){
    if(id)previousLink.current=origin ? {origin,top:window.scrollY} : null;
    focusTarget.current=id ? 'shop-back' : previousLink.current?.origin || 'seller-index';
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
      const next=readMarketRoute();
      focusTarget.current=!isBrowsing && !next.shop && !next.product
        ? previousLink.current?.origin || 'seller-index' : '';
      setRoute(next);
      setForm(user && next.addBusiness ? 'business' : '');
      setRequestError(null);
      setActionError('');
    };
    window.addEventListener('popstate',back);
    return ()=>window.removeEventListener('popstate',back);
  },[user,isBrowsing]);
  useEffect(()=>{
    if(!focusTarget.current || (isBrowsing ? !catalog : !detailData))return;
    const target=document.getElementById(focusTarget.current);
    if(target && !isBrowsing && target.id!=='shop-back')target.scrollIntoView({block:'nearest'});
    (target || (isBrowsing && document.getElementById('seller-index')))?.focus({preventScroll:true});
    if(isBrowsing){
      if(target && previousLink.current?.origin===target.id){
        window.scrollTo({top:previousLink.current.top,behavior:'instant'});
        const bounds=target.getBoundingClientRect();
        if(bounds.top<0 || bounds.bottom>innerHeight)target.scrollIntoView({block:'center',behavior:'instant'});
      }else document.getElementById('seller-index')?.scrollIntoView({block:'start'});
      previousLink.current=null;
    }
    focusTarget.current='';
  },[isBrowsing,catalog,detailData]);
  const shopProducts=shop?.products.filter(product=>owner || product.availability!=='Archived')
    .sort((a,b)=>Number(a.availability==='Archived')-Number(b.availability==='Archived') ||
      Number(b._id===shop.coverProduct)-Number(a._id===shop.coverProduct)) || [];
  function listBusiness(){
    if(user)setForm('business');
    else {
      const params=filterParams(filters);
      params.set('new','1');
      signIn(marketUrl(params));
    }
  }

  function applyFiltersAndFocus(changes){
    changeFilters(changes);
    const title=document.getElementById('seller-index');
    title?.focus({preventScroll:true});
    title?.scrollIntoView({block:'start'});
  }
  function closeEditor(){
    setForm('');
    if(route.addBusiness && isBrowsing){
      history.replaceState(history.state,'',address()+'#seller-index');
      setRoute(readMarketRoute());
      document.getElementById('seller-index')?.scrollIntoView({block:'start'});
    }
  }
  async function saved(message,target){
    if(visibleKey.current!==detailKey)return;
    setForm('');
    setNotice(message);
    setCatalogChange(value=>value+1);
    if(target && !requested){
      focusTarget.current=target;
      setShelfVersion(value=>value+1);
    }
    try{await loadDetail();}
    catch{setActionError('Changes saved. Refresh to see the updated shop.');}
  }
  async function manage(p,action,status){
    if(busy)return;
    setBusy(true);setActionError('');
    try{
      await api('listings/'+shop.id+'/products/'+p._id+'/manage',{action,status,revision:p.revision ?? 0});
      const message=action==='feature'?'Product featured on your shop cover.':action==='unfeature'?'Using the latest photo.':
        status==='Archived'?'Archived. Choose Available to list it again.':'Stock updated to '+status+'.';
      await saved(message);
    }catch(e){setActionError(e.message);}
    finally{setBusy(false);}
  }
  async function bookmark(p){
    if(!user)return signIn(address(shop.id));
    if(busy)return;
    setBusy(true);setActionError('');
    try{
      await api('products/'+p._id+'/bookmark',{saved:!p.saved});
      setNotice(p.saved?'Removed from saved products.':'Saved to your profile.');
      await loadDetail();
    }catch(e){setActionError(e.message);}
    finally{setBusy(false);}
  }
  async function removeProductOrShop(product){
    const id=product?._id;
    await api('listings/'+shop.id+(id?'/products/'+id:'')+'/delete',{});
    try{
      const prefix='draft:product:'+user+':'+shop.id+':';
      if(id)sessionStorage.removeItem(prefix+id);
      else{
        sessionStorage.removeItem('draft:business:'+user+':'+shop.id);
        for(const key of Object.keys(sessionStorage))if(key.startsWith(prefix))sessionStorage.removeItem(key);
      }
    }catch{/* Storage may be disabled. The server confirmed deletion. */}
    if(visibleKey.current!==detailKey)return;
    setNotice(id?'Product deleted.':'Business deleted.');
    setCatalogChange(value=>value+1);
    setActionError('');
    setRequestError(null);
    if(!id || requested){
      history.replaceState(history.state,'',address(id?shop.id:undefined));
      setRoute(readMarketRoute());
    }
    // Clear stale listings even if the next fetch fails.
    focusTarget.current=id?'shop-products':'seller-index';
    setDetailState(null);
    setReloadCount(value=>value+1);
    if(!id)previousLink.current=null;
  }
  function productTools(p,full=false){
    if(!owner)return null;
    return <StockTools service={service} product={p} featured={shop.coverProduct===p._id} busy={busy}
      edit={setForm} manage={manage} remove={removeProductOrShop} full={full}/>;
  }
  const item=shop?.products.find(p=>p._id===form);
  function editor(){
    if(!form)return null;
    if(form==='business' && categories && (isBrowsing || owner)){
      return <ShopEditor title={shop?'Edit business':'List your business'}>
        <BusinessForm services={services} user={user} shop={shop} categories={categories} cancel={closeEditor} save={async fields=>{
          if(shop){
            await api('listings/'+shop.id+'/edit',{...fields,revision:shop.revision ?? 0});
            await saved('Business updated.');
          }else{
            const business=await api('listings',fields);
            setCatalogChange(value=>value+1);
            setNotice('Business published.');
            if(route.addBusiness)history.replaceState(history.state,'',address()+'#seller-index');
            location.replace('/?shop='+encodeURIComponent(business.id)+'&customize=choose');
          }
        }}/>
      </ShopEditor>;
    }
    if(!owner || (!item && form!=='newProduct'))return null;
    return <ShopEditor title={(item?'Edit ':'Add ')+(service?'service':'product')}>
      <ProductForm service={service} user={user} shopId={shop.id} item={item} cancel={closeEditor} save={async fields=>{
        const result=await api('listings/'+shop.id+'/products'+(item?'/'+item._id+'/edit':''),fields);
        await saved((service?'Service':'Product')+(item?' updated.':' added.'),'item-'+(item?._id||result._id));
      }}/>
    </ShopEditor>;
  }
  const activeFilters=[
    category!==defaults.category && ['Category',category,{category:defaults.category}],
    filters.available && ['Stock','Available now',{available:false}],
    filters.budget && ['Price','Under AED 50',{budget:false}],
  ].filter(Boolean);
  function resetFilters(){applyFiltersAndFocus({category:defaults.category,available:false,budget:false});}
  return <>
    {error && <p role="alert">{error} <button type="button" onClick={retry}>Retry</button></p>}
    {editor()}
    {actionError && <div className="saveNotice" role="alert">{actionError}<button aria-label="Dismiss error" onClick={()=>setActionError('')}><Icon name="close"/></button></div>}
    {!actionError && notice && <div className="saveNotice" role="status">{notice}<button aria-label="Dismiss confirmation" onClick={()=>setNotice('')}>×</button></div>}
    {!isBrowsing && !detailData ? !error && <p role="status">Loading {requested?'product':'shop'}…</p>
    : requested ? detail
      ? <ProductPage p={detail} shop={shop} user={user} signIn={signIn} reload={loadDetail} marketHref={address()+'#seller-index'} shopHref={address(shop.id)}
          tools={productTools(detail,true)}/>
      : <section className="marketEmpty"><h1>Product unavailable</h1><p>This product may have been archived by the seller.</p><a className="marketPrimary" href={shop?address(shop.id):address()+'#seller-index'}>{shop?'Return to shop':'Browse marketplace'} <Icon/></a></section>
    : shop ? <>
      <nav className="shopPath" aria-label="Shop navigation">
        <button id="shop-back" className="back" onClick={()=>select(null)}><Icon name="left"/>{(filters.section?services:service)?' Services':' Shopping'}</button>
        <a href="#shop-products">{service?'Services':'Products'} <Icon name="down"/></a>
        <ShopLink id={shop.id}/>
      </nav>
      <PageCanvas key={shop.id} kind="shop" id={shop.id} editable={owner} title={shop.name}>
        <section className="detail seller shopHero">
          <div className="shopIntro">
            <small>{shop.category}</small>
            <h1>{displayText(shop.name)}</h1>
            <p>{displayText(shop.description)}</p>
            <ShopTeam key={shop.id} shop={shop} user={user} reload={loadDetail}/>
            {shop.story && <details className="shopStory"><summary>Our story</summary><p>{displayText(shop.story)}</p></details>}
            <div className="shopActions">
              {owner && <button type="button" className="plain" disabled={busy} onClick={()=>setForm('business')}>Edit business</button>}
              {shop.contact && <a className={owner?'back':'marketPrimary'} href={shop.contact} target="_blank" rel="noopener noreferrer">
                {owner?'Check contact link':'Contact seller'} <Icon/>
              </a>}
            </div>
          </div>
          <div className="shopHeroPhoto" style={{viewTransitionName:'shop-'+shop.id}}><Cover key={shelfVersion} shop={shop}/></div>
        </section>
        <React.Fragment>
          <ShopShelf key={shelfVersion} products={shopProducts} shop={shop} owner={owner} address={address}
            tools={productTools} busy={busy} save={bookmark} add={()=>setForm('newProduct')} back={()=>select(null)}/>
          {owner && <div className="shopFooter">
            <a href="/account#profile-shops"><Icon name="left"/> My businesses</a>
            <a href="/account?view=orders&tab=received">Orders received <Icon name="right"/></a>
            {user===shop.owner && <ConfirmDelete kind="business" name={shop.name} disabled={busy} remove={()=>removeProductOrShop()}/>}
          </div>}
        </React.Fragment>
      </PageCanvas>
    </> : !isBrowsing ? <section className="marketEmpty"><h1>Shop unavailable</h1><a className="marketPrimary" href={address()+'#seller-index'}>Browse marketplace <Icon/></a></section> : landing ? <MarketCover catalog={catalog} error={error} Cover={Cover} onSceneReady={onSceneReady} soundCue={soundCue}/> : <>
      <div className="marketHeading" data-reveal="">
        <h2 id="seller-index" tabIndex={-1}>{services?'Services':'Shopping'}</h2>
        {catalog?.hasShops!==false && form!=='business' && <button className="marketPrimary" type="button" onClick={listBusiness}>{services?'Offer a service':'List a business'} <span aria-hidden="true"><Icon/></span></button>}
      </div>
      {catalog?.hasShops!==false && <div className="quadFilters" role="search">
        <SearchBox services={services} value={search} onChange={changeSearch}/>
        {categories && <>
          <Filters count={activeFilters.length}>
              {!services && <><label htmlFor="market-category">Category</label>
              <select id="market-category" value={category} onChange={event=>changeFilters({category:event.target.value})}>{['All',...categories.filter(c=>filters.section!=='shopping' || c!=='Services')].map(value=><option key={value}>{value}</option>)}</select></>}
              <fieldset>
                <legend>{services?'Service':'Product'} filters</legend>
                <label><input type="checkbox" checked={filters.available} onChange={event=>changeFilters({available:event.target.checked})}/> Available now</label>
                <label><input type="checkbox" checked={filters.budget} onChange={event=>changeFilters({budget:event.target.checked})}/> Under AED 50</label>
              </fieldset>
          </Filters>
          <div className="quadSort"><label htmlFor="market-sort">Sort</label><select id="market-sort" value={filters.sort} onChange={event=>changeFilters({sort:event.target.value})}><option>Newest</option><option>Lowest AED price</option></select></div>
        </>}
      </div>}
      {activeFilters.length>0 && <div className="marketActiveFilters" role="group" aria-label="Active filters">
        {activeFilters.map(([label,value,changes])=><button type="button" key={label} aria-label={'Remove '+label.toLowerCase()+' filter for '+value}
          onClick={()=>applyFiltersAndFocus(changes)}>{value} <span aria-hidden="true">×</span></button>)}
        {activeFilters.length>1 && <button className="plain" type="button" onClick={resetFilters}>Clear filters</button>}
      </div>}
      {categories && catalog?.hasShops!==false && <>
          <nav className="marketJump" aria-label="Market sections">
            <a href="#market-products">{services?'Services':'Products'} <Icon name="down"/></a>
            <a href="#market-shops">{services?'Providers':'Shops'} <Icon name="down"/></a>
            {stories.length>0 && <a href="#maker-spotlight">Spotlight <Icon name="down"/></a>}
          </nav>
          <Finds page={catalog?.products} failed={Boolean(error)} filters={filters} shopLink={shopLink}
            href={product=>address(product.shop,product._id)} pagination={pagination} loadMore={()=>loadMore('products')}/>
          <section className="marketSellers" aria-labelledby="market-shops">
            <div className="marketShelfHeading" data-reveal="">
              <h2 id="market-shops">{services?'Providers':'Shops'}</h2>{catalog && <p role="status">{catalog.sellers.items.length}{catalog.sellers.next?'+':''}<span className="srOnly"> shops</span></p>}
            </div>
            {catalog ? catalog.sellers.items.length ? <div className="index">{catalog.sellers.items.map(s=><button id={'seller-'+s.id} data-reveal="" className="sellerRow" key={s.id} onClick={()=>select(s.id,'seller-'+s.id)}>
              <span className="thumb" style={{viewTransitionName:'shop-'+s.id}}><Cover shop={s}/></span>
              <span><small>{s.category}</small><strong>{displayText(s.name)}</strong><span>{displayText(s.description)}</span></span><b aria-hidden="true"><Icon/></b>
            </button>)}</div> : <div className="marketEmpty marketEmptyCompact">
              <p>No sellers match this search and category.</p>
            </div> : !error && <p role="status">Loading sellers…</p>}
            {catalog?.sellers.next && <LoadMore shelf="sellers" pagination={pagination} onLoad={()=>loadMore('sellers')}/>}
          </section>
        </>}
      {catalog?.hasShops===false && form!=='business' && <section className="marketEmpty marketFirstSeller" data-reveal="">
          <div><h3>{services?'Share a skill on campus.':'Be the first to set up shop.'}</h3>
          <p>{services?'Offer tutoring, photography or design. Your service will appear here.':'Share what you make with students on campus.'}</p>
          <button type="button" className="marketPrimary" onClick={listBusiness}>{services?'Offer a service':'List a business'} <span aria-hidden="true"><Icon/></span></button></div>
          <div className="shopPrints" aria-hidden="true">{(services?['print-room.webp','studio.webp']:['print-room.webp','textile-editorial.jpg','pastry-editorial.jpg']).map(file=><img key={file} alt="" loading="lazy" src={'/images/'+file}/>)}</div>
      </section>}
      {Boolean(catalog?.pickups.length) && <section className="weekStrip"><h2>This week on campus</h2>{catalog.pickups.map(p=>
        <div className="pickupRow" key={p._id}>
          <a href={address(p.shop,p._id)}>{p.pickupDate} · {displayText(p.name)}</a>
          <a className="businessName" {...shopLink(p.shop,'pickup-'+p._id)}>{displayText(p.sellerName)} <Icon/></a>
        </div>)}</section>}
      {stories.length>0 && <Spotlight key={stories.map(s=>s.id).join(',')} stories={stories} Cover={Cover} shopLink={shopLink}/>}
      {catalog?.demo && <p className="muted">Temporary demo · Entries reset when the server stops.</p>}
      {!categories && !error && <p role="status">Loading marketplace…</p>}
    </>}
  </>;
}
