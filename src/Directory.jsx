import React,{useEffect,useRef,useState} from 'react';
import {Trolley,Sketchbook} from './MarketStickers';
import Icon from './Icon';

export const prices={'':'Any price',free:'Free','under-50':'Under AED 50','under-100':'Under AED 100'};
export const sorts={'':'Newest',price:'Lowest price','price-desc':'Highest price'};
const unfiltered={category:'All',available:false,price:''};
export const defaults={...unfiltered,search:'',sort:''};

function Search({services,search,changeSearch}){
  const input=useRef(null);
  useEffect(()=>{
    function shortcut(e){
      if(e.key!=='/' || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented ||
        document.querySelector('dialog[open]') || e.target.closest('input,textarea,select,[contenteditable=true]'))return;
      e.preventDefault();
      input.current.focus();
    }
    document.addEventListener('keydown',shortcut);
    return ()=>document.removeEventListener('keydown',shortcut);
  },[]);
  const label=services?'Search services or providers':'Search products or shops';
  return <form className="directorySearch" onSubmit={e=>{e.preventDefault();input.current.blur();}}>
    <Icon name="search"/>
    <input ref={input} type="search" enterKeyHint="search" aria-label={label} aria-keyshortcuts="/" autoComplete="off"
      value={search} maxLength={100} placeholder={label} onChange={e=>changeSearch(e.target.value)}/>
    {search?<button type="button" aria-label="Clear search" onClick={()=>{changeSearch('');input.current.focus();}}><Icon name="close"/></button>
      :<kbd aria-hidden="true">/</kbd>}
  </form>;
}

function Choices({name,legend,choices,selected,change}){
  return <fieldset><legend>{legend}</legend>
    <div className="facetChoices" data-filter={name}>{Object.entries(choices).map(([value,text])=>
      <label key={value}>
        <input type="radio" name={name} value={value} checked={value===selected} onChange={()=>change({[name]:value})}/>
        <span>{text}</span>
      </label>)}</div>
  </fieldset>;
}

function countText(page,noun){
  const n=page.items.length;
  return n+(page.next?'+':'')+' '+noun+(n===1?'':'s');
}

function Refine({filters,change,services,categories,catalog,error,count}){
  const dialog=useRef(null);
  const categoryOptions=['All',...categories.filter(c=>filters.section!=='shopping' || c!=='Services')];
  const summary=!catalog?error?'Results unavailable':'Updating…':
    countText(catalog.products,services?'service':'product')+' · '+countText(catalog.sellers,services?'provider':'shop');
  function close(){dialog.current.close();}
  return <>
    <button type="button" className="refineButton" aria-haspopup="dialog" onClick={e=>{e.currentTarget.focus({preventScroll:true});dialog.current.showModal();}}>
      <Icon name="settings"/>Filters{count>0 && <span>{count}</span>}
    </button>
    <dialog ref={dialog} className="directoryDialog" aria-label="Filters" onClick={e=>{if(e.target===dialog.current)close();}}>
      <div className="refineSheet">
        <div className="refineTitle"><h2>Filters</h2>
          <button type="button" aria-label="Close filters" onClick={close}><Icon name="close"/></button>
        </div>
        <div className="refineOptions">
          {!services && <Choices name="category" legend="Category" change={change}
            choices={Object.fromEntries(categoryOptions.map(c=>[c,c]))} selected={filters.category}/>}
          <Choices name="price" legend="Price" choices={prices} selected={filters.price} change={change}/>
          <label className="stockOnly">
            <input type="checkbox" checked={filters.available} onChange={e=>change({available:e.target.checked})}/>
            <span aria-hidden="true"><Icon name="check"/></span> Available now
          </label>
        </div>
        <div className="refineFooter">
          <small role="status">{summary}</small>
          <button type="button" disabled={!count} onClick={()=>change(unfiltered)}>Reset</button>
          <button type="button" className="seeResults" onClick={close}>Show results <Icon name="right"/></button>
        </div>
      </div>
    </dialog>
  </>;
}

