// Prints due=true when no successful refresh has happened since the last 01:00 in Taipei (17:00 UTC).
// A run in which every source failed does not count, so the next backup slot tries again.
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';

const slot=t=>Math.floor((new Date(t).getTime()+7*3600000)/86400000);
export const isDue=(last,now=Date.now())=>!last?.passed?.length||slot(last.when)<slot(now);

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const file=fileURLToPath(new URL('state/state.json',import.meta.url));
 console.log('due='+isDue(JSON.parse(readFileSync(file,'utf8')).lastRefresh));
}
