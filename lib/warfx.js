// Plays the original Warcraft III spell effects used by the P17 skills. The
// models are baked by scripts/map170/fxpack.py into emitters, ribbons, meshes
// and one texture atlas. Everything is a pure function of the age of a cast,
// so a replayed or late-joined battle shows the same frame.
import * as T from 'three'
import {height,sc} from './valley.js'

// Three map units make one arena unit.
export const unit=sc/3
const FLOATS=14,tau=Math.PI*2,lifts=[0,1.05,2.15]
const sides=[[.16,.4,1],[1,.2,.14],[1,.85,.35]]
const hash=n=>{let h=Math.imul(n|0,0x21f0aaad);h=Math.imul(h^(h>>>16),0x735a2d97);return ((h^(h>>>15))>>>0)/4294967296}

// A curve is either one constant value or {k:frames,v:flat values}.
export function sample(c,f,size,out){
 if(Array.isArray(c)){for(let i=0;i<size;i++)out[i]=c[i];return out}
 const {k,v}=c,last=k.length-1
 if(f<=k[0]||f>=k[last]){const n=f<=k[0]?0:last*size;for(let i=0;i<size;i++)out[i]=v[n+i];return out}
 let a=0,b=last
 while(b-a>1){const m=(a+b)>>1;if(k[m]<=f)a=m;else b=m}
 const u=(f-k[a])/(k[b]-k[a])
 for(let i=0;i<size;i++)out[i]=v[a*size+i]+(v[b*size+i]-v[a*size+i])*u
 return out
}
// The frame at which a rising emission count reaches n.
export function reached(c,n){
 if(Array.isArray(c))return 0
 const {k,v}=c;let a=0,b=k.length-1
 while(b-a>1){const m=(a+b)>>1;if(v[m]<n)a=m;else b=m}
 return v[b]<=v[a]?k[a]:k[a]+(k[b]-k[a])*Math.max(0,Math.min(1,(n-v[a])/(v[b]-v[a])))
}

const layers=[0,0,0,1,1,2,2],layerOf=f=>layers[f]??0
const spanOf=v=>{let a=1e9,b=-1e9;for(let i=0;i<v.length;i+=3){a=Math.min(a,v[i]);b=Math.max(b,v[i])}return b-a}
// Half the ground width of an effect, in world units.
export function reachOf(fx){
 let r=0
 for(const g of fx.g)for(let i=0;i<g.v.length;i+=3)r=Math.max(r,Math.abs(g.v[i]),Math.abs(g.v[i+2]))
 for(const e of fx.e)r=Math.max(r,...e.s)
 return r*unit
}
// One flare a beat: five at once would white out the hands of 阿修羅地獄.
const sparse=new Set(['pA07W'])
// The map lays a row of these effects along a wall and strews them over a
// lasting zone. A model already as wide as the zone is shown once.
export function spots(q,fx,small){
 const {f,from,p}=q,wide=Math.max(.9,fx.reach??=reachOf(fx)),dx=p.x-from.x,dz=p.z-from.z
 if(f.line&&f.pulse){
  const n=Math.max(1,Math.min(small?4:7,Math.round(Math.hypot(dx,dz)/(wide*1.6))))
  return Array.from({length:n},(_,i)=>{const u=(i+.5)/n;return [from.x+dx*u,from.z+dz*u]})
 }
 const radius=(f.radius||0)*sc
 if(!f.pulse||radius<wide*1.7)return [[p.x,p.z]]
 const n=sparse.has(f.skill)?1:small?3:5
 return Array.from({length:n},(_,i)=>{const a=n===1?hash(q.seed)*6.28:i*2.4+hash(q.seed+i)*1.2,d=radius*.8*Math.sqrt(n===1?hash(q.seed+1):(i+.4)/n);return [p.x+Math.cos(a)*d,p.z+Math.sin(a)*d]})
}

