import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {action,advance} from '../lib/arena.js'
import {heroes} from '../lib/heroes.js'

const file=await readFile(new URL('../public/winter.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
for(const key of ['Spruce','Fir','Boulder','Lamp','Gate','Watch','Citadel','Grass','Standard','Pavilion','Palisade']){
 const model=scene.getObjectByName(key)
 assert(model.isMesh&&model.geometry.getAttribute('color'),key)
}
for(let n=0;n<6;n++)assert(!scene.getObjectByName("Unit"+n))
for(const n of [6,7]){
 const obj=scene.getObjectByName('Unit'+n)
 let bounds=new Box3().setFromObject(obj).getSize(new Vector3())
 assert(bounds.y>1.7&&bounds.y<2.7)
 for(const bone of ['head','chest','armL','armR','elbowL','elbowR','hipL','hipR','kneeL','kneeR',...(n===6?['cloak']:[])]){
  const m=obj.getObjectByName('Unit'+n+'_'+bone)
  assert(m?.geometry?.getAttribute('color'),bone)
  assert(m.geometry.getAttribute('normal'))
 }
}
assert.equal(heroes[0].name,'織田信長')
for(const h of heroes)assert(h.r>=0&&h.r<=5)
let state={players:[],game:null},time=200
const order=(type,props)=>action(state,'user',{type,...props},time)
order('login',{name:'雪風'})
order('join',{t:0,hero:0})
let me=state.game.units.find(u=>u.owner)
const initial={x:me.x,y:me.y}
order('drive',{dx:90,dy:-90,seq:2})
advance(state,time+=200)
assert(me.x>initial.x&&me.y<initial.y)
assert(Math.abs(Math.hypot(me.x-initial.x,me.y-initial.y)-.2*me.speed)<.001)
order('hold',{seq:4})
order('drive',{dx:1,dy:0,seq:3})
assert.equal(me.drive,null)
order('drive',{dx:NaN,dy:1,seq:5})
assert.equal(me.drive,null)
order('drive',{dx:1,dy:0,seq:6})
const x=me.x
advance(state,time+=1200)
assert(Math.abs(me.x-x-.6*me.speed)<.001)
order('move',{x:20000,y:-1500,seq:7})
assert.deepEqual(me.dest,{x:5430,y:30})
order('hold',{seq:8})
assert.equal(me.dest,null)
console.log('Checked GLB structures, joints and vertex colours, Oda and infantry models, normalized movement, timeout, command order, and map bounds.')

import {mobileBrowser,stickVector} from '../lib/device.js'
import {blocksView,crossings,river,roadDist,height} from '../lib/valley.js'
import {archUV,canopyUV,flutter} from '../lib/surfaces.js'
import {effectsKit,breakApart} from '../lib/actionfx.js'
import {cue,sample} from '../lib/sound.js'
import {Scene,Mesh,PlaneGeometry} from 'three'
for(const ua of ['iPhone','iPad','Android','Desktop Mobile'])assert(mobileBrowser({userAgent:ua},false))
assert(mobileBrowser({userAgentData:{mobile:true}},false))
assert(mobileBrowser({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5},false))
assert(mobileBrowser({userAgent:'Linux',maxTouchPoints:4},true))
assert(!mobileBrowser({userAgent:'Windows NT',maxTouchPoints:1},false))
assert(!mobileBrowser({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:0},false))
assert.deepEqual(stickVector(3,1,34),[0,0])
assert.deepEqual(stickVector(0,-78,34),[0,-1])
assert.equal(Math.hypot(...stickVector(123,456,34)),1)
assert.equal(crossings.length,3)
for(const {x,z} of crossings){
 assert(Math.abs(x-river(z))<.01&&roadDist(x,z)<.01)
 assert(Math.abs(height(x,z)-.64)<.001)
}
assert(blocksView({x:0,z:10,y:20},{x:0,z:0,y:0},{x:0,z:6,y:0},4.37,11.4))
assert(!blocksView({x:0,z:10,y:20},{x:0,z:0,y:0},{x:6,z:6,y:0},4.37,11.4))
for(const name of ['Citadel','Watch','Lodge','Bridge','Fir','Spruce']){
 const g=scene.getObjectByName(name).geometry.clone()
 if(['Fir','Spruce'].includes(name))canopyUV(g)
 else archUV(g,name)
 for(const n of g.attributes.uv.array)assert(n>=0&&n<=1)
 if(name==='Watch'||name==='Citadel'){
  const world=new Scene(),mesh=new Mesh(g)
  const pieces=breakApart(world,mesh,0)
  assert(pieces.length>10)
  assert.equal(pieces.reduce((sum,p)=>sum+p.obj.geometry.index.count,0),g.index.count)
  const stage=new Scene(),fx=effectsKit(stage,false)
  fx.collapse({mesh,root:mesh},0)
  fx.strike({type:3},new Vector3(1,2,3),.1)
  assert(stage.children.length>pieces.length)
  for(let t=0;t<6;t+=.02)fx.update(t,.02)
  assert.equal(stage.children.length,0);fx.dispose()
 }
}
const cloak=new Mesh(new PlaneGeometry(1,1,18,12))
flutter(cloak,0,0,1)
const z=cloak.geometry.attributes.position.getZ(230)
flutter(cloak,1,1,1)
assert.notEqual(cloak.geometry.attributes.position.getZ(230),z)
for(const name of ['muster','order','step','splash','clash','bolt','thunder','ward','burst','ruin','coin','down','ready','win','loss']){
 const data=sample(name)
 assert(data.length>2000)
 assert(data.every(n=>Number.isFinite(n)&&Math.abs(n)<=1))
 assert(data.some(n=>Math.abs(n)>.09))
 assert(Math.abs(data.at(-1))<.004)
}
const testSound={from:2,to:3,a:120,b:0,x:0,y:0,type:0},listener={id:4,x:0,y:0}
assert(cue(testSound,listener,0)[2]>0&&cue(testSound,listener,Math.PI)[2]<0)
assert(cue(testSound,listener,0)[1]>cue({...testSound,a:395},listener,0)[1])
console.log('Verified mobile selection, stick limits, bridges, visibility, textures, animated cloth, destruction, 15 sound cues, distance and stereo.')
