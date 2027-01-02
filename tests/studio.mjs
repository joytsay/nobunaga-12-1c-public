import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {connectStudio,tuning} from '../lib/studio.js'
import {training} from '../lib/practice.js'
import {reach} from '../lib/ranges.js'

for(const test of ['tests/prediction.mjs','tests/roster.mjs','tests/arena.mjs','tests/world.mjs','tests/pacing.mjs','tests/rigs.mjs','tests/general.mjs','tests/mobile-sync.mjs','tests/drill-parity.mjs','tests/geometry.mjs','tests/combat.mjs','tests/orders.mjs','tests/squad.mjs','tests/moves.mjs','tests/tactics.mjs','tests/warstate.mjs','tests/guest.mjs','server/rules.test.ts']){
 execFileSync(process.execPath,[test],{stdio:'inherit'})
}
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const names=read('public/tuning.json')
assert.equal(names.schemaVersion,1)
assert.deepEqual(Object.fromEntries(names.values.map(f=>[f.id,f.value])),tuning)
for(const v of names.values)if(typeof v.value==='number')assert(v.min<=v.value&&v.max>=v.value&&v.step>0)
const lab=training(0)
const world={scene:'practice',info:lab.read(),controls:'touch',camera:'overhead'}
const scope={location:{search:''},fetch:async()=>({json:async()=>names})}
const normal=connectStudio(()=>world,scope)
assert(!scope.__OHMYGAME_PLAYTEST__)
normal()
scope.location.search='?ohmygamePlaytest=1'
const off=connectStudio(()=>world,scope)
const shot=scope.__OHMYGAME_PLAYTEST__.snapshot
assert.equal(shot().heroes.length,2)
assert.equal(shot().heroes.filter(h=>h.ai).length,1)
assert.equal(shot().self.coins,500)
const copy=shot();copy.self.bag[1]={item:'x'};copy.score[1]=10
assert.equal(shot().self.bag[1],null);assert.equal(shot().score[1],0)
assert(!JSON.stringify(shot()).includes('unit1'))
{const u=lab.read().game.units.find(u=>u.owner);lab.send('learn',{i:1});lab.send('cast',{i:1,x:u.x+20,y:u.y})}
assert.equal(lab.step(100,0),undefined)
assert.equal(lab.step(100,.5),undefined)
world.info=lab.step(100,.5)
assert.equal(shot().tick,1);assert.equal(shot().self.castMask,2)
world.info=lab.step(100,2);assert.equal(shot().tick,3)
scope.__OHMYGAME_TUNING__.set('camera.overhead',55)
scope.__OHMYGAME_TUNING__.set('field.towers',false)
scope.__OHMYGAME_TUNING__.set('atk',999)
await new Promise(resolve=>setImmediate(resolve))
assert.equal(tuning['camera.overhead'],26)
assert.equal(tuning['field.towers'],false)
assert(!Object.hasOwn(tuning,'atk'))
off()
assert(!scope.__OHMYGAME_PLAYTEST__&&!scope.__OHMYGAME_TUNING__)
const foreign=()=>({})
scope.__OHMYGAME_PLAYTEST__={snapshot:foreign}
connectStudio(()=>world,scope)()
assert.equal(scope.__OHMYGAME_PLAYTEST__.snapshot,foreign)
assert.equal(reach(2,0),500)
assert.equal(reach(0,1),0)
assert.equal(read('ohmygame.json').type,'general')
const idx=read('canvas/index.json')
assert(idx.documents.some(d=>d.id===idx.mainDocumentId))
for(const d of idx.documents)assert(existsSync('canvas/documents/'+d.id+'.md'))
for(const b of idx.boards){
 const board=read('canvas/boards/'+b.id+'.json')
 assert.equal(board.id,b.id)
 for(const n of board.nodes){
  assert(board.editorLayout.nodes[n.id])
  if(n.type==='document')assert(idx.documents.some(d=>d.id===n.data.documentId))
  if(n.type==='file')assert(existsSync(n.data.path))
 }
}
if(existsSync('out/dojo/index.html')){
 const {Dojo}=await import('../out/dojo/app/page.js')
 const {mountField}=await import('../out/dojo/lib/field3d.js')
 assert.equal(typeof Dojo,'function');assert.equal(typeof mountField,'function')
 execFileSync(process.execPath,['out/dojo/server/rules.test.ts'],{stdio:'inherit'})
}
console.log('Verified tuning, bridge lifetime, snapshot isolation, speeds, practice and canvas links.')
