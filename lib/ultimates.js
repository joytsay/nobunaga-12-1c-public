// Ultimates for the WebGL battlefield. Every emitter is a pure function of the
// spell's seed and age: each particle has its own birth, lifetime, three-stage
// colour and size, and stays where it was released after its source moves on.
import * as T from 'three'
import {particleBatch,tiles} from './particles.js'
import {height} from './valley.js'

const V=T.Vector3,tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>1-(1-clamp(x))**3
const mix=(a,b,t)=>a+(b-a)*t
const hash=n=>{let h=Math.imul(n|0,0x21f0aaad);h=Math.imul(h^(h>>>16),0x735a2d97);return ((h^(h>>>15))>>>0)/4294967296}
const fires=[[1,.52,.12],[.92,.22,.025],[.34,.035,.012]],soot=[.10,.085,.08],dust=[.36,.30,.22]
const tones=rgb=>rgb.split(',').map(x=>x/255)
const pale=(c,u=.6)=>c.map(x=>mix(x,1,u))
const ramp=(keys,u)=>{const i=u<.42?0:1,f=i?(u-.42)/.58:u/.42;return keys[i].map((x,j)=>mix(x,keys[i+1][j],f))}
const up=new V(0,1,0)

function emitter(b,q,age,detail){
 const {p,from:o,f,seed}=q,unit=f.preview?.47:1
 const rand=i=>hash(Math.floor(i*1024)+seed)
 const at=(c,a,r,y=0)=>new V(c.x+Math.cos(a)*r,c.y+y,c.z+Math.sin(a)*r)
 const some=n=>Math.max(2,Math.round(n*detail))
 const floor=(v,lift=.12)=>{if(!f.preview)v.y=height(v.x,v.z)+lift;return v}
 const slope=v=>f.preview?up:new V(height(v.x-.8,v.z)-height(v.x+.8,v.z),1.6,height(v.x,v.z-.8)-height(v.x,v.z+.8)).normalize()
 const e={b,q,f,p,o,age,unit,detail,rand,at,some,floor,reach:f.preview?1.76:q.radius,dir:Math.atan2(p.z-o.z,p.x-o.x),tint:tones(q.spec.rgb)}
 e.glow=(v,r,rgb,alpha,hot=.5)=>b.puff(v,r,tiles.glow,rgb,alpha,{hot})
 e.mark=(v,r,tile,rgb,alpha,opt)=>b.decal(v,slope(v),r,tile,rgb,alpha,opt)
 e.flame=(v,u,size,i,keys=fires,power=1)=>{
  if(u<=0||u>=1)return
  b.puff(v,size*(.55+.75*Math.sqrt(u)),i%3?tiles.flame:tiles.plume,ramp(keys,u),power*.62*clamp(u*7)*clamp((1-u)*3),
   {erode:.16+.66*u*u,hot:.42*clamp(1-u*1.9),turn:i%3?i*2.4+(i%2?1:-1)*u*1.3:(rand(i)-.5)*.8,add:.62-.3*u})
 }
 e.smoke=(v,u,size,i,rgb=soot,power=.5)=>{
  if(u<=0||u>=1)return
  b.puff(v,size*(.6+.9*ease(u)),tiles.smoke,rgb,power*clamp(u*5)*clamp((1-u)*1.7),{add:0,erode:.62*u*u,turn:i*2.4+u*.7*(i%2?1:-1)})
 }
 // Ballistic embers draw the segment travelled during the last few hundredths
 // of a second, so fast ones become streaks and slow ones shrink to points.
 e.embers=(c,t,n,r,lift,rgb,key=0,life=.9)=>{
  for(let i=0,m=some(n);i<m;i++){
   const k=key+i*4,own=life*(.45+.55*rand(k)),s=(t-.08*rand(k+1))
   if(s<=0||s>=own)continue
   const a=rand(k+2)*tau,v=r*(.35+.65*rand(k+3))/own,w=lift*(.8+1.6*rand(k+1))/own,g=2.1*w/own
   const pos=x=>at(c,a,v*x*(1-.28*x/own),w*x-.5*g*x*x)
   const u=s/own,head=pos(s),tail=pos(Math.max(0,s-.055))
   b.streak(tail,head,.055*unit*(1.5-u),rgb,clamp((1-u)*2.4),{hot:.9*(1-u)})
   if(i%4===0)e.glow(head,.24*unit,rgb,.5*(1-u),1)
  }
 }
 e.wave=(v,t,life,r,rgb,power=1)=>{
  const u=t/life
  if(u<=0||u>=1)return
  e.mark(v,r*(.22+1.08*ease(u)),tiles.ring,rgb,power*(1-u)**1.6,{hot:.8*(1-u)})
 }
 e.scorch=(v,t,life,r,i=0)=>{
  const u=t/life
  if(u<=0||u>=1)return
  e.mark(v,r,tiles.scorch,[.018,.013,.012],.66*clamp(t*14)*clamp((1-u)*2.2)*(r>6?.6:1),{add:0,hot:1.6*clamp(1-u*1.7),turn:i*2.4+rand(i+7)})
 }
 e.burst=(c,t,{r,lift,n,key=0,mark=true,rgb=[1,.45,.12]})=>{
  if(t<=0)return
  if(mark)e.scorch(c,t,1.9,r*1.15,key)
  if(t<.16){const u=t/.16;e.glow(at(c,0,0,lift*.22),Math.min(r,lift*1.3)*(.8+u*.6),[1,.58,.2],.8*(1-u)**1.5,.9)}
  e.mark(c,r*1.9,tiles.glow,rgb,.38*clamp(1-t*1.5))
  e.wave(c,t,.5,r*1.45,[1,.5,.17],.6)
  for(let i=0,m=some(n);i<m;i++){
   const k=key*31+i,depth=rand(k+3),birth=.13*rand(k+90),life=.42+.42*rand(k+41),u=(t-birth)/life
   if(u<=0||u>=1)continue
   const push=1-Math.exp(-4.2*u),a=i*2.4+rand(k)*.8
   e.flame(at(c,a,r*(.12+.82*depth)*push,lift*(1.05-.72*depth)*push+.35*lift*u*u),u,Math.min(r,lift)*(.42+.36*rand(k+17)),i)
  }
  for(let i=0,m=some(n*.55);i<m;i++){
   const k=key*31+i+400,u=(t-.16-.2*rand(k))/(.85+.55*rand(k+5)),push=ease(u)
   e.smoke(at(c,i*2.4+1,r*(.2+.62*rand(k+2))*push,lift*(.35+.75*rand(k+8))*push+lift*.5*Math.max(0,u)),u,Math.min(r,lift)*(.48+.4*rand(k+9)),i)
  }
  e.embers(c,t,n*.9,r*1.7,lift*.85,[1,.52,.14],key*50+900)
 }
 return e
}

