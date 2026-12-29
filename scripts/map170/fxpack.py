"""Pack the original spell effects of every active skill: public/warfx.json (emitters, ribbons, glow meshes, motion) and public/warfx.webp (atlas).

Run from the same working folder as gen.py, after it. map17/ holds the P17.0C2 map, map121/ the 12.1c one, laid out alike.
Needs the extracted Warcraft III files (see stock.py)."""
import sys,os,re,json,struct,collections,glob,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from slk import *;import stock,mdx,blp
from convert import ev
G=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/'
HZ=20
# ---- which models does a skill show, and where ----
class Map:
    """One map: its tables, its script and its imported files."""
    def __init__(s,d,mark,heroes):
        s.dir=d;s.mark=mark;s.files=stock.Files(d+'/map.bin');s.fn={};F=d+'/files/'
        # The map lists only what it changed. Untouched buffs and effects keep the game's own art.
        for r in 'Common Human Orc Undead NightElf Neutral Item Campaign'.split():
            b=s.files.read('Units\\%sAbilityFunc.txt'%r)
            if b:
                with tempfile.NamedTemporaryFile(suffix='.txt') as t:
                    t.write(b);t.flush()
                    for k,v in ini(t.name).items():
                        if k[:1] in 'BX':s.fn.setdefault(k,{}).update({a.lower():b for a,b in v.items()})
        for f in sorted(glob.glob(F+'Units_*Func.txt'))+sorted(glob.glob(F+'Units_*Strings.txt')):
            for k,v in ini(f).items():s.fn.setdefault(k,{}).update({a.lower():b for a,b in v.items()})
        s.ad=slk(F+'Units_AbilityData.slk');s.uu=slk(F+'Units_UnitUI.slk');s.ua=slk(F+'Units_UnitAbilities.slk')
        s.src=open(F+'war3map.j',encoding='utf8',errors='replace').read().replace('\r','');s.J=s.src.split('\nendfunction')
        s.P=json.loads('['+open(G+heroes).read().split('[\n',1)[1].rsplit('\n]',1)[0].rstrip(',')+']')
    # The same path may hold different art in the two maps.
    def name(s,x):return s.mark+x if s.mark and s.files.map.read(x) else x
hx=lambda s:'0x'+s.encode().hex().upper();un=lambda h:bytes.fromhex(h[2:]).decode('latin1')
SKIP=re.compile(r'(^|\\)(no|ni|dummy|none|spawn|)\.mdx$|\\hero(?!\d\d(missile|explode))|^units\\(creeps|orc|other\\dranai)|^buildings|^doodads\\(ruins|cinematic\\shim)|cavalry\.mdx|headhunterweapons|blood\\|\\humanblood|critterblood|orcblood|undeadblood',re.I)
norm=lambda x:re.sub(r'(\.md[lx])?$','.mdx',x.strip().strip('"').replace('\\\\','\\'),count=1,flags=re.I).lower()
# Attachment points as heights: feet, chest or hands, above the head.
lift=lambda s:2 if 'overhead' in s.lower() or 'head' in s.lower() else 1 if re.search('chest|hand|weapon|mount',s,re.I) else 0
def arts(S,k,buff=True):
    o=[];e=S.fn.get(k,{})
    for a,r in(('casterart','c'),('missileart','m'),('effectart','p'),('areaeffectart','p'),('targetart','t'),('specialart','t')):
        at=e.get({'c':'casterattach','t':'targetattach'}.get(r,'-'),'')
        o+=[(r,norm(x),lift(at)) for x in e.get(a,'').split(',') if re.search(r'\.md[lx]"?$',x.strip(),re.I)]
    if buff:
        d=S.ad.get(k,{})
        for b in d.get('EfctID1','').split(','):o+=[('p',x,l) for r,x,l in arts(S,b,False)]
        if buff is True and d.get('DataA1','') in S.ad and d['DataA1']!=k:o+=arts(S,d['DataA1'],2)
        for b in S.ad.get(k,{}).get('BuffID1','').split(','):o+=[('t' if r!='p' else 'p',x,l) for r,x,l in arts(S,b,False)]
    return o
