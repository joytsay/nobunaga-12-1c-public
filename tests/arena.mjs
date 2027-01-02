import assert from 'node:assert/strict'
import {action,advance,view,shield,migrateRoom,lanes} from '../lib/arena.js'
import {itemNo} from '../lib/gear.js'
import {heroes,canJoin} from '../lib/heroes.js'
assert.equal(heroes.length,97)
assert.equal(new Set(heroes.map(h=>h.face)).size,97)
let s={players:[],game:null},now=1000
function doIt(n,type,params={}){return action(s,'id'+n,{type,...params},now)}
for(let i=0;i<10;i++)assert(!doIt(i,'login',{name:'甲'+i}))
assert(doIt(10,'login',{name:'甲10'}))
assert(!doIt(0,'join',{t:0,hero:0}))
assert(!doIt(0,'buy',{i:itemNo['烤乳豬']}))
advance(s,now+=5000)
let a=s.game.units.find(u=>u.owner)
assert.equal(a.coins,470)
assert(doIt(1,'join',{t:1,hero:0}))
assert(!doIt(1,'join',{t:1,hero:13}))
assert.equal(s.game.units.find(u=>u.owner===s.players[1].id).coins,530)
for(let i=2;i<6;i++)assert(!doIt(i,'join',{t:0,hero:i-1}))
assert(doIt(6,'join',{t:0,hero:0}))
assert(doIt(6,'join',{t:1,hero:1}))
for(let i=6;i<10;i++)assert(!doIt(i,'join',{t:1,hero:i+8}))
assert.equal(s.game.units.filter(u=>u.owner).length,10)
assert(!JSON.stringify(view(s,'id1')).includes('id1'))
// Every human join is announced once, with name, side and hero. Refused joins and computers are not.
assert.equal(s.game.arrivals.length,10)
assert.deepEqual(s.game.arrivals.map(a=>[a.name,a.t,a.hero]),s.players.map(p=>[p.name,p.t,p.hero]))
assert(!doIt(1,'join',{t:1,hero:13}));assert.equal(s.game.arrivals.length,10,'already seated')
const migrated=structuredClone(s)
delete migrated.game.roster
migrated.players[2].hero=39
const prior=migrated.game.units.find(u=>u.owner===migrated.players[2].id)
Object.assign(prior,{hero:39,hp:500,max:1000})
migrateRoom(migrated)
assert.equal(prior.hp,Math.round(heroes[1].hp/2))
assert.equal(prior.coins,530)
assert(migrated.players.every(u=>heroes[u.hero].side===u.t))
assert(migrated.game.units.filter(u=>u.kind==='hero').every(u=>heroes[u.hero].side===u.t))
assert(!doIt(2,'logout'))
assert.equal(s.game.units.filter(u=>u.owner).length,9)
for(let i=1;i<10;i++)doIt(i,'logout')
for(let i=0;i<620&&!s.game.winSide;i++){now+=5000;doIt(0,'sync');advance(s,now)}
console.log('Winner',s.game.winSide,'ticks',s.game.tick,'kills',s.game.score,'units',s.game.units.length)
assert(s.game.winSide)
assert(!shield(s.game,2-s.game.winSide))
advance(s,now+46000)
assert(!s.players.length&&!s.game)

