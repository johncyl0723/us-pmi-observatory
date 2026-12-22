import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {initial,operate,ids,mergeSeries} from '../lib/core.mjs';
import {parseSPPublicPage} from '../lib/sp-source.mjs';
import {pullSource} from '../lib/economic-source.mjs';
import {renderPage} from '../lib/api.mjs';
import {staticPage} from '../lib/static-page.mjs';
const seed=JSON.parse(readFileSync('tests/seed.json')),s=initial(seed),q=seed.queries;
const html=readFileSync('dashboard.html','utf8');
const fail=async()=>{throw Error('unavailable')};
test('seed and seven sections',()=>{
 assert.equal(Object.keys(q).length,44);assert.equal(Object.values(q).reduce((n,t)=>n+t.rows.length,0),14601);assert.equal(ids.length,41);
 assert.equal(s.analysis.pmi_m.value,55.5);assert.equal(s.analysis.pmi_s.value,54.5);
 for(const t of ['本月總覽','PMI 分項復盤','雙機構交叉驗證','庫存與需求','庫存週期判讀','成衣業驗證','資料中心'])assert.ok(html.includes(t));
});
test('FRED CSV and partial refresh preserve failures',async()=>{
 const rows=await pullSource('ISRATIO',async()=>new Response('observation_date,ISRATIO\n2026-08-01,1.33\n2026-09-01,1.35'));
 const n=await operate(s,'refresh',[],id=>id==='ISRATIO'?rows:fail());
 assert.equal(n.data.queries.ISRATIO.rows.at(-1).value,1.35);assert.equal(n.lastRefresh.passed.length,1);
 assert.deepEqual(n.data.queries.pmi_m,q.pmi_m);assert.equal(n.data.queries.analysis_history.rows.length,1);
});
test('whole source failure recorded without replacing prior values',async()=>{
 const n=await operate(s,'refresh',[],fail);assert.equal(n.lastRefresh.passed.length,0);
 assert.equal(n.data.queries.analysis_history.rows.length,0);for(const id of ids)assert.deepEqual(n.data.queries[id],q[id]);
});
test('complete refresh simulation using unchanged baseline',async()=>{
 const n=await operate(s,'refresh',[],id=>q[id].rows.filter(r=>r.date===q[id].rows.map(t=>t.date).sort().at(-1)));
 assert.deepEqual(n.lastRefresh.issues,{});assert.equal(n.lastRefresh.passed.length,41);assert.equal(n.lastRefresh.changed.length,0);
});
test('new ISM figures change cycle, old value preserved in history',async()=>{
 const rows=q.pmi_m.rows.filter(r=>r.date==='2026-10-01').map(r=>({...r,date:'2026-11-01',value:r.metric==='new_orders'?45.5:r.metric==='headline'?53.5:r.value}));
 const n=await operate(s,'refresh',[],id=>id==='pmi_m'?rows:fail());
 assert.notEqual(n.analysis.stage.stage,s.analysis.stage.stage);assert.equal(n.analysis.pmi_m.value,53.5);
 assert.deepEqual(JSON.parse(n.data.queries.analysis_history.rows[0].payload).pmi_m,q.pmi_m);
});
test('invalid, stale and mixed data rejected',()=>{
 for(const a of [[],[{date:'2026-02-01',value:0}],[{date:'2026-13-01',value:1}],[{date:'2026-10-01',value:NaN}]])assert.throws(()=>mergeSeries('ISRATIO',q.ISRATIO.rows,a));
 assert.throws(()=>mergeSeries('sp_final',q.sp_final.rows,q.sp_flash.rows));
 assert.throws(()=>mergeSeries('pmi_m',q.pmi_m.rows,[{date:'2026-10-01',metric:'headline',value:9}]));
});
test('eight retained snapshots and executable browser scripts',async()=>{
 let n=s;for(let i=0;i<9;i++)n=await operate(n,'analyze');
 assert.equal(n.data.queries.analysis_history.rows.length,8);
 const page=renderPage(html,n);assert.doesNotMatch(page,/@@(REV|DATA|STATUS)@@/);
 const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,2);
 for(const m of scripts)new Script(m[1]);
});
test('S&P flash, prior-month revision and year boundary are distinct',()=>{
 const html='<div class="comment more">S&P Global US Composite PMI for December was revised down to 53.7 from a preliminary estimate of 54.6.</div><small class="te-stream-date">2026-01-03</small>';
 const read=kind=>parseSPPublicPage(html,'composite_output','https://example.org',kind)[0];
 assert.equal(read('final').date,'2025-12-01');assert.equal(read('final').value,53.7);assert.equal(read('flash').value,54.6);
 assert.throws(()=>parseSPPublicPage('S&P Global Flash US Composite PMI fell to 52.5 in October 2026.','composite_output','https://example.org','final'));
});
test('saved state has every series',()=>{
 const now=JSON.parse(readFileSync('state/state.json'));
 assert.deepEqual(Object.keys(now.data.queries).sort(),Object.keys(q).sort());
});
test('static page has no server-only controls',()=>{
 const page=staticPage(html,s,'https://example.org/run');
 assert.doesNotMatch(page,/@@(REV|DATA|STATUS)@@/);
 assert.ok(page.includes("fetch('status.json'")&&page.includes('手動更新（GitHub）')&&page.includes('"https://example.org/run"'));
 assert.ok(!page.includes('匯入資料 JSON')&&!page.includes('onClick: reanalyze'));
 for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
 assert.throws(()=>staticPage(html.replace('↻ 更新資料','x'),s,'https://example.org/run'));
});
test('month menu ignores log dates; tabs leave the atlas; comparison opens on a shared month',()=>{
 assert.ok(html.includes("!['refresh_log','analysis_history'].includes(id)"));
 assert.ok(html.includes("closest?.('.dashboard-tab')"));
 assert.ok(html.includes("auto: asof==='latest'")&&html.includes('auto&&sharedMonth?sharedMonth:selectedEnd'));
 assert.ok(!html.includes('進口資料尚待串接'));
});
