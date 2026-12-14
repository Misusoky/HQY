import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src('js/studio-practice.js'),ctx);
const studio=vm.runInContext('StudioPractice',ctx);
test('新六艺都有入口，琴书与厨房不改',()=>{
  for(const skill of ['画','舞','莳花','歌','医术','骑射']) assert.equal(studio.has(skill),true);
  for(const skill of ['琴','书','棋','香道','女红','烹饪']) assert.equal(studio.has(skill),false);
  assert.match(src('index.html'),/studio-practice\.js\?v=164/);
  assert.match(src('sw.js'),/studio-practice\.js\?v=164/);
  assert.match(src('js/game.js'),/StudioPractice\.open\('骑射'/);
});
test('舞艺只认指定落点与交替用脚',()=>{
  const path=[0,1,2,5,4];
  assert.equal(studio.correctBeat(path,0,0,1,0),true);
  assert.equal(studio.correctBeat(path,0,0,2,0),false);
  assert.equal(studio.correctBeat(path,0,1,2,0),false);
  assert.equal(studio.correctBeat(path,0,1,2,1),true);
});
test('歌艺不接受少选、多选或错位气口',()=>{
  assert.equal(studio.checkSong([2,4],new Set([4,2])),true);
  assert.equal(studio.checkSong([2,4],new Set([2])),false);
  assert.equal(studio.checkSong([2,4],new Set([2,3])),false);
  assert.equal(studio.checkSong([2,4],new Set([2,3,4])),false);
});
test('过关奖励限正确才艺；加速翻倍；跳过取消无额外奖励',()=>{
  assert.equal(studio.bonus('骑射',{arts:'骑射',solved:true}),1);
  assert.equal(studio.bonus('骑射',{arts:'骑射',solved:true},2),2);
  assert.equal(studio.bonus('骑射',{arts:'歌',solved:true},2),0);
  assert.equal(studio.bonus('歌',{arts:'歌',solved:false},2),0);
  assert.equal(studio.bonus('画',null),0);
});
