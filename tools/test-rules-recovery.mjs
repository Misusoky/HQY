import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function start(){
  const f=fixture();
  f.run(`cleanStart();state.noticeRunId='A';state.turn=6;
    const clone=cloneGameData,refresh=()=>state=normalizeState(clone(state));
    let cards=0,busy=0,sheets=0,advances=0;
    Object.assign(UI,{updateStatusbar(){},syncGlobalBar(){},pushCard(){cards++},seal(){return ''},goHome(){},show(){},
      showBusy(){busy++},hideBusy(){busy--},openSheet(){sheets++}});
    Game.nextTurn=()=>advances++;schedulePalaceNotices=toast=()=>{};
    const check=()=>[state.turn,state.energy,state.protagonist.attributes.体质,collapsePending(state)];
  `);
  return f;
}
test('精力恰好归零可正常行动，负数触发昏迷只扣一次体质且在确认前不跳旬',()=>{
  const {run,json,node}=start();
  run('state.energy=0;Game.collapse();Game.collapseConfirm()');
  assert.deepEqual(json('check()'),[6,0,65,false]);
  assert.equal(run('advances'),0);
  run("phase='NARRATING';state.energy=-1;Game.collapse();Game.collapse()");
  assert.deepEqual(json('check()'),[6,0,60,true]);
  assert.equal(run('cards'),1);
  assert.equal(run('JSON.parse(localStorage.getItem(SV.cur)).state.collapseAt'),6);
  assert.equal(run('JSON.parse(localStorage.getItem(SV.auto)).state.energy'),0);
  run('refresh();refresh();Game.enterMain()');
  assert.deepEqual(json('check()'),[6,0,60,true]);
  assert.equal(node('#collapseModal').classList.contains('on'),true);
  run('Game.collapseConfirm();Game.collapseConfirm()');
  assert.equal(run('advances'),1);
});
test('异常负数旧档、体质为零和无精力字段旧档分别恢复，不把零体质重置为五十',()=>{
  const {run,json}=start();
  run('state.energy=-0.1;state.protagonist.attributes.体质=0;refresh();refresh()');
  assert.deepEqual(json('check()'),[6,0,0,true]);
  run('state.energy=12;state.turn++;refresh()');
  assert.deepEqual(json('check()'),[7,12,0,false]);
  run('state.energy="坏字段";refresh()');
  assert.deepEqual(json('check()'),[7,0,0,false]);
  run('delete state.energy;refresh();refresh()');
  assert.deepEqual(json('check()'),[8,run('ENERGY_MAX'),0,false]);
});
test('跨局同名与未来人物快照不得回捞，无局号老档仍可匹配同一朝代与主角',()=>{
  const {run}=start();
  run(`const put=(key,id,turn,who)=>{const saved=clone(state);saved.noticeRunId=id;saved.turn=turn;
    saved.npcs={[who]:{name:who}};localStorage.setItem(key,JSON.stringify({state:saved}))};
    put(SV.auto,'B',6,'别局');put(SV.manual(1),'A',8,'尚未入宫');put(SV.manual(2),'A',3,'旧人');
    put(SV.manual(3),'A',6,'当旬在册');state.npcs={};repairNpcRegistry(state);`);
  assert.equal(run('Object.keys(state.npcs).join()'),'当旬在册');
  run(`const prev={state:clone(state),history:[]};prev.state.noticeRunId='B';safePoint=prev`);
  assert.equal(run('readSave({state,history,xunStart:prev}).xunStart'),null);
  assert.equal(run('currentXunCheckpoint()'),undefined);
  run('delete state.noticeRunId;delete prev.state.noticeRunId');
  assert.equal(run('sameNpcArchive(state,prev.state)'),true);
  run('prev.state.world.dynasty="异朝"');
  assert.equal(run('sameNpcArchive(state,prev.state)'),false);
});
test('采买取消、立即重试和读档均释放原请求，迟到货单不重开弹窗或刷货',async()=>{
  const {run,json}=start();
  run(`delete state.market;let jobs=[];
    callModel=(_,opts)=>new Promise((resolve,reject)=>jobs.push({resolve,reject,signal:opts.signal}));
    const first=Game.openMarket();Game.openMarket();Game.cancelMarket();const second=Game.openMarket();
  `);
  assert.deepEqual(json('jobs.map(j=>j.signal.aborted)'),[true,false]);
  await run("jobs[0].reject(Error('请求晚到'));first");
  assert.equal(run('state.market'),undefined);
  assert.equal(run('busy'),1);
  run('cancelInFlight();refresh();const third=Game.openMarket()');
  assert.equal(run('jobs[1].signal.aborted'),true);
  await run("jobs[1].resolve('{}');second");
  assert.equal(run('sheets'),0);
  await run("jobs[2].reject(Error('无网'));third");
  assert.equal(run('state.market.items.length>0'),true);
  assert.deepEqual(json('[busy,sheets,jobs.length]'),[0,1,3]);
});
test('采买期间换旬或进入剧情，迟到货单与兜底清单均不写入',async()=>{
  for(const change of ["phase='NARRATING'","state.turn++"]){
    const {run,json}=start();
    await run("delete state.market;let reject;callModel=()=>new Promise((_,no)=>reject=no);const p=Game.openMarket();"+change+";reject(Error());p");
    assert.deepEqual(json('[!!state.market,!!Game._marketRequest,busy,sheets]'),[false,false,0,0]);
  }
});
