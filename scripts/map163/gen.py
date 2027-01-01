"""Turn the saved hero pages of war3nobu.wltw.org (version 16.3B2) into lib/map163.js.

usage: python3 -I gen.py <folder with cp_*.html> <out file>
Only the text of the pages is used. Ranges and radii are not on the site: they
come from the same or closest skill in the 12.1c and P17.0C2 maps (see EXTRA)."""
import re,html,json,sys
D,OUT=sys.argv[1:3]
HEROES={'c01':'織田信長','b01':'服部半藏','a07':'本多忠勝','b02':'前田利家','c07':'森蘭丸','c02':'濃姬','h12':'柳生宗嚴','g05':'前田慶次','g02':'明智秀滿','g01':'明智光秀','h10':'佐佐木小次郎','h09':'宮本武藏','h05':'阿市','e04':'望月千代女','e03':'今川義元','d11':'菊姬','e01':'百地三太夫','d02':'風魔小太郎','d04':'伊達政宗','d08':'淺井長政','d06':'真田幸村','d01':'雜賀孫市','e05':'霧隱才藏'}
# id: cast range, radius, original art, key of the 12.1c skill whose animation fits
EXTRA={
'c01W':(1500,100,'A05G'),'c01E':(800,530,'A04O'),'c01T':(0,350,'A0JJ'),
'b01W':(0,0,'A04L'),'b01E':(1000,115,'A07S'),'b01T':(400,800,'A04J'),'b01P':(0,0,''),
'a07W':(0,0,'A0JD'),'a07E':(0,350,'A023'),'a07T':(0,0,'A026'),'a07P':(0,0,'A026'),
'b02W':(150,300,'A08S'),'b02E':(600,0,'A08R'),'b02T':(0,0,'A0A9'),
'c07W':(800,450,'A0J0'),'c07E':(750,0,'A0J4'),'c07R':(700,0,'A02O'),'c07T':(0,0,'A0AC'),
'c02W':(0,600,'A03Y'),'c02E':(0,300,'A08X'),'c02T':(700,300,'A0IL'),'c02P':(500,350,'A02D'),
'h12W':(128,0,'A07O'),'h12E':(800,300,'A097'),'h12T':(99999,0,'A093'),'h12P':(0,200,'A080'),
'g05W':(0,0,'A080'),'g05E':(0,400,'A04B'),'g05T':(99999,350,'A005'),
'g02W':(800,150,'A06G'),'g02E':(650,0,'A04L'),'g02T':(128,250,'A094'),
'g01W':(0,190,'A0BA'),'g01E':(900,250,'A0JO'),'g01T':(1000,700,'A0JM'),
'h10W':(0,350,'A00P'),'h10E':(775,0,'A04Z'),'h10T':(0,500,'A03T'),'h10P':(0,0,'A0BA'),
'h09W':(0,250,'A00P'),'h09E':(600,0,'A00P'),'h09T':(700,300,'A06P'),
'h05W':(700,0,'A0J7'),'h05E':(99999,0,'A0DC'),'h05R':(700,180,'A09E'),'h05T':(800,800,'A0A4'),
'e04W':(800,0,'A0HD'),'e04E':(0,500,'A0HD'),'e04T':(0,0,'A08Y'),'e04P':(0,0,'A0HE'),
'e03W':(0,0,'A08Y'),'e03E':(0,0,'A00W'),'e03T':(0,350,'A0A9'),
'd11W':(0,500,'A03V'),'d11E':(0,0,'A093'),'d11T':(700,0,'A0I1'),
'e01W':(128,0,'A0LH'),'e01E':(800,0,'A01H'),'e01T':(800,500,'A020'),'e01P':(0,0,'S001'),
'd02W':(700,0,'A04L'),'d02E':(0,100,'A028'),'d02R':(450,0,'A09N'),'d02T':(700,0,'A09E'),
'd04W':(900,250,'A0AD'),'d04E':(800,300,'A00A'),'d04T':(0,0,'A09W'),
'd08W':(1200,100,'A0A8'),'d08E':(1100,0,'A0I1'),'d08T':(1300,300,'A04T'),
'd06W':(0,700,'A0DC'),'d06E':(600,500,'A07A'),'d06T':(0,0,'A01Y'),
'd01W':(0,0,'A03K'),'d01E':(0,0,'A06H'),'d01T':(0,0,'A0AC'),
'e05W':(500,350,'A02D'),'e05E':(700,0,'A0CO'),'e05R':(500,250,'A0HF'),'e05T':(0,0,'A0CN')}
# Slips on the site: the third level breaks the row (400, 700, 100 / 120, 240, 260, 480).
FIX={'g05':[('400/700/100','400/700/1000')],'e05':[('120/240/260/480','120/240/360/480')]}
def blocks(p):
    s=open(f'{D}/cp_{p}.html',encoding='utf8').read()
    for a,b in FIX.get(p,[]):
        assert a in s;s=s.replace(a,b)
    s=re.sub(r'<!--[\s\S]*?-->','',s)
    # One page has a broken tag that would swallow half a sentence.
    s=s.replace('</%','%')
    text=lambda x:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',x))).strip()
    i=[text(x) for x in re.findall(r'cp_data">([^<]*)<',s)];info=text(re.search(r'class="lvup">([\s\S]*?)</ul>',s)[1])
    num=lambda k:re.search(k+r'\s*([\d.]+)(?:\s*-\s*(\d+))?',info)
    st=[re.match(r'(\d+)\+\(([\d.]+)\)',x).groups() for x in i]
    lo,hi=num('基礎攻擊').groups();o=dict(id=p,name=HEROES[p],hp=100+25*int(st[0][0]),mp=12*int(st[2][0]),atk=round((int(lo)+int(hi))/2),move=int(num('基礎跑速')[1]),armor=int(float(num('基礎護甲')[1])),range=int(num('攻擊範圍')[1]),str=int(st[0][0]),agi=int(st[1][0]),int=int(st[2][0]),grow=[float(x[1]) for x in st],raw=[])
    for b in s.split('class="cp_skill"')[1:]:
        f=[text(x) for x in re.findall(r'(?:cp_hotkey|cp_s_i(?: cp_s_n)?)">([\s\S]*?)</div>',b)]
        d=re.search(r'cp_s_info">([\s\S]*?)</div>',b)
        o['raw'].append(dict(key=f[0],name=f[1],cost=f[2],cd=f[3],text=text(d[1]) if d else ''))
    return o
