// Reads which of the 18 manufacturing industries ISM lists as up or down, in ISM's order.
// A list is kept only when its length equals the count ISM states in the same sentence.
export const INDUSTRIES={
 CE:'Computer & Electronic Products',MA:'Machinery',EL:'Electrical Equipment, Appliances & Components',TR:'Transportation Equipment',FM:'Fabricated Metal Products',
 ME:'Primary Metals',CH:'Chemical Products',PL:'Plastics & Rubber Products',PA:'Paper Products',WD:'Wood Products',NM:'Nonmetallic Mineral Products',PC:'Petroleum & Coal Products',
 FB:'Food, Beverage & Tobacco Products',FU:'Furniture & Related Products',TM:'Textile Mills',AP:'Apparel, Leather & Allied Products',PR:'Printing & Related Support Activities',MI:'Miscellaneous Manufacturing'};
// [metric, up, down]; tested against the sentence with the industry names removed.
const RULES=[
 ['new_export_orders',/(growth|increase) in new export orders/,/(decrease|decline) in new export orders/],
 ['new_orders',/(growth|increase) in new orders/,/(decline|decrease) in new orders/],
 ['production',/(growth|increase) in production/,/(decrease|decline) in production/],
 ['employment',/employment growth|(growth|increase) in employment/,/(decrease|decline) in employment/],
 ['supplier_deliveries',/slower supplier deliveries|supplier deliveries (were|as) slower/,/faster supplier deliveries|supplier deliveries (were|as) faster/],
 ['customers_inventories',/customers' inventories (as|were) too high/,/customers' inventories (as|were) too low/],
 ['inventories',/higher inventories/,/lower inventories/],
 ['prices',/paying increased prices/,/paying decreased prices/],
 ['backlog',/higher backlogs?/,/lower backlogs?/],
 ['imports',/higher (imports|volumes)|(growth|increase) in imports/,/lower (imports|volumes)|(decrease|decline) in imports/],
 ['headline',/industries reporting growth in [a-z]+ (—|–|-|are|in )|industry reporting growth in [a-z]+ (is|was)/,/reporting (a )?contraction in/]];
const WORDS=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen'];
const text=html=>String(html).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,' ').replace(/<\/(p|div|h\d|li|td|tr|table)>/gi,' ¶ ').replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;|&#38;/gi,'&').replace(/&rsquo;|&#8217;|&#39;|’/gi,"'").replace(/&mdash;|&#8212;/gi,'—').replace(/&ndash;|&#8211;/gi,'–').replace(/[®™]|&reg;/gi,'').replace(/\s+/g,' ');
// ISM writes "Of the 18 manufacturing industries, eight reported…": the 18 is the total, not the count.
const stated=s=>{const t=s.replace(/of (the )?18 (manufacturing )?industries,?/i,'').toLowerCase();if(/\bonly industry\b/.test(t))return 1;
 const m=t.match(/\b(\d{1,2}|[a-z]+)\s+(?:manufacturing )?(?:industr(?:y|ies)|that reported|reported|reporting)\b/g)??[];
 for(const x of m){const w=x.split(' ')[0],n=/^\d/.test(w)?Number(w):WORDS.indexOf(w);if(n>=0)return n}return null};

export function parseIndustries(html,month){
 const out={},name=new Date(month+'-15T00:00:00Z').toLocaleString('en-US',{month:'long',timeZone:'UTC'});
 for(const s of text(html).split(/¶|\.(?=\s|$)/)){
  if(!/industr(y|ies)/i.test(s)||!s.includes(name))continue;
  const found=Object.entries(INDUSTRIES).map(([id,n])=>[id,s.indexOf(n)]).filter(a=>a[1]>=0).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
  let bare=s;for(const n of Object.values(INDUSTRIES))bare=bare.replace(n,'');bare=bare.replace(/\s+/g,' ');
  const low=bare.toLowerCase(),n=stated(bare);if(n===null||n!==found.length)continue;
  for(const [k,up,down] of RULES){const j=up.test(low)?0:down.test(low)?1:-1;if(j<0)continue;(out[k]??=[null,null])[j]??=found;break}
 }
 const missing=RULES.flatMap(([k])=>[0,1].filter(j=>!out[k]?.[j]).map(j=>k+(j?' 減少':' 增加')));
 if(missing.length)throw Error('產業名單不完整：'+missing.join('、'));
 for(const [k,[u,d]] of Object.entries(out))if(u.some(c=>d.includes(c)))throw Error('產業同時列為增加與減少：'+k);
 return out;
}
// Reads the newest report every run, so corrections are picked up; a failure keeps what is already saved.
export async function updateIndustry(state,saved={},fetcher=fetch){
 const last=state.data.queries.pmi_m.rows.filter(r=>r.metric==='headline').sort((a,b)=>a.date.localeCompare(b.date)).at(-1),month=last?.date.slice(0,7);
 const url=state.data.queries.pmi_m.rows.find(r=>r.date===last?.date&&r.sourceUrl)?.sourceUrl;
 if(!url)return {industry:saved,result:'未更新，沒有報告網址'};
 try{
  const r=await fetcher(url);if(!r.ok)throw Error('報告回應 '+r.status);
  const lists=parseIndustries(await r.text(),month),had=saved[month],same=had&&Object.keys(lists).every(k=>JSON.stringify(lists[k])===JSON.stringify(had[k]));
  return {industry:same?saved:{...saved,[month]:lists},result:month+(same?' 核對一致':had?' 已更正':' 已新增')};
 }catch(e){return {industry:saved,result:`未更新，${month} ${e.message}`}}
}
