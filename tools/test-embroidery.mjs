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

test('取消正在等待的绣品不会扣料；迟到的回包也不能入库',async()=>{
  run(`var abortCtrl=null,state={
    turn:1,time:{era:'元朔',year:1,month:5,xun:'上旬'},energy:50,
    inventory:[{name:'素绢',count:2}],protagonist:{name:'段清如',skills:{女红:85}}
  };
  var sendResult,completeStitches;
  var callModel=()=>new Promise(r=>{sendResult=r});
  var pendingStitches=new Promise(r=>{completeStitches=r});
  var currentWork=Craft.make({materials:[{name:'素绢',count:1}],energy:20},{result:pendingStitches});
  completeStitches(null);`);
  await assert.rejects(run('currentWork'),err=>err.name==='AbortError'&&err.craftCancelled===true);
  run(`sendResult('{"name":"兰绣","category":"绣","quality":"寻常"}')`);
  assert.equal(run('state.energy'),50);
  assert.equal(run("craftInventoryCount('素绢')"),2);
  assert.equal(run('state.inventory.length'),1);
});

test('触屏可在虚线旁一指腹内走针，明显绕远仍会降档',()=>{
  const wider=tracker(line);
  line.forEach(p=>wider.contact({x:p.x,y:p.y+16}));
  assert.ok(wider.result().coverage>=.95);
  assert.equal(wider.result().penalty,0);
  const outside=tracker(line);
  outside.contact(line[0]);
  line.slice(1).forEach(p=>outside.contact({x:p.x,y:p.y+29}));
  assert.ok(outside.result().offRatio>.28);
  assert.equal(outside.result().penalty,1);
});

test('少量漏针不锁死后续进度，补绣后只结算实际覆盖',()=>{
  const long=Array.from({length:101},(_,i)=>({x:i*3,y:70}));
  const t=tracker(long);
  long.slice(0,52).forEach(t.contact);
  t.lift();
  long.slice(62).forEach(t.contact);
  assert.equal(t.result().coverage,.89);
  assert.equal(t.result().offRatio,0);
  assert.equal(t.result().penalty,0);
  t.lift();
  long.slice(51,63).forEach(t.contact);
  assert.equal(t.result().coverage,1);
});

test('女红修习有十五种独立单笔图样，严格超过 95% 才加一点',()=>{
  const {practicePatterns,practiceBonus}=run('Embroidery');
  assert.equal(practicePatterns.length,15);
  assert.equal(new Set(practicePatterns.map(p=>p.d)).size,15);
  assert.ok(practicePatterns.every(p=>!patterns.some(craft=>craft.d===p.d)));
  assert.equal(practiceBonus(null),0);
  assert.equal(practiceBonus({coverage:.95}),0);
  assert.equal(practiceBonus({coverage:.96,penalty:1}),1);
  assert.equal(practiceBonus({coverage:1}),1);
});
