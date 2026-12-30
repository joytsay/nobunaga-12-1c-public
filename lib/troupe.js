// Everything on the field that is no unit: pack horses, what spells set down, images of a
// hero, and the last moments of what he had called up. Read from the game state each frame.
import * as T from 'three'
import {height,sc} from './valley.js'
import {props,worn,echoes,erupts} from './callups.js'
const tau=Math.PI*2
const hash=n=>{let h=Math.imul(n|0,0x21f0aaad);h=Math.imul(h^(h>>>16),0x735a2d97);return ((h^(h>>>15))>>>0)/4294967296}
export const heroScale=1.06*1.22
// kit(name) is a loaded model or null, and starts loading it; hero(id) likewise.
export function troupe(scene,kit,hero,small){
 const live=new Map(),leaving=[]
 let echoed=new Set()
 function add(key,want){
  const source=want.hero!=null?hero(want.hero):kit(want.model)
  if(!source)return
  const g=source.create(want.t,{tint:want.tint,glass:want.glass,scale:want.size})
  g.mesh.scale.setScalar(heroScale*g.size)
  const root=new T.Group();root.add(g.mesh);scene.add(root)
  const o={root,g,want,names:source.names,fresh:true}
  live.set(key,o);return o
 }
 function remove(o){scene.remove(o.root);o.g.dispose()}
 // An actor whose unit has died: the body plays its death, then goes.
 function farewell(root,g,time,ghost){
  const long=ghost?.35:Math.min(1.6,g.duration('Death'))
  if(!ghost)g.play('Death',false,1,.05)
  scene.add(root);leaving.push({root,g,end:time+long,from:time,long})
 }
 // One wish list per frame: key to where and how.
 function wishes(g,you,time,actors){
  const out=new Map(),put=(key,o)=>out.set(key,o)
  for(const u of g.units){
   if(u.horse)put('horse'+u.id,{model:'horse',size:1.5,t:u.t,x:u.horse.x*sc,z:u.horse.y*sc,go:true})
   const at=id=>actors.get(id)?.root.position
   for(const [n,z] of (u.fields||[]).entries()){
    const p=props[z.skill]
    if(!p||z.end<g.tick||p.mine&&(u.t!==you.t||!z.trap))continue
    if(p.secs&&g.tick>z.from+p.secs*10)continue
    const host=z.track!=null&&at(z.track),x=host?host.x:z.x*sc,zz=host?host.z:z.y*sc
    lay(put,z.skill+u.id+'.'+z.from+'.'+n,p,{x,z:zz,r:(z.r||0)/3*sc,t:u.t,hero:p.self?u.hero:undefined,seed:u.id*97+(z.from|0)},time)
   }
   if(u.hp>0)for(const b of u.buffs||[]){
    const p=worn[b.id],host=p&&b.foe&&b.end>g.tick&&at(u.id)
    if(host)lay(put,b.id+'@'+u.id,p,{x:host.x,z:host.z,r:0,t:1-u.t,seed:u.id},time)
   }
  }
  return out
 }
 function lay(put,key,p,o,time){
  const base={model:p.model,hero:o.hero,size:p.size,t:o.t,tint:p.tint,glass:p.self?.6:p.glass,clip:p.clip}
  if(p.by==='spot')put(key,{...base,x:o.x,z:o.z,angle:o.seed})
  else if(p.by==='beside')put(key,{...base,x:o.x+1,z:o.z+.5,angle:.4})
  else if(p.by==='ring'){
   const r=p.r||o.r
   for(let i=0;i<p.n;i++){const a=i/p.n*tau;put(key+'.'+i,{...base,x:o.x+Math.cos(a)*r,z:o.z+Math.sin(a)*r,angle:p.self?Math.atan2(-Math.cos(a),-Math.sin(a)):i*2.4})}
  }else if(p.by==='orbit'){
   for(let i=0;i<p.n;i++){
    const a=i/p.n*tau+time*p.turn,r=p.r*(1+.16*Math.sin(time*1.7+i*2.1))
    put(key+'.'+i,{...base,x:o.x+Math.cos(a)*r,z:o.z+Math.sin(a)*r,y:p.high+.18*Math.sin(time*2.3+i*1.9),angle:Math.atan2(-Math.sin(a),Math.cos(a)),clip:'Walk'})
   }
  }else if(p.by==='hands'){
   // Hands of the dead: five fingers to a hand, each hand reaching up somewhere else every time.
   const n=small?5:p.n,span=1.5
   for(let i=0;i<n;i++){
    const beat=time/span+i/n,turn=Math.floor(beat),k=beat-turn,q=o.seed+i*131+turn*7919
    const a=hash(q)*tau,d=o.r*.92*Math.sqrt((i+hash(q+1))/n),yaw=hash(q+2)*tau,rise=Math.sin(Math.PI*Math.min(1,k*1.08))**.6
    for(let j=0;j<5;j++){
     const s=(j-2)*.62,along=j===0?-.5:.2-Math.abs(j-2.4)*.16
     put(key+'.'+i+'.'+j,{...base,size:p.size*(j===0?.72:j===3?1.12:1),x:o.x+Math.cos(a)*d+Math.cos(yaw)*s-Math.sin(yaw)*along,z:o.z+Math.sin(a)*d+Math.sin(yaw)*s+Math.cos(yaw)*along,angle:yaw,lean:-(j-2)*.19,k,rise})
    }
   }
  }
 }
 function frame(g,you,time,dt,actors){
  const want=wishes(g,you,time,actors)
  for(const f of g.effects){
   // A swordsman seen twice: his image strikes from the other side of the victim.
   const secs=echoes[f.skill]
   if(!secs||!f.pulse)continue
   const key='echo'+f.from+'.'+f.end+'.'+f.a
   if(echoed.has(key))continue
   echoed.add(key)
   if(echoed.size>200)echoed=new Set([...echoed].slice(-100))
   const u=g.units.find(a=>a.id===f.from)
   if(!u||u.hero==null)continue
   const v=(f.hits||[])[0]||{x:f.a,y:f.b},a=hash(f.end*31+f.from)*tau
   const o=add(key,{hero:u.hero,t:u.t,glass:.6,x:v.x*sc+Math.cos(a)*1.83,z:v.y*sc+Math.sin(a)*1.83,angle:Math.atan2(-Math.cos(a),-Math.sin(a)),clip:'Attack'})
   if(o)o.until=time+secs
  }
  for(const f of g.effects){
   if(!f.motion||!f.resolved||!f.damage)continue
   const u=g.units.find(a=>a.id===f.from),e=erupts[u?.look],key='erupt'+f.from+'.'+f.end
   if(!e||live.has(key)||echoed.has(key))continue
   echoed.add(key)
   const o=add(key,{model:e[0],size:e[1],t:u.t,x:f.a*sc,z:f.b*sc,angle:f.end})
   if(o)o.until=time+o.g.duration('Birth')-.1
  }
  for(const [key,o] of live)if(o.until?time>o.until:!want.has(key)){
   live.delete(key)
   if(!o.until&&o.want.model&&o.want.model!=='claw'&&o.want.model!=='horse')farewell(o.root,o.g,time,false)
   else remove(o)
  }
  for(const [key,w] of want){
   let o=live.get(key)
   if(!o){o=add(key,w);if(!o)continue}
   o.want=w
  }
  for(const o of live.values()){
   const w=o.want,p=o.root.position,m=o.g.mesh
   if(w.go){
    // Snapshots come ten times a second: glide between them.
    const k=o.fresh?1:1-Math.exp(-dt*11),x=p.x+(w.x-p.x)*k,z=p.z+(w.z-p.z)*k,far=Math.hypot(x-p.x,z-p.z)
    if(far>.004){w.angle=o.angle=Math.atan2(x-p.x,z-p.z)}else w.angle=o.angle||0
    p.set(x,height(x,z),z);o.pace=T.MathUtils.damp(o.pace||0,far/Math.max(.001,dt),10,dt)
    const clip=o.pace>1?'Walk':'Stand'
    if(o.clip!==clip){o.clip=clip;o.g.play(clip,true,clip==='Walk'?2.6:1,.12)}
   }else{
    p.set(w.x,height(w.x,w.z)+(w.y||0),w.z)
    if(o.fresh){
     const birth=o.names.includes('Birth')&&(w.model!=='claw'||o.until)&&!w.clip
     o.clip=birth?'Birth':w.clip||'Stand';o.g.play(o.clip,!birth,1,0);o.born=time
    }else if(o.clip==='Birth'&&time-o.born>o.g.duration('Birth')-.05){o.clip='Stand';o.g.play('Stand',true,1,.1)}
   }
   const face=w.angle||0
   m.rotation.y=o.fresh?face:m.rotation.y+Math.atan2(Math.sin(face-m.rotation.y),Math.cos(face-m.rotation.y))*Math.min(1,dt*10)
   if(w.rise!=null){
    // The claw is raised and withdrawn by hand, so that all fingers of a hand move together.
    m.rotation.z=w.lean;m.position.y=.89*m.scale.y+w.rise*2.3*w.size/1.5-.15;m.rotation.y=face
   }
   o.fresh=false
   if(w.rise==null)o.g.update(dt)
  }
  for(let i=leaving.length-1;i>=0;i--){
   const o=leaving[i],k=(time-o.from)/o.long
   if(time>=o.end||time<o.from-1){remove(o);leaving.splice(i,1);continue}
   o.g.update(dt);if(k>.6)o.g.fade((k-.6)/.4)
  }
 }
 return {frame,farewell,get count(){return live.size},
  clear(){for(const o of [...live.values(),...leaving])remove(o);live.clear();leaving.length=0;echoed.clear()}}
}
