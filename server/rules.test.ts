import assert from 'node:assert/strict'
import {simulateRoom,test} from '../src/ohmygame/testing.js'
import rules,{makeRules} from './rules.js'
import {itemNo} from '../lib/gear.js'
import {heroes,canJoin} from '../lib/heroes.js'

const ids=Array.from({length:10},(_,i)=>'seat-'+i)
const self=(r,id)=>{const s=r.view(id);return s.game.units.find(u=>u.owner===s.me)}
test('10 seats split evenly and all players see the same battlefield',()=>{
 const r=simulateRoom(rules,{players:ids}).start()
 const g=r.view(ids[0]).game
 for(const team of [0,1])assert.equal(g.units.filter(u=>u.t===team&&u.owner).length,5)
 assert.equal(new Set(g.units.filter(u=>u.owner).map(u=>u.hero)).size,10)
 assert.throws(()=>r.join('overflow'),/full/)
 for(const id of ids)assert.deepEqual(r.view(id).game,g)
 assert.equal(r.view().me,undefined)
 assert(!JSON.stringify(r.view(ids[0])).includes('seat-'))
})
test('Two guests move together, inputs expire and actions cannot spend negative gold',()=>{
 const r=simulateRoom(rules,{players:['a','b']}).start()
 const x=id=>self(r,id).x
 const start=[x('a'),x('b')]
 r.input('a',{type:'drive',dx:1,dy:0}).input('b',{type:'drive',dx:-1,dy:0}).tick(3)
 assert(x('a')>start[0]&&x('b')<start[1])
 r.tick(15)
 const atRest=x('a')
 r.tick(4);assert.equal(atRest,x('a'))
 r.action('a',{type:'buy',i:itemNo['清酒']}).tick()
 assert.equal(self(r,'a').bag[0],null)
 r.tick(40);assert.equal(self(r,'a').bag[0].n,2) // brought by the pack horse
 r.action('a',{type:'buy',i:itemNo['打刀']}).tick()
 assert.equal(r.view('a').error,'金錢不足')
 assert.equal(r.view('b').error,undefined)
 assert.equal(self(r,'a').bag[0].n,2)
 assert.throws(()=>r.action('a',{type:'buy',i:-1}))
 assert.throws(()=>r.action('a',{type:'arrange',i:0,to:6}))
 assert.throws(()=>r.input('a',{type:'drive',dx:Infinity,dy:0}))
 assert.throws(()=>r.action('a',{type:'login'}))
})
test('Hot join inherits earnings, leave shrinks the roster, replacement has a new identity',()=>{
 const r=simulateRoom(rules,{players:['a'],dropIn:true}).tick(40)
 r.action('a',{type:'buy',i:itemNo['烤乳豬']}).tick()
 r.join('b')
 assert.equal(self(r,'a').earned,self(r,'b').coins)
 const before=self(r,'b')
 r.leave('b')
 const remaining=r.view('a').game.units.filter(u=>u.kind==='hero')
 assert.equal(remaining.length,2)
 assert.equal(remaining.filter(u=>!u.owner&&u.t===before.t).length,1)
 assert(!remaining.some(u=>u.owner===before.owner))
 r.join('c')
 assert.equal(self(r,'c').id,before.id)
 assert.notEqual(self(r,'c').owner,before.owner)
 assert.throws(()=>r.action('b',{type:'hold'}))
})
test('Map factions are enforced for every hero, including both ports',()=>{
 for(const [hero,h] of heroes.entries())for(const t of [0,1]){
  const start=()=>simulateRoom(makeRules({p:{hero,t}}),{players:['p']}).start()
  if(!canJoin(hero,t)){assert.throws(start,/陣營/);continue}
  const r=start()
  assert.equal(self(r,'p').hero,hero)
  assert.equal(self(r,'p').t,t)
  assert.equal(self(r,'p').max,h.hp)
  const roster=r.game.game.units.filter(u=>u.kind==='hero')
  assert.equal(roster.length,2)
  assert.equal(new Set(roster.map(u=>u.hero)).size,2)
  assert(roster.some(u=>!u.owner&&u.t!==t))
  assert(roster.every(u=>canJoin(u.hero,u.t)))
 }
})
test('Fixed inputs reproduce the same crossing, early ultimate is gated and unlocks at level six',()=>{
 const run=()=>{
  const r=simulateRoom(rules,{players:['p']}).start()
  r.action('p',{type:'buy',i:itemNo['清酒']}).action('p',{type:'move',x:1824,y:3861}).tick(34)
  r.action('p',{type:'cast',i:2}).tick()
  assert.match(r.view('p').error,/等級 6/)
  r.action('p',{type:'learn',i:1}).tick()
  r.action('p',{type:'cast',i:1,x:1200,y:4300}).tick(25)
  r.action('p',{type:'cast',i:0}).tick()
  assert.match(r.view('p').error,/尚未學習/)
  assert.equal(r.view('p').castMask,2)
  for(let i=0;i<60;i++){
   const p=self(r,'p')
   if(p.level>=6&&p.hp&&p.stun<r.view('p').game.tick&&p.mana>=200)break
   if(p.hp)r.action('p',{type:'move',x:1900,y:3780})
   r.tick(100)
  }
  assert(self(r,'p').level>=6)
  r.action('p',{type:'learn',i:2}).tick()
  r.action('p',{type:'cast',i:2}).tick(5)
  assert.equal(r.view('p').castMask,6)
  return r.view('p')
 }
 assert.deepEqual(run(),run())
})
test('A full round ends with the right side winning and restart clears the battlefield',()=>{
 const r=simulateRoom(rules,{players:['p']}).start()
 for(let i=0;i<900&&r.phase==='playing';i++)r.tick(100)
 assert.equal(r.phase,'finished')
 const g=r.view('p').game
 assert.equal(g.units.find(u=>u.kind==='base'&&u.t===2-g.winSide).hp,0)
 assert.deepEqual(r.winners,g.winSide===1?['p']:[])
 r.restart()
 assert.equal(r.view('p').game.tick,0)
 assert.equal(self(r,'p').coins,500)
 assert.equal(r.view('p').game.winSide,0)
})
