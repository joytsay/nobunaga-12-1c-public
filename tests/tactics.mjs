import assert from 'node:assert/strict'
import {action,advance,lanes} from '../lib/arena.js'
import {heroes} from '../lib/heroes.js'
import {itemNo} from '../lib/gear.js'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// One player (織田軍) against one computer hero, soldiers removed every tick.
function field(hero=0){
 const s={players:[],game:null}
 action(s,'p',{type:'login',name:'甲'},1000);assert(!action(s,'p',{type:'join',t:0,hero},1000))
 const g=s.game,you=g.units.find(u=>u.owner),bot=g.units.find(u=>u.kind==='hero'&&!u.owner)
 return {s,g,you,bot,run(n,troops){for(let i=0;i<n;i++){s.players[0].seen=g.last;if(!troops)g.units=g.units.filter(u=>u.kind!=='foot');advance(s,g.last+100)}}}
}
const spring=lanes[1].at(-1),mid=lanes[1][3]
// Hurt, he walks home, heals and comes back.
{const {bot,you,run}=field();run(1);Object.assign(bot,{...mid,hp:bot.max*.2});Object.assign(you,lanes[0][1])
 const from=dist(bot,spring);run(30);assert(bot.flee);assert(dist(bot,spring)<from-250)
 run(400);assert(!bot.flee);assert(bot.hp>bot.max*.85)}
// Healthy he stays, and finishes a lone hero who is nearly dead even when hurt himself.
{const {bot,you,run}=field();run(1);Object.assign(bot,{...mid});Object.assign(you,{x:mid.x+30,y:mid.y});run(20);assert(!bot.flee);assert.equal(bot.mark,you.id)}
{const {bot,you,run}=field();run(1);Object.assign(bot,{...mid,hp:bot.max*.28});Object.assign(you,{x:mid.x+30,y:mid.y,hp:60});run(6);assert(!bot.flee)}
// Never under a tower without soldiers, not even after a hero.
{const {g,bot,you,run}=field();run(1);const tower=g.units.find(u=>u.kind==='tower'&&u.t===0&&u.lane===1)
 Object.assign(bot,{x:tower.x+230,y:tower.y-60});Object.assign(you,{x:tower.x+60,y:tower.y,hp:you.max})
 for(let i=0;i<60;i++){run(1);you.hp=you.max;assert(dist(bot,tower)>tower.range-15,'tower '+i)}}
// The soldier about to fall comes first.
{const {g,bot,you,run}=field();run(1);Object.assign(bot,{...mid,next:0});Object.assign(you,lanes[0][1])
 const foot=(id,dx,hp)=>({id,t:0,kind:'foot',x:mid.x+dx,y:mid.y,hp,max:500,atk:1,range:10,speed:0.01,next:1e9,stun:0,guard:0,haste:0,lane:1,way:3})
 g.units.push(foot(900,40,500),foot(901,55,70));run(2,true);assert.equal(g.effects.find(f=>f.from===bot.id)?.to,901)}
// Changing roads he walks around a tower in the way.
{const {g,bot,you,run}=field();run(1);const tower=g.units.find(u=>u.kind==='tower'&&u.t===0&&u.lane===1),to=lanes[0][2],d=dist(tower,to)
 Object.assign(you,to);Object.assign(bot,{x:tower.x-(to.x-tower.x)/d*300,y:tower.y-(to.y-tower.y)/d*300,lane:0,rotating:true,way:5})
 for(let i=0;i<500&&bot.rotating;i++){run(1);you.hp=you.max;assert(dist(bot,tower)>tower.range-15)}
 assert(!bot.rotating,'stuck at the tower')}
// An open keep comes before the hero who heals at its spring.
{const {g,bot,you,run}=field();run(1);g.units=g.units.filter(u=>u.kind!=='tower'||u.t);const keep=g.units.find(u=>u.kind==='base'&&!u.t),foot=()=>{if(!g.units.some(u=>u.id===950))g.units.push({id:950,t:1,kind:'foot',x:keep.x+60,y:keep.y-60,hp:9e5,max:9e5,atk:0,range:1,speed:.01,next:1e9,stun:0,guard:0,haste:0,lane:1,way:3})}
 Object.assign(bot,{x:keep.x+200,y:keep.y-180});const hp=keep.hp;for(let i=0;i<150;i++){foot();bot.hp=bot.max;run(1,true)}assert(keep.hp<hp)}
// He eats what he carries.
{const {bot,you,run}=field();run(1);Object.assign(bot,{...mid,hp:bot.max*.5});Object.assign(you,lanes[0][1]);bot.bag[0]={i:itemNo.軍糧丸,n:2};const hp=bot.hp;run(6);assert(bot.hp>hp+400);assert.equal(bot.bag[0].n,1)}
// Base armour: 6 for 織田信長 on the data site, so a blow of 100 costs him 74. Spells ignore it.
{assert.equal(heroes[0].armor,6);assert(heroes.every(h=>Number.isInteger(h.armor)&&h.armor>=0&&h.armor<=12))
 const {g,bot,you,run}=field();run(1);Object.assign(you,mid);Object.assign(bot,{...lanes[0].at(-2)})
 you.hp=you.max-300;const hp=you.hp;const tower=g.units.find(u=>u.kind==='tower'&&u.t===1)
 g.effects.push({motion:'bolt',from:tower.id,to:you.id,land:g.tick+1,end:g.tick+5,power:100});run(1);assert(Math.abs(hp-you.hp-100/1.36)<=8,hp-you.hp)}
console.log('Computer heroes retreat, respect towers, last-hit, eat; base armour counts.')
