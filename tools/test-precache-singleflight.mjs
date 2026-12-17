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
    Request:class{constructor(url){this.url=String(url).replace('https://example.test/','./')}},
    URL,
    caches:{keys:async()=>[],open:async()=>({match:async u=>present.has(u),add:async request=>{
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

test('未打开的地图、衣片和装潢不抢首载；看过的衣片随后可离线使用',async()=>{
  const handlers={},cached=new Map(),calls=[];
  const ctx=vm.createContext({
    self:{location:{href:'https://example.test/sw.js',origin:'https://example.test'},addEventListener(n,fn){handlers[n]=fn}},
    caches:{open:async()=>({match:async req=>cached.get(req.url),put:async(req,res)=>cached.set(req.url,res)})},
    fetch:async req=>{calls.push(req.url);return {status:200,type:'basic',clone(){return this}}},
    URL
  });
  vm.runInContext(readFileSync('sw.js','utf8'),ctx);
  const list=vm.runInContext('JSON.stringify(ASSETS)',ctx);
  assert.doesNotMatch(list,/wardrobe-047|citymap|xuanlu-meal-table/);
  assert.match(list,/portrait\.webp|game\.js/);
  const req={method:'GET',url:'https://example.test/assets/appearance/wardrobe-047.webp',destination:'image'};
  const get=()=>new Promise(resolve=>handlers.fetch({request:req,respondWith:resolve}));
  assert.equal((await get()).status,200);
  ctx.fetch=()=>{throw Error('offline')};
  assert.equal((await get()).status,200);
  assert.deepEqual(calls,[req.url]);
});
