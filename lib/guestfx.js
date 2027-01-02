// What only the skills of 菜澤哲信 show: what he shouts, and the friends who float in to help.
// 學姊 wears the model of 稻姬 and crosses over from the target; the English teacher (阿市 and 阿國 in one, see scripts/make-guest.py)
// glides in beside him and, .8 s later, ends her lesson with a slam.
import * as T from 'three'
import {loadGeneral,loadCreature} from './nobunaga.js'
import {heroes} from './heroes.js'
import {lines} from './guests.js'
import {height,sc} from './valley.js'
const clamp=T.MathUtils.clamp,ease=k=>k*k*(3-2*k)
const face=heroes.findIndex(h=>h.id==='Gc01')
const pals={gc01W:{model:heroes.findIndex(h=>h.name==='稻姬'),secs:2.4,say:'學弟加油～'},gc01E:{model:'teacher',secs:2.8,say:'Repeat after me!'}}
// A balloon on the sheet above the field, over the bars and names.
function balloon(x,text,cx,cy,k,w){
 x.save();x.font='bold 15px system-ui,"Noto Sans CJK TC",sans-serif';x.textAlign='center';x.textBaseline='middle'
 const half=(x.measureText(text)?.width||text.length*14)/2+11;cx=clamp(cx,half+4,Math.max(half+4,w-half-4));cy=Math.max(44,cy)
 x.translate(cx,cy);x.scale(k,k);x.beginPath();x.moveTo(8-half,-36);x.lineTo(half-8,-36);x.quadraticCurveTo(half,-36,half,-28);x.lineTo(half,-16);x.quadraticCurveTo(half,-8,half-8,-8);x.lineTo(7,-8);x.lineTo(-2,2);x.lineTo(-5,-8);x.lineTo(8-half,-8);x.quadraticCurveTo(-half,-8,-half,-16);x.lineTo(-half,-28);x.quadraticCurveTo(-half,-36,8-half,-36);x.closePath()
 x.fillStyle='#fffdf2';x.strokeStyle='#2a1a10';x.lineWidth=2.5;x.stroke();x.fill();x.fillStyle='#2a1a10';x.fillText(text,0,-21.5);x.restore()
}
export function guestFx(scene,war,load=id=>typeof id==='string'?loadCreature(id):loadGeneral(id)){
 const kits=new Map(),signs=[],shows=[];let gone=false,then=null
 const kit=id=>{const i=pals[id].model;if(!kits.has(i)){kits.set(i,null);load(i).then(k=>{if(gone)k.dispose();else kits.set(i,k)}).catch(()=>{})}return kits.get(i)}
 const warm=()=>{for(const id in pals)kit(id)}
 function say(text,at,high,wait,secs,owner){
  const old=signs.findIndex(q=>q.owner===owner);if(old>=0)signs.splice(old,1)
  signs.push({text,at,high,age:-wait,secs,owner})
 }
 const leave=q=>{if(!q.pal)return;scene.remove(q.root);q.pal.dispose();q.pal=null}
 function cast(f,from,to,t){
  if(!lines[f.skill]||f.pulse)return
  const me=from.clone();me.y=height(me.x,me.z);say(lines[f.skill],me,2.45,0,pals[f.skill]?1:1.7,'me'+(f.from??0))
  if(!pals[f.skill])return
  kit(f.skill);const yaw=Math.hypot(to.x-from.x,to.z-from.z)>.3?Math.atan2(to.x-from.x,to.z-from.z):null
  shows.push({id:f.skill,age:0,from:me,to:to.clone(),by:f.from,yaw,lit:false})
 }
 function update(time,actors){
  if(actors)for(const a of actors.values())if(a.last?.hero===face&&!kits.size)warm()
  // Loading a friend may hold up a frame: nobody misses a line for it.
  const step=clamp(time-(then??time),0,.1);then=time
  for(let i=signs.length;i--;)if((signs[i].age+=step)>signs[i].secs)signs.splice(i,1)
  for(let i=shows.length;i--;){
   const q=shows[i],p=pals[q.id],age=q.age+=step,a=actors?.get(q.by)
   if(age>p.secs){leave(q);shows.splice(i,1);continue}
   const k=kits.get(p.model);if(!k){if(age>.6)q.age=.6;continue}
   if(!q.pal){
    q.pal=k.create(0,{glass:.94});q.root=new T.Group();q.root.add(q.pal.mesh);q.root.scale.setScalar(1.12);scene.add(q.root)
    q.yaw??=a?a.angle+Math.PI:0;q.pal.play('Stand',true,1,0);say(p.say,q.spot=new T.Vector3(),2.05,(q.id==='gc01E'?.95:1)-age,1.4,'pal'+q.by)
   }
   const c=Math.cos(q.yaw),s=Math.sin(q.yaw),base=a?.root.position||q.from,side=1.25
   // Where she ends up: at his left hand; the teacher a step in front.
   const ahead=q.id==='gc01E'?.75:-.1,gx=base.x+c*side+s*ahead,gz=base.z-s*side+c*ahead
   const sx=q.id==='gc01E'?gx+c*2.2:q.to.x,sz=q.id==='gc01E'?gz-s*2.2:q.to.z,go=ease(clamp(age/(q.id==='gc01E'?.55:.85),0,1))
   const x=sx+(gx-sx)*go,z=sz+(gz-sz)*go,leaving=clamp((age-p.secs+.6)/.6,0,1)
   let y=.32+.10*Math.sin(age*4)+.55*Math.sin(go*Math.PI)+leaving*1.3
   if(q.id==='gc01E'){const slam=clamp((age-.55)/.25,0,1),fall=clamp((age-.8)/.3,0,1);y+=slam*.9*(1-ease(fall))-.3*slam*(1-leaving)
    if(age>.55&&!q.act){q.act=true;q.pal.play(k.names.find(n=>/^(Attack Slam|Spell|Attack)/.test(n))||'Stand',false,1.3,.1)}
    if(age>.8&&!q.lit){q.lit=true;war?.play('thunderclapcaster',[x,height(x,z)+.06,z],time,{hue:[1,.55,.85],seed:7})}
   }else if(age>.85&&!q.lit){q.lit=true;war?.play('charmtarget',[base.x,base.y+1,base.z],time)}
   q.root.position.set(x,height(x,z)+y,z);q.spot.copy(q.root.position);q.pal.mesh.rotation.y=go<1&&q.id==='gc01W'?Math.atan2(gx-sx,gz-sz):q.yaw
   if(q.pal.mesh.parent)q.pal.update(step)
   q.pal.skin.material.opacity=.94*clamp(age*5,0,1)*(1-leaving)
  }
 }
 const spot=new T.Vector3()
 function talk(x,camera,w,h){
  for(const q of signs){
   if(q.age<0)continue
   spot.set(q.at.x,q.at.y+q.high,q.at.z).project(camera);if(Math.abs(spot.z)>1||Math.abs(spot.x)>1.05||Math.abs(spot.y)>1.05)continue
   balloon(x,q.text,(spot.x+1)*.5*w,(1-spot.y)*.5*h-20,clamp(q.age*9,.05,1)*(1+.14*Math.max(0,1-q.age*5))*clamp((q.secs-q.age)*8,.05,1),w)
  }
 }
 function clear(){for(const q of shows)leave(q);signs.length=shows.length=0}
 return {cast,update,talk,clear,warm,get signs(){return signs.length},get shows(){return shows.filter(q=>q.pal).length},dispose(){gone=true;clear();for(const k of kits.values())k?.dispose();kits.clear()}}
}
