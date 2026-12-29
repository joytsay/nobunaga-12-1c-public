// Runs every original effect through its whole life with the shipped pack.
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {PerspectiveCamera,Scene,Texture,Vector3} from 'three'
import {sample,reached,voices,spots,warStage,unit} from '../lib/warfx.js'
import {heroes} from '../lib/heroes.js'
import {height,sc} from '../lib/valley.js'

const data=JSON.parse(readFileSync('public/warfx.json','utf8'))
assert.deepEqual(sample([3,4],9,2,[]),[3,4])
assert.deepEqual(sample({k:[0,10,20],v:[0,5,5]},5,1,[]),[2.5])
assert.deepEqual(sample({k:[0,10],v:[1,2]},99,1,[]),[2])
assert.equal(reached({k:[0,10,20],v:[0,0,10]},5),15)
assert(Math.abs(unit*3-sc)<1e-12)

// Pack integrity: every reference resolves and stays inside the atlas.
const ids=new Set(heroes.flatMap(h=>h.skills.map(s=>s.id)))
assert(Object.keys(data.skills).length>=287)
for(const [id,list] of Object.entries(data.skills)){
 assert(ids.has(id),id)
 for(const [role,n,lift] of list)assert('cmpt'.includes(role)&&data.fx[n]&&lift>=0&&lift<3,id)
}
for(const [x,y,w,h] of data.rect)assert(x>=0&&y>=0&&x+w<=data.size[0]&&y+h<=data.size[1])
const rising=c=>Array.isArray(c)||c.v.every((x,i)=>!i||x>=c.v[i-1])
data.fx.forEach((fx,i)=>{
 const name=data.names[i]
 assert(fx.n>1&&fx.m[1]<=fx.m[2]&&fx.m[2]<=fx.n,name)
 for(const e of fx.e)assert(fx.b[e.b]&&data.rect[e.t]&&e.li>0&&e.m>0&&e.m<1&&rising(e.n),name)
 for(const r of fx.r)assert(fx.b[r.b]&&data.rect[r.t],name)
 for(const g of fx.g){assert(data.rect[g.t]&&g.i.length%3===0&&Math.max(...g.i)<g.v.length/3&&g.u.length*3===g.v.length*2,name);for(const w of g.w.flat())assert(fx.b[w]&&fx.p[w],name)}
})
assert(statSync('public/warfx.webp').size<2e6)

const at=(x,y,z=0)=>new Vector3(x*sc,height(x*sc,y*sc)+z,y*sc),camera=new PerspectiveCamera(49,16/9,.08,310)
const cast=(skill,o={})=>({f:{skill,t:0,from:1,hits:[{x:760,y:500,damage:9},{x:800,y:520,damage:9}],...o},from:at(620,500,1.15),p:at(780,500,.18),t:0,seed:11})
let most=0,silent=[]
const cost=[]
// Every castable 12.1c skill but seven that the map leaves bare.
assert.deepEqual(heroes.filter(h=>!h.legion).flatMap(h=>h.skills).filter(s=>!s.passive&&!data.skills[s.id]).map(s=>s.id).sort(),['A006','A00K','A01I','A069','A0LH','A0LI','A0MC'])
for(const small of [false,true]){
 const scene=new Scene(),stage=warStage(scene,data,new Texture(),small)
 assert.equal(stage.add(cast('A006')),false,'a skill without art in the map keeps its drawn one')
 for(const id of Object.keys(data.skills)){
  const q=cast(id)
  assert(stage.add(q),id);camera.position.copy(q.p).add(new Vector3(0,13,12));camera.lookAt(q.p)
  let drawn=0
  for(let t=0;t<8;t+=small?.31:.17){
   const start=performance.now();stage.update(t,camera);cost.push(performance.now()-start)
   most=Math.max(most,stage.count);if(stage.count)drawn++
   for(let i=0;i<stage.count*14;i++)if(!Number.isFinite(stage.packed[i]))assert.fail('Non-finite vertex '+id)
   // Nothing may land far from the fight.
   for(let i=0;i<stage.count;i+=7)assert(Math.abs(stage.packed[i*14]-q.p.x)<45&&Math.abs(stage.packed[i*14+2]-q.p.z)<45,'Stray vertex '+id)
  }
  if(!drawn)silent.push(id)
  stage.update(60,camera);assert.equal(stage.count,0,'Effect outlives '+id)
  // The same age always gives the same picture.
  if(!small){
   stage.clear();stage.add(q);stage.update(.4,camera);const a=stage.packed.slice(0,stage.count*14)
   stage.update(1.3,camera);stage.clear();stage.add(q);stage.update(.4,camera);assert.deepEqual(stage.packed.slice(0,stage.count*14),a,id);stage.clear()
  }
 }
 // A crowded fight: thirty casts at once stay inside the buffer.
 Object.keys(data.skills).slice(0,30).forEach(id=>stage.add(cast(id)))
 for(let t=0;t<4;t+=.2){const start=performance.now();stage.update(t,camera);cost.push(performance.now()-start);assert(stage.count<=(small?14000:44000))}
 stage.dispose();assert.equal(scene.children.length,0)
}
assert.deepEqual(silent,[])
// A missile flies from the caster and bursts at the target.
const thrown=Object.keys(data.skills).find(id=>data.skills[id].some(([r,n])=>r==='m'&&data.fx[n].m[2]<data.fx[n].n)),v=voices(data,cast(thrown),false)
assert(v.some(x=>x.flight>0)&&v.some(x=>x.f0>0&&x.start>0))
assert(!voices(data,cast(thrown,{pulse:1}),false).some(x=>x.flight))
// Walls get a row of flames and zones a scatter, all inside the stated area.
{const fx=data.fx[data.names.indexOf('immolationreddamage')],wall=spots(cast('x',{line:true,pulse:1}),fx,false),zone=cast('x',{pulse:1,radius:150})
 assert(wall.length>2&&wall.every(([x])=>x>620*sc&&x<780*sc));const many=spots(zone,fx,false);assert.equal(many.length,5)
 for(const [x,z] of many)assert(Math.hypot(x-zone.p.x,z-zone.p.z)<=150*sc);assert.equal(spots(cast('x'),fx,false).length,1)}
cost.sort((a,b)=>a-b)
console.log('Verified '+data.fx.length+' original effects for '+Object.keys(data.skills).length+' skills, peak '+most+' vertices, 99% frame '+cost[Math.floor(cost.length*.99)].toFixed(1)+' ms.')

// In battle the original art is tried before any drawn or particle version.
{const {effectsKit}=await import('../lib/actionfx.js'),log=[],stub=(name,has)=>({has:()=>has,add:q=>{log.push(name+q.f.skill);return has},update(){},clear(){},dispose(){}})
 const kit=effectsKit(new Scene(),false,false,stub('gpu ',true),{...stub('war ',true),add:q=>{const ok=!!data.skills[q.f.skill];log.push((ok?'war ':'none ')+q.f.skill);return ok}})
 const at2=new Vector3(43,0,27);kit.strike({type:3,skill:'pA0H3',x:760,y:500,a:780,b:500,end:9},at2,0);kit.strike({type:3,skill:'A006',x:760,y:500,a:780,b:500,end:9},at2,0)
 assert.deepEqual(log,['war pA0H3','none A006','gpu A006'])}
