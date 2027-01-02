import assert from 'node:assert/strict'
import {relics} from '../lib/gear.js'
import {heroes,canJoin,teams,skillLevel} from '../lib/heroes.js'
import {generalKit} from '../lib/nobunaga.js'
import {action,advance} from '../lib/arena.js'
import {training} from '../lib/practice.js'
import {castMotion,techniques} from '../lib/techniques.js'
import {verifyEffects} from './skillfx.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>({width:512,height:512,close(){},size:blob.size})
assert.deepEqual(teams,['織田軍','聯合軍'])
assert.deepEqual(heroes.filter(h=>h.side===0).map(h=>h.name),'織田信長 服部半藏 本多忠勝 前田利家 森蘭丸 濃姬 柳生宗嚴 阿松 島左近 加藤清正 寧寧 佐佐成政 黑田官兵衛 仙石秀久 石田三成 德川家康 稻姬 石川數正 竹中半兵衛 井伊直政 神原康政 齋藤道三 柴田勝家 羽柴秀吉 細川忠興 丹羽長秀 瀧川一益 本多正信 稻葉一鐵 九鬼嘉隆 瑞龍院日秀 結城秀康 酒井忠次 蜂須賀正勝 平手政秀'.split(' '))
assert.deepEqual(heroes.filter(h=>h.side===1).map(h=>h.name),'望月千代女 今川義元 菊姬 百地三太夫 風魔小太郎 伊達政宗 淺井長政 真田幸村 雜賀孫市 霧隱才藏 毛利元就 真田昌幸 三好長慶 清水宗治 片倉小十郎 山縣昌景 馬場信房 太原雪齋 足利義輝 山本勘助 本願寺顯如 村上義清 武田信玄 最上義姬 直江兼續 齋藤朝信 足利義昭 湖衣姬 宇佐美定滿 鬼小島彌太郎 松永久秀 柿崎景家 上杉謙信 武田勝賴'.split(' '))
assert.deepEqual(heroes.filter(h=>h.side===2).map(h=>h.name),'前田慶次 明智秀滿 明智光秀 佐佐木小次郎 宮本武藏 阿市 齋藤義龍 茶茶 松姬 長宗我部元親 林崎甚助 宇喜多直家 北條氏康 島津義弘 阿國 香宗我部親泰 立花宗茂 大祝鶴 甲斐姬 大友宗麟 玉子 果心居士 加藤段藏 石川五右衛門 立花道雪 立花誾千代 上泉信綱'.split(' '))
assert.deepEqual(heroes.filter(h=>h.side===3).map(h=>h.name),['菜澤哲信'])
assert.equal(heroes.at(-1).side,3) // an index is saved in rooms: newcomers go last
let casts=0,clips=0
const visuals=new Map(),pulses=[]
for(const h of heroes){
 const buf=readFileSync('public/'+(h.face?'general-'+h.model:'nobunaga-121c')+'.glb')
 assert(readFileSync('public/btn-'+h.art+'.png').length>1000)
 const data=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
 const kit=generalKit(data,new T.Texture(),h),a=kit.create(0)
 // A damaged or doubly packed clip still plays, so check the keys themselves.
 for(const c of data.animations)for(const k of c.tracks)if(k.name.endsWith('.quaternion')){
  const size=k.getValueSize(),scale=k.values instanceof Int16Array?32767:1
  for(let i=0;i<k.values.length;i+=size)assert(Math.abs(Math.hypot(...k.values.slice(i,i+4))/scale-1)<.02,h.name+' '+c.name+' '+k.name)
 }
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
  Object.assign(u,{x:800,y:500,level:12,ranks:[1,1,1,1]})
  Object.assign(v,{x:840,y:500,hp:100000})
  for(const [i,sk] of h.skills.entries()){
   u.casting=0;u.buffs=[];u.fields=[];u.hold=0;u.stun=0;u.mana=1000;v.buffs=[];u.x=800;u.y=500;v.x=840;v.y=500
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
   if(!visuals.has(sk.id)){
    visuals.set(sk.id,structuredClone(event))
    // Capture the host's real delayed effects without advancing the roster test.
    if(!h.legion&&(u.fields.length||sk.id==='qc01T')){
     const copy=structuredClone(s),seenPulses=new Set(),me=copy.game.units.find(a=>a.id===u.id),end=Math.min(g.tick+110,Math.max(g.tick+81,...u.fields.map(z=>z.end)))
     copy.game.units=copy.game.units.filter(a=>a===me||a.id===v.id||a.kind==='base')
     for(let tick=g.tick+1;tick<=end;tick++){
      me.next=1e9;copy.players[0].seen=tick*100;advance(copy,tick*100)
      for(const f of copy.game.effects){
       if(f.from!==u.id||f.skill!==sk.id||!f.pulse||seenPulses.has(f))continue
       seenPulses.add(f);pulses.push(f)
      }
     }
    }
   }
   casts++
  }
 }
}
console.log(heroes.length+' rigs, '+clips+' motion clips, '+casts+' valid casts by side, '+2*heroes.length+' server-side team cases')

const active=heroes.flatMap(h=>h.skills.filter(s=>!s.passive).map(s=>s.id)).sort()
assert.deepEqual(Object.keys(techniques).filter(k=>!relics[k]).sort(),active)
assert.deepEqual([...visuals.keys()].sort(),active)
assert.deepEqual(pulses.filter(f=>f.skill==='qg01T').map(f=>f.remaining),Array.from({length:45},(_,i)=>45-i))
assert.equal(pulses.filter(f=>f.skill==='qh09T').length,5)
assert.equal(pulses.filter(f=>f.skill==='qc01T').length,7)
verifyEffects([...visuals.values()],pulses)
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
 lab.send('move',{x:2731,y:2731})
 let first=null
 for(let i=1;i<=480;i++){
  const u=lab.step(100).game.units.find(u=>u.owner)
  if(first===null&&u.hp<u.max)first=i
  if(u.hp===0){assert(i-first>=70,h.name);break}
 }
 assert(first!==null,h.name)
}
assert.equal(seen.size,heroes.length)
console.log('Verified rotating rosters and opening damage across '+heroes.length+' drills.')
// Every skill has its original button, inside the sheet.
{
 const {skillIcons,iconGrid}=await import('../lib/skillicons.js'),{heroes}=await import('../lib/heroes.js')
 for(const h of heroes)for(const s of h.skills)if(!(skillIcons[s.id]>=0&&skillIcons[s.id]<iconGrid[0]*iconGrid[1]))throw Error('no icon: '+h.name+' '+s.name)
}
