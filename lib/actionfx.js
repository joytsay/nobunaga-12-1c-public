import {tuning} from './studio.js'
import * as T from 'three'
import {height,sc} from './valley.js'
import {techniques} from './techniques.js'
import {visual,drawSkill} from './skillfx.js'
import {warStates} from './warstate.js'
import {guestFx} from './guestfx.js'
const V=T.Vector3,tau=2*Math.PI
// Separate the actual roof, rooms and foundations of a newly fallen building.
// Every chunk pivots around its own centre of mass and lands on the local slope.
export function breakApart(scene,mesh,now){
 const g=mesh.geometry,p=g.attributes.position,blocks=new Map()
 mesh.updateWorldMatrix(true,false)
 for(let i=0;i<g.index.count;i+=3){
  let face=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)]
  const col=face.reduce((n,j)=>n+p.getX(j),0)/3
  const row=face.reduce((n,j)=>n+p.getZ(j),0)/3
  const floor=Math.max(0,Math.floor(face.reduce((n,j)=>n+p.getY(j),0)/5.2))
  const id=floor*16+(col<-.42?1:col>.42?2:0)+(row<-.42?4:row>.42?8:0)
  if(!blocks.has(id))blocks.set(id,{indices:[],floor,col,row})
  blocks.get(id).indices.push(...face)
 }
 const pieces=[]
 for(const {indices,floor,col,row} of blocks.values()){
  const shape=new T.BufferGeometry()
  for(const [k,attr] of Object.entries(g.attributes)){
   const values=new Float32Array(indices.length*attr.itemSize)
   for(let i=0;i<indices.length;i++)for(let j=0;j<attr.itemSize;j++)values[i*attr.itemSize+j]=attr.getComponent(indices[i],j)
   shape.setAttribute(k,new T.BufferAttribute(values,attr.itemSize))
  }
  shape.setIndex(indices.map((v,i)=>i))
  shape.computeBoundingBox()
  const center=shape.boundingBox.getCenter(new V())
  shape.translate(-center.x,-center.y,-center.z)
  const obj=new T.Mesh(shape,mesh.material)
  obj.position.copy(center.applyMatrix4(mesh.matrixWorld));obj.scale.copy(mesh.scale)
  scene.add(obj)
  const dir=Math.atan2(row,col),v=1.1+Math.random()*1.7
  pieces.push({obj,start:now+.23/(floor+1)+Math.random()*.15,vel:new V(Math.cos(dir)*v,Math.random()*2.6,Math.sin(dir)*v),spin:new V(Math.random()*2.6-1.3,Math.random()*1.2,Math.random()*2.6-1.3),bounces:0})
 }
 return pieces
}
export function effectsKit(scene,small,lit=false,gpu=null,war=null){
 // Keep the light count constant, even through a long meteor shower. Only
 // the dominant nearby cast tints the actual terrain, armour and buildings.
 const light=lit?new T.PointLight(0xffffff,0,10,2):null
 if(light)scene.add(light)
 const states=lit?warStates(scene,small,war):null,guests=lit?guestFx(scene,war):null
 let pieces=[],glints=[],dots=[],labels=[],spells=[]
 const shape=new T.SphereGeometry(1,5,3)
 const pool=new Map()
 function glow(pos,color,size,life,t){
  glints.push({p:pos.clone(),color,size,life,t})
 }
 function sparks(pos,color,count,speed,t){
  if(!small&&!pool.has(color))pool.set(color,new T.MeshBasicMaterial({color}))
  for(let i=0;i<(small?count*.52:count);i++){
   if(dots.length>84)break
   const obj=small?{position:new V(),color:'#'+color.toString(16).padStart(6,'0')}:new T.Mesh(shape,pool.get(color)),a=Math.random()*tau,d=speed*(.21+.79*Math.random())
   obj.position.copy(pos);if(!small)scene.add(obj)
   dots.push({obj,t,life:.23+.44*Math.random(),v:new V(Math.sin(a)*d,d*(.44+Math.random()),Math.cos(a)*d),s:.036+Math.random()*.047})
  }
 }
 function collapse(a,t){
  pieces.push(...breakApart(scene,a.mesh,t))
  for(let j=0;j<4;j++){
   const p=a.root.position.clone().add(new V(Math.sin(j*2.4),.8+1.25*j,Math.cos(j*2.4)))
   sparks(p,0xff9e38,12,5,t+.14*j)
   glow(p,'255,119,29',4.6,1.5,t+.12*j)
  }
 }
 function float(pos,amount,coin,t){
  labels.push({pos:pos.clone(),amount,coin,t})
 }
 function strike(f,p,t){
  if(!f.type){
   glow(p,'255,217,121',.84,.22,t)
   return
  }
  // Item discharges and regeneration use the same art as their skill families.
  const event=techniques[f.skill]?f:{...f,skill:f.type===1?'qg05T':f.type===2?'qh05E':'qc02E'}
  const x=f.x*sc,z=f.y*sc
  const from=Number.isFinite(x+z)?new V(x,height(x,z)+1.15,z):p.clone()
  const q=visual(event,from,p.clone(),t)
  states?.cast(event,from,t);guests?.cast(event,from,p,t)
  spells.push(q)
  // The original art comes first; lightning keeps its drawn bolt as well.
  if(states?.holds(event)||war?.add(q))q.war=q.spec.kind!=='lightning'
  if(!q.war&&gpu?.has(q))gpu.add(q)
  // Highlight actual victims, including units away from the centre of an area.
  for(const hit of (f.hits||[]).slice(0,small?4:8)){
   const x=hit.x*sc,z=hit.y*sc
   glow(new V(x,height(x,z)+.98,z),'255,234,176',1.55,.19,t)
  }
 }
 function update(time,dt,actors,camera,tick=0){
  dots=dots.filter(q=>{
   let age=time-q.t
   if(age<0){q.obj.visible=false;return true}
   if(age>q.life){if(!small)scene.remove(q.obj);return false}
   q.obj.visible=true
   q.v.y-=12*dt;q.obj.position.addScaledVector(q.v,dt)
   q.size=q.s*(1-age/q.life)
   if(!small)q.obj.scale.setScalar(q.size)
   return true
  })
  pieces=pieces.filter(q=>{
   let {obj,start,spin,vel}=q,age=time-start
   if(age<0)return true
   if(age>4.6){scene.remove(obj);obj.geometry.dispose();return false}
   if(age>2.3)obj.scale.setScalar(Math.max(.001,1-(age-2.3)/2.3))
   if(q.bounces>2)return true
   const p=obj.position
   vel.y-=16*dt;p.addScaledVector(vel,dt)
   obj.rotation.x+=spin.x*dt;obj.rotation.y+=spin.y*dt;obj.rotation.z+=spin.z*dt
   const y=height(p.x,p.z)+.11
   if(p.y<y){
    if(!q.bounces)glow(p,'208,171,114',1.85,.75,time)
    p.y=y;vel.y*=-.22;vel.x*=.33;vel.z*=.33;spin.multiplyScalar(.43);q.bounces++
   }
   return true
  })
  labels=labels.filter(q=>time-q.t<.94)
  spells=spells.filter(q=>time-q.t<q.duration)
  glints=glints.filter(q=>time-q.t<q.life)
  let best=0
  if(light)light.intensity=0
  for(const q of spells){
   const {kind}=q.spec
   if(kind==='cyclone'||kind==='shield'||kind==='strength'||kind==='haste'||kind==='transform'||kind==='frenzy'||kind==='triple'){
    const actor=actors?.get(q.f.from)
    if(actor?.last.hp){q.p.copy(actor.root.position);q.p.y+=.18}
    else if(actors)q.duration=0
   }
   if(!light||!camera||!q.duration)continue
   const life=(time-q.t)/q.duration
   if(life<0||life>=1)continue
   const power=Math.min(1,life*12,2.25*(1-life))*(kind==='lightning'?1.25:kind==='cyclone'?1:.68)
   const focus=q.f.line?q.from:q.p
   const score=power/(35+focus.distanceToSquared(camera.position))
   if(score<=best)continue
   best=score
   light.color.setHex(q.spec.color)
   light.position.copy(focus);light.position.y+=2.15
   light.intensity=power*(kind==='cyclone'?53:33)
   light.distance=6+Math.min(7,q.radius)
  }
  if(gpu&&camera)gpu.update(time,camera)
  states?.update(time,actors,tick);guests?.update(time,actors)
  if(war&&camera)war.update(time,camera)
 }
 function draw(overlay,camera,w,h,time,actors){
  overlay.save();overlay.globalCompositeOperation='lighter'
  const p=new V()
  // Mobile sparks share the existing effects overlay and 3D trajectories.
  if(small)for(const {obj,size} of dots){
   if(!obj.visible)continue
   p.copy(obj.position).project(camera)
   if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)continue
   const r=Math.min(5,h*size/camera.position.distanceTo(obj.position))
   overlay.fillStyle=obj.color
   overlay.fillRect((p.x+1)*.5*w-r,(1-p.y)*.5*h-r,2*r,2*r)
  }
  for(let q of glints){
   if(time<q.t)continue
   const life=1-(time-q.t)/q.life
   p.copy(q.p).project(camera)
   if(Math.abs(p.x)>1.2||Math.abs(p.y)>1.2||Math.abs(p.z)>1)continue
   const x=(p.x+1)*.5*w,y=(1-p.y)*.5*h,r=Math.min(h*.36,h*q.size/camera.position.distanceTo(q.p))*(1.1-.3*life)
   const grad=overlay.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,'rgba('+q.color+','+(life*.88)+')')
   grad.addColorStop(.31,'rgba('+q.color+','+life*.34+')')
   grad.addColorStop(1,'rgba('+q.color+',0)')
   overlay.fillStyle=grad;overlay.fillRect(x-r,y-r,r*2,r*2)
  }
  overlay.globalCompositeOperation='source-over'
  for(const q of spells){
   if(q.duration>0&&!q.war&&!gpu?.has(q))drawSkill(overlay,camera,w,h,q,(time-q.t)/q.duration,small)
  }
  // Let the combatants show through dense blasts. Match the actor's
  // projected torso, including the local displacement of aerial attacks.
  if(actors&&spells.some(q=>!q.war&&!gpu?.has(q))){
   overlay.save()
   overlay.globalCompositeOperation='destination-out'
   const strength=spells.some(q=>q.spec.kind==='lightning')?.41:.71
   for(const a of actors.values()){
    if(!a.root.visible||a.last.kind!=='hero'||!a.last.hp)continue
    p.copy(a.root.position)
    if(a.stunt)p.add(a.mesh.position)
    p.y+=1.27*a.baseScale
    p.applyMatrix4(camera.matrixWorldInverse)
    if(p.z>=-.2)continue
    const r=Math.min(h*.32,h*camera.projectionMatrix.elements[5]*.5*a.baseScale/(-p.z))
    p.applyMatrix4(camera.projectionMatrix)
    if(Math.abs(p.x)>1.32||Math.abs(p.y)>1.32||Math.abs(p.z)>1||r<4)continue
    overlay.save()
    overlay.translate((1+p.x)*w*.5,(1-p.y)*h*.5)
    overlay.scale(r*1.17,r*1.67)
    const g=overlay.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(0,0,0,'+strength+')')
    g.addColorStop(.38,'rgba(0,0,0,'+strength*.83+')')
    g.addColorStop(1,'rgba(0,0,0,0)')
    overlay.fillStyle=g;overlay.fillRect(-1,-1,2,2)
    overlay.restore()
   }
   overlay.restore()
  }
  overlay.textAlign='center';overlay.lineJoin='round';overlay.lineWidth=3
  const occupied=[]
  for(let q of labels){
   if(!q.coin&&!tuning['field.numbers'])continue
   const t=(time-q.t)/.94
   p.copy(q.pos);p.y+=2.55;p.project(camera)
   if(t<0||Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1||camera.position.distanceTo(q.pos)>34)continue
   const x=(1+p.x)*w/2+(q.coin?46:-43)
   let y=(1-p.y)*h/2-34-39*t
   while(occupied.some(o=>Math.abs(x-o.x)<54&&Math.abs(y-o.y)<20))y-=21
   if(y<12)continue
   occupied.push({x,y})
   const text=q.coin?'+'+q.amount+' 金':'−'+q.amount
   overlay.globalAlpha=Math.min(1,(1-t)*3)
   overlay.font='bold '+(q.amount>=100?18:15)+'px system-ui,"Noto Sans CJK TC",sans-serif'
   overlay.strokeStyle='#1d1110';overlay.strokeText(text,x,y)
   overlay.fillStyle=q.coin?'#ffdc53':'#fff1c1';overlay.fillText(text,x,y)
  }
  overlay.restore()
 }
 function dispose(){states?.dispose();guests?.dispose();gpu?.dispose();war?.dispose();if(light){scene.remove(light);light.dispose()}shape.dispose();for(let mat of pool.values())mat.dispose()}
 function reset(){states?.clear();guests?.clear();gpu?.clear();war?.clear();spells=[];glints=[];labels=[]}
 return {update,draw,talk:(...a)=>guests?.talk(...a),dispose,collapse,strike,float,reset,blow:(u,p,t,tick)=>states?.blow(u,p,t,tick)}
}
