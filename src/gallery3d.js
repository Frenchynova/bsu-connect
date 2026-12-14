import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {scenePalette} from './scenePalette';

// Three freestanding exhibition mounts move together along an elliptical rail.
export function makeGallery(canvas,items,notify,activate){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,3,-3,.1,40);
  const eye=new T.Vector3(),focus=new T.Vector3();
  const pointer=new T.Vector2(),parallax=new T.Vector2();
  const turntableAngle=Math.PI*2;
  const entranceDuration=1.32;
  let elapsed=0,lastFrame=null,motionEnabled=true;
  let zoom=1,pan=0,scroll=0,scrollGoal=0;
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);
  scene.environment=env.texture;scene.environmentIntensity=.48;room.dispose();pmrem.dispose();
  const paint=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const brass=paint('#b79777',.31,.76),surround=paint(scenePalette.espresso,.68),linen=paint(scenePalette.paper,.95),ink=paint(scenePalette.ink,.6);
  const textures=[],mounts=[];
  let alive=true,frame=0,onScreen=true,rotation=0,target=0,index=0,drag=null,hover=-1;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  function allowMotion(){return motionEnabled&&!reduced.matches;}
  function restart(){elapsed=0;lastFrame=null;pointer.set(0,0);wake();}
  reduced.addEventListener('change',wake);
  function wake(){if(alive && onScreen && !frame)frame=requestAnimationFrame(draw);}
  function add(parent,geometry,material,x,y,z){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  function block(parent,w,h,d,material,x,y,z,edge=.018){return add(parent,new RoundedBoxGeometry(w,h,d,2,edge),material,x,y,z);}
  function rod(parent,r,h,material,x,y,z){return add(parent,new T.CylinderGeometry(r,r,h,24),material,x,y,z);}
  function surface(parent,w,h,material,x,y,z){return add(parent,new T.PlaneGeometry(w,h),material,x,y,z);}
  // Fine parallel grain follows the long edge of each foot.
  const grain=document.createElement('canvas');grain.width=512;grain.height=64;const g=grain.getContext('2d');
  g.fillStyle='#a88d78';g.fillRect(0,0,512,64);
  for(let i=0;i<64;i++){g.strokeStyle=i%3?'#52312e2a':'#e1c4a85b';g.beginPath();for(let x=0;x<=512;x+=8){const y=i+1.1*Math.sin(x*.018+i*.47);if(x)g.lineTo(x,y);else g.moveTo(x,y);}g.stroke();}
  const wood=new T.CanvasTexture(grain);wood.colorSpace=T.SRGBColorSpace;textures.push(wood);
  const foot=new T.MeshStandardMaterial({map:wood,roughness:.63});
  const floor=surface(scene,50,50,new T.ShadowMaterial({opacity:.22}),0,-.061,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  // Twin inlaid rails make the path of the stands legible without drawn arrows.
  const inlay=paint(scenePalette.espresso,.62,.32);
  for(const offset of [0,.10]){
    const track=new T.TorusGeometry(1,.006,5,150);
    const rail=add(scene,track,inlay,0,-.056,0);
    rail.rotation.x=-Math.PI/2;
    rail.scale.set(2.55+offset,1.16+offset,1);
    rail.castShadow=false;
  }
  scene.add(new T.HemisphereLight('#fff5e4','#9b8172',1.15));
  const key=new T.DirectionalLight('#fff4de',2.4);key.position.set(-3.7,7,4.5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.014;key.shadow.intensity=.84;
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6});key.shadow.camera.updateProjectionMatrix();scene.add(key);
  const count=items.length,loader=new T.TextureLoader();
  items.forEach((item,i)=>{
    const stand=new T.Group(),panel=new T.Group();scene.add(stand);stand.add(panel);stand.userData.slot=i;
    block(stand,1.91,.11,.85,foot,0,0,0,.03);block(stand,1.61,.06,.61,ink,0,.075,0);
    for(const x of [-.64,.64]){
      rod(stand,.038,.84,brass,x,.48,-.06);rod(stand,.088,.04,brass,x,.125,-.06);
    }
    panel.position.y=.68;panel.rotation.x=-.055;
    block(panel,1.91,2.58,.095,surround,0,1.25,0);block(panel,1.86,2.53,.027,linen,0,1.25,.06);
    block(panel,1.73,2.17,.013,ink,0,1.39,.073,.006);
    const photo=new T.MeshBasicMaterial({color:scenePalette.kraft,toneMapped:false});
    surface(panel,1.69,2.13,photo,0,1.39,.081);
    loader.load(item.photo,tex=>{
      if(!alive){tex.dispose();return;}textures.push(tex);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      const ratio=tex.image.width/tex.image.height,aspect=1.69/2.13;
      if(ratio>aspect){tex.repeat.x=aspect/ratio;tex.offset.x=(1-tex.repeat.x)/2;}else{tex.repeat.y=ratio/aspect;tex.offset.y=(1-tex.repeat.y)/2;}
      photo.color.set('white');photo.map=tex;photo.needsUpdate=true;wake();
    });
    const strip=document.createElement('canvas');strip.width=800;strip.height=112;const s=strip.getContext('2d');
    s.fillStyle=scenePalette.paper;s.fillRect(0,0,800,112);
    s.fillStyle=scenePalette.espresso;s.fillRect(0,0,800,7);
    s.fillStyle=scenePalette.ink;s.font='italic 58px Georgia';s.fillText(item.title,25,77);
    s.fillStyle=scenePalette.espresso;s.textAlign='right';s.font='24px monospace';s.fillText('0'+(i+1)+' / 03',776,71);
    const tx=new T.CanvasTexture(strip);tx.colorSpace=T.SRGBColorSpace;textures.push(tx);surface(panel,1.69,.237,new T.MeshBasicMaterial({map:tx,toneMapped:false}),0,.17,.082);
    for(const x of [-.85,.85])for(const y of [.06,2.43]){const rivet=rod(panel,.023,.017,brass,x,y,.088);rivet.rotation.x=Math.PI/2;}
    mounts.push({stand,panel});
  });
  function draw(time){
    frame=0;
    if(!alive||!onScreen)return;
    const dt=lastFrame===null?1/60:Math.min(.05,(time-lastFrame)/1000);
    lastFrame=time;
    const animate=allowMotion();
    const ease=animate?1-Math.exp(-dt*12):1;
    elapsed=animate?Math.min(entranceDuration,elapsed+dt):entranceDuration;
    const entrance=Math.pow(1-elapsed/entranceDuration,3);
    rotation+=(target-rotation)*(drag?1:ease);
    if(animate)parallax.lerp(pointer,ease);else parallax.set(0,0);
    zoom+=(1+.025*Math.abs(parallax.x)-zoom)*ease;
    pan+=(parallax.x*.18-pan)*ease;
    scroll+=((animate?scrollGoal:0)-scroll)*ease;
    const cameraAngle=.035+entrance*.37+parallax.x*.075;
    eye.set(Math.sin(cameraAngle)*10,3.4-entrance*1.3+parallax.y*.48,Math.cos(cameraAngle)*10);
    focus.set(pan,1.62+entrance*.12,0);
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.zoom=zoom*(1-.13*entrance-.075*scroll);
    camera.updateProjectionMatrix();

    let moving=elapsed<entranceDuration||Math.abs(target-rotation)>.0004;
    mounts.forEach(({stand,panel},i)=>{
      const a=rotation+i*turntableAngle/count,depth=(1+Math.cos(a))/2;
      stand.position.set(Math.sin(a)*2.52,0,depth*2.2-1.1);
      stand.rotation.y=-Math.sin(a)*.63-.10;
      const lift=animate&&i===hover?.047:0;
      panel.position.y+=(.68+lift-panel.position.y)*ease;
      moving ||= Math.abs(.68+lift-panel.position.y)>.002;
    });
    moving ||= animate&&(parallax.distanceToSquared(pointer)>.00001||Math.abs(scrollGoal-scroll)>.001);
    renderer.render(scene,camera);
    if(moving)wake();else lastFrame=null;
  }
  function select(n){
    index=((n%count)+count)%count;
    const desired=-index*turntableAngle/count;
    target=desired+Math.round((target-desired)/turntableAngle)*turntableAngle;
    notify(index);
    wake();
  }
  const ray=new T.Raycaster();
  const coords=new T.Vector2();
  const stands=mounts.map(({stand})=>stand);
  function readPointer(e){
    const r=canvas.getBoundingClientRect();
    return coords.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  }
  function hit(e){
    ray.setFromCamera(readPointer(e),camera);
    let object=ray.intersectObjects(stands,true)[0]?.object;
    while(object && object.userData.slot===undefined)object=object.parent;
    return object?.userData.slot??-1;
  }
  const events={
    pointerdown(e){
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,base:rotation};
      pointer.set(0,0);
      canvas.setPointerCapture(e.pointerId);
      wake();
    },
    pointermove(e){
      if(drag){
        target=drag.base+(e.clientX-drag.x)*turntableAngle/Math.max(260,canvas.clientWidth*.83);
      }else if(e.pointerType==='mouse'||e.pointerType==='pen'){
        hover=hit(e);
        pointer.copy(coords).clampScalar(-1,1);
        canvas.style.cursor=hover<0?'grab':'pointer';
      }
      wake();
    },
    pointerup(e){
      if(!drag)return;
      const moved=Math.abs(e.clientX-drag.x)>5;
      drag=null;
      if(moved){select(Math.round(-target*count/turntableAngle));return;}
      const slot=hit(e);
      if(slot===index)activate(index);else if(slot>=0)select(slot);
    },
    pointercancel(){drag=null;select(index);},
    pointerleave(){hover=-1;pointer.set(0,0);wake();}
  };
  Object.entries(events).forEach(([name,fn])=>canvas.addEventListener(name,fn));
  function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const v=Math.max(2.08,3.77*h/w);camera.left=-v*w/h;camera.right=-camera.left;camera.top=v;camera.bottom=-v;camera.updateProjectionMatrix();renderer.setSize(w,h,false);wake();}
  const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  const io=new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;lastFrame=null;if(onScreen)wake();});io.observe(canvas);
  return {select,replay:restart,setMotion(enabled){motionEnabled=enabled;wake();},setScroll(amount){scrollGoal=T.MathUtils.clamp(amount,0,1);wake();},dispose(){alive=false;reduced.removeEventListener('change',wake);cancelAnimationFrame(frame);ro.disconnect();io.disconnect();Object.entries(events).forEach(([n,f])=>canvas.removeEventListener(n,f));const materials=new Set();scene.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material);});materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());env.dispose();key.shadow.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
