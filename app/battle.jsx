'use client'
import {useState,useEffect,useRef} from 'react'
import {techniques} from '../lib/techniques'
import {mods,wears} from '../lib/craft'
import {heroes,portrait,teams,skillLevel,emblem,bonusStats,skillsOpen} from '../lib/heroes'
import {items,shelfNames,quote,refusal,ordered,wares,resale,itemTimer} from '../lib/gear'
import {lanes,shield} from '../lib/arena'
import {world} from '../lib/atlas'
import {gameVersion} from '../lib/version'
import {Volume2,VolumeX,Shield,BookOpen,X,Users,Plus,Pause,Play,RotateCcw,ChevronsRight,Footprints} from 'lucide-react'
import {enableAudio,sound,prepareAudio,castVoices} from '../lib/sound'
import {battleMusic,muteBattle} from '../lib/music'
import {iconGrid,skillIcons} from '../lib/skillicons'
import {dusk} from '../lib/daylight'
import Field,{BattleControls,press} from './field'
import {mobileBrowser} from '../lib/device'

function point(u){return {left:u.x/16+'%',top:u.y/10+'%'}}
function clock(t){return String(Math.floor(t/600)).padStart(2,'0')+':'+String(Math.floor(t/10)%60).padStart(2,'0')}

const colors=['#ff4a39','#658aff','#43e6be','#ce81ff','#f8e338','#ffa05a','#85d754','#e484af','#ccc','#95cffa']
const sideColors=['#ff9981','#8fd6ff'],unitNames={foot:'足輕',tower:'箭塔',base:'本陣'}

// Who joined, as which hero, on which side. Joins during this player's own loading
// (their own included) show once the battlefield appears.
const joinTicks=80
function JoinFeed({g}){
 const ready=useRef(g.tick).current
 const age=a=>g.tick-Math.max(a.at,ready)
 const live=(g.arrivals||[]).filter(a=>a.at>=ready-150&&age(a)>=0&&age(a)<joinTicks&&heroes[a.hero])
 return live.map(a=><p key={'join'+a.at+a.id} className="joined" style={{opacity:Math.min(1,(joinTicks-age(a))/12)}}>
  <span><b style={{color:sideColors[a.t]}}>{a.name}</b> 加入<b style={{color:sideColors[a.t]}}>{teams[a.t]}</b>，扮演 <b>{heroes[a.hero].name}</b></span>
 </p>)
}
// War3-style kill notice: "killer 擊敗 victim", then the victim's rest time.
function KillFeed({g,info}){
 const name=id=>{const u=g.units.find(a=>a.id===id);return u?.kind==='hero'?info.players.find(p=>p.id===u.owner)?.name||heroes[u.hero].name:null}
 const who=(id,kind,t)=>kind==='hero'&&name(id)?<b style={{color:colors[id]||sideColors[t]}}>{name(id)}</b>:<b style={{color:sideColors[t]}}>{teams[t]}{unitNames[kind]||''}</b>
 const live=(g.feed||[]).filter(f=>g.tick-f.at>=0&&g.tick-f.at<70).slice(-3)
 return <div className="killFeed" aria-live="polite"><JoinFeed g={g}/>{live.map(f=>{
  const victim=g.units.find(a=>a.id===f.v),vt=victim?.t??1-f.kt
  return <p key={f.at+'-'+f.v} style={{opacity:Math.min(1,(70-(g.tick-f.at))/12)}}>
   <span>{who(f.k,f.kind,f.kt)} 擊敗 {who(f.v,'hero',vt)}</span>
   <span>{who(f.v,'hero',vt)} 靜養{Math.ceil(f.rest/10)}秒</span>
  </p>})}</div>
}

