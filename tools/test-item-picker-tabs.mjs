import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map();
  const el=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',classList:{add(){},remove(){}}});return nodes.get(id);};
  const ctx=vm.createContext({document:{addEventListener(){},querySelector:el,documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},setTimeout(){},clearTimeout(){},location:{search:'',protocol:'file:'},localStorage:{getItem(){return null}},console});
  for(const f of ['content','rules','storage','model','ui','game'])
    vm.runInContext(readFileSync('js/'+f+'.js','utf8'),ctx,{filename:f});
  const run=s=>vm.runInContext(s,ctx);
  run(`state={turn:1,inventory:[
    {name:'方胜铜铃',count:2,src:'商城购入'},
    {name:'《溪岸图》',category:'画作',crafted:true,count:1},
    {name:'已陈设画',category:'画作',crafted:true,count:1,displayed:true},
    {name:'枣泥糕',count:3,cook:true,cooked:true},
    {name:'绣线',count:4},
    {name:'空册',count:0}
  ],pending:[{id:'task-card',t:'交物',work:{note:'',next:'选物',delivery:{kind:'成品'}}}],protagonist:{}};
  const rendered=[];
  UI.renderSheet=(name,key,scroll)=>{rendered.push({name,key,scroll});$('#sheetTitle').textContent=name;};
  `);
  return run;
}

test('对话选物空分类收起；切栏仍选择原始库存下标',()=>{
  const run=fixture();
  run("bagPane='work';$('#sheetTitle').textContent='物品';");
  let html=run("UI.sheetGift()");
  for(const label of ['作品','道具','食品','绣物'])assert.ok(html.includes(label),label);
  for(const label of ['剧情','香料','药材','花料','食材'])assert.ok(!html.includes(label),label);
  assert.match(html,/Game\.giftItem\(1\)/);
  assert.doesNotMatch(html,/已陈设画|方胜铜铃/);
  run("UI.setItemPickerPane('prop')");
  html=run('UI.sheetGift()');
  assert.match(html,/Game\.giftItem\(0\).*\n.*方胜铜铃/);
  assert.doesNotMatch(html,/溪岸图/);
  run("UI.setItemPickerPane('embroidery')");
  assert.match(run('UI.sheetGift()'),/绣线/);
  assert.equal(run("state.inventory[4].mat"),undefined); // 分类不偷偷改行囊词条
  assert.equal(run('bagPane'),'work'); // 两个面板不相互跳类
  assert.equal(run('UI.sheetStack.length'),0);
});

test('待办选物按类筛选，但材料、已陈设和不合要求的东西仍不能提交',()=>{
  const run=fixture();
  run("bagPane='work';$('#sheetTitle').textContent='提交待办物品';");
  let html=run("UI.sheetPendingDelivery('task-card')");
  assert.match(html,/option value="1">《溪岸图》/);
  assert.doesNotMatch(html,/已陈设画|方胜铜铃|枣泥糕/);
  run("UI.setItemPickerPane('food')");
  assert.equal(run("rendered.at(-1).key"),'task-card');
  assert.equal(run('rendered.at(-1).scroll'),true);
  assert.match(run("UI.sheetPendingDelivery('task-card')"),/option value="3">枣泥糕/);
  html=run("UI.sheetPendingDelivery('task-card')");
  assert.doesNotMatch(html,/绣物/); // 没有可提交绣物时空分类收起，不给点进去的机会
  assert.doesNotMatch(html,/>绣线</);
});
