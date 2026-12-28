import {Events, Match, Simulated, Vec2, command, on, simulate, type Sender, type i32} from '@purrnet/cheetah'

// This page runs one motion replica with up to ten seats. Only the arena
// server can advance combat. Commands here never go back into the room.
export class Pilot extends Simulated {
 slot:i32=0
 epoch:i32=0
 point=Vec2.zero
 goal=Vec2.zero
 velocity=Vec2.zero
 ttl=0
 own=false

 @on(Events.Started) static create(){
  for(let i:i32=0;i<10;i++) Pilot.spawn({slot:i})
 }

 @command sample(epoch:i32, origin:Vec2, goal:Vec2, velocity:Vec2, own:boolean, sender?:Sender){
  if(this.epoch!==epoch){
   this.point=origin
   this.epoch=epoch
  }
  this.goal=goal
  this.velocity=velocity
  this.own=own
  this.ttl=0.2
 }

 @simulate step(){
  if(this.ttl<=0)return
  const dt=Match.deltaTime
  this.ttl-=dt
  const step=this.velocity.scale(dt)
  this.goal=this.goal.add(step)
  this.point=this.point.add(step)
  const error=this.goal.sub(this.point)
  const distance=error.length()
  const speed=this.velocity.length()
  // A peer can catch up to a delayed turn quickly. Keep the camera owner's
  // pace stable through jitter, with a small dead zone on straight runs.
  const tolerance=this.own?speed*0.018:0
  if(distance>tolerance){
   const correction=(distance-tolerance)*(this.own?4:14)*dt
   const maxStep=(this.own?speed*0.26:420)*dt
   this.point=this.point.add(error.scale(Math.min(maxStep,correction)/distance))
  }
 }
}
