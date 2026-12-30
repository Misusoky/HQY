// 给交接验收用的普通速度长档。从十八岁跨年五十二次，对照五十岁首个归宿和七十岁自动收卷。
import {lifespan} from './lifespan.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';

assert(process.argv[2],'用法 node tests/hqx/yearbook.mjs <回归结果目录>');
const out=resolve(process.argv[2],'saves/yearbook');
mkdirSync(out,{recursive:true});
const {g,summary,ageSave,final}=lifespan(57,false,true);
const {Archive}=g.api;
assert.equal(JSON.parse(ageSave).summary.end,'');
assert.equal(JSON.parse(final).summary.end,'age');
assert.equal(g.s.protagonist.age,70);
assert.equal(g.s.roster.length,60);
const time=performance.now();
const {session:s,moves}=Archive.rebuilt(final);
const elapsed=Math.round(performance.now()-time);
assert.equal(Archive.encode(s,moves),final);
for(const key of ['protagonist','heirs','roster','rankProg','cases','events','butterflyEnd','random','inventory'])
  assert.deepEqual(s[key],g.s[key],key);
assert.deepEqual(s.npcLife.bonds,g.s.npcLife.bonds);
const result={...summary,bytes:Buffer.byteLength(final),elapsed};
writeFileSync(join(out,'at-fifty.json'),ageSave);
writeFileSync(join(out,'at-seventy.json'),final);
writeFileSync(join(out,'yearbook.json'),JSON.stringify(result,null,2)+'\n');
console.log(result);
