// Every hero has the voice of his map: files, line positions and which line answers what.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {heroes} from '../lib/heroes.js'
import {speaks,scripts} from '../lib/voices.js'
import {lineFor} from '../lib/sound.js'
assert.deepEqual(Object.keys(speaks).sort(),heroes.map(h=>h.name).sort())
assert.deepEqual([...new Set(Object.values(speaks))].sort(),Object.keys(scripts).sort())
// Constant 32 kbit/s, so the size tells the length.
const seconds=f=>readFileSync(f).length/4000
for(const [who,q] of Object.entries(scripts)){
 const file='public/voice-'+who+'.mp3',cry='public/cry-'+who+'.mp3'
 assert(existsSync(file)&&existsSync(cry),who)
 const all=Object.values(q).flat().sort((a,b)=>a[0]-b[0])
 assert(all.every(([at,long],i)=>long>.1&&long<9&&(!i||at>=all[i-1][0]+all[i-1][1])),who)
 assert(all.at(-1)[0]+all.at(-1)[1]<=seconds(file)+.1,who)
 assert(seconds(cry)>.3&&seconds(cry)<6,who)
 for(const ask of ['select','order','attack','cast','ultimate','ready'])assert(lineFor(who,ask),who+ask)
 let last;for(let i=0;i<12;i++){const l=lineFor(who,'order',()=>0);if(q.yes.length>1)assert.notEqual(l,last);last=l}
}
console.log('Verified '+Object.keys(scripts).length+' voices for '+heroes.length+' heroes')
