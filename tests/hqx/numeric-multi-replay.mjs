import {sandbox} from './harness.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const base=resolve(process.argv[2]),old=(await import(base+'/tests/hqx/harness.mjs')).sandbox('Archive');
const now=sandbox('Archive');
const set=new Map();
for(const dir of process.argv.slice(3)){
 for(const f of readdirSync(resolve(dir),{recursive:true}).filter(f=>f.endsWith('.json'))){
  const raw=readFileSync(join(resolve(dir),f),'utf8');
  let b;try{b=JSON.parse(raw)}catch{continue}
  if(b.game!=='红墙序'||!b.moves||!b.checksum)continue;
  set.set(b.checksum,raw);
 }
}
let open=0,plans=0,cases=0,pack3=0;const fail=[];
for(const raw of set.values()){
 try{
  const a=old.Archive.rebuilt(raw),b=now.Archive.rebuilt(raw);
  const {numericAt,...progress}=b.session;
  assert.equal(numericAt,a.moves.length);
  assert.deepEqual(progress,a.session);
  assert.deepEqual(a.moves,b.moves);
  assert.deepEqual(now.Archive.rebuilt(now.Archive.encode(b.session,b.moves)),b);
  if(a.session.scene)open++;
  if(a.session.plans.some(p=>['pending','draft'].includes(p.status)))plans++;
  if(a.session.cases.some(c=>!c.closed))cases++;
  if(JSON.parse(raw).storyPack3At!==undefined)pack3++;
 }catch(e){fail.push({checksum:JSON.parse(raw).checksum,reason:e.message.slice(0,500)})}
}
console.log(JSON.stringify({saves:set.size,open,plans,cases,pack3,fail}));
assert(set.size>0&&!fail.length);
