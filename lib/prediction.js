import {edge,far} from './atlas.js'
// Three.js draws the arena's own rigs. Cheetah only sees seat numbers,
// 2D positions and velocities; no credentials, room identifiers or attacks.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export function motionReplica(runtime){
 const tracks=new Map()
 let epoch=0,frame=0,last=-1
 return {
  frame(now){
   if(now-last>.22||now<last)tracks.clear()
   last=now;frame++
   return runtime.frame()
  },
  // A fresh movement object means a teleport, death, roster swap or reset.
  // Never interpolate from an older occupation of the same seat.
  follow(slot,p,unit,tick,phase,dx,dy,speed,own,align=true){
   const vx=dx*speed,vy=dy*speed
   let t=tracks.get(slot)
   const restart=!t||t.p!==p||t.frame<frame-1||tick<t.tick||
     (own&&(t.dx*dx+t.dy*dy<.98||t.speed!==speed))
   if(restart){
    t={p,epoch:++epoch}
    tracks.set(slot,t)
   }
   t.frame=frame
   if(restart||tick!==t.tick||t.unit!==unit||Math.abs(t.dx-dx)+Math.abs(t.dy-dy)>.015||t.align!==align){
    // Lead by the fractional arena step. Unacknowledged turns start at
    // the actually displayed position, never the previous heading's end.
    const x=align?unit.x+phase*vx:p.x,y=align?unit.y+phase*vy:p.y
    runtime.sample(slot,t.epoch,p.x,p.y,x,y,vx,vy,own)
    Object.assign(t,{tick,unit,dx,dy,speed,align})
   }
   const value=runtime.read(slot,t.epoch)
   if(!value||!Number.isFinite(value.x+value.y))return null
   // Cheetah presents an interpolated tick. Display lead is bounded and
   // is never used for a hit test or included in a room command.
   return {x:clamp(value.x+vx/60,edge,far),y:clamp(value.y+vy/60,edge,far)}
  },
  close(){tracks.clear();runtime.close()}
 }
}

// Loading never holds the first playable frame. Keep the JS forecast on
// browsers without WebAssembly or when an older page is still cached.
export function loadMotion(canvas,signal){
 let active=null,ready=false
 function close(error){
  const previous=active
  active=null;ready=false
  previous?.close()
  if(error)console.warn('Cheetah 移動預測無法使用，繼續使用內建預測',error)
 }
 signal.addEventListener('abort',()=>close(),{once:true})
 const params=new URLSearchParams(location.search)
 if(typeof WebAssembly!=='undefined'&&!params.has('join')&&!params.has('host')){
  // This is a precompiled public module, not part of Vinext's import graph.
  const url=new URL('/motion/pilot.js?v=32',location.origin).href
  import(/* @vite-ignore */ url).then(async({createPilots})=>{
   if(signal.aborted)return
   const driver=await createPilots(canvas)
   if(signal.aborted){driver.close();return}
   const replica=motionReplica(driver)
   active={
    frame:replica.frame,close:replica.close,
    follow(...args){
     if(!active)return null
     try{return replica.follow(...args)}
     catch(error){close(error);return null}
    }
   }
  }).catch(close)
 }
 return {
  get ready(){return ready},
  frame(time){
   if(!active)return null
   try{ready=active.frame(time);return ready?active:null}
   catch(error){close(error);return null}
  }
 }
}

// A released stick has no velocity even if the last direction is still
// recorded in the snapshot. Leave AI, melee, stuns and jumps on the arena track.
export function peerMotion(replica,p,u,forecast){
 if(!replica||!u.owner||!u.hp||forecast.stale||forecast.game.winSide)return null
 const tick=forecast.game.tick,unit=forecast.units.get(u.id)
 if(!unit?.hp||unit.owner!==u.owner||unit.stun>tick||unit.casting>tick||unit.focus!=null)return null
 const speed=unit.speed*(unit.fast?1.5:1)
 let dx=0,dy=0
 if(unit.drive?.end>tick){
  dx=unit.drive.x;dy=unit.drive.y
 }else if(unit.dest){
  const x=unit.dest.x-unit.x,y=unit.dest.y-unit.y
  const d=Math.max(Math.hypot(x,y),.1*speed,.01)
  dx=x/d;dy=y/d
 }
 const pt=replica.follow(u.id,p,unit,tick,forecast.phase,dx,dy,speed,false)
 if(!pt||Math.hypot(pt.x-unit.x,pt.y-unit.y)>speed*.45)return null
 return pt
}
