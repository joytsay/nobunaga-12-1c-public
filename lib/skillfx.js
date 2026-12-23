// Draw timed paths in world space. Battle and the small recruitment stage
// use the same projection, with no new WebGL draw calls or texture downloads.
import {Vector3} from 'three'
import {techniques} from './techniques.js'
const tau=Math.PI*2,pi=Math.PI
const durations={leap:.95,skycut:1.48,flurry:1.18,aurora:1.48,swallow:.48,shot:.46,lightning:.49,
 meteor:.49,rain:.83,heal:1.05,smoke:.85,shield:1.25,boomerang:1.04,hook:.64,tornado:.82,orbs:.91}
const family=(name,list)=>Object.fromEntries(list.map(k=>[k,name]))
const families={
 ...family('fire',['cyclone','wheel','rain','meteor','pillar','bomb','fissure','flurry','trail','flameArrow','leap','frenzy','mine','roar','strength']),
 ...family('smoke',['smoke','poison','sleep','trap','web','mirror','ambush','summon','reinforce']),
 ...family('flash',['lightning','storm','orbs','thorns','arrows','blink','flash','stars','chain','shot','barrage','triple','fan']),
 ...family('glow',['heal','aurora','blessing','shield','haste','transform','scope','siphon','recall']),
 ...family('dust',['wave','tornado','crescent','skycut','leaves','petals','launch','rush','thrust','fang','greatFang','swallow','boomerang','hook','parry','arrow'])
}
const travelling=new Set(['wave','fang','greatFang','rush','flash','thrust','arrow','poison','swallow','boomerang','flameArrow','shot'])
export function visual(f,from,p,t){
 const spec=techniques[f.skill]
 const duration=f.pulse?Math.min(.58,durations[spec.kind]||.53):durations[spec.kind]||.72
 return {spec,f,from,p,t,duration}
}
const vertex=new Vector3()
export function drawSkill(ctx,camera,w,h,q,t,small){
 const {spec:{kind:k,rgb},p,from:o,f}=q
 if(t<0||t>=1)return
 const dx=p.x-o.x,dz=p.z-o.z,dir=Math.atan2(dz,dx)
 const reach=Math.min(11,Math.max(1.35,(f.radius||55)*.055))
 const fade=Math.min(1,12*t,4*(1-t)),T=t*t*(3-2*t)
 const px=Math.min(3,Math.max(.66,h/Math.max(1,p.distanceTo(camera.position))*.046))
 const inside=point=>{vertex.copy(point).project(camera);return Math.abs(vertex.z)<1&&Math.abs(vertex.x)<1.8&&Math.abs(vertex.y)<1.8}
 if(!inside(p)&&!inside(o)&&!inside(vertex.lerpVectors(o,p,t)))return
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round'
 const ink='rgb('+rgb+')'
 function path(n,fn,width=1,alpha=1,color=ink){
  ctx.beginPath()
  let connected=false
  for(let i=0;i<=n;i++){
   fn(i/n,vertex)
   vertex.project(camera)
   if(Math.abs(vertex.z)>=1){connected=false;continue}
   const x=(1+vertex.x)*w*.5,y=(1-vertex.y)*h*.5
   if(connected)ctx.lineTo(x,y)
   else ctx.moveTo(x,y)
   connected=true
  }
  ctx.strokeStyle=color;ctx.globalAlpha=fade*alpha*.27;ctx.lineWidth=width*px*3.3;ctx.stroke()
  ctx.globalAlpha=fade*alpha;ctx.lineWidth=width*px;ctx.stroke()
  if(width>=1.55){ctx.strokeStyle='#fff7dd';ctx.lineWidth=width*px*.36;ctx.stroke()}
 }
 const line=(a,b,width,alpha,color)=>path(1,(s,v)=>v.lerpVectors(a,b,s),width,alpha,color)
 const ring=(center,r,y,start=0,span=tau,tilt=0,wid=1,alpha=1)=>path(small?18:32,(s,v)=>{
  const a=start+s*span
  v.set(center.x+r*Math.cos(a),center.y+y+Math.sin(a)*tilt,center.z+r*Math.sin(a))
 },wid,alpha)
 const at=(c,a,r,y=0)=>new Vector3(c.x+Math.cos(a)*r,c.y+y,c.z+Math.sin(a)*r)
 const travel=s=>new Vector3().lerpVectors(o,p,s)
 const ray=(a,b,wide=1.5)=>path(10,(s,v)=>{
  v.lerpVectors(a,b,s)
  const j=Math.sin(s*68+Math.floor(t*10)*5)*.25*Math.sin(pi*s)
  v.x+=j;v.z+=.8*j;v.y+=.55*j
 },wide)
 function fan(n,r,r2,y=0,spin=0,curve=0,width=1.3,center=p){
  for(let i=0;i<n;i++){
   const a=i*tau/n+spin
   line(at(center,a,r,y),at(center,a+curve,r2,y+.32),width,.95)
  }
 }

 // Volumetric layer under the strokes: billowing flame, smoke, flash, glow or dust.
 function body(){
  const family=families[k]
  if(!family)return
  const moving=travelling.has(k)&&!f.pulse,center=moving?travel(k==='boomerang'?Math.sin(pi*t):T):p
  const spread=moving?.45:Math.min(6,reach*(family==='flash'?.25:.7))
  vertex.copy(center).project(camera)
  if(Math.abs(vertex.z)>=1)return
  const cx=(1+vertex.x)*w*.5,cy=(1-vertex.y)*h*.5
  vertex.set(center.x,center.y+1,center.z).project(camera)
  const unit=Math.max(4,Math.min(80,Math.hypot((1+vertex.x)*w*.5-cx,(1-vertex.y)*h*.5-cy)))
  const n=family==='fire'||family==='smoke'?(small?12:24):small?7:14,seed=k.length*7.3
  ctx.save()
  ctx.globalCompositeOperation=family==='smoke'?'source-over':'lighter'
  for(let i=0;i<n;i++){
   const r1=Math.sin(seed+i*12.9898)*43758.5453%1,r2=Math.sin(seed+i*78.233)*12543.17%1
   const life=(t*1.6+Math.abs(r1))%1,a=i*2.399+r2*2
   const d=spread*(.25+.75*Math.abs(r2))*(family==='flash'?life:1)
   vertex.set(center.x+Math.cos(a)*d,center.y,center.z+Math.sin(a)*d).project(camera)
   if(Math.abs(vertex.z)>=1)continue
   const rise=family==='fire'?life*2.2:family==='smoke'?life*1.2:family==='glow'?life*2.8:family==='dust'?life*.8:0
   const x=(1+vertex.x)*w*.5,y=(1-vertex.y)*h*.5-rise*unit
   const size=unit*(family==='fire'?1.9*(1-life*.5):family==='smoke'?1.6+life*1.5:family==='flash'?1.6*(1-life)+.4:family==='glow'?.55:1+life*.7)
   const alpha=fade*(family==='smoke'?.62:family==='fire'?.85:family==='glow'?.9:.5)*Math.sin(pi*life)
   if(alpha<=.01||size<=.5)continue
   const grad=ctx.createRadialGradient(x,y,0,x,y,size)
   const [inner,outer]=family==='fire'?[life<.35?'255,236,150':'255,140,40','200,40,10']:family==='smoke'?['26,14,40','10,6,18']:family==='flash'?['255,255,255',rgb]:[rgb,rgb]
   grad.addColorStop(0,'rgba('+inner+','+alpha+')')
   grad.addColorStop(.45,'rgba('+outer+','+alpha*.55+')')
   grad.addColorStop(1,'rgba('+outer+',0)')
   ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,size,0,tau);ctx.fill()
  }
  if(family==='flash'&&t<.35){
   const g=ctx.createRadialGradient(cx,cy,0,cx,cy,unit*3)
   g.addColorStop(0,'rgba(255,255,255,'+(.7*(1-t/.35))+')');g.addColorStop(1,'rgba('+rgb+',0)')
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,unit*3,0,tau);ctx.fill()
  }
  ctx.restore()
 }
 body()
 switch(k){
  case 'shot':line(o,travel(T),2.8);break
  case 'thorns':
   for(let i=0;i<20;i++){
    const a=i*2.4,r=.4+(i%5)*.42
    line(at(p,a,r),at(p,a,r+.12,Math.sin(pi*t)*(.83+i%4*.3)),1.85)
   }
   break
  case 'hook': case 'siphon': case 'recall':{
   const end=travel(k==='siphon'?1:Math.sin(pi*t))
   if(k==='siphon'){
    for(const sign of [-1,1])path(20,(s,v)=>{
     v.lerpVectors(o,end,s);v.y+=sign*Math.sin(s*15+t*12)*.28
    },1.55)
    for(let j=0;j<3;j++)ring(travel(1-(t+j/3)%1),.22,0)
   }else if(k==='hook'){
    line(o,end,.86)
    for(let j=0;j<8;j++)ring(new Vector3().lerpVectors(o,end,j/8),.11,0,0,tau,.06,1)
    ring(end,.46,.1,dir-1.8,3.6,.23,2.6)
   }else{
    line(o,end,1.5);ring(end,.94,.2,dir-1.5,3,.54,2.3)
   }
   break
  }
  case 'lightning':case 'storm':case 'orbs':case 'arrows':{
   const n=k==='arrows'?8:k==='orbs'?4:k==='storm'?6:1
   for(let j=0;j<n;j++){
    const a=j*tau/n+t*.72
    const spot=at(p,a,k==='orbs'?0:k==='arrows'?reach*(.2+j%4*.18):k==='storm'?reach*T:0)
    const top=at(spot,a,k==='orbs'?2.6:.5,k==='orbs'?1.45:4+j%3)
    if(k==='orbs')ring(top,.26,0,0,tau,.24,2.3)
    if(k==='arrows')line(top.lerp(spot,T),spot,1.6,.85)
    else ray(top,spot,n===1?2.9:1.5)
    if(k==='storm')ray(p,spot)
   }
   if(k==='lightning')ray(o,p,2.2)
   break
  }
  case 'wave':case 'fang':case 'greatFang':case 'rush':case 'flash':case 'thrust':case 'arrow':case 'poison':case 'swallow':case 'boomerang':case 'flameArrow':{
   const u=k==='boomerang'?Math.sin(pi*t):T
   const pos=travel(u)
   if(['wave','fang','greatFang'].includes(k)){
    const r=k==='wave'?1.8+t*2:k==='greatFang'?4.5:2
    for(let i=0;i<(k==='wave'?4:2);i++){
     const mid=at(pos,dir+pi,r*.65+.24*i)
     ring(mid,r-.05*i,i*(k==='wave'?.38:.12),dir-1.23,2.46,k==='wave'?.3:.91,2.7-i*.35,1-i*.18)
    }
   }else if(k==='boomerang'||k==='poison')fan(4,.1,k==='boomerang'?1.5:.6,0,16*t,.7,2,pos)
   else{
    line(travel(Math.max(0,u-.42)),pos,k==='thrust'?3.5:2.1)
    if(k==='rush'||k==='flash')for(const d of [-.46,.46])line(at(o,dir+pi/2,d),at(pos,dir+pi/2,d),1)
    if(k==='swallow'||k==='arrow')for(const side of [-1,1])line(pos,at(pos,dir+pi+side*.7,k==='swallow'?1.32:.62),1.7)
    if(k==='flameArrow')ring(pos,.32,0,0,tau,.36,2)
   }
   break
  }
  case 'rain':case 'meteor':case 'bomb':case 'pillar':case 'fissure':case 'mine':case 'leap':{
   if(!f.pulse&&(k==='bomb'||k==='leap')){
    if(k==='bomb'){
     const pos=travel(T);pos.y+=Math.sin(t*pi)*3
     ring(pos,.34,0,0,tau,.3,3)
    }
    ring(p,reach*(1-.64*t),0,0,tau,0,1.7)
   }else if(k==='mine'&&!f.pulse)ring(p,.66,0,0,tau,.1,2.4)
   else if(k==='fissure'){
    for(let j=0;j<7;j++)ray(p,at(p,j*tau/7,reach*t,.4),1.8)
   }else if(k==='rain'||k==='meteor'){
    for(let i=0;i<(k==='rain'?6:3);i++){
     const a=i*2.4+(f.remaining||0),r=reach*(i%3)*.29
     const y=7*(1-Math.min(1,Math.max(0,t*1.5-.15*(i%3))))
     line(at(p,a,r+y*.36,y),at(p,a,r+y*.36+.55,y+1.74),k==='meteor'?4:2.45)
     if(y<1)ring(at(p,a,r),1.25*t,.08,0,tau,0,1.6)
    }
   }else{
    ring(p,reach*T,0,0,tau,0,3)
    for(let j=0;j<9;j++){
     const a=j*2.4,r=k==='pillar'?.82:t*reach*.65
     line(at(p,a,r),at(p,a,r*1.4,(k==='pillar'?6:3.5)*Math.sin(pi*t)),2.3)
    }
   }
   break
  }
  case 'heal':case 'aurora':case 'blessing':case 'shield':case 'trap':case 'web':case 'scope':case 'sleep':{
   const r=k==='heal'||k==='aurora'?reach: k==='web'?Math.max(2,reach):1.46
   ring(p,r*(.65+.35*T),.1,0,tau,0,1.4)
   if(k==='web'||k==='trap'){
    for(let j=1;j<=3;j++)ring(p,r*j/4,.09)
    fan(8,0,r,.03,0,0,.84)
   }else if(k==='scope')fan(4,.58,2,.25)
   else if(k==='shield'){
    for(let j=0;j<3;j++)ring(p,r,1,j*tau/3+t*5,4.9,j-1,1.65)
   }else if(k==='sleep'){
    for(let j=0;j<3;j++)ring(p,.28+j*.15,.6+j*.48+t,t*6,4.8,.14,1.45)
   }else for(let j=0;j<8;j++){
    const a=j*2.4,d=r*(.2+j%4*.18)
    const y=k==='aurora'?5.7*(1-t):1.7*t
    const base=at(p,a,d,y)
    if(k==='aurora')line(at(p,a,d),base,2.25,.78,j%2?'#99bcff':ink)
    else{
     line(at(base,0,0,.4),at(base,0,0,-.4),1.8)
     line(at(base,0,.4),at(base,pi,.4),1.8)
    }
   }
   break
  }
  case 'crescent':case 'wheel':case 'cyclone':case 'tornado':case 'frenzy':case 'trail':{
   const wind=k==='cyclone'||k==='tornado'
   for(let i=0;i<(wind?6:3);i++){
    const a=t*8+i*2
    const r=k==='tornado'?.63+i*.54:k==='cyclone'?1.7+i*.31:k==='trail'?.8:(.5+t*.53)*reach*.78
    ring(p,r,wind?.54*i:.26*i,a,k==='crescent'?3.4:4.65,wind?.35:.22+i*.2,2.65-i*.19)
   }
   break
  }
  case 'stars':case 'leaves':case 'petals':case 'fan':case 'barrage':case 'triple':{
   if(k==='barrage'){
    for(let i=0;i<4;i++){
     const target=f.hits?.[i]
     const end=target?new Vector3(target.x*.055,p.y+.7,target.y*.055):at(p,i*pi/2,reach,.5)
     const u=Math.min(1,Math.max(0,t*2-i/3))
     if(u>0)line(travel(0).lerp(end,Math.max(0,u-.35)),travel(0).lerp(end,u),2)
    }
   }else if(k==='triple'||k==='fan'){
    for(let i=-1;i<=1;i++)line(at(p,dir+i*.46,.6,.62),at(p,dir+i*.46,1+t*3,.8),1.9)
   }else if(k==='stars')fan(18,3.6*(1-t)+.32,3.6*(1-t)+.88,.36,t*2,.2,1.7)
   else fan(k==='leaves'?14:10,t*reach*.74,t*reach,.72,T*3,k==='leaves'?.32:.11,1.65)
   break
  }
  case 'parry':case 'ambush':case 'flurry':case 'chain':case 'skycut':case 'launch':{
   const n=k==='parry'||k==='launch'?2:k==='chain'?3:5
   for(let i=0;i<n;i++){
    const a=i*2.4,r=k==='launch'?1.45:1.86
    const mid=k==='skycut'?3*Math.sin(pi*t):k==='launch'?t*2:.75
    const u=Math.min(1,Math.max(0,t*1.8-i/n))
    if(u>0)line(at(p,a,r,mid-1+2*u),at(p,a+pi,r,mid+2*u),2.35,1-u*.65)
   }
   break
  }
  case 'mirror':case 'smoke':case 'blink':case 'summon':case 'reinforce':{
   const count=k==='reinforce'?2:k==='mirror'?3:1
   for(const center of k==='smoke'||k==='blink'?[o,p]:[p]){
    for(let i=0;i<count;i++){
     const v=at(center,i*tau/count,count>1?t*1.7:0)
     for(let j=0;j<3;j++)ring(v,(1-t*.65)+.15*j,j*.28+1.9*t,t*6+j,4.6,.26,1.4)
    }
   }
   break
  }
  case 'haste':case 'roar':case 'transform':case 'strength':{
   const r=k==='roar'?4.35*T:1.28
   ring(p,r,.15,0,tau,0,1.65)
   for(let i=0;i<8;i++){
    const a=i*tau/8
    line(at(p,a,r,.2),at(p,a+.42,r*.87,1.2+(k==='transform'?2.5:1.2)*t),1.6)
   }
   break
  }
  default:break
 }
 ctx.restore()
}
