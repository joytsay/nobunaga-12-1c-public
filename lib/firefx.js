// A small seamless strip of turbulent flame, cached when idle or on first use.
// Each octave advects upward an integral number of lattice cells per cycle.
// The screen-facing fire tilts between two projected points in the 3D world.
const tau=Math.PI*2, W=44, H=64, N=12
const clamp=x=>Math.max(0,Math.min(1,x))
const burn=t=>clamp(1-t)*clamp(1.4-t*1.4)
const orange='255,81,11',gold='255,193,66',smoke='63,34,32'
let atlas
function flameAtlas(){
 if(atlas||typeof document==='undefined')return atlas
 const sheet=document.createElement('canvas')
 sheet.width=W*N;sheet.height=H
 const ctx=sheet.getContext('2d'),img=ctx.createImageData(W*N,H)
 const grid=Float32Array.from({length:256},(_,i)=>(Math.sin(i*38.23+71)*67839.34)%1*.66)
 function noise(x,y,mask){
  const i=Math.floor(x),j=Math.floor(y)
  let u=x-i,v=y-j
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  const a=(j&mask)*16,b=((j+1)&mask)*16,c=i&15,d=(i+1)&15
  return (grid[a+c]*(1-u)+grid[a+d]*u)*(1-v)+(grid[b+c]*(1-u)+grid[b+d]*u)*v
 }
 for(let f=0;f<N;f++)for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=2*i/(W-1)-1,y=j/(H-1),v=2.2*y+4*f/N
  const sway=noise(5+x,v,3)*(.91-.66*y)
  const plume=noise(5*x+3*sway,v*2,7)+.65*noise(14*x,v*4,15)
  const heat=clamp(.36+.69*y-1.12*Math.abs(x+sway)+plume*(.56-.24*y))
  const edge=clamp((1-Math.abs(x))*6)*clamp(y*8)*clamp((1-y-.3*x*x)*7)
  const n=4*(j*W*N+f*W+i)
  img.data[n]=166+168*heat
  img.data[n+1]=11+250*heat*heat
  img.data[n+2]=6+160*heat*heat*heat*heat*heat
  img.data[n+3]=246*edge*clamp((heat-.14)*1.86)
 }
 ctx.putImageData(img,0,0)
 return atlas=sheet
}
if(typeof window!=='undefined')window.requestIdleCallback?.(flameAtlas)
function flame(d,base,tip,size,alpha,index){
 if(size<.04||alpha<.01)return
 const {ctx,project,age}=d
 const a=project(base),b=project(tip)
 if(!a.s||!b.s)return
 const sheet=flameAtlas()
 if(!sheet){d.mist(base,size*.52,orange,alpha);return}
 const frame=Math.floor(age*19+index*3.7)%N
 const x=b.x-a.x,y=b.y-a.y,w=size*a.s
 const h=Math.min(3.6*w,Math.max(.76*w,Math.hypot(x,y)*1.19))
 ctx.save()
 ctx.globalAlpha*=clamp(alpha)
 ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(x,-y))
 ctx.drawImage(sheet,frame*W,0,W,H,-w*.5,-h*.81,w,h)
 ctx.restore()
}

// A compact, white-hot impact opens into multiple rising tongues. The smoke
// outlives the hottest part, giving each detonation a readable end.
function burst(d,c,t,r,lift,count){
 if(t<0||t>=1)return
 const {at,rand,halo,mist,small,sparks}=d
 const power=burn(t),spread=r*(1-(1-t)**3)
 const n=small?Math.ceil(count*.67):count
 mist(at(c,0,0,lift*t*.38),r*(.49+.76*t),smoke,.55*Math.sin(Math.PI*t),t,.72)
 halo(c,r*1.26,orange,.48*power,.71)
 for(let i=0;i<n;i++){
  const a=i*2.4,depth=rand(i+3),v=at(c,a,spread*(.26+.7*depth))
  const h=lift*(1.15-.53*depth)*Math.sin(.55+2.5*t)
  const w=Math.min(lift,r)*(.51+rand(7+i)*.39)*(1-.38*t)
  mist(v,w,orange,power*.45,a,.8)
  flame(d,v,at(v,a,.22*spread,h),w,clamp((1-t)*1.52),i)
 }
 halo(c,Math.min(r,lift)*.83,gold,.95*clamp(1-3.3*t))
 sparks(c,count+4,r*1.2,lift*.88,gold,t,12)
}

// Two broad, counterbalanced arms of fire, trailing away from the leading
// edge. The near and far arms pass in front of and behind the caster.
function vortex(d){
 const {p,t,age,reach:r,at,halo,mist,k,small,rand,sparks,preview}=d
 const spin=k==='cyclone',n=small?6:9,life=clamp(t*(d.f.pulse?28:12))*clamp((1-t)*(spin?11:3.7))
 const radius=r*(spin&&d.f.pulse?.93+.055*Math.sin(t*tau):.36+.59*(1-(1-t)**3))
 const angle=age*tau*(spin?1:1.45)
 const unit=preview?.53:1,body=d.project(at(p,0,0,.95))
 halo(p,r*.95,orange,.33*life,.73)
 for(let arm=0;arm<2;arm++)for(let j=n-1;j>=0;j--){
  const s=j/n,a=angle+Math.PI*arm-2.57*s
  const v=at(p,a,radius*(.86-.46*s+.115*Math.sin(4*a)),spin?.45*s:.12)
  const size=unit*(spin?2.45:1.78)*(1-.43*s)
  const lean=at(v,a-1.46,size*(.42+.59*s),size*(spin?1.06-.48*s:.34))
  const screen=d.project(v)
  const distance=Math.hypot(screen.x-body.x,screen.y-body.y)
  const visible=screen.s<body.s?clamp(.1+distance/Math.max(1,body.s*2.4)):1
  const power=life*(1-.66*s)*visible
  mist(v,size*.76,j<2?orange:'186,34,10',.66*power,a,.8)
  flame(d,v,lean,size*(.84+.37*rand(j)),power,j+arm*3)
  if(j===0)halo(v,size*.72,gold,.62*power)
 }
 if(spin){
  // Keep the moving hero legible during all eight returns of the vortex.
  d.ctx.save()
  d.ctx.globalAlpha*=d.f.pulse?.36:.6
  burst(d,p,t*1.54,r*.5,unit*2.42,6)
  d.ctx.restore()
 }
 sparks(p,16,r,unit*3.6,gold,t,61)
}

