"""Pack the hero voices of Warcraft III into public/voice-*.mp3, public/cry-*.mp3 and lib/voices.js.

usage, from the working folder of gen.py: python3 voices.py <unpacked war3 files> [write]
Which voice a hero has is the unitSound of the unit in its map (Units\\UnitUI.slk).
Every voice is one file; lib/voices.js says where in it each line starts."""
import sys,os,json,subprocess,array,collections
from concurrent.futures import ThreadPoolExecutor
from slk import slk
W=sys.argv[1].rstrip('/')+'/';G=os.path.abspath(os.path.dirname(__file__)+'/../..')+'/';RATE=22050
heroes=lambda f:json.loads('['+open(G+'lib/'+f).read().split('[\n',1)[1].rsplit('\n]',1)[0].rstrip(',')+']')
rows={k.lower():v for k,v in slk(W+'patch-1.26a/UI/SoundInfo/UnitAckSounds.slk').items()}
files={}
for root in('base-game','frozen-throne','frozen-throne-chinese'):
    for p,_,fs in os.walk(W+root):
        for f in fs:
            if f.lower().endswith(('.wav','.mp3')):files[(p[len(W+root)+1:]+'/'+f).lower()]=p+'/'+f
# Campaign characters without a cry of their own borrow one from their kind.
KIN=dict(Grom='HeroBladeMaster',Kael='BloodElfSorceror',Arthas='HeroPaladin',Shandris='Assassin',Cairne='HeroTaurenChieftain',ChaosWarlord='ChaosGrunt',EvilIllidan='HeroDemonHunter',Illidan='HeroDemonHunter',Varimathras='HeroDreadLord',Tichondrius='HeroDreadLord',Uther='HeroPaladin',BloodElfWorker='Priest',BloodElfEngineer='Priest',SpiritWalker='Tauren',Runner='Assassin',Maiev='HeroWarden',HeroPitLord='HeroDreadLord',PitLord='HeroDreadLord',BloodElfDragonHawk='SpellBreaker',KelThuzadNecro='Acolyte',KelThuzadLich='HeroLich',Muradin='HeroMountainKing',Captain='Knight',DrekThar='Shaman',Naisha='Assassin',Thrall='Shaman',Furion='HeroKeeperoftheGrove',Garithos='Knight',Rokhan='HeroShadowHunter')
def folder(s):return rows[(s+'What').lower()]['DirectoryBase'].replace('\\','/').lower()
def lines(s,kind):
    r=rows.get((s+kind).lower());d=r and r['DirectoryBase'].replace('\\','/').lower()
    return [files[(d+f).lower()] for f in r.get('FileNames','').split(',') if f and (d+f).lower() in files] if r else []
def cry(s):
    own=sorted(k for k in files if k.startswith(folder(s)) and 'death' in k and 'alternate' not in k)
    return files[own[0]] if own else cry(KIN[s])
def pcm(f):
    a=array.array('h',subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(RATE),'-f','s16le','-'],capture_output=True,check=True).stdout)
    quiet=260;i,j=0,len(a)
    while i<j and abs(a[i])<quiet:i+=1
    while j>i and abs(a[j-1])<quiet:j-=1
    a=a[max(0,i-200):j+400];top=max(map(abs,a),default=1);k=min(4,26000/top)
    return array.array('h',(int(x*k) for x in a))
def mp3(a,out,kbps):subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(RATE),'-ac','1','-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a',f'{kbps}k',out],input=a.tobytes(),check=True)
WANT=(('what','What',4),('yes','Yes',4),('attack','YesAttack',3),('cry','Warcry',1),('ready','Ready',1))
def build(s):
    a=array.array('h');q={};gap=array.array('h',[0]*(RATE//8))
    for key,kind,n in WANT:
        for f in lines(s,kind)[:n]:
            x=pcm(f);a+=gap;q.setdefault(key,[]).append([round(len(a)/RATE,2),round(len(x)/RATE,2)]);a+=x
    a+=gap
    if WRITE:mp3(a,f'{G}public/voice-{s}.mp3',32);mp3(pcm(cry(s)),f'{G}public/cry-{s}.mp3',32)
    return s,q,len(a)/RATE
WRITE='write' in sys.argv;voice={}
for d,f in(('map121','map121.js'),('map17','map170.js')):
    u=slk(d+'/files/Units_UnitUI.slk')
    for h in heroes(f):voice[h['name']]=(u.get(h['id']) or u[h['id'].lstrip('p')])['unitSound']
with ThreadPoolExecutor(8) as p:done=list(p.map(build,sorted(set(voice.values()))))
print(len(voice),'heroes',len(done),'voices',round(sum(x[2] for x in done)),'seconds; lacking',{s:[k for k,_,_ in WANT if k not in q] for s,q,_ in done if len(q)<5})
if WRITE:
    dump=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
    open(G+'lib/voices.js','w').write('// Written by scripts/map170/voices.py: the voice each hero has in its map, and\n// where every line starts in public/voice-*.mp3 as [seconds, length].\nexport const speaks='+dump(voice)+'\nexport const scripts={\n'+',\n'.join(' '+dump(s)+':'+dump(q) for s,q,_ in done)+'\n}\n')
