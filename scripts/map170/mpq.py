"""Read-only MPQ v1 reader. Usage: mpq.py map outdir"""
import struct,zlib,bz2,sys,os
T=[0]*0x500
def _init():
    s=0x100001
    for i in range(256):
        for j in range(5):
            s=(s*125+3)%0x2AAAAB;a=(s&0xffff)<<16
            s=(s*125+3)%0x2AAAAB;T[i+j*256]=a|(s&0xffff)
_init()
def h(n,t):
    a,b=0x7FED7FED,0xEEEEEEEE
    for c in n.replace('/','\\').upper().encode('utf8'):
        a=T[t*256+c]^((a+b)&0xffffffff);b=(c+a+b+(b<<5)+3)&0xffffffff
    return a
def dec(d,k):
    n=len(d)//4;o=[];s=0xEEEEEEEE
    for v in struct.unpack('<%dI'%n,d[:n*4]):
        s=(s+T[0x400+(k&255)])&0xffffffff;v^=(k+s)&0xffffffff
        k=(((~k<<21)&0xffffffff)+0x11111111&0xffffffff)|(k>>11);s=(v+s+(s<<5)+3)&0xffffffff;o.append(v)
    return struct.pack('<%dI'%n,*o)+d[n*4:]
# PKWARE DCL explode (after Mark Adler's blast)
def _tab(rep):
    L=[]
    for r in rep: L+= [r&15]*((r>>4)+1)
    c=[0]*16
    for l in L:c[l]+=1
    off=[0]*16
    for i in range(1,15):off[i+1]=off[i]+c[i]
    s=[0]*len(L)
    for i,l in enumerate(L):
        if l:s[off[l]]=i;off[l]+=1
    return c,s
LIT=_tab([11,124,8,7,28,7,188,13,76,4,10,8,12,10,12,10,8,23,8,9,7,6,7,8,7,6,55,8,23,24,12,11,7,9,11,12,6,7,22,5,7,24,6,11,9,6,7,22,7,11,38,7,9,8,25,11,8,11,9,12,8,12,5,38,5,38,5,11,7,5,6,21,6,10,53,8,7,24,10,27,44,253,253,253,252,252,252,13,12,45,12,45,12,61,12,45,44,173])
LEN=_tab([2,35,36,53,38,23]);DIST=_tab([2,20,53,230,247,151,248])
BASE=[3,2,4,5,6,7,8,9,10,12,16,24,40,72,136,264];EXT=[0]*8+[1,2,3,4,5,6,7,8]
def explode(d,size):
    lit,dic=d[0],d[1];p=16;o=bytearray();big=int.from_bytes(d,'little')
    pos=[16]
    def bits(n):
        i=pos[0];v=0
        for k in range(n): v|=(d[(i+k)>>3]>>((i+k)&7)&1)<<k
        pos[0]+=n;return v
    def dc(t):
        code=first=idx=0
        for l in range(1,16):
            code|=bits(1)^1;c=t[0][l]
            if code<first+c:return t[1][idx+code-first]
            idx+=c;first=(first+c)<<1;code<<=1
        raise ValueError('explode')
    while len(o)<size:
        if bits(1):
            s=dc(LEN);n=BASE[s]+bits(EXT[s])
            if n==519:break
            k=2 if n==2 else dic
            x=dc(DIST)<<k;x+=bits(k)+1
            for _ in range(n):o.append(o[-x])
        else:o.append(dc(LIT) if lit else bits(8))
    return bytes(o[:size])
def unpack(d,size):
    if len(d)>=size:return d[:size]
    m,d=d[0],d[1:]
    if m&0x10:d=bz2.decompress(d);m&=~0x10
    if m&0x08:d=explode(d,size);m&=~8
    if m&0x02:d=zlib.decompressobj().decompress(d);m&=~2
    if m:raise ValueError('compression %#x'%m)
    return d
