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

export function BusinessForm({shop,categories,save,cancel,user,services,admin=false}){
  const draftKey=admin?null:'business:'+user+':'+(shop?.id || 'new');
  const [saved]=useState(()=>draftKey?draft(draftKey):{});
  const [category,setCategory]=useState(shop?.category || (services?'Services':categories[0]));
  const [publishing,setPublishing]=useState(()=>Object.keys(saved).length?saved.feature==='on':!!shop?.story);
  const photos=shop?.products.filter(p=>p.hasPhoto && p.availability!=='Archived' && !p.moderated) || [];
  const [cover,setCover]=useState(()=>saved.cover ?? (shop?.coverProduct?'product:'+shop.coverProduct:shop?.cover || ''));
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
    {admin && <div className="adminEditIntro">
      <Icon name="dashboard"/><div><strong>Admin edit</strong><small>Editing {displayText(shop.name)}. The owner will see your changes and reason.</small></div>
    </div>}
    <small className="requiredHint"><b>*</b> Required fields</small>
    <Field label="Business name" name="name" maxLength={70} defaultValue={shop?.name}/>
    <label><span className="fieldCaption">Category</span>
      <select name="category" required defaultValue={shop?.category || (services?'Services':undefined)} onChange={e=>setCategory(e.target.value)}>
        {categories.map(c=><option key={c}>{c}</option>)}
      </select>
    </label>
    {admin && (category==='Services')!==(shop.category==='Services') &&
      <small className="adminCategoryNotice">Saving moves this business and its listings to {category==='Services'?'Services':'Market'}.</small>}
    <label><span className="fieldCaption">{admin?'Description':'Products or services'}</span>
      <textarea required name="description" maxLength={240} defaultValue={shop?.description}/>
    </label>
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
    {(!admin || shop?.story) && <>
    <label><span className="fieldCaption">{admin?'Spotlight story':'Your story'}{!publishing && ' (optional)'}</span>
      <textarea name="story" required={publishing} maxLength={240} defaultValue={shop?.story} placeholder="How did your business start?"/>
    </label>
    <label className="publishStory"><input type="checkbox" name="feature" checked={publishing}
      onChange={e=>setPublishing(e.target.checked)} aria-describedby={storyHelp}/>{admin?'Keep this story published':'Publish on my shop and in the spotlight'}</label>
    <small id={storyHelp}>{admin?'Unchecking removes the story from the shop and Spotlight. Only the shop team can publish it again.':'Only published stories are saved. Uncheck to remove your story when you save.'}</small>
    </>}
    {admin && <label className="adminEditReason"><span className="fieldCaption">Reason for editing</span>
      <textarea name="reason" maxLength={200} required rows={2} placeholder="Explain the correction to the owner"/>
    </label>}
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
    <small className="requiredHint"><b>*</b> Required fields</small>
    <Field label={type+' name'} name="name" maxLength={70} defaultValue={item?.name}/>
    <label><span className="fieldCaption">Availability</span><select name="availability" required defaultValue={item?.availability || 'Available'}>
      <option>Available</option><option>Sold out</option><option>Archived</option>
    </select></label>
    <small>Archive to hide this listing. Choose Available to list it again.</small>
    <div className="editorPrice">
      <label><span className="fieldCaption">Pricing</span><select required name={kind==='Legacy'?undefined:'kind'} value={kind} onChange={e=>setKind(e.target.value)}>
        {kind==='Legacy' && <option>Legacy</option>}<option>Fixed</option><option>From</option><option>Free</option>
      </select></label>
      {kind==='Legacy'?<Field label="Price" name="price" maxLength={30} defaultValue={item.price}/>:
        <label hidden={kind==='Free'}><span className="fieldCaption">Price (AED)</span><input name="amount" inputMode="decimal" type="number" step=".01" min="0" max="1000000"
          placeholder="0.00" disabled={kind==='Free'} required={kind!=='Free'} defaultValue={item?.amount}/></label>}
    </div>
    <label><span className="fieldCaption">Description</span><textarea required name="description" maxLength={240} defaultValue={item?.description}/></label>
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
