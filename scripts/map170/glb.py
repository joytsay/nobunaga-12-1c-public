import struct,json,numpy as np
def load(p):
    d=open(p,'rb').read();n=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+n]);b=d[20+n+8:]
    C={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'};W={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);w=W[a['type']]
        return np.frombuffer(b,C[a['componentType']],a['count']*w,o).reshape(a['count'],w)
    def img(i):
        v=g['bufferViews'][g['images'][i]['bufferView']];o=v.get('byteOffset',0);return b[o:o+v['byteLength']]
    return g,acc,img
