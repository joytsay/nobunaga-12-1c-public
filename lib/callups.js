// What a skill calls up, by the unit tables of the two maps: which model stands there, how
// large, in what tint. arena.js only stores the skill (look) and its rank on the unit.
// [model, scale per rank, tint per rank (hex), options]. glass: see-through; hover: metres off the ground.
export const bodies={
 qe04P:['wolf',[1.8,1.95,2.15,2.35]],            // 忍犬
 qd01E:['gunner',[1.1]],                          // 雜賀眾
 pA04W:['hydra',[1.2,1.55]],                      // 妖蛇
 pA0XX:['water',[1.4],[0xffffff,0xcdcdcd,0x9b9b9b,0x696969],{glass:.86}], // 水式神
 pA0XN:['banshee',[1.2],[0xc8c8c8,0x969696,0x646464,0x505050],{glass:.8}], // 三鬼
 pAsut:['protector',[.8]],                        // 樹人
 pA0A3:['firelord',[.3,.4],[0xff3018]],           // 火之迦具土
 pA0PU:['spiritwolf',[.9,1.1,1.3,1.5]],           // 狼魂
 pA042:['skeleton',[.95],[0x5a5a5a]],             // 武士亡靈
 pA0F7:['pearl',[1.14]],                          // 珍珠圓盤
 pA03G:['ent',[1.05],[0xffffff,0xd0d0d0,0x9c9c9c,0x696969]], // 暗黑樹人
 pA0JF:['tentacle',[1.3,1.5],[0x82b400,0xffff00]],// 藤蔓
 pA02S:['cavalry',[1.2]],camp:['camp',[1.7]],     // 騎兵、騎兵營
 pA0DF:['claw',[1.3,1.5]],                        // 大地魔爪
 pA0DY:['cavalry',[1.55]],                        // 騎兵精英
 pA0G5:['tornado',[.7],[0xd24646],{glass:.8,spin:7}], // 血腥狂風
 pA0DI:['stone',[1.05],[0x4c4c4c]],               // 殺生石
 pA0DL:['shade',[.7],[0xffffff],{glass:.75}],     // 幻影
 pA04R:['worm',[1.35,1.5,1.65,1.8]]               // 寄生蟲
}
// Looks whose blows are cast rather than shot from a bow.
export const casters=new Set(['pA0XX','pA0XN','pA04W','pA0F7','pA0DI','pAsut'])
export const lookOf=k=>bodies[k]
// Heroes who become something else for a while.
export const forms={pA0I6:['dragon',2],pA0FI:['demon',1]}
export function formOf(u,tick){
 if(u.kind==='hero')for(const b of u.buffs||[])if(forms[b.id]&&b.end>tick)return b.id
 return null
}
// Things a spell sets on the ground or sends around its caster while it lasts. by: how they stand.
// self: the hero's own model as a pale image. mine: only his side sees it.
export const props={
 pA0GY:{model:'rock',size:1.1,by:'ring',n:16},
 pA0F3:{model:'lure',size:1,by:'spot'},
 pA0N4:{model:'barrel',size:1,by:'spot',mine:true},
 qc02P:{model:'mine',size:.9,by:'spot',mine:true},
 qe05W:{model:'mine',size:.9,by:'spot',mine:true},
 pA0DP:{model:'shade',size:1,by:'orbit',n:6,r:1.9,high:.25,turn:1.7,glass:.75},
 pA0IM:{model:'vulture',size:1.3,by:'orbit',n:8,r:4.2,high:3.1,turn:1.2},
 pA0TB:{model:'owl',size:1.2,by:'orbit',n:1,r:1.4,high:2.6,turn:1},
 pA07W:{model:'claw',size:3,by:'hands',n:10},
 pA0U7:{self:true,by:'spot'},
 pA0H4:{self:true,by:'spot',clip:'Attack',secs:1},
 pA07Q:{self:true,by:'ring',n:5,r:3.67,clip:'Attack'}
}
// Hung on the victim while the spell lasts.
export const worn={
 pA0M8:{model:'spider',size:.8,by:'orbit',n:3,r:.9,high:.05,turn:2.2},
 pA0UU:{model:'watcher',size:1.2,by:'beside'},
 pA11B:{model:'ward',size:1,tint:0xc03030,by:'beside'}
}
// One image of the hero, across from him, for every blow of these.
export const echoes={pA0VM:.7,pA0VO:.7}
// A claw bursts out under whatever these strike.
export const erupts={pA0DF:['claw',.75]}
// Models a hero may need, to be fetched once he is on the field.
export const modelsFor=h=>[...new Set(h.skills.flatMap(s=>[bodies[s.id]?.[0],s.id==='pA02S'&&'camp',forms[s.id]?.[0],props[s.id]?.model,worn[s.id]?.model]).filter(Boolean))]
