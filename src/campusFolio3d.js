import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {scenePalette as colors} from './scenePalette';

const pageWidth = 2.24;
const pageDepth = 2.95;
const leafSize = [768, 1024];
const fold = [
  [[0,20],[12,4],[70,4],[60,30],[23,30],[23,61],[0,88]],
  [[100,12],[100,80],[88,96],[30,96],[40,70],[77,70],[77,39]],
];

function printTexture(width, height, paint) {
  const plate = document.createElement('canvas');
  plate.width = width;
  plate.height = height;
  paint(plate.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(plate);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function speckle(ctx, width, height, depth) {
  const image = ctx.getImageData(0, 0, width, height);
  let seed = 1009;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const grain = (seed / 4294967296 - .5) * depth;
    image.data[i] += grain;
    image.data[i + 1] += grain;
    image.data[i + 2] += grain;
  }
  ctx.putImageData(image, 0, 0);
}

function coverTexture() {
  return printTexture(...leafSize, (ctx, w, h) => {
    const dye = ctx.createLinearGradient(0, 0, w, h);
    dye.addColorStop(0, '#613e38');
    dye.addColorStop(.58, '#472b29');
    dye.addColorStop(1, '#382728');
    ctx.fillStyle = dye;
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = x % 9 ? '#e1c4a817' : '#20121921';
      ctx.fillRect(x, 0, 1, h);
    }
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 9 ? '#20121926' : '#e1c4a81b';
      ctx.fillRect(0, y, w, 1);
    }
    speckle(ctx, w, h, 12);
    ctx.strokeStyle = '#d0a4769c';
    ctx.lineWidth = 1.7;
    ctx.strokeRect(45, 47, w - 90, h - 94);
    ctx.strokeStyle = '#d0a47647';
    ctx.strokeRect(55, 57, w - 110, h - 114);
    ctx.fillStyle = '#e7c9a4';
    ctx.textAlign = 'center';
    ctx.font = '52px Georgia, serif';
    ctx.fillText('BSU Connect', w / 2, 625);
    ctx.font = 'italic 28px Georgia, serif';
    ctx.fillText('Campus folio', w / 2, 673);
  });
}

function deskTexture() {
  return printTexture(640, 640, (ctx, w, h) => {
    ctx.fillStyle = '#211916';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 340; i++) {
      const y = i * 1.91;
      ctx.beginPath();
      ctx.strokeStyle = i % 11 ? '#e9b8970b' : '#110d0f45';
      for (let x = 0; x <= w; x += 7) {
        ctx.lineTo(x, y + 1.8 * Math.sin(x / 40 + i / 13) + 1.7 * Math.sin(x / 74 - i / 41));
      }
      ctx.stroke();
    }
    speckle(ctx, w, h, 5);
    const fade = ctx.createRadialGradient(w / 2, h / 2, w * .11, w / 2, h / 2, w * .38);
    fade.addColorStop(0, '#000');
    fade.addColorStop(.51, '#000d');
    fade.addColorStop(1, '#0000');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });
}

function paperTexture(title, subheading, draw) {
  return printTexture(...leafSize, (ctx, w, h) => {
    const stock = ctx.createLinearGradient(0, 0, w, 0);
    stock.addColorStop(0, '#e3ccb1');
    stock.addColorStop(.15, '#f7eee4');
    stock.addColorStop(.92, '#f4e8d8');
    stock.addColorStop(1, '#e2c9ae');
    ctx.fillStyle = stock;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 12);
    ctx.strokeStyle = '#a2846f';
    ctx.lineWidth = 2;
    ctx.strokeRect(43, 38, w - 86, h - 76);
    ctx.fillStyle = colors.espresso;
    ctx.font = '76px Georgia, serif';
    ctx.fillText(title, 72, 148);
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(subheading, 76, 196);
    ctx.beginPath();
    ctx.moveTo(76, 221);
    ctx.lineTo(w - 76, 221);
    ctx.stroke();
    draw(ctx);
  });
}

