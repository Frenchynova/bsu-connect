import {displayText} from './displayText';
import Icon from './Icon';
import React,{useEffect,useId,useReducer,useRef,useState} from 'react';
import {api} from './ui';

const imageTypes=['image/jpeg','image/png','image/webp'];
const mebibyte=1024*1024;
const limit=6;
const presets={spark:'Spark',star:'Star',heart:'Heart',burst:'Burst',title:'Name tag'};
const templates={
  plain:{name:'Blank',font:'default',color:null,art:[]},
  press:{name:'Newsprint',font:'serif',color:'#e1ddcf',art:[['star',70,43,20,18],['title',48,50,38,-7]]},
  studio:{name:'Postcard',font:'sans',color:'#a51e17',art:[['heart',28,43,17,-20],['title',53,56,33,9]]},
  night:{name:'Midnight',font:'mono',color:'#1e222a',art:[['spark',64,38,17,10],['title',44,56,35,-4]]},
};
const hasArt=canvas=>Boolean(canvas?.color || (canvas?.background===undefined?canvas?.backgroundUrl:canvas.background) || canvas?.stickers.length);
const isCustomized=canvas=>hasArt(canvas) || (canvas?.font && canvas.font!=='default') || (canvas?.theme && canvas.theme!=='plain');
const percentage=(value,min=0,max=100)=>Math.round(Math.min(max,Math.max(min,value))*100)/100;

const shopFonts={default:'Modak',young:'Young Serif',sans:'Bricolage'};
const previousFonts={serif:'Gloock',mono:'Mono'};

function ShopFonts({title,font='default',savedFont,choose}){
  // Keep the old face available when a seller reopens an earlier design.
  const fonts={...shopFonts};
  if(previousFonts[savedFont])fonts[savedFont]=previousFonts[savedFont];
  return <div className="shopTypes" role="group" aria-label="Heading font">
    <span>Heading font</span>
    <span className="shopTypeSample" aria-hidden="true">{displayText(title)}</span>
    <div className="shopTypeList">
      {Object.entries(fonts).map(([key,name])=><button key={key} type="button" data-type={key}
        aria-pressed={font===key} onClick={()=>{if(key!==font)choose(key);}}>
        <span aria-hidden="true">Aa</span>{name}
      </button>)}
    </div>
  </div>;
}

// Undo should reverse the entire drag in one step, even after many pointer moves.
function history(state,action){
  const {past,draft,future}=state;
  switch(action.type){
    case 'open':return {past:[],draft:action.canvas,future:[]};
    case 'undo':return {past:past.slice(0,-1),draft:past.at(-1),future:[draft,...future]};
    case 'redo':return {past:[...past,draft],draft:future[0],future:future.slice(1)};
    case 'edit':return {
      past:action.batch && state.batch===action.batch?past:[...past.slice(-19),draft],
      draft:action.update(draft),future:[],batch:action.batch,
    };
  }
}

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

function Artwork({sticker,title}){
  if(sticker.preset==='image')return <img src={sticker.image || sticker.imageUrl} alt="" draggable="false"/>;
  if(sticker.preset==='title')return <span className="canvasNameTag" style={{fontSize:Math.min(22,145/Math.max(1,title?.length || 0))+'cqw'}}>{displayText(title)}</span>;
  return <span className="canvasStickerShape" data-preset={sticker.preset}>{['heart','spark'].includes(sticker.preset)?<Icon name={sticker.preset}/>:null}</span>;
}

