import {InterestPage,interestUrl,tagName} from './Interests';
import {Picks,SkillLinks} from './Discover';
import {Loupe} from './MarketStickers';
import {DirectoryHead,FirstListing,defaults,prices,sorts} from './Directory';
import {displayText} from './displayText';
import Icon from './Icon';
import ShopTeam from './ShopTeam';
import React, { useEffect, useState } from 'react';
import {Finds,LoadMore,ProductPage} from './Finds';
import {api,Form,Field} from './ui';
import {BusinessForm,ProductForm} from './SellerFields';
import {Awning,ShopSign} from './ShopArt';
import {SellerOrdersLink} from './Orders';
import MarketCover from './MarketCover';
import {useQuickSave} from './ListingGrid';
import Spotlight from './Spotlight';
import AdminBusinessEditor from './AdminBusinessEditor';
import PageCanvas from './PageCanvas';
import ConfirmDelete from './ConfirmDelete';
import {ShopEditor,ShopLink,ShopShelf,StockTools} from './Shop';

function ReportShop({shop,user,signIn}) {
  const [state,setState]=useState('');
  return <div className="reportShop">
    {state==='sent' ? <p role="status">Business reported for review.</p> :
      state==='editing' ? <Form title={'Report '+shop.name} submit="Send report" cancel={()=>setState('')}
        onSave={async ({reason})=>{
          await api('reports',{shop:shop.id,reason});
          setState('sent');
        }}>
        <Field label="Reason" name="reason" maxLength={200}/>
      </Form> :
      <button className="back" type="button" onClick={()=>user?setState('editing'):signIn(location.pathname+location.search)}>
        <Icon name="flag"/>Report business
      </button>}
  </div>;
}

function Cover({ shop }) {
  const [failed,setFailed]=useState([]);
  const image=id=>id && '/api/products/'+id+'/image';
  const source=[image(shop.coverProduct),shop.cover && '/images/'+shop.cover,image(shop.latestPhoto)]
    .find(url=>url && !failed.includes(url));
  if(source)return <img className="cover" src={source} loading="lazy" alt="" onError={()=>setFailed(urls=>[...urls,source])}/>;
  const swatch = [...shop.name].reduce((sum,letter)=>sum+letter.codePointAt(0),0) % 4;
  const initials = displayText(shop.name,'Shop').trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('');
  return <span className={'monogram shopPrint swatch'+swatch} aria-hidden="true"><ShopSign/><b>{initials}</b></span>;
}
function readMarketRoute(){
  const params=new URLSearchParams(location.search);
  const section=['shopping','services'].includes(params.get('section'))?params.get('section'):'';
  const interest=params.get('interest');
  const category=interest || params.get('category');
  return {
    interest,
    home:!location.search && !['#seller-index','#market-products','#market-shops','#maker-spotlight'].includes(location.hash),
    shop:params.get('shop'), product:params.get('product'), addBusiness:params.has('new'),
    filters:{
      section,
      search:(params.get('q') || '').slice(0,100),
      category:interest || (section==='services' || (section && category==='Services')?'All':category || defaults.category),
      available:params.get('stock')==='available',
      price:Object.hasOwn(prices,params.get('price'))?params.get('price'):defaults.price,
      sort:Object.hasOwn(sorts,params.get('sort'))?params.get('sort'):defaults.sort,
    }
  };
}

function filterParams({section,search,category,available,price,sort}){
  const params=new URLSearchParams();
  if(section)params.set('section',section);
  if(search.trim())params.set('q',search.trim());
  if(category!==defaults.category)params.set('category',category);
  if(available)params.set('stock','available');
  if(price)params.set('price',price);
  if(sort)params.set('sort',sort);
  return params;
}

function marketUrl(params){
  return params.size ? '/?'+params : '/';
}

