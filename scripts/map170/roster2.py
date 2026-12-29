import sys,re,json;sys.path.insert(0,sys.argv[1]);from slk import *;import mpq
D=sys.argv[2];F=D+'/files/Units_';M=mpq.MPQ(D+'/map.bin')
ui=slk(F+'UnitUI.slk');ab=slk(F+'UnitAbilities.slk');ad=slk(F+'AbilityData.slk');s=ini(F+'CampaignUnitFunc.txt');a=ini(F+'CampaignAbilityStrings.txt')
have=set(open(D+'/have.txt').read().split())
site={k:open(D+'/../war3nobu/'+k+'.txt').read().replace('立花闇千代','立花誾千代').split('\n') for k in('oda','allied','neutral')}
strip=lambda t:re.sub(r'\|c.{8}|\|r','',t or '')
best={}
for u,d in ab.items():
    hl=[x for x in d.get('heroAbilList','').split(',') if x in ad and x!='Aamk']
    nm=strip(s.get(u,{}).get('Name','')).strip()
    side=next((k for k,v in site.items() if nm in v),None)
    if not hl or not side:continue
    fl=ui.get(u,{}).get('file','');p=re.sub(r'\.md[lx]$','',fl,flags=re.I)+'.mdx'
    ic=s[u].get('Art','').split(',')[0]
    def rd(x):
        try:return M.read(x)
        except Exception as e:return b''
    m,i=rd(p),rd(ic)
    best.setdefault(nm,[]).append((u,side,p,None if m is None else len(m),ic.split('\\')[-1],None if i is None else len(i),[(x,ad[x]['code'],strip(a.get(x,{}).get('Name','?')).split(' - ')[-1]) for x in hl]))
allsite=[(k,n) for k,v in site.items() for n in v[v.index('藍色 = 智慧')+1:] if n and n not in('Google Sites','Report abuse')]
miss=[n for k,n in allsite if n not in best];print('site',len(allsite),'matched',len(best),'unmatched',miss)
new=[n for k,n in allsite if n in best and n not in have]
print('already in game',sorted(have),'not on site list',[h for h in have if h not in best]);print('new',len(new))
em=0
for n in new:
    for r in best[n]:
        em+=bool(r[3]);print(n,r[0],r[1],r[2].split('\\')[-1],r[3],r[4],r[5],' '.join('%s/%s/%s'%x for x in r[6]))
print('embedded models',em)
import collections;c=collections.Counter(x[1] for n in new for r in best[n][:1] for x in r[6]);print(c.most_common())
json.dump({n:best[n] for n in best},open(D+'/roster.json','w'),ensure_ascii=False)
