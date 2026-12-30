import {heroes} from './heroes.js'
import {creatures} from './creatures.js'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone as cloneRig} from 'three/examples/jsm/utils/SkeletonUtils.js'

// One atlas, one skinned draw for each visible general. Instances may share
// geometry and team materials but not bone matrices or animation clocks.
export const motions=[
 ['Stand','待機'],['Stand 2','待機二'],['Stand Ready','備戰'],['Walk','移動'],
 ['Attack','攻擊'],['Attack 2','攻擊二'],['Attack Slam','重擊'],['Spell Slam','施法'],
 ['Spell Channel','詠唱'],['Attack Walk Stand Spin','迴旋'],['Death','陣亡'],['Dissipate','消散']
]
// Seconds a fallen hero lies on the ground, then rises to heaven; how high.
export const ascent={fall:1.4,rise:3.4,high:9}
export async function loadGeneral(id=0){
 const h=heroes[id]
 const [kit,blue]=await Promise.all([
  new GLTFLoader().loadAsync(id?'/general-'+h.model+'.glb':'/nobunaga-121c.glb'),
  new T.TextureLoader().loadAsync(id?'/blue-'+h.model+'.webp':'/nobu-blue.png')
 ])
 return generalKit(kit,blue,h)
}
// Beasts, spirits and engines: same rig format, no hero data of their own.
export async function loadCreature(name){
 const c=creatures[name]
 const [kit,blue]=await Promise.all([
  new GLTFLoader().loadAsync('/general-'+name+'.glb'),
  c.team?new T.TextureLoader().loadAsync('/blue-'+name+'.webp'):null
 ])
 for(const [as,...from] of [['Stand','Birth','Walk'],['Walk','Stand'],['Attack','Stand']])if(!kit.animations.some(a=>a.name===as)){
  const twin=from.map(n=>kit.animations.find(a=>a.name===n)).find(Boolean)?.clone()
  if(twin){twin.name=as;kit.animations.push(twin)}
 }
 return generalKit(kit,blue,{creature:c,hit:.4,feet:[],period:1,move:300,walk:c.walk||300,run:c.walk||300})
}
export function generalKit(kit,blue,h=heroes[0]){
 const sample=kit.scene.getObjectByName('Nobunaga')
 const red=sample.material.map
 if(blue)blue.flipY=false
 const colors=[red,blue||red].map(map=>{
  map.colorSpace=T.SRGBColorSpace
  // The original atlas already carries painted highlights and occlusion.
  const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.55,
   emissive:0xffffff,emissiveMap:map,emissiveIntensity:.37})
  material.userData.oda=true
  return material
 })
 const clips=new Map(kit.animations.map(c=>[c.name,c]))
 const choose=name=>[name,name?.split(' ')[0],name?.includes('Spell')?'Attack Slam':null,'Attack','Stand'].find(k=>clips.has(k))
 const duration=name=>clips.get(choose(name)).duration
 // tint, glass (opacity) and scale belong to one instance.
 function create(team,{tint,glass,scale}={}){
  const mesh=cloneRig(kit.scene)
  const skin=mesh.getObjectByName('Nobunaga')
  skin.material=colors[team]
  let own=null
  if(glass||tint!=null&&tint!==0xffffff){
   own=skin.material=colors[team].clone()
   if(tint!=null){own.color.setHex(tint);own.emissive.setHex(tint)}
   if(glass){own.transparent=true;own.opacity=glass;own.alphaTest=.04;own.emissiveIntensity=.6}
  }
  skin.castShadow=skin.receiveShadow=!glass
  skin.frustumCulled=false
  const mixer=new T.AnimationMixer(mesh)
  let action=null,old=null,tag='',last=-1,turn=0
  function play(name,loop=true,speed=1,fade=.09,offset=0){
   const next=mixer.clipAction(clips.get(choose(name)))
   if(old&&old!==action)old.stop()
   if(action&&action!==next){
    if(fade>0){action.fadeOut(fade);old=action}
    else{action.stop();old=null}
   }
   next.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1)
   next.setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1)
   next.clampWhenFinished=!loop
   next.time=offset*next.getClip().duration
   if(fade>0&&action&&action!==next)next.fadeIn(fade)
   next.play()
   action=next;tag=name
   mixer.update(0)
  }
  function update(dt){
   mixer.update(dt)
   if(old&&old.getEffectiveWeight()===0){old.stop();old=null}
  }
  // A fallen hero turns to light: his own copy of the material, brighter and thinner.
  let ghost=null
  function fade(k){
   if(!k){if(ghost){skin.material=ghost.plain;ghost.dispose();ghost=null;skin.castShadow=!glass}return}
   if(!ghost){const plain=skin.material;ghost=plain.clone();ghost.plain=plain;ghost.transparent=true;skin.material=ghost;skin.castShadow=false}
   ghost.opacity=(ghost.plain.opacity??1)*(1-k);ghost.alphaTest=.55*(1-k);ghost.emissiveIntensity=.37+.75*k
  }
  let landed=false
  function pose(a,u,dt,time){
   mesh.rotation.y=a.angle+Math.PI
   landed=false
   const alt=a.alternate&&clips.has('Walk Alternate')
   if(!u.hp){
    if(a.rise>0){if(tag!=='Dissipate'&&clips.has('Dissipate'))play('Dissipate',false,duration('Dissipate')/ascent.rise,.2)}
    else if(tag!=='Death'&&tag!=='Dissipate')play('Death',false,Math.max(1,duration('Death')/ascent.fall),.055)
   }else if(a.spin){
    if(tag!=='Attack Walk Stand Spin')play('Attack Walk Stand Spin',true,1,.055)
   }else if(a.attack>time&&a.attack!==last){
    last=a.attack
    const name=a.castUntil===a.attack?a.castName:alt&&clips.has('Attack Alternate')?'Attack Alternate':(++turn%2?'Attack':'Attack 2')
    const casting=a.castUntil===a.attack
    const combo=casting&&a.ability==='qh09T'
    play(name,combo,combo?1.6:casting?a.castSpeed||1:1,.045)
   }else if(a.attack>time&&a.castUntil===a.attack&&a.ability==='qh09T'&&a.attack-time<.46){
    if(tag!=='Attack Slam')play('Attack Slam',false,duration('Attack Slam')/.46,.04)
   }else if(!action||tag==='Death'||tag==='Dissipate'||a.attack<=time||(tag==='Attack Walk Stand Spin'&&a.castUntil!==a.attack)||(a.run>.38&&a.castUntil!==a.attack&&action.time>=h.hit)){
    let name=a.run>(tag.startsWith('Walk')?.15:.34)?'Walk':u.focus!=null?'Stand Ready':'Stand'
    if(alt&&clips.has(name+' Alternate'))name+=' Alternate'
    if(tag!==name||action.loop===T.LoopOnce)play(name,true,1,tag==='Death'||tag==='Dissipate'?0:.085)
    if(name.startsWith('Walk')){
     const ref=u.fast?h.run:h.walk
     const speed=(h.creature?Math.min(2,Math.max(.6,300/(ref*(scale||1)))):h.move/ref)*(a.speedRatio??(u.fast?1.5:1))
     action.timeScale=speed
     const start=action.time,end=start+dt*speed
     landed=h.feet.some(t=>start<t&&end>=t||start<t+h.period&&end>=t+h.period)
    }
   }
   update(dt)
  }
  // The map draws every unit at its own scale. The 23 older rigs were tuned by eye.
  return {size:h.creature?(scale||1)/1.2:h.legion?Math.min(1.25,Math.max(.8,h.scale/1.2)):1,mesh,skin,play,pose,update,duration,fade,team:t=>skin.material=colors[t],tall:h.creature?.high,
   get landed(){return landed},get phase(){return action?.time??0},
   get current(){return tag},
   dispose(){fade(0);own?.dispose();mixer.stopAllAction();mixer.uncacheRoot(mesh);skin.skeleton.dispose()}}
 }
 return {create,names:[...clips.keys()],dispose(){
  sample.geometry.dispose();sample.material.dispose();sample.skeleton.dispose()
  for(const m of colors){m.map.dispose();m.dispose()}
  red.image?.close?.()
 }}
}
