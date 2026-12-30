import {loadMotion,peerMotion} from './prediction.js'
import {shouldSteer} from './steering.js'
import {ascent,loadGeneral,loadCreature} from './nobunaga.js'
import {bodies,forms,formOf,modelsFor} from './callups.js'
import {troupe} from './troupe.js'
import {groupRigs} from './rigs.js'
import {framePacer,frameClock} from './pacing.js'
import {createForecast} from './roomwire.js'
import {playerMotion,stepPlayer,playbackTime,recordPosition,samplePosition} from './movement.js'
import {mobileBrowser} from './device.js'
import {drawGuidance} from './guidance.js'
import {tuning} from './studio.js'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {world} from './atlas.js'
import {landscape,paint,height,sc,hue,softMap,X,Z} from './landscape.js'
import {makeSilk,flutter,archUV,lightProbe} from './surfaces.js'
import {blocksView,river} from './valley.js'
import {exchanges} from './exchange.js'
import {dusk} from './daylight.js'
import {sound,footstep,deathCry,cue,fieldAudio,silenceField} from './sound.js'
import {effectsKit} from './actionfx.js'
import {ultimates} from './ultimates.js'
import {warfx} from './warfx.js'
import {techniques} from './techniques.js'
import {wears} from './craft.js'
import {heroes} from './heroes.js'
import {lanes,shield} from './arena.js'
import {veiled} from './craft.js'
const V=T.Vector3,twopi=2*Math.PI
const clamp=T.MathUtils.clamp
const colors=['#ca3042','#3764ca','#682779','#2d5957','#df8322','#eae0cf','#ac2554','#14457f','#258565']
const vec=(x,z,y=0)=>new V(x,height(x,z)+y,z)
const localNormal=new V(0,0,1),slope=new V()
function groundAngle(o,x,z){
 slope.set(height(x-.2,z)-height(x+.2,z),.4,height(x,z-.2)-height(x,z+.2)).normalize()
 o.quaternion.setFromUnitVectors(localNormal,slope)
}
function actorType(u){
 return u.kind==='hero'?'Unit6':u.kind==='base'?'Citadel':u.kind==='tower'?'Watch':'Unit7'
}
class UnitGroup extends T.Group {
 updateMatrixWorld(force){
  if(this.visible)super.updateMatrixWorld(force)
 }
}
// The light that carries a fallen hero away: warm at his feet, gone at the top.
// One upright sheet, bright in the middle, that always turns to the camera.
const beamShape=new T.PlaneGeometry(3.4,13,12,8).translate(0,6.5,0)
beamShape.setAttribute('color',new T.BufferAttribute(new Float32Array(Array.from({length:beamShape.attributes.position.count},(_,i)=>{
 const p=beamShape.attributes.position,k=Math.cos(p.getX(i)/1.7*Math.PI/2)**2*(1-p.getY(i)/13)*Math.min(1,p.getY(i)/1.2+.25)
 return [k,k*.86,k*.52]
}).flat()),3))
function makeActor(a,prefab,shadowTexture,mat,own,general){
 const mesh=general?.mesh??prefab.clone(),root=new UnitGroup(),parts={}
 const mobile=!!a.speed
 root.add(mesh)
 let baseScale=a.kind==='hero'?(own?1.14:1.06):general?1.06:mobile?.725:a.kind==='tower'?.97:.8
 mesh.scale.setScalar(baseScale*(general?1.22*general.size:1))
 mesh.traverse(m=>{
  if(!m.isMesh)return
  if(!mobile)m.userData.scenery=true
  m.castShadow=true;m.receiveShadow=true
  if(m.name.endsWith('_cloak'))m.geometry=m.geometry.clone()
  parts[m.name.split('_').at(-1)]=m
 })
 const contact=new T.Mesh(new T.PlaneGeometry(1,1,1,1),new T.MeshBasicMaterial({map:shadowTexture,color:0x081636,transparent:true,opacity:.68,depthWrite:false}))
 contact.rotation.x=-Math.PI/2;contact.scale.setScalar(mobile?2.45:6.6);contact.position.y=.057;root.add(contact)
 const ring=new T.Mesh(new T.RingGeometry(.937,1,48),new T.MeshBasicMaterial({color:own?'#6cf641':hue[a.t],transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false}))
 ring.rotation.x=-Math.PI/2;ring.position.y=.081;root.add(ring)
 ring.scale.setScalar(mobile?baseScale*.74:a.kind==='base'?4:2.5)
 const pos=vec(a.x*sc,a.y*sc)
 root.position.copy(pos)
 groundAngle(contact,pos.x,pos.z);ring.quaternion.copy(contact.quaternion)
 return {root,general,parts,mesh,ring,contact,baseScale,own,from:pos.clone(),to:pos,stamp:0,duration:.15,phase:a.id,angle:a.t?2.09:-1.06,desired:a.t?2.09:-1.06,attack:0,tag:actorType(a)+'-'+a.t+'-'+a.hero,run:0}
}
function pose(state,u,dt,time,cloth){
 if(state.general)return state.general.pose(state,u,dt,time)
 const {parts:b,mesh:m,root}=state
 let speed=state.run
 const hit=Math.max(0,state.attack-time)/.44,swing=Math.sin(hit*Math.PI)
 state.phase+=dt*(11+speed*3)
 let s=Math.sin(state.phase)*speed,step=Math.cos(state.phase)
 m.rotation.y=state.angle
 m.position.y=Math.abs(s)*.097+Math.sin(time*3.5+u.id)*.012
 b.chest.rotation.x=-.17*speed-.18*swing
 b.chest.rotation.y=-s*.11+.86*Math.sin(hit*twopi)*hit
 b.head.rotation.y=-b.chest.rotation.y*.45
 b.head.rotation.x=.045*Math.sin(time*2.7)+.1*speed
 for(let side of ['R','L']){
  let a=side==='R'?1:-1
  b['hip'+side].rotation.x=.86*s*a+.19*speed+.07
  b['knee'+side].rotation.x=-.13-speed*(.27+.84*Math.max(0,-a*step))
  b['arm'+side].rotation.z=-a*(.18+.13*speed+(a>0?.57*swing:0))
  b['arm'+side].rotation.x=-s*.49*a+(a>0?.10+.89*swing:0)
  b['elbow'+side].rotation.x=.31+.55*speed+(a>0?.44*swing:0)
 }
 if(b.cloak){
  if(cloth)flutter(b.cloak,time,speed,u.id)
  b.cloak.rotation.x=-.08-.38*speed-Math.sin(time*4+u.id)*.048
  b.cloak.rotation.z=.055*Math.sin(time*5)
 }
 if(u.hp<=0){
  m.rotation.z=Math.min(Math.PI/2,m.rotation.z+dt*4)
  m.position.y+=.2*m.rotation.z
 }else m.rotation.z=0
}
// 聯合軍 sees the map mirrored across the top-left to bottom-right diagonal, as in 傳說對決:
// its keep is bottom left, the enemy top right, and 上路/下路 are the same lanes for both sides.
// The mirror swaps the two axes, so it is its own inverse.
export const flipMap=(t,x,y)=>t?{x:y,y:x}:{x,y}
function mapHud(canvas,ctx,g,you,yaw,tactical,chart,pan,viewYaw){
 const w=canvas.width,h=canvas.height,mirror=you.t===1
 const at=a=>{const p=flipMap(you.t,a.x,a.y);return [p.x*w/world,p.y*h/world]}
 ctx.save();if(mirror)ctx.setTransform(0,h/w,w/h,0,0,0)
 ctx.drawImage(chart,0,0,w,h);ctx.restore()
 ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='#8f782948';ctx.lineCap='round'
 for(let road of lanes){
  ctx.beginPath();road.forEach(p=>ctx.lineTo(...at(p)));ctx.stroke()
 }
 const [x,y]=at(pan||you)
 if(!tactical){
  // Camera heading on the map: forward is (sin yaw, -cos yaw) in world x/z; mirrored maps swap the axes.
  const fx=Math.sin(yaw),fz=-Math.cos(yaw),face=mirror?Math.atan2(fx,fz):Math.atan2(fz,fx)
  ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,46,face-.72,face+.72);ctx.closePath()
  ctx.fillStyle='#f9dd7711';ctx.fill()
  ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.strokeRect(x-15,y-13,30,26)
 }
 for(let a of g.units){
  if(!a.hp||a.t!==you.t&&veiled(g,a))continue
  let [px,py]=at(a),r=a.kind==='base'?12:a.kind==='tower'?8:a.kind==='foot'&&a.mirror==null?3:6
  ctx.strokeStyle='#01132c';ctx.lineWidth=2;ctx.fillStyle=a.t===you.t?'#00b647':'#df2925'
  ctx.beginPath();if(a.speed)ctx.arc(px,py,r,0,twopi);else{
   ctx.fillStyle='#ffe444'
   for(let i=0;i<=4;i++){const angle=i*Math.PI*.5;ctx.lineTo(px+Math.sin(angle)*r,py+Math.cos(angle)*r)}
  }
  ctx.fill();ctx.stroke()
 }
 // Your pack horse on its way.
 if(you.horse){const [x,y]=at(you.horse);ctx.fillStyle='#ffa52e';ctx.strokeStyle='#01132c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5,0,twopi);ctx.fill();ctx.stroke()}
 const [hx,hy]=at(you)
 ctx.beginPath();ctx.arc(hx,hy,9,0,twopi);ctx.fillStyle='#ffe466';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke()
}
function disposeAll(scene,geos){
 const materials=new Set(),geometries=new Set(geos),maps=new Set()
 scene.traverse(m=>{if(m.material)materials.add(m.material);if(m.geometry)geometries.add(m.geometry);if(m.isInstancedMesh)m.dispose()})
 for(let m of materials){if(m.map)maps.add(m.map);m.dispose()}
 for(let g of geometries)g.dispose()
 for(let m of maps)m.dispose()
}
export async function mountField(canvas,hud,mini,state,notify,stop){
 const mobile=mobileBrowser(navigator,matchMedia('(pointer:coarse)').matches)||state.current.touch||Math.min(innerWidth,innerHeight)<=600||navigator.deviceMemory<=4
 const ctx=canvas.getContext('webgl2',{alpha:false,antialias:!mobile,powerPreference:'high-performance'})
 const renderer=ctx?new T.WebGLRenderer({canvas,context:ctx,antialias:!mobile}):(await import('./soft3d.js')).rasterizer(canvas)
 const low=mobile||!ctx
 let loaded=0
 const track=async task=>{
  const asset=await task
  if(!stop.aborted)state.current.progress(++loaded)
  return asset
 }
 const loader=new T.TextureLoader()
 const roster=new Map(),pending=new Set()
 async function recruit(id){
  if(pending.has(id)||roster.has(id))return
  for(const n of modelsFor(heroes[id]))beast(n)
  pending.add(id)
  try{
   const model=await loadGeneral(id)
   if(stop.aborted)model.dispose()
   else roster.set(id,model)
  }finally{pending.delete(id)}
 }

 const initial=new Set(state.current.info.game.units.filter(u=>u.kind==='hero').map(u=>u.hero))
 const reel=state.current.reel
 if(reel)for(const id of reel.preload)initial.add(id)
 // Models of whatever the heroes on the field can call up, fetched once the battle stands.
 const beasts=new Map()
 function beast(name){
  if(!beasts.has(name)){
   beasts.set(name,null)
   loadCreature(name).then(k=>{if(stop.aborted)k.dispose();else beasts.set(name,k)}).catch(e=>console.warn('召喚物讀取失敗',name,e))
  }
  return beasts.get(name)
 }
 const [[kit],sky,field,silk,quarry,leaves,foothills]=await Promise.all([
  Promise.all([new GLTFLoader().loadAsync(low?'/winter-lite.glb':'/winter.glb'),
   Promise.all([...initial].map(recruit))]),
  ...['dawn','ground','fern','quarry','leaves','foothills'].map(n=>loader.loadAsync('/'+n+'.webp'))
 ].map(track)).catch(e=>{renderer.dispose();throw e})
 if(stop.aborted){roster.forEach(k=>k.dispose());renderer.dispose();return}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.08,310)
 const slow=low||/swiftshader|llvmpipe|software/i.test(ctx.getExtension('WEBGL_debug_renderer_info')?ctx.getParameter(ctx.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL):'')
 const lib=kit.scene,shadowTex=softMap()
 scene.background=new T.Color('#9fb4de')
 scene.fog=new T.FogExp2(0xb5caba,.018)
 const sun=new T.DirectionalLight(0xffe0ac,2.32)
 const hemi=new T.HemisphereLight(0xe5efff,0xb9b47a,1.48)
 const fill=new T.DirectionalLight(0xb8dbff,.88);fill.position.set(-8,3,7)
 scene.add(sun,sun.target,hemi,fill)
 sun.castShadow=!slow;renderer.shadowMap.enabled=!slow;renderer.shadowMap.type=T.PCFShadowMap
 Object.assign(sun.shadow.camera,{left:-30,right:30,bottom:-30,top:30,near:1,far:138})
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.024;sun.shadow.bias=-.00028
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const armor=low?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.31})
 quarry.colorSpace=T.SRGBColorSpace
 const arch=low?new T.MeshLambertMaterial({vertexColors:true,map:quarry,side:T.DoubleSide}):new T.MeshStandardMaterial({vertexColors:true,map:quarry,side:T.DoubleSide,bumpMap:quarry,bumpScale:.09,roughness:.8})
 const probe=slow?null:lightProbe(renderer,scene,sky)
 const env=landscape(scene,lib,mat,sky,!ctx,field,arch,low,leaves,foothills,silk)
 if(!ctx)renderer.prepare([quarry,leaves,foothills,env.ground.material.map])
 const chart=document.createElement('canvas');chart.width=mini.width;chart.height=mini.height
 const ink=chart.getContext('2d')
 ink.drawImage(env.ground.material.map.image,0,0,chart.width,chart.height)
 ink.fillStyle='#01150938';ink.fillRect(0,0,chart.width,chart.height)
 ink.fillStyle='#06301566'
 for(const {x,z,size} of env.canopyPoints){ink.beginPath();ink.arc(x*chart.width/X,z*chart.height/Z,size*2.6,0,twopi);ink.fill()}
 // Roads and the river are thinner than a few pixels here, so trace them again.
 ink.lineJoin=ink.lineCap='round'
 const trace=(points,width,color)=>{ink.lineWidth=width;ink.strokeStyle=color;ink.beginPath();for(const [x,z] of points)ink.lineTo(x*chart.width/X,z*chart.height/Z);ink.stroke()}
 trace(Array.from({length:61},(_,i)=>[river(i*Z/60),i*Z/60]),7,'#3f9fc4')
 for(const l of lanes)trace(l.map(p=>[p.x*sc,p.y*sc]),7,'#a58f58')
 // Project short luminous motes around the spring also on the software path.
 const lightPoint=new V()
 function gleam(p,dx,dy,dz,r,color){
  lightPoint.set(p.x+dx,p.y+dy,p.z+dz)
  const size=Math.min(64,r*ch/camera.position.distanceTo(lightPoint))
  lightPoint.project(camera)
  if(Math.abs(lightPoint.x)>1.18||Math.abs(lightPoint.y)>1.18||Math.abs(lightPoint.z)>1)return
  const x=(1+lightPoint.x)*cw/2,y=(1-lightPoint.y)*ch/2
  const glow=overlay.createRadialGradient(x,y,0,x,y,size)
  glow.addColorStop(0,'rgba('+color+',.99)');glow.addColorStop(.29,'rgba('+color+',.5)');glow.addColorStop(1,'rgba('+color+',0)')
  overlay.fillStyle=glow;overlay.fillRect(x-size,y-size,2*size,2*size)
 }
 const fx=effectsKit(scene,low,!!ctx,ctx?ultimates(scene,low):null,ctx?warfx(scene,low):null),trades=exchanges(scene,fx)
 const stage=troupe(scene,beast,id=>roster.get(id),low);beast('horse')
 const fabrics=new Map()
 const me=()=>state.current.info.game?.units.find(a=>a.owner===state.current.info.me)
 // 聯合軍: the view is mirrored left-right and turned a quarter, which together reflect the map across
 // its diagonal. Every projection, ray and label goes through the camera matrices, so they stay consistent.
 const mirror=me().t===1
 const startYaw=mirror?-Math.PI/2:.012,tacticalYaw=mirror?-Math.PI/2:0
 const listenYaw=()=>(tactical?tacticalYaw:yaw)+(mirror?Math.PI:0)
 if(mirror){
  const flip=new T.Matrix4().makeScale(-1,1,1),base=camera.updateMatrixWorld.bind(camera)
  camera.updateMatrixWorld=force=>{base(force);camera.matrixWorld.multiply(flip);camera.matrixWorldInverse.copy(camera.matrixWorld).invert()}
  // A mirrored view reverses triangle winding on screen. Swap the front face for the main pass only
  // (not for the shadow map, which is drawn from the sun).
  if(ctx){
   const raw=ctx.frontFace.bind(ctx);let swap=false
   ctx.frontFace=m=>raw(swap?(m===ctx.CW?ctx.CCW:ctx.CW):m)
   const resync=on=>{swap=on;renderer.state.setFlipSided(true);renderer.state.setFlipSided(false)}
   const shadows=renderer.shadowMap.render.bind(renderer.shadowMap)
   renderer.shadowMap.render=(...a)=>{const was=swap;resync(false);shadows(...a);resync(was)}
   const draw=renderer.render.bind(renderer)
   renderer.render=(sc,cam)=>{resync(cam===camera);draw(sc,cam);resync(false)}
  }
 }
 let yaw=startYaw,pitch=.685,dist=tuning['camera.overhead'],tactical=false,high=true,closeYaw=startYaw

 state.current.mode(1)
 let target=vec(me().x*sc,me().y*sc,1.48),lastG=null
 const actors=new Map(),templates=new Map(),geos=new Set(),fxs=new Map()
 const rigs=ctx&&low?groupRigs(scene,actors):null
 if(rigs)scene.onBeforeRender=rigs.flush
 const overlay=hud.getContext('2d'),miniCtx=mini.getContext('2d'),zone=canvas.parentElement
 function prefab(u){
  let name=actorType(u),key=name+'.'+u.t+'.'+u.hero
  if(!templates.has(key)){
   let m=lib.getObjectByName(name).clone()
   m.traverse(a=>{
    if(!a.isMesh)return
    if(a.name.endsWith('_cloak')){
     if(!fabrics.has(key))fabrics.set(key,makeSilk(silk,u.hero,u.t,low))
     a.geometry=new T.PlaneGeometry(1,1,low?9:28,low?6:18)
     a.material=fabrics.get(key)
     flutter(a,0,0,u.id)
    }else{
     a.geometry=paint(a.geometry,u.t,colors[(u.hero*5)%colors.length])
     a.material=u.speed?(u.kind==='foot'?mat:armor):arch
     if(!u.speed)archUV(a.geometry,name)
    }
    geos.add(a.geometry)
   })
   templates.set(key,m)
  }
  return templates.get(key)
 }
 const locate=new T.Group()
 const arrow=new T.ConeGeometry(.15,.49,4),green=new T.MeshBasicMaterial({color:0x36ff00})
 for(let i=0;i<3;i++){
  const m=new T.Mesh(arrow,green),r=i*twopi/3
  m.position.set(Math.sin(r)*.49,Math.cos(r)*.49,.08)
  m.quaternion.setFromUnitVectors(new V(0,1,0),m.position.clone().normalize().negate())
  locate.add(m)
 }
 scene.add(locate)
 let hitAreas=[]
 const cast=new T.Raycaster(),mouse=new T.Vector2(),keys=new Set(),fingers=new Map()
 let stickX=0,stickY=0
 let wishX=0,wishZ=0,sentX=0,sentZ=0,lastDrive=0,sentDrive=false,dragging=false,oldPinch=0,seq=Date.now()*100
 function order(type,data={}){
  if(state.current.blocked&&type!=='hold')return
  if(type==='move')sound(data.target!=null?'attack':'order',.87)
  state.current.send(type,{...data,seq:++seq})
 }
 let picked=null,pan=null
 const panAt=new V()
 function groundPoint(x,y,box){
  mouse.set(x/box.width*2-1,1-y/box.height*2)
  cast.setFromCamera(mouse,camera)
  const point=cast.intersectObject(env.ground,false)[0]?.point
  return point&&{x:point.x/sc,y:point.z/sc}
 }
 function click(ev){
  if(state.current.blocked){state.current.dismiss();return}
  let box=canvas.getBoundingClientRect(),x=ev.clientX-box.left,y=ev.clientY-box.top
  const you=me()
  const hits=hitAreas.filter(h=>x>=h.x1&&x<=h.x2&&y>=h.y1&&y<=h.y2&&h.u.id!==you?.id)
  const point=groundPoint(x,y,box)
  // A click that just misses an enemy still means him, not the ground at his feet.
  const miss=h=>Math.hypot(Math.max(h.x1-x,0,x-h.x2),Math.max(h.y1-y,0,y-h.y2))
  const close=h=>point&&h.u.speed&&Math.hypot(h.u.x-point.x,h.u.y-point.y)<24
  const enemy=(hits.find(h=>h.u.t!==you?.t)||hitAreas.filter(h=>h.u.t!==you?.t&&(miss(h)<=16||close(h))).sort((a,b)=>miss(a)-miss(b))[0])?.u,unit=hits.find(h=>h.u===enemy)?.u||hits[0]?.u||(state.current.target!=null||ev.button===2?enemy:undefined)
  const aiming=state.current.target!=null
  const crew=state.current.squad
  // With summons selected, orders go to them instead of the hero.
  const command=()=>{
   if(crew?.length){
    sound('order',.87)
    state.current.send('squad',enemy?{ids:crew,target:enemy.id,x:enemy.x,y:enemy.y}:{ids:crew,...point})
    return
   }
   if(enemy)order('move',{target:enemy.id,x:enemy.x,y:enemy.y})
   else if(point)order('move',point)
  }
  if(!state.current.touch){
   // Warcraft III: left selects (or picks the pending target), right orders.
   if(ev.button===2){
    if(aiming){state.current.cancelTarget();return}
    if(enemy||point)command()
    return
   }
   if(aiming){
    if(unit)state.current.aimAt(unit.x,unit.y,unit.id)
    else if(point)state.current.aimAt(point.x,point.y)
    return
   }
   picked=unit?.id??null
   // Left click on one of your summons selects it; anything else returns control to the hero.
   if(unit?.summoner===you?.id)state.current.selectSquad([unit.id])
   else if(crew)state.current.selectSquad(null)
   return
  }
  if(aiming&&enemy){state.current.aimAt(enemy.x,enemy.y,enemy.id);return}
  if(crew?.length&&(enemy||point)){command();return}
  if(enemy){order('move',{target:enemy.id,x:enemy.x,y:enemy.y});return}
  if(point&&aiming){state.current.aimAt(point.x,point.y);return}
  if(point)order('move',point)
 }
 function selectionCard(ctx,cw,g,players){
  const u=g.units.find(a=>a.id===picked)
  if(!u||!u.hp){picked=null;return}
  const name=u.kind==='hero'?(players.find(p=>p.id===u.owner)?.name||'電腦 '+(u.id%5+1))+' · '+heroes[u.hero].name:u.kind==='base'?'本陣':u.kind==='tower'?'防禦塔':'足輕'
  const text=name+'　'+Math.ceil(u.hp)+' / '+Math.round(u.max)
  ctx.save();ctx.font='600 13px serif';const w=ctx.measureText(text).width+24
  ctx.fillStyle='#0d0b08cc';ctx.strokeStyle=u.t===me()?.t?'#5fff18aa':'#ff6a4aaa';ctx.lineWidth=1.5
  ctx.beginPath();ctx.roundRect(cw/2-w/2,52,w,24,4);ctx.fill();ctx.stroke()
  ctx.fillStyle='#f3dfa8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,cw/2,64.5);ctx.restore()
 }
 // Green rings under selected summons and the drag rectangle while box selecting.
 function squadMarks(g,you){
  const crew=state.current.squad
  if(crew?.length){
   const alive=crew.filter(id=>g.units.some(a=>a.id===id&&a.hp>0&&a.summoner===you?.id))
   if(alive.length!==crew.length)state.current.selectSquad(alive.length?alive:null)
   overlay.save();overlay.strokeStyle='#5fff18';overlay.lineWidth=2
   for(const h of hitAreas)if(alive.includes(h.u.id)){
    const cx=(h.x1+h.x2)/2,r=Math.max(9,(h.x2-h.x1)*.3)
    overlay.beginPath();overlay.ellipse(cx,h.y2-r*.25,r,r*.42,0,0,twopi);overlay.stroke()
   }
   overlay.restore()
  }
  if(lasso){
   const box=canvas.getBoundingClientRect()
   overlay.save();overlay.strokeStyle='#62ff2a';overlay.fillStyle='#62ff2a1c';overlay.lineWidth=1.5
   const x=Math.min(lasso.x0,lasso.x1)-box.left,y=Math.min(lasso.y0,lasso.y1)-box.top,w=Math.abs(lasso.x1-lasso.x0),h=Math.abs(lasso.y1-lasso.y0)
   overlay.fillRect(x,y,w,h);overlay.strokeRect(x,y,w,h);overlay.restore()
  }
 }
 // Ground point under the pointer while a skill waits for a target, for the impact ring.
 let hover=null
 function trackAim(ev){
  if(state.current.target==null){hover=null;return}
  const box=canvas.getBoundingClientRect()
  hover=groundPoint(ev.clientX-box.left,ev.clientY-box.top,box)
 }
 function on(el,kind,fn,options={}){el.addEventListener(kind,fn,{signal:stop,...options})}
 // The view keeps its angle in battle, so no stray drag turns it; the camera menu can free it.
 let free=false
 function mode(next){
  tactical=next;state.current.mode(next?2:high?1:0)
 }
 function halt(){stickX=stickY=0;keys.clear();if(sentDrive){order('hold');sentDrive=false}}
 // Touch skill wheel: turn a screen-space drag into a ground point at a fraction of the skill's reach.
 let wheelAim=false
 const aimVec=new T.Vector3()
 function wheel(dx,dy,frac,range){
  const you=me(),root=you&&actors.get(you.id)?.root
  if(dx==null||!root){wheelAim=false;hover=null;return null}
  const box=canvas.getBoundingClientRect(),len=Math.hypot(dx,dy)||1
  aimVec.copy(root.position).project(camera)
  const hx=(aimVec.x+1)/2*box.width,hy=(1-aimVec.y)/2*box.height
  const here=groundPoint(hx,hy,box)||{x:you.x,y:you.y},there=groundPoint(hx+dx/len*80,hy+dy/len*80,box)
  if(!there){wheelAim=false;return null}
  const wx=there.x-here.x,wy=there.y-here.y,wl=Math.hypot(wx,wy)||1,reach=Math.max(0,Math.min(1,frac))*range
  hover={x:clamp(you.x+wx/wl*reach,0,world),y:clamp(you.y+wy/wl*reach,0,world)};wheelAim=true
  return hover
 }
 const api={
  halt,wheel,
  steer:(x,y)=>{
   if(!stickX&&!stickY&&(x||y))lastDrive=0
   stickX=x;stickY=y;drive(performance.now()/1000)
  },
  toggle:()=>mode(!tactical),
  high:()=>{
   if(!high)closeYaw=yaw
   high=tactical||!high
   yaw=high?startYaw:closeYaw
   pitch=high?.685:.21;dist=high?tuning['camera.overhead']:tuning['camera.follow']
   mode(false)
  },
  recenter:()=>{yaw=startYaw;pitch=high?.685:.21;dist=tuning[high?'camera.overhead':'camera.follow'];mode(false)},
  lock:on=>{free=!on;if(on)api.recenter()},
  zoom:factor=>{dist=clamp(dist*factor,4.6,38);if(tactical)mode(false)}
 }
 // The lower control strip owns complete gestures. A camera drag that
 // crosses into it must also end, even while the canvas holds capture.
 function cancelCamera(){
  fingers.clear();oldPinch=0;dragging=false;lasso=null;clearTimeout(holdTimer)
 }
 function controlTop(){
  if(!state.current.touch)return Infinity
  return zone.querySelector('.touchControls')?.getBoundingClientRect().top??Infinity
 }
 // Box selection (Warcraft III drag-select) for the hero's summons: a left drag with the
 // mouse, or on touch a press held still for a moment and then dragged.
 let lasso=null,holdTimer=0
 function finishLasso(){
  const b=lasso;lasso=null
  if(!b)return
  const box=canvas.getBoundingClientRect(),x1=Math.min(b.x0,b.x1)-box.left,x2=Math.max(b.x0,b.x1)-box.left,y1=Math.min(b.y0,b.y1)-box.top,y2=Math.max(b.y0,b.y1)-box.top
  const you=me()
  const ids=hitAreas.filter(h=>h.u.summoner===you?.id&&h.u.hp>0).filter(h=>{const cx=(h.x1+h.x2)/2,cy=h.y2-6;return cx>=x1&&cx<=x2&&cy>=y1-12&&cy<=y2+12}).map(h=>h.u.id)
  state.current.selectSquad(ids.length?ids:null)
  if(ids.length)sound('select',.7)
 }
 on(canvas,'contextmenu',e=>e.preventDefault())
 on(canvas,'pointerdown',e=>{
  if(e.button!==0&&e.button!==2)return
  const bottom=controlTop()
  if(e.clientY>=bottom)return
  canvas.setPointerCapture(e.pointerId)
  const p=[e.clientX,e.clientY,bottom]
  p.sx=e.clientX;p.sy=e.clientY
  p.box=!state.current.touch&&e.button===0
  fingers.set(e.pointerId,p);dragging=fingers.size>1
  clearTimeout(holdTimer)
  if(state.current.touch&&fingers.size===1)holdTimer=setTimeout(()=>{
   if(fingers.get(e.pointerId)===p&&!dragging){p.box=true;lasso={x0:p.sx,y0:p.sy,x1:p.sx,y1:p.sy};navigator.vibrate?.(12)}
  },380)
 })
 on(canvas,'pointermove',e=>{
  trackAim(e)
  let p=fingers.get(e.pointerId);if(!p)return
  if(e.clientY>=p[2]&&!p.box){cancelCamera();return}
  let dx=e.clientX-p[0],dy=e.clientY-p[1]
  // Locked, a drag of one finger or the right button turns nothing: the button still gives
  // its order, and a finger may tremble a little and count as a tap.
  const still=!free&&!p.box&&fingers.size===1
  if(!dragging&&(still&&!state.current.touch||Math.abs(dx)+Math.abs(dy)<(still?14:4)))return
  if(p.box&&fingers.size===1){
   dragging=true;lasso={x0:p.sx,y0:p.sy,x1:e.clientX,y1:e.clientY}
   return
  }
  clearTimeout(holdTimer)
  dragging=true;p[0]=e.clientX;p[1]=e.clientY
  if(fingers.size===2){
   let [u,v]=fingers.values(),length=Math.hypot(u[0]-v[0],u[1]-v[1])
   if(oldPinch&&length>5)api.zoom(oldPinch/length)
   oldPinch=length
  }else if(!tactical&&free){
   yaw-=(mirror?-dx:dx)*.006*tuning['camera.turn'];pitch=clamp(pitch+dy*.004*tuning['camera.turn'],.105,1.26)
  }
 })
 on(canvas,'pointerup',e=>{
  const p=fingers.get(e.pointerId)
  if(!p)return
  clearTimeout(holdTimer)
  fingers.delete(e.pointerId);oldPinch=0
  if(lasso&&p.box&&Math.abs(lasso.x1-lasso.x0)+Math.abs(lasso.y1-lasso.y0)>10){finishLasso();dragging=false;return}
  lasso=null
  if(!dragging&&e.clientY<p[2])click(e)
 })
 on(canvas,'pointercancel',cancelCamera)
 on(canvas,'lostpointercapture',e=>{if(fingers.has(e.pointerId))cancelCamera()})
 on(window,'resize',cancelCamera)
 on(canvas,'wheel',e=>{e.preventDefault();api.zoom(Math.exp(clamp(e.deltaY,-160,160)*.00145))},{passive:false})
 const miniPoint=e=>{
  const b=mini.getBoundingClientRect()
  return flipMap(me()?.t,clamp((e.clientX-b.left)/b.width,0,1)*world,clamp((e.clientY-b.top)/b.height,0,1)*world)
 }
 let miniDown=null
 on(mini,'contextmenu',e=>e.preventDefault())
 on(mini,'pointerdown',e=>{
  if(e.button!==0&&e.button!==2)return
  mini.setPointerCapture(e.pointerId);miniDown={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
 })
 on(mini,'pointermove',e=>{
  if(miniDown?.id!==e.pointerId)return
  if(!miniDown.moved&&Math.hypot(e.clientX-miniDown.x,e.clientY-miniDown.y)<5)return
  miniDown.moved=true;pan=miniPoint(e)
 })
 on(mini,'pointerup',e=>{
  if(miniDown?.id!==e.pointerId)return
  const moved=miniDown.moved;miniDown=null;pan=null
  if(!moved)order('move',miniPoint(e))
 })
 on(mini,'pointercancel',()=>{miniDown=null;pan=null})
 on(window,'keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||state.current.blocked)return
  const k=e.code
  if(k==='KeyV'&&!e.repeat)api.toggle()
  if(k==='KeyF'&&!e.repeat)api.recenter()
  if(k==='KeyC'&&!e.repeat)api.high()
  if(k==='Space'||k==='KeyS'||k==='KeyH'){if(k==='Space')e.preventDefault();keys.clear();order('hold');sentDrive=false}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)){e.preventDefault();if(!e.repeat&&!keys.has(k)){keys.add(k);lastDrive=0;drive(performance.now()/1000)}}
 })
 on(window,'keyup',e=>{if(!keys.delete(e.code))return;if(!keys.size&&!stickX&&!stickY)halt();else{lastDrive=0;drive(performance.now()/1000)}})
 on(window,'blur',()=>{cancelCamera();halt()})
 on(document,'visibilitychange',()=>{if(document.hidden){silenceField();halt();cancelCamera()}})
 function drive(time){
  if(state.current.blocked||!me()?.hp){halt();return}
  // Screen right is the camera's left in a mirrored view.
  const right=(stickX+keys.has('ArrowRight')-keys.has('ArrowLeft'))*(mirror?-1:1)
  const ahead=stickY+keys.has('ArrowUp')-keys.has('ArrowDown')
  let ang=tactical?tacticalYaw:yaw
  let dx=right*Math.cos(ang)+ahead*Math.sin(ang),dy=right*Math.sin(ang)-ahead*Math.cos(ang)
  if(!dx&&!dy){if(sentDrive){order('hold');sentDrive=false}return}
  let norm=Math.hypot(dx,dy),x=dx/norm,z=dy/norm
  wishX=x;wishZ=z
  if(!sentDrive||shouldSteer(time-lastDrive,sentX*x+sentZ*z,!!state.current.info.link)){
   sentX=x;sentZ=z
   order('drive',{dx,dy});lastDrive=time;sentDrive=true
  }
 }
 function removeActor(a){
  scene.remove(a.root)
  a.general?.dispose()
  a.parts.cloak?.geometry.dispose()
  a.beam?.material.dispose()
  for(let o of [a.ring,a.contact]){o.geometry.dispose();o.material.dispose()}
 }
 function sync(g,you,time){
  let ids=new Set(g.units.map(u=>u.id))
  for(let [k,a] of actors)if(!ids.has(k)){
   // What was called up falls or fades instead of vanishing.
   if(a.general&&a.last?.kind==='foot'&&a.root.visible){
    const general=a.general;a.general=null;for(const m of [a.ring,a.contact])m.visible=false
    const left=a.root;removeActor(a);stage.farewell(left,general,time,a.last.mirror!=null)
   }else removeActor(a)
   actors.delete(k)
  }
  for(let u of g.units){
   let a=actors.get(u.id),key=actorType(u)+'-'+u.t+'-'+u.hero
   const shape=formOf(u,g.tick),guise=shape?beast(forms[shape][0]):null,look=bodies[u.look],body=look&&beast(look[0])
   if(guise)key+='-'+shape
   // An image or a beast waits unseen for its model rather than pass for a soldier.
   const due=u.mirror!=null?roster.has(u.mirror):!!body
   if(u.kind==='hero'&&!roster.has(u.hero)){
    if(!pending.has(u.hero))recruit(u.hero).catch(e=>console.warn('武將讀取失敗',e))
   }
   if(!a||a.tag!==key||(!a.general&&(u.kind==='hero'?roster.has(u.hero):due))){
    const was=a
    if(a)removeActor(a)
    const k=u.rank||0,pick=(l,d)=>l?.[Math.min(k,l.length-1)]??d
    const general=guise?guise.create(u.t,{scale:forms[shape][1]}):body?body.create(u.t,{scale:pick(look[1]),tint:pick(look[2]),glass:look[3]?.glass}):roster.get(u.mirror??u.hero)?.create(u.t)
    a=makeActor(u,general?null:prefab(u),shadowTex,mat,u===you,general)
    if(rigs&&u.speed&&!general&&!look&&u.mirror==null)a.bones=rigs.bind(a.mesh)
    actors.set(u.id,a);scene.add(a.root)
    if((u.kind==='hero'||look||u.mirror!=null)&&!general)a.mesh.visible=a.contact.visible=false
    if(general?.tall)a.tall=Math.max(1.2,general.tall*a.mesh.scale.y)
    else if(u.mirror!=null)a.tall=2.42*a.baseScale
    a.whirl=look?.[3]?.spin
    if(was&&was.last?.id===u.id)for(const q of ['from','to','stamp','duration','angle','desired','motion','track','last','run','recorded'])if(was[q]!==undefined)a[q]=was[q]
    if(was)a.root.position.copy(was.root.position)
    else if(body?.names.includes('Birth')&&look[0]!=='claw'&&lastG){a.castName='Birth';a.castSpeed=1;a.attack=a.castUntil=time+general.duration('Birth')}
   }
   let dx=u.x*sc-a.to.x,dz=u.y*sc-a.to.z,space=Math.hypot(dx,dz)
   const elapsedTicks=Math.max(1,g.tick-(lastG?.tick??g.tick))
   const maxStep=state.current.info.link?Math.max(5,sc*u.speed*1.5*.1*elapsedTicks+1):5
   const jump=space>maxStep
   if(u.speed&&state.current.info.link){
    const reset=!a.motion||jump||!!u.hp!==!!a.last?.hp||g.tick<lastG?.tick||g.tick-lastG?.tick>14
    if(reset){a.motion=playerMotion(u);a.run=0}
    if(!a.own&&(reset||g.winSide||u.stun>g.tick)){
     recordPosition(a.track??=[],g.tick,u,true)
     a.predicted=null
    }
   }
   if(space>.012){
    if(state.current.info.link)a.to.set(u.x*sc,0,u.y*sc)
    else{
     a.from.copy(a.root.position);a.to.copy(vec(u.x*sc,u.y*sc))
     if(jump)a.from.copy(a.to)
     const elapsed=time-a.stamp
     a.duration=elapsed>.32?.1:clamp(elapsed,.085,a.own?.15:.18)
     a.stamp=time
    }
    if((a.attack<time||u.casting<=g.tick)&&Math.hypot(dx,dz)>.07)a.desired=Math.atan2(-dx,-dz)
   }
   if(!u.speed&&a.last?.hp>0&&!u.hp){
    if(!low||a.root.visible)fx.collapse(a,time)
    sound('ruin',Math.max(.13,.91-Math.hypot(you.x-u.x,you.y-u.y)/690))
   }
   if(u.kind==='hero'&&a.last?.hp>0&&!u.hp){
    const x=u.x-you.x,y=u.y-you.y,far=Math.hypot(x,y),turn=listenYaw()
    deathCry(heroes[u.hero].name,u===you?.9:Math.max(0,.8-far/620),(x*Math.cos(turn)+y*Math.sin(turn))/245)
   }
   if(u===you&&a.last){
    if(!u.hp&&a.last.hp)sound('down',.4)
    if(u.hp&&!a.last.hp){
     a.angle=a.desired=u.t?2.09:-1.06
     sound('ready')
    }
    if(u.coins<a.last.coins||u.coins-a.last.coins>=40)sound('coin',.44)
    if(u.coins-a.last.coins>=40)fx.float(a.root.position,u.coins-a.last.coins,true,time)
   }
   a.last=u
  }
  if(g.winSide&&!lastG?.winSide)sound(g.winSide===you.t+1?'win':'loss',.87)
  trades.sync(g,you,actors,time,listenYaw(),low&&high&&!tactical)
  for(let f of g.effects){
   if(!f.type)continue
   if(low&&high&&!tactical&&f.from!==you.id&&Math.hypot(f.x-you.x,f.y-you.y)>620&&Math.hypot(f.a-you.x,f.b-you.y)>620)continue
   let key=[f.end,f.from,f.to,f.type,f.skill,f.pulse,f.x,f.a,f.b].join('.')
   if(fxs.has(key))continue
   if(f.from===you.id)for(const h of f.hits||[])fx.float(vec(h.x*sc,h.y*sc),h.damage,false,time)
   let a=actors.get(f.from)
   const spec=techniques[f.skill]
   const [cueName,gain,pan]=cue(f,you,listenYaw())
   if(!f.pulse||!f.remaining||f.remaining%3===0)sound(spec?.sound||cueName,gain*(f.pulse?.42:1),pan)
   if(a?.last?.speed){
    if(!a.general||f.castName){
     a.castName=f.castName||'Spell'
     if(f.castName&&f.from===you.id){const s=heroes[you.hero].skills.find(s=>s.id===f.skill);if(s)sound(s.key==='T'?'ultimate':'cast',.85)}
     a.castAt=time;a.ability=f.skill
     const duration=a.general?.duration(a.castName)??.44
     const length=({qh09T:2.6})[f.skill]||Math.min(1.35,duration)
     a.castSpeed=duration/length
     a.attack=time+length
     if(f.skill==='qh09T'){
      a.stunt={start:time,duration:length,skill:f.skill}
     }else if(a.stunt){a.stunt=null;a.mesh.position.set(0,0,0)}
     a.castUntil=a.attack
    }
    if(!f.pulse&&(f.x!==f.a||f.y!==f.b))a.desired=Math.atan2(f.x-f.a,f.y-f.b)
   }
   fx.strike(f,vec(f.a*sc,f.b*sc,f.type===1?.96:.18),time)
   fxs.set(key,f.end)
  }
  for(const [id,end] of fxs)if(g.tick>=end)fxs.delete(id)
  lastG=g
 }
 // Build both infantry templates before the first wave arrives.
 for(const t of [0,1])prefab({kind:'foot',speed:96,t})
 const pacer=framePacer(!ctx?'CPU':slow?'WebGL':'desktop')
 const viewVolume=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere()
 let cw=0,ch=0,stillFrame=false,mapAt=-1,previousYaw,previousTactical,frameNumber=0
 on(document,'visibilitychange',()=>{pacer.reset();then=0})
 function resize(){
  const w=zone.clientWidth,h=zone.clientHeight
  if(w<=1||h<=1)return
  const ratio=reel?.still?Math.min(devicePixelRatio,Math.sqrt(1600000/(w*h))):pacer.ratio(w,h,devicePixelRatio)
  const rw=Math.floor(w*ratio),rh=Math.floor(h*ratio)
  if(canvas.width!==rw||canvas.height!==rh)renderer.setSize(rw,rh,false)
  if(w===cw&&h===ch)return
  cw=w;ch=h;stillFrame=false
  camera.aspect=w/h
  const scale=Math.min(devicePixelRatio,low?1.5:2)
  hud.width=w*scale;hud.height=h*scale;overlay.setTransform(scale,0,0,scale,0,0)
 }
 const ro=new ResizeObserver(resize);ro.observe(zone);resize()
 const scratch=new V()
 function tags(g,you,players){
  const nameOf=u=>players.find(p=>p.id===u.owner)?.name||'電腦 '+(u.id%5+1)
  hitAreas=[]
  const labels=[]
  for(let a of actors.values()){
   const u=a.last
   // Batched soldiers keep their own root hidden; they stay clickable.
   const shown=a.root.visible
   if(!u.hp||(!shown&&u.kind!=='foot'))continue
   let kind=u.kind,isHero=kind==='hero',building=!u.speed
   // To the other side an image is told apart from the hero by nothing.
   const twin=u.mirror!=null&&u.t!==you.t?g.units.find(a=>a.kind==='hero'&&a.hero===u.mirror):null
   let maxH=kind==='base'?11.4:kind==='tower'?5.9:isHero?2.42*a.baseScale:a.tall||1.83
   let head=scratch.copy(a.root.position);head.y+=maxH
   if(a.stunt)head.add(a.mesh.position)
   head.project(camera)
   if(head.z>1||head.z< -1||Math.abs(head.x)>1.08)continue
   let x=(head.x*.5+.5)*cw,y=(.5-head.y*.5)*ch
   const base=a.root.position.clone()
   if(a.stunt)base.add(a.mesh.position)
   base.project(camera)
   let foot=(.5-base.y*.5)*ch
   if(foot<0||y>ch||base.z>1)continue
   let radius=clamp((foot-y)*(building?.52:.29),tactical?9:14,102)
   let baseX=(.5+base.x*.5)*cw
   if(a.own&&!tactical&&!a.stunt){
    overlay.save()
    overlay.translate(baseX,foot);overlay.scale(1,.69)
    const r=Math.max(20,(foot-y)*1.02),aura=overlay.createRadialGradient(0,0,1,0,0,r)
    aura.addColorStop(0,'#ff160006');aura.addColorStop(.41,'#ff090021');aura.addColorStop(1,'#ff090000')
    overlay.globalCompositeOperation='lighter';overlay.fillStyle=aura;overlay.fillRect(-r,-r,r*2,r*2)
    overlay.restore()
   }
   if(building)radius=Math.max(radius,Math.min(156,ch*camera.projectionMatrix.elements[5]*.5*(kind==='base'?3.45:1.95)/Math.max(1,a.root.position.distanceTo(camera.position))))
   hitAreas.push({x1:Math.min(x,baseX)-radius,x2:Math.max(x,baseX)+radius,y1:Math.min(y,foot)-17,y2:Math.max(foot,y)+Math.max(6,radius*.37),u,depth:head.z})
   if(!shown)continue
   let far=a.root.position.distanceTo(camera.position)
   if(!tactical&&far>(high?43:29)&&u.speed)continue
   if(kind==='foot'&&u.hp===u.max&&far>32)continue
   let label=isHero?(nameOf(u)):building?(kind==='base'?'本陣':'防禦塔'):twin?nameOf(twin):''
   if(u.stun>g.tick)label='暈眩'
   if(kind==='base'&&shield(g,u.t))label+=' · 護盾'
   if(a.own&&high&&!tactical&&u.stun<=g.tick&&!reel)label=''
   let w=isHero||twin?68:building?72:42
   if(high&&!tactical&&!a.own&&u.id!==you.focus&&!u.owner&&u.stun<=g.tick)label=''
   if(high&&!tactical)w*=ch<450?.61:.79
   if(tactical||far>33)w*=.72
   if(tactical&&kind==='foot')continue
   if(high&&!tactical&&!label&&y<15)continue
   if(!building&&!a.own&&tactical&&u.id!==you.focus)label=''
   if(tactical&&building)y-=kind==='base'?18:11
   if(!tactical&&building&&far>(high?40:31))continue
   labels.push({x:Math.round(x),y:Math.max(24,Math.round(y)-6),name:label,u,own:a.own,w,far})
  }
  hitAreas.sort((a,b)=>a.depth-b.depth)
  labels.sort((a,b)=>Number(b.own)-Number(a.own)||a.far-b.far)
  const shown=[]
  for(let {x,y,name,u,own,w} of labels){
   if(x<1||x>cw||y>ch)continue
   if(x>cw-59&&y<93&&!own)continue
   if(name){
    const gap=()=>shown.some(q=>Math.abs(q.x-x)<85&&Math.abs(q.y-y)<25)
    if(x<186&&y<50&&state.current.training)y=62
    const pad=Math.min(cw/2,Math.max(name.length*7,w*.5)+4);x=clamp(x,pad,cw-pad)
    let y0=y
    for(let k=0;k<4&&gap();k++)y=y0+(y0>112?-25:25)*(k+1)
    if(gap())continue
    if(y<15)continue
    shown.push({x,y})
    overlay.font='bold '+(own?15:13)+'px system-ui,"Noto Sans CJK TC",sans-serif'
    overlay.textAlign='center';overlay.lineJoin='round';overlay.lineWidth=3
    overlay.strokeStyle='#031125dc';overlay.strokeText(name,x,y-6)
    overlay.fillStyle=own?'#ffe081':u.t===you.t?'#d6f5ff':'#ffdad1'
    overlay.fillText(name,x,y-6)
   }
   overlay.fillStyle='#020a15db';overlay.fillRect(x-w/2-1,y-1,w+2,6)
   overlay.fillStyle=own?'#51d813':u.t===you.t?'#36b407':'#fc5336';overlay.fillRect(x-w/2,y,w*u.hp/u.max,4)
   if(u.kind==='hero'&&!tactical){
    const progress=u.mana/u.capacity
    overlay.fillStyle='#031127';overlay.fillRect(x-w/2-1,y+5,w+2,3)
    overlay.fillStyle='#2023df';overlay.fillRect(x-w/2,y+5,w*progress,3)
   }
  }
 }
 let paintTotal=0,paintFrames=0
 const motion=state.current.info.link?loadMotion(canvas,stop):null
 const forecast=createForecast()
 let cursor=null,then=0,suspended=false,previousHigh=tuning['camera.overhead'],previousLow=tuning['camera.follow']
 function frame(ms,display,skip){
  if(stop.aborted||stillFrame&&reel?.still)return
  if(document.hidden||(state.current.paused&&then)){
   if(!suspended){halt();pacer.reset();suspended=true}
   return
  }
  if(suspended){if(!reel)then=ms/1000;suspended=false;paintTotal=paintFrames=0}
  const drawStart=performance.now()
  if(state.current.waiting){paintTotal=paintFrames=0}
  const sample=state.current.waiting||!display?null:pacer.frame(ms)
  if(sample){
   if(sample.resize)resize()
   state.current.measure({...sample,pilot:!!motion?.ready,draw:Math.round(paintTotal/Math.max(paintFrames,1)),width:canvas.width,height:canvas.height,backend:ctx?'WebGL':'CPU'})
   paintTotal=paintFrames=0
  }
  if(skip)return
  frameNumber++
  const time=reel?reel.frame(ms):ms/1000,dt=Math.max(0,Math.min(.1,time-then));then=time
  if(reel){
   if(stillFrame!==reel.still){stillFrame=reel.still;resize()}
   state.current.info=reel.info
   if(reel.reset){
    fx.reset();fxs.clear();stage.clear();reel.reset=false
    for(const [id,a] of actors)if(a.last.speed){removeActor(a);actors.delete(id)}
   }
  }
  const {game:g,players,link}=state.current.info,you=me()
  if(!you||!g)return
  if(high&&previousHigh!==tuning['camera.overhead'])dist=tuning['camera.overhead']
  if(!high&&previousLow!==tuning['camera.follow'])dist=tuning['camera.follow']
  previousHigh=tuning['camera.overhead'];previousLow=tuning['camera.follow']
  if(g!==lastG)sync(g,you,time)
  drive(time)
  const predicted=link&&forecast(state.current.info,time)
  const replica=link&&motion?.frame(time)
  if(link){
   const {game,phase}=predicted
   cursor=playbackTime(cursor,{tick:game.tick,at:time-phase,interval:.1},time,dt)
  }
  for(let a of actors.values()){
   const u=a.last,root=a.root
   root.visible=(!!u.hp||!!u.speed)&&!(u.t!==you.t&&veiled(g,u))
   if(!u.speed){a.ring.visible=!!u.hp&&(u.id===you.focus||u.id===picked);if(a.ring.visible)a.ring.material.color.set(u.id===you.focus?hue[u.t]:'#ffe95a');continue}
   const oldX=root.position.x,oldZ=root.position.z
   let t=clamp((time-a.stamp)/a.duration,0,1)
   const driving=a.own&&sentDrive&&u.hp&&!(u.stun>g.tick)&&!(u.casting>g.tick)&&!g.winSide
   if(link){
    const p=a.motion
    if(a.own){
     stepPlayer(p,u,g,link,time,dt,driving?wishX:0,driving?wishZ:0,predicted,replica)
     if(p.moving&&(a.attack<time||u.casting<=g.tick))a.desired=Math.atan2(-p.dx,-p.dy)
    }else{
     const frame=predicted.game.tick,unit=predicted.units.get(u.id)
     if(frame!==a.recorded||unit!==a.predicted){
      a.recorded=frame;a.predicted=unit
      recordPosition(a.track,frame,unit?.hp&&u.hp&&!g.winSide?unit:u,false)
     }
     const peer=peerMotion(replica,p,u,predicted)
     if(peer){p.x=peer.x;p.y=peer.y}
     else samplePosition(a.track,cursor,p)
    }
    const x=p.x*sc,z=p.y*sc
    if(x!==oldX||z!==oldZ)root.position.set(x,height(x,z),z)
   }else{
    // Practice: follow the simulated path (never run ahead of it), so releasing the
    // stick neither slides the hero back nor sideways. Facing still turns at once.
    root.position.lerpVectors(a.from,a.to,t)
    if(driving&&(a.attack<time||u.casting<=g.tick))a.desired=Math.atan2(-wishX,-wishZ)
   }
   const ratio=Math.hypot(root.position.x-oldX,root.position.z-oldZ)/(sc*u.speed*Math.max(.001,dt))
   const moving=ratio>.05&&ratio<4&&u.hp&&(!link||!a.own||a.motion.moving)
   a.run=T.MathUtils.damp(a.run,moving?1:0,15,dt)
   if(a.general){
    const gait=link&&a.own?(u.fast?1.5:1):Math.min(2.2,ratio)
    a.speedRatio=T.MathUtils.damp(a.speedRatio??1,moving?gait:0,12,dt)
    if(a.run>.35&&u.casting<=g.tick&&a.attack===a.castUntil&&!a.stunt&&time-a.castAt>.42)a.attack=0
    if(a.stunt){
     const m=a.stunt,t=clamp((time-m.start)/m.duration,0,1)
     const lift=4*t*(1-t)
     if(t>=1||!u.hp||a.castUntil!==a.attack){a.mesh.position.set(0,0,0);a.stunt=null}
     else{
      const phase=(time-m.start)*8,near=Math.min(1,lift*3)
      a.mesh.position.set(Math.cos(phase)*1.3*near,lift,Math.sin(phase)*1.3*near)
     }
    }
    // Lifted by an enemy's blow: up, then down with it.
    const air=a.stunt?null:wears(u,'air',g.tick)
    if(air){const k=clamp((g.tick-air.at)/(air.end-air.at),0,1);a.mesh.position.y=T.MathUtils.damp(a.mesh.position.y,4*k*(1-k)*air.air,14,dt);a.aloft=true}
    else if(a.aloft){a.aloft=false;if(!a.stunt)a.mesh.position.set(0,0,0)}
    const age=u.hp||u.kind!=='hero'?-1:(g.tick-(u.fallen??u.revive-75))/10
    if(age<0){if(a.fell!=null){a.fell=null;a.rise=0;a.general.fade(0);a.mesh.position.set(0,0,0);a.contact.visible=true;if(a.beam)a.beam.visible=false}}
    else{
     a.fell??=time-age
     a.rise=clamp((time-a.fell-ascent.fall)/ascent.rise,0,1)
     a.mesh.position.y=ascent.high*a.rise**1.6
     a.general.fade(a.rise<.3?a.rise*.5:.15+(a.rise-.3)*1.2)
     a.contact.visible=!a.rise
     if(a.rise&&!a.beam&&ctx){a.beam=new T.Mesh(beamShape,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,fog:false}));root.add(a.beam)}
     if(a.beam){a.beam.visible=a.rise>0;a.beam.material.opacity=.7*Math.sin(Math.PI*a.rise);a.beam.rotation.y=Math.atan2(camera.position.x-root.position.x,camera.position.z-root.position.z)}
    }
    a.spin=!!wears(u,'spin',g.tick)
    a.alternate=!!wears(u,'alt',g.tick)
   }
   a.angle+=Math.atan2(Math.sin(a.desired-a.angle),Math.cos(a.desired-a.angle))*(1-Math.exp(-dt*15))
  }
  let hero=actors.get(you.id)
  const pos=pan?panAt.set(pan.x*sc,height(pan.x*sc,pan.y*sc),pan.y*sc):hero.root.position
  const stream=Math.abs(pos.x-river(pos.z))
  fieldAudio(clamp(1-stream/9,0,1)*tuning['audio.river'])
  const d=reel?Math.min(36,Math.max(23,16/camera.aspect)):dist*(camera.aspect<.86?(high?1.15:1.14):1)
  const theta=reel?.80:clamp(pitch+Math.max(0,d-11)*.023,.1,1.39)
  target.copy(pos);target.y+=high?1.14:1.76+Math.min(.6,(d-7)*.065)
  if(reel){target.x+=1.6;target.z-=.21}
  else if(high&&!tactical){
   const ahead=d*.054
   target.x+=Math.sin(yaw)*ahead
   target.z-=Math.cos(yaw)*ahead
  }
  if(tactical){
   camera.fov=25
   const angle=1.02,sv=Math.sin(angle),cv=Math.cos(angle)
   // Mirrored: looking along -x, so the map's long side runs up the screen.
   const across=mirror?Z:X,deep=mirror?X:Z
   const range=Math.max(deep*sv,across/camera.aspect)*.534/Math.tan(camera.fov*Math.PI/360)+deep*cv/2+4
   camera.far=range+130
   if(mirror)camera.position.set(X/2+range*cv,range*sv,Z/2);else camera.position.set(X/2,range*sv,Z/2+range*cv)
   camera.lookAt(X/2,0,Z/2)
   scene.fog.density=Math.min(.0016,.23/range);env.sky.visible=false
  }else{
   camera.fov=high?45:52;camera.far=310
   camera.position.set(target.x-Math.sin(yaw)*d*Math.cos(theta),target.y+d*Math.sin(theta),target.z+Math.cos(yaw)*d*Math.cos(theta))
   camera.position.y=Math.max(height(camera.position.x,camera.position.z)+1.18,camera.position.y)
   camera.lookAt(target);scene.fog.density=high?.009:.018;env.sky.visible=true
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  viewVolume.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const a of actors.values()){
   const u=a.last,root=a.root
   if(!root.visible)continue
   const keep=u.kind==='base'
   bounds.center.copy(root.position);bounds.center.y+=u.speed?1.18+(a.rise?a.mesh.position.y/2:0):keep?5.3:3.1
   bounds.radius=u.speed?Math.max(2.2,a.tall||0)+(a.rise?a.mesh.position.y/2:0):keep?8.8:5.5
   if(!a.own&&!viewVolume.intersectsSphere(bounds)){root.visible=false;continue}
   if(!u.speed){
    root.visible=tactical||!blocksView(camera.position,pos,root.position,keep?4.37:2.75,keep?11.4:6.8)
    continue
   }
   if(a.gx===undefined||Math.abs(a.gx-root.position.x)+Math.abs(a.gz-root.position.z)>.09){
    a.gx=root.position.x;a.gz=root.position.z
    groundAngle(a.ring,a.gx,a.gz)
    a.contact.quaternion.copy(a.ring.quaternion)
   }
   if(a.own){
    a.contact.material.color.set('#ff0800')
    a.contact.material.blending=T.AdditiveBlending
    a.contact.material.opacity=.64+.12*Math.sin(time*4)
    a.contact.scale.setScalar(4.13)
   }
   pose(a,u,dt,time,!low||a.own||(frameNumber+u.id)%2===0)
   if(a.whirl)a.mesh.rotation.y=time*a.whirl
   if(a.own&&a.general?.landed)footstep(stream<3.4&&pos.y<0,.5)
   if(!a.general&&a.recoil>time)a.parts.chest.rotation.x+=.24*Math.sin((a.recoil-time)*Math.PI/.16)
   const burning=wears(u,'spin',g.tick),shielded=u.guard>g.tick||wears(u,'absorb',g.tick)
   a.ring.visible=!!u.hp&&!!(a.own||u.id===you.focus||u.id===picked||shielded||burning)
   a.ring.material.color.set(u.id===you.focus?'#ff6424':u.id===picked&&!a.own?'#ffe95a':burning?'#ff3700':shielded?'#89ffef':a.own?'#5fff18':hue[u.t])
   a.ring.scale.setScalar((u.id===you.focus?1.03:.79)*a.baseScale)
   if(!u.hp&&(a.rise>=1||!a.general&&g.tick-(u.fallen??u.revive-75)>17))root.visible=false
  }
  sun.target.position.copy(pos);sun.position.copy(pos).add(new V(42,51,-23))
  env.update(camera,target,time,tactical?100:d,tactical)
  locate.visible=!!you.dest
  if(you.dest){locate.position.copy(vec(you.dest.x*sc,you.dest.y*sc,.08));groundAngle(locate,locate.position.x,locate.position.z)}
  locate.scale.setScalar(1+.18*Math.sin(time*8))
  const night=tactical?0:dusk(g.tick)*tuning['field.night']
  sun.intensity=2.21-night*1.23;hemi.intensity=1.4-.35*night
  sun.color.setRGB(1-.53*night,.75-.21*night,.44+.43*night)
  trades.frame(time,actors)
  stage.frame(g,you,time,dt,actors)
  fx.update(time,dt,actors,camera)
  renderer.render(scene,camera)
  overlay.clearRect(0,0,cw,ch)
  if(!tactical){
   overlay.save()
   overlay.globalCompositeOperation='lighter'
   for(const p of env.springs)if(p.distanceTo(pos)<19&&high){
    gleam(p,0,-.39,0,1.38,'10,47,214')
    for(let j=0;j<7;j++){
     let r=j*twopi/7+time*.48,d=1.19+.42*Math.sin(j+time)
     gleam(p,d*Math.sin(r),.44+.41*Math.cos(time*2+j*3),d*Math.cos(r),.31,'73,155,255')
    }
   }
   if(high)for(const p of env.glows)if(p.distanceTo(pos)<12){
    gleam(p,0,.41,0,.86+.12*Math.cos(time*9),'255,133,15')
    gleam(p,0,.41,0,.34,'255,248,172')
   }
   overlay.restore()
   const shade=overlay.createRadialGradient(cw*.5,ch*.52,ch*.1,cw*.5,ch*.52,Math.max(cw*.56,ch*.72))
   shade.addColorStop(0,'rgba(3,12,26,'+(.02+night*.13)+')')
   shade.addColorStop(.56,'rgba(3,15,26,'+(.12+night*.25)+')')
   shade.addColorStop(1,'rgba(0,6,19,'+(.37+night*.28)+')')
   overlay.fillStyle=shade;overlay.fillRect(0,0,cw,ch)
  }
  fx.draw(overlay,camera,cw,ch,time,actors)
  if(!tactical)drawGuidance(overlay,camera,cw,ch,g,you,state.current.preview,time,state.current.target!=null||wheelAim?hover:null)
  if(picked!=null)selectionCard(overlay,cw,g,players)
  squadMarks(g,you)
  tags(g,you,players)
  if(!reel&&(time-mapAt>=.095||yaw!==previousYaw||tactical!==previousTactical)){
   mapHud(mini,miniCtx,g,you,tactical?tacticalYaw:yaw,tactical,chart,pan)
   previousTactical=tactical;previousYaw=yaw;mapAt=time
  }
  paintTotal+=performance.now()-drawStart;paintFrames++
 }
 const clock=frameClock(frame,!ctx,()=>!document.hidden&&!state.current.paused&&!stop.aborted)
 on(canvas,'webglcontextlost',e=>{e.preventDefault();state.current.failed()})
 stop.addEventListener('abort',()=>{
  clock.stop();ro.disconnect();halt()
  silenceField();trades.dispose();fx.dispose();probe?.dispose();env.dispose();for(const tex of [field,silk,quarry,leaves,foothills])tex.dispose()
  for(const m of fabrics.values()){m.map.dispose();m.dispose()}
  armor.dispose();arch.dispose();mat.dispose()
  for(const a of actors.values())if(a.general)removeActor(a)
  stage.clear();beasts.forEach(k=>k?.dispose())
  roster.forEach(k=>k.dispose())
  disposeAll(scene,geos);disposeAll(lib,[]);sun.shadow.dispose();renderer.dispose()
 },{once:true})
 clock.start()

 notify(api)
}