def deep(S,k):
    ad,uu,ua,fn,J=S.ad,S.uu,S.ua,S.fn,S.J
    o=arts(S,k);body='\n'.join(b for b in J if hx(k) in b and '0x' in b);names=set(re.findall(r'function (\w+)',body))
    body+='\n'.join(b for b in J if names and re.search(r'function (%s) takes'%'|'.join(names),b))
    for f,x,at,w in re.findall(r'AddSpecialEffect(Target|Loc|)\("([^"]+\.md[lx])",([^,)]+)(?:,"([^"]*)")?',body):o.append(('p' if f!='Target' else 'c' if re.search('cas|GetTriggerUnit',at,re.I) else 't',norm(x),lift(w)))
    for u in dict.fromkeys(re.findall(r'CreateUnit\([^\n]*?(0x[0-9A-F]{8})',body)):
        n=un(u);f=uu.get(n,{}).get('file','')
        if f and f!='_':o.append(('p',norm(f),0))
        m=fn.get(n,{}).get('missileart','')
        if m:o.append(('m',norm(m.split(',')[0]),1))
        for q in ua.get(n,{}).get('abilList','').split(','):o+=arts(S,q)
    for q in dict.fromkeys(re.findall(r'0x4[0-9A-F]{7}',body)):
        if un(q) in ad and un(q)!=k:o+=arts(S,un(q))
    return tidy(S,o)
def tidy(S,o):
    out=[];seen=set()
    for r,x,l in o:
        if x in seen or SKIP.search(x) or not S.files.read(x):continue
        seen.add(x);out.append((r,S.name(x),l))
    return out[:6]
# The 12.1c script names abilities 'A05G' and keeps conditions, actions and
# follow-ups in separate functions, so walk its triggers.
def triggers(S):
    S.F={m[1]:m[2] for m in re.finditer(r'^function (\w+) takes([\s\S]*?)^endfunction',S.src,re.M)};S.T={}
    for b in S.F.values():
        for t,f in re.findall(r'TriggerAddCondition\((\w+),Condition\(function (\w+)\)\)',b):S.T.setdefault(t,([],[]))[0].append(f)
        for t,f in re.findall(r'TriggerAddAction\((\w+),function (\w+)\)',b):S.T.setdefault(t,([],[]))[1].append(f)
def deep121(S,k):
    F,T=S.F,S.T;seen=[];units=[u for u in S.ad.get(k,{}).get('UnitID1','').split(',') if u in S.uu and S.ad[k]['code']!='AOsf'];ids=[k]+units;done=set();o=arts(S,k)
    while ids:
        q="'%s'"%ids.pop(0)
        if q in done:continue
        done.add(q);todo=[f for c,a in T.values() if any(q in F.get(x,'') for x in c) for f in a]
        while todo:
            n=todo.pop(0)
            if n in seen or n not in F:continue
            seen.append(n);b=F[n];todo+=re.findall(r'function (\w+)\)',b)+[x for x in re.findall(r'\b(\w{3})\(',b) if x in F]
            for g in re.findall(r'(?:EnableTrigger|TriggerExecute)\((\w+)\)',b):todo+=T.get(g,([],[]))[1]
            for u in re.findall(r"Create(?:NUnitsAtLoc\w*|Unit)\([^\n]*?'(\w{4})'",b):
                if u not in units:units.append(u);ids.append(u)
    body='\n'.join(F[n] for n in seen)
    for at,w,x in re.findall(r'AddSpecialEffectTargetUnitBJ\("([^"]*)",(.+?),"([^"]+\.md[lx])"\)',body):o.append(('c' if 'GetTriggerUnit' in w else 't',norm(x),lift(at)))
    for x in re.findall(r'AddSpecialEffectLocBJ\([^\n]*"([^"]+\.md[lx])"\)',body):o.append(('p',norm(x),0))
    for n in units:
        f=S.uu.get(n,{}).get('file','')
        # A helper unit repeats its art wherever it stands, even if the cast shows it once too.
        if f and f!='_':o=[q for q in o if q[1]!=norm(f)]+[('p',norm(f),0)]
        m=S.fn.get(n,{}).get('missileart','')
        if m:o.append(('m',norm(m.split(',')[0]),1))
        for q in S.ua.get(n,{}).get('abilList','').split(','):o+=arts(S,q)
    # Magazines and other props that only carry the spell.
    o=[a for a in o if 'barrelsunit' not in a[1] and 'fragdriller' not in a[1]]
    for q in dict.fromkeys(re.findall(r"'([AS]\w{3})'",body)):
        if q in S.ad and q!=k:o+=arts(S,q)
    return tidy(S,o)