// The server schedules one meteor every .2 s and a wave of rain every .8 s.
// Wind up the *next* drop in the current pulse so contact coincides with the hit.
function fall(d){
 const {p,age,preview,f,k,at,halo,mist,small,t}=d
 const heavy=k==='meteor',count=heavy?1:small?2:3
 const size=(preview?.49:1)*(heavy?1.35:1)
 const radius=d.reach
 const spot=(wave,i)=>at(p,wave*2.4+i*tau/count,radius*(.16+.49*Math.abs(Math.sin(wave*2.2+i))))
 function drop(v,u,i){
  if(u<0||u>1)return
  const h=7.2*size*(1-u*u)
  const head=at(v,.42,h*.42,h),tail=at(head,.42,size*1.82,size*3.5)
  mist(at(head,.42,.53*size,1.1*size),size,smoke,.58,.2,1.37)
  flame(d,head,tail,size*1.65,.95,i)
  halo(head,size*1.23,gold,.91)
 }
 if(preview){
  for(let i=0;i<3;i++){
   const u=(t-.29-i*.16),v=spot(2+i,0)
   drop(v,1+u/.29,i)
   burst(d,v,u/.39,1.08,1.8,4)
  }
  return
 }
 if(!f.pulse){
  halo(p,radius,orange,.35*burn(t),.76)
  mist(p,radius*.72,'138,41,11',.33*Math.sin(Math.PI*t),t,.72)
 }
 const wave=f.remaining??(heavy?46:7)
 const short=heavy||!f.pulse, next=short ? .20 : .80
 for(let i=0;i<count;i++){
  if(f.pulse)burst(d,spot(wave,i),age/(heavy?.56:.75),size*1.84,size*2.39,heavy?5:4)
  if(wave>1)drop(spot(wave-1,i),1+(age-next)/(short ? .2 : .34),i)
 }
}

export function drawFire(d){
 const {k,p,t,at,travel,halo,mist,sparks,rand,reach:r,preview,f,small}=d
 if(k==='cyclone'||k==='wheel')return vortex(d)
 if(k==='meteor'||k==='rain')return fall(d)
 if(k==='trail')return burst(d,p,t,r*.67,preview?1.66:2.32,6)

 // A preview has no server pulse, so fit both beats in its single animation.
 const windup=preview?.31:1,unit=preview?.47:1
 const v=preview?(t-windup)/(1-windup):f.pulse?t:-1
 if(v<0){
  const u=t/windup
  if(k==='bomb'||k==='leap'){
   const c=travel(u)
   c.y+=unit*16*u*(1-u)
   halo(c,unit*1.54,orange,.62)
   if(k==='bomb'){
    flame(d,c,at(c,d.dir+Math.PI,unit*1.68,unit*1.55),unit*1.66,.95,1)
    mist(c,unit*.76,'59,32,20',.96)
   }
   sparks(c,9,unit*1.78,unit*1.86,gold,u,31)
  }
  const radius=k==='mine'?unit*1.2:r
  mist(p,radius*(.5-.21*u),'87,29,13',.5,u,.63)
  halo(p,radius*.52,orange,.24+.45*u,.64)
  for(let i=0;i<6;i++){
   const c=at(p,i*2.4,radius*(1-.83*u)*(.44+.51*rand(i)))
   flame(d,c,at(c,i*2.4+Math.PI,unit*.44,u*unit),unit*.81,.78*u,i)
  }
  return
 }
 if(k==='fissure'){
  const n=small?7:11
  const lift=unit*((preview||f.remaining===1)?3.7:1.84)
  for(let i=0;i<n;i++){
   const a=i*2.4,c=at(p,a,r*(.18+.66*rand(i)))
   const u=(v-.21*rand(i))/.75
   if(u<0||u>=1)continue
   const heat=Math.sin(Math.PI*u)
   mist(c,lift*.69,smoke,heat*.7,a,.55)
   halo(c,lift*.64,orange,.8*heat,.6)
   flame(d,c,at(c,a,lift*.29,lift*heat),unit*2.17,heat,i)
  }
  sparks(p,15,r,lift,gold,v)
 }else if(k==='pillar'){
  burst(d,p,v,r*.76,unit*3.4,9)
  for(let i=0;i<5;i++){
   const a=tau*i/5+v*3
   const base=at(p,a,unit*1.1)
   flame(d,base,at(base,a+.7,unit*1.47,unit*7.8*Math.sin(.4+v*2.7)),unit*3.1,clamp(1.7-v*2),i)
  }
 }else{
  const size=unit*(k==='mine'?3.9:k==='bomb'?5:4.7)
  burst(d,p,v,r*.84,size,k==='mine'?10:17)
 }
}
