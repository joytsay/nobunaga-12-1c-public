// CPU path for browsers where WebGL 2 is unavailable. Use the exact scene,
// rig transforms and camera of the GPU path. Cluster far vertices within
// roughly two screen pixels and cache the resulting indexed meshes.
import * as T from 'three'
function simplify(g,step) {
 const a=g.attributes,p=a.position,normal=a.normal,colors=a.color
 const points=[],triangles=[],attr=[],lookup=new Map(),seen=new Set()
 const ids=new Uint32Array(p.count)
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  let k=Math.round(x/step)*4294967296+Math.round(y/step)*65536+Math.round(z/step)
  if(!lookup.has(k)){lookup.set(k,points.length/3);points.push(x,y,z)}
  ids[i]=lookup.get(k)
 }
 let n=g.index?g.index.count:p.count
 for(let i=0;i<n;i+=3){
  let v=g.index?g.index.getX(i):i
  let x=ids[v],y=ids[g.index?g.index.getX(i+1):i+1],z=ids[g.index?g.index.getX(i+2):i+2]
  if(x===y||y===z||x===z)continue
  let low=Math.min(x,y,z),high=Math.max(x,y,z),k=low*4294967296+high*65536+x+y+z-low-high
  if(seen.has(k))continue
  seen.add(k)
  triangles.push(x,y,z)
  attr.push(normal.getX(v),normal.getY(v),normal.getZ(v))
  if(colors)for(const c of [colors.getX(v),colors.getY(v),colors.getZ(v)])attr.push(Math.sqrt(c)*255)
  else attr.push(183,205,227)
 }
 return {pts:Float32Array.from(points),idx:Uint32Array.from(triangles),shade:Float32Array.from(attr)}
}
function getPixels(source){
 const c=document.createElement('canvas')
 c.width=source.width;c.height=source.height
 const ctx=c.getContext('2d')
 ctx.drawImage(source,0,0)
 return {data:new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer),w:c.width,h:c.height}
}
function tint(r,g,b){return (255<<24)|(Math.min(255,b)<<16)|(Math.min(255,g)<<8)|Math.min(255,r)}
function mix(a,b,f){
 let i=1-f
 return tint((a&255)*i+(b&255)*f,((a>>8)&255)*i+((b>>8)&255)*f,((a>>16)&255)*i+((b>>16)&255)*f)
}
const fogCol=tint(155,181,175)
export function rasterizer(canvas,transparentStage=false){
 let w,h,ctx=canvas.getContext('2d',{alpha:transparentStage}),frame,buf,depth,sky,tex
 let sx=new Float32Array(0),sy=sx,inv=sx,u=sx,v=sx
 const pictures=new WeakMap(),samples=new WeakMap()
 // The opaque tree and building atlases never animate. Cache a single
 // texture sample for tiny faces, preserving the complete geometry,
 // lighting, depth and perspective-correct UVs for larger faces.
 function faceSamples(g,map){
  let out=samples.get(g)
  if(out)return out
  const idx=g.index.array,uv=g.attributes.uv.array
  const c=g.attributes.color
  out=new Float32Array(idx.length)
  for(let f=0;f<idx.length;f+=3){
   const i=idx[f]*2,j=idx[f+1]*2,k=idx[f+2]*2
   const x=(uv[i]+uv[j]+uv[k])/3
   const y=1-(uv[i+1]+uv[j+1]+uv[k+1])/3
   const t=map.data[Math.min(map.h-1,y*map.h|0)*map.w+Math.min(map.w-1,x*map.w|0)]
   out[f]=(t&255)*1.06*Math.sqrt(c.getX(idx[f]))/175
   out[f+1]=(t>>8&255)*Math.sqrt(c.getY(idx[f]))/175
   out[f+2]=(t>>16&255)*Math.sqrt(c.getZ(idx[f]))/175
  }
  samples.set(g,out)
  return out
 }
 const savedCam=new T.Matrix4()
 let savedPixels,savedDepth,savedFocal=0,savedScene='',savedFog
 let focal=0,fogD=0,xSlope=0,ySlope=0,xMargin=0,yMargin=0
 const local=new T.Matrix4(),cam=new T.Matrix4(),mv=new T.Matrix4(),inst=new T.Matrix4()
 const cache=new WeakMap(),sphere=new T.Sphere()
 function setSize(width,height){
  canvas.width=w=width;canvas.height=h=height
  savedPixels=new Uint32Array(w*h);savedDepth=new Float32Array(w*h);savedFocal=0
  frame=ctx.createImageData(w,h);buf=new Uint32Array(frame.data.buffer);depth=new Float32Array(w*h)
 }
 // Prime material pixels during loading, before the first camera pan.
 function prepare(maps){
  for(const map of maps)if(!pictures.has(map))pictures.set(map,getPixels(map.image))
 }
 function project(pts,m,uv){
  const count=pts.length/3
  if(count>sx.length){
   sx=new Float32Array(count);sy=new Float32Array(count);inv=new Float32Array(count)
   u=new Float32Array(count);v=new Float32Array(count)
  }
  const a=mv.multiplyMatrices(cam,m).elements
  for(let i=0,j=0;i<count;i++,j+=3){
   let x=pts[j],y=pts[j+1],z=pts[j+2]
   let d=-a[2]*x-a[6]*y-a[10]*z-a[14]
   if(d<=.06){inv[i]=0;continue}
   let k=1/d
   sx[i]=w*.5+(a[0]*x+a[4]*y+a[8]*z+a[12])*focal*k
   sy[i]=h*.5-(a[1]*x+a[5]*y+a[9]*z+a[13])*focal*k
   inv[i]=k
   if(uv){u[i]=uv[i*2]*k;v[i]=(1-uv[i*2+1])*k}
  }
 }
 // Scan convert in screen space. Reciprocal Z is linear across a triangle,
 // including the perspective-correct UVs for the paved roads and shadows.
 function triangle(i,j,k,col,mode,alpha,fog){
  if(!inv[i]||!inv[j]||!inv[k])return
  let q
  if(sy[i]>sy[j]){q=i;i=j;j=q}
  if(sy[j]>sy[k]){q=j;j=k;k=q}
  if(sy[i]>sy[j]){q=i;i=j;j=q}
  let x0=sx[i],x1=sx[j],x2=sx[k],y0=sy[i],y1=sy[j],y2=sy[k]
  let start=Math.max(0,Math.ceil(y0-.5)),end=Math.min(h,Math.ceil(y2-.5))
  if(end<=start||Math.max(x0,x1,x2)<0||Math.min(x0,x1,x2)>w)return
  let ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-bx*ay
  if(Math.abs(det)<.05)return
  let m=1/det,da=inv[j]-inv[i],db=inv[k]-inv[i]
  let dzdx=(da*by-db*ay)*m,dzdy=(db*ax-da*bx)*m
  let du=0,dv=0,duy=0,dvy=0
  if(mode){
   du=((u[j]-u[i])*by-(u[k]-u[i])*ay)*m
   dv=((v[j]-v[i])*by-(v[k]-v[i])*ay)*m
   duy=((u[k]-u[i])*ax-(u[j]-u[i])*bx)*m
   dvy=((v[k]-v[i])*ax-(v[j]-v[i])*bx)*m
  }
  let long=bx/by,top=ay?ax/ay:0,lower=by===ay?0:(x2-x1)/(by-ay)
  for(let y=start;y<end;y++){
   const ry=y+.5-y0
   let xa=x0+ry*long,xb=ry<ay?x0+ry*top:x1+(ry-ay)*lower
   let left=Math.max(0,Math.ceil(Math.min(xa,xb)-.5)),right=Math.min(w,Math.ceil(Math.max(xa,xb)-.5))
   if(right<=left)continue
   let rx=left+.5-x0,z=inv[i]+dzdx*rx+dzdy*ry
   let off=y*w+left,stop=y*w+right
   if(mode===0){
    if(alpha>=1){
     for(;off<stop;off++,z+=dzdx)if(z>depth[off]){depth[off]=z;buf[off]=col}
    }else for(;off<stop;off++,z+=dzdx)if(z>depth[off])buf[off]=mix(buf[off],col,alpha)
    continue
   }
   let tx=u[i]+du*rx+duy*ry,ty=v[i]+dv*rx+dvy*ry
   if(mode===3&&fog<.003){
    const pixels=tex.data,tw=tex.w,th=tex.h
    const cr=(col&255)/175,cg=((col>>8)&255)/175,cb=((col>>16)&255)/175
    for(;off<stop;off++,z+=dzdx,tx+=du,ty+=dv){
     if(z<=depth[off])continue
     const t=pixels[Math.min(th-1,ty*th/z|0)*tw+Math.min(tw-1,tx*tw/z|0)]
     if((t>>>24)<100)continue
     buf[off]=tint((t&255)*cr,((t>>8)&255)*cg,((t>>16)&255)*cb)
     depth[off]=z
    }
    continue
   }
   for(;off<stop;off++,z+=dzdx,tx+=du,ty+=dv){
    if(z<=depth[off])continue
    if(mode===1||mode===3){
     let a=Math.min(tex.w-1,tx*tex.w/z|0),b=Math.min(tex.h-1,ty*tex.h/z|0)
     const t=tex.data[b*tex.w+a]
     if(mode===3&&(t>>>24)<100)continue
     if(mode===3)buf[off]=mix(tint((t&255)*(col&255)/175,((t>>8)&255)*((col>>8)&255)/175,((t>>16)&255)*((col>>16)&255)/175),fogCol,fog)
     else buf[off]=mix(t,fogCol,fog)
     depth[off]=z
    }else{
     let a=tx/z-.5,b=ty/z-.5,s=1-4*(a*a+b*b)
     if(s>0)buf[off]=transparentStage?((255*alpha*s*s)<<24)|(col&0xffffff):mix(buf[off],col,alpha*s*s)
    }
   }
  }
 }
 // Keep a single shared scratch buffer. Project each animated mesh
 // before transforming the next one. General textures use glTF UVs.
 let skinned=new Float32Array(0)
 const topDown=new WeakMap(),transform=new T.Matrix4(),palette=[]
 function deform(obj){
  const {position,skinIndex,skinWeight}=obj.geometry.attributes
  const pos=position.array,ids=skinIndex.array,weights=skinWeight.array
  if(skinned.length<pos.length)skinned=new Float32Array(pos.length)
  const {bones,boneInverses}=obj.skeleton
  // Precompute the local skin palette once per bone, not per influence.
  for(let i=0;i<bones.length;i++){
   const out=palette[i]??=new T.Matrix4()
   transform.multiplyMatrices(bones[i].matrixWorld,boneInverses[i])
   out.multiplyMatrices(obj.bindMatrixInverse,transform).multiply(obj.bindMatrix)
  }
  for(let j=0,t=0;j<pos.length;j+=3,t+=4){
   const x=pos[j],y=pos[j+1],z=pos[j+2]
   let px=0,py=0,pz=0
   for(let k=t;k<t+4;k++){
    const w=weights[k]
    if(!w)break
    const a=palette[ids[k]].elements
    px+=w*(a[0]*x+a[4]*y+a[8]*z+a[12])
    py+=w*(a[1]*x+a[5]*y+a[9]*z+a[13])
    pz+=w*(a[2]*x+a[6]*y+a[10]*z+a[14])
   }
   skinned[j]=px;skinned[j+1]=py;skinned[j+2]=pz
  }
  return skinned.length===pos.length?skinned:skinned.subarray(0,pos.length)
 }
 function uvFor(g){
  if(!topDown.has(g)){
   const uv=g.attributes.uv.array.slice()
   for(let i=1;i<uv.length;i+=2)uv[i]=1-uv[i]
   topDown.set(g,uv)
  }
  return topDown.get(g)
 }
 function mesh(obj,m){
  let g=obj.geometry,mat=obj.material
  if(!g.boundingSphere)g.computeBoundingSphere()
  sphere.copy(g.boundingSphere).applyMatrix4(m).applyMatrix4(cam)
  const c=sphere.center,r=sphere.radius,z=-c.z
  if(z+r<=.06||z-r>2.45/fogD||Math.abs(c.x)>z*xSlope+r*xMargin||Math.abs(c.y)>z*ySlope+r*yMargin)return
  let a=m.elements,s=Math.hypot(a[0],a[1],a[2])
  if(s<.0001)return
  let alpha=mat.opacity
  if(alpha<.012)return
  const terrain=mat.userData.floor
  const general=mat.userData.oda
  const woven=mat.userData.fabric||general
  const cover=mat.map&&!terrain&&!mat.isMeshBasicMaterial&&(woven||z<34)
  if(terrain||cover||mat.isMeshBasicMaterial){
   const mode=terrain?1:cover?3:mat.map?2:0
   let col=mat.color.getHex(),tintColor=tint(col>>>16,col>>8&255,col&255)
   if(terrain||cover){
    if(!pictures.has(mat.map))pictures.set(mat.map,getPixels(mat.map.image))
    tex=pictures.get(mat.map)
   }
   if(general)project(deform(obj),m,uvFor(g))
   else project(g.attributes.position.array,m,mode?g.attributes.uv.array:null)
   const faces=mode===3&&obj.isInstancedMesh&&obj.userData.scenery&&!woven?faceSamples(g,tex):null
   const lx=(a[0]*.61+a[1]*.73-a[2]*.33)/s,ly=(a[4]*.61+a[5]*.73-a[6]*.33)/s,lz=(a[8]*.61+a[9]*.73-a[10]*.33)/s
   const fogAtCenter=1-Math.exp(-z*z*fogD*fogD)
   const idx=g.index.array,end=Math.min(idx.length,g.drawRange.count)
   for(let f=0;f<end;f+=3){
    let i=idx[f],j=idx[f+1],k=idx[f+2]
    if(!(inv[i]&&inv[j]&&inv[k]))continue
    if((sx[i]<0&&sx[j]<0&&sx[k]<0)||(sx[i]>=w&&sx[j]>=w&&sx[k]>=w)||
       (sy[i]<0&&sy[j]<0&&sy[k]<0)||(sy[i]>=h&&sy[j]>=h&&sy[k]>=h))continue
    if(mode===3){
     const area=(sx[j]-sx[i])*(sy[k]-sy[i])-(sy[j]-sy[i])*(sx[k]-sx[i])
     if(Math.abs(area)<.12)continue
     const n=g.attributes.normal,c=g.attributes.color
     const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
     const sun=lx*nx+ly*ny+lz*nz
     const gain=woven?201+48*sun:mat.userData.foliage?117+76*Math.max(0,sun):117+98*Math.max(0,sun)
     // Signed area above is twice the number of covered pixels.
     if(faces&&Math.abs(area)<88){
      const color=tint(faces[f]*gain,faces[f+1]*gain,faces[f+2]*(gain+8))
      triangle(i,j,k,mix(color,fogCol,fogAtCenter),0,1,0)
      continue
     }
     tintColor=woven?tint(gain+27,gain+10,gain+2):tint(gain*1.06*Math.sqrt(c.getX(i)),gain*Math.sqrt(c.getY(i)),(gain+8)*Math.sqrt(c.getZ(i)))
    }
    const d=3*fogD/(inv[i]+inv[j]+inv[k])
    const fog=1-Math.exp(-d*d)
    triangle(i,j,k,tintColor,mode,terrain?1:Math.min(.99,alpha)*(1-fog),fog)
   }
   return
  }
  let px=z/(s*focal)
  const level=(!g.attributes.color||px<.018) ? .001 : px<.046 ? .057 : px<.095 ? .119 : px<.19 ? .22 : .38
  if(!cache.has(g))cache.set(g,new Map())
  let lod=cache.get(g)
  if(!lod.has(level))lod.set(level,simplify(g,level))
  const {pts,idx,shade}=lod.get(level)
  project(pts,m,null)
  const lx=(.608*a[0]+.793*a[1]-.33*a[2])/s,ly=(.608*a[4]+.793*a[5]-.33*a[6])/s,lz=(.608*a[8]+.793*a[9]-.33*a[10])/s
  const fade=Math.exp(-z*z*fogD*fogD)
  for(let f=0,l=0;f<idx.length;f+=3,l+=6){
   let i=idx[f],j=idx[f+1],k=idx[f+2]
   if(!inv[i]||!inv[j]||!inv[k])continue
   if((sx[i]<0&&sx[j]<0&&sx[k]<0)||(sx[i]>=w&&sx[j]>=w&&sx[k]>=w)||
      (sy[i]<0&&sy[j]<0&&sy[k]<0)||(sy[i]>=h&&sy[j]>=h&&sy[k]>=h))continue
   if(Math.abs((sx[j]-sx[i])*(sy[k]-sy[i])-(sy[j]-sy[i])*(sx[k]-sx[i]))<.18)continue
   let nx=shade[l],ny=shade[l+1],nz=shade[l+2]
   let light=Math.max(0,nx*lx+ny*ly+nz*lz),up=(a[1]*nx+a[5]*ny+a[9]*nz)/s
   let val=.70+.11*up+.48*light
   let color=tint(shade[l+3]*(val+light*.08),shade[l+4]*val,shade[l+5]*(val+.13-light*.2))
   let fog=1-fade
   if(r>10){let d=3*fogD/(inv[i]+inv[j]+inv[k]);fog=1-Math.exp(-d*d)}
   triangle(i,j,k,mix(color,fogCol,fog),0,1,0)
  }
 }
 function backdrop(camera,skyObj){
  buf.fill(transparentStage?0:fogCol)
  if(!skyObj)return
  if(!sky)sky=getPixels(skyObj.material.map.image)
  const a=camera.matrixWorld.elements,angle=Math.atan2(-a[8],a[10])
  let horizon=h*.5-a[9]*focal/Math.sqrt(1-a[9]*a[9])
  let scale=sky.w/(Math.PI*focal)
  let row=Math.min(h,Math.ceil(horizon+focal*.29))
  for(let y=0;y<row;y++){
   let v=Math.max(0,Math.min(sky.h-1,Math.floor(sky.h*.65+(y-horizon)*scale)))
   let f=Math.max(0,Math.min(1,(y-horizon+focal*.05)/(focal*.34)))
   for(let x=0;x<w;x++){
    let t=Math.floor((angle/Math.PI+2.5)*sky.w+(x-w*.5)*scale)
    let u=Math.abs((t+sky.w*4)%(2*sky.w)-sky.w)
    buf[y*w+x]=mix(sky.data[v*sky.w+Math.min(u,sky.w-1)],fogCol,f)
   }
  }
 }
 function points(obj){
  let m=obj.material
  project(obj.geometry.attributes.position.array,obj.matrixWorld,null)
  for(let i=0;i<obj.geometry.attributes.position.count;i++){
   let x=Math.round(sx[i]),y=Math.round(sy[i]),z=inv[i]
   if(!z||x<0||x>=w||y<0||y>=h||z<=depth[y*w+x])continue
   let r=Math.min(18,Math.max(1,Math.round(m.size*focal*z*.3)))
   let color=m.map?(m.color.b>.8?tint(65,185,255):tint(255,179,49)):tint(255,219,132)
   for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++)for(let q=Math.max(0,x-r);q<=Math.min(w-1,x+r);q++){
    let falloff=Math.max(0,1-((j-y)**2+(q-x)**2)/(r*r))
    if(falloff>0)buf[j*w+q]=mix(buf[j*w+q],color,falloff*(m.map?.74:.63))
   }
  }
 }
 function render(scene,camera){
  cam.copy(camera.matrixWorldInverse);focal=camera.projectionMatrix.elements[5]*h*.5;fogD=scene.fog.density
  // Compute the exact side-plane normals once per view, including portrait.
  xSlope=w*.5/focal;ySlope=h*.5/focal
  xMargin=Math.hypot(1,xSlope);yMargin=Math.hypot(1,ySlope)
  scene.updateMatrixWorld()
  let opaque=[],staticMeshes=[],transparent=[],particles=[],skyObj,signature=''
  scene.traverseVisible(o=>{
   if(o.isPoints)particles.push(o)
   if(!o.isMesh)return
   if(o.renderOrder===-3)skyObj=o
   else if(o.material.isMeshBasicMaterial)transparent.push(o)
   else if(o.userData.scenery){
    staticMeshes.push(o)
    signature+=o.id+'.'+(o.instanceMatrix?.version||0)+'.'+(o.count||0)+'/'
   }else opaque.push(o)
  })
  // Preserve depth as well as colour so units can walk behind scenery.
  if(savedCam.equals(cam)&&savedFocal===focal&&savedFog===fogD&&signature===savedScene){
   buf.set(savedPixels);depth.set(savedDepth)
  }else{
   depth.fill(0);backdrop(camera,skyObj)
   for(const obj of staticMeshes){
    if(obj.isInstancedMesh){
     for(let i=0;i<obj.count;i++){
      obj.getMatrixAt(i,inst)
      mesh(obj,local.multiplyMatrices(obj.matrixWorld,inst))
     }
    }else mesh(obj,obj.matrixWorld)
   }
   savedCam.copy(cam);savedFocal=focal;savedFog=fogD;savedScene=signature
   savedPixels.set(buf);savedDepth.set(depth)
  }
  for(const obj of opaque)mesh(obj,obj.matrixWorld)
  for(const obj of transparent)mesh(obj,obj.matrixWorld)
  for(const obj of particles)points(obj)
  ctx.putImageData(frame,0,0)
 }
 return {setSize,render,prepare,shadowMap:{},dispose(){savedPixels=savedDepth=frame=buf=depth=sky=tex=null}}
}
