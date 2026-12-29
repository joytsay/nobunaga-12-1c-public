"""Re-encode the PNG atlas inside the older 12.1c GLBs as WebP. Geometry and motion bytes stay as they are."""
import sys,json,struct,glob,io,os
from PIL import Image
P=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/public/';was=now=0
for f in glob.glob(P+'general-*.glb'):
    d=open(f,'rb').read();n=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+n]);B=d[28+n:]
    if g['images'][0].get('mimeType')!='image/png':continue
    iv=g['images'][0]['bufferView'];out=bytearray()
    for i,v in enumerate(g['bufferViews']):
        o=v.get('byteOffset',0);raw=B[o:o+v['byteLength']]
        if i==iv:
            im=Image.open(io.BytesIO(raw)).convert('RGBA');im=im if im.getextrema()[3][0]<255 else im.convert('RGB')
            q=io.BytesIO();im.save(q,'WEBP',quality=90,method=6,alpha_quality=100);raw=q.getvalue();v['byteLength']=len(raw)
        out+=b'\0'*(-len(out)%4);v['byteOffset']=len(out);out+=raw
    out+=b'\0'*(-len(out)%4);g['buffers']=[dict(byteLength=len(out))];g['images'][0]['mimeType']='image/webp'
    for t in g['textures']:t['extensions']={'EXT_texture_webp':{'source':t.pop('source',0)}}
    for k in('extensionsUsed','extensionsRequired'):g[k]=sorted({*g.get(k,[]),'EXT_texture_webp'})
    js=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*(-len(js)%4)
    r=b'glTF'+struct.pack('<II',2,28+len(js)+len(out))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(out))+b'BIN\0'+bytes(out)
    open(f,'wb').write(r);was+=len(d);now+=len(r)
print('older rigs %d -> %d'%(was,now))
