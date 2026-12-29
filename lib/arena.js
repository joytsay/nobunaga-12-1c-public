import {castMotion} from './techniques.js'
import {reach} from './ranges.js'
import {forge,mods,veiled,muted,botOrder} from './craft.js'
import {heroes,items,skillLevel,canJoin,defaultHero,itemCD,stackLimit,bonusStats,emptyBag,skillsOpen} from './heroes.js'
export const lanes=[[[112,886],[183,470],[360,175],[900,135],[1488,114]],[[112,886],[456,693],[800,500],[1144,307],[1488,114]],[[112,886],[700,865],[1240,825],[1417,530],[1488,114]]].map(l=>l.map(([x,y])=>({x,y})))
const reverseLanes=lanes.map(l=>[...l].reverse())
const path=(side,lane)=>(side?reverseLanes:lanes)[lane]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const clamp=(x,max)=>Math.min(max,Math.max(0,x))
const home=t=>lanes[1][t*4]
const passive=g=>500+Math.floor(g.tick/10)*6
const art=forge({skillHit,fx,heal,build})
export function gold(g){return g&&!g.winSide?Math.max(passive(g),...g.units.filter(u=>u.owner).map(u=>u.earned)):500}
function build(id,t,kind,pos,hp,atk,range,speed=0){
 return {id,t,kind,...pos,hp,max:hp,atk,range,speed,next:0,stun:0,guard:0,haste:0}
}
function startPos(id,t){
 let n=[0,-1,1,-2,2][id%5],p=home(t),s=t?-1:1
 // Stand just ahead of the keep, facing down the middle road.
 return {x:p.x+s*(93+14*n),y:p.y+s*(-53+24*n)}
}
function progression(){return {mana:276,capacity:276,level:1,xp:0,need:100,points:0,ranks:[1,1,1,1],attr:0,itemReady:[0,0,0,0],strikes:0,crimson:0,boost:0,thorns:0}}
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
function spawn(g,id,t,lane,hero,owner,earned){
 let h=heroes[hero]
 let u=build(id,t,'hero',home(t),h.hp,h.atk,h.range,h.speed)
 Object.assign(u,startPos(id,t))
 Object.assign(u,progression(),{hero,capacity:h.mp,mana:h.mp,perk:h.perk,lane,owner,earned,coins:earned,cd:[0,0,0,0],bag:emptyBag(),kills:0,deaths:0,assists:0,way:1})
 return u
}
function newGame(now){
 const g={roster:'map23',paired:true,tick:0,last:now,units:[],serial:20,effects:[],score:[0,0],winSide:0}
 for(let t=0;t<2;t++){
  g.units.push(build(10+t,t,'base',home(t),5800,155,208))
  for(let i=0;i<3;i++)g.units.push(build(12+t*3+i,t,'tower',path(t,i)[1],2450,125,194))
 }
 return g
}
// Seats 0..4 and 5..9 are stable while occupied. Retire outgoing projectiles,
// summons and tracked spells before another hero can reuse a seat.
function retire(g,u){
 const gone=new Set([u.id])
 for(const a of g.units)if(a.summoner===u.id)gone.add(a.id)
 g.units=g.units.filter(a=>!gone.has(a.id))
 g.effects=g.effects.filter(f=>!gone.has(f.from)&&!gone.has(f.to))
 for(const a of g.units){
  if(gone.has(a.focus))a.focus=null
  if(gone.has(a.charged?.from))delete a.charged
  if(a.zones)a.zones=a.zones.filter(z=>!gone.has(z.track))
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
export function prepareDrill(g,easy,round){
 const player=g.units.find(a=>a.owner)
 if(easy)g.trainingSide=player.t
 const bot=g.units.find(a=>a.kind==='hero'&&!a.owner)
 const pool=heroes.filter(h=>canJoin(h.face,bot.t)&&h.face!==player.hero)
 pool.sort((a,b)=>Number(a.side===2)-Number(b.side===2))
 const h=pool[round%pool.length]
 g.units[g.units.indexOf(bot)]={...spawn(g,bot.id,bot.t,bot.lane,h.face,null,500),rival:player.id}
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
export function shield(g,t){return g.units.filter(u=>u.t===t&&u.kind==='tower'&&u.hp>0).length===3}
function fx(g,u,v,type){
 const f={from:u.id,to:v.id,x:u.x,y:u.y,a:v.x,b:v.y,t:u.t,type,end:g.tick+6}
 g.effects.push(f)
 return f
}
// thru: share of a spell that reaches a magic-immune unit (1 = absolute damage).
function skillHit(g,u,v,f,amount,stun,thru=0){
 if(v.crimson>g.tick)return
 if(thru<1&&v.buffs?.length&&mods(g,v).immune){
  if(!thru)return
  amount*=thru;stun=0
 }
 if(art.blocks(g,v,f))return
 const hp=v.hp
 hit(g,u,v,amount,stun)
 if(hp>v.hp)(f.hits??=[]).push({x:v.x,y:v.y,damage:hp-v.hp})
}
function swing(g,u,v){
 if(u.buffs?.length&&mods(g,u).disarm)return
 let power=u.atk,bash=0
 if(u.kind==='hero'){
  const h=heroes[u.hero],pass=h.skills[3],r=u.ranks[3]-1
  if(u.boost>g.tick)power+=u.bonus||0
  if(u.triple>g.tick)power*=3
  if(u.fan)power*=.5
  if(u.fireArrow){
   const flame=skillLevel(u,1)
   if(u.mana>=flame.cost){power+=flame.power;u.mana-=flame.cost}
  }
  if(u.form>g.tick)power+=15
  // Deterministic independent rolls, also for replays and reconnects.
  let z=Math.imul(++u.strikes+u.id*99877,0x45d9f3b)
  z=Math.imul(z^(z>>>16),0x45d9f3b)
  const roll=((z^(z>>>16))>>>0)%100
  if(pass.passive&&u.level>=pass.level&&['AOcr','ANdb'].includes(pass.base)&&roll<pass.power[r])
   power*=h.model===2?2+.5*r:Number(pass.tips[r]?.match(/([0-9.]+)倍/)?.[1]||2)
  if(pass.base==='Aamk')power+=pass.power[r]
  if(pass.base==='AHbh'&&roll<pass.power[r]){power+=100+50*r;bash=4}
  if(pass.base==='ANde'&&roll<pass.power[r])power*=v.kind==='hero'?1.05:v.speed?1.25:1.2
  if(pass.base==='Aven'&&u.level>=6&&v.speed)v.charged={from:u.id,end:g.tick+70,power:pass.power[r]}
  if(v.kind==='hero'){
   const target=heroes[v.hero],def=target.skills[3],grade=v.ranks[3]-1
   const chance=target.legion?0:def.base==='AEev'?def.power[grade]*100:Number(def.tips[grade]?.match(/(\d+)%[^。]{0,6}閃避/)?.[1]||0)
   if(((z>>>7)%100)<chance&&![78,98].includes(h.model))power=0
  }
 }
 power=art.sharpen(g,u,v,power)
 // 雜賀 muskets (the hero and his 雜賀眾) fire a straight, fast shot instead of a lobbed arrow.
 const gun=u.gun||(u.kind==='hero'&&heroes[u.hero].model===55)
 const motion=u.range<=110?'cut':!u.speed||u.fireArrow?'fire':gun?'gun':u.kind==='hero'&&[58,116].includes(heroes[u.hero].model)?'spell':'bolt'
 const windup=u.kind==='hero'?Math.round(10*heroes[u.hero].hit):2
 const flight=motion==='cut'?windup:windup+(motion==='gun'?1:Math.min(2,Math.ceil(dist(u,v)/130)))
 // release: when the projectile leaves the hand, so it is drawn flying fast rather than crawling through the windup.
 g.effects.push({from:u.id,to:v.id,x:u.x,y:u.y,a:v.x,b:v.y,t:u.t,type:0,motion,
  power,bash,start:g.tick,release:g.tick+(motion==='cut'?Math.max(0,windup-2):windup),land:g.tick+flight,end:g.tick+flight+4})
 if(u.kind==='hero'&&(u.fan||heroes[u.hero].skills.some(s=>s.base==='Aroc'&&u.level>=s.level))){
  const base=g.effects.at(-1)
  for(const a of g.units.filter(a=>a.t!==u.t&&a.hp&&a!==v&&dist(a,u)<=u.range).slice(0,2))
   g.effects.push({...base,to:a.id,a:a.x,b:a.y})
 }else if(u.multi){
  const base=g.effects.at(-1)
  for(const a of g.units.filter(a=>a.t!==u.t&&a.hp&&a!==v&&dist(a,u)<=u.range).slice(0,u.multi-1))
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
  hit(g,u,v,f.power,f.bash,true)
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
 if(v.kind==='hero'&&heroes[v.hero].model===33)amount=Math.max(0,amount-10*v.ranks[2])
 // Minions remain useful against armies and structures. Keep player
 // summons and PvP skills separate from the AI damage budget.
 const wave=u.kind==='foot'&&u.expire==null
 if(wave&&v.kind==='hero')amount=Math.min(32,amount*.42)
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
 if(v.kind==='base'){g.winSide=u.t+1;return}
 if(v.kind==='hero'){v.crimson=v.boost=v.thorns=v.haste=v.triple=v.form=v.trail=0;v.sniper=false;v.speed=heroes[v.hero].speed;v.range=heroes[v.hero].range;art.fit(g,v);v.drive=null;v.deaths++;v.revive=g.tick+(v.perk===9?55:75);v.dest=null;v.focus=null;g.score[u.t]++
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
   if(!a.owner&&a.points)for(const i of [3,2,(a.level+a.id)%2,0,1,4])if(!learn(a,i))break
  }
 }
}
function heal(v,n){v.hp=Math.min(v.max,v.hp+n)}
function waves(g,u){
 const now=g.tick
 if(u.form===now){u.range=heroes[u.hero].range;u.speed=heroes[u.hero].speed}
 if(u.trail>now&&now%5===0)pulse(g,u,u,68,40,0,3).skill='A028'
 if(u.zones?.length){
  for(const zone of u.zones)if(zone.at<=now){
   const p=zone.track!=null?g.units.find(v=>v.id===zone.track&&v.hp):zone
   if(p){
    const wave=pulse(g,u,p,zone.radius,zone.damage,zone.stun,zone.type,zone.heal)
    wave.skill=zone.skill;wave.pulse=true;wave.remaining=zone.left
   }
   zone.at+=zone.every;zone.left--
  }
  u.zones=u.zones.filter(z=>z.left>0)
 }
 if(u.thorns===now){
  u.thorns=0
  thorns(g,u)
 }
 if(u.crimson>=now && (u.crimson-now)%10===0){
  const f=fx(g,u,u,3)
  f.skill='A0JJ';f.pulse=true
  for(const v of g.units)if(v.speed&&v.t!==u.t&&v.hp&&dist(u,v)<=reach(2,2))
   skillHit(g,u,v,f,250+115*(u.ranks[2]-1),0)
 }
}
function thorns(g,u,first=false){
 const p=u.thornAt||u,f=fx(g,u,p,2),r=u.ranks[1]-1
 f.thorns=true;f.count=45+5*r
 f.skill='A04O';f.pulse=!first
 if(first)f.castName='Spell Channel'
 for(const v of g.units)if(v.speed&&v.t!==u.t&&v.hp&&dist(p,v)<=530/3)
  skillHit(g,u,v,f,90+60*r,10+2*r)
 return f
}
function pulse(g,u,p,radius,damage,stun,type=3,restore=0){
 const f=fx(g,u,p,type)
 f.radius=radius
 for(const v of g.units)if(v.hp&&v.speed&&dist(p,v)<=radius){
  if(v.t!==u.t)skillHit(g,u,v,f,damage,stun)
  else if(restore)heal(v,restore)
 }
 return f
}
function cast(g,u,k,point){
 const now=g.tick,s=skillLevel(u,k),r=u.ranks[k]-1,id=s.id
 if(u.hp<=0||u.stun>now)return '目前無法行動'
 if(s.passive)return '這是被動技能'
 if(u.level<s.level)return s.name+'需要等級 '+s.level
 const free=s.aim&&u.buffs?.some(b=>b.free===id&&b.end>now)
 if(now<u.cd[k]&&!free)return '技能冷卻中'
 if(u.casting>now)return '目前無法行動'
 if(muted(g,u))return '目前無法施法'
 if(u.mana<s.cost&&!free)return '法力不足'
 if(s.aim){
  const at=art.aim(g,u,s,point)
  if(at.error)return at.error
  const done=art.perform(g,u,k,s,at)
  done.f.castName=castMotion(heroes[u.hero],s)
  if(!done.free){u.mana-=s.cost;u.cd[k]=now+Math.round(done.ticks)}
  u.casting=now+Math.max(1,done.free?2:Math.round(heroes[u.hero].cast*10))
  art.flowed(g,u,s.key==='T')
  return
 }
 const range=Math.max(u.range,Math.min(500,s.rng/3))
 // A unit picked with the mouse must be a live enemy in reach.
 const picked=Number.isSafeInteger(point?.target)?g.units.find(a=>a.id===point.target&&a.hp&&a.t!==u.t):null
 if(picked&&dist(picked,u)>range+20)return '目標超出施放距離'
 const v=picked||g.units.find(a=>a.id===u.focus&&a.hp&&a.t!==u.t&&dist(a,u)<=range)||closest(g,u,range)
 // Explicit ground targets come from the crosshair. Clamp on the host.
 const aimed=Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&(['AUcs','AOsh','AHbz','AEbl','AUin','ANrf','ANrc','ANsy','ANsi'].includes(s.base))
 let p=v||u
 if(aimed){
  const to={x:clamp(point.x,1570),y:clamp(point.y,970)}
  const f=Math.min(1,(s.base==='AEbl'?s.power/3:range)/(dist(u,to)||1))
  p={x:u.x+(to.x-u.x)*f,y:u.y+(to.y-u.y)*f}
 }
 const d=dist(p,u)||1,x=(p.x-u.x)/d,y=(p.y-u.y)/d
 const area=s.area/3,until=now+Math.round(10*(s.dur||10))
 const zone=(delay,left,every,radius,damage,stun=0,heal=0,track=null,center=p)=>{
  ;(u.zones??=[]).push({x:center.x,y:center.y,at:now+delay,left,every,radius,damage,stun,heal,track,type:3,skill:id})
 }
 const boost=(n,time=until)=>{u.boost=time;u.bonus=n}
 const step=(a,b,len)=>{u.x=clamp(u.x+a*len,1570);u.y=clamp(u.y+b*len,970)}
 let f
 if(id==='A04O'){
  u.thorns=now+8;u.thornAt={x:p.x,y:p.y};boost(50+30*r,now+25)
  f=thorns(g,u,true)
 }else if(id==='A0JJ'){
  u.crimson=now+80;f=fx(g,u,u,3)
 }else if(['AUcs','AOsh'].includes(s.base)){
  if(!v&&!aimed||p===u||!x&&!y)return '射程內沒有敵軍'
  const len=id==='A04T'?400:range
  f=fx(g,u,{x:u.x+len*x,y:u.y+len*y},1);f.line=true
  for(const a of g.units)if(a.hp&&a.t!==u.t){
   const dx=a.x-u.x,dy=a.y-u.y,along=dx*x+dy*y
   if(along>=0&&along<=len+1&&Math.abs(dx*y-dy*x)<=area)
    skillHit(g,u,a,f,s.power||400,0)
  }
  if(['A0AD','A097'].includes(id))step(x,y,len)
  if(id==='A0L0')zone(5,1,5,area,400)
 }else if(s.base==='AOsf'||s.base==='AOmi'){
  const clone=s.base==='AOmi',dog=id==='A0HE',count=clone?s.power:dog?1:2
  for(let i=0;i<count;i++){
   const pos={x:u.x+24*Math.cos(6.28*i/count),y:u.y+24*Math.sin(6.28*i/count)}
   const ally=build(g.serial++,u.t,'foot',pos,dog?1300:clone?Math.round(u.max*.4):500,clone?Math.round(u.atk*(count===9?.15:.3)):55,clone?u.range:dog?54:190,125)
   Object.assign(ally,{lane:u.lane,way:u.way,summoner:u.id,expire:now+10*(s.dur||30)})
   if(id==='A06H')ally.gun=true
   if(clone)ally.mirror=u.hero
   g.units.push(ally)
  }
  f=fx(g,u,u,2)
 }else if(['A080','A0BA','A00K','A08Y','A0DC','A01I','A0JD','A028','A0AC','A03K','A00W','A0HF','A0J7','A0J4','A0MC'].includes(id)||s.base==='AEme'){
  f=fx(g,u,u,2)
  if(s.base==='AEme'){u.form=now+200;u.haste=u.form;if(id==='A09W')u.range=700/3}
  if(id==='A080'||id==='A0BA'||id==='A01I')u.haste=until
  if(id==='A0BA')boost(240+60*r)
  if(id==='A00K'||id==='A08Y')boost(s.power)
  if(id==='A0DC')boost(45+15*r)
  if(id==='A01I'||id==='A0JD')u.guard=until
  if(id==='A028')u.trail=now+60
  if(id==='A0AC')u.triple=now+70
  if(id==='A03K'){
   u.sniper=!u.sniper;u.triple=0
   u.range=u.sniper?300:heroes[u.hero].range
   u.speed=heroes[u.hero].speed/(u.sniper?3:1)
  }
  if(id==='A00W')u.fireArrow=!u.fireArrow
  if(id==='A0MC')u.fan=!u.fan
  if(id==='A0HF')Object.assign(u,startPos(u.id,u.t),{dest:null,focus:null})
  if(id==='A0J7')f=pulse(g,u,u,area,0,0,2,s.power)
  if(id==='A0J4'){
   const a=aimed?p:u.dest||v||home(1-u.t),len=dist(u,a)||1
   step((a.x-u.x)/len,(a.y-u.y)/len,Math.min(s.power/3,len))
  }
 }else if(['A0HD','A04B','A08X','A03Y','A03V','A069'].includes(id)){
  f=pulse(g,u,u,area,id==='A069'?s.power*.5:s.power,0)
 }else if(['A0JO','A0JM','A094','A0J0','A040','A09E','A00A','A06P','A04J','A03T','A020','A02D','A0IL','A0JY','A0A4'].includes(id)){
  f=fx(g,u,p,3)
  switch(id){
   case 'A0JO':zone(2,6,8,area,85+25*r);break
   case 'A0JM':zone(2,45,2,100,85+35*r,5);break
   case 'A094':case 'A04J':zone(1,6,4,90,150+35*r,2);break
   case 'A0J0':zone(4,1,1,area,180+70*r);break
   case 'A040':zone(1,1,1,area,0,10*s.dur);break
   case 'A09E':zone(7,4,5,140,200+80*r,0,0,p.id);break
   case 'A00A':zone(3,1,1,area,s.power,3);break
   case 'A06P':
    zone(9,1,1,area,900+300*r)
    u.x=p.x;u.y=p.y
    break
   case 'A03T':zone(10,1,1,area,750+250*r);zone(20,10,10,area,40);break
   case 'A020':zone(1,12,5,150,110+30*r);break
   case 'A02D':zone(10,1,1,area,150+50*r);break
   case 'A0IL':zone(5,1,1,700/3,900+300*r);break
   case 'A0JY':zone(5,1,1,100,0,40);break
   case 'A0A4':zone(15,1,1,area,s.power,0,99999);break
  }
 }else{
  if(!v)return '射程內沒有敵軍'
  f=fx(g,u,v,1)
  const amt=({A07S:100+60*r,A0I1:200+80*r,A006:1300+400*r,A08R:250+70*r,A09N:90+90*r,A0CO:120+60*r,A01H:0})[id]??s.power
  const stun=['AHtb','ANfb','AUsl','Aens'].includes(s.base)?Math.round(s.dur*10):0
  skillHit(g,u,v,f,amt,stun)
  if(id==='A0IE'){heal(u,s.power);zone(5,5,5,18,s.power,0,0,v.id)}
  if(id==='A0CO')zone(10,6,10,15,s.power,0,0,v.id)
  if(['A07S','A04Z'].includes(id)&&v.speed){v.x=u.x+18*x;v.y=u.y+18*y}
  if(['A0I1','A00P','A07A'].includes(id))step(x,y,Math.max(0,d-22))
  if(id==='A08S'&&v.speed){v.x=clamp(v.x+x*95,1570);v.y=clamp(v.y+y*95,970)}
 }
 if(f){
  f.skill=id
  f.castName=castMotion(heroes[u.hero],s)
  if(id==='A0HF'||id==='A0J4'){f.a=u.x;f.b=u.y}
  if(id==='A03K'&&!u.sniper)f.castName='Morph Alternate'
  if(s.area&&!f.radius&&!f.line)f.radius=area
 }
 // Each extra rank shortens the cooldown, so skill points beat raw stats.
 u.mana-=s.cost;u.cd[k]=now+Math.max(1,Math.round(s.ticks*(1-.1*Math.min(3,Math.max(0,r)))))
 u.casting=now+Math.max(id==='A06P'?9:1,Math.round(heroes[u.hero].cast*10))
}
function buy(u,i){
 const [,cost,,gear]=items[i]
 if((u.bag[i]||0)>=stackLimit(i))return gear?'已擁有此裝備':'物品欄已滿'
 if(u.coins<cost)return '金錢不足'
 u.bag[i]=(u.bag[i]||0)+1;u.coins-=cost
 if(gear){
  u.atk+=gear.atk||0;u.max+=gear.hp||0;if(u.hp>0)u.hp+=gear.hp||0
  u.capacity+=gear.mp||0;u.mana+=gear.mp||0
  u.regen=(u.regen||0)+(gear.regen||0);u.mend=(u.mend||0)+(gear.heal||0)
 }
}
function use(g,u,i){
 if(!u.bag[i]||i>2)return '無法使用'
 if(!u.hp||u.stun>g.tick)return '目前無法行動'
 if(u.itemReady[i]>g.tick)return '物品冷卻中'
 if(i===0){
  if(u.hp===u.max&&u.mana===u.capacity)return '生命及法力已滿'
  heal(u,220+Math.round(u.max*.12));u.mana=Math.min(u.capacity,u.mana+80+Math.round(u.capacity*.1))
  fx(g,u,u,2)
 }else if(i===1){
  if(u.mana<100)return '法力不足'
  const victims=g.units.filter(a=>a.speed&&a.hp&&a.t!==u.t&&dist(a,u)<=200)
    .sort((a,b)=>dist(a,u)-dist(b,u)).slice(0,6)
  if(!victims.length)return '射程內沒有敵軍'
  u.mana-=100
  for(const a of victims)skillHit(g,u,a,fx(g,u,a,1),350,0)
 }else{
  u.haste=g.tick+100;fx(g,u,u,2)
 }
 art.flowed(g,u)
 u.bag[i]--;u.itemReady[i]=g.tick+itemCD[i]
}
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
 if(now%115===1)for(let t=0;t<2;t++)for(let lane=0;lane<3;lane++)for(let i=0;i<2;i++){
  let u=build(g.serial++,t,'foot',startPos([1,0,2][lane],t),285+Math.floor(now/100)+Math.floor(now/600)*50,42+Math.floor(now/600)*9,i?118:54,96)
  u.y+=(i*16-22)*(t?-1:1);u.x+=(i*8-44)*(t?-1:1);u.lane=lane;u.way=1;g.units.push(u)
 }
 for(let u of g.units){
  let hero=u.kind==='hero',ai=hero&&!u.owner
  const easy=ai&&g.trainingSide!=null&&u.t!==g.trainingSide
  if(hero&&now%10===0){
   u.earned+=6;u.coins+=6
   if(ai&&!easy&&u.level>=8&&now%50===0&&!u.bag[3])buy(u,3)
  }
  if(hero)art.tend(g,u)
  if(g.winSide)break
  if(u.hp<=0){
   if(hero&&u.revive<=now)Object.assign(u,startPos(u.id,u.t),{hp:u.max,mana:u.capacity,way:1,rotating:false,guard:now+25})
   continue
  }
  if(u.charged?.end>=now&&(u.charged.end-now)%10===0){
   const caster=g.units.find(a=>a.id===u.charged.from)
   if(caster&&caster.t!==u.t)skillHit(g,caster,u,fx(g,caster,u,1),u.charged.power,0)
   if(!u.hp)continue
  }
  if(hero)waves(g,u)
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
    u.x=clamp(u.x+u.drive.x*d,1570);u.y=clamp(u.y+u.drive.y*d,970)
    u.x=Math.max(30,u.x);u.y=Math.max(30,u.y)
    continue
  }
  if(u.dest){if(move(u,u.dest))u.dest=null;continue}
  // Summons stay with their hero: too far away (and not under a direct order) they drop the fight and catch up.
  const leader=u.summoner!=null&&g.units.find(a=>a.id===u.summoner&&a.hp>0)
  if(leader&&!u.post&&!u.ordered&&dist(u,leader)>260){u.focus=null;move(u,leader);continue}
  let v=u.focus!=null&&g.units.find(a=>a.id===u.focus&&a.hp>0&&!(a.t!==u.t&&veiled(g,a)))
  if(ai&&u.rotating&&road(u,lanes[u.lane]).distance<85)u.rotating=false
  if(!v){
   u.focus=null;u.ordered=false
   // ...and join in on whatever their hero is attacking.
   const mark=leader&&leader.focus!=null&&g.units.find(a=>a.id===leader.focus&&a.hp>0&&a.t!==u.t)
   if(mark&&dist(u,mark)<320)v=mark
   const wave=u.kind==='foot'&&u.expire==null
   if(!v){
   const search=ai?Math.max(easy?155:175,u.range):wave?Math.max(108,u.range):hero||!u.speed?u.range:151
   if(!u.rotating)v=closest(g,u,search,!u.speed||ai||wave)
   }
  }
  if(v){
   if(ai&&!v.owner)u.mark=null
   if(ai&&v.owner&&u.mark!==v.id){u.mark=v.id;u.react=now+(easy?14:9)+u.id%3}
   if(ai&&v.owner&&now<u.react)continue
   if(ai&&v.kind==='hero'&&now%10===u.id%10&&now>=(u.nextSkill||0)){
    // One cast per decision gives a human opponent time to react.
    const order=heroes[u.hero].legion?botOrder(g,u,v):dist(u,v)<reach(2,2)?[2,1,0]:dist(u,v)<reach(2,1)?[1,0]:[0]
    for(const k of order){
     if(u.cd[k]>now&&!u.buffs?.some(b=>b.free===heroes[u.hero].skills[k].id&&b.end>now))continue
     if(!cast(g,u,k)){
      u.nextSkill=now+(easy?55:38)+u.id%3
      break
     }
    }
   }
   if(dist(u,v)<=u.range){
    if(now>=u.next&&v.hp>0&&!(u.crimson>now)&&!(u.casting>now)){
     const aura=hero&&heroes[u.hero].skills[3].base==='AOae'?heroes[u.hero].skills[3]:null
     const bonus=(hero?(u.hero===0?.12*u.ranks[3]:u.haste>now?.25:0):0)+(aura?Number(aura.tips[u.ranks[3]-1].match(/(\d+)%/)?.[1]||0)/100:0)-(u.charged?.end>now?.4:0)+mods(g,u).as/100
     u.next=now+(hero?Math.max(Math.ceil(heroes[u.hero].hit*10)+1,Math.round(10/Math.max(.2,1+bonus))):Math.max(2,Math.round((u.rate||10)/Math.max(.2,1+bonus))))+(ai?(easy?6:4):0);swing(g,u,v)
    }
   }else if(u.speed)move(u,v)
  }else if(u.summoner!=null){
   // Idle summons hold their ordered post, or walk beside their hero (not down the lane to the hot spring).
   const spot=u.post||leader
   if(spot&&dist(u,spot)>(u.post?10:55))move(u,spot)
  }else if(ai||u.kind==='foot'){
   if(ai)u.mark=null
   let route=path(u.t,u.lane)
   if(u.way<4&&dist(u,route[u.way])<64)u.way++
   move(u,route[u.way])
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
   a.x=Math.max(30,Math.min(a.x,1570));a.y=Math.max(30,Math.min(a.y,970))
  }
 }
 g.units=g.units.filter(a=>a.hp>0||a.kind!=='foot')
}
// Convert already-running rooms before serving a cached view to a returning player.
export function migrateRoom(s){
 const g=s.game
 if(!g)return
 if(g.roster!=='map23')for(const u of g.units)if(u.kind==='hero'){
  const hero=defaultHero(u.t,u.id%5),h=heroes[hero]
  const player=s.players.find(p=>p.id===u.owner)
  if(player)player.hero=hero
  const refund=u.bag.reduce((n,q,i)=>n+q*(items[i]?.[1]||0),0)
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
// Hero orders that only touch the game, so hosts and clients can replay them.
export function order(g,u,c){
 if(c.type==='buy'&&Number.isInteger(c.i)&&items[c.i])return buy(u,c.i)
 if(c.type==='use'&&[0,1,2].includes(c.i))return use(g,u,c.i)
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
  else if(Number.isFinite(c.x)&&Number.isFinite(c.y)){a.post={x:Math.max(30,clamp(c.x,1570)),y:Math.max(30,clamp(c.y,970))};a.focus=null;a.ordered=false}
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
  if(!error)p.since=now
  return error
 }
 if(!g||g.winSide||p.slot==null)return
 let u=g.units.find(a=>a.owner===p.id)
 if(['buy','use','learn','cast','squad'].includes(c.type))return order(g,u,c)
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
  u.drive=null
 }
 if(c.type==='drive'&&u.hp>0&&Number.isFinite(c.dx)&&Number.isFinite(c.dy)){
  const d=Math.hypot(c.dx,c.dy)
  if(!Number.isFinite(d))return
  u.focus=null;u.dest=null
  if(d>.01)u.drive={x:c.dx/d,y:c.dy/d,end:g.tick+driveTicks}
 }
 if(c.type==='move'&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&u.hp>0){
  let enemy=g.units.find(a=>a.t!==u.t&&a.id===c.target&&a.hp>0)
  u.focus=enemy?.id??null;u.dest=enemy?null:{x:Math.max(30,clamp(c.x,1570)),y:Math.max(30,clamp(c.y,970))}
 }
 if(c.type==='hold'){u.focus=null;u.dest=null}
}
export function view(s,key){
 return {players:s.players.map(({key,seen,...p})=>p),me:s.players.find(a=>a.key===key)?.id,game:s.game,grant:gold(s.game)}
}
