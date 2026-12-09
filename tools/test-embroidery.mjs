import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const env=vm.createContext({});
for(const f of ['content','rules','embroidery'])vm.runInContext(readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8'),env);
const run=expr=>vm.runInContext(expr,env);
const {patterns,tracker}=run('Embroidery');
const line=Array.from({length:61},(_,i)=>({x:30+i*3,y:70}));

test('十种不同的单笔针样；直线、快速采样和抬手续绣都能保住品质',()=>{
  assert.equal(patterns.length,10);
  assert.equal(new Set(patterns.map(p=>p.d)).size,10);
  const exact=tracker(line);
  for(let i=0;i<line.length;i+=6){
    exact.contact(line[i]);
    if(i===30){exact.lift();exact.contact(line[i]);}
  }
  assert.equal(exact.result().coverage,1);
  assert.equal(exact.result().penalty,0);
  const wobble=tracker(line);
  for(let i=0;i<line.length;i++)wobble.contact({...line[i],y:line[i].y+(i%2?5:-5)});
  assert.equal(wobble.result().penalty,0);
});

test('跳到尾端不能代替走针，偏离或漏绣只降一档，重走会清空记录',()=>{
  const skip=tracker(line);
  skip.contact(line[0]);skip.lift();skip.contact(line.at(-1));
  assert.equal(skip.result().coverage,0);assert.equal(skip.result().penalty,1);
  const off=tracker(line);
  off.contact(line[0]);off.contact({x:30,y:140});off.contact({x:210,y:140});off.contact(line.at(-1));
  assert.equal(off.result().penalty,1);
  off.reset();line.forEach(off.contact);
  assert.equal(off.result().penalty,0);
  assert.equal(run("embroideryQuality({materials:[{tier:4}],energy:50},{penalty:0},80)"),'绝品');
  assert.equal(run("embroideryQuality({materials:[{tier:4}],energy:50},{penalty:1},80)"),'珍品');
  assert.equal(run("embroideryQuality({materials:[{tier:1}],energy:10},{penalty:1},5)"),'粗陋');
});