# Innate skills share the button of a passive in the 12.1c map.
INNATE={'A0LI':'A0LK','A093':'A0LE','A02I':'A0HQ','S001':'A0LG','A043':'A0BN','A0LH':'A04G'}
# ---- MDX parts the hero converter has no use for ----
KW={'KP2S':1,'KP2R':1,'KP2L':1,'KP2G':1,'KP2E':1,'KP2N':1,'KP2W':1,'KP2V':1,'KRHA':1,'KRHB':1,'KRAL':1,'KRCO':3,'KRTX':1,'KRVS':1,'KGTR':3,'KGSC':3,'KGRT':4,'KMTA':1,'KMTF':1,'KTAT':3,'KTAR':4,'KTAS':3,'KGAO':1,'KGAC':3}
def tracks(b,p,e):
    T={}
    while p+16<=e:
        k=b[p:p+4].decode('latin1')
        if k not in KW:break
        c,it,gs=struct.unpack('<IIi',b[p+4:p+16]);p+=16;w=KW[k];ks=[]
        for _ in range(c):
            f=struct.unpack('<i',b[p:p+4])[0];p+=4;v=struct.unpack(('<%di' if k in('KMTF','KRTX') else '<%df')%w,b[p:p+4*w]);p+=4*w;a=z=None
            if it>1:a=struct.unpack('<%df'%w,b[p:p+4*w]);z=struct.unpack('<%df'%w,b[p+4*w:p+8*w]);p+=8*w
            ks.append((f,v,a,z))
        T[k]=(it,gs,ks)
    return T
def chunks(d):
    o={};p=4
    while p+8<=len(d):
        n=struct.unpack('<I',d[p+4:p+8])[0];o.setdefault(d[p:p+4].decode('latin1'),d[p+8:p+8+n]);p+=8+n
    return o
def extra(d,m):
    o=chunks(d);m['pre2']=[];m['ribb']=[];b=o.get('PRE2',b'');p=0
    def node(b,p):
        n=struct.unpack('<I',b[p:p+4])[0];i,par,fl=struct.unpack('<iii',b[p+84:p+96])
        m['nodes'][i]=dict(name='',parent=par,flags=fl,kind='fx',tracks=tracks(b,p+96,p+n));return i,p+n
    while p<len(b):
        n=struct.unpack('<I',b[p:p+4])[0];i,q=node(b,p+4)
        f=struct.unpack('<8fIIIIff9f3B3f6I6IiIiI',b[q:q+171])
        m['pre2'].append(dict(node=i,speed=f[0],var=f[1],lat=f[2],grav=f[3],life=f[4],rate=f[5],length=f[6],width=f[7],filter=f[8],rows=f[9],cols=f[10],hot=f[11],tail=f[12],mid=f[13],col=f[14:23],alpha=f[23:26],size=f[26:29],head=f[29:35],tint=f[35:41],tex=f[41],squirt=f[42],rep=f[44],tracks=tracks(b,q+171,p+n)));p+=n
    b=o.get('RIBB',b'');p=0
    while p<len(b):
        n=struct.unpack('<I',b[p:p+4])[0];i,q=node(b,p+4);f=struct.unpack('<ff f3ff IIIIif'.replace(' ',''),b[q:q+52])
        m['ribb'].append(dict(node=i,above=f[0],below=f[1],alpha=f[2],col=f[3:6],life=f[6],mat=f[11],tracks=tracks(b,q+52,p+n)));p+=n
    b=o.get('MTLS',b'');p=0;m['mats']=[]
    while p<len(b):
        n=struct.unpack('<I',b[p:p+4])[0];q=p+12;L=[]
        if b[q:q+4]==b'LAYS':
            c=struct.unpack('<I',b[q+4:q+8])[0];q+=8
            for _ in range(c):
                z,fm,sh,tx,ta,co,al=struct.unpack('<IIIiiIf',b[q:q+28]);L.append(dict(filter=fm,tex=tx,anim=ta,alpha=al,tracks=tracks(b,q+28,q+z)));q+=z
        m['mats'].append(L);p+=n
    b=o.get('TXAN',b'');p=0;m['txan']=[]
    while p<len(b):n=struct.unpack('<I',b[p:p+4])[0];m['txan'].append(tracks(b,p+4,p+n));p+=n
    b=o.get('GEOA',b'');p=0;m['geoa']={}
    while p<len(b):
        n,al,fl,x,y,z,g=struct.unpack('<IfIfffi',b[p:p+28]);m['geoa'][g]=(al,(x,y,z) if fl&2 else (1,1,1),tracks(b,p+28,p+n));p+=n
    return m
