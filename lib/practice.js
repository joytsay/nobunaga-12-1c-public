import {prepareDrill} from './arena.js'
import {makeRules} from '../server/rules.js'

// One in-process player. Use the same deterministic tick and command parser as
// the room host, copying only the final public snapshot handed to React.
// veteran: both sides begin at level 25 with their skills learned.
export function training(hero,t=0,easy=true,round=0,veteran=false){
 const rules=makeRules({local:{hero,t}})
 let now=0,remain=0
 const ctx={players:['local'],connected:['local'],now:()=>now}
 const world=rules.setup(ctx),actions=[]
 if(easy||round>0||veteran)prepareDrill(world.game,easy,round,veteran)
 function read(){
  const s=structuredClone(rules.playerView(world,ctx,'local'))
  s.players[0].name='主將'
  return s
 }
 return {
  read,
  send(type,extra={}){
   if(!world.game.winSide)actions.push({playerId:'local',action:rules.action({type,...extra})})
  },
  step(elapsed,rate=1){
   if(world.game.winSide||elapsed<=0||!rate)return
   remain+=Math.min(elapsed,300)*rate
   if(remain<rules.tickMs)return
   let message
   while(remain>=rules.tickMs&&!world.game.winSide){
    remain-=rules.tickMs;now+=rules.tickMs
    rules.tick(world,ctx,{},rules.tickMs/1000,actions)
    actions.length=0
    message=world.notices[0]?.error||message
   }
   return {...read(),error:message}
  }
 }
}
