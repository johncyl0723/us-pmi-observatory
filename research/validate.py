# Does the ISM signal of month t precede growth from (t-2..t) to (t+1..t+3) in official data? Horizon 3 is the primary test, fixed in advance.
import warnings;warnings.filterwarnings("ignore")
import json,numpy as np,pandas as pd
rng=np.random.default_rng(7)
D=json.load(open('research/panel.json'));F=json.load(open('research/fred.json'));P=D['P']
idx=pd.period_range('2005-01','2026-12',freq='M')
S=lambda i:pd.Series(F[i],dtype=float).pipe(lambda s:s.set_axis(pd.PeriodIndex(s.index,freq='M'))).reindex(idx)
m3=dict(FB=['11','12'],FU=['37'],TM=['13'],AP=['15','16'],WD=['21'],PA=['22'],PR=['23'],PC=['24'],CH=['25'],PL=['26'],NM=['27'],ME=['31'],FM=['32'],MA=['33'],CE=['34'],EL=['35'],TR=['36'],MI=['39'])
ip=dict(FB='311A2',FU='337',TM='313A4',AP='315A6',WD='321',PA='322',PR='323',PC='324',CH='325',PL='326',NM='327',ME='331',FM='332',MA='333',CE='334',EL='335',TR='336',MI='339')
IDS=list(m3);DUR=['ME','FM','MA','CE','EL','TR','FU']
O=pd.DataFrame({c:sum(S(f"A{k}S{'NO' if c in DUR else 'VS'}") for k in v) for c,v in m3.items()})
K=pd.DataFrame({c:sum(S(f'A{k}STI') for k in v) for c,v in m3.items()})
IP=pd.DataFrame({c:S(f'IPG{v}S') for c,v in ip.items()})
def sig(k):
    X=pd.DataFrame(np.nan,index=idx,columns=IDS)
    for m,p in P.items():
        if k not in p: continue
        u,d=p[k]; t=pd.Period(m,'M')
        for c in IDS: X.loc[t,c]=1 if u and c in u else -1 if d and c in d else 0 if None not in (u,d) else np.nan
    return X
fwd=lambda X,h=3:(np.log(X.rolling(h).mean().shift(-h))-np.log(X.rolling(3).mean()))*100
past=lambda X:(np.log(X.rolling(3).mean())-np.log(X.rolling(3).mean().shift(3)))*100
end=lambda X,h=3:(np.log(X.shift(-h))-np.log(X))*100
Ns=sig('new_orders');Hs=sig('headline');Pr=sig('production');Bk=sig('backlog');Iv=sig('inventories');Cu=sig('customers_inventories')
COV=(idx>=pd.Period('2019-11','M'))&(idx<=pd.Period('2020-12','M'))
SUB={'全期':np.ones(len(idx),bool),'排除疫情':~COV,'2012-2019':idx<pd.Period('2019-11','M'),'2021-2026':idx>pd.Period('2020-12','M')}
def boot(f,ms,n=600,b=6):
    ms=np.array(ms);k=len(ms);r=[]
    for _ in range(n):
        s=rng.integers(0,k,int(np.ceil(k/b)));i=np.concatenate([(np.arange(b)+j)%k for j in s])[:k];v=f(ms[i])
        if v==v:r.append(v)
    return np.percentile(r,[2.5,97.5]).round(2)
def spread(X,Y,mask,mfe=True):
    ok=X.notna()&Y.notna()&mask[:,None];x=X.where(ok);y=Y.where(ok)
    y=y-y.mean()                       # each industry against its own average
    if mfe:y=y.sub(y.mean(axis=1),axis=0) # and against other industries that month
    x,y=x.values,y.values;ms=[i for i in range(len(idx)) if ok.values[i].any()]
    def f(r):
        a,b=x[r],y[r];return np.nanmean(b[a==1])-np.nanmean(b[a==-1])
    med=np.nanmedian(np.where(ok,Y,np.nan),axis=0);yy=np.where(ok,Y,np.nan)>med
    hit=lambda s:round(100*yy[(x==s)].mean())
    return dict(差=round(f(np.array(ms)),2),CI=boot(f,ms).tolist(),升後高於中位=hit(1),降後高於中位=hit(-1),n=(int((x==1).sum()),int((x==-1).sum())),月=len(ms))
