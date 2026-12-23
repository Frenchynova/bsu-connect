import {displayText} from './displayText';
import Icon from './Icon';
import React, { useEffect, useRef } from 'react';

export function ProductPhoto({product}) {
  const dialog = useRef(null);
  const url = '/api/products/' + product._id + '/image'+(product.revision?'?v='+product.revision:'');
  return <>
    <button className="inspectPhoto" aria-label={'Enlarge photo of '+product.name} onClick={()=>dialog.current.showModal()}>
      <img className="productPhoto" src={url} alt={product.alt}/><span aria-hidden="true"><Icon name="expand"/></span>
    </button>
    <dialog ref={dialog} className="photoDialog" aria-label={product.name} onClick={event=>{if(event.target===dialog.current)dialog.current.close();}}>
      <div><img src={url} alt={product.alt}/><div className="dialogBar"><strong>{displayText(product.name)}</strong>
        <button type="button" onClick={()=>dialog.current.close()}>Close</button></div></div>
    </dialog>
  </>;
}

export function SearchBox({value,onChange,services}) {
  const input=useRef(null);
  useEffect(()=>{
    function shortcut(e){
      if(e.key==='/' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest('input,textarea,select,[contenteditable=true]')){
        e.preventDefault();input.current.focus();
      }
    }
    document.addEventListener('keydown',shortcut);
    return ()=>document.removeEventListener('keydown',shortcut);
  },[]);
  return <div className="searchBox"><input ref={input} type="search" aria-label="Search businesses and products" aria-keyshortcuts="/"
    placeholder={services?'Search services':'Search shops or products'} value={value} onChange={e=>onChange(e.target.value)}/>
    {value ? <button className="clearSearch" type="button" aria-label="Clear search" onClick={()=>{onChange('');input.current.focus();}}>Clear</button> : <kbd aria-hidden="true">/</kbd>}</div>;
}