function vortex(e){
 const {age,unit,rand,at,p,some,q}=e,spin=q.spec.kind==='cyclone',span=spin?1:.8,r=e.reach*(spin?.9:.8)
 const held=clamp(1-(age-span)*3)
 e.mark(p,r*1.25,tiles.glow,[1,.27,.05],.6*held*clamp(age*8))
 e.wave(p,age,.75,r*1.1,[1,.42,.12],.7)
 if(!q.f.pulse)e.scorch(p,age,1.8,r)
 for(let i=0,n=some(spin?150:96);i<n;i++){
  const birth=(i+rand(i))/n*span,life=.38+.36*rand(i+300),u=(age-birth)/life
  if(u<=0||u>=1)continue
  // Three arms sweep round while the flames they leave behind drift out.
  const arm=i%3,w=rand(i+600),a=birth/span*tau*(spin?1:1.25)+arm*tau/3-.55*w+.85*u
  const radius=r*(.42+.58*w)*(spin?1:.35+.65*ease(birth/span+.25))+.5*u*unit
  const v=at(p,a,radius,unit*(.25+(.9+2.3*rand(i+900))*u*(spin?1:.5)))
  e.flame(v,u,unit*(.75+.75*rand(i+120)),i)
  if(i%5===0)e.smoke(at(v,a,.2,unit*.9),u,unit*1.25,i,soot,.34)
 }
 for(let i=0,n=some(34);i<n;i++){
  const birth=rand(i+40)*span,u=(age-birth)/.6
  if(u<=0||u>=1)continue
  const a=s=>birth/span*tau+i*2.4+3.2*s,v=s=>at(p,a(s),r*(.5+.5*rand(i+70)+.18*s),unit*(.3+3.4*rand(i+80)*s))
  e.b.streak(v(Math.max(0,u-.09)),v(u),.055*unit,[1,.55,.16],clamp((1-u)*2),{hot:.9})
 }
}

function shower(e){
 const {q,f,p,age,at,rand,unit,floor}=e,heavy=q.spec.kind==='meteor',count=heavy?1:3,size=(f.preview?.49:1)*(heavy?1.35:1)
 const spot=(wave,i)=>floor(at(p,wave*2.4+i*tau/count,e.reach*(.16+.49*Math.abs(Math.sin(wave*2.2+i)))))
 function drop(v,t,key){
  // t is zero at contact. Trails keep burning in the air after the rock lands.
  const flight=heavy?.42:.38,a=.42+rand(key)*.5,path=s=>at(v,a,-s*(heavy?9:6.5)*size,-s*(heavy?22:20)*size)
  if(t<-flight||t>.45)return
  if(t<0){
   const head=path(t)
   e.b.puff(head,size*.62,tiles.smoke,[.12,.05,.03],.95,{add:0,hot:1.1,turn:t*9})
   e.glow(head,size*1.55,[1,.45,.10],.95,1.2)
   e.b.streak(path(t-.11),head,size*.62,[1,.42,.08],.7,{hot:.9})
   e.mark(v,size*1.7,tiles.glow,[1,.3,.06],.55*(1+t/flight))
  }
  for(let i=0,n=e.some(heavy?15:9);i<n;i++){
   const s=-flight*(1-i/n),u=(t-s)/.42
   if(u<=0)continue
   const c=path(s);c.x+=(rand(key+i)-.5)*.5*size;c.y+=.8*u*size
   e.flame(c,u,size*(.72-.25*u),i+key)
   if(i%3===0)e.smoke(c,(t-s)/.8,size*.8,i,soot,.42)
  }
 }
 const land=(v,t,key)=>e.burst(v,t,{r:size*1.7,lift:size*2.1,n:heavy?24:15,key})
 if(f.preview){for(let i=0;i<3;i++){const v=spot(2+i,0),t=age-.42-i*.2;drop(v,t,i*20);land(v,t,i)}return}
 const wave=f.remaining??(heavy?46:7),gap=heavy?.2:.8
 for(let i=0;i<count;i++){
  if(f.pulse)land(spot(wave,i),age,i)
  // Meteors spend two beats in the air. The opening cast supplies both.
  if(heavy){
   if(wave>2)drop(spot(wave-2,i),age-.4,60+i)
   if(!f.pulse)drop(spot(wave-1,i),age-.2,30+i)
  }else if(wave>1)drop(spot(wave-1,i),age-(f.pulse?gap:.2),30+i*25)
 }
}

