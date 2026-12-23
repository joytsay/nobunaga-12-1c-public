import * as T from 'three'
export function makeSilk(image,hero,team,low=false){
 const fabric=document.createElement('canvas')
 fabric.width=fabric.height=128
 const ctx=fabric.getContext('2d')
 for(let x=0;x<128;x++){
  const r=Math.round(169+43*Math.sin(x*.26)+23*Math.sin(x*.11))
  ctx.fillStyle='rgb('+r+',6,19)';ctx.fillRect(x,0,1,128)
 }
 const tex=new T.CanvasTexture(fabric)
 tex.colorSpace=T.SRGBColorSpace
 const material=low?new T.MeshLambertMaterial({map:tex,emissive:0x250000,side:T.DoubleSide}):new T.MeshStandardMaterial({map:tex,bumpMap:tex,emissive:0x5b0000,emissiveIntensity:.31,bumpScale:.018,roughness:.8,side:T.DoubleSide})
 material.userData.fabric=true
 return material
}
export function flutter(mesh,now,run,phase){
 const g=mesh.geometry,p=g.attributes.position,uv=g.attributes.uv
 for(let i=0;i<p.count;i++){
  const t=1-uv.getY(i),x=uv.getX(i)*2-1
  const fold=Math.sin(x*13-t*2+.33*Math.sin(phase+now*3))
  const wave=Math.sin(now*(4.55+run*2.1)-t*4.7+x*1.6+phase)
  const sweep=t*t*(.072*wave+.026*Math.sin(t*11+x*8-now*7))
  p.setXYZ(i,x*(.307+.238*t+.047*Math.sin(Math.PI*t))+sweep,
    -t*(1.39-.104*x*x+.023*Math.cos(x*11))+t*t*run*.07*wave,
    .081+.88*t+.18*t*t+(.023+.034*t)*fold+.022*Math.cos(7*x+t*.32)+t*(.08*wave+.31*run))
 }
 p.needsUpdate=true;g.computeVertexNormals()
}
export function archUV(g,name){
 const {position:p,color:c,normal:n}=g.attributes,uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 const col=new T.Color()
 const castle=['Watch','Citadel','Lodge'].includes(name)
 for(let i=0;i<p.count;i++){
  col.fromBufferAttribute(c,i)
  const {r,g:green,b}=col
  const stone=(name==='Spring'&&b<.66)||name==='Boulder'||name==='Lamp'||(castle&&p.getY(i)<(name==='Lodge'?.78:1.35))
  const wood=!stone&&r>green*1.52&&green<.04
  const slate=!wood&&!stone&&b>r*1.04&&b<.32
  const tile=stone?2:wood?3:slate?0:1
  const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i))
  const wrap=q=>.012+.476*(1-Math.abs((q*(stone?.31:.34)+22)%2-1))
  uv.setXY(i,.5*(tile%2)+wrap((x>z&&x>y?p.getZ(i):p.getX(i))+.53),1-.5*(tile>>1)-wrap((y>x&&y>z?p.getZ(i):p.getY(i))+.24))
  if(stone)c.setXYZ(i,.94,.92,.71)
  else if(name==='Spring')c.setXYZ(i,.025,.13,1.2)
  else if(wood)c.setXYZ(i,1,.82,.69)
  else if(slate)c.setXYZ(i,.31,.51,.66)
  else c.setXYZ(i,Math.min(1,1.65*r),Math.min(1,green*1.41),Math.min(1,b*1.24))
 }
 g.setAttribute('uv',uv)
 return g
}
export function lightProbe(renderer,scene,sky){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256
 const g=canvas.getContext('2d');g.fillStyle='#acbaca';g.fillRect(0,0,512,256)
 g.drawImage(sky.image,0,24,512,149);g.fillStyle='#617247';g.fillRect(0,159,512,97)
 const atmosphere=new T.CanvasTexture(canvas);atmosphere.colorSpace=T.SRGBColorSpace
 const pm=new T.PMREMGenerator(renderer),probe=pm.fromEquirectangular(atmosphere)
 scene.environment=probe.texture;scene.environmentIntensity=.62
 pm.dispose();atmosphere.dispose()
 return probe
}

// Irregular overlapping clusters retain the branch silhouettes at a distance.
export function canopyUV(g){
 const {position:p,color:c,normal:n}=g.attributes,uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 // Choose the plane with the largest projected area, without folding UVs at a seam.
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),d=Math.abs(n.getZ(i))
  const u=(a>b&&a>d?z:x)/8.25+.5,v=b>a&&b>d?z/8.25+.5:(y+1.05)/7.66
  uv.setXY(i,T.MathUtils.clamp(u,.005,.995),T.MathUtils.clamp(v,.005,.995))
  const r=c.getX(i),green=c.getY(i),blue=c.getZ(i)
  const shade=.53+Math.max(0,y)*.08
  if(green>r)c.setXYZ(i,Math.min(1,(.13+2.2*r)*shade),Math.min(.97,(.28+1.89*green)*shade),Math.min(.96,(.23+3*blue)*shade))
  else c.setXYZ(i,.28,.123,.089)
 }
 g.setAttribute('uv',uv)
 return g
}
