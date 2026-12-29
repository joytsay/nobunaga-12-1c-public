// Run a portrait sweep with the real GLB, projection and instance batches.
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {landscape,height} from '../lib/landscape.js'
import assert from 'node:assert/strict'
const bytes=await readFile('public/winter-lite.glb')
const {scene:lib}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
const noop=()=>{}
const painter=new Proxy({createPattern:()=>({setTransform:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(v,k)=>v[k]||noop})
globalThis.DOMMatrix=class{scale(){return this}}
globalThis.document={createElement:()=>({getContext:()=>painter})}
const tex=()=>new T.Texture({width:2048,height:1280})
const scene=new T.Scene(),material=new T.MeshLambertMaterial()
const env=landscape(scene,lib,material,tex(),false,tex(),material,true,tex(),tex(),tex())
const cam=new T.PerspectiveCamera(45,390/650,.08,310)
const d=18*1.15,pitch=.685+(d-11)*.023
const surfaces=scene.children.filter(m=>m.material?.userData.floor).map(m=>({
 mesh:m,full:m.geometry.index.array.slice(),geo:m.geometry
}))
assert.equal(surfaces.length,2)
const rays=new T.Raycaster(),clip=new T.Frustum(),matrix=new T.Matrix4()
const point=new T.Vector3(),box=new T.Box3()
// Check every possibly visible face, including partial edge tiles. Exercise
// the same raycast used by taps against an uncropped reference as well.
function checkTiles(){
 clip.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 let terrain=0
 for(const {geo,full} of surfaces){
  const count=geo.drawRange.count,drawn=geo.index.array.subarray(0,count)
  terrain+=count/3
  const ids=new Set()
  for(let i=0;i<count;i+=3)ids.add(drawn[i]*1e6+drawn[i+1])
  assert.equal(ids.size,count/3)
  for(let i=0;i<full.length;i+=3){
   if(ids.has(full[i]*1e6+full[i+1]))continue
   box.makeEmpty()
   for(let j=0;j<3;j++)box.expandByPoint(point.fromBufferAttribute(geo.attributes.position,full[i+j]))
   assert(!clip.intersectsBox(box),'visible terrain triangle was culled')
  }
 }
 for(const x of [-.93,0,.93])for(const y of [-.93,0,.93]){
  rays.setFromCamera({x,y},cam)
  const tap=m=>rays.intersectObject(m,false)[0]?.distance
  assert.equal(tap(env.ground),tap(uncropped))
 }
 return terrain
}
const original=env.ground.geometry.clone()
const uncropped=new T.Mesh(original,env.ground.material)
function measure(x,z,yaw){
 const target=new T.Vector3(x+.054*d*Math.sin(yaw),height(x,z)+1.14,z-.054*d*Math.cos(yaw))
 cam.position.set(target.x-Math.sin(yaw)*d*Math.cos(pitch),target.y+d*Math.sin(pitch),target.z+Math.cos(yaw)*d*Math.cos(pitch))
 cam.lookAt(target);cam.updateMatrixWorld();env.update(cam,target,.1,d)
 let triangles=0,instances=0
 scene.traverseVisible(o=>{
  if(o.isMesh){
   const n=o.isInstancedMesh?o.count:1
   triangles+=Math.min(o.geometry.drawRange.count,o.geometry.index.count)/3*n
   instances+=n
  }
 })
 return {triangles,instances,terrain:checkTiles()}
}
const views=[[40.9,265.2,.012],[150,150,.012],[254.8,48.7,-3.13],[100,212,1.32],[40.9,265.2,.012]].map(([x,z,yaw])=>measure(x,z,yaw))
console.log('Scenery submissions, spawn/bridge/enemy/turn/return',views)
assert.deepEqual(views[0],views.at(-1))
assert(views.every(v=>v.instances>=7&&v.triangles<27000&&v.terrain<6000))
const versions=surfaces.map(s=>s.geo.index.version)
measure(40.9,265.2,.012)
assert.deepEqual(surfaces.map(s=>s.geo.index.version),versions)
const center=new T.Vector3(150,0,150)
cam.fov=25;cam.position.set(150,1010,720);cam.lookAt(center);cam.far=1700
cam.updateProjectionMatrix();cam.updateMatrixWorld();env.update(cam,center,1,100)
assert(checkTiles()>18000)
assert.equal(env.ground.geometry.drawRange.count,original.index.count)
cam.fov=52;cam.position.set(150,2.9,156);cam.lookAt(center);cam.updateProjectionMatrix()
cam.updateMatrixWorld();env.update(cam,center,2,7)
checkTiles()

// Exercise the CPU fallback with real prop geometry, a deterministic opaque
// texture and a moving portrait camera. Returning to the same position must
// restore the same pixels after traversing the map, including depth ordering.
import {rasterizer} from '../lib/soft3d.js'
{
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
 const sample=pixels(64,64)
 for(let i=0;i<sample.data.length;i+=4)sample.data.set([i%256,(i>>2)%256,90,255],i)
 let frame
 Object.assign(painter,{
  getImageData:()=>sample,createImageData:pixels,
  putImageData:img=>{frame=img.data.slice()}
 })
 const map=()=>new T.Texture({width:64,height:64})
 const world=new T.Scene(),cam=new T.PerspectiveCamera(45,144/248,.08,310)
 const stone=new T.MeshLambertMaterial({map:map(),vertexColors:true,side:T.DoubleSide})
 const set=landscape(world,lib,material,map(),true,map(),stone,true,map(),map(),map())
 world.fog=new T.FogExp2(0xb5caba,.009)
 const renderer=rasterizer(document.createElement('canvas'))
 renderer.setSize(144,248)
 function shot(x,z){
  const target=new T.Vector3(x,height(x,z)+1.14,z)
  cam.position.set(x,target.y+d*Math.sin(pitch),z+d*Math.cos(pitch))
  cam.lookAt(target);cam.updateMatrixWorld();set.update(cam,target,0,d)
  renderer.render(world,cam)
  return frame
 }
 const home=shot(40.9,265.2)
 assert(new Set(new Uint32Array(home.buffer)).size>100)
 assert.deepEqual(shot(40.9,265.2),home)
 assert.notDeepEqual(shot(150,150),home)
 assert.deepEqual(shot(40.9,265.2),home)
 renderer.dispose()
}
