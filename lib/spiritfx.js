// Translucent sails, paper-thin leaves and clouds. Geometry is projected from
// the field so the two sides of the map and the rotating camp share one effect.
const pi=Math.PI,tau=2*pi
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>1-(1-clamp(x))**3
const envelope=x=>clamp(Math.min(8*x,2.6*(1-x)))

function tint(d,a,b,deep,light){
 const u=d.project(a),v=d.project(b)
 if(!u.s||!v.s)return 'rgb('+deep+')'
 const g=d.ctx.createLinearGradient(u.x,u.y,v.x,v.y)
 g.addColorStop(0,'rgba('+deep+',0)')
 g.addColorStop(.32,'rgba('+deep+',.64)')
 g.addColorStop(.66,'rgba('+light+',.94)')
 g.addColorStop(1,'rgba('+light+',0)')
 return g
}

// A torn, broad arc with two tapered ends. The inner edge can curl up
// independently of the outside edge, including when the camera is overhead.
function sail(d,center,angle,span,r,y,rise,width,color,alpha,flare=0){
 if(alpha<.005)return
 const n=d.small?7:12,outer=[],inner=[]
 for(let i=0;i<=n;i++){
  const u=i/n,a=angle+span*u,fold=width*Math.sin(pi*u)*(1-.32*Math.cos(5*u))
  const radius=r+flare*u,level=y+rise*u+fold*.32
  outer.push(d.at(center,a,radius,level))
  if(i&&i<n)inner.push(d.at(center,a,radius-fold*.76,level-fold))
 }
 d.face(outer.concat(inner.reverse()),color,alpha)
}

function grace(d,fade){
 const {k,p,t,rgb,small,at,rand,mist,halo,sparks,reach,f,preview}=d
 const aurora=k==='aurora',charge=aurora&&!f.pulse&&!preview,gold=k==='blessing'
 const radius=gold?1.6:reach
 const sweep=charge?1-.94*t*t:ease(t*1.35)
 const r=radius*(.1+.9*sweep)
 const foot=at(p,0,0,.17)
 halo(foot,Math.min(r+1.8,5),gold?'255,182,54':'20,245,169',fade*.59,.68)
 mist(foot,Math.min(r+.6,3.3),rgb,fade*.46,t,.6)
 const count=aurora?(small?12:19):gold?7:small?8:14
 for(let i=0;i<count;i++){
  const a=i*2.4+.65*t+rand(i)*.42
  const spread=r*(.35+.65*rand(i+31)),v=at(p,a,spread,.08)
  const hue=aurora&&i%3===0?'128,159,255':rgb
  const life=clamp((t-.17*rand(i+11))*1.22)
  const strength=fade*Math.sin(pi*life)
  if(strength<.01)continue
  const height=(aurora?4.9:2.45)*(.6+.6*rand(i+51))*(charge?1-life:.28+.72*life)
  const w=Math.min(1.1,.28+r*.09),q=at(v,a+.54,.38,height)
  // Folds of the aurora sweep down before the delayed heal blooms.
  const side=a+pi/2,light=gold?'255,250,188':'220,255,244'
  d.face([v,at(v,side,w,.32*height),at(q,side,w*.41),q,at(q,side,-w*.8),at(v,side,-w*.67,.2*height)],
   tint(d,v,q,hue,light),strength*(aurora?.32:.45))
  mist(v,w*2.12,hue,strength*.46,a,.74)
  if(i%2===0)halo(at(v,0,0,height*.4),w*1.3,hue,strength*.46)
 }
 if(!charge)sparks(foot,small?10:19,Math.min(5,radius*.7),2.7,gold?'255,244,152':'182,255,215',t)
}

