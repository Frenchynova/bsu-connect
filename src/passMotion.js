/** A damped, fixed-length chain connects the pass to its anchor. */
export function animatePass(stage) {
  const sleeve = stage.querySelector('.accessPassSleeve');
  const canvas = stage.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;

  const width = 360, height = 380, spacing = 13;
  const pixelRatio = Math.min(devicePixelRatio, 2);
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
  context.scale(pixelRatio, pixelRatio);

  const points = Array.from({length:10}, (_, i) => ({
    x:180, y:-14 + i * spacing, oldX:180, oldY:-14 + i * spacing
  }));
  const end = points.at(-1), previous = points.at(-2);
  let drag = null, frame = 0, last = 0, still = 0, twist = 0, impulse = 1;

  function stroke(color, thickness, offset) {
    context.beginPath();
    points.forEach((p, i) => i ? context.lineTo(p.x + offset, p.y) : context.moveTo(p.x + offset, p.y));
    context.lineJoin = 'round';
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.stroke();
  }

  function paint() {
    context.clearRect(0, 0, width, height);
    stroke('#103955', 15, 0);
    stroke('#22668b', 12, -1);
    context.setLineDash([1, 2.5]);
    stroke('#c0e3f7', 10, -1);
    context.setLineDash([]);
    const roll = Math.atan2(previous.x-end.x, end.y-previous.y) * 180 / Math.PI;
    // At rest a flat transform keeps the small printed details crisp.
    const tilt = Math.abs(twist) > .2 ? ' rotateY(' + twist + 'deg)' : '';
    sleeve.style.transform = 'translate(' + end.x + 'px,' + end.y + 'px) rotate(' + roll + 'deg)' + tilt;
    sleeve.style.setProperty('--pass-glint', 55 + twist + '%');
  }

  const movingPoints = points.slice(1);
  function tick(time) {
    if (time-last < 12) {
      frame = requestAnimationFrame(tick);
      return;
    }
    last = time;
    const oldX = end.x, oldY = end.y;
    for (const point of movingPoints) {
      const vx = (point.x-point.oldX)*.94, vy = (point.y-point.oldY)*.94;
      point.oldX = point.x;
      point.oldY = point.y;
      point.x += vx;
      point.y += vy + .68;
    }
    for (let step = 0; step < 16; step++) {
      if (drag) {
        end.x = drag.x;
        end.y = drag.y;
      }
      for (let i=1; i<points.length; i++) {
        const a=points[i-1], b=points[i], dx=b.x-a.x, dy=b.y-a.y;
        const distance=Math.hypot(dx,dy)||1;
        const correction=(distance-spacing)/distance;
        const share=i===1?1:.5;
        if (i>1) {
          a.x += dx*correction*(1-share);
          a.y += dy*correction*(1-share);
        }
        b.x -= dx*correction*share;
        b.y -= dy*correction*share;
      }
    }
    twist = Math.max(-35, Math.min(35, twist*.82+(end.x-oldX)*.93));
    paint();
    still = !drag && Math.abs(end.x-oldX)+Math.abs(end.y-oldY) < .035 ? still+1 : 0;
    frame = still>18 ? 0 : requestAnimationFrame(tick);
  }

  function wake() {
    still = 0;
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function swing() {
    if (drag) return;
    end.oldX = end.x - 17*impulse;
    impulse *= -1;
    wake();
  }

  function pointer(event) {
    const rect = stage.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*width/rect.width, y:(event.clientY-rect.top)*height/rect.height};
  }

  let offsetX = 0, offsetY = 0;
  function down(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const position=pointer(event);
    offsetX=end.x-position.x;
    offsetY=end.y-position.y;
    drag={x:end.x,y:end.y,id:event.pointerId};
    sleeve.setPointerCapture(event.pointerId);
    wake();
  }
  function move(event) {
    if (drag?.id !== event.pointerId) return;
    const position=pointer(event);
    drag.x=Math.max(82,Math.min(278,position.x+offsetX));
    drag.y=Math.max(45,Math.min(115,position.y+offsetY));
  }
  function up(event) {
    if (drag?.id !== event.pointerId) return;
    drag=null;
    wake();
  }

  sleeve.addEventListener('pointerdown', down);
  sleeve.addEventListener('pointermove', move);
  sleeve.addEventListener('lostpointercapture', up);
  paint();
  return {swing,dispose() {
    cancelAnimationFrame(frame);
    sleeve.removeEventListener('pointerdown', down);
    sleeve.removeEventListener('pointermove', move);
    sleeve.removeEventListener('lostpointercapture', up);
    if (drag && sleeve.hasPointerCapture(drag.id)) sleeve.releasePointerCapture(drag.id);
    sleeve.style.removeProperty('transform');
    sleeve.style.removeProperty('--pass-glint');
    context.clearRect(0,0,width,height);
  }};
}
