// Use intervals between submitted frames. A suspended clock must not look
// like a slow GPU. Keep the interface independent of the world resolution.
export function framePacer(backend){
 const cpu=backend==='CPU',desktop=backend==='desktop'
 const tiers=cpu?[67000,92000,132000,179000,248000]:[166000,245000,345000,480000,650000,885000,1120000]
 let level=cpu?2:3,fast=0,slow=0,last=null,sum=0,intervals=[],history=[]
 function reset(){
  last=null;sum=0;intervals=[];history=[];fast=slow=0
 }
 function ratio(w,h,dpr){
  const cap=desktop?2250000:tiers[level]
  return Math.min(dpr,desktop?2:cpu?1:1.65,Math.sqrt(cap/(w*h)))
 }
 function frame(now){
  if(last===null||now<=last||now-last>1500){reset();last=now;return}
  const delta=now-last;last=now;sum+=delta;intervals.push(delta)
  if(sum<995)return
  const rate=intervals.length*1000/sum
  const p95=intervals.sort((a,b)=>a-b)[Math.ceil(intervals.length*.95)-1]
  history.push({frames:intervals.length,elapsed:sum})
  if(history.length>15)history.shift()
  let total=0,elapsed=0
  for(const entry of history){total+=entry.frames;elapsed+=entry.elapsed}
  const average=Math.round(total*1000/elapsed),seconds=Math.round(elapsed/1000)
  sum=0;intervals=[]
  // Hold a stable 30 Hz lock, including iOS Low Power Mode. Require
  // sustained headroom before increasing load again.
  slow=rate<29.5||p95>43?slow+1:0
  fast=rate>49&&p95<25?fast+1:0
  const prev=level
  if(!desktop){
   if(rate<24||slow>=2)level=Math.max(0,level-1)
   else if(fast>=8)level=Math.min(tiers.length-1,level+1)
  }
  if(prev!==level)fast=slow=0
  return {average,seconds,fps:Math.round(rate),p95:Math.round(p95),resize:prev!==level}
 }
 return {reset,frame,ratio}
}

// Some software compositors deliver very sparse display ticks despite a
// responsive event loop. Keep local controls, animation and CPU canvas
// current between ticks. Only rAF callbacks can feed the FPS meter.
export function frameClock(draw,software,active,host=window){
 let raf=0,timer=0,lastDisplay=0,lastDraw=-Infinity,stopped=false
 function backup(){
  timer=0
  if(stopped||!active())return
  const now=host.performance.now()
  if(now-lastDisplay<100){arm(105-(now-lastDisplay));return}
  if(now-lastDraw>=31){
   lastDraw=now
   draw(now,false)
  }
  if(!stopped)arm(Math.max(4,33-(host.performance.now()-lastDraw)))
 }
 function arm(ms){
  if(software&&!timer&&!stopped&&active())timer=host.setTimeout(backup,ms)
 }
 function display(){
  if(stopped)return
  lastDisplay=host.performance.now()
  const skip=software&&lastDisplay-lastDraw<12
  if(!skip)lastDraw=lastDisplay
  draw(lastDisplay,true,skip)
  if(stopped)return
  arm(105)
  raf=host.requestAnimationFrame(display)
 }
 return {
  start:display,
  stop(){
   stopped=true
   host.cancelAnimationFrame(raf)
   if(timer)host.clearTimeout(timer)
  }
 }
}