function ward(d,fade){
 const {k,p,t,at,halo,mist,rgb,face,rand,small,sparks}=d
 const shield=k==='shield',roar=k==='roar',change=k==='transform',haste=k==='haste',scope=k==='scope'
 const root=at(p,0,0,.12),u=ease(t*1.48)
 const r=shield?1.52*u:roar?(d.preview?2.2:5.6)*u:scope?2.3-1.72*u:1.5*u
 const hue=haste?'188,255,149':shield?'90,153,255':roar?'255,205,96':rgb
 halo(root,2.75,hue,fade*.44,.54)
 if(shield){
  const c=at(p,0,0,1.04)
  // Staggered glass scales build a curved shell, leaving gaps around the body.
  for(let i=0;i<8;i++){
   const a=i*pi/4+t*1.6,y=.22*Math.sin(t*5+i)
   const top=at(c,a,r*.58,1.28*u+y),bottom=at(c,a,r*.46,-1.02*u+y)
   const left=at(c,a-.38,r,y),right=at(c,a+.38,r,y),ridge=at(c,a,r*1.06,y)
   face([top,left,bottom,ridge],tint(d,bottom,top,hue,rgb),fade*.45)
   face([top,ridge,bottom,right],'#6dd9ff',fade*(.10+.12*rand(i)))
   if(i%2===0)halo(top,.58,rgb,fade*.52)
  }
  sparks(c,11,1.6,1.2,'165,249,255',t)
  return
 }
 const n=roar?12:scope?4:7
 for(let i=0;i<n;i++){
  const a=i*tau/n+rand(i)*.35+t*(haste?4:1.1),v=at(root,a,r)
  const h=(change?3.9:scope?1.18:2.23)*(.6+.55*rand(i+10))
  const tip=at(v,a+.68,roar?1.28:.49,h*(.34+.66*t))
  const wing=at(v,a+1.26,roar?.84:.55,h*.3)
  mist(v,roar?1.55:.95,rgb,fade*(roar?.57:.37),-a,.73)
  face([v,wing,tip,at(v,a-1.45,.21,h*.2)],tint(d,v,tip,rgb,'255,239,163'),fade*.59)
  if(change||haste||scope)sail(d,p,a,haste?2.5:1.33,r+.18,.1,h*t,.42,'rgb('+hue+')',fade*.44)
 }
 sparks(root,small?9:15,roar?4.4:1.7,change?3.9:2.15,hue,t)
}

function veils(d,fade){
 const {k,f,p,o,t,at,mist,halo,rgb,rand,sparks}=d
 const blink=k==='blink',smoke=k==='smoke',sleep=k==='sleep'
 const count=f.skill==='qb01W'?4:k==='reinforce'?2:1
 const cross=blink||smoke&&Math.hypot(p.x-o.x,p.z-o.z)>.1
 for(let i=0;i<(cross?2:count);i++){
  const a=tau*i/count
  const point=cross?(i?p:at(o,0,0,-.94)):sleep||smoke?p:at(p,a,1.32*ease(t*2))
  const u=cross&&!i?1-t:t
  const fog=smoke?'46,39,65':blink?'77,137,211':'69,56,123'
  const size=count>2?.82:smoke?1.76:sleep?.63:1.24
  const anchor=at(point,0,0,sleep?.62+t*.78:.16)
  halo(anchor,size*1.87,rgb,fade*(blink?.57:.35),.62)
  if(!sleep)mist(anchor,size,fog,fade*.74,a,.68)
  const n=count>2?2:d.small?5:7
  for(let j=0;j<n;j++){
   const turn=a+j*2.4+rand(j)*.47+u*2.1
   const v=at(anchor,turn,size*(.28+.75*rand(21+j)*u),u*(.36+1.63*rand(j+5)))
   const radius=size*(.55+rand(11+j)*.65)*(sleep?.44:1)
   mist(v,radius,j%2||sleep?rgb:fog,fade*(sleep?.83:.54),turn,smoke?.88:1.29)
   if(sleep||blink)halo(v,radius,rgb,fade*.53)
   if(j<2)sail(d,anchor,turn,2.4,radius+.23,.5*u,1.04,radius*.64,'rgb('+rgb+')',fade*.43)
  }
  if(count<3&&!sleep)sparks(anchor,8,size*1.4,blink?2.75:1.7,rgb,t,i*13)
 }
}

function bindings(d,fade){
 const {p,f,k,t,at,rgb,reach,mist,halo,face,rand}=d
 const web=k==='web',set=!f.pulse&&!d.preview
 const size=(set?1.3:reach)*(.22+.78*ease(t*1.7))
 halo(p,size+.5,rgb,fade*.32,.59)
 const n=web?10:7
 for(let i=0;i<n;i++){
  const a=i*tau/n+.24*rand(i),r=size*(.7+.3*rand(i+32))
  const foot=at(p,a,r,.03),tip=at(p,a+.48,r*.59,(set?1.1:2.1)*Math.sin(pi*t)*(.56+.7*rand(i+14)))
  mist(foot,web?1.4:1.2,rgb,fade*.58,a,.47)
  if(web){
   const v=at(p,a+1.25,r*.38,.38)
   face([foot,at(v,a,.28,.22),tip,at(p,a+.8,r*.09,.05),v],tint(d,foot,tip,rgb,'147,172,240'),fade*.48)
   sail(d,p,a,.94,r,.11,.84,.39,'#c2d9ff',fade*.51,-r*.34)
  }else{
   const ridge=at(foot,a,.02,.32)
   face([at(foot,a+1.57,.41),ridge,tip],'#7440ae',fade*.79)
   face([at(foot,a-1.57,.32),ridge,tip],'#e0c2ff',fade*.84)
   halo(tip,.75,rgb,fade*.58)
  }
 }
}