class MPQ:
    def __init__(s,path):
        s.d=d=open(path,'rb').read();b=0
        while d[b:b+4]!=b'MPQ\x1a':b+=512
        s.b=b;_,_,_,_,ss,hp,bp,hn,bn=struct.unpack('<IIIHHIIII',d[b:b+32]);s.ss=512<<ss
        hn&=0xfffff
        g=lambda p,n,k:list(struct.iter_unpack('<IIII',(lambda x:x[:len(x)//16*16])(dec(d[b+p:b+p+n*16],h(k,3)))))
        s.ht=g(hp,hn,'(hash table)');s.bt=g(bp,min(bn,(len(d)-b-bp)//16),'(block table)')
        s.used={}
    def find(s,n):
        i=h(n,0)%len(s.ht);A,B=h(n,1),h(n,2)
        for k in range(len(s.ht)):
            e=s.ht[(i+k)%len(s.ht)]
            if e[3]==0xffffffff:return
            if e[0]==A and e[1]==B and e[3]<len(s.bt):return e[3]
    def read(s,n):
        i=s.find(n)
        if i is None:return
        off,cs,fs,fl=s.bt[i]
        if not fl&0x80000000:return
        s.used[i]=n
        if fs==0:return b''
        key=None
        if fl&0x10000:
            key=h(n.replace('/','\\').split('\\')[-1],3)
            if fl&0x20000:key=((key+off)&0xffffffff)^fs
        raw=s.d[s.b+off:s.b+off+cs]
        one=unpack if fl&0x200 else (lambda a,z:a if len(a)>=z else explode(a,z))
        if fl&0x1000000:
            if key is not None:raw=dec(raw,key)
            return one(raw,fs) if fl&0x300 else raw[:fs]
        ns=(fs+s.ss-1)//s.ss;o=b''
        if not fl&0x300:
            for k in range(ns):
                c=raw[k*s.ss:(k+1)*s.ss];o+=dec(c,(key+k)&0xffffffff) if key is not None else c
            return o[:fs]
        t=raw[:(ns+1)*4]
        if key is not None:t=dec(t,(key-1)&0xffffffff)
        t=struct.unpack('<%dI'%(ns+1),t)
        for k in range(ns):
            c=raw[t[k]:t[k+1]]
            if key is not None:c=dec(c,(key+k)&0xffffffff)
            o+=one(c,min(s.ss,fs-k*s.ss))
        return o
if __name__=='__main__':
    m=MPQ(sys.argv[1]);out=sys.argv[2];os.makedirs(out,exist_ok=True)
    print('hash',len(m.ht),'blocks',len(m.bt),'live',sum(1 for b in m.bt if b[3]&0x80000000))
    names=['(listfile)','(attributes)','war3map.j','scripts\\war3map.j','war3map.w3i','war3map.wts','war3map.w3u','war3map.w3a','war3map.w3t','war3map.w3h','war3map.w3q','war3map.w3b','war3map.w3d','war3map.w3e','war3map.doo','war3map.imp','war3mapMisc.txt','war3mapSkin.txt']
    names+=['Units\\'+x for x in 'UnitData.slk UnitBalance.slk UnitAbilities.slk UnitUI.slk UnitWeapons.slk AbilityData.slk AbilityBuffData.slk ItemData.slk UpgradeData.slk CampaignUnitStrings.txt CampaignUnitFunc.txt CampaignAbilityStrings.txt CampaignAbilityFunc.txt ItemStrings.txt ItemFunc.txt ItemAbilityStrings.txt ItemAbilityFunc.txt CommonAbilityStrings.txt CommonAbilityFunc.txt'.split()]
    for r in('Human','Orc','Undead','NightElf','Neutral'):
        for k in('Unit','Ability','Upgrade'):
            for z in('Strings','Func'):names.append(f'Units\\{r}{k}{z}.txt')
    for n in names:
        try:x=m.read(n)
        except Exception as e:print('ERR',n,repr(e)[:80]);continue
        if x is not None:
            open(os.path.join(out,n.replace('\\','_')),'wb').write(x);print(n,len(x))
