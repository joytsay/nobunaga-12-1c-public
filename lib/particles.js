// One instanced draw call for every spell on the battlefield. Particles sit in
// the depth buffer, so trees, bridges and warriors occlude them correctly.
// Premultiplied output lets glowing fire and dark smoke share the same batch.
import * as T from 'three'

const TILE=128,COLS=4,ROWS=2,STRIDE=17
export const tiles={glow:0,flame:1,plume:2,smoke:3,ember:4,ring:5,scorch:6,beam:7}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}

export function particleAtlas(){
 const W=TILE*COLS,H=TILE*ROWS,data=new Uint8Array(W*H*4)
 const lattice=Float32Array.from({length:4096},(_,i)=>{const n=Math.sin(i*127.1+3.7)*43758.5453;return n-Math.floor(n)})
 const noise=(x,y)=>{
  const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  const at=(a,b)=>lattice[((b&63)<<6)+(a&63)]
  return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v
 }
 const cloud=(x,y)=>.5*noise(x,y)+.26*noise(x*2.1+9,y*2.1)+.15*noise(x*4.3,y*4.3+5)+.09*noise(x*8.7+3,y*8.7)
 const draw=[
  (x,y,r)=>[Math.exp(-r*r*5.2),Math.exp(-r*r*22)],
  (x,y,r)=>{
   const n=cloud(x*2.5+14+1.2*cloud(y*2+4,x*2),y*2.5+6),d=clamp((n-.27)*2.3+.62-r*1.02)
   return [d,smooth(.42,.95,d)]
  },
  (x,y,r)=>{
   const bend=x+.34*(cloud(3,y*2.2+8)-.5)*(1.4+y),n=cloud(bend*4+30,y*1.7+21)
   const body=1-Math.hypot(bend*(1.55+.95*y),y*.93),d=clamp(body*1.35+(n-.5)*1.5)
   return [d,smooth(.45,1,d-.18*y)]
  },
  (x,y,r)=>[clamp((cloud(x*2.1+41,y*2.1+17)-.24)*1.8)*smooth(1,.35,r+.35*(cloud(x*3+7,y*3+2)-.5)),clamp(.5-.5*y+.3*(cloud(x*4,y*4)-.5))],
  (x,y,r)=>{const d=Math.exp(-Math.abs(x)*7-Math.abs(y)*7)+Math.exp(-r*r*46);return [clamp(d),Math.exp(-r*r*70)]},
  (x,y,r,a)=>{
   const n=cloud(8*Math.cos(a)+20,8*Math.sin(a)+20),q=r-.76-.09*(n-.5)
   const d=q>0?Math.exp(-q*q*420):Math.exp(-q*q*24)*(.35+.9*n)
   return [clamp(d),q>0?0:Math.exp(-q*q*320)]
  },
  (x,y,r,a)=>{
   const n=cloud(x*3+50,y*3+11),bend=1.3*cloud(x*2+7,y*2+31),crack=Math.min(Math.abs(noise(x*3.1+30+bend,y*3.1+9)-.5),Math.abs(noise(x*4.7+3,y*4.7+40+bend)-.5)*1.4)
   const d=smooth(.98,.28,r+.42*(n-.5))
   return [d*(.62+.5*n),smooth(.045,0,crack)*smooth(.9,.2,r)]
  },
  (x)=>[Math.exp(-x*x*9),Math.exp(-x*x*70)]
 ]
 for(let k=0;k<8;k++)for(let j=0;j<TILE;j++)for(let i=0;i<TILE;i++){
  const x=2*(i+.5)/TILE-1,y=2*(j+.5)/TILE-1,r=Math.hypot(x,y)
  const edge=k===7?smooth(1,.9,Math.abs(x)):smooth(1,.9,Math.max(Math.abs(x),Math.abs(y)))
  const [shape,heat]=draw[k](x,y,r,Math.atan2(y,x))
  const n=4*(((k/COLS|0)*TILE+j)*W+(k%COLS)*TILE+i)
  data[n]=255*clamp(shape*edge);data[n+1]=255*clamp(heat*edge);data[n+2]=0;data[n+3]=255
 }
 const map=new T.DataTexture(data,W,H)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true
 return map
}

