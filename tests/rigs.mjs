import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFile} from 'node:fs/promises'
import {groupRigs} from '../lib/rigs.js'
const bytes=await readFile('public/winter-lite.glb')
const {scene:kit}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
const units=new Map(),scene=new T.Scene(),batches=groupRigs(scene,units)
const rig=kit.getObjectByName('Unit6')
rig.traverse(o=>{if(o.name.endsWith('_cloak')){o.material=o.material.clone();o.material.userData.fabric=true}})
for(let i=0;i<32;i++){
 const root=rig.clone()
 root.position.set(i,0,0)
 root.rotation.y=i*.5
 root.getObjectByName('Unit6_chest').rotation.x=.25
 scene.add(root)
 const bones=batches.bind(root)
 assert.equal(bones.length,10)
 assert(root.getObjectByName('Unit6_cloak').layers.isEnabled(0))
 units.set(i,{root,bones})
}
const active=()=>scene.children.filter(m=>m.isInstancedMesh&&m.visible)
scene.updateMatrixWorld();batches.flush()
assert.equal(active().length,20)
assert.equal(active().reduce((sum,m)=>sum+m.count,0),320)
for(let i=0;i<32;i++)units.get(i).root.visible=i>=22
scene.updateMatrixWorld();batches.flush()
assert.equal(active().length,10)
for(const m of active()){
 assert.equal(m.count,10)
 const expected=units.get(22).bones.find(o=>o.node.geometry===m.geometry).node.matrixWorld
 const check=new T.Matrix4()
 m.getMatrixAt(0,check)
 assert.equal(check.elements.length,16)
 assert(check.elements.every((v,i)=>Math.abs(v-expected.elements[i])<.00001))
}
units.clear();batches.flush()
assert.equal(active().length,0)
console.log('Mobile rig batching checks passed, including cloth, culling, overflow and transforms.')
