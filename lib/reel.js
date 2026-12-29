// Local, read-only combat demonstrations. The arena creates the events and
// advances their timers; no test commands or balances enter a live room.
import {training} from './practice.js'
import {order,advance} from './arena.js'
import {heroes} from './heroes.js'

// [ability, clip length, key moment], in milliseconds. Long multi-hit casts
// are excerpted here. They still play in full in ordinary practice and PvP.
export const highlights=[
 ['qc01T',3800,795],['qc01E',2650,892],['qg05T',2700,1450],
 ['qg01T',4300,1810],['qh09T',3900,1160],['qh05T',3450,1650],
 ['qc02T',2630,1135],['qg01E',4200,2750]
].map(([id,length,peak])=>{
 const hero=heroes.find(h=>h.skills.some(s=>s.id===id))
 const index=hero.skills.findIndex(s=>s.id===id)
 return {id,length,peak,hero:hero.face,index,skill:hero.skills[index]}
})

function setStage(clip){
 const info=training(clip.hero).read(),g=info.game
 const lead=g.units.find(v=>v.owner===info.me)
 const foe=g.units.find(v=>v.kind==='hero'&&v!==lead)
 const near=clip.id==='qc01T'||clip.id==='qh09T'
 Object.assign(lead,{x:723,y:538,mana:900,capacity:900,level:12,ranks:[1,1,1,1],points:0,next:2000,focus:foe.id})
 Object.assign(foe,{x:lead.x+(near?53:104),y:lead.y-(near?27:69),owner:'opponent',hp:4200,max:4200,next:2000,focus:lead.id})
 info.players[0].name=heroes[lead.hero].name
 info.players.push({id:foe.owner,name:heroes[foe.hero].name})
 // Move the other end of the duel just inside the hit area, then let the
 // normal simulation drive positioning, knockback, damage and casting.
 g.tick=1120;g.last=0
 return {info,lead,foe,game:g,players:info.players}
}
export function createReel(onChange){
 let last,elapsed=0,clock=100,index=0,world=setStage(highlights[0]),frozen=false
 const reel={
  preload:highlights.map(x=>x.hero),info:world.info,reset:false,
  select(i,hold=false){
   index=(i+highlights.length)%highlights.length
   elapsed=0;world=setStage(highlights[index])
   frozen=hold;reel.reset=true;reel.still=false;reel.info=world.info
   onChange(index,hold)
  },
  frame(ms){
   const clip=highlights[index]
   let delta=last==null?0:Math.min(66,Math.max(0,ms-last))
   last=ms
   if(frozen)delta=Math.min(delta,clip.peak-elapsed)
   const previous=elapsed
   elapsed+=delta;clock+=delta/1000
   reel.still=frozen&&elapsed>=clip.peak
   if(elapsed>=clip.length){reel.select(index+1);return clock}
   if(Math.floor(previous/100)!==Math.floor(elapsed/100)){
    advance(world,elapsed)
    if(previous<500&&elapsed>=500){
     const {game,lead,foe}=world
     order(game,lead,{type:'cast',i:clip.index,x:foe.x,y:foe.y,target:foe.id})
    }
    reel.info={...world.info,game:structuredClone(world.game)}
   }
   return clock
  }
 }
 return reel
}
