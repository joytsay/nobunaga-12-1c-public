// Items: prices and parts, six slots, every effect against its text, learning from nothing, and striking without walking.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {action,advance,migrateRoom,handOver,spring} from '../lib/arena.js'
import {heroes} from '../lib/heroes.js'
import {mods,veiled} from '../lib/craft.js'
import {goods} from '../lib/goods.js'
import {items,itemNo,quote,wishes,relics} from '../lib/gear.js'
import {techniques} from '../lib/techniques.js'
function field(name='織田信長',bag=[]){
 const h=heroes.find(h=>h.name===name),t=h.side===1?1:0,s={players:[],game:null}
 // Purchases are handed over at once here; the ride itself is tested below.
 const send=(type,d={},ride=false)=>{const e=action(s,'p',{type,...d},s.game?.last??0);if(type==='buy'&&!e&&!ride)handOver(s.game,s.game.units.find(a=>a.owner));return e}
 send('login',{name:'測試'});assert(!send('join',{hero:h.face,t}))
 const g=s.game,u=g.units.find(a=>a.owner),v=g.units.find(a=>a.kind==='hero'&&a.t!==t)
 g.units=g.units.filter(a=>a===u||a===v||a.kind==='base');g.paired=false;g.tick=4000;g.last=4e5
 Object.assign(u,{x:800,y:500,coins:1e6});Object.assign(v,{x:840,y:500,hero:0,hp:20000,max:20000,mana:3000,capacity:3000,stun:1e6,points:0,range:83,buffs:[]})
 const run=n=>{v.stun=g.tick+1e5;for(let k=n;k>0;k-=20){for(const p of s.players)p.seen=g.last;advance(s,g.last+Math.min(20,k)*100)}}
 for(const n of bag)assert(!send('buy',{i:itemNo[n]}),n)
 run(1);Object.assign(u,{hp:u.max,mana:u.capacity})
 return {s,g,u,v,h,send,run,lost:()=>20000-v.hp,use:(n=0,d={})=>send('use',{i:n,target:v.id,x:v.x,y:v.y,...d})}
}
// The list: everything on the site is for sale (its amulet is part of the stronger boots).
const names=new Set(items.map(q=>q.name))
assert.deepEqual(goods.filter(q=>!names.has(q.name)).map(q=>q.name),['破魔寶珠'])
assert.equal(names.size,items.length);assert(existsSync('public/gear.webp'))
for(const q of items){
 assert(q.cost>0&&q.text&&q.parts.every(k=>items[k]),q.name)
 assert(!q.c||techniques[q.id]?.sound&&q.t,q.name)
 assert(q.p||q.c,q.name)
}
for(const [n,c] of Object.entries({舞雷刀:2220,雷切:5220,'浪人十手 Lv3':4250,'鞍切 Lv3':6650,南蠻胴具足:4600,'暗部長靴 Lv2':4500,大炎上之書:8550,'妖刀．村正':9850}))assert.equal(items[itemNo[n]].cost,c,n)
for(const k in wishes)assert(wishes[k].every(i=>items[i]),k)
// Crafting uses up the parts carried and asks only for the rest.
{const d=field();d.u.coins=1e5;for(const n of ['打刀','雷之卷'])assert(!d.send('buy',{i:itemNo[n]}))
 assert.equal(quote(d.u.bag,itemNo.舞雷刀).cost,350);const c=d.u.coins;assert(!d.send('buy',{i:itemNo.舞雷刀}))
 assert.equal(c-d.u.coins,350);assert.deepEqual(d.u.bag.filter(Boolean).map(q=>items[q.i].name),['舞雷刀'])
 assert(!d.send('sell',{i:0}));assert.equal(d.u.coins,c-350+1776,'80 %');assert.equal(d.send('sell',{i:0}),'這一格是空的')}
