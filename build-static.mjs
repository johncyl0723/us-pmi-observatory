// Writes the publishable site to dist/.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {summary} from './lib/core.mjs';
import {staticPage} from './lib/static-page.mjs';

const at=p=>fileURLToPath(new URL(p,import.meta.url));
const state=JSON.parse(readFileSync(at('state/state.json'),'utf8'));
const repo=process.env.GITHUB_REPOSITORY||'johncyl0723/us-pmi-observatory';
mkdirSync(at('dist'),{recursive:true});
writeFileSync(at('dist/index.html'),staticPage(readFileSync(at('dashboard.html'),'utf8'),state,`https://github.com/${repo}/actions/workflows/update.yml`));
writeFileSync(at('dist/status.json'),JSON.stringify(summary(state)));
console.log('dist/ 版本 '+state.revision);