function eruption(e){
 const {q,f,p,o,age,at,rand,unit,some,floor}=e,k=q.spec.kind,r=e.reach
 const windup=f.preview?.31*q.duration:q.duration,t=f.preview?age-windup:f.pulse?age:-1
 if(t<0||!f.pulse&&!f.preview){
  const u=age/windup
  if(u>=1)return
  if(k==='bomb'){
   const path=s=>{const c=o.clone().lerp(p,s);c.y+=unit*16*s*(1-s);return c},c=path(u)
   e.b.puff(c,unit*.5,tiles.smoke,[.07,.05,.045],1,{add:0,hot:.7,turn:u*8})
   e.glow(at(c,0,0,unit*.35),unit*.95,[1,.55,.15],.9,1.3)
   for(let i=0,n=some(16);i<n;i++){const s=u-i/n*.34;if(s>0){const v=path(s);v.y+=.5*(u-s)*unit;e.flame(v,(u-s)/.34,unit*.42,i);if(i%3===0)e.smoke(v,(u-s)/.36,unit*.7,i,soot,.4)}}
  }
  const ring=k==='mine'?unit*1.3:r*.8
  e.mark(p,ring*(1.25-.35*u),tiles.ring,[1,.36,.08],.75*u,{hot:.4,turn:-u*2})
  e.mark(p,ring,tiles.glow,[1,.25,.04],.55*u)
  for(let i=0,n=some(18);i<n;i++){
   const s=(u*1.7+rand(i))%1,a=i*2.4+s
   e.b.streak(at(p,a,ring*(1.05-s),unit*.2),at(p,a+.12,ring*(.92-s*.9),unit*(.3+.5*s)),.05*unit,[1,.5,.13],u*Math.sin(s*Math.PI),{hot:.7})
  }
  return
 }
 if(k==='fissure'){
  const minor=f.pulse&&f.remaining!==1,lift=unit*(minor?1.4:3.1)
  if(!minor)e.wave(p,t,.6,r*1.25,[1,.5,.18])
  e.scorch(p,t,minor?1.2:2.1,r*1.1)
  for(let i=0,n=some(minor?9:15);i<n;i++){
   const v=floor(at(p,i*2.4,r*(.12+.78*Math.sqrt(rand(i)))),.05),s=t-.32*rand(i+20)
   if(s<=0)continue
   e.mark(v,unit*1.7,tiles.glow,[1,.33,.06],.7*clamp(1-s*1.4))
   for(let j=0,m=some(minor?4:7);j<m;j++){const u=(s-j*.045)/(.45+.2*rand(i+j));e.flame(at(v,j*2.4,.35*unit*u,lift*(.2+.9*rand(i*9+j))*ease(u)),u,unit*(.95-.3*u),i+j)}
   if(!minor)e.smoke(at(v,i,.3,lift*.9*ease(s)),(s-.15)/1.1,unit*1.4,i)
  }
  e.embers(p,t,minor?14:44,r,lift*1.1,[1,.55,.15],3000,1.1)
  return
 }
 if(k==='pillar'){
  e.burst(p,t,{r:r*.8,lift:unit*2.7,n:26})
  for(let i=0,n=some(64);i<n;i++){
   const birth=.62*rand(i+50),u=(t-birth)/(.42+.2*rand(i+9)),a=i*2.4+u*2.6
   e.flame(at(p,a,unit*(.45+.55*rand(i+3))*(1+.5*u),unit*(.3+7.4*ease(u)*(.55+.45*rand(i+5)))),u,unit*(1.25-.35*u),i)
  }
  const beam=clamp(t*12)*clamp((.75-t)*3)
  e.b.streak(p,at(p,0,0,unit*8.5),unit*1.5,[1,.33,.06],.5*beam);e.b.streak(p,at(p,0,0,unit*7.5),unit*.5,[1,.75,.38],.65*beam,{hot:.8})
  return
 }
 const huge=k==='bomb'||k==='leap',size=unit*(k==='mine'?2.5:huge?3.6:k==='trail'?1.5:3)
 e.burst(p,t,{r:Math.min(r*.86,unit*7.5),lift:size,n:k==='trail'?16:huge?64:36})
 if(!huge)return
 e.wave(p,t-.1,.75,r*1.3,[.85,.62,.4],.4)
 // Jets of soil arc over the fire and drag dust behind them.
 for(let i=0,n=some(9);i<n;i++)for(let j=0;j<4;j++){
  const s=t-.035*j,u=s/.85,a=i*tau/9+rand(i)*.5
  if(u<=0||u>=1)continue
  const v=at(p,a,r*(.45+.5*rand(i+60))*u,unit*(9+6*rand(i+61))*u*(1-u))
  if(j)e.smoke(v,u,unit*(.5+.22*j),i+j,dust,.42)
  else e.flame(v,.2+.8*u,unit*.7,i)
 }
}

const electric=(e,a,b,width,rgb,power,key,{steps=9,wild=.16,branches=0}={})=>{
 if(power<=.01)return
 const n=Math.max(3,steps),length=a.distanceTo(b),path=[]
 for(let i=0;i<=n;i++){
  const v=a.clone().lerp(b,i/n),bend=Math.min(1,3*Math.sin(Math.PI*i/n))*length*wild
  // Broad wandering of the channel, with a finer jagged step on top.
  const wander=j=>{const s=i/4,k=Math.floor(s);return mix(e.rand(key+k*3+j),e.rand(key+k*3+3+j),s-k)-.5}
  if(i&&i<n){v.x+=bend*(1.05*wander(0)+.42*(e.rand(key+i*3+90)-.5));v.y+=.22*bend*(e.rand(key+i*3+91)-.5);v.z+=bend*(1.05*wander(2)+.42*(e.rand(key+i*3+92)-.5))}
  path.push(v)
 }
 for(let i=0;i<n;i++){
  const u=path[i],v=path[i+1],w=width*(.75+.5*e.rand(key+i+70))
  e.b.streak(u,v,w*5.5,rgb,.26*power);e.b.streak(u,v,w*1.7,rgb,.85*power);e.b.streak(u,v,w*.62,[.94,.98,1],power,{hot:.5})
  if(i%3===1)e.glow(v,w*4,rgb,.22*power)
 }
 for(let i=0;i<branches;i++){
  const root=path[1+Math.floor(e.rand(key+200+i)*(n-2))],s=length*(.16+.2*e.rand(key+210+i))
  const tip=e.at(root,e.rand(key+220+i)*tau,s*.8,-s*.75)
  electric(e,root,tip,width*.5,rgb,power*.62,key+300+i*40,{steps:5,wild:.26})
 }
}
function thunder(e,c,t,scale,key){
 if(t<=0)return
 const {at,rand}=e,rgb=e.tint,cool=pale(rgb,.35)
 // Leader, return stroke and one re-strike share a channel; only the return
 // stroke is full brightness. The geometry changes between strokes.
 const strokes=[[0,.045,.4],[.045,.17,1],[.2,.09,.72]]
 let flash=0
 for(const [i,[start,life,power]] of strokes.entries()){
  const u=(t-start)/life
  if(u<0||u>=1)continue
  const now=power*(1-u)**.65;flash=Math.max(flash,now)
  electric(e,at(c,rand(key)*tau,1.9*scale,11*scale),c,.085*scale,rgb,now,key+i*500,{steps:22,wild:.17,branches:i?e.some(6):1})
 }
 if(flash){
  e.glow(at(c,0,0,.4*scale),2.2*scale*(.7+.3*flash),cool,.8*flash,1.1)
  e.mark(c,4.6*scale,tiles.glow,rgb,.6*flash)
 }
 e.scorch(c,t,1.5,1.35*scale,key)
 e.wave(c,t-.045,.42,2.9*scale,rgb,.55)
 // Residual current crawls across the ground after the column is gone.
 const crawl=clamp((t-.05)*20)*clamp((.62-t)*3)
 for(let i=0,n=e.some(6);i<n;i++){
  const beat=Math.floor(t*17+i*.37),power=crawl*(rand(key+beat*7+i)>.38?.8:0),a=i*tau/n+rand(key+beat+i*3)
  electric(e,at(c,a,.25*scale,.15*scale),e.floor(at(c,a+.5,scale*(1.2+1.3*rand(key+beat+i)),.1),.14),.032*scale,rgb,power,key+beat*31+i*9,{steps:5,wild:.38})
 }
 e.embers(c,t-.045,20,2.7*scale,1.6*scale,pale(rgb,.5),key+4000,.6)
 for(let i=0;i<5;i++)e.smoke(at(c,i*1.3,.5*scale*ease(t),scale*(.3+1.1*t)),(t-.1-.04*i)/.9,.75*scale,i,[.16,.18,.22],.3)
}
function storm(e){
 const {q,f,p,age,at,rand,reach,some}=e,k=q.spec.kind,scale=f.preview?.5:1
 if(k==='lightning')return thunder(e,p,age,scale,8)
 if(k==='orbs'){
  const r=f.preview?1.38:f.pulse?reach*.58:4.33,u=age/q.duration
  if(u<1){
   const spots=[0,1,2,3].map(i=>at(p,i*tau/4+u*1.41+(4-(f.remaining||4))*1.41,r*(1-.53*u**3),scale*(2.4-.94*u)))
   const power=clamp(u*8)*clamp((1-u)*4)
   for(const [i,v] of spots.entries()){
    e.glow(v,scale*1.15,e.tint,power,1.5)
    for(let j=0;j<some(6);j++){const s=(age*2.4+rand(i*9+j))%1;e.flame(at(v,j*2.4+age*6,.3*scale*s,.7*scale*s),s,.6*scale,j,[pale(e.tint,.5),e.tint,[.3,.02,.05]],power)}
    electric(e,v,spots[(i+1)%4],.04*scale,e.tint,power*.8,Math.floor(age*18)*37+i*60,{steps:7,wild:.22})
   }
   e.mark(p,r*1.3,tiles.ring,e.tint,.5*power,{turn:age*2})
  }
  if(f.pulse||f.preview)thunder(e,p,age-.04,scale,2)
  return
 }
 for(let i=0,n=some(6);i<n;i++){
  const hit=f.hits?.[i],spot=e.floor(at(p,i*2.4,reach*(.29+.61*rand(i))),.2)
  if(hit){spot.set(hit.x*.055,0,hit.y*.055);e.floor(spot,.2)}
  thunder(e,spot,age-i*.077,scale*.8,i*97+3)
 }
}

