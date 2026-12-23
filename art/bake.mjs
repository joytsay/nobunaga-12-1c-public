import sharp from 'sharp'
import {X,pathSample,river,fade,terrain,crossings} from '../lib/valley.js'
const W=4096,H=2560,scale=X/W
const {data:atlas,info:{width}}=await sharp('art/herbs.webp').removeAlpha().raw().toBuffer({resolveWithObject:true})
const wood=await sharp('public/quarry.webp').removeAlpha().raw().toBuffer()
const tile=width/2-10
const out=Buffer.alloc(W*H*3),hmap=Buffer.alloc(W*H),path={}
const noise=new Float32Array(256*256)
let seed=7318
for(let i=0;i<noise.length;i++){seed=Math.imul(1664525,seed)+1013904223|0;noise[i]=seed/2147483648}
function n(x,z){
 let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
 a=a*a*(3-2*a);b=b*b*(3-2*b)
 const x1=i&255,x2=(i+1)&255,y1=(j&255)<<8,y2=((j+1)&255)<<8
 return (noise[y1+x1]*(1-a)+noise[y1+x2]*a)*(1-b)+(noise[y2+x1]*(1-a)+noise[y2+x2]*a)*b
}
function tex(u,v,t){
 const x=Math.floor(u*tile),y=Math.floor(v*tile)
 return (5+Math.abs(x%tile)+(t&1)*width/2+(5+Math.abs(y%tile)+(t>>1)*width/2)*width)*3
}
const clamp=c=>Math.min(255,Math.max(0,c))
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const id=j*W+i,x=i*scale,z=j*scale
 const p=pathSample(x,z,path),d=p.d
 const low=n(x*.43,z*.43),fine=n(x*6,z*6),coarse=n(x*1.8,z*1.8)
 const jitter=low*.61+coarse*.38+.2*fine+.12*n(i,j),sd=d+jitter
 let road=fade(3.13,.97,sd)*(.82+.085*coarse)
 const wet=Math.abs(x-river(z)),water=fade(2.41,1.86,wet+jitter*.28)
 const grass=tex(x/5.4+.023*coarse,z/5.5+.036*low,0)
 const fern=tex(z/5.7,x/5,2)
 const creek=tex(z/4.9+.04*low,x/5.1+.03*coarse,3)
 let soil=tex((p.side+9.44+.09*low)/6.6,(p.run+7.7+.06*coarse)/6.2,1)
 const forest=fade(2.4,6,sd)*(.57+.21*low+.14*fine)
 const h=terrain(x,z,d)
 let light=1+.079*n(x*.24,z*.24)+.091*low+.054*coarse+.021*fine
 let bridge=false
 if(wet<6.7&&d<3.12){
  for(const {x:bx,z:bz,c,s} of crossings){
   let a=(x-bx)*c+(z-bz)*s,b=(z-bz)*c-(x-bx)*s
   if(Math.abs(a)<4.55&&Math.abs(b)<2.51){
    soil=tex((a+4.55)/4.55,(b+2.55)/5.1,3)
    light*=1.24-.34*fade(2.17,2.51,Math.abs(b))
    bridge=true
   }
  }
 }
 let rough=atlas[soil+1]
 const shore=fade(2.9,1.96,wet+jitter*.23)
 for(let k=0;k<3;k++){
  let field=atlas[grass+k]*(1-forest)+atlas[fern+k]*forest
  field=field*(1-road)+atlas[soil+k]*road
  field=(field*(1-shore)+atlas[soil+k]*shore)*(1-water)+water*(atlas[creek+k]*.78+(k===0?7:k===1?47:56))
  let col=(bridge?wood[soil+k]:field)*light
  out[id*3+k]=clamp(col*(k===0?.91:k===1?1:1.1))
 }
 hmap[id]=clamp(122+road*((rough-100)*.63+fine*8)+(1-road)*(fine*12+coarse*11)+h*6)
}
let file=sharp(out,{raw:{width:W,height:H,channels:3}})
await file.clone().webp({quality:84}).toFile('public/valley.webp')
await file.clone().resize(2048).webp({quality:82}).toFile('public/valley-lite.webp')
await sharp(hmap,{raw:{width:W,height:H,channels:1}}).resize(2048).webp({quality:78}).toFile('public/relief.webp')
// A leafy detail layer for the canopies, and a shaded continuation outside the playable area.
const foliage=sharp('art/herbs.webp').extract({left:6,top:width/2+6,width:width/2-12,height:width/2-12})
await foliage.clone().resize(512).modulate({brightness:1.45,saturation:.85}).webp({quality:83}).toFile('public/leaves.webp')
const forestTile=await foliage.clone().resize(224).modulate({brightness:.81,saturation:.78}).png().toBuffer()
await sharp({create:{width:2048,height:1536,channels:3,background:'#283917'}}).composite([{input:forestTile,tile:true}]).webp({quality:63}).toFile('public/foothills.webp')
