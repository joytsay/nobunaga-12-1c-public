import assert from 'node:assert/strict'
import {heroes,canJoin,teams,skillLevel} from '../lib/heroes.js'
import {generalKit} from '../lib/nobunaga.js'
import {action,advance} from '../lib/arena.js'
import {training} from '../lib/practice.js'
import {castMotion,techniques} from '../lib/techniques.js'
import {drawSkill,visual} from '../lib/skillfx.js'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>({width:512,height:512,close(){},size:blob.size})
assert.deepEqual(teams,['織田軍','聯合軍'])
assert.deepEqual(heroes.filter(h=>h.side===0).map(h=>h.name),'織田信長 服部半藏 本多忠勝 前田利家 森蘭丸 濃姬 柳生宗嚴'.split(' '))
assert.deepEqual(heroes.filter(h=>h.side===1).map(h=>h.name),'望月千代女 今川義元 菊姬 百地三太夫 風魔小太郎 伊達政宗 淺井長政 真田幸村 雜賀孫市 霧隱才藏'.split(' '))
assert.deepEqual(heroes.filter(h=>h.side===2).map(h=>h.name),'前田慶次 明智秀滿 明智光秀 佐佐木小次郎 宮本武藏 阿市'.split(' '))
let casts=0,clips=0
for(const h of heroes){
 const buf=readFileSync('public/'+(h.face?'general-'+h.model:'nobunaga-121c')+'.glb')
 assert(readFileSync('public/btn-'+h.art+'.png').length>1000)
 const data=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
 const kit=generalKit(data,new T.Texture(),h),a=kit.create(0)
 assert.deepEqual(kit.names,h.clips,h.name)
 assert(kit.names.includes('Walk')&&kit.names.includes('Attack')&&kit.names.includes('Death'))
 assert(Math.abs(a.duration('Walk')-h.period)<.003,h.name)
 const p=new T.Vector3()
 for(const c of data.animations){
  clips++
  a.play(c.name,true,1,0)
  for(let t=0;t<8;t++){
   a.update(c.duration/8);a.mesh.updateMatrixWorld(true)
   for(let i=0;i<a.skin.geometry.attributes.position.count;i+=19){
    a.skin.getVertexPosition(i,p)
    assert(Number.isFinite(p.lengthSq())&&p.length()<30,h.name+c.name)
   }
  }
 }
 let steps=0
 for(let i=0;i<90;i++){
  a.pose({angle:0,attack:0,run:1,speedRatio:1},{hp:1},1/60,i/60)
  if(a.landed)steps++
 }
 assert(steps>=2,h.name)
 a.dispose();kit.dispose()
 for(let t=0;t<2;t++){
  const s={players:[],game:null},play=(type,d={})=>action(s,'p',{type,...d},0)
  play('login',{name:'測試'})
  const msg=play('join',{hero:h.face,t})
  if(!canJoin(h.face,t)){assert(msg&&!s.game);continue}
  assert(!msg)
  const g=s.game,u=g.units.find(v=>v.owner),v=g.units.find(v=>v.t!==t&&v.kind==='hero')
  Object.assign(u,{x:800,y:500,level:12})
  Object.assign(v,{x:840,y:500,hp:100000})
  for(const [i,sk] of h.skills.entries()){
   u.casting=0;u.mana=1000;u.x=800;u.y=500;v.x=840;v.y=500
   const result=play('cast',{i})
   if(sk.passive){assert.match(result,/被動/);continue}
   assert(!result,h.name+sk.name+result)
   assert.equal(u.mana,1000-skillLevel(u,i).cost)
   assert(u.cd[i]>0)
   const event=g.effects.at(-1)
   assert.equal(event.skill,sk.id)
   assert.equal(event.castName,castMotion(h,sk))
   assert.equal(event.castName,techniques[sk.id].motion||sk.anim)
   assert(h.clips.includes(event.castName),h.name+sk.name)
   assert(u.zones?.every(z=>techniques[z.skill])??true)
   if(h.face!==0)assert(!event.thorns&&!u.crimson)
   if(sk.id==='A06P')assert.equal(u.x,event.a)
   if(sk.id==='A0JO'){
    advance(s,200)
    assert(g.effects.some(f=>f.skill===sk.id&&f.pulse&&!f.castName))
   }
   casts++
  }
 }
}
console.log('23 rigs, '+clips+' motion clips, '+casts+' valid casts by side, 46 server-side team cases')

// Exercise projection and geometry at three animation phases for every active skill.
const camera=new T.PerspectiveCamera(48,390/844,.1,100)
camera.position.set(1,9,12);camera.lookAt(0,0,0);camera.updateMatrixWorld()
const coord=(x,y)=>assert(Number.isFinite(x)&&Number.isFinite(y))
const ctx={save(){},restore(){},beginPath(){},stroke(){},moveTo:coord,lineTo(x,y){coord(x,y);this.points++},arc(x,y,r){coord(x,y);assert(r>0)},fill(){},createRadialGradient(x,y,a,b,c,r){coord(x,y);coord(a,r);return {addColorStop(){}}}}
const active=heroes.flatMap(h=>h.skills.filter(s=>!s.passive).map(s=>s.id))
assert.deepEqual(Object.keys(techniques).sort(),active.sort())
for(const id of active){
 ctx.points=0
 const q=visual({skill:id,radius:50},new T.Vector3(0,1,0),new T.Vector3(1,.3,1),0)
 for(const t of [.16,.48,.85])drawSkill(ctx,camera,390,844,q,t,true)
 assert(ctx.points>0,id)
}
// Simulate the same unassisted mid-lane approach with each hero.
const seen=new Set()
for(const h of heroes){
 const side=h.side===1?1:0
 const pool=heroes.filter(a=>canJoin(a.face,1-side)&&a.face!==h.face)
 const opponents=new Set()
 for(let round=0;round<pool.length;round++){
  const g=training(h.face,side,true,round).read().game
  const pair=g.units.filter(u=>u.kind==='hero')
  assert.equal(pair.length,2)
  assert.equal(new Set(pair.map(u=>u.hero)).size,2)
  assert(pair.every(a=>canJoin(a.hero,a.t)))
  const bot=pair.find(a=>!a.owner)
  assert.equal(bot.t,1-side)
  opponents.add(bot.hero);seen.add(bot.hero)
 }
 assert.deepEqual(opponents,new Set(pool.map(a=>a.face)))
 const lab=training(h.face,side)
 lab.send('move',{x:800,y:500})
 let first=null
 for(let i=1;i<=180;i++){
  const u=lab.step(100).game.units.find(u=>u.owner)
  if(first===null&&u.hp<u.max)first=i
  if(u.hp===0){assert(i-first>=70,h.name);break}
 }
 assert(first!==null,h.name)
}
assert.equal(seen.size,23)
console.log('Verified 71 visual paths, rotating rosters and opening damage across 23 drills.')