// Swept ribbon: layered soft streaks follow the blade, tapering at both ends.
function slash(e,c,a,r,arc,tilt,u,rgb,power=1){
 if(u<=0||u>=1)return
 const n=e.detail<1?12:26,sin=Math.sin(tilt),cos=Math.cos(tilt),head=ease(u*1.9),tail=ease((u-.34)*1.35),bright=power*clamp((1-u)*2.6)
 const point=(s,k)=>{const b=(s-.5)*arc,x=Math.cos(b)*r*k,z=Math.sin(b)*r*k;return e.at(e.at(c,a,x),a+Math.PI/2,z*cos,z*sin)}
 for(let i=0;i<n;i++){
  const s=mix(tail,head,i/n),t=mix(tail,head,(i+1.03)/n),w=r*.2*Math.sin(Math.PI*clamp((i+.7)/n))**.7*(.35+.65*i/n)
  if(t-s<.001)break
  e.b.streak(point(s,.9),point(t,.9),w*1.9,rgb,.34*bright);e.b.streak(point(s,.97),point(t,.97),w*.85,rgb,.75*bright)
  e.b.streak(point(s,1),point(t,1),w*.26,pale(rgb,.8),bright*(.3+.7*i/n),{hot:.7})
 }
 if(head<1)e.glow(point(head,1),r*.19,pale(rgb,.5),.8*bright,1)
}
function blades(e){
 const {q,f,p,o,age,at,rand,unit,dir,some}=e,k=q.spec.kind,t=age/q.duration,rgb=e.tint
 const lift=(v,y)=>at(v,0,0,y)
 if(k==='greatFang'){
  const u=clamp(t*1.25),c=lift(o.clone().lerp(p,ease(u)),.25),r=4*unit
  for(const [i,tilt] of [.82,-.5,1.35].entries())slash(e,at(c,dir,-r*.7),dir,r*(1-.12*i),2.7,tilt,.2+.72*t,rgb,.95-.2*i)
  for(let i=0,n=some(38);i<n;i++){
   const s=rand(i)*.8,v=(t-s)/.42
   if(v<=0||v>=1)continue
   const root=at(o.clone().lerp(p,ease(s*1.25)),dir+Math.PI/2,(rand(i+5)-.5)*3.2*unit,(rand(i+9)-.2)*2*unit)
   e.b.streak(root,at(root,dir,unit*(.5+1.8*(1-v))),.05*unit,pale(rgb,.4),.8*(1-v),{hot:.5})
   if(i%3===0)e.smoke(at(root,dir,v,-.4),v,unit*1.1,i,pale(rgb.map(x=>x*.55),.15),.34)
  }
  const hit=age-q.duration*.62
  if(hit>0){e.wave(p,hit,.45,3.6*unit,pale(rgb,.4));e.embers(p,hit,34,3.4*unit,2*unit,pale(rgb,.4),700,.65)}
  if(hit>0&&hit<.2)e.glow(p,2.8*unit*(1-hit*3),pale(rgb,.5),1-hit*5,1.5)
  return
 }
 const aerial=k==='skycut',fire=k==='flurry',n=aerial?8:f.pulse?2:f.preview?6:3
 const high=aerial?12*t*(1-t):.07,r=(aerial?2.75:2.25)*(f.preview?.77:1)
 const center=lift(p,(t<1?high:0)+(aerial?0:.78*unit)),shades=fire?[1,.42,.1]:rgb
 for(let i=0;i<n;i++){
  const start=aerial?i*.092:i*.16,u=(t-start)/(aerial?.42:.62),sign=i%2?-1:1
  slash(e,center,(f.remaining||0)*2.4+dir+i*2.4+sign*(u-.5)*1.6,r*(1+.16*(i%3)),3.7,aerial?sign*(.35+.33*(i%4)):sign*.83,u,shades)
 }
 if(fire)for(let i=0,m=some(26);i<m;i++){const u=(age-.18*rand(i))/(.35+.25*rand(i+7));e.flame(at(center,i*2.4+u*2,r*(.45+.6*rand(i+2)),(rand(i+4)-.4)*r+u*.9),u,unit*(.65+.4*rand(i+6)),i)}
 else for(let i=0,m=some(aerial?40:12);i<m;i++){
  const birth=rand(i)*(aerial?.72:.4),u=(t-birth)/.3
  if(u<=0||u>=1)continue
  const y=(rand(i+3)-.35)*2.6*unit,a=s=>i*2.4+3.4*s*(i%2?1:-1),v=s=>at(center,a(s),r*(.7+.55*rand(i+8)+.3*s),y+s*.5)
  e.b.streak(v(Math.max(0,u-.16)),v(u),.06*unit,pale(rgb,.35),.75*Math.sin(u*Math.PI),{hot:.35})
 }
 e.embers(center,age-.12,fire?22:14,2.2*unit,1.5*unit,fire?[1,.55,.15]:pale(rgb,.5),200,.55)
 if(!aerial)return
 // The last cut drives into the ground with a compressed ring of air.
 const slam=age-q.duration*.86,base=lift(p,-.62*unit)
 if(slam<=0)return
 if(slam<.24)e.glow(lift(base,.5),4.2*unit*(.5+slam*2.5),pale(rgb,.5),(1-slam/.24)*1.1,1.5)
 e.wave(base,slam,.5,6.2*unit,pale(rgb,.35));e.wave(base,slam-.1,.55,4.2*unit,rgb,.7)
 e.scorch(base,slam,1.3,2.5*unit)
 for(let i=0,m=some(26);i<m;i++){const u=(slam-.03*rand(i))/(.65+.5*rand(i+1)),a=i*2.4;e.smoke(at(base,a,unit*(.7+3.5*ease(u)),unit*(.25+.9*u*rand(i+2))),u,unit*(.8+.5*rand(i+3)),i,dust,.5)}
 e.embers(base,slam,44,4.6*unit,2.8*unit,pale(rgb,.45),500,.8)
}

