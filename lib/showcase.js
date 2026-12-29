import {frameClock} from './pacing.js'
import * as T from 'three'
import {loadGeneral,motions} from './nobunaga.js'
import {visual,drawSkill} from './skillfx.js'
import {softMap} from './landscape.js'

export async function showcase(canvas,signal,options,overlay){
 const kit=await loadGeneral(options.current.hero)
 if(signal.aborted){kit.dispose();return}
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}):(await import('./soft3d.js')).rasterizer(canvas,true)
 if(signal.aborted){kit.dispose();renderer.dispose();return}
 const labels={'Spell':'施法','Spell Throw':'投擲','Morph':'變身','Morph Alternate':'解除變身','Stand Channel':'引導','Attack Range':'遠攻','Stand 3':'待機三','Stand 4':'待機四','Decay Flesh':'倒地','Decay Bone':'消散','Attack Walk Stand Spell Alternate':'旋風'}
 const choices=kit.names.map(name=>{
  const basic=name.replace(' Alternate','')
  return [name,(motions.find(m=>m[0]===basic)?.[1]||labels[basic]||basic)+(name.includes(' Alternate')?'・變身':'')]
 })
 const actor=kit.create(0),scene=new T.Scene()
 actor.mesh.scale.setScalar(actor.size)
 const camera=new T.PerspectiveCamera(34,1,.1,60)
 const key=new T.DirectionalLight(0xffe5c7,2.1),back=new T.DirectionalLight(0xb9dfff,2.9)
 key.position.set(-3,5,4);back.position.set(3,2,-3)
 const contact=new T.Mesh(new T.PlaneGeometry(2.1,1.65),new T.MeshBasicMaterial({map:softMap(),color:0x040509,transparent:true,opacity:.89,depthWrite:false}))
 contact.rotation.x=-Math.PI/2
 scene.add(key,back,new T.HemisphereLight(0xf5f5ff,0xc4b79b,1.65),actor.mesh,contact)
 scene.fog=new T.FogExp2(0x20344a,.0001)
 let savedView=null,preview=null,previewTime=0,spell=null
 const ctx=overlay?.getContext('2d')
 const resize=()=>{
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
  const ratio=Math.min(gl?2:1,devicePixelRatio,Math.sqrt((gl?1100000:235000)/(w*h)))
  renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
  if(overlay){overlay.width=canvas.width;overlay.height=canvas.height}
  savedView=null
  camera.aspect=w/h
  camera.updateProjectionMatrix()
 }
 const obs=new ResizeObserver(resize)
 obs.observe(canvas);resize()
 // Framing envelopes sampled over all 12 source clips. Values are
 // [vertical center, vertical distance, horizontal distance at aspect=1].
 const frames=[
  [.99,4.61,4.25],[1,4.63,5.3],[1,4.2,5.95],[1.05,4.32,6.15],
  [1.39,7.15,6.6],[1.56,7.43,6.85],[1.18,7.6,6.4],[1.4,6.5,5.95],
  [1.43,6.65,3.8],[1.16,4.84,7.63],[1.4,7.27,7.61],[4.45,17.8,7.1]
 ]
 let yaw=.37,pitch=.145,distance=1,last=0,pose=-1,team=-1
 const fingers=new Map(),on=(n,fn)=>canvas.addEventListener(n,fn,{signal})
 const clamp=T.MathUtils.clamp
 const span=()=>{const [a,b]=fingers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
 on('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)})
 on('pointermove',e=>{
  const prev=fingers.get(e.pointerId)
  if(!prev)return
  if(fingers.size===1){
   yaw+=(e.clientX-prev.clientX)*.013
   pitch=clamp(pitch+(e.clientY-prev.clientY)*.007,-.12,1.24)
   fingers.set(e.pointerId,e)
  }else{
   const before=span();fingers.set(e.pointerId,e)
   distance=clamp(distance*before/Math.max(span(),1),.49,1.55)
  }
 })
 for(const name of ['pointerup','pointercancel','lostpointercapture'])on(name,e=>fingers.delete(e.pointerId))
 on('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.001),.49,1.55)})
 const draw=(ms,display,skip)=>{
  if(skip||document.hidden)return
  const dt=Math.min(.075,(ms-last)/1000);last=ms
  const opt=options.current
  if(team!==opt.team){team=opt.team;actor.team(team)}
  if(pose!==opt.pose||opt.preview!==preview){
   pose=opt.pose;preview=opt.preview
   previewTime=preview?actor.duration(choices[pose][0]):0
   actor.play(choices[pose][0],!preview,1,.065)
   if(ctx){
    ctx.clearRect(0,0,overlay.width,overlay.height)
    spell=preview?visual({skill:preview,preview:true,radius:32},new T.Vector3(0,1.06,0),new T.Vector3(0,.21,0),ms/1000+.13):null
    if(spell&&['hook','siphon','arrow','swallow','wave','rush','boomerang','greatFang','fang','shot','poison','blink','recall','bomb','leap','thrust','flash'].includes(spell.spec.kind))spell.p.set(1.65,.96,.85)
   }
  }
  if(previewTime>0&&(previewTime-=dt)<=0)actor.play('Stand',true,1,.13)
  const view=opt.paused?[distance,pitch,yaw,pose,team,camera.aspect].join('/'):null
  if(view&&view===savedView)return
  savedView=view
  if(!opt.paused)actor.update(dt)
  const [mid,vertical,horizontal]=frames[motions.findIndex(m=>m[0]===choices[pose][0])]||[1.3,6.2,6.4]
  const range=distance*([25,68].includes(opt.model)?1.42:1)*Math.max(vertical,horizontal/camera.aspect)
  camera.position.set(0,mid+Math.sin(pitch)*range,Math.cos(pitch)*range)
  camera.lookAt(0,mid,0);camera.updateMatrixWorld()
  actor.mesh.rotation.y=yaw
  renderer.render(scene,camera)
  if(spell){
   const t=(ms/1000-spell.t)/spell.duration
   ctx.clearRect(0,0,overlay.width,overlay.height)
   if(t>=1)spell=null
   else drawSkill(ctx,camera,overlay.width,overlay.height,spell,t,true)
  }
 }
 const clock=frameClock(draw,!gl,()=>!document.hidden&&!options.current.paused)
 clock.start()
 signal.addEventListener('abort',()=>{
  clock.stop();obs.disconnect()
  contact.geometry.dispose();contact.material.map.dispose();contact.material.dispose()
  actor.dispose();kit.dispose();renderer.dispose()
 },{once:true})
 return {reset(){pitch=.145;yaw=.37;distance=1},motions:choices}
}
