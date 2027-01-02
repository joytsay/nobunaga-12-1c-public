'use client'
import {useEffect,useState,useRef,useSyncExternalStore} from 'react'
import {Volume2,VolumeX,Maximize,Minimize,ScrollText,BookOpen,Users,UserRound,Dices,LogOut,Coins,Swords,X,Signal,ChevronLeft,Check,Heart,Footprints,Box,RotateCcw,Play,Pause} from 'lucide-react'
import {heroes,portrait,teams,defaultHero,canJoin,emblem,campNames,free} from '../lib/heroes'
import Battle from './battle'
import {connectStudio} from '../lib/studio'
import {castMotion} from '../lib/techniques'
import {newer,unpackRoom,acknowledge,rulesVersion} from '../lib/roomwire'
import {nextSync} from '../lib/steering'
import {roomTiming} from '../lib/movement'
import {training} from '../lib/practice'
import {createReel,highlights} from '../lib/reel'
import {gameVersion} from '../lib/version'
import {changelog} from '../lib/changelog'
import {prepareAudio,sound,greet} from '../lib/sound'
import {startMusic,toggleMusic,watchMusic,musicOn} from '../lib/music'

const samples=['風林火山','風之旅人','雲間鶴','真田丸','月下行者','雪國浪人','山嵐','甲斐之虎','曉之影','春日山','流星','霜夜']
function Title(){
 return <h1 className="gameTitle" aria-label="《信長之野望》12.1c"><span className="wordmark"><span>《</span>信長之野望<span>》</span></span><span className="edition">12.1c</span></h1>
}
function Snow(){
 return <div className="snow" aria-hidden>{Array.from({length:75},(_,i)=><i key={i} style={{left:i*43%110+'%',animationDelay:(-i*3.16%15)+'s',animationDuration:(7+i*7%12)+'s',width:(i%3+1)+'px',height:(i%3+1)+'px'}}/>)}</div>
}
function Music({panel=false}){
 const on=useSyncExternalStore(watchMusic,musicOn,()=>false),[full,fs]=useState(false)
 useEffect(()=>{let fn=()=>fs(!!document.fullscreenElement);document.addEventListener('fullscreenchange',fn);return ()=>document.removeEventListener('fullscreenchange',fn)},[])
 return <div className="utils"><button data-music title={on?'關閉音樂':'開啟音樂'} onClick={toggleMusic}>{on?<Volume2/>:<VolumeX/>}{panel&&(on?'關閉音樂':'開啟音樂')}</button><button title={full?'退出全螢幕':'全螢幕'} onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen?.()}>{full?<Minimize/>:<Maximize/>}{panel&&(full?'退出全螢幕':'全螢幕')}</button></div>
}
function Dialog({title,close,children,large}){
 useEffect(()=>{let h=e=>{if(e.key==='Escape')close()};window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[close])
 return <div className="veil" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section className={'frame dialog '+(large?'large':'')} role="dialog" aria-label={title} aria-modal="true"><div className="head"><h2>{title}</h2><button className="clear" title="關閉" onClick={close}><X/></button></div>{children}</section></div>
}
// Who is playing, shown over the running match.
function Roster({info,leave,waiting}){
 const idle=info.players.filter(p=>p.slot==null)
 return <div className="armies fieldRoster"><div className="teams">{teams.map((n,t)=><div key={t} className={'team t'+t}><h3><img className="emblem" src={emblem(t)} alt=""/>{n}</h3>
  {info.game.units.filter(u=>u.kind==='hero'&&u.t===t).sort((a,b)=>!a.owner-!b.owner).map(u=>{const p=info.players.find(p=>p.id===u.owner);return <div key={u.id}><i style={portrait(heroes[u.hero].face)}/><span><b>{p?p.name+(p.id===info.me?'（你）':''):'電腦'}</b>　{heroes[u.hero].name}</span><small>{u.level} 級</small></div>})}
 </div>)}</div>
 {idle.length>0&&<div className="members">{idle.map(p=><span key={p.id}>{p.name} · 待命</span>)}</div>}
 <button className="leaveMatch" disabled={waiting} onClick={leave}><LogOut/>登出並離開戰局</button></div>
}
// Release notes from lib/changelog.js: each version's commit message.
function ChangeLog(){return <div className="changeLog">{changelog.map(({version,title,body})=><section key={version}>
 <h3>v{version}{version===gameVersion&&<small>目前版本</small>}</h3><p className="logTitle">{title}</p><pre>{body}</pre></section>)}</div>}
// Recent online matches, newest first: start time, player, minutes played, hero and K/D/A.
function History({load}){
 const [rows,setRows]=useState(null),[failed,fail]=useState(false)
 useEffect(()=>{load().then(setRows,()=>fail(true))},[load])
 const when=ms=>new Date(ms).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
 const mins=ms=>ms<60000?Math.max(1,Math.round(ms/1000))+' 秒':Math.round(ms/60000)+' 分'
 if(failed)return <div className="history"><p>暫時無法取得紀錄，請稍後再試。</p></div>
 if(!rows)return <div className="history"><p>讀取中…</p></div>
 if(!rows.length)return <div className="history"><p>還沒有對戰紀錄。</p></div>
 return <div className="history"><table><thead><tr><th>時間</th><th>玩家</th><th>時長</th><th>武將</th><th>K / D / A</th><th>結果</th></tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i}><td>{when(r.at)}</td><td>{r.name}</td><td>{mins(r.dur)}</td><td>{heroes[r.hero]?.name||'—'}</td><td>{r.k} / {r.d} / {r.a}</td><td className={r.won==null?'':r.won?'win':'lose'}>{r.won==null?'中離':r.won?'勝':'敗'}</td></tr>)}</tbody></table></div>
}
export function Guide(){return <div className="guide">
 <h3>目標</h3><p>跟著我方士兵推進，攻破任一路的兩座塔以解除敵方本陣護盾，再帶著士兵摧毀敵方本陣（沒有我方士兵在旁時，英雄對本陣傷害大減）。</p>
 <h3>操作</h3><ul>
  <li><b>滑鼠</b>左鍵選取，右鍵移動或攻擊目標；點小地圖派武將前往，拖曳小地圖移動視角。</li>
  <li><b>按鍵</b>W E R T 技能（需目標時再按左鍵，右鍵取消），A 攻擊，S/H 停止，O 技能書，B 商店，A 後點地面為邊走邊打，1～6 或數字鍵盤 7 8 4 5 1 2 用物品，方向鍵移動。</li>
  <li><b>手機</b>左側搖桿移動，點敵人或「攻擊」追擊；攻擊鈕旁的技能圈點一下自動施放，拖曳瞄準、放開施放，拖回中央取消。可橫向遊玩。</li>
  <li><b>鏡頭</b>鎖定跟隨武將，滾輪或雙指縮放；鏡頭選單的鎖頭可解除鎖定，拖曳旋轉；C 切換視角，V 全圖，F 重設。綠線是技能範圍，紅線是敵塔射程。</li>
 </ul>
 <h3>成長</h3><ul>
  <li><b>升級</b>擊倒或助攻得經驗；開場有 1 點，每升一級再得 1 點，技能要先學才能用；點「＋」進入學習畫面（O 後按 W E R T）；已解鎖技能全滿後才能點黃十字加屬性。</li>
  <li><b>召喚</b>雜賀眾等召喚部隊預設跟著武將；左鍵拖曳（手機長按後拖曳）框選或點「指揮部隊」，再點地面或敵軍下令。</li>
  <li><b>說明</b>長按任何按鈕（不拖曳）可看說明。</li>
  <li><b>商店</b>起始 500 金，每秒 +6。按 B 開店；最多帶 6 件，裝備帶著即生效，有主動效果的按 1～6 使用。合成裝備會扣掉身上和配送途中的材料，只付差額；開店時點自己的物品可賣出，得八成價：馬匹從溫泉來收，等馬時物品照常生效，再點一下取消；馬匹回到溫泉才入帳。長按物品欄的裝備會浮起，拖到或點選另一格即可換位置。</li>
  <li><b>回復</b>靠近本陣加快回血，陣亡約 8 秒後重生。</li>
 </ul>
 <h3>模式</h3><ul>
  <li><b>對戰</b>輸入暱稱進大廳，選軍與武將，最多五對五，空位由電腦補上。</li>
  <li><b>單機</b>一對一練習，入門難度較易；P 暫停，可調速或重開。</li>
 </ul>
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
   <div className="heroFactions">{campNames.map((name,side)=>{
    const group=heroes.filter(h=>h.side===side)
    return <section key={name} aria-label={name} className={'factionList side'+side}>
     <h3><img className="emblem" src={emblem(side)} alt=""/>{name}<span>{group.length} 位{free(side)?'共用':'專屬'}</span></h3>
     <p>{side===3?'本站自創角色，兩軍皆可選用':side===2?'兩軍皆可從港口招募':<>加上共用武將，共可選 {heroes.filter(h=>canJoin(h.face,side)).length} 位</>}</p>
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
    <div><h3>{hero.name}</h3><small>{free(hero.side)?(hero.side===2?'中立武將':campNames[hero.side])+' · 兩軍共用':teams[hero.side]+'專屬'}{hiddenSwordsmen.has(hero.id)&&' · 原版隱藏劍豪'}</small>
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
 const [engine]=useState(()=>training(hero,team,easy,roundSeed,true))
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
   setReady(false);game.current=training(hero,team,easy,roundSeed+round+1,true)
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
 const h=heroes[hero],neutral=free(h.side),crew=h.side===2?'中立武將':campNames[h.side]
 const [skill,peek]=useState(null)
 const chosen=skill==null?null:h.skills[skill]
 const roll=useRef(null)
 const select=i=>{
  const side=heroes[i].side
  if(!free(side)&&side!==team)setTeam(side)
  pick(i);peek(null);greet(heroes[i].name)
 }
 // A random general for one army: its own and the neutral ones, never the same twice running.
 const lots=side=>full[side]&&side!==team?[]:heroes.filter(a=>(a.side===side||free(a.side))&&!used.includes(a.face)&&a.face!==hero)
 const draw=side=>{
  const pool=lots(side),a=pool[Math.floor(Math.random()*pool.length)]
  if(!a)return
  if(side!==team)setTeam(side)
  pick(a.face);peek(null);greet(a.name)
  requestAnimationFrame(()=>roll.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'}))
 }
 const change=t=>{
  if(t!==team)setTeam(t)
  select(defaultHero(t))
 }
 return <div className="campBackdrop"><section className="campBoard" aria-label="武將選擇">
 <div className="campTop"><button onClick={exit}><ChevronLeft size={15}/>{online?'大廳':'返回'}</button><b>信長之野望 12.1c</b><span><img src="/coin.webp" alt="金"/>{money}</span></div>
 <div className="campField">
 <div className="campMap"><img alt="" src="/encampment.webp"/></div>
 <div className="campMarks">
 <button className={'marker fort'+(neutral?'':' active')} aria-label="武將帳篷" onClick={()=>change(team)}>武將帳篷</button>
 <button className={'marker port'+(h.side===2?' active':'')} aria-label="中立港口" onClick={()=>select(heroes.find(a=>a.side===2).face)}>中立港口</button></div>
 <nav>{teams.map((n,t)=><button key={n} disabled={full[t]&&team!==t} onClick={()=>neutral?setTeam(t):change(t)} aria-pressed={team===t}><img className="emblem" src={emblem(t)} alt=""/>{n}{full[t]?'（已滿）':''}</button>)}</nav>
 <div className="greenRing"/><div className="campActor"><CampActor key={hero} hero={hero} team={team} skill={skill}/></div>
 <button className="inspectUnit" onClick={inspect}><Box size={15}/>查看模型</button>
 <div className="campTip">{neutral?crew+'可加入兩軍，點上方旗幟換隊':'點武將頭像選角，點技能預覽動作'}</div>
 </div>
 <section className="campDeck">
 <div className="campReport"><img className="miniArt" alt="戰場地圖" src="/camp-map.webp"/>
 <div className="briefStats"><strong>{h.name}</strong>
 <small>{crew} · {h.range===83?'近戰':'遠程'}</small>
 <div><img alt="生命" src="/power.webp"/>{h.hp}<span>法力 {h.mp}</span></div>
 </div><img className="badgeArt" alt={crew} src={emblem(h.side)}/>
 </div>
 <div className="skillStrip" aria-label="技能動作預覽">
 {h.slots.map(({key,i,skill:s})=><button aria-pressed={skill===i} key={s.id} onClick={()=>peek(skill===i?null:i)}><em>{key}</em><span>{s.name}{s.passive?'（被動）':''}</span></button>)}
 </div>
 <div className="campList">
 {chosen&&<div className="campSkill" role="status"><b>{chosen.name}　{chosen.passive?'被動':chosen.cost[0]+' 法力　'+chosen.cd[0]+' 秒'}</b><p>{chosen.tips[0]}</p></div>}
 <section className="campRoll" ref={roll} aria-label={heroes.length+' 位武將'}>
 {campNames.map((name,side)=>{
  const group=heroes.filter(a=>a.side===side)
  return <div className={'company side'+side} key={side} role="group" aria-label={name+'武將 '+group.length+' 位'}>
   <b><img className="emblem" src={emblem(side)} alt=""/>{name}<small>{group.length} 位</small></b>
   <div>{side<2&&<button className="luck" disabled={!lots(side).length} aria-label={name+'隨機武將'} title="隨機選擇武將" onClick={()=>draw(side)}><i aria-hidden="true">?</i><span>隨機</span></button>}{group.map(a=>{
    const taken=used.includes(a.face),locked=!free(side)&&full[side]&&side!==team
    return <button key={a.id} disabled={taken||locked} aria-label={a.name} title={a.name} aria-pressed={hero===a.face} onClick={()=>select(a.face)}>
     <img alt="" src={'/btn-'+a.art+'.png'}/><span>{taken?'已出陣':locked?'已滿':a.name}</span>
    </button>
   })}</div>
  </div>
 })}
 </section>
 </div>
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
function CombatReel({leave}){
 const canvas=useRef(null),hud=useRef(null),reel=useRef(null)
 const [loaded,ready]=useState(false),[error,fail]=useState(false)
 const [[index,hold],choose]=useState([0,false])
 const clip=highlights[index],hero=heroes[clip.hero]
 useEffect(()=>{
  const stop=new AbortController(),noop=()=>{}
  const playback=createReel((i,freeze)=>choose([i,freeze]))
  reel.current=playback
  const mini=document.createElement('canvas')
  mini.width=336;mini.height=210
  const state={current:{info:playback.info,reel:playback,blocked:true,training:true,mode:noop,progress:noop,measure:noop,send:noop,dismiss:noop,selectSquad:noop,failed:()=>fail(true)}}
  import('../lib/field3d').then(({mountField})=>{
   if(!stop.signal.aborted)return mountField(canvas.current,hud.current,mini,state,()=>ready(true),stop.signal)
  }).catch(()=>{if(!stop.signal.aborted)fail(true)})
  return ()=>stop.abort()
 },[])
 return <main className="combatReel angled">
  <canvas ref={canvas} className="world" aria-label="絕招演示戰場"/>
  <canvas ref={hud} className="labels" aria-hidden="true"/>
  <button onClick={leave} className="reelBack"><ChevronLeft size={18}/>單機試玩</button>
  {error||!loaded?<p role="status">{error?'戰場載入失敗，請重新整理':'正在載入戰場…'}</p>:
   <section aria-label="絕招演示控制">
    <div><img src={'/btn-'+hero.art+'.png'} alt=""/><div><small>{hero.name}　{clip.skill.key}</small><h2>{clip.skill.name}</h2></div></div>
    <nav>
     <button aria-label="上一招" onClick={()=>reel.current.select(index-1,hold)}><ChevronLeft size={21}/></button>
     <button onClick={()=>reel.current.select(index,!hold)}>{hold?<Play size={17}/>:<Pause size={17}/>}{hold?'連播':'定格'}</button>
     <button aria-label="重新播放這一招" onClick={()=>reel.current.select(index)}><RotateCcw size={18}/></button>
     <button aria-label="下一招" onClick={()=>reel.current.select(index+1,hold)}><ChevronLeft size={21} style={{transform:'rotate(180deg)'}}/></button>
    </nav>
   </section>}
 </main>
}

export function Dojo({exit}){
 useEffect(startMusic,[])
 const [live,start]=useState(false),[team,setTeam]=useState(0),[hero,pick]=useState(0)
 const [easy,setEasy]=useState(true),[seed,rotate]=useState(0)
 const [effects,setEffects]=useState(()=>typeof location!=='undefined'&&new URLSearchParams(location.search).has('effects'))
 const [gallery,show]=useState(()=>typeof location!=='undefined'&&new URLSearchParams(location.search).has('model'))
 function inspect(active){
  const url=new URL(location.href)
  if(active)url.searchParams.set('model','1')
  else url.searchParams.delete('model')
  history.replaceState({},'',url)
  show(active)
 }
 if(effects)return <CombatReel leave={()=>{
  const url=new URL(location.href);url.searchParams.delete('effects');history.replaceState({},'',url);setEffects(false)
 }}/>
 if(gallery)return <Gallery army={team} hero={hero} back={()=>inspect(false)}/>
 return live?<Drill hero={hero} team={team} easy={easy} roundSeed={seed} leave={count=>{start(false);rotate(x=>x+count)}}/>:<Briefing easy={easy} setEasy={setEasy} team={team} setTeam={setTeam} hero={hero} pick={pick} inspect={()=>inspect(true)} go={()=>start(true)} exit={exit}/>
}

export default function Page(){
 const [mode,setMode]=useState(null)
 useEffect(startMusic,[])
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
 const loadHistory=useRef(async()=>{
  const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'history',key:key.current}),signal:AbortSignal.timeout(8000)})
  if(!res.ok)throw Error()
  return (await res.json()).history||[]
 }).current
 async function send(type,extra={}){
  let locked=['login','join','logout'].includes(type)
  if(locked)wait(true)
  const sent=performance.now()/1000,wire=link.current
  if(type==='drive'||type==='move'||type==='hold'){
   // Coalesce only unsent steering. An old turn must never replace a
   // release, click-to-move, attack order or a new seat's first input.
   wire.queued=null
   if(type==='drive'&&wire.command?.type==='drive'&&wire.drives>=2){
    wire.queued={extra,at:sent}
    return
   }
   wire.seq=Math.max(wire.seq+1,Date.now()*100)
   extra={...extra,seq:wire.seq}
   wire.command={...extra,type,at:sent}
   wire.inputs.push(wire.command)
   if(wire.inputs.length>32)wire.inputs.shift()
   if(type==='drive')wire.drives++
  }
  if(locked||type==='cast')wire.queued=null
  wire.lastSend=sent
  const base=state.current
  const delta=base.game&&base.me&&Number.isFinite(base.now)&&!wire.full&&sent-(wire.lastFull||0)<1.6
  pending.current++
  try{
   const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...extra,type,key:key.current,wire:2,rules:rulesVersion,knownRev:delta?base.rev:undefined,knownTime:delta?base.now:undefined}),signal:AbortSignal.timeout(type==='sync'&&base.link?2600:8000)})
   if(!res.ok)throw Error()
   const msg=await res.json()
   online(true)
   if(msg.unchanged)return
   // Drop obsolete polls before cloning and replaying an entire arena.
   if((type==='sync'||extra.seq)&&!msg.error&&!newer(state.current,msg))return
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
  finally{
   pending.current--;if(locked)wait(false)
   if(type==='drive'){
    wire.drives--
    const turn=wire.queued
    if(turn&&wire.drives<2){
     wire.queued=null
     if(performance.now()/1000-turn.at<.48&&state.current.link&&!state.current.game.winSide)
      void send('drive',turn.extra)
    }
   }
  }
 }
 useEffect(()=>{
  key.current=sessionStorage.getItem('frost')||crypto.randomUUID()
  sessionStorage.setItem('frost',key.current)
  rename(localStorage.getItem('lastName')||'')
  let stopped=false,id
  function poll(){
   if(stopped)return
   const wire=link.current,s=state.current
   if(playing&&!s.game?.winSide){
    // Advance the schedule by send time. A slow response can't hold the
    // next read hostage. Inputs count toward the same two-request budget.
    const rtt=s.link?.timing.rtt??.15
    const delay=()=>nextSync(performance.now(),wire.lastSend,pending.current,rtt)
    if(!delay())void send('sync')
    id=setTimeout(poll,delay()||100)
   }else{
    if(!pending.current)void send('sync')
    id=setTimeout(poll,s.me?(s.game&&!s.game.winSide?950:1500):6000)
   }
  }
  poll();return()=>{stopped=true;clearTimeout(id);link.current.queued=null}
 },[info.me,playing,!!g?.winSide])
 const active=g&&!g.winSide
 const lineups=[0,1].map(t=>active?info.players.filter(p=>p.t===t):[])
 const bots=[0,1].map(t=>active&&!playing?g.units.filter(u=>u.kind==='hero'&&u.t===t&&!u.owner):[])
 return <main className={playing?'playing':me?'entered':'login'}>
 {!playing&&<><div className="wallpaper" role="img" aria-label="冰封高塔與左側的織田信長"/><Snow/></>}
 {/* Only on the first screen (name entry), not in the lobby or any dialog. */}
 {!playing&&!me&&(!overlay||overlay==='log')&&<button type="button" className="versionTag menuVersion" title="查看更新紀錄" aria-label={'版本 v'+gameVersion+'，查看更新紀錄'} onClick={()=>show('log')}>v{gameVersion}<ScrollText aria-hidden="true"/></button>}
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
 <button type="button" className="status" title="查看最近對戰紀錄" onClick={()=>show('history')}><Signal size={19} color={connected?'#7de0a8':'#e6c584'}/>{connected===null?'連線中':connected?'伺服器正常':'重新連線中'}<i/><Users size={17}/>{count} / 10 人在線<ScrollText size={14}/></button>
 <div className="version">非官方同人創作</div></>:playing?<Battle observe={observe} info={info} send={send} back={()=>back(true)} roster={()=>show('players')} guide={()=>show('guide')} overlay={overlay}/>:<div className="hall">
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
 {playing&&overlay==='players'&&<Dialog title={'目前玩家　'+count+' / 10'} close={()=>show('')}><Roster info={info} leave={()=>send('logout')} waiting={waiting}/></Dialog>}
 {overlay==='heroes'&&<Dialog title="英雄列表" close={()=>show('')}><HeroList/></Dialog>}
 {overlay==='guide'&&<Dialog title="遊戲指南" close={()=>show('')}><Guide/></Dialog>}
 {overlay==='log'&&<Dialog title="更新紀錄" close={()=>show('')}><ChangeLog/></Dialog>}
 {overlay==='history'&&<Dialog title="最近對戰" close={()=>show('')}><History load={loadHistory}/></Dialog>}
 {(err||(!connected&&connected!==null&&me))&&<div className="toast">{err||'連線中斷，重新連線中…'}</div>}
 </main>
}
