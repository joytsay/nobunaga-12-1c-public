// P17.0C and 16.3B2 skills: outcomes against the numbers in the map's tips, war3map.j and the site's text.
import assert from 'node:assert/strict'
import {action,advance} from '../lib/arena.js'
import {heroes,skillLevel} from '../lib/heroes.js'
import {mods} from '../lib/craft.js'
import {actives,moves} from '../lib/moves.js'
const byName=n=>heroes.find(h=>h.name===n)
// The dummy is 織田信長. Tips state damage before armour, so he wears none here.
heroes[0].armor=0
// One caster at (800,500), one dummy hero 40 units (120 in the map) to the right.
function duel(name,{level=12,rank=1,gap=40}={}){
 const h=byName(name),t=h.side===1?1:0,s={players:[],game:null}
 const send=(type,d={})=>action(s,'p',{type,...d},s.game?.last??0)
 send('login',{name:'測試'});assert(!send('join',{hero:h.face,t}),name)
 const g=s.game,u=g.units.find(a=>a.owner),v=g.units.find(a=>a.kind==='hero'&&a.t!==t)
 // Only these two matter: no towers, no waves in reach, and the dummy never acts.
 g.units=g.units.filter(a=>a===u||a===v||a.kind==='base');g.paired=false
 Object.assign(u,{x:800,y:500,level,ranks:[rank,rank,rank,rank],mana:2000,capacity:2000})
 Object.assign(v,{x:800+gap,y:500,hero:0,hp:20000,max:20000,mana:1000,capacity:1000,level:1,ranks:[1,1,1,1],stun:1e6,range:83,buffs:[]})
 const slot=id=>h.skills.findIndex(k=>k.id==='p'+id||k.id===id)
 const run=n=>{v.stun=Math.max(v.stun,g.tick+1e4);for(let left=n;left>0;left-=20){for(const p of s.players)p.seen=g.last;advance(s,g.last+Math.min(20,left)*100)}}
 return {s,g,u,v,h,run,send,slot,
  cast(id,d={}){const e=send('cast',{i:slot(id),target:v.id,x:v.x,y:v.y,...d});assert(!e,name+id+e);return this},
  lost:()=>20000-v.hp}
}
// Regeneration ticks give small amounts back, so allow a few points.
const near=(a,b,slack,what)=>assert(Math.abs(a-b)<=slack,`${what}: ${a}, map ${b}`)
function still(d){d.u.focus=null;d.u.range=0;return d}

// Direct damage at every rank.
for(const [name,id,want] of [['本願寺顯如','A0C2',null],['茶茶','A0C5',null],['德川家康','A0MR',[200,300,400,500]],
 ['黑田官兵衛','A0WP',null],['甲斐姬','A10M',null],['毛利元就','A0J1',null],['山縣昌景','A0EH',null],['香宗我部親泰','A0B0',null]]){
 const at={A0C2:1,A0C5:1,A0WP:1,A10M:1,A0J1:1,A0EH:2,A0B0:2}[id]
 for(let r=1;r<=4;r++){
  const d=duel(name,{rank:r}),s=d.h.skills[d.slot(id)]
  d.cast(id);near(d.lost(),want?.[r-1]??s.v[r-1][at],1,name+s.name+r)
 }
}
// Stuns last what the tip says.
{const d=duel('本願寺顯如');d.v.stun=0;d.cast('A0C2');assert.equal(d.v.stun-d.g.tick,10)}
// 退魔擊 burns mana and deals exactly what it burned.
{const d=duel('本願寺顯如');d.v.mana=100;d.cast('A0HK');assert.equal(d.v.mana,0);near(d.lost(),100,1,'退魔擊')}
// 阿修羅地獄: 35 waves of 70, half of it through magic immunity below level 16, and moving breaks it.
{const d=duel('本願寺顯如');d.u.next=1e9;d.cast('A07W');d.run(75);near(d.lost(),2450,200,'阿修羅地獄')}
{const d=duel('本願寺顯如');d.v.buffs=[{id:'x',tag:'+',end:1e9,at:0,by:d.v.id,immune:1}];d.cast('A07W');d.run(75);near(d.lost(),1225,160,'阿修羅地獄 魔免')}
{const d=duel('本願寺顯如');d.u.next=1e9;d.cast('A07W');d.run(20);const q=d.lost();d.send('move',{x:700,y:500});d.run(40);assert(d.lost()<=q+140,'移動會中斷施法')}
// 不動戰錘: 20 stomps 0.45 s apart moving 160/s. The first few reach a target at 120.
{const d=duel('島津義弘');d.u.range=0;d.cast('A08F');const hits=[];for(let i=0;i<100;i++){const q=d.v.hp;d.u.focus=null;d.u.range=0;d.u.next=1e9;d.run(1);if(q-d.v.hp>=60)hits.push(i)}
 assert(hits.length>=4&&hits.length<=6,'不動戰錘 '+hits)}
