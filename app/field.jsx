'use client'
import {useEffect,useRef,useState} from 'react'
import {Aperture,Lock,LockOpen,Map,Focus,Plus,Minus,PersonStanding,MountainSnow,Gamepad2,Keyboard,Swords} from 'lucide-react'
import {stickFilter} from '../lib/steering'
import {stickVector} from '../lib/device'

// Set while a press-and-hold tooltip is showing, so that release does not also act.
export const press={fired:false}

// One skill circle: tap casts at the automatic target; drag aims, the ring
// distance sets the reach, and dragging back into the centre cancels.
// A skill with nothing to aim goes off the moment it is pressed.
function WheelSkill({slot,engine,wheel,blocked,angle,outer}){
 const start=useRef(null),[drag,setDrag]=useState(null)
 const max=64
 function move(e){
  if(!start.current||start.current.id!==e.pointerId)return
  const dx=e.clientX-start.current.x,dy=e.clientY-start.current.y,len=Math.hypot(dx,dy)
  const k=Math.min(1,len/max),cancel=len<14
  setDrag({x:dx/(len||1)*k*max,y:dy/(len||1)*k*max,cancel})
  start.current.point=!cancel&&slot.aimed?engine?.wheel(dx,dy,Math.max(.15,k),slot.range):null
  start.current.moved=start.current.moved||len>14;start.current.cancel=cancel
 }
 function end(e,cancelled){
  const s=start.current
  if(!s||s.id!==e.pointerId)return
  start.current=null;setDrag(null);engine?.wheel(null)
  if(cancelled||(press.fired&&!s.moved)){wheel.show(null);return}
  if(s.moved&&s.cancel)wheel.show(null)
  else wheel.cast(slot.i,s.moved?s.point:null)
 }
 return <button type="button" className={'wheelSkill'+(drag?' aiming':'')+(drag?.cancel?' cancel':'')} disabled={blocked||slot.disabled}
  style={{...slot.art,'--a':angle+'deg'}} data-ring={outer?'outer':'inner'} aria-label={slot.key+' '+slot.name} data-tip={slot.tip}
  onPointerDown={e=>{
   if(e.button!==0)return
   e.preventDefault()
   if(!slot.aimed){wheel.cast(slot.i,null);return}
   e.currentTarget.setPointerCapture(e.pointerId)
   start.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,point:null};wheel.show(slot.i)
  }} onPointerMove={move} onPointerUp={e=>end(e,false)} onPointerCancel={e=>end(e,true)} onContextMenu={e=>e.preventDefault()}>
  {slot.cd>0&&<b className="cooldown" style={{'--remain':slot.sweep+'deg'}}>{slot.cd}</b>}
  {drag&&<i className="wheelKnob" style={{transform:'translate('+drag.x+'px,'+drag.y+'px)'}}/>}
 </button>
}
export function BattleControls({engine,blocked,attack,alive,touch=false,wheel=null}){
 const stickPointer=useRef(null),knob=useRef(),ring=useRef()
 const steering=useRef(null)
 // The engine is installed asynchronously. Read the handler of this gesture.
 const input=useRef(engine)
 input.current=engine
 if(!steering.current)steering.current=stickFilter((x,y)=>input.current?.steer(x,-y))
 function drag(e){
  if(blocked||stickPointer.current!==e.pointerId)return
  const rect=ring.current.getBoundingClientRect(),r=rect.width/2
  const [x,y]=stickVector(e.clientX-rect.left-r,e.clientY-rect.top-r,r*.68)
  knob.current.style.transform='translate('+x*r*.68+'px,'+y*r*.68+'px)'
  steering.current.move(x,y)
 }
 function release(e){
  if(stickPointer.current===null||e?.pointerId!=null&&e.pointerId!==stickPointer.current)return
  stickPointer.current=null
  steering.current.cancel()
  if(knob.current)knob.current.style.transform=''
  engine.steer(0,0)
 }
 useEffect(()=>{
  if(blocked)release()
  window.addEventListener('blur',release);window.addEventListener('resize',release)
  return ()=>{window.removeEventListener('blur',release);window.removeEventListener('resize',release);release()}
 },[engine,blocked,touch])
 function strike(){
  if(blocked||!alive)return
  // End the current stick gesture so its next heartbeat or pointerup
  // cannot immediately override the new attack order.
  release()
  engine?.halt()
  attack()
 }
 return <div className={touch?'touchControls':'desktopControls'} onContextMenu={e=>e.preventDefault()}>
  {touch&&engine&&<div className="stickHit" role="group" aria-label="移動搖桿" onPointerDown={e=>{
   if(blocked||stickPointer.current!==null||e.button!==0)return
   e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);stickPointer.current=e.pointerId;drag(e)
  }} onPointerMove={drag} onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release}>
   <div className="stick" ref={ring}><i ref={knob}/></div>
  </div>}
  <button type="button" className="touchAttack" aria-label="攻擊" title="追擊並攻擊最近的敵軍"
   disabled={blocked||!alive} onPointerDown={e=>{
    if(e.button!==0)return
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);strike()
   }} onClick={e=>{if(e.detail===0)strike()}}>
   <Swords aria-hidden="true"/><span>攻擊</span>
  </button>
  {touch&&wheel&&<div className="skillWheel">{wheel.slots.slice(0,4).map((slot,n,all)=><WheelSkill key={slot.i} slot={slot} engine={engine} wheel={wheel} blocked={blocked} angle={[180,225,270,225][n]} outer={n>2}/>)}</div>}
 </div>
}
export default function Field({squad,selectSquad,wheel,attack,alive,onLoad,waiting,paused,info,send,blocked,dismiss,failed,touch,toggleTouch,preview,target,aimAt,cancelTarget,observe,training}){
 const frame=useRef(null),canvas=useRef(null),mini=useRef(null),hud=useRef(null),state=useRef(null)
 const [engine,ready]=useState(null),[view,mode]=useState(1),[locked,lock]=useState(true),[hint,show]=useState(false)
 const [perf,measure]=useState(null),[details,inspect]=useState(false)
 const [tools,showTools]=useState(false),[loaded,progress]=useState(0)
 useEffect(()=>{onLoad(engine?9:loaded)},[engine,loaded,onLoad])
 const tactical=view===2
 // A touch at the very edge would turn into the browser's swipe to the previous
 // page. Claim it, except on buttons, which need their click.
 useEffect(()=>{
  const box=frame.current
  if(!touch||!box)return
  const claim=e=>{
   const x=e.touches[0]?.clientX
   if(e.cancelable&&(x<40||x>innerWidth-40)&&!e.target.closest('button'))e.preventDefault()
  }
  box.addEventListener('touchstart',claim,{passive:false})
  return()=>box.removeEventListener('touchstart',claim)
 },[touch])
 state.current={squad,selectSquad,waiting,paused,measure,progress,training,info,send,blocked,dismiss,failed,mode,touch,preview,target,aimAt,cancelTarget}
 useEffect(()=>{observe.current.camera=['follow','overhead','map'][view]},[view,observe])
 useEffect(()=>{
  const stop=new AbortController()
  import('../lib/field3d').then(({mountField})=>{
   if(!stop.signal.aborted)return mountField(canvas.current,hud.current,mini.current,state,ready,stop.signal)
  }).catch(e=>{if(!stop.signal.aborted){console.error(e);state.current.failed(e.message)}})
  return()=>stop.abort()
 },[])
 useEffect(()=>{
  if(!engine)return
  // The control hint appears once per browser, not every battle.
  try{if(localStorage.getItem('moveHintSeen'))return;localStorage.setItem('moveHintSeen','1')}catch{}
  show(true)
  const t=setTimeout(()=>show(false),9000)
  return()=>clearTimeout(t)
 },[engine])
 return <div ref={frame} className={view===1?"viewport angled":"viewport"}>
  <canvas ref={canvas} className="world" aria-label="3D 戰場"/>
  <canvas ref={hud} className="labels" aria-hidden/>
  {perf&&!tools&&!paused&&!waiting&&<button type="button" className="frameMeter" aria-label="幀率資訊" aria-expanded={details} onClick={()=>inspect(!details)}>
   {perf.fps} FPS
   {details&&<small>{perf.backend} · {perf.width} × {perf.height}<br/>每幀處理　{perf.draw} ms<br/>P95　{perf.p95} ms<br/>{perf.seconds} 秒平均　{perf.average} FPS
    {info.link&&<><br/>移動預測　{perf.pilot?'Cheetah 60 Hz':'內建'}<br/>往返延遲　{Math.round(info.link.timing.rtt*1000)} ms<br/>伺服器處理　{info.link.timing.server} ms<br/>位置更新　{Math.round(info.link.timing.interval*1000)} ms</>}
   </small>}
  </button>}
  <div className={'cameraTools'+(tools?' expanded':'')}>
   <button title="鏡頭選單" aria-label="鏡頭選單" aria-expanded={tools} onClick={()=>showTools(!tools)}><Aperture/></button>
   <button onClick={()=>engine?.high()} aria-label={view===1?'近身跟隨':'斜俯視角'} title="切換跟隨高度 C">{view===1?<PersonStanding/>:<MountainSnow/>}<span>{view===1?'近身跟隨':'斜俯視角'}</span></button>
   <button onClick={()=>engine?.toggle()} aria-label={tactical?'跟隨武將':'全圖俯視'} title="切換視角 V">{tactical?<PersonStanding/>:<Map/>}<span>{tactical?'跟隨武將':'全圖俯視'}</span></button>
   <button onClick={()=>{engine?.lock(!locked);lock(!locked)}} aria-pressed={locked} aria-label={locked?'解除鎖定視角':'鎖定視角'} title={locked?'視角已鎖定，按下可拖曳轉動':'鎖定視角'}>{locked?<Lock/>:<LockOpen/>}<span>{locked?'視角已鎖':'自由視角'}</span></button>
   <button onClick={()=>engine?.recenter()} title="重設鏡頭 F" aria-label="重設鏡頭"><Focus/></button>
   <button className="zoomBtn" onClick={()=>engine?.zoom(.8)} title="拉近" aria-label="拉近"><Plus/></button>
   <button className="zoomBtn" onClick={()=>engine?.zoom(1.25)} title="拉遠" aria-label="拉遠"><Minus/></button>
   <button onClick={toggleTouch} title={touch?'切換鍵鼠操作':'切換觸控操作'} aria-label={touch?'切換鍵鼠操作':'切換觸控操作'}>{touch?<Keyboard/>:<Gamepad2/>}</button>
  </div>
  <canvas ref={mini} className="minimap" width="336" height="336" title="點小地圖前往該處"/>
  <BattleControls engine={engine} touch={touch} blocked={blocked} attack={attack} alive={alive} wheel={wheel}/>
  {engine&&hint&&!training&&<button className="moveHint" onClick={()=>show(false)}>{touch?'左側移動　右側攻擊　雙指縮放':'方向鍵移動　·　W E R T 技能　·　滾輪縮放'}</button>}
 </div>
}