// Decide what one cast shows: voices with a start time, a frame range and a path.
export function voices(data,q,small){
 const {f,from,p,t}=q,list=data.skills[f.skill],out=[]
 if(!list)return out
 const foot=from.y-1.15,far=Math.hypot(p.x-from.x,p.z-from.z),yaw=Math.atan2(p.x-from.x,p.z-from.z)
 const missile=far>.7&&!f.pulse&&list.some(([r])=>r==='m'),flight=missile?Math.min(f.line?.95:.45,Math.max(.1,far/(f.line?16:22))):0
 const ground=(x,z)=>height(x,z)+.06
 const hits=(f.hits||[]).slice(0,small?3:6).map(h=>[h.x*sc,h.y*sc])
 const add=(id,start,a,o={})=>{
  const fx=data.fx[id],stop=o.stop??fx.n
  if(stop>(o.f0||0))out.push({fx,start,f0:o.f0||0,stop,a,b:o.b||a,flight:o.flight||0,yaw,seed:(q.seed+out.length*7919)|0,side:f.t??2,life:o.life??fx.life})
 }
 for(const [role,id,lift] of list){
  const fx=data.fx[id],y=lifts[lift||0]
  if(role==='m'){
   if(!missile)continue
   const a=[from.x,foot+1.05,from.z],b=[p.x,ground(p.x,p.z)+.95,p.z],air=Math.min(fx.m[2]||fx.n,Math.max(1,Math.ceil(flight*data.hz)))
   add(id,t,a,{b,flight,stop:air});if(fx.m[2]<fx.n)add(id,t+flight,b,{f0:fx.m[2]})
  }else if(role==='c'){if(!f.pulse)add(id,t,[from.x,foot+.06+y,from.z])}
  else if(role==='t'&&hits.length)for(const [x,z] of hits)add(id,t+flight,[x,ground(x,z)+y,z])
  else for(const [x,z] of spots(q,fx,small))add(id,t+flight,[x,ground(x,z)+y,z])
 }
 return out
}

const vertexShader=`
attribute vec2 iUv;attribute vec4 iRect,iColor;attribute float iAdd;
varying vec2 vUv;varying vec4 vRect,vColor;varying float vAdd;
void main(){
 vec4 v=viewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*v;
 // Shift only the depth test, so glows do not end in a line on the ground.
 vec4 near=projectionMatrix*vec4(v.xy,min(v.z+.45,-.1),1.);
 gl_Position.z=near.z/near.w*gl_Position.w;
 vUv=iUv;vRect=iRect;vColor=iColor;vAdd=iAdd;
}`
const fragmentShader=`
uniform sampler2D map;
varying vec2 vUv;varying vec4 vRect,vColor;varying float vAdd;
void main(){
 vec4 m=texture2D(map,vRect.xy+fract(vUv)*vRect.zw);
 // Modes: 0 blended, 1 additive, 2 darkening.
 if(vAdd>1.5){
  float dark=(1.-max(m.r,max(m.g,m.b)))*m.a*vColor.a;
  if(dark<.01)discard;
  gl_FragColor=vec4(0.,0.,0.,dark);return;
 }
 float a=m.a*vColor.a;
 if(a<.006)discard;
 gl_FragColor=vec4(m.rgb*vColor.rgb*a,vAdd>.5?0.:a);
}`

