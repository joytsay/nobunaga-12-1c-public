import struct,io,numpy as np
from PIL import Image
def decode(b):
    assert b[:4]==b'BLP1';comp,abits,w,h,t,_=struct.unpack('<6I',b[4:28]);off=struct.unpack('<16I',b[28:92]);sz=struct.unpack('<16I',b[92:156])
    if comp==0:
        n=struct.unpack('<I',b[156:160])[0];i=Image.open(io.BytesIO(b[160:160+n]+b[off[0]:off[0]+sz[0]]))
        # Blizzard JPEGs hold raw BGRA; stop the decoder from applying a colour transform.
        i.draft(None,None)
        if i.mode=='CMYK':
            a=255-np.array(i)
        else:
            i=Image.open(io.BytesIO(b[160:160+n]+b[off[0]:off[0]+sz[0]]));a=np.array(i.convert('RGB'));a=np.dstack([a,np.full(a.shape[:2],255,np.uint8)])
        o=a[...,[2,1,0,3]].copy()
        if abits==0:o[...,3]=255
        return o
    pal=np.frombuffer(b,np.uint8,1024,156).reshape(256,4)[:,[2,1,0]];d=np.frombuffer(b,np.uint8,w*h,off[0]);rgb=pal[d].reshape(h,w,3)
    p=off[0]+w*h
    if abits==8:a=np.frombuffer(b,np.uint8,w*h,p)
    elif abits==4:x=np.frombuffer(b,np.uint8,(w*h+1)//2,p);a=np.stack([x&15,x>>4],1).ravel()[:w*h]*17
    elif abits==1:a=np.unpackbits(np.frombuffer(b,np.uint8,(w*h+7)//8,p),bitorder='little')[:w*h]*255
    else:a=np.full(w*h,255)
    return np.dstack([rgb,a.reshape(h,w).astype(np.uint8)])
