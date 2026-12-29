import struct
def load(p='map17/files/war3map.w3a'):
    d=open(p,'rb').read();q=[4];o={}
    I=lambda:(q.__setitem__(0,q[0]+4),struct.unpack('<i',d[q[0]-4:q[0]])[0])[1]
    c4=lambda:(q.__setitem__(0,q[0]+4),d[q[0]-4:q[0]].decode('latin1'))[1]
    def S():
        e=d.index(b'\0',q[0]);s=d[q[0]:e].decode('utf8','replace');q[0]=e+1;return s
    for t in range(2):
        for _ in range(I()):
            base,new=c4(),c4();m=o.setdefault(new if new.strip('\0') else base,{'base':base,'custom':t})
            for _ in range(I()):
                f=c4();ty=I();lv=I();I()
                v=I() if ty==0 else (q.__setitem__(0,q[0]+4),round(struct.unpack('<f',d[q[0]-4:q[0]])[0],4))[1] if ty in(1,2) else S()
                q[0]+=4;m[(f,lv)]=v
    return o
