// 12.1c heroes, from the unit, ability and trigger data of the 12.1c AI map.
// Same format as moves.js: v holds the numbers of each level's own map tip.
// Values the tip leaves out come from the ability table or war3map.j.
const slow=(ms,as=ms)=>({ms:-ms,as:-as})
// Both fighters are lifted out of the battle until the last blow lands.
const duel=(m,secs,dmg)=>{const w=m.v,f=m.strike(0,secs);m.leap();m.self(secs,{invul:1});m.lift(w,secs,3);m.field({at:w,follow:w.id,every:1,left:1,delay:secs,r:30,d:dmg,only:w.id,hold:true,locked:1});return f}
export const classic={
 // 織田信長
 A05G:{t:'line',c:(m,v)=>m.line(v[0],2*v[2],v[1])},
 A04O:{t:'point',c:(m,v)=>{const f=m.nova(v[0],0,v[5],{at:m.p});m.self(v[7],{atk:v[6]});m.field({every:1,left:v[1],delay:.8,r:v[0],d:v[4],hold:true});return f}},
 A0JJ:{t:'self',c:(m,v)=>m.self(v[2],{immune:1,disarm:1,spin:1,burn:{r:v[0],d:v[1]}})},
 A0IN:{p:v=>({as:v[0],crit:[v[1],v[2]]})},
 // 服部半藏
 A07S:{t:'line',c:(m,v)=>m.hook(v[0],115,v[1])},
 A04L:{t:'self',c:(m,v)=>{m.cleanse();return m.summon(v[0],{hp:m.u.max,atk:0,range:m.u.range*3,s:v[2],mirror:true,cap:v[0],stats:{taken:100*(v[1]-1)}})}},
 A04J:{t:'point',c:(m,v)=>{m.self(v[3],{invul:1,veil:2});return m.field({at:{x:m.p.x-m.dx*v[0]/3,y:m.p.y-m.dy*v[0]/3},every:.25,left:v[3]*4,lanes:v[2]/4,len:2*v[0],r:2*v[0],width:96,spread:2*v[0],d:v[1],hold:true,locked:1})}},
 A0LI:{t:'self',p:v=>({evade:v[0],crit:[v[0],2]}),c:(m,v)=>m.self(20,{ms:v[1],veil:1,hit:[{d:v[2],once:1}]})},
 // 本多忠勝
 A0JD:{t:'self',c:(m,v)=>m.self(v[3],{absorb:1,ms:-v[1],as:-v[2]})},
 A023:{t:'unit',c:(m,v)=>m.strike(v[0],v[1])},
 A026:{t:'self',c:(m,v)=>m.self(v[6],{alt:1,atk:v[0],as:(v[1]-1)*100,msf:v[2],immune:1,armor:-v[5],hit:[{r:v[3],k:v[4]/100}]})},
 A021:{p:v=>({crit:[v[0],v[1],v[2]]})},
 // 前田利家. war3map.j pushes the target 50 every 0.05 s for a second.
 A08S:{t:'unit',c:(m,v)=>{const f=m.strike(v[0],v[1]);m.shove(m.v,1000,1);return f}},
 A08R:{t:'unit',c:(m,v)=>{const w=m.v,f=m.strike(0,1.2);m.lift(w,1.2,3.4)
  m.field({at:w,follow:w.id,every:1,left:1,delay:1.2,r:30,d:v[0],only:w.id});m.field({at:w,follow:w.id,every:1,left:1,delay:1.2,r:v[1],d:v[2]});return f}},
 A0A9:{t:'line',r:800,open:1,c:(m,v)=>{
  if(m.free){if(m.g.tick<(m.u.phoenixAt||0)||!m.dx&&!m.dy)return m.show();m.u.phoenixAt=m.g.tick+80;return m.line(800,400,v[6])}
  m.u.phoenixAt=0;m.self(v[5],{alt:1,atk:v[3],regen:v[4],free:'A0A9'})
  m.field({track:m.u.id,at:m.u,every:1,left:1,delay:v[5],r:v[0],d:0,foe:slow(v[1]),s:v[2]})
  return m.nova(v[0],0,0,{foe:slow(v[1]),s:v[2]})}},
 A05H:{p:v=>({as:v[0],ms:v[1]})},
 // 森蘭丸
 A0J0:{t:'point',c:(m,v)=>m.field({every:.5,left:6,delay:1,r:500,d:v[0]/6,cap:10})},
 A0J4:{t:'point',r:v=>v[0],solo:1,c:m=>{const f=m.nova(0,0,0,{at:m.p});m.blink();return f}},
 A02O:{t:'unit',c:(m,v)=>m.strike(v[0],v[1])},
 A0D2:{p:v=>({multi:v[0]})},
 // 濃姬
 A03Y:{t:'self',c:(m,v)=>m.nova(v[0],v[1],0,{cap:4})},
 A08X:{t:'self',c:(m,v)=>m.nova(v[0],v[1],0,{foe:slow(v[2]),s:4})},
 A0IL:{t:'point',c:(m,v)=>m.field({every:1,left:1,delay:.5,r:v[0],d:v[1]})},
 A093:{t:'self',p:v=>({crit:[v[0],2]}),c:m=>{m.heal(200);return m.show()}},
 // 柳生宗嚴
 A07O:{t:'unit',c:(m,v)=>m.strike(v[0],v[1])},
 A097:{t:'line',c:(m,v)=>{const f=m.line(v[0],2*v[2],v[1]);m.blink();return f}},
 A006:{t:'unit',c:(m,v)=>duel(m,4.9,v[0])},
 A03P:{p:v=>({evade:v[0],crit:[v[1],v[2]],sure:1})},
 // 前田慶次
 A080:{t:'self',c:(m,v)=>m.self(v[2],{as:v[0],ms:v[1]})},
 A04B:{t:'self',c:(m,v)=>m.nova(v[0],v[1],0,{foe:slow(v[2]),s:v[3]})},
 A005:{t:'unit',c:(m,v)=>m.strike(v[0],v[1])},
 A00I:{p:v=>({hit:[{dot:[v[0],v[2]],foe:{as:-v[1]},s:v[2]}]})},
 // 明智秀滿
 A06G:{t:'line',c:(m,v)=>m.line(v[0],0,v[1],0,{taper:[2*v[2],2*v[3]]})},
 A0IE:{t:'unit',c:(m,v)=>m.field({at:m.v,follow:m.v.id,every:v[0],left:8/v[0],r:30,d:v[1],only:m.v.id,sap:v[2],leash:1100,hold:true})},
 A094:{t:'unit',c:(m,v)=>{const f=duel(m,3.1,v[0]);m.self(3.1+v[4],{hit:[{p:v[1],r:v[2],d:v[3]}]});return f}},
 A0D5:{p:v=>({evade:v[0],crit:[v[1],v[2]]})},
 // 明智光秀
 A0BA:{t:'self',c:(m,v)=>m.self(v[4],{as:v[0],ms:v[1],hit:[{r:190,d:v[3]}]})},
 A0JO:{t:'point',c:(m,v)=>m.field({every:1,left:v[0],delay:.8,r:v[1],d:v[2],dot:[v[4],v[3]],siege:.5,hold:true})},
 A0JM:{t:'point',c:(m,v)=>m.field({every:v[1],left:v[5],scatter:v[0],r:v[2],d:v[3],stun:v[4],siege:1})},
 A02I:{t:'unit',r:128,p:v=>({evade:v[0],crit:[v[1],v[2]]}),c:m=>m.strike(100,1.7)},
 // 佐佐木小次郎
 A010:{t:'unit',c:(m,v)=>m.strike(v[0],v[1])},
 A04Z:{t:'unit',c:(m,v)=>{const f=m.strike(v[0],2);m.field({track:m.u.id,at:m.u,every:1,left:1,delay:.75,r:9999,d:0,only:m.v.id,pull:true});return f}},
 A03T:{t:'self',c:(m,v)=>m.field({every:1,left:1,delay:v[1],r:v[0],d:v[2],dot:[v[4],v[3]],siege:.5})},
 A06J:{p:v=>({crit:[v[0],v[1]],evade:v[2]})},
 // 宮本武藏
 A069:{t:'self',c:(m,v)=>m.nova(v[0],v[1])},
 A00P:{t:'unit',c:(m,v)=>{const f=m.strike(v[0],v[1]);m.leap();m.self(2.65,{invul:1});m.field({at:m.v,follow:m.v.id,every:.6,left:v[2],delay:.6,r:30,d:m.power(),only:m.v.id,hold:true,locked:1});return f}},
 A06P:{t:'point',c:(m,v)=>{m.flight(1);return m.field({every:1,left:1,delay:1,r:500,d:v[0],hold:true,locked:1})}},
 A00Q:{p:v=>({crit:[v[0],v[1]],sure:1})},
 // 阿市
 A0J7:{t:'self',c:(m,v)=>m.allies(v[0],0,{},v[1])},
 A0JY:{t:'point',c:(m,v)=>m.field({trap:v[0],arm:4,any:1,sense:250,every:1,left:1,r:400,d:0,stun:v[1]})},
 A0A4:{t:'point',c:(m,v)=>m.field({every:1,left:1,delay:v[2],r:v[0],d:v[1],stun:.5,mend:99999,hold:true})},
 A0DC:{t:'ally',all:2,r:1500,c:(m,v)=>m.bless(v[2],{armor:v[0],regen:v[1]})},
 // 望月千代女
 A0HE:{t:'self',c:(m,v)=>m.summon(1,{hp:v[0],atk:v[1],range:128,rate:1.5/(2.4+.2*m.r),pace:350+10*m.r,s:v[2],cap:1,stats:{armor:3+2*m.r,crit:[20,2],hit:[{p:20,d:20+10*m.r,stun:.3+.1*m.r}],...(m.r>2?{veil:1}:{})}})},
 A0HD:{t:'self',c:(m,v)=>m.nova(v[0],v[1],v[2])},
 A0HF:{t:'self',c:m=>{m.self(3.1,{invul:1,veil:2,warp:1});return m.wait(3.1)}},
 S001:{t:'self',p:v=>({ms:v[0],as:v[1]??v[0]}),c:m=>m.self(10,{ms:10,veil:1})},
 // 今川義元. 力量 is his main attribute: 1 attack and 25 life a point.
 A08Y:{t:'self',c:(m,v)=>m.self(v[2],{atk:v[0]+v[1],hp:25*v[1]})},
 A00W:{t:'self',sw:1,c:(m,v)=>m.toggle({hit:[{d:v[0],cost:v[1],siege:1}]})},
 A09S:{p:v=>({skin:v[0]})},
 A0HJ:{p:v=>({multi:v[0]})},
 // 菊姬
 A03V:{t:'self',c:(m,v)=>m.nova(v[0],v[1])},
 A040:{t:'point',c:(m,v)=>m.nova(v[0],0,0,{at:m.p,foe:{ms:-100,silence:1},s:v[1]})},
 A04U:{t:'self',c:(m,v)=>{m.cleanse();return m.summon(v[0],{hp:m.u.max,atk:m.u.atk*v[1]/100,range:128,s:v[3],mirror:true,cap:v[0],stats:{taken:100*(v[2]-1)}})}},
 A043:{t:'unit',r:128,p:v=>({crit:[v[0],v[1],v[2]],sure:1}),c:m=>m.strike(150,1.5)},
 // 百地三太夫
 A01H:{t:'unit',c:(m,v)=>m.strike(0,0,{ms:-100,disarm:1,silence:1,doze:1},v[0])},
 A02D:{t:'point',c:(m,v)=>m.field({trap:120,arm:v[1],sense:v[2],every:1,left:1,r:v[3],d:v[4]})},
 A020:{t:'point',c:(m,v)=>m.field({every:.5,left:v[5]*2,r:v[0],d:v[2]*.5/v[1],raze:v[3]*.5,foe:slow(v[4]),s:.8})},
 A0LH:{t:'self',sw:1,p:v=>({hit:[{p:v[0],d:v[1],stun:v[2]}]}),c:m=>m.toggle({veil:2,immune:1,disarm:1,ms:-100,regen:4,mregen:3})},
 // 風魔小太郎. Eighteen blades close in on a bound target.
 A09N:{t:'unit',c:(m,v)=>{const f=m.strike(0,0,{ms:-100},v[1]);m.field({at:m.v,follow:m.v.id,every:.2,left:3,delay:.9,r:30,d:v[0]*6,only:m.v.id});return f}},
 A028:{t:'self',c:(m,v)=>m.field({trail:10,every:.5,left:40,r:100,d:v[0]/2})},
 A09E:{t:'unit',c:(m,v)=>{const f=m.show();m.field({at:m.v,follow:m.v.id,every:1,left:1,delay:2.5,r:30,d:0,stun:.5,only:m.v.id});m.field({at:m.v,follow:m.v.id,every:.1,left:4,delay:3,r:30,d:v[0],arc:[v[1],v[2],700]});return f}},
 A0MC:{t:'self',sw:1,c:(m,v)=>m.toggle({multi:2,atkp:-v[0],mdr:v[1]})},
 // 伊達政宗
 A0AD:{t:'line',c:(m,v)=>{const f=m.line(v[0],2*v[2],v[1]);m.dash(1000);return f}},
 A00A:{t:'point',c:(m,v)=>m.field({every:1,left:1,delay:.6,r:v[0],d:v[1],stun:v[2]})},
 A09W:{t:'self',c:(m,v)=>m.self(v[4],{alt:1,gun:1,range:v[0],atk:v[1],hit:[{p:v[2],stun:v[3]}]})},
 A055:{p:v=>({atk:v[0],as:v[0]})},
 // 淺井長政
 A0A8:{t:'line',c:(m,v)=>m.line(v[0],2*v[2],v[1])},
 A0I1:{t:'unit',c:(m,v)=>{const f=m.strike(v[1]);m.leap();return f}},
 A04T:{t:'line',c:(m,v)=>m.line(v[0],2*v[2],v[1])},
 A0AJ:{p:v=>({as:v[0],ms:v[1],crit:[v[2],v[3]]})},
 // 真田幸村
 A00K:{t:'self',c:(m,v)=>m.self(v[2],{atk:v[0],regen:v[1]})},
 A07A:{t:'unit',c:(m,v)=>m.strike(v[0],v[1])},
 A01Y:{t:'self',c:(m,v)=>m.self(v[5],{alt:1,atk:v[0],hp:v[1],as:(v[2]-1)*100,msf:v[3],armor:v[4]})},
 A0HO:{p:v=>({evade:v[0]})},
 // 雜賀孫市. Changing stance ends 三段.
 A03K:{t:'self',solo:1,c:(m,v)=>{m.drop('A0AC');return m.toggle({alt:1,range:v[0],as:-v[1],ms:-200/3})}},
 A06H:{t:'self',c:(m,v)=>m.summon(v[0],{hp:v[1],atk:70,range:700,rate:1.4,pace:300,s:0,renew:1,gun:1,stats:{armor:1}})},
 A0AC:{t:'self',c:(m,v)=>m.self(v[1],{atkp:v[0]})},
 A02A:{p:v=>({bane:v})},
 // 霧隱才藏
 A01I:{t:'self',c:(m,v)=>m.self(v[1],{ms:v[0],veil:1,hit:[{d:v[2],once:1}]})},
 A0CO:{t:'unit',c:(m,v)=>m.strike(v[0],0,null,0,{dot:[v[1],v[2]]})},
 A0CN:{t:'self',c:(m,v)=>{m.cleanse();return m.summon(v[0],{hp:m.u.max,atk:m.u.atk*v[1]/100,range:128,s:v[3],mirror:true,cap:v[0],stats:{taken:100*(v[2]-1)}})}},
 A0L0:{t:'line',c:(m,v)=>m.field({boom:Math.min(1000,3*Math.hypot(m.p.x-m.u.x,m.p.y-m.u.y)),every:v[0],left:99,delay:.5,r:120,d:v[1]})}
}
// The map gives these heroes one more innate skill on a fifth key. Here it is
// cast from the button of their passive, whose bonus stays in force.
export const innate={
 A0LI:{name:'忍法‧迷蹤步',cost:100,cd:16,tip:'隱形 20 秒，移動速度與背刺傷害如上。'},
 A093:{name:'歸蝶之笑',cost:100,cd:100,tip:'回復自身生命 200 點。'},
 A02I:{name:'灌頂斬擊',cost:125,cd:65,tip:'以刀背打擊目標，造成 100 傷害並暈眩 1.7 秒。'},
 S001:{name:'迷惑彈',cost:100,cd:120,tip:'立即隱形並提升移動速度 10%，持續 10 秒。'},
 A043:{name:'體術‧真空斬',cost:80,cd:30,tip:'橫斬單一目標，造成 150 傷害並暈眩 1.5 秒。'},
 A0LH:{name:'忍法‧遁地術',cost:0,cd:3,tip:'潛入地下隱形並免疫魔法，每秒回復 4 點生命與 3 點法力，期間不能移動和攻擊。再按一次離開。'}
}
