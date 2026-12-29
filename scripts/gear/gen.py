"""Write lib/goods.js (item texts of 信長之野望資訊站, version 16.3B2) and public/gear.webp (icons from the maps and the game).

usage, from the working folder of scripts/map170/gen.py: python3 gen.py <folder with the saved store and craft pages> <repo>
Only text is taken from the site. Needs WAR3_FILES as scripts/map170/stock.py does."""
import re,html,json,sys,os,collections
P,G=sys.argv[1].rstrip('/')+'/',sys.argv[2].rstrip('/')+'/';sys.path.insert(0,G+'scripts/map170')
import numpy as np
from PIL import Image
from blp import decode
from stock import Files
T=lambda x:re.sub(r'\s+','',html.unescape(re.sub(r'<[^>]+>','',x)))
num=lambda x:float(x.replace(',','')) if re.fullmatch(r'[\d,.]+',x or '') else 0
fix={'攻攻擊':'攻擊','功速':'攻速','魔法免役':'魔法免疫','魔免疫':'魔法免疫','格檔':'格擋','｜':'','法術傷害10%':'法術傷害10%。','智慧+5':'智慧+5'}
goods=collections.OrderedDict()
for p in ['store%d'%i for i in range(1,6)]+['otherstore%d'%i for i in range(1,8) if i!=6]+['craft%d'%i for i in range(1,6)]:
    s=re.sub(r'<!--.*?-->','',open(P+p+'.html',encoding='utf8').read(),flags=re.S)
    for b in re.split(r'<div class="st_info">',s[s.find('id="white"'):])[1:]:
        b=b.split('st_hr')[0].split('id="htc')[0]
        li=re.findall(r'<li class="([^"]*)">(.*?)</li>',b,re.S)
        name=next(T(v) for c,v in li if re.fullmatch(r'p\d?',c.strip()));cols={};k=None
        for c,v in li:
            if 'icon' in c:k=c.split('icon_')[-1].strip()
            elif 'nm' in c:cols[k]=num(T(v))
        body=b.split('</ul>',1)[1];paras=[T(x) for x in re.findall(r'<p>(.*?)</p>|<div class="ps">(.*?)</div>',body,re.S) for x in x]
        text=[x for x in paras if x and x!='--']
        for a,z in fix.items():text=[x.replace(a,z) for x in text]
        name=name.replace('購買','')
        goods.setdefault(name,dict(price=int(cols.get('p',0)),mana=int(cols.get('cm',0)),cd=cols.get('cd',0),text=text))
# Icons: the item of the same name in P17.0C2, then 12.1c, else a base-game button.
clean=lambda x:re.sub(r'\|c\w{8}|\|r|[．.‧·\s]','',x,flags=re.I)
def table(f):
    d={};cur=None
    for l in open(f,encoding='utf8',errors='ignore').read().split('\n'):
        l=l.strip()
        if re.match(r'\[\w{4}\]',l):cur=d.setdefault(l[1:5],{})
        elif cur is not None and '=' in l:a,z=l.split('=',1);cur[a]=z
    return {clean(r['Name']):r['Art'] for r in d.values() if r.get('Name') and r.get('Art')}
