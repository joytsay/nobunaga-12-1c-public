// Keep the lift-off guard for a single stray touch, but do not let a
// continuous stream of pointermove events restart the timer indefinitely.
export function stickFilter(apply,host=globalThis){
 let previous=null,candidate=null,timeout
 function cancel(){
  if(candidate)host.clearTimeout(timeout)
  candidate=null
 }
 function accept(x,y){
  cancel()
  previous=[x,y]
  apply(x,y)
 }
 return {
  move(x,y){
   const [a,b]=previous||[0,0]
   if((x||y)&&(a||b)&&x*a+y*b<.82*Math.hypot(x,y)*Math.hypot(a,b)){
    if(candidate){
     const [u,v]=candidate
     if(x*u+y*v>.9*Math.hypot(x,y)*Math.hypot(u,v))return accept(x,y)
    }else timeout=host.setTimeout(()=>{if(candidate)accept(...candidate)},18)
    candidate=[x,y]
   }else accept(x,y)
  },
  cancel(){cancel();previous=null}
 }
}

// Steering publishes at most one new heading per slice. Keeping the
// predicted direction current does not require sending on every frame.
export function shouldSteer(elapsed,dot,online){
 if(elapsed>(online?.36:.165))return true
 if(dot<.6)return elapsed>=.025
 return elapsed>=(online?.06:.045)&&dot<.98
}

// Drive replies also deliver a room snapshot. Permit a second read when
// the first is slow, without building a queue or blocking a stop command.
export function nextSync(now,lastSend,inFlight,rtt){
 const cadence=Math.min(220,Math.max(100,Math.round(rtt*500)))
 if(inFlight>=2)return 40
 const due=lastSend*1000+cadence-now
 return due<=0?0:Math.max(8,Math.ceil(due))
}