# ---- atlas ----
tex={}
def tile(m,i,team=0,grid=1):
    rep,p=(team,'') if team else m['tex'][i]
    k='team%d'%rep if rep in(1,2) else NOW.name(p.lower())
    if k not in tex:
        if rep==1:im=np.full((8,8,4),255,np.uint8)
        else:
            b=NOW.files.read('ReplaceableTextures\\TeamGlow\\TeamGlow00.blp' if rep==2 else p);im=blp.decode(b) if b else np.zeros((8,8,4),np.uint8)
            if rep==2:v=im[...,:3].max(-1);im=np.stack([v*0+255]*3+[v],-1)
        im=Image.fromarray(im);s=min(1,(256 if grid>3 else 128)/max(im.size));tex[k]=[len(tex),im.resize((max(4,round(im.size[0]*s)),max(4,round(im.size[1]*s))),Image.LANCZOS)]
    return tex[k][0]
# ---- motion ----
def thin(ts,vs,tol):
    vs=np.asarray(vs,float).reshape(len(ts),-1)
    if np.abs(vs-vs[0]).max()<=tol:return [vs[0]],[0]
    keep=[0];i=0
    while i<len(ts)-1:
        j=i+1
        while j+1<len(ts):
            k=np.arange(i+1,j+1);w=((k-i)/(j+1-i))[:,None]
            if np.abs(vs[i]*(1-w)+vs[j+1]*w-vs[k]).max()>tol:break
            j+=1
        keep.append(j);i=j
    return [vs[k] for k in keep],keep
def curve(ts,vs,tol,d):
    v,k=thin(ts,vs,tol);r=lambda x:round(float(x),d) if d else int(round(float(x)))
    if len(v)==1:return [r(x) for x in v[0]]
    return {'k':k,'v':[r(x) for q in v for x in q]}
qm=lambda a,b:np.array([a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]])
def qr(q,v):
    u=q[:3];t=2*np.cross(u,v);return v+q[3]*t+np.cross(u,t)
def load(x):
    global NOW
    NOW=NEW if not x.startswith('2|') else OLD;return NOW.files.read(x.removeprefix('2|'))