const vertexShader=`
attribute vec3 iPos,iAxis,iTone;
attribute vec4 iColor,iShape;
varying vec2 vUv;varying vec4 vColor;varying vec3 vTone;varying float vGrain;
void main(){
 vec2 c=position.xy;float mode=iShape.w,s=sin(iShape.y),k=cos(iShape.y);
 vec4 v;float lift;
 if(mode<.5){
  v=viewMatrix*vec4(iPos,1.);
  v.xy+=mat2(k,s,-s,k)*c*iShape.x;lift=iShape.x*.8;
 }else if(mode<1.5){
  vec3 a=(viewMatrix*vec4(iPos,1.)).xyz,d=(viewMatrix*vec4(iAxis,0.)).xyz;
  vec3 side=cross(d,a);float n=length(side);
  side=n>1e-5?side/n:vec3(1.,0.,0.);
  v=vec4(a+d*(c.y*.5+.5)+side*c.x*iShape.x,1.);lift=.35;
 }else{
  vec3 up=normalize(iAxis),x=normalize(cross(up,vec3(.0,.02,1.))),z=cross(x,up);
  vec2 q=mat2(k,s,-s,k)*c*iShape.x;
  v=viewMatrix*vec4(iPos+x*q.x+z*q.y,1.);lift=.85;
 }
 gl_Position=projectionMatrix*v;
 // Shift only the depth test, so soft sprites do not end in a hard line
 // where they meet uneven ground.
 vec4 near=projectionMatrix*vec4(v.xy,min(v.z+lift,-.1),1.);
 gl_Position.z=near.z/near.w*gl_Position.w;
 float t=floor(iShape.z+.5);
 vUv=(vec2(mod(t,4.),floor(t/4.))+.004+(c*.5+.5)*.992)*vec2(.25,.5);
 // Flames keep dark folds between their hot tongues; other tiles stay even.
 vGrain=step(.5,t)*step(t,2.5);
 vColor=iColor;vTone=iTone;
}`
const fragmentShader=`
uniform sampler2D map;
varying vec2 vUv;varying vec4 vColor;varying vec3 vTone;varying float vGrain;
void main(){
 vec2 m=texture2D(map,vUv).rg;
 // Dissolve from the thin edges inwards instead of fading like a decal.
 float body=clamp((m.r-vTone.y)/max(.08,1.-vTone.y),0.,1.);
 float a=body*vColor.a;
 if(a<.004)discard;
 vec3 tint=vColor.rgb*mix(vec3(1.),vec3(.42+.95*m.g,.22+1.35*m.g,.2+1.2*m.g),vGrain);
 // Heat on an opaque mark is lava red; heat on light is nearly white.
 vec3 c=tint+vTone.z*m.g*body*mix(vec3(1.,.30,.04),vec3(1.,.86,.62),smoothstep(.0,.55,vTone.x));
 gl_FragColor=vec4(c*a,min(1.,a)*(1.-vTone.x));
}`

export function particleBatch(scene,capacity){
 const geometry=new T.InstancedBufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3))
 geometry.setIndex([0,1,2,0,2,3])
 const packed=new Float32Array(capacity*STRIDE),pending=new Float32Array(capacity*STRIDE)
 const buffer=new T.InstancedInterleavedBuffer(packed,STRIDE);buffer.setUsage(T.DynamicDrawUsage)
 for(const [name,size,offset] of [['iPos',3,0],['iAxis',3,3],['iColor',4,6],['iShape',4,10],['iTone',3,14]])
  geometry.setAttribute(name,new T.InterleavedBufferAttribute(buffer,size,offset))
 geometry.instanceCount=0
 const map=particleAtlas()
 const material=new T.ShaderMaterial({uniforms:{map:{value:map}},vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
 const mesh=new T.Mesh(geometry,material)
 mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false
 scene.add(mesh)
 let count=0
 const depth=new Float32Array(capacity),order=[]
 function write(x,y,z,ax,ay,az,rgb,alpha,width,turn,tile,mode,add,erode,hot){
  if(count>=capacity||!(alpha>.004)||!(width>0))return
  const n=count++*STRIDE
  pending[n]=x;pending[n+1]=y;pending[n+2]=z;pending[n+3]=ax;pending[n+4]=ay;pending[n+5]=az
  pending[n+6]=rgb[0];pending[n+7]=rgb[1];pending[n+8]=rgb[2];pending[n+9]=alpha
  pending[n+10]=width;pending[n+11]=turn;pending[n+12]=tile;pending[n+13]=mode
  pending[n+14]=add;pending[n+15]=erode;pending[n+16]=hot
 }
 return {
  mesh,capacity,packed,
  get count(){return count},
  begin(){count=0},
  puff(p,size,tile,rgb,alpha,{add=1,erode=0,hot=0,turn=0}={}){write(p.x,p.y,p.z,0,0,0,rgb,alpha,size,turn,tile,0,add,erode,hot)},
  streak(a,b,width,rgb,alpha,{add=1,hot=0,tile=tiles.beam,erode=0}={}){write(a.x,a.y,a.z,b.x-a.x,b.y-a.y,b.z-a.z,rgb,alpha,width,0,tile,1,add,erode,hot)},
  decal(p,normal,size,tile,rgb,alpha,{add=1,erode=0,hot=0,turn=0}={}){write(p.x,p.y,p.z,normal.x,normal.y,normal.z,rgb,alpha,size,turn,tile,2,add,erode,hot)},
  end(camera){
   const e=camera.matrixWorldInverse.elements
   order.length=count
   for(let i=0;i<count;i++){
    const n=i*STRIDE
    // Ground marks always go first. Everything else is sorted back to front.
    depth[i]=pending[n+13]>1.5?-1e6+i:e[2]*pending[n]+e[6]*pending[n+1]+e[10]*pending[n+2]+e[14]
    order[i]=i
   }
   order.sort((a,b)=>depth[a]-depth[b])
   for(let i=0;i<count;i++){
    const n=order[i]*STRIDE
    for(let j=0;j<STRIDE;j++)packed[i*STRIDE+j]=pending[n+j]
   }
   buffer.clearUpdateRanges();buffer.addUpdateRange(0,count*STRIDE);buffer.needsUpdate=count>0
   geometry.instanceCount=count;mesh.visible=count>0
  },
  dispose(){scene.remove(mesh);geometry.dispose();material.dispose();map.dispose()}
 }
}
