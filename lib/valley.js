import {lanes,world} from './atlas.js'
export const sc=.055,X=world*sc,Z=world*sc
export const segments=lanes.flatMap(line=>line.slice(1).map((p,i)=>{
 const a=line[i].x*sc,b=line[i].y*sc,dx=p.x*sc-a,dz=p.y*sc-b
 return {a,b,dx,dz,l:Math.hypot(dx,dz)}
}))
export function pathSample(x,z,out={}){
 let min=1e20
 for(let i=0;i<segments.length;i++){
  const {a,b,dx,dz,l}=segments[i]
  const u=x-a,v=z-b,along=(u*dx+v*dz)/l,m=Math.max(0,Math.min(1,along/l))
  const d=(u-dx*m)**2+(v-dz*m)**2
  if(d<min){min=d;out.i=i;out.run=along;out.side=(v*dx-u*dz)/l}
 }
 out.d=Math.sqrt(min)
 return out
}
const sample={}
export const roadDist=(x,z)=>pathSample(x,z,sample).d
export function river(z){
 const t=z-Z/2
 return X/2+.6*t+3.1*Math.sin(t*.071)+1.05*Math.sin(t*.33)+.35*Math.sin(t*.64)
}
export function fade(a,b,t){
 const f=Math.min(1,Math.max(0,(t-a)/(b-a)))
 return f*f*(3-2*f)
}
export function terrain(x,z,d){
 const edge=Math.max(-x,x-X,-z,z-Z,0)
 const base=.21*Math.sin(x*.22+z*.12)+.26*Math.cos(z*.33-x*.095)+.1*Math.cos(x*.42+z*.3)
 const wild=fade(3.5,9,d)
 const wind=.37*Math.sin(z*.91+x*.17)*Math.sin(x*.56)+.13*Math.cos(z*1.21-x*1.47)
 const hill=base+wild*(.62+wind+.46*Math.cos(x*.24)*Math.sin(z*.33))+
  Math.min(edge,20)*(.23+.12*Math.cos(x*.35)+.09*Math.sin(z*.66))
 const stream=Math.abs(x-river(z))
 const deck=fade(3.4,2.12,d)
 return hill+((.42+.22*fade(3.15,0,stream))*deck-(1-deck)*.65-hill)*fade(4.4,2.12,stream)
}
export function height(x,z){return terrain(x,z,roadDist(x,z))}
export const crossings=[]
for(const {a,b,dx,dz,l} of segments){
 if(a>=river(b)||a+dx<river(b+dz))continue
 let lo=0,hi=1
 for(let i=0;i<15;i++){
  let mid=(lo+hi)/2
  if(a+dx*mid>river(b+dz*mid))hi=mid
  else lo=mid
 }
 crossings.push({x:a+dx*lo,z:b+dz*lo,c:dx/l,s:dz/l})
}

// Test the near edge of a volume against the line from the hero to the lens.
// Sampling at its centre lets projecting roofs cover the player at steep angles.
export function blocksView(eye,focus,obstacle,radius,tall){
 const ux=eye.x-focus.x,uz=eye.z-focus.z,dist=Math.hypot(ux,uz)
 const dx=obstacle.x-focus.x,dz=obstacle.z-focus.z
 if(dist<.01)return Math.hypot(dx,dz)<radius
 const along=(dx*ux+dz*uz)/dist,side=(dx*uz-dz*ux)/dist
 if(along<-.2||side*side>=radius*radius)return false
 const near=Math.max(0,along-Math.sqrt(radius*radius-side*side))
 return near<dist+.25&&focus.y+(eye.y-focus.y)*near/dist<obstacle.y+tall+.33
}
