// States that stay on a warrior for as long as a buff runs, and the marks his
// blows leave in the ground. 本多忠勝 follows the recorded 12.5c match: 戰國最強
// wraps him in lightning, lights his eyes and cracks the earth with every hit.
import * as T from 'three'
import {height,sc} from './valley.js'
const V=T.Vector3,clamp=T.MathUtils.clamp
const noise=n=>{const s=Math.sin(n*127.1+3.7)*43758.5453;return s-Math.floor(s)}
// The eyes, seen from the head bone of his model.
const sight={bone:'Joint_2',eyes:[[-.064,.07,.165],[.021,.07,.173]]}
const running=(u,id,tick)=>u.buffs?.find(b=>b.id===id&&b.end>tick)

function canvasMap(size,paint){
 const c=document.createElement('canvas');c.width=c.height=size
 paint(c.getContext('2d'),size)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
}
// Forked fissures from the point of impact: pale torn edge below, dark gap on top.
function fissures(x,size){
 const mid=size/2,lines=[]
 let seed=5
 const grow=(px,py,a,r,w,deep)=>{
  const path=[[px,py,w]];let left=r,turn=noise(seed++)<.5?.62:-.62
  while(left>0){
   const step=size*(.03+.05*noise(seed++))
   turn=-turn*(.6+.4*noise(seed++));const b=a+turn;px+=Math.cos(b)*step;py+=Math.sin(b)*step;left-=step
   path.push([px,py,w*Math.max(.12,left/r)])
   if(deep<2&&noise(seed++)<.5)grow(px,py,a+(noise(seed++)<.5?-1:1)*(.8+.5*noise(seed++)),Math.min(left,size*.16)*(.6+.4*noise(seed++)),w*.7,deep+1)
  }
  lines.push(path)
 }
 for(let i=0;i<10;i++)grow(mid,mid,i*2*Math.PI/10+noise(i+40)*.4,size*(.3+.15*noise(i+70)),size*.021,0)
 // Broken plates between the main gaps.
 for(const [n,k] of [[9,.13],[13,.25]]){const ring=[];for(let i=0;i<=n;i++){const a=i%n*2*Math.PI/n,d=size*k*(.8+.45*noise(i%n+n*9));if(noise(i+n*3)<.22&&ring.length>1){lines.push(ring.splice(0))}ring.push([mid+Math.cos(a)*d,mid+Math.sin(a)*d,size*.009])}if(ring.length>1)lines.push(ring)}
 const dust=x.createRadialGradient(mid,mid,0,mid,mid,mid*.72)
 dust.addColorStop(0,'rgba(24,17,11,.72)');dust.addColorStop(.45,'rgba(36,27,18,.34)');dust.addColorStop(1,'rgba(40,30,20,0)')
 x.fillStyle=dust;x.fillRect(0,0,size,size);x.lineCap='round'
 for(const [colour,wide,dx,dy] of [['rgba(150,137,118,.6)',2.1,-1.6,-1.6],['rgba(70,54,40,.95)',1.7,1,1],['rgba(9,6,4,1)',1.15,0,0]]){
  x.strokeStyle=colour
  for(const path of lines)for(let i=1;i<path.length;i++){
   const [ax,ay]=path[i-1],[bx,by,w]=path[i]
   x.lineWidth=Math.max(1,w*wide);x.beginPath();x.moveTo(ax+dx,ay+dy);x.lineTo(bx+dx,by+dy);x.stroke()
  }
 }
}
function gleamMap(x,size){
 const m=size/2,g=x.createRadialGradient(m,m,0,m,m,m)
 g.addColorStop(0,'#fff');g.addColorStop(.16,'#dff0ff');g.addColorStop(.4,'rgba(84,140,255,.55)');g.addColorStop(1,'rgba(20,50,255,0)')
 x.fillStyle=g;x.fillRect(0,0,size,size)
}