export function warStage(scene,data,map,small){
 const most=small?14000:44000,geometry=new T.BufferGeometry()
 const packed=new Float32Array(most*FLOATS),index=new Uint32Array(most*3),late=new Uint32Array(most*3)
 const buffer=new T.InterleavedBuffer(packed,FLOATS);buffer.setUsage(T.DynamicDrawUsage)
 for(const [name,size,at] of [['position',3,0],['iUv',2,3],['iRect',4,5],['iColor',4,9],['iAdd',1,13]])geometry.setAttribute(name,new T.InterleavedBufferAttribute(buffer,size,at))
 const order=new T.BufferAttribute(index,1);order.setUsage(T.DynamicDrawUsage);geometry.setIndex(order);geometry.setDrawRange(0,0)
 const material=new T.ShaderMaterial({uniforms:{map:{value:map}},vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;scene.add(mesh)
 const [W,H]=data.size
 const rects=data.rect.map(([x,y,w,h])=>[x/W,y/H,w/W,h/H])
 for(const fx of data.fx){
  // How long the last particle outlives the timeline.
  // Stacked glow cards wider than the fight would bleach it out at this camera.
  for(const g of fx.g)g.dim=layerOf(g.f)===1&&g.i.length<=24&&spanOf(g.v)>700?.35:1
  fx.life=Math.max(0,...fx.e.map(e=>e.li),...fx.r.map(r=>r.li))
 }
 let live=[],verts=0,solid=0,glow=0
 const R=[0,0,0],U=[0,0,0],B=[0,0,0]
 const o=[0,0,0],r=[0,0,0,1],s=[1,1,1],one=[0],two=[0,0],col=[1,1,1],P=[0,0,0],D=[0,0,0]
 const turn=(q,x,y,z,out)=>{
  const [a,b,c,w]=q,tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x)
  out[0]=x+w*tx+b*tz-c*ty;out[1]=y+w*ty+c*tx-a*tz;out[2]=z+w*tz+a*ty-b*tx;return out
 }
 const bone=(fx,i,f)=>{
  const b=fx.b[i];sample(b[0],f,3,o);sample(b[1],f,4,r);sample(b[2],f,3,s)
  const n=Math.hypot(r[0],r[1],r[2],r[3])||1;r[0]/=n;r[1]/=n;r[2]/=n;r[3]/=n
  return b[3]
 }
 // Effect space to world, with the voice wherever it was at that moment.
 const place=(v,age,x,y,z,out)=>{
  const u=v.flight?Math.max(0,Math.min(1,age/v.flight)):0,c=v.cos,n=v.sin
  out[0]=v.a[0]+(v.b[0]-v.a[0])*u+unit*(x*c+z*n);out[1]=v.a[1]+(v.b[1]-v.a[1])*u+unit*y;out[2]=v.a[2]+(v.b[2]-v.a[2])*u+unit*(z*c-x*n);return out
 }
 function vert(x,y,z,u,w,rect,c,a,mode){
  const n=verts*FLOATS
  packed[n]=x;packed[n+1]=y;packed[n+2]=z;packed[n+3]=u;packed[n+4]=w
  packed[n+5]=rect[0];packed[n+6]=rect[1];packed[n+7]=rect[2];packed[n+8]=rect[3]
  packed[n+9]=c[0];packed[n+10]=c[1];packed[n+11]=c[2];packed[n+12]=a;packed[n+13]=mode
  return verts++
 }
 const face=(a,b,c,mode)=>{if(mode===1){late[glow++]=a;late[glow++]=b;late[glow++]=c}else{index[solid++]=a;index[solid++]=b;index[solid++]=c}}
 const room=(v,i)=>verts+v<=most&&solid+glow+i<=index.length
 const modes=[0,1,2,2,0]
 const tint=(c,team,v)=>{if(team){const t=sides[v.side]||sides[2];for(let i=0;i<3;i++)c[i]*=t[i]}if(v.hue)for(let i=0;i<3;i++)c[i]*=v.hue[i];return c}

 function sprites(v,e,frame,age,k){
  const hz=data.hz,rect=rects[e.t],[rows,cols]=e.rc,mode=modes[e.f]??0
  const first=Math.max(sample(e.n,v.f0,1,one)[0],sample(e.n,frame-e.li*hz,1,one)[0]),last=sample(e.n,Math.min(frame,v.stop),1,one)[0]
  // Keep an even share of a dense emitter on phones.
  const step=small&&last-first>14?2:1
  for(let i=Math.ceil(first+.001);i<=last+.001;i++){
   if(step>1&&i%step)continue
   const born=reached(e.n,i-.001),old=(frame-born)/hz
   if(old<0||old>=e.li)continue
   const key=(v.seed+k*1013+i*17)|0,rnd=j=>hash(key+j)*2-1
   sample(e.w,born,1,one);const w=one[0]*rnd(1)*.5;sample(e.l,born,1,one);const l=one[0]*rnd(2)*.5
   sample(e.la,born,1,one);const lean=one[0]*rnd(3)*Math.PI/180,around=hash(key+4)*tau
   sample(e.sp,born,1,one);const speed=one[0]*(1+e.va*rnd(5))
   bone(v.fx,e.b,e.lo?frame:born)
   const sl=Math.sin(lean)*speed,vx=sl*Math.cos(around),vz=sl*Math.sin(around),vy=Math.cos(lean)*speed
   const bx=o[0],by=o[1],bz=o[2]
   turn(r,w*s[0]+vx*old*s[0],vy*old*s[1],l*s[2]+vz*old*s[2],P)
   turn(r,vx*s[0],vy*s[1],vz*s[2],D);D[1]-=e.g*old
   const x=bx+P[0],y=by+P[1]-.5*e.g*old*old,z=bz+P[2],size=Math.max(s[0],s[1],s[2])
   const then=e.lo?age:age-old
   place(v,then,x,y,z,P)
   const u=old/e.li,h=u<e.m?0:1,m=h?(u-e.m)/(1-e.m):u/e.m
   for(let j=0;j<3;j++)col[j]=e.c[h*3+j]+(e.c[h*3+3+j]-e.c[h*3+j])*m
   tint(col,e.team,v)
   const alpha=e.a[h]+(e.a[h+1]-e.a[h])*m,half=(e.s[h]+(e.s[h+1]-e.s[h])*m)*size*unit
   if(alpha<.008||!(half>.002))continue
   for(let tail=e.h===1?1:0;tail<=(e.h===0?0:1);tail++){
    if(!room(4,6))return
    const g=tail?e.ti:e.hi,from=g[h*3],to=g[h*3+1],rep=Math.max(1,g[h*3+2]),count=to-from
    const cell=Math.max(0,Math.min(rows*cols-1,Math.floor(from+(count*m*rep)%(Math.abs(count)+1||1)))),cu=(cell%cols+.02)/cols,cv=(Math.floor(cell/cols)+.02)/rows,du=.96/cols,dv=.96/rows
    let ax,ay,az,bx2,by2,bz2,px=P[0],py=P[1],pz=P[2]
    if(tail){
     const tx=unit*(D[0]*v.cos+D[2]*v.sin)*e.tl*.5,ty=unit*D[1]*e.tl*.5,tz=unit*(D[2]*v.cos-D[0]*v.sin)*e.tl*.5
     ax=ty*B[2]-tz*B[1];ay=tz*B[0]-tx*B[2];az=tx*B[1]-ty*B[0]
     const n=Math.hypot(ax,ay,az)
     if(n<1e-6)continue
     ax*=half/n;ay*=half/n;az*=half/n;bx2=tx;by2=ty;bz2=tz;px-=tx;py-=ty;pz-=tz
    }else if(e.flat){ax=half;ay=0;az=0;bx2=0;by2=0;bz2=-half}
    else{ax=R[0]*half;ay=R[1]*half;az=R[2]*half;bx2=U[0]*half;by2=U[1]*half;bz2=U[2]*half}
    const a=vert(px-ax-bx2,py-ay-by2,pz-az-bz2,cu,cv+dv,rect,col,alpha,mode)
    vert(px+ax-bx2,py+ay-by2,pz+az-bz2,cu+du,cv+dv,rect,col,alpha,mode);vert(px+ax+bx2,py+ay+by2,pz+az+bz2,cu+du,cv,rect,col,alpha,mode);vert(px-ax+bx2,py-ay+by2,pz-az+bz2,cu,cv,rect,col,alpha,mode)
    face(a,a+1,a+2,mode);face(a,a+2,a+3,mode)
   }
  }
 }
 function ribbon(v,q,frame,age){
  const hz=data.hz,n=small?7:14,mode=layers[q.f]??1,rect=rects[q.t];let before=-1
  if(!room(2*n+2,6*n))return
  for(let i=0;i<=n;i++){
   const back=q.li*i/n,at=frame-back*hz
   if(at<v.f0||at>v.stop){before=-1;continue}
   const a=sample(q.a,at,1,one)[0]*(1-i/n)
   bone(v.fx,q.b,at);const hi=sample(q.hi,at,1,one)[0],lo=sample(q.lo,at,1,one)[0]
   const x=o[0],y=o[1],z=o[2],sx=s[0]
   for(let j=0;j<3;j++)col[j]=q.c[j]
   tint(col,q.team,v)
   turn(r,hi*sx,0,0,D);place(v,age-back,x+D[0],y+D[1],z+D[2],P);const u=Math.min(.995,i/n),first=vert(P[0],P[1],P[2],u,.005,rect,col,a,mode)
   turn(r,-lo*sx,0,0,D);place(v,age-back,x+D[0],y+D[1],z+D[2],P);vert(P[0],P[1],P[2],u,.995,rect,col,a,mode)
   if(before>=0){face(before,before+1,first+1,mode);face(before,first+1,first,mode)}
   before=first
  }
 }
 function solidPart(v,g,frame,age){
  const fx=v.fx,a=sample(g.a,frame,1,one)[0]*g.dim,count=g.v.length/3,mode=layers[g.f]??0
  if(a<.02||!room(count,g.i.length))return
  sample(g.c,frame,3,col);tint(col,g.team,v)
  if(g.o)sample(g.o,frame,2,two);else two[0]=two[1]=0
  const rect=rects[g.t],base=verts,pose=new Map()
  const load=i=>{let b=pose.get(i);if(!b){const face=bone(fx,i,frame);pose.set(i,b={o:[...o],r:[...r],s:[...s],face})}return b}
  for(let i=0;i<count;i++){
   const w=g.w.length===1?g.w[0]:g.w[i],n=Array.isArray(w)?w.length:1
   let x=0,y=0,z=0
   for(let j=0;j<n;j++){
    const id=n>1?w[j]:Array.isArray(w)?w[0]:w,b=load(id),c=fx.p[id],dx=(g.v[i*3]-c[0])*b.s[0],dy=(g.v[i*3+1]-c[1])*b.s[1],dz=(g.v[i*3+2]-c[2])*b.s[2]
    if(b.face){
     place(v,age,b.o[0],b.o[1],b.o[2],P)
     for(let m=0;m<3;m++)P[m]+=unit*(R[m]*dx+U[m]*dy+B[m]*dz)
    }else{turn(b.r,dx,dy,dz,D);place(v,age,b.o[0]+D[0],b.o[1]+D[1],b.o[2]+D[2],P)}
    x+=P[0]/n;y+=P[1]/n;z+=P[2]/n
   }
   vert(x,y,z,g.u[i*2]+two[0],g.u[i*2+1]+two[1],rect,col,a,mode)
  }
  for(let i=0;i<g.i.length;i+=3)face(base+g.i[i],base+g.i[i+1],base+g.i[i+2],mode)
 }
 const keep=v=>{
  for(const x of v){x.cos=Math.cos(x.yaw);x.sin=Math.sin(x.yaw);x.end=x.start+(x.stop-x.f0)/data.hz+x.life;live.push(x)}
  if(live.length>(small?40:90))live.splice(0,live.length-(small?40:90))
  return v.length>0
 }
 return {
  mesh,packed,
  get count(){return verts},
  has:q=>!!data.skills[q.f.skill],
  add(q){
   return keep(voices(data,q,small))
  },
  // One effect by its model name. `at` is kept, not copied: whoever moves it moves the effect.
  play(name,at,t,{from=0,to=Infinity,hue=null,yaw=0,seed=1}={}){
   const fx=data.fx[data.names.indexOf(name)]
   if(!fx)return 0
   const stop=Math.min(to,fx.n)
   keep([{fx,start:t,f0:from,stop,a:at,b:at,flight:0,yaw,seed,side:2,life:fx.life,hue}])
   return (stop-from)/data.hz
  },
  clear(){live=[]},
  update(time,camera){
   live=live.filter(v=>time<v.end);verts=solid=glow=0
   if(live.length){
    camera.updateMatrixWorld();const e=camera.matrixWorld.elements
    for(let i=0;i<3;i++){R[i]=e[i];U[i]=e[4+i];B[i]=e[8+i]}
    // Newest first, so a full buffer drops the oldest cast.
    for(let n=live.length-1;n>=0;n--){
     const v=live[n],age=time-v.start
     if(age<0)continue
     const frame=v.f0+age*data.hz
     if(frame<=v.stop)for(const g of v.fx.g)solidPart(v,g,Math.min(frame,v.fx.n-1),age)
     v.fx.e.forEach((e,k)=>sprites(v,e,frame,age,k))
     for(const q of v.fx.r)ribbon(v,q,frame,age)
    }
   }
   index.set(late.subarray(0,glow),solid)
   buffer.clearUpdateRanges();order.clearUpdateRanges()
   if(verts){buffer.addUpdateRange(0,verts*FLOATS);buffer.needsUpdate=true;order.addUpdateRange(0,solid+glow);order.needsUpdate=true}
   geometry.setDrawRange(0,solid+glow);mesh.visible=verts>0
  },
  dispose(){live=[];scene.remove(mesh);geometry.dispose();material.dispose();map.dispose()}
 }
}

// The pack loads in the background. Until it is ready, and if it fails, the
// caller keeps drawing its own effects.
export function warfx(scene,small){
 let stage=null,gone=false
 Promise.all([fetch('/warfx.json').then(r=>{if(!r.ok)throw Error('warfx '+r.status);return r.json()}),new T.TextureLoader().loadAsync('/warfx.webp')]).then(([data,map])=>{
  map.flipY=false;map.generateMipmaps=false;map.minFilter=map.magFilter=T.LinearFilter;map.premultiplyAlpha=false
  if(gone)map.dispose()
  else stage=warStage(scene,data,map,small)
 }).catch(e=>console.warn('Original effects unavailable',e))
 return {
  get ready(){return !!stage},
  add:q=>!!stage?.add(q),
  play:(...a)=>stage?.play(...a)||0,
  clear(){stage?.clear()},
  update(time,camera){stage?.update(time,camera)},
  dispose(){gone=true;stage?.dispose();stage=null}
 }
}
