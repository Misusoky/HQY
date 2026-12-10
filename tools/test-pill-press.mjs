import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function setup() {
  const ctx=vm.createContext({AbortController,document:{addEventListener(){},documentElement:{dataset:{}}}});
  const run=s=>vm.runInContext(s,ctx);
  for(const f of ['content','rules','storage','pill-press'])run(readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8'));
  run(`var state={turn:2,time:{era:'元朔',year:1,month:1,xun:'上旬'},energy:50,
    protagonist:{name:'段清如',skills:{医术:40}},inventory:[{name:'素云根',mat:true,matKind:'药',count:2}]};
    var abortCtrl=null,pressed,respond,failModel,calls=0;
    var control=new AbortController();
    var gate={signal:control.signal,result:new Promise(r=>pressed=r)};
    var callModel=()=>{calls++;return new Promise((r,j)=>{respond=r;failModel=j})};
    flushAcquired=()=>{};
    var raw='{"name":"春水丸","category":"药","quality":"精巧","traits":["温和"],"description":"一枚棕色的小丸。"}';
    var attempt=Craft.make({kind:'药',energy:20,materials:[{name:'素云根',count:1}]},null,null,gate);
  `);
  return run;
}
test('力度：太轻、合适、太重；标记两端也算合适',()=>{
  const {level,judge,nextZone}=setup()('PillPress');
  assert.equal(level(-1),0);
  assert.equal(level(3000),1);
  const zone=nextZone(null,()=>.41);
  assert.equal(zone.start,50);
  assert.deepEqual([.2,.44,.499,.5,.61,.74,.741,.78,.9].map(p=>judge(p,zone)),['soft','soft','soft','ok','ok','ok','hard','hard','hard']);
});
test('成品先回来也要等两颗完成；只结算一次',async()=>{
  const run=setup();run('respond(raw)');await Promise.resolve();
  assert.equal(run('state.energy'),50);
  run('pressed(true)');const it=await run('attempt');
  assert.equal(it.category,'药');assert.equal(it.quality,'精巧');
  assert.equal(run('state.energy'),30);assert.equal(run("craftInventoryCount('素云根')"),1);assert.equal(run('calls'),1);
});
test('两颗先完成仍可取消等待；迟回的成品不扣料不入囊',async()=>{
  const run=setup();run('pressed(true);control.abort()');
  await assert.rejects(run('attempt'),e=>e.craftCancelled===true);
  run('respond(raw)');assert.equal(run('state.energy'),50);assert.equal(run('state.inventory.length'),1);
});
test('模型请求失败不结算，即使已完成两颗',async()=>{
  const run=setup();run("pressed(true);failModel(new Error('offline'))");
  await assert.rejects(run('attempt'),/offline/);
  assert.equal(run('state.energy'),50);assert.equal(run("craftInventoryCount('素云根')"),2);
});

test('五个松手区同宽，连续两次不抽到相同位置，判定随标记移动',()=>{
  const {nextZone,judge}=setup()('PillPress');
  let last=null;
  const seen=new Set();
  for(const draw of [0,.999,.5,.999,.1,.72,.42,.2,.01]){
    const zone=nextZone(last,()=>draw);
    assert.notEqual(zone.start,last?.start);
    assert.ok(Math.abs(zone.high-zone.low-.24)<1e-10);
    assert.equal(judge(zone.low,zone),'ok');
    assert.equal(judge(zone.high,zone),'ok');
    assert.equal(judge(zone.low-.001,zone),'soft');
    assert.equal(judge(zone.high+.001,zone),'hard');
    seen.add(zone.start);last=zone;
  }
  assert.ok(seen.size>=4);
});
