import assert from 'node:assert/strict'
import {framePacer} from '../lib/pacing.js'
for(const type of ['CPU','WebGL','desktop']){
 const p=framePacer(type),size=()=>p.ratio(390,648,3)
 const start=size()
 let now=0
 function sample(fps){
  let r
  while(!r)r=p.frame(now+=1000/fps)
  return r
 }
 assert.equal(sample(30).fps,30)
 assert.equal(sample(30).resize,false)
 assert.equal(size(),start)
 assert.equal(sample(19).p95,53)
 if(type!=='desktop')assert(size()<start)
 for(let i=0;i<8;i++)assert.equal(sample(60).fps,60)
 assert.equal(size(),start)
 assert.equal(p.frame(now+=6000),undefined)
 const first=sample(30)
 assert.equal(first.p95,33)
 assert.equal(first.seconds,1)
 assert.equal(first.average,30)
 let result
 for(let i=0;i<15;i++)result=sample(60)
 assert.equal(result.average,60)
 assert.equal(result.seconds,15)
 assert(p.ratio(360,670,1)<=1)
}

import {frameClock} from '../lib/pacing.js'
for(const cpu of [true,false]){
 let now=0,display,timer,ms,active=true,frames=0,backups=0
 const host={
  performance:{now:()=>now},
  requestAnimationFrame(fn){display=fn;return 1},
  cancelAnimationFrame(){display=null},
  setTimeout(fn,wait){timer=fn;ms=now+wait;return 2},
  clearTimeout(){timer=null}
 }
 const tick=t=>{while(timer&&ms<=t){now=ms;const fn=timer;timer=null;fn()}now=t}
 const clock=frameClock((t,real)=>real?frames++:backups++,cpu,()=>active,host)
 clock.start()
 for(let i=1;i<=60;i++){tick(i*16);display()}
 assert.equal(backups,0)
 tick(1500)
 assert.equal(frames,61)
 if(cpu)assert(backups>=10&&backups<17)
 else assert.equal(backups,0)
 active=false;const prev=backups;tick(2100);assert.equal(prev,backups)
 active=true;display();tick(2150);assert.equal(prev,backups)
 clock.stop();assert(!timer&&!display)
}