maps=[(Files(m+'/map.bin'),table(m+'/files/Units_ItemFunc.txt')) for m in('map17','map121')]
near={'鱗片甲':'磷片甲','爆烈彈':'爆裂彈','鬼丸國鋼銘刀':'鬼丸國綱銘刀','鬼撤妖刀':'鬼徹妖刀','長曾彌虎撤銘刀':'長曾彌虎徹銘刀','葵紋越前康繼禦神刀':'葵紋越前康繼御神刀','三日月宗近銘刀':'三日月宗近銘刀','數珠丸恆次銘刀':'數珠丸恆次太刀','大典太光世銘刀':'大典太光世太刀','童子切安鋼銘刀':'童子切安綱銘刀','妖刀村正':'村正妖刀','菊一文字則太刀':'菊一文字則宗太刀','赤雷捲軸':'赤雷卷軸','紅雪左文字':'紅雪左文字短刀','暗部長靴':'百里長靴','蜘蛛切':'蜘蛛切妖刀'}
B='ReplaceableTextures\\CommandButtons\\BTN'
base={'足輕盾':'HumanArmorUpOne','疾風衣':'Cloak','番頭盾':'HumanArmorUpTwo','療癒圖騰':'HealingWard','軍糧丸':'Cheese','凍牙輪':'FrostArmor','久棄邪物':'OrbOfCorruption','怒雷之書':'OrbOfLightning','鞍切':'OrcMeleeUpThree','破魔寶珠':'EnchantedGemstone','御守':'Amulet','陸奧守吉行銘刀':'DwarvenLongRifle','吉光骨食銘刀':'DaggerOfEscape','天之叢雲':'ArcaniteMelee','御魂':'SoulGem','闇牙黃泉津':'OrbOfDarkness','星杵':'WitchDoctorMaster','鬼切':'SteelMelee','仕手能靴':'BootsOfSpeed','禦魔長踏':'Boots','琉球浪人木屐':'SlippersOfAgility','逝者之笏':'WandSkull','妖化河童殼':'ThoriumArmor','御魔護符':'Talisman','月輪鏡':'MoonStone','八幡鈴':'BoneChimes','薩摩銃':'HumanMissileUpOne','桔梗仙冬月':'FrostMourne','備前兼光':'ThoriumRanged','鬼蜘蛛夜哭':'SpiderBlack','神直毘御劍':'HolyBolt','忍者裝束':'HoodOfCunning','黑漆塗五枚胴':'ArmorGolem','靈都宮燈':'Wisp','孫子兵法山之章':'Scroll','孫子兵法火之章':'SnazzyScroll','孫子兵法風之章':'ScrollOfHaste','孫子兵法林之章':'SnazzyScrollGreen','無上雷暴之書':'LightningShield','孫子兵法殘冊':'BansheeAdept','孫子兵法斷簡':'BansheeMaster','孫子兵法全本':'Manual2','浪人十手':'ClawsOfAttack','吹雪護肩':'HelmutPurple','念珠':'SobiMask','名刀':'B01','南蠻胴':'AS05','足輕具足':'LeatherUpgradeTwo','陣羽織':'Cloak','巨斧':'OrcMeleeUpOne','烤乳豬':'MonsterLure'}
own=['烤乳豬','巨斧','足輕具足','念珠','名刀','南蠻胴','陣羽織']
def icon(name):
    n=clean(name)
    for fs,t in maps:
        for q in(n,near.get(n)):
            if q in t:
                b=fs.read(t[q]) or fs.read(t[q].rsplit('.',1)[0]+'.blp')
                if b:return decode(b)
    if n in base:
        for fs,_ in maps:
            b=fs.read(B+base[n]+'.blp')
            if b:return decode(b)
    print('no icon',name,base.get(n))
names=list(goods)+own;W=12;size=56
sheet=np.zeros((-(-len(names)//W)*size,W*size,3),np.uint8);lack=[]
for i,n in enumerate(names):
    a=icon(n)
    if a is None:lack.append(n);continue
    sheet[i//W*size:i//W*size+size,i%W*size:i%W*size+size]=np.array(Image.fromarray(a[...,:3]).resize((size,size),Image.LANCZOS))
Image.fromarray(sheet).save(G+'public/gear.webp',quality=82,method=6)
with open(G+'lib/goods.js','w') as f:
    f.write('// Item texts, prices, mana and cooldowns of version 16.3B2 from https://war3nobu.wltw.org, written by scripts/gear/gen.py.\n// Text only. The order is that of the icons in public/gear.webp.\nexport const goods=[\n'+'\n'.join(json.dumps(dict(name=n,**r),ensure_ascii=False,separators=(',',':'))+',' for n,r in goods.items())+'\n]\n')
print(len(goods),'goods',os.path.getsize(G+'public/gear.webp'),'bytes; lacking',lack)
