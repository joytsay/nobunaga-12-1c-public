"""Build lib/map170.js plus GLB / team / icon assets from the P17.0C2 map."""
import os,sys,re,json,shutil,io;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));from skills import *;import stock,blp
from PIL import Image
G=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/';M=stock.Files();N=re.compile(r'\d+(?:\.\d+)?')
PASSIVE={'A041'}  # spell shield: the engine triggers it, no button
# Clips the game has no use for: dialogue, corpses, work and other unit forms.
IDLE=re.compile(r'Portrait|Talk|Decay|Work|Cinematic|Alternate$|Alternate \d|Defend|Base$|Var\d|hvar|First|Second|Third|Fourth|Fifth|Stand [45]$|Sleep')
USE_U={'A04W','A0I8','A05F'}
uneven=set(re.findall(r'^(\w{4}) \w{4} .*UNEVEN',open('out/nums.txt').read(),re.M))
WAIT=re.compile(r"(?<!的)等[候待]時間[^。]*。?|學習時強化丸上文字。")
clean=lambda t:re.sub(r'\s+',' ',WAIT.sub(' ',cl(t).replace('⏎',' '))).strip()
def tips(k,L):
    e=a[k]
    if k in uneven and k not in USE_U and e.get('Researchubertip','').strip('"'):
        t=clean(e['Researchubertip']).replace('|R','')
        def lv(i):
            def f(m):
                p=m[1].split('/');return p[min(i,len(p)-1)] if len(p)>1 else m[0]
            return re.sub(r'\[([^\]]*/[^\]]*)\]',f,t)
        return [lv(i) for i in range(L)]
    raw=e['Ubertip'];p=re.findall(r'"([^"]*)"',raw) if raw.startswith('"') else raw.split(',')
    T=[clean(x) for x in p][:L]
    return T+[T[-1]]*(L-len(T))
info={i['id']:i for i in json.load(open('out/info.json'))}
site=[(side,n) for side,f in enumerate(('oda','allied','neutral')) for n in (lambda v:v[v.index('藍色 = 智慧')+1:])(open('war3nobu/'+f+'.txt').read().replace('立花闇千代','立花誾千代').split('\n'))]
H=[];dump=[]
import w3a;W=w3a.load()
def extra(k):
    o=W[k];L=o[('alev',0)];T=[clean(o[('aub1',i+1)].replace('|n',' ')) for i in range(L)]
    return dict(key=None,id='p'+k,name=o[('anam',0)].split(' - ')[1],anim='',base='P17',cost=[0]*L,cd=[0]*L,rng=[0]*L,area=[99999]*L,dur=[0]*L,power=[0]*L,art=None,level=1,passive=True,v=[[tidy(float(x)) for x in N.findall(t)] for t in T],tips=T)
MORE={'O02J':'A114','Hdgo':'A0IB'};CASTS={'A0MR':'A0TK','A0UW':'A04S'}
import struct
def span(u):
    d=open('out/%s.glb'%u,'rb').read();n=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+n])
    x=next(q for q in g['animations'] if q['name'] in('Walk','Walk 1'));return max(g['accessors'][q['input']]['max'][0] for q in x['samplers'])
num=lambda x,d=0:float(x) if x not in(None,'','-','_') and re.match(r'^-?[\d.]+$',x) else d
tidy=lambda x:int(x) if x==int(x) else round(x,3)
byname={i['name']:i for i in info.values()}
for side,n in site:
    i=byname.get(n)
    if not i:continue
    u=i['id'];b=ub[u];w=uw[u];U=uu[u];row=next(r for r in R[n] if r[0]==u)
    prim=int(num(b[b['Primary']] if b.get('Primary') in b else None));sk=[]
    for k,code,nm in row[6]:
        d=ad[CASTS.get(k,k)];e0=ad[k];L=min(4,int(e0['levels']));L=2 if e0['reqLevel']=='6' else L;T=tips(k,L);g=lambda c,dv=0:[tidy(num(d.get(c+str(l)),dv)) for l in range(1,L+1)]
        hot=a[CASTS.get(k,k)].get('Hotkey','').strip('"').split(',')[0].strip().upper() or None;passive=k in PASSIVE or hot not in('W','E','R','T') or not any(g('Cool'))
        sk.append(dict(key=None if passive else hot,id='p'+k,name=nm,anim='',base='P17',cost=g('Cost'),cd=g('Cool'),rng=g('Rng'),area=g('Area'),dur=[0]*L,power=[0]*L,art=None,level=int(num(e0['reqLevel'],1)),passive=passive,v=[[tidy(float(x)) for x in N.findall(t)] for t in T],tips=T))
    if u in MORE:sk.append(extra(MORE[u]))
    active=[s for s in sk if not s['passive']];sk=[s for s in sk if s['key']!='T' and not s['passive']]+[s for s in sk if s['key']=='T']+[s for s in sk if s['passive']]
    clips=list(i['clips']);walk=num(U.get('walk'),290) or 290
    ren={}
    for want,alts in(('Stand',('Stand 1',)),('Walk',('Walk 1',)),('Attack',('Attack 1','Attack 2','Spell Attack','Attack Unarmed'))):
        if want not in clips:
            x=next(q for q in alts if q in clips);ren[x]=want
    clips=[ren.get(c,c) for c in clips if not IDLE.search(c)]
    step=span(u)
    hp=400+25*int(num(b['STR']));r=int(num(w.get('rangeN1'),128));pt=num(w.get('dmgpt1'),.33)
    H.append(dict(id=u,name=n,model=u,art=u,source='P17.0C',camp=side,side=side,walk=walk,run=num(U.get('run'),walk) or walk,scale=num(U.get('modelScale'),1.2) or 1.2,move=int(num(b.get('spd'),300)),hp=hp,mp=12*int(num(b['INT'])),
      atk=round(num(w.get('dmgplus1'))+num(w.get('dice1'))*(1+num(w.get('sides1')))/2+prim),str=int(num(b['STR'])),agi=int(num(b['AGI'])),int=int(num(b['INT'])),grow=[num(b.get(k)) for k in('STRplus','AGIplus','INTplus')],prim=b.get('Primary'),range=128 if r<=200 else r,hit=pt,cast=num(w.get('castpt'),.3),skills=sk,period=round(step,3),feet=[round(step*x,3) for x in(.1,.35,.6,.85)],clips=clips,ren=ren))
    dump.append((n,u,[(s['id'],s['key'],s['name'],s['v'][0]) for s in sk]))
