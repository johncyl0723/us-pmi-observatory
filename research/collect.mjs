// Probe: how far back does the PR Newswire directory go, and which FRED ids exist?
import {writeFileSync} from 'node:fs';
const out=[],sleep=t=>new Promise(r=>setTimeout(r,t));
for(const n of [1,2,3,5,8,12,20]){const u=`https://www.prnewswire.com/news/institute-for-supply-management/?page=${n}&pagesize=100`;
 try{const r=await fetch(u),t=await r.text(),l=[...new Set([...t.matchAll(/href=["'](\/news-releases\/[a-z0-9-]+\.html)["']/gi)].map(m=>m[1]))];out.push({n,status:r.status,count:l.length,first:l.slice(0,4),last:l.slice(-4),pmi:l.filter(x=>/pmi|report-on-business/.test(x)).length})}catch(e){out.push({n,e:String(e)})}await sleep(800)}
const ids=[];for(const c of ['31S','32S','33S','34S','35S','36S','37S','39S'])ids.push(`A${c}NO`,`A${c}TI`);
for(const c of ['11S','12S','13S','14S','15S','16S','21S','22S','23S','24S','25S','26S','27S'])ids.push(`A${c}NO`,`A${c}VS`,`A${c}TI`);
for(const c of ['331','332','333','334','335','336','325','326','322','321','327','324','311A2','337','313A4','315A6','323','339'])ids.push(`IPG${c}S`);
ids.push('AMTMNO','AMXTNO','ADXTNO','ANXANO','IPMAN','AMTMTI','PPIDGS');
const fred={};for(const id of ids){try{const r=await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`);const t=await r.text(),L=t.trim().split('\n');fred[id]=r.ok&&/observation_date/.test(L[0])?[L.length-1,L[1],L.at(-1)]:r.status}catch(e){fred[id]=String(e)}await sleep(150)}
writeFileSync('research/probe.json',JSON.stringify({out,fred},null,1));
