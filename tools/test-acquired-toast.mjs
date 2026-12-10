import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('灰色入手提示以获得开头并只列物品名，不改使用及典当属性',()=>{
  const seen=[],ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}}},toast:(...args)=>seen.push(args)});
  vm.runInContext(readFileSync(new URL('../js/storage.js',import.meta.url),'utf8'),ctx);
  const flags=vm.runInContext(`
    let raw=[{name:'白瓷盏',usable:false,pawnable:true},{name:'茶饼',usable:true,pawnable:false}];
    acquiredThisTurn=raw.slice();flushAcquired();JSON.stringify(raw)
  `,ctx);
  assert.deepEqual(seen,[['获得「白瓷盏」、「茶饼」',4200]]);
  assert.equal(JSON.parse(flags)[0].pawnable,true);
  assert.equal(JSON.parse(flags)[1].usable,true);
  assert.equal(vm.runInContext('acquiredThisTurn.length',ctx),0);
});
