import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {action,advance} from '../lib/arena.js'
import {heroes} from '../lib/heroes.js'
import {dusk} from '../lib/daylight.js'
import {exchanges} from '../lib/exchange.js'
import {sample,windLayer} from '../lib/sound.js'
for(const water of [false,true]){
 const pcm=windLayer(water)
 assert.equal(pcm.length,144000)
 assert(pcm.every(n=>Number.isFinite(n)&&Math.abs(n)<=1))
 assert(pcm.some(n=>Math.abs(n)>.04))
}
for(const name of ['wood','swish','loose','hiss','crack','pulse','gale','flare','mend','drums']){
 const pcm=sample(name)
 assert(pcm.length>3400&&pcm.every(n=>Number.isFinite(n)&&Math.abs(n)<=1))
}
for(const [t,v] of [[0,0],[1000,0],[1300,1],[2000,dusk(4100)],[2100,0]])assert.equal(dusk(t),v)
function duel(melee){
 const s={players:[],game:null}
 for(const [key,t] of [['A',0],['B',1]]){
  action(s,key,{type:'login',name:key},0)
  action(s,key,{type:'join',hero:t?13:0,t},0)
 }
 const u=s.game.units.find(a=>a.id===0),v=s.game.units.find(a=>a.id===5)
 Object.assign(u,{x:800,y:500})
 if(!melee)u.buffs=[{id:'t',tag:'+',range:582,at:0,end:1e9,by:0}] // Exercise the delayed ranged attack path.
 Object.assign(v,{x:melee?845:960,y:500,stun:30})
 advance(s,100)
 const f=s.game.effects.find(e=>e.from===u.id)
 assert(f&&!f.resolved&&v.hp===v.max)
 return {s,u,v,f}
}
for(const melee of [false,true]){
 const {s,u,v,f}=duel(melee)
 const scene=new Scene(),sounds=[],hits=[],nums=[]
 const actors=new Map([u,v].map(a=>[a.id,{last:a,root:{position:new Vector3(a.x*.055,0,a.y*.055)}}]))
 const x=exchanges(scene,{strike:e=>hits.push(e.damage),float:(_,n)=>nums.push(n)},name=>sounds.push(name))
 const sync=t=>{x.sync(structuredClone(s.game),u,actors,t,0);x.frame(t+.04,actors)}
 sync(.1);sync(.1)
 assert.equal(sounds.length,1)
 assert.equal(scene.children.length,1)
 advance(s,(f.land-1)*100)
 assert.equal(v.hp,v.max)
 advance(s,f.land*100)
 sync(f.land*.1);sync(f.land*.1)
 assert.equal(sounds.length,2)
 assert.equal(hits.length,1)
 assert.equal(nums[0],hits[0])
 assert(f.resolved&&f.damage>0&&Math.abs(v.max-v.hp-f.damage)<=3)
 assert.equal(scene.children.length,0)
 x.dispose()
}
for(const mode of ['dodge','stun','sub']){
 const {s,u,v,f}=duel(true)
 if(mode==='dodge')v.x+=155
 if(mode==='stun')u.stun=10
 if(mode==='sub'){
  action(s,'B',{type:'logout'},100)
  action(s,'C',{type:'login',name:'C'},100)
  action(s,'C',{type:'join',hero:13,t:1},100)
  assert(!s.game.effects.includes(f))
 }
 advance(s,f.land*100)
 assert(!f.damage)
 assert.equal(v.hp,v.max)
}
console.log('Verified melee dodge, interruptions, substitutions, flight, damage and sound deduplication, 10 new cues, stream and wind, day/night clock.')

// The exact spell attribution survives simultaneous attack and regeneration ticks.
{
 const {s,u,v}=duel(false)
 const hp=v.hp
 assert.equal(action(s,'A',{type:'cast',i:0},100),undefined)
 const cast=s.game.effects.find(f=>f.type===1&&f.from===u.id)
 assert.equal(cast.hits.length,1)
 assert(cast.hits[0].damage>0)
 assert.equal(cast.hits[0].damage,hp-v.hp)
 assert.equal(action(s,'A',{type:'cast',i:0},100),'技能冷卻中')
 assert.match(action(s,'A',{type:'cast',i:2},100),/等級 6/)
}
{
 const {s,u,v}=duel(false)
 v.hp=10
 assert.equal(action(s,'A',{type:'cast',i:0},100),undefined)
 assert.equal(u.level,2)
 assert.equal(u.mana,276+72-100)
 assert.equal(u.points,1)
 assert.equal(action(s,'A',{type:'learn',i:1},100),undefined)
 assert.equal(u.points,0)
 assert.equal(u.ranks[1],2)
 // Yellow cross: locked while an unlocked skill can still be learned, then flat stats.
 u.points=1
 assert.equal(action(s,'A',{type:'learn',i:4},100),'請先學滿已解鎖的技能')
 heroes[u.hero].skills.forEach((k,i)=>{if(u.level>=k.level)u.ranks[i]=k.cost.length})
 const hp=u.max,atk=u.atk
 assert.equal(action(s,'A',{type:'learn',i:4},100),undefined)
 assert.equal(u.attr,1);assert.equal(u.max,hp+70);assert.equal(u.atk,atk+3);assert.equal(u.points,0)
 // Gear stacks once and adds its stats.
 u.coins=5000;const cap=u.capacity
 assert.equal(action(s,'A',{type:'buy',i:5},100),undefined)
 assert.equal(u.capacity,cap+350);assert.equal(u.regen,6)
 assert.equal(action(s,'A',{type:'buy',i:5},100),'已擁有此裝備')
}
{
 const {s,u,v}=duel(false)
 s.game.effects=[];u.next=999
 u.ranks[1]=2
 assert.equal(action(s,'A',{type:'cast',i:1},100),undefined)
 assert.equal(u.mana,96)
 assert.equal(v.hp,v.max)
 assert.equal(v.stun,13)
 assert.equal(u.cd[1],251) // the map's own 25 s at every rank
 assert.equal(u.buffs.find(b=>b.atk)?.atk,80)
 for(const p of s.players)p.seen=2100
 advance(s,2100)
 assert(Math.abs(v.max-300-v.hp)<=12,'two waves of 150')
 assert.equal(v.stun,13)
 assert.equal(action(s,'A',{type:'buy',i:0},2100),undefined)
 u.hp-=300;u.mana=0
 assert.equal(action(s,'A',{type:'use',i:0},2100),undefined)
 assert.equal(u.hp,u.max);assert.equal(u.mana,80+Math.round(u.capacity*.1))
 assert.equal(u.itemReady[0],421);assert.equal(u.bag[0],0)
 action(s,'A',{type:'buy',i:0},2100)
 assert.equal(action(s,'A',{type:'use',i:0},2100),'物品冷卻中')
 assert.equal(u.bag[0],1)
}
{
 const {s,u,v}=duel(true)
 s.game.effects=[];u.next=999;u.level=6
 v.stun=0;v.next=999
 assert.equal(action(s,'A',{type:'cast',i:2},100),undefined)
 assert.equal(u.mana,76);assert.equal(u.cd[2],1551)
 assert.equal(action(s,'B',{type:'cast',i:1},100),undefined)
 assert.equal(u.hp,u.max);assert.equal(u.stun,0)
 advance(s,1100)
 assert(Math.abs(v.max-250-v.hp)<=3)
 assert(u.buffs.some(b=>b.spin&&b.end===81))
 console.log('Verified progression, mana, two thorn waves, magic immunity, burning, inventory, cooldowns.')
}