function CanvasSurface({canvas,edit,selected,onSelect,onMove,help,disabled,title}){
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

  // After selecting a sticker, a student can tap its destination instead of dragging it (W3C, 2026).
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
      const style={left:sticker.x+'%',top:sticker.y+'%',width:sticker.size+'%',transform:'translate(-50%,-50%) rotate('+(sticker.angle||0)+'deg)'};
      if(!edit)return <span className="canvasSticker" style={style} key={sticker.id}><Artwork sticker={sticker} title={title}/></span>;
      const label=(presets[sticker.preset] || 'Image')+' sticker '+(index+1);
      return <button className="canvasSticker" type="button" key={sticker.id} style={style}
        aria-label={label} aria-describedby={help} aria-pressed={selected===sticker.id} disabled={disabled}
        onPointerDown={event=>begin(event,sticker)} onPointerMove={drag}
        onPointerUp={()=>{gesture.current=null;}} onPointerCancel={()=>{gesture.current=null;}}
        onLostPointerCapture={()=>{gesture.current=null;}}
        onKeyDown={event=>moveByKey(event,sticker)} onFocus={()=>onSelect(sticker.id)}
        onClick={()=>onSelect(sticker.id)}>
        <Artwork sticker={sticker} title={title}/>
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

function ShopModePicker({choose,skip}){
  const dialog=useRef(null);
  const label=useId();
  useEffect(()=>{
    const node=dialog.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog className="canvasPicker" ref={dialog} aria-labelledby={label}
    onCancel={event=>{event.preventDefault();skip();}}>
    <h2 id={label}>Style your shop</h2>
    <p>You can switch modes anytime.</p>
    <button type="button" onClick={()=>choose('simple')}>
      <Icon name="spark"/><span><strong>Simple</strong>Pick a template, font and background.</span><Icon name="right"/>
    </button>
    <button type="button" onClick={()=>choose('advanced')}>
      <Icon name="settings"/><span><strong>Advanced</strong>Arrange stickers, layers and page sections too.</span><Icon name="right"/>
    </button>
    <button className="back" type="button" onClick={skip}>Skip for now</button>
  </dialog>;
}

export default function PageCanvas({kind,id,editable=false,title='Konnekt',children}){
  const [canvas,setCanvas]=useState(null);
  const [{draft,past,future},dispatch]=useReducer(history,{draft:null,past:[],future:[]});
  const [preview,setPreview]=useState(false);
  const [mode,setMode]=useState('advanced');
  const [choosing,setChoosing]=useState(false);
  const advanced=mode==='advanced';
  const batch=useRef(0);
  const panel=useRef(null);
  const beginGesture=()=>{batch.current++;};
  function edit(update,merge=false){
    dispatch({type:'edit',update,batch:merge?batch.current:0});
  }
  function change(fields,merge=false){edit(current=>({...current,...fields}),merge);}
  function setDraft(canvas){
    dispatch({type:'open',canvas});
    setPreview(false);
  }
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

  useEffect(()=>{
    if(!editable || kind!=='shop' || !canvas)return;
    const route=new URL(location.href);
    if(route.searchParams.get('shop')!==id || route.searchParams.get('customize')!=='choose')return;
    route.searchParams.delete('customize');
    window.history.replaceState(window.history.state,'',route);
    setChoosing(true);
  },[canvas,editable,kind,id]);

  // A saved canvas can reorder a shop or profile. Wait for the actual section order.
  const initialSection=useRef(location.hash.slice(1));
  useEffect(()=>{
    if((!canvas && !error) || !initialSection.current)return;
    const target=document.getElementById(initialSection.current);
    initialSection.current='';
    if(target?.closest('.canvasPage'))target.scrollIntoView({block:'start',behavior:'instant'});
  },[canvas,error,kind]);

  function start(choice){
    setChoosing(false);
    setMode(choice);
    setNotice('');
    setError('');
    setSelected('');
    setDraft(canvas);
    requestAnimationFrame(()=>{
      heading.current?.focus({preventScroll:true});
      panel.current?.scrollIntoView({block:'start'});
    });
  }
  function close(){
    setDraft(null);
    setError('');
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  function updateSticker(sticker,change){
    edit(current=>({...current,stickers:current.stickers.map(item=>item.id===sticker?{...item,...change}:item)}),true);
  }
  function addSticker(preset,image){
    if(draft.stickers.length>=limit)return;
    const id=stickerId();
    const offset=draft.stickers.length*4;
    edit(current=>({...current,stickers:[...current.stickers,{id,preset,image,x:42+offset,y:39+offset,size:preset==='title'?32:16}]}));
    setSelected(id);
  }
  function applyTemplate(theme){
    const {color,font:original,art}=templates[theme];
    const font=kind==='shop'?({press:'young',night:'sans'}[theme] || original):original;
    const keep=draft.stickers.filter(item=>!item.id.startsWith('template-'));
    const pieces=art.slice(0,limit-keep.length).map(([preset,x,y,size,angle])=>({id:'template-'+preset,preset,x,y,size,angle}));
    change({theme,color,font,stickers:[...pieces,...keep]});
    setSelected(pieces.at(-1)?.id || '');
  }
  function moveLayer(offset){
    const stickers=[...draft.stickers];
    const index=stickers.findIndex(s=>s.id===selected);
    const [item]=stickers.splice(index,1);
    stickers.splice(index+offset,0,item);
    change({stickers});
  }
  function place(position){
    change({position});
    requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'nearest'}));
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
      if(background)change({background:image});
      else addSticker('image',image);
    }catch(error){setError(error.message);}
    finally{setReading(false);}
  }
  async function save(event){
    event.preventDefault();
    if(busy || reading)return;
    setBusy(true);
    setError('');
    const {revision,color,background,stickers,theme,font,position,detailsFirst}=draft;
    try{
      const next=await api(url,{revision,color,background,theme,font,position,detailsFirst,stickers:stickers.map(({id,preset,image,x,y,size,angle})=>({id,preset,image,x,y,size,angle}))});
      setCanvas(next);
      setNotice('Canvas saved.');
      close();
    }catch(error){setError(error.message);}
    finally{setBusy(false);}
  }

  const current=draft || canvas;
  const sticker=draft?.stickers.find(item=>item.id===selected);
  const layer=draft?.stickers.indexOf(sticker);
  const blocked=busy || reading;
  const [header,...sections]=React.Children.toArray(children);
  const position=current?.position || 'middle';
  const editor=editable && Boolean(canvas || error);
  const showArtwork=(draft && !preview) || hasArt(current);
  const shop=kind==='shop';
  const tint=shop && current?.color;
  const drawing=(editor || showArtwork) && <section key="art" id={shop && editor?'shop-canvas':undefined}
    ref={panel} className={'pageCanvas'+(editor?'':' canvasPublic')}
    onPointerDownCapture={beginGesture} onKeyDownCapture={beginGesture} aria-labelledby={labelId}>
    <div className="canvasHeading">
      <h2 ref={heading} id={labelId} tabIndex={-1} className={editor?'':'srOnly'}>{shop && editor?'Customise shop':'Canvas'}
        {editor && <svg aria-hidden="true" className="canvasFlourish kLoop" viewBox="0 0 115 16" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
          <path d="M3 11Q41 1 96 5Q109 6 88 8L61 12Q79 10 112 11" pathLength="1"/>
        </svg>}
      </h2>
      {editable && canvas && !draft && kind==='shop' && <div className="canvasModes" role="group" aria-label="Design your shop">
        <button ref={mode==='simple'?trigger:null} type="button" onClick={()=>start('simple')}>Simple</button>
        <button ref={advanced?trigger:null} type="button" onClick={()=>start('advanced')}>
          <span className="srOnly">{isCustomized(canvas)?'Edit canvas':'Design canvas'} in </span>Advanced
        </button>
      </div>}
      {editable && canvas && !draft && kind!=='shop' && <button ref={trigger} className="plain" type="button" onClick={()=>start('advanced')}>
        {isCustomized(canvas)?'Edit canvas':'Design canvas'}
      </button>}
      {draft && <div className="canvasTools">
        {!preview && <>
          <button type="button" className="back" disabled={blocked || !past.length} onClick={()=>dispatch({type:'undo'})}>Undo</button>
          <button type="button" className="back" disabled={blocked || !future.length} onClick={()=>dispatch({type:'redo'})}>Redo</button>
        </>}
        <button type="button" className="plain" disabled={blocked} aria-pressed={preview}
          onClick={()=>setPreview(!preview)}>{preview?'Back to editing':'Preview'}</button>
      </div>}
    </div>
    {choosing && editable && canvas && <ShopModePicker choose={start} skip={()=>{
      setChoosing(false);
      requestAnimationFrame(()=>trigger.current?.focus());
    }}/>}
    {kind==='shop' && draft && !preview && <div className="canvasModes" role="group" aria-label="Editing mode">
      <button type="button" aria-pressed={!advanced} disabled={blocked} onClick={()=>setMode('simple')}>Simple</button>
      <button type="button" aria-pressed={advanced} disabled={blocked} onClick={()=>setMode('advanced')}>Advanced</button>
    </div>}
    {showArtwork && <CanvasSurface canvas={current} title={title} edit={Boolean(draft && advanced && !preview)} selected={sticker?.id}
      onSelect={setSelected} onMove={updateSticker} help={helpId} disabled={blocked}/>}
    {draft && <form className="canvasEditor" data-mode={mode} onSubmit={save}>
      <fieldset disabled={blocked}>
        {!preview && <>
        {advanced && draft.stickers.length>0 && <p id={helpId} className="canvasHint">Drag, tap to place or use the arrow keys.</p>}
        {advanced && sticker && <div className="canvasSelection">
          <label>Sticker size <input type="range" min="6" max="40" value={sticker.size}
            onChange={event=>updateSticker(sticker.id,{size:Number(event.target.value)})}/></label>
          <label>Rotate <input type="range" min="-180" max="180" value={sticker.angle||0}
            onChange={event=>updateSticker(sticker.id,{angle:Number(event.target.value)})}/></label>
          <div className="canvasTools">
            <button type="button" className="back" disabled={!layer} onClick={()=>moveLayer(-1)}>Backward</button>
            <button type="button" className="back" disabled={layer===draft.stickers.length-1} onClick={()=>moveLayer(1)}>Forward</button>
            <button type="button" className="back" onClick={()=>{
              change({stickers:draft.stickers.filter(item=>item.id!==selected)});
              setSelected('');
            }}>Remove sticker</button>
          </div>
        </div>}
        <div className="canvasChoices">
          <label>Template<select value={draft.theme || 'plain'} onChange={event=>applyTemplate(event.target.value)}>
            {Object.entries(templates).map(([id,{name}])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          {!shop && <label>Heading font<select value={draft.font || 'default'} onChange={event=>change({font:event.target.value})}>
            <option value="default">Original</option><option value="serif">Gloock</option>
            <option value="sans">Bricolage</option><option value="mono">Mono</option>
          </select></label>}
          {advanced && <label>Show canvas<select value={position} onChange={event=>place(event.target.value)}>
            <option value="top">At the top</option><option value="middle">{draft.detailsFirst?'After details':'After intro'}</option>
            {(sections.length>0 || position==='bottom') && <option value="bottom">At the end</option>}
          </select></label>}
        </div>
        {shop && <ShopFonts title={title} font={draft.font} savedFont={canvas.font} choose={font=>change({font})}/>}
        {advanced && sections.length>0 && <label className="canvasOrder"><input type="checkbox" checked={!!draft.detailsFirst}
          onChange={event=>change({detailsFirst:event.target.checked})}/>
          {kind==='shop'?'Show products before the shop intro':'Show details before the campus pass'}</label>}
        <div className="canvasToolGrid">
          <div className="canvasToolSet" role="group" aria-label="Canvas background">
            <label className="canvasColor" style={{'--swatch':draft.color || '#c0e3f7'}}>{shop?'Shop tint & background':'Background'} <input type="color" value={draft.color || '#c0e3f7'}
              onChange={event=>change({color:event.target.value},true)}/></label>
            <Upload label="Upload background" onChange={file=>chooseImage(file,true)}/>
            {(draft.color || draft.background || (draft.background===undefined && draft.backgroundUrl)) && <button type="button" className="back"
              onClick={()=>change({color:null,background:null})}>Reset background</button>}
          </div>
          {advanced && <div className="canvasToolSet" role="group" aria-label="Canvas stickers">
            <select aria-label="Add a sticker" value="" disabled={draft.stickers.length>=limit}
              onChange={event=>addSticker(event.target.value)}>
              <option value="">Add a sticker</option>
              {Object.entries(presets).map(([id,label])=><option value={id} key={id}>{label}</option>)}
            </select>
            <Upload label="Upload sticker" onChange={file=>chooseImage(file,false)} disabled={draft.stickers.length>=limit}/>
            {draft.stickers.length>=limit && <small>6 stickers maximum.</small>}
          </div>}
        </div>
        </>}
        <div className="canvasActions">
          <button type="submit">{busy?'Saving…':'Save canvas'}</button>
          <button type="button" className="plain" onClick={close}>Cancel</button>
        </div>
      </fieldset>
    </form>}
    {error && <div role="alert"><p>{error}</p>{!canvas && <button type="button" className="plain" onClick={()=>setAttempt(attempt+1)}>Retry</button>}</div>}
    {notice && <p className="canvasNotice" role="status">{notice}</p>}
  </section>;
  // Moving the canvas should leave any unsaved text in the other forms intact.
  const content=[
    <React.Fragment key="intro">{header}</React.Fragment>,
    <React.Fragment key="details">{sections}</React.Fragment>,
  ];
  if(current?.detailsFirst)content.reverse();
  content.splice({top:0,middle:1,bottom:2}[position],0,drawing);
  return <div className="canvasPage" data-theme={current?.theme} data-font={current?.font}
    data-kind={kind} data-tinted={tint?true:undefined} style={tint?{'--shop-tint':tint}:undefined}>{content}</div>;
}
