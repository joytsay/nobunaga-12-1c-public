import {itemNo} from '../lib/gear.js'
import {simulateRoom} from '../src/ohmygame/testing.js'
import {makeRules} from '../server/rules.js'
import {training} from '../lib/practice.js'
import assert from 'node:assert/strict'
for(const t of [0,1]){
 const sim=simulateRoom(makeRules({local:{hero:t?13:0,t}}),{players:['local'],seed:121}).start()
 const lab=training(t?13:0,t,false)
 function compare(s){
  const v=sim.view('local')
  v.players[0].name='主將'
  assert.deepEqual(JSON.parse(JSON.stringify(s)),v)
 }
 compare(lab.read())
 const prev=lab.read()
 for(let i=0;i<160;i++){
  const command=i%25===0?{type:'cast',i:1}:i===3?{type:'buy',i:itemNo['烤乳豬']}:i===9?{type:'hold'}:i%3===0?{type:'drive',dx:t?-1:1,dy:t?.4:-.4}:null
  if(command){
   lab.send(command.type,command)
   sim.action('local',command)
  }
  sim.tick()
  compare(lab.step(100))
 }
 assert.equal(prev.game.tick,0)
}
console.log('320 local snapshots match the reference simulation.')
