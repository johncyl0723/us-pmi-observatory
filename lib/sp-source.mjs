const endpoints={manufacturing_headline:'https://tradingeconomics.com/united-states/manufacturing-pmi',services_activity:'https://tradingeconomics.com/united-states/services-pmi',composite_output:'https://tradingeconomics.com/united-states/composite-pmi'};
const monthNames=['january','february','march','april','may','june','july','august','september','october','november','december'];
export function parseSPPublicPage(html,metric,sourceUrl,kind='final'){
 const names={manufacturing_headline:'Manufacturing',services_activity:'Services',composite_output:'Composite'};
 const clean=x=>x.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ');
 const blocks=[...String(html).matchAll(/<div class="comment more">([\s\S]*?)<\/div>\s*<small class="te-stream-date">(\d{4}-\d{2}-\d{2})/g)].map(m=>[clean(m[1]),m[2]]);
 blocks.push([clean(String(html)),null]);
 const found=new Map();
 for(const [body,published] of blocks){
  const start=new RegExp('S&P Global (?:Flash )?(?:US )?(?:Flash )?'+names[metric]+' (?:PMI|Purchasing Managers.{0,20}Index)','ig');
  for(const m of body.matchAll(start)){
   const line=body.slice(m.index,m.index+460).split(/[.!?](?=\s|$)/)[0];
   const dm=line.match(/\b(?:in|for) ([A-Za-z]+)(?: (20\d\d))?\b/i);
   if(!dm)continue;
   const month=monthNames.indexOf(dm[1].toLowerCase())+1;
   if(!month)continue;
   let year=Number(dm[2]);
   if(!year&&published){
    const prior=new Date(published.slice(0,7)+'-01T00:00:00Z');prior.setUTCMonth(prior.getUTCMonth()-1);
    if(!/revised|final/i.test(line)||prior.getUTCMonth()+1!==month)continue;
    year=prior.getUTCFullYear();
   }
   if(!year)continue;
   const date=year+'-'+String(month).padStart(2,'0')+'-01';
   const v=line.match(/\b(?:to|at|of) (\d{2}(?:\.\d+)?)\b/i);
   if(!v)continue;
   const early=line.match(/(?:from|below|above) (?:the |an? )?(?:earlier )?(?:preliminary|flash)(?: (?:estimate|reading))? (?:of )?(\d{2}(?:\.\d+)?)/i);
   const flash=/\bflash\b/i.test(m[0])||/according to (?:a |the )?(flash|preliminary)|preliminary data|flash estimate/i.test(line)&&!early&&!/revised|final/i.test(line);
   if(kind==='final'&&(flash||(!early&&!/revised|final|confirmed|unchanged from (?:the )?(?:flash|preliminary)/i.test(line))))continue;
   if(kind==='flash'&&!flash&&!early)continue;
   const value=Number(kind==='flash'&&early?early[1]:v[1]);
   if(!found.has(date))found.set(date,{date,metric,value,release:kind,threshold:50,sourceUrl,verification:'secondary',retrievedAt:new Date().toISOString(),seasonallyAdjusted:true,...(published?{publishedAt:published}:{}),note:'公開報導轉述，非官方原文'});
   else if(found.get(date).value!==value)throw Error('同月同一版本報導數值矛盾');
  }
 }
 if(!found.size)throw Error('缺少可驗證的 S&P 月份或版本');
 return [...found.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
export async function fetchSPPublic(kind,fetcher=fetch){
 const results=await Promise.allSettled(Object.entries(endpoints).map(async([metric,url])=>{const response=await fetcher(url,{signal:AbortSignal.timeout(18000)});if(!response.ok)throw Error('公開來源 HTTP '+response.status);return parseSPPublicPage(await response.text(),metric,url,kind)}));
 const rows=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
 // All three headline series must pass, so partial errors cannot look like a complete update.
 if(results.some(r=>r.status!=='fulfilled'))throw Error(`S&P ${kind==='final'?'終值':'初值'}公開來源僅 ${rows.length}/3 通過格式檢查，保留原資料`);
 const newest=results.map(r=>r.value[0].date);
 if(new Set(newest).size!==1)throw Error('三項 S&P 最新月份不一致');
 return rows.filter(r=>rows.filter(a=>a.date===r.date).length===3);
}