function inspect(game,n){
 const roster=game.units.filter(u=>u.kind==='hero')
 const ai=roster.filter(a=>!a.owner)
 assert.equal(roster.filter(u=>u.owner).length,n)
 assert.equal(ai.length,Math.min(n,10-n))
 for(const t of [0,1])assert.equal(roster.filter(a=>a.t===t).length,Math.min(5,n))
 assert.equal(new Set(roster.map(a=>a.hero)).size,roster.length)
 assert.equal(new Set(roster.map(a=>a.id)).size,roster.length)
 assert.equal(new Set(ai.map(a=>a.rival)).size,ai.length)
 for(const a of roster)assert(canJoin(a.hero,a.t))
 for(const a of ai)assert(roster.some(u=>u.owner&&u.t!==a.t&&u.id===a.rival&&u.lane===a.lane))
 return ai
}
function room(){
 const s={players:[],game:null}
 const send=(i,type,extra={})=>assert.equal(action(s,'id'+i,{type,...extra},s.game?.last||0),undefined)
 const add=(i,t,h)=>{
  send(i,'login',{name:'玩家'+i})
  send(i,'join',{hero:h,t})
 }
 return {s,add,send}
}
for(const order of [[0,0,0,0,0,1,1,1,1,1],[1,0,1,0,0,1,1,1,0,0]]){
 const {s,add,send}=room(),next=[0,13]
 for(const [i,t] of order.entries()){
  add(i,t,next[t]++)
  send(i,'move',lanes[i%3][t?4:2])
  for(let k=0;k<3;k++)advance(s,s.game.last+300)
  inspect(s.game,i+1)
 }
 for(const [i,n] of [3,1,0,6,7,4,8,9,5,2].entries()){
  send(n,'logout')
  if(i===0)send(19,'login',{name:'待命'})
  if(i<9)inspect(s.game,9-i)
 }
 assert.equal(s.players.length,1)
 assert.equal(s.game,null)
}
// Cross the map with a point target and joystick from each base. Check that
// a switch in the middle of a fight does not teleport or respawn the rival.
for(const t of [0,1])for(const lane of [0,1,2])for(const stick of [false,true]){
 const {s,add,send}=room()
 add(0,t,t?13:0)
 const g=s.game,target=lanes[lane][3],u=g.units.find(a=>a.owner)
 const [bot]=inspect(g,1)
 if(!stick)send(0,'move',target)
 for(let i=0;i<220&&(i<27||Math.hypot(target.x-bot.x,target.y-bot.y)>250);i++){
  if(stick)send(0,'drive',{dx:target.x-u.x,dy:target.y-u.y})
  advance(s,g.last+300)
 }
 assert.equal(bot.lane,lane)
 assert(Math.hypot(target.x-bot.x,target.y-bot.y)<260)
 const switchTo=(lane+1)%3
 send(0,'hold')
 Object.assign(u,lanes[switchTo][2])
 const {x,y}=bot
 advance(s,g.last+300)
 assert.equal(bot.lane,switchTo)
 assert(Math.hypot(bot.x-x,bot.y-y)<75)
 assert.equal(inspect(g,1)[0],bot)
}
{
 const {s,add,send}=room()
 add(0,0,0);add(1,0,7)
 const [a,b]=s.game.units.filter(u=>u.owner)
 send(0,'move',lanes[0][2]);send(1,'move',lanes[2][2])
 advance(s,2000)
 assert.deepEqual(inspect(s.game,2).map(u=>u.lane).sort(),[0,2])
 send(0,'move',lanes[2][2])
 for(let at=7000;at<=32000;at+=5000){send(0,'sync');send(1,'sync');advance(s,at)}
 assert.deepEqual(inspect(s.game,2).map(u=>u.lane),[2,2])
 // Existing map23 checkpoint from the nine-bot build.
 const legacy=structuredClone(s)
 delete legacy.game.paired
 for(const id of [2,3,4,7,8,9]){
  const t=Number(id>=5)
  legacy.game.units.push({...legacy.game.units.find(a=>!a.owner&&a.kind==='hero'),id,t,hero:t?id+8:id})
 }
 migrateRoom(legacy);inspect(legacy.game,2)
 assert.equal(legacy.game.tick,s.game.tick)
 assert.equal(legacy.game.units.find(u=>u.id===a.id).coins,a.coins)
 for(let at=37000;at<=77000;at+=5000){
  send(1,'sync');advance(s,at)
 }
 assert.equal(s.players.length,1)
 assert.equal(inspect(s.game,1)[0].rival,b.id)
}
// Normal infantry should still hurt a hero, but even a late-game wave is bounded.
{
 const {s,add}=room()
 add(0,0,0)
 const g=s.game,hero=g.units.find(a=>a.owner)
 advance(s,2100)
 const soldier=g.units.find(a=>a.t===1&&a.kind==='foot')
 const impact=power=>({motion:'bolt',from:soldier.id,to:hero.id,land:g.tick+1,end:g.tick+5,power})
 g.effects.push(impact(soldier.atk));advance(s,2200)
 // 25 less what 6 armour takes; the cap of 48 comes after armour.
 assert.equal(hero.max-hero.hp,19)
 g.effects.push(impact(999));advance(s,2300)
 assert.equal(hero.max-hero.hp,19+48)
}
// A bot must wait before engaging and cannot chain casts.
{
 const {s,add}=room()
 add(0,0,0)
 const g=s.game,[bot]=inspect(g,1),enemy=g.units.find(u=>u.owner)
 Object.assign(bot,{x:810,y:500,hp:3000,max:3000})
 Object.assign(enemy,{x:825,y:500,next:1000})
 let first=0
 for(let i=1;i<=34;i++){
  advance(s,i*100)
  g.units=g.units.filter(u=>u.kind!=='foot')
  if(i<=9)assert(!g.effects.some(f=>f.from===bot.id))
  if(bot.nextSkill)first||=bot.nextSkill
  if(first)assert.equal(first,bot.nextSkill)
 }
 assert(first>34)
 assert(enemy.hp>enemy.max*.50)
}
console.log('Paired seats, lane changes, drop-ins, timeout, migration, troop damage and AI cast spacing passed.')
