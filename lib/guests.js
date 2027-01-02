// 酒池肉林軍: guest heroes of this site, open to both armies. Skeleton and clips are those of 明智秀滿;
// scripts/make-guest.py puts the model together from parts of several heroes. v holds the numbers of each tip in reading order.
import {mapUnits} from './map121.js'
const {walk,run,scale,hit,cast,period,feet,clips}=mapUnits.find(h=>h.name==='明智秀滿')
const per=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const skill=(key,id,name,cost,cd,rng,area,v,say)=>({key,id,name,anim:'',base:'guest',cost,cd:per(v.length,i=>Array.isArray(cd)?cd[i]:cd),rng:per(v.length,()=>rng),area:per(v.length,()=>area),
 dur:per(v.length,()=>0),power:per(v.length,()=>0),art:null,level:key==='T'?6:1,passive:false,v,tips:v.map(q=>say(...q))})
export const guests=[{
 id:'Gc01',name:'菜澤哲信',model:'guest1',art:'guest1',source:'酒池肉林軍',camp:4,side:3,walk,run,scale,hit,cast,period,feet,clips,
 move:305,hp:1050,mp:360,atk:72,str:26,agi:24,int:25,grow:[2.6,2.2,2.4],prim:'STR',range:128,
 skills:[
  skill('W','gc01W','借一下啊',[90,105,120,135],14,600,0,per(4,i=>[90+70*i,.6+.2*i,20+5*i,5,25+10*i,20+5*i]),
   (d,z,a,s,g,m)=>`「學弟，借一下啊～」當場把學姊借走，學弟傻在原地。對敵人造成${d}點傷害並使其傻眼${z}秒，士氣低落攻擊力降低${a}%，持續${s}秒。學姊飄到菜澤哲信身旁加油，期間他的攻擊速度提高${g}%、移動速度提高${m}%。`),
  skill('E','gc01E','英文演講',[110,130,150,170],18,0,450,per(4,i=>[450,2+.5*i,30,80+60*i,1+.25*i]),
   (r,s,m,d,z)=>`「Ladies and gentlemen…um…」半徑${r}內的敵人聽得頭昏腦脹，沉默${s}秒，移動速度降低${m}%。接著英文老師飄然登場，使出身體絕招「Stand Up 飛身重擊」，再造成${d}點傷害並暈眩${z}秒。`),
  skill('R','gc01R','蔡不挑',[120,140,160,180],20,0,400,per(4,i=>[400,6,45+25*i,35,30+10*i,6]),
   (r,n,d,m,a,s)=>`夜店燈光一亮，他見誰都說「我都可以！」。對身邊半徑${r}內的敵人放電${n}次，每次${d}點傷害並降低移動速度${m}%，不分武將小兵，人人有份。同時自己越跳越起勁，攻擊速度提高${a}%，持續${s}秒。`),
  skill('T','gc01T','檸檬汁',[150,200,250],[80,70,60],0,450,per(3,i=>[40+10*i,3+i,8,450,15+5*i]),
   (h,g,s,r,p)=>`高中時爸爸每天帶來的一瓶愛。一口喝下，解除身上所有不良狀態並立刻回復${h}%生命，之後每秒再回復${g}%生命，持續${s}秒。也分一口給半徑${r}內的友軍，各回復${p}%生命。`)
 ]
}]
// What he calls out while casting.
export const lines={gc01W:'學弟，借一下啊～',gc01E:'Ladies and gentlemen… um…',gc01R:'我都可以！',gc01T:'謝謝爸的檸檬汁！'}