// 符咒．咒之符 disables without damage; 天羅地網 holds even a magic-immune target.
{const d=duel('德川家康');d.v.buffs=[{id:'x',tag:'+',end:1e9,at:0,by:d.v.id,immune:1}];d.cast('A0J9');d.run(1);assert(d.v.speed<=.02);d.run(17);assert(d.v.speed>50)}
// Immunity stops ordinary spells.
{const d=duel('茶茶');d.v.buffs=[{id:'x',tag:'+',end:1e9,at:0,by:d.v.id,immune:1}];d.cast('A0C5');assert.equal(d.lost(),0)}
// 放血之術 kills at 15 % life and not above it.
{const d=duel('茶茶');d.v.hp=2900;d.cast('A0E6');assert.equal(d.v.hp,0)}
{const d=duel('茶茶');d.cast('A0E6');near(d.lost(),825,1,'放血之術')}
// 真田昌幸 at level 16: 200 + 50 damage and one second off the cooldown.
{const d=duel('真田昌幸',{level:16});d.cast('A01J');near(d.lost(),250,1,'落雷 16');assert.equal(d.u.cd[d.slot('A01J')]-d.g.tick,70)}
// 惡波動 at level 16 and rank 4 adds 5 % of maximum life.
{const d=duel('清水宗治',{level:16,rank:4}),s=d.h.skills[d.slot('A0XO')];d.cast('A0XO');near(d.lost(),s.v[3][1]+1000,2,'惡波動 16')}
// 舍身取義 costs 40 % of current life; enemies by the mirror lose 25 % of theirs.
{const d=duel('清水宗治');d.u.hp=1000;d.cast('A0XQ');assert.equal(d.u.hp,600);near(d.lost(),5000,2,'舍身取義');assert(mods(d.g,d.v).atkp===-62)}
// 火龍化身: range 700, +400 life, immune, all gone after 40 s.
{const d=duel('齋藤義龍'),was=d.u.max;d.cast('A0I6',{});d.run(1);assert.equal(d.u.range,233);assert.equal(d.u.max,was+400);assert(mods(d.g,d.u).immune)
 d.u.focus=null;d.run(400);assert.equal(d.u.max,was);assert.equal(d.u.range,83)}
// 激光 becomes free during 大一大万大吉 and halves past the tenth shot.
{const d=duel('石田三成'),i=d.slot('A0RG');d.cast('A0RG');near(d.lost(),100,1,'激光');assert.match(d.send('cast',{i,target:d.v.id}),/冷卻/)
 d.u.casting=0;d.cast('A0OW');let shots=[];for(let k=0;k<12;k++){d.u.casting=0;const q=d.v.hp;d.cast('A0RG',{x:d.v.x,y:d.v.y});shots.push(q-d.v.hp)}
 assert.deepEqual(shots,[...Array(10).fill(100),50,50])}