export const crackLife={hold:5,fade:2.5}
export function warStates(scene,small,war){
 const live=new Map(),held=new Map(),most=small?8:16,grid=small?6:10
 let cracks=[],rage=[],crackMap,gleam
 function crack(x,z,r,t){
  // Blow upon blow on one spot renews the same crack instead of blackening it.
  const near=cracks.find(q=>Math.hypot(q.x-x,q.z-z)<.7&&q.r>=r-.01)
  if(near){near.t=t-.2;return}
  let q=cracks.length<most?null:cracks.reduce((a,b)=>a.t<b.t?a:b)
  if(!q){
   crackMap??=canvasMap(small?256:512,fissures)
   const shape=new T.PlaneGeometry(1,1,grid,grid)
   q={mesh:new T.Mesh(shape,new T.MeshLambertMaterial({map:crackMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))}
   q.mesh.renderOrder=1;q.mesh.frustumCulled=false;q.mesh.receiveShadow=true;cracks.push(q);scene.add(q.mesh)
  }
  Object.assign(q,{x,z,r,t})
  const at=q.mesh.geometry.attributes,turn=noise(x*3.1+z*7.7)*6.283,c=Math.cos(turn),s=Math.sin(turn)
  for(let i=0;i<at.position.count;i++){
   const u=(at.uv.getX(i)-.5)*2*r,v=(.5-at.uv.getY(i))*2*r,px=x+u*c-v*s,pz=z+u*s+v*c
   at.position.setXYZ(i,px,height(px,pz)+.05,pz);at.normal.setXYZ(i,0,1,0)
  }
  at.position.needsUpdate=at.normal.needsUpdate=true
 }
 const spot=(x,z,y=.06)=>[x,height(x,z)+y,z]
 // The blow of a charged warrior: a ring of sparks, forked light and a cracked floor.
 function blow(u,p,t,tick){
  if(!running(u,'qa07T',tick))return
  war?.play('thunderclapcaster',spot(p.x,p.z),t,{seed:Math.round(p.x*97+t*31)})
  crack(p.x,p.z,2.1,t)
 }
 // 赤雷擊: the spear is driven into the ground. Red lightning, dust and a wide crack.
 function cast(f,from,t){
  if(f.skill!=='qa07E'||f.preview)return
  war?.play('thunderclapcaster',spot(from.x,from.z),t,{hue:[1,.26,.2],seed:3})
  const r=(f.radius||350/3)*sc
  for(let i=0,n=3;i<n;i++){const a=i*6.283/n+.5;war?.play('demonboltimpact',spot(from.x+Math.cos(a)*r*.55,from.z+Math.sin(a)*r*.55,.5),t+.06*i,{seed:i})}
  crack(from.x,from.z,Math.min(3.4,r*.8),t)
 }
 // 毫髮無傷 and 奮起 are drawn by their own buffs, so that they last and walk along.
 const holds=f=>(f.skill==='qa07W'||f.skill==='qa07P')&&!f.preview&&!!war?.ready
 function lights(s){
  if(s.eyes)return
  gleam??=canvasMap(64,gleamMap)
  const make=(w,h)=>{const m=new T.Sprite(new T.SpriteMaterial({map:gleam,side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));m.scale.set(w,h,1);m.renderOrder=5;scene.add(m);return m}
  s.eyes=sight.eyes.map(()=>make(.4,.23));s.halo=make(2.3,2.7)
 }
 function drop(s){for(const m of [...s.eyes||[],...s.halo?[s.halo]:[]]){scene.remove(m);m.material.dispose()}}
 const world=new V()
 function update(time,actors,tick){
  for(const q of cracks){const age=time-q.t;q.mesh.visible=age>=0&&age<crackLife.hold+crackLife.fade;q.mesh.material.opacity=clamp(age*9,0,1)*clamp((crackLife.hold+crackLife.fade-age)/crackLife.fade,0,1)}
  if(!actors)return
  for(const [id,a] of actors){
   const u=a.last;if(!u?.buffs||!a.general)continue
   const on=u.hp>0&&a.root.visible,foot=a.root.position
   const charged=on&&running(u,'qa07T',tick),shell=on&&running(u,'qa07W',tick)
   let s=live.get(id)
   if(charged){
    if(!s)live.set(id,s={next:time+1.1,at:[0,0,0]})
    lights(s);s.seen=time
    s.at[0]=foot.x;s.at[1]=foot.y-.05;s.at[2]=foot.z
    // The short run of bare arcs that follows the burst, again and again.
    if(time>=s.next){const n=war?.play('purgebufftarget',s.at,time,{from:31,to:58,seed:Math.round(time*17)+id,yaw:noise(time)*6.283})||0;s.next=time+(n||1)*.32+noise(time+2)*.2}
    const beat=.7+.3*noise(Math.floor(time*22)+id*5),low=clamp((charged.end-tick)/12,0,1)
    const head=s.head??=a.general.mesh.getObjectByName(sight.bone)
    s.eyes.forEach((m,i)=>{
     head?.updateWorldMatrix(true,false);m.position.copy(head?head.localToWorld(world.fromArray(sight.eyes[i])):foot)
     m.material.opacity=low*beat;m.visible=true
    })
    s.halo.position.set(foot.x,foot.y+1.05,foot.z);s.halo.material.opacity=.28*beat*low
   }
   // 奮起: a flare of rage that walks along.
   const fury=on&&running(u,'qa07P',tick)
   if(fury&&a.fury!==fury.end){a.fury=fury.end;const at=[foot.x,foot.y+.9,foot.z];war?.play('bloodlusttarget',at,time);rage.push({at,root:a.root,end:time+3})}
   let h=held.get(id)
   if(shell){
    if(!h){held.set(id,h={at:[0,0,0]});h.next=time+(war?.play('divineshieldtarget',h.at,time,{to:42})||.5)}
    else if(time>=h.next)h.next=time+(war?.play('divineshieldtarget',h.at,time,{from:18,to:42})||.5)
    h.seen=time;h.at[0]=foot.x;h.at[1]=foot.y-.1;h.at[2]=foot.z
   }else if(h){if(u.hp>0)war?.play('divineshieldtarget',h.at,time,{from:42});held.delete(id)}
  }
  rage=rage.filter(q=>{q.at[0]=q.root.position.x;q.at[1]=q.root.position.y+.9;q.at[2]=q.root.position.z;return time<q.end})
  for(const [id,s] of live)if(s.seen!==time){drop(s);live.delete(id)}
  for(const [id,h] of held)if(h.seen!==time&&!actors.has(id))held.delete(id)
 }
 function clear(){for(const s of live.values())drop(s);live.clear();held.clear();rage=[];for(const q of cracks){scene.remove(q.mesh);q.mesh.geometry.dispose();q.mesh.material.dispose()}cracks=[]}
 return {blow,cast,holds,update,clear,get cracks(){return cracks.length},get charged(){return live.size},dispose(){clear();crackMap?.dispose();gleam?.dispose()}}
}
