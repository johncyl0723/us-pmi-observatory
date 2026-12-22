import {summary,operate} from './core.mjs';
function safeJSON(v){return JSON.stringify(v).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')}
export function renderPage(template,s){
 const r=s.lastRefresh;
 const dates=['pmi_m','pmi_s'].map(k=>s.analysis[k].date.slice(0,7));
 const msg='ISM 製造／服務 '+dates.join('、')+' ｜ '+(r?'最近檢查 '+new Date(r.when).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})+'（台北）'+r.status+' '+r.passed.length+'/41，異動 '+r.changed.length+' 組':'尚未檢查，顯示封裝資料')+(s.lastAction?' ｜ 最近操作 '+s.lastAction.kind+' #'+s.revision:'');
 return template.replaceAll('@@REV@@',String(s.revision)).replace('@@STATUS@@',()=>safeJSON(msg)).replace('@@DATA@@',()=>safeJSON(s.data));
}
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply=(value,status=200)=>Response.json(value,{status,headers});
export async function handle(req,store,template,pull){
 const u=new URL(req.url),path=u.pathname;
 const origin=req.headers.get('origin');
 if((origin&&origin!==u.origin)||req.headers.get('sec-fetch-site')==='cross-site'&&req.method!=='GET')return reply({error:'拒絕跨站操作'},403);
 if(req.method==='GET'){
  if(!['/','/index.html','/api/status'].includes(path))return reply({},404);
  const {state}=await store.read();
  if(path==='/api/status')return reply(summary(state));
  return new Response(renderPage(template,state),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
 }
 if(req.method!=='POST'||!['/api/refresh','/api/import','/api/analyze'].includes(path))return reply({},405);
 if(req.headers.get('x-pmi-action')!=='1'||req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({},403);
 const raw=await req.text();if(raw.length>12000000)return reply({},413);
 let input;try{input=JSON.parse(raw)}catch{return reply({},400)}
 const {state,tag}=await store.read();
 if(input?.revision!==state.revision)return reply({error:'已有新版，請重新載入後再試'},409);
 let next;try{next=await operate(state,path.slice(5),input.updates,pull)}catch(e){return reply({error:e.message},422)}
 if(!await store.save(next,tag))return reply({error:'更新衝突，請重新載入'},409);
 return reply(summary(next));
}
