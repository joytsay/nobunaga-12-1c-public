import assert from 'node:assert/strict'
import {stickFilter,shouldSteer,nextSync} from '../lib/steering.js'
import {motionReplica,peerMotion} from '../lib/prediction.js'
import {playerMotion,stepPlayer} from '../lib/movement.js'

// A 120 Hz touch stream must not postpone a turn until the finger stops.
let now=0,timer
const turns=[]
const stick=stickFilter((x,y)=>turns.push([now,x,y]),{
 setTimeout(cb,ms){timer={cb,at:now+ms};return timer},
 clearTimeout(id){if(id===timer)timer=null}
})
stick.move(1,0)
now=10;stick.move(0,1)
assert.equal(timer.at,28)
now=18;stick.move(0,1)
assert.deepEqual(turns,[[0,1,0],[18,0,1]])
assert.equal(timer,null)
now=26;stick.move(-1,0)
now=timer.at;timer.cb()
assert.deepEqual(turns.at(-1),[44,-1,0])
stick.move(0,1);stick.cancel()
assert.equal(timer,null)
assert.equal(turns.length,3)
assert(!shouldSteer(.024,-1,true))
assert(shouldSteer(.025,-1,true))
assert(!shouldSteer(.3,1,true))
assert(shouldSteer(.37,1,true))

// At 300 ms round trip a second snapshot can leave before the first reply.
assert.equal(nextSync(1000,1,1,.3),150)
assert.equal(nextSync(1150,1,1,.3),0)
assert(nextSync(1300,1.15,2,.3)>0)
assert.equal(nextSync(1400,1.35,0,.04),50)
assert.equal(nextSync(1000,1,1,1),220)

let slot,epoch,point,closed=false
const samples=[]
const replica=motionReplica({
 frame:()=>true,
 sample(...args){samples.push(args)},
 read:(s,e)=>slot===s&&epoch===e?point:null,
 close(){closed=true}
})
const own={id:0,owner:'a',x:100,y:100,speed:120,hp:500}
const p=playerMotion(own),game={tick:10,units:[own]}
const projection={game,own,phase:0,units:new Map([[0,own]])}
const link={timing:{at:1,rtt:.3},command:{seq:1,type:'drive',at:1}}
const step=(n,x,y)=>{
 const t=1+n/60
 replica.frame(t)
 stepPlayer(p,own,game,link,t,1/60,x,y,projection,replica)
}
step(0,1,0)
assert.equal(p.x,102) // no delay waiting for the first simulated tick
;[slot,epoch]=samples[0]
point={x:102.25,y:100}
step(1,1,0)
assert.equal(p.x,104.25)
assert.equal(samples.length,1)
step(2,0,1)
assert.notEqual(samples.at(-1)[1],epoch)
assert.equal(p.x,104.25)
assert.equal(p.y,102)
link.command={seq:2,type:'hold',at:1.05}
step(3,0,0)
assert(!p.moving)
assert.equal(p.y,102)
assert.equal(samples.length,2)
projection.stale=true
step(4,1,0)
assert(!p.moving)
assert.equal(peerMotion(replica,p,own,projection),null)
projection.stale=false
assert.equal(peerMotion(replica,p,{...own,owner:null},projection),null)
assert.equal(peerMotion(replica,p,{...own,hp:0},projection),null)
assert.equal(samples.length,2)
const peer={...own,id:9,owner:'b',drive:{end:15,x:1,y:0}}
projection.units.set(9,peer)
const q=playerMotion(peer)
replica.frame(2)
assert.equal(peerMotion(replica,q,peer,projection),null)
;[slot,epoch]=samples.at(-1)
point={x:100,y:100}
replica.frame(2.016)
assert.deepEqual(peerMotion(replica,q,peer,projection),{x:102,y:100})
peer.stun=11
assert.equal(peerMotion(replica,q,peer,projection),null)
assert.equal(own.x,100)
replica.close()
assert(closed)
console.log('Touch turns, high RTT scheduling, prediction, release and stale snapshots OK')