function drawPrint(ctx, x, y, width, height, palette, design) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fff3de';
  ctx.shadowColor = '#36241c45';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 10;
  ctx.fillRect(0, 0, width, height);
  ctx.shadowColor = 'transparent';
  ctx.beginPath();
  ctx.rect(13, 13, width - 26, height - 26);
  ctx.clip();
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, width, height);
  if (design === 'typeset') {
    ctx.fillStyle = palette[1];
    ctx.font = 'italic 236px Georgia, serif';
    ctx.fillText('Aa', 26, 255);
    ctx.strokeStyle = palette[1];
    ctx.lineWidth = 1.5;
    ctx.strokeRect(32, 38, width - 64, height - 76);
  } else {
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = palette[i % 2 + 1];
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-130, i * 14);
      ctx.bezierCurveTo(width * .30, height * .95 - i * 9,
        width * .56, i * 15, width + 25, height * .83 - i * 11);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function marketPage() {
  return paperTexture('Marketplace', 'Made and shared by students', ctx => {
    ctx.save();
    ctx.translate(101, 298);
    ctx.rotate(-.065);
    drawPrint(ctx, 0, 0, 365, 411, ['#97412E','#efdbc0'], 'typeset');
    ctx.restore();
    ctx.save();
    ctx.translate(376, 410);
    ctx.rotate(.11);
    drawPrint(ctx, 0, 0, 260, 322, ['#293345','#b39178','#dfbd94'], 'textile');
    ctx.restore();

    ctx.fillStyle = '#52312e';
    ctx.font = '31px Georgia, serif';
    ctx.fillText('Art and design', 75, 832);
    ctx.fillText('Fashion and food', 75, 883);
    ctx.fillStyle = '#bfa789';
    ctx.fillRect(76, 852, 565, 1);
  });
}

function outingPage() {
  return paperTexture('Outings', 'Plan something with friends', ctx => {
    ctx.fillStyle = '#dfd7c6';
    ctx.fillRect(76, 273, 616, 496);
    ctx.lineWidth = 1;
    for (let i = 0; i < 20; i++) {
      const x = 90 + i * 30;
      const y = 286 + i * 26;
      ctx.strokeStyle = '#766d6449';
      ctx.beginPath();
      ctx.moveTo(x, 273);
      ctx.lineTo(x, 769);
      ctx.moveTo(76, y);
      ctx.lineTo(692, y);
      ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(76, 273, 616, 496);
    ctx.clip();
    ctx.strokeStyle = '#9a9988';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(699, 720, 230 + 20 * i, 156 + 16 * i, -.4, Math.PI * .95, Math.PI * 1.81);
      ctx.stroke();
    }
    ctx.restore();
    const route = [[183,656],[183,561],[357,561],[357,446],[510,446],[553,370]];
    ctx.strokeStyle = colors.rust;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 11;
    ctx.setLineDash([17, 13]);
    ctx.beginPath();
    for (const [x, y] of route) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [x, y] of [route[0], route[3], route[5]]) {
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fillStyle = colors.rust;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = colors.paper;
      ctx.stroke();
    }
    ctx.fillStyle = colors.espresso;
    ctx.font = '31px Georgia, serif';
    ctx.fillText('Meet here', 75, 832);
    ctx.fillText('Choose a time', 75, 883);
    ctx.fillStyle = '#bfa789';
    ctx.fillRect(76, 852, 565, 1);
  });
}

function foldGeometry(points) {
  const curve = new THREE.Shape();
  points.forEach(([x, y], i) => {
    const u = (x / 100 - .5) * .72;
    const v = (.5 - y / 100) * .72;
    if (i) curve.lineTo(u, v);
    else curve.moveTo(u, v);
  });
  curve.closePath();
  return new THREE.ExtrudeGeometry(curve, {depth:.009,bevelSize:.003,bevelThickness:.003,bevelSegments:1});
}

