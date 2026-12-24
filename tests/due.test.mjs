import test from 'node:test';
import assert from 'node:assert/strict';
import {isDue} from '../due.mjs';
const at=when=>({when,passed:['ISRATIO']});
test('backup schedules refresh once per Taipei morning',()=>{
 const now='2026-12-23T01:17:00Z';
 assert.equal(isDue(at('2026-12-22T15:45:40Z'),now),true);
 assert.equal(isDue(at('2026-12-22T17:20:00Z'),now),false);
 assert.equal(isDue({when:'2026-12-22T23:50:00Z',passed:[]},now),true);
 assert.equal(isDue(null,now),true);
});
