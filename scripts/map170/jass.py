import re,sys
L=open('map17/files/war3map.j',encoding='utf8',errors='replace').read().split('\n')
F={}
i=0
while i<len(L):
    m=re.match(r'function (\w+) ',L[i])
    if m:
        a=i
        while L[i]!='endfunction' and i<len(L)-1:i+=1
        F[m[1]]=L[a:i]
    i+=1
def hx(s):return re.sub(r'0x([0-9A-Fa-f]{8})',lambda m:"'"+bytes.fromhex(m[1]).decode('latin1')+"'",s)
drop=re.compile(r'^(set \w+=null|local \w+ \w+$|return false|call (RemoveLocation|DestroyGroup|DestroyTimer|DestroyEffect|SetUnitScale|SetUnitVertexColor|UnitApplyTimedLife\b.*BTLF|GroupClear|PlaySound|SetSound|PauseTimer|FlushStored|SaveUnit|GroupEnum))')
def show(n):
    print('>>',n,' ; '.join(hx(x).replace('GetUnitAbilityLevel','ABL').replace('call ','').replace('bj_DEGTORAD','D') for x in F[n][1:] if not drop.match(x))[:1900])
for k in sys.argv[1:]:
    h='0x'+k.encode().hex().upper();print('=====',k);seen=[]
    for n,b in F.items():
        t='\n'.join(b)
        if h in t and ('GetSpellAbilityId' in t):
            seen.append(n);seen+=[r for r in re.findall(r'function (\w+)',''.join('\n'+x for x in b[1:])) if r in F]
    for n in dict.fromkeys(seen):show(n)
