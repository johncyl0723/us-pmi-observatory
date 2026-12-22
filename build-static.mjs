// Writes the publishable site to dist/: the page in site/, its data, and one file per saved version.
import {readFileSync,writeFileSync,mkdirSync,rmSync,cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {summary} from './lib/core.mjs';
import {siteData,vintages} from './lib/site-data.mjs';

const at=p=>fileURLToPath(new URL(p,import.meta.url));
const state=JSON.parse(readFileSync(at('state/state.json'),'utf8'));
const repo=process.env.GITHUB_REPOSITORY||'johncyl0723/us-pmi-observatory';
rmSync(at('dist'),{recursive:true,force:true});
mkdirSync(at('dist/v'),{recursive:true});
cpSync(at('site'),at('dist'),{recursive:true});
const page=readFileSync(at('site/index.html'),'utf8');
if(page.split('@@RUN@@').length!==2)throw Error('site/index.html 應有一處 @@RUN@@');
writeFileSync(at('dist/index.html'),page.replace('@@RUN@@',()=>`https://github.com/${repo}/actions/workflows/update.yml`));
const old=vintages(state);
for(const v of old)writeFileSync(at(`dist/v/${v.id}.json`),JSON.stringify(siteData(state,v)));
writeFileSync(at('dist/data.json'),JSON.stringify([...siteData(state),{id:'vintages',list:old.map(({id,label})=>({id,label}))}]));
writeFileSync(at('dist/status.json'),JSON.stringify(summary(state)));
console.log(`dist/ 版本 ${state.revision}，歷史版本 ${old.length} 份`);
