// Background music: the main screen theme in every menu and the lobby, the map's own list in a match.
// One on/off choice for both. Browsers stay silent until the first tap or key; it starts then.
const scenes={menu:['/theme.mp3'],field:[1,2,3,4].map(n=>'/battle-'+n+'.mp3')}
const players={}
let scene='menu',wanted=true,muted=false,begun=false,holds=0
const watchers=new Set()
const tell=()=>watchers.forEach(f=>f())
const gestures=['pointerup','touchend','click','keydown']
export const watchMusic=f=>{watchers.add(f);return ()=>watchers.delete(f)}
// What the button shows: the choice, not whether the browser already lets it be heard.
export const musicOn=()=>wanted
export const musicNow=()=>{const p=players[scene];return p&&!p.track.paused?p.track.getAttribute('src'):null}
function player(name){
 if(players[name])return players[name]
 const list=scenes[name],p=players[name]={track:new Audio(),at:0,fading:null}
 p.track.src=list[0];p.track.loop=list.length===1;p.track.preload='auto'
 const next=()=>{p.at=(p.at+1)%list.length;p.track.src=list[p.at];sync()}
 if(list.length>1){
  p.track.addEventListener('ended',next)
  // A missing piece is passed over; once round the list without any, give up.
  p.track.addEventListener('error',()=>{p.bad=(p.bad||0)+1;if(p.bad<list.length)next()})
  p.track.addEventListener('playing',()=>{p.bad=0})
 }
 return p
}
function ramp(p,to,done){
 clearInterval(p.fading)
 p.fading=setInterval(()=>{
  const d=to-p.track.volume
  if(Math.abs(d)<.06){clearInterval(p.fading);p.track.volume=to;done?.()}
  else p.track.volume+=Math.sign(d)*.05
 },30)
}
const due=name=>begun&&wanted&&name===scene&&!document.hidden&&!(name==='field'&&muted)
function sync(){
 if(!begun)return
 for(const name in scenes){
  const p=due(name)?player(name):players[name]
  if(!p)continue
  if(due(name)){
   if(p.track.paused)p.track.volume=0
   p.track.play().then(()=>{
    // The screen may have changed while the file was still loading.
    if(!due(name)){p.track.pause();return}
    for(const g of gestures)window.removeEventListener(g,nudge,true)
    ramp(p,1)
   }).catch(()=>{})
  }else if(!p.track.paused){
   if(document.hidden||!wanted){clearInterval(p.fading);p.track.pause()}
   else ramp(p,0,()=>{if(!due(name))p.track.pause()})
  }
 }
}
// The music button decides for itself; any other first touch starts the music.
function nudge(e){if(!e.target?.closest?.('[data-music]'))sync()}
export function startMusic(){
 if(begun||typeof window==='undefined')return
 begun=true
 try{wanted=localStorage.getItem('music')!=='off'}catch{}
 for(const g of gestures)window.addEventListener(g,nudge,true)
 document.addEventListener('visibilitychange',sync)
 sync();tell()
}
export function toggleMusic(){
 startMusic()
 // Pressed before anything was heard: that press is the permission, so play.
 const p=players[scene]
 wanted=!(wanted&&p&&!p.track.paused)
 try{localStorage.setItem('music',wanted?'on':'off')}catch{}
 sync();tell()
}
// While a battlefield is on screen its own music plays; returns the release.
export function battleMusic(){
 holds++;scene='field';sync()
 return ()=>{if(!--holds){scene='menu';sync()}}
}
// The battlefield's sound button silences its music as well.
export function muteBattle(on){muted=on;sync()}