export default function Market({user,admin,signIn,onSceneReady,soundCue}) {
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
  const bookmarks=useQuickSave(isBrowsing && user,setNotice,setActionError);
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

  // Wait for the results to render before scrolling to a section such as #market-products.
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
    const controller=new AbortController();
    const path=isBrowsing ? 'listings/catalog?'+catalogQuery : detailPath;
    async function load(){
      try{
        const data=await api(path,undefined,controller.signal);
        if(!controller.signal.aborted)(isBrowsing ? setCatalogState : setDetailState)({key:currentKey,data});
      }catch(e){
        if(!controller.signal.aborted)setRequestError({key:currentKey,message:e.message});
      }
    }
    const delay=isBrowsing && search.trim() && editingSearch.current ? 180 : 0;
    const timer=setTimeout(load,delay);
    return ()=>{clearTimeout(timer);controller.abort();};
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
    if(!params.size){next.section='shopping';params.set('section',next.section);}
    const url=marketUrl(params);
    if(url!==location.pathname+location.search){
      if(replace)history.replaceState(history.state,'',url);
      else history.pushState(history.state,'',url);
    }
    initialSection.current='';
    setRequestError(null);
    setActionError('');
    setRoute(current=>({...current,home:false,filters:next}));
  }
  function changeSearch(value){
    const replace=editingSearch.current;
    editingSearch.current=true;
    updateFilters({search:value.slice(0,100)},{replace});
  }
  function changeFilters(changes){
    editingSearch.current=false;
    updateFilters(changes);
  }
  function address(shopId,productId){
    const params=filterParams(filters);
    if(route.interest){
      params.delete('category');
      params.set('interest',route.interest);
      if(new URLSearchParams(location.search).get('from')==='profile')params.set('from','profile');
    }
    if(!params.size && shop)params.set('section',service?'services':'shopping');
    if(shopId)params.set('shop',shopId);
    if(productId)params.set('product',productId);
    return marketUrl(params);
  }
  function shopLink(id,origin='story-link'){
    return {id:origin,href:address(id),onClick:event=>selectLink(event,id,origin)};
  }
  function selectLink(event,id,origin,product){
    if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    select(id,origin,product);
  }
  // Back should take the student to the card they opened, with the same results and scroll position.
  function returnToGrid(event){
    if(!previousLink.current || event.defaultPrevented || event.button!==0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    history.back();
  }
  function select(id,origin,product){
    if(id)previousLink.current=origin ? {origin,top:window.scrollY} : null;
    focusTarget.current=id ? (product?'product-return':'shop-back') : previousLink.current?.origin || 'seller-index';
    editingSearch.current=false;
    history.pushState(history.state,'',address(id,product));
    // Clear the previous shop or product while the next one loads.
    if(id)setDetailState(null);
    setRoute(readMarketRoute());
    setForm('');
    setRequestError(null);
    setActionError('');
    if(id)window.scrollTo({top:0,behavior:'instant'});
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
    if(target && !isBrowsing && !['shop-back','product-return'].includes(target.id))target.scrollIntoView({block:'nearest'});
    (target || (isBrowsing && document.getElementById('seller-index')))?.focus({preventScroll:true});
    if(isBrowsing){
      if(target && previousLink.current?.origin===target.id){
        window.scrollTo({top:previousLink.current.top,behavior:'instant'});
        const card=target.closest('.findCard') || target;
        const bounds=card.getBoundingClientRect();
        const bottomBar=matchMedia('(max-width: 740px)').matches ? document.querySelector('.kHeader')?.offsetHeight || 0 : 0;
        if(bounds.top<0 || bounds.bottom>innerHeight-bottomBar)card.scrollIntoView({block:'center',behavior:'instant'});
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
      setNotice(p.saved?'Removed from saved listings.':'Saved to your profile.');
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
    // Remove the deleted item from view now, even if refreshing the catalogue fails.
    focusTarget.current=id?'shop-products':'seller-index';
    setDetailState(null);
    setReloadCount(value=>value+1);
    if(!id)previousLink.current=null;
  }
  function productTools(p,full=false){
    if(!owner)return null;
    return <StockTools shopId={shop.id} service={service} product={p} featured={shop.coverProduct===p._id} busy={busy}
      edit={setForm} manage={manage} remove={removeProductOrShop} full={full}/>;
  }
  const item=shop?.products.find(p=>p._id===form);
  function editor(){
    if(!form)return null;
    if(admin && form==='adminBusiness' && shop)return <AdminBusinessEditor id={shop.id} cancel={closeEditor} done={saved}/>;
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
  const emptyDirectory=catalog?.hasShops===false;
  const hasSellers=Boolean(catalog?.sellers.items.length);
  const showStories=stories.length>0 && (hasSellers || Boolean(catalog.products.items.length));
  const narrowing=Boolean(search.trim() || filters.price || filters.available || category!=='All');
  const shopsFirst=!services && !narrowing && !filters.sort;
  const providers=hasSellers && <section className="providerList" aria-labelledby="market-shops">
          <div className="directoryHeading">
            <h2 id="market-shops">{services?'Providers':'Shops'}</h2>
            {shopsFirst?<a href="#market-products">Products</a>:<a href="#seller-index">Back to search</a>}
          </div>
          <div className="providerGrid">{catalog.sellers.items.map(s=>
            <a {...shopLink(s.id,'seller-'+s.id)} key={s.id} className="providerRow" data-reveal="">
              <span className="providerPhoto" style={{viewTransitionName:'shop-'+s.id}}><Cover shop={s}/></span>
              <span>{!services && <small>{s.category}</small>}<strong>{displayText(s.name)}</strong>
                <span>{displayText(s.description)}</span></span>
            </a>)}</div>
          {catalog.sellers.next && <LoadMore shelf="sellers" label={services?'providers':'shops'} pagination={pagination} onLoad={()=>loadMore('sellers')}/>}
        </section>;
  const grid={
    bookmarks,shopLink,pagination,
    openItem:(event,p)=>selectLink(event,p.shop,'listing-'+p._id,p._id),
    href:p=>address(p.shop,p._id),
    loadMore:()=>loadMore('products'),
  };
  return <>
    {error && <p role="alert">{error} <button type="button" onClick={retry}>Retry</button></p>}
    {editor()}
    {actionError && <div className="saveNotice" role="alert">{actionError}<button aria-label="Dismiss error" onClick={()=>setActionError('')}><Icon name="close"/></button></div>}
    {!actionError && notice && <div className="saveNotice" role="status">{notice}<button aria-label="Dismiss confirmation" onClick={()=>setNotice('')}>×</button></div>}
    {!isBrowsing && !detailData ? !error && <p role="status">Loading {requested?'product':'shop'}…</p>
    : requested ? detail
      ? <ProductPage p={detail} shop={shop} user={user} signIn={signIn} reload={loadDetail} onReturn={returnToGrid} marketHref={address()+'#seller-index'} shopHref={address(shop.id)}
          tools={productTools(detail,true)}/>
      : <section className="marketEmpty"><Loupe/><h1>Product unavailable</h1><p>This product may have been archived by the seller.</p><a className="marketPrimary" href={shop?address(shop.id):address()+'#seller-index'}>{shop?'Return to shop':'Browse marketplace'}</a></section>
    : shop ? <>
      <nav className="shopPath" aria-label="Shop navigation">
        <button id="shop-back" className="back" onClick={()=>select(null)}>{route.interest?tagName(route.interest):(filters.section?services:service)?'Services':'Market'}</button>
        {owner?<a href="#shop-canvas">Customise shop</a>:<a href="#shop-products">{service?'Services':'Products'}</a>}
        <ShopLink id={shop.id}/>
      </nav>
      <PageCanvas key={shop.id} kind="shop" id={shop.id} editable={owner} title={shop.name}>
        <section className="detail seller shopHero" data-owner={owner}>
          <div className="shopIntro">
            <small className="shopGlints kLoop"><Icon name="spark"/><a href={interestUrl(shop.category)}>{tagName(shop.category)}</a><Icon name="spark"/></small>
            <h1>{displayText(shop.name)}</h1>
            <p>{displayText(shop.description)}</p>
            {admin && !owner && <div className="shopActions">
              <button type="button" className="plain" onClick={()=>setForm('adminBusiness')}><Icon name="edit"/>Edit business</button>
            </div>}
            {owner && <div className="shopActions">
              <SellerOrdersLink shop={shop}/>
              <button type="button" className="plain" disabled={busy} onClick={()=>setForm('business')}><Icon name="edit"/>Edit business</button>
            </div>}
            <ShopTeam key={shop.id} shop={shop} user={user} reload={loadDetail}/>
            {shop.story && <details className="shopStory"><summary>Our story</summary><p>{displayText(shop.story)}</p></details>}
            {!owner && shop.contact && <div className="shopActions">
              <a className="marketPrimary" href={shop.contact} target="_blank" rel="noopener noreferrer">Contact seller</a>
            </div>}
          </div>
          <div className="shopHeroPhoto" style={{viewTransitionName:'shop-'+shop.id}}><Cover key={shelfVersion} shop={shop}/><Awning/></div>
        </section>
        <React.Fragment>
          <ShopShelf key={shelfVersion} products={shopProducts} shop={shop} owner={owner} address={address}
            tools={productTools} busy={busy} save={bookmark} add={()=>setForm('newProduct')} back={()=>select(null)}/>
          {!owner && <ReportShop key={shop.id} shop={shop} user={user} signIn={signIn}/>}
          {owner && <div className="shopFooter">
            <a href={service?'/account#profile-services':'/account#profile-shops'}>{service?'My services':'My businesses'}</a>
            {shop.contact && <a href={shop.contact} target="_blank" rel="noopener noreferrer">Check contact link</a>}
            {user===shop.owner && <ConfirmDelete kind="business" name={shop.name} disabled={busy} remove={()=>removeProductOrShop()}/>}
          </div>}
        </React.Fragment>
      </PageCanvas>
    </> : !isBrowsing ? <section className="marketEmpty"><Loupe/><h1>Shop unavailable</h1><a className="marketPrimary" href={address()+'#seller-index'}>Browse marketplace</a></section> : route.interest ?
      <InterestPage {...grid} category={route.interest} user={user} signIn={signIn} catalog={catalog} failed={Boolean(error)}/>
    : landing ? <MarketCover bookmarks={bookmarks} catalog={catalog} error={error} Cover={Cover} onSceneReady={onSceneReady} soundCue={soundCue}/> :
      <div className="directory" data-services={services}>
      {categories && <DirectoryHead services={services} filters={{...filters,category}} categories={categories}
        change={changeFilters} changeSearch={changeSearch} catalog={catalog} error={error} empty={emptyDirectory}/>}
      {showStories && <Spotlight key={stories.map(s=>s.id).join(',')} stories={stories} Cover={Cover} shopLink={shopLink}/>}
      {emptyDirectory ? <FirstListing services={services} listBusiness={listBusiness}/> : categories && <>
        {shopsFirst && providers}
        {shopsFirst && <Picks items={catalog?.picks}/>}
        <Finds {...grid} page={catalog?.products} failed={Boolean(error)} filters={filters} shopsFirst={shopsFirst}
          reset={narrowing?()=>applyFiltersAndFocus(defaults):null} hasSellers={hasSellers} spotlight={showStories}/>
        {services && <SkillLinks search={search} change={applyFiltersAndFocus}/>}
        {!shopsFirst && providers}
      </>}
      {!narrowing && Boolean(catalog?.pickups.length) && <section className="weekStrip"><h2>This week on campus</h2>{catalog.pickups.map(p=>
        <div className="pickupRow" key={p._id}>
          <a href={address(p.shop,p._id)}>{p.pickupDate} · {displayText(p.name)}</a>
          <a className="businessName" {...shopLink(p.shop,'pickup-'+p._id)}>{displayText(p.sellerName)}</a>
        </div>)}</section>}
      {catalog?.demo && <p className="muted">Temporary demo · Entries reset when the server stops.</p>}
      {!categories && !error && <p role="status">Loading marketplace…</p>}
    </div>}
  </>;
}
