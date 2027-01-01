// 本多忠勝's lasting states: they start and end with their buffs and leave nothing behind.
import assert from 'node:assert/strict'
import {Group,Object3D,Scene,Vector3} from 'three'
import {readFileSync} from 'node:fs'
import {warStates,crackLife} from '../lib/warstate.js'
import {warfx} from '../lib/warfx.js'

const gradient={addColorStop(){}}
const ctx=new Proxy({},{get:(o,k)=>k in o?o[k]:k.startsWith('create')?()=>gradient:()=>{},set:(o,k,v)=>(o[k]=v,true)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const names=JSON.parse(readFileSync('public/warfx.json','utf8')).names
for(const small of [false,true]){
 const scene=new Scene(),played=[]
 const war={ready:true,play(name,at,t){assert(names.includes(name),name);assert(at.every(Number.isFinite));played.push([name,at]);return 1}}
 const s=warStates(scene,small,war),root=new Group(),mesh=new Object3D(),head=new Object3D();head.name='Joint_2';mesh.add(head);root.add(mesh);root.position.set(20,0,20)
 const u={hp:100,buffs:[]},actors=new Map([[1,{last:u,general:{mesh},root}]]),hit=(x,t,tick)=>s.blow(u,new Vector3(x,0,20),t,tick)
 s.update(0,actors,0);hit(21,0,0);assert.deepEqual([played.length,s.cracks,s.charged,scene.children.length],[0,0,0,0],'nothing without the buff')
 u.buffs=[{id:'qa07T',end:200,alt:1}];s.update(1,actors,10);assert.equal(s.charged,1);assert.equal(scene.children.length,3)
 hit(21,1,10);hit(21.2,1.5,15);assert.equal(s.cracks,1,'blows on one spot share a crack')
 for(let i=0;i<60;i++)hit(22+i*2,2+i*.1,20);assert.equal(s.cracks,small?8:16,'old cracks are reused')
 for(let t=2;t<5;t+=.1)s.update(t,actors,t*10);assert(played.some(q=>q[0]==='purgebufftarget'),'arcs keep coming')
 root.visible=false;s.update(5,actors,50);assert.equal(s.charged,0,'hidden with its owner');root.visible=true
 s.update(5.1,actors,51);assert.equal(s.charged,1);u.hp=0;s.update(6,actors,60);assert.equal(s.charged,0,'ends with a fall');u.hp=100
 s.update(21,actors,210);assert.equal(s.charged,0,'ends with the buff');hit(5,21,210)
 s.update(9+crackLife.hold+crackLife.fade,actors,210);assert(scene.children.every(m=>!m.visible),'cracks close')
 u.buffs=[{id:'qa07W',end:300},{id:'qa07P',end:300}];played.length=0
 for(let t=22;t<26;t+=.1)s.update(t,actors,t*10)
 const shells=played.filter(q=>q[0]==='divineshieldtarget');assert(shells.length>=3,'the shell lasts');assert.equal(played.filter(q=>q[0]==='bloodlusttarget').length,1)
 root.position.x=30;s.update(26,actors,260);assert.equal(shells[0][1][0],30,'and walks along')
 assert(s.holds({skill:'qa07W'})&&!s.holds({skill:'qa07W',preview:true})&&!s.holds({skill:'qa07T'}))
 s.cast({skill:'qa07E',radius:117},root.position,27);assert(played.some(q=>q[0]==='demonboltimpact'))
 s.clear();assert.equal(scene.children.length,0);s.dispose()
}
console.log('Hero states: lightning, eyes, cracks, shell and rage follow their buffs.')