// Spin a folded leaf, forked cherry petal, or metal shuriken about its own axis.
function scatter(d,fade){
 const {k,p,t,at,rand,rgb,face,reach,halo,mist,small}=d
 const star=k==='stars',petal=k==='petals',n=star?18:small?17:30
 const r=star?(d.preview?2.1:3.57):reach
 const burst=star?1-clamp((t-.17)*1.6)**2:ease(t*.87)
 mist(p,2,rgb,fade*.47,t,.53)
 if(star)halo(p,1.89,rgb,fade*(1-burst)*.82)
 for(let i=0;i<n;i++){
  const phase=i*2.4+rand(i)*.42+(star?1:petal?2:3.6)*t
  const radius=r*(.15+burst*(.5+.43*rand(i+11)))
  const h=star?.9*Math.cos(i*4.3)*(1-t):(.66+rand(i+27))*Math.sin(t*pi)+.46
  const v=at(p,phase,radius,h)
  const a=phase+t*(star?13:5)+rand(i+31)*2
  if(star){
   const points=[]
   for(let j=0;j<4;j++){
    const angle=a+j*pi/2
    points.push(at(v,angle,.42,.17*Math.cos(angle)),at(v,angle+.36,.119))
   }
   face(points,i%3?'#a9d8f2':'#5c86ac',fade*.93)
   face([points[0],points[1],points[2],v],'#ecfdff',fade)
  }else{
   const size=.35+.35*rand(i+25),w=size*(petal?.55:.32)
   const roll=Math.sin(9*t+i)*w
   const root=at(v,a,-size,-roll),tip=at(v,a,size,roll)
   const left=at(v,a-pi/2,w,roll),right=at(v,a+pi/2,w,-roll)
   const bent=at(v,a,.57*size,.36*w)
   face(petal?[root,left,at(left,a,.92*size,roll),bent,tip,right]:[root,left,tip,right],
    petal?'#ef7cab':'#6cad39',fade*.97)
   face([root,right,tip,bent],petal?'#ffd1df':'#d4ff78',fade)
  }
  if(i%4===0)mist(v,star?.52:.89,rgb,fade*.5,phase,.69)
 }
}

function whirlwind(d){
 const {p,f,t,age,at,rgb,small,preview,halo,mist,rand,reach}=d
 // Pulses are 0.5 s apart. Continue the same spiral through their overlap.
 const seconds=f.pulse?(12-(f.remaining??12))*.5+age:age
 const fade=preview?envelope(t):!f.pulse?envelope(t)*.58:
  clamp(age/.14)*clamp(f.remaining===1?(1-t)*3:(.66-age)/.16)
 if(fade<.003)return
 const n=small?7:10,scale=preview?.62:1
 halo(p,3.1*scale,rgb,fade*.34,.64)
 // Pull debris from the outer damage area into the base of the funnel.
 if(f.pulse&&!preview)for(let i=0;i<n;i++){
  const u=(seconds*.86+i*.618)%1,a=i*2.4+u*u*3.2
  const v=at(p,a,reach*(1-u)+.24,u*u*1.27)
  const opacity=Math.sin(pi*u)*fade
  mist(v,1.58-u*.59,'168,194,179',opacity*.46,-a,.52)
  d.face([v,at(v,a,.28,.16),at(v,a+1.94,.38,.09)],'#a19673',opacity*.95)
 }
 for(let i=0;i<n;i++){
  const u=i/(n-1),r=(.52+2.67*u)*scale,h=(.1+4.45*u)*scale
  const a=seconds*6.6-u*10.8
  const center=at(p,seconds*2,h*.16,h)
  const gust=at(center,a,r*.78)
  mist(gust,(1.52+u)*scale,i%2?rgb:'78,131,144',fade*.51,a*.17,.62)
  sail(d,center,a,2.82,r,0,1.05*scale,(.48+u*.63)*scale,i%3?'#a7efdd':'#d8f3f4',fade*(.28+.23*rand(i)),scale*.39)
  const v=at(center,a+2.9,r+.39,.31)
  d.face([v,at(v,a,.34,.31),at(v,a+1.3,.23,-.14)],'#dbefe2',fade*.74)
 }
}

export function drawSpirit(d){
 const fade=envelope(d.t)
 if(!fade)return
 switch(d.k){
  case 'heal':case 'aurora':case 'blessing':return grace(d,fade)
  case 'shield':case 'haste':case 'transform':case 'scope':case 'roar':case 'strength':return ward(d,fade)
  case 'smoke':case 'sleep':case 'mirror':case 'summon':case 'reinforce':case 'blink':return veils(d,fade)
  case 'web':case 'trap':return bindings(d,fade)
  case 'stars':case 'leaves':case 'petals':return scatter(d,fade)
  case 'tornado':return whirlwind(d)
 }
}
