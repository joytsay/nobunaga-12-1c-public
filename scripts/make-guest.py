# Builds the guest hero 菜澤哲信 and the English teacher out of parts of the map's own models (kitbash):
#   菜澤哲信: legs, cuirass and clips of 明智秀滿, head and long coat of 雜賀孫市, shoulder plates and beads of 本多忠勝,
#   trident of 前田慶次; new: tortoiseshell glasses, the falling strand of hair, a heart, jeans, yellow boots, lemon juice.
#   The teacher: body and clips of 阿市, head of 阿國; new: thin glasses and a pencil as long as a spear.
# No photograph is used or stored. Usage: python3 scripts/make-guest.py [folder]   (numpy and Pillow)
# The folder holds portrait, W, E, R, T and crest (.png) as painted by scripts/guest-art.js, to be scaled and stored.
import json,struct,io,math,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
PUB='public/'
CJK='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
font=lambda n:ImageFont.truetype(CJK,n,index=3)
class Model:
 def __init__(m,name):
  b=open(PUB+'general-'+name+'.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];m.g=json.loads(b[20:20+n]);m.raw=b[28+n:];p=m.g['meshes'][0]['primitives'][0];m.at=p['attributes'];m.ix=p['indices']
  m.P,m.N,m.U,m.W,m.B=(m.acc(m.at[k]) for k in('POSITION','NORMAL','TEXCOORD_0','WEIGHTS_0','JOINTS_0'));m.B=m.B.astype(int);m.F=m.acc(m.ix).reshape(-1,3).astype(int)
  m.bones=np.array([np.linalg.inv(x.reshape(4,4).T)[:3,3] for x in m.acc(m.g['skins'][0]['inverseBindMatrices'])]);m.main=m.B[np.arange(len(m.B)),m.W.argmax(1)]
  m.map=Image.open(io.BytesIO(m.view(m.g['images'][0]['bufferView']))).convert('RGBA').resize((512,512))
  key={};w=[key.setdefault(tuple(q),len(key)) for q in np.round(m.P,3)];par=list(range(len(key)))   # parts: triangles that share corners
  def f(x):
   while par[x]!=x:par[x]=par[par[x]];x=par[x]
   return x
  for a,b_,c in m.F:par[f(w[a])]=f(w[b_]);par[f(w[b_])]=f(w[c])
  m.part=np.array([f(w[a]) for a in m.F[:,0]])
 def view(m,i):v=m.g['bufferViews'][i];o=v.get('byteOffset',0);return m.raw[o:o+v['byteLength']]
 def acc(m,i):
  a=m.g['accessors'][i];t={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5126:'<f4'}[a['componentType']];k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];q=np.frombuffer(m.view(a['bufferView']),t,a['count']*k,a.get('byteOffset',0)).reshape(a['count'],-1)
  return q/{'i1':127,'u1':255,'<i2':32767,'<u2':65535}[t] if a.get('normalized') else q
 def boxes(m):                                                # (triangle mask, corner, corner) of each part
  return [(m.part==c,m.P[np.unique(m.F[m.part==c])].min(0),m.P[np.unique(m.F[m.part==c])].max(0)) for c in sorted(set(m.part))]
 def near(m,lo,hi,tol=.03):                                    # the part that fills this box
  q=min(m.boxes(),key=lambda t:np.abs(t[1]-lo).sum()+np.abs(t[2]-hi).sum());assert np.abs(q[1]-lo).max()<tol and np.abs(q[2]-hi).max()<tol,(lo,hi,q[1:]);return q[0]
