import {offerPlaytestSnapshot} from '../src/ohmygame/playtest.js'
import {heroes,items,itemTimer} from './heroes.js'

// A narrow read-only surface. Never return the polling key, browser storage,
// user names, private player IDs, or references into the live simulation.
export function snapshot({info,scene,overlay='',hero=0,rate=1,paused=false,camera,controls}){
 const g=info?.game
 const seat=info?.players?.find(p=>p.id===info.me)
 const out={version:1,scene,overlay,hero:heroes[hero]?.name,online:info?.players?.length??info?.count??0}
 if(!g||seat?.slot==null||!['online','practice'].includes(scene))return out
 const u=g.units.find(a=>a.id===seat.slot)
 if(!u)return out
 const unit=a=>({slot:a.id,t:a.t,hero:heroes[a.hero]?.name,hp:a.hp,max:a.max,x:Math.round(a.x),y:Math.round(a.y),ai:!a.owner})
 return {...out,hero:heroes[u.hero].name,camera,controls,paused,rate,
  tick:g.tick,score:[...g.score],winner:g.winSide?g.winSide-1:null,
  self:{...unit(u),mana:u.mana,capacity:u.capacity,level:u.level,xp:u.xp,points:u.points,ranks:[...u.ranks],coins:u.coins,earned:u.earned,bag:u.bag.map(q=>q&&{item:items[q.i].name,...(q.n!=null?{uses:q.n}:{})}),itemTicks:u.bag.map(q=>q?Math.max(0,(u.itemReady[itemTimer(q.i)]||0)-g.tick):0),focus:u.focus??null,stunned:u.stun>g.tick,
   cooldownTicks:u.cd.map(v=>Math.max(0,v-g.tick)),castMask:info.castMask??0},
  heroes:g.units.filter(a=>a.kind==='hero').map(unit),
  structures:g.units.filter(a=>!a.speed).map(({id,hp,t,kind})=>({id,hp,t,kind})),
  attacks:g.effects.filter(e=>e.motion&&!e.resolved).map(({from,to,land})=>({from,to,land}))}
}
export const tuning={'camera.overhead':18,'camera.follow':6.7,'camera.turn':1,'field.night':1,'field.towers':true,'field.numbers':true,'audio.river':.85}
const bounds={'camera.overhead':[12,26],'camera.follow':[5,11],'camera.turn':[.3,2],'field.night':[0,1],'audio.river':[0,1]}
function apply(id,value){
 if(!Object.hasOwn(tuning,id))return
 if(typeof tuning[id]==='boolean'){
  if(typeof value==='boolean')tuning[id]=value
 }else if(Number.isFinite(value)){
  const [lo,hi]=bounds[id]
  tuning[id]=Math.min(hi,Math.max(lo,value))
 }
}
export function connectStudio(read,scope=globalThis){
 const remove=offerPlaytestSnapshot(()=>snapshot(read()),scope)
 const pending=new Set(),previous=scope.__OHMYGAME_TUNING__
 const adapter={set(id,value){pending.add(id);apply(id,value)}}
 scope.__OHMYGAME_TUNING__=adapter
 const controller=new AbortController()
 scope.fetch('./tuning.json',{signal:controller.signal,cache:'no-store'}).then(r=>r.json()).then(data=>{
  if(data.schemaVersion===1&&Array.isArray(data.values)&&!controller.signal.aborted)
   for(const item of data.values)if(item&&!pending.has(item.id))apply(item.id,item.value)
 }).catch(()=>{})
 return ()=>{
  controller.abort();remove()
  if(scope.__OHMYGAME_TUNING__===adapter){
   if(previous===undefined)delete scope.__OHMYGAME_TUNING__
   else scope.__OHMYGAME_TUNING__=previous
  }
 }
}
