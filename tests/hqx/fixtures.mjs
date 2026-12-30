// 复现存档只经由正式命令构造。没有直接填入人物、物品、开案或晋位的测试开关。
import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {splitCase} from './cases.mjs';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';

export function saveText(g){
  const b=g.api.Archive.encode(g.s,g.history);
  const replay=g.api.Archive.rebuilt(b);
  assert.equal(replay.session.random,g.s.random);
  assert.deepEqual(replay.session.events,g.s.events);
  return b;
}
export function caseSteps(){
  const found=splitCase(),g=driver(found.seed,{},'Archive');
  let early,ask;
  for(const step of found.archive){
    g.d(...step);
    if(g.s.scene||g.s.at!=='home')continue;
    const c=g.s.cases.find(row=>row.id===found.id);
    if(!c?.view||c.view.by||c.closed)continue;
    if(early)continue;
    early=saveText(g);
    ask={id:c.id,actor:g.api.actorName(c.by),victim:g.api.actorName(c.target),turn:g.s.turn};
  }
  const proof=saveText(g);
  g.go('palaceOffice');
  const submit=saveText(g);
  return {early,proof,submit,ask,found};
}
if(direct(import.meta.url)){
  const dir=process.argv[2];
  if(dir)mkdirSync(dir,{recursive:true});
  const {ask,found,...files}=caseSteps();
  console.log(ask,found.id,found.at,found.by,found.target);
  if(dir)for(const [key,data] of Object.entries(files))if(data)writeFileSync(join(dir,key+'.json'),data);
}