// 新陰流, 拔刀 and 緋紅亂舞 use the hero's own attack.
{const d=duel('甲斐姬');d.u.next=1e9;d.u.atk=400;d.cast('A12Y');d.u.next=1e9;d.run(12);near(d.lost(),1600,20,'緋紅亂舞')}
// 血之咀咒: nothing for 0.9 s, then 150 (＋5.5 % from 逆手下剋上), with a stun if 靈魂鎖縛 is on.
{const d=still(duel('宇喜多直家'));d.u.next=1e9;d.cast('A11A');d.run(8);assert.equal(d.lost(),0);d.run(3);near(d.lost(),150*1.055,4,'血之咀咒＋逆手下剋上')}
// 地雷: waits for a hero.
{const d=still(duel('石田三成',{gap:215}));d.u.next=1e9;d.cast('A0N4',{target:undefined,x:900,y:500});d.run(30);assert.equal(d.lost(),0);d.v.x=905;d.run(10);near(d.lost(),150,6,'罠設定')}
// 影分身 / 三鬼拍門 / 樹人 caps.
{const d=duel('清水宗治');d.cast('A0XN');assert.equal(d.g.units.filter(a=>a.summoner===d.u.id).length,3);d.u.cd=[0,0,0,0];d.u.casting=0;d.cast('A0XN');assert.equal(d.g.units.filter(a=>a.summoner===d.u.id&&a.hp>0).length,3)}
// Passives: evasion, bonus strength, falling damage and rage.
{const d=duel('馬場信房',{rank:2});d.run(1);const calm=mods(d.g,d.u);d.u.hp=200;const mad=mods(d.g,d.u);assert(!calm.raging&&mad.raging&&mad.atk>calm.atk&&mad.armor>calm.armor)}
{const d=duel('松姬');assert.equal(mods(d.g,d.u).evade,30)}
// 居合道: every third blow. 西國無雙: each blow takes 60 mana.
{const d=duel('立花宗茂');d.u.focus=d.v.id;d.u.mana=0;const q=d.v.mana;d.v.capacity=1000;let blows=0;for(let i=0;i<60;i++){const hp=d.v.hp;d.run(1);if(d.v.hp<hp)blows++}
 assert(blows>=3);assert(q-d.v.mana>=60*blows-60,'西國無雙 '+(q-d.v.mana)+' '+blows)}
// Invisible heroes cannot be picked; the first blow reveals them and adds its bonus once.
{const d=duel('寧寧');d.cast('A01I');assert(d.u.buffs.some(b=>b.veil));d.u.focus=d.v.id;d.run(14);assert(!d.u.buffs.some(b=>b.veil&&b.end>d.g.tick)&&!mods(d.g,d.u).hit.length)}
// The thirty heroes added from the site list: what a cast does, against the map's own text.
{const d=still(duel('上杉謙信',{gap:180}));d.v.stun=0;d.cast('A03D');near(d.lost(),100,1,'神斬');near(d.v.stun-d.g.tick,7,1,'神斬暈眩');assert(Math.hypot(d.u.x-d.v.x,d.u.y-d.v.y)<70,'神斬 lands beside its target')}
{const d=still(duel('柴田勝家',{gap:150}));d.cast('A0MO');near(d.lost(),200,1,'天怒之鎚')}
{const d=still(duel('武田勝賴',{gap:200})),calm=mods(d.g,d.v).ms||0;d.cast('A01A');near(d.lost(),500,1,'大地怒吼');near((mods(d.g,d.v).ms||0)-calm,-85,1,'大地怒吼緩速');d.run(40);near((mods(d.g,d.v).ms||0)-calm,0,1,'大地怒吼 ends')}
{const d=still(duel('立花道雪',{gap:120}));d.cast('A027');near(d.lost(),200,1,'雷電桎梏');assert(mods(d.g,d.v).disarm,'雷電桎梏 stops attacks');d.run(24);assert(!mods(d.g,d.v).disarm)}
{const d=still(duel('立花道雪',{gap:120}));d.u.next=1e9;d.cast('A065');d.run(30);const three=d.lost();assert(three>=225*2&&three<=225*4,'雷神之怒 '+three)}
{const d=still(duel('加藤段藏',{gap:60}));d.u.next=1e9;d.cast('A0H4');d.run(30);near(d.lost()+18,50+3*45,2,'千鳥 (the target heals 18 meanwhile)')}
{const d=still(duel('結城秀康',{gap:40}));d.cast('A0XR');near(d.lost(),100,1,'淨化劍．空 ignores armour')}
{const d=duel('石川五右衛門'),was=d.u.coins;d.v.coins=1000;d.cast('A04E');near(d.lost(),850,1,'大盜之豪奪');assert.equal(d.u.coins-was,400);assert.equal(d.v.coins,600)}
{const d=still(duel('松永久秀',{gap:120}));d.u.next=1e9;d.cast('A0HM');d.run(75);near(d.lost(),80*7,81,'火攻')}
{const d=duel('羽柴秀吉');d.cast('A0A3');const f=d.g.units.find(a=>a.summoner===d.u.id);assert.equal(f.max,2000)}
{const d=still(duel('上泉信綱',{gap:40}));d.u.next=1e9;d.cast('A07Q');assert.equal(d.lost(),0);d.run(40);near(d.lost(),1450,30,'祕劍‧轉')}
{const d=duel('上杉謙信'),was=mods(d.g,d.u).atk||0;d.cast('A00J');near((mods(d.g,d.u).atk||0)-was,55,1,'毘沙門天');d.run(201);near((mods(d.g,d.u).atk||0)-was,0,1,'毘沙門天 ends')}
// A fire wall tells the renderer where it starts and ends, so the flames cover its whole length.
{const d=still(duel('加藤段藏',{gap:120}));d.cast('A0H3');d.run(1);const f=d.g.effects.find(f=>f.pulse&&f.skill==='pA0H3');near(Math.hypot(f.a-f.x,f.b-f.y),1000/3,1,'紅蓮之術 length');near((f.y+f.b)/2,500,1,'紅蓮之術 is centred on its target')}
// Death clears every temporary effect.
{const d=duel('三好長慶'),was=d.u.max;d.cast('A0RI');d.run(1);d.u.hp=1;d.u.next=1e9;d.v.stun=0;d.u.buffs.push({id:'z',tag:'-',end:1e9,at:d.g.tick,by:d.v.id,dot:999});d.run(12);assert.equal(d.u.hp,0);assert.deepEqual(d.u.buffs,[]);assert.equal(d.u.max,was)}