// Six slots, one of a kind, opening times, stacks.
{const d=field('織田信長',Array(6).fill('長槍'));assert.equal(d.send('buy',{i:itemNo.太刀}),'物品欄已滿')
 assert(!d.send('buy',{i:itemNo.星杵}),'fits, a part goes');}
{const d=field('織田信長',['褶裙']);assert.equal(d.send('buy',{i:itemNo.褶裙}),'同類物品只能持有一件');assert(!d.send('buy',{i:itemNo.仕手能靴}));d.g.tick=10;assert.match(d.send('buy',{i:itemNo.水計之書}),/150 秒/)}
{const d=field('織田信長',['軍糧丸','軍糧丸','軍糧丸']);assert.equal(d.u.bag[0].n,6);assert.equal(d.send('buy',{i:itemNo.軍糧丸}),'最多攜帶三份');d.u.hp-=500;const hp=d.u.hp;assert(!d.use());assert.equal(d.u.hp-hp,420);assert.equal(d.u.bag[0].n,5);assert.equal(d.use(),'物品冷卻中')}
// Attributes: strength is life, the main one attack; removing the item takes all of it back.
{const d=field(),hp=d.u.max;assert(!d.send('buy',{i:itemNo.能量鋼}));const m=mods(d.g,d.u);assert.equal(d.u.max,hp+250);assert.equal(m.atk,10);assert.equal(m.as,20);assert.equal(m.mp,120);d.send('sell',{i:0});assert.equal(d.u.max,hp)}
// Dodging does not simply add up, the dearest orb wins, the hottest armour burns.
{const d=field('織田信長',['十字槍','忍者裝束','鬼切','雷切','狐火大鎧','鱗片甲']),m=mods(d.g,d.u);assert.equal(Math.round(m.evade*100)/100,36.25);assert.equal(m.hit.length,1);assert(m.hit[0].rule.arc);assert.equal(m.burn.length,1);assert.equal(m.burn[0].d,70)}
// Every item with a use works, costs its mana and rests its cooldown.
let used=0
for(const q of items.filter(q=>q.c)){
 const d=field();for(const k of q.parts)d.u.bag[d.u.bag.indexOf(null)]={i:k}
 assert(!d.send('buy',{i:items.indexOf(q)}),q.name);const n=d.u.bag.findIndex(b=>b&&items[b.i]===q);d.run(1)
 Object.assign(d.u,{capacity:5000,mana:3000});if(d.u.bag[n].n===0)d.u.bag[n].n=6
 const e=d.use(n,q.t==='ally'?{target:d.u.id}:{});assert(!e,q.name+e);assert(d.g.effects.some(f=>f.skill===q.id),q.name)
 if(!q.name.includes('妖化'))assert(d.u.mana<=3000-q.mana+700,q.name);if(q.cd&&d.u.bag[n]?.i===items.indexOf(q))assert.equal(d.use(n),'物品冷卻中',q.name)
 d.run(60);assert(Number.isFinite(d.u.hp+d.u.mana+d.u.x+d.v.hp+d.v.mana+d.u.max+d.u.speed),q.name);used++
}
assert.equal(used,Object.keys(relics).length)
// Numbers against the texts. A rested hero, no blows of his own.
const cast=(n,run=0,o={})=>{const d=field('織田信長',[n]);Object.assign(d.u,{capacity:5000,mana:3000,next:1e9,...o});assert(!d.use(),n);if(run)d.run(run);return d}
for(const [n,want,run] of [['舞雷刀',375],['赤雷捲軸',455],['火計之書',560],['鬼撤．妖刀',800],['手裏劍',175],['爆烈彈',280],['巨龍',480],['大炎上之書',2360,60],['火計之書',1060,70],['浪人十手 Lv3',500+850],['三日月宗近．銘刀',1000]]){
 const d=cast(n,run);assert(Math.abs(d.lost()-want)<=(run?320:2),n+' '+d.lost()+' for '+want)}
assert.equal(cast('薩摩銃').v.stun-4001,18)
{const d=cast('妖刀．村正');assert.equal(mods(d.g,d.u).as,100);assert.equal(mods(d.g,d.u).leech,52)}
{const d=cast('葵紋越前康繼．禦神刀');assert(mods(d.g,d.u).invul)}
{const d=cast('閃光輪',0,{});assert(Math.hypot(d.u.x-840,d.u.y-500)<1)}
// 御守 stops one directed spell; 平蜘蛛釜 absorbs them all; 般若湯 makes immune.
{const d=field('織田信長',['舞雷刀']);d.v.bag=[{i:itemNo.御守},null,null,null,null,null];assert(!d.use());assert.equal(d.lost(),0);d.u.itemReady={};d.u.mana=999;assert(!d.use());assert.equal(d.lost(),375)}
// Charges: casting fills 闇牙黃泉津, using it empties it.
{const d=field('織田信長',['闇牙黃泉津','般若湯']);assert.equal(d.use(0),'尚無充能');d.use(1);assert.equal(d.u.bag[0].n,1);assert(!d.use(0));assert.equal(d.lost(),90)}
// True sight finds the hidden.
{const d=field('織田信長',['洞察寶石']);d.v.buffs=[{id:'x',tag:'+',veil:1,end:1e9,at:0,by:d.v.id}];assert(veiled(d.g,d.v));d.run(12);assert(!veiled(d.g,d.v))}
// Nothing is learned at the start; one point buys one skill, the ultimate waits for level 6.
{const d=field();assert.deepEqual(d.u.ranks,[0,0,0,0]);assert.equal(d.u.points,1);assert.match(d.send('cast',{i:0}),/尚未學習/);assert(!d.send('learn',{i:0}));assert.equal(d.u.points,0);assert(d.send('learn',{i:1}));assert(!d.send('cast',{i:0,target:d.v.id}))}
{const s={players:[],game:null};action(s,'p',{type:'login',name:'甲'},0);action(s,'p',{type:'join',hero:0,t:0},0);s.players[0].seen=0;advance(s,300);const b=s.game.units.find(u=>u.kind==='hero'&&!u.owner);assert.equal(b.points,0);assert.equal(b.ranks.reduce((a,n)=>a+n),1)}
// An enemy in reach is struck where one stands; attack-move fights before it walks on.
for(const extra of [{target:true},{hunt:true}]){
 const d=field();const c={x:extra.hunt?1000:d.v.x,y:500,seq:1,...(extra.target?{target:d.v.id}:{hunt:true})};d.send('move',c);d.run(12)
 assert(d.lost()>0,'hit');assert(Math.hypot(d.u.x-800,d.u.y-500)<2,'stood still '+d.u.x)
 if(extra.hunt){d.v.hp=0;d.v.revive=1e9;d.run(30);assert(d.u.x>850,'walks on')}
}
// Rooms saved with the old bag are paid back.
{const d=field();Object.assign(d.u,{bag:[2,0,0,1,0,0,0,0,0],coins:0,atk:d.h.atk+33,max:d.h.hp+125,hp:d.h.hp+125});migrateRoom(d.s);assert.equal(d.u.coins,2220);assert.equal(d.u.max,d.h.hp);assert.equal(d.u.atk,d.h.atk);assert.equal(d.u.bag.length,6)}
// The pack horse: paid at once, carried from the spring to wherever he stands, back again, then the next load.
{const d=field(),{u,g}=d,i=itemNo.長槍,home=spring(u.t),at=()=>u.bag.filter(Boolean).map(q=>items[q.i].name)
 Object.assign(u,{x:home.x+(u.t?-600:600),y:home.y});const c=u.coins,far=()=>Math.hypot(u.horse.x-home.x,u.horse.y-home.y)
 assert(!d.send('buy',{i},true));assert.equal(c-u.coins,items[i].cost);assert.deepEqual(at(),[]);d.run(5);assert(u.horse&&far()<1,'loading')
 d.run(15);assert(far()>50);assert(!d.send('buy',{i:itemNo.太刀},true));u.y+=200;d.run(30);assert.deepEqual(at(),['長槍'],'follows him');assert(!u.horse.out)
 d.run(35);assert.deepEqual(at(),['長槍']);d.run(60);assert.deepEqual(at(),['長槍','太刀'],'second trip');d.run(60);assert(!u.horse&&!u.orders.length)}
