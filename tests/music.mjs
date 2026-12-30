// Menu theme to match list and back, on by default, tracks following one another, missing files.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
const made=[]
globalThis.Audio=class extends EventTarget{
 constructor(){super();this.paused=true;this.volume=1;made.push(this)}
 getAttribute(){return this.src}
 pause(){this.paused=true}
 async play(){this.paused=false;this.dispatchEvent(new Event('playing'))}
}
globalThis.window=new EventTarget();globalThis.document=Object.assign(new EventTarget(),{hidden:false})
const kept={};globalThis.localStorage={getItem:k=>kept[k]??null,setItem:(k,v)=>{kept[k]=v}}
const m=await import('../lib/music.js'),rest=()=>new Promise(r=>setTimeout(r,900))
assert(m.musicOn());m.startMusic();await rest();assert.equal(m.musicNow(),'/theme.mp3')
const leave=m.battleMusic();await rest();assert.equal(m.musicNow(),'/battle-1.mp3');assert(made[0].paused)
for(const n of [2,3,4,1]){made[1].dispatchEvent(new Event('ended'));await rest();assert.equal(m.musicNow(),'/battle-'+n+'.mp3');assert(existsSync('public'+m.musicNow()))}
m.muteBattle(true);await rest();assert.equal(m.musicNow(),null);m.muteBattle(false);await rest();assert(m.musicNow())
leave();await rest();assert.equal(m.musicNow(),'/theme.mp3');assert(made[1].paused)
m.toggleMusic();assert(!m.musicOn()&&made[0].paused&&kept.music==='off');m.toggleMusic();await rest();assert(m.musicNow())
console.log('Verified menu and match music.')