function aurora(e){
 const {q,f,p,age,at,rand,unit,some}=e,charge=!f.pulse&&!f.preview,t=age/q.duration,r=e.reach
 if(t>=1.4)return
 const fade=clamp(age*4)*clamp((1.4-t)*2),shades=[[.22,1,.62],[.16,.82,.95],[.55,.42,1]]
 const grow=charge?1.05-.75*ease(t):.25+.8*ease(t*1.6)
 e.mark(p,r*1.15*grow,tiles.glow,[.06,.6,.42],.34*fade)
 e.mark(p,r*grow,tiles.ring,shades[0],(charge?.85*t:.8*clamp(1.2-t))*fade,{hot:.4,turn:age*.5})
 // Hundreds of narrow rays share one slowly folding curve. Overlap turns
 // them into continuous curtains, with brighter pleats where it doubles back.
 for(let c=0;c<3;c++)for(let i=0,n=some(84);i<n;i++){
  const s=i/n,a=s*tau*.86+c*2.1+age*(.3+.08*c),fold=.13*Math.sin(s*19+age*2.3+c)+.07*Math.sin(s*43-age*3.1)
  const v=at(p,a+fold,r*grow*(.56+.15*c+.8*fold)*(charge?1:.9)),wave=.5+.5*Math.sin(s*31+c*2+age*2.9)
  const h=unit*(2.3+2.2*wave+1.3*rand(c*90+i))*(charge?.35+.4*t:1),ends=Math.sin(Math.PI*s)**.5
  const rgb=shades[c],top=at(v,a,unit*.5,h),power=fade*ends*(.09+.19*wave)
  e.b.puff(at(v,a,0,.25*unit),.75*unit,tiles.glow,rgb,.5*power)
  // Three shrinking lengths approximate the vertical fade of a real curtain.
  for(const [share,alpha] of [[.45,1],[.75,.6],[1,.42]])e.b.streak(v,v.clone().lerp(top,share),unit*.36,c<2&&share===1?shades[2]:rgb,power*alpha)
 }
 for(let i=0,n=some(44);i<n;i++){
  const u=(age*(charge?.8:.65)+rand(i))%1,a=i*2.4+u*1.6,radius=r*Math.sqrt(rand(i+50))*(charge?1-u:1)
  const v=at(p,a,radius,unit*(.2+3.2*u));e.glow(v,unit*(.1+.13*rand(i+9)),pale(shades[i%2],.45),fade*Math.sin(Math.PI*u),1.2)
 }
 if(charge)return
 e.wave(p,age,.8,r*1.25,[.55,1,.8])
 const pillar=clamp(age*8)*clamp((.8-age)*2.4)
 e.b.streak(p,at(p,0,0,8*unit),2.1*unit,shades[0],.32*pillar);e.b.streak(p,at(p,0,0,7*unit),.6*unit,[.8,1,.92],.45*pillar,{hot:.4})
}

function tornado(e){
 const {f,p,age,at,rand,unit,some,q}=e,step=f.pulse?.5:.6,start=f.pulse?(12-(f.remaining??12))*.5:0,held=clamp((step+.18-age)*6)*clamp(age*7+(start?1:0))
 const rgb=[.62,.80,.75],bright=[.72,1,.9],turn=s=>s*8.5
 const axis=h=>at(p,(start+age)*1.7+h*.35,h*.13,h)
 e.mark(p,3.2*unit,tiles.smoke,[.2,.22,.18],.55*held,{add:0,turn:-turn(start+age)*.4})
 for(let i=0,n=some(170);i<n;i++){
  const birth=(i+rand(i))/n*step,life=.5+.3*rand(i+200),u=(age-birth)/life
  if(u<=0||u>=1)continue
  const h=unit*(.1+6*(rand(i+400)*.55+.45*u)),radius=unit*(.35+.075*h/unit*h/unit+.28*h/unit),a=turn(start+birth)*1+i*2.4+u*life*9.5-h*.5
  const c=axis(h)
  if(i%2)e.smoke(at(c,a,radius),u,unit*(.8+.2*h/unit),i,i%4===1?rgb:[.52,.66,.62],.6)
  else for(let j=0;j<3;j++)e.b.streak(at(c,a-.24*(j+1),radius*1.04,-.05*j),at(c,a-.24*j,radius*1.04,-.05*(j-1)),unit*(.15-.035*j),bright,(.62-.19*j)*Math.sin(Math.PI*u),{hot:.2})
 }
 // Leaves and grit are dragged in along the ground before being lifted.
 for(let i=0,n=some(36);i<n;i++){
  const u=((start+age)*.8+rand(i))%1,a=s=>i*2.4+s*s*7,v=s=>at(p,a(s),e.reach*.85*(1-s)**1.3+.6*unit,unit*(.2+4*s**4))
  e.b.streak(v(Math.max(0,u-.03)),v(u),.075*unit,i%3?[.34,.29,.16]:[.3,.5,.16],held*Math.sin(Math.PI*u),{add:.15})
  if(i%3===0)e.smoke(v(u),.15+.6*u,unit*.8,i,dust,.24*held)
 }
}