BODY={}
def start(size,regions):BODY.update({k:[] for k in 'PNUWB'},F=[],A=size,R=regions)
def graft(m,tris,bones,move=(0,0,0),slot=(0,0,1),scale=1,pivot=(0,0,0)):   # slot: where its picture (512 px) lies in the new atlas
 v,i=np.unique(m.F[tris],return_inverse=True);base=sum(map(len,BODY['P']));pv=np.array(pivot)
 BODY['P'].append((m.P[v]-pv)*scale+pv+np.array(move));BODY['N'].append(m.N[v].astype(float));BODY['U'].append((m.U[v]*512*slot[2]+np.array(slot[:2]))/BODY['A']);BODY['W'].append(m.W[v].astype(float));BODY['B'].append(np.vectorize(bones)(m.B[v]));BODY['F'].append(i.reshape(-1,3)+base)

# ---------- small shapes ----------
def put(pos,uv,faces,wt,k,flip=False):
 P,N,U,W,B,F,A,R=(BODY[q] for q in('P','N','U','W','B','F','A','R'))
 pos=np.asarray(pos,float);uv=np.asarray(uv,float);n=np.zeros_like(pos);base=sum(len(p) for p in P)
 f=np.asarray(faces);f=f[:,::-1] if flip else f
 c=np.cross(pos[f[:,1]]-pos[f[:,0]],pos[f[:,2]]-pos[f[:,0]])
 for i in range(3):np.add.at(n,f[:,i],c)
 key={}                                                       # share normals along a seam
 for i,p in enumerate(np.round(pos,5)):key.setdefault(tuple(p),[]).append(i)
 for q in key.values():
  if len(q)>1:n[q]=n[q].sum(0)
 n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
 x,y,w,h=R[k];m=6;P.append(pos);N.append(n);U.append(np.c_[(x+m+np.clip(uv[:,0],0,1)*(w-2*m))/A,(y+m+np.clip(uv[:,1],0,1)*(h-2*m))/A])
 ws,bs=np.zeros((len(pos),4)),np.zeros((len(pos),4),int)
 for i in range(len(pos)):
  q=wt(pos[i]) if callable(wt) else wt
  q=sorted(((j,a) for j,a in q.items() if a>1e-4),key=lambda t:-t[1])[:4];s=sum(a for _,a in q)
  for c_,(j,a) in enumerate(q):bs[i,c_]=j;ws[i,c_]=a/s
 W.append(ws);B.append(bs);F.append(f+base)
def grid(a,b):
 f=[]
 for j in range(a):
  for i in range(b):
   p=j*(b+1)+i;f+=[(p,p+b+1,p+1),(p+1,p+b+1,p+b+2)]
 return f
def ball(c,r,k,wt,seg=14,rings=9,v0=0,v1=1,shape=None,uv=None):
 pos,tex=[],[]
 for j in range(rings+1):
  v=v0+(v1-v0)*j/rings;th=v*math.pi
  for i in range(seg+1):
   u=i/seg;a=(u-.5)*2*math.pi;p=np.array([math.sin(th)*math.sin(a),math.cos(th),math.sin(th)*math.cos(a)])
   if shape:p=shape(p)
   pos.append(np.array(c)+p*np.array(r));tex.append(uv(u,v,p) if uv else(u,(v-v0)/(v1-v0)))
 put(pos,tex,grid(rings,seg),wt,k)
def tube(path,radii,k,wt,seg=10,up=(0,0,1),caps=True,uv=None):
 path=[np.array(p,float) for p in path];pos,tex=[],[];L=np.r_[0,np.cumsum([np.linalg.norm(b-a) for a,b in zip(path,path[1:])])]
 if caps:path=[path[0]]+path+[path[-1]];radii=[(1e-4,1e-4)]+list(radii)+[(1e-4,1e-4)];L=np.r_[0,L,L[-1]]
 n=len(path)
 for j,(p,r) in enumerate(zip(path,radii)):
  a,b=path[max(0,j-1)],path[min(n-1,j+1)]
  if np.linalg.norm(b-a)<1e-9:b=path[-1];a=path[0]
  t=(b-a)/np.linalg.norm(b-a);front=np.array(up,float);front-=t*front.dot(t);front/=np.linalg.norm(front);side=np.cross(front,t)   # u runs front-centred
  rx,rz=r if isinstance(r,tuple) else(r,r)
  for i in range(seg+1):
   q=(i/seg-.5)*2*math.pi;pos.append(p+side*math.sin(q)*rx+front*math.cos(q)*rz);tex.append(uv(i/seg,L[j]/L[-1]) if uv else(i/seg,L[j]/L[-1]))
 f=grid(n-1,seg);pp=np.array(pos);c=pp.mean(0)
 # outward winding, whatever the direction of the path
 s=0
 for q in f:
  g=np.cross(pp[q[1]]-pp[q[0]],pp[q[2]]-pp[q[0]]);m=(pp[q[0]]+pp[q[1]]+pp[q[2]])/3
  axis=min(path,key=lambda z:np.linalg.norm(z-m));s+=g.dot(m-axis)
 put(pos,tex,f,wt,k,flip=s<0)
