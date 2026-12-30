"""Write public/skills.webp and lib/skillicons.js: the original button of every hero skill.

usage, from the working folder of scripts/map170/gen.py: python3 gen.py <skills.json> <repo>
skills.json lists {h,key,id,name,like,legion} of every skill in lib/heroes.js. Needs WAR3_FILES as
scripts/map170/stock.py does. The button is the one the ability table of P17.0C2 or 12.1c names;
CHOSEN lists the skills of version 16.3B2 that neither map has."""
import sys,json,re,glob,os
SK,G=sys.argv[1],sys.argv[2].rstrip('/')+'/';sys.path.insert(0,G+'scripts/map170')
import numpy as np
from PIL import Image
from blp import decode
from stock import Files,ROOT
B,P='ReplaceableTextures\\CommandButtons\\BTN','ReplaceableTextures\\PassiveButtons\\PASBTN'
# Files of patch 1.26a whose names are lost; their order in the archive is alphabetical.
LOST={B+'Incinerate':115,B+'IncinerateOn':117,B+'LavaSpawn':118,B+'Transmute':126,B+'Volcano':128}
CHOSEN={'qc01W':B+'ShockWave','qb01P':B+'WindWalkOn','qa07P':P+'CleavingAttack','qb02P':B+'StrengthOfTheMoon',
'qh12P':B+'SteelMelee','qh12T':B+'DivineIntervention','qg02E':B+'MirrorImage','qg01P':B+'OrbOfFire',
'qh10W':B+'Banish','qh10P':P+'Evasion','qh05R':B+'HolyBolt','qe04W':B+'TimberWolf','qe04T':B+'SpiritWolf',
'qe03T':B+'BattleRoar','qd11E':B+'Rejuvenation','qd11P':B+'ShadowStrike','qe01W':B+'Curse','qe01P':P+'VampiricAura',
'qd02W':B+'MirrorImage','qe05W':B+'StasisTrap','qe05R':B+'Blink',
# The maps hold these, but not under the skill's own name.
'qd04P':B+'Hero17C','qd01P':P+'HumanArtilleryUpOne','pA0IB':B+'ShamanC','pA114':B+'160A_abi004'}
def table(m):
    d={}
    for f in sorted(glob.glob(m+'/files/*AbilityFunc.txt'))+sorted(glob.glob(m+'/files/*AbilityStrings.txt')):
        cur=None
        for l in open(f,encoding='utf-8-sig',errors='ignore').read().split('\n'):
            l=l.strip()
            if re.match(r'\[\w{4}\]',l):cur=d.setdefault(l[1:5],{})
            elif cur is not None and '=' in l:a,z=l.split('=',1);cur[a.lower()]=z
    return d
clean=lambda x:re.sub(r'\|c\w{8}|\|r|["．.‧·\s・]','',x,flags=re.I)
maps={m:(Files(m+'/map.bin'),table(m)) for m in('map121','map17')}
names={}
for m,(_,t) in maps.items():
    for r in t.values():
        if r.get('name') and r.get('art'):
            a=[x.strip() for x in r['name'].split(' - ')];names.setdefault(clean(a[-1]),[]).append((a[0] if len(a)>1 else '',r['art']))
def button(s):
    if s['id'] in CHOSEN:return CHOSEN[s['id']],'chosen'
    if s['legion']:return maps['map17'][1][s['id'][1:]]['art'],'map'
    c=sum((names.get(clean(n),[]) for n in(s['name'],s['name'].split('・')[0])),[])
    if c:return min(c,key=lambda x:x[0]!=s['h'])[1],'map'
    return maps['map121'][1][s['like']]['art'],'like'
def read(p):
    p=p.split(',')[0].strip();p=re.sub(r'\.(blp|tga)$','',p,flags=re.I)
    if p in LOST:return p,open(ROOT+'/patch-1.26a/unnamed/file%05d.blp'%LOST[p],'rb').read(),'war3'
    if p==P+'ElunesBlessing':return p,open(ROOT+'/patch-1.26a/unnamed/'+ELUNE,'rb').read(),'war3'
    f=maps['map17'][0].index.get(p.lower()+'.blp')
    if f:return p,open(f,'rb').read(),'war3'
    for m in maps:
        b=maps[m][0].map.read(p+'.blp')
        if b:return p,b,'map file'
    raise SystemExit('no file '+p)
ELUNE='file00165.blp'
icons,index,use,count={},{},[],{}
for s in json.load(open(SK)):
    art,how=button(s);p,b,src=read(art);k=p.lower()
    if k not in icons:icons[k]=decode(b)
    index[s['id']]=list(icons).index(k);use.append((s['h'],s['key'],s['name'],p.split('\\')[-1],how,src));count[how,src]=count.get((how,src),0)+1
W,N=20,64;H=-(-len(icons)//W);sheet=np.zeros((H*N,W*N,3),np.uint8)
for i,a in enumerate(icons.values()):
    # Passive buttons fade out at the edge.
    a=a.astype(float);a=(a[...,:3]*a[...,3:]/255).astype(np.uint8)
    sheet[i//W*N:i//W*N+N,i%W*N:i%W*N+N]=np.array(Image.fromarray(a).resize((N,N),Image.LANCZOS))
Image.fromarray(sheet).save(G+'public/skills.webp',quality=86,method=6)
open(G+'lib/skillicons.js','w').write('// Original Warcraft III and map buttons of all hero skills, written by scripts/icons/gen.py.\n// Position in public/skills.webp, counted along the rows.\nexport const iconGrid=[%d,%d]\nexport const skillIcons='%(W,H)+json.dumps(index,separators=(',',':'))+'\n')
json.dump(use,open('out/skillicons.json','w'),ensure_ascii=False)
print(len(use),'skills',len(icons),'icons',os.path.getsize(G+'public/skills.webp'),'bytes',count)
