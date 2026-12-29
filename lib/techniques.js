import {actives} from './moves.js'
import {relics} from './gear.js'
// Kind, colour, sound and motion of every active skill, from its fx string. A motion
// is resolved against this unit's MDX sequence list, never another rig.
export const techniques=Object.fromEntries([...actives,...Object.entries(relics)].filter(([,s])=>s.fx).map(([id,s])=>[id,s.fx.split(' ').map((q,i)=>i===3?q.replaceAll('_',' '):q)]).map(([key,[kind,hex,sound,motion]])=>{
 const color=parseInt(hex,16)
 return [key,{kind,color,rgb:[color>>16,color>>8&255,color&255].join(','),sound,motion}]
}))
export function castMotion(h,s){
 const name=techniques[s.id]?.motion||s.anim
 return [name,'Spell','Attack Slam','Attack'].find(n=>h.clips.includes(n))
}
