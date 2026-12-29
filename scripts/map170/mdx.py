import struct
def parse(d):
    assert d[:4]==b'MDLX';o={};p=4
    while p+8<=len(d):
        t=d[p:p+4].decode('latin1');n=struct.unpack('<I',d[p+4:p+8])[0];o.setdefault(t,d[p+8:p+8+n]);p+=8+n
    r={'chunks':{k:len(v) for k,v in o.items()}}
    st=lambda b:b.split(b'\0')[0].decode('utf8','replace')
    r['version']=struct.unpack('<I',o['VERS'][:4])[0]
    b=o.get('SEQS',b'');r['seqs']=[(st(b[i:i+80]),)+struct.unpack('<IIfIfI',b[i+80:i+104]) for i in range(0,len(b),132)]
    b=o.get('GLBS',b'');r['globals']=list(struct.unpack('<%dI'%(len(b)//4),b))
    b=o.get('TEXS',b'');r['tex']=[(struct.unpack('<I',b[i:i+4])[0],st(b[i+4:i+264])) for i in range(0,len(b),268)]
    b=o.get('PIVT',b'');r['pivots']=[struct.unpack('<3f',b[i:i+12]) for i in range(0,len(b),12)]
    def tracks(b,p,e):
        T={}
        while p<e:
            k=b[p:p+4].decode('latin1');c,it,gs=struct.unpack('<IIi',b[p+4:p+16]);p+=16
            w={'KGTR':3,'KGSC':3,'KGRT':4,'KGAO':1,'KMTA':1,'KMTF':1,'KGAC':3}[k];ks=[]
            for _ in range(c):
                f=struct.unpack('<i',b[p:p+4])[0];p+=4;v=struct.unpack('<%df'%w,b[p:p+4*w]);p+=4*w;a=z=None
                if it>1:a=struct.unpack('<%df'%w,b[p:p+4*w]);z=struct.unpack('<%df'%w,b[p+4*w:p+8*w]);p+=8*w
                ks.append((f,v,a,z))
            T[k]=(it,gs,ks)
        return T
    r['nodes']={}
    def node(b,p,kind):
        n=struct.unpack('<I',b[p:p+4])[0];name=st(b[p+4:p+84]);i,par,fl=struct.unpack('<iii',b[p+84:p+96])
        r['nodes'][i]=dict(name=name,parent=par,flags=fl,kind=kind,tracks=tracks(b,p+96,p+n));return p+n
    b=o.get('BONE',b'');p=0
    while p<len(b):p=node(b,p,'bone')+8
    b=o.get('HELP',b'');p=0
    while p<len(b):p=node(b,p,'help')
    b=o.get('ATCH',b'');p=0
    while p<len(b):
        n=struct.unpack('<I',b[p:p+4])[0];node(b,p+4,'attach');p+=n
    b=o.get('MTLS',b'');p=0;r['mats']=[]
    while p<len(b):
        n,pr,fl=struct.unpack('<III',b[p:p+12]);q=p+12;L=[]
        if b[q:q+4]==b'LAYS':
            c=struct.unpack('<I',b[q+4:q+8])[0];q+=8
            for _ in range(c):
                m,fm,sh,tx,ta,co,al=struct.unpack('<IIIiiIf',b[q:q+28]);L.append(dict(filter=fm,shade=sh,tex=tx,alpha=al));q+=m
        r['mats'].append(L);p+=n
    b=o.get('GEOA',b'');p=0;r['geoa']={}
    while p<len(b):
        n,al,fl,x,y,z,g=struct.unpack('<IfIfffi',b[p:p+28]);r['geoa'][g]=(al,tracks(b,p+28,p+n));p+=n
    b=o.get('GEOS',b'');p=0;r['geos']=[]
    while p<len(b):
        e=p+struct.unpack('<I',b[p:p+4])[0];q=p+4;g={}
        def rd(tag,fmt,w):
            nonlocal q
            assert b[q:q+4]==tag,(tag,b[q:q+4]);c=struct.unpack('<I',b[q+4:q+8])[0];z=struct.calcsize('<'+fmt)*w
            v=struct.unpack('<%d%s'%(c*w,fmt),b[q+8:q+8+c*z]);q+=8+c*z;return v
        g['v']=rd(b'VRTX','f',3);g['n']=rd(b'NRMS','f',3);rd(b'PTYP','I',1);rd(b'PCNT','I',1);g['i']=rd(b'PVTX','H',1);g['vg']=rd(b'GNDX','B',1);g['mg']=rd(b'MTGC','I',1);g['mx']=rd(b'MATS','I',1)
        g['mat'],g['sel'],g['f']=struct.unpack('<III',b[q:q+12]);q+=12+28;c=struct.unpack('<I',b[q:q+4])[0];q+=4+28*c
        assert b[q:q+4]==b'UVAS';q+=8;g['uv']=rd(b'UVBS','f',2);r['geos'].append(g);p=e
    return r
