# Builds research/panel.json: month -> metric -> [up, down], plus index and response history. Lists must match ISM's stated count.
import json,re,collections
d=json.load(open('research/ism.json'))
MO='jan feb mar apr may jun jul aug sep oct nov dec'.split()
W='no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen'.split()
def ym(s):
    m=re.match(r"([A-Za-z]{3})[a-z.]* '?(\d{2,4})",s)
    if not m or m[1].lower() not in MO: return None
    y=int(m[2]); y+=2000 if y<100 else 0
    return f'{y}-{MO.index(m[1].lower())+1:02d}'
UP=r'growth|increas|higher|greater|grew|more'; DN=r'decreas|declin|contract|lower|less|reduc'
def rule(b):
    t=b.lower()
    def ud(): 
        dn,up=re.search(DN,t),re.search(UP,t)
        return 1 if dn and not up else 0 if up and not dn else None
    if re.search(r"big|largest|committee|comments|respondents? ",t) : return None
    if 'export' in t: return 'new_export_orders',ud()
    if "customer" in t: return 'customers_inventories',0 if 'too high' in t else 1 if 'too low' in t else None
    if 'backlog' in t: return 'backlog',ud()
    if 'import' in t : return 'imports',ud()
    if 'new orders' in t: return 'new_orders',ud()
    if 'deliver' in t: return 'supplier_deliveries',0 if 'slow' in t else 1 if 'fast' in t else None
    if 'price' in t or 'raw material' in t: return 'prices',ud()
    if 'inventor' in t: return 'inventories',ud()
    if 'employment' in t: return 'employment',ud()
    if 'production' in t: return 'production',ud()
    if 'volume' in t: return 'imports',ud()
    if re.search(r'(reporting|reported|are reporting) (a )?(growth|contraction)|contract|growth|(decrease|decline) (in|during) (january|february|march|april|may|june|july|august|september|october|november|december)',t): return 'headline',ud()
def cnt(b):
    t=re.sub(r'of (the )?(18|eighteen) (manufacturing )?industries','',b.lower())
    if re.search(r'\bonly (one )?(manufacturing )?industry',t): return [1]
    r=[]
    for w in re.findall(r'\b(\d{1,2}|'+'|'.join(W)+r')\b(?! percent)',t): r.append(int(w) if w.isdigit() else W.index(w))
    return r
P,I,R={},{},{};bad=collections.Counter();badl=[]
LAB={'new orders':'new_orders','production':'production','employment':'employment','supplier deliveries':'supplier_deliveries','inventories':'inventories',"customers' inventories":'customers_inventories','prices':'prices','backlog of orders':'backlog','new export orders':'new_export_orders','imports':'imports','pmi':'headline','manufacturing pmi':'headline','month':'headline'}
for x in d['out']:
    if not x['t']: continue
    ms=[m for t in x['t'] for r in t[1:] if (m:=ym(r[0]))]
    if not ms: continue
    mon=max(ms)
    p=P.setdefault(mon,{})
    for ids,b in x['s']:
        a=ids.split(); k=rule(b)
        if not k or k[1] is None: continue
        n=cnt(b); none=re.search(r'\bno (manufacturing )?industr(y|ies)',b.lower())
        if none: a=[]
        elif not n or len(a) not in n[:1]:
            bad[k]+=1; badl.append((mon,k,len(a),n,b[:120])); continue
        p.setdefault(k[0],[None,None])
        if p[k[0]][k[1]] is None: p[k[0]][k[1]]=a
    for t in x['t']:
        h=re.sub(r'[^a-z\' ]','',t[0][0].lower().replace('®','')).strip()
        k=LAB.get(h)
        for r in t[1:]:
            if k=='headline' or (len(r)>=4 and ym(r[0]) and len(r)==5 and ym(r[3])):
                for i in (0,3):
                    if len(r)>i+1 and ym(r[i]):
                        try:I.setdefault('headline',{}).setdefault(ym(r[i]),float(r[i+1]))
                        except ValueError:pass
            elif k and ym(r[0]):
                try:v=[float(z.replace('+','')) for z in r[1:] if z not in('','-')]
                except ValueError: continue
                if len(v)<4: continue
                I.setdefault(k,{}).setdefault(ym(r[0]),v[-1]); s=v[1:4] if k in('customers_inventories','backlog','new_export_orders','imports') and len(v)>=6 else v[:3]
                if abs(sum(s)-100)<1.6: R.setdefault(k,{}).setdefault(ym(r[0]),s)
ms=sorted(P)
full=0
for m in ms:
    for k,v in P[m].items():
        v[0]=v[0] if v[0] is not None else None
print(ms[0],ms[-1],len(ms))
for k in sorted({k for m in ms for k in P[m]}): print(k,'both',sum(1 for m in ms if k in P[m] and None not in P[m][k]),'up',sum(1 for m in ms if k in P[m] and P[m][k][0] is not None),'down',sum(1 for m in ms if k in P[m] and P[m][k][1] is not None),'overlap',sum(1 for m in ms if k in P[m] and None not in P[m][k] and set(P[m][k][0])&set(P[m][k][1])))
print('idx',{k:(len(v),min(v),max(v)) for k,v in I.items()});print('resp',{k:len(v) for k,v in R.items()})
print(sum(bad.values()));[print(b) for b in badl[:25]]
live=json.load(open('state/state.json'))['industry'];print('與網站一致',{m:sum(P[m][k]==live[m][k] for k in live[m]) for m in live})
allm=[f'{y}-{m:02d}' for y in range(2012,2027) for m in range(1,13)];print('缺月',[m for m in allm if ms[0]<=m<=ms[-1] and m not in P])
json.dump(dict(P=P,I=I,R=R),open('research/panel.json','w'),separators=(',',':'))