def slab(a,b,c,d_,k,wt,uv=((0,0),(1,0),(1,1),(0,1))):put([a,b,c,d_],uv,[(0,1,2),(0,2,3)],wt,k)
def ring(c,r,thick,k,wt,seg=16,side=6,flat=.9):
 pos,tex=[],[]
 for j in range(seg+1):
  a=j/seg*2*math.pi
  for i in range(side+1):
   b=i/side*2*math.pi;q=r+thick*math.cos(b);pos.append((c[0]+q*math.cos(a),c[1]+q*math.sin(a)*flat,c[2]+thick*math.sin(b)));tex.append((j/seg,i/side))
 put(pos,tex,grid(seg,side),wt,k,flip=True)
ramp=lambda x,a,b:min(1,max(0,(x-a)/(b-a)))


# ---------- 菜澤哲信 ----------
def dye(a,m,lo,hi,gain,gamma=1):
 t=np.clip(a[m][:,:3]@[.3,.55,.15]/255*gain,0,1)[:,None]**gamma;q=a[m];q[:,:3]=np.array(lo)*(1-t)+np.array(hi)*t;a[m]=q
def pixels(im,size,top=.5):
 a=np.asarray(im.resize((size,size),Image.LANCZOS)).astype(float)[:int(size*top)].copy();yy,xx=np.mgrid[0:a.shape[0],0:size]/size*1000
 return a,lambda x0,y0,x1,y1:(xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1)
def brush(im,R):
 d=ImageDraw.Draw(im)
 def soft(k,draw,col,al=255,blur=3):
  x,y,w,h=R[k];m=Image.new('L',(w,h),0);draw(ImageDraw.Draw(m));m=m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:v*al//255);im.paste(Image.new('RGBA',(w,h),col+(255,)),(x,y),m)
 def fill(k,c,e):
  x,y,w,h=R[k]
  for j in range(h):d.line([(x,y+j),(x+w-1,y+j)],fill=tuple(round(p+(q-p)*j/h) for p,q in zip(c,e))+(255,))
 return d,soft,fill
put_=lambda im,a,x,y:im.paste(Image.fromarray(np.clip(a,0,255).astype('uint8'),'RGBA'),(x,y))
MR={'label':(512,768,192,192),'heart':(704,768,192,192),'shell':(896,768,64,64),'cap':(960,768,64,64),'straw':(896,832,48,128),'cord':(944,832,48,64),'lock':(944,896,80,128)}
def shell_(soft,fill,k='shell'):
 fill(k,(150,84,34),(84,42,16));rng=np.random.default_rng(4)
 for i in range(20):x,y=(int(v) for v in rng.integers(64,size=2));soft(k,lambda q:q.ellipse([x-6,y-3,x+6,y+3],fill=255),[(36,16,8),(214,144,66)][i%2],230,1)
