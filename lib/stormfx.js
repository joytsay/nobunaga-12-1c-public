import {height,sc} from './valley.js'

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
function crystalField(d){
 const {p,t,f,reach,at,rand,preview,small,project,halo,mist,face,sparks}=d
 const count=preview?12:f.count||45
 const scale=preview?.45:1
 const power=clamp(t*10)*clamp(2.6*(1-t))
 // Two staggered waves of individually rooted, leaning crystal fragments.
 // Keep the dark facets on the same side in world space as the camera moves.
 const facets=[]
 halo(p,reach*.92,'61,189,244',power*.44,.68)
 mist(p,reach*.84,'71,83,190',power*.32,t*.44,.76)
 for(let i=0;i<count;i++){
  const n=Math.sqrt((i+.25)/count),a=i*2.39996+rand(201)*tau+rand(i)*.21
  const u=(t-.19*n-.065*rand(i+61))/.746
  if(u<=0||u>=1)continue
  const rise=1-(1-clamp(u*4.2))**3,sink=clamp((u-.58)/.42)
  const v=at(p,a,n*reach*(.84+.15*rand(i+123)))
  if(!preview)v.y=height(v.x,v.z)+.03
  const base=project(v)
  if(!base.s)continue
  const alpha=clamp(u*12)*clamp((1-u)*4)
  const r=(.31+rand(i+77)*.39)*scale*rise
  const h=(1.2+rand(i+143)*1.95)*scale*rise*(1-.9*sink*sink)
  facets.push({v,h,r,a,alpha,depth:base.s})
 }
 facets.sort((a,b)=>a.depth-b.depth)
 for(const {v,h,r,a,alpha} of facets){
  const twist=rand(40+a)*2-1,slant=.23+rand(80+a)*.37
  const top=at(v,a+twist,h*slant,h),side=at(v,a+twist,h*.13,h*(.22+.28*rand(20+a)))
  const root=at(v,a+.7,.42*r),flank=a+twist*.66
  const left=at(v,flank+1.57,r),right=at(v,flank-1.57,r*.91)
  const crest=at(side,flank+1.43,r*.58),ridge=at(side,flank-1.43,r*.67)
  const low=project(v),high=project(top)
  if(!high.s)continue
  const glaze=d.ctx.createLinearGradient(low.x,low.y,high.x,high.y)
  glaze.addColorStop(0,'rgba(16,22,64,0)')
  glaze.addColorStop(.24,'rgba(44,45,117,.69)')
  glaze.addColorStop(.63,'rgba(84,145,225,.85)')
  glaze.addColorStop(1,'rgba(178,244,255,.96)')
  halo(v,r*2.2,'24,26,78',.69*alpha,.61)
  mist(v,r*2.56,'112,176,253',.41*alpha,a+t,.54)
  face([left,crest,top,ridge,right,root],glaze,alpha)
  face([root,left,crest,top],'#664cd6',.27*alpha)
  face([root,right,ridge,top],'#252f8d',.39*alpha)
  face([crest,top,ridge,side],'#99dcff',.34*alpha)
  face([side,top,crest],'#d0fbff',.67*alpha)
  if(!small){
   const chip=at(v,flank+1.1,r*.66)
   face([chip,at(chip,flank+1.33,r*.48),at(chip,flank+1,r*.83,h*.54)],glaze,.87*alpha)
   face([root,side,crest],'#9eabfd',.46*alpha)
  }
  halo(top,r*1.94,'115,202,255',.65*alpha)
 }
 sparks(p,small?13:25,reach,3*scale,'175,231,255',t,220)
}

// A fast main discharge, a shorter secondary fork and a longer, cool afterglow.
// Vary the cross-section and branch positions instead of outlining a path.
function discharge(d,c,u,phase,scale){
 if(u<0||u>=1)return
 const {ctx,at,project,rgb,rand,small,halo,mist,sparks}=d
 const peak=clamp(u*13)*clamp((1-u)*1.8)
 const pulse=clamp(1-u*2.6)+.62*clamp(1-Math.abs(u-.43)*10)
 const energy=Math.min(1,pulse)*peak
 const air=at(c,0,0,.44*scale)
 halo(c,(2.2+1.5*u)*scale,rgb,.83*peak,.78)
 mist(air,scale*(1.3+1.3*u),rgb,.45*peak,phase+.63*u,.86)
 halo(air,scale*1.27,'210,244,255',peak*.72)
 halo(air,scale*(.55+.43*energy),'255,253,234',clamp(peak*1.7))
 if(energy>.015){
  const seed=phase*14+Math.floor(u*10)*73
  const bolt=(src,dest,width,n,j)=>{
   const path=[]
   for(let i=0;i<=n;i++){
    const f=i/n,bend=Math.sin(f*Math.PI)
    const v=src.clone().lerp(dest,f)
    v.x+=scale*bend*(rand(seed+j+i)-.5)*.93
    v.z+=scale*bend*(rand(seed+j+i+20)-.5)*.8
    const pos=project(v)
    if(!pos.s)return
    path.push({...pos,v,w:width*scale*pos.s*(.08+.87*(1-f))*(.66+rand(i+j)*.76)})
   }
   ctx.beginPath()
   for(const [i,v] of path.entries()){
    if(i)ctx.lineTo(v.x-v.w,v.y)
    else ctx.moveTo(v.x-v.w,v.y)
   }
   for(let i=n;i>=0;i--)ctx.lineTo(path[i].x+path[i].w,path[i].y)
   ctx.fillStyle='rgba(245,254,255,'+energy+')';ctx.fill()
   return path
  }
  const tip=at(air,phase,.97*scale,6.4*scale)
  const shaft=bolt(air,tip,.064,12,1)
  if(shaft){
   halo(shaft[3].v,1.36*scale,rgb,.42*energy)
   bolt(shaft[3].v,at(air,phase+1.65,1.31*scale,3.7*scale),.045,5,53)
   if(!small)bolt(shaft[6].v,at(air,phase-1.8,1.67*scale,5.3*scale),.032,5,67)
  }
 }
 sparks(c,small?6:12,2.3*scale,1.7*scale,rgb,u,phase)
}

export function drawStorm(d){
 const {k,f,t,p,at,reach,preview,small,halo,mist,rand}=d
 if(k==='thorns')return crystalField(d)
 const scale=preview?.49:1
 if(k==='lightning')return discharge(d,p,t,rand(8)*tau,scale)
 if(k==='orbs'){
  const r=preview?1.38:f.pulse?reach*.58:4.33
  for(let i=0;i<4;i++){
   const a=i*tau/4+t*1.41+(4-(f.remaining||4))*1.41
   const pos=at(p,a,r*(1-.53*t**3),scale*(2.4-.94*t))
   mist(pos,scale*1.49,'203,36,31',.75*(1-t*t),a)
   halo(pos,scale*1.05,'255,85,47',1-t*t)
   halo(pos,scale*.51,'255,249,172',1-t*t)
  }
  if(f.pulse||preview)discharge(d,p,t,rand(2)*tau,scale)
  return
 }
 const n=small?4:6
 for(let i=0;i<n;i++){
  const hit=f.hits?.[i]
  const spot=at(p,i*2.4,reach*(.29+.61*rand(i)))
  if(hit)spot.set(hit.x*sc,height(hit.x*sc,hit.y*sc)+.35,hit.y*sc)
  discharge(d,spot,(t-i*.077)/.60,i+3,scale*.85)
 }
}
