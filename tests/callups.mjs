// What skills call up looks like what the maps call up: never a common soldier, images as large as the hero.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {heroes} from '../lib/heroes.js'
import {action,advance} from '../lib/arena.js'
import {training} from '../lib/practice.js'
import {bodies,forms,props,worn,echoes,modelsFor,formOf} from '../lib/callups.js'
import {creatures} from '../lib/creatures.js'
import {loadCreature} from '../lib/nobunaga.js'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:64,height:64,close(){}})
const skills=new Set(heroes.flatMap(h=>h.skills.map(s=>s.id)))
for(const k of [...Object.keys(bodies).filter(k=>k!=='camp'),...Object.keys(forms),...Object.keys(props),...Object.keys(worn),...Object.keys(echoes)])assert(skills.has(k),k)
// Solo practice: level 25, everything learned, on both sides, easy or not.
for(const easy of [true,false]){
 const men=training(0,0,easy,0,true).read().game.units.filter(u=>u.kind==='hero')
 for(const u of men){assert.equal(u.level,25);assert.equal(u.hp,u.max);assert(heroes[u.hero].skills.every((s,i)=>u.ranks[i]===s.cost.length),heroes[u.hero].name)}
}
assert.equal(training(0,0,true).read().game.units.find(u=>u.owner).level,1)
let called=0,images=0,changed=0
for(const h of heroes)for(const [k,s] of h.skills.entries()){
 if(s.passive)continue
 const t=h.side===1?1:0,w={players:[],game:null},send=(type,d={})=>action(w,'p',{type,...d},w.game?.last??0)
 send('login',{name:'測試'});assert(!send('join',{hero:h.face,t}))
 const g=w.game,u=g.units.find(a=>a.owner),v=g.units.find(a=>a.kind==='hero'&&a.t!==t)
 g.units=g.units.filter(a=>a===u||a===v||a.kind==='base');g.paired=false
 Object.assign(u,{x:2000,y:1500,level:25,ranks:h.skills.map(s=>s.cost.length),mana:9e4,capacity:9e4,hp:9000,max:9000})
 Object.assign(v,{x:2060,y:1500,hp:2e5,max:2e5,stun:1e9,hero:heroes.find(a=>a.face!==h.face&&a.side===1-t).face})
 if(send('cast',{i:k,target:s.aim==='unit'||s.aim==='any'?v.id:undefined,x:v.x,y:v.y}))continue
 for(let i=0;i<12;i++){
  for(const p of w.players)p.seen=g.last
  advance(w,g.last+100)
  for(const a of g.units.filter(a=>a.summoner!=null)){
   assert(a.mirror!=null||bodies[a.look],h.name+' '+s.name+' calls up a plain soldier')
   a.mirror!=null?images++:called++
  }
 }
 if(formOf(u,g.tick))changed++
}
assert(called>100&&images>20&&changed===2,[called,images,changed].join())
// Every model is there, stands on its rig and has the motions the field asks for.
const real=GLTFLoader.prototype.loadAsync
GLTFLoader.prototype.loadAsync=async function(p){const b=readFileSync('public'+p);return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')}
T.TextureLoader.prototype.loadAsync=async p=>{assert(existsSync('public'+p),p);return new T.Texture()}
for(const n in creatures){
 const kit=await loadCreature(n),a=kit.create(1,{scale:1.3,tint:0x808080,glass:.7})
 for(const c of ['Stand','Walk','Attack'])assert(kit.names.includes(c),n+' '+c)
 a.mesh.scale.setScalar(1);a.update(.1);a.mesh.updateMatrixWorld(true);a.fade(.5);a.fade(0);assert.equal(a.skin.material.opacity,.7);a.dispose()
}
GLTFLoader.prototype.loadAsync=real
for(const h of heroes)for(const n of modelsFor(h))assert(creatures[n],n)
assert(creatures.horse)
console.log('Verified '+Object.keys(creatures).length+' models: '+called+' called up, '+images+' images, '+changed+' transformations, practice at level 25.')
