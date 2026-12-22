// Turns the saved state into the compact series list the front end reads.
import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync(new URL('./catalog.json',import.meta.url),'utf8'));
const history=JSON.parse(readFileSync(new URL('../state/ism-history.json',import.meta.url),'utf8'));
const mi=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
// Pass a saved snapshot to rebuild the page as it was before that update.
export function siteData(state,snapshot){
 const q={...state.data.queries,...snapshot?.queries},out=[];
 for(const [id,c] of Object.entries(catalog)){
  const rows=new Map(q[id].rows.map(r=>[mi(r.date),r.value])),start=Math.min(...rows.keys()),end=Math.max(...rows.keys());
  out.push({id,label:c.label,units:c.units,sa:c.seasonality,by:q[id].source.provider??'',url:c.sourceUrl||q[id].rows.at(-1).sourceUrl,manual:Boolean(c.snapshotOnly),start,v:Array.from({length:end-start+1},(_,i)=>rows.get(start+i)??null)});
 }
 for(const id of ['pmi_m','pmi_s','sp_final','sp_flash']){
  const m={};
  for(const r of [...q[id].rows].sort((a,b)=>a.date.localeCompare(b.date)))(m[r.metric]??={})[mi(r.date)]=id[0]==='p'?[r.value,r.higher??null,r.same??null,r.lower??null]:[r.value];
  out.push({id,label:q[id].source.label??id,by:q[id].source.provider??'',url:q[id].source.url,m});
 }
 const last=q.pmi_m.rows.map(r=>r.date.slice(0,7)).sort().at(-1);
 // Long ISM history for the four-phase chart; months already in the state win.
 const cyc={id:'ismh'},stop=mi(last);
 for(const k of ['new_orders','inventories']){
  const {start,v}=history[k],m=new Map(v.map((x,i)=>[start+i,x]));
  for(const r of q.pmi_m.rows)if(r.metric===k)m.set(mi(r.date),r.value);
  cyc[k]={start,v:Array.from({length:stop-start+1},(_,i)=>m.get(start+i)??null)};
 }
 out.push(cyc);
 out.push({id:'industry',ind:Object.fromEntries(Object.entries(state.industry??{}).filter(([m])=>m<=last))});
 out.push({id:'log',checked:snapshot?.at??state.lastRefresh?.when,rows:q.refresh_log.rows.slice(-10).map(r=>({t:r.time,k:r.kind,r:r.result}))});
 return out;
}
export const vintages=state=>state.data.queries.analysis_history.rows.map((r,i)=>({id:String(i),at:r.id,queries:JSON.parse(r.payload),
 label:new Date(r.id).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',dateStyle:'medium',timeStyle:'short'})+' 更新前'})).reverse();
