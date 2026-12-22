import {pullSource} from './economic-source.mjs';
import {pmiCycle,macroCycle,recap} from './economy.js';
import catalog from './catalog.json' with {type:'json'};
export const ids=[...Object.keys(catalog).filter(k=>!catalog[k].snapshotOnly),'pmi_m','pmi_s','sp_final','sp_flash'];
const seriesIds=[...ids,'APPAREL_IMPORT_SITC'];
const keyOf=r=>(r.metric??'')+':'+r.date;
const latest=rows=>rows.reduce((d,r)=>r.date>d?r.date:d,'');
const assertOK=(ok,msg)=>{if(!ok) throw Error(msg)};
const stamp=()=>new Date().toISOString();
export function analyze(data){
 const q=data.queries, rows=id=>q[id].rows;
 const summary={};
 for(const id of ['pmi_m','pmi_s']){
  const a=rows(id), date=latest(a);
  summary[id]={date,value:a.find(r=>r.date===date&&r.metric==='headline')?.value,
   metrics:Object.fromEntries(a.filter(r=>r.date===date).map(r=>[r.metric,recap(r.metric,a,date)]))};
 }
 return {...summary,stage:pmiCycle(rows('pmi_m'),'9999'),macro:macroCycle(rows('BUSINV'),rows('TOTBUSSMSA'),'9999')};
}
export function mergeSeries(id,old,incoming,manual=false){
 assertOK(seriesIds.includes(id)&&Array.isArray(incoming)&&incoming.length>0&&incoming.length<=10000,'未知或空序列');
 const pmi=id.startsWith('pmi_'),sp=id.startsWith('sp_'),index=new Map(old.map(r=>[keyOf(r),r]));
 const allowed=new Set(old.map(r=>r.metric)),seen=new Set();
 for(const row of incoming){
  assertOK(/^\d{4}-(0[1-9]|1[0-2])-01$/.test(row.date)&&row.date<=stamp().slice(0,10)&&Number.isFinite(row.value),'日期或數值異常');
  const k=keyOf(row);
  assertOK(!seen.has(k)&&allowed.has(row.metric),'重複或未知指標');seen.add(k);
  if(sp||pmi)assertOK(row.value>=0&&row.value<=100,'指數超出範圍');
  if(sp)assertOK(row.release===id.slice(3),'版本錯誤');
  if(!sp&&!pmi)assertOK(row.value>=0,'數值小於零');
  const prior=index.get(k);
  if(!manual&&prior?.verification==='primary'&&row.verification==='secondary')continue;
  if(prior?.value===row.value)continue;
  if(manual){
   const r={date:row.date,value:row.value,userProvided:true,importedAt:stamp()};
   if(pmi||sp)Object.assign(r,{metric:row.metric,threshold:50,...(sp?{release:row.release}:{sector:id==='pmi_m'?'manufacturing':'services'})});
   index.set(k,r);
  }else index.set(k,row);
 }
 const last=latest(incoming);
 if(pmi&&manual)for(const date of new Set(incoming.map(r=>r.date))){
  const m=incoming.filter(r=>r.date===date);
  if(m.some(r=>old.find(o=>keyOf(o)===keyOf(r))?.value!==r.value))
   assertOK(m.length===11,'手動修訂 ISM 需同月完整 11 項');
 }
 assertOK(manual||last>=latest(old),'來源較舊');
 if(sp&&!manual)assertOK(incoming.every(r=>incoming.filter(t=>t.date===r.date).length===3),'初終值月份不一致');
 const rows=[...index.values()].sort((a,b)=>a.date.localeCompare(b.date));
 if(pmi){
  const core=id==='pmi_m'?['new_orders','production','employment','supplier_deliveries','inventories']:['business_activity','new_orders','employment','supplier_deliveries'];
  for(const date of new Set([last,latest(rows),...incoming.filter(r=>manual&&old.find(o=>keyOf(o)===keyOf(r))?.value!==r.value).map(r=>r.date)])){
   const m=Object.fromEntries(rows.filter(r=>r.date===date).map(r=>[r.metric,r.value]));
   assertOK(Object.keys(m).length===11&&Math.abs(core.reduce((s,k)=>s+m[k],0)/core.length-m.headline)<=.200001,'ISM 分項或總數不符');
  }
 }
 return rows;
}
function reader(){
 const cache=new Map();
 return async raw=>{
  const u=new URL(raw);
  assertOK(u.protocol==='https:'&&['www.prnewswire.com','www.ismworld.org','fred.stlouisfed.org','tradingeconomics.com'].includes(u.host)&&!u.username&&!u.password,'來源不符');
  if(!cache.has(u.href))cache.set(u.href,(async()=>{
   const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(16000)});
   if(!r.ok)throw Error('HTTP '+r.status);
   const body=await r.text();assertOK(body.length<5000000,'回應過大');return body;
  })());
  const body=await cache.get(u.href);return {ok:true,text:async()=>body};
 };
}
export async function operate(state,action,updates=[],pull=pullSource){
 const data=state.data,q=data.queries,when=stamp(),next={...q},issues={},changed=[],passed=[];
 const labels={refresh:'檢查並更新',analyze:'重新分析',import:'人工匯入'};
 assertOK(Object.hasOwn(labels,action),'操作不符');
 const get=reader();
 function apply(id,rows,manual=false){
  const before=q[id].rows,merged=mergeSeries(id,before,rows,manual);
  passed.push(id);
  const existing=new Set(before);if(merged.length===before.length&&merged.every(r=>existing.has(r)))return;
  const source={...q[id].source,executedAt:when,coverage:{startDate:merged[0].date,endDate:latest(merged)}};
  if(manual)source.provider='使用者匯入及既有資料';
  if(id.startsWith('pmi_')&&!manual&&merged.at(-1).sourceUrl)source.url=merged.at(-1).sourceUrl;
  next[id]={...q[id],rows:merged,source};changed.push(id);
 }
 if(action==='refresh'){
  for(let n=0;n<ids.length;n+=3)await Promise.all(ids.slice(n,n+3).map(async id=>{
   try{apply(id,await pull(id,get))}catch(e){issues[id]=String(e.message).slice(0,130)}
  }));
 }
 if(action==='import'){
  assertOK(Array.isArray(updates)&&updates.length&&updates.length<=42,'匯入內容不符');
  const seen=new Set();
  for(const u of updates){assertOK(seriesIds.includes(u.queryId)&&!seen.has(u.queryId),'序列不符');seen.add(u.queryId);apply(u.queryId,u.rows,true)}
 }
 const status=action!=='refresh'?'完成':!passed.length?'全部失敗，沿用舊值':Object.keys(issues).length?'部分完成':'完成';
 const kind=labels[action],log={date:when.slice(0,10),time:when,kind,result:status+'｜異動 '+(changed.join(', ')||'無')+'｜'+Object.entries(issues).map(([id,v])=>id+' 保留原值 ('+v+')').join('、')};
 if(changed.length||action==='analyze'){
  const record={id:when,date:log.date,kind,stage:analyze(data).stage.stage,payload:JSON.stringify(Object.fromEntries(seriesIds.map(k=>[k,q[k]])))};
  next.analysis_history={...q.analysis_history,rows:[...q.analysis_history.rows,record].slice(-8)};
 }
 next.refresh_log={...q.refresh_log,rows:[...q.refresh_log.rows,log].slice(-200)};
 const updated={...data,generatedAt:changed.length?when:data.generatedAt,queries:next};
 return {data:updated,revision:state.revision+1,analysis:analyze(updated),lastRefresh:action==='refresh'?{when,status,passed,changed,issues}:state.lastRefresh,lastAction:log};
}
export function initial(data){return {revision:0,data,analysis:analyze(data),lastRefresh:null}}
export function summary(s){return {revision:s.revision,lastRefresh:s.lastRefresh,lastAction:s.lastAction,analysis:s.analysis}}
