// One continuous round wire. Generate rings along a bent centreline and draw
// only when the camera changes. No textures or 3D library on the market page.
function foldedWire(){
  const path=[], vertices=[], steps=24;
  function point(x,y,z=0){path.push([x,y,z]);}
  function bend(cx,cy,r,a,b,zStart,zEnd){
    for(let i=0;i<=48;i++){
      const t=i/48, angle=a+(b-a)*t;
      point(cx+r*Math.cos(angle),cy+r*Math.sin(angle),zStart+(zEnd-zStart)*t);
    }
  }
  const pi=Math.PI;
  point(-.56,-.47,-.19);
  bend(-.06,.68,.5,pi,0,-.19,-.08);
  bend(.03,-.65,.41,0,-pi,-.08,.14);
  bend(-.06,.61,.32,pi,0,.14,.14);
  point(.26,-.38,.14);
  function add(i,j){
    const [x,y,z]=path[i],a=path[Math.max(i-1,0)],b=path[Math.min(i+1,path.length-1)];
    const heading=Math.atan2(b[1]-a[1],b[0]-a[0]),turn=j*2*pi/steps;
    const nx=Math.sin(heading)*Math.cos(turn),ny=-Math.cos(heading)*Math.cos(turn),nz=Math.sin(turn);
    vertices.push(x+.064*nx,y+.064*ny,z+.064*nz,nx,ny,nz);
  }
  for(let i=0;i<path.length-1;i++){
    for(let j=0;j<steps;j++){
      add(i,j);add(i+1,j);add(i,j+1);
      add(i,j+1);add(i+1,j);add(i+1,j+1);
    }
  }
  return new Float32Array(vertices);
}

const vertex=`
attribute vec3 point,normal;
uniform vec2 turn;
varying vec3 N;
void main(){
  float c=cos(turn.x),s=sin(turn.x),h=cos(turn.y),v=sin(turn.y);
  mat3 rot=mat3(c,0.,s,0.,1.,0.,-s,0.,c)*mat3(1.,0.,0.,0.,h,-v,0.,v,h);
  vec3 p=rot*point;
  gl_Position=vec4(p.x*1.16,p.y*.70,-p.z*.5,1.-p.z*.09);
  N=rot*normal;
}`;

// Reflections from a softbox, two strip lights and the dark studio horizon.
const fragment=`
precision highp float;
varying vec3 N;
void main(){
  vec3 r=reflect(vec3(0.,0.,-1.),normalize(N));
  float y=r.y+.28*r.x+.16*r.z;
  float shade=.095+.82*smoothstep(-.03,.09,y)-.4*smoothstep(.43,1.,y)
      +.61*smoothstep(.13,.46,-y)-.55*smoothstep(.84,1.,-y);
  shade+=.69*(1.-smoothstep(.016,.10,abs(y+.32)));
  shade+=.77*smoothstep(.88,.98,abs(r.x-.25*r.z));
  shade+=.65*(1.-smoothstep(.03,.15,abs(r.x-.36*r.y-.24)));
  gl_FragColor=vec4(vec3(.96,.98,1.)*shade+vec3(.04,.018,.0)*max(-y,0.),1.);
}`;

export function mountClip(canvas){
  const gl=canvas.getContext('webgl',{antialias:true,alpha:true,powerPreference:'low-power'});
  if(!gl)return;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
  gl.useProgram(program);
  const data=foldedWire(),buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  ['point','normal'].forEach((name,i)=>{
    const id=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(id);
    gl.vertexAttribPointer(id,3,gl.FLOAT,false,24,i*12);
  });
  gl.enable(gl.DEPTH_TEST);
  const uniform=gl.getUniformLocation(program,'turn');
  function render(x=0,y=0){
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniform,x+.16,y-.09);
    gl.drawArrays(gl.TRIANGLES,0,data.length/6);
  }
  render();
  return {render,dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}};
}
