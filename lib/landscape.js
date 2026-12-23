import * as T from 'three'
import {height,sc,blocksView,roadDist,river,crossings,X,Z,segments} from './valley.js'
import {archUV,canopyUV} from './surfaces.js'
export {sc,X,Z,height}
export const hue=['#fc4c46','#39abff']
let seed=78
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function tiles(image){
 const canvas=document.createElement('canvas')
 canvas.width=image.width;canvas.height=image.height
 const g=canvas.getContext('2d');g.drawImage(image,0,0)
 g.scale(canvas.width/X,canvas.width/X)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6
 return tex
}
export function paint(geometry,t,accent){
 let g=geometry.clone(),colors=g.getAttribute('color')
 const clan=new T.Color(t?'#2857ad':'#c22f32'),silk=new T.Color(accent|| (t?'#224bd9':'#ec462d'))
 for(let i=0;i<colors.count;i++){
  let r=colors.getX(i),b=colors.getZ(i),v=colors.getY(i)
  if(b>.93&&((r>.93&&v<.003)||(r<.003&&v>.93))){
   let c=r>.93?clan:silk;colors.setXYZ(i,c.r,c.g,c.b)
  }
 }
 return g
}
// Keep continuous positions, UVs and lighting across tile boundaries. Only
// the triangle list changes, so each terrain layer still costs one draw call.
function terrainTiles(plane,columns,rows){
 const {widthSegments:w,heightSegments:h}=plane.parameters
 const index=plane.index.setUsage(T.DynamicDrawUsage)
 const vertices=plane.attributes.position,point=new T.Vector3(),tiles=[]
 const dx=Math.ceil(w/columns),dy=Math.ceil(h/rows)
 for(let y=0;y<h;y+=dy)for(let x=0;x<w;x+=dx){
  const right=Math.min(w,x+dx),bottom=Math.min(h,y+dy)
  const bounds=new T.Box3(),ids=new index.array.constructor(6*(right-x)*(bottom-y))
  for(let j=y;j<=bottom;j++){
   for(let i=x;i<=right;i++)bounds.expandByPoint(point.fromBufferAttribute(vertices,j*(w+1)+i))
   if(j<bottom)ids.set(index.array.subarray(6*(j*w+x),6*(j*w+right)),6*(j-y)*(right-x))
  }
  tiles.push({bounds:bounds.expandByScalar(.02),ids,visible:null})
 }
 return view=>{
  let dirty=false
  for(const tile of tiles){
   const visible=view.intersectsBox(tile.bounds)
   if(visible!==tile.visible){tile.visible=visible;dirty=true}
  }
  if(!dirty)return
  let count=0
  for(const tile of tiles)if(tile.visible){
   index.array.set(tile.ids,count)
   count+=tile.ids.length
  }
  plane.setDrawRange(0,count)
  index.clearUpdateRanges()
  if(count){index.addUpdateRange(0,count);index.needsUpdate=true}
 }
}

