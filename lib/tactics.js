// Judgement of the computer heroes: when to fight, whom, and when to leave.
// Part of the shared simulation, so it only reads the game and uses no chance.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const hero=a=>a.kind==='hero'&&a.hp>0
const wave=a=>a.kind==='foot'&&a.expire==null&&a.hp>0
const might=a=>(.25+a.hp/a.max)*(8+a.level)

export function tactics({home,shield,veiled,move,eat}){
 // In reach of an enemy tower or keep that has none of our soldiers to shoot at.
 function exposed(g,u,p=u,margin=14){
  return g.units.some(o=>!o.speed&&o.t!==u.t&&o.hp>0&&dist(o,p)<o.range+margin&&!g.units.some(a=>a.t===u.t&&wave(a)&&dist(a,o)<o.range))
 }
 // One step, unless it leads under such a tower.
 function step(g,u,to){
  const d=dist(u,to)||1,k=Math.min(1,24/d)
  if(exposed(g,u,{x:u.x+(to.x-u.x)*k,y:u.y+(to.y-u.y)*k}))return false
  move(u,to)
  return true
 }
 // Changing roads across country: around the tower in the way, not up to it and no further.
 function skirt(g,u,to){
  const o=g.units.filter(o=>!o.speed&&o.t!==u.t&&o.hp>0).sort((a,b)=>dist(a,u)-dist(b,u))[0]
  if(!o)return false
  const d=dist(u,o)||1,nx=(u.x-o.x)/d,ny=(u.y-o.y)/d,s=(to.x-u.x)*-ny+(to.y-u.y)*nx<0?-1:1
  return step(g,u,{x:u.x+(-ny*s+nx*.35)*40,y:u.y+(nx*s+ny*.35)*40})
 }
 // Our side against theirs around a spot: above 1 we are stronger.
 function odds(g,u,p=u){
  let us=0,them=0
  for(const a of g.units)if(hero(a)&&dist(a,p)<300){
   if(a.t===u.t)us+=might(a)
   else if(!veiled(g,a))them+=might(a)
  }
  return them?us/them:9
 }
 const nearly=(u,v)=>v.hp<u.atk*3
 // Ground that burns. People need a moment to notice, so do they.
 function peril(g,u){
  for(const a of g.units)if(a.t!==u.t&&a.fields)for(const z of a.fields)
   if(z.d>0&&z.r&&!z.len&&g.tick>=z.from&&dist(u,z)<z.r/3+8)return z
 }
 // Survival first. True when this tick is spent on it.
 function retreat(g,u,easy){
  const now=g.tick,part=u.hp/u.max,base=home(u.t),there=dist(u,base)<150
  const foes=g.units.filter(a=>hero(a)&&a.t!==u.t&&!veiled(g,a)&&dist(a,u)<330)
  const siege=!shield(g,u.t)&&g.units.some(a=>a.t!==u.t&&a.hp>0&&a.speed&&dist(a,base)<380)
  if(u.flee){
   if(part>.85||siege&&part>.45){u.flee=false;u.way=1}
  }else if(!there&&!siege){
   const kill=foes.length===1&&nearly(u,foes[0])&&foes[0].hp/foes[0].max<part&&!exposed(g,u,foes[0])
   if(!kill&&(part<(easy?.22:.3)||!easy&&part<.5&&foes.length&&odds(g,u)<.6))u.flee=true
  }
  if(part<.6&&now%5===0)eat(g,u)
  if(u.flee){
   u.mark=null
   // Cornered at the spring he fights back, otherwise he rests.
   if(there)return !foes.some(a=>dist(a,u)<=u.range)
   move(u,base)
   return true
  }
  if(!easy){
   const z=peril(g,u)
   if(!z)u.alarm=0
   else if(!u.alarm)u.alarm=now
   else if(now-u.alarm>=5){
    const d=dist(u,z),away=d>1?{x:u.x+(u.x-z.x)/d*40,y:u.y+(u.y-z.y)/d*40}:base
    if(step(g,u,away))return true
   }
  }
  if(exposed(g,u,u,2)){move(u,base);return true}
  return false
 }
 // Whom to attack: a hero when it pays, otherwise the soldier about to fall.
 function pick(g,u,range){
  const bold=odds(g,u)
  let best=null,low=1e5
  for(const v of g.units){
   if(v.t===u.t||v.hp<=0)continue
   const d=dist(u,v)
   if(d>range&&!(v.kind==='base'&&d<330)||veiled(g,v)||v.kind==='base'&&shield(g,v.t))continue
   if(d>u.range&&exposed(g,u,v))continue
   let rank=d
   if(v.kind==='base')rank-=400
   else if(v.kind==='hero'){
    // Resting at his own spring he heals faster than he is hurt.
    rank+=dist(v,home(v.t))<160&&!nearly(u,v)?160:bold>=.8||nearly(u,v)?-230-200*(1-v.hp/v.max):160
    if(g.units.some(a=>a!==u&&a.t===u.t&&hero(a)&&(a.mark===v.id||a.focus===v.id)))rank-=50
   }else if(v.kind==='tower')rank-=150
   else if(wave(v))rank-=v.hp<=u.atk*1.1?190:90
   if(rank<low){low=rank;best=v}
  }
  return best
 }
 // Archers and casters back off from a swordsman while the next shot is being readied.
 function kite(g,u,v){
  if(u.range<150||v.kind!=='hero'||v.range>=150||dist(u,v)>95||g.tick>=u.next)return false
  const d=dist(u,v)||1
  return step(g,u,{x:u.x+(u.x-v.x)/d*40,y:u.y+(u.y-v.y)/d*40})
 }
 // A friend fights close by and together we would win.
 function assist(g,u){
  let best=null,low=470
  for(const v of g.units){
   if(!hero(v)||v.t===u.t||veiled(g,v))continue
   const d=dist(u,v)
   if(d<low&&g.units.some(a=>a!==u&&a.t===u.t&&hero(a)&&dist(a,v)<200)&&!exposed(g,u,v)&&odds(g,u,v)+.5>1.1){best=v;low=d}
  }
  return !!best&&step(g,u,best)
 }
 return {retreat,pick,kite,assist,step,skirt}
}
