import {actives} from './moves.js'
// 12.1c ability IDs. Start with Animnames from the ability table. Overrides
// cover trigger-driven sequences and abilities without an animation property.
// Each motion is resolved against this unit's MDX sequence list, never another rig.
const source={
 A05G:['shot','ffb24e','crack'],A04O:['thorns','c157ff','thunder'],A0JJ:['cyclone','ff4119','blaze','Attack Walk Stand Spin'],
 A07S:['hook','d7e3ff','clash'],A04L:['mirror','899fff','gale','Spell'],A04J:['ambush','ac9bff','swish'],
 A0JD:['shield','8af5ff','ward','Stand Ready'],A023:['lightning','ff4837','thunder'],A026:['transform','50dfff','drums','Morph'],
 A08S:['thrust','ffb12b','clash'],A08R:['launch','ff8042','gale'],A0A9:['roar','ff903b','drums','Morph'],
 A0J0:['arrows','759fff','thunder'],A0J4:['blink','9af9ff','hiss'],A02O:['arrow','63e9ff','loose'],
 A03Y:['barrage','ffd67b','crack'],A08X:['wheel','ff6c2a','blaze'],A0IL:['bomb','ffb13c','burst'],
 A07O:['parry','ecf8ff','clash'],A097:['rush','81cdff','swish'],A006:['skycut','94cfff','gale','Attack Walk Stand Spin'],
 A080:['haste','65ffb1','gale','Stand Ready'],A04B:['storm','64c1ff','thunder'],A005:['lightning','64dbff','bolt'],
 A06G:['wave','45ccff','splash'],A0IE:['siphon','a1ff64','hiss'],A094:['flurry','ff5026','blaze','Attack'],
 A0BA:['frenzy','ff2843','swish','Attack Slam'],A0JO:['rain','ff8138','blaze'],A0JM:['meteor','ff4320','burst'],
 A010:['swallow','afff6b','swish'],A04Z:['recall','52fea8','gale'],A03T:['fissure','ff7821','burst'],
 A069:['crescent','ffe49d','swish','Attack Walk Stand Spin'],A00P:['chain','d6edff','clash'],A06P:['leap','ff932a','burst','Spell Slam'],
 A0J7:['heal','60ffad','mend','Spell'],A0JY:['trap','b285ff','ward','Spell'],A0A4:['aurora','6dffd5','mend','Spell Channel'],A0DC:['blessing','fff18f','ward'],
 A0HE:['summon','a4ffa4','gale'],A0HD:['leaves','9cf755','swish'],A0HF:['smoke','c6c0d9','hiss'],
 A08Y:['strength','ffa451','drums'],A00W:['flameArrow','ff742d','loose'],
 A03V:['petals','ff95c8','swish'],A040:['web','d7edff','hiss','Spell'],A04U:['mirror','ff91c6','gale'],
 A01H:['sleep','c7a1ff','ward'],A02D:['mine','ffbb43','crack'],A020:['tornado','88ffe0','gale'],
 A09N:['stars','98daff','clash'],A028:['trail','ff7024','blaze','Stand Ready'],A09E:['orbs','ff404a','thunder'],A0MC:['fan','6edcee','loose','Attack'],
 A0LI:['smoke','b4a1e8','hiss','Stand'],A093:['heal','ffb0c8','mend','Stand'],A02I:['swallow','ff7a5a','clash','Attack'],S001:['smoke','c6c0d9','hiss','Stand'],A043:['crescent','ff9ac8','swish','Attack'],A0LH:['smoke','b09a78','crack','Stand'],
 A0AD:['rush','ff782c','gale'],A00A:['pillar','ff4c18','burst'],A09W:['transform','ffbc54','crack','Morph'],
 A0A8:['fang','d7f7ff','swish'],A0I1:['flash','7fedff','clash'],A04T:['greatFang','60d3ff','gale'],
 A00K:['strength','ff3034','drums'],A07A:['thrust','ff3848','clash'],A01Y:['roar','ff323c','drums','Attack Slam'],
 A03K:['scope','ffe08c','loose','Morph'],A06H:['reinforce','f9c480','drums'],A0AC:['triple','ffb24e','crack'],
 A01I:['smoke','b4a1e8','hiss','Stand 3'],A0CO:['poison','93f141','hiss'],A0CN:['mirror','b59aff','gale','Stand 4'],A0L0:['boomerang','acdbff','swish','Attack']
}
export const techniques=Object.fromEntries([...Object.entries(source),...actives.filter(([,s])=>s.fx).map(([id,s])=>[id,s.fx.split(' ')])].map(([key,[kind,hex,sound,motion]])=>{
 const color=parseInt(hex,16)
 return [key,{kind,color,rgb:[color>>16,color>>8&255,color&255].join(','),sound,motion}]
}))
export function castMotion(h,s){
 const name=techniques[s.id]?.motion||s.anim
 return [name,'Spell','Attack Slam','Attack'].find(n=>h.clips.includes(n))
}
