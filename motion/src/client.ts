import {Session,Simulation,Vec2} from '@purrnet/cheetah'
import {game} from './game/game.js'
import {Pilot} from './pilot.js'

export async function createPilots(canvas:HTMLCanvasElement){
 const sim=await Simulation.load(game,{hosting:'single-player',start:false,canvas})
 const pilots: Pilot[]=[]
 try{ Session.start() }catch(error){sim.close();throw error}
 return {
  frame(){
   sim.frame()
   for(const p of sim.entities(Pilot)) pilots[p.slot]=p
   return pilots.length===10
  },
  sample(slot:number,epoch:number,x:number,y:number,tx:number,ty:number,vx:number,vy:number,own:boolean){
   pilots[slot]?.sample(epoch,new Vec2(x,y),new Vec2(tx,ty),new Vec2(vx,vy),own)
  },
  read(slot:number,epoch:number){
   const p=pilots[slot]
   return p?.epoch===epoch?p.point:undefined
  },
  close(){sim.close()}
 }
}