// The 23 heroes with 16.3B2 rules: outcomes against the site's text.
const bare=(name,o)=>{const d=still(duel(name,o));d.u.next=1e9;const send=d.cast;d.cast=function(...a){d.u.casting=0;return send.apply(this,a)};return d}
const stats=d=>mods(d.g,d.v),own=d=>mods(d.g,d.u),crew=d=>d.g.units.filter(a=>a.summoner===d.u.id&&a.hp>0)
const apart=d=>Math.hypot(d.u.x-d.v.x,d.u.y-d.v.y)
{const d=bare('織田信長',{gap:200});d.cast('qc01W');near(d.lost(),200,0,'邪牙')}
{const d=bare('織田信長');d.v.stun=0;d.cast('qc01E');assert.equal(d.v.stun-d.g.tick,11);near(d.lost(),150,0,'厄災之棘');assert.equal(own(d).atk,12+30);d.run(81);assert.equal(own(d).atk,12)}
{const d=bare('織田信長');d.cast('qc01T');assert(own(d).immune&&own(d).disarm);d.run(75);near(d.lost(),350*7,60,'障壁深紅')}
{const d=bare('服部半藏',{gap:120});d.v.buffs=[{id:'x',tag:'+',end:1e9,at:0,by:d.v.id,immune:1}];d.cast('qb01E');near(d.lost(),100,0,'勾鎖鐮 ignores immunity');near(d.v.x-d.u.x,18,1,'勾鎖鐮')}
{const d=bare('服部半藏',{rank:4});d.cast('qb01W');assert.equal(crew(d).length,4);assert.equal(crew(d)[0].atk,0)}
{const d=bare('服部半藏');d.cast('qb01T');assert(own(d).invul);d.run(45);assert(d.lost()>=75*4,'隱斬 '+d.lost())}
{const d=bare('服部半藏',{rank:4});d.cast('qb01P');assert(own(d).veil);assert.equal(own(d).ms,20);assert.equal(own(d).hit[0].rule.d,345)}
{const d=bare('本多忠勝');d.cast('qa07T');near(own(d).as,45.45,.1,'戰國最強');d.u.hp=300;d.cast('qa07P');assert.equal(d.u.hp,300+Math.round(d.u.max*.08));near(own(d).as,45.45+120,.1,'奮起 doubled')}
{const d=bare('本多忠勝');d.cast('qa07E');near(d.lost(),150,0,'赤雷擊');assert.equal(stats(d).ms,-75);assert.equal(stats(d).as,0)}
{const d=bare('前田利家');d.g.units=d.g.units.filter(a=>a.speed||a.kind==='base');d.cast('qb02W');near(d.lost(),200,0,'衝擊槍');assert(d.v.x>950);assert.equal(stats(d).ms,-40)}
{const d=bare('前田利家');d.cast('qb02E');near(d.lost(),180,0,'神現一擊');assert(d.u.x>d.v.x,'he comes out behind')}
{const d=duel('前田利家');d.cast('qb02T');assert.equal(own(d).evade,80);d.u.casting=0;d.u.next=0;d.u.focus=d.v.id;d.run(9);assert(d.lost()>=d.u.atk+60,'狂怒 starts with five stacks')}
{const d=bare('森蘭丸',{gap:150});d.cast('qc07W');near(d.lost(),200,0,'響雨');assert.equal(own(d).mdr,35);assert.equal(own(d).atkp,6)}
{const d=bare('森蘭丸',{rank:3});d.cast('qc07E',{target:undefined,x:1500,y:500});near(d.u.x-800,650/3,1,'瞬步')}
{const d=bare('森蘭丸');d.cast('qc07T');assert.equal(own(d).multi,4);assert.equal(own(d).atkp,-25);d.run(1);d.cast('qc07T');assert.equal(own(d).multi,0)}
{const d=bare('濃姬',{gap:120});d.v.stun=0;const hit=()=>{d.u.cd=[0,0,0,0];const q=d.v.hp;d.v.stun=0;d.cast('qc02T');for(const p of d.s.players)p.seen=d.g.last;advance(d.s,d.g.last+500);near(q-d.v.hp,280,4,'灼熱爆裂投擲');return d.v.stun>d.g.tick};assert.deepEqual([hit(),hit(),hit()],[false,false,true])}
{const d=bare('濃姬',{gap:150});d.cast('qc02P',{target:undefined,x:830,y:500});assert.equal(d.u.fields.length,3);d.run(12);assert.equal(d.lost(),0);d.v.x=850;d.run(2);near(d.lost(),1050,4,'隱雷 three mines')}
{const d=bare('柳生宗嚴');d.cast('qh12W');near(d.lost(),4400,1,'神取');assert.equal(own(d).dr,5);assert.equal(own(d).regenp,3)}
{const d=bare('柳生宗嚴',{gap:150});d.cast('qh12E');assert(stats(d).silence);assert.equal(own(d).as,35);assert(apart(d)<5)}
{const d=bare('柳生宗嚴'),a=d.g.units.find(q=>q===d.v);d.cast('qh12P');assert.equal(own(d).hp,250);assert.equal(own(d).hit[0].rule.n,3);assert(a)}
{const d=bare('前田慶次');d.cast('qg05W');assert.equal(own(d).as,40);assert.equal(own(d).ms,10);assert.equal(d.u.buffs[0].end-d.g.tick,200)}
{const d=bare('前田慶次',{gap:650});d.v.stun=0;d.cast('qg05T');assert.equal(d.lost(),0);d.run(11);near(d.lost(),400,4,'瞬雷閃');assert(apart(d)<25,'瞬雷閃 crosses the map '+d.u.x+' '+d.u.y+' '+d.v.x+' '+d.v.y)}
{const d=bare('明智秀滿',{gap:120});d.cast('qg02W');near(d.lost(),200,0,'蜃氣襲');const c=crew(d);assert.equal(c.length,1);assert.equal(c[0].mirror,d.v.hero);assert.equal(mods(d.g,c[0]).taken,200)}
{const d=bare('明智秀滿');d.v.hp=590;d.cast('qg02T');assert.equal(d.v.hp,0)}
{const d=bare('明智秀滿');d.cast('qg02T');near(d.lost(),450,0,'汰選斬擊');assert.equal(own(d).hit.at(-1).rule.p,50)}
{const d=duel('明智秀滿');d.u.next=0;d.u.focus=d.v.id;d.run(30);assert.equal(crew(d).length,1,'鏡花水月 once in 20 s')}
{const d=bare('明智光秀',{gap:200});d.u.chargeAt=1e9;d.cast('qg01E');d.run(19);assert.equal(d.lost(),0);d.run(2);near(d.lost(),200,4,'地焰召來')}
{const d=bare('明智光秀',{gap:200});d.cast('qg01E');d.run(40);assert([320,440,560].some(n=>Math.abs(n-d.lost())<25),'血火共刃 '+d.lost());d.u.cd=[0,0,0,0];d.cast('qg01W');assert.equal(own(d).as,0)}
{const d=bare('明智光秀');d.cast('qg01W');assert.equal(own(d).as,25)}
{const d=bare('佐佐木小次郎');assert.equal(own(d).reach,100);d.cast('qh10W');assert(own(d).invul);d.run(11);near(d.lost(),150,4,'燕巢');assert.equal(own(d).crit.length,0);d.cast('qh10P');assert.equal(own(d).crit[0][1],1.5);assert.equal(own(d).as,175)}
{const d=bare('佐佐木小次郎',{gap:125});d.cast('qh10E');near(d.lost(),100,0,'飛燕');d.cast('qh10P');near(apart(d),20,1,'嚴流 returns him')}
{const d=bare('佐佐木小次郎');d.cast('qh10T');near(d.lost(),500+.28*20000,1,'滅剎夢霞')}
{const d=bare('宮本武藏');d.cast('qh09W');assert(own(d).immune);d.run(25);near(d.lost(),450,16,'弧月斬')}
{const d=bare('宮本武藏',{gap:150,rank:3});d.cast('qh09E');d.run(20);near(d.lost(),3*d.u.atk,12,'連環鋼破')}
{const d=bare('宮本武藏',{gap:200});d.cast('qh09T');d.run(30);near(d.lost(),550,20,'飛翔烈震斬')}
{const d=bare('阿市',{gap:200});d.v.stun=0;d.cast('qh05W');d.run(26);near(d.lost(),600*.35,4,'光鍊罰則');assert.equal(stats(d).ms,-100);assert.equal(own(d).skin,20)}
{const d=bare('阿市',{gap:150});d.cast('qh05T');d.u.hp=100;const q=d.u.max;d.run(8);near(d.lost(),5000,4,'極光守護');near(d.u.hp,100+q*.35,12,'極光守護 heals')}
{const d=bare('阿市',{gap:150});d.cast('qh05R');near(d.lost(),100+2*(32+3.4*11),1,'神助一擊')}
{const d=bare('望月千代女',{gap:200});d.cast('qe04W');assert.equal(d.lost(),0,'飛襲令 needs the hound');d.cast('qe04P');assert.equal(crew(d).length,1);d.u.cd=[0,0,0,0];d.cast('qe04W');near(d.lost(),100,0,'飛襲令');assert(Math.hypot(crew(d)[0].x-d.v.x)<20);d.cast('qe04T');assert.equal(mods(d.g,crew(d)[0]).mdr,90);assert.equal(own(d).atkp,50)}
{const d=bare('今川義元');assert.equal(own(d).skin,16);assert.equal(own(d).multi,2);d.cast('qe03W');assert(own(d).immune);d.cast('qe03T');d.run(40);assert(crew(d).length>=4,'虛張聲勢')}
{const d=bare('今川義元',{gap:100});d.cast('qe03E');d.u.next=0;d.u.focus=d.v.id;d.run(14);near(d.lost(),d.u.atk+5+40,8,'烈焰箭')}
{const d=bare('菊姬'),a=28+2.85*11;d.cast('qd11W');near(d.lost(),200+a,1,'櫻雨');d.u.kills=2;near(own(d).agi,6,0,'繼血')}
{const d=bare('菊姬');d.u.hp=100;d.cast('qd11E');d.run(50);near(d.u.hp,100+35*5,40,'調息')}
{const d=bare('菊姬'),a=28+2.85*11;const w=d.u.mana;for(let i=0;i<3;i++)d.cast('qd11T');near(d.lost(),3*a*1.25,3,'鴉襲 three times');assert.equal(w-d.u.mana,190);assert.match(d.send('cast',{i:d.slot('qd11T'),target:d.v.id}),/無法|冷卻/)}
{const d=duel('菊姬'),a=28+2.85*11;d.u.buffs=[];d.v.buffs=[{id:'grudge'+d.u.id,tag:'-',end:1e9,at:0,by:d.u.id,mark:1,foe:1}];d.u.next=0;d.u.focus=d.v.id;d.run(12);assert(d.lost()>=d.u.atk+a*1.4-20,'截殺術 '+d.lost()+' '+d.u.atk+' '+a);assert(!d.v.buffs.some(b=>b.mark))}
{const d=bare('百地三太夫',{gap:30});d.cast('qe01W');near(d.lost(),200,0,'感官破壞');assert.equal(stats(d).miss,60)}
{const d=bare('百地三太夫',{gap:150});d.cast('qe01T');d.run(62);near(d.lost(),200*5.5,110,'暴風')}
{const d=bare('百地三太夫');d.cast('qe01P');assert(own(d).veil&&own(d).disarm);d.run(41);d.cast('qe01P');assert(!own(d).veil);d.g.units.push({...d.g.units[0],id:999,kind:'foot',t:d.v.t,x:d.u.x+20,y:d.u.y,hp:1,max:1000,speed:96,atk:0,next:1e9});d.u.hp=100;d.u.next=0;d.u.focus=999;d.run(8);near(d.u.hp,160,14,'血化裝 feeds on the fallen')}
{const d=bare('風魔小太郎',{gap:120});d.cast('qd02W');assert.equal(crew(d)[0].mirror,d.v.hero);assert.equal(mods(d.g,crew(d)[0]).taken,250);for(const a of crew(d))a.hp=0;d.cast('qd02R');assert.equal(stats(d).ms,-100);d.run(16);near(d.lost(),90,12,'十八方手裏劍')}
{const d=bare('風魔小太郎',{gap:120});d.cast('qd02T');d.run(45);near(d.lost(),700,28,'四方導雷')}
{const d=bare('伊達政宗',{gap:120});d.cast('qd04W',{target:undefined,x:950,y:500});near(d.lost(),100,0,'踏火無痕');near(d.u.x,950,1,'踏火無痕')}
{const d=bare('伊達政宗');d.cast('qd04T');d.run(1);assert.equal(d.u.range,267);assert(own(d).gun&&own(d).sure)}
{const d=bare('淺井長政',{gap:330});d.cast('qd08E');near(d.lost(),100,0,'閃瞬');assert.equal(d.v.mana,900);assert(apart(d)<30);assert.equal(own(d).atk,15,'活心．魂')}
{const d=bare('真田幸村'),was=d.u.max;d.cast('qd06T');d.run(1);assert.equal(d.u.max,was+400);near(own(d).as,50,.1,'日本第一武士');assert.equal(own(d).ms,30)}
{const d=bare('織田信長',{gap:30});d.v.hero=byName('真田幸村').face;d.cast('qc01W');assert.equal(d.lost(),200);const e=bare('森蘭丸',{gap:30});e.v.hero=byName('真田幸村').face;e.cast('qc07R');near(e.lost(),25,0,'心眼')}
{const d=bare('雜賀孫市');d.cast('qd01W');d.run(1);assert.equal(d.u.range,283);d.cast('qd01E');assert.equal(crew(d).length,2);assert.equal(crew(d)[0].max,500);d.cast('qd01T');assert.equal(own(d).atkp,200)}
{const d=bare('霧隱才藏',{gap:60});d.v.stun=0;d.cast('qe05W');for(const p of d.s.players)p.seen=d.g.last;advance(d.s,d.g.last+1200);assert(d.v.stun>d.g.tick,'死亡守衛');d.run(60);near(d.lost(),5*(20+1.3*(28+3*11)),40,'死亡守衛 strikes five times')}
{const d=bare('霧隱才藏');d.v.buffs=[{id:'x',tag:'+',end:1e9,at:0,by:d.v.id,immune:1}];d.cast('qe05R');near(d.lost(),150,0,'影躍 bites immune targets harder')}
{const d=bare('霧隱才藏');d.cast('qe05T');assert(own(d).veil);assert.equal(own(d).ms,50);assert.equal(own(d).hit.find(r=>r.rule.once).rule.d,650)}

