import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {scenePalette} from './scenePalette';

const width=7.2, depth=4.35;
const route=new T.CatmullRomCurve3([
  [-2.92,.62],[-2.26,.86],[-1.7,.47],[-1.08,.51],[-.61,.24],
  [.02,-.28],[.68,-.09],[1.29,.43],[1.92,.16],[2.32,-.43],[2.92,-.55]
].map(([x,z])=>new T.Vector3(x,.095,z)));

function printTexture(w,h,draw){
  const sheet=document.createElement('canvas');
  sheet.width=w;sheet.height=h;draw(sheet.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// Print the register marks, chainage along the route and marginal lettering on one sheet.
function fieldSheet(){
  return printTexture(1440,870,(c,w,h)=>{
    const paper=c.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,scenePalette.paper);paper.addColorStop(1,scenePalette.kraft);
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=3){
      c.fillStyle=y%7?'#2933450a':'#fff9ec3b';
      c.fillRect(0,y,w,1);
    }
    c.strokeStyle='#52312e2e';c.lineWidth=1;
    for(let i=30;i<w;i+=50){c.beginPath();c.moveTo(i,22);c.lineTo(i,h-22);c.stroke();}
    for(let i=26;i<h;i+=50){c.beginPath();c.moveTo(22,i);c.lineTo(w-22,i);c.stroke();}
    c.strokeStyle=scenePalette.espresso;c.strokeRect(18,18,w-36,h-36);
    c.font='15px monospace';c.fillStyle=scenePalette.espresso;
    for(let i=0;i<7;i++){
      c.fillText(String.fromCharCode(65+i),100+i*203,40);
    }
    for(let i=0;i<4;i++){
      c.fillText(String(i+1).padStart(2,'0'),27,125+i*183);
    }
    for(let i=0;i<=68;i++){let x=40+i*20;c.fillRect(x,h-18,1,i%5?5:10);}
    c.fillStyle=scenePalette.ink;c.font='italic 56px Georgia';c.fillText('Outing atlas',52,h-68);
    c.font='21px monospace';c.fillText('BATH SPA  /  RAK',54,h-37);
    c.textAlign='right';c.fillText('SCHEMATIC',w-42,h-39);
    const x=w-85,y=h-125;c.beginPath();c.moveTo(x,y-45);c.lineTo(x-13,y+12);c.lineTo(x,y+3);c.fill();
    c.beginPath();c.moveTo(x,y-45);c.lineTo(x+13,y+12);c.lineTo(x,y+3);c.closePath();c.stroke();
    c.textAlign='center';c.fillText('N',x,y-55);
    const pts=route.getSpacedPoints(90);
    c.beginPath();pts.forEach((p,i)=>{const x=(p.x/width+.5)*w,y=(p.z/depth+.5)*h;i?c.lineTo(x,y):c.moveTo(x,y);});
    c.strokeStyle='#977161';c.lineWidth=18;c.lineJoin='round';c.stroke();c.strokeStyle=scenePalette.panel;c.lineWidth=10;c.stroke();
    c.setLineDash([5,7]);c.strokeStyle=scenePalette.espresso;c.lineWidth=4;c.stroke();
  });
}

