"""Cut the seamless ground tiles (grass, soil, water) out of the former painted field.

  git show v0.0.38:public/valley.webp > field.webp
  python scripts/ground/gen.py field.webp public/ground.webp
Needs Pillow and numpy.
"""
import sys
import numpy as np
from PIL import Image

N=512
rng=np.random.default_rng(12)

def soft(n,edge):
    r=np.clip(np.minimum(np.arange(n)+1,n-np.arange(n))/edge,0,1)
    r=r*r*(3-2*r)
    return np.outer(r,r)[...,None]

def quilt(patches,size,step):
    """Overlay feathered patches on a torus, so opposite edges meet."""
    out=np.zeros((N,N,3));w=np.full((N,N,1),1e-6);mask=soft(size,size*.3)
    for y in range(0,N,step):
        for x in range(0,N,step):
            p=patches[rng.integers(len(patches))]
            iy=(np.arange(size)+y+rng.integers(-6,7))%N;ix=(np.arange(size)+x+rng.integers(-6,7))%N
            grid=np.ix_(iy,ix)
            m=mask**2*(.4+rng.random())
            out[grid]+=p*m;w[grid]+=m
    return out/w

def crispen(tile,patches):
    """Averaging overlapping patches softens them; give back the source contrast."""
    src=np.concatenate([p.reshape(-1,3) for p in patches]);mean=tile.mean((0,1))
    return np.clip((tile-mean)*src.std(0).mean()/tile.std((0,1)).mean()+src.mean(0),0,255)

a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
grass=a[700:1340,900:1540]
b=128
# Grass is large enough for a plain wrap: fade the overhang into the opposite side.
g=grass[:N,:N].copy();t=np.linspace(0,1,b);t=(t*t*(3-2*t))
g[:,:b]=grass[:N,:b]*t[None,:,None]+grass[:N,N:N+b]*(1-t[None,:,None])
low=grass[N:N+b,:N].copy();low[:,:b]=grass[N:N+b,:b]*t[None,:,None]+grass[N:N+b,N:N+b]*(1-t[None,:,None])
g[:b]=g[:b]*t[:,None,None]+low*(1-t[:,None,None])
soil=[a[y:y+92,x:x+92] for y in (2176,2190) for x in range(760,2050,40)]
water=[]
for y0,x0,k in ((560,1758,.267),(1455,2201,.235)):
    for d in range(0,330,12):
        x=int(x0+(d+55)*k)-55;water.append(a[y0+d:y0+d+110,x:x+110])
tiles=[g]+[crispen(quilt(p,p[0].shape[0],s),p) for p,s in ((soil,40),(water,46))]
im=Image.fromarray(np.concatenate(tiles,1).round().clip(0,255).astype('uint8'))
im.save(sys.argv[2],quality=82,method=6)
for n,k in zip(('grass','soil','water'),tiles):print(n,k.mean((0,1)).round())