const playerName=(info,u)=>info.players.find(p=>p.id===u.owner)?.name||'電腦 '+(u.id%5+1)
// 戰況總覽 detail for one hero: whom they killed, who killed them, and assists.
function Ledger({g,info,u}){
 const label=k=>{const a=g.units.find(x=>x.id===+k);return a?.kind==='hero'?playerName(info,a)+'（'+heroes[a.hero].name+'）':teams[1-u.t]+(unitNames[k]||'')}
 const slain=g.units.filter(v=>v.kind==='hero'&&v.by?.[u.id]).map(v=>[v.id,label(v.id),v.by[u.id]])
 const fell=Object.entries(u.by||{}).map(([k,n])=>[k,label(k),n])
 return <div className="ledger">
  <h4 style={{color:colors[u.id]}}>{playerName(info,u)}　{heroes[u.hero].name}　<b>{u.kills} / {u.deaths} / {u.assists||0}</b><small>擊殺 / 陣亡 / 助攻</small></h4>
  <div><h5>擊殺</h5>{slain.length?slain.map(([k,n,c])=><p key={k}>{n}<b>× {c}</b></p>):<p className="none">尚無</p>}</div>
  <div><h5>被誰擊殺</h5>{fell.length?fell.map(([k,n,c])=><p key={k}>{n}<b>× {c}</b></p>):<p className="none">尚無</p>}</div>
 </div>
}
// Keeps the description bubble, at most 300 wide, on the screen.
const tipX=x=>{const half=Math.min(158,innerWidth/2);return Math.min(innerWidth-half,Math.max(half,x))}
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
// Icons of all items in one sheet, twelve to a row.
const iconRows=Math.ceil((Math.max(...items.map(q=>q.icon))+1)/12)
const itemArt=i=>({backgroundImage:'url(/gear.webp)',backgroundSize:'1200% '+iconRows*100+'%',backgroundPosition:items[i].icon%12/11*100+'% '+Math.floor(items[i].icon/12)/(iconRows-1)*100+'%'})
const itemNote=i=>{const q=items[i];return q.name+'　'+q.text+(q.c&&(q.mana||q.cd)?'　'+[q.mana?'法力 '+q.mana:'',q.cd?'冷卻 '+q.cd+' 秒':''].filter(Boolean).join('、'):'')}
const sellNote=q=>q.sale?'　等馬中：馬匹收走並回到溫泉後得 '+resale(q)+' 金，點一下取消賣出':'　點一下賣出，馬匹來收，回到溫泉後得 '+resale(q)+' 金'
// The merchants: shelves on top, what they sell below. Crafted goods show their parts.
function Store({you,tick,paused,send,close}){
 const [shelf,browse]=useState(0),[open,look]=useState(null)
 const have=i=>you.bag.some(q=>q?.i===i&&!q.sale)||ordered(you).some(o=>o.i===i)
 return <aside className="frame store"><div className="head"><h3>軍備商店</h3><b className="purse">{you.coins} 金</b><button aria-label="關閉商店" onClick={close}><X/></button></div>
  {ordered(you).length>0&&<p className="courier" role="status"><i/>馬匹配送中：{ordered(you).map(o=>items[o.i].name).join('、')}</p>}
  {wares(you).length>0&&<p className="courier" role="status"><i/>馬匹來收：{wares(you).map(q=>items[q.i].name).join('、')}</p>}
  {you.horse?.cash>0&&<p className="courier" role="status"><i/>馬匹帶回 {you.horse.cash} 金</p>}
  <p className="sellHint">點自己的物品賣出，得八成價。馬匹來收，回到溫泉後入帳</p>
  <div className="ownRow">{you.bag.map((q,n)=>q?<button key={n} disabled={paused||q.due||items[q.i].keep} className={q.sale?'forSale':''} title={itemNote(q.i)+(items[q.i].keep||q.due?'':sellNote(q))} aria-label={(q.sale?'取消賣出':'賣出')+items[q.i].name} onClick={()=>send('sell',{i:n})}><i className="pocket" style={itemArt(q.i)}/><small>{items[q.i].keep?'—':q.due?'合成中':q.sale?'等馬中':'賣 '+resale(q)}</small></button>:<span key={n} className="slotBlank"/>)}</div>
  <div className="shelfRow" role="tablist">{shelfNames.map((name,i)=><button key={name} role="tab" aria-selected={shelf===i} onClick={()=>{browse(i);look(null)}}>{name}</button>)}</div>
  <div className="shelf">{items.map((q,i)=>{
   if(q.shelf!==shelf)return null
   const {cost}=quote(you.bag,i,ordered(you)),no=refusal(you,i,tick)
   return <div key={i} className={'item'+(no?' out':'')}>
    <button className="itemInfo" aria-expanded={open===i} title={itemNote(i)} onClick={()=>look(open===i?null:i)}><i className="pocket" style={itemArt(i)}/><span>{q.name}<small>{q.text}</small>{q.c&&(q.mana>0||q.cd>0)&&<small className="dim">{q.mana>0&&'法力 '+q.mana+'　'}{q.cd>0&&'冷卻 '+q.cd+' 秒'}</small>}
     {q.parts.length>0&&<small className="parts">{q.parts.map((k,n)=><em key={n} className={have(k)?'got':''}>{items[k].name} {items[k].cost}</em>)}{q.scroll>0&&<em>製作單 {q.scroll}</em>}</small>}</span></button>
    <button className="buyItem" aria-label={'購買'+q.name} title={no||'購買'} disabled={paused||!!no} onClick={()=>send('buy',{i})}><b>{cost} 金</b>{no&&no!=='金錢不足'&&<small>{no}</small>}</button>
   </div>})}</div>
 </aside>
}
// The skill's original Warcraft III or map button (see scripts/icons/gen.py).
function skillArt(s){
 const [w,h]=iconGrid,i=skillIcons[s.id]
 return {backgroundImage:'url(/skills.webp)',backgroundSize:w*100+'% '+h*100+'%',backgroundPosition:i%w/(w-1)*100+'% '+Math.floor(i/w)/(h-1)*100+'%'}
}
export default function Battle({info,send,back,roster,guide,overlay,drill,observe}){
 const [loaded,load]=useState(0),[intro,introduce]=useState(true),[upgrading,train]=useState(false)
 const [squad,selectSquad]=useState(null),[ledger,openLedger]=useState(null),[ranked,showRanks]=useState(false),[tip,setTip]=useState(null)
 const root=useRef()
 const [audible,listen]=useState(true)
 function audioToggle(){
  const on=!audible
  enableAudio(on);listen(on)
  try{localStorage.setItem('battleAudio',on?'on':'off')}catch{}
  if(on)sound('ready')
 }
 useEffect(battleMusic,[])
 useEffect(()=>muteBattle(!audible),[audible])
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
 const clearHold=()=>clearTimeout(delay.current)
 useEffect(()=>clearHold,[])
 // Holding a skill button now shows its explanation; touch aiming uses the skill wheel.
 function holdSkill(i){held.current=false;clearHold();aim(i)}
 // target -1 is the Warcraft III attack command (A, then left click).
 function aimAt(x,y,id){
  if(target==null)return
  if(target<0)send('move',{x,y,target:Number.isSafeInteger(id)?id:null,hunt:true})
  else if(target>=10)send('use',Number.isSafeInteger(id)?{i:target-10,x,y,target:id}:{i:target-10,x,y})
  else{send('cast',Number.isSafeInteger(id)?{i:target,x,y,target:id}:{i:target,x,y})}
  targetSkill(null);aim(null)
 }
 const cancelTarget=()=>{targetSkill(null);aim(null)}
 // Skills with a cast range wait for a left click in keyboard-and-mouse mode.
 const self=useRef();self.current=you
 const aimed=i=>{const s=skillLevel(self.current,i);return !s.passive&&s.rng>0}

 // Items sit in slots 1 to 6. The ones that need a target wait for a click, as skills do;
 // on touch only those that need a place do, the rest pick the nearest target.
 function useItem(n){
  const u=self.current,q=u.bag[n],it=q&&items[q.i]
  if(!it?.c)return
  train(false);set(false)
  if(it.t!=='self'&&u.itemReady&&(!touch||it.t==='point'||it.t==='line')){clearHold();aim(null);targetSkill(10+n);return}
  targetSkill(null);commands.current('use',{i:n})
 }
 // With the shop open a click on a carried item sells it, or calls the sale off. Gear without an effect opens the shop.
 function clickItem(n){
  const q=you.bag[n],it=items[q.i]
  if(shop){if(!it.keep&&!q.due)send('sell',{i:n})}
  else if(it.c)useItem(n)
  else{train(false);set(true)}
 }
 const paused=!!drill?.paused
 const [lift,raise]=useState(null),[over,hover]=useState(null),lifted=useRef(null),shield=useRef()
 const still=paused||!!g.winSide||!!overlay||score,frozen=useRef();frozen.current=still
 function float(l){
  const el=shield.current,o=el?.getBoundingClientRect()
  if(o){el.firstChild.style.left=l.x-o.left+'px';el.firstChild.style.top=l.y-o.top+'px'}
 }
 function settle(to){
  const l=lifted.current
  if(!l)return
  lifted.current=null;raise(null);hover(null);setTip(null)
  if(to!=null&&to!==l.n){commands.current('arrange',{i:l.n,to});sound('order',.8)}
 }
 useEffect(()=>{if(lift&&(still||you.bag[lift.n]?.i!==lift.i))settle()})
 observe.current.controls=touch?'touch':'keyboard'
 if(err)observe.current.camera='flat'
 useEffect(()=>{const timer=setTimeout(()=>introduce(false),2900);return()=>clearTimeout(timer)},[])
 // A match opens on the skill to learn first.
 useEffect(()=>{if(!waiting&&you.points>0&&!you.ranks.some(Boolean))train(true)},[waiting])
 useEffect(()=>{if(!waiting){drill?.ready(true);sound('muster',.84);const t=setTimeout(()=>sound('ready',.8),1300);return()=>clearTimeout(t)}},[waiting])
 const cast=g.units.filter(u=>u.kind==='hero').map(u=>heroes[u.hero].name).join()
 useEffect(()=>{castVoices(h.name,cast.split(','))},[h.name,cast])
 // On touch the W E R T labels show for a few seconds, then fade into each skill's level.
 // With a keyboard they stay, and the level sits in the opposite corner.
 useEffect(()=>{if(waiting)return;const t=setTimeout(()=>showRanks(true),4500);return()=>clearTimeout(t)},[waiting])
 // Press and hold any button (without dragging) to read what it does. A carried item also
 // lifts out of its slot: drag it to another one, or let go and then pick the slot.
 useEffect(()=>{
  const el=root.current
  let timer,hide,spent,start=null
  const slots=()=>[...el.querySelectorAll('.orderGrid .pocket')]
  const slotAt=e=>{const n=slots().findIndex(b=>{const r=b.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});return n<0?null:n}
  // The click that follows a release belongs to the hold.
  const swallow=()=>{press.fired=true;clearTimeout(spent);spent=setTimeout(()=>{press.fired=false},300)}
  const pick=(b,n,e)=>{
   const q=self.current.bag[n]
   if(!q||frozen.current)return
   const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
   press.fired=true;cancelTarget()
   lifted.current={n,i:q.i,w:r.width,x,y,id:e.pointerId,by:e.pointerType,held:true,from:start,moved:false}
   raise(lifted.current);hover(n);sound('select',.7)
   clearTimeout(hide);setTip({text:itemNote(q.i)+'\n拖到或點選要放的格子',x:tipX(x),y:r.top-r.height*.6})
  }
  const down=e=>{
   const l=lifted.current
   if(l){
    e.preventDefault();e.stopPropagation()
    if(l.held)return
    // A second press picks the slot, by tap or by another drag.
    setTip(null);press.fired=true;clearTimeout(spent)
    Object.assign(l,{held:true,again:true,id:e.pointerId,by:e.pointerType,cancel:e.button===2||slotAt(e)==null})
    return
   }
   clearTimeout(timer);clearTimeout(spent);press.fired=false;start=null;setTip(null)
   const b=e.target.closest?.('button')
   if(!b||!el.contains(b))return
   start=[e.clientX,e.clientY,e.pointerId]
   const slot=slots().indexOf(b)
   if(slot>=0&&self.current.bag[slot]){if(!e.button)timer=setTimeout(()=>pick(b,slot,e),400);return}
   timer=setTimeout(()=>{
    const text=b.dataset.tip||b.title||b.getAttribute('aria-label')
    if(!text)return
    press.fired=true
    const r=b.getBoundingClientRect()
    setTip({text,x:tipX(r.left+r.width/2),y:r.top-6})
    clearTimeout(hide);hide=setTimeout(()=>setTip(null),3200)
   },550)
  }
  const move=e=>{
   const l=lifted.current
   if(l){
    if(l.held?e.pointerId!==l.id:e.pointerType!=='mouse')return
    if(l.held&&!l.again&&!l.moved&&Math.hypot(e.clientX-l.from[0],e.clientY-l.from[1])<=10)return
    if(!l.moved){l.moved=true;setTip(null)}
    l.x=e.clientX;l.y=e.clientY;float(l);hover(slotAt(e))
    return
   }
   if(start?.[2]===e.pointerId&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10){clearTimeout(timer);start=null}
  }
  const up=e=>{
   if(start?.[2]===e.pointerId){clearTimeout(timer);start=null}
   const l=lifted.current
   if(!l?.held||e.pointerId!==l.id)return
   e.stopPropagation();swallow();l.held=false
   if(e.type==='pointercancel'||l.cancel)settle()
   else if(l.again||l.moved)settle(slotAt(e))
  }
  // Touch browsers ask for a menu on a long press; a right click while dragging cancels.
  const menu=e=>{
   if(lifted.current?.held&&!lifted.current.again&&lifted.current.by==='mouse'){swallow();settle()}
   else if(!lifted.current&&!press.fired&&!e.target.closest?.('.orderGrid .pocket'))return
   e.preventDefault()
  }
  const blur=()=>settle()
  const click=e=>{if(press.fired||lifted.current){press.fired=false;e.preventDefault();e.stopPropagation()}}
  addEventListener('contextmenu',menu,true);addEventListener('blur',blur);addEventListener('pointerdown',down,true);addEventListener('pointermove',move,true);addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true)
  el.addEventListener('click',click,true)
  return()=>{clearTimeout(timer);clearTimeout(hide);clearTimeout(spent);removeEventListener('contextmenu',menu,true);removeEventListener('blur',blur);removeEventListener('pointerdown',down,true);removeEventListener('pointermove',move,true);removeEventListener('pointerup',up,true);removeEventListener('pointercancel',up,true);el.removeEventListener('click',click,true)}
 },[])
 const lastKill=g.feed?.at(-1),heard=useRef(lastKill?.at)
 useEffect(()=>{if(lastKill&&lastKill.at!==heard.current){heard.current=lastKill.at;if(g.tick-lastKill.at<20){const u=g.units.find(a=>a.id===lastKill.v);sound('slain',u&&u.t===you.t?.62:.8)}}},[lastKill?.at])
 function attack(){
  if(!you.hp||g.winSide||paused)return
  clearHold();targetSkill(null);aim(null)
  const gap=u=>Math.hypot(you.x-u.x,you.y-u.y)
  const enemy=g.units.filter(u=>u.hp&&u.t!==you.t&&!(u.kind==='base'&&shield(g,u.t))).sort((a,b)=>gap(a)-gap(b))[0]
  if(enemy)send('move',{x:enemy.x,y:enemy.y,target:enemy.id})
  sound('attack',.88)
 }
 const commands=useRef(); commands.current=send
 // A lesson stays on the card until the server answers; closing at once showed the skill as 未學 for a moment.
 const [taught,teach]=useState(null),mastery=i=>i===4?you.attr||0:you.ranks[i]
 const learned=taught&&mastery(taught.i)>taught.rank,spent=taught&&!learned&&you.points<=1
 const lesson=useRef(); lesson.current=i=>{
  if(spent)return
  // A key can ask for what the buttons refuse: the answer says why, nothing is taught.
  if(i===4||learnable(i))teach({i,rank:mastery(i)})
  send('learn',{i})
 }
 useEffect(()=>{
  if(!taught)return
  if(learned){teach(null);if(!you.points)train(false);return}
  const t=setTimeout(()=>teach(null),2000);return()=>clearTimeout(t)
 },[taught,learned])
 useEffect(()=>{
  function key(e){
   if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||overlay||g.winSide||waiting)return
   const k=e.key.toLowerCase()
   if(k==='escape'&&lifted.current){settle();return}
   if(k==='p'&&drill){drill.pause();return}
   if(paused)return
   if(k==='escape'){targetSkill(null);set(false);stats(false);train(false);selectSquad(null)}
   if(k==='b'){train(false);set(v=>!v)}
   if(k==='o'){set(false);train(v=>!v)}
   if(upgrading){
    const slot=h.slots.find(({key})=>e.code==='Key'+key||(!e.code&&k===key.toLowerCase()))
    if(slot){e.preventDefault();lesson.current(slot.i);return}
   }
   if(shop||score)return
   if(k==='s'&&err)commands.current('hold')
   const item={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Digit6:5,Numpad7:0,Numpad8:1,Numpad4:2,Numpad5:3,Numpad1:4,Numpad2:5}[e.code]??('123456'.includes(k)&&!e.code?Number(k)-1:null)
   if(item!=null){useItem(item);return}
   if(!touch&&k==='a'){e.preventDefault();clearHold();aim(null);targetSkill(-1);return}
   const slot=h.slots.find(({key})=>e.code==='Key'+key||(!e.code&&k===key.toLowerCase()))
   if(slot&&!slot.skill.passive){
    e.preventDefault()
    clearHold();aim(null)
    if(!touch&&aimed(slot.i)){targetSkill(slot.i);return}
    targetSkill(null)
    commands.current('cast',{i:slot.i})
   }
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[overlay,g.winSide,waiting,err,paused,shop,score,upgrading,!!drill,h,touch])
 function click(e){
  e.preventDefault()
  if(paused)return
  if(shop||score){set(false);stats(false);return}
  let box=e.currentTarget.getBoundingClientRect()
  let x=(e.clientX-box.left)/box.width*world,y=(e.clientY-box.top)/box.height*world
  let id=e.target.closest('[data-id]')?.dataset.id
  if(target!=null){aimAt(x,y);return}
  send('move',{x,y,target:id?+id:null})
 }
 // 傳說對決-style skill circles around the touch attack button: drag to aim, release to cast.
 const wheel=touch&&you.hp>0?{
  slots:h.slots.filter(({skill})=>!skill.passive).map(({key,i})=>{
   const s=skillLevel(you,i),again=you.buffs?.some(b=>b.free===s.id&&b.end>g.tick),cd=again?0:Math.ceil((you.cd[i]-g.tick)/10),locked=you.level<s.level||!you.ranks[i]
   return {i,key,name:s.name,tip:key+' '+s.name+'　'+you.ranks[i]+' 級　'+s.tip+'　法力 '+s.cost,art:skillArt(s),cd,sweep:(you.cd[i]-g.tick)/Math.max(1,s.ticks)*360,
    disabled:paused||locked||cd>0||you.mana<s.cost&&!again,aimed:s.rng>0,range:s.map?world*1.42:Math.max(you.range,Math.min(500,s.rng/3))}
  }),
  show:i=>aim(i),
  cast:(i,p)=>{aim(null);send('cast',p?{i,x:Math.round(p.x),y:Math.round(p.y)}:{i})}
 }:null
 const crew=g.units.filter(a=>a.summoner===you.id&&a.hp>0)
 const gain=mods(g,you),power=Math.max(9,Math.round((you.atk+gain.atk)*(1+gain.atkp/100)))
 const learnable=i=>{const lvl=you.ranks[i];return you.points>0&&lvl<h.skills[i].cost.length&&you.level>=skillLevel(you,i).level}
 return <div ref={root} className={'battle'+(touch&&!err?' mobilePlay':'')}>
 {tip&&<div className="pressTip" role="tooltip" style={{left:tip.x,top:tip.y}}>{tip.text}</div>}
 {lift&&<div ref={el=>{shield.current=el;if(el)float(lift)}} className={'liftShield '+(lift.by==='mouse'?'':'byTouch')}><i className="liftedItem" style={{...itemArt(lift.i),width:lift.w,height:lift.w}}/></div>}
 {crew.length>0&&target==null&&!g.winSide&&<div className={'squadBar'+(squad?' active':'')}>
  <button onClick={()=>{selectSquad(squad?null:crew.map(a=>a.id));sound('select',.7)}} title={squad?'改回操控武將':'選取召喚部隊，之後點地面或敵軍下令'}>{squad?'指揮中':'指揮'} 部隊 ×{squad?squad.length:crew.length}</button>
  {squad&&<><button onClick={()=>{send('squad',{ids:squad,follow:true});selectSquad(null);sound('order',.8)}} title="部隊回到武將身邊跟隨"><Footprints/>跟隨</button><button aria-label="取消指揮" title="取消指揮" onClick={()=>selectSquad(null)}><X/></button></>}
  {squad&&<small>{touch?'點地面移動、點敵軍攻擊':'右鍵下令 · 左鍵拖曳框選'}</small>}
 </div>}
 {target!=null&&<button className="targetHint" onClick={cancelTarget}>{target<0?'攻擊':target>=10?you.bag[target-10]&&items[you.bag[target-10].i].name:h.skills[target].name} · {touch?'點選地面施放　× 取消':'左鍵選目標 · 右鍵取消'}</button>}
 {waiting&&<Muster info={info} loaded={loaded}/>}
 <header><button aria-label={drill?'離開單機試玩':'目前玩家'} onClick={drill?back:roster}><Users/>{drill?'離開':'玩家'}</button><span className="blue"><img className="emblem" src={emblem(0)} alt=""/>織田軍 {g.score[0]}</span><button className="clock" title="查看戰績" onClick={()=>stats(!score)}><img src={dusk(g.tick)>.5?'/moon.webp':'/sun.webp'} alt=""/>{clock(g.tick)}</button><span className="red">{g.score[1]} 聯合軍<img className="emblem" src={emblem(1)} alt=""/></span><button className="speaker" aria-label={audible?'關閉戰場音效':'開啟戰場音效'} title={audible?'關閉戰場音效':'開啟戰場音效'} onClick={audioToggle}>{audible?<Volume2/>:<VolumeX/>}</button><button onClick={guide} aria-label="遊戲指南"><BookOpen/><span>指南</span></button></header>
 <div className="ground">{!err?<Field attack={attack} alive={you.hp>0} onLoad={load} paused={paused} waiting={waiting} training={!!drill} observe={observe} preview={target??preview} target={target} squad={squad} selectSquad={selectSquad} aimAt={aimAt} cancelTarget={cancelTarget} touch={touch} wheel={wheel} toggleTouch={toggleTouch} info={info} send={send} blocked={!!(waiting||paused||shop||score||overlay||g.winSide)} dismiss={()=>{set(false);stats(false);train(false)}} failed={msg=>fail(msg||'context')}/>:<><button className="retry3d" onClick={()=>fail('')}>{err==='no-webgl'?'瀏覽器未啟用 WebGL 2':'3D 載入中斷'} · 重試 3D</button><div className="map" onClick={click} onContextMenu={click}>
 <svg className="paths" viewBox={`0 0 ${world} ${world}`} preserveAspectRatio="none">
 {lanes.map((l,i)=><g key={i}><polyline points={l.map(p=>p.x+','+p.y).join(' ')} stroke="#50443645" strokeWidth="62" strokeLinejoin="round" fill="none"/><polyline points={l.map(p=>p.x+','+p.y).join(' ')} stroke="#dfc49f65" strokeWidth="52" strokeLinejoin="round" fill="none"/></g>)}
 {you.hp>0&&<circle cx={you.x} cy={you.y} r={you.range} stroke="#e7faffb0" fill="#bde7ff0f" strokeDasharray="9 9" strokeWidth="2"/>}
 {g.effects.filter(e=>!e.motion||e.damage).map((e,i)=>{
  const tint=e.skill&&techniques[e.skill]?'#'+techniques[e.skill].color.toString(16).padStart(6,'0'):e.type===2?'#5dffbc':e.type?'#ffde77':e.t?'#ff7534':'#8edcff'
  const radius=e.radius||(e.type?65:18)
  return <g key={i}>
   <defs><radialGradient id={'hitBloom'+i}><stop stopColor="#fff4c3"/><stop offset=".3" stopColor={tint} stopOpacity=".78"/><stop offset="1" stopColor={tint} stopOpacity="0"/></radialGradient></defs>
   <ellipse opacity={Math.min(1,(e.end-g.tick)/4)} cx={e.a} cy={e.b} rx={radius} ry={radius*.81} fill={'url(#hitBloom'+i+')'}/>
  </g>
 })}
 </svg>
 {you.dest&&<div className="destination" style={point(you.dest)}/>}
 {g.units.filter(a=>a.hp>0).map(u=>{
 let hero=u.kind==='hero',mine=u===you,locked=u.kind==='base'&&shield(g,u.t),name=hero?(info.players.find(a=>a.id===u.owner)?.name||heroes[u.hero].name):''
 return <div key={u.id} data-id={u.id} className={'piece '+u.kind+' side'+u.t+(mine?' mine':'')+(u.id===you.focus?' focus':'')+(u.guard>g.tick||wears(u,'absorb',g.tick)?' protection':'')} style={point(u)}>
 {hero&&<span className="tag">{u.stun>g.tick?'暈眩':name}</span>}
 {locked&&<Shield className="lock"/>}
 <div className="hp"><div style={{width:u.hp/u.max*100+'%'}}/></div>
 <div className="art" style={hero?portrait(heroes[u.hero].face):{backgroundImage:'url(/sprites.webp)',backgroundSize:'300% 200%',backgroundPosition:({tower:50,base:0,foot:100}[u.kind])+'% '+u.t*100+'%'}}/>
 </div>})}
 </div>
 <BattleControls attack={attack} alive={you.hp>0} blocked={!!(paused||shop||score||overlay||g.winSide)}/>
 </>}
 {drill&&!g.winSide&&!overlay&&!score&&!shop&&<aside aria-label="單機試玩控制" className="trainingBar">
  <div className="drillRow"><button aria-label={paused?'繼續試玩':'暫停試玩'} title="暫停或繼續 P" onClick={drill.pause}>{paused?<Play/>:<Pause/>}</button>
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
  <strong className="hpText">{Math.ceil(you.hp)} / {Math.round(you.max)}</strong>
  <strong className="mpText">{Math.floor(you.mana)} / {Math.round(you.capacity)}</strong>
  <div className="rank"><i style={{width:100*you.xp/you.need+'%'}}/>等級 {you.level}</div>
  <span className="ability"><img src="/power.webp" alt="攻擊"/>{power-9} - {power+9}</span>
 </div>
 {/* Command card, 4 × 3 like Warcraft III. Portrait: items 1–3 and 5–7, + (learn) at 8, W E R T below.
     Landscape: the six items form their own 2 × 3 block and the card keeps only + and W E R T. */}
 <div className={'orderGrid'+(!touch?' keyed':ranked?' ranked':'')+(upgrading?' learning':'')+(lift?' arranging':'')}>
  {you.bag.map((q,n)=>{
   if(!q)return <button key={'g'+n} className={'pocket bag'+n+(lift&&over===n?' dropHere':'')} title="空物品欄 · 開啟軍備商店" aria-label="空物品欄，開啟軍備商店" disabled={paused} onClick={()=>{train(false);set(true)}}/>
   const it=items[q.i],cd=(you.itemReady[itemTimer(q.i)]||0)-g.tick,ready=it.c&&cd<=0&&you.mana>=it.mana&&!((it.charge||it.stock)&&!q.n)
   return <button key={'g'+n} className={'pocket hasItem bag'+n+(it.c?'':' passive')+(it.c&&!ready&&!q.sale?' spent':'')+(target===10+n?' aiming':'')+(lift?.n===n?' lifted':lift&&over===n?' dropHere':'')} style={itemArt(q.i)} title={(it.c?'【'+(n+1)+'】':'')+itemNote(q.i)+(it.keep||q.due?'':shop?sellNote(q):q.sale?'　等馬中':it.c?'':'　點一下開啟商店，可賣出')+'　長按可換格子'} aria-label={(shop&&!it.keep&&!q.due?q.sale?'取消賣出':'賣出':'')+it.name+(q.n!=null?' × '+q.n:'')+(q.sale?'，等馬中':'')} disabled={paused}
    onPointerEnter={e=>{if(it.c&&e.pointerType==='mouse')aim(10+n)}} onPointerLeave={()=>aim(null)} onClick={()=>clickItem(n)}>
    {q.n!=null&&<b>{q.n}</b>}
    {q.sale&&<em className="saleTag">等馬中</em>}
    {it.c&&cd>0&&<b className="cooldown" style={{'--remain':cd/Math.max(1,it.cd*10)*360+'deg'}}>{Math.ceil(cd/10)}</b>}
   </button>
  })}
  {upgrading?(()=>{const lvl=you.attr||0,full=lvl>=bonusStats.max,locked=skillsOpen(you)
   return <button className={'sigil attrCross cell4'+(taught?.i===4?' taught':'')} disabled={paused||!you.points||full||locked}
    title={'屬性加成　等級 '+lvl+'/'+bonusStats.max+'　每級生命 +'+bonusStats.hp+'、法力 +'+bonusStats.mp+'、攻擊 +'+bonusStats.atk+(locked?'　已解鎖技能全部滿級後才能學習':'')}
    aria-label="學習屬性加成" onClick={()=>lesson.current(4)}><b>{full?'滿':locked?'鎖':lvl}</b></button>})()
   :<i className="slotBlank cell4" aria-hidden="true"/>}
  {/* Keys keep the two modes from sharing buttons, so no style of one fades into the other. */}
  {upgrading?<button key="cancel" className="sigil trainSkill cancelLearn" aria-label="取消學習" title="取消學習（Esc）" onClick={()=>train(false)}><X/></button>
   :<button key="train" className={'sigil trainSkill'+(you.points?' canTrain':'')} aria-label="學習技能" title={'學習技能（O）'+(you.points?'　可用點數 '+you.points:'　升級後獲得點數')} disabled={paused} onClick={()=>{set(false);train(true)}}>{you.points>0&&<b>{you.points}</b>}</button>}
  {h.slots.map(({key,i},n)=>{
   const s=skillLevel(you,i),again=you.buffs?.some(b=>b.free===s.id&&b.end>g.tick),cd=again?0:Math.ceil((you.cd[i]-g.tick)/10),fresh=!you.ranks[i],locked=you.level<s.level||fresh
   if(upgrading){
    const lvl=you.ranks[i],max=h.skills[i].cost.length,full=lvl>=max,next=h.skills[i].tips[lvl]||s.tip
    return <button key={'learn'+s.id} className={'sigil glyph learnGlyph k'+n+(taught?.i===i?' taught':learnable(i)&&!spent?' canTrain':'')} style={skillArt(s)}
     aria-label={'學習 '+key+' '+s.name} aria-keyshortcuts={key} disabled={paused||!learnable(i)}
     title={key+' '+s.name+'　等級 '+lvl+'/'+max+(full?'　已滿級':you.level<s.level?'　需 '+s.level+' 級':'　下一級：'+next)}
     onClick={()=>lesson.current(i)}>
     {learnable(i)&&!spent&&<span className="learnPlus" aria-hidden="true"/>}<span className="skillKey">{key}</span><span className="skillState">{full?'滿級':you.level<s.level?'Lv'+s.level:lvl+'/'+max}</span>
    </button>
   }
   const status=you.level<s.level?'Lv'+s.level:fresh?'未學':s.passive?'被動':''
   const label=key+' '+s.name+(s.passive?'（被動）':'')+(you.level<s.level?'，等級 '+s.level+' 解鎖':fresh?'，尚未學習':'')
   return <button className={'sigil glyph k'+n+(s.passive?' passive':'')+(locked?' locked':'')}
    key={s.id} style={skillArt(s)} aria-label={label} aria-keyshortcuts={s.passive?undefined:key}
    title={label+'　'+you.ranks[i]+' 級　'+s.tip+(s.passive?'':'　法力 '+s.cost)}
    disabled={s.passive||paused||locked||cd>0||!you.hp||you.mana<s.cost&&!again}
    onPointerEnter={e=>{if(!s.passive&&e.pointerType==='mouse')aim(i)}} onPointerLeave={()=>aim(null)}
    onPointerDown={()=>{if(!s.passive)holdSkill(i)}} onPointerUp={()=>{clearHold();aim(null)}}
    onPointerCancel={()=>{clearHold();aim(null)}} onContextMenu={e=>e.preventDefault()}
    onClick={()=>{if(!held.current&&!s.passive){if(!touch&&aimed(i))targetSkill(i);else{targetSkill(null);send('cast',{i})}}held.current=false}}>
    
    {cd>0&&<b className="cooldown" style={{'--remain':(you.cd[i]-g.tick)/Math.max(1,s.ticks)*360+'deg'}}>{cd}</b>}
    <span className="skillKey">{key}</span>
    {!locked&&<span className="skillRank" aria-hidden="true">{you.ranks[i]}</span>}
    {status&&<span className="skillState">{status}</span>}
   </button>
  })}
  {[1,2,3,5,6,7].map(n=><i key={'b'+n} className={'slotBlank cardBlank c'+n} aria-hidden="true"/>)}
 </div>
 </footer>
 {shop&&!g.winSide&&<Store you={you} tick={g.tick} paused={paused} send={send} close={()=>set(false)}/>}
 {(score||!!g.winSide)&&<section className="veil"><div className="frame results"><div className="head"><h2>{!g.winSide?'戰況總覽':g.winSide===you.t+1?'我軍勝利':'我軍戰敗'}</h2>{!g.winSide&&<button onClick={()=>stats(false)}><X/></button>}</div>
 <div className="teams">{teams.map((n,t)=><div key={n}><h3 className={t?'blue':'red'}><img className="emblem" src={emblem(t)} alt=""/>{n}　{g.score[t]}</h3><small>玩家　　擊殺 / 陣亡 / 助攻</small>{g.units.filter(u=>u.kind==='hero'&&u.t===t).map(u=><button type="button" key={u.id} className={'result'+(ledger===u.id?' open':'')} title="查看擊殺明細" onClick={()=>openLedger(ledger===u.id?null:u.id)}><div>{playerName(info,u)}</div><b>{u.kills} / {u.deaths} / {u.assists||0}</b></button>)}</div>)}</div>
 {(()=>{const u=g.units.find(a=>a.id===ledger&&a.kind==='hero');return u?<Ledger g={g} info={info} u={u}/>:<p className="ledgerHint">點選玩家查看誰殺了誰</p>})()}
 <button className="primary" onClick={back}>{drill?'返回單機試玩':'返回大廳'}</button>
 </div></section>}
 </div>
}
