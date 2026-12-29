import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Scene} from 'three'
import {effectsKit} from '../lib/actionfx.js'
import {highlights,createReel} from '../lib/reel.js'
import {height,sc} from '../lib/valley.js'
import {visual,drawSkill} from '../lib/skillfx.js'
import {ultimates,onGpu} from '../lib/ultimates.js'
import {particleAtlas} from '../lib/particles.js'

const finite=(...values)=>assert(values.every(Number.isFinite),'Non-finite coordinates '+values)
const unit=x=>assert(x>=0&&x<=1,'Invalid alpha or gradient stop '+x)
const color=c=>assert(typeof c==='string'&&!/NaN|Infinity|undefined/.test(c),'Invalid paint '+c)
function gradient(...args){
 finite(...args)
 return {addColorStop(t,c){unit(t);color(c)}}
}

// Exercise the actual noise and fire texture generators in Node, including
// the source rectangle of each animation frame. Don't count empty textures.
function makeCanvas(tag){
 assert.equal(tag,'canvas')
 const surface={
  getContext(type){assert.equal(type,'2d');return this},
  createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
  putImageData({data},x,y){
   assert.equal(data.length,this.width*this.height*4)
   assert.equal(x,0);assert.equal(y,0)
   this.painted=data.some((v,i)=>i%4===3&&v>0)
  },
  createRadialGradient:gradient,
  fillRect(x,y,w,h){finite(x,y,w,h);this.painted=!!this.fillStyle&&w>0&&h>0}
 }
 return surface
}

// Count only non-degenerate fills and stamps. A return to stroked paths
// fails here even if the renderer still calls lineTo hundreds of times.
function overlay(){
 let points,stack=[]
 return {
  globalAlpha:.63,globalCompositeOperation:'lighter',fillStyle:'#000',paint:0,
  save(){stack.push([this.globalAlpha,this.globalCompositeOperation,this.fillStyle])},
  restore(){[this.globalAlpha,this.globalCompositeOperation,this.fillStyle]=stack.pop()},
  check(){
   assert.equal(stack.length,0)
   assert.equal(this.globalAlpha,.63)
   assert.equal(this.globalCompositeOperation,'lighter')
   assert.equal(this.fillStyle,'#000')
  },
  createLinearGradient:gradient,createRadialGradient:gradient,
  translate:finite,rotate:finite,
  beginPath(){points=[]},
  moveTo(x,y){finite(x,y);points.push([x,y])},
  lineTo(x,y){finite(x,y);points.push([x,y])},
  fill(){
   unit(this.globalAlpha)
   if(!this.fillStyle?.addColorStop)color(this.fillStyle)
   const area=points.reduce((s,[x,y],i)=>{
    const [u,v]=points[(i+1)%points.length]
    return s+x*v-y*u
   },0)
   if(this.globalAlpha>0&&Math.abs(area)>.001)this.paint++
  },
  fillRect(x,y,w,h){finite(x,y,w,h);assert(w>0&&h>0);this.paint++},
  drawImage(img,...args){
   finite(...args);unit(this.globalAlpha)
   assert(img.painted)
   assert(args.length===4||args.length===8)
   if(args.length===8){
    const [x,y,w,h]=args
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=img.width&&y+h<=img.height)
   }
   assert(args.at(-2)>0&&args.at(-1)>0)
   if(this.globalAlpha>0)this.paint++
  }
 }
}

function verifyReel(){
 const selected=[],reel=createReel((i,hold)=>selected.push([i,hold]))
 let ms=0
 assert.equal(new Set(highlights.map(c=>c.id)).size,8)
 for(const [i,clip] of highlights.entries()){
  reel.select(i,true)
  assert.deepEqual(selected.at(-1),[i,true])
  assert.equal(reel.still,false)
  const caster=()=>reel.info.game.units.find(u=>u.owner===reel.info.me)
  const mana=caster().mana
  for(let n=0;n<60&&!reel.still;n++)reel.frame(ms+=50)
  assert.equal(reel.still,true,clip.id)
  assert(caster().mana<mana,'Missing cast '+clip.id)
  const frozen=reel.frame(ms+=50)
  assert.equal(reel.frame(ms+=50),frozen)
 }
 reel.select(-1)
 assert.deepEqual(selected.at(-1),[highlights.length-1,false])
 for(let n=0;n<100&&selected.at(-1)[0]!==0;n++)reel.frame(ms+=50)
 assert.deepEqual(selected.at(-1),[0,false])
}

