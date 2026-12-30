"""Repack generated GLBs with WebP atlases (EXT_texture_webp) and keyframes pruned; write blue atlases as WebP."""
import sys,json,struct,glob,io,os
import numpy as np
from PIL import Image
P=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/public/';Q=int(sys.argv[1]) if len(sys.argv)>1 else 84
def webp(b):
    im=Image.open(io.BytesIO(b));o=io.BytesIO()
    a=im.convert('RGBA');im=a if a.getextrema()[3][0]<255 else im.convert('RGB')
    im.save(o,'WEBP',quality=Q,method=6,alpha_quality=90);return o.getvalue()
tot=[0,0,0]
# Named models only, or every hero of the map.
ids=sys.argv[2:] or [h['id'] for h in json.loads('['+open(P+'../lib/map170.js').read().split('[\n',1)[1].rsplit('\n]',1)[0]+']')]
for u in ids:
    f=P+'general-%s.glb'%u;d=open(f,'rb').read();tot[0]+=len(d)
    n=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+n]);B=d[28+n:];bv=g['bufferViews'];iv=g['images'][0]['bufferView']
    if g['images'][0]['mimeType']=='image/webp':sys.exit(u+' is already packed: run gen.py --write first')
    # Drop keys that linear interpolation of their neighbours already gives.
    def arr(i):
        a=g['accessors'][i];v=bv[a['bufferView']];w={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.frombuffer(B,'<f4',a['count']*w,o).reshape(-1,w)
    blobs=[];views=[];acc=[]
    def put(b,**k):
        off=sum(len(x) for x in blobs);pad=-off%4
        if pad:blobs.append(b'\0'*pad);off+=pad
        blobs.append(b);views.append(dict(buffer=0,byteOffset=off,byteLength=len(b),**k));return len(views)-1
    mp={}
    def copy(i):
        if i not in mp:
            a=dict(g['accessors'][i]);v=bv[a['bufferView']];o=v.get('byteOffset',0);k={x:v[x] for x in('target','byteStride') if x in v}
            a['bufferView']=put(B[o:o+v['byteLength']],**k);mp[i]=len(acc);acc.append(a)
        return mp[i]
    def lean(sem,i):
        a=dict(g['accessors'][i]);v=bv[a['bufferView']]
        if a['componentType']!=5126 or 'byteStride' in v or sem=='POSITION':return copy(i)
        w={'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];y=np.frombuffer(B,'<f4',a['count']*w,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,w)
        for k in('min','max'):a.pop(k,None)
        a.pop('byteOffset',None)
        if sem=='NORMAL':y=np.c_[np.round(np.clip(y,-1,1)*127),np.zeros(len(y))].astype('i1');a.update(componentType=5120,bufferView=put(y.tobytes(),target=34962,byteStride=4))
        elif sem=='TEXCOORD_0' and y.min()>=0 and y.max()<=1:a.update(componentType=5123,bufferView=put(np.round(y*65535).astype('<u2').tobytes(),target=34962,byteStride=4))
        elif sem=='WEIGHTS_0':
            q=np.round(y*255).astype(int);q[np.arange(len(q)),q.argmax(1)]+=255-q.sum(1);a.update(componentType=5121,bufferView=put(q.astype('u1').tobytes(),target=34962,byteStride=4))
        else:return copy(i)
        a['normalized']=True;acc.append(a);return len(acc)-1
    for p in g['meshes'][0]['primitives']:p['indices']=copy(p['indices']);p['attributes']={k:lean(k,v) for k,v in p['attributes'].items()}
    g['skins'][0]['inverseBindMatrices']=copy(g['skins'][0]['inverseBindMatrices'])
    times={}
    for x in g['animations']:
        for s,c in((x['samplers'][c['sampler']],c) for c in x['channels']):
            t=arr(s['input'])[:,0];y=arr(s['output']);y=y/np.linalg.norm(y,axis=1,keepdims=True).clip(1e-6) if y.shape[1]==4 else y;tol=.0015 if c['target']['path']!='translation' else .002;keep=[0];i=0
            while i<len(t)-1:
                j=i+1
                while j+1<len(t):
                    k=np.arange(i+1,j+1);w=((t[k]-t[i])/(t[j+1]-t[i]))[:,None]
                    if np.abs(y[i]*(1-w)+y[j+1]*w-y[k]).max()>tol:break
                    j+=1
                keep.append(j);i=j
            t2=t[keep].astype('<f4').tobytes();y2=y[keep]
            if t2 not in times:
                times[t2]=len(acc);acc.append(dict(bufferView=put(t2),componentType=5126,count=len(keep),type='SCALAR',min=[float(t[keep[0]])],max=[float(t[keep[-1]])]))
            s['input']=times[t2]
            if y2.shape[1]==4:
                b=np.clip(np.round(y2*32767),-32767,32767).astype('<i2').tobytes();acc.append(dict(bufferView=put(b),componentType=5122,normalized=True,count=len(keep),type='VEC4'))
            else:acc.append(dict(bufferView=put(y2.astype('<f4').tobytes()),componentType=5126,count=len(keep),type='VEC3'))
            s['output']=len(acc)-1
    v=bv[iv];o=v.get('byteOffset',0);raw=B[o:o+v['byteLength']]
    g['images'][0]=dict(bufferView=put(webp(raw) if g['images'][0]['mimeType']!='image/webp' else raw),mimeType='image/webp')
    for t in g['textures']:
        src=t.pop('source',0);t['extensions']={'EXT_texture_webp':{'source':src}}
    g['extensionsUsed']=sorted({*g.get('extensionsUsed',[]),'EXT_texture_webp','KHR_mesh_quantization'});g['extensionsRequired']=['EXT_texture_webp','KHR_mesh_quantization']
    body=b''.join(blobs);body+=b'\0'*(-len(body)%4);g['accessors']=acc;g['bufferViews']=views;g['buffers']=[dict(byteLength=len(body))]
    js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    out=b'glTF'+struct.pack('<II',2,28+len(js)+len(body))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(body))+b'BIN\0'+body
    open(f,'wb').write(out);tot[1]+=len(out)
    if not os.path.exists('out/%s-blue.png'%u):continue
    b=webp(open('out/%s-blue.png'%u,'rb').read());open(P+'blue-%s.webp'%u,'wb').write(b);tot[2]+=len(b)
    if os.path.exists(P+'blue-%s.png'%u):os.remove(P+'blue-%s.png'%u)
print('glb %d -> %d, blue webp %d'%tuple(tot))
