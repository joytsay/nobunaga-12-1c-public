// All effects use the battlefield projection, including its mirrored camera.
// Brush stamps are shared between casts. No per-particle scene objects.
import {Vector3} from 'three'

const clamp=x=>Math.max(0,Math.min(1,x))
const noise=n=>{
 let h=Math.imul(n,0x21f0aaad)
 h=Math.imul(h^(h>>>16),0x735a2d97)
 return ((h^(h>>>15))>>>0)/4294967296
}
const brushes=new Map()
let density
function cloudMask(){
 // Combine several octaves of smooth noise. The same small mask can be
 // rotated, stretched and tinted without recomputing its density per frame.
 const data=new Uint8Array(64*64)
 const blend=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
 function octave(x,y){
  const ix=x|0,iy=y|0,i=ix+iy*113
  return blend(blend(noise(i),noise(i+1),x-ix),blend(noise(i+113),noise(i+114),x-ix),y-iy)
 }
 for(let i=0;i<data.length;i++){
  const x=((i%64)+.5)/64,y=((i>>6)+.5)/64
  const n=.58*octave(x*6,y*6)+.27*octave(x*13,y*13)+.15*octave(x*31,y*31)
  const edge=1-2*Math.hypot(x-.5,y-.5)
  data[i]=255*clamp((n-.19)*2.2)*clamp(edge*1.9+n*.47-.39)*clamp(edge*5)
 }
 return data
}
function brush(rgb,smoke){
 const name=(smoke?'m':'h')+rgb
 if(brushes.has(name))return brushes.get(name)
 if(typeof document==='undefined')return null
 const c=document.createElement('canvas')
 c.width=c.height=64
 const g=c.getContext('2d')
 if(smoke){
  density??=cloudMask()
  const im=g.createImageData(64,64),[red,green,blue]=rgb.split(',').map(Number)
  for(let i=0;i<density.length;i++){
   const j=4*i
   im.data[j]=red;im.data[j+1]=green;im.data[j+2]=blue;im.data[j+3]=density[i]
  }
  g.putImageData(im,0,0)
 }else{
  const grad=g.createRadialGradient(32,32,0,32,32,32)
  for(const [u,a] of [[0,1],[.13,.80],[.35,.42],[.64,.14],[1,0]])grad.addColorStop(u,'rgba('+rgb+','+a+')')
  g.fillStyle=grad;g.fillRect(0,0,64,64)
 }
 if(brushes.size>=96)brushes.delete(brushes.keys().next().value)
 brushes.set(name,c)
 return c
}

export function brushesFor(ctx,camera,w,h,q,t,small){
 const {spec:{kind:k,rgb},f,p,from:o,duration,seed}=q
 const preview=!!f.preview,age=duration*t
 const dir=Math.atan2(p.z-o.z,p.x-o.x)
 const reach=preview?1.76:q.radius
 const rand=i=>noise(Math.floor(i*1024)+seed)
 const at=(c,a,r,y=0)=>new Vector3(c.x+r*Math.cos(a),c.y+y,c.z+r*Math.sin(a))
 const travel=u=>new Vector3().lerpVectors(o,p,u)
 const point=new Vector3(),focal=h*camera.projectionMatrix.elements[5]/2
 function project(pos){
  point.copy(pos).applyMatrix4(camera.matrixWorldInverse)
  const depth=-point.z
  if(depth<=camera.near||depth>=camera.far)return {x:0,y:0,s:0}
  point.applyMatrix4(camera.projectionMatrix)
  return {x:(1+point.x)*w*.5,y:(1-point.y)*h*.5,s:Math.min(h*.36,focal/depth)}
 }
 function stamp(v,r,color,alpha,rotation,squash,smoke){
  if(alpha<=.003||r<=0)return
  const {x,y,s}=project(v)
  const size=Math.min(r*s,h*(smoke?.46:.63))
  if(size<.3||x< -size||x>w+size||y< -size||y>h+size)return
  const img=brush(color,smoke)
  const a=ctx.globalAlpha
  ctx.globalAlpha=clamp(alpha)*a
  if(img){
   const sy=size*squash
   if(rotation){
    ctx.save();ctx.translate(x,y);ctx.rotate(rotation)
    ctx.drawImage(img,-size,-sy,size*2,sy*2);ctx.restore()
   }else ctx.drawImage(img,x-size,y-sy,size*2,sy*2)
  }else{
   const g=ctx.createRadialGradient(x,y,0,x,y,size)
   g.addColorStop(0,'rgb('+color+')');g.addColorStop(1,'rgba('+color+',0)')
   ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2)
  }
  ctx.globalAlpha=a
 }
 const halo=(v,r,c,a=1,squash=1)=>stamp(v,r,c,a,0,squash,false)
 const mist=(v,r,c,a=1,rotation=0,squash=1)=>stamp(v,r,c,a,rotation,squash,true)
 function face(vertices,color,alpha=1){
  if(alpha<=.003)return
  ctx.beginPath()
  for(let i=0;i<vertices.length;i++){
   const {x,y,s}=project(vertices[i])
   if(!s)return
   if(i===0)ctx.moveTo(x,y)
   else ctx.lineTo(x,y)
  }
  const a=ctx.globalAlpha
  ctx.globalAlpha=a*clamp(alpha)
  ctx.fillStyle=color;ctx.fill();ctx.globalAlpha=a
 }
 // Short ballistic flecks. Sample the same launch direction and velocity on
 // each frame; perspective and gravity determine the changing silhouette.
 function sparks(v,count,r,height,c,life=t,offset=0){
  if(life<0||life>=1)return
  const old=ctx.globalAlpha
  for(let i=0;i<count;i++){
   const j=i*5+offset+351,a=rand(j)*Math.PI*2
   const u=(life-.1*rand(j+1))*(1+rand(j+2)*.3)
   if(u<=0||u>=1)continue
   const reach=r*(.3+.7*rand(j+3)),lift=height*(.22+.78*rand(j+4))
   const pos=s=>at(v,a,reach*s,4*s*(1-s)*lift)
   const {x,y,s}=project(pos(u)),tail=project(pos(Math.max(0,u-.045)))
   if(!s||!tail.s||x<0||y<0||x>w||y>h)continue
   const l=Math.max(.62,Math.min(3,s*(.016+.033*(1-u))))
   const dx=x-tail.x,dy=y-tail.y,m=l/(Math.hypot(dx,dy)||1)
   ctx.fillStyle=i%3?'rgb('+c+')':'#fff2ce'
   ctx.globalAlpha=old*Math.min(1,u*12,2.1*(1-u))
   ctx.beginPath();ctx.moveTo(x+dy*m,y-dx*m);ctx.lineTo(x+dx*.33,y+dy*.33)
   ctx.lineTo(x-dy*m,y+dx*m);ctx.lineTo(tail.x,tail.y);ctx.fill()
  }
  ctx.globalAlpha=old
 }
 return {ctx,k,f,p,o,t,age,duration,small,preview,reach,dir,rgb,seed,at,travel,project,halo,mist,sparks,face,rand}
}
