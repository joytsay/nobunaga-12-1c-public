// The selection stage, software renderer and WebGL battlefield all share
// these world-space effects. Timings reflect the host's damage pulses.
import {techniques} from './techniques.js'
import {brushesFor} from './fxbrush.js'
import {drawFire} from './firefx.js'
import {drawBlade} from './bladefx.js'
import {drawSpirit} from './spiritfx.js'
import {drawStorm} from './stormfx.js'
import {sc} from './valley.js'
import {reach} from './ranges.js'

const durations={leap:.92,skycut:1.48,flurry:1.18,aurora:1.5,swallow:.48,shot:.46,lightning:.55,
 thorns:.79,storm:.88,meteor:.9,rain:.93,heal:1.05,smoke:.85,shield:1.25,boomerang:1.04,hook:.64,
 trap:.5,tornado:.24,orbs:.72,cyclone:1.04,bomb:.51,fissure:1.02,pillar:.33,mine:1,trail:.62,wheel:1.06}
const pulseTime={leap:1.1,meteor:.60,rain:.98,cyclone:1.04,bomb:1.12,fissure:.95,pillar:1.15,
 mine:.87,thorns:.79,aurora:1,tornado:.68,orbs:.53,flurry:.46,ambush:.46}
const renderers=new Map()
function register(draw,names){
 for(const name of names.split(' '))renderers.set(name,draw)
}
register(drawFire,'cyclone wheel rain meteor pillar bomb fissure trail leap mine')
register(drawBlade,'shot hook siphon recall wave fang greatFang rush flash thrust arrow poison swallow boomerang flameArrow crescent frenzy parry ambush flurry chain skycut launch barrage triple fan arrows')
register(drawSpirit,'heal aurora blessing shield haste transform scope smoke sleep trap web mirror summon reinforce blink roar strength tornado leaves petals stars')
register(drawStorm,'thorns lightning storm orbs')

export function visual(f,from,p,t){
 const spec=techniques[f.skill],k=spec.kind
 const duration=f.preview?Math.max(1.1,durations[k]||0):f.pulse?(pulseTime[k]||.58):(durations[k]||.88)
 const radius=k==='cyclone'?sc*reach(2,2):k==='thorns'?sc*reach(2,1):
  k==='meteor'?5.5:Math.min(13,Math.max(1.35,(f.radius||55)*sc))
 const seed=((f.end||0)*313+(f.from||0)*971+spec.color*17+(f.remaining||0))|0
 return {spec,f,from,p,t,duration,radius,seed}
}

export function drawSkill(ctx,camera,w,h,q,t,small){
 if(t<0||t>=1||!w||!h)return
 const d=brushesFor(ctx,camera,w,h,q,t,small)
 const visible=v=>{
  const {x,y,s}=d.project(v),margin=s*(d.reach+7)
  return s&&x>=-margin&&y>=-margin&&x<=w+margin&&y<=h+margin
 }
 if(!visible(d.p)&&!visible(d.o)&&!visible(d.travel(t)))return
 ctx.save()
 ctx.globalCompositeOperation='source-over'
 ctx.globalAlpha=1
 renderers.get(d.k)(d)
 ctx.restore()
}