function surge(e){
 const {q,p,age,at,rand,unit,some}=e,t=age/q.duration,rgb=e.tint,hot=pale(rgb,.45),roar=q.spec.kind==='roar',base=at(p,0,0,.05)
 const keys=[pale(rgb,.6),rgb,rgb.map(x=>x*.3)],r=unit*(roar?5.2:2.6),power=clamp(age*9)*clamp((1-t)*2.6)
 e.mark(base,r*.9,tiles.glow,rgb,.75*power)
 for(let i=0;i<(roar?3:1);i++)e.wave(base,age-.13*i,.6,r*(1.25-.15*i),hot,1-.22*i)
 if(age<.2)e.glow(at(p,0,0,unit),2.5*unit*(1-age*2),hot,1-age*5,1.4)
 // Released in a ring, the aura climbs and narrows instead of covering the body.
 for(let i=0,n=some(76);i<n;i++){
  const birth=rand(i)*q.duration*.7,u=(age-birth)/(.4+.3*rand(i+80)),a=i*2.4+u*1.5
  e.flame(at(base,a,unit*(1.25-.4*u),unit*(.1+3.3*u*(.6+.4*rand(i+40)))),u,unit*(.55+.3*rand(i+60)),i,keys,.8)
 }
 for(let i=0,n=some(28);i<n;i++){
  const birth=rand(i+500)*q.duration*.7,u=(age-birth)/.45
  if(u<=0||u>=1)continue
  const v=at(base,i*2.4,unit*(.8+.8*rand(i+7)),unit*3.6*u)
  e.b.streak(v,at(v,0,0,unit*(.4+.8*rand(i+3))*(1-u)),.05*unit,hot,Math.sin(Math.PI*u),{hot:.7})
 }
 for(let i=0,n=some(roar?22:10);i<n;i++){const u=(age-.05*rand(i))/(.7+.4*rand(i+2));e.smoke(at(base,i*2.4,r*(.2+.75*ease(u)),unit*.4*u),u,unit*.9,i,dust,.4)}
}

// Rooted crystal shards are real lit geometry. The batch adds frost, impact
// light and airborne splinters around them.
const shards=e=>{
 const {q,f,p,age,at,rand,unit,floor}=e,n=Math.round((f.preview?14:f.count||45)*(e.detail<1?.75:1)),r=e.reach,life=1.25,out=[]
 const spin=rand(201)*tau
 for(let i=0;i<n;i++){
  const s=Math.sqrt((i+.3)/n),birth=.2*s+.07*rand(i+61),t=age-birth
  if(t<=0)continue
  const rise=ease(t/.13),over=1+.12*Math.sin(clamp(t/.3)*Math.PI),sink=clamp((t-(life-.35))/.35)
  const a=i*2.39996+spin+rand(i)*.3,v=at(p,a,s*r*(.86+.15*rand(i+123)))
  floor(v,-.12);const size=unit*(.75+.75*rand(i+77))*(1.12-.3*s)
  out.push({v,i,t,size,rise:rise*over*(1-sink*sink),a,lean:.16+.42*s+.2*rand(i+31),turn:rand(i+5)*tau})
 }
 return out
}
function thorns(e){
 const {p,age,at,rand,unit,some}=e,r=e.reach,ice=[.35,.68,1],deep=[.42,.3,1]
 e.wave(p,age,.42,r*1.2,[.6,.85,1]);e.mark(p,r*1.15,tiles.glow,[.10,.24,.7],.36*clamp(age*9)*clamp((1.25-age)*2.4))
 e.mark(p,r*.95,tiles.scorch,[.10,.16,.34],.6*clamp(age*6)*clamp((1.6-age)*2),{add:0})
 for(const {v,i,t,size} of shards(e)){
  const base=at(v,0,0,.25)
  if(t<.2)e.glow(at(base,0,0,size*.4),size*1.25,i%3?ice:deep,(1-t/.2)*.9,1.1)
  if(i%2===0||e.detail===1)e.smoke(at(base,i,.45*ease(t),.35*t),t/.8,size*.95,i,[.34,.46,.66],.36)
  for(let j=0;j<(e.detail<1?1:3);j++){
   const u=t/(.35+.2*rand(i*3+j)),a=i*2.4+j*2.1,w=s=>at(base,a,size*1.3*s,size*(4.4*s-4*s*s))
   if(u<1)e.b.streak(w(Math.max(0,u-.12)),w(u),.05*unit,[.75,.92,1],1-u,{hot:.6})
  }
 }
 for(let i=0,n=some(30);i<n;i++){const u=(age-.3-rand(i)*.5)/.8;if(u>0&&u<1)e.glow(at(p,i*2.4,r*Math.sqrt(rand(i+9)),unit*(.4+1.7*u)),.13*unit,ice,Math.sin(Math.PI*u),1.3)}
}