def level(t,i,n):
    def pick(m):
        a=m[1].split('/')
        return a[min(len(a)-1,i+len(a)-n if len(a)>n else i)]
    return re.sub(r'\(((?:[\d.]+/)+[\d.]+)\)',pick,t)
def row(x,n):
    a=[float(y) for y in re.findall(r'[\d.]+',x)] or [0]
    a=a[-n:] if len(a)>=n else a+[a[-1]]*(n-len(a));return [int(y) if y==int(y) else y for y in a]
out=[]
for p in HEROES:
    h=blocks(p);raw={};extra=[]
    for r in h.pop('raw'):
        if r['name']=='屬性加乘':continue
        raw.setdefault(r['key'],[]).append(r)
    h['skills']=[];D0=raw.get('D',[None])[0];rest=[r for r in raw.get('--',[])]
    # The learnable passive is the one with four values; the others belong to another skill or are innate.
    four=[r for r in rest if re.search(r'\((?:[\d.]+/){3}[\d.]+\)',r['text']) and r['name']!='粹毒武器']
    for k in 'WERT':
        if k not in raw:continue
        r=raw[k][0];n=3 if k=='T' else 4;c,a,art=EXTRA[p+k];cost=row(r['cost'],n)
        h['skills'].append(dict(key=k,id='q'+p+k,name=r['name'],cost=cost,cd=row(r['cd'],n),rng=[c]*n,area=[a]*n,like=art,level=6 if k=='T' else 1,passive=False,tips=[level(r['text'],i,n) for i in range(n)]))
    if four:
        r=four[0];t=[level(r['text'],i,4) for i in range(4)];q=dict(key=None,id='q'+p+'P',name=r['name'],cost=[0]*4,cd=[0]*4,rng=[0]*4,area=[0]*4,like='',level=1,passive=True,tips=t)
        act=D0 if D0 else r if r['cost'].strip('- ') else None
        if act:
            c,a,art=EXTRA[p+'P'];q.update(passive=False,cost=row(act['cost'],4),cd=row(act['cd'],4),rng=[c]*4,area=[a]*4,like=art)
            if act is D0:
                u=re.sub(r'^LV1.*?LV2 - LV5','',D0['text']).strip()
                q['name']+='・'+D0['name'];q['tips']=[x+' 主動 '+D0['name']+'：'+level(u,i,4) for i,x in enumerate(t)]
        h['skills'].append(q)
    h['innate']=[[r['name'],r['text']] for r in rest if r not in four]
    out.append(h)
s='// Hero data of version 16.3B2 from https://war3nobu.wltw.org (champion1-3), written by scripts/map163/gen.py.\n// Text only. like: the original ability whose art and range stand in, as the site gives neither.\nexport const seasoned=[\n'+',\n'.join(json.dumps(h,ensure_ascii=False,separators=(',',':')) for h in out)+'\n]\n'
open(OUT,'w').write(s)
