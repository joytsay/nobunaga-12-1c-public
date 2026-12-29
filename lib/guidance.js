import {Vector3} from 'three'
import {height,sc} from './valley.js'
import {reach} from './ranges.js'
import {skillLevel} from './heroes.js'
import {items} from './gear.js'
import {lanes} from './arena.js'
import {tuning} from './studio.js'

// Project the terrain contour rather than drawing a circle in screen pixels.
// Skip segments behind the camera so the low follow view never draws across the sky.
const v=new Vector3()
const angles=Array.from({length:81},(_,i)=>[Math.cos(i*Math.PI/40),Math.sin(i*Math.PI/40)])
export function drawGuidance(ctx,camera,w,h,g,u,preview,time,hover=null){
 if(!u.hp||g.winSide)return
 ctx.save()
 function circle(a,range,col,alert=false,fill=null){
  if(!range)return
  ctx.beginPath()
  let connected=false
  for(const [dx,dz] of angles){
   const x=(a.x+dx*range)*sc,z=(a.y+dz*range)*sc
   v.set(x,height(x,z)+.115,z).project(camera)
   if(Math.abs(v.z)>1||Math.abs(v.x)>2||Math.abs(v.y)>2){connected=false;continue}
   const px=(1+v.x)*w/2,py=(1-v.y)*h/2
   if(connected)ctx.lineTo(px,py)
   else ctx.moveTo(px,py)
   connected=true
  }
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  ctx.setLineDash(alert?[]:[9,5]);ctx.lineDashOffset=-time*9
  ctx.lineWidth=alert?4:3;ctx.strokeStyle='#0a1018aa';ctx.stroke()
  ctx.strokeStyle=col;ctx.lineWidth=alert?2.5:1.55;ctx.stroke()
 }
 // A projected ground band, for line skills such as 遠雷遙.
 function band(a,b,width,col,fill){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*width/2,ny=dx/len*width/2
  const pts=[]
  for(let i=0;i<=12;i++){const f=i/12;pts.push([a.x+dx*f+nx,a.y+dy*f+ny])}
  for(let i=12;i>=0;i--){const f=i/12;pts.push([a.x+dx*f-nx,a.y+dy*f-ny])}
  ctx.beginPath();let drawn=0
  for(const [px0,py0] of pts){
   const x=px0*sc,z=py0*sc
   v.set(x,height(x,z)+.115,z).project(camera)
   if(Math.abs(v.z)>1)continue
   const px=(1+v.x)*w/2,py=(1-v.y)*h/2
   drawn++?ctx.lineTo(px,py):ctx.moveTo(px,py)
  }
  if(drawn<3)return
  ctx.closePath();ctx.fillStyle=fill;ctx.fill()
  ctx.setLineDash([]);ctx.lineWidth=4;ctx.strokeStyle='#0a1018aa';ctx.stroke()
  ctx.strokeStyle=col;ctx.lineWidth=2.2;ctx.stroke()
 }
 if(tuning['field.towers'])for(const a of g.units){
  if(a.t===u.t||a.speed||!a.hp)continue
  const d=Math.hypot(u.x-a.x,u.y-a.y)
  if(d>a.range+118)continue
  const hot=d<=a.range
  circle(a,a.range,hot?'#ff7259':'#f2ab6ba8',hot)
 }
 if(preview!=null){
  const skill=preview>=10?u.bag[preview-10]&&items[u.bag[preview-10].i].skill:preview>=0?skillLevel(u,preview):null
  if(!skill){circle(u,u.range,'#e8dd9d')}
  else{
   // Same reach the host uses in cast(): never shorter than the basic attack.
   const reachR=skill.map?0:skill.rng?Math.max(u.range,Math.min(500,skill.rng/3)):0
   const area=(skill.area||0)/3
   const line=skill.aim==='line'
   if(reachR&&!line)circle(u,reachR,'#5fff18',true)
   let at=reachR?null:u
   if(reachR&&hover){
    const d=Math.hypot(hover.x-u.x,hover.y-u.y)||1,f=Math.min(1,reachR/d)
    at={x:u.x+(hover.x-u.x)*f,y:u.y+(hover.y-u.y)*f}
   }else if(reachR){
    const gap=a=>Math.hypot(a.x-u.x,a.y-u.y)
    at=g.units.find(a=>a.id===u.focus&&a.hp&&a.t!==u.t&&gap(a)<=reachR)
     ||g.units.filter(a=>a.hp&&a.t!==u.t&&a.speed&&gap(a)<=reachR).sort((a,b)=>gap(a)-gap(b))[0]
   }
   if(line){
    // Aim at the pointer, else the likely target, else down the road to the enemy keep.
    const to=at||lanes[1][(1-u.t)*4]
    const d=Math.hypot(to.x-u.x,to.y-u.y)||1
    band(u,{x:u.x+(to.x-u.x)/d*reachR,y:u.y+(to.y-u.y)/d*reachR},Math.max(24,area*(skill.base==='P17'?1:2)),'#5fff18','rgba(110,255,60,.14)')
   }
   else if(at&&area)circle(at,area,'#b4ff7a',false,'rgba(110,255,60,.13)')
   else if(!reachR&&!area)circle(u,u.range,'#5fff18')
  }
 }
 ctx.restore()
}
