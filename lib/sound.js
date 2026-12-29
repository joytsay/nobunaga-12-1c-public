// Short original sounds synthesized once, shared by all units and camera modes.
const tau=Math.PI*2
const lengths={muster:1.63,wood:.24,swish:.21,loose:.24,hiss:.43,crack:.33,pulse:.55,gale:.48,flare:.78,mend:.86,drums:1.25,order:.14,step:.18,splash:.25,clash:.46,bolt:.41,thunder:.83,ward:.97,burst:1.15,ruin:1.68,coin:.5,down:.86,ready:.68,win:1.84,loss:1.84,slain:1.4,blaze:1.1,musket:.5}
export function sample(name,rate=24000){
 const duration=lengths[name],samples=new Float32Array(Math.ceil(duration*rate))
 let low=0,mid=0,seed=3214
 const exp=Math.exp,osc=(hz,t)=>Math.sin(tau*hz*t)
 for(let i=0;i<samples.length;i++){
  const t=i/rate,n=(seed=Math.imul(seed,1664525)+1013904223|0)/2147483648
  low+=(n-low)*.047;mid+=(n-mid)*.39
  const air=mid-low,raw=n-mid,bass=low*3
  const bell=(h,d=0,f=6)=>t<d?0:(osc(h,t-d)+.31*osc(h*2.67,t-d)+.14*osc(h*3.71,t-d))*exp(-f*(t-d))
  const drum=(d,h)=>t<d?0:osc(h+66*exp(-24*(t-d)),t-d)*exp(-7.6*(t-d))
  let v=0
  switch(name){
   case 'muster':v=.59*drum(0,82)+.45*drum(.18,72)+.78*drum(.38,61)+.25*bell(294,.39,3)+.22*bell(440,.61,3)+.16*bell(587,.79,2.8)+.29*air*exp(-16*(t-.39)**2);break
   case 'wood':v=(.33*air+.72*osc(194,t)+.28*osc(362,t))*exp(-32*t)+.25*bass*exp(-16*t);break
   case 'swish':v=(.69*air+.41*raw+.25*bass)*exp(-240*(t-.115)**2);break
   case 'loose':v=.36*osc(248+224*t,t)*exp(-22*t)+(.7*air+.41*bass)*exp(-420*(t-.048)**2);break
   case 'hiss':v=.29*bell(902)+.25*osc(280+354*t,t)*exp(-8*t)+air*exp(-154*(t-.095)**2);break
   case 'crack':v=(.88*bass+.49*air)*exp(-t*39)+.54*drum(0,116)+.17*bell(734,.021,19);break
   case 'pulse':v=.48*drum(0,74)+.2*bell(1031)+.19*bell(1368,.042)+(.84*air+.3*raw)*exp(-13*t);break
   case 'gale':v=(air+.54*bass)*exp(-82*(t-.181)**2)+.39*drum(.131,115);break
   case 'flare':v=.81*drum(.05,71)+.43*drum(.19,56)+(.49*air+1.27*bass)*exp(-5*t);break
   case 'mend':v=.28*bell(659)+.22*bell(988,.105)+.15*bell(1318,.203)+.14*air*exp(-60*(t-.32)**2);break
   case 'drums':v=drum(0,84)+.6*drum(.14,112)+.95*drum(.33,64)+.31*bell(392,.31,4)+bass*exp(-3.6*t);break
   case 'order':v=.52*bell(516,0,39)+.36*bell(837,.029,38);break
   case 'step':v=(.83*bass+.25*air)*exp(-31*t)+air*.23*exp(-830*(t-.071)**2);break
   case 'splash':v=(.7*air+.42*bass)*exp(-14*t)+.17*bell(730,.051,36);break
   case 'clash':v=(air+.65*bass)*exp(-t*33)+.39*drum(0,132)+.21*(bell(1045,0,10)+bell(1604,0,12)+bell(2251,0,18));break
   case 'bolt':v=air*.8*exp(-520*(t-.07)**2)+.28*osc(615-681*t,t)*exp(-12*t)+.48*drum(.11,145);break
   case 'thunder':v=.7*drum(.051,61)+(.57*raw+.81*bass)*exp(-9*t)+.23*bell(892,.02)+.17*bell(1351,.12);break
   case 'ward':v=.3*bell(440)+.28*bell(660,.082)+.25*bell(880,.18)+.43*air*exp(-56*(t-.19)**2);break
   case 'burst':v=1.1*drum(0,55)+.51*drum(.19,47)+(.97*bass+.41*air+raw*.2)*exp(-3.8*t);break
   case 'ruin':v=(bass+.42*air)*exp(-1.9*t)+.84*drum(.05,66)+.63*drum(.26,74)+.44*drum(.48,54)+.36*drum(.76,69);break
   case 'coin':v=.34*bell(1280,0,14)+.36*bell(1770,.068,11);break
   case 'down':v=.66*drum(0,73)+.4*bell(139,.12,4)+.37*bell(98,.24,5);break
   // Roaring fire: rising rumble, flickering crackle and a breathy whoosh.
   case 'blaze':v=(1.1*bass+.6*air)*Math.min(1,t*9)*exp(-2.8*t)*(1+.5*Math.sin(tau*13*t)*Math.sin(tau*7.3*t))+.55*drum(0,64)+(raw>.82?raw*.9:0)*exp(-3*t)+.35*air*exp(-40*(t-.12)**2);break
   // Hero slain: low struck gong, a sliding metal ring and a falling horn swell.
   case 'slain':v=.92*drum(0,58)+.5*bell(110,0,2.2)+.34*bell(164.8,.02,2.6)+.22*bell(1245-180*t,.0,7)+.25*osc(220-60*t,t)*Math.min(1,t*6)*exp(-2.6*t)+.3*air*exp(-30*t);break
   // Matchlock shot: a sharp powder crack, a short boom and the smoke hiss after it.
   case 'musket':v=(1.5*raw+.9*air)*exp(-60*t)+1.05*bass*exp(-14*t)+.6*drum(0,92)+.22*air*exp(-9*t);break
   case 'ready':v=.21*bell(392)+.31*bell(587,.115);break
   case 'loss':case 'win':{
    const win=name==='win'
    v=.49*drum(0,82)+.39*drum(.4,72)+.25*bell(294,0,3)+.24*bell(win?440:247,.22,3)+.26*bell(win?587:196,.45,2.6)
   }
  }
  samples[i]=Math.tanh(v)*Math.min(1,t*1250,(duration-t)*40)
 }
 return samples
}
import {speaks,scripts} from './voices.js'
let context,bus,hall,enabled=true
// The hero who answers orders, and which of his lines each cue calls for.
let speaker=null
const asks={select:['what'],order:['yes'],attack:['attack'],cast:['attack'],ultimate:['cry','attack'],ready:['ready','yes']}
const voices=new Map()
// Load a voice once. A file that cannot be had leaves the older shared clips in place.
function fetchVoice(file){
 if(!context)return
 if(!voices.has(file)){
  const slot={};voices.set(file,slot);const ctx=context
  slot.done=fetch('/'+file+'.mp3').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(b=>{slot.buffer=b}).catch(()=>{})
 }
 return voices.get(file)
}
// The player's own hero talks; others in the match are only heard when they fall.
export function castVoices(own,others=[]){
 speaker=speaks[own]??null
 // Only one full voice is kept decoded; the browser keeps the files.
 for(const file of voices.keys())if(file.startsWith('voice-')&&file!=='voice-'+speaker)voices.delete(file)
 if(speaker)fetchVoice('voice-'+speaker)
 for(const name of new Set([own,...others]))if(speaks[name])fetchVoice('cry-'+speaks[name])
}
// Choosing a hero: greet as soon as the voice is there, unless another was chosen since.
export function greet(name){
 if(!context)prepareAudio()
 castVoices(name)
 const mine=speaker,slot=mine&&fetchVoice('voice-'+mine)
 if(!slot){sound('select',.58);return}
 slot.done.then(()=>{if(speaker===mine){spoken=-10;sound('select',.8)}})
}
export function deathCry(name,gain,pan){
 const slot=voices.get('cry-'+speaks[name])
 if(slot?.buffer)play(slot.buffer,gain,pan)
}
// Pick a line, never the same one twice in a row.
let lastLine=''
export function lineFor(who,name,random=Math.random){
 const list=asks[name]?.map(k=>scripts[who]?.[k]).find(l=>l?.length)
 if(!list)return null
 const fresh=list.filter(l=>who+l[0]!==lastLine),pick=(fresh.length?fresh:list)[Math.floor(random()*(fresh.length||list.length))]
 lastLine=who+pick[0]
 return pick
}
function play(buffer,gain,pan=0,delay=0,part){
 if(!enabled||!context||context.state!=='running'||gain<.012||document.hidden)return
 const node=context.createBufferSource(),level=context.createGain()
 node.buffer=buffer;node.connect(level);level.gain.value=gain
 if(context.createStereoPanner){
  const p=context.createStereoPanner()
  p.pan.value=Math.max(-.96,Math.min(.96,pan));level.connect(p);p.connect(bus)
 }else level.connect(bus)
 if(part)node.start(context.currentTime+delay,Math.max(0,part[0]-.03),part[1]+.06)
 else node.start(context.currentTime+delay)
 return node
}
// Spell cues get a synthesized hall tail so big techniques ring out across the field.
const spells=new Set(['crack','pulse','gale','flare','mend','drums','bolt','thunder','ward','burst','hiss','splash','blaze','slain'])
const cache=new Map(),last=new Map()
// The channel mix from the supplied gameplay clips is loaded once per AudioContext.
const clips={clash:'hit',swish:'swipe',thunder:'burst',bolt:'shot',burst:'storm',muster:'muster',coin:'buy',ready:'ready',order:'order',orders:'orders',select:'select',reply:'reply',steps:'steps'}
const live=new Set()
let spoken=-10,talking=null
function warm(ctx){
 // Prepare one short fallback cue per task while the battlefield loads.
 const queue=['step','loose','crack','wood','splash','flare','pulse','ward','ruin','down']
 function prepare(){
  if(ctx!==context||!queue.length)return
  const name=queue.shift()
  if(!cache.has(name)){
   const data=sample(name),buffer=ctx.createBuffer(1,data.length,24000)
   buffer.getChannelData(0).set(data);cache.set(name,buffer)
  }
  if(queue.length)setTimeout(prepare,64)
 }
 setTimeout(prepare,64)
 for(const [key,file] of Object.entries(clips))fetch('/'+file+'.mp3')
  .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
  .then(clip=>{if(ctx===context){cache.set(key,clip);live.add(key)}}).catch(()=>{})
}
export function enableAudio(on=true){
 enabled=on
 if(typeof window==='undefined')return
 try{
  if(!on){silenceField();if(context)bus.gain.setTargetAtTime(0,context.currentTime,.015);return}
  if(!context){
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return false
   context=new Audio();warm(context)
   bus=context.createGain()
   const limiter=context.createDynamicsCompressor()
   limiter.threshold.value=-16;limiter.ratio.value=6
   bus.connect(limiter);limiter.connect(context.destination)
   try{
    const rate=context.sampleRate,len=Math.floor(rate*1.7),ir=context.createBuffer(2,len,rate)
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);let seed=c?911:577;for(let i=0;i<len;i++){seed=Math.imul(seed,1664525)+1013904223|0;d[i]=seed/2147483648*Math.pow(1-i/len,3.2)}}
    const verb=context.createConvolver();verb.buffer=ir
    hall=context.createGain();hall.gain.value=.34
    hall.connect(verb);verb.connect(bus)
   }catch{hall=null}
  }
  bus.gain.setTargetAtTime(.49,context.currentTime,.016)
  if(context.state!=='running')context.resume().catch(()=>{})
  return true
 }catch{return false}
}
export function prepareAudio(){
 try{enableAudio(localStorage.getItem('battleAudio')!=='off')}catch{enableAudio()}
}
export function sound(name,gain=.6,pan=0,delay=0){
 const mouth=asks[name]&&speaker&&voices.get('voice-'+speaker)
 if(mouth?.buffer&&context){
  const now=context.currentTime,urgent=name==='ultimate'||name==='ready'
  // Orders come faster than anyone can answer them.
  if(!urgent&&now<spoken)return
  const line=lineFor(speaker,name)
  if(line){
   if(urgent&&talking)try{talking.stop()}catch{}
   talking=play(mouth.buffer,gain,pan,delay,line);if(talking)spoken=now+line[1]+(urgent?.6:2.4);return
  }
 }
 if(name==='attack'||name==='cast'||name==='ultimate')name='select'
 if(!enabled||!context||context.state!=='running'||gain<.012||document.hidden||(!lengths[name]&&!live.has(name)))return
 const t=context.currentTime+delay
 if(name==='order'||name==='select'){
  if(t<spoken)return
  spoken=t+3.6
  if(name==='order'&&live.has('reply')&&live.has('orders'))name=['order','reply','orders'][Math.floor(Math.random()*3)]
 }
 if(t-(last.get(name)??-2)<(name==='bolt'?.33:name==='clash'?.14:name==='burst'?.41:.042))return
 last.set(name,t)
 let buffer=cache.get(name)
 if(!buffer){
  const data=sample(name)
  buffer=context.createBuffer(1,data.length,24000);buffer.getChannelData(0).set(data);cache.set(name,buffer)
 }
 const node=context.createBufferSource(),level=context.createGain()
 node.buffer=buffer;node.playbackRate.value=live.has(name)?1:.955+.09*Math.random()
 node.connect(level);level.gain.value=gain
 if(context.createStereoPanner){
  let p=context.createStereoPanner()
  p.pan.value=Math.max(-.96,Math.min(.96,pan));level.connect(p);p.connect(bus)
 }else level.connect(bus)
 if(hall&&spells.has(name))level.connect(hall)
 node.start(t)
}
// Footfalls: four takes on the ground, four in water (see scripts/audio/steps.py),
// never the same one twice running. The short synthesized step only stands in until they load.
let stepped=-1,stepAt=-1
export function footstep(wet,gain){
 if(!context||context.currentTime-stepAt<.2)return
 stepAt=context.currentTime
 if(!live.has('steps')){sound(wet?'splash':'step',gain*.5);return}
 stepped=(stepped+1+Math.floor(Math.random()*3))%4
 play(cache.get('steps'),gain*(.85+.3*Math.random()),0,0,[(stepped+(wet?4:0))*.75+.05,.62])
}
export function cue(f,listener,yaw,role=-1){
 const x=f.a-listener.x,y=f.b-listener.y,r=Math.hypot(x,y)
 const near=f.from===listener.id||f.to===listener.id
 const name=f.line?'bolt':f.thorns?'thunder':f.type?['',['gale','bolt','thunder','gale','flare','pulse'][role]||'thunder',role===5?'mend':role===3||role===1?'gale':'ward',role===5?'mend':role===4?'drums':'burst'][f.type]:(Math.hypot(f.x-f.a,f.y-f.b)<86?'clash':'bolt')
 const volume=near?.88:Math.max(0,1-r/(f.type?520:375))*(f.type?.64:.4)
 return [name,volume,(x*Math.cos(yaw)+y*Math.sin(yaw))/245]
}
// Short crossfaded noise beds, generated once. Both use identical phase at loop boundaries.
export function windLayer(water,rate=24000){
 const n=rate*6,overlap=rate>>1,buf=new Float32Array(n+overlap)
 let seed=water?29:187,low=0,high=0
 for(let i=0;i<buf.length;i++){
  const r=(seed=Math.imul(seed,1664525)+1013904223|0)/2147483648
  low+=(r-low)*(water?.018:.006)
  high+=(r-high)*(water?.26:.042)
  const t=tau*i/n
  buf[i]=(high-low)*(water?.77:1.93)*(.75+.2*Math.sin(t*2)+.12*Math.sin(t*(water?9:3)))
 }
 for(let i=0;i<overlap;i++)buf[i]=buf[n+i]+(buf[i]-buf[n+i])*i/overlap
 return buf.slice(0,n)
}
let layers=[],nextMix=0
export function silenceField(){
 for(const {node,level} of layers){
  level.gain.setTargetAtTime(0,context.currentTime,.028)
  node.stop(context.currentTime+.18)
 }
 layers=[];nextMix=0
}
export function fieldAudio(water){
 if(!context||context.state!=='running'||!enabled||document.hidden||context.currentTime<nextMix)return
 nextMix=context.currentTime+.12
 if(!layers.length)for(const wet of [false,true]){
  const key=wet?'stream':'canopy'
  if(!cache.has(key)){
   const samples=windLayer(wet),buffer=context.createBuffer(1,samples.length,24000)
   buffer.getChannelData(0).set(samples);cache.set(key,buffer)
  }
  const node=context.createBufferSource(),level=context.createGain()
  node.buffer=cache.get(key);node.loop=true;node.connect(level);level.gain.value=0
  level.connect(bus);node.start();layers.push({node,level})
 }
 layers[0].level.gain.setTargetAtTime(.089-water*.033,context.currentTime,.3)
 layers[1].level.gain.setTargetAtTime(.18*water,context.currentTime,.18)
}
