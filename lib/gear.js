// Every item: what it is made of, what it does. Texts, prices, mana and cooldowns
// come from goods.js (version 16.3B2); the rules below run in craft.js next to the
// skills, with the same words. p: worth while carried. c: what using it does.
// Ranges and radii the texts leave out are estimates.
import {goods} from './goods.js'
const book=Object.fromEntries(goods.map((g,i)=>[g.name,{...g,icon:i}]))
const orb=o=>[{...o,orb:1}]
const cold=(ms,s)=>({foe:{ms:-ms},s})
const bolt={share:'bolt'},fire={share:'fire'},wood={share:'wood'},lamp={share:'lamp'}
const fury=r=>({t:'self',...fire,c:m=>r?m.allies(r,8,{atkp:40}):m.self(8,{atkp:40}),fx:'frenzy ff7a32 blaze'})
const chain=(n,d)=>({t:'unit',rng:700,fx:'lightning 8fd4ff thunder',bot:1,c:m=>m.chain(n,d,0,500)})
const scripture=s=>({t:'any',rng:700,fx:'aurora b7a0ff mend',c:m=>m.v?m.strike(0,0,{ms:-30},s):m.bless(26,{regen:30})})
// Soldiers out of hiding: vanguards strike, strategists shoot.
const ambush=(front,back,rank)=>({t:'self',...wood,fx:'reinforce c8e07a drums',c:m=>{
 const hp=[420,700,1100][rank],atk=[32,52,80][rank]
 m.summon(front,{hp,atk,range:128,s:35,cap:front,src:'van'})
 return m.summon(back,{hp:hp*.65,atk:atk*.9,range:500,s:35,cap:back,src:'sage'})
}})
const soul=n=>({t:'unit',rng:800,share:'soul',charge:6,fx:'siphon a26bff hiss',c:m=>{const k=m.slot.n||0;m.slot.n=0;m.heal(n*k/2);return m.strike(n*k)}})
const blade=(p,o={})=>({p:()=>p,...o})
const shoes=['暗部長靴','仕手能靴','禦魔長踏','琉球浪人木屐']
const boots={暗部長靴:[90,{atk:30,as:30}],仕手能靴:[60,{all:5,aura:{r:900,ally:{mregen:8.5}}}],禦魔長踏:[60,{regen:20,mdr:20}],琉球浪人木屐:[75,{hp:360,evade:15}]}

