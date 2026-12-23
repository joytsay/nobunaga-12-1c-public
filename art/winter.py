"""Build the river valley battlefield asset kit. Run from repo root with
blender -b --factory-startup --python-exit-code 1 -P art/winter.py
Set NOBU_MOBILE=1 to generate the mobile GLB with identical joint names.
Each moving part is joined into a single vertex-coloured mesh with its own pivot.
Blender +Y is forward. glTF converts this to -Z.
"""
import bpy, os, random
from math import *
from mathutils import Vector, Matrix
mobile=os.getenv("NOBU_MOBILE")=="1"
random.seed(45)
rand=random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
D=bpy.data
root=bpy.context.scene.collection
gold='e5ac50'; light='ffe295'; shade='8a4a21'; iron='23314c'; steel='526482'; dark='14192c'; coal='0b1220'
red='ae2435'; fire='fa5035'; skin='d59a70'; brown='572c22'; brass='d78d36'; snow='effaff'; ice='b8dbf1'; wood='48291f'; vermilion='a82b18'
# Distinct swatches that are remapped by the runtime to clan / armour colours.
team='ff00fe'; accent='00fffd'
def rgb(s):
    return tuple((int(s[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def empty(name,pos=(0,0,0),parent=None):
    e=D.objects.new(name,None);root.objects.link(e);e.parent=parent;e.location=pos
    return e
class Part:
    def __init__(self,name,parent=None,pos=(0,0,0)):
        self.name=name;self.parent=parent;self.pos=pos;self.points=[];self.faces=[];self.colors=[]
    def poly(self,v,c):
        i=len(self.points)
        self.points.extend(v);self.faces.append(list(range(i,i+len(v))));self.colors.extend([rgb(c)]*len(v))
    def loft(self,rows,c,closed=True,cap=True):
        for i,(a,b) in enumerate(zip(rows,rows[1:])):
            for j in range(len(a) if closed else len(a)-1):
                k=(j+1)%len(a)
                self.poly([a[j],a[k],b[k],b[j]],c[i] if type(c)==list else c)
        if cap:
            self.poly(rows[0][::-1],c[0] if type(c)==list else c)
            self.poly(rows[-1],c[-1] if type(c)==list else c)
    def rings(self,p,rings,c,n=10):
        if mobile:n=min(n,6 if self.name.startswith('Unit') else 8)
        x,y,z=p
        self.loft([[(x+rx*cos(j*tau/n),y+ry*sin(j*tau/n),z+dz) for j in range(n)] for dz,rx,ry in rings],c)
    def ball(self,p,size,c,n=9,l=6):
        if mobile:n,l=min(n,5),min(l,3)
        x,y,z=size
        self.rings(p,[(sin(t)*z,x*cos(t),y*cos(t)) for t in [pi*(i/l-.5)*.96 for i in range(l+1)]],c,n)
    def box(self,p,d,c,angle=0,tilt=0,roll=0):
        m=Matrix.Rotation(angle,3,'Z')@Matrix.Rotation(tilt,3,'X')@Matrix.Rotation(roll,3,'Y')
        self.loft([[tuple(m @ Vector((x*d[0]/2,y*d[1]/2,z*d[2]/2))+Vector(p)) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]] for z in (-1,1)],c)
    def rod(self,p,q,r,c,b=None,n=7):
        if mobile:n=min(n,4)
        delta=Vector(q)-Vector(p)
        v=delta.orthogonal().normalized();w=delta.normalized().cross(v)
        self.loft([[tuple(Vector(center)+radius*(v*cos(j*tau/n)+w*sin(j*tau/n))) for j in range(n)] for center,radius in [(p,r),(q,b if b is not None else r)]],c)
    def done(self):
        mesh=D.meshes.new(self.name);mesh.from_pydata(self.points,[],self.faces);mesh.update()
        attr=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        attr.data.foreach_set("color",[v for rgba in self.colors for v in rgba]);mesh.color_attributes.active_color=attr
        ob=D.objects.new(self.name,mesh);root.objects.link(ob);ob.parent=self.parent;ob.location=self.pos
        return ob

def seal(b,x,y,z,size,c=gold):
    for j in range(5):
        a=tau*j/5
        b.ball((x+size*.56*sin(a),y,z+size*.56*cos(a)),(size*.39,.012,size*.39),c,6,3)
    b.ball((x,y-.015,z),(size*.31,.012,size*.31),shade,6,3)

def warrior(num):
    foot=num==7; lord=num==6; heavy=num in (0,4); hood=num in (3,5)
    tag='Unit'+str(num)
    rig=empty(tag)
    tint=[iron,'28415d','473578','301f40','232e40','eee2c1','17171f','1d242a'][num]
    main=red if lord else team
    b=Part(tag+'_chest',rig,(0,0,1.04))
    b.rings((0,0,0),[(-.14,.19,.15),(.04,.196,.14),(.36,.28,.172),(.48,.265,.142),(.54,.145,.124)],[coal,tint,steel,dark],12)
    for j in range(0,5,2 if mobile else 1):
        z=j*.071+.07;r=.217+.016*j
        b.rings((0,0,z),[(0,r,.17),(.016,r,.17),(.066,r-.009,.16),(.078,r-.01,.15)],[brass if not j%2 else steel,tint,coal],10)
    b.rings((0,0,0),[(-.065,.241,.177),(.014,.229,.167),(.036,.228,.165)],[dark,gold])
    b.box((0,.177,.002),(.12,.031,.094),gold)
    b.box((0,.196,.002),(.075,.012,.066),dark)
    b.rod((0,0,.44),(0,0,.655),.11,skin)
    for s in (-1,1):
        b.rod((s*.024,.175,.13),(s*.21,.115,.49),.021,gold if not foot else iron)
        if not foot and not mobile:
            for i in range(4):
                b.ball((s*(.111+.022*i),.155,.14+.07*i),(.012,.013,.013),light,5,3)
        for i in range(3):
            z=-.225+i*.09;x=(.184-.02*i)*s
            b.box((x,0,z),(.228,.356,.106),tint,roll=-s*.31)
            b.box((x,0,z-.041),(.232,.361,.024),brass if not i else steel,roll=-s*.31)
    b.rings((0,0,.43),[(0,.24,.16),(.064,.31,.195),(.124,.195,.151)],[main,main])
    if not foot:
        for s in (-1,1):
            b.box((s*.236,-.029,.563),(.053,.292,.176),main,tilt=-.38,roll=s*.4)
            b.box((s*.27,-.003,.639),(.054,.298,.02),gold,tilt=-.38,roll=s*.4)
    if lord:
        for off in [0,.095]:
            b.rod((.275,.1,-.01-off),(.53,-.94,-.34-off),.044,coal,.034)
            b.rod((.275,.1,-.01-off),(.244,.334,.04-off),.032,red)
            b.rod((.275,.103,-.01-off),(.262,.133,-.004-off),.093,brass)
    body=b.done()
    if not foot and num!=3:
        b=Part(tag+'_cloak',body,(0,-.163,.497))
        # The cloth simulator binds its own UV grid to this shoulder pivot.
        b.poly([(-.32,-.04,0),(-.57,-.46,-1.19),(.57,-.46,-1.19),(.32,-.04,0)],main)
        b.done()
    if foot:
        b=Part(tag+'_standard',body)
        b.rod((.14,-.15,-.26),(.14,-.22,1.34),.019,wood)
        b.box((.013,-.225,1.04),(.399,.03,.75),team)
        for z in (.84,1.25):b.box((.013,-.226,z),(.384,.04,.014),snow)
        b.done()
    # Head, neck guard and hair
    b=Part(tag+'_head',body,(0,0,.545))
    b.rings((0,.022,0),[(.006,.083,.09),(.071,.145,.132),(.198,.163,.157),(.297,.142,.149),(.36,.081,.09)],skin,12)
    b.ball((0,-.04,.23),(.183,.167,.185),coal,12)
    for s in (-1,1):
        b.ball((s*.153,.013,.133),(.028,.038,.055),skin,7,4)
        b.box((s*.063,.164,.168),(.083,.019,.021),snow,angle=-s*.38,roll=-s*.14)
        b.box((s*.051,.18,.169),(.021,.014,.023),coal)
        b.box((s*.067,.167,.198),(.111,.023,.024),coal,angle=-s*.38,roll=-s*.22)
        b.rod((s*.143,.053,.301),(s*.148,.055,.09),.031,coal,.008)
        if lord:b.rod((0,.167,.09),(.096*s,.139,.084),.015,coal,.008)
    b.rod((0,.163,.175),(0,.194,.116),.012,skin,.023)
    b.box((0,.151,.067),(.076,.019,.009),brown)
    if lord:b.rod((0,.125,.048),(0,.136,-.041),.048,coal,.005)
    if foot:
        b.rings((0,0,.2),[(0,.303,.297),(.035,.31,.31),(.203,.065,.066)],[brass,dark])
    elif hood:
        b.ball((0,-.051,.192),(.219,.209,.239),tint)
        b.rings((0,.015,.008),[(0,.17,.14),(.11,.2,.18),(.134,.19,.18)],[tint,team])
        b.rings((0,0,.23),[(0,.205,.2),(.058,.207,.202)],main)
        b.box((0,.203,.264),(.073,.023,.073),gold,roll=pi/4)
    elif num in (0,1,4):
        b.rings((0,0,.212),[(-.12,.24,.186),(-.092,.236,.182),(.03,.212,.216),(.06,.216,.213),(.177,.151,.158),(.233,.046,.055)],[brass,iron,gold,tint,steel],12)
        b.box((0,.187,.035),(.209,.028,.187),dark)
        b.box((0,.203,.122),(.139,.017,.077),main)
        for s in (-1,1):
            for j in range(3):
                b.box((s*(.229-j*.013),-.028,.06+.057*j),(.051,.324,.051),tint if j%2==0 else steel)
            a=(s*.054,.215,.274);c=(s*.26,.2,.387);d=(s*.34,.187,.58)
            if num==1:c=(s*.24,.208,.33);d=(s*.385,.17,.463)
            b.rod(a,c,.053,gold,.038);b.rod(c,d,.038,light,.004)
            if num==4:b.rod(c,(s*.47,.159,.47),.03,gold,.002)
        b.box((0,.23,.295),(.123,.05,.123),gold,roll=pi/4)
    else:
        b.rings((0,-.028,.296),[(0,.168,.17),(.08,.12,.124),(.146,.052,.061)],coal)
        if lord:
            b.rod((0,-.049,.365),(0,-.085,.493),.055,gold)
            for j in range(8 if mobile else 32):
                a=j*2.4
                d=rand(.061,.153)*sin(a)
                c=random.choice(['1a161d','151320','423436','291f24','241b1e'])
                p=(d*.2,-.069,.449);q=(d*.91,-.166+cos(a)*.036,.565+.042*cos(a))
                r=(d*1.2,-.26+cos(a)*.04,.606+cos(a)*.082)
                b.rod(p,q,.021,c,.035,n=5);b.rod(q,r,.035,c,.023,n=5)
                b.rod(r,(d*1.4,-.38-rand(.01,.13),.544+cos(a)*.159+rand(-.038,.03)),.023,c,.002,n=5)
                t=j*tau/(8 if mobile else 32)
                b.rod((.166*cos(t),-.03+.138*sin(t),.17+.084*sin(t)),(.175*cos(t),-.05+.168*sin(t),.291),.018,c,.024,n=5)
                b.rod((.175*cos(t),-.05+.168*sin(t),.291),(.064*cos(t),-.065+.06*sin(t),.412),.024,c,.013,n=5)
        else:
            b.rings((0,0,.278),[(0,.198,.185),(.032,.198,.185),(.249,.1,.11),(.263,.105,.117)],[gold,coal,gold])
            b.box((0,.165,.364),(.091,.037,.091),brass,roll=pi/4)
    b.done()
    for sign,s in [('L',1),('R',-1)]:
        # Leg pivot at the hip and knee.
        b=Part(tag+'_hip'+sign,rig,(s*.14,0,.992))
        b.rod((0,0,0),(s*.029,.037,-.457),.137,dark,.096)
        b.box((s*.006,.073,-.231),(.193,.099,.328),tint,tilt=-.11)
        for z in (-.119,-.201,-.283):b.box((s*.006,.132,z),(.195,.019,.028),steel)
        leg=b.done()
        b=Part(tag+'_knee'+sign,leg,(s*.029,.037,-.456))
        b.rod((0,0,.035),(0,-.046,-.404),.106,coal,.072)
        b.box((0,.052,-.207),(.139,.078,.341),steel,tilt=-.11)
        for i in (0,1,2):b.rod((0,-.01-i*.018,-.083-.127*i),(0,-.013-i*.018,-.116-.127*i),.111-i*.009,brass)
        b.box((0,.028,-.458),(.188,.322,.145),dark)
        b.box((0,.034,-.502),(.202,.349,.061),coal)
        b.box((0,.14,-.426),(.18,.106,.063),tint)
        b.done()
        b=Part(tag+'_arm'+sign,body,(s*.295,0,.415))
        b.rod((0,0,0),(s*.061,.044,-.356),.101,dark,.082)
        b.ball((s*.028,0,0),(.147,.153,.14),tint)
        for j in range(1 if foot else 5):
            rows=[]
            for dz,dr in [(0,.01),(.014,.01),(.068,0)]:
                row=[]
                for k in range(0,11,2 if mobile else 1):
                    t=(k/10-.5)*3.79
                    row.append((s*(.026+j*.011+(.151+dr+.006*j+(.046 if heavy else 0))*cos(t)),(.182+dr)*sin(t),.105-.059*j+dz-.041*sin(t)**2))
                rows.append(row)
            b.loft(rows,[gold if j in (0,4) else steel,tint if j%2 else iron],False,False)
            if not foot and not mobile:
                for k in [1,3,7,9]:
                    x,y,h=rows[0][k]
                    b.rod((x+s*.005,y*1.031,h+.01),(x-s*.004,y*1.03,h+.063),.009,red if lord else brass,n=5)
                    b.ball((x+s*.006,y*1.044,h+.02),(.011,.011,.011),light,4,2)
        b.ball((s*.061,0,.093),(.117,.14,.082),steel,10,4)
        b.rod((s*.102,-.147,.089),(s*.102,.147,.089),.014,brass)
        arm=b.done()
        b=Part(tag+'_elbow'+sign,arm,(s*.061,.044,-.356))
        b.rod((0,0,.03),(0,.052,-.318),.095,steel,.07)
        for i in range(3):
            b.rod((0,.013*i,-.013-i*.082),(0,.014*i,-.049-i*.082),.102-i*.006,brass if i==2 else iron)
        b.ball((0,.068,-.365),(.092,.093,.111),coal,8,4)
        if sign=='R':
            if lord:
                b.rod((0,-.18,-.364),(0,.265,-.364),.044,coal)
                b.rod((0,.215,-.364),(0,.269,-.364),.123,brass)
                b.rod((0,.267,-.364),(0,1.65,-.29),.07,'322637',.047,4)
                b.rod((0,1.65,-.29),(0,1.88,-.21),.046,'d02920',.003,4)
                b.rod((0,.267,-.43),(0,1.65,-.337),.021,'fb3728',.013,4)
            elif num in (2,5):
                b.rod((0,.074,-1.05),(0,.076,.785),.032,wood)
                for z in (.61,.73,-.85):b.rod((0,.076,z),(0,.076,z+.071),.049,gold)
                b.ball((0,.074,.908),(.108,.109,.165),'6cfbff' if num==2 else 'ffc753',6,4)
                for k in (-1,1):
                    b.rod((0,.076,.725),(k*.14,.076,.875),.026,brass)
                    b.rod((k*.14,.076,.875),(0,.076,1.07),.026,gold)
            elif num==1:
                for k in (-1,1):
                    b.rod((0,.08,-.36),(0,.16,-.36+k*.495),.035,gold)
                    b.rod((0,.16,-.36+k*.495),(0,.01,-.36+k*.665),.03,wood)
                b.rod((0,.01,.305),(0,.01,-1.025),.007,snow)
            else:
                b.rod((0,-.137,-.364),(0,.245,-.364),.033,coal)
                b.rod((0,.214,-.364),(0,.248,-.364),.105,gold)
                b.rod((0,.252,-.364),(0,1.21,-.27),.056,ice,.025,4)
                b.rod((0,1.21,-.27),(0,1.34,-.235),.026,snow,.001,4)
        b.done()

for number in (6,7):warrior(number)

# Hipped roof with raised eaves and curved snow caps.
def roof(b,z,w):
    def p(side,t,f):
        x=t*(1-.68*f)*w;y=(1-.85*f)*w;h=z+w*(.12*t*t*(1-f)+.41*f*f+.055*f)
        return [(x,-y,h),(y,x,h),(-x,y,h),(-y,-x,h)][side]
    for s in range(4):
        for i in range(8):
            a=i/4-1;u=p(s,a,0);v=p(s,a+.25,0)
            for j in range(3):
                f=j/3;g=(j+1)/3
                b.poly([p(s,a,f),p(s,a+.25,f),p(s,a+.25,g),p(s,a,g)],['222c33','323e48','536275'][j])
                if not mobile or i%4==0:b.rod(p(s,a,f),p(s,a,g),.015*w,'6a737a' if i else gold,n=4)
            b.rod(u,v,w*.046,iron,n=5)
            b.rod((u[0],u[1],u[2]-.085),(v[0],v[1],v[2]-.085),.042,brass,n=5)
            b.rod((u[0],u[1],u[2]-.02),(u[0]*.69,u[1]*.69,u[2]-.177),w*.037,wood,n=5)
        u=p(s,-1,0);b.rod(u,(u[0]*1.04,u[1]*1.04,u[2]+.335),.066,gold,.017)
        b.rod(p(s,-1,0),p(s,-1,1),.03*w,gold)
    b.box((0,0,z+w*.465),(.69*w,.34*w,.14),iron)
    b.box((0,0,z+w*.49),(.73*w,.37*w,.12),steel)

def castle(name,stories,width):
    b=Part(name);w=width
    for i in range(4):
        d=w*(1.24-i*.087)
        b.box((0,0,i*.34+.17),(d*2,d*2,.345),['323a52','3b4861','53617a','63748a'][i])
        for k in range(4):
            for j in range(6):
                if mobile:continue
                x=d*((j+.5)/3-1)
                b.box([(x,d,i*.34+.165),(-x,-d,i*.34+.165),(d,x,i*.34+.165),(-d,-x,i*.34+.165)][k],
                      (d/3-.05,.08,.29) if k<2 else (.08,d/3-.05,.29),random.choice(['50607b','687893','465169']))
    z=1.36
    for story in range(stories):
        h=1.63 if stories>2 else 1.84
        b.box((0,0,z+h/2),(w*1.76,w*1.76,h),'ebe2cc')
        for x in (-1,1):
            for y in (-1,1):b.box((x*w*.863,y*w*.863,z+h/2),(.162,.162,h+.1),wood)
        for dy in (0,.27,h-.09):b.box((0,0,z+dy),(w*1.93,w*1.93,.163),vermilion if story==0 else brown)
        for side in range(4):
            def wall(x,h1,size,col):
                t=side*pi/2
                b.box((cos(t)*x-sin(t)*w*.89,sin(t)*x+cos(t)*w*.89,z+h1),size,col,t)
            for j in [-.55,0,.55]:
                wall(j*w,.98,(.402,.13,.73),dark)
                wall(j*w,.98,(.337,.15,.542),'ffb64e')
                wall(j*w,.98,(.043,.18,.58),wood)
                for v in (.835,1.015,1.195):wall(j*w,v,(.361,.17,.021),wood)
            for k in (-.73,-.32,.32,.73):wall(k*w,.897,(.046,.112,1.17),wood)
            wall(0,.584,(w*1.92,.188,.093),wood)
            wall(0,1.4,(w*1.93,.166,.094),wood)
            if not story:
                wall(0,.801,(1,.245,1.63),team)
                wall(0,.802,(.95,.267,.075),gold)
                wall(0,.988,(.14,.27,.14),light)
        roof(b,z+h,1.29*w)
        z+=h+.32*w;w*=.8
    b.rod((0,0,z+.12),(0,0,z+1.5),.05,gold)
    b.box((.566,0,z+1.09),(1.15,.05,.698),team)
    b.box((.502,0,z+1.09),(.276,.085,.276),gold,roll=pi/4)
    b.done()
castle('Citadel',4,2.48)
def watch():
    b=Part('Watch')
    for i in range(4):
        def p(x,y,z):
            a=i*pi/2
            return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z)
        b.rod(p(1.09,1.09,-.22),p(.84,.84,4.84),.197,'67432c',.139,8)
        for j in range(3):
            h=j*1.13
            b.rod(p(-1,1,h),p(1,1,h+1.1),.08,'875c38')
            b.rod(p(1,1,h),p(-1,1,h+1.1),.058,wood)
            b.rod(p(-1.2,1,h+.11),p(1.2,1,h+.11),.117,wood)
        for h in [3.38,3.55,4.16,4.25]:
            b.rod(p(-1.35,1.19,h),p(1.35,1.19,h),.105,'755233',n=6)
        for x in range(-4,5):
            if mobile:continue
            b.rod(p(.26*x,1.2,3.42),p(.26*x,1.2,4.06),.127,'745039' if x%2 else '583526')
        b.box(p(0,1.27,3.85),(.503,.077,.77),team,angle=i*pi/2)
    b.box((0,0,3.38),(2.56,2.56,.202),wood)
    # Split-log awning. Bake the roof into two panels on small displays.
    if mobile:
        for side in [-1,1]:
            b.box((0,.86*side,5.115),(3.37,2.08,.18),'745135',tilt=-side*.535)
    for j in range(-7,8):
        if mobile:continue
        x=j*.224
        for s in [-1,1]:
            b.rod((x,0,5.63),(x,1.73*s,4.6),.132,'745135' if j%2 else '5e3d28',.126,n=8)
            b.rod((x,1.72*s,4.61),(x,1.755*s,4.582),.106,'9a7040',n=8)
    b.rod((-1.81,0,5.71),(1.81,0,5.71),.165,wood)
    b.rod((0,0,5.08),(0,0,6.5),.047,brass)
    b.box((.441,0,6.02),(.9,.055,.57),team)
    b.done()
watch()

# Overlapping leaf clusters, branches, and a tapered trunk.
def tree(name,wide):
    b=Part(name)
    b.rod((0,0,-.9),(0,0,4.99),.233,'493224',.052)
    for j in range(0 if mobile else 8):
        a=j*2.4
        b.rod((0,0,.51),(.62*cos(a),.62*sin(a),-.064),.117,'483223',.042,5)
    for j in range(32):
        if mobile and j%5 not in (0,2):continue
        a=j*2.4;z=1.47+j*.126
        r=wide*rand(.78,1.13)*(1.97-j*.038)
        x,y=r*.66*cos(a),r*.66*sin(a)
        if j%3==0 and not mobile:b.rod((0,0,z-.95),(x,y,z),.092,wood,.017,5)
        width=rand(.76,1.04)*r if mobile else rand(.54,.92)*r
        color=random.choice(['356f29','47842f','1a6739','2e7445','518535','328044']) if wide>1 else random.choice(['13523a','196544','2e784a','20613e','278246'])
        sides=6 if mobile else 10
        ring=[(x+cos(i*tau/sides)*width*rand(.75,1.18),y+sin(i*tau/sides)*width*rand(.71,1.08),z+rand(-.28,.15)) for i in range(sides)]
        for i,p in enumerate(ring):
            q=ring[(i+1)%sides]
            b.poly([(x,y,z-(.69 if mobile else .52)),q,p],'103e2b')
            b.poly([p,q,(x,y,z+.73)],color)
            if i%2==0 and not mobile:
                b.poly([q,(x,y,z+.823),(p[0]+rand(-.24,.24),p[1]+rand(-.18,.18),p[2]+.218)],random.choice([color,'669937','1b8440']))
    b.done()
tree('Spruce',.9);tree('Fir',.76)
b=Part('Spring')
b.rings((0,0,0),[(.08,1.16,1.16),(.51,1.03,1.03),(.55,.87,.87),(.48,.03,.03)],['394253','b3c9dc','198df8'],18)
for j in range(11):
    t=j*2*pi/11;r=.23+.115*cos(t*3)
    b.ball((1.08*cos(t),1.08*sin(t),.39),(.36,.36,.48+r*.3),'666469' if j%2 else '46505e',6,4)
    if j%3==0:
        b.rod((1.08*cos(t),1.08*sin(t),0),(1.08*cos(t),1.08*sin(t),1.35),.21,'545564',.14)
        b.ball((1.08*cos(t),1.08*sin(t),1.42),(.125,.125,.28),'2caaff',5,3)
b.done()
def lantern(b,x,y,z):
    b.rod((x,y,z),(x,y,z+.62),.026,coal)
    b.rings((x,y,z),[(-.284,.111,.111),(-.206,.177,.177),(0,.204,.204),(.206,.177,.177),(.288,.111,.111)],['96251a','fc5823','ff863f','b12919'],12)
    for dz in [-.302,.262]:b.rod((x,y,z+dz),(x,y,z+dz+.05),.133,coal,n=10)
    for j in range(7):b.rod((x,y,z+.06*(j-3)),(x,y,z+.06*(j-3)+.012),.207-.008*abs(j-3),'8c2d1b',n=8)
    b.rod((x,y,z-.51),(x,y,z-.313),.044,brass,.022)
b=Part('Gate')
for s in (-1,1):
    x=s*2.78
    b.rod((x,0,-.4),(x*.938,0,4.8),.197,vermilion,.157,10)
    b.rod((x,0,-.28),(x,0,.67),.243,dark)
    for z in (.67,3.77,4.44):b.rod((x*(1-z*.012),0,z),(x*(1-z*.012),0,z+.092),.23,brass)
    b.box((x*.95,0,4.59),(.67,.7,.265),vermilion)
for side in [-1,1]:
    lantern(b,side*1.995,0,3.27)
    for k in range(18):
        x=k*.146
        def rope(x):return (side*x,-.17,3.234+x*x*.068)
        b.rod(rope(x),rope(x+.146),.034,'be9b61')
        if k%4==1:
            x,y,z=rope(x)
            for j in range(4):b.box((x-.024*(j%2),y,z-.064-.052*j),(.082,.014,.097),snow,roll=.51 if j%2 else -.51)
b.box((0,0,3.9),(7.08,.261,.275),vermilion)
b.box((0,0,4.62),(7.96,.452,.326),vermilion)
for i in range(12):
    x=-4.4+i*.8
    for z,c in [(4.82,dark),(4.99,steel)]:b.box((x,0,z+.012*x*x),(.84,.777,.17),c,roll=-.024*x)
b.box((0,0,4.265),(.68,.336,.94),gold);b.box((0,0,4.265),(.571,.395,.821),coal)
b.box((0,0,4.262),(.303,.431,.303),gold,roll=pi/4)
b.done()
b=Part('Lamp')
b.rod((0,0,-.25),(0,0,1.15),.157,iron,.107)
b.box((0,0,.109),(.45,.45,.248),steel)
b.box((0,0,1.06),(.614,.614,.149),iron)
b.box((0,0,1.316),(.351,.351,.426),'ffb238')
for x in [-1,1]:
    for y in [-1,1]:b.box((x*.186,y*.186,1.317),(.05,.05,.43),iron)
b.rod((0,0,1.537),(0,0,1.815),.574,iron,.084,4)
b.rod((0,0,1.61),(0,0,1.896),.557,steel,.084,4)
b.ball((0,0,1.913),(.087,.087,.104),gold,7,4)
b.done()
b=Part('Standard')
b.rod((0,0,-.28),(0,0,3.45),.057,wood)
b.rod((0,0,3.35),(0,0,3.69),.093,gold,.004)
b.box((.44,0,3.245),(1.21,.074,.068),wood)
b.box((.495,0,2.183),(.863,.047,2.091),team)
for z in (1.32,1.416,3.066):b.box((.495,0,z),(.89,.061,.052),gold)
b.box((.495,0,2.52),(.416,.067,.416),snow,roll=pi/4)
b.box((.495,0,2.52),(.235,.078,.235),team,roll=pi/4)
b.done()
b=Part('Boulder')
b.ball((0,0,.15),(.98,.77,.765),'48463e',7,4)
b.ball((0,0,.463),(.904,.742,.548),'707053',7,4)
b.done()
b=Part('Grass')
for i in range(12):
    x,y=rand(-.26,.26),rand(-.22,.22)
    b.poly([(x-.029,y,0),(x+.029,y,0),(x*1.6+.06,y*1.4,rand(.14,.451))],random.choice(['426822','859e38','4d8929','b2b946']))
b.done()
b=Part('Lodge')
b.box((0,0,.21),(4.63,4.24,1.4),iron)
b.box((0,0,1.5),(4.46,3.96,1.8),'d0ad72')
for j in range(4):
    a=j*pi/2
    w=2.24 if j%2 else 1.998
    def wall2(x,z,d,col):b.box((x*cos(a)-w*sin(a),w*cos(a)+x*sin(a),z),d,col,a)
    for x in [-1.94,-.93,0,.93,1.94]:wall2(x,1.61,(.161,.17,2.16),wood)
    for z in [.73,.97,2.1,2.35,2.49]:wall2(0,z,(4.34,.163,.122),wood)
    for x in [-1.41,1.41,0]:
        wall2(x,1.572,(.746,.132,.91),'faa348')
        for d in [-.32,-.17,0,.17,.32]:wall2(x+d,1.572,(.038,.169,.95),wood)
        for z in [1.338,1.664,1.866]:wall2(x,z,(.745,.169,.042),wood)
roof(b,2.66,2.79)
for s in [-1,1]:lantern(b,s*1.93,-2.38,2.11)
b.done()
b=Part('Bridge')
for s in (-1,1):
    for j in range(9):
        x=(j-4)*1.11;y=2.413*s
        def arch(x):return .35+.23*max(0,1-abs(x)/3)
        z=arch(x)
        b.box((x,y,z-.38),(.166,.181,2.26),wood)
        b.box((x,y,z+.68),(.22,.226,.11),gold)
        b.ball((x,y,z+.816),(.097,.097,.129),brass)
        if j:
            for h,r,c in [(.49,.093,vermilion),(.56,.04,brass),(.083,.05,vermilion)]:
                b.rod((x-1.11,y,arch(x-1.11)+h),(x,y,z+h),r,c,n=6)
        if j in (1,7):
            b.rod((x,y,z),(x,y,z+1.63),.079,wood)
            b.rod((x-.44,y,z+1.56),(x+.444,y,z+1.56),.068,vermilion)
            lantern(b,x+.284,y,z+1.066)
b.done()
# Field command tent and stockade on the edge of the middle road.
b=Part('Pavilion')
for sign in (-1,1):
    for i in range(6):
        y=-1.46+i*.49
        def cloth(w,z):return [(sign*w,y,z),(sign*w,y+.49,z)]
        b.loft([cloth(.02,2.91),cloth(.92,2.25),cloth(1.94,1.12),cloth(2.19,.02)],['e7eaff','c1ced9','97b0ba'] if i%2 else ['ccd3f3','b4bde0','7b8687'],False,False)
    b.rod((0,-1.56,2.93),(sign*2.15,-1.56,.08),.053,wood)
    b.rod((0,-1.56,2.83),(sign*2.69,-2.27,.05),.019,shade)
    b.poly([(sign*.54,-1.49,.03),(0,-1.49,2.84),(sign*2.15,-1.49,.03)],team)
    b.rod((sign*2.17,-1.5,0),(sign*2.17,-1.5,1.03),.062,wood)
    b.box((sign*2.17,-1.5,1.03),(.19,.19,.08),brass)
    b.box((sign*1.14,-1.52,.61),(.28,.06,.28),gold,0,0,pi/4)
b.poly([(-2.17,1.46,0),(0,1.46,2.91),(2.17,1.46,0)],'bc9362')
b.rod((0,-1.71,2.96),(0,1.73,2.96),.105,wood)
b.rod((0,.97,0),(0,.97,4.24),.058,wood)
b.ball((0,.97,4.27),(.11,.11,.12),gold)
b.poly([(0,.97,4.14),(1.61,.78,3.91),(1.12,.92,3.63),(1.51,1,3.39),(0,.97,3.42)],team)
b.done()
b=Part('Palisade')
for j in range(13):
    x=(j-6)*.255
    h=1.2+.14*cos(j*2)
    b.rings((x,0,0),[(-.27,.128,.128),(h,.116,.116),(h+.25,.006,.006)],['805034' if j%2 else '6a3b27','cb935a'],7)
for h in (.36,.9):
    b.rod((-1.7,-.136,h),(1.7,-.136,h),.085,wood)
    for x in (-1.25,0,1.25):b.box((x,-.218,h),(.079,.034,.16),brass)
b.done()
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/winter-lite.glb' if mobile else 'public/winter.glb'),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_normals=True,export_animations=False,export_yup=True)