// Opaque billows lit from one side: dark where they roll on the ground, pale on
// top and towards the light. They swell fast, then hang and tear at the edges.
function billow(e,c,t,{r,lift,n,life,rgb,key=0,draw=0,power=.8}){
 const {at,rand,some}=e
 for(let i=0,m=some(n);i<m;i++){
  const k=key+i*5,h=rand(k),own=life*(.6+.4*rand(k+1)),u=(t-.07*rand(k+2))/own
  if(u<=0||u>=1)continue
  const push=draw?1-draw*ease(u*1.5):1-Math.exp(-7*u),side=r*Math.sqrt(rand(k+3))*(1.05-.55*h)
  const a=i*2.4+.5*u*(i%2?1:-1),v=at(c,a,side*push,lift*(.12+.88*h)*(draw?1:push)+.4*lift*u*u)
  const size=Math.min(r,lift)*(.27+.27*rand(k+4))*(.7+.6*ease(u*1.4))
  const light=.2+.72*h+.34*Math.cos(a-2.4)*side/r+.3*rand(k+4)
  e.b.puff(v,size,tiles.smoke,rgb.map(x=>clamp(x*light)),power*clamp(u*16)*clamp((1-u)*2.2),{add:0,erode:.14+.62*u*u,turn:i*2.4+u*.8*(i%2?1:-1)})
 }
}
function smokebomb(e){
 const {q,p,o,f,age,at,rand,unit,some,floor}=e,away=Math.hypot(p.x-o.x,p.z-o.z)>.5,rgb=[.56,.53,.63],shine=pale(e.tint,.4)
 const start=away?floor(at(o,0,0),.15):p
 // The shell cracks open at the old spot and the cloud outlasts the escape.
 e.scorch(start,age,1.9,1.5*unit)
 if(age<.14)e.glow(at(start,0,0,.5*unit),2.3*unit*(.7+age*3),[1,.82,.55],(1-age/.14)*.9,1.2)
 e.wave(start,age,.5,3.7*unit,shine,.6)
 billow(e,start,age,{r:2.5*unit,lift:2.5*unit,n:120,life:2.1,rgb:[.74,.71,.82],power:.95})
 for(let i=0,n=some(24);i<n;i++){
  const u=(age-.02)/(1.1+.7*rand(i+700)),a=i*2.4
  e.smoke(at(start,a,unit*(.6+3.1*ease(u)),unit*(.3+.25*rand(i+710))),u,unit*(.75+.4*rand(i+720)),i,[.30,.28,.35],.55)
 }
 // Fragments of the shell leave thin threads of smoke along their arcs.
 for(let i=0,n=some(9);i<n;i++)for(let j=0;j<6;j++){
  const s=age-.03*j,u=s/(.55+.2*rand(i+740)),a=i*tau/n+rand(i+750)
  if(u<=0||u>=1)continue
  const v=at(start,a,unit*3.4*u*(.6+.4*rand(i+760)),unit*(.3+7*u*(1-u)))
  if(j)e.smoke(v,.25+.6*u,unit*(.16+.07*j),i+j,rgb,.5);else e.b.streak(at(start,a,unit*3.4*(u-.07)*(.6+.4*rand(i+760)),unit*(.3+7*(u-.07)*(1.07-u))),v,.06*unit,[1,.7,.35],1-u,{hot:1})
 }
 e.embers(start,age,22,2.8*unit,1.7*unit,[1,.72,.38],7000,.6)
 if(!away||f.preview)return
 // At the pool the cloud is drawn inwards and lets the ninja step out.
 e.wave(p,age,.6,2.6*unit,shine,.5)
 billow(e,p,age,{r:1.9*unit,lift:2.2*unit,n:70,life:1.4,rgb:[.78,.75,.86],key:3000,draw:.5,power:.92})
 for(let i=0,n=some(20);i<n;i++){
  const u=(age-.3*rand(i+800))/.5
  if(u<=0||u>=1)continue
  const w=s=>at(p,i*2.4+3*s,unit*2.4*(1-s)+.3*unit,unit*(.2+2.2*s))
  e.b.streak(w(Math.max(0,u-.12)),w(u),.06*unit,shine,.7*Math.sin(Math.PI*u),{hot:.3})
 }
}

// Three ranks of powder fire in turn, each blast larger than the last, before
// the heat gathers on the gunner for the empowered shots.
function volley(e){
 const {q,p,age,at,rand,unit,some}=e,body=at(p,0,0,.95*unit),beat=.2,amber=[1,.6,.2]
 for(let k=0;k<3;k++){
  const t=age-.04-k*beat,grow=.8+.22*k,turn=k*tau/9
  for(let i=0;i<3;i++){
   const a=turn+i*tau/3,out=v=>at(body,a,unit*v*grow,unit*(.12*v))
   if(t<0){
    const u=clamp(1+t/.24)
    if(u>0){const c=at(body,a-1.6*(1-u),unit*(1.5-.8*u));e.glow(c,.36*unit*u,amber,.9*u,1.2)}
    continue
   }
   if(t<.13){
    // A muzzle flash is a hot cone with a forked rim, gone in a few frames.
    const u=t/.13,power=(1-u)**1.2
    e.glow(out(.75),.95*unit*grow,amber,power,1.3)
    e.b.streak(out(.4),out(2.5+.7*u),.42*unit*grow,[1,.45,.1],.95*power,{hot:.9})
    for(const s of [-.42,.42])e.b.streak(out(.5),at(body,a+s,1.55*unit*grow,.2*unit),.2*unit,amber,.8*power,{hot:.8})
   }
   if(t<.2)e.b.streak(out(1.4+17*t),out(2.4+22*t),.06*unit,[1,.85,.5],1-t/.2,{hot:1})
   for(let j=0,n=some(9);j<n;j++){
    const id=k*90+i*30+j,u=(t-.02*rand(id))/(.65+.55*rand(id+300)),d=.6+(.5+2*rand(id+310))*ease(u*1.6)
    const v=at(out(d),a+Math.PI/2,(rand(id+320)-.5)*unit*(.3+1.1*u),unit*.75*u*u)
    if(j%4===0)e.flame(v,u*2.4,unit*.6,j)
    e.smoke(v,u,unit*(.55+.6*rand(id+330)),j,[.60,.56,.52],.85)
   }
   e.embers(out(.8),t,9,1.9*unit,.8*unit,[1,.62,.2],9000+k*300+i*90,.5)
  }
  e.wave(p,t,.45,unit*(2.1+.75*k),[1,.62,.25],.55+.15*k)
  if(t>0)e.mark(p,2.6*unit*grow,tiles.glow,[1,.42,.08],.55*clamp(1-t*4))
 }
 const load=age-.5,u=load/.75
 if(u<=0||u>=1)return
 e.glow(body,unit*(1.5-.6*u),[1,.45,.1],.4*Math.sin(Math.PI*u))
 for(let i=0,n=some(36);i<n;i++){
  const s=(load-.35*rand(i+500))/.38
  if(s<=0||s>=1)continue
  const w=x=>at(p,i*2.4+2.4*x,unit*(2.3*(1-x)**1.4+.35),unit*(.15+1.5*x))
  e.b.streak(w(Math.max(0,s-.14)),w(s),.06*unit,amber,Math.sin(Math.PI*s),{hot:.8})
 }
}

