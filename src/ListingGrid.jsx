import {InstantPrint} from './MarketStickers';
import React,{useEffect,useRef,useState} from 'react';
import {api} from './ui';
import {displayText} from './displayText';
import Icon from './Icon';

// Load saved IDs together so changing a filter doesn’t trigger a request for every card.
export function useQuickSave(user,notice,report){
  const [ids,setIds]=useState(null);
  const [pending,setPending]=useState(new Set());
  const revision=useRef(0);
  useEffect(()=>{
    setIds(null);
    if(!user)return;
    let controller;
    async function refresh(){
      if(document.hidden)return;
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      const version=revision.current;
      try{
        const saved=await api('bookmarks',undefined,signal);
        if(signal.aborted)return;
        if(version!==revision.current)return refresh();
        setIds(new Set(saved));
      }catch{
        if(!signal.aborted)report('Could not load saved listings. Refresh to retry.');
      }
    }
    refresh();
    const restore=e=>{if(e.persisted)refresh();};
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pageshow',restore);
    return ()=>{
      controller?.abort();
      document.removeEventListener('visibilitychange',refresh);
      window.removeEventListener('pageshow',restore);
    };
  },[user,report]);

  async function toggle(id){
    if(pending.has(id))return;
    const saved=!ids.has(id);
    setPending(current=>new Set(current).add(id));
    report('');
    try{
      await api('products/'+encodeURIComponent(id)+'/bookmark',{saved});
      // If a refresh started before this save, its list of bookmarks is now out of date.
      revision.current++;
      setIds(current=>{
        if(!current)return null;
        const next=new Set(current);
        if(saved)next.add(id);else next.delete(id);
        return next;
      });
      notice(saved?'Saved to your profile.':'Removed from saved listings.');
    }catch(e){
      report(e.message);
    }finally{
      setPending(current=>{
        const next=new Set(current);
        next.delete(id);
        return next;
      });
    }
  }
  return user && ids?{ids,pending,toggle}:null;
}

export default function ListingGrid({items,href,shopLink,openItem,bookmarks,featured=false}){
  return <div className={featured?'listingGrid kGrid':'listingGrid directoryGrid'}>
    {items.map((item,i)=>{
      const { _id:id }=item;
      const name=displayText(item.name,'Listing');
      const saved=bookmarks?.ids.has(id);
      const label=(saved?'Unsave ':'Save ')+name;
      return <article className={featured?'findCard kListing':'findCard'} key={id} data-reveal="">
        <div className="listingMedia">
          <div className="findPhoto">
            {item.hasPhoto?<img src={'/api/products/'+id+'/image'} alt={item.alt || ''} loading={!featured && i<2?'eager':'lazy'}/>
              :<span className="directoryInitial" aria-hidden="true"><InstantPrint name={name}/></span>}
            {item.availability!=='Available' && <span className="marketStock">{item.availability}</span>}
          </div>
          {bookmarks && <button type="button" className="quickSave" aria-label={label} title={label}
            aria-pressed={saved} disabled={bookmarks.pending.has(id)} onClick={()=>bookmarks.toggle(id)}>
            <Icon name="bookmark"/>
          </button>}
        </div>
        <a className="businessName" {...shopLink(item)}>{displayText(item.sellerName)}</a>
        <a className="findProduct" id={'listing-'+id} href={href(item)} onClick={openItem?e=>openItem(e,item):undefined}>
          {featured?<h3>{name}</h3>:<strong>{name}</strong>}
          <span className="listingPrice">{displayText(item.price)}</span>
          {featured && <span className="viewListing" aria-hidden="true">View listing</span>}
        </a>
      </article>;
    })}
  </div>;
}
