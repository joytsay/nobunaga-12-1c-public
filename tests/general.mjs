import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {generalKit,motions} from '../lib/nobunaga.js'
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>({width:512,height:512,close(){},size:blob.size})
const bytes=readFileSync('public/nobunaga-121c.glb')
const data=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
assert.deepEqual(data.animations.map(a=>a.name).sort(),motions.map(m=>m[0]).sort())
assert.equal(data.animations.length,12)
const kit=generalKit(data,new T.Texture())
const units=Array.from({length:10},(_,i)=>kit.create(i<5?0:1))
const a=units[0],b=units[5]
assert.equal(a.skin.geometry.index.count,4020)
assert.equal(a.skin.skeleton.bones.length,24)
assert.equal(a.skin.geometry,b.skin.geometry)
assert.notEqual(a.skin.material.map,b.skin.material.map)
assert.equal(new Set(units.map(h=>h.skin.skeleton.bones[1])).size,10)
const p=new T.Vector3(),q=new T.Vector3()
for(const clip of data.animations){
 a.play(clip.name,true,1,0)
 a.mesh.updateMatrixWorld(true)
 const v=a.skin.skeleton.bones.map(b=>b.matrixWorld.clone())
 let delta=0
 for(let tick=0;tick<8;tick++){
  a.update(clip.duration/9)
  a.mesh.updateMatrixWorld(true)
  for(let i=0;i<a.skin.geometry.attributes.position.count;i+=13){
   a.skin.getVertexPosition(i,p)
   assert(Number.isFinite(p.lengthSq())&&p.length()<15,clip.name)
  }
  a.skin.skeleton.bones.forEach((b,i)=>{if(!b.matrixWorld.equals(v[i]))delta++})
 }
 assert(delta>0,clip.name)
}
const state={attack:0,angle:0,run:0},u={hp:100,id:0}
for(const [time,changes,health,expected] of [
 [1,{},100,'Stand'],[2,{run:1},100,'Walk'],[3,{attack:3.44},100,'Attack'],
 [4,{attack:4.44,castUntil:4.44,castName:'Spell Slam'},100,'Spell Slam'],
 [5,{},0,'Death'],[7,{rise:.3},0,'Dissipate'],[8,{rise:0,run:0},100,'Stand'],[9,{},0,'Death'],[10,{run:0},100,'Stand']
]){
 Object.assign(state,changes);u.hp=health;a.pose(state,u,.05,time);assert.equal(a.current,expected)
}
// Rising: his own thinner material, and the shared one back when he returns.
{
 const shared=a.skin.material;a.fade(.5);assert.notEqual(a.skin.material,shared);assert.equal(shared.opacity,1)
 assert(a.skin.material.opacity===.5&&a.skin.material.alphaTest<.5);a.fade(0);assert.equal(a.skin.material,shared)
}
for(const h of units)h.dispose()
kit.dispose()
console.log('Hero01 • 12 clips, 10 independent skeletons, 2 teams, attack, cast, death, respawn')