def atlas(team):
 im=Image.new('RGBA',(1024,1024),(20,16,18,255));white=((26,24,30),(252,248,240));lace=((16,0,2),(255,74,52)) if team==0 else((0,4,22),(92,158,255))
 a,box=pixels(legs.map,1024);lum=a[:,:,:3]@[.3,.55,.15];sat=a[:,:,:3].max(2)-a[:,:,:3].min(2);warm=(sat>40)&(a[:,:,0]>a[:,:,1]*1.65)
 cloth=(sat<42)&(lum>10);dye(a,box(44,2,162,142)&cloth,(22,18,26),(112,104,124),1.9);dye(a,box(5,5,60,92)&cloth,(22,18,26),(112,104,124),1.9)   # charcoal sleeves
 dye(a,box(80,154,162,301)&cloth,(8,16,36),(150,190,232),1.9);dye(a,box(160,196,316,384)&(lum>6),*white,2.15,.75);dye(a,box(5,90,42,238)&(lum>6),*white,2,.8)   # jeans, white cuirass
 dye(a,box(0,370,90,497)&(lum>3),(38,18,4),(255,196,84),3.4,.72)                                                           # yellow boots
 dye(a,warm&(box(160,0,336,152)|box(5,246,90,372)|box(44,130,162,240)|box(84,300,162,394)),(10,8,10),(104,92,92),2);put_(im,a,0,0)   # black lacquer
 a,box=pixels(head_.map,512);dye(a,box(160,0,335,125)&(a[:,:,0]>=0),(6,5,8),(70,64,76),1.9);dye(a,box(740,0,1000,250)&(a[:,:,:3].sum(2)>6),*lace,2.6)   # black hair, coat in the army's colour
 f=box(310,0,500,400)&(a[:,:,0]>60);a[f]*=(1,.97,.93,1);put_(im,a,0,512)
 a,box=pixels(plates.map,512);dye(a,box(285,25,345,85)&(a[:,:,0]>20),(70,44,0),(255,236,96),1.5);put_(im,a,512,512);a,box=pixels(spear.map,512);put_(im,a,0,768)
 d,soft,fill=brush(im,MR);fill('label',(255,226,70),(206,140,12));w=192
 for u in(0,96,192):soft('label',lambda q:q.line([(u,0),(u,w)],fill=255,width=26),(120,74,8),170,9);soft('label',lambda q:q.line([(u+34,0),(u+34,w)],fill=255,width=9),(255,255,226),210,3)
 soft('label',lambda q:q.rectangle([0,63,w,154],fill=255),(238,232,206),255,1)
 for o,c in((2,(40,30,10,255)),(0,(30,110,40,255))):d.text((512+96+o,768+109+o),'檸\n檬',font=font(43),fill=c,anchor='mm',spacing=-6,align='center')
 shell_(soft,fill);fill('cap',(74,150,64),(18,60,24));soft('cap',lambda q:q.line([(0,14),(64,14)],fill=255,width=7),(190,236,150),200,3);fill('cord',(214,52,40),(110,16,16));fill('lock',(34,30,38),(12,10,14))
 for x in range(6,80,11):soft('lock',lambda q:q.line([(x,0),(x+4,128)],fill=255,width=3),(92,84,100),170,1)
 fill('straw',(246,244,230),(214,210,190))
 for j in range(-2,8):soft('straw',lambda q:q.line([(0,j*22+18),(48,j*22)],fill=255,width=9),(50,130,44),255,1)
 x,y,w,h=MR['heart'];ht=lambda k:[(w/2+k*16*math.sin(q)**3,h*.46-k*(13*math.cos(q)-5*math.cos(2*q)-2*math.cos(3*q)-math.cos(4*q))) for q in np.linspace(0,2*math.pi,90)]
 d2=Image.new('RGBA',(w,h),(150,20,22,0));q=ImageDraw.Draw(d2);q.polygon(ht(5.5),fill=(196,148,62,255));q.polygon(ht(4.95),fill=(96,8,14,255));q.polygon(ht(4.45),fill=(206,24,32,255))
 hi=Image.new('L',(w,h),0);ImageDraw.Draw(hi).ellipse([w*.24,h*.2,w*.44,h*.38],fill=210);d2.paste(Image.new('RGBA',(w,h),(255,150,132,255)),(0,0),hi.filter(ImageFilter.GaussianBlur(7)));im.paste(d2,(x,y));return im
