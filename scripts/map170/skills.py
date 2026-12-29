import sys,re,json;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));from slk import *
F='map17/files/Units_';ad=slk(F+'AbilityData.slk');a=ini(F+'CampaignAbilityStrings.txt');uf=ini(F+'CampaignUnitFunc.txt');ub=slk(F+'UnitBalance.slk');uw=slk(F+'UnitWeapons.slk');uu=slk(F+'UnitUI.slk')
R=json.load(open('map17/roster.json'));X=[i for i in json.load(open('out/info.json')) if i['id']!='O027']
cl=lambda t:re.sub(r'\|c.{8}|\|r','',t or '').replace('|n','⏎').strip('"')
def split(t):
    # Ubertip: per level, "," between quoted strings
    t=t or '';p=re.findall(r'"([^"]*)"',t);return [cl(x) for x in (p if p else [t])]
if __name__=='__main__':
    x=X[0]['id'];print(ub[x]);print(uw[x]);print({k:v for k,v in uu[x].items()});print(uf[x]);k=R[X[0]['name']][0][6][0][0];print(ad[k]);print(a[k])
    for i in X:
        print('##',i['name'],i['id'])
        for k,code,nm in next(r for r in R[i['name']] if r[0]==i['id'])[6]:
            d=ad[k];L=int(d['levels']);n=min(L,4);T=split(a.get(k,{}).get('Ubertip',''));g=lambda c:'/'.join(str(d.get(c+str(l),'')) for l in range(1,n+1))
            print(k,code,nm,a[k].get('Hotkey','-'),'lv',d['reqLevel'],L,'cost',g('Cost'),'cd',g('Cool'),'rng',g('Rng'),'area',g('Area'),'|',T[0][:330],'||',T[min(n,len(T))-1][:150] if len(T)>1 else '')
