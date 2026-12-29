import assert from 'node:assert/strict'
import {training} from '../lib/practice.js'
import {action,advance} from '../lib/arena.js'
import {command} from '../lib/roomwire.js'

// 雜賀眾 walk with 雜賀孫市 by default, hold a commanded point, then follow again.
const t=training(21,1,true,0)
let s=t.read()
const step=n=>{for(let i=0;i<n;i++)s=t.step(100)||s}
const me=()=>s.game.units.find(u=>u.owner===s.me)
const crew=()=>s.game.units.filter(a=>a.summoner===me().id&&a.hp>0)
const gap=()=>Math.max(...crew().map(a=>Math.hypot(a.x-me().x,a.y-me().y)))
step(3);t.send('learn',{i:1});t.send('cast',{i:1});step(3)
assert.equal(crew().length,2)
assert(crew().every(a=>a.gun))
t.send('move',{x:4350,y:1150});step(45)
assert(gap()<80,'summons follow their hero, not the lane')
t.send('squad',{x:me().x-140,y:me().y+60});const post={x:me().x-140,y:me().y+60};step(30)
assert(crew().every(a=>Math.hypot(a.x-post.x,a.y-post.y)<20),'summons hold the ordered point')
t.send('squad',{follow:true});step(45)
assert(gap()<80,'summons follow again')
assert.deepEqual(command({type:'squad',x:1,y:2,ids:[3,'x',4]}),{type:'squad',x:1,y:2,target:undefined,ids:[3,4],follow:false})

// Leaving mid-match and finishing a match both land in the recent match list.
const r={players:[],game:null};let now=1e12
action(r,'a',{type:'login',name:'甲'},now);action(r,'b',{type:'login',name:'乙'},now)
action(r,'a',{type:'join',t:0,hero:0},now);action(r,'b',{type:'join',t:1,hero:20},now)
for(let i=0;i<10;i++){now+=1000;advance(r,now);for(const k of ['a','b'])action(r,k,{type:'sync'},now)}
action(r,'b',{type:'logout'},now)
assert.equal(r.history.length,1);assert.equal(r.history[0].won,null);assert.equal(r.history[0].dur,10000)
r.game.winSide=1;action(r,'a',{type:'sync'},now+1)
assert.equal(r.history.length,2);assert.equal(r.history[1].won,true)
action(r,'a',{type:'sync'},now+2)
assert.equal(r.history.length,2,'a decided match is recorded once')
console.log('squad ok')
