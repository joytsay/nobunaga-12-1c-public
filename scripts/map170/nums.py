import sys,re,json;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));from skills import *
N=re.compile(r'\d+(?:\.\d+)?')
out={}
def levels(k):
    raw=a.get(k,{}).get('Ubertip','');T=[cl(x) for x in(re.findall(r'"([^"]*)"',raw) if '"' in raw else raw.split(','))]
    def ref(m):
        q,f=m[1].split(',')[:2] if ',' in m[1] else (m[1],'')
        return str(ad.get(q,{}).get(f,'?'))
    return T
for i in X:
    print('##',i['name'],i['id'])
    for k,code,nm in next(r for r in R[i['name']] if r[0]==i['id'])[6]:
        d=ad[k];L=int(d['levels']);T=levels(k);t=re.sub(r'等[候待]時間.*?秒。?|學習時強化丸上文字。|⏎',' ',T[0]);c=[0]
        def s(m):c[0]+=1;return '<%d:%s>'%(c[0]-1,m[0])
        t=N.sub(s,t);cnt=[len(N.findall(re.sub(r'等[候待]時間.*?秒。?|⏎',' ',x))) for x in T[:L]]
        g=lambda c:'/'.join(dict.fromkeys(str(d.get(c+str(l),'')) for l in range(1,min(L,4)+1)))
        print(k,code,nm,a[k].get('Hotkey','-'),'L%d'%L,'' if len(set(cnt))==1 and len(cnt)==L else 'UNEVEN%s'%cnt,'r'+g('Rng'),'a'+g('Area'),'cd'+g('Cool'),'|',re.sub(r'\s+',' ',t))
