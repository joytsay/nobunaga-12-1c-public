'use client'
import {useState,useEffect,useRef} from 'react'
import {techniques} from '../lib/techniques'
import {heroes,portrait,items,teams,skillLevel,itemCD,emblem,stackLimit,bonusStats,skillsOpen} from '../lib/heroes'
import {lanes,shield} from '../lib/arena'
import {gameVersion} from '../lib/version'
import {Volume2,VolumeX,Footprints,ShoppingBag,Shield,Coins,BookOpen,X,Swords,Flame,Wind,Zap,Sun,Moon,Users,Flag,Plus,Pause,Play,RotateCcw,ChevronsRight,Check} from 'lucide-react'
import {enableAudio,sound,prepareAudio} from '../lib/sound'
import {dusk} from '../lib/daylight'
import Field,{BattleControls} from './field'
import {mobileBrowser} from '../lib/device'

function point(u){return {left:u.x/16+'%',top:u.y/10+'%'}}
function clock(t){return String(Math.floor(t/600)).padStart(2,'0')+':'+String(Math.floor(t/10)%60).padStart(2,'0')}

const colors=['#ff4a39','#658aff','#43e6be','#ce81ff','#f8e338','#ffa05a','#85d754','#e484af','#ccc','#95cffa']
const sideColors=['#ff9981','#8fd6ff'],unitNames={foot:'足輕',tower:'箭塔',base:'本陣'}

// War3-style kill notice: "killer 擊敗 victim", then the victim's rest time.
function KillFeed({g,info}){
 const name=id=>{const u=g.units.find(a=>a.id===id);return u?.kind==='hero'?info.players.find(p=>p.id===u.owner)?.name||heroes[u.hero].name:null}
 const who=(id,kind,t)=>kind==='hero'&&name(id)?<b style={{color:colors[id]||sideColors[t]}}>{name(id)}</b>:<b style={{color:sideColors[t]}}>{teams[t]}{unitNames[kind]||''}</b>
 const live=(g.feed||[]).filter(f=>g.tick-f.at>=0&&g.tick-f.at<70).slice(-3)
 if(!live.length)return null
 return <div className="killFeed" aria-live="polite">{live.map(f=>{
  const victim=g.units.find(a=>a.id===f.v),vt=victim?.t??1-f.kt
  return <p key={f.at+'-'+f.v} style={{opacity:Math.min(1,(70-(g.tick-f.at))/12)}}>
   <span>{who(f.k,f.kind,f.kt)} 擊敗 {who(f.v,'hero',vt)}</span>
   <span>{who(f.v,'hero',vt)} 靜養{Math.ceil(f.rest/10)}秒</span>
  </p>})}</div>
}

