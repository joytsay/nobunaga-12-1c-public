// Run the actual room handler with D1's statement shape over in-memory SQLite.
// Never contacts a public room or consumes live seats.
import {DatabaseSync} from 'node:sqlite'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {roomTiming,playerMotion,stepPlayer,recordPosition,samplePosition,playbackTime} from '../lib/movement.js'
import {acknowledge,createForecast,unpackRoom,newer,rulesVersion} from '../lib/roomwire.js'
let queries=0
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_arena.sql','utf8'))
const shim='data:text/javascript,export const env={}'
const hooks=registerHooks({
 resolve(specifier,context,next){
  if(specifier==='cloudflare:workers')return {url:shim,shortCircuit:true}
  return next(specifier,context)
 }
})
const {env}=await import(shim)
env.DB={prepare(sql){
 queries++
 const stmt=db.prepare(sql)
 return {first:()=>stmt.get(),bind:(...params)=>({first:()=>stmt.get(...params),run:()=>({meta:stmt.run(...params)})})}
}}
const {POST}=await import('../app/api/room/route.js')
hooks.deregister()
let t=1_000_000
Date.now=()=>t
const ids=Array.from({length:10},()=>crypto.randomUUID())
async function send(i,type,extra={},canFail=false){
 const req=new Request('https://test.invalid/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:ids[i],type,...extra})})
 const res=await POST(req)
 assert.equal(res.status,200)
 const data=await res.json()
 if(!canFail)assert(!data.error,data.error)
 assert(!data.players?.some(p=>p.key))
 return data
}
// Simulate a live checkpoint saved by the previous release. Migrate
// through the real API, including a pending input and the movement fast path.
{
 await send(0,'login',{name:'Guest0'})
 await send(0,'join',{t:0,hero:0})
 const state=JSON.parse(db.prepare('SELECT data FROM arena WHERE id=1').get().data)
 const me=state.game.units.find(a=>a.owner)
 const bot=state.game.units.find(a=>a.rival===me.id)
 Object.assign(me,{level:4,coins:1234,earned:1456})
 delete state.game.paired;delete bot.rival
 for(let i=1;i<5;i++)for(const t of [0,1]){
  state.game.units.push({...bot,id:i+t*5,t,hero:i+t*13})
 }
 state.moves=[{id:me.owner,at:t,type:'move',x:532,y:4000,seq:1}]
 db.prepare('UPDATE arena SET data=? WHERE id=1').run(JSON.stringify(state))
 t+=300
 const current=await send(0,'drive',{wire:2,rules:rulesVersion,seq:2,dx:0,dy:-1})
 const saved=JSON.parse(db.prepare('SELECT data FROM arena WHERE id=1').get().data)
 assert(saved.game.paired&&!saved.moves)
 const restored=current.game.units.find(u=>u.owner)
 assert.deepEqual([restored.level,restored.coins,restored.inputSeq],[4,1234,2])
 assert.equal(current.game.units.filter(a=>a.kind==='hero').length,2)
 assert(current.game.units.some(a=>a.rival===me.id&&a.lane===0))
 await send(0,'logout')
}
for(let i=0;i<10;i++){
 await send(i,'login',{name:'Guest'+i})
 await send(i,'join',{t:i%2,hero:(i%2?13:0)+Math.floor(i/2)})
}
const full=await send(0,'sync')
const compact=await send(0,'sync',{knownRev:full.rev})
assert.deepEqual(compact,{rev:full.rev,unchanged:true})
assert.equal(full.players.filter(p=>p.t===1).length,5)
assert.equal(full.players.filter(p=>p.t===0).length,5)
const peer=await send(1,'drive',{dx:1,dy:0,seq:1})
const oldX=peer.game.units.find(u=>u.owner===peer.me).x
t+=100
const updates=await Promise.all(ids.map((_,i)=>send(i,'sync',{knownRev:full.rev})))
for(const update of updates){
 assert(update.rev>full.rev)
 assert.equal(update.game.tick,1)
 assert(update.game.units.find(u=>u.owner===peer.me).x>oldX)
}
const legacy=await send(0,'sync')
assert.deepEqual(legacy.game,updates[0].game)
console.log('5v5 room HTTP test passed. Repeated response bytes',Buffer.byteLength(JSON.stringify(full)),'to',Buffer.byteLength(JSON.stringify(compact)))
// Drive and release on real room replies with duplicate and re-ordered input.
const hero=s=>s.game.units.find(u=>u.owner===s.me)
const walk=await send(0,'drive',{dx:1,dy:0,seq:3})
const position=playerMotion(hero(walk))
let current=walk,network={command:{type:'drive',seq:3,at:0},timing:roomTiming(null,walk.game,0,.18)}
for(let frame=1;frame<=96;frame++){
 const now=frame/60
 if(frame%15===0){
  t+=250
  network.command={type:'drive',seq:3+frame,at:now}
  current=await send(0,'drive',{dx:1,dy:0,seq:network.command.seq})
  network.timing=roomTiming(network.timing,current.game,now,.18)
 }
 const before=position.x
 stepPlayer(position,hero(current),current.game,network,now,1/60,1,0)
 assert(position.x>before)
}
network.command={type:'hold',seq:100,at:1.6}
const last=position.x
stepPlayer(position,hero(current),current.game,network,1.62,1/60)
assert.equal(position.x,last)
t+=100
await send(0,'hold',{seq:100})
const stale=await send(0,'drive',{dx:1,dy:0,seq:99})
assert.equal(hero(stale).inputSeq,100)
assert(!hero(stale).drive)
network.timing=roomTiming(network.timing,stale.game,1.7,.18)
for(let i=1;i<=32;i++)stepPlayer(position,hero(stale),stale.game,network,1.7+i/60,1/60)
assert.equal(position.x,hero(stale).x)
// Compare deltas with full authoritative snapshots during concurrent steering,
// checkpoint rollover, mixed legacy traffic, casts and stale responses.
const sizes=v=>Buffer.byteLength(JSON.stringify(v))
const packet=(base,extra={})=>({wire:2,rules:rulesVersion,knownRev:base.rev,knownTime:base.now,...extra})
const normalize=v=>JSON.parse(JSON.stringify(v))
let base=await send(0,'sync',{wire:2})
const who=base.me
assert(newer({},base))
const fresh=await send(0,'sync',packet(base))
assert.equal(fresh.moves.length,0)
assert.equal(unpackRoom(base,fresh).game,base.game)
assert((await send(0,'sync',packet(base,{rules:19}))).game)
assert.equal(unpackRoom({...base,rev:0},fresh),null)
let input=105,total=0,fullBytes=0,small=0,compared=0,peakDB=0
const control=async (i,type,extra)=>send(i,type,packet(base,{seq:++input,...extra}))
for(let step=1;step<=96;step++){
 t+=[100,125,190,145,160][step%5]
 if(step%9===1){
  // A forged player ID and clock must never change the sender or time.
  const msg=await control(0,'drive',{dx:1,dy:0,id:ids[2],at:7})
  if(msg.moves){
   assert.equal(msg.moves.at(-1).id,who)
   assert.equal(msg.moves.at(-1).at,t)
  }
 }
 if(step%11===0){
  const m=await send(0,'cast',{wire:2,i:0,x:900,y:510},true)
  assert(m.game&&!m.moves)
 }
 if(step%3===0){
  const before=queries
  const results=await Promise.all(ids.map((_,i)=>control(i,'drive',{dx:i%2?-1:1,dy:Math.sin(step+i)})))
  peakDB=Math.max(peakDB,queries-before)
  assert.equal(new Set(results.map(r=>r.rev)).size,10)
  assert(!newer(results.at(-1),results[0]))
 }
 if(step%7===0)await control(0,'hold')
 if(step%13===0)await control(1,'move',{x:900,y:220})
 if(step%17===0)await send(9,'sync')
 const msg=await send(0,'sync',packet(base))
 const next=unpackRoom(base,msg)
 const authority=await send(0,'sync',{wire:2})
 assert(next)
 assert.equal(next.me,who)
 assert.equal(next.grant,authority.grant)
 assert.deepEqual(normalize(next.game),authority.game)
 assert(!ids.some(k=>JSON.stringify(msg).includes(k)))
 if(msg.moves)small++
 total+=sizes(msg);fullBytes+=sizes(authority);compared++
 base=next
}
assert(small>=50)
assert(peakDB<=24)
assert(total<fullBytes*.55)
console.log('Concurrent replay', {compared,small,total,fullBytes,peakDB})
const pending=[{type:'drive',at:2,dx:0,dy:-1,seq:input+1},{type:'hold',at:2.13,seq:input+2}]
const wire={inputs:pending,seq:input+2}
const snap=await send(0,'sync',{wire:2})
const frozen=structuredClone(snap.game)
const project=createForecast()
snap.link={received:2,timing:roomTiming(null,snap.game,2,.32),get inputs(){return wire.inputs}}
let projected=project(snap,2.5)
assert.equal(projected.own.inputSeq,input+2)
assert.equal(projected.own.drive,null)
assert.deepEqual(snap.game,frozen)
assert.equal(project(snap,4).stale,true)
const ack=await send(0,'drive',{wire:2,seq:input+1,dx:0,dy:-1})
acknowledge(wire,ack)
assert.deepEqual(wire.inputs,[pending[1]])
const stopped=await send(0,'hold',{wire:2,seq:input+2})
acknowledge(wire,stopped)
assert.equal(wire.inputs.length,0)
const earlier=await send(0,'drive',{wire:2,seq:input+1,dx:1,dy:0})
assert(!hero(earlier).drive)
t+=200
const normal=await send(0,'sync',{wire:2})
const parallelStart=queries
const replies=await Promise.all(ids.map((_,i)=>send(i,'sync',packet(normal))))
assert.equal(queries-parallelStart,10)
assert(replies.every(s=>s.rev===normal.rev))
console.log('10 simultaneous routine syncs:',queries-parallelStart,'queries, no writes')
t+=46000
const gone=await send(0,'sync',{wire:2},true)
assert(!gone.me&&!gone.game)
db.close()

// Replay delayed, irregular 10 Hz snapshots against the old and new local
// motion rules. These counts are stalled movement frames, not GPU FPS.
function replay(fps,type){
 const dt=1/fps
 const owner={x:200,y:500,speed:145,hp:900,range:72,stun:0,casting:0}
 const g={tick:0,units:[owner]},p=playerMotion(owner)
 let oldX=owner.x,stalled=0,oldStalled=0,largest=0,packet=0,next=.18
 let cursor=null,remoteStalls=0,track=[],peer={x:200}
 const link={command:{type,at:0,seq:1,dx:1,dy:0,x:1400,y:500},timing:roomTiming(null,g,0,.17)}
 recordPosition(track,0,owner,true)
 for(let i=1;i<=fps*6;i++){
  const time=i*dt
  if(time>=next){
   const rtt=[.18,.16,.2,.18][packet%4]
   g.tick=Math.floor((time-.5*rtt)*10+1e-6)
   if(type==='drive')owner.drive={x:1,y:0,end:g.tick+6}
   else owner.dest={x:1400,y:500}
   owner.inputSeq=1
   owner.x=200+g.tick*.1*owner.speed
   link.timing=roomTiming(link.timing,g,time,rtt)
   recordPosition(track,g.tick,owner,false)
   next+=[.25,.17,.29,.2][packet++%4]
  }
  const before=p.x,previous=oldX,last=peer.x,step=owner.speed*dt
  stepPlayer(p,owner,g,link,time,dt,type==='drive'?1:0,0)
  const limit=owner.speed*.1
  oldX+=step
  if(Math.abs(oldX-owner.x)>limit)oldX=owner.x+Math.sign(oldX-owner.x)*limit
  if(p.x-before<step*.05)stalled++
  if(oldX-previous<step*.05)oldStalled++
  largest=Math.max(largest,(p.x-before)/step)
  cursor=playbackTime(cursor,link.timing,time,dt)
  samplePosition(track,cursor,peer)
  if(time>.6&&peer.x-last<.05*step)remoteStalls++
 }
 assert(Math.abs(p.x-(200+6*145))<12)
 assert.equal(stalled,0)
 assert(largest<1.27)
 assert.equal(remoteStalls,0)
 if(type==='drive'){
  assert(oldStalled>fps*.5)
  console.log('6s held stick at',fps,'Hz, stationary samples before / after:',oldStalled,stalled,'of',6*fps)
 }
}
for(const rate of [30,60,90,120])for(const type of ['drive','move'])replay(rate,type)

// Local command beats old acknowledgements, never the server's stun, cast
// lock or final position. Walk into a structure and check a short tap too.
{
 const u={x:200,y:500,hp:950,speed:145,range:75,inputSeq:4,drive:{x:1,y:0,end:15}}
 const g={tick:10,units:[u]},step=1/60
 const link={command:{type:'drive',at:0,seq:5},timing:roomTiming(null,g,0,.2)}
 let p=playerMotion(u),now=0
 const run=(n,x=0,y=0)=>{while(n-->0)stepPlayer(p,u,g,link,now+=step,step,x,y)}
 run(6,1)
 const ahead=p.x
 run(4,0,-1)
 assert.equal(p.x,ahead)
 assert(p.y<500)
 link.command={type:'hold',at:now,seq:6}
 const stop=[p.x,p.y]
 run(12)
 assert.deepEqual([p.x,p.y],stop)
 u.drive=null;u.inputSeq=6;u.x=211;u.y=496
 run(24)
 assert.deepEqual([p.x,p.y],[u.x,u.y])
 link.command={type:'move',seq:7,x:215,y:496,at:now}
 link.timing=roomTiming(null,g,now,.25)
 run(8)
 assert.equal(p.x,215)
 u.dest={x:215,y:496};u.inputSeq=7
 run(6)
 assert.equal(p.x,215)
 u.x=215;u.dest=null;link.command={type:'drive',seq:8,at:now}
 for(const prop of ['stun','casting']){
  u[prop]=g.tick+1
  run(6,1)
  assert.equal(p.x,215)
  u[prop]=0
 }
 u.drive={x:1,y:0,end:16};u.inputSeq=8
 link.timing=roomTiming(null,g,now,.15)
 const tower={x:265,y:496,hp:500,speed:0,kind:'tower'}
 g.units.push(tower)
 run(20,1)
 assert.equal(p.x,tower.x-42)
 g.units.pop()
 run(60,1)
 const frozen=p.x
 assert(frozen<=u.x+u.speed*.6)
 const at=link.timing.at
 link.timing=roomTiming(link.timing,g,now,.2)
 assert.equal(link.timing.at,at)
 run(12,1)
 assert.equal(p.x,frozen)
 u.x=5428;u.y=5427;g.tick=12;u.fast=true
 link.timing=roomTiming(link.timing,g,now,.2)
 p=playerMotion(u)
 run(12,Math.SQRT1_2,Math.SQRT1_2)
 assert.deepEqual([p.x,p.y],[5430,5430])
 u.hp=0;u.x=800;u.y=500
 p=playerMotion(u)
 run(10,1)
 assert.equal(p.x,800)
 const history=[]
 recordPosition(history,1,u,true)
 recordPosition(history,1,u,false)
 assert.equal(history.length,1)
 recordPosition(history,2,{x:1400,y:100},true)
 assert.deepEqual(samplePosition(history,.12,{}),{x:1400,y:100})
}
// Compare the shipping prediction path with the v14 cutoff on a lossy link.
// Identical input, 30/60Hz frames and snapshot timestamps on both runs.
for(const fps of [30,60]){
 const predict=createForecast(),dt=1/fps
 const actor={id:0,t:0,owner:'local',kind:'hero',x:240,y:480,hp:950,max:950,range:75,speed:145,
  inputSeq:1,drive:{x:1,y:0,end:120},perk:0,mana:200,capacity:200,coins:500,earned:500}
 const game={tick:10,last:1000,units:[actor],effects:[],score:[0,0],winSide:0}
 const link={command:{type:'drive',at:0,seq:1,dx:1,dy:0},timing:roomTiming(null,game,0,.32),received:0,inputs:[]}
 const s={game,link,now:1000,me:'local'}
 const old=playerMotion(actor),p=playerMotion(actor)
 let oldStalls=0,stalls=0,next=.23,i=0,maxDelta=0
 for(let frame=1;frame<=fps*6;frame++){
  const now=frame*dt
  if(now>=next){
   const tick=Math.floor((now-.16)*10)
   s.game={...game,tick:10+tick,last:1000+tick*100,units:[{...actor,x:240+tick*14.5}]}
   s.now=1000+Math.round((now-.16)*1000)
   link.received=now;link.timing=roomTiming(link.timing,s.game,now,.32)
   next+=[.27,.83,.18,.74,.36,.23,.92][i++%7]
  }
  const before=p.x,prev=old.x
  const a=s.game.units[0]
  stepPlayer(old,a,s.game,link,now,dt,1,0)
  stepPlayer(p,a,s.game,link,now,dt,1,0,predict(s,now))
  if(p.x-before<.05*dt*145)stalls++
  if(old.x-prev<.05*dt*145)oldStalls++
  maxDelta=Math.max(maxDelta,(p.x-before)/(145*dt))
 }
 assert(oldStalls>fps*.25)
 assert.equal(stalls,0)
 assert(maxDelta<1.27)
 console.log('6s with 180–920ms snapshot gaps at',fps,'Hz, stalls v14 / new:',oldStalls,stalls,'of',6*fps)
}

// Constant stick speed under a fluctuating RTT. Count speed error as well
// as full stops. Packet jitter used to modulate walk speed by up to 26%.
for(const fps of [30,60]){
 const predict=createForecast(),dt=1/fps
 const actor={id:0,hero:0,t:0,owner:'local',kind:'hero',x:240,y:480,hp:950,max:950,range:75,speed:145,
  inputSeq:1,drive:{x:1,y:0,end:120},perk:0,mana:200,capacity:200,coins:500,earned:500}
 const game={tick:10,last:1000,units:[actor],effects:[],score:[0,0],winSide:0}
 const link={command:{type:'drive',at:0,seq:1,dx:1,dy:0},timing:roomTiming(null,game,0,.22),received:0,inputs:[]}
 const s={game,link,now:1000,me:'local'},p=playerMotion(actor)
 let next=.3,i=0,total=0,max=0
 for(let frame=1;frame<=fps*7;frame++){
  const now=frame*dt
  if(now>=next){
   const rtt=[.18,.28,.16,.42,.22,.14,.18,.33][i++%8]
   const tick=Math.floor((now-rtt*.5)*10)
   s.game={...game,tick:10+tick,last:1000+tick*100,units:[{...actor,x:240+tick*14.5}]}
   s.now=1000+Math.round((now-rtt*.5)*1000)
   link.received=now;link.timing=roomTiming(link.timing,s.game,now,rtt)
   next+=.06+rtt
  }
  const before=p.x
  stepPlayer(p,s.game.units[0],s.game,link,now,dt,1,0,predict(s,now))
  const error=Math.abs((p.x-before)/(145*dt)-1)
  if(now>1){max=Math.max(max,error);total+=error}
 }
 assert(total/(fps*6)<.025&&max<.08)
 console.log(fps,'Hz variable RTT, mean speed error %', (100*total/(fps*6)).toFixed(2))
}
