// All silhouettes are filled in world space so a cut foreshortens as the
// camera turns. The bright edge is only a small part of the swept surface.
import {sc} from './valley.js'
const pi=Math.PI, tau=pi*2
const clamp=x=>Math.min(1,Math.max(0,x))
const envelope=x=>clamp(Math.min(8*x,3.5*(1-x)))
const angle=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x)

export function drawBlade(d){
 const {ctx,k,f,o,p,t,small,preview,reach,dir,rgb,at,travel,project,halo,mist,sparks,face,rand}=d
 const color='rgb('+rgb+')',fade=envelope(t)
 const lift=(v,y)=>at(v,0,0,y)
 const target=(v)=>o.clone().set(v.x*sc,p.y+(f.type===1?0:.7),v.y*sc)
 const hit=f.hits?.[0]?target(f.hits[0]):p
 const span=Math.hypot(p.x-o.x,p.z-o.z)
 const along=v=>clamp(((v.x-o.x)*Math.cos(dir)+(v.z-o.z)*Math.sin(dir))/Math.max(.01,span))
 function wash(a,b,base=0){
  const u=project(a),v=project(b)
  if(!u.s||!v.s||Math.hypot(v.x-u.x,v.y-u.y)<1)return color
  const g=ctx.createLinearGradient(u.x,u.y,v.x,v.y)
  g.addColorStop(0,'rgba('+rgb+','+base+')')
  g.addColorStop(.52,'rgba('+rgb+',.42)')
  g.addColorStop(.9,color)
  g.addColorStop(1,'#fff7e0')
  return g
 }
 // A bevelled crescent in a tilted plane. Taper both tips and let the back
 // of the blade trail off more gradually than the moving front.
 function blade(c,a,r,arc,tilt,alpha,thickness=.38){
  if(alpha<.01)return
  const outer=[],inner=[],bevel=[],steps=small?12:19
  const sin=Math.sin(tilt),cos=Math.cos(tilt)
  const point=(x,z)=>at(at(c,a,x),a+pi/2,z*cos,z*sin)
  for(let i=0;i<=steps;i++){
   const s=i/steps,b=(s-.5)*arc
   const x=Math.cos(b)*r,z=Math.sin(b)*r
   const width=thickness*r*Math.sin(s*pi)*(.55+.83*s)
   outer.push(point(x,z))
   inner.push(point(x-width,z*.94+.06*z*Math.abs(2*s-1)))
   bevel.push(point(x-width*.17,z))
  }
  const middle=at(c,a,r)
  face(outer.concat(inner.reverse()),wash(at(c,a,r*(1-1.5*thickness)),middle,.26),alpha)
  face(outer.concat(bevel.reverse()),'#fff6d9',alpha*.61)
  halo(middle,r*.64,rgb,.32*alpha)
 }
 function impact(c,u,r=1){
  if(u<0||u>=1)return
  halo(c,r*(1.86-u*.75),rgb,(1-u)**2)
  halo(c,r*.68,'255,248,211',clamp(1-2.2*u))
  sparks(c,small?5:9,r*1.5,r*1.12,rgb,u,7)
 }
 // Short tapered wake with a warm white head and a broad transparent tail.
 // A second vertical face keeps the projectile visible at a grazing angle.
 function dart(a,b,width,alpha){
  const side=angle(a,b)+pi/2,neck=b.clone().lerp(a,.14)
  const gradient=wash(a,b)
  face([a,at(neck,side,width),b,at(neck,side,-width)],gradient,alpha)
  face([a,lift(neck,width*.72),b,lift(neck,-width*.72)],gradient,alpha*.8)
 }
 function powder(end,u){
  if(u<0||u>=1)return
  const ray=angle(o,end),barrel=at(o,ray,.69),size=k==='shot'?1:.64
  const flight=clamp(u/.67)
  // Smoke remains at the muzzle after the ball leaves it.
  for(let i=0;i<(small?3:5);i++){
   const smoke=at(barrel,ray+(rand(i)-.5)*1.35,size*(.12+u*(.9+rand(i+4))),size*u*(.45+rand(i+7)))
   mist(smoke,size*(.34+.92*u),'167,148,129',(.39-.26*u)*(1-u),i+u)
  }
  if(u<.38){
   halo(barrel,size*(1.86+.6*u),'255,147,46',1-u/.38)
   const nose=at(barrel,ray,size*(1.31-2*u))
   dart(barrel,nose,size*.31,1-u/.38)
   sparks(barrel,5,size*.88,size*.71,'255,196,78',u/.38)
  }
  if(flight<1){
   const ball=o.clone().lerp(end,flight)
   const tail=o.clone().lerp(end,Math.max(0,flight-.18))
   dart(tail,ball,.139*size,.92)
   halo(ball,size*.64,'255,181,76',.89)
   halo(ball,size*.2,'255,250,222',1)
  }
 }
 function arrow(from,to,u,arc,size){
  if(u<=0||u>=1)return
  const locate=s=>lift(from.clone().lerp(to,s),Math.sin(s*pi)*arc)
  const tip=locate(u),tail=locate(Math.max(0,u-.19))
  const side=angle(tail,tip)+pi/2
  const base=tip.clone().lerp(tail,.35)
  dart(tail,tip,.16*size,.95)
  face([tip,at(base,side,.16*size),tip.clone().lerp(base,.55),at(base,side,-.16*size)],'#e0efff',.95)
  halo(tip,.71*size,rgb,.88)
 }
 function stars(c,a,r,alpha){
  for(let j=0;j<4;j++){
   const b=a+j*pi/2,tip=at(c,b,r,Math.sin(b)*r*.42)
   const left=at(c,b-.87,r*.27),right=at(c,b+.61,r*.48)
   face([left,tip,right,c],'#223343',alpha)
   face([left,tip,c],'#e6eee9',alpha*.96)
   face([c,tip,right],color,alpha*.55)
  }
  halo(c,r*.71,rgb,.57*alpha)
 }
 switch(k){
  case 'shot':{
   powder(p,t)
   for(const h of f.hits?.slice(0,small?4:8)??[]){
    const v=target(h)
    impact(v,(t-along(v)*.67)/.33,.89)
   }
   if(!f.hits?.length)impact(p,(t-.67)/.33,.84)
   break
  }
  case 'barrage':{
   for(let i=0;i<4;i++){
    const v=f.hits?.[i]?target(f.hits[i]):at(p,1.57*i,Math.min(6,reach),.72)
    const u=(t-.17*i)*2.06
    powder(v,u)
    impact(v,(u-.67)/.33,.83)
   }
   break
  }
  case 'arrows':{
   // The host sends a second event 400 ms later. Fly upward on cast and
   // leave only the impacts on that event, with a complete arc in preview.
   if(!f.pulse){
    const crown=lift(travel(.46),preview?2.1:6.3)
    arrow(o,crown,t*4.9,.3,1.32)
    for(let i=0;i<(small?6:10);i++){
     const spot=at(p,i*2.4,reach*(.13+.76*rand(i)))
     const u=(t-.16-rand(i+17)*.14)*3
     arrow(crown,spot,u,.78,1)
     if(preview)impact(spot,(u-1)*.91,.68)
    }
   }else{
    for(let i=0;i<(small?5:8);i++)impact(at(p,i*2.4,reach*(.16+.65*rand(i))),t,.85)
    mist(p,reach,rgb,.41*(1-t),t,.45)
   }
   break
  }
  case 'arrow':
   arrow(o,p,t/.73,Math.min(1.4,span*.15),1.41)
   impact(p,(t-.73)/.27)
   break
  case 'hook':{
   const u=Math.sin(t*pi),tip=travel(u),n=Math.min(small?24:36,Math.max(1,Math.ceil(span*u/.43)))
   // Articulated iron links sag when the chain turns around.
   const link=s=>lift(travel(u*s),-.48*u*Math.sin(s*pi))
   for(let i=0;i<n;i++){
    const mid=link((i+.5)/n),a=link(i/n),b=link((i+1)/n)
    const top=i%2?lift(mid,.079):at(mid,dir+pi/2,.094)
    const bottom=i%2?lift(mid,-.079):at(mid,dir+pi/2,-.094)
    face([a,top,b,mid],'#f2ebd3',fade)
    face([a,bottom,b,mid],'#574639',fade)
   }
   blade(tip,dir+t*2.7-1.27,.73,3.72,.62,fade,.58)
   impact(p,(t-.47)*3,.91)
   break
  }
  case 'siphon':{
   const victim=f.pulse?lift(p,.82):p
   for(let i=0;i<3;i++){
    const u=clamp(t*1.34-i*.17),v=victim.clone().lerp(o,u)
    const a=pi*2*(u+i/3),r=.68*Math.sin(u*pi)
    const drop=at(v,dir+pi/2,Math.cos(a)*r,r*(1+Math.sin(a)))
    mist(drop,.68,rgb,.81*envelope(u),a)
    halo(drop,.4,'219,255,168',envelope(u))
    const tail=at(drop,dir,.52,.19*Math.cos(a))
    dart(tail,drop,.105,envelope(u))
   }
   impact(o,(t-.67)*3,.75)
   break
  }
  case 'poison': case 'boomerang':{
   if(f.pulse){
    mist(lift(p,.8+t),1.3,rgb,.64*fade,t)
    impact(lift(p,.9),t,.76)
   }else{
    const back=k==='boomerang',u=back?Math.sin(pi*t):clamp(t/.72)
    const center=lift(travel(u),Math.sin(pi*u)*.51)
    const r=back?.83:.55
    if(back||u<1){
     mist(center,r*1.72,rgb,.52*fade,t*6)
     blade(center,t*24,r*1.2,3.62,.32,fade*.66)
     stars(center,t*23,r,fade)
    }
    if(!back)impact(p,(t-.72)/.28,.85)
   }
   break
  }
  case 'flameArrow':case 'fan':case 'triple':{
   // These are stances, so keep their marks close to the caster.
   const mid=lift(p,.76),fire=k==='flameArrow'
   for(let i=-1;i<=1;i++){
    const a=i*1.37+dir+t*2.34,c=at(mid,a,.67+.74*t,t*.64+.31*i)
    if(k==='fan')stars(c,t*13,.42,fade)
    else{
     mist(c,fire?.87:.59,rgb,fade*.65,a,.91)
     dart(c,at(c,a,.4,fire?.96:.41),fire?.31:.17,fade)
     halo(c,.79,rgb,.67*fade)
     if(fire)sparks(c,4,.57,1.21,rgb,t,3*i+4)
    }
   }
   break
  }
  case 'wave':case 'fang':case 'greatFang':{
   const water=k==='wave',big=k==='greatFang',u=clamp(t*1.14)
   const r=(water?1.33+2.43*u:big?4.23:1.94)*(preview?.59:1)
   const c=travel(u),mid=at(c,dir,-r*.85),tilt=water?.18:big?.82:.62
   blade(mid,dir,r,2.62,tilt,fade,water?.61:.43)
   if(big||water)blade(lift(mid,water?.44:-.36),dir,r*.81,2.33,-tilt*.63,fade*.8)
   for(let i=0;i<(small?6:11);i++){
    const n=rand(i),b=dir+(n-.5)*2.14
    const puff=at(mid,b,r*(.71+.22*rand(i+17)),water?.48*rand(i+3):Math.sin(b-dir)*r*.49)
    mist(puff,r*.33,i%3?rgb:'224,244,255',fade*(water?.52:.34),b+2*t,.78)
   }
   impact(hit,(t-along(hit)*.84)/.26,big?1.38:.86)
   break
  }
  case 'rush':case 'flash':case 'thrust':{
   const spear=k==='thrust',u=clamp(t*(spear?2.31:1.92))
   const front=travel(u),tail=travel(Math.max(0,u-.34))
   if(u<1)dart(tail,front,spear?.34:.54,fade*.9)
   if(spear&&t<.73){
    const h=at(front,dir,.81),l=at(front,dir+pi/2,.26),r=at(front,dir-pi/2,.26)
    face([h,l,tail,r],color,fade)
    face([h,l,tail],'#fff4c9',fade*.94)
   }
   for(let i=0;i<7;i++){
    const x=t-i*.07
    if(x>0&&x<.54){
     const dust=at(travel(i/7),dir+pi/2,.55*rand(i)-.28,x-.35)
     mist(dust,.43+1.26*x,rgb,.46*envelope(x/.54),rand(i)*6)
    }
   }
   blade(front,dir+(u-1)*1.3,spear?1.08:1.59,2.74,.66,fade*(spear?.42:.83))
   impact(hit,(t-.44*along(hit))/.49)
   break
  }
  case 'swallow':case 'recall':{
   const u=k==='swallow'?t:Math.sin(t*pi),c=travel(u)
   for(const side of [-1,1]){
    const wing=at(c,dir+side*1.72,.75)
    blade(wing,dir+side*.63,1.03,2.67,side*.61,fade)
   }
   impact(p,(t-(k==='swallow'?.69:.46))/.31)
   break
  }
  case 'crescent':case 'frenzy':{
   const moon=k==='crescent',r=moon?reach*.88:1.92
   for(let i=0;i<(moon?2:3);i++){
    const a=dir+t*6.6+i*tau/(moon?2:3)
    const center=lift(p,.65+i*.3)
    blade(center,a,r*(.58+.48*Math.sin(t*pi)),moon?3.13:2.42,(i%2?-1:1)*(moon?.21:.67),fade)
    mist(at(center,a,r*.69),r*.46,rgb,.33*fade,a,.54)
   }
   break
  }
  case 'skycut':case 'flurry':case 'ambush':case 'launch':case 'chain':case 'parry':{
   const aerial=k==='skycut',launch=k==='launch',fire=k==='flurry',multi=fire||k==='ambush'
   const n=multi?(f.pulse?1:preview?5:2):aerial?6:k==='chain'?3:2
   const r=(multi?2.05:aerial?2.42:1.81)*(preview?.77:1)
   const high=aerial?12*t*(1-t):launch?9.88*t*(1-t):.07
   const center=lift(p,high+(multi?.78:0))
   const offset=(f.remaining||0)*2.4
   for(let i=0;i<n;i++){
    const phase=(t*(n+.85)-i)/1.85
    if(phase<=0||phase>=1)continue
    const sign=i%2?-1:1,a=offset+dir+i*2.4+sign*(phase-.5)*3.7
    const tilt=launch?1.23:aerial&&i===n-1?-1.45:sign*.83
    blade(center,a,r,2.91,tilt,envelope(phase),fire?.6:.38)
    const end=at(center,a,r*.8)
    mist(end,r*.67,rgb,envelope(phase)*(fire?.71:.31),a)
    if(fire)sparks(end,5,1.41,1.58,'255,159,46',phase,i)
   }
   impact(center,(t-.15)/.7,fire?1.45:1)
   if(aerial||launch){
    const u=(t-.75)*4
    if(u>0){
     const ground=lift(p,-.68)
     impact(ground,u,2)
     mist(ground,1.2+u*2.41,'170,155,133',envelope(u)*.74,.2,.43)
    }
   }
   break
  }
 }
}
