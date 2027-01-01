import * as T from 'three'
import {height,sc,blocksView,roadDist,river,crossings,X,Z,segments} from './valley.js'
import {landmarks} from './atlas.js'
import {archUV,canopyUV} from './surfaces.js'
import {lanes} from './atlas.js'
export {sc,X,Z,height}
export const hue=['#fc4c46','#39abff']
let seed=78
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
// The field is far too wide for one painted picture. A coarse canvas holds the
// colour of each kind of ground plus all shadows; the shader (or, without WebGL,
// the canvas itself) lays the seamless grass, soil and water tiles over it.
const kinds=[[77,98,25],[126,112,61],[52,139,150]]
function split(image){
 const n=image.height
 return kinds.map((_,i)=>{
  const c=document.createElement('canvas');c.width=c.height=n
  c.getContext('2d').drawImage(image,i*n,0,n,n,0,0,n,n)
  return c
 })
}
function trail(g,points,width){
 g.lineWidth=width;g.lineJoin=g.lineCap='round';g.beginPath()
 for(const p of points)g.lineTo(p.x,p.z)
 g.stroke()
}
function banks(){
 const out=[]
 for(let z=-6;z<=Z+6;z+=.8)out.push({x:river(z),z})
 return out
}
const roads=lanes.map(l=>l.map(p=>({x:p.x*sc,z:p.y*sc})))
const rgb=c=>'rgb('+c+')'
function painted(size,patches){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const g=canvas.getContext('2d')
 g.scale(size/X,size/Z)
 const fill=i=>{
  if(!patches)return rgb(kinds[i])
  // A tile spans eleven world units, as in the shader.
  const p=g.createPattern(patches[i],'repeat');p.setTransform(new DOMMatrix().scale(span/patches[i].width));return p
 }
 g.fillStyle=fill(0);g.fillRect(0,0,X,Z)
 // Broad light and dark meadows keep the grass from looking like wallpaper.
 for(let i=0;i<900;i++){
  const x=(i*.754878%1)*X,z=(i*.569840%1)*Z,r=5+i%7*2.6,tone=g.createRadialGradient(x,z,0,x,z,r)
  const c=i%3===0?'150,168,46':i%3===1?'28,52,16':'92,92,30'
  tone.addColorStop(0,'rgba('+c+',.2)');tone.addColorStop(1,'rgba('+c+',0)')
  g.fillStyle=tone;g.fillRect(x-r,z-r,2*r,2*r)
 }
 for(const [w,a] of [[7.4,.16],[6.6,.24],[5.8,.4],[5,.7],[4.3,.8]]){
  g.globalAlpha=a;g.strokeStyle=fill(1);for(const l of roads)trail(g,l,w)
 }
 // Worn ground in every camp.
 for(const l of roads)l.forEach((p,i)=>{
  if(i===3)return
  for(const [r,a] of [[7.4,.2],[6,.35],[4.6,.5]]){g.globalAlpha=a;g.fillStyle=fill(1);g.beginPath();g.arc(p.x,p.z,r*(i%6?1:1.35),0,7);g.fill()}
 })
 const shore=banks()
 g.globalAlpha=.55;g.strokeStyle=fill(1);trail(g,shore,5.2)
 g.globalAlpha=1;g.strokeStyle=fill(2);trail(g,shore,3.9)
 g.globalAlpha=1
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6
 return tex
}
const span=11
// Which tile covers a spot: red for soil, green for water, black for grass.
function weights(size){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const g=canvas.getContext('2d');g.scale(size/X,size/Z)
 g.fillStyle='#000';g.fillRect(0,0,X,Z)
 g.strokeStyle='#f00'
 for(const [w,a] of [[7,.3],[5.9,.45],[4.9,.8]]){g.globalAlpha=a;for(const l of roads)trail(g,l,w)}
 g.fillStyle='#f00'
 for(const l of roads)l.forEach((p,i)=>{if(i!==3)for(const [r,a] of [[7,.3],[5.2,.5]]){g.globalAlpha=a;g.beginPath();g.arc(p.x,p.z,r*(i%6?1:1.35),0,7);g.fill()}})
 g.globalAlpha=.6;trail(g,banks(),5.2)
 g.globalAlpha=1;g.strokeStyle='#0f0';trail(g,banks(),3.9)
 return new T.CanvasTexture(canvas)
}
function tiled(material,patches,weigh,extra){
 const maps=patches.map(c=>{
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6
  return t
 })
 extra.push(...maps,weigh)
 const mean=kinds.map(c=>new T.Color().setRGB(...c.map(v=>v/255),T.SRGBColorSpace))
 material.onBeforeCompile=shader=>{
  maps.forEach((value,i)=>{shader.uniforms['tile'+i]={value};shader.uniforms['mean'+i]={value:mean[i]}})
  shader.uniforms.weigh={value:weigh}
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D tile0,tile1,tile2,weigh;uniform vec3 mean0,mean1,mean2;`).replace('#include <map_fragment>',`#include <map_fragment>
{
 vec2 q=vMapUv*${(X/span).toFixed(4)};vec3 w=texture2D(weigh,vMapUv).rgb;
 vec3 grass=mix(texture2D(tile0,q).rgb,texture2D(tile0,vec2(-q.y,q.x)*.37+.31).rgb,.38)/mean0;
 vec3 soil=texture2D(tile1,q*1.13).rgb/mean1,water=texture2D(tile2,q*1.4).rgb/mean2;
 // Full contrast read as grit under the heroes' feet.
 diffuseColor.rgb*=mix(vec3(1.),min(vec3(3.),mix(mix(grass,soil,w.r),water,w.g)),.6);
}`)
 }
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

export function landscape(scene,lib,mat,texture,cpu,field,arch,low,leaves,foothills,fern){
 seed=78
 const extra=[],patches=split(field.image)
 const sky=new T.Mesh(new T.CylinderGeometry(186,186,184,80,1,true),new T.MeshBasicMaterial({side:T.DoubleSide,map:texture,fog:false,depthWrite:false}))
 texture.colorSpace=T.SRGBColorSpace;texture.wrapS=T.MirroredRepeatWrapping;texture.repeat.x=2
 sky.rotation.y=.26;sky.renderOrder=-3;scene.add(sky)
 const plane=new T.PlaneGeometry(X,Z,...cpu?[230,230]:low?[320,320]:[420,420])
 plane.rotateX(-Math.PI/2);plane.translate(X/2,0,Z/2)
 const pos=plane.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)))
 plane.computeVertexNormals()
 const ground=new T.Mesh(plane,low?new T.MeshLambertMaterial({map:painted(2048,cpu&&patches)}):new T.MeshStandardMaterial({map:painted(4096),roughness:.8}))
 if(!cpu)tiled(ground.material,patches,weights(low?1024:2048),extra)
 if(low)ground.material.map.anisotropy=2
 ground.material.userData.floor=true;ground.receiveShadow=true;scene.add(ground)
 leaves.colorSpace=foothills.colorSpace=T.SRGBColorSpace
 const canopy=new T.MeshLambertMaterial({map:leaves,vertexColors:true,side:T.DoubleSide})
 canopy.userData.foliage=true
 const fringe=new T.PlaneGeometry(X+88,Z+88,...cpu?[104,104]:low?[150,150]:[220,220])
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
 const clipGround=terrainTiles(plane,28,28),clipHills=terrainTiles(fringe,26,26)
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
 for(let j=1;j<7600;j++){
  const x=(j*.354795%1)*X,z=(j*.731313%1)*Z
  if(roadDist(x,z)<.85||Math.abs(x-river(z))<2.6)continue
  const size=1.2+(j%6)*.17
  surface.drawImage(tuft,x-size/2,z-size/2,size,size)
 }
 const mask=document.createElement('canvas');mask.width=mask.height=low?2048:3072
 const shadow=mask.getContext('2d')
 shadow.scale(mask.width/X,mask.width/X);shadow.fillStyle='#081006'
 // A tent and a fence beside every barracks and cavalry post, just off the road.
 const camps=lanes.flatMap(l=>[1,2,4,5].map(i=>{
  const a=l[i-1],b=l[i+1],d=Math.hypot(b.x-a.x,b.y-a.y),t=i>3?1:0
  const nx=(b.y-a.y)/d,nz=-(b.x-a.x)/d,side=nx*(X/2-l[i].x*sc)+nz*(Z/2-l[i].y*sc)>0?1:-1
  return {x:l[i].x*sc+nx*side*6.3,z:l[i].y*sc+nz*side*6.3,angle:Math.atan2(-nx*side,-nz*side),t}
 }))
 const keeps=[0,1].map(t=>{const p=lanes[1].at(-t);return {x:p.x*sc+(t?-5.1:5.1),z:p.y*sc+(t?2.9:-2.9)}})
 const nearKeep=(x,z,r)=>keeps.some(k=>Math.hypot(x-k.x,z-k.z)<r)
 const tree=k=>k==='Spruce'||k==='Fir'
 function place(key,x,z,size,angle=0,t=0){
  if((tree(key)||key==='Boulder')&&camps.some(c=>Math.hypot(c.x-x,c.z-z)<5))return
  if(tree(key)&&landmarks.some(p=>Math.hypot(p.x*sc-x,p.y*sc-z)<5.4))return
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
 for(let i=0;i<900;i++){
  let x=rand()*(X+28)-14,z=rand()*(Z+28)-14
  if(x>-.8&&z>-.8&&x<X+.8&&z<Z+.8)continue
  place(i%2?'Spruce':'Fir',x,z,.7+rand()*1.16,rand()*6)
 }
 for(let i=0;i<(low?4600:6200);i++){
  let x=X*rand(),z=Z*rand(),d=roadDist(x,z)
  if(d<4.6||nearKeep(x,z,7))continue
  if(d>5.33&&rand()>.12)place(i%2?'Spruce':'Fir',x,z,.53+rand()*.6,rand()*6.28)
  if(rand()>.38)place('Boulder',x+.22,z+.6,.29+rand()*.95,rand()*6.28)
  for(let j=0;j<4;j++)place('Grass',x+rand()*2-1,z+rand()*2-1,.63+rand()*.8)
 }
 for(let i=0;i<340;i++){
  const z=rand()*Z,x=river(z)+(i%2?1:-1)*(2+rand()*.86)
  if(roadDist(x,z)>3)place('Boulder',x,z,.21+rand()*.55,rand()*6.28)
 }
 for(const [t,s,x,z] of keeps.map((k,t)=>[t,t?-1:1,k.x,k.z])){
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
 for(const {t,x,z,angle} of camps){
  const c=Math.cos(angle),s=Math.sin(angle),at=(dx,dz)=>[x+c*dx+s*dz,z-s*dx+c*dz]
  place('Pavilion',x,z,1.03,angle,t)
  for(const d of [-1,1])place('Palisade',...at(d*3.3,-2.2),1,angle+d*.18)
  place('Standard',...at(2.7,1.2),1,angle,t);place('Lamp',...at(-2.6,1.6),1)
 }
 for(const {x,z,c,s} of crossings)place('Bridge',x,z,1,Math.atan2(-s,c))
 for(const [i,p] of landmarks.entries()){
  const x=p.x*sc,z=p.y*sc
  if(roadDist(x,z)<4.6||nearKeep(x,z,8)||Math.abs(x-river(z))<4.5)continue
  place('Lodge',x,z,.9,i*1.7);place('Lamp',x+2.9,z+2.6,.95)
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
    if(roadDist(x,z)>3.82&&!nearKeep(x,z,7.6))place(rand()>.52?'Spruce':'Fir',x,z,.54+rand()*.38,rand()*6.28)
   }
   for(let k=4;k<l-1;k+=9){
    let x=a+dx*k/l+dz/l*side*3.22,z=b+dz*k/l-dx/l*side*3.22
    if(roadDist(x,z)>2.91)place('Lamp',x,z,.91)
   }
  }
  // Road segments in order: six per road, the river crossings lie in the middle two.
  if([7,10].includes(i)){
   let f=.5
   let x=a+dx*f,z=b+dz*f
   place('Gate',x,z,1.09,angle)
   for(let side of [-1,1])place('Standard',x+dz/l*side*4,z-dx/l*side*4,1.15,angle,i===10?1:0)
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
  // Neighbours share a cell, so whole groves are skipped with one test.
  const cells=new Map()
  for(const o of data){
   o.bounds=g.boundingSphere.clone().applyMatrix4(o.matrix)
   const c=Math.floor(o.position.x/24)+','+Math.floor(o.position.z/24)
   if(!cells.has(c))cells.set(c,[]);cells.get(c).push(o)
  }
  const groups=[...cells.values()].map(list=>{
   const box=new T.Box3();for(const o of list)box.union(o.bounds.getBoundingBox(new T.Box3()))
   return {list,bounds:box.getBoundingSphere(new T.Sphere())}
  })
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.userData.scenery=true;m.receiveShadow=true;m.castShadow=false
  m.frustumCulled=false;scene.add(m)
  occluders.push({m,groups,key,slots:[]})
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
 const eye=new T.Vector3()
 function update(camera,target,time,distance,tactical=false){
  sky.position.set(camera.position.x,camera.position.y+16,camera.position.z)
  snow.position.set(target.x+Math.sin(time*.31)*2,12+Math.sin(time*.7)*1.24,target.z)
  snow.visible=distance<32;springLight.size=3.17+.42*Math.sin(time*4)
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(previous.equals(projection))return
  previous.copy(projection);view.setFromProjectionMatrix(projection)
  clipGround(view);clipHills(view)
  const focus={x:target.x,z:target.z,y:target.y-1.11}
  // Fog hides everything beyond this; small dressing goes first.
  eye.setFromMatrixPosition(camera.matrixWorld)
  const reach=low?78:115
  for(const {m,groups,key,slots} of occluders){
   let dirty=false,n=0
   const small=key==='Grass'||key==='Boulder'||key==='Lamp',limit=tactical?1e9:small?reach*.6:reach
   if(!(tactical&&small))for(const cell of groups){
    if(cell.bounds.distanceToPoint(eye)>limit||!view.intersectsSphere(cell.bounds))continue
    // From above a third of the trees reads the same and keeps the overview light.
    for(let i=0;i<cell.list.length;i+=tactical&&tree(key)?(low?4:3):1){
     const o=cell.list[i]
    if(!view.intersectsSphere(o.bounds))continue
    const radius=key==='Gate'?4.57:key==='Pavilion'?2.5:key==='Palisade'?1.64:key==='Lodge'?3.6:key==='Lamp'?.5:key==='Boulder'?1.02:tree(key)?2.32:.95
    const h=key==='Lamp'?1.89:key==='Boulder'?1:key==='Standard'?3.92:key==='Lodge'?4.1:6.35
    const hide=key!=='Grass'&&key!=='Bridge'&&distance<90&&blocksView(camera.position,focus,o.position,radius*o.scale.x,h*o.scale.x)
    if(hide)continue
    if(slots[n]!==o){m.setMatrixAt(n,o.matrix);slots[n]=o;dirty=true}
    n++
    }
   }
   m.count=n;m.visible=n>0
   if(dirty){
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0,n*16)
    m.instanceMatrix.needsUpdate=true
   }
  }
 }
 return {ground,update,sky,glows,springs,canopyPoints,dispose(){for(const t of extra)t.dispose()}}
}
export function softMap(){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'white');grad.addColorStop(.28,'rgba(255,255,255,.62)');grad.addColorStop(1,'rgba(255,255,255,0)')
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 return new T.CanvasTexture(c)
}