# A hero's index is saved in rooms: keep published heroes first, in order.
old=re.findall(r'^\{"id": ?"(\w{4})"',open(G+'lib/map170.js').read(),re.M);H.sort(key=lambda h:old.index(h['id']) if h['id'] in old else 999)
if '--write' in sys.argv:
    import struct
    for h in H:
        d=open('out/%s.glb'%h['id'],'rb').read();n=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+n]);B=d[28+n:]
        A=[]
        for x in g['animations']:
            if IDLE.search(x['name']):continue
            x['name']=h['ren'].get(x['name'],x['name']);A.append(x)
        g['animations']=A
        # Drop buffer data only portrait clips used.
        keep=sorted({v for p in g['meshes'][0]['primitives'] for v in[p['indices'],*p['attributes'].values()]}|{g['skins'][0]['inverseBindMatrices']}|{s[k] for x in A for s in x['samplers'] for k in('input','output')})
        nb=bytearray();bv=[];mp={};ac=[]
        def put(v):
            while len(nb)%4:nb.append(0)
            q=dict(g['bufferViews'][v]);o=q.get('byteOffset',0);q['byteOffset']=len(nb);nb.extend(B[o:o+q['byteLength']]);bv.append(q);return len(bv)-1
        for q in keep:
            x=dict(g['accessors'][q]);x['bufferView']=put(x['bufferView']);mp[q]=len(ac);ac.append(x)
        g['images'][0]['bufferView']=put(g['images'][0]['bufferView'])
        for p in g['meshes'][0]['primitives']:p['indices']=mp[p['indices']];p['attributes']={k:mp[v] for k,v in p['attributes'].items()}
        g['skins'][0]['inverseBindMatrices']=mp[g['skins'][0]['inverseBindMatrices']]
        for x in A:
            for s in x['samplers']:s['input']=mp[s['input']];s['output']=mp[s['output']]
        while len(nb)%4:nb.append(0)
        g['accessors']=ac;g['bufferViews']=bv;g['buffers']=[dict(byteLength=len(nb))];js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
        open(G+'public/general-%s.glb'%h['id'],'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(nb))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(nb))+b'BIN\0'+bytes(nb))
        shutil.copy('out/%s-blue.png'%h['id'],G+'public/blue-%s.png'%h['id'])
        ic=uf[h['id']]['Art'].split(',')[0];Image.fromarray(blp.decode(M.read(ic))).convert('RGB').resize((64,64)).save(G+'public/btn-%s.png'%h['id'],optimize=True)
        del h['ren']
    open(G+'lib/map170.js','w').write('// P17.0C2 war3map: unit, weapon and ability tables. v holds the numbers of each level\'s tip, in reading order.\nexport const legion=[\n'+',\n'.join(json.dumps(h,ensure_ascii=False,separators=(',',':')) for h in H)+'\n]\n')
print(len(H))
for n,u,s in dump:
    ks=[x[1] for x in s if x[1]]
    if len(set(ks))!=len(ks) or len(s)!=4:print('KEYS',n,u,s)
for n,u,s in dump:
    for x in s:
        if x[0][1:] in uneven or x[0][1:] in USE_U:print(n,x)
print([(h['name'],h['hp'],h['mp'],h['atk'],h['range']) for h in H])
