"""Map archive first, then the extracted Warcraft III files (newest patch first), the order the game itself uses."""
import os,mpq
ROOT=os.environ.get('WAR3_FILES',os.path.expanduser('~/rea-output/war3-all'))
LAYERS=['patch-1.26a','frozen-throne-chinese','frozen-throne-english','frozen-throne','base-game']
class Files:
    def __init__(s,path='map17/map.bin'):
        s.map=mpq.MPQ(path);s.index={}
        for d in LAYERS:
            for a,_,f in os.walk(os.path.join(ROOT,d)):
                for x in f:
                    p=os.path.join(a,x);s.index.setdefault(os.path.relpath(p,os.path.join(ROOT,d)).replace('/','\\').lower(),p)
    def read(s,n):
        b=s.map.read(n)
        if b:return b
        p=s.index.get(n.replace('/','\\').lower())
        return open(p,'rb').read() if p else b