def pack(path):
    d=load(path);m=extra(d,mdx.parse(d));gl=m['globals'];S={}
    for n,s,e,*_ in m['seqs']:
        w=n.lower().split('-')[0].split()[0] if n.strip() else 'stand'
        if e>s and w not in('nothing',):S.setdefault('stand' if w not in('birth','death') else w,(s,e))
    if not S:S={'stand':(0,1000)}
    # One timeline: birth, a held stand, then death.
    T=[];mark=[0,0,0]
    def play(k,least,most):
        if k not in S:return
        s,e=S[k];L=(e-s)/1000;n=max(2,round(min(most,max(least,L))*HZ))
        for i in range(n):T.append((s+(i/HZ*1000)%(e-s),s,e))
    one=len(S)==1;play('birth',0,1.6 if len(S)>1 else 3.2);mark[1]=len(T)
    play('stand',0 if one else 1.2,3.2 if one else 1.4);mark[2]=len(T);play('death',0,1.5)
    if len(T)<2:T=[(0,0,1000)]*20
    F=range(len(T));need=set();val=lambda tr,k,i,df:np.array(ev(tr[k],T[i][0],gl,T[i][1],T[i][2],df),float) if k in tr else np.array(df,float)
    piv=m['pivots'];pv=lambda i:np.array(piv[i] if i<len(piv) else (0,0,0),float);memo={}
    def world(i,f):
        if (i,f) in memo:return memo[i,f]
        n=m['nodes'][i];p=n['parent'];tr=n['tracks']
        t=val(tr,'KGTR',f,(0,0,0));q=val(tr,'KGRT',f,(0,0,0,1));s=val(tr,'KGSC',f,(1,1,1));q=q/(np.linalg.norm(q) or 1)
        if p in m['nodes'] and p!=i:P0,Q0,S0=world(p,f);o=P0+qr(Q0,S0*(pv(i)+t-pv(p)));r=(o,qm(Q0,q),S0*s)
        else:r=(pv(i)+t,q,s)
        memo[i,f]=r;return r
    sizes=[]
    def bone(i):
        w=[world(i,f) for f in F];q=[w[0][1]]
        for x in w[1:]:q.append(-x[1] if x[1]@q[-1]<0 else x[1])
        g=lambda v:(v[1],v[2],v[0])
        return [curve(F,[g(x[0]) for x in w],.4,1),curve(F,[(x[1],x[2],x[0],x[3]) for x in q],.004,3),curve(F,[g(x[2]) for x in w],.01,3),1 if m['nodes'][i]['flags']&0x78 else 0]
    B=[];idx={}
    def bi(i):
        if i not in idx:idx[i]=len(B);B.append(bone(i))
        return idx[i]
    E=[]
    for e in m['pre2']:
        tr=e['tracks'];rate=[max(0,val(tr,'KP2E',f,(e['rate'],))[0])*(val(tr,'KP2V',f,(1,))[0]>.5) for f in F]
        if e['squirt'] and 'KP2E' in tr:
            rate=[0.]*len(T)
            for f in F:
                for k,v,*_ in tr['KP2E'][2]:
                    if T[f][1]<=k<=T[f][2] and T[f][0]<=k<T[f][0]+1000/HZ:rate[f]=max(0,v[0])*HZ*(val(tr,'KP2V',f,(1,))[0]>.5)
        N=np.cumsum([0]+[r/HZ for r in rate])[:-1]
        if N[-1]<.5 and max(rate)/HZ<.5:continue
        N=np.append(N,N[-1]+rate[-1]/HZ)
        t=tile(m,e['tex'],e['rep'] if e['rep'] in(1,2) else 0,max(e['rows'],e['cols']));c=curve(list(F)+[len(T)],N,.05,2)
        num=lambda k,b:curve(F,[val(tr,k,f,(b,)) for f in F],abs(b)*.02+.01,2)
        E.append(dict(b=bi(e['node']),n=c,sp=num('KP2S',e['speed']),va=round(e['var'],2),la=num('KP2L',e['lat']),g=round(e['grav'],1),li=round(max(.05,e['life']),2),w=num('KP2W',e['width']),l=num('KP2N',e['length']),
          f=e['filter'],rc=[max(1,e['rows']),max(1,e['cols'])],h=e['hot'],tl=round(e['tail'],2),m=round(min(.98,max(.02,e['mid'])),2),c=[round(max(0,min(1,x)),2) for x in e['col']],a=[round(x/255,2) for x in e['alpha']],s=[round(x,1) for x in e['size']],hi=list(e['head']),ti=list(e['tint']),t=t,lo=1 if m['nodes'][e['node']]['flags']&0x80000 else 0,flat=1 if m['nodes'][e['node']]['flags']&0x100000 else 0,team=1 if e['rep'] in(1,2) else 0))
    Rb=[]
    for r in m['ribb']:
        if r['mat']>=len(m['mats']) or not m['mats'][r['mat']]:continue
        l=m['mats'][r['mat']][0];tr=r['tracks'];al=[val(tr,'KRAL',f,(r['alpha'],))[0]*(val(tr,'KRVS',f,(1,))[0]>.5) for f in F]
        if max(al)<.02:continue
        num=lambda k,b:curve(F,[val(tr,k,f,(b,)) for f in F],.5,1)
        Rb.append(dict(b=bi(r['node']),hi=num('KRHA',r['above']),lo=num('KRHB',r['below']),a=curve(F,al,.03,2),c=[round(x,2) for x in r['col']],li=round(max(.05,min(1.5,r['life'])),2),f=l['filter'],t=tile(m,l['tex']),team=int(m['tex'][l['tex']][0] in(1,2))))
    Q=[]
    for gi,g in enumerate(m['geos']):
        al,col,gt=m['geoa'].get(gi,(1,(1,1,1),{}))
        for l in m['mats'][g['mat']]:
            A=[np.clip(val(gt,'KGAO',f,(al,))[0],0,1)*np.clip(val(l['tracks'],'KMTA',f,(l['alpha'],))[0],0,1) for f in F]
            if max(A)<.03:continue
            # Fixed tints are stored red first, animated ones blue first.
            C=[np.clip(val(gt,'KGAC',f,col)[::-1] if 'KGAC' in gt else np.array(col,float),0,1) for f in F]
            v=np.array(g['v']).reshape(-1,3);uv=np.array(g['uv']).reshape(-1,2);st=np.cumsum([0]+list(g['mg']));bones=[];W=[]
            for i in range(len(v)):
                k=min(g['vg'][i] if i<len(g['vg']) else 0,len(g['mg'])-1);b=[x for x in g['mx'][st[k]:st[k+1]] if x in m['nodes']][:3]
                b=[bi(x) for x in b] or [bi(next(iter(m['nodes'])))];W.append(b)
            # vertices are stored relative to each bone's pivot
            ids={y:x for x,y in idx.items()};tex_i=l['tex'];q=dict(v=[round(float(x),1) for p in v for x in(p[1],p[2],p[0])],u=[round(float(x),3) for x in uv.ravel()],i=list(g['i']),w=[b if len(b)>1 else b[0] for b in W],a=curve(F,A,.03,2),c=curve(F,C,.03,2),f=l['filter'],t=tile(m,tex_i),team=int(m['tex'][tex_i][0] in(1,2)))
            if len(set(map(str,q['w'])))==1:q['w']=[q['w'][0]]
            if l['anim']>=0 and l['anim']<len(m['txan']) and 'KTAT' in m['txan'][l['anim']]:
                x=m['txan'][l['anim']];q['o']=curve(F,[val(x,'KTAT',f,(0,0,0))[:2] for f in F],.02,2)
            Q.append(q)
    piv2=[[round(float(x),1) for x in(pv(i)[1],pv(i)[2],pv(i)[0])] for i in idx]
    if not(E or Q or Rb):return None
    return dict(n=len(T),m=mark,b=B,p=piv2,e=E,r=Rb,g=Q)
