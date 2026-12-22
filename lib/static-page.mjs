import {renderPage} from './api.mjs';

// The dashboard was written for a server with write APIs. A static host has none, so
// each control that would call one is swapped here. Every edit must match exactly once:
// a changed dashboard.html fails the build instead of shipping a dead button.
const edits=actionsUrl=>[
 // The topbar's Ask and Publish buttons only work inside ChatGPT.
 ['<title>','<meta name="robots" content="noindex">\n<style>.dashboard-ask-button,.dashboard-publish-button{display:none!important}</style>\n<title>'],
 ["fetch('/api/status',{cache:'no-store'})","fetch('status.json',{cache:'no-store'})"],
 ["async function refresh(){if(refreshLock.current)return;","async function refresh(){window.open("+JSON.stringify(actionsUrl)+",'_blank','noopener');return;"],
 ["children: busy?'更新中…':'↻ 更新資料'})","title:'開啟 GitHub，按 Run workflow 即可立即更新（需登入擁有者帳號）',children:'↻ 手動更新（GitHub）'})"],
 [`, jsxRuntime.jsx('button', { disabled: busy||vintage!=='live', onClick: reanalyze, children: "重新分析"})`,''],
 [`, jsxRuntime.jsxs('label', { className: "ec-file", children: ["匯入資料 JSON" , jsxRuntime.jsx('input', { type: "file", accept: "application/json,.json", disabled: busy, onChange: importFile,})]})`,'']
];

export function staticPage(template,state,actionsUrl){
 let html=template;
 for(const [from,to] of edits(actionsUrl)){
  const n=html.split(from).length-1;
  if(n!==1)throw Error('dashboard.html 預期 1 處，找到 '+n+' 處：'+from.slice(0,80));
  html=html.replace(from,()=>to);
 }
 return renderPage(html,state);
}
