// Runs the rules in moves.js on the shared 100 ms simulation. Everything kept on
// a unit is plain JSON, and every roll is a hash, so clients can replay it.
// moves.js speaks map units and seconds; the arena uses map units / 3 and ticks.
import {far} from './atlas.js'
import {moves} from './moves.js'
import {heroes,skillLevel} from './heroes.js'
import {items,relics,primary} from './gear.js'
import {lookOf} from './callups.js'
const ruleOf=id=>moves[id]||relics[id]
const forever=1e9,bounds={x:far,y:far}
const kit=u=>u.kind==='hero'&&!!heroes[u.hero]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const inside=p=>{p.x=Math.max(30,Math.min(bounds.x,p.x));p.y=Math.max(30,Math.min(bounds.y,p.y))}
const creep=v=>v.kind==='foot'&&v.summoner==null
const none=Object.freeze({as:0,ms:0,msf:0,atk:0,atkp:0,armor:0,dr:0,taken:0,evade:0,regen:0,regenp:0,hp:0,mp:0,low:0,deal:0,mdr:0,sure:0,multi:0,gun:0,skin:0,absorb:0,alt:0,spin:0,bane:null,giant:0,
 leech:0,mregen:0,steady:0,disarm:0,lured:0,spell:0,immune:0,silence:0,invul:0,veil:0,upkeep:0,echo:0,range:0,floor:0,rise:null,block:null,prime:null,after:null,brace:null,blast:null,crit:[],hit:[],burn:[],aura:[],counter:[],mshield:[],stride:[],last:[],hunt:[],flow:null,wake:null,
 miss:0,reach:0,agi:0,feast:0,grudge:null,ward:null,
 st:0,ag:0,it:0,all:0,flowing:0,seal:0,ether:0,sight:0,surge:null,gust:null,dull:[]})
const lists=['crit','hit','burn','aura','counter','mshield','stride','last','hunt','dull'],single=['surge','gust','flow','wake','range','floor','rise','block','prime','after','brace','blast','bane','grudge','ward']
function gather(m,stats,key,buff){
 for(const name in none){
  const x=stats[name]
  if(x==null)continue
  if(name==='hit')x.forEach((rule,i)=>m.hit.push({rule,key:key+i,buff}))
  else if(name==='burn')m.burn.push({...x,key,at:buff?.at??0})
  else if(lists.includes(name))m[name].push(x)
  else if(single.includes(name))m[name]=x
  else m[name]+=x
 }
}
// What he carries. Dodging and spell resistance of several items multiply; of
// burning armour, orbs and like-named auras only the strongest works. Read in item
// order, so that which slot a thing sits in never settles a tie.
function wear(g,u,m){
 let burn=null,orb=null;const auras={}
 u.bag.filter(Boolean).sort((a,b)=>a.i-b.i).forEach(q=>{
  const it=items[q.i]
  if(!it?.p)return
  const {burn:b,hit,aura,evade,mdr,...plain}=it.uses?{}:it.p(it.levels?it.L:q,u,has(g,u,it.id))
  gather(m,plain,it.id)
  if(evade)m.evade=100-(100-m.evade)*(100-evade)/100
  if(mdr)m.mdr=100-(100-m.mdr)*(100-mdr)/100
  if(b&&b.d>(burn?.d||0))burn=b
  for(const r of hit||[])if(!r.orb)m.hit.push({rule:r,key:it.id+'-0',salt:100+q.i*7});else if(it.cost>(orb?.cost||0))orb={cost:it.cost,rule:r,key:it.id+'-0',salt:100+q.i*7}
  if(aura)for(const side of ['ally','foe'])for(const k in aura[side]||{}){
   const tag=side+k,x=aura[side][k]
   if(Math.abs(x)>Math.abs(auras[tag]?.x||0))auras[tag]={x,rule:{r:aura.r,troop:aura.troop,worn:1,[side]:{[k]:x}}}
  }
 })
 if(burn)m.burn.push({...burn,key:'gear',at:0})
 if(orb){if(orb.rule.drink)m.leech+=orb.rule.drink;else m.hit.push(orb)}
 for(const k in auras)m.aura.push(auras[k].rule)
}
// Strength is 25 life and .05 a second, agility 2 % attack speed and .3 armour, intelligence
// 12 mana and .06 a second, the main one also 1 attack, as in the maps. Only what
// items add counts: a hero's own share is already in his level.
function embody(u,m){
 const s=m.st+m.all,a=m.ag+m.all,i=m.it+m.all
 m.st=s;m.ag=a;m.it=i
 m.hp+=25*s;m.regen+=.05*s;m.as+=2*a;m.armor+=.3*a;m.agi+=a;m.mp+=12*i;m.mregen+=.06*i
 m.atk+={STR:s,AGI:a,INT:i}[primary(heroes[u.hero])]
 // The field restores 8 mana a second; +150 % is half as much again on top of that.
 m.mregen+=8*m.flowing/100
}
// Everything a unit currently gets from learned passives and running effects.
export function mods(g,u){
 const own=kit(u),worn=own&&u.bag?.some(Boolean)
 if(!own&&!u.buffs?.length)return none
 const m={...none};for(const k of lists)m[k]=[]
 if(own){
  const h=heroes[u.hero]
  for(let i=0;i<h.skills.length;i++){
   const s=h.skills[i],spec=moves[s.id]
   if(spec?.p&&u.level>=s.level&&u.ranks[i]>0)gather(m,spec.p(s.v[Math.min(s.v.length,u.ranks[i])-1],u,h,s.cd[Math.min(s.v.length,u.ranks[i])-1],q=>has(g,u,q)),s.id)
  }
 }
 if(worn)wear(g,u,m)
 for(const b of u.buffs||[])if(b.end>g.tick)gather(m,b,b.id,b)
 if(own&&(m.st||m.ag||m.it||m.all||m.flowing))embody(u,m)
 for(const [low,pct,atk,armor] of m.last)if(u.hp<Math.max(low,u.max*pct/100)){m.atk+=atk;m.armor+=armor;m.raging=true}
 if(m.flow?.atk)m.atk+=Math.min(m.flow.cap,flow(g,u,m))*m.flow.atk
 for(const [,,cap] of m.stride)m.atk+=Math.min(cap,u.strode||0)
 return m
}
export const has=(g,u,id)=>!!u.buffs?.some(b=>b.id===id&&b.end>g.tick)
const veiledFrom=(g,u,a)=>a.t!==u.t&&veiled(g,a)
export const veiled=(g,u)=>!!u.buffs?.length&&u.buffs.some(b=>b.veil&&b.end>g.tick)&&!u.buffs.some(b=>b.seen&&b.end>g.tick)
// A flag carried by a running effect: spin, alt (the other form), air (lifted).
export const wears=(u,key,tick)=>u.buffs?.find(b=>b[key]&&b.end>tick)
export const sealed=(g,u)=>!!u.buffs?.length&&mods(g,u).seal>0
export const muted=(g,u)=>!!u.buffs?.length&&mods(g,u).silence>0
const flow=(g,u,m)=>m.flow&&u.flow&&g.tick-u.flow.t<=m.flow.s*10?u.flow.n:0
function roll(g,u,salt){
 let z=Math.imul(g.tick*31+u.id*99877+salt*7919+1,0x45d9f3b)
 z=Math.imul(z^(z>>>16),0x45d9f3b)
 return ((z^(z>>>16))>>>0)/4294967296
}

