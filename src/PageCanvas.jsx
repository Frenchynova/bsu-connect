import React,{useEffect,useId,useRef,useState} from 'react';
import {api} from './ui';

const imageTypes=['image/jpeg','image/png','image/webp'];
const mebibyte=1024*1024;
const limit=6;
const presets={spark:'Spark',star:'Star',heart:'Heart',burst:'Burst'};
const isCustomized=canvas=>Boolean(canvas?.color || canvas?.backgroundUrl || canvas?.stickers.length);
const percentage=(value,min=0,max=100)=>Math.round(Math.min(max,Math.max(min,value))*100)/100;

function readImage(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Choose the image again.'));
    reader.readAsDataURL(file);
  });
}

function stickerId(){
  return 's-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),byte=>byte.toString(16).padStart(2,'0')).join('');
}

function Artwork({sticker}){
  if(sticker.preset==='image')return <img src={sticker.image || sticker.imageUrl} alt="" draggable="false"/>;
  return <span className="canvasStickerShape" data-preset={sticker.preset}>{sticker.preset==='heart'?'♥︎':sticker.preset==='spark'?'✦':null}</span>;
}

function CanvasSurface({canvas,edit,selected,onSelect,onMove,help,disabled}){
  const stage=useRef(null);
  const gesture=useRef(null);
  const placement=useRef(null);
  const background=canvas.background===undefined?canvas.backgroundUrl:canvas.background;

  function begin(event,sticker){
    if(!event.isPrimary || event.button!==0 || !stage.current)return;
    const frame=stage.current.getBoundingClientRect();
    if(!frame.width || !frame.height)return;
    gesture.current={id:sticker.id,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,x:sticker.x,y:sticker.y,width:frame.width,height:frame.height};
    onSelect(sticker.id);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event){
    const dragState=gesture.current;
    if(!dragState || dragState.pointer!==event.pointerId)return;
    onMove(dragState.id,{
      x:percentage(dragState.x+100*(event.clientX-dragState.startX)/dragState.width),
      y:percentage(dragState.y+100*(event.clientY-dragState.startY)/dragState.height),
    });
  }

  function moveByKey(event,sticker){
    const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const direction=arrows[event.key];
    if(!direction)return;
    event.preventDefault();
    const step=event.shiftKey?10:2;
    onMove(sticker.id,{x:percentage(sticker.x+direction[0]*step),y:percentage(sticker.y+direction[1]*step)});
  }

  return <div ref={stage} className="canvasSurface" data-editing={edit||undefined} data-placing={Boolean(edit && selected && !disabled)||undefined}
    style={{backgroundColor:canvas.color||undefined}} aria-hidden={edit?undefined:true}
    onPointerDown={event=>{
      if(!edit || !selected || disabled || !event.isPrimary || event.button!==0 || event.target!==event.currentTarget)return;
      placement.current={pointer:event.pointerId,x:event.clientX,y:event.clientY};
    }} onPointerCancel={()=>{placement.current=null;}}
    onPointerUp={event=>{
      const start=placement.current;
      placement.current=null;
      if(!start || disabled || start.pointer!==event.pointerId || Math.hypot(event.clientX-start.x,event.clientY-start.y)>8)return;
      const frame=event.currentTarget.getBoundingClientRect();
      if(frame.width && frame.height)onMove(selected,{
        x:percentage(100*(event.clientX-frame.left)/frame.width),
        y:percentage(100*(event.clientY-frame.top)/frame.height),
      });
    }}>
    {background && <img className="canvasBackdrop" src={background} alt="" draggable="false"/>}
    {canvas.stickers.map((sticker,index)=>{
      const style={left:sticker.x+'%',top:sticker.y+'%',width:sticker.size+'%'};
      if(!edit)return <span className="canvasSticker" style={style} key={sticker.id}><Artwork sticker={sticker}/></span>;
      const label=(presets[sticker.preset] || 'Image')+' sticker '+(index+1);
      return <button className="canvasSticker" type="button" key={sticker.id} style={style}
        aria-label={label} aria-describedby={help} aria-pressed={selected===sticker.id} disabled={disabled}
        onPointerDown={event=>begin(event,sticker)} onPointerMove={drag}
        onPointerUp={()=>{gesture.current=null;}} onPointerCancel={()=>{gesture.current=null;}}
        onLostPointerCapture={()=>{gesture.current=null;}}
        onKeyDown={event=>moveByKey(event,sticker)} onFocus={()=>onSelect(sticker.id)}
        onClick={()=>onSelect(sticker.id)}>
        <Artwork sticker={sticker}/>
      </button>;
    })}
  </div>;
}

function Upload({label,onChange,disabled}){
  return <label className="canvasUpload"><span>{label}</span>
    <input type="file" accept={imageTypes.join(',')} disabled={disabled} onChange={event=>{
      const file=event.target.files?.[0];
      event.target.value='';
      if(file)onChange(file);
    }}/>
  </label>;
}