// Run every GPU spell through its whole life in both quality modes. The packed
// buffer is what reaches the shader, so check that rather than the emitters.
function verifyGpu(casts,pulses){
 const atlas=particleAtlas(),{data,width}=atlas.image
 for(let tile=0;tile<8;tile++){
  let peak=0,rim=0
  for(let i=0;i<128;i++)for(let j=0;j<128;j++){
   const v=data[4*(((tile>>2)*128+j)*width+(tile%4)*128+i)]
   peak=Math.max(peak,v)
   // Beams run off the top and bottom on purpose. Side edges must be clear.
   if(i===0||i===127)rim=Math.max(rim,v)
  }
  assert(peak>120,'Empty particle tile '+tile);assert(rim<6,'Tile bleeds into its neighbour '+tile)
 }
 atlas.dispose()
 const camera=new PerspectiveCamera(45,16/9,.08,310),place=(x,y,z)=>new Vector3(x*sc,height(x*sc,z*sc)+y,z*sc)
 let kinds=new Set(),most=0
 for(const small of [false,true])for(const preview of [false,true]){
  const scene=new Scene(),gpu=ultimates(scene,small)
  assert.equal(scene.children.length,2)
  for(const event of preview?casts:[...casts,...pulses]){
   const f=preview?{skill:event.skill,preview:true,radius:32}:event
   const from=preview?new Vector3(0,1.06,0):place(f.x,1.15,f.y),p=preview?new Vector3(0,.21,0):place(f.a,.18,f.b),q=visual(f,from,p,0)
   if(!gpu.has(q))continue
   const name=[f.skill,q.spec.kind,f.remaining??'cast',small].join('/')
   camera.position.copy(p).add(new Vector3(0,13,12));camera.lookAt(p)
   gpu.add(q);kinds.add(q.spec.kind)
   let drawn=0
   for(const t of [0,.03,.1,.2,.35,.5,.7,.9,.999]){
    gpu.update(t*q.duration,camera)
    const {count,packed,capacity}=gpu.batch
    assert(count<capacity,'Particle budget exceeded '+name);most=Math.max(most,count)
    if(count||gpu.crystals.count)drawn++
    for(let i=0;i<count*17;i++)if(!Number.isFinite(packed[i]))assert.fail('Non-finite particle '+name)
    for(let i=0;i<count;i++)assert(packed[i*17+10]>0&&packed[i*17+12]<8&&packed[i*17+14]>=0&&packed[i*17+14]<=1,name)
   }
   assert(drawn>=5,'Blank animation '+name)
   gpu.update(q.duration+3,camera)
   assert.equal(gpu.batch.count+gpu.crystals.count,0,'Particles outlive '+name)
  }
  // A full meteor barrage over a crimson vortex must stay within the budget.
  const barrage=pulses.filter(f=>f.skill==='qg01T'||f.skill==='qc01T').map(f=>visual(f,place(f.x,1.15,f.y),place(f.a,.18,f.b),(f.end-pulses.find(x=>x.skill===f.skill).end)/10))
  if(!preview){
   for(const q of barrage)gpu.add(q)
   for(let now=0;now<10;now+=.1){gpu.update(now,camera);assert(gpu.batch.count<=gpu.batch.capacity);most=Math.max(most,gpu.batch.count)}
  }
  gpu.clear();gpu.update(20,camera);assert.equal(gpu.batch.mesh.visible,false)
  gpu.dispose();assert.equal(scene.children.length,0)
 }
 assert.equal(kinds.size,25)
 // 迷蹤步 shares its kind with 煙霧彈 but keeps the lighter 2D art.
 for(const skill of ['qh12T','qb01P'])assert(!onGpu(visual({skill,preview:true},new Vector3(),new Vector3(),0)))
 console.log('Verified '+kinds.size+' GPU spell families, peak '+most+' particles.')
}

