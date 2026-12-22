import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INDUSTRIES as I,parseIndustries,updateIndustry} from '../lib/industry.mjs';
import {siteData,vintages} from '../lib/site-data.mjs';
const state=JSON.parse(readFileSync('state/state.json')),want=state.industry;
const W=['no','one','two','three','four','five','six','seven','eight','nine'];
const n=a=>W[a.length]??a.length,l=a=>a.map((c,i)=>(i&&i===a.length-1?'and ':'')+I[c].replace('&','&amp;')).join('; ');
// Sentence shapes copied from the October and November 2026 reports.
const report=(d,m)=>{const only=(a,one,many)=>a.length===1?`The only industry ${one} in ${m} is ${l(a)}.`:`The ${n(a)} industries ${many}: ${l(a)}.`;
 return `<p>The ${n(d.headline[0])} manufacturing industries reporting growth in ${m} &mdash; listed in order &mdash; are: ${l(d.headline[0])}. The ${n(d.headline[1])} industries reporting a contraction in ${m} are: ${l(d.headline[1])}.</p>
<p>The ${n(d.new_orders[0])} manufacturing industries that reported growth in new orders in ${m}, in order, are: ${l(d.new_orders[0])}. ${only(d.new_orders[1],'reporting a decline in new orders',`reporting a decline in new orders in ${m} are`)}</p>
<p>The ${n(d.production[0])} industries reporting growth in production during the month of ${m} — listed in order — are: ${l(d.production[0])}. The ${n(d.production[1])} industries that reported a decrease in production in ${m} are: ${l(d.production[1])}.</p>
<p>Of the 18 manufacturing industries, ${n(d.employment[0])} reported employment growth in ${m}, in the following order: ${l(d.employment[0])}. The ${n(d.employment[1])} industries reporting a decrease in employment in ${m} are: ${l(d.employment[1])}.</p>
<p>The ${n(d.supplier_deliveries[0])} manufacturing industries reporting slower supplier deliveries in ${m}, in order, are: ${l(d.supplier_deliveries[0])}. ${d.supplier_deliveries[1].length===1?`The only industry that reported supplier deliveries were faster in ${m} is ${l(d.supplier_deliveries[1])}.`:`Two industries (${l(d.supplier_deliveries[1])}) reported faster supplier deliveries in ${m}.`}</p>
<p>Of 18 manufacturing industries, the ${n(d.inventories[0])} reporting higher inventories in ${m} — in the following order — are: ${l(d.inventories[0])}. The ${n(d.inventories[1])} industries reporting lower inventories in ${m} are: ${l(d.inventories[1])}.</p>
<p>${d.customers_inventories[0].length?`Two industries (${l(d.customers_inventories[0])}) reported that customers&rsquo; inventories were too high in ${m}.`:`No industry reported that customers’ inventories were too high in ${m}.`} The ${n(d.customers_inventories[1])} industries reporting customers' inventories as too low in ${m}, in order, are: ${l(d.customers_inventories[1])}.</p>
<p>In ${m}, the ${n(d.prices[0])} industries that reported paying increased prices for raw materials, in order, are: ${l(d.prices[0])}. ${d.prices[1].length?`The only industry that reported paying decreased prices for raw materials in ${m} is ${l(d.prices[1])}.`:`No industries reported paying decreased prices for raw materials in ${m}.`}</p>
<p>The ${n(d.backlog[0])} industries reporting higher backlogs in ${m} are: ${l(d.backlog[0])}. The ${n(d.backlog[1])} industries reporting lower backlogs in ${m} are: ${l(d.backlog[1])}.</p>
<p>Of the 18 manufacturing industries, the ${n(d.new_export_orders[0])} that reported growth in new export orders in ${m} are: ${l(d.new_export_orders[0])}. The ${n(d.new_export_orders[1])} industries that reported a decrease in new export orders in ${m} — in the following order — are: ${l(d.new_export_orders[1])}.</p>
<p>The ${n(d.imports[0])} industries reporting higher imports in ${m} are: ${l(d.imports[0])}. The ${n(d.imports[1])} industries that reported lower volumes in ${m} are: ${l(d.imports[1])}.</p>`};
test('industry lists are read in ISM order, including one, two and zero industries',()=>{
 assert.deepEqual(parseIndustries(report(want['2026-11'],'November'),'2026-11'),want['2026-11']);
 assert.deepEqual(parseIndustries(report(want['2026-10'],'October'),'2026-10'),want['2026-10']);
});
test('a list that disagrees with its stated count is refused',()=>{
 assert.throws(()=>parseIndustries(report(want['2026-11'],'November').replace('Primary Metals; ',''),'2026-11'),/不完整/);
});
test('a failed report keeps the saved lists',async()=>{
 const saved={'2026-10':want['2026-10']};
 const bad=await updateIndustry(state,saved,async()=>new Response('x',{status:503}));assert.deepEqual(bad.industry,saved);assert.match(bad.result,/503/);
 const now=structuredClone(state);now.data.queries.pmi_m.rows=now.data.queries.pmi_m.rows.filter(r=>r.date<='2026-11-01');
 const live=async()=>new Response(report(want['2026-11'],'November'));
 const added=await updateIndustry(now,saved,live);assert.match(added.result,/已新增/);assert.deepEqual(added.industry['2026-11'],want['2026-11']);
 assert.match((await updateIndustry(now,want,live)).result,/核對一致/);
});
test('site data carries every series and the industry lists',()=>{
 const d=siteData(state);assert.deepEqual(d.find(o=>o.id==='industry').ind,want);
 for(const o of d.filter(o=>o.v)){assert.ok(o.v.at(-1)!=null&&o.url,o.id)}
});
test('a saved version shows only what was known then',()=>{
 for(const v of vintages(state)){const d=siteData(state,v),last=Math.max(...Object.keys(d.find(o=>o.id==='pmi_m').m.headline).map(Number));
  for(const m of Object.keys(d.find(o=>o.id==='industry').ind))assert.ok(Number(m.slice(0,4))*12+Number(m.slice(5))-1<=last)}
});
test('page script parses and has one update link',async()=>{
 const page=readFileSync('site/index.html','utf8'),code=page.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
 new (Object.getPrototypeOf(async()=>{}).constructor)(code);assert.equal(page.split('@@RUN@@').length,2);assert.ok(!page.includes('樣稿'));
});
