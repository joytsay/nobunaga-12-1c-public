import {castMotion} from './techniques.js'
import {forge,mods,has,veiled,muted,sealed,botOrder} from './craft.js'
import {heroes,skillLevel,canJoin,defaultHero,bonusStats,skillsOpen} from './heroes.js'
import {items,emptyBag,refusal,quote,ordered,wares,resale,itemTimer,wishes,primary} from './gear.js'
import {lanes,edge,far} from './atlas.js'
import {casters} from './callups.js'
import {tactics} from './tactics.js'
export {lanes}
const reverseLanes=lanes.map(l=>[...l].reverse())
const path=(side,lane)=>(side?reverseLanes:lanes)[lane]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const clamp=(x,max)=>Math.min(max,Math.max(0,x))
const home=t=>lanes[1].at(-t)
const inside=n=>Math.min(far,Math.max(edge,n))
const passive=g=>500+Math.floor(g.tick/10)*6
const art=forge({skillHit,fx,heal,build,startPos})
const wits=tactics({home,shield,veiled,move,eat})
export function gold(g){return g&&!g.winSide?Math.max(passive(g),...g.units.filter(u=>u.owner).map(u=>u.earned)):500}
function build(id,t,kind,pos,hp,atk,range,speed=0){
 return {id,t,kind,...pos,hp,max:hp,atk,range,speed,next:0,stun:0,guard:0,haste:0}
}
function startPos(id,t){
 let n=[0,-1,1,-2,2][id%5],p=home(t),s=t?-1:1
 // Stand just ahead of the keep, facing down the middle road.
 return {x:p.x+s*(93+14*n),y:p.y+s*(-53+24*n)}
}
// Life and attack of a fresh soldier. The 12.1c map gives them 700 to 750 life, but
// it sends larger armies against far tougher keeps; at 500 matches keep their length.
const soldiers=[500,42]
// As in the maps: nothing learned yet, one point to spend.
function progression(){return {mana:276,capacity:276,level:1,xp:0,need:100,points:1,ranks:[0,0,0,0],attr:0,itemReady:{}}}
function experience(u,value){
 if(u.level>=25)return
 u.xp+=value
 while(u.level<25&&u.xp>=u.need){
  u.xp-=u.need;u.need+=15;u.level++;u.points++
  u.max+=75;u.hp+=75;u.capacity+=72;u.mana+=72;u.atk+=3
 }
 if(u.level===25)u.xp=u.need
}
function learn(u,i){
 if(!u.points)return '升級後可獲得技能點'
 if(i===4){
  if((u.attr||0)>=bonusStats.max)return '屬性加成已滿級'
  if(skillsOpen(u))return '請先學滿已解鎖的技能'
  u.attr=(u.attr||0)+1;u.points--
  u.max+=bonusStats.hp;if(u.hp>0)u.hp+=bonusStats.hp
  u.capacity+=bonusStats.mp;u.mana+=bonusStats.mp;u.atk+=bonusStats.atk
  return
 }
 const s=heroes[u.hero].skills[i]
 if(u.level<s.level)return s.name+'需要等級 '+s.level
 if(u.ranks[i]>=s.cost.length)return '技能已滿級'
 u.ranks[i]++;u.points--
}
// Straight to the top, every skill learned: solo practice begins like this.
function season(u){
 experience(u,1e6);study(u);u.hp=u.max;u.mana=u.capacity
}
function spawn(g,id,t,lane,hero,owner,earned){
 let h=heroes[hero]
 let u=build(id,t,'hero',home(t),h.hp,h.atk,h.range,h.speed)
 Object.assign(u,startPos(id,t))
 Object.assign(u,progression(),{hero,capacity:h.mp,mana:h.mp,perk:h.perk,lane,owner,earned,coins:earned,cd:[0,0,0,0],bag:emptyBag(),kills:0,deaths:0,assists:0,way:1})
 return u
}
function newGame(now){
 const g={roster:'map23',paired:true,tick:0,last:now,units:[],serial:30,effects:[],score:[0,0],winSide:0}
 for(let t=0;t<2;t++){
  g.units.push(build(10+t,t,'base',home(t),5800,155,208))
  // Each road has a tower at the barracks and one at the forward cavalry post.
  for(let i=0;i<3;i++)for(let n=0;n<2;n++)g.units.push({...build(12+t*6+i*2+n,t,'tower',path(t,i)[n+1],n?1900:2450,125,194),lane:i})
 }
 g.land=land
 return g
}
const land=2
// Seats 0..4 and 5..9 are stable while occupied. Retire outgoing projectiles,
// summons and tracked spells before another hero can reuse a seat.
function retire(g,u){
 const gone=new Set([u.id])
 for(const a of g.units)if(a.summoner===u.id)gone.add(a.id)
 g.units=g.units.filter(a=>!gone.has(a.id))
 g.effects=g.effects.filter(f=>!gone.has(f.from)&&!gone.has(f.to))
 for(const a of g.units){
  if(gone.has(a.focus))a.focus=null
  if(a.fields)a.fields=a.fields.filter(z=>!gone.has(z.track))
 }
}
function openSeat(g,t){
 for(let id=t*5;id<t*5+5;id++)if(!g.units.some(u=>u.id===id))return id
}
function rebalance(g){
 const humans=g.units.filter(u=>u.owner)
 for(let t=0;t<2;t++){
  const required=Math.min(5,humans.length)-humans.filter(u=>u.t===t).length
  const bots=g.units.filter(u=>u.kind==='hero'&&u.t===t&&!u.owner)
  while(bots.length>required){
   const orphan=bots.findIndex(b=>!humans.some(h=>h.id===b.rival))
   retire(g,bots.splice(orphan<0?bots.length-1:orphan,1)[0])
  }
  while(bots.length<required){
   const id=openSeat(g,t)
   const h=heroes.find(h=>h.side===t&&!g.units.some(u=>u.hero===h.face))
   const bot=spawn(g,id,t,1,h.face,null,gold(g))
   g.units.push(bot);bots.push(bot)
  }
 }
 pairLanes(g)
}
// Distance to a polyline segment, including diagonal and curved side lanes.
function road(p,route){
 let distance=Infinity,way=1
 for(let i=1;i<route.length;i++){
  const a=route[i-1],dx=route[i].x-a.x,dy=route[i].y-a.y
  const f=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy),1)
  const d=(p.x-a.x-f*dx)**2+(p.y-a.y-f*dy)**2
  if(d<distance){distance=d;way=i}
 }
 return {distance:Math.sqrt(distance),way}
}
function trackLane(g,u){
 if(!u.hp)return false
 // The roads merge at the keeps. Look ahead at an explicit order near
 // spawn, and keep the last lane through the jungle or during a retreat.
 const near=dist(u,home(u.t))<205
 let point=u
 if(near){
  if(u.dest&&dist(u.dest,home(u.t))>205)point=u.dest
  else if(u.drive?.end>=g.tick)point={x:u.x+u.drive.x*175,y:u.y+u.drive.y*175}
  else return false
 }
 if(dist(point,home(1-u.t))<165)return false
 const roads=lanes.map(l=>road(point,l))
 const lane=roads.reduce((i,r,j)=>r.distance<roads[i].distance?j:i,0)
 if(roads[lane].distance>155||roads[lane].distance+35>=roads[u.lane].distance||g.tick<(u.laneLock||0))return false
 u.lane=lane;u.laneLock=g.tick+10
 return true
}
function pairLanes(g){
 const humans=g.units.filter(u=>u.owner)
 for(let t=0;t<2;t++){
  const bots=g.units.filter(u=>u.kind==='hero'&&u.t===t&&!u.owner)
  if(!bots.length)continue
  const targets=humans.filter(u=>u.t!==t)
  // Above five real players some lanes already have a human opponent.
  // Leave the unmatched opponents for the remaining AI seats.
  if(humans.length>5)for(const ally of humans){
   if(ally.t!==t||targets.length<=bots.length)continue
   const i=targets.findIndex(h=>h.lane===ally.lane)
   if(i>=0)targets.splice(i,1)
  }
  for(const bot of bots){
   const index=targets.findIndex(h=>h.id===bot.rival)
   const [player]=targets.splice(Math.max(0,index),1)
   bot.rival=player.id
   if(bot.lane===player.lane)continue
   bot.lane=player.lane;bot.mark=null
   const route=path(t,bot.lane)
   const next=road(bot,route)
   // Rotate on foot. Rejoin at the nearest forward waypoint, never teleport.
   bot.way=dist(bot,home(t))<280?1:Math.min(next.way,road(player,route).way)
   bot.rotating=next.distance>100
  }
 }
}
// Each practice round has a single opponent. Rotate through the opposing
// faction and the neutral pool, excluding the player's hero.
export function prepareDrill(g,easy,round,veteran=false){
 const player=g.units.find(a=>a.owner)
 if(veteran)season(player)
 if(!easy&&!round){if(veteran)for(const a of g.units)if(a.kind==='hero'&&a!==player)season(a);return}
 if(easy)g.trainingSide=player.t
 const bot=g.units.find(a=>a.kind==='hero'&&!a.owner)
 const pool=heroes.filter(h=>canJoin(h.face,bot.t)&&h.face!==player.hero)
 pool.sort((a,b)=>Math.max(1,a.side)-Math.max(1,b.side))
 const h=pool[round%pool.length]
 g.units[g.units.indexOf(bot)]={...spawn(g,bot.id,bot.t,bot.lane,h.face,null,500),rival:player.id}
 if(veteran)season(g.units.find(a=>a.id===bot.id))
}
function join(g,p,t,h){
 const prior=g.units.find(u=>u.kind==='hero'&&u.hero===h)
 if(prior?.owner)return '已有玩家選用這位武將'
 const bot=g.units.find(u=>u.kind==='hero'&&u.t===t&&!u.owner)
 if(openSeat(g,t)==null&&!bot)return '這一隊已滿，請換隊。'
 if(prior)retire(g,prior)
 if(openSeat(g,t)==null)retire(g,bot)
 const id=openSeat(g,t)
 const u=spawn(g,id,t,1,h,p.id,gold(g))
 u.born=g.tick
 g.units.push(u);p.hero=h;p.t=t;p.slot=id
 rebalance(g)
}
function move(u,target){
 let d=dist(u,target),s=Math.min(1,u.speed*(u.fast?1.5:1)/10/(d||1))
 u.x+=s*(target.x-u.x);u.y+=s*(target.y-u.y)
 return s===1
}
function closest(g,u,range,preferTroop=false){
 let best=null,m=1e5
 for(let v of g.units){
  if(v.t===u.t||v.hp<=0||veiled(g,v))continue
  const dx=u.x-v.x,dy=u.y-v.y
  if(dx*dx+dy*dy>range*range)continue
  const d=Math.hypot(dx,dy)
  // Siege an exposed keep instead of indefinitely chasing respawning defenders.
  const protectedBase=v.kind==='base'&&shield(g,v.t)
  const siege=u.speed&&v.kind==='base'&&!protectedBase&&d<Math.max(245,u.range)
  const rank=d-(siege?400:0)+(preferTroop&&v.kind==='foot'?-500:0)+(protectedBase?500:0)
  if(rank<m){best=v;m=rank}
 }
 return best
}
// A road whose barracks or cavalry post has fallen sends one soldier fewer per wave, as in the map.
const lost=(g,t,lane)=>2-g.units.filter(u=>u.kind==='tower'&&u.t===t&&u.lane===lane&&u.hp>0).length
// The keep is safe until every tower on one of its roads has fallen.
export function shield(g,t){return [0,1,2].every(l=>g.units.some(u=>u.t===t&&u.kind==='tower'&&u.lane===l&&u.hp>0))}
function fx(g,u,v,type){
 const f={from:u.id,to:v.id,x:u.x,y:u.y,a:v.x,b:v.y,t:u.t,type,end:g.tick+6}
 g.effects.push(f)
 return f
}
// thru: share of a spell that reaches a magic-immune unit (1 = absolute damage).
function skillHit(g,u,v,f,amount,stun,thru=0){
 if(thru!==1&&v.buffs?.length&&mods(g,v).immune){
  if(!thru)return
  amount*=thru;stun=0
 }
 if(art.blocks(g,v,f))return
 const hp=v.hp
 hit(g,u,v,amount,stun)
 if(hp>v.hp)(f.hits??=[]).push({x:v.x,y:v.y,damage:hp-v.hp})
}
function swing(g,u,v){
 const own=mods(g,u)
 if(own.disarm)return
 const power=art.sharpen(g,u,v,u.atk)
 // 雜賀 muskets (the hero and his 雜賀眾) fire a straight, fast shot instead of a lobbed arrow.
 const who=u.kind==='hero'?u.hero:u.mirror // an image fights the way its original does
 const gun=u.gun||own.gun||(who!=null&&heroes[who].model===55)
 const motion=u.range-own.reach/3<=110?'cut':!u.speed||has(g,u,'qe03E')?'fire':gun?'gun':casters.has(u.look)||who!=null&&[58,116].includes(heroes[who].model)?'spell':'bolt'
 const windup=who!=null?Math.round(10*heroes[who].hit):2
 const flight=motion==='cut'?windup:windup+(motion==='gun'?1:Math.min(2,Math.ceil(dist(u,v)/130)))
 // release: when the projectile leaves the hand, so it is drawn flying fast rather than crawling through the windup.
 g.effects.push({from:u.id,to:v.id,x:u.x,y:u.y,a:v.x,b:v.y,t:u.t,type:0,motion,
  power,start:g.tick,release:g.tick+(motion==='cut'?Math.max(0,windup-2):windup),land:g.tick+flight,end:g.tick+flight+4})
 const extra=(u.multi||1)-1+own.multi
 if(extra>0){
  const base=g.effects.at(-1)
  for(const a of g.units.filter(a=>a.t!==u.t&&a.hp&&a!==v&&!veiled(g,a)&&dist(a,u)<=u.range).slice(0,extra))
   g.effects.push({...base,to:a.id,a:a.x,b:a.y})
 }
}
function impacts(g){
 // Resolve once on the simulation clock, including when several ticks elapse between polls.
 for(const f of g.effects){
  if(!f.motion||f.resolved||f.land>g.tick)continue
  f.resolved=true
  const u=g.units.find(a=>a.id===f.from),v=g.units.find(a=>a.id===f.to)
  if(!u||!v?.hp||u.t===v.t)continue
  f.a=v.x;f.b=v.y
  if(f.motion==='cut'&&(!u.hp||u.stun>g.tick||dist(u,v)>u.range+18))continue
  const before=v.hp
  hit(g,u,v,f.power,0,true)
  if(f.power>0&&u.hp)art.landed(g,u,v,before-v.hp)
  f.damage=before-v.hp
  if(f.damage&&u.hp&&u.perk===3)heal(u,12)
  if(g.winSide)return
 }
}
function hit(g,u,v,amount,stun=0,attack=false){
 if(v.hp<=0||g.winSide||(v.kind==='base'&&shield(g,v.t)))return
 // Backdoor guard: without the attacker's own soldier wave nearby, the keep shrugs off most hero damage.
 if(v.kind==='base'&&!(u.kind==='foot'&&u.expire==null)&&!g.units.some(a=>a.kind==='foot'&&a.expire==null&&a.t===u.t&&a.hp>0&&dist(a,v)<360))amount*=.25
 if(v.buffs?.length&&mods(g,v).invul)return
 amount=art.temper(g,u,v,amount,attack)
 // From the tenth minute buildings give way faster, so that even sides still reach a decision.
 if(!v.speed)amount*=1+Math.max(0,g.tick-6000)/5000
 // Minions remain useful against armies and structures. Keep player
 // summons and PvP skills separate from the AI damage budget.
 const wave=u.kind==='foot'&&u.expire==null
 if(wave&&v.kind==='hero')amount=Math.min(48,amount*.6)
 const easy=g.trainingSide===v.t
 const bot=(u.kind==='hero'&&!u.owner)||(u.summoner!=null&&g.units.some(a=>a.id===u.summoner&&!a.owner))
 if(v.owner&&(easy||wave||bot)){
  const burst=easy ? .15 : .20,refill=easy ? .006 : .008
  const available=Math.min(burst,(v.reserve??burst)+Math.max(0,g.tick-(v.hitAt??g.tick))*refill)
  const factor=easy?(u.speed ? .38 : .74):(bot ? .55 : 1)
  amount=Math.min(amount*factor,v.max*available)
  v.reserve=Math.max(0,available-amount/v.max);v.hitAt=g.tick
  if(stun){
   stun=g.tick<(v.resolveUntil||0)?0:Math.min(6,Math.ceil(stun*(easy ? .4 : .5)))
   if(stun)v.resolveUntil=g.tick+(easy?24:22)
  }
 }
 v.hp=Math.max(0,v.hp-Math.round(amount*(v.guard>g.tick?.45:1)))
 if(!v.hp&&art.spared(g,v))return
 // Remember which enemy heroes (or their summons) hurt a hero recently, for assists.
 const by=u.kind==='hero'?u:u.summoner!=null?g.units.find(a=>a.id===u.summoner):null
 if(v.kind==='hero'&&by?.kind==='hero'&&amount>0)(v.hurt??={})[by.id]=g.tick
 art.suffered(g,u,v,amount,attack)
 if(stun&&v.speed)v.stun=g.tick+(v.perk===4?Math.ceil(stun/2):stun)
 if(v.hp>0)return
 art.fell(g,v)
 const killer=by?.kind==='hero'?by:u
 art.slain(g,by,v)
 if(v.kind==='base'){g.winSide=u.t+1;return}
 if(v.kind==='hero'){v.haste=0;v.speed=heroes[v.hero].speed;v.range=heroes[v.hero].range;art.fit(g,v);v.drive=null;v.deaths++;v.fallen=g.tick;v.revive=g.tick+(v.perk===9?55:75)+Math.round(Math.min(200,Math.max(0,g.tick-9000)/50));v.dest=null;v.focus=null;g.score[u.t]++
  if(killer.kind==='hero')killer.kills++
  // Who killed whom: victim.by[killer] counts, keyed by hero id or the structure/unit kind.
  const key=killer.kind==='hero'?killer.id:killer.kind;(v.by??={})[key]=(v.by[key]||0)+1
  const helpers=Object.entries(v.hurt||{}).filter(([id,at])=>+id!==killer.id&&g.tick-at<=100).map(([id])=>+id)
  for(const id of helpers){const a=g.units.find(x=>x.id===id&&x.kind==='hero');if(a)a.assists=(a.assists||0)+1}
  v.hurt={}
  // Kill notice: killer, victim and rest time, kept briefly for every client.
  const feed=g.feed??=[];feed.push({at:g.tick,k:killer.id,kind:killer.kind,kt:u.t,v:v.id,rest:v.revive-g.tick});if(feed.length>6)feed.shift()}
 for(let a of g.units)if(a.kind==='hero'&&a.t===u.t){
  let value=v.kind==='tower'?150:v.kind==='hero'?(killer===a?180:45):killer===a?40:8
  a.earned+=value;a.coins+=value
  if(a.hp&&(a===killer||dist(a,v)<310)){
   experience(a,v.kind==='hero'?110:v.kind==='tower'?130:a===killer?42:25)
  }
 }
}
function heal(v,n){v.hp=Math.min(v.max,v.hp+n)}
function cast(g,u,k,point){
 const now=g.tick,s=skillLevel(u,k),id=s.id
 if(u.hp<=0||u.stun>now)return '目前無法行動'
 if(s.passive)return '這是被動技能'
 if(u.level<s.level)return s.name+'需要等級 '+s.level
 if(!u.ranks[k])return '尚未學習'+s.name
 const free=u.buffs?.some(b=>b.free===id&&b.end>now)
 if(now<u.cd[k]&&!free)return '技能冷卻中'
 if(u.casting>now)return '目前無法行動'
 if(muted(g,u))return '目前無法施法'
 if(u.mana<s.cost&&!free)return '法力不足'
 const at=art.aim(g,u,s,point)
 if(at.error)return at.error
 const done=art.perform(g,u,k,s,at)
 done.f.castName=castMotion(heroes[u.hero],s)
 if(!done.free){u.mana-=s.cost;u.cd[k]=now+Math.round(done.ticks)}
 u.casting=now+Math.max(1,done.free?2:Math.round(heroes[u.hero].cast*10))
 art.flowed(g,u,s.key==='T')
}
function buy(g,u,i){
 const no=refusal(u,i,g.tick)
 if(no)return no
 const {cost,used,merged}=quote(u.bag,i,ordered(u))
 u.coins-=cost
 // Parts still under way go into the new piece instead of arriving by themselves.
 if(merged.length){
  u.orders=u.orders?.filter(o=>!merged.includes(o))
  if(u.horse?.load)u.horse.load=u.horse.load.filter(o=>!merged.includes(o))
 }
 // Parts stay in use until the finished piece arrives, but are spoken for.
 for(const n of used)u.bag[n].due=true
 ;(u.orders??=[]).push({i,used})
}
function receive(g,u,{i,used}){
 const q=items[i],pile=q.uses&&u.bag.find(b=>b?.i===i)
 if(pile){pile.n+=q.uses;return}
 for(const n of used)u.bag[n]=null
 u.bag[u.bag.indexOf(null)]={i,...(q.uses||q.stock?{n:q.uses||q.stock[0]}:q.charge?{n:0}:{})}
 art.fit(g,u)
}
// Every hero has a pack horse at the hot spring. It loads what was bought, walks to
// him wherever he is, collects what he sells, hands over the load and walks back.
// What was sold is paid once it is home.
const gait=27
export const spring=t=>{const p=home(t),s=t?-1:1;return {x:p.x+s*66,y:p.y+s*20}}
function courier(g,u){
 let h=u.horse
 if(!h){
  if((u.orders?.length||wares(u).length)&&u.hp>0)u.horse={...spring(u.t),out:true,at:g.tick+12}
  return
 }
 if(g.tick<h.at)return
 if(h.out){
  if(!h.load){h.load=u.orders||[];u.orders=[]}
  // Every sale called off and nothing to bring: back home.
  if(!h.load.length&&!wares(u).length){h.out=false;return}
  // A fallen hero wakes up at the spring, so the horse turns back and waits there.
  const goal=u.hp>0?u:spring(u.t)
  if(stride(h,goal,14)&&u.hp>0){
   collect(g,u,h)
   for(const o of h.load)receive(g,u,o)
   h.n=h.load.length;delete h.load;h.out=false;h.at=g.tick+10
  }
 }else if(stride(h,spring(u.t),2)){u.coins+=h.cash||0;delete u.horse}
}
function stride(h,p,near){
 const d=dist(h,p)
 if(d<=near)return true
 const k=Math.min(1,gait/d);h.x+=(p.x-h.x)*k;h.y+=(p.y-h.y)*k
 return d-gait<=near
}
// Before the delivery, so that what he sells makes room for what he bought.
function collect(g,u,h){
 if(!wares(u).length)return
 u.bag.forEach((q,n)=>{
  if(!q?.sale)return
  h.cash=(h.cash||0)+resale(q);u.bag[n]=null
  u.buffs=u.buffs?.filter(b=>b.id!==items[q.i].id)
 })
 art.fit(g,u)
}
// For tests: whatever is on order or for sale, at once.
export function handOver(g,u){
 const h=u.horse||{}
 collect(g,u,h)
 for(const o of ordered(u))receive(g,u,o)
 u.coins+=h.cash||0;u.orders=[];delete u.horse
}
// Marks an item for the horse, or takes the mark off again. It works until it is collected.
function sell(g,u,n){
 const q=u.bag[n]
 if(!q)return '這一格是空的'
 if(items[q.i].keep)return '此物品不得售回'
 if(q.due)return '等待馬匹送來合成'
 if(q.sale)delete q.sale
 else q.sale=true
}
function use(g,u,n,point){
 const now=g.tick,q=u.bag[n],it=q&&items[q.i]
 if(!it)return '這一格是空的'
 if(!it.c)return '此裝備常駐生效'
 if(!u.hp||u.stun>now||u.casting>now)return '目前無法行動'
 if(sealed(g,u))return '目前無法使用物品'
 const timer=itemTimer(q.i)
 if((u.itemReady[timer]||0)>now)return '物品冷卻中'
 if((it.charge||it.stock)&&!q.n)return '尚無充能'
 if(u.mana<it.mana)return '法力不足'
 const at=art.aim(g,u,it.skill,point)
 if(at.error)return at.error
 art.perform(g,u,null,it.skill,at,q)
 u.mana-=it.mana;u.itemReady[timer]=now+it.skill.ticks
 if(it.uses&&--q.n<1)u.bag[n]=null
 if(it.stock){if(q.n===it.stock[0])q.at=now;q.n--}
 art.flowed(g,u)
}
// Computer heroes: spend points, then coins, then what they carry.
function study(u){
 while(u.points)if(![3,2,(u.level+u.id)%2,0,1,4].some(i=>!learn(u,i)))break
}
const rations=['軍糧丸','烤乳豬'].map(n=>items.findIndex(q=>q.name===n))
function eat(g,u){
 const n=u.bag.findIndex(q=>q&&rations.includes(q.i))
 if(n>=0)use(g,u,n,{})
}
function shopFor(g,u){
 // Something to eat comes right after the first piece of gear.
 const kept=[...u.bag.filter(Boolean),...ordered(u)]
 if(kept.length&&kept.length<5&&!kept.some(q=>rations.includes(q.i))&&!refusal(u,rations[0],g.tick))buy(g,u,rations[0])
 for(const i of wishes[primary(heroes[u.hero])]){
  if([...u.bag,...ordered(u)].some(q=>q&&(q.i===i||contains(q.i,i))))continue
  if(refusal(u,i,g.tick))return
  buy(g,u,i)
 }
}
const contains=(i,k)=>items[i].parts.some(p=>p===k||contains(p,k))
function tick(g){
 let now=++g.tick
 g.effects=g.effects.filter(f=>f.end>now)
 impacts(g)
 if(g.winSide)return
 if(g.paired&&now%3===1){
  let changed=false
  for(const u of g.units)if(u.owner&&trackLane(g,u))changed=true
  if(changed)pairLanes(g)
 }
 // Strengthen later waves so five high-level defenders cannot hold indefinitely.
 if(now%270===20)for(let t=0;t<2;t++)for(let lane=0;lane<3;lane++)for(let i=lost(g,t,lane);i<5;i++){
  let u=build(g.serial++,t,'foot',startPos([1,0,2][lane],t),soldiers[0]+Math.floor(now/100)+Math.floor(now/600)*50,soldiers[1]+Math.floor(now/600)*9,i>2?118:54,96)
  u.rate=i>2?12:11
  u.y+=(i*16-38)*(t?-1:1);u.x+=(i*8-52)*(t?-1:1);u.lane=lane;u.way=1;g.units.push(u)
 }
 for(let u of g.units){
  let hero=u.kind==='hero',ai=hero&&!u.owner
  const easy=ai&&g.trainingSide!=null&&u.t!==g.trainingSide
  if(hero&&now%10===0){
   u.earned+=6;u.coins+=6
   if(ai&&!easy&&now%50===0)shopFor(g,u)
   for(const q of u.bag||[])if(q&&items[q.i].stock&&q.n<items[q.i].stock[0]&&now-q.at>=items[q.i].stock[1]*10){q.n++;q.at=now}
  }
  if(ai&&u.points)study(u)
  if(hero){courier(g,u);art.tend(g,u)}
  if(g.winSide)break
  if(u.hp<=0){
   if(hero&&u.revive<=now)Object.assign(u,startPos(u.id,u.t),{hp:u.max,mana:u.capacity,way:1,rotating:false,guard:now+25})
   continue
  }
  art.refresh(g,u)
  if(!u.hp)continue
  if(u.expire&&now>=u.expire){u.hp=0;continue}
  if(hero&&now%5===0)u.mana=Math.min(u.capacity,u.mana+(dist(u,home(u.t))<160?22:4)+(u.regen||0))
  if(hero&&now%5===0&&u.mend)heal(u,u.mend)
  if(hero&&now%5===0)heal(u,dist(u,home(u.t))<160?80:
   u.owner&&u.t===g.trainingSide?(now-(u.hitAt||0)>25?Math.ceil(u.max*.018):6):u.perk===7?7:3)
  if(u.stun>now||u.casting>now||u.hold>now)continue
  u.fast=u.haste>now
  if((u.perk===2&&u.hp<u.max/2)||(u.perk===12&&u.hp>.7*u.max))u.fast=true
  if(u.drive&&now<=u.drive.end){
    const d=u.speed*(u.fast?1.5:1)/10
    u.x=inside(u.x+u.drive.x*d);u.y=inside(u.y+u.drive.y*d)
    continue
  }
  if(ai&&wits.retreat(g,u,easy))continue
  const prey=u.dest&&u.hunt?closest(g,u,Math.max(u.range,150)):null
  if(u.dest&&!prey){if(move(u,u.dest))u.dest=null;continue}
  // Summons stay with their hero: too far away (and not under a direct order) they drop the fight and catch up.
  const leader=u.summoner!=null&&g.units.find(a=>a.id===u.summoner&&a.hp>0)
  if(leader&&!u.post&&!u.ordered&&dist(u,leader)>260){u.focus=null;move(u,leader);continue}
  let v=prey||u.focus!=null&&g.units.find(a=>a.id===u.focus&&a.hp>0&&!(a.t!==u.t&&veiled(g,a)))
  if(ai&&u.rotating&&road(u,lanes[u.lane]).distance<85)u.rotating=false
  if(!v){
   u.focus=null;u.ordered=false
   // ...and join in on whatever their hero is attacking.
   const mark=leader&&leader.focus!=null&&g.units.find(a=>a.id===leader.focus&&a.hp>0&&a.t!==u.t)
   if(mark&&dist(u,mark)<320)v=mark
   const wave=u.kind==='foot'&&u.expire==null
   if(!v){
   const search=ai?Math.max(easy?155:175,u.range):wave?Math.max(108,u.range):hero||!u.speed?u.range:151
   if(!u.rotating)v=ai?wits.pick(g,u,search):closest(g,u,search,!u.speed||wave)
   }
  }
  if(v){
   if(ai&&!v.owner)u.mark=null
   if(ai&&v.owner&&u.mark!==v.id){u.mark=v.id;u.react=now+(easy?14:9)+u.id%3}
   if(ai&&v.owner&&now<u.react)continue
   if(ai&&v.kind==='hero'&&now%10===u.id%10&&now>=(u.nextSkill||0)){
    // One cast per decision gives a human opponent time to react.
    const order=botOrder(g,u,v)
    for(const k of order){
     if(u.cd[k]>now&&!u.buffs?.some(b=>b.free===heroes[u.hero].skills[k].id&&b.end>now))continue
     if(!cast(g,u,k)){
      u.nextSkill=now+(easy?55:38)+u.id%3
      break
     }
    }
    if(!easy&&now>=(u.nextSkill||0)&&!(u.casting>now)){
     const n=u.bag.findIndex(q=>q&&items[q.i].bot&&(items[q.i].t!=='self'||dist(u,v)*3<=items[q.i].area))
     if(n>=0&&!use(g,u,n,{target:v.id,x:v.x,y:v.y}))u.nextSkill=now+38+u.id%3
    }
   }
   if(ai&&!easy&&wits.kite(g,u,v))continue
   if(dist(u,v)<=u.range){
    if(now>=u.next&&v.hp>0&&!(u.casting>now)){
     const bonus=(hero&&u.haste>now?.25:0)+mods(g,u).as/100
     u.next=now+(hero?Math.max(Math.ceil(heroes[u.hero].hit*10)+1,Math.round(10/Math.max(.2,1+bonus))):Math.max(2,Math.round((u.rate||10)/Math.max(.2,1+bonus))))+(ai?(easy?6:4):0);swing(g,u,v)
    }
   }else if(ai)wits.step(g,u,v)
   else if(u.speed)move(u,v)
  }else if(u.summoner!=null){
   // Idle summons hold their ordered post, or walk beside their hero (not down the lane to the hot spring).
   const spot=u.post||leader
   if(spot&&dist(u,spot)>(u.post?10:55))move(u,spot)
  }else if(ai||u.kind==='foot'){
   if(ai)u.mark=null
   if(ai&&!easy&&!u.rotating&&wits.assist(g,u))continue
   let route=path(u.t,u.lane)
   // Beyond their own forward tower computer heroes fight alongside soldiers, not ahead of them.
   if(ai&&!u.rotating&&u.way>2&&!g.units.some(a=>a.kind==='foot'&&a.expire==null&&a.t===u.t&&a.lane===u.lane&&a.hp>0&&dist(a,u)<300)){
    if(dist(u,route[2])>60)move(u,route[2])
    else u.way=3 // set out along the road again, not straight across the corner
    continue
   }
   if(u.way<route.length-1&&dist(u,route[u.way])<64)u.way++
   if(ai)wits.step(g,u,route[u.way])||u.rotating&&wits.skirt(g,u,route[u.way])
   else move(u,route[u.way])
  }
  if(g.winSide)break
 }
 // Push overlapping ground units apart for the same formation on all clients.
 const alive=g.units.filter(a=>a.hp>0&&a.speed)
 for(let i=0;i<alive.length;i++){
  const a=alive[i]
  for(let j=i+1;j<alive.length;j++){
   const b=alive[j],r=(a.kind==='hero'?9:6)+(b.kind==='hero'?9:6)
   let dx=a.x-b.x,dy=a.y-b.y
   if(Math.abs(dx)>=r||Math.abs(dy)>=r)continue
   if(!dx&&!dy)dx=.01
   const d=Math.hypot(dx,dy)
   if(d>=r)continue
   const f=(r-d)*.41/d
   a.x+=dx*f;a.y+=dy*f;b.x-=dx*f;b.y-=dy*f
  }
  if(a.kind==='hero'){
   for(const o of g.units){
    if(o.speed||!o.hp)continue
    const limit=o.kind==='base'?69:42,dx=a.x-o.x,dy=a.y-o.y,d=Math.hypot(dx,dy)
    if(d>=limit)continue
    let ang=Math.atan2(dy,dx)
    const dest=a.dest
    if(dest){
     if(dist(dest,o)<=limit+2)a.dest=null
     else ang+=Math.sin(Math.atan2(dest.y-o.y,dest.x-o.x)-ang)>=0?.17:-.17
    }
    a.x=o.x+Math.cos(ang)*limit;a.y=o.y+Math.sin(ang)*limit
   }
   a.x=inside(a.x);a.y=inside(a.y)
  }
 }
 g.units=g.units.filter(a=>a.hp>0||a.kind!=='foot')
}
// Rooms from before 0.0.38 kept a count per item: pay those back and take off what they gave.
const formerGoods=[[60],[700],[95],[2100,33,125],[800,0,400],[750,0,0,350,6],[1500,22],[2400,0,700,0,0,8],[3200,25,450,300]]
function modernBag(u){
 u.bag.forEach((n,i)=>{
  const [cost=0,atk=0,hp=0,mp=0]=formerGoods[i]||[]
  u.coins+=n*cost
  if(n){u.atk-=atk;u.max-=hp;u.hp=Math.min(u.hp,u.max);u.capacity-=mp;u.mana=Math.min(u.mana,u.capacity)}
 })
 Object.assign(u,{bag:emptyBag(),orders:[],itemReady:{},regen:0,mend:0});delete u.horse
}
// Matches begun on the small field move to the full one: everyone returns to the keep.
function resettle(g){
 const fresh=newGame(g.last),before=g.units
 for(const u of fresh.units){
  const old=u.kind==='base'?before.find(a=>a.kind==='base'&&a.t===u.t):before.filter(a=>a.kind==='tower'&&a.t===u.t)[u.lane]
  if(old)u.hp=Math.round(u.max*old.hp/old.max)
 }
 const men=before.filter(a=>a.kind==='hero')
 for(const u of men)Object.assign(u,startPos(u.id,u.t),{way:1,rotating:false,dest:null,drive:null,focus:null,fields:[],lane:u.lane??1})
 Object.assign(g,{units:[...fresh.units,...men],effects:[],serial:Math.max(g.serial||0,fresh.serial),land})
}
// Convert already-running rooms before serving a cached view to a returning player.
export function migrateRoom(s){
 const g=s.game
 if(!g)return
 for(const u of g.units)if(typeof u.bag?.[0]==='number')modernBag(u)
 if(g.land!==land&&!g.winSide)resettle(g)
 if(g.roster!=='map23')for(const u of g.units)if(u.kind==='hero'){
  const hero=defaultHero(u.t,u.id%5),h=heroes[hero]
  const player=s.players.find(p=>p.id===u.owner)
  if(player)player.hero=hero
  const refund=0
  Object.assign(u,progression(),{hero,perk:h.perk,hp:u.hp?Math.max(1,Math.round(h.hp*u.hp/u.max)):0,
   max:h.hp,capacity:h.mp,mana:h.mp,atk:h.atk,range:h.range,speed:h.speed,haste:0,fast:false,coins:u.coins+refund,
   bag:emptyBag(),cd:[0,0,0,0],regen:0,mend:0})
 }
 g.roster='map23'
 if(!g.paired&&!g.winSide){
  g.paired=true
  for(const u of g.units)if(u.owner){
   u.lane=1
   trackLane(g,u)
  }
  if(!g.units.some(u=>u.owner))s.game=null
  else rebalance(g)
 }
}
export function advance(s,now){
 for(let p of [...s.players])if(now-p.seen>45000)remove(s,p,now)
 let g=s.game
 if(!g||g.winSide)return
 g.last=Math.max(g.last,now-5000)
 while(g.last+100<=now&&!g.winSide){g.last+=100;tick(g)}
}
// Recent matches for the lobby list: login name, hero, start time, minutes played and K/D/A.
function chronicle(s,p,u,now,won=null){
 const h=s.history??=[]
 h.push({name:p.name,hero:u.hero,t:u.t,at:p.since??now,dur:Math.max(0,s.game.tick-(u.born??0))*100,k:u.kills||0,d:u.deaths||0,a:u.assists||0,won})
 if(h.length>30)h.splice(0,h.length-30)
}
// Record every seated player once a match is decided. True when something was written.
export function settle(s,now){
 const g=s.game
 if(!g?.winSide||g.logged)return false
 for(const p of s.players){const u=p.slot!=null&&g.units.find(a=>a.owner===p.id);if(u)chronicle(s,p,u,now,g.winSide===u.t+1)}
 g.logged=true
 return true
}
function remove(s,p,now=Date.now()){
 settle(s,now)
 let u=s.game?.units.find(a=>a.owner===p.id)
 if(u&&!s.game.winSide)chronicle(s,p,u,now)
 s.players=s.players.filter(a=>a!==p)
 if(u&&!s.game.winSide){
  retire(s.game,u)
  if(s.game.units.some(a=>a.owner))rebalance(s.game)
  else s.game=null
 }
 if(!s.players.length)s.game=null
}
// Swap two slots. Crafting on order names its parts by slot, so those follow the items.
function arrange(u,i,to){
 if(!u.bag[i])return '這一格是空的'
 const swap=n=>n===i?to:n===to?i:n
 ;[u.bag[i],u.bag[to]]=[u.bag[to],u.bag[i]]
 for(const o of [...(u.horse?.load||[]),...(u.orders||[])])o.used=o.used.map(swap)
}
// Hero orders that only touch the game, so hosts and clients can replay them.
export function order(g,u,c){
 if(c.type==='buy'&&Number.isInteger(c.i)&&items[c.i])return buy(g,u,c.i)
 if(c.type==='sell'&&[0,1,2,3,4,5].includes(c.i))return sell(g,u,c.i)
 if(c.type==='arrange'&&[0,1,2,3,4,5].includes(c.i)&&[0,1,2,3,4,5].includes(c.to))return arrange(u,c.i,c.to)
 if(c.type==='use'&&[0,1,2,3,4,5].includes(c.i))return use(g,u,c.i,c)
 if(c.type==='learn'&&[0,1,2,3,4].includes(c.i))return learn(u,c.i)
 if(c.type==='cast'&&[0,1,2,3].includes(c.i))return cast(g,u,c.i,c)
 if(c.type==='squad')return squad(g,u,c)
}
// Orders for a hero's summons (雜賀眾 and the like): attack a unit, hold a point, or follow the hero again.
function squad(g,u,c){
 const crew=g.units.filter(a=>a.summoner===u.id&&a.hp>0&&(!Array.isArray(c.ids)||c.ids.includes(a.id)))
 if(!crew.length)return '沒有可指揮的部隊'
 const enemy=Number.isSafeInteger(c.target)&&g.units.find(a=>a.id===c.target&&a.t!==u.t&&a.hp>0&&!(a.kind==='base'&&shield(g,a.t)))
 for(const a of crew){
  a.dest=null
  if(c.follow){a.post=null;a.focus=null;a.ordered=false}
  else if(enemy){a.focus=enemy.id;a.ordered=true;a.post=null}
  else if(Number.isFinite(c.x)&&Number.isFinite(c.y)){a.post={x:inside(c.x),y:inside(c.y)};a.focus=null;a.ordered=false}
 }
}
export function action(s,key,c,now,driveTicks=6){
 let p=s.players.find(a=>a.key===key),g=s.game
 if(c.type==='login'){
  let name=typeof c.name==='string'?c.name.trim().normalize('NFC'):''
  if(!/^[\p{L}\p{N}_ .-]{1,12}$/u.test(name))return '請輸入 1 至 12 個中英文、數字或簡單符號。'
  if(s.players.some(a=>a!==p&&a.name.toLowerCase()===name.toLowerCase()))return '這個名字已有人使用。'
  if(!p&&s.players.length>=10)return '大廳已滿，目前有 10 位玩家。'
  if(!p){p={id:crypto.randomUUID(),key};s.players.push(p)}
  p.name=name
 }
 if(!p)return '請重新登入'
 p.seen=now
 settle(s,now)
 if(c.type==='logout'){remove(s,p,now);return}
 if(c.type==='join'){
  if(![0,1].includes(c.t)||!canJoin(c.hero,c.t))return '請選擇陣營及武將'
  if(g?.winSide){
   for(let a of s.players){delete a.slot;delete a.hero;delete a.t}
   g=s.game=null
  }
  if(p.slot!=null)return
  if(!g)g=s.game=newGame(now)
  const error=join(g,p,c.t,c.hero)
  if(!error){
   p.since=now
   // Join notice for every client. The name is kept in case the player leaves right away.
   const seats=g.arrivals??=[];seats.push({at:g.tick,id:p.id,name:p.name,hero:p.hero,t:p.t});if(seats.length>10)seats.shift()
  }
  return error
 }
 if(!g||g.winSide||p.slot==null)return
 let u=g.units.find(a=>a.owner===p.id)
 if(['buy','sell','arrange','use','learn','cast','squad'].includes(c.type))return order(g,u,c)
 return steer(g,u,c,driveTicks)
}
// Shared by the room and the browser's disposable prediction copy.
// Never accept positions, clock values or drive duration from the client.
export function steer(g,u,c,driveTicks=6){
 if(['drive','move','hold'].includes(c.type)){
  if(Number.isSafeInteger(c.seq)){
   if(c.seq<=(u.inputSeq||0))return
   u.inputSeq=c.seq
  }
  u.drive=null;u.hunt=false
 }
 if(c.type==='drive'&&u.hp>0&&Number.isFinite(c.dx)&&Number.isFinite(c.dy)){
  const d=Math.hypot(c.dx,c.dy)
  if(!Number.isFinite(d))return
  u.focus=null;u.dest=null
  if(d>.01)u.drive={x:c.dx/d,y:c.dy/d,end:g.tick+driveTicks}
 }
 if(c.type==='move'&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&u.hp>0){
  let enemy=g.units.find(a=>a.t!==u.t&&a.id===c.target&&a.hp>0)
  u.focus=enemy?.id??null;u.dest=enemy?null:{x:inside(c.x),y:inside(c.y)}
  // Attack-move: walk there, but fight whatever comes within reach first.
  u.hunt=!enemy&&c.hunt===true
 }
 if(c.type==='hold'){u.focus=null;u.dest=null}
}
export function view(s,key){
 return {players:s.players.map(({key,seen,...p})=>p),me:s.players.find(a=>a.key===key)?.id,game:s.game,grant:gold(s.game)}
}