export function verifyEffects(casts,pulses){
 verifyReel()
 verifyGpu(casts,pulses)
 const ctx=overlay(),position=(x,y,z)=>new Vector3(x*sc,height(x*sc,z*sc)+y,z*sc)
 let frames=0
 const views=[[390,844,true,false],[1280,720,false,true],[440,360,true,false,true]]
 const previous=globalThis.document
 try{
  globalThis.document={createElement:makeCanvas}
  for(const [w,h,small,mirror,preview] of views){
   const camera=new PerspectiveCamera(preview?34:45,w/h,.08,310)
   for(const event of preview?casts:[...casts,...pulses]){
    const f=preview?{skill:event.skill,preview:true,radius:32}:event
    const from=preview?new Vector3(0,1.06,0):position(f.x,1.15,f.y)
    const p=preview?new Vector3(0,.21,0):position(f.a,f.type===1?.96:.18,f.b)
    const q=visual(f,from,p,0)
    if(preview&&(event.type===1||event.line))q.p.set(1.65,.96,.85)
    const name=[f.skill,q.spec.kind,w,f.remaining??'cast'].join('/')
    assert(Number.isFinite(q.duration)&&q.duration>0,name)
    const focus=preview?new Vector3(0,1,0):from.clone().lerp(p,.5)
    const distance=Math.max(18,from.distanceTo(p)*1.5)
    camera.position.copy(focus).add(preview?new Vector3(0,.9,7):new Vector3(0,.73*distance,.68*distance))
    camera.lookAt(focus);camera.updateMatrixWorld()
    if(mirror){camera.matrixWorld.scale(new Vector3(-1,1,1));camera.matrixWorldInverse.copy(camera.matrixWorld).invert()}
    const render=t=>{
     const before=ctx.paint
     drawSkill(ctx,camera,w,h,q,t,small)
     ctx.check()
     frames++
     return ctx.paint-before
    }
    assert.equal(render(-.01)+render(1)+render(1.1),0,name)
    const samples=[0,.05,.12,.18,.25,.37,.5,.61,.74,.88,.995]
    assert(samples.map(render).filter(Boolean).length>=2,'Blank animation '+name)
    camera.position.copy(focus).add(new Vector3(0,0,80))
    camera.lookAt(focus.x,focus.y,focus.z+90);camera.updateMatrixWorld()
    assert.equal(render(.42),0,'Effect behind camera '+name)
   }
  }
  // Overlap every meteor pulse at its real cadence. Exactly one terrain
  // light should serve the whole barrage and switch off after the last hit.
  const shower=pulses.filter(f=>f.skill==='qg01T')
  const scene=new Scene(),fx=effectsKit(scene,false,true)
  const camera=new PerspectiveCamera(45,16/9,.08,310)
  const center=position(shower[0].a,.18,shower[0].b)
  camera.position.copy(center).add(new Vector3(0,13,12))
  camera.lookAt(center);camera.updateMatrixWorld()
  const drawAt=now=>{
   const before=ctx.paint
   fx.update(now,.1,null,camera)
   fx.draw(ctx,camera,1280,720,now)
   ctx.check()
   return ctx.paint-before
  }
  for(const pulse of shower){
   const now=(pulse.end-shower[0].end)/10
   fx.strike(pulse,center,now)
   assert(drawAt(now+.1)>0)
   assert.equal(scene.children.length,1)
   assert(scene.children[0].isPointLight&&scene.children[0].intensity>0)
  }
  assert.equal(drawAt(12),0)
  assert.equal(scene.children[0].intensity,0)
  fx.dispose()
  assert.equal(scene.children.length,0)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
 console.log('Verified '+casts.length+' casts and '+pulses.length+' pulses, '+frames+' sampled frames across mobile, mirrored landscape and camp.')
}