// Distance from a point to a stretch of ground.
const reachTo=(a,p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,f=Math.max(0,Math.min(1,((a.x-p.x)*dx+(a.y-p.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a.x-p.x-dx*f,a.y-p.y-dy*f)}

export function forge({skillHit,fx,heal,build,startPos}){
 const foes=(g,u,p,r,siege)=>g.units.filter(a=>a.t!==u.t&&a.hp>0&&(a.speed||siege)&&dist(a,p)<=r)
 const mates=(g,u,p,r)=>g.units.filter(a=>a.t===u.t&&a.hp>0&&a.speed&&dist(a,p)<=r)
 const between=(a,o,x,y,len,half)=>{const dx=a.x-o.x,dy=a.y-o.y,along=dx*x+dy*y;return along>=-6&&along<=len+1&&Math.abs(dx*y-dy*x)<=half}
 function buff(g,by,v,id,secs,stats,o={}){
  if(!v.speed||v.hp<=0)return false
  if(o.foe){const d=mods(g,v);if(d.invul||(d.immune&&!o.pure)||d.steady&&!o.pure&&(stats.dot||stats.ms<0||stats.disarm))return false}
  const tag=(o.foe?'-':'+')+Object.keys(stats).join()
  // A renewed burn keeps its beat; restarting it every second would never let it hurt.
  const old=stats.dot&&v.buffs?.find(b=>b.id===id&&b.tag===tag&&b.end>g.tick)
  v.buffs=(v.buffs||[]).filter(b=>b.id!==id||b.tag!==tag)
  v.buffs.push({...stats,id,tag,by:by.id,at:old?old.at:g.tick,end:secs===forever?forever:g.tick+Math.max(1,Math.round(secs*10)),...(o.foe?{foe:1}:{})})
  return true
 }
 const dot=(g,by,v,id,[d,s,hs])=>buff(g,by,v,id,v.kind==='hero'&&hs||s,{dot:d},{foe:true})
 // 法術護盾 swallows one directed spell, then rests.
 function blocks(g,v,f){
  if(v.kind!=='hero'||f?.type!==1||f.to!==v.id||f.pulse||f.line||f.motion)return false
  const {block:b,ward}=mods(g,v)
  if(ward&&g.tick>=(v.wardAt||0)){v.wardAt=g.tick+ward[2]*10;buff(g,v,v,'ward',ward[1],{mdr:ward[0]})}
  if(!b||g.tick<(v.blockAt||0))return false
  v.blockAt=g.tick+b[1]*10
  if(b[2])buff(g,v,v,'guard',b[3],{shield:b[2]})
  heal(v,b[0]);v.mana=Math.max(v.mana,Math.min(v.capacity,v.mana+b[0]))
  return true
 }
 // Life loss that can never kill.
 function wither(g,by,v,n){
  if(!mods(g,v).invul&&v.hp>1)v.hp=Math.max(1,v.hp-Math.round(n))
 }
 // One spell contact, shared by casts, lingering fields and on-hit rules.
 function touch(g,u,v,f,id,o){
  if(!v.speed){if(o.siege||o.raze)skillHit(g,u,v,f,o.d*(o.siege||0)+(o.raze||0),0);return}
  if(blocks(g,v,f))return
  let d=o.d||0,stun=o.stun||0
  if(o.wild&&creep(v))d+=o.wild
  if(o.lord&&v.kind==='hero')d*=o.lord
  if(o.max)d+=Math.max(v.max*o.max/100,v.kind==='hero'?0:o.least||0,o.floor||0)
  if(o.cur)d+=Math.max(o.least||0,v.hp*o.cur/100)
  if(o.after&&has(g,v,o.after[0])){if(o.after.length===2)stun=Math.max(stun,o.after[1]);else dot(g,u,v,id,o.after.slice(1))}
  const pure=!!o.pure
  if(o.foe)buff(g,u,v,id,v.kind!=='hero'&&o.troop||o.s||1,o.foe,{foe:true,pure})
  if(o.dot)dot(g,u,v,id,o.dot)
  if(d||stun)skillHit(g,u,v,f,d,Math.round(stun*10),pure||o.max&&!o.d?1:o.thru||0)
  if(o.flat)skillHit(g,u,v,f,o.flat,0,1)
 }
 // --- attacks ---
 function sharpen(g,u,v,power){
  const m=mods(g,u)
  if(m!==none){
   power=(power+m.atk)*(1+m.atkp/100)
   m.crit.forEach(([p,x,flat],i)=>{if(roll(g,u,11+i)*100<p+(m.flow?.crit?Math.min(m.flow.cap,m.flow.crit*flow(g,u,m)):0))power=power*x+(flat||0)})
   if(m.bane&&roll(g,u,9)*100<m.bane[0])power*=1+m.bane[v.kind==='hero'?2:v.speed?3:1]/100
   for(const b of u.buffs||[])if(b.veil===1)b.veil=0
  }
  const d=mods(g,v)
  if(m.spell&&d.immune)return 0
  if(m.miss&&roll(g,u,6)*100<m.miss)return 0
  return d.evade&&!m.sure&&roll(g,v,5)*100<d.evade?0:Math.max(0,power)
 }
 function landed(g,u,v,dealt=0){
  const m=mods(g,u)
  if(m===none)return
  if(m.leech)heal(u,dealt*m.leech/100)
  for(const b of u.buffs||[])if(b.blinks>0&&b.end>g.tick&&v.speed&&dist(u,v)*3>b.reach){
   const l=dist(u,v)||1;b.blinks--;u.x=v.x+(u.x-v.x)/l*20;u.y=v.y+(u.y-v.y)/l*20;inside(u)
  }
  const now=g.tick,spent=new Set()
  for(const {rule:r,key,buff:b,salt} of m.hit){
   if(r.lv&&u.level<r.lv||r.max&&(v.max<=u.max||!v.speed)||r.when&&!has(g,u,r.when))continue
   const tally=(u.tally??={})[key]??={n:0,t:0,s:0}
   tally.n++
   if(r.n&&tally.n%r.n||r.p&&roll(g,u,23+(salt??key.length)+tally.n)*100>=r.p)continue
   if(r.cost){if(u.mana<r.cost)continue;u.mana-=r.cost}
   let d=(r.d||0)+(r.k||0)*u.atk*(1+m.atkp/100)
   if(r.whole)d=dealt
   if(r.sap){const q=Math.min(r.sap,v.mana||0);if(q)v.mana-=q;d+=q;if(v.summoner!=null)d+=r.conj}
   if(r.arc){arc(g,u,v,null,'gear',r.arc[0],r.arc[1],0,r.arc[2]);continue}
   if(r.bite)d+=u.hp*r.bite/100
   if(r.same&&tally.on!==v.id){if(tally.on!=null)tally.s=0;tally.on=v.id}
   if(r.image){
    if(v.kind!=='hero'||now<(tally.at||0))continue
    tally.at=now+r.every*10
    levy(g,u,v,key,{hp:v.max,atk:v.atk*r.image[0]/100,range:v.range*3,s:r.image[2],mirror:v.hero,stats:{taken:r.image[1]-100}});continue
   }
   if(r.stack){tally.s=now-tally.t<=r.stack[2]*10?Math.min(r.stack[1],tally.s+r.stack[0]):0;tally.t=now;d+=tally.s}
   if(r.drain&&v.kind==='hero')v.mana=Math.max(0,v.mana-r.drain)
   const wide=r.r||(r.wide&&has(g,u,r.wide[0])?r.wide[1]:0),l=dist(u,v)||1,id=b?.id??key.slice(0,-1)
   const f=(r.n||r.p||r.once||r.line)&&(r.line||wide||r.once)?fx(g,u,v,r.line?1:3):{}
   if(f.end&&b&&moves[b.id]?.c){f.skill=b.id;f.pulse=true}
   if(f.end&&wide)f.radius=wide/3
   if(f.end&&r.line){f.line=true;f.a=u.x+(v.x-u.x)/l*r.line/3;f.b=u.y+(v.y-u.y)/l*r.line/3}
   let hitList=r.line?foes(g,u,u,r.line/3).filter(a=>between(a,u,(v.x-u.x)/l,(v.y-u.y)/l,r.line/3,30)):wide?foes(g,u,v,wide/3):[v]
   if(r.k&&r.r&&!r.whole)hitList=hitList.filter(a=>a!==v)
   const thru=r.pure||r.max?1:r.thru||(r.half&&has(g,u,r.half)?.5:0)
   for(const a of hitList)touch(g,u,a,f,r.pile?id+u.id:id,{d:d+(a===v&&r.core||0),wild:r.wild,max:r.max||(a.speed?r.part:0),cur:a.speed?r.cur:0,least:r.floor,foe:r.foe,s:r.s,dot:r.dot,stun:r.stun,thru,pure:r.pure,siege:r.siege})
   if(b&&(r.once||r.times)){
    b.used=(b.used||0)+1
    if(r.last&&b.used===r.times)for(const a of foes(g,u,v,r.last.r/3))touch(g,u,a,f,id,{stun:r.last.stun})
    if(r.once||b.used>=r.times)spent.add(b)
   }
  }
  for(const b of spent)b.hit=b.hit.filter(r=>!r.once&&!r.times)
  if(m.grudge&&has(g,v,'grudge'+u.id)&&now>=(u.grudgeAt||0)){
   v.buffs=v.buffs.filter(b=>b.id!=='grudge'+u.id)
   skillHit(g,u,v,{},nimble(u,m)*m.grudge[1],0,1);heal(u,u.max*m.grudge[2]/100)
   u.grudges=(u.grudges||0)+1
   if(u.grudges>=m.grudge[3]){u.grudges=0;u.grudgeAt=now+m.grudge[4]*10}
  }
  if(m.flow?.charge){
   const n=flow(g,u,m)
   if(n>=m.flow.need){touch(g,u,v,{},'pA06N',{d:n/m.flow.unit*m.flow.d,pure:true});u.flow.n=0}
  }
 }
 const nimble=(u,m)=>{const h=heroes[u.hero];return h.agi+h.grow[1]*(u.level-1)+m.agi}
 // --- incoming damage ---
 function temper(g,u,v,amount,attack){
  const a=mods(g,u),d=mods(g,v)
  const armor=d.armor+(v.kind==='hero'?heroes[v.hero].armor:0)
  if(a===none&&d===none&&!armor)return amount
  if(d.invul)return 0
  // 毫髮無傷: blows glance off and spells heal.
  if(d.absorb){if(!attack)heal(v,amount);return 0}
  if(d.ether){if(attack)return 0;amount*=1.33}
  if(d.skin)amount=Math.max(0,amount-d.skin)
  if(attack)d.dull.forEach(([p,n],i)=>{if(roll(g,v,41+i)*100<p)amount=Math.max(0,amount-n)})
  if(d.mdr&&!attack)amount*=1-Math.min(100,d.mdr)/100
  let x=a.deal+(v.hp>u.hp?a.giant:0)
  for(const [id,pct] of a.hunt)if(has(g,v,id))x+=pct
  amount*=1+x/100
  if(attack&&armor&&!a.spell)amount*=armor>0?1/(1+.06*armor):2-.94**-armor
  amount*=(1+d.taken/100)*(1-Math.min(90,d.dr)/100)*(1-d.low/100*(1-v.hp/v.max))
  if(d.flow?.dr&&!d.flow.below&&flow(g,v,d))amount*=1-d.flow.dr/100
  if(d.flow?.dr&&v.hp<v.max*d.flow.below/100)amount*=1-Math.min(d.flow.cap,d.flow.dr*flow(g,v,d))/100
  if(d.brace&&v.hp<v.max*d.brace[1]/100)amount*=1-d.brace[0]/100
  for(const [pct,per] of d.mshield){const s=Math.min(amount*pct/100,v.mana*per);v.mana-=s/per;amount-=s}
  if(!attack)for(const b of v.buffs||[])if(b.shield>0&&b.end>g.tick){const s=Math.min(b.shield,amount);b.shield-=s;amount-=s}
  return amount
 }
 function suffered(g,u,v,amount,attack){
  for(const b of v.buffs||[])if(b.doom&&b.by===u.id)b.sum=(b.sum||0)+amount
  if(amount>0&&v.buffs?.some(b=>b.doze||b.calm))v.buffs=v.buffs.filter(b=>!b.doze&&!b.calm)
  const sore=v.kind==='hero'&&amount>0&&u.t!==v.t?mods(g,v).grudge:null
  if(sore&&v.hp>0)buff(g,v,u,'grudge'+v.id,sore[0],{mark:1},{foe:true,pure:true})
  if(!attack||v.hp<=0)return
  for(const c of mods(g,v).counter)if(g.tick-(v.parried??-99)>=c.cd*10){
   v.parried=g.tick
   for(const a of foes(g,v,v,c.r/3))skillHit(g,v,a,{},c.d,0)
  }
 }
 function fell(g,v){
  for(const b of v.buffs||[])if(b.spawn){
   const by=g.units.find(a=>a.id===b.by)
   if(by&&v.kind==='foot')levy(g,by,v,b.id,{hp:b.spawn[0],atk:45,range:128,s:b.spawn[1]})
  }
  for(const b of v.buffs||[])if(b.bounty&&b.end>g.tick){const by=g.units.find(a=>a.id===b.by),n=b.bounty[v.kind==='hero'?1:0];if(by){by.coins+=n;by.earned+=n}}
  const blast=v.kind==='hero'&&mods(g,v).blast
  if(blast){
   Object.assign(fx(g,v,v,3),{skill:'pA0HM',pulse:true,radius:blast[0]/3})
   for(const a of foes(g,v,v,blast[0]/3)){wither(g,v,a,a.max*blast[1]/100);if(a.mana>0)a.mana*=1-blast[2]/100}
  }
  if(!v.buffs?.length&&!kit(v))return
  v.buffs=[];v.strode=0;v.hold=0
  if(v.kind==='hero')fit(g,v)
 }
 function slain(g,by,v){const n=by?.kind==='hero'&&by.hp>0&&mods(g,by).feast;if(n)heal(by,v.max*n/100)}
 // 忠之極意: a killing blow puts the hero in a holy light instead.
 function spared(g,v){
  if(v.kind!=='hero')return false
  const r=mods(g,v).rise
  if(!r||g.tick<(v.riseAt||0))return false
  v.riseAt=g.tick+r[6]*10;v.hp=1;v.stun=g.tick+r[0]*10;v.dest=v.drive=null
  v.buffs=(v.buffs||[]).filter(b=>!b.foe)
  buff(g,v,v,'pA0RQ',r[0],{invul:1,risen:r})
  return true
 }
 // --- upkeep ---
 function fit(g,u){
  const m=mods(g,u),h=u.kind==='hero'?heroes[u.hero]:null
  if(m===none&&!u.fitted)return m
  const hp=Math.round(m.hp)-(u.xhp||0),mp=Math.round(m.mp)-(u.xmp||0)
  if(hp){u.xhp=(u.xhp||0)+hp;u.max+=hp;if(u.hp>0)u.hp=Math.max(1,Math.min(u.max,u.hp+Math.max(0,hp)))}
  if(mp){u.xmp=(u.xmp||0)+mp;u.capacity+=mp;u.mana=Math.min(u.capacity,u.mana+Math.max(0,mp))}
  if(u.speed){
   const base=h?h.speed:(u.gait??=u.speed)
   const pace=m.floor*145/300
   u.speed=m.ms<=-100?.01:Math.max(base*.1,pace,Math.min(base*1.9,(base+m.msf*145/300)*(1+m.ms/100)))
  }
  if(h)u.range=Math.round((m.range?m.range/3:h.range)+m.reach/3)
  u.fitted=m!==none
  return m
 }
 function refresh(g,u){
  const now=g.tick
  if(!u.buffs?.length&&!u.fitted&&!kit(u))return
  for(const b of [...(u.buffs||[])]){
   const by=g.units.find(a=>a.id===b.by)
   if(b.slide&&b.end>=now){
    const q={x:u.x+b.slide[0],y:u.y+b.slide[1]};inside(q)
    if(b.air||!g.units.some(a=>!a.speed&&a.hp>0&&dist(a,q)<(a.kind==='base'?69:42))){u.x=q.x;u.y=q.y;u.dest=null}
   }
   if((now-b.at)%10===0&&now>b.at&&now<=b.end&&by){
    if(b.soft)wither(g,by,u,Math.max(b.dot,u.max*(b.dotp||0)/100))
    else if(b.dot)skillHit(g,by,u,{},b.dot,0)
    if(b.tether&&b.end>now)skillHit(g,by,u,{},Math.min(b.tether[1],dist(by,u)*3*b.tether[0]),0,1)
   }
   if(b.end<=now){
    u.buffs=u.buffs.filter(a=>a!==b)
    if(b.fetch&&by?.hp>0){u.x=by.x+20;u.y=by.y+20;inside(u);u.dest=null;u.buffs=u.buffs.filter(a=>!a.foe);heal(u,u.max*b.fetch/100)}
    if(b.warp){Object.assign(u,startPos(u.id,u.t),{dest:null,focus:null});Object.assign(fx(g,u,u,2),{skill:b.id,pulse:true})}
    if(b.risen){
     const [,pct,mana,r,stun,safe]=b.risen
     u.stun=0;u.hp=Math.round(u.max*pct/100);u.mana=u.capacity*mana/100
     const f=Object.assign(fx(g,u,u,3),{skill:'pA037',pulse:true,radius:r/3})
     for(const a of foes(g,u,u,r/3))touch(g,u,a,f,'pA0RQ',{stun,pure:true})
     buff(g,u,u,'pA0RQs',safe,{invul:1})
    }
    if(b.doom&&by)skillHit(g,by,u,fx(g,by,u,1),(b.sum||0)*b.doom[0]+b.doom[1],0,1)
   }
   if(b.leash&&by&&(by.hp<=0||dist(by,u)*3>b.leash))u.buffs=u.buffs.filter(a=>a!==b)
   if(u.hp<=0)return
  }
  if(u.buffs?.length||u.kind==='hero'){
   const m=mods(g,u),beat=(now+u.id)%10===0
   if(m.stride.length){
    const [step,gain]=m.stride[0],p=u.trod||u
    u.paced=(u.paced||0)+dist(p,u)*3;u.trod={x:u.x,y:u.y}
    while(u.paced>=step){u.paced-=step;u.strode=(u.strode||0)+gain}
   }else if(u.trod){delete u.trod;u.strode=u.paced=0}
   if(beat&&(m.regen||m.regenp))heal(u,m.regen+u.max*m.regenp/100)
   if(beat&&m.mregen&&u.capacity)u.mana=Math.max(u.mana,Math.min(u.capacity,u.mana+m.mregen))
   if(m.steady)u.stun=0
   if(m.lured){
    const base=g.units.find(a=>a.kind==='base'&&a.t===u.t),b=u.buffs.find(b=>b.lured)
    if(!base||now-b.at>=b.least*10&&dist(base,u)*3<b.lured)u.buffs=u.buffs.filter(q=>q!==b)
    else{u.dest={x:base.x,y:base.y};u.drive=null;u.focus=null}
   }
   if(m.upkeep&&beat){u.mana-=m.upkeep;if(u.mana<=0){u.mana=0;u.buffs=u.buffs.filter(b=>!b.upkeep)}}
   if(beat&&m.gust){const near=foes(g,u,u,m.gust.r/3),v=near[Math.floor(roll(g,u,77)*near.length)];if(v){fx(g,u,v,1).pulse=true;wither(g,u,v,m.gust.d)}}
   if(beat&&m.sight)spy(g,u,m.sight/3,1.1)
   for(const b of m.burn)if((now-b.at)%10===9){
    const f=moves[b.key]?.c?Object.assign(fx(g,u,u,3),{skill:b.key,pulse:true,radius:b.r/3}):{}
    for(const a of foes(g,u,u,b.r/3))skillHit(g,u,a,f,b.d,0)
   }
   if((now+u.id)%5===0)for(const a of m.aura){
    // Auras of items count once, however many people carry one.
    const id=a.worn?'worn':'aura'+u.hero,k=a.worn&&Object.keys(a.ally||a.foe)[0]
    const beaten=v=>k&&v.buffs?.some(b=>b.id==='worn'&&b.end>now&&Math.abs(b[k]||0)>Math.abs((a.ally||a.foe)[k])&&!!b.foe===!!a.foe)
    if(a.ally)for(const v of mates(g,u,u,a.r/3))if((!a.troop||v.kind!=='hero')&&!beaten(v))buff(g,u,v,id,.7,a.ally)
    if(a.foe)for(const v of foes(g,u,u,a.r/3))if(!beaten(v))buff(g,u,v,id,.7,a.foe,{foe:true})
   }
  }
  fit(g,u)
 }
 const spy=(g,u,r,secs)=>{for(const v of foes(g,u,u,r))if(v.buffs?.some(b=>b.veil===1))buff(g,u,v,'seen',secs,{seen:1},{foe:true,pure:true})}
 // Lingering ground effects outlive their caster unless they must be channelled.
 function tend(g,u){
  if(!u.fields?.length)return
  const now=g.tick
  const tied=u.fields.some(z=>z.locked&&z.end>now)
  if(u.hold>now&&(u.hp<=0||!tied&&(u.stun>now||u.owner&&(u.dest||u.drive&&now<=u.drive.end))))u.hold=0
  u.fields=u.fields.filter(z=>{
   if(live(z))return true
   // Channelled ground breaks open when it ends, however early.
   if(z.finale&&z.beats&&u.hp>0){
    const f=Object.assign(fx(g,u,z,3),{skill:z.skill,pulse:true,radius:z.r/3})
    for(const v of foes(g,u,z,z.r/3))touch(g,u,v,f,z.skill,{d:Math.min(z.finale[1],z.beats*z.finale[0]),thru:.5})
   }
   return false
  })
  function live(z){
   if(z.hold&&!(u.hold>now)||z.leash&&dist(z,u)*3>z.leash||z.end<now)return false
   if(z.track!=null){const p=g.units.find(a=>a.id===z.track&&a.hp>0);if(!p)return false;z.x=p.x;z.y=p.y}
   if(z.fly){z.x+=z.dx*z.fly/30;z.y+=z.dy*z.fly/30}
   if(z.boom!=null){
    // Out at 500 a second, then back to the hand that threw it.
    if(now<z.from)return true
    z.pts??=[z.x,z.y]
    if(z.boom>0){z.x+=z.dx*50/3;z.y+=z.dy*50/3;z.boom-=50}
    else{const d=dist(u,z)||1;if(d<18||u.hp<=0)return false;const f=Math.min(1,17.4/d);z.x+=(u.x-z.x)*f;z.y+=(u.y-z.y)*f}
   }
   if(z.seek){
    const p=foes(g,u,z,250).sort((a,b)=>dist(a,z)-dist(b,z))[0],d=p&&dist(p,z)
    if(d>4){z.x+=(p.x-z.x)/d*z.seek/30;z.y+=(p.y-z.y)/d*z.seek/30}
   }
   if(z.trap){
    if(z.arm&&now<z.from+z.arm*10||!foes(g,u,z,(z.sense||z.r)/3).some(a=>z.any||a.kind==='hero'))return true
    z.trap=0;z.at=now+Math.round((z.delay||0)*10)
   }
   while(z.left>0&&z.at<=now){
    z.at+=z.every*10
    if(beat(g,u,z)!==false)z.left--
    else if(!z.wait)z.left--
   }
   return z.left>0&&!g.winSide
  }
 }
 function beat(g,u,z){
  const n=z.left,R=z.r/3;let p=z,spots=[z]
  if(z.selfheal){heal(u,z.selfheal);Object.assign(fx(g,u,u,2),{skill:z.skill,pulse:true});return true}
  if(z.crew){levy(g,u,u,z.skill,{hp:u.max,atk:u.atk*z.crew[0]/100,range:u.range*3,s:z.crew[2],mirror:u.hero,stats:{taken:z.crew[1]-100}});return true}
  if(z.jump){u.x=z.x;u.y=z.y;inside(u);u.dest=null}
  if(z.gaps)z.at=g.tick+z.gaps[z.gaps.length-n]
  if(z.link){
   // 光鍊: longer hurts more, shorter binds longer.
   const v=g.units.find(a=>a.id===z.only&&a.hp>0);if(!v)return true
   const len=Math.min(z.link[1],dist(u,v)*3),f=Object.assign(fx(g,u,v,1),{skill:z.skill,pulse:true})
   touch(g,u,v,f,z.skill,{d:len*z.link[0],foe:{ms:-100},s:z.link[2]*(1-.8*len/z.link[1])});return true
  }
  if(z.finale)z.beats=(z.beats||0)+1
  if(z.trail){
   // Fire stays wherever he walked, ten seconds a patch.
   z.pts=(z.pts||[]).filter(q=>g.tick-q[2]<z.trail*10)
   if(z.left*z.every>z.trail&&u.hp>0)z.pts.push([Math.round(u.x*10)/10,Math.round(u.y*10)/10,g.tick])
   const legs=z.pts.map((q,i)=>{const e=z.pts[i+1]||q;return [{x:q[0],y:q[1]},{x:e[0],y:e[1]}]})
   const f=legs.length&&n%2?Object.assign(fx(g,u,legs.at(-1)[1],3),{skill:z.skill,pulse:true,remaining:n,radius:R,line:true,x:legs[Math.max(0,legs.length-7)][0].x,y:legs[Math.max(0,legs.length-7)][0].y}):{}
   if(f.end&&legs.length>8)Object.assign(fx(g,u,legs[legs.length-8][1],3),{skill:z.skill,pulse:true,remaining:n+100,radius:R,line:true,x:legs[0][0].x,y:legs[0][0].y})
   for(const v of foes(g,u,u,1e4))if(legs.some(([a,b])=>reachTo(v,a,b)<=R))touch(g,u,v,f,z.skill,{d:z.d})
   return true
  }
  if(z.boom!=null){
   const was={x:z.pts[0],y:z.pts[1]},f=Object.assign(fx(g,u,z,3),{skill:z.skill,pulse:true,remaining:n,radius:R,x:was.x,y:was.y})
   for(const v of foes(g,u,z,1e4))if(dist(v,z)<=R)touch(g,u,v,f,z.skill,{d:z.d})
   z.pts=[z.x,z.y];return true
  }
  if(z.arc){const v=g.units.find(a=>a.id===z.track);if(v)arc(g,u,v,null,z.skill,z.arc[0],z.d,z.arc[1],z.arc[2]);return true}
  if(z.flock){
   // Birds, spirits or arrows: each flies at one enemy, few enough on any one of them.
   const near=foes(g,u,z,z.pick/3).filter(a=>!mods(g,a).immune),mark=near.find(a=>a.id===z.mark),took={}
   if(!near.length)return true
   for(let i=0;i<z.flock;i++){
    const open=mark?[mark]:near.filter(a=>a.hp>0&&(took[a.id]||0)<(z.each||99))
    if(!open.length)break
    const v=open[Math.floor(roll(g,u,n*50+i)*open.length)],hp=v.hp
    const f=took[v.id]?{}:Object.assign(fx(g,u,v,1),{skill:z.skill,pulse:true,remaining:n})
    took[v.id]=(took[v.id]||0)+1;touch(g,u,v,f,z.skill,{d:z.d})
    if(z.leech)heal(u,(hp-v.hp)*z.leech)
   }
   return true
  }
  if(z.pick){
   const near=foes(g,u,z,z.pick/3).filter(a=>!mods(g,a).immune).sort((a,b)=>(z.prefer?has(g,b,z.prefer)-has(g,a,z.prefer):0)||dist(a,z)-dist(b,z))
   if(!near.length)return false
   spots=[p=near[z.wait||z.prefer&&has(g,near[0],z.prefer)?0:Math.floor(roll(g,u,n)*near.length)]]
  }
  if(z.scatter){
   const a=roll(g,u,n)*6.2832,d=Math.sqrt(roll(g,u,n+500))*z.scatter/3
   spots=[p={x:z.x+Math.cos(a)*d,y:z.y+Math.sin(a)*d}]
  }
  if(z.orbit){
   const [count,far,turn]=z.orbit
   spots=Array.from({length:count},(_,i)=>{const a=(g.tick*turn/10+i*360/count)*Math.PI/180;return {x:z.x+Math.cos(a)*far/3,y:z.y+Math.sin(a)*far/3}})
  }
  const f=z.quiet&&n%z.quiet?{}:Object.assign(fx(g,u,z.beam||z.lanes?{x:z.x+z.dx*z.len/3,y:z.y+z.dy*z.len/3}:p,3),
   {skill:z.skill,pulse:true,remaining:n,radius:z.orbit?z.orbit[1]/3:z.lanes?z.spread/6:z.beam?z.r/6:R},z.beam||z.lanes?{line:true}:{},z.beam&&z.dy!=null&&z.track==null?{x:z.x,y:z.y}:{})
  const strike=(v,k=1)=>{
   const was=v.hp
   touch(g,u,v,f,z.skill,{...z,d:z.d*k,siege:z.siege})
   if(z.sap){heal(u,was-v.hp);const q=Math.min(z.sap,v.mana||0);if(q>0){v.mana-=q;u.mana=Math.max(u.mana,Math.min(u.capacity,u.mana+q))}}
   if(z.pull&&v.speed&&!mods(g,v).immune){v.x=z.x;v.y=z.y;inside(v)}
  }
  if(z.lanes){
   // Each rider or blade takes its own random track through the band.
   for(let i=0;i<z.lanes;i++){
    const side=(roll(g,u,n*40+i)-.5)*z.spread/3,o={x:z.x-z.dy*side,y:z.y+z.dx*side}
    for(const v of foes(g,u,z,z.len/3+z.spread/6))if(between(v,o,z.dx,z.dy,z.len/3,z.width/6))strike(v)
   }
  }else if(z.beam){
   for(const v of foes(g,u,z,z.len/3+80,z.siege||z.raze))if(between(v,z,z.dx,z.dy,z.len/3,R/2+(v.speed?0:25)))strike(v)
  }else for(const o of spots){
   let hits=foes(g,u,o,R,z.siege||z.raze)
   if(z.only!=null)hits=hits.filter(v=>v.id===z.only)
   if(z.rim)hits=hits.filter(v=>dist(v,o)>R-35)
   if(z.unique)hits=hits.filter(v=>!z.seen?.includes(v.id))
   if(z.hero||z.cap)hits.sort((a,b)=>(b.kind==='hero')-(a.kind==='hero')||dist(a,o)-dist(b,o))
   if(z.hero)hits=hits.filter((v,i)=>!i||v.kind!=='hero')
   if(z.cap)hits=hits.slice(0,z.cap)
   for(const v of hits){strike(v,z.near?1-.7*dist(v,o)/R:1);if(z.unique)(z.seen??=[]).push(v.id)}
  }
  if(z.mate)for(const v of z.own?(dist(u,z)<=R?[u]:[]):mates(g,u,z,R))buff(g,u,v,z.skill,z.s,z.mate)
  if(z.mendp)for(const v of mates(g,u,z,R))heal(v,v.max*z.mendp/100)
  if(z.mend)for(const v of mates(g,u,z,R))heal(v,z.mend)
  if(z.clean)for(const v of mates(g,u,z,R))if(v.kind==='hero')v.buffs=v.buffs?.filter(b=>!b.foe)
 }
 // Lightning that leaps from one enemy to the next.
 function arc(g,u,a,f,id,n,dmg,grow,jump,stun=0,o={}){
  const seen=[];let from=u
  for(let i=0;a&&i<n;i++){
   const leg=!f||i?Object.assign(fx(g,from,a,1),{skill:id,pulse:true}):f
   touch(g,u,a,f||leg,id,{...o,d:dmg*(1+grow/100)**i,stun:i&&!o.daze?0:stun})
   seen.push(a);from=a
   a=foes(g,u,from,jump/3).filter(b=>!seen.includes(b)).sort((b,c)=>dist(b,from)-dist(c,from))[0]
  }
 }
 function levy(g,u,p,id,o){
  const now=g.tick,a=build(g.serial++,u.t,'foot',{x:p.x,y:p.y},o.hp,Math.round(o.atk),o.range<=200?54:Math.round(o.range/3),o.pace?o.pace*145/300:125)
  Object.assign(a,{lane:u.lane,way:u.way,summoner:u.id,expire:now+(o.s?Math.round(o.s*10):36000),src:o.src||id})
  const look=o.mirror?null:lookOf(o.src)?o.src:lookOf(id)?id:null
  if(look){a.look=look;a.rank=Math.max(0,(u.ranks?.[heroes[u.hero].skills.findIndex(s=>s.id===look)]||1)-1)}
  if(o.rate)a.rate=o.rate*10
  if(o.stats||o.rooted)buff(g,u,a,id,forever,{...o.stats,...(o.rooted?{ms:-100}:{})})
  if(o.mirror!=null&&o.mirror!==false)a.mirror=o.mirror===true?u.hero:o.mirror
  if(o.multi)a.multi=o.multi
  if(o.gun)a.gun=true
  if(o.swift)buff(g,u,a,id,o.s,{as:o.swift})
  inside(a);g.units.push(a)
  return a
 }
 // --- casting ---
 function aim(g,u,s,point){
  const spec=ruleOf(s.id),v=s.v,extra=spec.far&&u.level>=16?v[spec.far]:0
  const range=spec.map?2*far:Math.max(u.range,Math.min(500,(s.rng+extra)/3)),out={range}
  if(spec.t==='self')return out
  const live=a=>a.hp>0&&a.speed&&(a.t===u.t||!veiled(g,a))
  const asked=Number.isSafeInteger(point?.target)?g.units.find(a=>a.id===point.target&&live(a)):null
  const spot=Number.isFinite(point?.x)&&Number.isFinite(point?.y)?{x:point.x,y:point.y}:null
  const nigh=(t,at)=>g.units.filter(a=>(a.t===u.t)===t&&live(a)&&(!t||a.kind==='hero')).sort((a,b)=>dist(a,at)-dist(b,at))[0]
  if(spec.t==='any'){
   const mate=asked?asked.t===u.t&&asked:spot&&nigh(true,spot),foe=spot&&nigh(false,spot)
   if(mate&&dist(mate,u)<=range+20&&(asked||dist(mate,spot)<45&&(!foe||dist(mate,spot)<dist(foe,spot)))){out.w=mate;return out}
  }
  if(spec.t==='ally'){
   const pool=g.units.filter(a=>a.t===u.t&&live(a)&&a.kind==='hero'&&(!spec.all||a!==u||spec.all>1)&&(spec.all||dist(a,u)<=range+20))
   out.w=asked&&asked.t===u.t&&(spec.all||dist(asked,u)<=range+20)?asked:spot?pool.sort((a,b)=>dist(a,spot)-dist(b,spot))[0]:pool.sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
   out.w??=u
   return out
  }
  if(asked&&asked.t!==u.t){
   if(dist(asked,u)>range+20)return {error:'目標超出施放距離'}
   out.v=asked
  }
  const near=()=>g.units.filter(a=>a.t!==u.t&&live(a)&&dist(a,u)<=range).sort((a,b)=>(a.id===u.focus?-1e4:0)+dist(a,u)-(b.id===u.focus?-1e4:0)-dist(b,u))[0]
  if(spec.t==='any'){out.v??=near();if(!out.v)out.w=u;return out}
  if(spec.t==='unit'){out.v??=near();return out.v?out:{error:'射程內沒有敵軍'}}
  if(spot){inside(spot);const f=Math.min(1,range/(dist(u,spot)||1));out.p={x:u.x+(spot.x-u.x)*f,y:u.y+(spot.y-u.y)*f}}
  else{const a=out.v||near();if(a)out.p={x:a.x,y:a.y}}
  if(!out.p&&spec.open)out.p={x:u.x,y:u.y}
  if(!out.p||!spec.open&&spec.t==='line'&&dist(out.p,u)<.5)return {error:'射程內沒有敵軍'}
  return out
 }
 function perform(g,u,k,s,at,slot){
  const now=g.tick,spec=ruleOf(s.id),id=s.id,v=s.v,h=heroes[u.hero],p=at.p||at.v||u
  const d=dist(p,u)||1,x=(p.x-u.x)/d,y=(p.y-u.y)/d,ti=h.skills.findIndex(q=>q.key==='T')
  let main=null
  const emit=(q,type,r)=>{
   if(!main){main=fx(g,u,q,type);main.skill=id}
   else if(q!==u){main.a=q.x;main.b=q.y;main.type=type}
   if(r)main.radius=Math.max(main.radius||0,Math.min(300,r/3))
   return main
  }
  const strikeAll=(list,f,o)=>{for(const a of list)touch(g,u,a,f,id,o)}
  const uses=u.buffs?.find(b=>b.free===id&&b.end>now)
  const body=mods(g,u)
  const m={g,u,s,slot,L:spec.L||0,dx:x,dy:y,v:at.v,w:at.w,p,r:Math.min(s.cost0,u.ranks[k])-1,hi:u.level>=16,free:uses?uses.count=(uses.count||0)+1:0,
   far:Math.min(at.range*3,s.rng),
   show:()=>emit(u,2),
   gap:a=>dist(a,u)*3,
   str:()=>h.str+h.grow[0]*(u.level-1)+body.st,agi:()=>h.agi+h.grow[1]*(u.level-1)+body.ag,int:()=>h.int+h.grow[2]*(u.level-1)+body.it,
   power:()=>u.atk,keen:()=>nimble(u,mods(g,u)),
   wise:(base,cap)=>u.level>=16?Math.min(v[cap],Math.round(base+m.int())):base,
   ult:()=>ti>=0&&u.level>=h.skills[ti].level&&u.ranks[ti]>0?Math.min(h.skills[ti].v.length,u.ranks[ti])-1:-1,
   tv:i=>m.ult()<0?0:h.skills[ti].v[m.ult()][i],
   lore:(i,j)=>u.ranks[i]<1?0:h.skills[i].v[Math.min(h.skills[i].v.length,u.ranks[i])-1][j],
   has:q=>has(g,u,q),marked:(a,q)=>has(g,a,q),raging:()=>!!mods(g,u).raging,
   shades:()=>g.units.some(a=>a.summoner===u.id&&a.mirror!=null&&a.hp>0),
   nova(r,dmg,stun=0,o={}){
    const c=o.at||u,f=emit(c,3,r)
    let list=foes(g,u,c,r/3,o.siege||o.raze).filter(a=>a.id!==o.skip)
    if(o.cap)list=list.sort((a,b)=>dist(a,c)-dist(b,c)).slice(0,o.cap)
    strikeAll(list,f,{...o,d:dmg,stun})
    if(o.away)for(const a of list)if(a.kind==='hero'){const l=dist(a,u)||1;buff(g,u,a,id,o.away[1],{slide:[(a.x-u.x)/l*o.away[0]/30/o.away[1],(a.y-u.y)/l*o.away[0]/30/o.away[1]],disarm:1,silence:1},{foe:true})}
    if(o.pull)for(const a of list)if(!mods(g,a).immune){const l=dist(a,u)||1;if(l>22){a.x=u.x+(a.x-u.x)/l*22;a.y=u.y+(a.y-u.y)/l*22}}
    return f
   },
   line(len,wide,dmg,stun=0,o={}){
    len=Math.min(500,len/3)
    const f=emit({x:u.x+x*len,y:u.y+y*len},1);f.line=true
    let list=foes(g,u,u,len+60).filter(a=>between(a,u,x,y,len,(o.taper?o.taper[0]+(o.taper[1]-o.taper[0])*Math.min(1,dist(a,u)/len):wide)/6+6))
    if(o.cap)list=list.sort((a,b)=>dist(a,u)-dist(b,u)).slice(0,o.cap)
    strikeAll(list,f,{...o,d:dmg,stun})
    if(o.each)list.forEach(a=>o.each(a))
    if(o.shove)for(const a of list)if(!mods(g,a).immune){a.x+=x*o.shove/3;a.y+=y*o.shove/3;inside(a)}
    return f
   },
   strike(dmg,stun=0,foe=null,secs=1,o={}){
    const f=emit(at.v,1),extra={}
    if(o.spawn)extra.spawn=o.spawn
    if(o.tether)extra.tether=o.tether
    touch(g,u,at.v,f,id,{d:dmg,stun,foe:foe||o.spawn||o.tether?{...foe,...extra}:null,s:secs,dot:o.dot,pure:o.pure})
    return f
   },
   chain(n,dmg,grow,jump,stun=0,o={}){
    const f=emit(at.v,1);arc(g,u,at.v,f,id,n,dmg,grow,jump,stun,o)
    return f
   },
   volley:(count,secs,len,width,dmg)=>m.field({every:.25,left:Math.round(secs*4),lanes:Math.max(1,Math.round(count/secs/4)),len,width,r:len,spread:s.area>100?s.area:300,d:dmg}),
   wall:(n,len,r,o)=>m.field({...o,beam:1,len,r}),
   field(o){
    const c=o.turn?{x:p.x+y*o.len/6,y:p.y-x*o.len/6}:o.at||(o.fly||o.beam||o.lanes||o.boom!=null||spec.t==='self'?u:p),{at:_,side,delay=0,...rest}=o
    const every=o.every,left=o.left??Math.max(1,Math.floor(o.span/every))
    const z={...rest,delay,every,left,x:c.x-(side?y*side/3:0),y:c.y+(side?x*side/3:0),dx:o.turn?-y:x,dy:o.turn?x:y,skill:id,
     from:now+Math.round(delay*10),at:now+Math.max(1,Math.round((delay||(o.fly?every:.1))*10)),end:now+Math.ceil(((o.trap||0)+(o.wait||0)+delay+every*left)*10)+15}
    if(o.follow!=null){z.track=o.follow;delete z.follow}
    ;(u.fields??=[]).push(z)
    if(o.hold){u.hold=now+Math.ceil(((o.delay||.1)+every*(left-1))*10)+1;u.dest=u.drive=null}
    const f=emit(o.fly||o.beam||o.lanes?p:c,o.track!=null?2:3,o.scatter||o.r)
    if(o.beam||o.lanes)f.line=true
    return f
   },
   // Drags the first unit it meets back to him. Allies come unharmed.
   hook(len,half,dmg,pure){
    const a=g.units.filter(a=>a!==u&&a.hp>0&&a.speed&&!veiledFrom(g,u,a)&&between(a,u,x,y,Math.min(500,len/3),half/3)).sort((a,b)=>dist(a,u)-dist(b,u))[0]
    const f=emit(a||{x:u.x+x*len/3,y:u.y+y*len/3},1)
    if(!a){f.line=true;return f}
    if(a.t!==u.t)touch(g,u,a,f,id,{d:dmg,pure})
    if(a.hp>0&&(pure||a.t===u.t||!mods(g,a).immune)){a.x=u.x+x*18;a.y=u.y+y*18;inside(a);a.dest=null}
    return f
   },
   // Thrown back over time, until something solid is in the way.
   shove(a,len,secs){if(a.hp>0&&!mods(g,a).immune)buff(g,u,a,id,secs,{slide:[x*len/30/secs,y*len/30/secs]},{foe:true})},
   lift(a,secs,high){buff(g,u,a,id,secs,{invul:1,air:high,ms:-100,silence:1,disarm:1},{foe:true,pure:true})},
   flight(secs){buff(g,u,u,id,secs,{invul:1,air:4.4,slide:[(p.x-u.x)/secs/10,(p.y-u.y)/secs/10]});u.dest=u.drive=null},
   wait(secs){u.hold=now+Math.round(secs*10);u.dest=u.drive=null;return m.show()},
   drop(q){u.buffs=u.buffs?.filter(b=>b.id!==q)},
   // Second key of a form (定點爆破, 毒矢襲...): the same button, without cost, while it lasts.
   finish(){u.buffs=u.buffs.filter(b=>b.free!==id)},
   sting(n,q=at.v){skillHit(g,u,q,main||{},n,0,1)},
   slay(){const f=emit(at.v,1);skillHit(g,u,at.v,f,1e6,0,1);return f},
   through(){u.x=at.v.x+x*22;u.y=at.v.y+y*22;inside(u);u.dest=null;u.focus=at.v.id},
   join(w){u.x=w.x+18;u.y=w.y+18;inside(u);u.dest=null},
   reel(a){if(mods(g,a).immune)return;const l=dist(a,u)||1;a.x=u.x+(a.x-u.x)/l*20;a.y=u.y+(a.y-u.y)/l*20;inside(a);a.dest=null},
   mark(a,q,secs){buff(g,u,a,q,secs,{mark:1},{foe:true})},
   lend(a,secs,stats){buff(g,u,a,id,secs,stats)},
   near:r=>foes(g,u,u,r/3),round:(q,r)=>foes(g,u,q,r/3),kin:r=>mates(g,u,u,r/3),
   // For items: a second effect on the target, true sight, someone to stand beside, someone to give up.
   curse(secs,stats){buff(g,u,at.v,id+'c',secs,stats,{foe:true,pure:true})},
   reveal(r,secs){spy(g,u,r/3,secs);return m.show()},
   friend:q=>g.units.filter(a=>a.t===u.t&&a.hp>0&&a.kind!=='hero').sort((a,b)=>dist(a,q)-dist(b,q))[0]||u,
   offering:r=>mates(g,u,u,r/3).filter(a=>a.kind==='foot').sort((a,b)=>b.hp-a.hp)[0],
   luck:n=>roll(g,u,n),
   // Every n-th cast of this skill returns 0.
   count(n){const c=u.casts??={};c[id]=(c[id]||0)+1;return c[id]%n},
   // A charge that a passive gathers every ten seconds: its numbers, or nothing.
   charge(q){const i=h.skills.findIndex(a=>a.id===q);if(u.ranks[i]<1)return null;const r=h.skills[i].v[Math.min(h.skills[i].v.length,u.ranks[i])-1];if(now<(u.chargeAt||0))return null;u.chargeAt=now+r[2]*10;return r},
   stoke(q,n){((u.tally??={})[q+'0']??={n:0,t:0,s:0}).s=n;Object.assign(u.tally[q+'0'],{t:now,on:null})},
   spend(n){if(m.free>=n-1)m.finish()},
   // 自我奉獻: whoever stands near shares every spell of hers.
   devote(f){for(const a of mates(g,u,u,500/3)){heal(a,a.max*.05);if(a.capacity)a.mana=Math.max(a.mana,Math.min(a.capacity,a.mana+a.capacity*.04))}return f},
   blink(){u.x=p.x;u.y=p.y;inside(u);u.dest=null},
   swap(){const a=at.v,q={x:u.x,y:u.y};if(mods(g,a).immune)return;u.x=a.x;u.y=a.y;a.x=q.x;a.y=q.y;u.dest=a.dest=null},
   coin(n){u.coins+=n;u.earned+=n},
   rob(n){const q=Math.min(n,Math.max(0,at.v.coins||0));if(q){at.v.coins-=q;u.coins+=q}},
   cleanse(a=u){a.buffs=a.buffs?.filter(b=>!b.foe)},
   purge(a){a.buffs=[]},
   troop:()=>creep(at.v),bound:()=>mods(g,at.v).ms<=-100,
   immune:()=>!!mods(g,at.v).immune,
   lords(secs,stats,mana){for(const a of mates(g,u,u,33333))if(a.kind==='hero'){m.refill(a,mana);if(stats)buff(g,u,a,id,secs,stats)}return m.show()},
   crew:q=>g.units.filter(a=>a.summoner===u.id&&a.src===q&&a.hp>0),
   self(secs,stats){buff(g,u,u,id,secs,stats);return m.show()},
   toggle(stats){
    if(has(g,u,id))u.buffs=u.buffs.filter(b=>b.id!==id)
    else buff(g,u,u,id,forever,stats)
    return m.show()
   },
   allies(r,secs,stats,mend=0,cap=99){
    for(const a of mates(g,u,u,r/3).sort((a,b)=>(b.kind==='hero')-(a.kind==='hero')).slice(0,cap)){if(secs)buff(g,u,a,id,secs,stats);if(mend)heal(a,mend)}
    return m.show()
   },
   bless(secs,stats,mend=0,tag=id){buff(g,u,at.w,tag,secs,stats);if(mend)heal(at.w,mend);return emit(at.w,2)},
   around(q,r,pct){for(const a of mates(g,u,q,r/3))if(a!==u)heal(a,a.max*pct/100)},
   heal(n){heal(u,n)},refill(w,n){if(w.capacity)w.mana=Math.max(w.mana,Math.min(w.capacity,w.mana+n))},
   pay(part){u.hp=Math.max(1,Math.round(u.hp*(1-part)))},
   burn(n){if(at.v.mana==null||mods(g,at.v).immune)return 0;const q=Math.min(n,at.v.mana);at.v.mana-=q;return q},
   execute(pct){if(at.v.hp>at.v.max*pct/100)return;const f=emit(at.v,1);skillHit(g,u,at.v,f,1e6,0,1);return f},
   doom(w,secs,part,flat){buff(g,u,w,id,secs,{doom:[part,flat]},{foe:true,pure:true})},
   dash(len){u.x+=x*len/3;u.y+=y*len/3;inside(u);u.dest=null},
   leap(){u.x=at.v.x-x*18;u.y=at.v.y-y*18;inside(u);u.dest=null;u.focus=at.v.id;return m.show()},
   push(len){
    const a=at.v,q={x:a.x+x*len/3,y:a.y+y*len/3},want={...q}
    if(mods(g,a).immune)return false
    inside(q)
    const wall=g.units.some(b=>!b.speed&&b.hp>0&&dist(b,q)<(b.kind==='base'?69:42))
    a.x=q.x;a.y=q.y
    return wall||dist(q,want)>1
   },
   tide(len){u.tide={x:u.x,y:u.y,dx:x,dy:y,len:len/3,at:now}},
   surf(){const q=u.tide,age=q?(now-q.at)/12:9;if(age<=1){u.x=q.x+q.dx*q.len*age;u.y=q.y+q.dy*q.len*age;inside(u);u.tide=null}},
   pride(stats){if(u.level>=h.skills[3].level&&u.ranks[3]>0)buff(g,u,u,h.skills[3].id+k,5,stats)},
   // The map puts 魔鏡 on a fifth key. Here it is set down with his next spell.
   glass(){
    if(!(u.glass?.end>now)&&now>=(u.glassAt||0)){
     const q=p!==u?p:foes(g,u,u,267)[0]||u
     u.glass={x:q.x,y:q.y,end:now+80};u.glassAt=now+150
    }
    return u.glass?.end>now?u.glass:null
   },
   onLine:(q,len,wide)=>between(q,u,x,y,Math.min(500,len/3),wide/6+20),
   summon(n,o){
    if(o.renew)for(const a of m.crew(id))a.hp=0
    const old=g.units.filter(a=>a.summoner===u.id&&a.src===(o.src||id)&&a.hp>0)
    if(o.cap&&old.length>=o.cap){
     if(!o.s){for(const a of old)a.hp=a.max;return m.show()}
     for(const a of old)a.hp=0
    }
    const c=o.at||u
    for(let i=0;i<n;i++)levy(g,u,{x:c.x+(o.spread?o.spread/3*Math.sqrt(roll(g,u,i+60)):30)*Math.cos(6.2832*i/n+.5),y:c.y+(o.spread?o.spread/3*Math.sqrt(roll(g,u,i+60)):30)*Math.sin(6.2832*i/n+.5)},id,o)
    return m.show()
   }
  }
  const f=spec.c(m,v)||main||m.show()
  // The cast itself must be the newest effect: hops and hits come before it.
  g.effects=g.effects.filter(e=>e!==f);g.effects.push(f)
  return {f,free:!!uses,ticks:Math.max(1,s.ticks-(spec.cut&&u.level>=16?v[spec.cut]*10:0)-(spec.less?m.tv(spec.less-1)*10:0))}
 }
 // Casting any skill or using an item feeds the "per cast" passives.
 function flowed(g,u,ult=false){
  const m=mods(g,u),now=g.tick
  if(m===none)return
  for(const q of u.bag||[]){const n=q&&items[q.i].charge;if(n)q.n=Math.min(n,(q.n||0)+1)}
  if(m.surge&&u.mana>=m.surge.cost){
   u.mana-=m.surge.cost
   const f=Object.assign(fx(g,u,u,3),{pulse:true,radius:m.surge.r/3})
   for(const a of foes(g,u,u,m.surge.r/3))touch(g,u,a,f,'surge',{d:m.surge.d})
  }
  if(m.flow)u.flow={n:(u.flow&&now-u.flow.t<=m.flow.s*10?u.flow.n:0)+(m.flow.charge||1),t:now}
  if(m.prime)buff(g,u,u,m.prime.id+now,m.prime.s,{hit:[{...m.prime.hit,once:1}]})
  if(m.after)buff(g,u,u,m.after.id,m.after.s,m.after.stats)
  for(const b of u.buffs||[])if(b.blinks!=null&&b.at<now)b.blinks++
  if(m.echo&&!ult)heal(u,u.max*m.echo/100)
  if(m.wake&&u.glass?.end>now)for(const a of mates(g,u,u.glass,m.wake[0]/3))buff(g,u,a,'wake'+u.hero,2,{ms:m.wake[1]})
 }
 return {sharpen,landed,temper,suffered,fell,slain,spared,blocks,refresh,tend,aim,perform,flowed,fit}
}
// Bots skip a skill that would do nothing from where they stand.
export function botOrder(g,u,v){
 return [3,2,1,0].filter(i=>{
  const s=skillLevel(u,i),spec=moves[s.id]
  if(!spec?.c||u.level<s.level||!u.ranks[i]||spec.solo||spec.sw&&has(g,u,s.id))return false
  return spec.t!=='self'||dist(u,v)<=Math.max(u.range,Math.min(170,s.area/3||120))
 })
}
