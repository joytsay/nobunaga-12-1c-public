// P17.0C and 12.1c skills: outcomes against the numbers in the map's tips and war3map.j.
import assert from 'node:assert/strict'
import {action,advance} from '../lib/arena.js'
import {heroes,skillLevel} from '../lib/heroes.js'
import {mods} from '../lib/craft.js'
import {actives,moves} from '../lib/moves.js'
const byName=n=>heroes.find(h=>h.name===n)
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

// 12.1c, against the 12.1c AI map: ability table, unit table and war3map.j.
const bare=(name,o)=>{const d=still(duel(name,o));d.u.next=1e9;const send=d.cast;d.cast=function(...a){d.u.casting=0;return send.apply(this,a)};return d}
const stats=d=>mods(d.g,d.v),own=d=>mods(d.g,d.u)
{const d=bare('織田信長',{gap:200});d.cast('A05G');near(d.lost(),200,0,'遠雷遙')}
{const d=bare('織田信長');d.v.stun=0;d.cast('A04O');assert.equal(d.v.stun-d.g.tick,10);assert.equal(own(d).atk,50);d.run(20);near(d.lost(),180,20,'厄災之棘 two waves');assert(d.u.hold<=d.g.tick);d.run(6);assert.equal(own(d).atk,0)}
{const d=bare('織田信長');d.cast('A0JJ');assert(own(d).immune&&own(d).disarm);d.run(80);near(d.lost(),2000,60,'障壁深紅')}
{const d=bare('服部半藏',{gap:120});d.cast('A07S');near(d.lost(),100,0,'勾鎖鐮');near(d.v.x-d.u.x,18,1,'勾鎖鐮 drags him in')}
{const d=bare('服部半藏');d.cast('A04L');const c=d.g.units.filter(a=>a.summoner===d.u.id);assert.equal(c.length,1);assert.equal(c[0].atk,0);assert.equal(c[0].max,d.u.max);assert.equal(mods(d.g,c[0]).taken,150)}
{const d=bare('服部半藏');d.cast('A04J');assert(own(d).invul&&own(d).veil);d.send('move',{x:200,y:200});d.run(28);near(d.u.x,800,1,'隱斬 stays put');d.run(3);near(d.lost(),900,420,'隱斬')}
{const d=bare('服部半藏');d.cast('A0LI');assert(own(d).veil);assert.equal(own(d).ms,10);assert.equal(own(d).evade,5)}
{const d=bare('本多忠勝');d.u.buffs=[];d.cast('A0JD');d.u.hp=500;d.v.stun=0;d.v.level=6;const q=d.v;assert(!own(d).immune);q.casting=0
 const e=action(d.s,'p',{type:'sync'},d.g.last);assert(!e);const h=d.u.hp;d.u.guard=0;assert.equal(own(d).absorb,1);assert.equal(own(d).as,-70);assert.equal(h,500)}
{const d=bare('本多忠勝');d.cast('A026');near(own(d).as,125,0,'戰國最強');assert.equal(own(d).msf,60);d.run(146);assert.equal(own(d).as,0)}
{const d=bare('前田利家');d.g.units=d.g.units.filter(a=>a.speed||a.kind==='base');d.cast('A08S');near(d.lost(),175,0,'本能之打擊');d.run(11);near(d.v.x-840,1000/3,2,'本能之打擊 throws him 1000')}
{const d=bare('前田利家');d.cast('A08R');assert(stats(d).invul);assert.equal(d.lost(),0);d.run(13);near(d.lost(),350,8,'野生之斬擊')}
{const d=bare('前田利家',{gap:120});d.cast('A0A9');assert.equal(own(d).atk,200);near(stats(d).ms,-50,0,'狂怒');assert.equal(d.lost(),0);d.cast('A0A9');near(d.lost(),350,0,'火鳳凰');d.cast('A0A9');near(d.lost(),350,0,'火鳳凰 rests 8 s');d.run(81);const q=d.v.hp;d.cast('A0A9');assert(q-d.v.hp===350)}
{const d=still(duel('前田利家'));d.cast('A0A9',{target:undefined,x:undefined,y:undefined});assert.equal(own(d).atk,200)}
{const d=bare('森蘭丸',{gap:150});d.cast('A0J0');assert.equal(d.lost(),0);d.run(38);near(d.lost(),180,18,'豪雷')}
{const d=bare('森蘭丸',{rank:3});d.cast('A0J4',{target:undefined,x:1500,y:500});near(d.u.x-800,700/3,1,'順步 700')}
{const d=duel('森蘭丸',{gap:100});assert.equal(own(d).multi,2)}
{const d=bare('濃姬');d.u.hp=300;d.cast('A093');near(d.u.hp,500,0,'歸蝶之笑')}
{const d=bare('濃姬',{gap:120});d.cast('A0IL');assert.equal(d.lost(),0);d.run(6);near(d.lost(),900,4,'一擊必殺')}
{const d=bare('柳生宗嚴',{gap:90});d.cast('A097',{target:undefined,x:950,y:500});near(d.lost(),150,0,'浮舟');near(d.u.x,950,1,'浮舟 stops where it is aimed')}
{const d=bare('柳生宗嚴');d.v.stun=0;d.cast('A006');assert(stats(d).invul&&own(d).invul);d.run(48);assert.equal(d.lost(),0);d.run(2);near(d.lost(),1300,4,'雙嵐陣')}
{const d=duel('前田慶次');d.u.next=0;d.u.focus=d.v.id;d.run(12);assert(d.v.buffs.some(b=>b.dot===60)&&stats(d).as===12-40)}
{const d=bare('明智秀滿',{gap:120});d.u.hp=200;d.u.mana=600;d.cast('A0IE');const m=d.u.mana;d.run(81);near(d.lost(),45*16,60,'吸魂');assert(d.u.hp>=200+45*16&&d.u.mana>=m+160)}
{const d=bare('明智秀滿',{gap:120});d.cast('A0IE');d.run(20);d.send('move',{x:700,y:500});const q=d.lost();d.run(30);assert(d.lost()<=q+45,'moving breaks 吸魂')}
{const d=bare('明智秀滿');d.cast('A094');d.run(30);assert.equal(d.lost(),0);d.run(2);near(d.lost(),1250,4,'炎龍劍');assert(own(d).hit.length)}
{const d=bare('明智光秀',{gap:200});d.cast('A0JO');d.run(62);near(d.lost(),85*6+12*5,45,'火焰雨')}
{const d=bare('明智光秀',{gap:200});d.cast('A0JM');d.run(95);assert(d.lost()>85*4&&d.lost()<85*24,'本能寺 '+d.lost())}
{const d=bare('佐佐木小次郎',{gap:190});d.cast('A04Z');near(d.lost(),100,0,'秘劍‧返');near(d.v.x,990,0,'返 waits');d.run(9);assert(Math.hypot(d.v.x-d.u.x,d.v.y-d.u.y)<30)}
{const d=bare('佐佐木小次郎');d.cast('A03T');d.run(9);assert.equal(d.lost(),0);d.run(100);near(d.lost(),750+9*40,70,'地燕斬')}
{const d=bare('宮本武藏',{gap:150});d.cast('A00P');d.run(20);near(d.lost(),100+3*100,12,'連環鋼破')}
{const d=bare('宮本武藏',{gap:300});d.cast('A06P',{target:undefined,x:1090,y:500});assert.equal(d.u.x,800);d.run(5);assert(d.u.x>900&&d.u.x<1000&&own(d).invul);d.run(6);near(d.u.x,1090,12,'飛翔');near(d.lost(),900,4,'烈震斬')}
{const d=bare('阿市',{gap:150});d.cast('A0A4');d.u.hp=100;d.run(16);near(d.lost(),650,4,'極光守護');assert.equal(d.u.hp,d.u.max)}
{const d=bare('阿市',{gap:150});d.v.stun=0;d.cast('A0JY');d.v.stun=0;d.u.fields[0].from-=41;for(const p of d.s.players)p.seen=d.g.last;advance(d.s,d.g.last+100);assert.equal(d.v.stun-d.g.tick,35)}
{const d=bare('望月千代女');d.cast('A0HE');const c=d.g.units.find(a=>a.summoner===d.u.id);assert.equal(c.max,1300);assert.equal(c.atk,60)}
{const d=bare('望月千代女');d.cast('A0HF');d.run(20);near(d.u.x,800,8,'煙霧彈 waits');d.run(12);const b=d.g.units.find(a=>a.kind==='base'&&a.t===d.u.t);assert(Math.hypot(d.u.x-b.x,d.u.y-b.y)<160,'煙霧彈 goes home')}
{const d=bare('今川義元'),was=d.u.max;d.cast('A08Y');d.run(1);assert.equal(d.u.max,was+125);assert.equal(own(d).atk,25);assert.equal(own(d).skin,10)}
{const d=bare('今川義元',{gap:100});d.cast('A00W');d.u.next=0;d.u.focus=d.v.id;d.run(14);near(d.lost(),d.u.atk+15,6,'炎');assert(d.g.effects.some(f=>f.motion==='fire')||d.lost()>0)}
{const d=bare('百地三太夫',{gap:200});d.cast('A01H');assert(stats(d).disarm&&stats(d).silence);d.v.hp-=1;d.cast('A020');d.run(3);assert(!stats(d).silence,'a blow wakes him')}
{const d=bare('百地三太夫',{gap:150});d.cast('A02D',{target:undefined,x:820,y:500});d.run(30);assert.equal(d.lost(),0);d.v.x=880;d.run(2);near(d.lost(),200,4,'隱雷')}
{const d=bare('百地三太夫',{gap:150});d.cast('A020');d.run(62);near(d.lost(),20*10*6,110,'暴風')}
{const d=bare('風魔小太郎',{gap:120});d.cast('A09N');assert.equal(stats(d).ms,-100);d.run(16);near(d.lost(),90,6,'十八方手裏劍')}
{const d=bare('風魔小太郎',{gap:20});d.cast('A028');d.run(20);near(d.lost(),160,45,'熾烈之徑');d.u.x=300;const q=d.lost();d.run(20);assert(d.lost()>q+80,'the fire stays behind')}
{const d=bare('風魔小太郎',{gap:120});d.cast('A09E');d.run(29);assert.equal(d.lost(),0);d.run(6);near(d.lost(),800,8,'四方導雷')}
{const d=bare('伊達政宗',{gap:120});d.cast('A0AD');near(d.lost(),200,0,'突擊');near(d.u.x-800,1000/3,1,'突擊 runs 1000')}
{const d=bare('伊達政宗');d.cast('A09W');d.run(1);assert.equal(d.u.range,233);assert(own(d).gun&&own(d).alt)}
{const d=bare('淺井長政',{gap:330});d.cast('A0I1');near(d.lost(),200,0,'瞬');assert(Math.hypot(d.u.x-d.v.x,d.u.y-d.v.y)<30)}
{const d=bare('真田幸村'),was=d.u.max;d.cast('A01Y');d.run(1);assert.equal(d.u.max,was+300);assert.equal(own(d).as,100)}
{const d=bare('雜賀孫市');d.cast('A0AC');assert.equal(own(d).atkp,200);const v0=d.u.speed;d.cast('A03K');d.run(1);assert.equal(own(d).atkp,0,'a new stance ends 三段');assert.equal(d.u.range,300);near(d.u.speed,v0/3,.5,'狙擊 walks at a third')}
{const d=bare('霧隱才藏',{gap:120});d.cast('A0CO');d.run(60);near(d.lost(),120+20*6,40,'劇毒手裏劍')}
{const d=bare('霧隱才藏',{gap:150});d.cast('A0L0',{target:undefined,x:1130,y:500});d.run(60);assert([400,800,1200].some(n=>Math.abs(d.lost()-n)<30),'迴旋手裏劍 '+d.lost());assert(!d.u.fields.length,'it comes back')}
{const d=bare('霧隱才藏');d.cast('A0CN');assert.equal(d.g.units.filter(a=>a.summoner===d.u.id).length,9)}

{const d=bare('織田信長',{gap:200}),shell={id:'A0JD',tag:'+',end:1e9,at:0,by:d.v.id,absorb:1};d.v.hp=1000;d.v.buffs=[{...shell}];d.cast('A05G');near(d.v.hp,1200,0,'毫髮無傷 turns a spell into life')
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
