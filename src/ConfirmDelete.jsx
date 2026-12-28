import React,{useId,useRef,useState} from 'react';

const consequences={
  product:'The photo, listing and saved copies will be removed. To hide it temporarily, choose Archived in Edit product.',
  business:'Open orders will be cancelled. All products, photos, saved listings and the shop canvas will be removed.',
  group:'Everyone will lose access to this group, its plans, polls and invites.',
};

export default function ConfirmDelete({kind,name,remove,disabled}){
  const dialog=useRef(null),cancel=useRef(null),trigger=useRef(null);
  const id=useId();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [checked,setChecked]=useState(false);
  function open(){
    setChecked(false);
    setError('');
    dialog.current.showModal();
    cancel.current.focus();
  }
  async function confirm(){
    if(busy || (kind!=='product' && !checked))return;
    setBusy(true);
    setError('');
    try{
      await remove();
      dialog.current?.close();
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <>
    <button ref={trigger} type="button" className="removeTrigger" aria-haspopup="dialog" disabled={disabled}
      onClick={open}>Delete {kind}</button>
    <dialog className="removeDialog" ref={dialog} aria-labelledby={id} aria-describedby={id+'-impact'}
      onCancel={event=>{if(busy)event.preventDefault();}} onClose={()=>trigger.current?.focus({preventScroll:true})}>
      <h2 id={id}>Delete {kind}?</h2>
      <p id={id+'-impact'}><strong>{name}</strong>{consequences[kind]}</p>
      {kind!=='product' && <label><input type="checkbox" required checked={checked} disabled={busy}
        onChange={event=>setChecked(event.target.checked)}/><span className="fieldCaption">I understand this is permanent.</span></label>}
      {error && <p role="alert">{error}</p>}
      <div>
        <button ref={cancel} type="button" disabled={busy} onClick={()=>dialog.current.close()}>Cancel</button>
        <button type="button" disabled={busy || (kind!=='product' && !checked)}
          onClick={confirm}>{busy?'Deleting…':'Delete '+kind}</button>
      </div>
    </dialog>
  </>;
}
