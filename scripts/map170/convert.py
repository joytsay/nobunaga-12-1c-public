"""MDX in a W3X map -> project GLB (red team atlas) + blue atlas PNG."""
import sys,os,io,json,struct,math;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,mpq,mdx,blp
from PIL import Image
K=80.;TEAM=[(214,22,22),(18,66,226)]
ax=lambda v:(v[1]/K,v[2]/K,v[0]/K)
def ev(tr,t,gl,s,e,dflt):
    if tr is None:return np.array(dflt,float)
    it,gs,ks=tr
    if gs>=0:
        L=gl[gs] or 1;t=(t-s)%L;kk=ks
    else:kk=[k for k in ks if s<=k[0]<=e]
    if not kk:return np.array(dflt,float)
    if t<=kk[0][0]:return np.array(kk[0][1],float)
    if t>=kk[-1][0]:return np.array(kk[-1][1],float)
    for a,b in zip(kk,kk[1:]):
        if a[0]<=t<=b[0]:break
    u=(t-a[0])/max(1,b[0]-a[0]);p,q=np.array(a[1],float),np.array(b[1],float)
    if it==0:return p
    if len(p)==4:
        if p@q<0:q=-q
        r=p*(1-u)+q*u;return r/np.linalg.norm(r)
    if it==1:return p*(1-u)+q*u
    o,i=np.array(a[3],float),np.array(b[2],float)
    if it==2:return p*(2*u**3-3*u*u+1)+o*(u**3-2*u*u+u)+i*(u**3-u*u)+q*(3*u*u-2*u**3)
    return p*(1-u)**3+3*o*u*(1-u)**2+3*i*u*u*(1-u)+q*u**3
