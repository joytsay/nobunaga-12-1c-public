'use client'
import {useEffect,useState,useRef} from 'react'
import {Volume2,VolumeX,Maximize,Minimize,ScrollText,BookOpen,Users,UserRound,Dices,LogOut,Coins,Swords,X,Signal,ChevronLeft,Check,Heart,Footprints,Box,RotateCcw,Play,Pause} from 'lucide-react'
import {heroes,portrait,teams,defaultHero,canJoin,emblem} from '../lib/heroes'
import Battle from './battle'
import {connectStudio} from '../lib/studio'
import {castMotion} from '../lib/techniques'
import {newer,unpackRoom,acknowledge,rulesVersion} from '../lib/roomwire'
import {roomTiming} from '../lib/movement'
import {training} from '../lib/practice'
import {gameVersion} from '../lib/version'
import {prepareAudio,sound} from '../lib/sound'

const samples=['風林火山','風之旅人','雲間鶴','真田丸','月下行者','雪國浪人','山嵐','甲斐之虎','曉之影','春日山','流星','霜夜']
function Title(){
 return <h1 className="gameTitle" aria-label="《信長之野望》12.1c"><span className="wordmark"><span>《</span>信長之野望<span>》</span></span><span className="edition">12.1c</span></h1>
}
function Snow(){
 return <div className="snow" aria-hidden>{Array.from({length:75},(_,i)=><i key={i} style={{left:i*43%110+'%',animationDelay:(-i*3.16%15)+'s',animationDuration:(7+i*7%12)+'s',width:(i%3+1)+'px',height:(i%3+1)+'px'}}/>)}</div>
}
function Music({panel=false}){
 const [on,set]=useState(false),[full,fs]=useState(false)
 const ctx=useRef()
 useEffect(()=>{let fn=()=>fs(!!document.fullscreenElement);document.addEventListener('fullscreenchange',fn);return ()=>{document.removeEventListener('fullscreenchange',fn);ctx.current?.close()}},[])
 function toggle(){
  if(on){ctx.current.suspend();set(false);return}
  if(!ctx.current){
   let a=ctx.current=new AudioContext(),step=0
   const play=()=>{
    if(a.state==='closed'||ctx.current!==a)return
    if(a.state==='running'){
     let n=[0,7,12,14,15,19,14,7,0,5,12,10,7,5,3,-2][step%16]
     for(let i of (step%4?[n]:[n,n-24,n-17])){
      let osc=a.createOscillator(),g=a.createGain(),t=a.currentTime
      osc.type=i< -3?'sine':'triangle';osc.frequency.value=220*2**(i/12)
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.055);g.gain.exponentialRampToValueAtTime(.0001,t+3.8)
      osc.connect(g);g.connect(a.destination);osc.start();osc.stop(t+4)
     }
     step++
    }
    setTimeout(play,940)
   }
   a.resume();play()
  }
  ctx.current.resume();set(true)
 }
 return <div className="utils"><button title={on?'關閉音樂':'開啟音樂'} onClick={toggle}>{on?<Volume2/>:<VolumeX/>}{panel&&(on?'關閉音樂':'開啟音樂')}</button><button title={full?'退出全螢幕':'全螢幕'} onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen?.()}>{full?<Minimize/>:<Maximize/>}{panel&&(full?'退出全螢幕':'全螢幕')}</button></div>
}
function Dialog({title,close,children,large}){
 useEffect(()=>{let h=e=>{if(e.key==='Escape')close()};window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[close])
 return <div className="veil" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section className={'frame dialog '+(large?'large':'')} role="dialog" aria-label={title} aria-modal="true"><div className="head"><h2>{title}</h2><button className="clear" title="關閉" onClick={close}><X/></button></div>{children}</section></div>
}
export function Guide(){return <div className="guide">
 <h3>單機試玩</h3><p>入門難度會降低敵軍集火傷害、縮短暈眩，脫戰後加快回血。標準難度沿用線上對戰規則。單機採一對一，每次重開會輪換對手。點交叉雙劍會追擊附近的敵軍，點盾牌可停止追擊。按 P 暫停，或點選半速、正常和兩倍速練習。可隨時重開或返回單機試玩。</p>
 <h3>射程提示</h3><p>把滑鼠移到技能上或用手指按住，查看可選目標的距離。靠近敵塔時，金色虛線標示射程，進入範圍會轉成紅線。</p>
 <h3>對戰出陣</h3><p>輸入暱稱進入大廳，點選織田軍或聯合軍。點選頭像會切換到該武將所屬的軍隊。中立武將可在上方選擇加入哪一軍。一名武將只能由一位玩家選用，每隊最多五人。前五位出戰的玩家各配一名敵方電腦，從中路出發，依玩家走的路線換路。第六人起由真人接替同隊電腦，最多五對五。在大廳待命不計入配對。</p>
 <h3>三路攻城</h3><p>跟著我方士兵前進。先攻破敵方任一座防禦塔，解除本陣護盾，再摧毀敵方本陣獲勝。靠近己方本陣能加快回血，陣亡後約 8 秒重生。</p>
 <h3>3D 鏡頭</h3><p>拖曳畫面旋轉鏡頭，滾輪或雙指縮放。按 C 切換近身跟隨和斜俯視，按 V 查看全圖，再按一次回到武將身邊。按 F 重設鏡頭。預設為斜俯視，按 C 可從武將身後跟隨。直式畫面中，中路朝右上方延伸。</p>
 <h3>戰場音效</h3><p>靠近河岸能聽見流水，過橋時腳步聲也會改變。戰鬥聲會跟著鏡頭方向移動，距離越遠越小聲。點上方喇叭可開關音效，登入音樂另外控制。</p>
 <h3>手機操作</h3><p>手機會自動開啟觸控模式。左手推搖桿移動，放開即停。點右側「攻擊」會追擊最近的敵軍，重新推搖桿可改變方向。搖桿與攻擊鍵這一排不會轉動鏡頭，在上方戰場拖曳可轉向，雙指可縮放。點敵人追擊，輕點下方技能自動選敵。長按方向或範圍技能，再點地面，能自己指定落點。點右上角的鏡頭選單，可切換搖桿或鍵鼠。</p>
 <h3>移動與交戰</h3><p>用方向鍵移動，也可點地面或小地圖。點右下方「攻擊」追擊最近的敵人，或直接點敵人指定目標。按空白鍵停止。停下會自動攻擊範圍內的敵人。技能從左到右依序為 W、E、R、T。被動技能自動生效，不需要按鍵。信長的 W 施放遠雷遙，沿鎖定方向貫穿敵軍。E 在目標附近連發兩波厄災之棘。R 壓切為常駐被動，6 級解鎖 T 障壁深紅。武將頭上的綠條或紅條表示生命，藍條表示法力。遠雷遙、厄災之棘、障壁深紅分別消耗 100、140、200 點法力。靠近主城能加快回復。擊倒敵人或在附近參戰可獲得經驗，升級後點紅色十字強化技能。近戰出手後可以拉開距離閃避，遠程攻擊會在飛行結束時命中。</p>
 <p>未啟用 WebGL 2 時會改用軟體繪製 3D 畫面。若模型載入失敗，則使用平面地圖，點擊移動、按 S 停止、按 W、E、R、T 施放主動技能。</p>
 <h3>軍資與裝備</h3><p>起始 500 金，每秒增加 6 金，擊倒敵軍另有獎勵。中途參戰可領取場上真人玩家的最高累積收入。按 B 或點商店購買物品。點背包圖示或按 1、2、3 使用烤乳豬、雷之卷或清酒。巨斧、具足、念珠、名刀、南蠻胴和陣羽織等常駐裝備買入後自動生效，每種限一件。技能升級的「＋」在第二排最右邊；技能全部滿級後，可用剩餘點數學習黃十字「屬性加成」。</p>
 <p className="downloadProject"><a href="/Sengoku-Dojo.zip" download>下載 OhMyGame 演武專案（ZIP）</a></p>
 <p className="credit">單機試玩採用 <a href="https://github.com/WhiteTowerAI/ohmygame" target="_blank" rel="noreferrer">OhMyGame</a> 房間模擬器 · <a href="./ohmygame-LICENSE.txt" target="_blank" rel="noreferrer">Apache 2.0</a></p>
 </div>}
const hiddenSwordsmen=new Set(['O012','O00P','O00S'])
function HeroList(){
 const [hero,inspect]=useState(null)
 const lastButton=useRef(null)
 useEffect(()=>{if(!hero)lastButton.current?.focus()},[hero])
 return <div className="heroBook">
  <div className="heroIndex" hidden={!!hero}>
   <p>共 {heroes.length} 位武將，點選可查看技能。同一場對戰中，每位武將只能由一人選用。</p>
   <div className="heroFactions">{[...teams,'中立武將'].map((name,side)=>{
    const group=heroes.filter(h=>h.side===side)
    return <section key={name} aria-label={name} className={'factionList side'+side}>
     <h3><img className="emblem" src={emblem(side)} alt=""/>{name}<span>{group.length} 位{side===2?'共用':'專屬'}</span></h3>
     <p>{side===2?'兩軍皆可從港口招募':<>加上中立武將，共可選 {heroes.filter(h=>canJoin(h.face,side)).length} 位</>}</p>
     <div>{group.map(h=><button key={h.id} onClick={e=>{lastButton.current=e.currentTarget;inspect(h)}}>
      <img src={'/btn-'+h.art+'.png'} alt=""/>
      <span>{h.name}{hiddenSwordsmen.has(h.id)&&<small>原版隱藏劍豪</small>}</span>
     </button>)}</div>
    </section>
   })}</div>
  </div>
  {hero&&<article className="heroBio">
   <button autoFocus onClick={()=>inspect(null)}><ChevronLeft size={17}/>返回列表</button>
   <div className="bioTitle"><img alt="" src={'/btn-'+hero.art+'.png'}/>
    <div><h3>{hero.name}</h3><small>{hero.side===2?'中立武將 · 兩軍共用':teams[hero.side]+'專屬'}{hiddenSwordsmen.has(hero.id)&&' · 原版隱藏劍豪'}</small>
     <div className="stats"><Heart aria-label="生命"/>{hero.hp}<Swords aria-label="攻擊"/>{hero.atk}<Footprints aria-label="移速"/>{Math.round(hero.speed)}</div>
    </div>
   </div>
   {hero.slots.map(({key,skill:s})=><section key={s.id}><strong><b>{key}</b>{s.name}{s.passive?'（被動）':''}</strong><p>{s.tips[0]}</p></section>)}
  </article>}
 </div>
}
function useObserver(data){
 const observe=useRef({})
 Object.assign(observe.current,data)
 useEffect(()=>connectStudio(()=>observe.current),[])
 return observe
}

function Drill({hero,team,easy,roundSeed,leave}){
 const [engine]=useState(()=>training(hero,team,easy,roundSeed))
 const [info,update]=useState(()=>engine.read())
 const [rate,speed]=useState(1),[paused,pause]=useState(false),[help,guide]=useState(false)
 const [round,reset]=useState(0),[message,say]=useState('')
 const game=useRef(engine),timer=useRef()
 const [ready,setReady]=useState(false)
 const freeze=!ready||paused||help
 const observe=useObserver({scene:'practice',info,overlay:help?'guide':'',paused:freeze,rate,hero})
 useEffect(()=>{
  if(freeze||info.game.winSide)return
  let last=performance.now()
  const id=setInterval(()=>{
   const now=performance.now(),next=game.current.step(now-last,rate)
   last=now
   if(next){
    if(next.error){say(next.error);clearTimeout(timer.current);timer.current=setTimeout(()=>say(''),1700)}
    update(next)
   }
  },32)
  return ()=>clearInterval(id)
 },[freeze,rate,info.game.winSide,round])
 useEffect(()=>{
  function hidden(){if(document.hidden)pause(true)}
  document.addEventListener('visibilitychange',hidden)
  return ()=>{document.removeEventListener('visibilitychange',hidden);clearTimeout(timer.current)}
 },[])
 const controls={ready:setReady,rate,paused,pause:()=>pause(x=>!x),faster:()=>speed(x=>x===1?2:x===2?.5:1),
  reset:()=>{
   setReady(false);game.current=training(hero,team,easy,roundSeed+round+1)
   update(game.current.read());say('');pause(false);reset(n=>n+1)
  }}
 return <main className="playing">
 <Battle key={round} observe={observe} info={info} drill={controls} send={(type,data)=>{if(!freeze||type==='hold')game.current.send(type,data)}} back={()=>leave(round+1)} guide={()=>guide(true)} overlay={help}/>
 {help&&<Dialog title="遊戲指南" close={()=>guide(false)}><Guide/></Dialog>}
 {message&&<div className="toast">{message}</div>}
 </main>
}

function Gallery({back,hero=0,army=0}){
 const canvas=useRef(null),options=useRef({})
 const [api,setApi]=useState(null),[error,fail]=useState(false)
 const [pose,pick]=useState(heroes[hero].clips.indexOf('Stand')),[team,dye]=useState(army),[paused,stop]=useState(false)
 options.current={pose,team,paused,hero,model:heroes[hero].model}
 useEffect(()=>{
  const ac=new AbortController()
  import('../lib/showcase').then(m=>m.showcase(canvas.current,ac.signal,options)).then(x=>{if(!ac.signal.aborted)setApi(x)}).catch(()=>{if(!ac.signal.aborted)fail(true)})
  const escape=e=>{if(e.key==='Escape')back()}
  window.addEventListener('keydown',escape,{signal:ac.signal})
  return ()=>ac.abort()
 },[])
 return <main className="gallery">
  <section className="inspect">
   <header><button aria-label="返回選角" onClick={back}><ChevronLeft/>選角</button><h2>{heroes[hero].name}</h2>
   <button aria-label="重設角度" onClick={()=>api?.reset()}><RotateCcw/></button></header>
   <div className="maquette">
    <canvas ref={canvas} aria-label={heroes[hero].name+" 3D 模型"}/>
    {!api&&<p role="status">{error?'模型載入失敗，請返回單機試玩後再試':'正在載入武將…'}</p>}
    <div className="paintbox">{teams.map((x,i)=>canJoin(hero,i)&&<button key={x} aria-pressed={team===i} onClick={()=>dye(i)}><i style={{background:i?'#438dff':'#ea4542'}}/>{x}</button>)}</div>
   </div>
   <div className="animbar">
    <div><span>拖曳旋轉 · 雙指或滾輪縮放</span><button disabled={!api} onClick={()=>stop(!paused)}>{paused?<Play/>:<Pause/>}{paused?'播放':'暫停'}</button></div>
    <nav aria-label="動作">{api?.motions.map(([name,title],i)=><button onClick={()=>{pick(i);stop(false)}} aria-pressed={pose===i} key={name}>{title}</button>)}</nav>
   </div>
  </section>
 </main>
}

function CampActor({hero,team,skill}){
 const c=useRef(null),overlay=useRef(null),ref=useRef({})
 const h=heroes[hero],sk=h.skills[skill]
 const name=sk&&!sk.passive?castMotion(h,sk):'Stand'
 ref.current={hero,team,model:h.model,pose:h.clips.indexOf(name),preview:sk&&!sk.passive?sk.id:null}
 const [error,fail]=useState(false)
 useEffect(()=>{
  const ac=new AbortController()
  import('../lib/showcase').then(m=>m.showcase(c.current,ac.signal,ref,overlay.current)).catch(()=>{if(!ac.signal.aborted)fail(true)})
  return ()=>ac.abort()
 },[])
 return error?<img className="campMissing" alt={heroes[hero].name} src={'/btn-'+heroes[hero].art+'.png'}/>:<><canvas aria-label={heroes[hero].name+' 立體預覽'} ref={c}/><canvas aria-hidden="true" className="campSpell" ref={overlay}/></>
}
function Camp({easy,setEasy,team,setTeam,hero,pick,exit,inspect,go,online=false,waiting=false,used=[],money=500,full=[]}){
 const h=heroes[hero],neutral=h.side===2
 const [skill,peek]=useState(null)
 const chosen=skill==null?null:h.skills[skill]
 const select=i=>{
  const side=heroes[i].side
  if(side!==2&&side!==team)setTeam(side)
  pick(i);peek(null);sound('select',.58)
 }
 const change=t=>{
  if(t!==team)setTeam(t)
  select(defaultHero(t))
 }
 return <div className="campBackdrop"><section className="campBoard" aria-label="武將選擇">
 <div className="campTop"><button onClick={exit}><ChevronLeft size={15}/>{online?'大廳':'返回'}</button><b>信長之野望 12.1c</b><span><img src="/coin.webp" alt="金"/>{money}</span></div>
 <div className="campField">
 <div className="campMap"><img alt="" src="/encampment.webp"/>
 <button className={'marker fort'+(neutral?'':' active')} aria-label="武將帳篷" onClick={()=>change(team)}>武將帳篷</button>
 <button className={'marker port'+(neutral?' active':'')} aria-label="中立港口" onClick={()=>select(heroes.find(a=>a.side===2).face)}>中立港口</button></div>
 <nav>{teams.map((n,t)=><button key={n} disabled={full[t]&&team!==t} onClick={()=>neutral?setTeam(t):change(t)} aria-pressed={team===t}><img className="emblem" src={emblem(t)} alt=""/>{n}{full[t]?'（已滿）':''}</button>)}</nav>
 <div className="greenRing"/><div className="campActor"><CampActor key={hero} hero={hero} team={team} skill={skill}/></div>
 <button className="inspectUnit" onClick={inspect}><Box size={15}/>查看模型</button>
 <div className="campTip">{chosen?<><b>{chosen.name}　{chosen.passive?'被動':chosen.cost[0]+' 法力　'+chosen.cd[0]+' 秒'}</b><br/>{chosen.tips[0]}</>:neutral?'中立武將可加入兩軍，點上方旗幟換隊':'點武將頭像選角，點技能預覽動作'}</div>
 </div>
 <section className="campDeck">
 <div className="campReport"><img className="miniArt" alt="戰場地圖" src="/camp-map.webp"/>
 <div className="briefStats"><strong>{h.name}</strong>
 <small>{neutral?'中立武將':teams[team]} · {h.range===83?'近戰':'遠程'}</small>
 <div><img alt="生命" src="/power.webp"/>{h.hp}<span>法力 {h.mp}</span></div>
 </div><img className="badgeArt" alt={neutral?'中立武將':teams[team]} src={emblem(neutral?2:team)}/>
 </div>
 <div className="skillStrip" aria-label="技能動作預覽">
 {h.slots.map(({key,i,skill:s})=><button aria-pressed={skill===i} key={s.id} onClick={()=>peek(skill===i?null:i)}><em>{key}</em><span>{s.name}{s.passive?'（被動）':''}</span></button>)}
 </div>
 <section className="campRoll" aria-label={heroes.length+' 位武將'}>
 {[...teams,'中立'].map((name,side)=>{
  const group=heroes.filter(a=>a.side===side)
  return <div className={'company side'+side} key={side} role="group" aria-label={name+'武將 '+group.length+' 位'}>
   <b><img className="emblem" src={emblem(side)} alt=""/>{name}<small>{group.length} 位</small></b>
   <div>{group.map(a=>{
    const taken=used.includes(a.face),locked=side!==2&&full[side]&&side!==team
    return <button key={a.id} disabled={taken||locked} aria-label={a.name} title={a.name} aria-pressed={hero===a.face} onClick={()=>select(a.face)}>
     <img alt="" src={'/btn-'+a.art+'.png'}/><span>{taken?'已出陣':locked?'已滿':a.name}</span>
    </button>
   })}</div>
  </div>
 })}
 </section>
 <div className="deployRow"><span><img className="emblem" src={emblem(team)} alt=""/>{teams[team]}{online?'　最多 5 對 5':''}</span>
 {!online&&<div className="drillMode" role="group" aria-label="試玩難度">
 {[true,false].map(flag=><button key={String(flag)} aria-pressed={easy===flag} onClick={()=>setEasy(flag)}>{flag?'入門':'標準'}</button>)}
 </div>}
 <button disabled={waiting||used.includes(hero)||full[team]} onClick={()=>{prepareAudio();go()}}><Swords size={16}/>{used.includes(hero)?'已出陣':full[team]?'該隊已滿':online?'確認出陣':'開始試玩'}</button></div>
 </section></section></div>
}

function Briefing(props){
 useObserver({scene:'briefing',hero:props.hero})
 return <main><Camp {...props}/></main>
}
export function Dojo({exit}){
 const [live,start]=useState(false),[team,setTeam]=useState(0),[hero,pick]=useState(0)
 const [easy,setEasy]=useState(true),[seed,rotate]=useState(0)
 const [gallery,show]=useState(()=>typeof location!=='undefined'&&new URLSearchParams(location.search).has('model'))
 function inspect(active){
  const url=new URL(location.href)
  if(active)url.searchParams.set('model','1')
  else url.searchParams.delete('model')
  history.replaceState({},'',url)
  show(active)
 }
 if(gallery)return <Gallery army={team} hero={hero} back={()=>inspect(false)}/>
 return live?<Drill hero={hero} team={team} easy={easy} roundSeed={seed} leave={count=>{start(false);rotate(x=>x+count)}}/>:<Briefing easy={easy} setEasy={setEasy} team={team} setTeam={setTeam} hero={hero} pick={pick} inspect={()=>inspect(true)} go={()=>start(true)} exit={exit}/>
}

export default function Page(){
 const [mode,setMode]=useState(null)
 useEffect(()=>{
  const route=()=>setMode(new URLSearchParams(location.search).has('practice')?'training':'online')
  route();window.addEventListener('popstate',route)
  return ()=>window.removeEventListener('popstate',route)
 },[])
 function change(enter){
  const url=new URL(location.href)
  if(enter)url.searchParams.set('practice','1')
  else url.searchParams.delete('practice')
  history.pushState({},'',url);setMode(enter?'training':'online')
 }
 if(mode===null)return <main className="login"><div className="wallpaper"/></main>
 return mode==='training'?<Dojo exit={()=>change(false)}/>:<OnlinePage practice={()=>change(true)}/>
}

function OnlinePage({practice}){
 const [name,rename]=useState(''),[info,update]=useState({count:0}),[overlay,show]=useState(''),[hero,pick]=useState(0),[team,setTeam]=useState(0),[err,msg]=useState(''),[connected,online]=useState(null),[waiting,wait]=useState(false),[lobby,back]=useState(false)
 function choose(t){setTeam(t);pick(defaultHero(t))}
 const key=useRef(''),timer=useRef(),state=useRef({}),pending=useRef(0)
 const link=useRef({seq:0,command:null,inputs:[],drives:0,lastSend:-Infinity})
 const me=info.players?.find(p=>p.id===info.me),g=info.game,playing=me?.slot!=null&&!lobby
 const observe=useObserver({scene:playing?'online':me?'lobby':'login',info,overlay,hero})
 const count=info.players?.length??info.count??0
 function toast(t){msg(t);clearTimeout(timer.current);timer.current=setTimeout(()=>msg(''),2700)}
 async function send(type,extra={}){
  let locked=['login','join','logout'].includes(type)
  if(locked)wait(true)
  const sent=performance.now()/1000,wire=link.current
  if(type==='drive'||type==='move'||type==='hold'){
   const last=wire.command
   // Keep a bounded number of requests in flight. Never queue a stop
   // behind a heartbeat. The next drive always carries the live direction.
   if(type==='drive'&&last?.type==='drive'&&wire.drives>=2){
    const same=last.dx*extra.dx+last.dy*extra.dy>.95*Math.hypot(last.dx,last.dy)*Math.hypot(extra.dx,extra.dy)
    if((same||wire.drives>=3)&&sent-last.at<.48)return
   }
   wire.seq=Math.max(wire.seq+1,Date.now()*100)
   extra={...extra,seq:wire.seq}
   wire.command={...extra,type,at:sent}
   wire.inputs.push(wire.command)
   if(wire.inputs.length>32)wire.inputs.shift()
   if(type==='drive')wire.drives++
  }
  wire.lastSend=sent
  const base=state.current
  const delta=base.game&&base.me&&Number.isFinite(base.now)&&!wire.full&&sent-(wire.lastFull||0)<1.6
  pending.current++
  try{
   const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...extra,type,key:key.current,wire:2,rules:rulesVersion,knownRev:delta?base.rev:undefined,knownTime:delta?base.now:undefined}),signal:AbortSignal.timeout(8000)})
   if(!res.ok)throw Error()
   const msg=await res.json()
   online(true)
   if(msg.unchanged)return
   // Drop obsolete polls before cloning and replaying an entire arena.
   if(type==='sync'&&!newer(state.current,msg))return
   const s=unpackRoom(base,msg)
   if(!s){wire.full=true;return}
   if(newer(state.current,s)){
    const now=performance.now()/1000
    if(!msg.moves){wire.lastFull=now;wire.full=false}
    if((type==='join'||type==='logout')&&!s.error){wire.command=null;wire.inputs=[]}
    acknowledge(wire,s)
    if(s.game){
     const prior=state.current.link?.timing
     const timing=roomTiming(prior,s.game,now,now-sent)
     timing.server=Math.round(s.work||0)
     s.link={timing,received:now,get inputs(){return wire.inputs},get command(){return wire.command}}
    }
    state.current=s;update(s)
   }
   if(s.error){toast(s.error);return}
   if(type==='login'){localStorage.setItem('lastName',extra.name);back(false);choose(s.players.filter(a=>a.t===0).length>s.players.filter(a=>a.t===1).length?1:0)}
   if(type==='join'||type==='logout'){back(false);show('')}
  }catch{
   if(extra.seq)wire.inputs=wire.inputs.filter(c=>c.seq!==extra.seq)
   if(!state.current.link||state.current.link.received<sent)online(false)
   if(type!=='sync'&&type!=='drive')toast('連線暫時中斷，請再試一次')
  }
  finally{if(type==='drive')wire.drives--;pending.current--;if(locked)wait(false)}
 }
 useEffect(()=>{
  key.current=sessionStorage.getItem('frost')||crypto.randomUUID()
  sessionStorage.setItem('frost',key.current)
  rename(localStorage.getItem('lastName')||'')
  let stopped=false,id
  async function poll(){
   if(stopped)return
   const start=performance.now(),wire=link.current
   const inGame=playing&&!state.current.game?.winSide
   const since=start-wire.lastSend*1000
   if((!pending.current&&(!inGame||since>=110))||(inGame&&pending.current<2&&since>480))await send('sync')
   const s=state.current
   // Drive responses also carry the latest state. Local simulation keeps
   // rendering while the network is busy, even on a high-RTT connection.
   const period=playing&&!s.game?.winSide?150:s.me?(s.game&&!s.game.winSide?950:1500):6000
   const waitFor=period===150?Math.max(16,period-(performance.now()-start)):period
   if(!stopped)id=setTimeout(poll,waitFor)
  }
  poll();return()=>{stopped=true;clearTimeout(id)}
 },[info.me,playing,!!g?.winSide])
 const active=g&&!g.winSide
 const lineups=[0,1].map(t=>active?info.players.filter(p=>p.t===t):[])
 const bots=[0,1].map(t=>active&&!playing?g.units.filter(u=>u.kind==='hero'&&u.t===t&&!u.owner):[])
 return <main className={playing?'playing':me?'entered':'login'}>
 {!playing&&<><div className="wallpaper" role="img" aria-label="冰封高塔與左側的織田信長"/><Snow/></>}
 {!playing&&<span className="versionTag menuVersion">v{gameVersion}</span>}
 {!playing&&me&&<Music/>}
 {!me?<><h1 className="brand" aria-label="《信長之野望》12.1c"><img src="/crest.webp" alt="《信長之野望》"/><span>12.1c</span></h1>
 <div className="ironmenu"><div className="suspension" aria-hidden="true"><i/><i/></div>
 <form onSubmit={e=>{e.preventDefault();if(!name.trim()){toast('請先輸入玩家名稱');return}send('login',{name:name.trim()})}}>
 <label htmlFor="nickname"><i/>玩家名稱<i/></label>
 <div className="nickname"><UserRound size={21}/><input id="nickname" autoComplete="off" maxLength={12} value={name} onChange={e=>rename(e.target.value)} placeholder="請輸入玩家名稱"/><button type="button" title="隨機取名" onClick={()=>rename(samples[Math.floor(Math.random()*samples.length)]+Math.floor(Math.random()*100))}><Dices size={23}/></button></div>
 <button className="cobalt go" disabled={waiting}><Swords/>{waiting?'連線中…':'進入大廳'}</button>
 <div className="dualMenu">
 <button className="cobalt" type="button" onClick={practice}>單機試玩</button>
 <button className="cobalt" type="button" onClick={()=>show('heroes')}>英雄列表</button></div>
 <button className="cobalt" type="button" onClick={()=>show('guide')}><ScrollText/>遊戲指南</button>
 </form><div className="subplate"><Music panel/></div></div>
 <div className="status"><Signal size={19} color={connected?'#7de0a8':'#e6c584'}/>{connected===null?'連線中':connected?'伺服器正常':'重新連線中'}<i/><Users size={17}/>{count} / 10 人在線</div>
 <div className="version">非官方同人創作</div></>:playing?<Battle observe={observe} info={info} send={send} back={()=>back(true)} guide={()=>show('guide')} overlay={overlay}/>:<div className="hall">
 <div className="halltop"><Title/><h2>對戰大廳</h2><div className="spacer"/><span>{me.name}</span><button onClick={()=>send('logout')}><LogOut/>登出</button></div>
 <div className="hallbody"><section className="frame armies"><div className="head"><h3><Users/>在線玩家　{count} / 10</h3><button onClick={()=>show("guide")}><BookOpen/>指南</button></div>
 <div className="members">{info.players.filter(a=>a.slot==null||!active).map(a=><span key={a.id}>{a.name}{me.id===a.id?'（你）':''} · 待命</span>)}</div>
 <div className="teams">{teams.map((n,t)=><div key={t} className={'team t'+t+((active&&me.slot!=null?me.t:team)===t?' picked':'')}><button onClick={()=>choose(t)} disabled={active&&me.slot!=null}><img className="emblem" src={emblem(t)} alt=""/>{n}<small>{lineups[t].length} / 5</small>{(active&&me.slot!=null?me.t:team)===t&&<Check/>}</button>
 {lineups[t].map(p=><div key={p.id}><i style={portrait(heroes[p.hero].face)}/>{p.name} </div>)}
 {bots[t].map(u=><div key={'bot'+u.id} title={heroes[u.hero].name}><i style={portrait(u.hero)}/>電腦 · {['上路','中路','下路'][u.lane]}</div>)}
 {Array.from({length:5-lineups[t].length-bots[t].length},(_,i)=><div key={i}>空位</div>)}</div>)}</div>
 <small>{active&&me.slot!=null?'你已出戰，可隨時返回戰場。':'點軍旗換隊。人數只計真人，電腦會跟著對手換路。'}</small>
 </section>
 <section className="frame select"><div className="rosterHint"><img src={emblem(active&&me.slot!=null?me.t:team)} alt=""/><div><h3>{teams[active&&me.slot!=null?me.t:team]}</h3><small>{active&&me.slot!=null?heroes[me.hero].name:'武將帳篷 · 中立港口'}</small></div></div>
 <div className="join"><div><b>{teams[active&&me.slot!=null?me.t:team]}</b><span><Coins size={17}/>{me.slot!=null&&active?g.units.find(a=>a.owner===me.id)?.coins:info.grant} 金</span></div>
 <button className="primary" disabled={waiting||(me.slot==null&&lineups[team].length>=5)} onClick={()=>{prepareAudio();active&&me.slot!=null?back(false):show('camp')}}>{active?me.slot!=null?'返回戰場':lineups[team].length===5?'該隊已滿':'選擇武將':'選擇武將'}</button></div>
 </section></div></div>}
 {me&&!playing&&overlay==='camp'&&<Camp online team={team} setTeam={setTeam} hero={hero} pick={pick} money={info.grant} waiting={waiting} used={lineups.flat().map(a=>a.hero)} full={lineups.map(a=>a.length>=5)} exit={()=>show('')} inspect={()=>show('model')} go={()=>send('join',{hero,t:team})}/>}
 {me&&!playing&&overlay==='model'&&<div className="campBackdrop"><Gallery hero={hero} army={team} back={()=>show('camp')}/></div>}
 {overlay==='heroes'&&<Dialog title="英雄列表" close={()=>show('')}><HeroList/></Dialog>}
 {overlay==='guide'&&<Dialog title="遊戲指南" close={()=>show('')}><Guide/></Dialog>}
 {(err||(!connected&&connected!==null&&me))&&<div className="toast">{err||'連線中斷，重新連線中…'}</div>}
 </main>
}
