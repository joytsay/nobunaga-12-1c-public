import {mapUnits} from './map121.js'
export const teams=['織田軍','聯合軍']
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
export const heroes=mapUnits.map((h,face)=>({
 ...h,face,slots:skillSlots(h.skills),side:h.slot<32?0:h.slot>48?1:2,r:2,perk:6,
 range:h.range===128?83:Math.round(h.range/3),speed:145*h.move/300,
 kit:[...h.skills.slice(0,3).map(s=>s.name),...h.skills.slice(0,3).map(s=>s.tips[0])],
 trait:[h.skills[3].name,h.skills[3].tips[0]]
}))
export const canJoin=(id,t)=>Number.isInteger(id)&&!!heroes[id]&&(t===0||t===1)&&(heroes[id].side===2||heroes[id].side===t)
export const nativeTeam=id=>heroes[id]?.side===1?1:0
export const defaultHero=(t,seat=0)=>heroes.filter(h=>h.side===t)[seat%5].face
export const skillLevel=(u,i)=>{
 const s=heroes[u.hero].skills[i],l=Math.min(s.cost.length,u.ranks[i])-1
 return {...s,cost:s.cost[l],ticks:Math.round(s.cd[l]*10),rng:s.rng[l],area:s.area[l],power:s.power[l],dur:s.dur[l],tip:s.tips[l]||s.tips[0]}
}
export const portrait=(i=0)=>({backgroundImage:'url(/btn-'+heroes[i].art+'.png)',backgroundSize:'cover',backgroundPosition:'center'})
export const items=[
 ['烤乳豬',10,'回復生命 200、法力 100，冷卻 40 秒'],
 ['雷之卷',700,'最多電擊 6 人，各 350 傷害，消耗 100 法力'],
 ['清酒',95,'移速 +50% 持續 10 秒，冷卻 60 秒'],
 ['巨斧',2100,'攻擊 +28、力量 +5，裝備後常駐']
]
export const itemCD=[400,200,600,0]