export default function PageCanvas({kind,id,editable=false}){
  const [canvas,setCanvas]=useState(null);
  const [draft,setDraft]=useState(null);
  const [selected,setSelected]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [busy,setBusy]=useState(false);
  const [reading,setReading]=useState(false);
  const heading=useRef(null);
  const trigger=useRef(null);
  const labelId=useId();
  const helpId=useId();
  const url='canvas/'+kind+'/'+encodeURIComponent(id);

  useEffect(()=>{
    let active=true;
    setCanvas(null);
    setDraft(null);
    setError('');
    setNotice('');
    api(url).then(result=>{if(active)setCanvas(result);})
      .catch(error=>{if(active)setError(error.message);});
    return ()=>{active=false;};
  },[url,attempt]);

  function start(){
    setNotice('');
    setError('');
    setSelected('');
    setDraft(canvas);
    requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  }
  function close(){
    setDraft(null);
    setError('');
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  function updateSticker(sticker,change){
    setDraft(current=>({...current,stickers:current.stickers.map(item=>item.id===sticker?{...item,...change}:item)}));
  }
  function addSticker(preset,image){
    if(draft.stickers.length>=limit)return;
    const id=stickerId();
    const offset=draft.stickers.length*4;
    setDraft(current=>({...current,stickers:[...current.stickers,{id,preset,image,x:42+offset,y:39+offset,size:16}]}));
    setSelected(id);
  }
  async function chooseImage(file,background){
    const max=background?2:1;
    if(!imageTypes.includes(file.type) || file.size>max*mebibyte){
      setError('Choose a JPG, PNG, or WebP image up to '+max+' MB.');
      return;
    }
    setError('');
    setReading(true);
    try{
      const image=await readImage(file);
      if(background)setDraft(current=>({...current,background:image}));
      else addSticker('image',image);
    }catch(error){setError(error.message);}
    finally{setReading(false);}
  }
  async function save(event){
    event.preventDefault();
    if(busy || reading)return;
    setBusy(true);
    setError('');
    const {revision,color,background,stickers}=draft;
    try{
      const next=await api(url,{revision,color,background,stickers:stickers.map(({id,preset,image,x,y,size})=>({id,preset,image,x,y,size}))});
      setCanvas(next);
      setNotice('Canvas saved.');
      close();
    }catch(error){setError(error.message);}
    finally{setBusy(false);}
  }

  if(!editable && !isCustomized(canvas))return null;
  if(!canvas && !error)return null;
  const current=draft || canvas;
  const sticker=draft?.stickers.find(item=>item.id===selected);
  const blocked=busy || reading;
  return <section className="pageCanvas" aria-labelledby={labelId}>
    <div className="canvasHeading">
      <h2 ref={heading} id={labelId} tabIndex={-1}>Canvas</h2>
      {editable && canvas && !draft && <button ref={trigger} className="plain" type="button" onClick={start}>
        {isCustomized(canvas)?'Edit canvas':'Design canvas'}
      </button>}
    </div>
    {current && (draft || isCustomized(canvas)) && <CanvasSurface canvas={current} edit={Boolean(draft)} selected={selected}
      onSelect={setSelected} onMove={updateSticker} help={helpId} disabled={blocked}/>}
    {draft && <form className="canvasEditor" onSubmit={save}>
      {draft.stickers.length>0 && <p id={helpId} className="canvasHint">Move the selected sticker by dragging, tapping the canvas or using arrow keys.</p>}
      <fieldset disabled={blocked}>
        <div className="canvasToolGrid">
          <div className="canvasToolSet" role="group" aria-label="Canvas background">
            <label className="canvasColor">Background <input type="color" value={draft.color || '#F6F0E6'}
              onChange={event=>setDraft({...draft,color:event.target.value})}/></label>
            <Upload label="Upload background" onChange={file=>chooseImage(file,true)}/>
            {(draft.color || draft.background || (draft.background===undefined && draft.backgroundUrl)) && <button type="button" className="back"
              onClick={()=>setDraft({...draft,color:null,background:null})}>Reset background</button>}
          </div>
          <div className="canvasToolSet" role="group" aria-label="Canvas stickers">
            <select aria-label="Add a sticker" value="" disabled={draft.stickers.length>=limit}
              onChange={event=>addSticker(event.target.value)}>
              <option value="">Add a sticker</option>
              {Object.entries(presets).map(([id,label])=><option value={id} key={id}>{label}</option>)}
            </select>
            <Upload label="Upload sticker" onChange={file=>chooseImage(file,false)} disabled={draft.stickers.length>=limit}/>
            {draft.stickers.length>=limit && <small>6 stickers maximum.</small>}
          </div>
        </div>
        {sticker && <div className="canvasSelection">
          <label>Sticker size <input type="range" min="6" max="40" value={sticker.size}
            onChange={event=>updateSticker(sticker.id,{size:Number(event.target.value)})}/></label>
          <button type="button" className="back" onClick={()=>{
            setDraft({...draft,stickers:draft.stickers.filter(item=>item.id!==selected)});
            setSelected('');
          }}>Remove sticker</button>
        </div>}
        <div className="canvasActions">
          <button type="submit">{busy?'Saving…':'Save canvas'}</button>
          <button type="button" className="plain" onClick={close}>Cancel</button>
        </div>
      </fieldset>
    </form>}
    {error && <div role="alert"><p>{error}</p>{!canvas && <button type="button" className="plain" onClick={()=>setAttempt(attempt+1)}>Retry</button>}</div>}
    {notice && <p className="canvasNotice" role="status">{notice}</p>}
  </section>;
}
