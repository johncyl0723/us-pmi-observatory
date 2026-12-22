import sys;sys.path.insert(0,'research')
from aggregate import *
C2=(idx>=pd.Period('2019-11','M'))&(idx<=pd.Period('2021-03','M'));SB={'排除疫情':~C2,'2012-2019':SUB['2012-2019'],'2021-2026':idx>pd.Period('2021-03','M')}
ip=np.log(S('IPMAN'))*100;b3=B['整體廣度三月變化'];p3=I.headline-I.headline.shift(3)
X=pd.DataFrame({'廣度變化':b3,'PMI變化':p3,'PMI水準':I.headline,'廣度水準':B['整體廣度']})
print('== 嚴格往後：log IP(t+a)→IP(t+b)，不與訊號期重疊')
for a,b in((0,1),(0,3),(1,4),(0,6),(3,6)):
    y=ip.shift(-b)-ip.shift(-a)
    for s in SB:print(a,b,s,*[fit(X[[c]],y,SB[s]) for c in X],sep=' | ')
y=ip.shift(-3)-ip;ok=(I.headline>50)&b3.notna()&~C2
for n,m in (('擴張且廣度三月降≥3',ok&(b3<=-3)),('其他擴張',ok&(b3>-3))):
    v=y[m].dropna();k=np.flatnonzero(m.values);ep=1+int((np.diff(k)>3).sum());print(n,len(v),'段落',ep,'平均%.2f 下降%d%%'%(v.mean(),100*(v<0).mean()))
print('== 六個月期，排除結果落入疫情的月份')
C3=(idx>=pd.Period('2019-08','M'))&(idx<=pd.Period('2021-03','M'))
for a,b in((0,6),(3,6)):
    y6=ip.shift(-b)-ip.shift(-a);print(a,b,*[fit(X[[c]],y6,~C3) for c in X],sep=' | ')
print('== 產業層級：後 1／6 個月、去除運輸、逐一剔除')
SV=pd.DataFrame({c:sum(S(f'A{k}SVS') for k in v) for c,v in m3.items()})
Q={'2012-2019':SUB['2012-2019']&(idx<pd.Period('2019-08','M')),'2021-2026':SUB['2021-2026'],'排除疫情':~COV&~((idx>=pd.Period('2019-08','M'))&(idx<pd.Period('2019-11','M')))}
for s,m in Q.items():
    for h in(1,3,6):print(s,h,'訂單',{k:v for k,v in spread(Ns,fwd(O,h),m).items() if k in('差','CI')},'工業生產',{k:v for k,v in spread(Ns,fwd(IP,h),m).items() if k in('差','CI')})
    c=[i for i in IDS if i!='TR'];print(s,'去運輸 訂單',spread(Ns[c],fwd(O[c]),m)['差'],spread(Ns[c],fwd(O[c]),m)['CI'],'| 全部改用出貨',spread(Ns,fwd(SV),m)['差'],spread(Ns,fwd(SV),m)['CI'])
    f=lambda j,Y:spread(Ns.drop(columns=j),fwd(Y.drop(columns=j)),m)['差'];print(s,'剔除一業 訂單',{j:float(f(j,O)) for j in IDS})
print('== 剔除石油與煤製品後的區間（逐一剔除後才做，屬事後檢查）')
c=[i for i in IDS if i!='PC']
for s,m in Q.items():
    for n,Y in(('訂單',O),('工業生產',IP)):r=spread(Ns[c],fwd(Y[c]),m);print(s,n,r['差'],r['CI'])
r=spread(Ns[c],fwd(O[c]),SUB['全期']);print('全期 訂單',r['差'],r['CI'])