export function makeAtlas(canvas,items,notify,activate){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,3,-3,.1,50);
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromScene(room,.04);
  room.dispose();pmrem.dispose();scene.environment=environment.texture;scene.environmentIntensity=.55;
  const textures=[],targets=[],brass=new T.MeshStandardMaterial({color:'#c0a47d',metalness:.78,roughness:.3});
  const material=color=>new T.MeshStandardMaterial({color,roughness:.88});
  const board=material(scenePalette.ink),edge=material(scenePalette.espresso),pin=material(scenePalette.rust);
  function mesh(geometry,mat,x,y,z,parent=scene){
    const object=new T.Mesh(geometry,mat);object.position.set(x,y,z);object.castShadow=object.receiveShadow=true;parent.add(object);return object;
  }
  function plate(w,d,h,y,mat){
    return mesh(new RoundedBoxGeometry(w,h,d,2,.034),mat,0,y,0);
  }
  plate(width+.17,depth+.17,.27,-.15,board);plate(width+.11,depth+.11,.045,.002,brass);
  plate(width+.174,depth+.174,.015,-.208,edge);
  plate(width+.055,depth+.055,.052,.044,edge);
  const sheet=fieldSheet();textures.push(sheet);sheet.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const chart=mesh(new T.PlaneGeometry(width,depth),new T.MeshStandardMaterial({map:sheet,color:'#ece8df',roughness:.98}),0,.072,0);chart.rotation.x=-Math.PI/2;
  // Each ridge is a set of closed die-cut sheets, narrowing toward an off-centre summit.
  function ridge(cx,cz,rx,rz,layers,twist){
    const colors=['#746258','#897566','#a18878','#b59b87','#c9ad96',scenePalette.kraft,scenePalette.panel];
    for(let level=0;level<layers;level++){
      const t=level/layers,shape=new T.Shape();
      for(let i=0;i<=128;i++){
        const a=2*Math.PI*i/128;
        const folds=1+.10*Math.sin(3*a+twist)+.057*Math.cos(5*a-twist)+.032*Math.sin(9*a+level*.16);
        const x=rx*(1-t*.86)*folds*Math.cos(a);
        const z=rz*(1-t*.88)*folds*Math.sin(a);
        const px=cx+x*Math.cos(twist)-z*Math.sin(twist)+t*.18;
        const pz=cz+x*Math.sin(twist)+z*Math.cos(twist)-t*.07;
        if(i===0)shape.moveTo(px,-pz);else shape.lineTo(px,-pz);
      }
      shape.closePath();
      const slab=mesh(new T.ExtrudeGeometry(shape,{depth:.063,bevelEnabled:false}),[material(colors[Math.min(colors.length-1,Math.floor(t*colors.length))]),edge],0,.074+level*.063,0);
      slab.rotation.x=-Math.PI/2;
    }
  }
  ridge(-1.38,-1.04,1.92,.66,11,-.13);ridge(1.64,-1.41,1.31,.46,8,.09);ridge(.78,1.40,1.32,.35,6,-.10);
  for(const x of [-3.47,3.47]){
    for(const z of [-2.03,2.03]){
      mesh(new T.CylinderGeometry(.034,.034,.024,16),brass,x,.082,z);
      mesh(new T.BoxGeometry(.04,.002,.005),edge,x,.095,z);
    }
  }
  const light=new T.DirectionalLight('#fff3dd',2.65);light.position.set(-4,8,3);light.castShadow=true;
  light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-5,right:5,top:5,bottom:-5});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.008;scene.add(light,new T.HemisphereLight('#ffeed7','#a18f80',1.05));
  const floor=mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.15}),0,-.295,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  function uprightDisc(radius,height,mat,x,y,z){return mesh(new T.CylinderGeometry(radius,radius,height,48),mat,x,y,z);}
  const fraction=i=>items.length===1?.5:.055+.89*i/(items.length-1);
  items.forEach((item,i)=>{
    const p=route.getPointAt(fraction(i)),r=.185;
    const socket=uprightDisc(r+.027,.055,brass,p.x,.127,p.z);
    const tx=printTexture(128,128,c=>{c.fillStyle=scenePalette.rust;c.fillRect(0,0,128,128);c.fillStyle=scenePalette.paper;c.textAlign='center';c.textBaseline='middle';c.font='bold 65px Georgia';c.fillText(String(i+1),64,67);});textures.push(tx);
    const face=mesh(new T.CircleGeometry(r,48),new T.MeshBasicMaterial({map:tx,toneMapped:false}),p.x,.157,p.z);face.rotation.x=-Math.PI/2;
    const hit=uprightDisc(.33,.18,new T.MeshBasicMaterial({visible:false}),p.x,.145,p.z);
    for(const obj of [socket,face,hit]){obj.userData.stop=i;targets.push(obj);}
  });
  const marker=new T.Group();
  scene.add(marker);
  const outer=mesh(new T.TorusGeometry(.246,.027,12,64),pin,0,0,0,marker);
  outer.rotation.x=-Math.PI/2;
  const inner=mesh(new T.TorusGeometry(.226,.006,8,64),board,0,.021,0,marker);
  inner.rotation.x=-Math.PI/2;
  // A raised bead on the marker makes its travel readable even in a shallow orbit.
  mesh(new T.SphereGeometry(.034,16,12),pin,0,.017,-.25,marker);
  const ribbonMaterial=new T.MeshStandardMaterial({color:scenePalette.rust,roughness:.56,emissive:scenePalette.rust,emissiveIntensity:.16});
  const ribbonSegments=180,ribbonSides=7;
  const ribbon=new T.TubeGeometry(route,ribbonSegments,.025,ribbonSides,false);
  mesh(ribbon,ribbonMaterial,0,.009,0);
  const motion=matchMedia('(prefers-reduced-motion:reduce)'),ray=new T.Raycaster();
  const pointer=new T.Vector2(),parallax=new T.Vector2(),coords=new T.Vector2(),track=new T.Vector3();
  const entranceDuration=1.45;
  let index=0,travel=0,travelFrom=0,travelTime=0,travelDuration=.72;
  let yaw=.15,goalYaw=.15,pitch=.72,plan=false,drag=null,frame=0,alive=true,visible=true,last=null;
  let elapsed=0,motionEnabled=true,centering=0,scroll=0,scrollGoal=0;
  function restart(){
    elapsed=0;last=null;travel=travelFrom=0;travelTime=0;wake();
  }
  function draw(time){
    frame=0;
    if(!visible||!alive)return;
    const dt=last===null?1/60:Math.min(.05,(time-last)/1000);last=time;
    const animate=motionEnabled&&!motion.matches;
    const to=fraction(index),angle=plan?1.555:.72,s=animate?1-Math.exp(-dt*8):1;
    elapsed=animate?Math.min(entranceDuration,elapsed+dt):entranceDuration;
    travelTime=animate?Math.min(travelDuration,travelTime+dt):travelDuration;
    const t=travelTime/travelDuration;
    const settle=1-Math.pow(1-t,3);
    travel=T.MathUtils.lerp(travelFrom,to,settle);
    pitch+=(angle-pitch)*s;
    yaw+=(goalYaw-yaw)*(drag?1:s);
    if(animate)parallax.lerp(pointer,s);else parallax.set(0,0);
    route.getPointAt(travel,track);
    marker.position.set(track.x,.178+.06*Math.sin(Math.PI*t),track.z);
    ribbon.setDrawRange(0,Math.floor(travel*ribbonSegments)*ribbonSides*6);

    const entrance=plan?0:Math.pow(1-elapsed/entranceDuration,3);
    const heading=yaw+entrance*.48+(plan?0:parallax.x*.085);
    const elevation=pitch-entrance*.20+(plan?0:parallax.y*.045);
    const focus=plan?0:track.x*.075;
    centering+=(focus-centering)*s;
    camera.position.set(10*Math.cos(elevation)*Math.sin(heading),10*Math.sin(elevation),10*Math.cos(elevation)*Math.cos(heading));
    camera.lookAt(centering,.14,0);
    scroll+=((animate?scrollGoal:0)-scroll)*s;
    const along=3.69*Math.abs(Math.cos(heading))+2.26*Math.abs(Math.sin(heading));
    const across=3.69*Math.abs(Math.sin(heading))+2.26*Math.abs(Math.cos(heading));
    const fit=Math.min(1,camera.right/(along+.32),camera.top/(across*Math.sin(elevation)+.70*Math.cos(elevation)+.15));
    camera.zoom=fit*(1-.15*entrance-.075*scroll);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    const cameraMoving=Math.abs(yaw-goalYaw)+Math.abs(angle-pitch)+Math.abs(focus-centering)>.0003;
    if(elapsed<entranceDuration||travelTime<travelDuration||cameraMoving||(animate&&(parallax.distanceToSquared(pointer)>.00001||Math.abs(scrollGoal-scroll)>.001)))wake();
    else last=null;
  }
  function wake(){if(!frame&&visible&&alive)frame=requestAnimationFrame(draw);}
  function select(n){
    index=(n%items.length+items.length)%items.length;
    travelFrom=travel;
    travelTime=0;
    travelDuration=.45+Math.abs(fraction(index)-travel)*.75;
    goalYaw=plan?0:.15+(fraction(index)-.5)*.26;
    notify(index);
    wake();
  }
  function hit(e){
    const r=canvas.getBoundingClientRect();
    coords.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    ray.setFromCamera(coords,camera);
    return ray.intersectObjects(targets,false)[0]?.object.userData.stop;
  }
  const events={
    pointerdown(e){
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,y:e.clientY,yaw};
      pointer.set(0,0);
      canvas.setPointerCapture(e.pointerId);
      wake();
    },
    pointermove(e){
      if(drag){
        goalYaw=drag.yaw+(e.clientX-drag.x)/canvas.clientWidth*2.6;
      }else if(e.pointerType==='mouse'||e.pointerType==='pen'){
        canvas.style.cursor=hit(e)===undefined?'grab':'pointer';
        pointer.copy(coords).clampScalar(-1,1);
      }
      wake();
    },
    pointerup(e){
      if(!drag)return;
      const click=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7;
      drag=null;
      if(click){
        const stop=hit(e);
        if(stop===index)activate(index);else if(stop!==undefined)select(stop);
      }
    },
    pointercancel(){drag=null;},
    pointerleave(){pointer.set(0,0);wake();}
  };
  motion.addEventListener('change',wake);
  Object.entries(events).forEach(([n,f])=>canvas.addEventListener(n,f));
  function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const v=Math.max(2.42,4.35*h/w);camera.left=-v*w/h;camera.right=-camera.left;camera.top=v;camera.bottom=-v;camera.updateProjectionMatrix();renderer.setSize(w,h,false);wake();}
  const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=null;if(visible)wake();});io.observe(canvas);
  return {select,replay:restart,setMotion(enabled){motionEnabled=enabled;wake();},setScroll(amount){scrollGoal=T.MathUtils.clamp(amount,0,1);wake();},rotate(direction){goalYaw+=direction*Math.PI/12;wake();},setPlan(value){plan=value;goalYaw=plan?0:.19;wake();},dispose(){
    alive=false;motion.removeEventListener('change',wake);cancelAnimationFrame(frame);ro.disconnect();io.disconnect();Object.entries(events).forEach(([n,f])=>canvas.removeEventListener(n,f));
    const mats=new Set();scene.traverse(o=>{o.geometry?.dispose();if(o.material)[].concat(o.material).forEach(m=>mats.add(m));});
    mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());environment.dispose();light.shadow.dispose();renderer.dispose();renderer.forceContextLoss();
  }};
}
