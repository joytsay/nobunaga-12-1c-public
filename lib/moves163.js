// The 23 heroes first taken from 12.1c, with the rules of version 16.3B2 as the
// 信長之野望資訊站 describes them. Same format as moves.js: v holds the numbers of
// each level's own text. Ranges, radii and timing the text leaves out follow the
// closest skill of the 12.1c and P17.0C2 maps.
const slow=(ms,as=0)=>({ms:-ms,as:-as})
const image=(m,n,secs,deal,taken,o={})=>m.summon(n,{hp:m.u.max,atk:m.u.atk*deal/100,range:m.u.range*3,s:secs,mirror:true,cap:o.cap||n,stats:{taken},...o})
// 迷蹤步: unseen for v[4] seconds, the first blow out of hiding adds v[3].
const vanish=(m,v)=>m.self(v[4],{veil:1,ms:v[2],hit:[{d:v[3],once:1}]})
export const seasonedMoves={
 // 織田信長
 qc01W:{t:'line',fx:'shot ffb24e crack',c:(m,v)=>m.line(1500,200,v[0])},
 qc01E:{t:'point',fx:'thorns c157ff thunder',c:(m,v)=>{const f=m.nova(530,v[0],v[1],{at:m.p});m.self(v[3],{atk:v[2]});return f}},
 qc01T:{t:'self',fx:'cyclone ff4119 blaze Attack_Walk_Stand_Spin',c:(m,v)=>m.self(v[1],{immune:1,disarm:1,spin:1,burn:{r:350,d:v[0]+v[2]}})},
 qc01P:{p:v=>({atk:v[0],crit:[v[1],v[2]]})},
 // 服部半藏
 qb01W:{t:'self',fx:'mirror 899fff gale Spell',c:(m,v)=>{m.cleanse();return image(m,v[0],8,0,100)}},
 qb01E:{t:'line',r:v=>v[0],fx:'hook d7e3ff clash',c:(m,v)=>m.hook(v[0],115,v[1],true)},
 qb01T:{t:'point',fx:'ambush ac9bff swish',c:(m,v)=>{m.self(v[2],{invul:1,veil:2});return m.field({at:{x:m.p.x-m.dx*400/3,y:m.p.y-m.dy*400/3},every:.25,left:v[2]*4,lanes:v[0]/4,len:800,r:800,width:96,spread:800,d:v[1],thru:1,hold:true,locked:1})}},
 qb01P:{t:'self',fx:'smoke b4a1e8 hiss Stand',p:v=>({evade:v[0],crit:[v[1],3]}),c:(m,v)=>vanish(m,[0,0,v[2],v[3],v[4]])},
 // 本多忠勝. 奮起 works twice as well during 戰國最強.
 qa07W:{t:'self',fx:'shield 8af5ff ward Stand_Ready',c:(m,v)=>m.self(v[0],{absorb:1})},
 qa07E:{t:'self',fx:'lightning ff4837 thunder',c:(m,v)=>m.nova(350,v[0],0,{foe:slow(v[1]),s:v[2]})},
 qa07T:{t:'self',fx:'transform 50dfff drums Morph',c:(m,v)=>m.self(v[4],{alt:1,atk:v[2],as:(v[0]/v[1]-1)*100,msf:v[3]})},
 qa07P:{t:'self',fx:'strength ffb347 drums Stand_Ready',p:v=>({hit:[{r:v[0],k:v[1]/100}]}),c:(m,v)=>{const x=m.has('qa07T')?2:1;m.heal(m.u.max*v[2]*x/100);return m.self(v[4],{as:v[3]*x})}},
 // 前田利家
 qb02W:{t:'unit',fx:'thrust ffb12b clash',c:(m,v)=>{const f=m.show(),wall=m.push(400);m.strike(v[0],0,slow(v[1]),v[2]);if(wall)m.nova(300,v[0],0,{at:m.v,foe:slow(v[1]),s:v[2],skip:m.v.id});return f}},
 qb02E:{t:'unit',fx:'launch ff8042 gale',c:(m,v)=>{const f=m.strike(v[0],v[1]);m.through();return f}},
 qb02T:{t:'self',fx:'roar ff903b drums Morph',c:(m,v)=>{m.stoke('qb02P',v[1]*12);return m.self(v[2],{alt:1,evade:v[0],floor:522})}},
 qb02P:{p:(v,u)=>({atk:v[0],hp:25*v[0],hit:[{stack:[v[1],v[1]*v[2],60],same:1}]})},
 // 森蘭丸
 qc07W:{t:'point',fx:'arrows 759fff thunder',c:(m,v)=>{const f=m.nova(450,v[0],0,{at:m.p});m.self(v[1],{atkp:v[2],mdr:v[3]});return f}},
 qc07E:{t:'point',r:v=>v[0],solo:1,fx:'blink 9af9ff hiss',c:m=>{const f=m.nova(0,0,0,{at:m.p});m.blink();return f}},
 qc07R:{t:'unit',fx:'arrow 63e9ff loose',c:(m,v)=>m.strike(v[0],v[1])},
 qc07T:{t:'self',sw:1,fx:'barrage 9fd0ff loose',p:v=>({atk:v[0]}),c:(m,v)=>m.toggle({multi:v[1],atkp:-v[2]})},
 // 濃姬
 qc02W:{t:'self',fx:'barrage ffd67b crack',c:(m,v)=>m.nova(600,v[0])},
 qc02E:{t:'self',fx:'wheel ff6c2a blaze',c:(m,v)=>m.nova(300,v[0],0,{away:[300,v[1]]})},
 qc02T:{t:'point',fx:'bomb ffb13c burst',c:(m,v)=>{const n=m.count(3);return m.field({every:1,left:1,delay:.4,r:300,d:v[0],flat:v[1]*m.u.level,stun:n?0:v[3]})}},
 qc02P:{t:'point',fx:'mine ffbb43 crack',p:v=>({crit:[v[0],2]}),c:(m,v)=>{const f=m.field({trap:120,arm:1,sense:180,every:1,left:1,r:350,d:v[1],thru:1});for(const s of [-1,1])m.field({at:{x:m.p.x-m.dy*40*s,y:m.p.y+m.dx*40*s},trap:v[2],arm:1,sense:180,every:1,left:1,r:350,d:v[1],thru:1});return f}},
 // 柳生宗嚴
 qh12W:{t:'unit',fx:'parry ecf8ff clash',c:(m,v)=>{const f=m.strike(m.v.max*v[1]/100,0,slow(100),v[0]);m.self(v[2],{dr:v[3],regenp:v[4]});return f}},
 qh12E:{t:'point',fx:'rush 81cdff swish',c:(m,v)=>{const f=m.nova(300,0,0,{at:m.p,foe:{silence:1},s:v[0]});m.blink();m.self(v[1],{as:v[2]});return f}},
 qh12T:{t:'ally',all:1,fx:'heal 9fe8ff mend Spell',c:(m,v)=>{const w=m.w,f=m.bless(.1,{},w.max*v[0]/100);m.heal(m.u.max*v[0]/100);if(w!==m.u)m.join(w);m.self(v[2],{atk:v[1]});return f}},
 qh12P:{t:'self',fx:'flurry e8f4ff swish Stand_Ready',p:v=>({hp:v[0]}),c:(m,v)=>m.self(v[3],{ms:v[1],hit:[{n:3,r:200,whole:1,stun:v[2],pure:1}]})},
 // 前田慶次
 qg05W:{t:'self',fx:'haste 65ffb1 gale Stand_Ready',c:(m,v)=>m.self(v[2],{ms:v[0],as:v[1]})},
 qg05E:{t:'self',fx:'storm 64c1ff thunder',c:(m,v)=>m.nova(400,v[0])},
 qg05T:{t:'point',map:1,fx:'lightning 64dbff bolt',c:(m,v)=>{return m.field({every:1,left:1,delay:v[2],r:350,d:v[1],stun:v[0],pure:1,hold:true,jump:1})}},
 qg05P:{p:v=>({atk:v[0],hit:[{foe:slow(v[2],v[1]),s:v[3]}]})},
 // 明智秀滿. Images of his targets fight for him.
 qg02W:{t:'line',fx:'wave 45ccff splash',c:(m,v)=>m.line(800,0,v[0],0,{taper:[200,400],each:a=>a.kind==='hero'&&image(m,1,8,v[1],v[2]-100,{at:a,mirror:a.hero,hp:a.max,atk:a.atk*v[1]/100,range:a.range*3,cap:5})})},
 qg02E:{t:'point',solo:1,fx:'blink b59aff gale',c:(m,v)=>{const f=image(m,1,8,30,200,{src:'qg02E'});m.blink();m.self(v[3],{as:v[1],ms:v[2]});return f}},
 qg02T:{t:'unit',fx:'flurry ff5026 blaze Attack',c:(m,v)=>{const f=m.v.hp<v[0]?m.execute(100):m.strike(v[1],v[2],null,1,{pure:1});m.self(v[3],{hit:[{p:v[4],r:250,d:v[5],pure:1}]});return f}},
 qg02P:{p:v=>({evade:v[0],hit:[{every:v[4],image:[v[1],v[2],v[3]]}]})},
 // 明智光秀. 血火共刃 charges the next W or E.
 qg01W:{t:'self',fx:'frenzy ff2843 swish Attack_Slam',c:(m,v)=>{const q=m.charge('qg01P');return m.self(v[2],{ms:v[0],as:q?q[7]:0,hit:[{r:190,d:v[1],pure:1}]})}},
 qg01E:{t:'point',fx:'rain ff8138 blaze',c:(m,v)=>{const q=m.charge('qg01P');let extra=0;if(q){extra=1;while(extra<q[4]&&m.luck(70+extra)*100<q[3])extra++}
  const f=m.field({every:1,left:1,delay:v[0],r:250,d:v[1],stun:v[2]});if(extra)m.field({every:.5,left:extra,delay:v[0]+.5,r:250,d:q[5]});return f}},
 qg01T:{t:'point',fx:'meteor ff4320 burst',c:(m,v)=>m.field({every:.2,left:v[2],scatter:700,r:250,d:v[0],stun:v[1],siege:1})},
 qg01P:{p:v=>({crit:[v[0],v[1]]})},
 // 佐佐木小次郎. 嚴流 changes his other skills while it lasts.
 qh10W:{t:'self',fx:'swallow afff6b swish',c:(m,v)=>{m.self(v[0],{invul:1,veil:2});return m.field({every:1,left:1,delay:v[0],r:350,d:v[1],thru:m.has('qh10P')?1:0,hold:true,locked:1})}},
 qh10E:{t:'unit',r:v=>v[0],fx:'recall 52fea8 gale',c:(m,v)=>{const f=m.strike(v[1],v[2]);m.mark(m.v,'qh10E',v[2]);if(m.has('qh10P'))m.reel(m.v);return f}},
 qh10T:{t:'self',fx:'fissure ff7821 burst',c:(m,v)=>m.nova(500,v[1],v[0],{cur:v[2],pure:1})},
 qh10P:{t:'self',fx:'frenzy bfe8ff swish Attack',p:(v,u,h,cd,on)=>({reach:v[0],evade:v[1],...(on('qh10P')?{crit:[v[2],v[3]/100]}:{})}),c:(m,v)=>{for(const a of m.near(800))if(m.marked(a,'qh10E'))m.reel(a);return m.self(v[5],{as:v[4]})}},
 // 宮本武藏
 qh09W:{t:'self',fx:'crescent ffe49d swish Attack_Walk_Stand_Spin',c:(m,v)=>{m.self(v[1],{immune:1});return m.field({track:m.u.id,at:m.u,every:.5,left:v[1]*2,r:250,d:v[0]/2})}},
 qh09E:{t:'unit',fx:'chain d6edff clash',c:(m,v)=>{const f=m.strike(0,v[0]);m.leap();m.field({at:m.v,follow:m.v.id,every:.4,left:v[1],delay:.4,r:30,d:m.power(),only:m.v.id,hold:true,locked:1});return f}},
 qh09T:{t:'point',fx:'leap ff932a burst Spell_Slam',c:(m,v)=>{m.flight(.5);return m.field({gaps:Array.from({length:v[1]},(_,i)=>Math.max(1,5-i)),every:.5,left:v[1],delay:.5,r:300,d:v[0],pure:1,hold:true,locked:1})}},
 qh09P:{p:v=>({evade:v[0],crit:[v[1],v[2]]})},
 // 阿市. 自我奉獻 is always with her.
 qh05W:{t:'unit',fx:'chain fff3b0 ward Spell',p:()=>({skin:20}),c:(m,v)=>{const f=m.strike(0,.1),w=m.v;m.field({at:w,follow:w.id,every:1,left:1,delay:v[0],r:1,only:w.id,d:0,link:[v[1],v[2],v[4]]});return m.devote(f)}},
 qh05E:{t:'ally',all:2,fx:'blessing fff18f ward',c:(m,v)=>m.devote(m.bless(v[3],{armor:v[0],atkp:v[1],regen:v[2]}))},
 qh05R:{t:'point',fx:'orbs ffd9f2 ward Spell',c:(m,v)=>m.devote(m.nova(180,v[0]+m.int()*v[1],0,{at:m.p}))},
 qh05T:{t:'self',fx:'aurora 6dffd5 mend Spell_Channel',c:(m,v)=>m.devote(m.field({every:1,left:1,delay:.7,r:800,d:0,max:v[1],least:v[0],floor:v[0],mendp:v[2],hold:true}))},
 // 望月千代女. The hound grows with her level.
 qe04W:{t:'unit',fx:'fang a4ffa4 clash',c:(m,v)=>{const dogs=m.crew('qe04P'),f=dogs.length?m.strike(v[0]):m.show();for(const a of dogs){a.x=m.v.x-m.dx*18;a.y=m.v.y-m.dy*18;a.focus=m.v.id;m.lend(a,v[1],{atk:v[2]})}m.self(v[1],{atk:v[2]});return f}},
 qe04E:{t:'self',fx:'leaves 9cf755 swish',c:(m,v)=>m.nova(500,v[0],v[1])},
 qe04T:{t:'self',fx:'transform 9cffb0 drums Spell',c:(m,v)=>{for(const a of m.crew('qe04P'))m.lend(a,v[2],{atkp:v[0],mdr:v[1]});return m.self(v[2],{atkp:v[0],mdr:v[1]})}},
 qe04P:{t:'self',fx:'summon a4ffa4 gale Spell',p:v=>({ms:v[0],as:v[1]}),c:(m,v)=>m.summon(1,{hp:700+100*m.u.level,atk:40+6*m.u.level,range:128,rate:1,pace:360,s:0,renew:1,stats:{ms:v[0],as:v[1],armor:3+m.r,...(m.r>0?{hit:[{p:15,d:60,stun:.65}]}:{}),...(m.u.level>=16?{veil:1}:{})}})},
 // 今川義元
 qe03W:{t:'self',fx:'strength ffa451 drums Spell_Throw',c:(m,v)=>m.self(v[1],{atk:v[0],immune:1})},
 qe03E:{t:'self',sw:1,fx:'flameArrow ff742d loose Attack',c:(m,v)=>m.toggle({hit:[{d:v[0],cost:8,siege:1}]})},
 qe03T:{t:'self',fx:'smoke ffcf8a drums Spell',c:(m,v)=>{const f=m.nova(350,0,v[0]);m.field({track:m.u.id,at:m.u,every:v[1],left:Math.round(v[4]/v[1]),r:1,d:0,crew:[v[2],v[3],8]});return f}},
 qe03P:{p:(v,u)=>({atk:v[0],hp:25*v[0],skin:v[1],multi:u.level>=8?2:0})},
 // 菊姬. 截殺術 marks whoever wounds her.
 qd11W:{t:'self',fx:'petals ff95c8 swish',c:(m,v)=>m.nova(500,v[0],0,{flat:m.keen()*v[1]})},
 qd11E:{t:'self',fx:'heal ffb0c8 mend Stand',c:(m,v)=>{m.self(v[0],{agi:v[1],atk:v[1],as:v[1]});m.field({track:m.u.id,at:m.u,every:1,left:v[3],delay:1,r:1,d:0,selfheal:v[2],hold:true});return m.show()}},
 qd11T:{t:'unit',fx:'crescent ff9ac8 swish Attack',c:(m,v)=>{if(!m.free)m.self(v[3],{free:'qd11T',crit:[v[4],v[5]]});const f=m.strike(m.keen()*v[1],v[0],null,1,{pure:1});m.leap();m.spend(v[2]);return f}},
 qd11P:{p:(v,u)=>({ms:v[0],agi:3*(u.kills||0),atk:3*(u.kills||0),as:3*(u.kills||0),grudge:[v[1],v[2],v[3],v[4],v[5]]})},
 // 百地三太夫
 qe01W:{t:'unit',fx:'poison c8a0ff hiss',c:(m,v)=>m.strike(v[0],0,{miss:v[2]},v[1])},
 qe01E:{t:'unit',fx:'sleep c7a1ff ward',c:(m,v)=>m.strike(0,0,{ms:-100,disarm:1,silence:1,doze:1},v[0])},
 qe01T:{t:'point',fx:'tornado 88ffe0 gale',c:(m,v)=>m.field({every:.5,left:v[3]*2,r:v[0],d:v[1]/2,thru:1,foe:slow(v[2],v[2]),s:.8,pure:1})},
 qe01P:{t:'self',sw:1,fx:'smoke b09a78 crack Stand',p:v=>({as:v[0],hit:[{bite:v[1]}],feast:v[2]}),c:m=>m.toggle({veil:2,disarm:1,armor:10,ms:-36,regen:20,mregen:6})},
 // 風魔小太郎
 qd02W:{t:'unit',fx:'mirror c7a1ff gale',c:(m,v)=>{image(m,1,v[2],v[0],v[1]-100,{at:m.v,mirror:m.v.kind==='hero'?m.v.hero:true,hp:m.v.max,atk:m.v.atk*v[0]/100,range:m.v.range*3});return m.strike(0)}},
 qd02E:{t:'self',fx:'trail ff7024 blaze Stand_Ready',c:(m,v)=>m.field({trail:10,every:.5,left:v[1]*2+20,r:100,d:v[0]/2})},
 qd02R:{t:'unit',fx:'stars 98daff clash',c:(m,v)=>{const f=m.strike(0,0,slow(100),v[0]);m.field({at:m.v,follow:m.v.id,every:.2,left:3,delay:.5,r:30,d:v[1]/3*v[2],only:m.v.id});return f}},
 qd02T:{t:'unit',fx:'orbs ff404a thunder Stand_Channel',c:(m,v)=>{const f=m.strike(0,v[0]);m.field({at:m.v,follow:m.v.id,every:v[1],left:v[4],delay:1,r:30,d:v[2],stun:v[3],only:m.v.id,pure:1});return f}},
 // 伊達政宗
 qd04W:{t:'point',r:v=>v[1],fx:'rush ff782c gale',c:(m,v)=>{const f=m.line(3*Math.hypot(m.p.x-m.u.x,m.p.y-m.u.y),500,v[0]);m.blink();return f}},
 qd04E:{t:'point',fx:'pillar ff4c18 burst',c:(m,v)=>m.field({every:1,left:1,delay:.6,r:300,d:v[0],stun:v[1]})},
 qd04T:{t:'self',fx:'transform ffbc54 crack Morph',c:(m,v)=>m.self(v[4],{alt:1,gun:1,sure:1,range:v[0],atk:v[1],hit:[{p:v[2],stun:v[3]}]})},
 qd04P:{p:v=>({atk:v[0],as:v[0]})},
 // 淺井長政
 qd08W:{t:'line',fx:'fang d7f7ff swish',c:(m,v)=>m.line(1200,200,v[0])},
 qd08E:{t:'unit',fx:'flash 7fedff clash',c:(m,v)=>{const f=m.strike(v[0],v[1]);m.burn(v[3]);m.leap();return f}},
 qd08T:{t:'line',fx:'greatFang 60d3ff gale',c:(m,v)=>m.line(1300,300,v[0])},
 qd08P:{p:v=>({as:v[0],flow:{s:v[1],unit:1,cap:v[4],atk:v[2],dr:v[3]}})},
 // 真田幸村
 qd06W:{t:'self',fx:'strength ff3034 drums',c:(m,v)=>m.allies(700,v[2],{atk:v[0],mregen:v[1]})},
 qd06E:{t:'unit',fx:'thrust ff3848 clash',c:(m,v)=>m.chain(v[0],v[1],0,500,v[2],{daze:1})},
 qd06T:{t:'self',fx:'roar ff323c drums Attack_Slam',c:(m,v)=>{for(const a of m.g.units)if(a.t===m.u.t&&a.kind==='hero'&&a.hp>0&&a!==m.u)m.lend(a,v[4],{ms:v[3]});return m.self(v[4],{alt:1,hp:v[2],as:(v[0]/v[1]-1)*100,ms:v[3]})}},
 qd06P:{p:v=>({evade:v[0],ward:[v[2],v[1],v[3]]})},
 // 雜賀孫市
 qd01W:{t:'self',fx:'scope ffe08c loose Morph',c:(m,v)=>m.self(v[2],{alt:1,atk:v[0],reach:v[1]})},
 qd01E:{t:'self',fx:'reinforce f9c480 drums Spell',c:(m,v)=>m.summon(v[0],{hp:v[1],atk:v[2],range:700,rate:1.4,pace:320,s:0,renew:1,gun:1})},
 qd01T:{t:'self',fx:'triple ffb24e crack Morph',c:(m,v)=>m.self(v[1],{atkp:v[0]})},
 qd01P:{p:v=>({bane:v})},
 // 霧隱才藏
 qe05W:{t:'point',fx:'mine b59aff hiss Attack',c:(m,v)=>{m.field({trap:v[2],arm:1,sense:350,any:1,every:1,left:1,r:350,d:0,stun:v[0]});return m.field({trap:v[2],arm:1,sense:350,any:1,every:1,left:v[3],delay:.5,r:60,pick:600,d:20+m.keen()*v[1]})}},
 qe05E:{t:'unit',fx:'poison 93f141 hiss Attack',p:v=>({hit:[{foe:slow(v[0]),s:2}]}),c:(m,v)=>m.strike(v[1],0,slow(v[2]),v[4],{dot:[v[3],v[4]]})},
 qe05R:{t:'point',fx:'blink b59aff gale Stand_4',c:(m,v)=>{const f=m.nova(250,v[1],0,{at:m.p,thru:v[2]});m.blink();return f}},
 qe05T:{t:'self',fx:'ambush b59aff gale Stand_4',c:(m,v)=>m.self(v[2],{veil:1,ms:v[0],hit:[{d:v[1],once:1}]})}
}
