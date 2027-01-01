import {advance,steer,order,view,gold} from './arena.js'

// A short journal between checkpoints. Only the server stamps the command
// time and resolves the owner. There are no session keys in a wire event.
export const driveTicks=12
export const rulesVersion=30
export function movement(c){
 if(!Number.isSafeInteger(c.seq)||c.seq<=0)return
 const {type,seq}=c
 if(type==='hold')return {type,seq}
 if(type==='drive'&&Number.isFinite(c.dx)&&Number.isFinite(c.dy))return {type,seq,dx:c.dx,dy:c.dy}
 if(type==='move'&&Number.isFinite(c.x)&&Number.isFinite(c.y))
  return {type,seq,x:c.x,y:c.y,target:Number.isSafeInteger(c.target)?c.target:null,...(c.hunt===true?{hunt:true}:{})}
}

export function command(c){
 const {type,i,x,y,target}=c
 if(type==='squad'){
  const ids=Array.isArray(c.ids)?c.ids.filter(Number.isSafeInteger).slice(0,12):undefined
  return {type,x,y,target,ids,follow:c.follow===true}
 }
 if(type==='arrange')return Number.isInteger(i)&&Number.isInteger(c.to)?{type,i,to:c.to}:undefined
 if(!['cast','use','buy','sell','learn'].includes(type)||!Number.isInteger(i))return
 return {type,i,x,y,target}
}

export function applyMoves(game,moves,now,result){
 // Expiry and roster changes are checkpointed by the host separately.
 const copy={players:[],game}
 for(const event of moves){
  advance(copy,event.at)
  if(!game||game.winSide)break
  const u=game.units.find(a=>a.owner===event.id)
  if(!u)continue
  if(['drive','move','hold'].includes(event.type))steer(game,u,event,driveTicks)
  else{
   const error=order(game,u,event)
   result?.(event,error)
  }
 }
 advance(copy,now)
}

// Every delta names the exact base that the request supplied. Parallel
// requests can finish in either order, without patching the wrong world.
export function roomReply(s,c,rev,now,events,error){
 const seat=s.players.find(p=>p.key===c.key)
 const offset=Number.isSafeInteger(c.knownRev)?c.knownRev-(rev-events.length):-1
 if(c.wire===2&&c.rules===rulesVersion&&seat?.slot!=null&&s.game&&!error&&Number.isSafeInteger(c.knownRev)
   &&offset>=0&&offset<=events.length&&Number.isSafeInteger(c.knownTime)
   &&c.knownTime<=now&&now-c.knownTime<2000
   &&events.slice(offset).every(e=>e.at>=c.knownTime)){
  return {rev,now,base:c.knownRev,tick:s.game.tick,moves:events.slice(offset)}
 }
 const out={...view(s,c.key),rev,error}
 if(c.wire===2)out.now=now
 return out
}
export function unpackRoom(base,msg){
 if(!msg.moves)return msg
 if(!base?.game||msg.base!==base.rev||msg.now<base.now)return null
 // Acknowledgements within the same tick need no allocation or replay.
 if(!msg.moves.length&&msg.tick===base.game.tick&&msg.now<base.game.last+100)
  return {...base,rev:msg.rev,now:msg.now,work:msg.work,error:undefined}
 const game=structuredClone(base.game)
 applyMoves(game,msg.moves,msg.now)
 if(game.tick!==msg.tick)return null
 return {...base,game,grant:gold(game),rev:msg.rev,now:msg.now,work:msg.work,error:undefined}
}

// A response is tied to the immutable request base, not whatever arrived
// since the request was sent. Keep predicted worlds out of the network cache.
export function newer(base,msg){
 return !base||base.rev==null||msg.rev>base.rev||(msg.rev===base.rev&&(msg.now??0)>=(base.now??0))
}
export function acknowledge(wire,s){
 const own=s.game?.units.find(a=>a.owner===s.me)
 const seq=own?.inputSeq||0
 wire.seq=Math.max(wire.seq,seq)
 wire.inputs=own?.hp&&!s.game.winSide?wire.inputs.filter(c=>c.seq>seq):[]
}

// Advance the exact same 100 ms simulation as the host in a throwaway copy.
// Input times are translated to the estimated server receive clock. Rebuild
// on authority changes, otherwise reuse the copy between simulation ticks.
// Confirmed state alone supplies combat results, effects, gold and the HUD.
export function createForecast(){
 let source,copy,latched,until,inputs,estimated,previous,offset
 const out={game:null,own:null,phase:0,stale:false,units:new Map()}
 return function project(s,now){
  const {game,link,me}=s
  const elapsed=Math.max(0,now-link.received)*1000
  const latest=link.inputs.at(-1)
  const flight=Math.min(480,link.timing.rtt*500)
  // Keep a continuous server clock across variable packet delivery times.
  // Filter the offset once per reply, then slew at most 5% per frame.
  const sample=s.now-link.received*1000+flight
  const gap=(now-previous)*1000
  const reset=offset==null||gap<0||gap>500||Math.abs(sample-offset)>350
  if(reset)offset=sample
  else if(game!==source)offset+=(sample-offset)*.16
  const expected=until+gap
  const error=offset+now*1000-expected
  let target=reset?s.now+elapsed+flight:expected+Math.max(-gap*.05,Math.min(gap*.05,error))
  target=Math.max(game.last,Math.min(s.now+1200,target))
  previous=now
  const rebuild=source!==game||latched!==latest||target<until
  if(rebuild){
   source=game;latched=latest
   copy=structuredClone(game)
   inputs=link.inputs.map(c=>({...c,id:me,at:s.now+Math.max(0,(c.at-link.received)*1000+flight*2)}))
   estimated=copy.units.find(a=>a.owner===me)
  }
  until=target
  const tick=copy.tick
  if(inputs[0]?.at<=until||copy.last+100<=until){
   let count=0
   while(count<inputs.length&&inputs[count].at<=until)count++
   applyMoves(copy,inputs.splice(0,count),until)
  }
  if(rebuild||copy.tick!==tick){
   out.units.clear()
   for(const u of copy.units)out.units.set(u.id,u)
  }
  out.stale=elapsed>=1200
  out.game=copy;out.own=estimated
  out.phase=Math.min(.1,Math.max(0,(until-copy.last)*.001))
  return out
 }
}