// Nine doubles tear away from one body. The offsets match where the rules
// place the clones, so every figure steps out of its own plume.
function doubles(e){
 const {p,age,at,rand,unit,some}=e,n=9,r=1.32*unit,rgb=e.tint,deep=[.30,.20,.52],hot=pale(rgb,.45)
 e.mark(p,3*unit,tiles.glow,[.32,.16,.72],.6*clamp(age*14)*clamp(1-age*1.1))
 e.wave(p,age,.55,4.2*unit,hot,.9);e.wave(p,age-.12,.6,3*unit,rgb,.55)
 if(age<.16)e.glow(at(p,0,0,unit),2.2*unit*(.7+age*3),hot,(1-age/.16)*.75,1)
 for(let i=0;i<n;i++){
  const a=i*tau/n,t=age-.012*i,c=at(p,a,r),key=4000+i*300
  if(t<=0)continue
  // Afterimages rush outwards at head, chest and knee height.
  for(let j=0;j<3;j++){
   const u=t/.3,y=unit*(.4+.65*j)
   if(u<1)e.b.streak(at(p,a-.5*(1-u),r*ease(u*.7),y),at(p,a,r*(.6+1.1*ease(u)),y),unit*(.34-.06*j),j===1?hot:rgb,.6*(1-u),{hot:.2})
  }
  for(let j=0,m=some(11);j<m;j++){
   const h=rand(key+j),u=(t-.06*rand(key+j+20))/(.7+.55*rand(key+j+40)),push=1-Math.exp(-8*u)
   const v=at(c,j*2.4+1.4*u,unit*(.15+.5*rand(key+j+60))*push,unit*(.15+1.75*h)+unit*.8*u*u)
   if(u<=0||u>=1)continue
   const light=.55+.7*h
   e.b.puff(v,unit*(.42+.28*rand(key+j+80))*(.75+.7*ease(u)),tiles.smoke,(j%3?deep:[.52,.42,.75]).map(x=>x*light),.78*clamp(u*18)*clamp((1-u)*2),{add:0,erode:.72*u*u,turn:j*2.4+u})
  }
  // A thin spirit flame climbs around the figure as the plume thins out.
  for(let j=0,m=some(7);j<m;j++){
   const u=(t-.1-.4*rand(key+j+100))/(.4+.2*rand(key+j+110)),b=j*2.4+3*u
   e.flame(at(c,b,unit*.5,unit*(.1+2*u)),u,unit*.42,j,[pale(rgb,.55),rgb,[.16,.06,.34]],.7)
  }
 }
 // Paper talismans flutter down once the bodies have separated.
 for(let i=0,m=some(26);i<m;i++){
  const u=(age-.1*rand(i+600))/(1+.6*rand(i+610)),a=i*2.4+1.1*u
  if(u<=0||u>=1)continue
  const v=at(p,a,unit*(.4+3*ease(u)*(.5+.5*rand(i+620))),unit*(1.1+2.6*Math.sin(Math.PI*Math.min(1,.25+u*.75))*(.5+.5*rand(i+630))-u))
  const spin=u*13+i,w=unit*.2
  e.b.streak(at(v,spin,-w,-w*.6*Math.sin(spin*1.3)),at(v,spin,w,w*.6*Math.sin(spin*1.3)),unit*(.05+.07*Math.abs(Math.cos(spin))),[.93,.88,1],.9*clamp((1-u)*4),{add:.25})
 }
}

const table=new Map()
const use=(draw,linger,names)=>{for(const name of names.split(' '))table.set(name,{draw,linger})}
use(vortex,.75,'cyclone wheel')
use(shower,1.4,'meteor rain')
use(eruption,1.4,'bomb leap pillar mine trail fissure')
use(storm,.95,'lightning storm orbs')
use(blades,.95,'skycut flurry ambush greatFang')
use(aurora,.45,'aurora')
use(tornado,.8,'tornado')
use(surge,.6,'roar transform')
use(thorns,.8,'thorns')
// These share a kind with lesser spells, so they are registered by ability ID.
use(smokebomb,1.3,'qe05R')
use(volley,.6,'qd01T')
use(doubles,.9,'qb01W')
const art=q=>table.get(q.f.skill)??table.get(q.spec.kind)
export const onGpu=q=>!!art(q)

function shardGeometry(){
 // Irregular hexagonal crystal, pointed off-centre, with the root below ground.
 const pos=[],tone=[],facet=[1.25,.34,.9,.24,1.05,.46],ring=(y,r,dx)=>Array.from({length:6},(_,i)=>[dx+Math.cos(i*tau/6+.2)*r*(i%2?1:.7),y+(y>0?.16*Math.sin(i*2.6):0),Math.sin(i*tau/6+.2)*r*(i%3?1:.78)])
 const rings=[ring(-.25,.27,0),ring(.45,.23,.02),ring(1.35,.145,.05)],tip=[.1,2.5,.02]
 for(let i=0;i<6;i++){
  const j=(i+1)%6
  for(let k=0;k<2;k++)pos.push(...rings[k][i],...rings[k+1][i],...rings[k][j],...rings[k][j],...rings[k+1][i],...rings[k+1][j])
  pos.push(...rings[2][i],...tip,...rings[2][j])
 }
 // Bake depth into each facet: deep violet roots, clear blue bodies, frosted tips.
 for(let i=0;i<pos.length/3;i++){
  const y=clamp((pos[i*3+1]+.25)/2.7),k=facet[Math.floor(i/15)]*(.42+.75*y)
  tone.push(k*(.24+.72*y*y),k*(.34+.68*y),k*(1.1+.1*y))
 }
 const g=new T.BufferGeometry();g.setAttribute('color',new T.Float32BufferAttribute(tone,3));g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals()
 return g
}

export function ultimates(scene,small){
 const batch=particleBatch(scene,small?1400:4200),limit=small?90:180
 const ice=new T.MeshStandardMaterial({vertexColors:true,emissive:0x16308f,emissiveIntensity:.2,roughness:.2,metalness:.05,flatShading:true})
 const crystals=new T.InstancedMesh(shardGeometry(),ice,limit)
 crystals.count=0;crystals.visible=false;crystals.frustumCulled=false
 scene.add(crystals)
 const matrix=new T.Matrix4(),turn=new T.Quaternion(),spin=new T.Quaternion(),axis=new V(),scale=new V(),shade=new T.Color()
 let casts=[]
 return {
  batch,crystals,
  has:onGpu,
  add(q){casts.push(q)},
  clear(){casts=[]},
  update(time,camera){
   casts=casts.filter(q=>q.duration>0&&time-q.t<q.duration+art(q).linger)
   batch.begin()
   let rooted=0
   // Newest first, so a full buffer drops old smoke before a fresh impact.
   for(let n=casts.length-1;n>=0;n--){
    const q=casts[n],age=time-q.t
    if(age<0)continue
    const e=emitter(batch,q,age,small?.45:1)
    art(q).draw(e)
    if(q.spec.kind!=='thorns')continue
    for(const s of shards(e)){
     if(rooted>=limit||s.rise<.02)continue
     axis.set(Math.sin(s.a),0,-Math.cos(s.a))
     turn.setFromAxisAngle(axis,-s.lean).multiply(spin.setFromAxisAngle(up,s.turn))
     scale.set(s.size*1.25,s.size*s.rise,s.size*1.25)
     crystals.setMatrixAt(rooted,matrix.compose(s.v,turn,scale))
     crystals.setColorAt(rooted++,shade.setHSL(.56+.12*(s.i*.618%1),.55,.86))
    }
   }
   crystals.count=rooted;crystals.visible=rooted>0
   if(rooted){crystals.instanceMatrix.needsUpdate=true;crystals.instanceColor.needsUpdate=true}
   camera.updateMatrixWorld();batch.end(camera)
  },
  dispose(){batch.dispose();scene.remove(crystals);crystals.geometry.dispose();ice.dispose();crystals.dispose()}
 }
}
