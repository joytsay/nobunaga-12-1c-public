// Menu music: one looping track shared by every menu screen, silent during a match.
let track=null,wanted=true,held=0,fading=null
const watchers=new Set()
const tell=()=>watchers.forEach(f=>f())
const gestures=['pointerup','touchend','click','keydown']
export const watchMusic=f=>{watchers.add(f);return ()=>watchers.delete(f)}
// Whether it is really heard: browsers refuse to play before the first tap or key.
export const musicOn=()=>!!track&&wanted&&!track.paused
function ramp(to,done){
 clearInterval(fading)
 fading=setInterval(()=>{
  const d=to-track.volume
  if(Math.abs(d)<.06){clearInterval(fading);track.volume=to;done?.()}
  else track.volume+=Math.sign(d)*.05
 },30)
}
function sync(){
 if(!track)return
 if(wanted&&!held&&!document.hidden){
  if(track.paused)track.volume=0
  track.play().then(()=>{
   // The match may have begun while the file was still loading.
   if(!wanted||held||document.hidden){track.pause();return}
   for(const g of gestures)window.removeEventListener(g,nudge,true)
   ramp(1)
  }).catch(()=>{})
 }else if(!track.paused){
  if(document.hidden||!wanted){clearInterval(fading);track.pause()}
  else ramp(0,()=>track.pause())
 }
}
// The music button decides for itself; any other first touch starts the music.
function nudge(e){if(!e.target?.closest?.('[data-music]'))sync()}
export function startMusic(){
 if(track||typeof window==='undefined')return
 try{wanted=localStorage.getItem('menuMusic')!=='off'}catch{}
 track=new Audio('/theme.mp3');track.loop=true;track.preload=wanted?'auto':'none'
 track.addEventListener('play',tell);track.addEventListener('pause',tell)
 for(const g of gestures)window.addEventListener(g,nudge,true)
 document.addEventListener('visibilitychange',sync)
 sync()
}
export function toggleMusic(){
 startMusic()
 wanted=!musicOn()
 try{localStorage.setItem('menuMusic',wanted?'on':'off')}catch{}
 sync();tell()
}
// Called while a battlefield is on screen; returns the release.
export function holdMusic(){
 held++;sync()
 return ()=>{held--;sync()}
}
