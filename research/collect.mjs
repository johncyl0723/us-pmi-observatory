// Collects derived facts only: industry codes per sentence, index tables, and public FRED series.
import {writeFileSync} from 'node:fs';
import {INDUSTRIES} from '../lib/industry.mjs';
const sleep=t=>new Promise(r=>setTimeout(r,t)),B='https://www.prnewswire.com';
const get=async u=>{for(let i=0;;i++){try{const r=await fetch(u);if(r.ok)return await r.text();console.log(r.status,u.slice(0,110));if(r.status===404||i>2)throw Error(r.status)}catch(e){if(i>2)throw e}await sleep(15000*(i+1))}};
const clean=h=>String(h).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,' ').replace(/<\/(p|div|h\d|li|td|tr|table)>/gi,' ¶ ').replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;|&#38;/gi,'&').replace(/&rsquo;|&#8217;|&#39;|’/gi,"'").replace(/&mdash;|&#8212;/gi,'—').replace(/&ndash;|&#8211;/gi,'–').replace(/&#174;|&reg;|&#8482;|[®™]/gi,'').replace(/\s+/g,' ');
console.log((await get(B+'/robots.txt')).slice(0,1500));
const links=[];for(let n=1;n<=7;n++){const t=await get(`${B}/news/institute-for-supply-management/?page=${n}&pagesize=100`);for(const m of t.matchAll(/href=["'](\/news-releases\/[a-z0-9-]+\.html)["']/gi))if(!links.includes(m[1]))links.push(m[1]);await sleep(2000)}
const want=links.filter(l=>/manufacturing/.test(l)&&/report/.test(l)&&!/non-manufacturing|services|hospital/.test(l));
const M='january february march april may june july august september october november december'.split(' ');
async function one(l){const h=await get(B+l),t=clean(h),o={url:l};
 const d=t.match(/([A-Z][a-z]{2,8})\.? (\d{1,2}), (20\d{2})[^¶]{0,12}\/PRNewswire/);o.released=d?.[0].slice(0,30);o.title=clean(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]??'').slice(0,140);
 o.s=t.split(/¶|\.(?=\s|$)/).filter(s=>/industr(y|ies)/i.test(s)).map(s=>{const f=Object.entries(INDUSTRIES).map(([id,n])=>[id,s.indexOf(n)]).filter(a=>a[1]>=0).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);let b=s;for(const n of Object.values(INDUSTRIES))b=b.replace(n,'');return [f.join(' '),b.replace(/[;,\s]+/g,' ').trim().slice(0,170)]}).filter(a=>a[0]||/\b(no|only) (manufacturing )?industr/i.test(a[1]));
 o.t=[...h.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(m=>[...m[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(r=>[...r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>clean(c[1]).replace(/¶/g,'').trim().slice(0,40)))).map(T=>{const i=T.findIndex(r=>r.some(c=>/%/.test(c)&&/index|net|better|higher|slower|too|reporting/i.test(r.join(' '))));const rows=T.filter(r=>new RegExp('^('+M.map(m=>m.slice(0,3)).join('|')+')[a-z.]* (20)?\\d{2}','i').test(r[0]??''));return rows.length?[i>=0?T[i]:T[0],...rows]:null}).filter(Boolean);
 return o}
const out=[],bad=[];for(const l of want){try{out.push(await one(l))}catch(e){bad.push([l,String(e)]);if(bad.length>5)break}await sleep(1200)}
out.sort((a,b)=>want.indexOf(a.url)-want.indexOf(b.url));
writeFileSync('research/ism.json',JSON.stringify({bad,all:links.length,out},null,0));
const ids=['31','32','33','34','35','36','37'].map(c=>`A${c}SNO`).concat(['11','12','13','14','15','16','21','22','23','24','25','26','27','31','32','33','34','35','36','37','39'].flatMap(c=>[`A${c}SVS`,`A${c}STI`]),['331','332','333','334','335','336','325','326','322','321','327','324','311A2','337','313A4','315A6','323','339'].map(c=>`IPG${c}S`),['AMTMNO','AMXTNO','ADXTNO','AMTMVS','AMTMTI','IPMAN','PPIDGS','USREC','MNFCTRIRSA']);
const fred={};for(const id of ids){try{const t=await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`);fred[id]=Object.fromEntries(t.trim().split('\n').slice(1).map(r=>r.split(',')).filter(r=>r[0]>='2005'&&r[1]!=='').map(r=>[r[0].slice(0,7),+r[1]]))}catch(e){fred[id]=String(e)}await sleep(120)}
writeFileSync('research/fred.json',JSON.stringify(fred));
console.log(want.length,out.length,bad.length);
