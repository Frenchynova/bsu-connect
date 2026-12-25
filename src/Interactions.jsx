import {displayText} from './displayText';
import Icon from './Icon';
import React, { useRef } from 'react';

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
