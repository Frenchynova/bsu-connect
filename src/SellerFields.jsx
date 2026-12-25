import React,{useId,useRef,useState} from 'react';
import {Field,Form} from './ui';
import {displayText} from './displayText';
import Icon from './Icon';

const covers=[['art.jpg','Art studio'],['food.jpg','Bakery'],['fashion.jpg','Textiles'],['studio.webp','Workshop']];
const imagePath=id=>'/api/products/'+encodeURIComponent(id)+'/image';

// Form restores the native fields on mount. Restore dependent previews at the same time.
function draft(key){
  try{return JSON.parse(sessionStorage.getItem('draft:'+key)) || {};}
  catch{return {};}
}

export function BusinessForm({shop,categories,save,cancel,user,services}){
  const draftKey='business:'+user+':'+(shop?.id || 'new');
  const photos=shop?.products.filter(p=>p.hasPhoto && p.availability!=='Archived' && !p.moderated) || [];
  const [cover,setCover]=useState(()=>draft(draftKey).cover ?? (shop?.coverProduct?'product:'+shop.coverProduct:shop?.cover || ''));
  const selected=photos.find(p=>cover==='product:'+p._id);
  const latest=photos.find(p=>p._id===shop?.latestPhoto) || photos[0];
  const preset=covers.find(([file])=>file===cover);
  const preview=selected?imagePath(selected._id):preset?'/images/'+preset[0]:!cover && latest?imagePath(latest._id):'';
  const unavailable=cover && !selected && !preset;
  const storyHelp=useId();
  return <Form draftKey={draftKey} title={shop?'Edit business':'List your business'} submit={shop?'Save changes':'Publish business'}
    cancel={cancel} onSave={fields=>{
      if(unavailable)throw Error('Choose a new shop cover. The previous photo is unavailable.');
      if(fields.feature && !fields.story.trim())throw Error('Write a story or turn off publishing.');
      return save(fields);
    }}>
    <Field label="Business name" name="name" maxLength={70} defaultValue={shop?.name}/>
    <label>Category<select name="category" defaultValue={shop?.category || (services?'Services':undefined)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Products or services<textarea required name="description" maxLength={240} defaultValue={shop?.description}/></label>
    <Field label="Public contact link (optional)" name="contact" type="url" required={false} placeholder="https://…" maxLength={500} defaultValue={shop?.contact || ''}/>
    <div className="editorCover">
      {preview && <img src={preview} alt="Shop cover preview"/>}
      <label>Shop cover<select name="cover" value={cover} onChange={e=>setCover(e.target.value)}>
        {unavailable && <option value={cover} disabled>Choose another photo</option>}
        <option value="">Latest product photo</option>
        {photos.map(p=><option key={p._id} value={'product:'+p._id}>Feature {displayText(p.name)}</option>)}
        {covers.map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label>
      {photos.length>0 && <small>Featuring a product pins it first in your shop.</small>}
    </div>
    <label>Your story (optional)<textarea name="story" maxLength={240} defaultValue={shop?.story} placeholder="How did your business start?"/></label>
    <label className="publishStory"><input type="checkbox" name="feature" defaultChecked={!!shop?.story} aria-describedby={storyHelp}/>Publish on my shop and in the spotlight</label>
    <small id={storyHelp}>Only published stories are saved. Uncheck to remove your story when you save.</small>
  </Form>;
}

export function ProductForm({item,save,cancel,shopId,user,service}){
  const draftKey='product:'+user+':'+shopId+':'+(item?._id || 'new');
  const [kind,setKind]=useState(()=>draft(draftKey).kind || item?.kind || (item && !item.currency?'Legacy':'Fixed'));
  const [photo,setPhoto]=useState('');
  const [removed,setRemoved]=useState(false);
  const [error,setError]=useState('');
  const [reading,setReading]=useState(false);
  const revision=useRef(0),fileInput=useRef(null);
  const photoId=useId();
  const image=photo || (item?.hasPhoto && !removed?imagePath(item._id):'');
  const type=service?'Service':'Product';
  function choose(event){
    const file=event.target.files[0];
    if(!file)return;
    const current=++revision.current;
    setReading(false);
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>3*1024*1024){
      event.target.value='';
      setError('Choose a JPEG, PNG or WebP image up to 3 MB.');
      return;
    }
    setError('');setReading(true);
    const reader=new FileReader();
    reader.onloadend=()=>{
      if(current!==revision.current)return;
      setReading(false);
      if(reader.error || !reader.result)setError('Photo could not be read.');
      else {setPhoto(reader.result);setRemoved(false);}
    };
    reader.readAsDataURL(file);
  }
  function clearSelection(){
    revision.current++;
    fileInput.current.value='';
    setError('');setReading(false);setPhoto('');
    fileInput.current.focus();
  }
  return <Form draftKey={draftKey} title={service?(item?'Edit service':'Add a service'):item?'Edit product':'Add a product'}
    submit={'Save '+type.toLowerCase()} cancel={cancel} onSave={fields=>{
      if(error || reading)throw Error(error || 'Please wait for the photo.');
      return save({...fields,revision:item?.revision ?? 0,photo:removed?null:photo});
    }}>
    <Field label={type+' name'} name="name" maxLength={70} defaultValue={item?.name}/>
    <label>Availability<select name="availability" defaultValue={item?.availability || 'Available'}>
      <option>Available</option><option>Sold out</option><option>Archived</option>
    </select></label>
    <small>Archive to hide this listing. Choose Available to list it again.</small>
    <div className="editorPrice">
      <label>Pricing<select name={kind==='Legacy'?undefined:'kind'} value={kind} onChange={e=>setKind(e.target.value)}>
        {kind==='Legacy' && <option>Legacy</option>}<option>Fixed</option><option>From</option><option>Free</option>
      </select></label>
      {kind==='Legacy'?<Field label="Price" name="price" maxLength={30} defaultValue={item.price}/>:
        <label hidden={kind==='Free'}>Price (AED)<input name="amount" inputMode="decimal" type="number" step=".01" min="0" max="1000000"
          placeholder="0.00" disabled={kind==='Free'} required={kind!=='Free'} defaultValue={item?.amount}/></label>}
    </div>
    <label>Description<textarea required name="description" maxLength={240} defaultValue={item?.description}/></label>
    <div className="editorPhoto">
      <label htmlFor={photoId}>{type} photo (optional, up to 3 MB)</label>
      <div className="editorImageRow">
        {image && <img className="preview" src={image} alt="Selected product preview"/>}
        <div>
          <div className="editorFile">
            <span aria-hidden="true"><Icon name="plus"/>{image?'Change photo':'Choose photo'}</span>
            <input id={photoId} ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose}/>
          </div>
          {error?<button type="button" className="back" onClick={()=>setError('')}>Dismiss error</button>:
            photo || reading?<button type="button" className="back" onClick={clearSelection}>{item?.hasPhoto?'Undo replacement':'Remove photo'}</button>:
            item?.hasPhoto && <button type="button" className="back" onClick={()=>setRemoved(!removed)}>{removed?'Undo photo removal':'Remove photo'}</button>}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {reading && <small role="status">Reading photo…</small>}
      {removed && <small role="status">Saving removes this photo from the listing and shop cover.</small>}
      {image && <Field label="Photo description" name="alt" defaultValue={item?.alt} maxLength={180} placeholder="What does the photo show?"/>}
    </div>
    <Field label={service?'Next available date (optional)':'Next pickup date (optional)'} type="date" name="pickupDate" required={false} defaultValue={item?.pickupDate}/>
    <Field label={service?'Location or turnaround (optional)':'Pickup or turnaround (optional)'} name="pickup" required={false} maxLength={200} defaultValue={item?.pickup}/>
  </Form>;
}
