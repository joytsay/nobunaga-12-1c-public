// P17.0C heroes. Every skill reads the numbers of its own map tip (v, in reading
// order), so the text shown to the player and the rule on the host cannot drift.
// Radii, ranges and speeds are map units; times are seconds. arena.js converts.
//
// t (how it is aimed): self | unit | ally | point | line. r overrides an ability table range of 0.
// cut: tip index of the cooldown seconds saved from level 16. far: tip index of the extra range.
// sw: a toggle bots leave on. solo: bots never use it.
// p: stats while learned. c: what a cast does, through the helpers in craft.js.
const slow=(ms,as=ms)=>({ms:-ms,as:-as})
export const moves={
 // 村上義清
 pA06I:{t:'self',fx:'fissure c98b4a burst',c:(m,v)=>m.nova(450,v[0],v[1])},
 pA0ZU:{t:'self',fx:'fissure e0a052 crack',c:(m,v)=>m.field({every:v[0],left:v[7],r:v[1],d:v[2],foe:slow(v[4]),s:v[3],track:m.u.id})},
 pA0D8:{p:v=>({hp:v[0]*25,atk:v[0],flow:{dr:v[1],cap:v[2],below:v[3],s:v[4]}})},
 pA06S:{t:'self',fx:'storm ffe08a thunder',c:(m,v)=>m.field({every:v[0],left:v[5],r:v[2],d:v[3],stun:v[4],scatter:v[1],hold:true})},
 // 本願寺顯如
 pA0HK:{t:'unit',fx:'lightning b27cff bolt',c:(m,v)=>{const n=m.burn(v[1]);m.strike(n+(m.hi&&m.r===3?m.v.max*v[4]/100:0))}},
 pA0GM:{t:'self',cut:6,fx:'orbs ffe28a ward',c:(m,v)=>m.nova(v[0],v[1]+(m.hi?v[5]:0),0,{wild:v[3]})},
 pA0C2:{t:'unit',far:4,fx:'lightning ff4f6d bolt',c:(m,v)=>m.strike(v[1],v[2])},
 pA07W:{t:'point',fx:'rain ff5a24 blaze',c:(m,v)=>m.field({every:v[1],left:Math.round(v[4]/v[1]),r:v[0],d:v[2],thru:m.hi?1:v[3]/100,hold:true})},
 // 武田信玄
 pA00S:{p:v=>({regen:v[0],aura:{r:v[1],ally:{ms:v[2]}}})},
 pA08N:{t:'line',fx:'rush d94a2b drums',c:(m,v)=>m.volley(v[0]*v[2],v[2],650,110,v[1])},
 pA08O:{t:'self',fx:'transform ff6a2a drums',c:(m,v)=>{m.self(v[6],{armor:v[0],atk:v[1],hp:v[2],immune:1});m.field({every:v[3],left:Math.round(v[6]/v[3]),r:120,d:v[5],pick:v[4],track:m.u.id});return m.show()}},
 pA0IB:{p:v=>({aura:{r:99999,ally:{atkp:v[0]}}})},
 // 阿松
 pA00N:{t:'unit',fx:'wave 8fe4ff splash',c:(m,v)=>m.nova(m.s.area,m.wise(v[0],v[4]),0,{at:m.v,foe:slow(v[1]),s:v[2]})},
 pA0JC:{t:'unit',fx:'flash a9ecff clash',c:(m,v)=>m.strike(v[1],v[0])},
 pA0J8:{t:'line',fx:'wave bdf1ff gale',c:(m,v)=>m.line(v[0],200,v[1],0,{dot:[v[2],v[3],v[4]],wild:v[5]})},
 pA0O6:{t:'self',fx:'aurora b8f4ff ward',c:(m,v)=>{m.allies(99999,v[0],{invul:1});return m.allies(99999,v[1],{armor:v[2],atkp:v[3]})}},
 // 最上義姬
 pA03L:{t:'unit',fx:'poison 9be24a hiss',c:(m,v)=>m.strike(v[1],0,{...slow(v[2]),taken:v[3]},v[4])},
 pA0HH:{t:'unit',fx:'web e4e8d0 hiss',c:(m,v)=>m.strike(0,0,{ms:-100},v[1])},
 pA0O7:{p:v=>({hit:[{r:v[0],d:v[1]},{max:v[3],lv:16}]})},
 pA0M8:{t:'unit',fx:'sleep a26bff hiss',c:(m,v)=>m.strike(0,0,slow(v[1]),v[4],{dot:[v[3]/v[2],v[4]]})},
 // 德川家康
 pA0MR:{t:'unit',fx:'chain ffe89a ward',c:(m,v)=>{m.allies(v[0],0,{},v[3],v[1]-1);return m.chain(v[1],v[2],0,500,0,{thru:.5})}},
 pA0J9:{t:'unit',fx:'trap f2d27a ward',c:(m,v)=>m.strike(0,0,{ms:-100},v[1],{pure:true})},
 pA013:{p:v=>({as:v[0],hit:[{r:v[1],d:v[2],stack:[v[3],v[4],v[5]]}]})},
 pA0A0:{t:'self',fx:'blessing ffd86a drums',c:(m,v)=>m.self(v[3],{aura:{r:v[0],ally:{ms:v[1],regenp:v[2]}}})},
 // 竹中半兵衛
 pA0XX:{t:'self',fx:'summon 6fd4ff splash',c:(m,v)=>m.summon(1,{hp:v[0],atk:v[1],range:v[2],s:v[3],spell:1})},
 pA02J:{t:'line',fx:'wave a5e8ff gale',c:(m,v)=>m.line(v[0],v[3],v[1],v[2])},
 pA069:{p:v=>({hit:[{d:v[0],foe:slow(v[2]),s:v[1],cost:v[3]}]})},
 pA02K:{t:'point',fx:'storm c4f1ff splash',c:(m,v)=>m.field({every:1,left:v[4],r:v[0],d:v[1],dot:[v[2],v[3]],clean:1,siege:.5,hold:true})},
 // 神原康政
 pA09F:{t:'self',fx:'strength ff6b4a drums',c:(m,v)=>m.self(v[3],{ms:v[0],as:v[1],atkp:v[2]})},
 pA03R:{t:'self',fx:'roar ff8a5c drums',c:(m,v)=>m.nova(v[0],0,0,{foe:{ms:-v[1],as:-v[2]},s:v[3]})},
 pA02B:{p:v=>({hp:v[0]*25,atk:v[0]})},
 pA03S:{t:'self',fx:'transform ff7a3a drums',c:(m,v)=>m.self(v[2],{hp:v[0],atk:v[1],range:450,hit:[{r:200,k:.4}]})},
 // 井伊直政
 pA05I:{t:'self',fx:'frenzy ff3324 drums',c:(m,v)=>m.self(v[3],{as:v[0],ms:v[1],taken:v[2]})},
 pA04K:{t:'unit',fx:'crescent ff5a2e blaze',c:(m,v)=>{if(m.v.kind==='hero')return m.strike(v[0],v[1]);m.self(v[5],{burn:{r:v[3],d:v[4]}});return m.nova(v[2],v[0],v[1],{at:m.v})}},
 pA0AO:{p:v=>({ms:v[0],as:v[1],regen:v[2]})},
 pA05L:{p:v=>({hit:[{n:v[0],r:v[1],d:v[2],half:'pA05I'}]})},
 // 石川數正
 pA04R:{t:'unit',fx:'poison 8fd44a hiss',c:(m,v)=>m.strike(0,0,slow(v[1]),v[2],{dot:[v[0],v[2]],spawn:[v[3],v[4]]})},
 pA0Y6:{t:'point',fx:'smoke 9ccf5a hiss',c:(m,v)=>m.field({every:1,left:v[3],r:v[0],d:0,foe:{atkp:-v[2]},mate:{armor:v[1]},s:1.2})},
 pA05N:{p:v=>({hit:[{dot:[v[0],v[3]],foe:{ms:-v[1],as:-v[2]},s:v[3]}]})},
 pA04W:{t:'self',fx:'summon b6e05a hiss',c:(m,v)=>{m.nova(350,v[4],v[5]);return m.summon(1,{hp:v[0]+(m.u.level>=18?v[8]:0),atk:95+(m.u.level>=18?v[7]:0),range:450,s:v[2],multi:v[1]})}},
 // 毛利元就
 pA0J1:{t:'unit',cut:6,fx:'lightning 8fb8ff bolt',c:(m,v)=>m.chain(v[0],v[1]+(m.hi?v[5]:0),v[2],500,m.marked(m.v,'pA009')?v[3]:0)},
 pA00O:{t:'self',fx:'shield 9be89a ward',c:(m,v)=>m.allies(99999,v[1],{armor:v[0]})},
 pA009:{t:'self',fx:'storm a8c4ff thunder',c:(m,v)=>m.nova(v[0],m.wise(v[1],v[5]),0,{foe:{ms:-v[3]},s:v[2]})},
 pA011:{t:'point',fx:'pillar ffe9a0 burst',c:(m,v)=>m.nova(v[0],v[1],v[2],{at:m.p})},
 // 阿國
 pA01D:{t:'self',sw:1,fx:'petals ff8fc0 swish',c:(m,v)=>m.toggle({burn:{r:v[1],d:10*(v[2]+(m.hi?v[5]:0)),every:v[0]},upkeep:7})},
 pA0JS:{t:'self',fx:'haste ffa6d2 gale',c:(m,v)=>m.allies(99999,v[1],{ms:v[0]})},
 pA0I9:{t:'line',fx:'wave ff7ab8 gale',c:(m,v)=>m.line(m.s.rng,200,m.wise(v[0]+m.tv(0),v[4]),v[1])},
 pA0YK:{t:'ally',fx:'blessing ffc4e2 ward',c:(m,v)=>{const near=m.gap(m.w)<v[5];if(near)m.refill(m.w,v[7]);return m.bless(v[1],{shield:v[3]},v[2]+(near?v[6]:0))}},
 // 稻姬
 pA0FP:{t:'self',fx:'arrows b7e05c loose',c:(m,v)=>m.nova(m.u.range*3,v[0],0,{foe:{ms:-v[3]},s:v[1],dot:[v[2],v[1]]})},
 pA0MY:{t:'self',fx:'haste a8ffe0 gale',c:(m,v)=>m.self(v[2],{as:v[0],ms:v[1]})},
 pA01V:{t:'self',fx:'heal 9cffd0 mend',c:(m,v)=>{m.heal(v[0]);return m.self(v[1],{regen:v[2]})}},
 pA025:{t:'self',fx:'transform 9fd8ff gale',c:(m,v)=>m.self(v[2],{as:(v[0]-1)*100,range:700+v[1],veil:2})},
 // 真田昌幸
 pA01J:{t:'point',cut:5,fx:'lightning ffe87a bolt',c:(m,v)=>m.nova(v[0],v[1]+(m.hi?v[4]:0),0,{at:m.p,wild:v[2]})},
 pA0T6:{t:'line',fx:'wave 55c8ff splash',c:(m,v)=>m.line(m.s.rng,200,m.wise(v[0],v[3]),v[1])},
 pA0IH:{t:'unit',fx:'trap c59a5c crack',c:(m,v)=>m.strike(0,0,{ms:-v[1],atkp:-v[2]},v[3])},
 pA0I8:{t:'self',fx:'tornado c8f4d8 gale',c:(m,v)=>m.field({every:.5,left:v[6]*2,r:v[0],d:v[2]*5,foe:{ms:-v[4],as:-90},s:.8,seek:170,siege:v[3]/v[2]/10})},
 // 齋藤道三
 pA05F:{t:'self',fx:'smoke 9a5cff hiss',c:(m,v)=>m.nova(99999,0,0,{foe:{ms:-v[0]},s:v[1]})},
 pA05K:{t:'unit',fx:'chain a066ff hiss',c:(m,v)=>m.strike(0,v[1])},
 pA02D:{t:'self',sw:1,fx:'shield b48cff ward',c:(m,v)=>m.toggle({mshield:[v[0],v[2]]})},
 pA0IO:{t:'point',fx:'tornado 8f7aff gale',c:(m,v)=>m.field({every:v[1],left:Math.floor(v[3]/v[1]),r:v[0],d:v[2]})},
 // 三好長慶
 pA09Z:{t:'self',fx:'heal d05cff mend',c:(m,v)=>{m.heal(v[0]);return m.self(v[3],{ms:v[1],regen:v[2]})}},
 pA0WE:{t:'self',fx:'trail 8a3cff blaze',c:(m,v)=>m.self(v[2],{burn:{r:v[0],d:v[1]}})},
 pA0T8:{p:v=>({atkp:v[0],regen:v[1]})},
 pA0RI:{t:'self',fx:'transform 7a2cff drums',c:(m,v)=>m.self(v[4],{atk:v[0],as:v[1],armor:v[2],msf:v[3]})},
 // 齋藤義龍
 pA0I5:{t:'unit',fx:'sleep ff6a3a blaze',c:(m,v)=>m.strike(0,0,{ms:-v[1],silence:1},v[3])},
 pA0I7:{t:'line',fx:'wave ff7a2a blaze',c:(m,v)=>m.line(600,260,v[0],0,{after:['pA0I5',v[2],v[1]]})},
 pA0IA:{p:v=>({armor:v[0],low:v[1]})},
 pA0I6:{t:'self',fx:'transform ff4a1c blaze',c:(m,v)=>m.self(v[5],{range:v[0],atk:v[1],hp:v[2],armor:v[3],msf:v[4],immune:1,hit:[{r:200,k:.4}]})},
 // 島津義弘
 pA0LJ:{t:'self',fx:'strength ffb45a drums',c:(m,v)=>m.self(v[2],{atk:v[0],hp:v[1],immune:1})},
 pA0YA:{t:'point',fx:'leap ffa040 burst',c:(m,v)=>m.nova(v[0],v[1],v[2],{at:m.p})},
 pA014:{p:v=>({as:v[0],hit:[{p:v[1],r:v[2],d:v[3],foe:{ms:-v[4]},s:v[5]}]})},
 pA08F:{t:'line',fx:'greatFang ffb050 burst',c:(m,v)=>m.field({every:.45,left:20,r:v[0],d:v[1],stun:v[2],fly:160})},
 // 寧寧
 pA01I:{t:'self',fx:'smoke b4a1e8 hiss',c:(m,v)=>m.self(v[1],{ms:v[0],veil:1,hit:[{d:v[2],once:1}]})},
 pA0TB:{t:'point',fx:'leaves c9b98a swish',c:(m,v)=>m.field({every:1,left:v[7],r:v[5],d:0,foe:{ms:-v[6]},s:1.2})},
 pA0U7:{t:'point',fx:'boomerang d8d0ff swish',c:(m,v)=>m.field({every:v[4]/(1+Math.min(v[7],v[6]*Math.floor(m.agi()/v[5]))/100),span:v[9],r:v[2],d:m.power()*v[3]/100,cap:v[8],leash:v[10]})},
 pA09L:{t:'self',fx:'orbs a05cff hiss',c:(m,v)=>{m.heal(v[0]);return m.field({every:v[2],left:Math.round(v[1]/v[2]),r:v[3],d:v[4]+(m.u.level>=18&&m.r===1?v[7]:0),track:m.u.id})}},
 // 立花宗茂
 pA0G2:{t:'self',fx:'strength 8fd0ff thunder',c:(m,v)=>m.self(v[3],{atk:v[0],crit:[v[1],v[2]]})},
 pA0BV:{t:'self',fx:'haste 9fe0ff bolt',c:(m,v)=>m.self(v[2],{as:v[0],ms:v[1]})},
 pA0BW:{t:'point',fx:'storm 7fc4ff thunder',c:(m,v)=>m.nova(v[0],v[1],v[2],{at:m.p})},
 pA0TI:{p:v=>({hit:[{drain:v[0],d:v[1],pure:1}]})},
 // 島左近
 pA0AE:{t:'line',fx:'rush ff8a3c gale',c:(m,v)=>{const f=m.line(v[0],v[4],v[1]);m.dash(v[0]);m.nova(v[2],0,v[3]);return f}},
 pA04M:{t:'self',fx:'orbs ff7a30 blaze',c:(m,v)=>{for(let i=0;i<v[2];i++)m.field({every:1.5,left:1,delay:1.5*(i+1),wait:v[5],r:20,d:v[3],stun:v[4],pick:500,track:m.u.id});return m.nova(v[0],v[1])}},
 pA05D:{p:(v,u,h)=>({atk:v[0],as:v[0],hit:[{p:v[1],d:v[2]+h.agi+h.grow[1]*(u.level-1)}]})},
 pA04X:{t:'point',fx:'trail ff6424 blaze',c:(m,v)=>m.field({every:.5,left:v[1]*2,r:380,d:v[4]*2.5,foe:{ms:-v[5]},s:.8,siege:v[6]/100})},
 // 香宗我部親泰
 pA0B0:{t:'unit',fx:'orbs 6a4cff thunder',c:(m,v)=>m.nova(v[0],v[2],0,{at:m.v,cap:v[1]})},
 pA0E4:{t:'unit',fx:'siphon a04cff hiss',c:(m,v)=>{m.heal(v[0]);return m.strike(v[0],v[1])}},
 pA0AZ:{p:v=>({atk:v[0],evade:v[1]})},
 pA0NQ:{p:v=>({hit:[{n:v[0],line:600,d:v[1],thru:v[2]/100}]})},
 // 直江兼續
 pA0AX:{t:'unit',fx:'sleep f0d080 ward',c:(m,v)=>m.strike(0,v[0])},
 pA0AK:{t:'self',fx:'shield ffd27a ward',c:(m,v)=>{m.self(v[5],{armor:v[1]});m.field({every:.2,left:v[5]*5,r:100,d:v[2],orbit:[v[0],150,41.5],track:m.u.id,quiet:5});return m.show()}},
 pA0AL:{t:'point',fx:'trap ffe08a ward',c:(m,v)=>m.field({every:.5,left:v[2]*2,r:v[0],d:0,foe:{ms:-v[1]},s:.8})},
 pA0AW:{t:'self',fx:'aurora ffcf60 ward',c:(m,v)=>m.field({every:.25,left:6,r:600,d:v[0]*v[1]/24,near:true})},
 // 佐佐成政
 pA0W8:{p:v=>({atk:v[0],atkp:v[1]})},
 pA0CH:{t:'unit',fx:'shot ffcf5a crack',c:(m,v)=>m.strike(v[1],0,{armor:-v[0]},v[2])},
 pA0CI:{t:'self',fx:'triple ffb24e crack',c:(m,v)=>m.self(v[3],{as:v[0],ms:-v[2],hit:[{k:v[1]}]})},
 pA0CQ:{t:'self',solo:1,fx:'scope ffd890 loose',c:(m,v)=>m.toggle({range:v[0],atk:v[1],as:-Math.round(100*(1-v[4]/v[2])),ms:-90,armor:-v[5],hit:[{r:200,k:.5}]})},
 // 片倉小十郎
 pA0IK:{t:'ally',fx:'shield a4e4ff ward',c:(m,v)=>m.bless(v[0],{immune:1})},
 pA0CV:{t:'unit',fx:'crescent c4e8ff clash',c:(m,v)=>{if(m.v.kind==='hero')return m.strike(v[0],v[1]);m.self(v[4],{hit:[{r:v[5],d:v[6]}]});return m.nova(v[2],v[3],0,{at:m.v})}},
 pA0CY:{p:v=>({as:v[0],crit:[v[1],v[2]]})},
 pA0CU:{t:'self',fx:'transform 8a9cff swish',c:(m,v)=>m.self(v[3],{atk:v[1],veil:1,hit:[{d:v[2],once:1}]})},
 // 黑田官兵衛
 pA0WP:{t:'point',cut:6,fx:'rain ff6a2a blaze',c:(m,v)=>m.nova(v[0],v[1]+(m.hi?v[5]:0),0,{at:m.p,siege:v[2]/100})},
 pA0DX:{t:'unit',fx:'flameArrow ff7a32 blaze',c:(m,v)=>m.nova(v[1],v[2],0,{at:m.v,foe:{ms:-v[3]},s:v[4]+(m.hi?v[6]:0)})},
 pA0NG:{p:(v,u,h)=>({hit:[{r:v[0],d:v[1]+v[2]*(h.int+h.grow[2]*(u.level-1)),cost:v[3]}]})},
 pA0DV:{t:'line',fx:'trail ff4a1c blaze',c:(m,v)=>{const f=m.line(v[0],240,0,v[1]);m.wall(6,v[0],200,{every:.5,left:v[4]*2,d:v[2]/2,siege:v[3]/v[2]});return f}},
 // 茶茶
 pA0B2:{t:'self',fx:'crescent ff9ac0 swish',c:(m,v)=>m.nova(v[0],v[1],0,{wild:v[2]})},
 pA0C5:{t:'unit',fx:'fang e8d8ff swish',c:(m,v)=>m.strike(v[1],v[2])},
 pA0OQ:{p:v=>({atk:v[0],msf:v[1]})},
 pA0E6:{t:'unit',fx:'frenzy ff2a48 clash',c:(m,v)=>m.execute(v[1])||m.strike(v[2],0,{ms:-10},v[3])},
 // 山縣昌景
 pA0EH:{t:'point',fx:'fissure e09a50 burst',c:(m,v)=>m.nova(v[1],v[2],v[3],{at:m.p})},
 pA0EI:{t:'self',fx:'roar ff7a40 drums',c:(m,v)=>m.nova(v[2],v[0],v[1],{pull:true})},
 pA00Z:{p:v=>({crit:[v[0],v[1]],flow:{crit:v[2],cap:v[3],s:v[4]}})},
 pA09A:{t:'self',fx:'frenzy ff4020 drums',c:(m,v)=>{m.self(v[7],{as:v[0],ms:v[1],stride:[v[8],v[9],v[10]]});return m.field({every:v[2],left:Math.round(v[7]/v[2]),r:v[3],d:v[4],foe:slow(v[5]),s:v[6],track:m.u.id})}},
 // 馬場信房
 pA0LZ:{t:'line',fx:'greatFang c8dcff clash',c:(m,v)=>m.line(v[0],v[2],v[1]+(m.raging()?v[3]:0))},
 pA0MA:{t:'line',r:495,fx:'rush e8e0c8 drums',c:(m,v)=>{const f=m.line(v[0],2*v[2],0,v[4],{max:v[3]});m.dash(v[0]);m.self(v[6],{as:v[5]});m.self(.6,{invul:1});return f}},
 pA0F0:{p:v=>({regen:v[0],aura:{r:v[1],ally:{armor:v[2]}}})},
 pA0EP:{p:v=>({hp:v[0]*25,atk:v[0],low:v[1],last:[v[2],v[3],v[4],v[5]]})},
 // 松姬
 pAea1:{p:v=>({hit:[{d:v[0],foe:slow(v[1]),s:v[2],cost:v[3]}]})},
 pA0V4:{t:'ally',fx:'heal 9effb0 mend',c:(m,v)=>m.bless(v[1],{regen:v[0]/v[1]})},
 pA0P0:{p:v=>({regen:v[0],ms:v[1],hunt:['pAea1',v[2]]})},
 pA0FD:{p:v=>({evade:v[1],low:v[2]})},
 // 長宗我部元親
 pA0FL:{t:'self',fx:'trail ff7038 blaze',c:(m,v)=>m.self(v[4],{as:v[0],ms:v[1],burn:{r:v[2],d:v[3]}})},
 pA0FJ:{t:'self',fx:'heal ff5a5a mend',c:(m,v)=>{m.heal(v[0]);return m.self(v[2],{regenp:v[1]})}},
 pA0YX:{t:'self',fx:'wheel ff5a26 blaze',c:(m,v)=>m.nova(v[0],v[1],v[2])},
 pA0FI:{t:'self',fx:'transform ff4a2a blaze',c:(m,v)=>m.self(v[4],{range:v[0],atk:v[1],hp:v[2],armor:v[3],hit:[{r:200,k:.4}]})},
 // 太原雪齋
 pA0GY:{t:'point',fx:'pillar b09a78 crack',c:(m,v)=>m.field({every:.5,left:v[5]*2,r:v[0],d:0,foe:{ms:-95},s:.6,rim:true})},
 pAsut:{t:'self',fx:'summon 8fe07a gale',c:(m,v)=>m.summon(1,{hp:v[0]+m.tv(0),atk:60,range:v[1],s:0,cap:v[2]})},
 pA01W:{t:'unit',fx:'leaves a8f08a swish',c:(m,v)=>m.v.mirror!=null?m.execute(100):m.strike(v[0],0,{ms:-v[2]},v[1],{pure:true})},
 pA0GV:{t:'point',fx:'meteor fff0a0 thunder',c:(m,v)=>{m.field({every:.5,left:v[5]*2,r:v[3],d:v[4]*2.5,cap:2});return m.field({every:1,left:1,delay:v[5],r:v[6],d:v[7],stun:v[8]})}},
 // 仙石秀久
 pA131:{t:'self',fx:'strength ffc45a clash',c:(m,v)=>m.self(v[0],{atk:v[1],hit:[{line:v[2],d:v[3],times:3,last:{r:v[4],stun:v[5]}}]})},
 pA0GZ:{t:'self',fx:'parry ffe0a0 clash',c:(m,v)=>m.self(v[4],{as:v[0],counter:{r:v[1],d:v[2],cd:v[3]}})},
 pA0J4:{p:(v,u,h)=>({as:v[0],hit:[{p:v[1],d:v[2]+h.str+h.grow[0]*(u.level-1)}]})},
 pA0D1:{t:'line',fx:'tornado d8e8ff gale',c:(m,v)=>{for(const side of [0,-200,200])m.field({every:v[0],left:v[2]*2,r:147,d:v[1],fly:500,side,pull:true});return m.show()}},
 // 足利義輝
 pA0TO:{t:'unit',r:180,fx:'flash ffe6a0 clash',c:(m,v)=>m.strike(v[0],v[1],{armor:-v[2]},v[3])},
 pA0TP:{t:'unit',fx:'flurry e0e8ff swish',c:(m,v)=>{m.leap();m.self(v[1],{as:v[2],hit:[{k:v[3]}]});return m.strike(0)}},
 pA0TQ:{t:'line',fx:'barrage ffe08a clash',c:(m,v)=>m.volley(v[0]*v[2],v[2],m.s.rng,130,v[1])},
 pA0TT:{t:'self',fx:'aurora fff0b0 clash',c:(m,v)=>{m.self(v[5],{atkp:v[3]});m.self(v[4],{invul:1});return m.field({every:.5,left:v[5]*2,r:v[0],d:v[2]*1.5})}},
 // 石田三成
 pA0RG:{t:'line',r:1200,fx:'thrust fff08a bolt',c:(m,v)=>m.line(v[0],120,(v[1]+(m.ult()>0?m.tv(4):0))*(m.free>10?.5:1))},
 pA0N4:{t:'point',fx:'mine ffbb43 crack',c:(m,v)=>m.field({trap:v[5],every:1,left:1,delay:.5,r:v[1],d:v[2],stun:v[4],wild:v[3]})},
 pA0CD:{t:'unit',fx:'siphon b088ff hiss',c:(m,v)=>{m.burn(v[1]);return m.strike(v[0],v[2])}},
 pA0OW:{t:'self',fx:'scope ffe45a ward',p:(v,u,h)=>({mp:v[0]*12,atk:v[0]}),c:(m,v)=>{m.refill(m.u,m.u.capacity*(.1+.05*m.r));return m.self(v[1],{free:'pA0RG'})}},
 // 林崎甚助
 pA0IW:{t:'line',r:500,fx:'fang ff9ab4 swish',c:(m,v)=>{const f=m.line(v[0],v[3],Math.max(v[2],m.power()*v[1]));m.dash(v[0]);return f}},
 pA0VM:{t:'point',fx:'ambush b0c4ff swish',c:(m,v)=>m.field({every:v[1],left:v[3],r:v[0],d:Math.max(v[4],m.power()*v[2]),cap:1,unique:true})},
 pA0VN:{p:v=>({as:v[0],hit:[{n:v[1],r:v[2],k:v[3]}]})},
 pA0VO:{t:'unit',r:550,fx:'flurry c0d0ff clash',c:(m,v)=>{m.field({at:{x:m.v.x,y:m.v.y},every:v[3]/v[4],left:v[4],r:v[1],d:m.power()*v[2],hero:1});return m.leap()}},
 // 加藤清正
 pA0XK:{t:'line',fx:'greatFang 9a8cff swish',c:(m,v)=>m.line(v[0],v[2],v[1]*(m.shades()?1.5:1))},
 pA0XL:{t:'self',fx:'mirror a890ff gale',c:(m,v)=>m.summon(1,{hp:500,atk:m.u.atk*v[1]/100,range:m.u.range*3,s:v[2],mirror:true})},
 pA0XJ:{t:'self',fx:'crescent b49cff swish',c:(m,v)=>m.nova(v[0],v[1],m.shades()?v[3]:0,{wild:v[2]})},
 pA0XM:{t:'unit',fx:'ambush 7a5cff thunder',c:(m,v)=>{const w=m.v;m.summon(1,{hp:500,atk:m.u.atk*v[3]/100,range:128,s:v[2],mirror:true});m.leap();m.doom(w,v[4],v[5]/100,m.power()*v[6]);return m.strike(0,v[1])}},
 // 清水宗治
 pA0XN:{t:'self',fx:'summon a8b4d8 hiss',c:(m,v)=>{const q=m.glass();return m.summon(v[0],{hp:v[1],atk:40,range:v[2],s:v[3],at:q&&m.gap(q)<v[4]?q:null,swift:q&&m.gap(q)<v[4]?v[5]:0,cap:v[0]})}},
 pA0XO:{t:'line',fx:'wave 9a7cff hiss',c:(m,v)=>{const q=m.glass(),f=m.line(v[0],v[4],v[1],0,{max:m.hi&&m.r===3?v[7]:0});if(q&&m.onLine(q,v[0],v[4]))m.nova(v[2],0,v[3],{at:q});return f}},
 pA0XP:{p:v=>({echo:v[0],wake:[v[1],v[2]]})},
 pA0XQ:{t:'self',fx:'blessing c0a0ff ward',c:(m,v)=>{const q=m.glass();m.pay(v[0]/100);if(q){m.nova(v[4],0,v[6],{at:q,max:v[5]});m.around(q,v[7],v[8])}return m.nova(v[1],0,0,{foe:{atkp:-v[2]},s:v[3]})}},
 // 北條氏康
 pA0JH:{t:'line',fx:'cyclone d0e0ff swish',c:(m,v)=>{const f=m.line(v[0],v[2],v[1]);m.dash(v[0]);return f}},
 pA101:{t:'self',fx:'roar ffd070 drums',c:(m,v)=>{m.self(v[0],{atk:v[1],as:v[2],ms:v[3]});return m.nova(v[4],v[6],v[5],{pure:true})}},
 pA0MS:{p:(v,u,h)=>({hit:[{n:v[1],d:v[2]+v[3]*(h.str+h.grow[0]*(u.level-1))}]})},
 pA108:{t:'self',fx:'transform ffc040 drums',c:(m,v)=>{m.heal(m.u.max*v[0]/100);return m.self(v[3],{atk:v[1],regenp:v[2]})}},
 // 山本勘助
 pA112:{t:'self',fx:'stars b8d8ff clash',c:(m,v)=>m.self(v[3],{as:v[0],hit:[{d:v[1],k:v[2],once:1,wide:['pA115',225]}]})},
 pA113:{t:'point',fx:'tornado c8f0e0 gale',c:(m,v)=>m.field({every:.25,left:v[1]*4,r:v[0],d:v[2]/4,mate:{ms:v[3]},own:true,s:1.5,thru:m.has('pA115')?1:0,quiet:4})},
 pA114:{p:v=>({aura:{r:99999,ally:{atkp:v[0]}},hit:[{d:v[1],stack:[v[2],v[3],v[4]],wide:['pA115',225]}]})},
 pA115:{t:'self',fx:'transform a0b0ff drums',c:(m,v)=>m.self(v[6],{atk:v[0],crit:[v[1],v[2]],aura:{r:v[3],foe:{ms:-v[4]}}})},
 // 宇喜多直家
 pA11A:{t:'unit',fx:'frenzy c02850 hiss',c:(m,v)=>m.field({at:m.v,follow:m.v.id,every:1,left:1,delay:v[1],r:v[2],d:v[3]+(m.hi?v[7]:0),wild:v[4],after:['pA11B',v[5]]})},
 pA11B:{t:'unit',fx:'chain b04cff ward',c:(m,v)=>{const s=v[5]+(m.hi?v[7]:0);return m.strike(0,0,{ms:-25},s,{tether:[v[2]/100,v[4]/v[3]*v[1]]})}},
 pA11C:{p:v=>({deal:v[0],giant:v[1]})},
 pA11F:{t:'unit',fx:'lightning ff3060 thunder',c:(m,v)=>m.strike(v[1],v[2],null,0,{pure:true})},
 // 大祝鶴
 pA03U:{t:'self',fx:'stars 8fe8ff loose',c:(m,v)=>m.self(v[3],{as:v[0],hit:[{r:v[1],d:v[2]}]})},
 pA0YV:{t:'unit',fx:'blink a0f0ff swish',c:(m,v)=>{m.leap();return m.strike(v[1],m.push(v[2])?v[3]:0)}},
 pA06N:{p:v=>({crit:[v[0],v[1]],flow:{charge:v[2],need:v[3],unit:v[4],d:v[5],s:v[6]}})},
 pA06O:{t:'point',fx:'arrows a8f0ff loose',c:(m,v)=>m.field({every:.5,left:v[6]*2,r:v[0],d:v[2]*v[4]*v[5]*.5/v[3]/6,foe:{ms:-v[1]},s:.8})},
 // 甲斐姬
 pA10M:{t:'line',fx:'wave 6ad0ff splash',c:(m,v)=>{m.pride({as:m.lore(3,2)});m.tide(v[0]);return m.line(v[0],v[2],v[1])}},
 pA10O:{t:'self',fx:'bomb 7ad8ff splash',c:(m,v)=>{m.pride({hit:[{r:m.lore(3,4),d:m.lore(3,5)}]});m.surf();return m.nova(v[0],v[2],v[1])}},
 pA12Y:{t:'self',fx:'skycut ff4a6a swish',c:(m,v)=>{m.pride({armor:m.lore(3,7)});m.self(v[4],{invul:1});m.field({every:v[4]/4,left:4,r:v[0],d:Math.max(v[2],m.power()*v[1])/5,track:m.u.id});return m.nova(v[0],Math.max(v[2],m.power()*v[1])/5,v[3])}},
 pA12U:{p:v=>({crit:[v[0],v[1]]})}
}
export const actives=Object.entries(moves).filter(([,s])=>s.c)
