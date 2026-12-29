import re,sys,json
def slk(p):
    rows={};x=y=0
    for l in open(p,encoding='utf8',errors='replace').read().replace('\r','').split('\n'):
        if not l.startswith('C;'):
            if l.startswith('F;'):
                for f in l.split(';')[1:]:
                    if f[:1]=='X' and f[1:].isdigit():x=int(f[1:])
                    if f[:1]=='Y' and f[1:].isdigit():y=int(f[1:])
            continue
        k=None;b=l[2:].split(';K',1);
        for f in b[0].split(';'):
            if f[:1]=='X':x=int(f[1:])
            if f[:1]=='Y':y=int(f[1:])
        if len(b)>1:
            k=b[1]
            k=k[1:].rsplit('"',1)[0] if k[:1]=='"' else k
            rows.setdefault(y,{})[x]=k
    hd=rows.pop(min(rows));o={}
    for r in rows.values():
        d={hd[c]:v for c,v in r.items() if c in hd}
        if 1 in r:o[r[1]]=d
    return o
def ini(p):
    o={};c=None
    for l in open(p,encoding='utf-8-sig',errors='replace').read().replace('\r','').split('\n'):
        if l[:1]=='[' and ']' in l:c=o.setdefault(l[1:l.index(']')],{})
        elif c is not None and '=' in l:k,v=l.split('=',1);c.setdefault(k,v)
    return o
