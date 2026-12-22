// Parses ISM public HTML only. Does not bypass access controls or fabricate history.
export const metricMap = {
 'new orders':['new_orders','新訂單'], 'production':['production','生產'],
 'business activity':['business_activity','商業活動'], 'employment':['employment','就業'],
 'supplier deliveries':['supplier_deliveries','供應商交貨'], 'inventories':['inventories','自有存貨'],
 "customers' inventories":['customers_inventories','客戶庫存'], 'prices':['prices','原物料價格'],
 'backlog of orders':['backlog','積壓訂單'], 'new export orders':['new_export_orders','新出口訂單'],
 'imports':['imports','進口'], 'inventory sentiment':['inventory_sentiment','庫存情緒']
};
const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
function clean(s){return String(s).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&rsquo;|&#8217;|’/g,"'").replace(/&#174;|&reg;|®/g,'').replace(/&#\d+;/g,' ').replace(/\s+/g,' ').trim()}
function dateCell(s){let m=s.toLowerCase().match(/^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(20\d{2}|19\d{2})$/);if(!m)return null; return `${m[2]}-${String(months.findIndex(x=>x.startsWith(m[1].slice(0,3)))+1).padStart(2,'0')}`;}
function tableCells(html){return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>clean(c[1]))).filter(r=>r.length)}
function norm(s){return clean(s).toLowerCase().replace(/\*|\s*\([^)]*\)/g,'').trim()}
export function parseISM(html, sector, sourceUrl, options={}) {
 if(!['manufacturing','services'].includes(sector))throw Error('Invalid report sector');
 if(!html||html.length<1000||/The content you are looking for is no longer available/i.test(clean(html)))throw Error('官方報告尚未提供或無法讀取');
 // Read the report H1/H2, not document <title>, which may contain an obsolete year.
 const headings=[...html.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi)].map(m=>clean(m[1]));
 let date;
 for(const h of headings){const m=h.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2}|19\d{2})\s+ISM.*?(Manufacturing|Services)/i);if(m&&m[3].toLowerCase()===sector){date=dateCell(`${m[1]} ${m[2]}`);break;}}
 if(!date)throw Error('找不到可驗證的報告月份');
 const now=options.asOf||new Date().toISOString().slice(0,7);if(date>now)throw Error('報告月份晚於目前月份');
 const rows=[];
 for(const match of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
  const cells=tableCells(match[1]);if(!cells.length)continue;
  let headerIndex=cells.findIndex(c=>metricMap[norm(c[0])]&&c.some(x=>/%\s*(Higher|Slower|Too High)/i.test(x)));
  if(headerIndex>=0){
   const header=cells[headerIndex];const [metric,label]=metricMap[norm(header[0])];
   for(const c of cells.slice(headerIndex+1)){
    const d=dateCell(c[0]);if(!d||d>date)continue;
    const values=c.slice(1).map(x=>Number(x.replace(/%|,/g,'')));if(c.slice(1).some(x=>!x.trim())||values.some(v=>!Number.isFinite(v)))continue;
    const reportingIndex=header.findIndex(x=>/%\s*Reporting/i.test(x));
    const start=reportingIndex>0?1:0;
    const higher=values[start],same=values[start+1],lower=values[start+2],value=values.at(-1);
    if([higher,same,lower,value].some(v=>v<0||v>100)||Math.abs(higher+same+lower-100)>0.3)throw Error(`資料驗證失敗：${metric} ${d}`);
    rows.push({sector,metric,label,date:d,value,higher,same,lower,reporting:reportingIndex>0?values[0]:null,seasonallyAdjusted:(sector==='manufacturing'?['new_orders','production','employment','inventories']:['business_activity','new_orders','employment','prices']).includes(metric),sourceUrl});
   }
  }else{
   for(const c of cells.flatMap(c=>c.length===4?[c.slice(0,2),c.slice(2)]:[c])){const d=dateCell(c[0]);if(c.length!==2||!d||d>date)continue; const value=Number(c[1].replace(/%/g,'')); if(value>0&&value<100) rows.push({sector,metric:'pmi',label:sector==='manufacturing'?'製造業 PMI':'服務業 PMI',date:d,value,seasonallyAdjusted:true,sourceUrl});}
  }
 }
 const unique=[...new Map(rows.map(r=>[`${r.metric}:${r.date}`,r])).values()];
 const current=unique.filter(r=>r.date===date&&r.metric!=='pmi');
 if(new Set(current.map(r=>r.metric)).size!==10)throw Error(`分項不完整：${current.length}/10；保留既有版本`);
 const head=unique.find(r=>r.date===date&&r.metric==='pmi');
 if(!head)throw Error('缺少總 PMI，保留既有版本');
 const core=sector==='manufacturing'?['new_orders','production','employment','supplier_deliveries','inventories']:['business_activity','new_orders','employment','supplier_deliveries'];
 const mean=core.reduce((sum,k)=>sum+current.find(r=>r.metric===k).value,0)/core.length;
 if(Math.abs(mean-head.value)>.2)throw Error('總 PMI 與構成項無法核對');
 return {sector,period:date,url:sourceUrl,rows:unique.sort((a,b)=>a.date.localeCompare(b.date)||a.metric.localeCompare(b.metric)),retrievedAt:new Date().toISOString()};
}
export function discoverReportUrls(html,sector){
 const kind=sector==='manufacturing'?'pmi':'services';
 return [...new Set([...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map(m=>m[1]).filter(u=>new RegExp(`/ism-pmi-reports/${kind}/(?:${months.join('|')})/?(?:[?#].*)?$`,'i').test(u)).map(u=>new URL(u,'https://www.ismworld.org').href))];
}
async function directISM(sector,fetcher=fetch){
 const landing='https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/';
 const r=await fetcher(landing,{headers:{'User-Agent':'PMI-Research-Reader/1.0','Accept':'text/html'}});if(!r.ok)throw Error(`ISM 官方存取回應 ${r.status}，保留既有數據`);
 const urls=discoverReportUrls(await r.text(),sector);if(!urls.length)throw Error('官方入口沒有可驗證的報告連結');
 const reports=[];for(const url of urls.slice(0,3)){try{const r=await fetcher(url,{headers:{Accept:'text/html'}});if(r.ok)reports.push(parseISM(await r.text(),sector,url));}catch{}}
 if(!reports.length)throw Error('未取得完整官方報告；保留既有數據');
 reports.sort((a,b)=>b.period.localeCompare(a.period));return reports[0];
}
export async function fetchISMReport(sector,fetcher=fetch){
 const directory='https://www.prnewswire.com/news/institute-for-supply-management/';
 try{
  const listing=await fetcher(directory);
  if(!listing.ok)throw Error('發布目錄無法讀取');
  const links=[...(await listing.text()).matchAll(/href=["'](\/news-releases\/(manufacturing|services)-pmi-at-[a-z0-9-]+-ism-(manufacturing|services)-pmi-report-\d+\.html)["']/gi)];
  const match=links.find(m=>m[2]===sector&&m[3]===sector);
  if(!match)throw Error('無可辨識月報');
  const url=new URL(match[1],directory).href;
  const r=await fetcher(url);if(!r.ok)throw Error('報告無法讀取');
  const report=parseISM(await r.text(),sector,url);
  const [year,month]=report.period.split('-');
  if(!url.includes('-'+months[Number(month)-1]+'-'+year+'-'))throw Error('月報標題與網址不符');
  return report;
 }catch(e){
  try{return await directISM(sector,fetcher)}catch(err){throw Error('ISM 發布稿 '+e.message+'／官網 '+err.message)}
 }
}