legs,head_,plates,spear=(Model(n) for n in('44','55','50','25'))
start(1024,MR)
drop=np.zeros(len(legs.F),bool)
for m,lo,hi in legs.boxes():
 z=legs.main[np.unique(legs.F[m])];top=np.bincount(z).argmax()
 if top in(9,5) or top in(2,6) and m.sum()==14 or hi[2]-lo[2]>.3 and m.sum() in(24,28) and lo[1]<1.2 or m.sum()==20 and top==1:drop|=m   # head, sword, plates, sheaths
graft(legs,~drop,lambda j:j,slot=(0,0,2))
to=legs.bones
up=to[9]-head_.bones[9];graft(head_,head_.near((-.09,1.31,-.14),(.1,1.61,.12)),lambda j:9 if j==9 else 1,up,(0,512,1))
graft(head_,head_.near((-.31,.47,-.26),(.33,1.4,.14)),lambda j:17 if j not in(1,2,6) else j,to[1]-head_.bones[1]+(0,0,0),(0,512,1),1.03,(0,1.2,-.05))
for q,sh,dst in((-1,8,2),(1,4,6)):
 for m,lo,hi in plates.boxes():
  if m.sum()==14 and abs(lo[1]+hi[1])/2>1.25 and (lo[0]+hi[0])*q>0 and abs(lo[0]+hi[0])>.6:graft(plates,m,lambda j:dst,to[dst]-plates.bones[sh]+(-q*.0,.03,-.005),(512,512,1),.86,plates.bones[sh])
for m,lo,hi in plates.boxes():
 if m.sum()==20 and .1<hi[1]-lo[1]<.16 and hi[0]-lo[0]<.14 and lo[0]>-.4:graft(plates,m,lambda j:1,to[1]-plates.bones[1]+(0,.0,-.005),(512,512,1),.86,plates.bones[1])
grip=np.array((.475,1.055,-.25))
for m,lo,hi in spear.boxes():
 if lo[0]>.4 and hi[0]<.56 and hi[2]-lo[2]>1:graft(spear,m,lambda j:5,to[5]+(.01,.005,0)-grip,(0,768,1),.95,grip)
def surface(m,hit,pick):                                       # barycentric lookup in the picture or in the xy plane
 for f in m.F:
  if not pick(m.main[f[0]]):continue
  q=m.U[f]*1000 if len(hit)==3 else m.P[f][:,:2];k=np.array([q[1]-q[0],q[2]-q[0]]).T
  if abs(np.linalg.det(k))<1e-9:continue
  s,t=np.linalg.solve(k,np.array(hit[:2])-q[0])
  if s>=-.01 and t>=-.01 and s+t<=1.01:yield m.P[f[0]]+s*(m.P[f[1]]-m.P[f[0]])+t*(m.P[f[2]]-m.P[f[0]])
def glasses(e,h,r,t,half,back,k='shell'):
 x,y,z=abs(e[0]),e[1],e[2]
 for q in(-1,1):
  ring((q*x*1.04,y-.002,z+.020),r,t,k,h,12,4,.86);tube([(q*(x*1.04+r),y+.006,z+.016),(q*half,y+.008,z-.03),(q*(half+.006),y+.006,z-back)],[t]*3,k,h,4,caps=False)
 g=max(.006,x*1.04-r);tube([(-g,y+.006,z+.024),(0,y+.010,z+.029),(g,y+.006,z+.024)],[t]*3,k,h,4,caps=False)

