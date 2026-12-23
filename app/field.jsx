'use client'
import {useEffect,useRef,useState} from 'react'
import {Aperture,Map,Focus,Plus,Minus,PersonStanding,MountainSnow,Gamepad2,Keyboard,Swords} from 'lucide-react'
import {stickVector} from '../lib/device'

export function BattleControls({engine,blocked,attack,alive,touch=false}){
 const stickPointer=useRef(null),knob=useRef(),ring=useRef()
 function drag(e){
  if(blocked||stickPointer.current!==e.pointerId)return
  const rect=ring.current.getBoundingClientRect(),r=rect.width/2
  const [x,y]=stickVector(e.clientX-rect.left-r,e.clientY-rect.top-r,r*.68)
  knob.current.style.transform='translate('+x*r*.68+'px,'+y*r*.68+'px)'
  engine.steer(x,-y)
 }
 function release(e){
  if(stickPointer.current===null||e?.pointerId!=null&&e.pointerId!==stickPointer.current)return
  stickPointer.current=null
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
 </div>
}
export default function Field({attack,alive,onLoad,waiting,paused,info,send,blocked,dismiss,failed,touch,toggleTouch,preview,target,aimAt,cancelTarget,observe,training}){
 const canvas=useRef(null),mini=useRef(null),hud=useRef(null),state=useRef(null)
 const [engine,ready]=useState(null),[view,mode]=useState(1),[hint,show]=useState(true)
 const [perf,measure]=useState(null),[details,inspect]=useState(false)
 const [tools,showTools]=useState(false),[loaded,progress]=useState(0)
 useEffect(()=>{onLoad(engine?9:loaded)},[engine,loaded,onLoad])
 const tactical=view===2
 state.current={waiting,paused,measure,progress,training,info,send,blocked,dismiss,failed,mode,touch,preview,target,aimAt,cancelTarget}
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
  const t=setTimeout(()=>show(false),9000)
  return()=>clearTimeout(t)
 },[engine])
 return <div className={view===1?"viewport angled":"viewport"}>
  <canvas ref={canvas} className="world" aria-label="3D 戰場"/>
  <canvas ref={hud} className="labels" aria-hidden/>
  {perf&&!tools&&!paused&&!waiting&&<button type="button" className="frameMeter" aria-label="幀率資訊" aria-expanded={details} onClick={()=>inspect(!details)}>
   {perf.fps} FPS
   {details&&<small>{perf.backend} · {perf.width} × {perf.height}<br/>每幀處理　{perf.draw} ms<br/>P95　{perf.p95} ms<br/>{perf.seconds} 秒平均　{perf.average} FPS
    {info.link&&<><br/>往返延遲　{Math.round(info.link.timing.rtt*1000)} ms<br/>伺服器處理　{info.link.timing.server} ms<br/>位置更新　{Math.round(info.link.timing.interval*1000)} ms</>}
   </small>}
  </button>}
  <div className={'cameraTools'+(tools?' expanded':'')}>
   <button title="鏡頭選單" aria-label="鏡頭選單" aria-expanded={tools} onClick={()=>showTools(!tools)}><Aperture/></button>
   <button onClick={()=>engine?.high()} aria-label={view===1?'近身跟隨':'斜俯視角'} title="切換跟隨高度 C">{view===1?<PersonStanding/>:<MountainSnow/>}<span>{view===1?'近身跟隨':'斜俯視角'}</span></button>
   <button onClick={()=>engine?.toggle()} aria-label={tactical?'跟隨武將':'全圖俯視'} title="切換視角 V">{tactical?<PersonStanding/>:<Map/>}<span>{tactical?'跟隨武將':'全圖俯視'}</span></button>
   <button onClick={()=>engine?.recenter()} title="重設鏡頭 F" aria-label="重設鏡頭"><Focus/></button>
   <button className="zoomBtn" onClick={()=>engine?.zoom(.8)} title="拉近" aria-label="拉近"><Plus/></button>
   <button className="zoomBtn" onClick={()=>engine?.zoom(1.25)} title="拉遠" aria-label="拉遠"><Minus/></button>
   <button onClick={toggleTouch} title={touch?'切換鍵鼠操作':'切換觸控操作'} aria-label={touch?'切換鍵鼠操作':'切換觸控操作'}>{touch?<Keyboard/>:<Gamepad2/>}</button>
  </div>
  <canvas ref={mini} className="minimap" width="336" height="210" title="點小地圖前往該處"/>
  <BattleControls engine={engine} touch={touch} blocked={blocked} attack={attack} alive={alive}/>
  {engine&&hint&&!training&&<button className="moveHint" onClick={()=>show(false)}>{touch?'左側移動　右側攻擊　上方滑動轉向':'方向鍵移動　·　W E R T 技能　·　拖曳轉向'}</button>}
 </div>
}
