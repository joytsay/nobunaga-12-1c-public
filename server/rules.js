// OhMyGame adapter. The deployed Worker and these rooms both use the same arena.
// No online credentials, wall clock, or network I/O are used by this adapter.
import {defineRealtimeGame} from '../src/ohmygame/define-game.js'
import {action,advance,view} from '../lib/arena.js'
import {items,canJoin,defaultHero} from '../lib/heroes.js'

const validIndex=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
function parse(v){
 if(v&&typeof v==='object'){
  switch(v.type){
   case 'move':
    if(Number.isFinite(v.x)&&Number.isFinite(v.y))return {type:'move',x:v.x,y:v.y,target:Number.isSafeInteger(v.target)?v.target:null,...(v.hunt===true?{hunt:true}:{})}
    break
   case 'drive':
    if(Number.isFinite(v.dx)&&Number.isFinite(v.dy))return {type:'drive',dx:v.dx,dy:v.dy}
    break
   case 'use':case 'learn':case 'cast':case 'buy':case 'sell':
    if((v.type==='cast'||v.type==='use')&&validIndex(v.i,v.type==='use'?6:4)&&Number.isFinite(v.x)&&Number.isFinite(v.y))return {type:v.type,i:v.i,x:v.x,y:v.y,...(Number.isSafeInteger(v.target)?{target:v.target}:{})}
    if(validIndex(v.i,{use:6,sell:6,learn:5}[v.type]??items.length))return {type:v.type,i:v.i}
    break
   case 'arrange':
    if(validIndex(v.i,6)&&validIndex(v.to,6))return {type:'arrange',i:v.i,to:v.to}
    break
   case 'squad':
    return {type:'squad',follow:v.follow===true,...(Number.isFinite(v.x)&&Number.isFinite(v.y)?{x:v.x,y:v.y}:{}),...(Number.isSafeInteger(v.target)?{target:v.target}:{}),...(Array.isArray(v.ids)?{ids:v.ids.filter(Number.isSafeInteger).slice(0,12)}:{})}
   case 'hold':return {type:'hold'}
  }
 }
 throw Error('無效的戰場指令')
}
function seat(s,ctx,key,choice){
 const count=t=>s.players.filter(p=>p.t===t).length
 let t=count(0)>count(1)?1:0
 if([0,1].includes(choice?.t)&&count(choice.t)<5)t=choice.t
 const hero=choice?.hero??defaultHero(t,count(t))
 if(!canJoin(hero,t))throw Error('武將不屬於此陣營')
 const id='unit'+(++s.serial)
 // The arena normally assigns a server UUID on login. In a simulation use a
 // deterministic ID and never put the harness's player key into the view.
 s.players.push({id,key,name:'演武'+s.serial,seen:ctx.now()})
 const error=action(s,key,{type:'join',t,hero},ctx.now())
 if(error)throw Error(error)
}
export function makeRules(seats={}){
 return defineRealtimeGame({
  players:{min:1,max:10},tickMs:100,
  setup(ctx){
   const s={players:[],game:null,serial:0,notices:[],casts:{}}
   for(const key of ctx.players)seat(s,ctx,key,Object.hasOwn(seats,key)?seats[key]:null)
   return s
  },
  join(s,ctx,key){seat(s,ctx,key,Object.hasOwn(seats,key)?seats[key]:null)},
  leave(s,ctx,key){
   const p=s.players.find(p=>p.key===key)
   if(p)delete s.casts[p.id]
   action(s,key,{type:'logout'},ctx.now())
  },
  input(v){if(v?.type!=='drive')throw Error('只能輸入移動方向');return parse(v)},
  action:parse,
  tick(s,ctx,inputs,dt,actions){
   const now=ctx.now()
   s.notices=[]
   const active=new Set(ctx.connected)
   for(const p of s.players){
    p.seen=now
    if(active.has(p.key)&&Object.hasOwn(inputs,p.key))action(s,p.key,inputs[p.key],now)
   }
   for(const {playerId,action:c} of actions){
    const p=s.players.find(p=>p.key===playerId)
    if(!p||!active.has(playerId))continue
    const error=action(s,p.key,c,now)
    if(error)s.notices.push({id:p.id,error})
    else if(c.type==='cast')s.casts[p.id]=(s.casts[p.id]||0)|(1<<c.i)
   }
   advance(s,now)
  },
  endIf(s){
   if(s.game?.winSide)return {winners:s.players.filter(p=>p.t===s.game.winSide-1).map(p=>p.key)}
  },
  playerView(s,ctx,id){
   const info=view(s,id)
   return {...info,error:s.notices.find(n=>n.id===info.me)?.error,castMask:s.casts[info.me]||0}
  },
 })
}
export default makeRules()