if __name__=='__main__':
    NEW=Map('map17','','lib/map170.js');OLD=Map('map121','2|','lib/map121.js');triggers(OLD);P=OLD.P+NEW.P
    use={s['id']:deep(NEW,s['id'][1:]) for h in NEW.P for s in h['skills'] if not s['passive']}
    # The 23 heroes with 16.3B2 rules borrow the art of the 12.1c ability named in like.
    use|={s['id']:deep121(OLD,INNATE.get(s['like'],s['like'])) for h in json.loads('['+open(G+'lib/map163.js').read().split('[\n',1)[1].rsplit('\n]',1)[0]+']') for s in h['skills'] if s['like']}
    names=sorted({x for v in use.values() for _,x,_l in v});packs={}
    # Frame sheets first, so they keep their full size wherever they are shared.
    names.sort(key=lambda x:(-max([1]+[max(e['rows'],e['cols']) for e in extra(load(x),mdx.parse(load(x)))['pre2']]),x))
    for x in names:
        q=pack(x)
        if q:packs[x]=q
    order=list(packs);skills={k:[[r,order.index(x),l] for r,x,l in v if x in packs] for k,v in use.items()};skills={k:v for k,v in skills.items() if v}
    # Shelf-pack the textures.
    size=2048;x=y=row=0;A=Image.new('RGBA',(size,size));rect=[0]*len(tex)
    for i,im in sorted(tex.values(),key=lambda t:-t[1].size[1]):
        w,h=im.size
        if x+w+2>size:x=0;y+=row;row=0
        assert y+h+2<=size,'atlas full'
        a=np.pad(np.array(im),((1,1),(1,1),(0,0)),'wrap');A.paste(Image.fromarray(a),(x,y));rect[i]=[x+1,y+1,w,h];x+=w+2;row=max(row,h+2)
    A=A.crop((0,0,size,2048 if y+row>1024 else 1024));A.save(G+'public/warfx.webp',quality=82,method=6,alpha_quality=90,exact=True)
    o=dict(hz=HZ,size=A.size,rect=rect,names=[re.sub(r'.*\\|\.mdx','',n) for n in order],fx=[packs[n] for n in order],skills=skills)
    s=json.dumps(o,separators=(',',':'));open(G+'public/warfx.json','w').write(s)
    print(len(order),'effects',len(skills),'of',len(use),'skills',len(tex),'textures',A.size,y+row,'json',len(s),'webp',os.path.getsize(G+'public/warfx.webp'))
    print('without',[s['name'] for h in P for s in h['skills'] if not s['passive'] and s['id'] not in skills])
    print(collections.Counter(r for v in skills.values() for r,*_ in v),'emitters',sum(len(q['e']) for q in o['fx']),'ribbons',sum(len(q['r']) for q in o['fx']),'meshes',sum(len(q['g']) for q in o['fx']))
