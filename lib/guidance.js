import {Vector3} from 'three'
import {height,sc} from './valley.js'
import {reach} from './ranges.js'
import {skillLevel} from './heroes.js'
import {tuning} from './studio.js'

// Project the terrain contour rather than drawing a circle in screen pixels.
// Skip segments behind the camera so the low follow view never draws across the sky.
const v=new Vector3()
const angles=Array.from({length:81},(_,i)=>[Math.cos(i*Math.PI/40),Math.sin(i*Math.PI/40)])
export function drawGuidance(ctx,camera,w,h,g,u,preview,time){
 if(!u.hp||g.winSide)return
 ctx.save()
 function circle(a,range,col,alert=false){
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
  ctx.setLineDash(alert?[]:[9,5]);ctx.lineDashOffset=-time*9
  ctx.lineWidth=alert?4:3;ctx.strokeStyle='#0a1018aa';ctx.stroke()
  ctx.strokeStyle=col;ctx.lineWidth=alert?2.5:1.55;ctx.stroke()
 }
 if(tuning['field.towers'])for(const a of g.units){
  if(a.t===u.t||a.speed||!a.hp)continue
  const d=Math.hypot(u.x-a.x,u.y-a.y)
  if(d>a.range+118)continue
  const hot=d<=a.range
  circle(a,a.range,hot?'#ff7259':'#f2ab6ba8',hot)
 }
 if(preview!=null){
  const skill=preview>=0?skillLevel(u,preview):null
  const radius=skill?Math.min(500,(skill.rng||skill.area)/3):u.range
  circle(u,radius,['#79dcff','#92ffcc','#ffbd72'][preview]||'#e8dd9d')
 }
 ctx.restore()
}