head,hip={9:1},{17:1}
eye=max(surface(head_,(424,90,0),lambda j:j==9),key=lambda p:p[2])+up;print('eye',eye.round(3));glasses(eye,head,.0245,.0052,.083,.11)
ex,ey,ez=eye                                                   # the strand that always falls over his forehead
for dx,tip,w in((.012,-.052,.017),(-.03,-.02,.012)):
 a,b,c=np.array((.0+dx*.3,ey+.105,ez-.015)),np.array((dx*2.2,ey+.085,ez+.055)),np.array((dx,ey+tip,ez+.036));tube([a*(1-q)**2+2*b*q*(1-q)+c*q*q for q in(0,.35,.7,1)],[(w*.9,.009),(w,.009),(w*.7,.007),(.002,.002)],'lock',head,5,caps=False)
pos,tex=[],[]                                                  # the heart on the breastplate
for j in range(7):
 for i in range(7):
  x,y=(i/6-.5)*.22,1.275+(.5-j/6)*.20;z=[p[2] for p in surface(legs,(x,y),lambda j:j==1)];pos.append([x,y,max(z) if z else .1]);tex.append((i/6,j/6))
pos=np.array(pos);zz=pos[:,2].reshape(7,7);pos[:,2]=np.maximum(zz,(np.roll(zz,1,1)+np.roll(zz,-1,1))/2).ravel()+.012;put(pos,tex,grid(6,6),{1:1},'heart')
def bottle(c,tilt,k):                                          # lemon juice, hanging from the sash
 ax=np.array((math.sin(tilt),math.cos(tilt),0));pt=lambda v:np.array(c)+ax*v*k
 def part(pr,key):tube([pt(v) for v,_ in pr],[r*k for _,r in pr],key,hip,9,caps=False)
 part(((1,.0),(1,.17),(.86,.17),(.86,.14)),'cap');part(((.86,.13),(.76,.14),(.6,.3),(.5,.34),(.0,.34),(-.05,.28),(-.05,.0)),'label');tube([pt(1),pt(1.34),pt(1.5)+(.05,0,.02)],[.045*k]*3,'straw',hip,5,caps=False);tube([pt(.8),np.array((-.17,1.03,.13))],[.011,.011],'cord',hip,4,caps=False)
bottle((-.30,.70,.16),.16,.25)
HERO=dict(BODY)
# ---------- the English teacher ----------
TR={'shell':(512,256,64,64),'pencil':(576,256,128,256),'wood':(704,256,64,64),'pink':(768,256,64,64),'metal':(832,256,64,64),'lead':(896,256,32,32)}
lady,bob=Model('116'),Model('H018')
def lesson():
 im=Image.new('RGBA',(1024,1024),(20,16,18,255));a=np.asarray(lady.map).astype(float).copy();pink=(a[:,:,0]-a[:,:,1]>28)&(a[:,:,2]>a[:,:,1]*.9)
 dye(a,pink,(14,18,44),(150,170,236),1.25);put_(im,a,0,0);im.paste(bob.map.crop((0,0,512,256)),(512,0));d,soft,fill=brush(im,TR);fill('shell',(176,30,40),(90,10,18));fill('pencil',(222,48,42),(190,28,30))
 for q in(32,64,96):soft('pencil',lambda e:e.line([(q,0),(q,256)],fill=255,width=4),(110,8,12),210,1);soft('pencil',lambda e:e.line([(q+10,0),(q+10,256)],fill=255,width=5),(255,150,130),150,2)
 fill('wood',(232,186,126),(180,128,74));fill('pink',(240,156,166),(180,88,104));fill('metal',(224,224,232),(112,114,128));fill('lead',(40,36,40),(14,12,14));return im
