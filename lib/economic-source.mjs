import {fetchSPPublic} from './sp-source.mjs';
import catalog from './catalog.json' with {type:'json'};
import {fetchISMReport} from './ism-parser.mjs';
export async function pullSource(id,fetcher=fetch){
 if(id==='sp_final'||id==='sp_flash')return fetchSPPublic(id==='sp_final'?'final':'flash',fetcher);
 if(id==='pmi_m'||id==='pmi_s'){
  const result=await fetchISMReport(id==='pmi_m'?'manufacturing':'services',fetcher);
  return result.rows.map(r=>({...r,metric:r.metric==='pmi'?'headline':r.metric,date:r.date.length===7?r.date+'-01':r.date,threshold:50}));
 }
 if(!Object.hasOwn(catalog,id))throw Error('未知資料序列');
 const url=new URL(catalog[id].downloadUrl);
 if(url.hostname!=='fred.stlouisfed.org'||url.pathname!=='/graph/fredgraph.csv')throw Error('來源未列入允許清單');
 const response=await fetcher(url.toString(),{signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('來源回應 HTTP '+response.status);
 const lines=(await response.text()).trim().split(/\r?\n/);if(!/date/i.test(lines[0]))throw Error('來源格式改變');
 const rows=lines.slice(1).map(line=>{const [date,v]=line.split(',');return {date,value:v&&v!=='.'?Number(v):null}}).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.date>='1992-01-01'&&Number.isFinite(r.value));
 if(rows.length<2||new Set(rows.map(r=>r.date)).size!==rows.length)throw Error('來源資料未通過完整性檢查');
 return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