{const d=bare('織田信長',{gap:200}),shell={id:'qa07W',tag:'+',end:1e9,at:0,by:d.v.id,absorb:1};d.v.hp=1000;d.v.buffs=[{...shell}];d.cast('qc01W');near(d.v.hp,1200,0,'毫髮無傷 turns a spell into life')
 d.u.next=0;d.v.x=840;d.v.hp=1000;d.u.focus=d.v.id;d.run(12);near(d.v.hp,1000,8,'毫髮無傷 stops blows')}

// Every active at every rank: finite results and bounded state while it plays out.
let plays=0
for(const h of heroes)for(const [i,sk] of h.skills.entries()){
 if(sk.passive)continue
 for(let r=1;r<=sk.cost.length;r++){
  const d=duel(h.name,{rank:r,level:r>2?18:8});d.cast(h.legion?sk.id.slice(1):sk.id);d.run(60);plays++
  for(const a of d.g.units)for(const k of ['x','y','hp','max','speed','range','atk'])assert(Number.isFinite(a[k]),h.name+sk.name+k)
  assert((d.u.fields?.length||0)<=8&&(d.u.buffs?.length||0)<=16,h.name+sk.name)
 }
}
assert.equal(actives.length,heroes.flatMap(h=>h.skills).filter(s=>!s.passive).length)
assert.equal(Object.keys(moves).length,383)