start(1024,TR)
HEADL=int(np.bincount(lady.main[lady.P[:,1]>1.55]).argmax());HEADB=int(np.bincount(bob.main[bob.P[:,1]>bob.P[:,1].max()-.15]).argmax());print('heads',HEADL,lady.bones[HEADL].round(3),HEADB,bob.bones[HEADB].round(3))
hair=lady.near((-.11,1.42,-.12),(.1,1.69,.11));face=np.array([(lady.main[f]==HEADL).all() for f in lady.F]);graft(lady,~(hair|face),lambda j:j)
skull=np.array([(bob.main[f]==HEADB).sum()>1 or bob.P[f][:,1].mean()>1.485 and np.abs(bob.P[f][:,0]).max()<.14 for f in bob.F]);big=1.0;lift=lady.bones[HEADL]-bob.bones[HEADB];graft(bob,skull,lambda j:HEADL,lift,(512,0,1),big,bob.bones[HEADB])
glasses(np.array((.035,1.607,.066))+lift,{HEADL:1},.025,.0036,.085,.10)
hand={10:1};g0=np.array((-.185,.86,.055));at=lambda z:g0+(0,0,z)   # the long pencil
def rod(prof,k):tube([at(z) for z,_ in prof],[r for _,r in prof],k,hand,6,up=(0,1,0),caps=False)
rod(((-.5,.030),(.85,.030)),'pencil');rod(((-.56,.032),(-.5,.032)),'metal');rod(((-.66,.001),(-.655,.03),(-.56,.03)),'pink');rod(((.85,.030),(1.0,.009)),'wood');rod(((1.0,.009),(1.05,.001)),'lead')
TEACHER=dict(BODY)

def glb(m,body,picture):
 g=json.loads(json.dumps(m.g));arr=[np.concatenate(body[k]).astype(t) for k,t in zip('PNUWBF',('<f4','<f4','<f4','<f4','<u2','<u2'))];arr[1]/=np.maximum(np.linalg.norm(arr[1],axis=1,keepdims=True),1e-6)
 ids=[m.at[k] for k in('POSITION','NORMAL','TEXCOORD_0','WEIGHTS_0','JOINTS_0')]+[m.ix];arr[5]=arr[5].ravel();swap={g['accessors'][i]['bufferView']:a.tobytes() for i,a in zip(ids,arr)};swap[g['images'][0]['bufferView']]=picture
 for n,(i,a) in enumerate(zip(ids,arr)):
  c=g['accessors'][i];c.update(count=len(a),componentType=5126 if n<4 else 5123,byteOffset=0);c.pop('normalized',0);c.pop('min',0);c.pop('max',0);g['bufferViews'][c['bufferView']].pop('byteStride',0)
 g['accessors'][ids[0]].update(min=[float(x) for x in arr[0].min(0)],max=[float(x) for x in arr[0].max(0)]);out=b''
 for i,v in enumerate(g['bufferViews']):d=swap.get(i) or m.view(i);v['byteOffset']=len(out);v['byteLength']=len(d);out+=d+b'\0'*(-len(d)%4)
 g['buffers'][0]['byteLength']=len(out);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);print(len(arr[0]),'vertices',len(arr[5])//3,'triangles',len(out),'bytes')
 return struct.pack('<4sII',b'glTF',2,28+len(j)+len(out))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(out),b'BIN\0')+out
def webp(im,q=90):
 f=io.BytesIO();im.save(f,'WEBP',quality=q,method=6,exact=True);return f.getvalue()
def store(folder):
 pic=lambda n,k:Image.open(folder+'/'+n+'.png').convert('RGBA').resize((k,k),Image.LANCZOS)
 pic('portrait',128).convert('RGB').save(PUB+'btn-guest1.png');pic('crest',128).save(PUB+'emblem-3.webp',quality=92)
 sheet=Image.open(PUB+'skills.webp').convert('RGB')              # its free cells 310-313
 for i,n in enumerate('WERT'):sheet.paste(pic(n,64).convert('RGB').filter(ImageFilter.UnsharpMask(1,60,2)),((310+i)%20*64,(310+i)//20*64))
 sheet.save(PUB+'skills.webp',quality=90,method=6)

if __name__=='__main__':
 open(PUB+'general-guest1.glb','wb').write(glb(legs,HERO,webp(atlas(0))));open(PUB+'blue-guest1.webp','wb').write(webp(atlas(1)))
 open(PUB+'general-teacher.glb','wb').write(glb(lady,TEACHER,webp(lesson())))
 if len(sys.argv)>1:store(sys.argv[1])