function Muster({info,loaded}){
 return <section className="muster" role="status">
  <span className="versionTag musterVersion">v{gameVersion}</span>
  <div className="bannerArt"><h2>信長之野望　12.1c</h2><img alt="信長之野望" src="/load-cover.webp"/></div>
  <div className="musterTeams">{teams.map((n,t)=><div key={t}>
   <h4><img className="emblem" src={emblem(t)} alt=""/>{n}</h4>
   {info.game.units.filter(u=>u.kind==='hero'&&u.t===t).map(u=>
   <div key={u.id} className={'seat'+(info.me===u.owner?' chief':'')}><b style={{color:colors[u.id]}}>{info.players.find(p=>p.id===u.owner)?.name||'電腦 '+(u.id%5+1)}</b><small>{heroes[u.hero].name}</small></div>)}
  </div>)}</div>
  <div className="bronze"><i style={{width:Math.max(0,loaded/9*100)+'%'}}/><span>載入</span></div>
 </section>
}
function art(col,row){return {backgroundPosition:(col*100/3)+'% '+(row*50)+'%'}}
// New gear has no sprite in loot.webp; draw a lacquered seal instead.
const gearTint=['','','','','150,180,210','140,110,230','230,230,240','200,150,90','220,60,60']
function itemIcon(i){
 if(i<4)return {className:'pocket hasItem',style:art(i,0)}
 return {className:'sigil gearSeal',style:{background:'radial-gradient(ellipse at 48% 60%,rgba('+gearTint[i]+',.55),#08090b 81%)',color:'rgb('+gearTint[i]+')'},children:<span className="seal" aria-hidden="true">{items[i][0].slice(-2)}</span>}
}
// Missing Warcraft base-game icons are represented by a short skill seal.
function skillArt(s){
 if(s.art)return {backgroundImage:'url(/btn-'+s.art+'.png)',backgroundSize:'cover'}
 const rgb=techniques[s.id]?.rgb||'223,192,112'
 return {background:'radial-gradient(ellipse at 48% 60%,rgba('+rgb+',.5),#08090b 81%)',color:'rgb('+rgb+')'}
}
function seal(s){
 return !s.art&&<span className="seal" aria-hidden="true">{s.name.split(/[‧． -]/).at(-1).slice(0,2)}</span>
}
export default function Battle({info,send,back,guide,overlay,drill,observe}){
 const [loaded,load]=useState(0),[intro,introduce]=useState(true),[upgrading,train]=useState(false)
 const [audible,listen]=useState(true)
 function audioToggle(){
  const on=!audible
  enableAudio(on);listen(on)
  try{localStorage.setItem('battleAudio',on?'on':'off')}catch{}
  if(on)sound('ready')
 }
 useEffect(()=>{
  try{listen(localStorage.getItem('battleAudio')!=='off')}catch{}
  window.addEventListener('pointerdown',prepareAudio,{passive:true})
  return ()=>window.removeEventListener('pointerdown',prepareAudio)
 },[])
 const [touch,setTouch]=useState(false)
 useEffect(()=>{
  let explicit=sessionStorage.getItem('controlMode')
  setTouch(explicit?explicit==='touch':mobileBrowser(navigator,matchMedia('(pointer:coarse)').matches))
 },[])
 function toggleTouch(){sessionStorage.setItem('controlMode',!touch?'touch':'keys');setTouch(!touch)}
 const [err,fail]=useState(''),[shop,set]=useState(false),[score,stats]=useState(false)
 const g=info.game,you=g.units.find(u=>u.owner===info.me),h=heroes[you.hero]
 const waiting=!err&&(intro||loaded<9)
 const [preview,aim]=useState(null),[target,targetSkill]=useState(null)
 const held=useRef(false),delay=useRef()
 // Keep the range ring up briefly after a cast so a tap or hotkey still shows it.
 const [echo,setEcho]=useState(null),echoTimer=useRef()
 function flash(i){setEcho(i);clearTimeout(echoTimer.current);echoTimer.current=setTimeout(()=>setEcho(null),900)}
 useEffect(()=>()=>clearTimeout(echoTimer.current),[])
 const clearHold=()=>clearTimeout(delay.current)
 useEffect(()=>clearHold,[])
 function holdSkill(i){
  held.current=false;clearHold();aim(i)
  if(['AUcs','AOsh','AHbz','AEbl','AUin','ANrf','ANrc','ANsy','ANsi'].includes(h.skills[i].base))
   delay.current=setTimeout(()=>{held.current=true;targetSkill(i);sound('select',.55)},320)
 }
 // target -1 is the Warcraft III attack command (A, then left click).
 function aimAt(x,y,id){
  if(target==null)return
  if(target<0)send('move',{x,y,target:Number.isSafeInteger(id)?id:null})
  else{send('cast',Number.isSafeInteger(id)?{i:target,x,y,target:id}:{i:target,x,y});flash(target)}
  targetSkill(null);aim(null)
 }
 const cancelTarget=()=>{targetSkill(null);aim(null)}
 // Skills with a cast range wait for a left click in keyboard-and-mouse mode.
 const self=useRef();self.current=you
 const aimed=i=>{const s=skillLevel(self.current,i);return !s.passive&&s.rng>0}

 const paused=!!drill?.paused
 observe.current.controls=touch?'touch':'keyboard'
 if(err)observe.current.camera='flat'
 useEffect(()=>{const timer=setTimeout(()=>introduce(false),2900);return()=>clearTimeout(timer)},[])
 useEffect(()=>{if(!waiting){drill?.ready(true);sound('muster',.84)}},[waiting])
 const lastKill=g.feed?.at(-1),heard=useRef(lastKill?.at)
 useEffect(()=>{if(lastKill&&lastKill.at!==heard.current){heard.current=lastKill.at;if(g.tick-lastKill.at<20){const u=g.units.find(a=>a.id===lastKill.v);sound('slain',u&&u.t===you.t?.62:.8)}}},[lastKill?.at])
 function attack(){
  if(!you.hp||g.winSide||paused)return
  clearHold();targetSkill(null);aim(null)
  const gap=u=>Math.hypot(you.x-u.x,you.y-u.y)
  const enemy=g.units.filter(u=>u.hp&&u.t!==you.t&&!(u.kind==='base'&&shield(g,u.t))).sort((a,b)=>gap(a)-gap(b))[0]
  if(enemy)send('move',{x:enemy.x,y:enemy.y,target:enemy.id})
  sound('select',.88)
 }
 const commands=useRef(); commands.current=send
 useEffect(()=>{
  function key(e){
   if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||overlay||g.winSide||waiting)return
   const k=e.key.toLowerCase()
   if(k==='p'&&drill){drill.pause();return}
   if(paused)return
   if(k==='escape'){targetSkill(null);set(false);stats(false);train(false)}
   if(k==='b'){train(false);set(v=>!v)}
   if(k==='o'){set(false);train(v=>!v)}
   if(shop||score||upgrading)return
   if(k==='s'&&err)commands.current('hold')
   const item={Digit1:0,Digit2:1,Digit3:2,Numpad7:0,Numpad8:1,Numpad4:2}[e.code]??('123'.includes(k)&&!e.code?Number(k)-1:null)
   if(item!=null)commands.current('use',{i:item})
   if(!touch&&k==='a'){e.preventDefault();clearHold();aim(null);targetSkill(-1);return}
   const slot=h.slots.find(({key})=>e.code==='Key'+key||(!e.code&&k===key.toLowerCase()))
   if(slot&&!slot.skill.passive){
    e.preventDefault()
    clearHold();aim(null)
    if(!touch&&aimed(slot.i)){targetSkill(slot.i);return}
    targetSkill(null)
    commands.current('cast',{i:slot.i});flash(slot.i)
   }
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[overlay,g.winSide,waiting,err,paused,shop,score,upgrading,!!drill,h,touch])
 function click(e){
  e.preventDefault()
  if(paused)return
  if(shop||score||upgrading){set(false);stats(false);train(false);return}
  let box=e.currentTarget.getBoundingClientRect()
  let x=(e.clientX-box.left)/box.width*1600,y=(e.clientY-box.top)/box.height*1000
  let id=e.target.closest('[data-id]')?.dataset.id
  if(target!=null){aimAt(x,y);return}
  send('move',{x,y,target:id?+id:null})
 }
 // 傳說對決-style skill circles around the touch attack button: drag to aim, release to cast.
 const wheel=touch&&you.hp>0?{
  slots:h.slots.filter(({skill})=>!skill.passive).map(({key,i})=>{
   const s=skillLevel(you,i),cd=Math.ceil((you.cd[i]-g.tick)/10),locked=you.level<s.level||!you.ranks[i]
   return {i,key,name:s.name,art:skillArt(s),seal:seal(s),cd,sweep:(you.cd[i]-g.tick)/Math.max(1,s.ticks)*360,
    disabled:paused||locked||cd>0||you.mana<s.cost,aimed:s.rng>0,range:Math.max(you.range,Math.min(500,s.rng/3))}
  }),
  show:i=>aim(i),
  cast:(i,p)=>{aim(null);send('cast',p?{i,x:Math.round(p.x),y:Math.round(p.y)}:{i});flash(i);sound('select',.5)}
 }:null
 return <div className={'battle'+(touch&&!err?' mobilePlay':'')}>
 {target!=null&&<button className="targetHint" onClick={cancelTarget}>{target<0?'攻擊':h.skills[target].name} · {touch?'點選地面施放　× 取消':'左鍵選目標 · 右鍵取消'}</button>}
 {waiting&&<Muster info={info} loaded={loaded}/>}
 <header><button aria-label={drill?'離開單機試玩':'大廳'} onClick={back}><Users/>{drill?'離開':'大廳'}</button><span className="blue"><img className="emblem" src={emblem(0)} alt=""/>織田軍 {g.score[0]}</span><button className="clock" title="查看戰績" onClick={()=>stats(!score)}><img src={dusk(g.tick)>.5?'/moon.webp':'/sun.webp'} alt=""/>{clock(g.tick)}</button><span className="red">{g.score[1]} 聯合軍<img className="emblem" src={emblem(1)} alt=""/></span><button className="speaker" aria-label={audible?'關閉戰場音效':'開啟戰場音效'} title={audible?'關閉戰場音效':'開啟戰場音效'} onClick={audioToggle}>{audible?<Volume2/>:<VolumeX/>}</button><button onClick={guide} aria-label="遊戲指南"><BookOpen/><span>指南</span></button></header>
 <div className="ground">{!err?<Field attack={attack} alive={you.hp>0} onLoad={load} paused={paused} waiting={waiting} training={!!drill} observe={observe} preview={target??preview??echo} target={target} aimAt={aimAt} cancelTarget={cancelTarget} touch={touch} wheel={wheel} toggleTouch={toggleTouch} info={info} send={send} blocked={!!(waiting||paused||shop||score||upgrading||overlay||g.winSide)} dismiss={()=>{set(false);stats(false);train(false)}} failed={msg=>fail(msg||'context')}/>:<><button className="retry3d" onClick={()=>fail('')}>{err==='no-webgl'?'瀏覽器未啟用 WebGL 2':'3D 載入中斷'} · 重試 3D</button><div className="map" onClick={click} onContextMenu={click}>
 <svg className="paths" viewBox="0 0 1600 1000" preserveAspectRatio="none">
 {lanes.map((l,i)=><g key={i}><polyline points={l.map(p=>p.x+','+p.y).join(' ')} stroke="#50443645" strokeWidth="62" strokeLinejoin="round" fill="none"/><polyline points={l.map(p=>p.x+','+p.y).join(' ')} stroke="#dfc49f65" strokeWidth="52" strokeLinejoin="round" fill="none"/></g>)}
 {you.hp>0&&<circle cx={you.x} cy={you.y} r={you.range} stroke="#e7faffb0" fill="#bde7ff0f" strokeDasharray="9 9" strokeWidth="2"/>}
 {g.effects.filter(e=>!e.motion||e.damage).map((e,i)=><g key={i} stroke={e.type===2?'#5dffbc':e.type?'#ffde77':e.t?'#ff5321':'#8eeaff'} strokeWidth={e.type?7:3} opacity={Math.min(1,(e.end-g.tick)/3)}><line x1={e.x} y1={e.y} x2={e.a} y2={e.b}/><circle cx={e.a} cy={e.b} r={e.type===3?167:e.type===2?78:e.type?36:10} fill={e.type===2?'#63f1b856':'#fff6a849'}/></g>)}
 </svg>
 {you.dest&&<div className="destination" style={point(you.dest)}/>}
 {g.units.filter(a=>a.hp>0).map(u=>{
 let hero=u.kind==='hero',mine=u===you,locked=u.kind==='base'&&shield(g,u.t),name=hero?(info.players.find(a=>a.id===u.owner)?.name||heroes[u.hero].name):''
 return <div key={u.id} data-id={u.id} className={'piece '+u.kind+' side'+u.t+(mine?' mine':'')+(u.id===you.focus?' focus':'')+(u.guard>g.tick?' protection':'')} style={point(u)}>
 {hero&&<span className="tag">{u.stun>g.tick?'暈眩':name}</span>}
 {locked&&<Shield className="lock"/>}
 <div className="hp"><div style={{width:u.hp/u.max*100+'%'}}/></div>
 <div className="art" style={hero?portrait(heroes[u.hero].face):{backgroundImage:'url(/sprites.webp)',backgroundSize:'300% 200%',backgroundPosition:({tower:50,base:0,foot:100}[u.kind])+'% '+u.t*100+'%'}}/>
 </div>})}
 </div>
 <BattleControls attack={attack} alive={you.hp>0} blocked={!!(paused||shop||score||upgrading||overlay||g.winSide)}/>
 </>}
 {drill&&!g.winSide&&!overlay&&!score&&!shop&&<aside aria-label="單機試玩控制" className="trainingBar">
  <div className="drillRow"><button className="faceBtn" title="查看戰況" aria-label="查看戰況" onClick={()=>stats(true)}/>
  <button aria-label={paused?'繼續試玩':'暫停試玩'} title="暫停或繼續 P" onClick={drill.pause}>{paused?<Play/>:<Pause/>}</button>
  <button aria-label="切換試玩速度" onClick={drill.faster}><ChevronsRight/>{drill.rate}×</button>
  <button aria-label="重新試玩" title="重新試玩" onClick={drill.reset}><RotateCcw/></button></div>
 </aside>}
 {paused&&!g.winSide&&!overlay&&!shop&&!score&&<button className="resumeDrill" onClick={drill.pause}><Play/>繼續試玩</button>}
 {!g.winSide&&!waiting&&<KillFeed g={g} info={info}/>}
 {!g.winSide&&you.hp<=0&&<div className="respawn">重生倒數　{Math.ceil((you.revive-g.tick)/10)} 秒</div>}
 </div>
 <footer className="warTable">
 <button disabled={paused} aria-label="軍備商店" className="funds" onClick={()=>{train(false);set(!shop)}}><img src="/coin.webp" alt=""/>{you.coins}<small>商店</small></button>
 <div className="general">
  <button aria-label={h.name+"戰績"} onClick={()=>{sound('select',.8);stats(true)}}><picture><source media="(prefers-reduced-motion:reduce)" srcSet={'/btn-'+h.art+'.png'}/><img src={you.hero?'/btn-'+h.art+'.png':'/portrait.webp'} alt={h.name}/></picture></button>
  <b className="heroName">{h.name}</b>
  <strong className="hpText">{you.hp} / {you.max}</strong>
  <strong className="mpText">{you.mana} / {you.capacity}</strong>
  <div className="rank"><i style={{width:100*you.xp/you.need+'%'}}/>等級 {you.level}</div>
  <span className="ability"><img src="/power.webp" alt="攻擊"/>{you.atk-9+(you.boost>g.tick?you.bonus||0:0)} - {you.atk+9+(you.boost>g.tick?you.bonus||0:0)}</span>
 </div>
 <span className="bagLabel" aria-hidden="true">物品</span>
 <div className="orderGrid">
  <button className="sigil" aria-label="返回主城" title="返回主城" style={art(0,0)} disabled={paused} onClick={()=>{send('move',lanes[1][you.t*4]);sound('order',.8)}}/>
  <button className="sigil" aria-label="停止移動" title="停止移動" style={art(1,0)} disabled={paused} onClick={()=>send('hold')}/>
  <button className="sigil" aria-label="追擊敵軍" title="追擊最近的敵軍" style={art(2,0)} disabled={paused} onClick={attack}/>
  <button className={you.bag[3]?'pocket hasItem':'sigil'} aria-label={you.bag[3]?'巨斧已裝備，開啟軍備商店':'購買裝備'} title={you.bag[3]?'巨斧已裝備 · 軍備商店':'軍備商店'} style={art(3,0)} disabled={paused} onClick={()=>{train(false);set(!shop)}}/>
  {items.slice(0,3).map(([name,,desc],i)=>{
   const qty=you.bag[i],cd=you.itemReady[i]-g.tick
   return <button key={i} title={name+'　'+desc} aria-label={qty?name+' × '+qty:'購買'+name}
    className={'pocket'+(qty?' hasItem':'')} style={qty?art(i,0):undefined} disabled={paused||(qty>0&&cd>0)}
    onClick={()=>{train(false);if(qty){set(false);send('use',{i})}else set(true)}}>
    {qty>0&&<b>{qty}</b>}
    {qty>0&&cd>0&&<b className="cooldown" style={{'--remain':cd/itemCD[i]*360+'deg'}}>{Math.ceil(cd/10)}</b>}
   </button>
  })}
  <button className={'sigil trainSkill'+(you.points?' canTrain':'')} aria-label="技能升級" title="技能升級" disabled={paused} style={art(3,1)} onClick={()=>{set(false);train(!upgrading)}}>{you.points>0&&<b>{you.points}</b>}</button>
  {h.slots.map(({key,i})=>{
   const s=skillLevel(you,i),cd=Math.ceil((you.cd[i]-g.tick)/10),locked=you.level<s.level
   const status=locked?'Lv'+s.level:s.passive?'被動':''
   const label=key+' '+s.name+(s.passive?'（被動）':'')+(locked?'，等級 '+s.level+' 解鎖':'')
   return <button className={'sigil glyph'+(s.passive?' passive':'')+(locked?' locked':'')}
    key={s.id} style={skillArt(s)} aria-label={label} aria-keyshortcuts={s.passive?undefined:key}
    title={label+'　'+you.ranks[i]+' 級　'+s.tip+(s.passive?'':'　法力 '+s.cost)}
    disabled={s.passive||paused||locked||cd>0||!you.hp||you.mana<s.cost}
    onPointerEnter={e=>{if(!s.passive&&e.pointerType==='mouse')aim(i)}} onPointerLeave={()=>aim(null)}
    onPointerDown={()=>{if(!s.passive)holdSkill(i)}} onPointerUp={()=>{clearHold();aim(null)}}
    onPointerCancel={()=>{clearHold();aim(null)}} onContextMenu={e=>e.preventDefault()}
    onClick={()=>{if(!held.current&&!s.passive){if(!touch&&aimed(i))targetSkill(i);else{targetSkill(null);send('cast',{i});flash(i)}}held.current=false}}>
    {seal(s)}
    {cd>0&&<b className="cooldown" style={{'--remain':(you.cd[i]-g.tick)/Math.max(1,s.ticks)*360+'deg'}}>{cd}</b>}
    <span className="skillKey">{key}</span>
    {status&&<span className="skillState">{status}</span>}
   </button>
  })}
 </div>
 </footer>
 {upgrading&&!g.winSide&&<aside className="frame store skillsBook">
 <div className="head"><h3>{h.name}　等級 {you.level}</h3><button aria-label="關閉技能" onClick={()=>train(false)}><X/></button></div>
 <p>經驗 {you.xp} / {you.need}　可用點數 {you.points}</p>
 {h.slots.map(({key,i})=>{
  const s=skillLevel(you,i),lvl=you.ranks[i],required=s.level,full=lvl>=h.skills[i].cost.length
  const detail=s.tip
  return <button key={i} className="item" disabled={paused||!you.points||full||you.level<required} onClick={()=>{send('learn',{i});train(false)}}><i className="sigil" style={skillArt(s)}>{seal(s)}</i><span>{key}　{s.name}　等級 {lvl}<small>{detail}</small></span><b>{full?'已滿級':you.level<required?'需 '+required+' 級':s.passive?'被動':s.cost+' 法力'}</b><Plus/></button>
 })}
 {(()=>{const lvl=you.attr||0,full=lvl>=bonusStats.max,locked=skillsOpen(you)
  return <button className="item" disabled={paused||!you.points||full||locked} onClick={()=>{send('learn',{i:4});train(false)}}><i className="sigil attrCross" aria-hidden="true"/><span>屬性加成　等級 {lvl}<small>每級生命 +{bonusStats.hp}、法力 +{bonusStats.mp}、攻擊 +{bonusStats.atk}，最多 {bonusStats.max} 級。已解鎖技能全部滿級後才能學習。</small></span><b>{full?'已滿級':locked?'先學技能':lvl+'/'+bonusStats.max}</b><Plus/></button>})()}
 </aside>}
 {shop&&!g.winSide&&<aside className="frame store"><div className="head"><h3>軍備商店</h3><button aria-label="關閉商店" onClick={()=>set(false)}><X/></button></div>
 {items.flatMap(([name,cost,desc],i)=>[i===0&&<h4 key="g0" className="storeGroup">消耗品</h4>,i===3&&<h4 key="g3" className="storeGroup">常駐裝備</h4>,<button key={i} className="item" disabled={paused||you.coins<cost||(you.bag[i]||0)>=stackLimit(i)} onClick={()=>send('buy',{i})}><i {...itemIcon(i)}/><span>{name} · {you.bag[i]||0}/{stackLimit(i)}<small>{desc}</small></span><b>{(you.bag[i]||0)>=stackLimit(i)&&i>2?'已裝備':cost+' 金'}</b><Plus/></button>])}</aside>}
 {(score||!!g.winSide)&&<section className="veil"><div className="frame results"><div className="head"><h2>{!g.winSide?'戰況總覽':g.winSide===you.t+1?'我軍勝利':'我軍戰敗'}</h2>{!g.winSide&&<button onClick={()=>stats(false)}><X/></button>}</div>
 <div className="teams">{teams.map((n,t)=><div key={n}><h3 className={t?'blue':'red'}><img className="emblem" src={emblem(t)} alt=""/>{n}　{g.score[t]}</h3><small>玩家　　擊殺 / 陣亡</small>{g.units.filter(u=>u.kind==='hero'&&u.t===t).map(u=><div key={u.id} className="result"><div>{info.players.find(p=>p.id===u.owner)?.name||'電腦 '+(u.id%5+1)}</div><b>{u.kills} / {u.deaths}</b></div>)}</div>)}</div>
 <button className="primary" onClick={back}>{drill?'返回單機試玩':'返回大廳'}</button>
 </div></section>}
 </div>
}
