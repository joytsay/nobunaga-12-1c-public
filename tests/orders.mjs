import {itemNo} from '../lib/gear.js'
import assert from 'node:assert/strict'
import {action,view} from '../lib/arena.js'
import {applyMoves,command,roomReply,unpackRoom,rulesVersion} from '../lib/roomwire.js'

// Journaled hero orders must replay identically on the host and the client.
const now=1000000,s={players:[],game:null}
action(s,'k',{type:'login',name:'a'},now)
action(s,'k',{type:'join',hero:0,t:0},now)
const me=s.players[0].id,host=()=>JSON.parse(JSON.stringify(s))
let base={...view(s,'k'),rev:1,now}
const own=()=>base.game.units.find(u=>u.owner===me)
for(const [n,order] of [{type:'cast',i:1},{type:'cast',i:1},{type:'learn',i:0},{type:'buy',i:itemNo['烤乳豬']},{type:'use',i:0},{type:'buy',i:itemNo['舞雷刀']},{type:'arrange',i:0,to:4}].entries()){
 // By then he has come into the parts of a sword, which move while it is being made.
 if(n===5)base={...base,game:{...base.game,units:base.game.units.map(u=>u.id===own().id?{...u,coins:9999,bag:[{i:itemNo['打刀']},null,{i:itemNo['雷之卷']},null,null,null]}:u)}}
 const event={...command(order),id:me,at:base.now+100},at=event.at+20
 const server=host(),errors=[]
 server.game=structuredClone(base.game)
 applyMoves(server.game,[event],at,(e,error)=>errors.push(error))
 assert.equal(errors.length,1,'order '+n+' ran')
 const c={key:'k',wire:2,rules:rulesVersion,knownRev:base.rev,knownTime:base.now}
 const next=unpackRoom(base,roomReply(server,c,base.rev+1,at,[event]))
 assert(next,'client accepts the delta')
 assert.deepEqual(JSON.parse(JSON.stringify(next.game)),JSON.parse(JSON.stringify(server.game)))
 base=next
}
assert.equal(own().bag[4].i,itemNo['打刀']);assert.deepEqual(own().orders.at(-1).used.toSorted(),[2,4])
assert.deepEqual(command({type:'arrange',i:0,to:4,x:1}),{type:'arrange',i:0,to:4})
for(const to of [undefined,null,'1',.5])assert.equal(command({type:'arrange',i:0,to}),undefined)
// A sale, its round trip and the payment as well.
{
 // A fresh trip: the horse of the purchases above is out of the way.
 {const u=base.game.units.find(u=>u.owner===me);delete u.horse;Object.assign(u,{orders:[],bag:[null,{i:itemNo['長槍']},null,null,null,null]})}
 let paid=false
 for(let n=0;n<12;n++){
  const at=base.now+500,event=n?null:{...command({type:'sell',i:1}),id:me,at},moves=event?[event]:[],server=host()
  server.game=structuredClone(base.game);applyMoves(server.game,moves,at)
  const next=unpackRoom(base,roomReply(server,{key:'k',wire:2,rules:rulesVersion,knownRev:base.rev,knownTime:base.now},base.rev+moves.length,at,moves))
  assert(next);assert.deepEqual(JSON.parse(JSON.stringify(next.game)),JSON.parse(JSON.stringify(server.game)))
  base=next;const u=base.game.units.find(u=>u.owner===me);if(!n)assert(u.bag[1].sale);paid||=!!u.horse?.cash
 }
 const u=base.game.units.find(u=>u.owner===me);assert(paid&&!u.horse&&!u.bag[1])
}
assert.equal(command({type:'logout',i:0}),undefined)
console.log('Verified journaled hero orders replay identically.')