def show(t,X,Y,subs=SUB,**k):
    for s in subs:print(f'{t:26s}{s:10s}',spread(X,Y,SUB[s],**k))
if __name__=='__main__':
    print('== 同期：訊號 vs 過去三個月實際變化');show('新訂單→訂單',Ns,past(O),['全期','排除疫情']);show('生產→工業生產',Pr,past(IP),['全期','排除疫情'])
    print('== 領先（主要檢定）');show('新訂單→訂單',Ns,fwd(O));show('新訂單→工業生產',Ns,fwd(IP));show('整體→工業生產',Hs,fwd(IP));show('積壓→工業生產',Bk,fwd(IP))
    print('不扣除當月平均');show('新訂單→訂單',Ns,fwd(O),['全期','排除疫情'],mfe=False);show('新訂單→工業生產',Ns,fwd(IP),['全期','排除疫情'],mfe=False)
    st3=((Ns==1)&(Ns.shift(1)==1)&(Ns.shift(2)==1)).astype(float)-((Ns==-1)&(Ns.shift(1)==-1)&(Ns.shift(2)==-1)).astype(float);st3=st3.where(Ns.notna()&Ns.shift(1).notna()&Ns.shift(2).notna())
    print('連續三個月');show('連三月→訂單',st3,fwd(O));show('連三月→工業生產',st3,fwd(IP))
    print('== 控制過去動能的迴歸（月份與產業固定效果）')
    def reg(X,Y,Z,mask):
        ok=(X.notna()&Y.notna()&Z.notna())&mask[:,None]
        def dm(A):
            A=A.where(ok).copy()
            for _ in range(20):A=A-A.mean();A=A.sub(A.mean(axis=1),axis=0)
            return A.values
        x,y,z=dm(X),dm(Y),dm(Z);ms=[i for i in range(len(idx)) if ok.values[i].any()]
        def f(r,full=False):
            a,b,c=x[r].ravel(),y[r].ravel(),z[r].ravel();g=~np.isnan(a);co=np.linalg.lstsq(np.c_[a[g],c[g]],b[g],rcond=None)[0];return co if full else co[0]
        return f(np.array(ms),True).round(2),boot(f,ms).tolist()
    for n,X,Y in(('新訂單→訂單',Ns,O),('新訂單→工業生產',Ns,IP)):
        for s in SUB:print(n,s,'[訊號係數,動能係數]',*reg(X,fwd(Y),past(Y),SUB[s]))
    print('== 補庫存線索');
    re=((Ns==1)&(Cu==-1)&(Iv==-1)).astype(float).where(Ns.notna()&Cu.notna()&Iv.notna());oth=re.replace({0:-1})
    show('先補貨線索 vs 其他→庫存',oth,end(K));show('先補貨線索 vs 其他→訂單',oth,fwd(O),['全期','排除疫情'])
    ow=((Ns==1)).astype(float).where(re.notna())*0+np.where(re==1,1,np.where((Ns==1)&(re==0),-1,np.nan));show('線索 vs 其餘訂單增加者→庫存',ow,end(K),['全期','排除疫情'])
    wn=((Cu==1)&(Cu.shift(1)==-1)).astype(float).where(Cu.notna()&Cu.shift(1).notna()).replace({0:-1});show('客戶庫存轉高 vs 其他→訂單',wn,fwd(O),['全期','排除疫情']);show('客戶庫存偏高vs偏低→訂單',Cu,fwd(O));show('自有存貨升vs降→庫存(後3月)',Iv,end(K))