const rules={
 // 武器
 打刀:blade({atk:14,as:15}),太刀:blade({ag:10}),薙刀:blade({st:10}),杵杖:blade({it:10}),長槍:blade({atk:14}),妖刀:blade({atk:42}),
 // 防具
 褶裙:blade({msf:45},{one:'foot'}),足輕盾:blade({armor:3}),短甲:blade({dull:[50,50]}),疾風衣:blade({as:25}),番頭盾:blade({armor:5}),
 鱗片甲:blade({armor:3,burn:{r:250,d:40}}),胴丸:blade({armor:10}),
 // 雜貨
 洞察寶石:blade({sight:600},{keep:1,t:'self',fx:'scope 8affc4 ward',c:m=>m.reveal(1200,10)}),
 療癒圖騰:{t:'self',fx:'heal 9dffb4 mend',c:m=>m.field({every:1,left:15,r:500,mendp:2,quiet:3})},
 軍糧丸:{uses:2,share:'food',t:'self',fx:'heal ffd98a mend',c:m=>{m.heal(420);m.refill(m.u,210);return m.show()}},
 般若湯:{uses:3,t:'self',fx:'shield ff9ae0 ward',c:m=>m.self(3.5,{immune:1})},
 閃光輪:{t:'point',rng:850,solo:1,fx:'blink ffe27a hiss',c:m=>{const f=m.nova(0,0,0,{at:m.p});m.blink();return f}},
 凍牙輪:{...bolt,t:'self',area:400,fx:'storm 8ad8ff splash',c:m=>m.nova(400,275,0,cold(30,3.5))},
 久棄邪物:{p:()=>({atk:7}),one:'soul',...soul(50)},
 // 書籍
 風之卷:{t:'self',share:'wind',fx:'haste 9fffd0 gale',c:m=>m.allies(800,22,{ms:15})},
 山之卷:{t:'self',share:'hill',fx:'shield d9c08a ward',c:m=>m.self(5,{armor:50})},
 火之卷:fury(800),
 林之卷:{...ambush(1,1,0),one:'wood'},
 怒雷之書:{p:()=>({it:20}),t:'self',sw:1,fx:'storm a9c4ff thunder',c:m=>m.toggle({surge:{cost:75,d:190,r:400}})},
 落石之書:{p:()=>({it:20}),open:150,stock:[4,13],t:'point',rng:900,area:200,fx:'meteor c9a27a crack',c:m=>{
  for(const s of [-1,1])m.field({at:{x:m.p.x-m.dy*45*s,y:m.p.y+m.dx*45*s},every:1,left:1,delay:.5,r:200,d:150});return m.show()}},
 水計之書:{p:()=>({it:20}),open:150,t:'point',rng:800,area:350,fx:'storm 5ec8ff splash',c:m=>{const f=m.nova(350,300,0,{at:m.p,thru:1});for(const a of m.round(m.p,350))m.shove(a,300,.6);return f}},
 火計之書:{p:()=>({it:20}),open:150,t:'point',rng:800,area:300,bot:1,fx:'rain ff6a2a blaze',c:m=>{m.field({every:1,left:5,delay:1,r:300,d:100,siege:.25});return m.nova(300,560,0,{at:m.p,siege:.25})}},
 雷之卷:{...bolt,...chain(6,310)},
 法術書:scripture(7),
 狂風之書:{p:()=>({it:20}),open:150,t:'line',rng:1200,area:300,fx:'tornado c4f0e0 gale',c:m=>m.field({every:.5,left:16,lanes:8,len:1200,r:1200,width:96,spread:600,d:68,thru:1})},
 // 鐵匠
 蠻力鋼:blade({st:5}),迅捷鋼:blade({ag:5}),技巧鋼:blade({it:5}),強化鋼:blade({atk:7}),再生鋼:blade({regen:10}),回魔鋼:blade({flowing:150}),
 生命鋼:blade({hp:300}),法力鋼:blade({mp:200}),能量鋼:blade({all:10}),
 // 珍品
 茶碗:blade({regen:10,flowing:150}),御守:blade({block:[0,60]}),武尊環:blade({crit:[15,2]}),侍的徽章:blade({all:5}),
 爆烈彈:{uses:1,open:220,t:'point',rng:800,area:300,fx:'bomb ffb13c burst',c:m=>m.nova(300,400,0,{at:m.p,lord:.7})},
 手裏劍:{uses:6,open:220,t:'unit',rng:800,fx:'shot d7e3ff swish',c:m=>m.strike(m.v.kind==='hero'?175:250)},
 吹箭:{open:300,share:'dart',t:'unit',rng:500,fx:'poison b6ff7a loose',bot:1,c:m=>m.strike(0,1.5)},
 清酒:{uses:2,t:'self',fx:'haste ffd7a0 gale',c:m=>m.self(10,{ms:m.u.hp<m.u.max/2?15:30})},
 // 神兵
 '池田鬼神丸國重．銘刀':{p:()=>({it:25,ag:20,hp:500,aura:{r:900,troop:1,ally:{atkp:40}}}),t:'self',fx:'summon b06bff drums',c:m=>m.summon(1,{hp:1200+110*m.u.level,atk:70+7*m.u.level,range:128,s:70,cap:1,stats:{immune:1,burn:{r:300,d:40+4*m.u.level}}})},
 '菊一文字則．太刀':{p:()=>({atk:50,ag:25}),t:'unit',rng:700,fx:'web d9b3ff hiss',c:m=>m.strike(0,0,{silence:1,seal:1},5)},
 '長船．太刀':blade({atk:80,crit:[25,3]}),
 '鬼撤．妖刀':{p:()=>({atk:60,it:20,ag:20}),t:'point',rng:800,area:300,bot:1,fx:'lightning ff4a4a thunder',c:m=>m.nova(300,800,1,{at:m.p,pure:1})},
 '正宗．武士刀':blade({atk:75,as:70,atkp:20,mdr:35}),
 '長曾彌虎撤．銘刀':blade({atk:50,st:25,hit:[{p:30,d:280,stun:.4,pure:1}]}),
 '妖刀．村正':{p:()=>({atk:150,hit:orb({drink:52})}),t:'self',fx:'frenzy c93bff swish',c:m=>m.self(15,{as:100})},
 '葵紋越前康繼．禦神刀':{p:()=>({atk:40,all:30}),t:'self',fx:'shield fff0a8 ward',c:m=>m.self(2,{invul:1})},
 '蜻蛉切．銘槍':blade({atk:50,st:25,ms:15,regenp:1,hit:[{p:20,r:300,d:300}]}),
 '鐵碎牙．妖刀':{p:()=>({atk:60,armor:10,gust:{r:600,d:320}}),t:'self',area:500,fx:'cyclone cfe8ff gale',c:m=>m.field({every:1,left:20,r:500,d:0,foe:{as:-190,armor:-10},s:1.2,quiet:2})},
 '鬼丸國鋼．銘刀':{p:()=>({atk:40,it:20,all:10}),t:'self',area:350,bot:1,fx:'thorns ffcf7a crack',c:m=>m.nova(350,250,1.1)},
 '三日月宗近．銘刀':{p:()=>({atk:50,it:40}),t:'unit',rng:700,bot:1,fx:'siphon 7ab8ff hiss',c:m=>m.strike(m.burn(1000))},
 '梅鶯毒．妖刀':{p:()=>({atk:40,ag:20,hit:[{dot:[55,2],pure:1,...cold(25,2)}]}),t:'unit',rng:800,bot:1,fx:'poison 9dff4a loose',c:m=>m.strike(560,0,null,1,{dot:[50,5]})},
 '陸奧守吉行．銘刀':{p:()=>({atk:75,as:65,evade:25}),t:'point',map:1,solo:1,fx:'blink ffc27a hiss',c:m=>{const a=m.friend(m.p);return m.field({at:a,every:1,left:1,delay:3,r:60,d:0,hold:true,jump:1})}},
 '吉光骨食．銘刀':{p:()=>({atk:75,it:20,ag:15,burn:{r:300,d:150}}),t:'unit',rng:700,bot:1,fx:'siphon ff5a7a hiss',c:m=>{const n=Math.min(500,m.v.hp);const f=m.strike(500,0,null,1,{pure:1});m.heal(n);return f}},
 天之叢雲:{p:()=>({atk:105,st:20,it:30}),t:'unit',rng:700,fx:'petals ffd0e8 hiss',c:m=>m.strike(0,0,{disarm:1,silence:1},Math.min(4.8,.6+.6*Math.floor(m.int()/40)),{pure:1})},
 '大典太光世．銘刀':{p:()=>({armor:10,it:40,as:70}),t:'unit',rng:700,bot:1,fx:'smoke c7b8ff hiss',c:m=>m.strike(m.int()*3.5,0,{ether:1,disarm:1,ms:-50},3)},
 '數珠丸恆次．銘刀':{p:()=>({atk:80,hp:600}),t:'self',sw:1,fx:'strength ff8a5a drums',c:m=>m.toggle({atkp:25,as:70,mdr:-25,armor:-15})},
 '童子切安鋼．銘刀':{p:(s,u,on)=>({atk:50,ag:on?50:20,aura:{r:900,foe:{armor:on?-12:-6}}}),one:'child',t:'self',fx:'roar ffb56b drums',c:m=>m.self(20,{mark:1})},
 // 合成武器
 舞雷刀:{from:['打刀','強化鋼','雷之卷'],p:()=>({atk:28,as:15}),...bolt,...chain(8,375)},
 御魂:{from:['杵杖','杵杖'],p:()=>({atk:14,it:20,as:20}),t:'unit',rng:700,fx:'sleep c7a1ff ward',c:m=>{const f=m.strike(0,0,{ms:-100,disarm:1,silence:1,doze:1},4,{pure:1});m.curse(8,{mdr:-30});return f}},
 十字槍:{from:['長槍','長槍','洞察寶石'],...blade({atk:35,evade:15,sight:800})},
 陣太刀:{from:['太刀','蠻力鋼','迅捷鋼','技巧鋼'],...blade({atk:7,ag:10,all:5})},
 野太刀:{from:['太刀','強化鋼','武尊環'],...blade({atk:21,ag:10,crit:[20,2]})},
 長捲:{from:['長槍','再生鋼','蠻力鋼'],p:()=>({atk:28,st:5,regen:10}),t:'self',fx:'frenzy ff4a4a swish',c:m=>{m.pay(.1);return m.self(15,{as:95})}},
 戒杖刀:{from:['太刀','技巧鋼','法術書'],p:()=>({atk:14,ag:5,all:5}),...scripture(8)},
 皆朱槍:{from:['薙刀','火之卷'],p:()=>({atk:28,st:10}),...fury(0)},
 禦神法輪:{from:['杵杖','技巧鋼','疾風衣'],levels:2,p:L=>({it:[20,30][L],as:[30,40][L],hit:orb({sap:[44,58][L],conj:120})}),t:'unit',rng:700,bot:1,fx:'siphon 6fd0ff hiss',c:m=>m.strike(m.burn(435))},
 斬月槍:{from:['薙刀','長槍','蠻力鋼'],...blade({atk:21,st:15})},
 浪人十手:{from:['薙刀','法力鋼'],scroll:800,levels:3,p:L=>({atk:14,st:[10,15,20][L],mp:[300,450,600][L]}),t:'unit',rng:700,bot:1,fx:'orbs 7ab0ff thunder',c:m=>m.strike([300,400,500][m.L]+m.u.capacity*.17)},
 逆刃刀:{from:['打刀','打刀'],one:'back',...blade({atk:35,as:30,hit:[{p:11,stun:.8,pure:1}]})},
 琉璃光姬:{from:['杵杖','法力鋼','再生鋼'],p:()=>({it:10,mp:400,regenp:1,ms:10}),t:'self',fx:'aurora 9ae8ff mend',c:m=>m.field({every:1,left:15,r:500,mendp:2,quiet:3})},
 闇牙黃泉津:{from:['妖刀','久棄邪物'],one:'soul',p:s=>({atk:50,ag:1+3*(s.n||0),it:1+2*(s.n||0)}),...soul(90)},
 星杵:{from:['長槍'],p:()=>({atk:14}),t:'line',rng:1000,area:150,bot:1,fx:'pillar ffe08a thunder',c:m=>m.line(1000,150,350)},
 和泉守兼定:{from:['打刀','再生鋼'],p:()=>({atk:28,as:15,regen:10}),t:'ally',rng:700,fx:'heal 9dffb4 mend',c:m=>m.bless(.1,{},500)},
 忍者刀:{from:['太刀','打刀'],p:()=>({atk:14,ag:10,as:30}),t:'self',fx:'smoke b4a1e8 hiss',c:m=>m.self(6,{veil:1,ms:10,hit:[{d:350,once:1}]})},
 雪走:{from:['太刀','凍牙輪'],p:()=>({atk:28,ag:10}),t:'unit',rng:700,bot:1,fx:'storm 9fe0ff splash',c:m=>{m.nova(250,200,0,{at:m.v,skip:m.v.id,...cold(30,7)});return m.strike(300,0,{ms:-30},7)}},
 統率者鐵扇:{from:['杵杖','太刀','薙刀'],p:()=>({atk:28,all:20}),t:'point',rng:700,area:400,bot:1,fx:'leaves ffd98a gale',c:m=>m.nova(400,0,0,{at:m.p,foe:{silence:1,disarm:1},s:4,troop:10,pure:1})},
 鞍切:{from:['妖刀','侍的徽章'],levels:3,p:L=>({atk:[42,56,70][L],all:5,hit:orb({foe:{armor:-[7,12,15][L]},s:5})})},
 鬼切:{from:['陣太刀'],...blade({atk:28,all:5,ag:10,hit:orb({p:19,cur:14,floor:115})})},
 蜘蛛切:{from:['薙刀','長槍','技巧鋼'],...blade({atk:35,st:15,it:10,aura:{r:600,foe:{ms:-15}}})},
 紅雪左文字:{from:['皆朱槍','野太刀'],p:()=>({atk:60,st:10,ag:10,crit:[27,2]}),...fury(0)},
 桔梗仙冬月:{from:['雪走','杵杖'],p:()=>({atk:50,ag:10,it:10}),t:'unit',rng:700,bot:1,fx:'trap a8ecff splash',c:m=>m.strike(0,0,{ms:-100},2.5,{dot:[196,2.5]})},
 嗜血妖刀:{from:['妖刀','鬼面'],share:'mask',p:()=>({atk:50,all:5,mdr:20}),t:'self',fx:'frenzy ff2843 swish',c:m=>m.self(20,{atk:40,leech:40})},
 備前兼光:{from:['和泉守兼定','戒杖刀'],p:()=>({atk:50,as:30,all:10,after:{id:'bizen',s:5,stats:{atkp:20,regen:11}}}),t:'ally',rng:700,fx:'heal ffe28a mend',c:m=>m.bless(.1,{},650)},
 '鬼蜘蛛．夜哭':{from:['鬼切','蜘蛛切'],...blade({atk:65,all:15,aura:{r:600,foe:{ms:-15}},hit:orb({p:23,cur:14,floor:115})})},
 巨龍:{from:['星杵','回魔鋼'],p:()=>({atk:40,flowing:150,hp:400}),t:'line',rng:1000,area:150,bot:1,fx:'pillar ffb45a thunder',c:m=>m.line(1000,150,480)},
 凍雲:{from:['雪走','太刀'],...blade({atk:42,ag:20,hit:orb({p:16,d:200,core:280,r:325,pure:1,...cold(30,3)})})},
 神直毘御劍:{from:['斬月槍','能量鋼'],p:()=>({atk:50,st:15,all:10}),t:'unit',rng:700,fx:'flash fff3b8 swish',c:m=>m.leap()},
 雷切:{from:['舞雷刀','妖刀'],...blade({atk:80,as:30,hit:orb({p:16,arc:[8,400,500]})})},
 // 合成防具
 鬼頰當:{from:['生命鋼'],...blade({hp:300,regen:10})},
 靜心兜:{from:['足輕盾','回魔鋼'],p:()=>({armor:3,it:5,flowing:150}),t:'self',fx:'heal a6e8ff mend',c:m=>m.self(6,{regen:30,mregen:125/6,calm:1})},
 武士服:{from:['疾風衣','再生鋼','侍的徽章'],levels:2,p:L=>({all:5,regen:[10,20][L],as:[50,70][L]})},
 南蠻胴具足:{from:['鬼頰當','鬼頰當','御守'],...blade({armor:6,hp:780,regen:20,block:[0,30,500,2.5]})},
 狐火大鎧:{from:['鱗片甲','再生鋼'],...blade({armor:5,regen:10,burn:{r:250,d:70}})},
 當世具足:{from:['胴丸','生命鋼','法力鋼'],share:'food',p:()=>({armor:10,hp:480,mp:400}),t:'self',fx:'heal ffd98a mend',c:m=>{m.heal(400);m.refill(m.u,400);return m.show()}},
 鬼之籠手:{from:['短甲','短甲','生命鋼'],p:()=>({hp:400,dull:[65,85]}),t:'self',fx:'siphon ff5a5a hiss',c:m=>{const a=m.offering(300);if(a){m.heal(a.hp);a.hp=0}return m.show()}},
 掛面具足:{from:['番頭盾','侍的徽章','侍的徽章'],...blade({armor:5,all:10,evade:15})},
 真知短甲:{from:['洞察寶石','短甲'],...blade({sight:600,dull:[50,50],mdr:15})},
 制魔腹卷:{from:['番頭盾','再生鋼','再生鋼'],p:()=>({armor:5,regen:20,mdr:20}),t:'self',fx:'blessing 9fd0ff ward',c:m=>m.allies(800,25,{shield:900})},
 吹雪護肩:{from:['番頭盾','杵杖','杵杖'],p:()=>({armor:5,it:20}),t:'self',fx:'shield a8ecff ward',c:m=>m.self(7,{mshield:[45,2.5]})},
 忍者裝束:{from:['掛面具足','疾風衣'],...blade({armor:6,all:10,as:25,evade:25})},
 黑漆塗五枚胴:{from:['靜心兜'],p:()=>({armor:5,it:10,flowing:150}),t:'self',fx:'heal a6e8ff mend',c:m=>m.allies(800,5,{regen:84,mregen:51,calm:1})},
 // 合成名物
 ...Object.fromEntries(shoes.map(n=>[n,{from:['褶裙',...{暗部長靴:['疾風衣','長槍'],仕手能靴:['回魔鋼'],禦魔長踏:['再生鋼','再生鋼'],琉球浪人木屐:['生命鋼','短甲']}[n]],levels:2,raise:1600,one:'foot',t:'self',fx:'shield ffe28a ward',
  p:()=>({msf:boots[n][0],...boots[n][1]}),c:m=>m.self([4.5,7.5][m.L],{immune:1})}])),
 逝者之笏:{from:['能量鋼','法力鋼'],p:()=>({all:15,mp:300}),t:'unit',rng:700,bot:1,fx:'siphon c06bff hiss',c:m=>m.strike(m.v.hp*(35+Math.min(30,3*Math.floor(m.int()/20)))/100,0,null,1,{pure:1})},
 妖化河童殼:{from:['足輕盾','法力鋼'],p:()=>({armor:5,mp:200,mdr:10}),t:'self',fx:'aurora 7ac8ff mend',c:m=>{for(const a of m.kin(800))m.refill(a,250);return m.show()}},
 平蜘蛛釜:{from:['茶碗','生命鋼'],p:()=>({hp:300,regen:10,flowing:150}),t:'ally',rng:700,fx:'shield 9fd0ff ward',c:m=>m.bless(7.5,{mdr:100})},
 御魔護符:{from:['御守'],...blade({block:[0,40,400,2]})},
 月輪鏡:{from:['茶碗'],...lamp,p:()=>({regen:10,flowing:150}),t:'self',fx:'aurora fff3b8 mend',c:m=>m.allies(700,0,null,285,4)},
 八幡鈴:{from:['回魔鋼','迅捷鋼'],...blade({ag:5,hp:150,flowing:150,mdr:10})},
 鬼面:{from:['蠻力鋼','迅捷鋼','技巧鋼'],share:'mask',p:()=>({all:5,mdr:15}),t:'self',fx:'frenzy ff5a5a swish',c:m=>m.self(20,{atk:40,leech:15})},
 薩摩銃:{from:['吹箭'],share:'dart',p:()=>({all:5}),t:'unit',rng:750,bot:1,fx:'shot ffb24e crack',c:m=>m.strike(0,1.8)},
 靈都宮燈:{from:['月輪鏡','番頭盾'],...lamp,p:()=>({regen:20,flowing:150,evade:20}),t:'self',fx:'aurora ffe6a0 mend',c:m=>m.allies(900,0,null,425,8)},
 // 兵書
 '孫子兵法．山之章':{from:['山之卷','蠻力鋼','蠻力鋼'],share:'hill',p:()=>({st:10,aura:{r:900,ally:{armor:6}}}),t:'self',fx:'shield d9c08a ward',c:m=>m.self(5,{armor:50})},
 '孫子兵法．火之章':{from:['火之卷','強化鋼','強化鋼'],p:()=>({atk:14,aura:{r:900,ally:{atkp:15}}}),...fury(800)},
 '孫子兵法．風之章':{from:['風之卷','迅捷鋼','迅捷鋼'],share:'wind',p:()=>({ag:10,aura:{r:900,ally:{ms:7}}}),t:'self',fx:'haste 9fffd0 gale',c:m=>m.allies(800,22,{ms:15})},
 '孫子兵法．林之章':{from:['林之卷','技巧鋼','技巧鋼'],one:'wood',p:()=>({it:10,aura:{r:900,ally:{as:15}}}),...ambush(2,1,0)},
 赤雷捲軸:{from:['雷之卷','技巧鋼','技巧鋼'],p:()=>({it:15}),...chain(3,455),fx:'lightning ff5a4a thunder'},
 大炎上之書:{from:['落石之書','火計之書'],p:()=>({it:15}),t:'point',rng:800,area:350,bot:1,fx:'rain ff4a1a blaze',c:m=>m.field({every:1,left:5,r:350,d:400,dot:[60,5],siege:.28})},
 無上雷暴之書:{from:['狂風之書','怒雷之書'],p:()=>({it:60}),t:'self',area:600,bot:1,fx:'storm 9ab4ff thunder',c:m=>m.field({follow:m.u.id,every:1,left:11,r:600,max:10,pure:1})},
 孫子兵法殘冊:{from:['孫子兵法．林之章','孫子兵法．火之章'],one:'wood',p:()=>({all:10,aura:{r:900,ally:{as:25,atkp:25}}}),...ambush(1,1,1)},
 孫子兵法斷簡:{from:['孫子兵法．風之章','孫子兵法．山之章'],share:'wind',p:()=>({all:10,aura:{r:900,ally:{ms:10,armor:6}}}),t:'self',fx:'haste d8ffb0 gale',c:m=>{m.allies(800,20,{ms:15});for(const a of m.kin(800))if(a.kind==='hero')m.lend(a,4,{armor:40});return m.show()}},
 孫子兵法全本:{from:['孫子兵法殘冊','孫子兵法斷簡'],one:'wood',p:()=>({all:20,aura:{r:900,ally:{armor:7,as:25,ms:10,atkp:25}}}),...ambush(1,1,2)},
 // 原有物品
 烤乳豬:{uses:1,price:60,cd:40,text:'回復生命 220＋最大生命 12%、法力 80＋最大法力 10%。',t:'self',fx:'heal ffd98a mend',c:m=>{m.heal(220+Math.round(m.u.max*.12));m.refill(m.u,80+Math.round(m.u.capacity*.1));return m.show()}},
 巨斧:{price:2100,text:'攻擊傷害+33，生命+125。',...blade({atk:33,hp:125})},
 足輕具足:{price:800,text:'生命+400。',...blade({hp:400})},
 念珠:{price:750,text:'法力+350，每秒回復12法力。',...blade({mp:350,mregen:12})},
 名刀:{price:1500,text:'攻擊傷害+22。',...blade({atk:22})},
 南蠻胴:{price:2400,text:'生命+700，每秒回復16生命值。',...blade({hp:700,regen:16})},
 陣羽織:{price:3200,text:'生命+450，法力+300，攻擊傷害+25。',...blade({hp:450,mp:300,atk:25})}
}
// Texts that promise something this version leaves out say what it does instead.
const texts={
 洞察寶石:'攜帶時偵測範圍600內的隱形單位。使用後偵測1200內的隱形部隊，並追蹤10秒。不得售回。',
 清酒:'移動速度提升30%，持續10秒，可使用2次。生命低於50%時效果減半。',
 落石之書:'智慧+20。每13秒增加1充能次數，上限4次。召喚與施法方向垂直的兩顆巨石，各對周圍敵人造成150傷害。開戰150秒後可購買。',
 御魂:'攻擊傷害+14，智慧+20，攻速+20%。將指定的敵軍催眠4秒，受到傷害時會醒來，並使其在8秒內受到的法術傷害增加30%。無視魔法免疫。',
 '池田鬼神丸國重．銘刀':'智慧+25，靈活+20，生命+500，周圍非英雄友軍增加40%攻擊傷害。召喚一隻強大的疫鬼神70秒，免疫法術並持續傷害周圍敵人，能力隨持有者等級增加。',
 '鐵碎牙．妖刀':'攻擊傷害+60，護甲+10。每秒隨機對周圍的一個敵人造成320傷害，不會致死。召喚風陣，風陣內的敵人減慢190%攻速、降低10護甲，持續20秒。',
 '陸奧守吉行．銘刀':'攻擊傷害+75，攻速+65%。25%機率格擋攻擊。施法3秒後，傳送到離指定位置最近的非英雄友軍身旁。',
 蜘蛛切:'攻擊傷害+35，力量+15，智慧+10。減緩周圍敵人15%移動速度。'
}
const tiers=['',' Lv2',' Lv3']
const shelves=[
 ['武器','打刀 太刀 薙刀 杵杖 長槍 妖刀 巨斧 名刀'],
 ['防具','褶裙 足輕盾 短甲 疾風衣 番頭盾 鱗片甲 胴丸 足輕具足 南蠻胴 陣羽織'],
 ['雜貨','烤乳豬 清酒 軍糧丸 般若湯 洞察寶石 療癒圖騰 閃光輪 凍牙輪 久棄邪物 爆烈彈 手裏劍 吹箭 茶碗 御守 武尊環 侍的徽章 念珠'],
 ['書籍','風之卷 山之卷 火之卷 林之卷 雷之卷 法術書 怒雷之書 落石之書 水計之書 火計之書 狂風之書'],
 ['鐵匠','蠻力鋼 迅捷鋼 技巧鋼 強化鋼 再生鋼 回魔鋼 生命鋼 法力鋼 能量鋼'],
 ['合成刀槍','舞雷刀 御魂 十字槍 陣太刀 野太刀 長捲 戒杖刀 皆朱槍 禦神法輪 斬月槍 浪人十手 逆刃刀 琉璃光姬 闇牙黃泉津 星杵 和泉守兼定 忍者刀 雪走 統率者鐵扇 鞍切 鬼切 蜘蛛切 紅雪左文字 桔梗仙冬月 嗜血妖刀 備前兼光 鬼蜘蛛．夜哭 巨龍 凍雲 神直毘御劍 雷切'],
 ['合成甲冑','鬼頰當 靜心兜 武士服 南蠻胴具足 狐火大鎧 當世具足 鬼之籠手 掛面具足 真知短甲 制魔腹卷 吹雪護肩 忍者裝束 黑漆塗五枚胴'],
 ['合成名物','暗部長靴 仕手能靴 禦魔長踏 琉球浪人木屐 逝者之笏 妖化河童殼 平蜘蛛釜 御魔護符 月輪鏡 八幡鈴 鬼面 薩摩銃 靈都宮燈'],
 ['合成兵書','孫子兵法．山之章 孫子兵法．火之章 孫子兵法．風之章 孫子兵法．林之章 赤雷捲軸 大炎上之書 無上雷暴之書 孫子兵法殘冊 孫子兵法斷簡 孫子兵法全本'],
 ['神兵','池田鬼神丸國重．銘刀 菊一文字則．太刀 長船．太刀 鬼撤．妖刀 正宗．武士刀 長曾彌虎撤．銘刀 妖刀．村正 葵紋越前康繼．禦神刀 蜻蛉切．銘槍 鐵碎牙．妖刀 鬼丸國鋼．銘刀 三日月宗近．銘刀 梅鶯毒．妖刀 陸奧守吉行．銘刀 吉光骨食．銘刀 天之叢雲 大典太光世．銘刀 數珠丸恆次．銘刀 童子切安鋼．銘刀']
]
export const shelfNames=shelves.map(s=>s[0])
const extras=['烤乳豬','巨斧','足輕具足','念珠','名刀','南蠻胴','陣羽織']
// (10/20) in a text lists the levels of an item; each level shows its own number.
const spell=(s,L)=>s.replace('(10+20)','(10/20)').replace('首次犒賞(150秒)','150秒').replace(/\(([\d./]+)\)/g,(_,n)=>n.split('/')[L]??n.split('/').at(-1)).replace('可透過製作單再次強化，最多兩次。','').replace('可透過製作單再次強化。','').replace('可透過製作單再次強化','').replace(/，可透過「破魔珠寶」進行強化/,'')
export const items=shelves.flatMap(([,names],shelf)=>names.split(' ').flatMap(name=>{
 const r=rules[name],b=book[name]||{icon:goods.length+extras.indexOf(name),price:r.price,mana:0,cd:r.cd||0,text:[r.text]}
 return Array.from({length:r.levels||1},(_,L)=>({...r,name:name+tiers[L],shelf,icon:b.icon,L,mana:b.mana,cd:b.cd,rng:r.rng||0,area:r.area||0,
  parts:L?[name+tiers[L-1]]:r.from||[],scroll:r.from?(L&&r.raise)||(r.scroll??b.price):b.price,
  text:spell(texts[name]||b.text.join(''),L)}))
}))
export const itemNo=Object.fromEntries(items.map((q,i)=>[q.name,i]))
for(const [i,q] of items.entries()){
 q.id='gear'+i;q.parts=q.parts.map(n=>itemNo[n])
 // What the skill engine expects of anything it casts.
 q.skill={id:q.id,key:'',v:[],cost:q.mana,cost0:1,ticks:Math.round(q.cd*10),rng:q.rng,area:q.area,name:q.name,aim:q.t,map:!!q.map}
}
const total=i=>items[i].cost??=items[i].scroll+items[i].parts.reduce((n,k)=>n+total(k),0)
items.forEach((_,i)=>total(i))
export const relics=Object.fromEntries(items.filter(q=>q.c).map(q=>[q.id,q]))
export const pockets=6
export const emptyBag=()=>Array(pockets).fill(null)
// Buying one item takes along the parts already carried, and those paid for but still on
// their way: what it costs, which slots it uses up, and which orders it replaces.
// Parts waiting to be sold stay out of it.
export function quote(bag,i,coming=[]){
 const used=[],merged=[],need=k=>{
  const s=bag.findIndex((q,n)=>q?.i===k&&!q.due&&!q.sale&&!used.includes(n))
  if(s>=0){used.push(s);return 0}
  const o=coming.find(o=>o.i===k&&!merged.includes(o))
  if(o){merged.push(o);used.push(...o.used);return 0}
  return items[k].scroll+items[k].parts.reduce((n,p)=>n+need(p),0)
 }
 return {cost:items[i].scroll+items[i].parts.reduce((n,p)=>n+need(p),0),used,merged}
}
// The map's merchants pay back 80 %.
export const resale=q=>items[q.i].keep?0:Math.floor(items[q.i].cost*.8*(items[q.i].uses?q.n/items[q.i].uses:1))
// Marked for sale, still carried until the horse collects them.
export const wares=u=>(u.bag||[]).filter(q=>q?.sale)
export const itemTimer=i=>items[i].share||items[i].name.split(' ')[0]
// Shared cooldown groups and one-of-a-kind groups.
// Bought, still on the horse or waiting for it.
export const ordered=u=>[...(u.horse?.load||[]),...(u.orders||[])]
export function refusal(u,i,tick){
 const q=items[i],{cost,used,merged}=quote(u.bag,i,ordered(u)),coming=ordered(u).filter(o=>!merged.includes(o))
 if(q.open&&tick<q.open*10)return '開戰 '+q.open+' 秒後才能購買'
 if(q.one&&(u.bag.some((b,n)=>b&&!b.due&&!used.includes(n)&&items[b.i].one===q.one)||coming.some(o=>items[o.i].one===q.one)))return '同類物品只能持有一件'
 // Supplies of one kind share a slot, those under way included.
 const pile=q.uses&&u.bag.find(b=>b?.i===i),more=q.uses?coming.filter(o=>o.i===i).length:0
 if(pile||more){if((pile?.n||0)+more*q.uses>q.uses*2)return '最多攜帶三份'}
 else if(!used.length){
  const claims=new Set(coming.filter(o=>!o.used.length&&!u.bag.some(b=>b?.i===o.i&&items[o.i].uses)).map((o,n)=>items[o.i].uses?'pile'+o.i:n))
  if(u.bag.filter(b=>!b).length<=claims.size)return '物品欄已滿'
 }
 if(u.coins<cost)return '金錢不足'
}
// Primary attributes of the first 23 heroes, from the 12.1c map. The others carry their own.
const agile='服部半藏 森蘭丸 濃姬 柳生宗嚴 明智秀滿 明智光秀 佐佐木小次郎 宮本武藏 望月千代女 菊姬 百地三太夫 風魔小太郎 伊達政宗 淺井長政 雜賀孫市 霧隱才藏'.split(' ')
export const primary=h=>h.prim||(h.name==='阿市'?'INT':agile.includes(h.name)?'AGI':'STR')
// What computer heroes save up for, in order.
export const wishes=Object.fromEntries(Object.entries({
 STR:'斬月槍 鬼頰當 皆朱槍 武士服 紅雪左文字 蜻蛉切．銘槍',
 AGI:'野太刀 陣太刀 鬼切 武士服 舞雷刀 雷切',
 INT:'赤雷捲軸 星杵 琉璃光姬 巨龍 統率者鐵扇 逝者之笏'
}).map(([k,v])=>[k,v.split(' ').map(n=>itemNo[n])]))
