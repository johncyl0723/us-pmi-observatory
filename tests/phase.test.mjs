import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {siteData,vintages} from '../lib/site-data.mjs';
import {PHASES,phaseOf,fromPmi,at,lastMonth,since} from '../site/phase.mjs';
const S=(...v)=>({start:0,v}),flat=(n,x)=>Array(n).fill(x);
test('direction of demand and inventory gives the four phases; flat counts as falling',()=>{
 assert.deepEqual([[1,1],[-1,1],[-1,-1],[1,-1],[0,0]].map(([d,g])=>PHASES[phaseOf(d,g)]),['主動補庫存','被動補庫存','主動去庫存','被動去庫存','主動去庫存']);
});
test('a phase changes only after two months running',()=>{
 const up=Array.from({length:12},(_,i)=>40+i),c=fromPmi(S(...up,30,60),S(...up,51,52));
 assert.equal(c.raw.v[12],2);assert.equal(c.phase.v[12],1);
 const d=fromPmi(S(...up,30,30),S(...up,52,53));assert.equal(d.phase.v[12],1);assert.equal(d.phase.v[13],d.raw.v[13]);assert.equal(d.phase.v[13],2);
 assert.equal(since(d,13),13);assert.equal(lastMonth(d),13);
});
test('a flat average reads as exactly no change',()=>assert.equal(fromPmi(S(...flat(12,50.1)),S(...flat(12,49.7))).dd.v[11],0));
test('site data carries ISM history, prefers the state and stops at the snapshot month',()=>{
 const state=JSON.parse(readFileSync('state/state.json'));
 for(const v of [undefined,...vintages(state)]){const d=siteData(state,v),h=d.find(o=>o.id==='ismh'),m=d.find(o=>o.id==='pmi_m').m;
  for(const k of ['new_orders','inventories']){assert.equal(h[k].start+h[k].v.length-1,Math.max(...Object.keys(m.headline).map(Number)));assert.ok(h[k].v.every(x=>x!=null));for(const [i,r] of Object.entries(m[k]))assert.equal(at(h[k],+i),r[0])}}
});
