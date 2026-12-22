// Four-phase inventory cycle: is demand rising or falling, is inventory rising or falling?
// Every series is {start, v}: start is year*12+month-1, v has one value (or null) per month.
export const PHASES=['','主動補庫存','被動補庫存','主動去庫存','被動去庫存'];
const map=(s,f)=>({start:s.start,v:s.v.map((_,i)=>f(i))});
const mean=(s,n)=>map(s,i=>{const w=i<n-1?[]:s.v.slice(i-n+1,i+1);return w.length&&w.every(x=>x!=null)?w.reduce((a,b)=>a+b)/n:null});
const yoy=s=>map(s,i=>s.v[i]!=null&&s.v[i-12]?(s.v[i]/s.v[i-12]-1)*100:null);
export const deflate=(s,p)=>map(s,i=>{const d=p.v[s.start+i-p.start];return s.v[i]!=null&&d?s.v[i]/d:null});
// Change from three months earlier. Rounded so that a flat average is exactly 0; flat counts as falling.
const change=s=>map(s,i=>s.v[i]!=null&&s.v[i-3]!=null?+(s.v[i]-s.v[i-3]).toFixed(9):null);
export const phaseOf=(d,g)=>d>0?(g>0?1:4):(g>0?2:3);
// demand, stock: smoothed lines; raw: this month's reading; phase: moves only after the same new reading two months running.
function classify(demand,stock){
 const start=Math.max(demand.start,stock.start),end=Math.min(demand.start+demand.v.length,stock.start+stock.v.length),cut=s=>({start,v:s.v.slice(start-s.start,end-s.start)});
 demand=cut(demand);stock=cut(stock);const dd=change(demand),ds=change(stock);
 const raw=map(demand,i=>dd.v[i]!=null&&ds.v[i]!=null?phaseOf(dd.v[i],ds.v[i]):null);let now=null;
 const phase=map(raw,i=>{const r=raw.v[i];if(r==null)return null;if(now==null||r===raw.v[i-1])now=r;return now});
 return {demand,stock,dd,ds,raw,phase};
}
export const fromPmi=(orders,inventories)=>classify(mean(orders,6),mean(inventories,6));
export const fromOfficial=(shipments,finished)=>classify(mean(yoy(shipments),3),mean(yoy(finished),3));
export const at=(s,m)=>s.v[m-s.start]??null;
export function lastMonth(c){let i=c.phase.v.length-1;while(i>=0&&c.phase.v[i]==null)i--;return i<0?null:c.phase.start+i}
export function since(c,m){const p=at(c.phase,m);while(at(c.phase,m-1)===p)m--;return m}
