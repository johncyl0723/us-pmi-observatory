# Stress tests for the one aggregate result that looked strong: the 3-month change in breadth.
import sys;sys.path.insert(0,'research')
from aggregate import *
ipm=S('IPMAN');y=fwd(ipm);yo=fwd(S('AMXTNO'));b3=B['整體廣度三月變化'];o3=B['訂單廣度']-B['訂單廣度'].shift(3);p3=I.headline-I.headline.shift(3);n3=I.new_orders-I.new_orders.shift(3)
C2=(idx>=pd.Period('2019-11','M'))&(idx<=pd.Period('2021-03','M'));SB={'排除疫情':~C2,'2012-2019':SUB['2012-2019'],'2021-2026':idx>pd.Period('2021-03','M')}
X=pd.DataFrame({'廣度變化':b3,'PMI變化':p3,'訂單廣度變化':o3,'新訂單變化':n3,'過去IP':past(ipm),'過去訂單':past(S('AMXTNO'))})
for s,m in SB.items():
    print(s);
    for c in ['廣度變化','PMI變化','訂單廣度變化','新訂單變化']:print('  ',c,'IP',fit(X[[c]],y,m),'| 訂單',fit(X[[c]],yo,m))
    print('   併入PMI變化',fit(X[['廣度變化','PMI變化']],y,m));print('   加過去IP',fit(X[['廣度變化','過去IP']],y,m));print('   訂單 加過去訂單',fit(X[['廣度變化','過去訂單']],yo,m))
print('時間錯置檢查：訊號後移/前移 k 月的係數');print([(k,fit(pd.DataFrame({'b':b3.shift(k)}),y,SB['排除疫情']).split(' ')[0]) for k in (-6,-3,-1,0,1,2,3,6,9,12)])
# expanding-window forecasts, only data already published (3-month outcome known, +1 month lag)
def oos(x,t,start='2017-01'):
    d=pd.concat([x.rename('x'),t.rename('y')],axis=1)[~C2].dropna();e0=[];e1=[]
    for q in d.index[d.index>=pd.Period(start,'M')]:
        tr=d[d.index<=q-4]
        if len(tr)<24:continue
        s,c=np.polyfit(tr.x,tr.y,1);e0.append(d.y[q]-tr.y.mean());e1.append(d.y[q]-c-s*d.x[q])
    return round(1-np.sum(np.square(e1))/np.sum(np.square(e0)),2),len(e1)
print('樣本外 R2',{n:(oos(v,y),oos(v,yo)) for n,v in {'廣度變化':b3,'PMI變化':p3,'訂單廣度變化':o3,'總PMI':I.headline,'新訂單指數':I.new_orders,'資本財':B['資本財訂單'],'整體廣度':B['整體廣度'],'訂單廣度':B['訂單廣度']}.items()})
ok=(I.headline>50)&b3.notna()&~C2;w=ok&(b3<=-3);r=ok&(b3>-3);yy=y
print('擴張期且廣度三月降≥3',int(w.sum()),'IP後3月 %.2f 下降%d%%'%(yy[w].mean(),100*(yy[w].dropna()<0).mean()),'其他',int(r.sum()),'%.2f 下降%d%%'%(yy[r].mean(),100*(yy[r].dropna()<0).mean()))
print('段落',''.join('W' if a else 'r' if c else '.' for a,c in zip(w[idx>=pd.Period('2013-01','M')],r[idx>=pd.Period('2013-01','M')])))
g=pd.DataFrame({'d':(w.astype(float)-r.astype(float))/2});print('差',fit(g,y,ok.values), '→ 除以標準差',round(g.d[ok].std(),2))
print('目前',{k:v.dropna().iloc[-1] for k,v in {'b':B['整體廣度'],'b3':b3,'o':B['訂單廣度'],'o3':o3,'PMI3':p3,'cap':B['資本財訂單']}.items()}, 'b3標準差',b3.std())