// Parts keep working on the way, cannot be sold or used twice; the bag cannot be oversold.
{const d=field('織田信長',['打刀','雷之卷']),{u}=d;assert(!d.send('buy',{i:itemNo.舞雷刀},true));assert.equal(u.bag.filter(Boolean).length,2);assert.equal(d.send('sell',{i:0},true),'等待馬匹送來合成')
 assert.equal(quote(u.bag,itemNo.舞雷刀).used.length,0);for(let k=0;k<4;k++)assert(!d.send('buy',{i:itemNo.長槍},true));assert.equal(d.send('buy',{i:itemNo.長槍},true),'物品欄已滿')
 handOver(d.g,u);assert.equal(u.bag.filter(Boolean).length,5)}
// Slots can be rearranged at any time; items keep their counts and what they give, and parts on order are still the ones used up.
{const d=field('織田信長',['長槍','清酒','打刀']),{u,g}=d,at=()=>u.bag.map(q=>q&&items[q.i].name),put=(i,to)=>d.send('arrange',{i,to})
 const gives=JSON.stringify(mods(g,u)),sake=u.bag[1];assert(!put(0,1));assert.deepEqual(at(),['清酒','長槍','打刀',null,null,null]);assert.equal(u.bag[0],sake)
 assert(!put(2,5));assert.deepEqual(at(),['清酒','長槍',null,null,null,'打刀']);assert.equal(JSON.stringify(mods(g,u)),gives,'same strength')
 const before=JSON.stringify(u.bag);assert.equal(put(3,0),'這一格是空的');for(const [i,to] of [[0,6],[0,-1],[6,0],[0,1.5],[0,'1'],[0],[0,0]])put(i,to);assert.equal(JSON.stringify(u.bag),before)
 u.hp=0;assert(!put(5,2));assert.deepEqual(at(),['清酒','長槍','打刀',null,null,null])}
for(const ride of [0,20]){const d=field('織田信長',['打刀','雷之卷','長槍','太刀']),{u}=d,home=spring(u.t),at=()=>u.bag.map(q=>q&&items[q.i].name)
 Object.assign(u,{x:home.x+(u.t?-700:700),y:home.y});assert(!d.send('buy',{i:itemNo.舞雷刀},true));d.run(ride);assert.equal(!!u.horse?.load,ride>0)
 assert(!d.send('arrange',{i:0,to:2},true));assert(!d.send('arrange',{i:1,to:5},true));assert.deepEqual(at(),['長槍',null,'打刀','太刀',null,'雷之卷']);assert.equal(d.send('sell',{i:2},true),'等待馬匹送來合成')
 d.run(70);assert.deepEqual(at().filter(Boolean).sort(),['太刀','舞雷刀','長槍'].sort());assert(u.bag.every(q=>!q?.due))}
// Fallen on the way: the horse waits at the spring and nothing is lost.
{const d=field(),{u,g}=d;assert(!d.send('buy',{i:itemNo.長槍},true));d.run(20);Object.assign(u,{hp:0,revive:g.tick+60,fallen:g.tick});d.run(50);assert(u.horse.load?.length);d.run(40);assert.equal(items[u.bag[0].i].name,'長槍')}

console.log('Verified '+items.length+' items, '+used+' of them usable')