export function makeCampusFolio(canvas, {onReady} = {}) {
  const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36,1,.05,100);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const lightMap = pmrem.fromScene(room, .05);
  scene.environment = lightMap.texture;
  scene.environmentIntensity = .37;
  pmrem.dispose();
  room.dispose();

  const textureList = [];
  function print(map, settings = {}) {
    textureList.push(map);
    return new THREE.MeshStandardMaterial({map,roughness:.84,...settings});
  }
  const linen = print(coverTexture());
  const coverEdge = new THREE.MeshStandardMaterial({color:'#442729',roughness:.78});
  const clothThread = new THREE.MeshStandardMaterial({color:'#b08c67',roughness:.86});
  const foil = new THREE.MeshStandardMaterial({color:'#d5ac77',metalness:.62,roughness:.41});
  const darkFoil = new THREE.MeshStandardMaterial({color:'#b07b57',metalness:.55,roughness:.48});
  const pageEdges = print(printTexture(256, 96, (ctx,w,h) => {
    ctx.fillStyle = '#e8d6b9';
    ctx.fillRect(0,0,w,h);
    for(let y=3;y<h;y+=3) {
      ctx.fillStyle = y%9 ? '#ab8d755b' : '#956d575f';
      ctx.fillRect(0,y,w,1);
    }
    speckle(ctx,w,h,16);
  }));

  function mesh(parent, geometry, material, x, y, z) {
    const piece = new THREE.Mesh(geometry, material);
    piece.position.set(x, y, z);
    piece.castShadow = piece.receiveShadow = true;
    parent.add(piece);
    return piece;
  }

  function block(parent, size, radius, material, x, y, z) {
    return mesh(parent, new RoundedBoxGeometry(...size, 2, radius), material, x, y, z);
  }

  function top(parent, w, d, material, x, y, z) {
    const plane = mesh(parent, new THREE.PlaneGeometry(w,d), material, x, y, z);
    plane.rotation.x = -Math.PI / 2;
    plane.castShadow = false;
    return plane;
  }

  const desk = top(scene,15,12,print(deskTexture(),{transparent:true,depthWrite:false}),0,-.003,0);
  desk.rotation.z = -.12;
  const book = new THREE.Group();
  const cover = new THREE.Group();
  scene.add(book);
  book.add(cover);
  const center = pageWidth / 2 + .06;
  block(book,[pageWidth+.13,.072,pageDepth+.14],.032,coverEdge,center,.051,0);
  block(book,[pageWidth+.012,.16,pageDepth],.027,pageEdges,center,.157,0);
  top(book,pageWidth-.03,pageDepth-.04,print(outingPage()),center,.239,0);

  const spine = mesh(book,new THREE.CapsuleGeometry(.095,pageDepth-.10,3,12),coverEdge,.017,.13,0);
  spine.rotation.x = Math.PI / 2;
  const stitches = new THREE.CylinderGeometry(.013,.013,.069,7);
  for (const z of [-1.20,-1.09,-.58,-.49,.48,.57,1.07,1.18]) {
    const stitch = mesh(book,stitches,clothThread,-.068,.155,z);
    stitch.rotation.z = .24;
  }

  block(cover,[pageWidth+.13,.085,pageDepth+.14],.034,coverEdge,center,.063,0);
  top(cover,pageWidth+.04,pageDepth+.05,linen,center,.107,0);
  fold.forEach((points,i) => {
    const glyph = mesh(cover,foldGeometry(points),i ? darkFoil : foil,center,.109,-.34);
    glyph.rotation.x = -Math.PI / 2;
  });

  block(cover,[pageWidth-.01,.053,pageDepth-.03],.023,pageEdges,center,-.012,0);
  const frontLeaf = mesh(cover,new THREE.PlaneGeometry(pageWidth-.035,pageDepth-.045),print(marketPage()),center,-.039,0);
  frontLeaf.rotation.set(Math.PI / 2, 0, Math.PI);
  frontLeaf.castShadow = false;

  const ribbon = block(book,[.091,.016,.50],.007,darkFoil,pageWidth-.17,.113,1.58);
  ribbon.rotation.y = -.20;

  const key = new THREE.DirectionalLight('#ffd9ac', 2.72);
  key.position.set(-4.4,7.4,-1.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.radius = 3;
  key.shadow.normalBias = .014;
  key.shadow.intensity = .82;
  Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:19});
  key.shadow.camera.updateProjectionMatrix();
  const fill = new THREE.DirectionalLight('#c8d7f0',.55);
  fill.position.set(4,2,5);
  scene.add(key,fill,new THREE.HemisphereLight('#fff0db','#503930',1.18));

  let frame = 0;
  let alive = true;
  let onScreen = true;
  let reported = false;
  let motion = true;
  let requestedProgress = 0;
  let activeSpread = 'overview';
  let opening = 0;
  let frameTime = 0;
  let aspect = 1;
  const pointer = new THREE.Vector2();
  const orbit = new THREE.Vector2();
  let focusShift = 0;

  function wake() {
    if (alive && onScreen && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!alive || !onScreen || document.hidden) return;
    const dt = frameTime ? Math.min(.05, (now - frameTime) / 1000) : 1 / 60;
    const damping = motion ? 1 - Math.exp(-8 * dt) : 1;
    frameTime = now;
    const progress = activeSpread === 'overview' ? requestedProgress : 1;
    opening = THREE.MathUtils.lerp(opening, progress, damping);
    const flip = THREE.MathUtils.smoothstep(opening,0,1);
    cover.rotation.z = flip * 3.065;
    cover.position.y = .256 - THREE.MathUtils.smoothstep(flip,.71,1) * .156;
    book.rotation.y = -.28 + flip * .15;
    const offset = center * (1 - flip);
    book.position.x = -offset * Math.cos(book.rotation.y);
    book.position.z = offset * Math.sin(book.rotation.y);

    const shift = activeSpread === 'market' ? -.57 : activeSpread === 'outings' ? .57 : 0;
    focusShift = THREE.MathUtils.lerp(focusShift, shift, damping);
    if (motion) orbit.lerp(pointer,damping);
    else orbit.set(0,0);
    const zoomToSpread = Math.abs(focusShift) * .65;
    const framingWidth = 3.60 + flip * 2.25 - zoomToSpread;
    const dist = Math.max(6.45 + 1.35 * flip - zoomToSpread, framingWidth / (2 * Math.tan(Math.PI / 10) * aspect));
    const elevation = .88 + .27 * flip;
    const azimuth = .29 + orbit.x * .075;
    const height = Math.sin(elevation) * dist;
    const horizontal = Math.cos(elevation) * dist;
    camera.position.set(Math.sin(azimuth) * horizontal + focusShift, height + orbit.y * .20, Math.cos(azimuth) * horizontal);
    camera.lookAt(focusShift,.13,0);
    renderer.render(scene,camera);
    if (!reported) {
      reported = true;
      onReady?.();
    }
    if (Math.abs(progress - opening) > .0007 || Math.abs(shift - focusShift) > .0007 || motion && orbit.distanceToSquared(pointer) > .00003) wake();
    else frameTime = 0;
  }

  function resize() {
    const {clientWidth:width,clientHeight:height} = canvas;
    if (!width || !height) return;
    aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    wake();
  }

  function move(event) {
    if (!motion || event.pointerType !== 'mouse') return;
    const {left,top,width,height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    pointer.set(2 * (event.clientX-left) / width-1, 1-2 * (event.clientY-top) / height);
    pointer.clampScalar(-1,1);
    wake();
  }

  function leave() {pointer.set(0,0);wake();}
  const sizeObserver = new ResizeObserver(resize);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    frameTime = 0;
    wake();
  });
  sizeObserver.observe(canvas);
  visibilityObserver.observe(canvas);
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerleave',leave);
  document.addEventListener('visibilitychange',wake);
  resize();

  return {
    setProgress(value) {
      if (!Number.isFinite(value)) return;
      requestedProgress = THREE.MathUtils.clamp(value,0,1);
      wake();
    },
    select(destination) {
      if (!['overview','market','outings'].includes(destination)) return;
      activeSpread = destination;
      wake();
    },
    setMotion(enabled) {
      motion = Boolean(enabled);
      if (!motion) pointer.set(0,0);
      wake();
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerleave',leave);
      document.removeEventListener('visibilitychange',wake);
      const resources = new Set();
      scene.traverse(piece => {
        if (piece.geometry) resources.add(piece.geometry);
        if (piece.material) resources.add(piece.material);
      });
      for (const resource of resources) resource.dispose();
      textureList.forEach(texture => texture.dispose());
      key.shadow.dispose();
      lightMap.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
