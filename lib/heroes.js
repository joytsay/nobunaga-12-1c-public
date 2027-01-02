import {mapUnits} from './map121.js'
import {seasoned} from './map163.js'
import {legion} from './map170.js'
import {guests} from './guests.js'
import {items,emptyBag,refusal,quote,resale,itemTimer} from './gear.js'
export {items,emptyBag,refusal,quote,resale,itemTimer}
import {moves} from './moves.js'
export const teams=['織田軍','聯合軍']
// Square crests cut from art/team{A,B,C}.jpg: 0 織田軍, 1 聯合軍, 2 中立.
// 3 is 酒池肉林軍, drawn guests who, like the neutral heroes, may join either army.
export const emblem=side=>'/emblem-'+side+'.webp'
// The map stores abilities in combat order, which varies by hero. Keep the
// original indices for CD, targeting and upgrades. Unbound passives occupy
// the remaining slots in map order (including heroes with two passives).
function skillSlots(skills){
 const unbound=skills.flatMap((skill,i)=>skill.key?[]:[i])
 return ['W','E','R','T'].map(key=>{
  const found=skills.findIndex(s=>s.key===key)
  const i=found<0?unbound.shift():found
  return {key,i,skill:skills[i]}
 })
}
// The map's HV random pools are inclusive, 1–48 and 32–82.
// Their overlap is the set of neutral heroes offered in the two ports.
// P17.0C heroes come after the 23 from 12.1c: a hero's index is saved in rooms.
const spells=h=>['Spell','Spell Slam','Spell Throw','Spell Channel','Attack Slam','Attack'].filter(n=>h.clips.includes(n))
// How a skill is aimed, and from how far, comes from its rule.
const ruled=s=>{
 const spec=moves[s.id]
 return {...s,map:!!spec?.map,aim:spec?.c&&spec.t,rng:spec?.r?s.v.map(v=>typeof spec.r==='function'?spec.r(v):spec.r):spec?.t==='self'?s.rng.map(()=>0):s.rng}
}
const recruits=[...legion,...guests].map(h=>({...h,legion:true,skills:h.skills.map((s,i)=>{const pool=spells(h);return {...ruled(s),anim:s.passive?'':pool[i%pool.length]}})}))
const numbers=t=>(t.match(/\d+(?:\.\d+)?/g)||[]).map(Number)
// Models, clips and sides of the first 23 come from the 12.1c map; everything
// that counts in battle comes from version 16.3B2.
const veterans=mapUnits.map(({skills:_,...body})=>{
 const h=seasoned.find(q=>q.name===body.name),flat=s=>s.cost.map(()=>0)
 return {...body,hp:h.hp,mp:h.mp,atk:h.atk,armor:h.armor,move:h.move,range:h.range,str:h.str,agi:h.agi,int:h.int,grow:h.grow,innate:h.innate,
  skills:h.skills.map((s,i)=>{const pool=spells(body);return ruled({dur:flat(s),power:flat(s),art:null,anim:s.passive?'':pool[i%pool.length],...s,v:s.tips.map(numbers)})})}
})
// Base armour is listed for the 16.3B2 heroes. The P17.0C data was taken without it: there it
// follows from agility (.3 each) less what the listed heroes fall short of that on average.
export const heroes=[...veterans,...recruits].map((h,face)=>({
 ...h,armor:h.armor??Math.max(0,Math.round(.3*h.agi-3.3)),face,slots:skillSlots(h.skills),side:h.side??(h.slot<32?0:h.slot>48?1:2),r:2,perk:6,
 range:h.range===128?83:Math.round(h.range/3),speed:145*h.move/300,
 kit:[...h.skills.slice(0,3).map(s=>s.name),...h.skills.slice(0,3).map(s=>s.tips[0])],
 trait:[h.skills[3].name,h.skills[3].tips[0]]
}))
export const campNames=[...teams,'中立','酒池肉林軍'],free=side=>side>1
export const canJoin=(id,t)=>Number.isInteger(id)&&!!heroes[id]&&(t===0||t===1)&&(free(heroes[id].side)||heroes[id].side===t)
export const nativeTeam=id=>heroes[id]?.side===1?1:0
export const defaultHero=(t,seat=0)=>heroes.filter(h=>h.side===t)[seat%5].face
export const skillLevel=(u,i)=>{
 const s=heroes[u.hero].skills[i],l=Math.max(0,Math.min(s.cost.length,u.ranks[i])-1)
 return {...s,cost:s.cost[l],ticks:Math.round(s.cd[l]*10),rng:s.rng[l],area:s.area[l],power:s.power[l],dur:s.dur[l],v:s.v?.[l],cost0:s.cost.length,tip:s.tips[l]||s.tips[0]}
}
export const portrait=(i=0)=>({backgroundImage:'url(/btn-'+heroes[i].art+'.png)',backgroundSize:'cover',backgroundPosition:'center'})
// 黃十字：technique points left after (or instead of) skills.
export const bonusStats={max:10,hp:70,mp:40,atk:3}
// The yellow cross opens only when every unlocked skill is maxed.
export const skillsOpen=u=>heroes[u.hero].skills.some((s,i)=>u.level>=s.level&&u.ranks[i]<s.cost.length)
