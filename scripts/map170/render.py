"""Tiny skinned z-buffer renderer for contact sheets."""
import sys,io,math,numpy as np;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));import glb
from PIL import Image,ImageDraw
def qm(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def pose(g,acc,clip,u):
    loc={i:[np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)] for i,n in enumerate(g['nodes'])}
    a=next((a for a in g['animations'] if a['name']==clip),None)
    if a:
        D=max(float(acc(s['input'])[-1,0]) for s in a['samplers']);t=u*D
        for c in a['channels']:
            s=a['samplers'][c['sampler']];T=acc(s['input'])[:,0];V=acc(s['output']).astype(float);k=np.clip(np.searchsorted(T,t)-1,0,max(0,len(T)-2));k2=min(k+1,len(T)-1)
            f=0 if T[k2]==T[k] else np.clip((t-T[k])/(T[k2]-T[k]),0,1);p,q=V[k],V[k2]
            if c['target']['path']=='rotation' and p@q<0:q=-q
            v=p*(1-f)+q*f
            if c['target']['path']=='rotation':v/=np.linalg.norm(v)
            loc[c['target']['node']][{'translation':0,'rotation':1,'scale':2}[c['target']['path']]]=v
    W={}
    def go(i,P):
        t,r,s=loc[i];M=np.eye(4);M[:3,:3]=qm(r)*s;M[:3,3]=t;W[i]=P@M
        for c in g['nodes'][i].get('children',[]):go(c,W[i])
    for i in g['scenes'][0]['nodes']:go(i,np.eye(4))
    sk=g['skins'][0];I=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);return np.array([W[j]@I[k] for k,j in enumerate(sk['joints'])])
def draw(path,clip,u,size=190,yaw=.6,tex=None):
    g,acc,img=glb.load(path);p=g['meshes'][0]['primitives'][0];A=p['attributes'];v=acc(A['POSITION']).astype(float);M=pose(g,acc,clip,u)
    J=acc(A['JOINTS_0']);w=acc(A['WEIGHTS_0']);h=np.c_[v,np.ones(len(v))];x=np.einsum('vj,vjab,vb->va',w,M[J],h)[:,:3]
    T=np.array((Image.open(tex) if tex else Image.open(io.BytesIO(img(0)))).convert('RGBA'));uv=acc(A['TEXCOORD_0']);F=acc(p['indices']).reshape(-1,3)
    c,s=math.cos(yaw),math.sin(yaw);R=np.array([[c,0,-s],[0,1,0],[s,0,c]]);x=x@R.T;k=size/2.7
    X=size/2+x[:,0]*k;Y=size*.9-x[:,1]*k+x[:,2]*k*.22;Z=x[:,2];O=np.full((size,size,3),52,np.uint8);zb=np.full((size,size),-1e9)
    for a,b,d in F:
        xs,ys=X[[a,b,d]],Y[[a,b,d]];x0,x1=max(0,int(xs.min())),min(size-1,int(xs.max())+1);y0,y1=max(0,int(ys.min())),min(size-1,int(ys.max())+1)
        if x0>=x1 or y0>=y1:continue
        D=(xs[1]-xs[0])*(ys[2]-ys[0])-(xs[2]-xs[0])*(ys[1]-ys[0])
        if abs(D)<1e-9:continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));l1=((gx-xs[0])*(ys[2]-ys[0])-(xs[2]-xs[0])*(gy-ys[0]))/D;l2=((xs[1]-xs[0])*(gy-ys[0])-(gx-xs[0])*(ys[1]-ys[0]))/D;l0=1-l1-l2
        ok=(l0>=-.01)&(l1>=-.01)&(l2>=-.01)
        if not ok.any():continue
        gx,gy,l0,l1,l2=gx[ok],gy[ok],l0[ok],l1[ok],l2[ok];z=l0*Z[a]+l1*Z[b]+l2*Z[d];t=l0[:,None]*uv[a]+l1[:,None]*uv[b]+l2[:,None]*uv[d]
        q=T[(t[:,1]*T.shape[0]).astype(int).clip(0,T.shape[0]-1),(t[:,0]*T.shape[1]).astype(int).clip(0,T.shape[1]-1)];m=(z>zb[gy,gx])&(q[:,3]>120)
        O[gy[m],gx[m]]=np.clip(q[m,:3]*1.35,0,255);zb[gy[m],gx[m]]=z[m]
    return Image.fromarray(O)
def sheet(cells,cols,out,size=190):
    I=Image.new('RGB',(cols*size,-(-len(cells)//cols)*(size+14)));d=ImageDraw.Draw(I)
    for i,(im,t) in enumerate(cells):
        x,y=i%cols*size,i//cols*(size+14);I.paste(im,(x,y));d.text((x+3,y+size),t,fill=(255,255,255))
    I.save(out)
