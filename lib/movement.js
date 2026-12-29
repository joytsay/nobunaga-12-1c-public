import {edge,far} from './atlas.js'
// Visual movement only, in arena units and monotonic seconds. Never advance
// combat, send predicted positions or modify a server snapshot.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const speed=u=>u.speed*(u.fast?1.5:1)
const blocked=(u,g)=>!u.hp||g.winSide||u.stun>g.tick||u.casting>g.tick

// Only an advancing simulation tick renews the prediction budget. A stream
// of acknowledgements for the same tick must not keep a lost session moving.
export function roomTiming(previous,g,received,rtt){
 const fresh=!previous||g.tick<previous.tick||(g.tick>previous.tick&&received-previous.at>1)
 const advanced=fresh||g.tick>previous.tick
 return {
  tick:g.tick, at:advanced?received:previous.at,
  rtt:fresh?rtt:previous.rtt+.25*(rtt-previous.rtt),
  interval:fresh ? .1 : advanced ? previous.interval+.25*(received-previous.at-previous.interval) : previous.interval
 }
}

export function playerMotion(u){
 return {x:u.x,y:u.y,dx:0,dy:0,moving:false}
}

export function stepPlayer(p,u,g,link,time,dt,stickX=0,stickY=0,forecast,replica){
 const {timing,command}=link
 const age=Math.max(0,time-timing.at),v=speed(u)
 const limit=forecast?1.2:.6
 if(forecast?.stale){p.moving=false;return p}
 const pending=command&&command.seq>(u.inputSeq||0)&&time-command.at<limit+.05
 const intent=pending?command:null
 const held=command?.type==='drive'&&(pending||u.drive?.end>=g.tick)
 const stopped=blocked(u,g)||intent?.type==='hold'
 let dx=0,dy=0,remaining=Infinity
 if(!stopped&&held&&(stickX||stickY)){
  dx=stickX;dy=stickY
 }else if(!stopped){
  const focus=intent?intent.target:u.focus
  const goal=focus!=null?g.units.find(a=>a.id===focus&&a.hp):intent||u.dest
  if(goal&&Number.isFinite(goal.x)&&Number.isFinite(goal.y)){
   const x=clamp(goal.x,edge,far)-p.x,y=clamp(goal.y,edge,far)-p.y
   const d=Math.hypot(x,y)
   remaining=Math.max(0,d-(focus!=null?u.range:0))
   if(d&&remaining){dx=x/d;dy=y/d}
  }
 }
 // Stay at a reached destination while waiting for the last travel tick.
 // Pulling back toward the stale start point produces an idle/walk flicker.
 const arrived=remaining===0&&age<limit&&Math.hypot(p.x-u.x,p.y-u.y)<v*.5
 const move=!!(dx||dy)
 const x=p.x,y=p.y
 // Show a new heading immediately. Between turns the 60 Hz replica
 // integrates motion and eases toward the replayed room position. Keep
 // the original arena projection as the fallback and as a safety bound.
 const same=held&&u.drive&&u.drive.x*dx+u.drive.y*dy>.97
 let simulated=false
 if(replica&&move&&age<limit&&forecast?.own?.hp&&!blocked(forecast.own,forecast.game)&&
    (held||remaining>v*.15)){
  const point=replica.follow(u.id,p,forecast.own,forecast.game.tick,forecast.phase,dx,dy,v,true,!pending||same)
  if(point){
   const ax=point.x-x,ay=point.y-y,dist=Math.hypot(ax,ay)
   const forward=ax*dx+ay*dy
   // Never wait for an older tick or step backwards on the first frame
   // of a turn. Bound corrections when a tab or the compositor stalls.
   if(forward>=v*dt*.72&&dist<=v*dt*1.3&&forward<=remaining){
    p.x=point.x;p.y=point.y;simulated=true
   }
  }
 }
 // Stop at the host's input lease if the connection drops.
 // A held input moves every display frame even across uneven packet gaps.
 if(!simulated&&move&&age<limit){
  const travel=Math.min(remaining,v*dt)
  p.x+=dx*travel;p.y+=dy*travel
 }
 // Don't pull back against an unacknowledged turn or release. Same-heading
 // keepalives can safely reconcile against the previous acknowledged input.
 if(!simulated&&!arrived&&(!pending||same||blocked(u,g))&&(!move||age<limit)){
  // Forecast positions already include flight time, fixed simulation steps,
  // previous turns and collisions. Only add the fractional part of a step.
  const target=forecast?.own?.hp&&move?forecast.own:u
  const lead=move?(forecast?forecast.phase:Math.min(.55,age+timing.rtt*.5+.045))*v:0
  let tx=target.x+lead*dx,ty=target.y+lead*dy
  if(move&&Number.isFinite(remaining)){
   const ahead=(tx-x)*dx+(ty-y)*dy
   if(ahead>remaining){tx-=(ahead-remaining)*dx;ty-=(ahead-remaining)*dy}
  }
  const ex=tx-p.x,ey=ty-p.y,e=Math.hypot(ex,ey)
  // Ignore a few milliseconds of clock noise only on a straight drive.
  // Reconcile lateral drift, releases, turns and collisions without delay.
  const cruising=forecast&&same&&move&&forecast.own?.drive?.end>=forecast.game.tick&&
    !blocked(forecast.own,forecast.game)&&Math.abs(ex*dy-ey*dx)<1
  const correction=cruising?Math.max(0,e-v*.018)/(e||1):1
  const k=move?Math.min((1-Math.exp(-4*dt))*correction,.26*v*dt/(e||1)):1-Math.exp(-15*dt)
  p.x+=ex*k;p.y+=ey*k
  if(!move&&e<.2){p.x=u.x;p.y=u.y}
 }
 const ex=p.x-u.x,ey=p.y-u.y,offset=Math.hypot(ex,ey)
 if(offset>limit*v){
  const f=limit*v/offset
  p.x=u.x+ex*f;p.y=u.y+ey*f
 }
 // Project onto the same keep and tower radii as the arena. Server
 // snapshots still decide sliding around obstacles and unit separation.
 if(move){
  for(const o of g.units){
   if(o.speed||!o.hp)continue
   const radius=o.kind==='base'?69:42,ox=p.x-o.x,oy=p.y-o.y
   if(ox*ox+oy*oy>=radius*radius)continue
   const angle=Math.atan2(oy,ox)
   p.x=o.x+radius*Math.cos(angle);p.y=o.y+radius*Math.sin(angle)
  }
 }
 p.x=clamp(p.x,edge,far);p.y=clamp(p.y,edge,far)
 p.dx=dx;p.dy=dy
 p.moving=move&&Math.hypot(p.x-x,p.y-y)>.05*dt*v
 return p
}