// Full matches with random line-ups. A JSON copy must replay to the same world.
let peak=0,seen=new Set(),kills=0
for(let round=0;round<11;round++){
 const s={players:[],game:null}
 for(let i=0;i<10;i++)action(s,'k'+i,{type:'login',name:'甲'+i},0)
 for(let i=0;i<10;i++){
  const t=i%2,pool=heroes.filter(h=>(round<8===!!h.legion)&&(h.side===2||h.side===t)&&!s.game?.units.some(u=>u.hero===h.face))
  const h=pool.sort((a,b)=>seen.has(a.face)-seen.has(b.face)||(a.face*7+round)%13-(b.face*7+round)%13)[0];seen.add(h.face)
  assert(!action(s,'k'+i,{type:'join',hero:h.face,t},0))
 }
 const g=s.game
 for(const u of g.units)if(u.kind==='hero')Object.assign(u,{owner:null,level:18,ranks:[4,4,4,4],max:u.max+1200,hp:u.max+1200,capacity:900,mana:900})
 for(let k=0;k<30&&!g.winSide;k++){
  for(const p of s.players)p.seen=g.last+5000
  const copy=JSON.parse(JSON.stringify(s)),to=g.last+5000
  advance(s,to);if(k%5===0){advance(copy,to);assert.deepEqual(JSON.parse(JSON.stringify(copy)),JSON.parse(JSON.stringify(s)))}
  peak=Math.max(peak,JSON.stringify(s).length)
  for(const u of g.units)for(const key of ['x','y','hp','mana','max','speed','range'])if(u[key]!==undefined)assert(Number.isFinite(u[key]),key+heroes[u.hero]?.name)
 }
 kills+=g.score[0]+g.score[1]
}
assert(kills>20,'bots fight: '+kills)
assert(seen.size>=40)
console.log('Verified '+plays+' ranked casts of '+actives.length+' skills, map numbers, replayed matches with '+seen.size+' heroes ('+kills+' kills, peak '+peak+' bytes).')
