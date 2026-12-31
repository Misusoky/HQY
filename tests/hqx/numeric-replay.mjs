// 参数是未改动的 3f34303 工作树。逐字段比对，忽略的只有新增版本边界。
import {sandbox} from './harness.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]),old=(await import(root+'/tests/hqx/harness.mjs')).sandbox('Archive');
const t=sandbox('Archive');
let saves=0,plans=0,cases=0;
for(const f of readdirSync(root+'/验收存档',{recursive:true}).filter(f=>f.endsWith('.json'))){
 const raw=readFileSync(root+'/验收存档/'+f,'utf8');
 if(!JSON.parse(raw).moves)continue;
 const a=old.Archive.rebuilt(raw),b=t.Archive.rebuilt(raw);
 const {numericAt,...progress}=b.session;
 assert.equal(numericAt,a.moves.length);
 assert.deepEqual(progress,a.session);
 assert.deepEqual(a.moves,b.moves);
 assert.deepEqual(t.Archive.rebuilt(t.Archive.encode(b.session,b.moves)),b);
 saves++;
 if(progress.plans.some(p=>['pending','draft'].includes(p.status)))plans++;
 if(progress.cases.some(c=>!c.closed))cases++;
}
assert(saves&&plans&&cases);
console.log({saves,plans,cases});
