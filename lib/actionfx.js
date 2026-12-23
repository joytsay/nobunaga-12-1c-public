import {tuning} from './studio.js'
import * as T from 'three'
import {height,sc} from './valley.js'
import {techniques} from './techniques.js'
import {visual,drawSkill} from './skillfx.js'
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
export function effectsKit(scene,small){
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
 function strike(f,p,t,role=-1){
  const spec=techniques[f.skill]
  if(spec&&!f.thorns&&f.skill!=='A05G'){
   const x=f.x*sc,z=f.y*sc
   const from=new V(x,height(x,z)+1.15,z)
   spells.push(visual(f,from,p.clone(),t))
   if(!f.pulse||f.remaining%3===0){
    const at=f.line?from:p
    glow(at,spec.rgb,1.66,.36,t)
    sparks(at,spec.color,f.pulse?3:7,3.6,t)
   }
   return
  }
  if(f.thorns){
   spells.push({p:p.clone(),t,duration:.69,thorns:true,count:f.count||45})
   for(const hit of f.hits||[]){
    const x=hit.x*.055,z=hit.y*.055
    glow(new V(x,height(x,z)+1,z),'146,183,255',2.85,.34,t+.08)
   }
  }
  if(f.type===1&&role===2&&!f.line)spells.push({p:p.clone(),t,duration:.43,bolt:true})
  if(f.type===3)spells.push({p:p.clone(),t,duration:.81,bolt:false,heal:role===5,guard:role===4})

  const color=f.thorns?'211,116,255':f.line?'255,127,35':['255,217,121','108,213,255','48,255,173','255,99,25'][f.type]
  glow(p,color,f.type?3.65:.74,f.type?.57:.22,t)
  if(f.type)sparks(p,f.thorns?0xc55fff:f.line?0xff9710:[0,0x97eaff,0x67ffbc,0xffb62d][f.type],f.type===3?27:15,5.4,t)
  if(f.type===3)for(let i=0;i<7;i++){
   let a=i*tau/7,v=p.clone().add(new V(Math.cos(a)*3.17,0,Math.sin(a)*3.17))
   sparks(v,0xff702e,6,4,t+.17)
   glow(v,color,2.24,.55,t+.17)
  }
 }
 function update(time,dt){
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
 }
 function draw(overlay,camera,w,h,time){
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
  // Project each shaft independently so that the flame follows the camera tilt.
  const tip=new V()
  for(let q of spells){
   const t=(time-q.t)/q.duration
   if(t<0||t>=1)continue
   if(q.spec){drawSkill(overlay,camera,w,h,q,t,small);continue}
   const strength=Math.sin(Math.PI*Math.sqrt(t))
   if(q.bolt){
    p.copy(q.p).project(camera)
    if(Math.abs(p.z)>1||Math.abs(p.x)>1.27||Math.abs(p.y)>1.27)continue
    overlay.beginPath()
    for(let i=0;i<=10;i++){
     const f=i/10
     p.copy(q.p)
     p.y+=f*5.78;p.x+=Math.sin(f*7+Math.floor(t*7))*.36*Math.sin(f*Math.PI)
     p.z+=Math.sin(i*2.3-t*4)*.27*Math.sin(f*Math.PI)
     p.project(camera)
     overlay.lineTo((p.x+1)*w*.5,(1-p.y)*h*.5)
    }
    overlay.lineJoin='round'
    for(const [scale,col] of [[9,'#126fff55'],[4,'#55d9ffa0'],[1.8,'#eaffff']]){
     overlay.strokeStyle=col;overlay.lineWidth=scale*strength;overlay.stroke()
    }
   }else{
    const hue=q.thorns?'207,101,255':q.heal?'48,255,179':q.guard?'92,180,255':'255,101,9'
    if(q.thorns)overlay.globalCompositeOperation='source-over'
    for(let j=0;j<(q.thorns?q.count:15);j+=small&&!q.thorns?2:1){
     let a=j*2.4+t,r=(.2+(j%7)*.37)*(.52+1.26*t)
     if(q.thorns){a=j*2.4;r=Math.sqrt((j+1)/q.count)*9.7}
     p.copy(q.p);p.x+=r*Math.sin(a);p.z+=r*Math.cos(a)
     if(q.thorns)p.y=height(p.x,p.z)
     tip.copy(p);tip.y+=strength*(1.3+(j%4)*.84)
     if(q.thorns){tip.x+=.18*Math.sin(a);tip.z+=.18*Math.cos(a);tip.y+=strength*1.1}
     p.project(camera);tip.project(camera)
     if(Math.abs(p.x)>1.25||Math.abs(p.y)>1.25||Math.abs(p.z)>1||Math.abs(tip.z)>1)continue
     let x=(p.x+1)*w*.5,y=(1-p.y)*h*.5,x1=(tip.x+1)*w*.5,y1=(1-tip.y)*h*.5
     const grad=overlay.createLinearGradient(x,y,x1,y1)
     grad.addColorStop(0,'rgba('+hue+','+.78*strength+')')
     grad.addColorStop(.38,'rgba('+hue+','+.36*strength+')')
     grad.addColorStop(1,q.thorns?'rgba(246,220,255,'+strength+')':'rgba('+hue+',0)')
     let half=Math.min(32,.33*h/camera.position.distanceTo(q.p))*strength
     if(q.thorns){
      half*=.46
      grad.addColorStop(0,'#190d1b')
      grad.addColorStop(.24,'#341032')
      grad.addColorStop(.76,'#4c183d')
      grad.addColorStop(.95,'#c488ce')
      overlay.fillStyle='rgba(43,3,43,'+.69*strength+')'
      overlay.beginPath();overlay.ellipse(x,y,half*2.6,half*1.7,a,0,2*Math.PI);overlay.fill()
     }
     overlay.fillStyle=grad;overlay.beginPath()
     overlay.moveTo(x-half,y);overlay.lineTo(x1,y1);overlay.lineTo(x+half,y);overlay.fill()
    }
    overlay.globalCompositeOperation='lighter'
   }
  }
  overlay.globalCompositeOperation='source-over'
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
 function dispose(){shape.dispose();for(let mat of pool.values())mat.dispose()}
 return {update,draw,dispose,collapse,strike,float}
}
