import sys,json,os;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));import stock,convert,blp
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
R=json.load(open('map17/roster.json'));have=set(open('map17/have.txt').read().split())
_F=[]
def files():
    if not _F:_F.append(stock.Files())
    return _F[0]
def one(n):
    M=files();r=next((x for x in R[n] if x[3]),R[n][0])
    try:
        a,b,i=convert.convert(M,r[2]);open('out/%s.glb'%r[0],'wb').write(a);open('out/%s-blue.png'%r[0],'wb').write(b)
        i.update(name=n,id=r[0],kb=(len(a)+len(b))//1024);return i
    except Exception as e:
        import traceback;return dict(name=n,id=r[0],err=traceback.format_exc()[-400:])
if __name__=='__main__':
    L=[n for n,rows in R.items() if n not in have]
    with ProcessPoolExecutor(6) as p:X=list(p.map(one,L))
    json.dump(X,open('out/info.json','w'),ensure_ascii=False)
    for i in X:print(i.get('err') or '%s %s v%d t%d j%d %dKB h%.2f walk%s/%.2f flags%s skip%s'%(i['name'],i['id'],i['verts'],i['tris'],i['joints'],i['kb'],i['height'],i['walk'],i['walklen'],i['flags'],i['skip']),'' if 'err' in i else [k for k in('Stand','Walk','Attack','Death') if k not in i['clips']],i.get('clips'))
    print(len(X),sum(i.get('kb',0) for i in X))
