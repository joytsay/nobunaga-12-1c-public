import {mapUnits} from './map121.js'
import {seasoned} from './map163.js'
import {legion} from './map170.js'
import {moves} from './moves.js'
export const teams=['織田軍','聯合軍']
// Square crests cut from art/team{A,B,C}.jpg: 0 織田軍, 1 聯合軍, 2 中立.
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
const recruits=legion.map(h=>({...h,legion:true,skills:h.skills.map((s,i)=>{const pool=spells(h);return {...ruled(s),anim:s.passive?'':pool[i%pool.length]}})}))
const numbers=t=>(t.match(/\d+(?:\.\d+)?/g)||[]).map(Number)
// Models, clips and sides of the first 23 come from the 12.1c map; everything
// that counts in battle comes from version 16.3B2.
const veterans=mapUnits.map(({skills:_,...body})=>{
 const h=seasoned.find(q=>q.name===body.name),flat=s=>s.cost.map(()=>0)
 return {...body,hp:h.hp,mp:h.mp,atk:h.atk,move:h.move,range:h.range,str:h.str,agi:h.agi,int:h.int,grow:h.grow,innate:h.innate,
  skills:h.skills.map((s,i)=>{const pool=spells(body);return ruled({dur:flat(s),power:flat(s),art:null,anim:s.passive?'':pool[i%pool.length],...s,v:s.tips.map(numbers)})})}
})
export const heroes=[...veterans,...recruits].map((h,face)=>({
 ...h,face,slots:skillSlots(h.skills),side:h.side??(h.slot<32?0:h.slot>48?1:2),r:2,perk:6,
 range:h.range===128?83:Math.round(h.range/3),speed:145*h.move/300,
 kit:[...h.skills.slice(0,3).map(s=>s.name),...h.skills.slice(0,3).map(s=>s.tips[0])],
 trait:[h.skills[3].name,h.skills[3].tips[0]]
}))
export const canJoin=(id,t)=>Number.isInteger(id)&&!!heroes[id]&&(t===0||t===1)&&(heroes[id].side===2||heroes[id].side===t)
export const nativeTeam=id=>heroes[id]?.side===1?1:0
export const defaultHero=(t,seat=0)=>heroes.filter(h=>h.side===t)[seat%5].face
export const skillLevel=(u,i)=>{
 const s=heroes[u.hero].skills[i],l=Math.min(s.cost.length,u.ranks[i])-1
 return {...s,cost:s.cost[l],ticks:Math.round(s.cd[l]*10),rng:s.rng[l],area:s.area[l],power:s.power[l],dur:s.dur[l],v:s.v?.[l],cost0:s.cost.length,tip:s.tips[l]||s.tips[0]}
}
export const portrait=(i=0)=>({backgroundImage:'url(/btn-'+heroes[i].art+'.png)',backgroundSize:'cover',backgroundPosition:'center'})
// [名稱, 價格, 說明, 裝備屬性]. Indices 0–2 are consumables (keys 1–3, stack 3);
// index 3 onward is permanent gear, one of each.
export const items=[
 ['烤乳豬',60,'回復生命 220＋最大生命 12%、法力 80＋最大法力 10%，冷卻 40 秒'],
 ['雷之卷',700,'最多電擊 6 人，各 350 傷害，消耗 100 法力'],
 ['清酒',95,'移速 +50% 持續 10 秒，冷卻 60 秒'],
 ['巨斧',2100,'攻擊 +33、生命 +125，裝備後常駐',{atk:33,hp:125}],
 ['足輕具足',800,'生命 +400，裝備後常駐',{hp:400}],
 ['念珠',750,'法力 +350，法力回復 +6/0.5 秒，裝備後常駐',{mp:350,regen:6}],
 ['名刀',1500,'攻擊 +22，裝備後常駐',{atk:22}],
 ['南蠻胴',2400,'生命 +700、生命回復 +8/0.5 秒，裝備後常駐',{hp:700,heal:8}],
 ['陣羽織',3200,'生命 +450、法力 +300、攻擊 +25，裝備後常駐',{hp:450,mp:300,atk:25}]
]
export const isGear=i=>i>=3
export const stackLimit=i=>isGear(i)?1:3
// 黃十字：technique points left after (or instead of) skills.
export const bonusStats={max:10,hp:70,mp:40,atk:3}
// The yellow cross opens only when every unlocked skill is maxed.
export const skillsOpen=u=>heroes[u.hero].skills.some((s,i)=>u.level>=s.level&&u.ranks[i]<s.cost.length)
export const itemCD=[400,200,600,0]
export const emptyBag=()=>items.map(()=>0)
