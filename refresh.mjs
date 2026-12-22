// Pulls every source once, re-runs the rule-based analysis and saves state/state.json.
// Exit code 2 means every source failed; earlier values are still kept.
import {readFileSync,writeFileSync,renameSync,appendFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {operate,ids} from './lib/core.mjs';
import {updateIndustry} from './lib/industry.mjs';

const file=fileURLToPath(new URL('state/state.json',import.meta.url));
const saved=JSON.parse(readFileSync(file,'utf8'));
const next=await operate(saved,'refresh');
const lists=await updateIndustry(next,saved.industry);
next.industry=lists.industry;
writeFileSync(file+'.tmp',JSON.stringify(next));
renameSync(file+'.tmp',file);

const {passed,changed,issues,status}=next.lastRefresh,{pmi_m,pmi_s,stage}=next.analysis;
const report=[
 `### ${status}：${passed.length}/${ids.length} 組通過，${changed.length} 組異動`,
 `- ISM 製造業 ${pmi_m.date.slice(0,7)}：${pmi_m.value}`,
 `- ISM 服務業 ${pmi_s.date.slice(0,7)}：${pmi_s.value}`,
 `- 庫存階段：${stage.stage}`,
 `- 異動：${changed.join('、')||'無'}`,
 `- ISM 產業名單：${lists.issue?'未更新，'+lists.issue:lists.added?'新增 '+lists.added:'沒有新月份'}`,
 ...Object.entries(issues).map(([id,why])=>`- 保留舊值 ${id}：${why}`)
].join('\n')+'\n';
console.log(report);
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report);
if(Object.keys(issues).length&&process.env.GITHUB_ACTIONS)console.log('::warning::'+Object.keys(issues).length+' 組來源未通過，沿用舊值：'+Object.keys(issues).join(', '));
if(!passed.length)process.exitCode=2;