export function landscape(scene,lib,mat,texture,cpu,field,relief,arch,low,leaves,foothills,fern){
 seed=78
 const sky=new T.Mesh(new T.CylinderGeometry(186,186,184,80,1,true),new T.MeshBasicMaterial({side:T.DoubleSide,map:texture,fog:false,depthWrite:false}))
 texture.colorSpace=T.SRGBColorSpace;texture.wrapS=T.MirroredRepeatWrapping;texture.repeat.x=2
 sky.rotation.y=.26;sky.renderOrder=-3;scene.add(sky)
 const plane=new T.PlaneGeometry(X,Z,cpu?72:low?120:240,cpu?45:low?75:150)
 plane.rotateX(-Math.PI/2);plane.translate(X/2,0,Z/2)
 const pos=plane.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)))
 plane.computeVertexNormals()
 const ground=new T.Mesh(plane,low?new T.MeshLambertMaterial({map:tiles(field.image)}):new T.MeshStandardMaterial({map:tiles(field.image),roughness:.76,bumpMap:relief,bumpScale:.31}))
 if(low)ground.material.map.anisotropy=2
 ground.material.userData.floor=true;ground.receiveShadow=true;scene.add(ground)
 leaves.colorSpace=foothills.colorSpace=T.SRGBColorSpace
 const canopy=new T.MeshLambertMaterial({map:leaves,vertexColors:true,side:T.DoubleSide})
 canopy.userData.foliage=true
 const fringe=new T.PlaneGeometry(X+88,Z+88,cpu?32:low?64:128,cpu?26:low?52:104)
 fringe.rotateX(-Math.PI/2);fringe.translate(X/2,0,Z/2)
 let p=fringe.attributes.position
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),z=p.getZ(i)
  p.setY(i,height(x,z)-(x<0||z<0||x>X||z>Z?.08:.98))
 }
 fringe.computeVertexNormals()
 let hills=new T.Mesh(fringe,new T.MeshLambertMaterial({map:foothills,side:T.DoubleSide}))
 hills.material.userData.floor=true
 ground.userData.scenery=hills.userData.scenery=true;hills.receiveShadow=true;scene.add(hills)
 const clipGround=terrainTiles(plane,15,10),clipHills=terrainTiles(fringe,16,13)
 const batches=new Map(),occluders=[],glows=[],canopyPoints=[],springs=[]
 const surface=ground.material.map.image.getContext('2d')
 function shade(x,z,r,stretch=1,alpha=.57){
  surface.save()
  surface.translate(x,z)
  surface.rotate(-.62)
  surface.scale(stretch,1)
  const gradient=surface.createRadialGradient(0,0,0,0,0,r)
  gradient.addColorStop(0,'rgba(36,45,79,'+alpha+')')
  gradient.addColorStop(.56,'rgba(48,65,100,'+(alpha*.53)+')')
  gradient.addColorStop(1,'rgba(68,83,116,0)')
  surface.fillStyle=gradient
  surface.fillRect(-r,-r,r*2,r*2)
  surface.restore()
 }
 // Static directional shadows in the terrain diffuse map survive the CPU path.
 surface.save();surface.globalCompositeOperation='multiply'
 surface.fillStyle='#94b78a';surface.fillRect(0,0,X,Z);surface.restore()
 // Bake the clipped tufts into the terrain once; use a separate sequence from the forest.
 const tuft=document.createElement('canvas')
 tuft.width=tuft.height=96
 const g=tuft.getContext('2d')
 g.drawImage(fern.image,0,0,96,96)
 g.globalCompositeOperation='destination-in'
 const fade=g.createRadialGradient(48,48,24,48,48,48)
 fade.addColorStop(0,'#000');fade.addColorStop(1,'transparent')
 g.fillStyle=fade;g.fillRect(0,0,96,96)
 for(let j=1;j<430;j++){
  const x=(j*.354795%1)*X,z=(j*.731313%1)*Z
  if(roadDist(x,z)<.85||Math.abs(x-river(z))<2.6)continue
  const size=1.2+(j%6)*.17
  surface.drawImage(tuft,x-size/2,z-size/2,size,size)
 }
 const mask=document.createElement('canvas');mask.width=1536;mask.height=960
 const shadow=mask.getContext('2d')
 shadow.scale(mask.width/X,mask.width/X);shadow.fillStyle='#081006'
 const camps=[0,1].map(t=>{
  const sign=t?-1:1
  return {x:44-11.6*sign,z:27.5-1.42*sign,angle:.51+t*Math.PI,sign,t}
 })
 const tree=k=>k==='Spruce'||k==='Fir'
 function place(key,x,z,size,angle=0,t=0){
  if((tree(key)||key==='Boulder')&&camps.some(c=>Math.hypot(c.x-x,c.z-z)<4.2))return
  if(Math.abs(x-river(z))<2.9&&['Lodge','Lamp','Grass','Spruce','Fir','Gate'].includes(key))return
  shadow.save();shadow.translate(x,z);shadow.scale(size,size)
  shadow.beginPath()
  if(tree(key)){
   for(let i=0;i<26;i++){
    let dx=-2.45+Math.cos(2.4*i)*(i%6)*.304,dz=1.1+Math.sin(2.4*i)*(i%6)*.29
    shadow.moveTo(dx+.79,dz);shadow.arc(dx,dz,.79,0,7)
   }
   shadow.moveTo(0,-.19);shadow.lineTo(-3,1.1);shadow.lineTo(-3,1.45);shadow.lineTo(0,.19)
  }else if(key==='Gate'){
   const X=Math.cos(angle)*2.7,Z=-Math.sin(angle)*2.7
   for(let k of [-1,1]){
    shadow.moveTo(k*X-.14,k*Z-.17);shadow.lineTo(k*X-4.04,k*Z+1.93)
    shadow.lineTo(k*X-3.82,k*Z+2.23);shadow.lineTo(k*X+.16,k*Z+.17)
   }
   shadow.save();shadow.translate(-3.95,2.08);shadow.rotate(-angle);shadow.rect(-4.2,-.4,8.4,.81);shadow.restore()
  }else if(key==='Lodge'||key==='Pavilion')shadow.rect(-4.99,-1.29,5.88,4.75)
  else if(key==='Lamp'||key==='Standard')shadow.ellipse(-.76,.41,1.28,.219,-.52,0,7)
  shadow.fill();shadow.restore()
  const k=key+t
  if(key==='Gate'){
   for(const s of [-1,1])shade(x+s*size*2.78*Math.cos(angle),z-s*size*2.78*Math.sin(angle),.86,1.5)
  }else if(key==='Spruce'||key==='Fir'){
   canopyPoints.push({x,z,size});shade(x,z,1.56*size,1.25,.52)
   shade(x-1.2*size,z+.76*size,1.67*size,1.71,.44)
  }else{
   const sizeFactor={Spring:2.19,Watch:2.35,Pavilion:2.74,Palisade:1.21,Grass:.34,Lamp:.7,Standard:.6,Boulder:1.4,Lodge:4.2,Bridge:1.45}[key]
   if(sizeFactor)shade(x,z,sizeFactor*size,1.36,key==='Grass'?.28:.57)
  }
  if(!batches.has(k))batches.set(k,{key,t,data:[]})
  const pivot=new T.Object3D()
  pivot.position.set(x,key==='Bridge'?0:height(x,z)-.04,z);pivot.rotation.y=angle;pivot.scale.setScalar(size);pivot.updateMatrix()
  batches.get(k).data.push({position:pivot.position,scale:pivot.scale,matrix:pivot.matrix})
  if(key==='Lamp')glows.push(pivot.position.clone().add(new T.Vector3(0,1.32*size,0)))
  if(key==='Spring')springs.push(pivot.position.clone().add(new T.Vector3(0,1.04,0)))
 }
 // A tree line around the map and small groves between the three lanes.
 for(const side of [-1,1]){
  for(let j=0;j<X;j+=3.88)place(j%3>1?'Spruce':'Fir',j,side>0?Z+1.8:-1.8,.76+rand()*.63,rand()*6)
  for(let j=0;j<Z;j+=3.94)place(j%3>1?'Fir':'Spruce',side>0?X+2:-2,j,.73+rand()*.58,rand()*6)
 }
 for(let i=0;i<180;i++){
  let x=rand()*(X+28)-14,z=rand()*(Z+28)-14
  if(x>-.8&&z>-.8&&x<X+.8&&z<Z+.8)continue
  place(i%2?'Spruce':'Fir',x,z,.7+rand()*1.16,rand()*6)
 }
 for(let i=0;i<337;i++){
  let x=X*rand(),z=Z*rand(),d=roadDist(x,z)
  if(d<4.6||Math.hypot(x-11,z-46)<7||Math.hypot(x-77,z-9)<7)continue
  if(d>5.33&&rand()>.19)place(i%2?'Spruce':'Fir',x,z,.53+rand()*.6,rand()*6.28)
  if(rand()>.38)place('Boulder',x+.22,z+.6,.29+rand()*.95,rand()*6.28)
  for(let j=0;j<4;j++)place('Grass',x+rand()*2-1,z+rand()*2-1,.63+rand()*.8)
 }
 for(let i=0;i<64;i++){
  const z=rand()*Z,x=river(z)+(i%2?1:-1)*(2+rand()*.86)
  if(roadDist(x,z)>3)place('Boulder',x,z,.21+rand()*.55,rand()*6.28)
 }
 for(const [t,s,x,z] of [[0,1,11.3,45.8],[1,-1,76.7,9.2]]){
  const home=(name,dx,dz,k,a=0)=>place(name,x+s*dx,z+s*dz,k,a+t*Math.PI,t)
  home('Spring',2.56,1.87,1.1)
  home('Pavilion',-3.1,-3.6,.88,.19)
  home('Palisade',-.56,-5.32,1,.22)
  home('Palisade',2.53,-6.08,1,.22)
  home('Standard',-.7,-3.39,1.06,.5)
  home('Lamp',-1.82,.75,1.05)
  home('Lamp',4.03,2.9,.98)
  home('Watch',-4.26,-7.44,.76,-.42)
  home('Watch',4.19,-6.66,.68,.75)
  home('Standard',3.02,-4.05,.88,.32)
  home('Palisade',5.48,-4.82,1,-1.08)
  home('Standard',4.14,3.16,.87,-.48)
 }
 for(const {t,sign,x,z,angle} of camps){
  place('Pavilion',x,z,1.03,angle,t)
  for(const d of [-1,1]){
   place('Palisade',x+sign*d*3.4,z+sign*(1.6-d*1.86),1,angle+d*.18)
  }
  place('Standard',x+sign*2.7,z-sign*.81,1,angle,t)
 }
 for(const {x,z,c,s} of crossings)place('Bridge',x,z,1,Math.atan2(-s,c))
 for(const [x,z,a] of [[18,34,2.32],[28,44,-1.45],[13,16,1.15],[36,17,-.43],[51,37,2.44],[72,21,-.5],[59,11,1.75],[78,38,1.95]]){
  if(roadDist(x,z)>5&&Math.hypot(x-11,z-46)>8)place('Lodge',x,z,.9,a)
 }
 for(let [i,{a,b,dx,dz,l}] of segments.entries()){
  let angle=Math.atan2(-dx,-dz)
  for(let side of [-1,1]){
   for(let k=0;k<l*1.15;k++){
    let f=rand(),d=(3+rand()*.9)*side
    let x=a+dx*f+dz/l*d,z=b+dz*f-dx/l*d
    if(roadDist(x,z)>2.7)place(k%4?'Grass':'Boulder',x,z,k%4?.75+rand()*.66:.16+rand()*.36,rand()*5)
   }
   for(let k=2;k<l;k+=3.6){
    let d=side*(4.32+rand()*1.18)
    let x=a+dx*k/l+dz/l*d,z=b+dz*k/l-dx/l*d
    if(roadDist(x,z)>3.82&&Math.hypot(x-11,z-46)>7.6&&Math.hypot(x-77,z-9)>7.6)place(rand()>.52?'Spruce':'Fir',x,z,.54+rand()*.38,rand()*6.28)
   }
   for(let k=4;k<l-1;k+=9){
    let x=a+dx*k/l+dz/l*side*3.22,z=b+dz*k/l-dx/l*side*3.22
    if(roadDist(x,z)>2.91)place('Lamp',x,z,.91)
   }
  }
  if([1,10].includes(i)){
   let f=i===4?.57:i===7?.43:.5
   let x=a+dx*f,z=b+dz*f
   place('Gate',x,z,1.09,angle)
   for(let side of [-1,1])place('Standard',x+dz/l*side*4,z-dx/l*side*4,1.15,angle,i===7||i===10?1:0)
  }
 }
 surface.save()
 surface.globalAlpha=.59;surface.filter='blur(3px)'
 surface.drawImage(mask,0,0,X,Z);surface.restore()
 for(const {key,t,data} of batches.values()){
  let rock=['Spring','Palisade','Watch','Lodge','Bridge','Lamp','Boulder','Gate'].includes(key)
  let g=paint(lib.getObjectByName(key).geometry,t)
  if(rock)archUV(g,key)
  if(tree(key))canopyUV(g)
  let m=new T.InstancedMesh(g,tree(key)?canopy:rock?arch:mat,data.length)
  g.computeBoundingSphere()
  for(const o of data)o.bounds=g.boundingSphere.clone().applyMatrix4(o.matrix)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.userData.scenery=true;m.receiveShadow=true;m.castShadow=false
  m.frustumCulled=false;scene.add(m)
  occluders.push({m,data,key,slots:[]})
 }
 const springLight=new T.PointsMaterial({map:softMap(),size:2.97,color:0x0a7aff,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 scene.add(new T.Points(new T.BufferGeometry().setFromPoints(springs),springLight))
 const lightGeo=new T.BufferGeometry().setFromPoints(glows)
 const lightMat=new T.PointsMaterial({map:softMap(),size:1.58,color:0xff921e,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 scene.add(new T.Points(lightGeo,lightMat))
 const dust=new T.BufferGeometry()
 dust.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:324},()=>rand()*34-17),3))
 const snow=new T.Points(dust,new T.PointsMaterial({color:0xffda80,opacity:.72,size:.029,transparent:true,depthWrite:false}))
 snow.frustumCulled=false;scene.add(snow)
 const view=new T.Frustum(),projection=new T.Matrix4(),previous=new T.Matrix4()
 function update(camera,target,time,distance){
  sky.position.set(camera.position.x,camera.position.y+16,camera.position.z)
  snow.position.set(target.x+Math.sin(time*.31)*2,12+Math.sin(time*.7)*1.24,target.z)
  snow.visible=distance<32;springLight.size=3.17+.42*Math.sin(time*4)
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(previous.equals(projection))return
  previous.copy(projection);view.setFromProjectionMatrix(projection)
  clipGround(view);clipHills(view)
  const focus={x:target.x,z:target.z,y:target.y-1.11}
  for(const {m,data,key,slots} of occluders){
   let dirty=false,n=0
   for(let i=0;i<data.length;i++){
    const o=data[i]
    if(!view.intersectsSphere(o.bounds))continue
    const radius=key==='Gate'?4.57:key==='Pavilion'?2.5:key==='Palisade'?1.64:key==='Lodge'?3.6:key==='Lamp'?.5:key==='Boulder'?1.02:tree(key)?2.32:.95
    const h=key==='Lamp'?1.89:key==='Boulder'?1:key==='Standard'?3.92:key==='Lodge'?4.1:6.35
    const hide=key!=='Grass'&&key!=='Bridge'&&distance<90&&blocksView(camera.position,focus,o.position,radius*o.scale.x,h*o.scale.x)
    if(hide)continue
    if(slots[n]!==i){m.setMatrixAt(n,o.matrix);slots[n]=i;dirty=true}
    n++
   }
   m.count=n;m.visible=n>0
   if(dirty){
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0,n*16)
    m.instanceMatrix.needsUpdate=true
   }
  }
 }
 return {ground,update,sky,glows,springs,canopyPoints}
}
export function softMap(){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'white');grad.addColorStop(.28,'rgba(255,255,255,.62)');grad.addColorStop(1,'rgba(255,255,255,0)')
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 return new T.CanvasTexture(c)
}
