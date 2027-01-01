import * as T from 'three'
import {height,sc} from './valley.js'
import {sound,cue} from './sound.js'
const point=(x,y,h)=>new T.Vector3(x*sc,height(x*sc,y*sc)+h,y*sc)
const up=new T.Vector3(0,1,0)
export function exchanges(scene,fx,play=sound){
 const live=new Map(),arc=new T.RingGeometry(.86,1,24,1,-1.05,2.1),sweep=new T.RingGeometry(.58,1,24,1,-1.05,2.1)
 // Narrow both ends and give the leading edge a slight upward sweep.
 // 本多忠勝's long spear leaves a broad golden sweep.
 for(const [{attributes:{position:vertices}},thin] of [[arc,.23],[sweep,.5]])for(let i=0;i<vertices.count;i++){
  const u=(i%25)/24
  const radius=i>=25?1:1-thin*Math.sin(Math.PI*u)
  const angle=-1.05+2.1*u
  vertices.setXYZ(i,radius*Math.cos(angle),radius*Math.sin(angle),.25*(u-.5))
 }
 const tip=new T.SphereGeometry(1,9,6),tail=new T.CylinderGeometry(.012,.067,1,6)
 function remove(o){
  if(o.group){scene.remove(o.group);o.group.traverse(m=>m.material?.dispose());o.group=null}
 }
 function make(f,golden){
  const group=new T.Group(),cut=f.motion==='cut',gun=f.motion==='gun',color=gun?0xfff2b0:f.motion==='fire'?0xff9a24:f.t?0xff7347:0x5acfff
  const part=(shape,c)=>{
   const m=new T.Mesh(shape,new T.MeshBasicMaterial({color:c,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
   group.add(m);return m
  }
  const a=part(cut?golden?sweep:arc:tip,cut?golden?0xa8740f:0xfff4b8:color)
  if(cut){a.rotation.x=-Math.PI/2;a.rotation.y=.23}
  else a.scale.setScalar(gun?.06:f.motion==='bolt'?.087:.158)
  const b=cut?null:part(tail,gun?0xffd36a:0xffefb7)
  // Muzzle flash at the barrel for the musket shot.
  if(gun){const m=part(tip,0xffb347);m.scale.setScalar(.32);m.position.copy(point(f.x,f.y,1.25));m.userData.flash=true}
  scene.add(group)
  return {group,a,b}
 }
 function sync(g,you,actors,now,yaw,localOnly=false){
  for(const f of g.effects){
   if(!f.motion)continue
   if(localOnly&&f.from!==you.id&&f.to!==you.id&&Math.hypot(f.x-you.x,f.y-you.y)>620&&Math.hypot(f.a-you.x,f.b-you.y)>620)continue
   const id=[f.start,f.from,f.to].join('.')
   let o=live.get(id)
   const cut=f.motion==='cut',a=actors.get(f.from)
   const [,gain,pan]=cue(f,you,yaw)
   if(!o){
    o={from:point(f.x,f.y,a?.last.speed?1.21:2.82),to:point(f.a,f.b,.87),done:false}
    live.set(id,o)
    if(!f.resolved){
     Object.assign(o,make(f,a?.last.hero===2&&a.last.kind==='hero'))
     play(cut?'swish':f.motion==='spell'?'bolt':f.motion==='gun'?'musket':'loose',gain*.74,pan)
     if(a?.last.speed&&!(a.castUntil>now)){a.attack=now+(a.general?.duration('Attack')??.44);a.desired=Math.atan2(f.x-f.a,f.y-f.b)}
    }
   }
   Object.assign(o,{f,time:now,tick:g.tick})
   if(f.resolved&&!o.done){
    o.done=true;remove(o)
    if(!f.damage)continue
    const impact=point(f.a,f.b,.9)
    const target=actors.get(f.to)
    if(target)target.recoil=now+.16
    fx.strike(f,impact,now)
    if(a?.last.speed)fx.blow?.(a.last,impact,now,g.tick)
    if(f.from===you.id)fx.float(point(f.a,f.b,0),f.damage,false,now)
    play(cut?'clash':f.motion==='spell'?'pulse':f.motion==='fire'?'flare':'crack',gain,pan)
   }
  }
  for(const [id,o] of live)if(g.tick>=o.f.end||!g.effects.includes(o.f)){
   remove(o);live.delete(id)
  }
 }
 function frame(now,actors){
  for(const o of live.values()){
   const {group,f,a,b,from,to}=o
   if(!group)continue
   const from0=f.release??f.start,span=Math.max(.6,f.land-from0)
   const t=Math.min(1,(o.tick-from0+10*(now-o.time))/span)
   group.visible=t>0
   if(t<=0)continue
   const v=actors.get(f.to)
   if(v){to.copy(v.root.position);to.y+=.87}
   if(!b){
    group.position.copy(from)
    group.rotation.y=Math.atan2(from.z-to.z,to.x-from.x)+1.4-t*2.8
    group.scale.setScalar(Math.min(2.75,from.distanceTo(to))*(.62+.38*t))
    a.material.opacity=.68*Math.sin(t*Math.PI)
   }else{
    const gun=f.motion==='gun'
    // Arrows arc; muskets keep their straight flight with just a short wake.
    const pos=k=>{
     const p=from.clone().lerp(to,k)
     if(!gun)p.y+=Math.sin(k*Math.PI)*Math.min(1.52,from.distanceTo(to)*.144)
     return p
    }
    const p=pos(t),q=pos(Math.max(0,t-(gun?.18:.11)))
    for(const m of group.children)if(m.userData.flash){m.material.opacity=Math.max(0,1-t*2.2);m.visible=m.material.opacity>0}
    a.position.copy(p);b.position.lerpVectors(p,q,.5)
    b.scale.y=p.distanceTo(q);b.visible=b.scale.y>.01
    if(b.visible)b.quaternion.setFromUnitVectors(up,q.sub(p).normalize())
    b.material.opacity=.67
   }
  }
 }
 return {sync,frame,dispose(){for(const o of live.values())remove(o);live.clear();arc.dispose();sweep.dispose();tip.dispose();tail.dispose()}}
}