export function DirectoryHead({services,filters,categories,change,changeSearch,catalog,error,empty,listBusiness}){
  const {category,available,price,sort,search}=filters;
  const chips=[
    category!=='All' && ['category',category],
    available && ['available','Available now'],
    price && ['price',prices[price]],
  ].filter(Boolean);
  function remove(changes){
    change(changes);
    document.querySelector('.refineButton')?.focus({preventScroll:true});
  }
  return <>
    <div className="directoryBanner" data-reveal="">
      <div className="directoryMast">
        <h1 id="seller-index" tabIndex={-1}>
          <span className="directoryArt">{services?<Sketchbook/>:<Trolley/>}<Icon name="spark"/><Icon name="spark"/></span>
          {services?'Services':'Shopping'}
        </h1>
        {!empty && <button type="button" onClick={listBusiness}><Icon name="plus"/>{services?'Offer a service':'List a business'}</button>}
      </div>
      {!empty && <div className="directoryTools" role="search" aria-label={services?'Services':'Shopping'}>
        <Search services={services} search={search} changeSearch={changeSearch}/>
        <Refine {...{filters,change,services,categories,catalog,error}} count={chips.length}/>
        <label className="directorySort">
          <Icon name="sort"/>
          <select aria-label="Sort by" value={sort} onChange={e=>change({sort:e.target.value})}>
            {Object.entries(sorts).map(([value,text])=><option key={value} value={value}>{text}</option>)}
          </select>
          <Icon name="chevron"/>
        </label>
      </div>}
    </div>
    {chips.length>0 && !empty && <div className="chosenFacets" role="group" aria-label="Active filters">
      {chips.map(([key,label])=><button type="button" key={key} aria-label={'Remove '+label+' filter'}
        onClick={()=>remove({[key]:defaults[key]})}>{label}<Icon name="close"/></button>)}
      {chips.length>1 && <button type="button" onClick={()=>remove(unfiltered)}>Clear filters</button>}
    </div>}
  </>;
}

function Sketch({index}){
  // Small cut-paper illustrations for the listing idea cards.
  return <svg aria-hidden="true" className="ideaSketch" viewBox="0 0 188 148" fill="none"
    stroke="#144c72" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13 97q10 0 12-14 2 14 12 14-10 2-12 14-2-12-12-14ZM139 20q12 0 13-13 2 13 13 13-11 2-13 13-1-11-13-13Z" fill="white" strokeWidth="2.5"/>
    {index===0?<g transform="rotate(-11 90 80)">
      <rect x="47" y="22" width="101" height="107" rx="6" fill="#fff"/>
      <path d="M56 32h83v70H56z" fill="#a9dafa"/>
      <circle cx="77" cy="52" r="10" fill="white"/>
      <path d="m56 91 25-20 13 9 24-22 21 23v21H56Z" fill="#5fa9d7"/>
      <path d="M84 116h28"/>
    </g>:index===1?<g transform="rotate(9 94 75)">
      <path d="M31 44q30-19 63 1 30-20 63-1v80q-32-13-63 0-29-13-63 0Z" fill="#5fa9d7"/>
      <path d="M38 33q25-14 56 4 29-18 56-4v77q-26-11-56 7-31-18-56-7Z" fill="white"/>
      <path d="M94 37v80M51 53q13-6 29 2m-29 16q13-6 29 2m-29 16q13-6 22-1m35-35q11-6 27-3m-27 21q11-6 27-3m-14 16v29l7-6 7 5V84" fill="#97d2f3"/>
    </g>:<g transform="rotate(8 90 77)">
      <path d="M54 32h66l19 20v76H54z" fill="white"/><path d="M120 32v20h19M66 51h24M66 65h36M66 78h13"/>
      <path d="m80 112 6-27 60-61q8-8 16 0t0 16l-60 62Z" fill="#8fd1f5"/>
      <path d="m86 85 16 17m31-63 16 16M87 88l-7 24 21-10Z" fill="white"/>
    </g>}
    <path d="m157 90 12 2m-12 8 9 7M33 28l-9-9m4 19-12-4"/>
  </svg>;
}

const serviceIdeas=[
  ['Photos','Graduation portraits','Mention your location, session length and how many edited photos you’ll send.'],
  ['Tutoring','Exam prep sessions','Share the module, your available days and whether you teach online or on campus.'],
  ['Design','Posters for student events','Describe the file formats, turnaround time and how many revisions you offer.'],
];
const shopIdeas=[
  ['Art','Mini prints','Share the print size, paper type and where students can collect their order.'],
  ['Fashion','Pre-loved clothing','Include measurements, condition and photos of each piece.'],
  ['Food','Weekend bake boxes','Include the flavours, allergens, order deadline and pickup spot.'],
];

export function FirstListing({services,listBusiness}){
  const [index,setIndex]=useState(0);
  const ideas=services?serviceIdeas:shopIdeas;
  return <section className="firstListing">
    <div>
      <small>{services?'No services listed yet':'No shops listed yet'}</small>
      <h2>{services?'Share a skill on campus.':'Open the first campus shop.'}</h2>
      <button className="marketPrimary" onClick={listBusiness}>{services?'Offer a service':'List a business'} <Icon/></button>
    </div>
    <div className="ideaCard">
      <h3>Listing ideas</h3>
      <div role="group" aria-label="Listing ideas">
        {ideas.map(([title],i)=><button key={title} type="button" aria-pressed={index===i} onClick={()=>setIndex(i)}>{title}</button>)}
      </div>
      <div aria-live="polite"><div key={index} className="ideaExample">
        <Sketch index={index}/><h4>{ideas[index][1]}</h4><p>{ideas[index][2]}</p>
      </div></div>
    </div>
  </section>;
}
