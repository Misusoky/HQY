import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){},querySelectorAll:()=>[]},
    window:{addEventListener(){}},location:{search:'',hostname:'dev.hongqiangyin-preview.pages.dev'},navigator:{},
    localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const key of ['content','rules','wardrobe','storage','model','fit-portraits','dressing','ui','game']){
    const file='js/'+key+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`
    const Fitting={dressingEnabled:true};
    const maid=(name,job,extra={})=>({name,rank:'宫女',servant:{role:'maid',job,...extra}});
    state={turn:3,protagonist:{name:'沈宁',attributes:{},familyBackstory:'身世不进梳妆请求'},
      npcs:{甲:maid('秋棠','贴身'),乙:maid('流萤','针线',{extraJobs:['贴身']}),
        丙:maid('小莲','闲差'),丁:maid('晚香','贴身',{status:'已遣出'}),戊:{...maid('凉月','贴身'),dead:true},
        己:maid('德安','贴身',{role:'eunuch'})},servantIds:['甲','乙','丙','丁','戊','己'],
      dressLayers:{top:'haitang',skirt:'brocade',hair:'wanji',makeup:'xingxia'},
      inventory:[{name:'家传玉佩',count:2,src:'家中所赠',note:'贴身之物，不典不卖',pawnable:false,traits:['温润']},
        {name:'家传玉佩',count:1,src:'旧物',note:'另一件'},{name:'曲水银叶簪',count:1,kind:'首饰',note:'飞花令诗会彩头'}].map(itemFlags)};
    let saves=0;
    const save=()=>{saves++;return true},fail=()=>false,original=JSON.stringify(state);
    const wear=(item=state.inventory[0],id='甲',persist=save)=>Dressing.wear(state,'hair','tinglan',item,id,persist);
    const takeOff=(persist=save)=>Dressing.cancel(state,persist);
  `);
  return run;
}
test('新档自带可用饰品，和亲信物、材料、摆件、任务线索和已典出物品不能用',()=>{
  const run=fixture();
  assert.equal(run(`const opening=normalizeState(buildHeqinOpening());
    opening.inventory.filter(dressingAllowed).map(it=>it.name).join()`),'家传玉佩,宫花一匣');
  assert.ok(run('activePersonalMaids(opening).length>0'));
  assert.equal(run(`[
    {name:'赤金缠枝簪'},{name:'御赐珠花',pawnable:false},{name:'曲水银叶簪',kind:'首饰'},
    {name:'翠羽蝶',kind:'饰品'},{name:'红梅步摇'},{name:'桂花簪',mat:true,matKind:'花',matTags:['花']},
    {name:'桃枝绢花'},{name:'莲藕玉镯'},{name:'白玉耳坠一对'}
  ].every(it=>dressingAllowed(itemFlags({count:1,...it})))`),true);
  assert.equal(run(`[
    {name:'玉簪花',mat:true},{name:'发钗',count:-1},{name:'珠花',count:0},{name:'金簪',count:0.5},
    {name:'纸鸢',kind:'玩意儿'},{name:'玉雕摆件',kind:'摆件'},{name:'玉佩',plotId:'x'},
    {name:'玉佩',heqinRelic:true},{name:'金簪',note:'查案物证'},{name:'长命金锁',kind:'首饰',displayed:true},
    {name:'敛息佩',src:'商城购入',kind:'首饰'},{name:'银钗',durable:true},{name:'当票：玉佩'},
    {name:'香丸',hiddenFormula:true},{name:'首饰图样'},{name:'簪子',src:'任务物品'}
  ].some(it=>dressingAllowed(itemFlags({count:1,...it})))`),false);
  assert.match(run("bagPane='gift';UI.sheetItems()"),/可梳妆/);
});
test('两部位各九款，排除原样和旧档当前款，每项都有真实图片对应的名称与关键词',()=>{
  const run=fixture();
  for(const part of ['hair','makeup']){
    const result=run(`Dressing.choices('${part}','original')`);
    assert.equal(new Set(result.map(o=>o.id)).size,9);
    for(const o of result){
      assert.ok(o.name&&o.id!=='original'&&o.keywords.split('、').length>=4);
      assert.equal(run(`Dressing.choices('${part}','${o.id}').length`),8);
    }
  }
});
test('只用在任贴身侍女，也认兼差。禁止过期引用、已离宫宫人、空位和同款',()=>{
  const run=fixture();
  assert.equal(run('activePersonalMaids().map(r=>r.id).join()'),'甲,乙');
  assert.equal(run('wear({...state.inventory[0]})'),false);
  for(const id of ['丙','丁','戊','己','不存在'])assert.equal(run(`wear(undefined,'${id}')`),false);
  for(const id of ['wanji','original','haitang','__proto__',''])assert.equal(run(`Dressing.wear(state,'hair','${id}',state.inventory[0],'甲',save)`),false);
  assert.equal(run('saves'),0);
  assert.equal(run("wear(undefined,'乙');Dressing.active(state).maid"),'流萤');
});
test('发型妆容共用一件，切档后退还同一件，旧妆、备注、不可典卖标记与叠堆数均还原',()=>{
  const run=fixture();
  assert.ok(run('wear()'));
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('state.dressLayers.hair'),'tinglan');
  assert.equal(run('state.dressLayers.makeup'),'xingxia');
  assert.equal(run('wear()'),false);
  assert.equal(run("Dressing.wear(state,'makeup','yuepo',state.inventory[2],'甲',save)"),false);
  assert.ok(run(`state=JSON.parse(JSON.stringify(state));takeOff()`));
  assert.equal(run('takeOff()'),false);
  assert.equal(run('JSON.stringify(state)===original'),true);
  assert.equal(run('saves'),2);
  assert.equal(run('acquiredThisTurn.length'),0);
});
test('只有一件时从所有行囊用途移出，撤差后仍可取消。新到同名异物不能吞掉原物',()=>{
  const run=fixture();
  run(`wear(state.inventory[2]);state.servantIds=[];state.inventory.push({name:'曲水银叶簪',count:3,note:'后购'})`);
  assert.ok(run("state.inventory.every(x=>x.note!=='飞花令诗会彩头')"));
  assert.ok(run('takeOff()'));
  assert.equal(run("state.inventory.slice(2).map(it=>it.note+it.count).join()"),'飞花令诗会彩头1,后购3');
});
test('梳妆和归还落盘失败都不改当前搭配、行囊引用或件数',()=>{
  const run=fixture();
  assert.ok(run("const ref=state.inventory[0];delete state.dressLayers;!wear(ref,'甲',fail)&&ref===state.inventory[0]&&!Object.hasOwn(state,'dressLayers')"));
  assert.ok(run("wear(ref);const active=JSON.stringify(state),row=state.inventory[0];!takeOff(fail)&&state.inventory[0]===row&&JSON.stringify(state)===active"));
  assert.ok(run('takeOff()&&state.inventory[0].count===2'));
});
test('独立梳妆请求只带选中饰品、当值人名、单部位候选，接口不能指定多款或附带剧情结算',async()=>{
  const run=fixture();
  run(`let req,reply;
    callModel=async(_,opts)=>{req=opts;return reply};
    const match=raw=>{reply=raw;return requestDressing('流萤','妆容',state.inventory[0],Dressing.choices('makeup'),{})};`);
  assert.equal(await run(`match('{"id":"tinglan"}')`),'tinglan');
  assert.equal(run("req.modelLane"),'other');
  assert.equal(run("req.expect"),'dressing');
  const sent=run("JSON.stringify(familyBackstoryContext(req.messages,state,req.expect))");
  assert.match(sent,/流萤.*妆容.*家传玉佩.*汀兰/);
  assert.doesNotMatch(sent,/秋棠|沈宁|身世不进|另一件|飞花令|玉兰髻|pawnable/);
  for(const reply of ['[]','{"id":"original"}','{"id":"wanji"}','{"id":"__proto__"}','{"id":["tinglan","shuying"]}',
    '{"id":"yuepo","statePatch":{"inventory.add":[]}}','{"id":"yuepo"}{"id":"shuying"}','请试试汀兰']){
    await assert.rejects(run('match('+JSON.stringify(reply)+')'),e=>e.invalidJson===true);
  }
  assert.ok(run("JSON.stringify(state)===original"));
});
