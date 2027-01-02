// 菜澤哲信: what his four skills do, next to the numbers of their tips, and the friends who float in.
import assert from 'node:assert/strict'
import {Group,Object3D,Scene,Vector3,MeshBasicMaterial,PerspectiveCamera} from 'three'
import {action,advance} from '../lib/arena.js'
import {heroes,canJoin} from '../lib/heroes.js'
import {lines} from '../lib/guests.js'
import {mods} from '../lib/craft.js'
import {guestFx} from '../lib/guestfx.js'
const h=heroes.find(h=>h.name==='菜澤哲信');heroes[0].armor=0
assert(canJoin(h.face,0)&&canJoin(h.face,1)&&!canJoin(h.face,2))
for(const s of h.skills){assert(lines[s.id]);for(const [i,t] of s.tips.entries())assert.deepEqual(t.match(/\d+(?:\.\d+)?/g).map(Number),s.v[i],s.name)}
function duel(rank){
 const s={players:[],game:null},send=(type,d={})=>action(s,'p',{type,...d},s.game?.last??0)
 send('login',{name:'測試'});assert(!send('join',{hero:h.face,t:0}))
 const g=s.game,u=g.units.find(a=>a.owner),v=g.units.find(a=>a.kind==='hero'&&a.t===1),pal=g.units.find(a=>a.kind==='hero'&&a.t===0&&a!==u)||null
 g.units=g.units.filter(a=>a===u||a===v||a.kind==='base');g.paired=false
 Object.assign(u,{x:800,y:500,level:12,ranks:[rank,rank,rank,Math.min(3,rank)],mana:2000,capacity:2000,atk:0,focus:null})
 Object.assign(v,{x:840,y:500,hero:0,hp:20000,max:20000,level:1,stun:0,buffs:[]})
 const run=n=>{for(let i=0;i<n;i++){v.dest=null;v.focus=null;u.focus=null;v.x=840;v.y=500;v.attack=1e9;for(const p of s.players)p.seen=g.last;advance(s,g.last+100)}}
 return {g,u,v,run,cast(i){const e=send('cast',{i,target:v.id,x:v.x,y:v.y});assert(!e,h.skills[i].name+e)},lost:()=>20000-v.hp}
}
const near=(a,b,slack,what)=>assert(Math.abs(a-b)<=slack,what+': '+a+', tip '+b)
for(let r=1;r<=4;r++){
 {const d=duel(r),v=h.skills[0].v[r-1];d.cast(0);near(d.lost(),v[0],2,'W');assert(d.v.stun>=d.g.tick+v[1]*10-1);assert.equal(mods(d.g,d.v).atkp,-v[2]);assert.equal(mods(d.g,d.u).as,v[4]);assert.equal(mods(d.g,d.u).ms,v[5]);d.run(51);assert.equal(mods(d.g,d.u).ms,0);assert.equal(mods(d.g,d.v).atkp,0)}
 {const d=duel(r),v=h.skills[1].v[r-1];d.cast(1);assert(mods(d.g,d.v).silence&&d.lost()===0,'first the speech');d.run(5);assert.equal(d.lost(),0);d.run(6);near(d.lost(),v[3],14,'E');assert(d.v.stun>d.g.tick,'the slam stuns');d.run(40);assert(d.lost()<=v[3]+2,'E strikes once')}
 {const d=duel(r),v=h.skills[2].v[r-1];d.cast(2);d.run(70);near(d.lost(),v[1]*v[2],45,'R')}
}
for(let r=1;r<=3;r++){
 const d=duel(r),v=h.skills[3].v[r-1];d.u.max=1000;d.u.hp=100;d.u.buffs=[{id:'x',ms:-50,foe:1,end:1e9,at:0}]
 d.g.units.push({...structuredClone(d.g.units.find(a=>a===d.v)),id:777,t:0,x:790,y:520,hp:1000,max:10000,buffs:[],summoner:null})
 d.cast(3);assert(d.u.buffs.every(b=>!b.foe));near(d.u.hp,100+v[0]*10,2,'T');near(d.g.units.find(a=>a.id===777).hp,1000+v[4]*100,2,'T shared');assert.equal(d.lost(),0,'it only heals');assert.equal(mods(d.g,d.u).regenp,v[1])
}
// The friends load once, appear, strike and leave nothing behind.
const ctx=new Proxy({},{get:(o,k)=>k in o?o[k]:k==='measureText'?()=>({width:200}):()=>{},set:(o,k,v)=>(o[k]=v,true)})
const said=[];ctx.fillText=t=>said.push(t)
const camera=new PerspectiveCamera(40,1,.1,100);camera.position.set(20,12,32);camera.lookAt(20,1,20);camera.updateMatrixWorld()
const scene=new Scene(),played=[],loads=[],moves=[]
const load=async i=>{loads.push(heroes[i]?.name||i);return {names:['Stand','Attack','Spell'],create(){const mesh=new Object3D();return {mesh,skin:{material:new MeshBasicMaterial()},play:n=>moves.push(n),update(){},dispose(){}}},dispose(){}}}
const fx=guestFx(scene,{play:n=>played.push(n)},load),root=new Group();root.position.set(20,0,20)
const actors=new Map([[1,{last:{hero:h.face,hp:1},angle:0,root}]])
fx.update(0,actors);await 0;await 0;assert.deepEqual(loads,['稻姬','teacher'])
const from=new Vector3(20,1,20)
fx.cast({skill:'gc01E',from:1},from,from,1);for(let t=1;t<2.5;t+=.05){fx.update(t,actors);fx.talk(ctx,camera,900,700)}
assert.deepEqual([...new Set(said)],[lines.gc01E,'Repeat after me!'])
assert.equal(fx.shows,1);assert(moves.includes('Spell')||moves.includes('Attack'));assert.deepEqual(played,['thunderclapcaster'])
fx.cast({skill:'gc01W',from:1},from,new Vector3(24,1,20),2.5);for(let t=2.5;t<4;t+=.05)fx.update(t,actors);assert(played.includes('charmtarget'))
fx.cast({skill:'gc01R',from:1,pulse:true},from,from,4);for(let t=4;t<9;t+=.1)fx.update(t,actors)
assert.deepEqual([fx.shows,fx.signs,scene.children.length,loads.length],[0,0,0,2]);fx.dispose()
console.log('菜澤哲信: four skills match their tips; 學姊 and the teacher come and go.')