// Other units follow a small timeline of distinct server ticks. Absorb
// jitter by adjusting playback rate, without restarting a tween per POST.
export function playbackTime(cursor,timing,now,dt){
 const latest=timing.tick*.1
 const target=latest+Math.max(0,now-timing.at)-clamp(timing.interval*1.12,.115,.3)
 if(cursor==null||cursor>latest+.121||target-cursor>.65)return Math.min(latest,target)
 return Math.min(latest+.12,cursor+dt*clamp(1+(target-cursor)*2,.78,1.22))
}

export function recordPosition(track,tick,u,reset){
 if(reset)track.length=0
 while(track.length&&track.at(-1).at>tick*.1)track.pop()
 const point={at:tick*.1,x:u.x,y:u.y}
 if(track.at(-1)?.at===point.at)track[track.length-1]=point
 else track.push(point)
 if(track.length>7)track.shift()
}

export function samplePosition(track,time,out){
 let i=track.length-1
 while(i>1&&track[i-1].at>time)i--
 const a=track[Math.max(0,i-1)],b=track[i]
 const t=i?clamp((time-a.at)/(b.at-a.at),0,1+.12/(b.at-a.at)):0
 out.x=clamp(a.x+(b.x-a.x)*t,edge,far)
 out.y=clamp(a.y+(b.y-a.y)*t,edge,far)
 return out
}
