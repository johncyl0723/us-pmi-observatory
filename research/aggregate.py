# Total manufacturing: does breadth add anything to the headline? Do the site's stages precede inventory changes?
import sys;sys.path.insert(0,'research')
from validate import *
I=pd.DataFrame({k:pd.Series(v).pipe(lambda s:s.set_axis(pd.PeriodIndex(s.index,freq='M'))).reindex(idx) for k,v in D['I'].items()})
net=lambda k:pd.Series({pd.Period(m,'M'):len(p[k][0])-len(p[k][1]) for m,p in P.items() if k in p and None not in p[k]}).reindex(idx)
B=pd.DataFrame({'整體廣度':net('headline'),'訂單廣度':net('new_orders')})
cap=['CE','MA','EL','TR','FM'];B['資本財訂單']=Ns[cap].sum(axis=1,min_count=5)
B['整體廣度三月變化']=B['整體廣度']-B['整體廣度'].shift(3)
T={'訂單(不含運輸)':S('AMXTNO'),'訂單(全部)':S('AMTMNO'),'工業生產':S('IPMAN')}
z=lambda s:(s-s.mean())/s.std()
def fit(X,y,mask,n=600):
    d=pd.concat([X,y.rename('y')],axis=1)[mask].dropna();A=np.c_[np.ones(len(d)),d[X.columns].apply(z).values];v=d['y'].values
    f=lambda r:np.linalg.lstsq(A[r],v[r],rcond=None)[0][1:]
    b=f(np.arange(len(d)));k=len(d);bs=[]
    for _ in range(n):
        i=np.concatenate([(np.arange(6)+j)%k for j in rng.integers(0,k,k//6+1)])[:k];bs.append(f(i))
    e=v-A@np.r_[np.linalg.lstsq(A,v,rcond=None)[0]];lo,hi=np.percentile(bs,[2.5,97.5],axis=0)
    return ' '.join(f'{c}={x:+.2f}[{l:+.2f},{h:+.2f}]' for c,x,l,h in zip(X.columns,b,lo,hi))+f' R2={1-e.var()/v.var():.2f} n={k}'
def main():
    for tn,t in T.items():
        for h in (3,6):
            for s in ('全期','排除疫情','2012-2019','2021-2026'):
                y=fwd(t,h);print(f'{tn} 後{h}月 {s}')
                H=I[['headline']].rename(columns={'headline':'總PMI'})
                if h==3 or s=='排除疫情':
                    print('   單獨',fit(H,y,SUB[s]),'|',fit(B[['整體廣度']],y,SUB[s]),'|',fit(B[['訂單廣度']],y,SUB[s]))
                    print('   併入',fit(H.join(B[['整體廣度']]),y,SUB[s]));print('   新訂單指數',fit(I[['new_orders']],y,SUB[s]),'| 廣度三月變化',fit(B[['整體廣度三月變化']],y,SUB[s]),'| 資本財',fit(B[['資本財訂單']],y,SUB[s]))
    print('== 廣度連降且總指數>50：後續總指數')
    a=B['整體廣度'];w=(a<a.shift(1))&(a.shift(1)<a.shift(2))&(a.shift(2)<a.shift(3))&(a.shift(3)<a.shift(4));print('連四降次數',int(w.sum()),[str(i) for i in idx[w.fillna(False)]])
    w2=(B['整體廣度三月變化']<=-3)&(I.headline>50);base=(I.headline>50)&B['整體廣度三月變化'].notna()
    for n,m in (('廣度三月降3以上',w2),('其他擴張月',base&~w2)):
        r=[(I.headline.shift(-h)-I.headline)[m&~COV].dropna() for h in (3,6)];print(n,[(len(x),round(x.mean(),2),round((x<0).mean()*100)) for x in r], '後3月IP',round(fwd(S('IPMAN'))[m&~COV].mean(),2))
    print('== 庫存階段 → 後三個月製造業庫存')
    no,iv=I.new_orders-50,I.inventories-50;st=pd.Series(np.where(no.isna()|iv.isna(),np.nan,np.where((no.abs()<.5)|(iv.abs()<.5),0,np.where(no>0,np.where(iv>0,1,4),np.where(iv>0,2,3)))),idx)
    nom=end(S('AMTMTI'));rl=end(S('AMTMTI')/S('PPIDGS'));ratio=S('AMTMTI')/S('AMTMVS');rc=(ratio.shift(-3)-ratio);sl=fwd(S('AMTMVS'));ipf=fwd(S('IPMAN'))
    for s in ('排除疫情','2012-2019','2021-2026'):
        print(s)
        for c,n in enumerate(['轉換中','主動補','被動累','主動去','被動去']):
            m=(st==c)&SUB[s];x=pd.concat([nom,rl,sl,ipf],axis=1)[m].dropna();print('  ',n,len(x),'名目庫存%.2f 上升%d%% | 實質庫存%.2f 上升%d%% | 出貨%.2f | 工業生產%.2f'%(x[0].mean(),(x[0]>0).mean()*100,x[1].mean(),(x[1]>0).mean()*100,x[2].mean(),x[3].mean()) if len(x) else '')
        x=pd.concat([nom,rl],axis=1)[SUB[s]&st.notna()].dropna();print('   全部',len(x),x.mean().round(2).tolist(),((x>0).mean()*100).round().tolist())
    m=st.isin([1,2,3,4])&~COV;dd=((st==1).astype(float)-(st!=1).astype(float))
    for n,y in(('名目',nom),('實質',rl)):print('主動補 vs 其他階段 差/2',n,fit(pd.DataFrame({'主動補':dd}),y,m.values))
    print('自有存貨指數→實質庫存',fit(I[['inventories']],rl,SUB['排除疫情']),'→名目',fit(I[['inventories']],nom,SUB['排除疫情']))
    print('== 回覆結構：新訂單')
    R=pd.DataFrame({k:pd.Series({pd.Period(m,'M'):v[j] for m,v in D['R']['new_orders'].items()}).reindex(idx) for j,k in ((0,'增加'),(2,'減少'))})
    sa=R.groupby(idx.month).transform(lambda x:x-x[~COV[idx.isin(x.index)]].mean() if 1 else x)
    for s in ('排除疫情','2012-2019','2021-2026'):print(s,'去季節後 增加/減少→訂單',fit(sa,fwd(T['訂單(不含運輸)']),SUB[s]),'→工業生產',fit(sa,fwd(T['工業生產']),SUB[s]))
    u,dn=R['增加'].diff(),R['減少'].diff();q=lambda x:np.where(x.abs()<.5,0,np.sign(x));U,V=q(u),q(dn)
    ty=np.where(R['增加'].diff().isna(),None,np.where((U==0)&(V==0),'不變',np.where((U>0)&(V>0),'分歧',np.where((U<0)&(V<0),'觀望',np.where(U-V>0,'轉強','轉弱')))))
    for t in ['轉強','轉弱','分歧','觀望','不變']:
        m=(ty==t)&~COV;x=pd.concat([I.new_orders.shift(-1)-I.new_orders,I.new_orders.shift(-3)-I.new_orders,fwd(T['訂單(不含運輸)'])],axis=1)[m].dropna();print(t,len(x),x.mean().round(2).tolist())
if __name__=='__main__':main()
