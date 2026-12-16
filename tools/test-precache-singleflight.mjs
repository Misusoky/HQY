import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('启动时两次预缓存通知共用一轮；离线失败的个别资源下次仍能补齐',async()=>{
  const handlers={},present=new Set(),counts=new Map();
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  let offline=true;
  const failOne='./assets/appearance/portrait.webp';
  const context=vm.createContext({
    self:{location:{href:'https://example.test/sw.js'},addEventListener(name,callback){handlers[name]=callback}},
    Request:class{constructor(url){this.url=url}},
    URL,
    caches:{open:async()=>({match:async u=>present.has(u),add:async request=>{
      const u=request.url;
      counts.set(u,(counts.get(u)||0)+1);
      await gate;
      if(u===failOne&&offline)throw new Error('offline');
      present.add(u);
    }})},
  });
  vm.runInContext(readFileSync('sw.js','utf8'),context);
  const notify=()=>{let p;handlers.message({data:{type:'precache'},waitUntil(v){p=v}});return p};
  const first=notify(),second=notify();
  release();
  await Promise.all([first,second]);
  assert.ok(counts.size>10);
  assert.equal(Math.max(...counts.values()),1);
  assert.equal(present.has(failOne),false);
  offline=false;
  await notify();
  assert.equal(present.has(failOne),true);
  assert.equal(counts.get(failOne),2);
  assert.equal(counts.get('./index.html'),1);
});
