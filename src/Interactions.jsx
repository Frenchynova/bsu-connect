import React, { useEffect, useRef, useState } from 'react';

const stories = {
  market: [
    ['studio.webp', 'Inside the studio', 'Two student printmakers inspecting their work'],
    ['print-room.webp', 'On the workbench', 'A printed zine, bakery goods and a stitched denim patch'],
  ],
  outings: [
    ['outing.webp', 'Around town', 'Friends walking together on a city street'],
    ['market.jpg', 'Sketch walk', 'A sketchbook and printed outing tickets on a table'],
  ],
};

function SceneFilm({market}) {
  const player = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const film = player.current;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (!motion.matches && !navigator.connection?.saveData) film.play().catch(()=>{});
    function respectMotion() { if (motion.matches) film.pause(); }
    motion.addEventListener('change', respectMotion);
    return () => motion.removeEventListener('change', respectMotion);
  }, []);
  return <>
    <video className="pressFilm" ref={player} muted loop playsInline preload="none"
      aria-hidden="true" poster={market?'/images/studio.webp':'/images/outing.webp'} src={market?'/images/market-contact-sheet.webm':'/images/outing-contact-sheet.webm'}
      onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setFailed(true)}/>
    {!failed && <button className="filmSwitch" type="button" onClick={()=>{
      if(playing) player.current.pause();
      else player.current.play().catch(()=>setPlaying(false));
    }}>{playing ? 'Pause film' : 'Play film'}</button>}
  </>;
}

export function SceneHero({ area, children }) {
  const frames = stories[area];
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(null);
  const gesture = useRef(null);
  const progress = drag ?? index;

  function choose(next) {
    gesture.current = null;
    setDrag(null);
    setIndex(next);
  }
  function step(direction) {
    choose((index + direction + frames.length) % frames.length);
  }
  function begin(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const glass = event.currentTarget;
    // Read the visible edge so grabbing a moving frame never jumps.
    const inset = getComputedStyle(glass.lastElementChild).clipPath;
    const edges = inset.match(/^inset\(([^)]*)\)/)?.[1].split(/\s+/);
    const edge = edges?.[3] ?? edges?.[1] ?? edges?.[0];
    const position = edge?.endsWith('%') ? 1 - parseFloat(edge) / 100 : index;
    gesture.current = {x:event.clientX, position, width:glass.clientWidth};
    glass.setPointerCapture(event.pointerId);
    setDrag(position);
  }
  function positionAt(x) {
    const start = gesture.current;
    return Math.max(0, Math.min(1, start.position + (start.x - x) / start.width));
  }
  function finish(event) {
    if (!event.isPrimary || !gesture.current) return;
    const distance = event.clientX - gesture.current.x;
    const next = Math.abs(distance) > 35 ? Number(distance < 0) : Math.round(positionAt(event.clientX));
    choose(next);
  }
  const caption = frames[index][1];
  const market = area === 'market';
  const title = market ? ['Campus', 'market.'] : ['Group', 'outings.'];
  const description = market ? 'Discover the things Bath Spa RAK students make, sell and share.' : 'Pick a place, make a plan and see which friends are coming.';
  return <section className="hero sceneHero" data-scene={index} data-area={area}>
    <div className="sceneCopy"><h1>{title[0]}<br/><em>{title[1]}</em></h1><p>{description}</p><div className="heroActions">{children}<a href={market?'#seller-index':'#my-groups'}>{market?'Browse shops':'View groups'} ↓</a></div></div>
    <div className="archWindow photoWindow">
    <div className="sceneOrbit" aria-hidden="true"><i/></div>
    <div className="windowGlass" data-dragging={drag !== null}
      style={{'--edge': (100 * (1 - progress)) + '%'}}
      onPointerDown={begin} onPointerMove={e => {if(e.isPrimary && gesture.current) setDrag(positionAt(e.clientX));}}
      onPointerUp={finish} onPointerCancel={()=>choose(index)} onLostPointerCapture={()=>{if(gesture.current) choose(index);}}>
      {frames.map(([image, , alt], frame)=><img key={image} src={'/images/'+image} alt={alt}
        aria-hidden={frame !== index} draggable="false"/>)}
    </div>
    <div className="sceneDetail" aria-hidden="true"><img key={index} src={'/images/'+frames[index][0]} alt=""/></div>
    <div className="filmControl"><span className="sceneCounter" aria-hidden="true">0{index+1} / 02</span><span aria-live="polite"><b key={index}>{caption}</b></span>
      <button type="button" aria-label="Previous photo" onClick={()=>step(-1)}>←</button>
      <button type="button" aria-label="Next photo" onClick={()=>step(1)}>→</button>
    </div>
  </div><SceneFilm market={market}/></section>;
}

export function ProductPhoto({product}) {
  const dialog = useRef(null);
  const url = '/api/products/' + product._id + '/image';
  return <>
    <button className="inspectPhoto" aria-label={'Enlarge photo of '+product.name} onClick={()=>dialog.current.showModal()}>
      <img className="productPhoto" src={url} alt={product.alt}/><span aria-hidden="true">⤢</span>
    </button>
    <dialog ref={dialog} className="photoDialog" aria-label={product.name} onClick={event=>{if(event.target===dialog.current)dialog.current.close();}}>
      <div><img src={url} alt={product.alt}/><div className="dialogBar"><strong>{product.name}</strong>
        <button type="button" onClick={()=>dialog.current.close()}>Close</button></div></div>
    </dialog>
  </>;
}

export function SearchBox({value,onChange}) {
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
    placeholder="Search shops or products" value={value} onChange={e=>onChange(e.target.value)}/>
    {value ? <button className="clearSearch" type="button" aria-label="Clear search" onClick={()=>{onChange('');input.current.focus();}}>Clear</button> : <kbd aria-hidden="true">/</kbd>}</div>;
}