def convert(M,path,size=512,log=print,glow=False,clips=None):
    m=mdx.parse(M.read(path));nodes=m['nodes'];gl=m['globals'];cache={}
    def tex(i):
        rep,p=m['tex'][i]
        if rep in(1,2):return rep
        if i not in cache:
            b=M.read(p);cache[i]=None if b is None else blp.decode(b)
        return cache[i]
    stand=next((s for s in m['seqs'] if s[0].lower().split('-')[0].strip().startswith('stand')),m['seqs'][0])
    def shown(gi):
        if gi not in m['geoa']:return True
        a,t=m['geoa'][gi];k=t.get('KGAO')
        return a>.1 if k is None else ev(k,(stand[1]+stand[2])//2,gl,stand[1],stand[2],[a])[0]>.1
    # Spirits are drawn see-through: their glowing layers count too, dark parts of the art becoming clear.
    def clear(x):
        if isinstance(x,int) or x is None:return x
        x=x.copy();x[...,3]=x[...,:3].max(-1);return x
    parts=[];skip=[]
    for gi,g in enumerate(m['geos']):
        L=m['mats'][g['mat']];n=len(g['v'])//3
        if glow and L and L[0]['filter']>=3:
            T=[clear(tex(l['tex'])) for l in L];k=[i for i,x in enumerate(T) if x is not None and not isinstance(x,int)]
            if k and shown(gi):parts.append((g,[dict(L[i],filter=2,tex=L[i]['tex']+1000) for i in k],[T[i] for i in k]))
            continue
        if L[0]['filter']>=3 and not(len(L)>1 and L[1]['filter']<3):skip.append((gi,n,'glow'));continue
        L=[l for l in L if l['filter']<3];T=[tex(l['tex']) for l in L]
        if any(x is None for x in T):
            T2=[(l,x) for l,x in zip(L,T) if x is not None and not isinstance(x,int)]
            if not T2:skip.append((gi,n,'stock texture'));continue
            L=[l for l,_ in T2];T=[x for _,x in T2]
        if all(x==2 for x in T if isinstance(x,int)) and all(isinstance(x,int) for x in T):skip.append((gi,n,'glow'));continue
        if not shown(gi):skip.append((gi,n,'hidden'));continue
        parts.append((g,L,T))
    used=set()
    for g,_,_ in parts:
        used|=set(g['mx'])
    ids=set()
    for i in used:
        while i in nodes and i not in ids:ids.add(i);i=nodes[i]['parent']
    order=[];
    def visit(i):
        if i in order:return
        p=nodes[i]['parent']
        if p in ids:visit(p)
        order.append(i)
    for i in sorted(ids):visit(i)
    J={i:k for k,i in enumerate(order)}
    # Atlas tiles: one per distinct layer stack.
    tiles={};V=[];N=[];U=[];W=[];JN=[];F=[]
    for g,L,T in parts:
        key=tuple((l['filter'],l['tex']) for l in L);uv=np.array(g['uv']).reshape(-1,2);f=np.array(g['i']).reshape(-1,3)
        v=np.array(g['v']).reshape(-1,3);nn=np.array(g['n']).reshape(-1,3);st=np.cumsum([0]+list(g['mg']))
        tw=uv[f];sh=np.floor(tw.min(1)+1e-4)
        tw=np.clip(tw-sh[:,None],0,1);t=tiles.setdefault(key,dict(L=L,T=T,lo=np.ones(2),hi=np.zeros(2),n=0))
        t['lo']=np.minimum(t['lo'],tw.min((0,1)));t['hi']=np.maximum(t['hi'],tw.max((0,1)));t['n']+=len(f)
        seen={}
        for tri,uu in zip(f,tw):
            o=[]
            for vi,uvv in zip(tri,uu):
                k=(int(vi),round(uvv[0],5),round(uvv[1],5))
                if k not in seen:
                    seen[k]=len(V);b=[J[x] for x in g['mx'][st[g['vg'][vi]]:st[g['vg'][vi]+1]] if x in J][:4] or [0]
                    V.append(ax(v[vi]));q=np.array([nn[vi][1],nn[vi][2],nn[vi][0]]);N.append(q/(np.linalg.norm(q) or 1));U.append((key,uvv))
                    W.append([1/len(b)]*len(b)+[0]*(4-len(b)));JN.append(b+[0]*(4-len(b)))
                o.append(seen[k])
            F.append(o)
    def bake(t,team):
        o=None
        big=max((x.shape[:2] for x in t['T'] if not isinstance(x,int)),default=(8,8))
        for l,x in zip(t['L'],t['T']):
            if isinstance(x,int):x=np.zeros(big+(4,),np.uint8);x[...,:3]=TEAM[team];x[...,3]=255
            if x.shape[:2]!=big:x=np.array(Image.fromarray(x).resize(big[::-1]))
            x=x.astype(float);a=x[...,3:]/255
            if o is None:
                o=x.copy()
                if l['filter']==0:o[...,3]=255
            elif l['filter']==0:o=x.copy();o[...,3]=255
            else:o[...,:3]=o[...,:3]*(1-a)+x[...,:3]*a;o[...,3]=np.maximum(o[...,3],x[...,3])
        return Image.fromarray(o.clip(0,255).astype(np.uint8))
    im={k:[bake(t,0),bake(t,1)] for k,t in tiles.items()};cap=512.;PAD=2
    while 1:
        box={}
        for k,t in tiles.items():
            w,h=im[k][0].size;x0,y0=np.floor(t['lo']*[w,h]);x1,y1=np.ceil(t['hi']*[w,h]);x1=max(x1,x0+1);y1=max(y1,y0+1);s=min(1,cap/max(w,h))
            box[k]=(x0,y0,x1,y1,max(4,round((x1-x0)*s)),max(4,round((y1-y0)*s)))
        x=y=row=0;pos={};ok=True
        for k in sorted(box,key=lambda k:-box[k][5]):
            w,h=box[k][4]+2*PAD,box[k][5]+2*PAD
            if x+w>size:x=0;y+=row;row=0
            if w>size or y+h>size:ok=False;break
            pos[k]=(x+PAD,y+PAD);x+=w;row=max(row,h)
        if ok:break
        cap*=.93
    out=[]
    for team in(0,1):
        A=np.zeros((size,size,4),np.uint8)
        for k,(x0,y0,x1,y1,w,h) in box.items():
            c=np.array(im[k][team].crop((int(x0),int(y0),int(x1),int(y1))).resize((w,h),Image.LANCZOS));px,py=pos[k]
            A[py-PAD:py+h+PAD,px-PAD:px+w+PAD]=np.pad(c,((PAD,PAD),(PAD,PAD),(0,0)),'edge')
        out.append(Image.fromarray(A))
    UV=[]
    for k,uv in U:
        w0,h0=im[k][0].size;x0,y0,x1,y1,w,h=box[k];px,py=pos[k]
        UV.append(((px+(uv[0]*w0-x0)/(x1-x0)*w)/size,(py+(uv[1]*h0-y0)/(y1-y0)*h)/size))
    # glTF
    B=bytearray();bv=[];ac=[]
    def add(a,ty,ct,mm=False,target=None):
        a=np.asarray(a,{5126:'<f4',5123:'<u2'}[ct]);raw=a.tobytes()
        while len(B)%4:B.append(0)
        bv.append(dict(buffer=0,byteOffset=len(B),byteLength=len(raw),**({'target':target} if target else {})));B.extend(raw)
        d=dict(bufferView=len(bv)-1,componentType=ct,count=len(a),type=ty)
        if mm:
            r=a.reshape(len(a),-1);d['min']=[float(x) for x in r.min(0)];d['max']=[float(x) for x in r.max(0)]
        ac.append(d);return len(ac)-1
    assert len(V)<65536
    at=dict(POSITION=add(V,'VEC3',5126,True),NORMAL=add(N,'VEC3',5126),TEXCOORD_0=add(UV,'VEC2',5126),WEIGHTS_0=add(W,'VEC4',5126),JOINTS_0=add(JN,'VEC4',5123))
    piv=m['pivots'];rest={}
    N2=[dict(name='Rig',children=[])]
    for i in order:
        p=nodes[i]['parent'];a=np.array(ax(piv[i]));r=a-np.array(ax(piv[p])) if p in J else a;rest[i]=r
        N2.append(dict(name='Joint_%d'%J[i],translation=[float(x) for x in r]))
        (N2[1+J[p]].setdefault('children',[]) if p in J else N2[0]['children']).append(1+J[i])
    ibm=[]
    for i in order:
        a=ax(piv[i]);ibm.append([1,0,0,0,0,1,0,0,0,0,1,0,-a[0],-a[1],-a[2],1])
    ibm=add(ibm,'MAT4',5126);anims=[];names=set()
    for nm,s,e,mv,_,_,_ in m['seqs']:
        nm=' '.join(w.capitalize() for w in nm.replace('-',' ').split())
        if clips is not None:
            nm=clips.get(nm)
            if not nm:continue
        if nm in names or e<=s:continue
        names.add(nm);sm=[];ch=[]
        for i in order:
            tr=nodes[i]['tracks']
            for k,path_,df in(('KGRT','rotation',(0,0,0,1)),('KGTR','translation',(0,0,0)),('KGSC','scale',(1,1,1))):
                x=tr.get(k)
                if not x:continue
                it,gs,ks=x
                if gs<0:
                    ts={s,e}|{q[0] for q in ks if s<=q[0]<=e}
                    if len(ts)==2 and not any(s<=q[0]<=e for q in ks):continue
                else:
                    Lg=gl[gs] or 1;ts={s,e}|{t for c in range(0,(e-s)//Lg+1) for q in ks for t in [s+c*Lg+q[0]] if s<=t<=e}
                if it>1:ts|=set(range(s,e,60))
                ts=sorted(ts);vs=[ev(x,t,gl,s,e,df) for t in ts]
                if k=='KGRT':
                    vs=[np.array([q[1],q[2],q[0],q[3]]) for q in vs]
                    for a in range(1,len(vs)):
                        if vs[a]@vs[a-1]<0:vs[a]=-vs[a]
                elif k=='KGTR':vs=[np.array(ax(q))+rest[i] for q in vs]
                else:vs=[np.array([q[1],q[2],q[0]]) for q in vs]
                base={'KGRT':np.array([0,0,0,1.]),'KGTR':rest[i],'KGSC':np.ones(3)}[k]
                if all(np.abs(q-base).max()<1e-5 for q in vs):continue
                sm.append(dict(input=add([(t-s)/1000 for t in ts],'SCALAR',5126,True),output=add(vs,'VEC4' if k=='KGRT' else 'VEC3',5126),interpolation='LINEAR'))
                ch.append(dict(sampler=len(sm)-1,target=dict(node=1+J[i],path=path_)))
        # Three derives clip length from the last key: hold every clip to its real length.
        if not sm or max(ac[q['input']]['max'][0] for q in sm)<(e-s)/1000-1e-4:
            sm.append(dict(input=add([0,(e-s)/1000],'SCALAR',5126,True),output=add([rest[order[0]]]*2,'VEC3',5126),interpolation='LINEAR'))
            if not any(c['target']==dict(node=1,path='translation') for c in ch):ch.append(dict(sampler=len(sm)-1,target=dict(node=1,path='translation')))
        anims.append(dict(name=nm,samplers=sm,channels=ch))
    ix=add(np.array(F).ravel(),'SCALAR',5123,target=34963)
    png=[]
    for o in out:
        f=io.BytesIO();o.save(f,'PNG',optimize=True);png.append(f.getvalue())
    while len(B)%4:B.append(0)
    bv.append(dict(buffer=0,byteOffset=len(B),byteLength=len(png[0])));B.extend(png[0])
    while len(B)%4:B.append(0)
    N2.append(dict(mesh=0,skin=0,name='Nobunaga'))
    j=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0,len(N2)-1])],nodes=N2,meshes=[dict(primitives=[dict(attributes=at,indices=ix,material=0)])],
     materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0),doubleSided=True,alphaMode='MASK')],textures=[dict(source=0)],images=[dict(bufferView=len(bv)-1,mimeType='image/png')],
     skins=[dict(inverseBindMatrices=ibm,joints=list(range(1,1+len(order))),skeleton=0)],animations=anims,accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(B))])
    js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*(-len(js)%4)
    glb=b'glTF'+struct.pack('<II',2,28+len(js)+len(B))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(B))+b'BIN\0'+bytes(B)
    P=np.array(V);return glb,png[1],dict(verts=len(V),tris=len(F),joints=len(order),skip=skip,clips=[a['name'] for a in anims],walk=next((s[3] for s in m['seqs'] if s[0].lower()=='walk'),0),walklen=next(((s[2]-s[1])/1000 for s in m['seqs'] if s[0].lower()=='walk'),0),height=float(P[:,1].max()),flags=sorted({nodes[i]['flags']&7 for i in order}))
