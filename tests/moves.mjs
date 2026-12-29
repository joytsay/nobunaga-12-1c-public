// P17.0C skills: outcomes against the numbers in the map's tips and war3map.j.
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
 const slot=id=>h.skills.findIndex(k=>k.id==='p'+id)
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

// Every active at every rank: finite results and bounded state while it plays out.
let plays=0
for(const h of heroes.filter(h=>h.legion))for(const [i,sk] of h.skills.entries()){
 if(sk.passive)continue
 for(let r=1;r<=sk.cost.length;r++){
  const d=duel(h.name,{rank:r,level:r>2?18:8});d.cast(sk.id.slice(1));d.run(60);plays++
  for(const a of d.g.units)for(const k of ['x','y','hp','max','speed','range','atk'])assert(Number.isFinite(a[k]),h.name+sk.name+k)
  assert((d.u.fields?.length||0)<=8&&(d.u.buffs?.length||0)<=16,h.name+sk.name)
 }
}
assert.equal(actives.length,heroes.filter(h=>h.legion).flatMap(h=>h.skills).filter(s=>!s.passive).length)
assert.equal(Object.keys(moves).length,291)

// Full matches with random line-ups. A JSON copy must replay to the same world.
let peak=0,seen=new Set(),kills=0
for(let round=0;round<8;round++){
 const s={players:[],game:null}
 for(let i=0;i<10;i++)action(s,'k'+i,{type:'login',name:'甲'+i},0)
 for(let i=0;i<10;i++){
  const t=i%2,pool=heroes.filter(h=>h.legion&&(h.side===2||h.side===t)&&!s.game?.units.some(u=>u.hero===h.face))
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
console.log('Verified '+plays+' ranked casts of '+actives.length+' P17 skills, map numbers, replayed matches with '+seen.size+' heroes ('+kills+' kills, peak '+peak+' bytes).')
