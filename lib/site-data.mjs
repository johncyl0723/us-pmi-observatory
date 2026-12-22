// Turns the saved state into the compact series list the front end reads.
import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync(new URL('./catalog.json',import.meta.url),'utf8'));
const mi=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
export function siteData(state){
 const q=state.data.queries,out=[];
 for(const [id,c] of Object.entries(catalog)){
  const rows=new Map(q[id].rows.map(r=>[mi(r.date),r.value])),start=Math.min(...rows.keys()),end=Math.max(...rows.keys());
  out.push({id,label:c.label,units:c.units,sa:c.seasonality,by:q[id].source.provider??'',url:c.sourceUrl||q[id].rows.at(-1).sourceUrl,manual:Boolean(c.snapshotOnly),start,v:Array.from({length:end-start+1},(_,i)=>rows.get(start+i)??null)});
 }
 for(const id of ['pmi_m','pmi_s','sp_final','sp_flash']){
  const m={};
  for(const r of [...q[id].rows].sort((a,b)=>a.date.localeCompare(b.date)))(m[r.metric]??={})[mi(r.date)]=id[0]==='p'?[r.value,r.higher??null,r.same??null,r.lower??null]:[r.value];
  out.push({id,label:q[id].source.label??id,by:q[id].source.provider??'',url:q[id].source.url,m});
 }
 out.push({id:'industry',ind:state.industry??{}});
 out.push({id:'log',checked:state.lastRefresh?.when,rows:q.refresh_log.rows.slice(-10).map(r=>({t:r.time,k:r.kind,r:r.result}))});
 return out;
}
