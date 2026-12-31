import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function ready(){
  const f=fixture();
  f.run(`cleanStart();state.turn=10;state.time={era:'庆平',year:1,month:4,xun:'下旬'};
    state.energy=68;state.fastPace=true;state.time.fastMonth=false;
    const jobs=[],seen=[],hide=[];
    UI.showBusy=()=>{};UI.hideBusy=()=>hide.push(state.turn);UI.updateStatusbar=()=>{};
    UI.hideRestTip=()=>{};UI.goHome=()=>{};toast=()=>{};UI.markHtml=t=>t;
    UI.withSceneMotion=(_,act)=>act();UI.pushCard=()=>{};UI.flashDeltas=()=>{};
    Game._xunAfterDawn=()=>{};Game._endXunOpening=()=>{seen.push(state.turn);return true};
    Game.leavePlace=Game.endCityTrip=()=>{};Game.escapeStuck=()=>{throw Error('旬首出错')};
    UI.openSheet=(name,_tab,param)=>UI.renderSheet(name,param);UI.renderSheet=(...args)=>seen.push(args);
    resolveNight=()=>null;npcJournalEnabled=()=>false;
    routedModelReady=()=>true;
    callModel=(message,opts)=>new Promise((resolve,reject)=>jobs.push({message,opts,resolve,reject}));
    const life=()=>{state.npcLife={turn:state.turn,news:[]};npcLifePrompt=()=>'一页近况';courtPlanRequest=()=>''};
    const news=(i=0)=>jobs[i].resolve(JSON.stringify({narrative:'',statePatch:{npcLife:[]}}));
    const modal=()=>$('#restModal').classList.contains('on');
    const curtain=()=>$('#dim').classList.contains('on')||$('#hotspots').classList.contains('sleeping');
    const pay=()=>{life();state.schemeMeta={tickTurn:state.turn};state.schemes=[
      {id:'S',who:'管事',supply:{},clueAt:0,fireAt:0}];Game._xunStartPop()};
  `);
  return f;
}

test('休息先展小结，再撑一撑不动日历。连续点、旧计时器、重复确认只过一次月界',()=>{
  const {run,timers,json}=ready();
  run('Game.restFlow();Game.restFlow();Game.restNow()');
  assert.equal(timers.filter(x=>x.delay===1300).length,1);
  assert.equal(run('state.turn'),10);
  const old=timers.find(x=>x.delay===1300);
  run('Game.dismissRest();Game.restFlow()');
  assert.ok(old.cancelled);
  old.fn();
  assert.equal(run('modal()'),false);
  timers.findLast(x=>x.delay===1300).fn();
  assert.equal(run('modal()'),true);
  run('Game.restNow();Game.restNow()');
  assert.deepEqual(json('[state.turn,state.time.month,fastPace(),state.energy,modal(),curtain()]'),[11,5,true,100,false,false]);
  assert.equal(run('loadCurrent().state.turn'),11);
});

test('退回、读档、切换到会话和终局均不让延时弹窗越过原旬',()=>{
  for(const change of ['cancelInFlight();cleanStart()','Game._clearTurnNotices()','state.turn++',
    "phase='RESOLVING'",'state.butterflyEnd={}']){
    const {run,timers}=ready();
    run('Game.restFlow();'+change+';const turn=state.turn');
    timers.find(x=>x.delay===1300).fn();
    run('Game.restNow()');
    assert.equal(run('modal()'),false,change);
    assert.equal(run('state.turn===turn'),true);
    if(change.includes('cancel')||change.includes('clear'))assert.equal(run('curtain()'),false);
  }
  const {run,timers}=ready();
  run("phase='EVENT_CHOICE';Game.restFlow()");
  assert.equal(timers.some(t=>t.delay===1300),false);
});

test('六宫近况发起一次。越旬回包与失败不覆盖正在等的新旬，也不提前关闭等待',async()=>{
  for(const late of ['news()',"jobs[0].reject(Error('旧请求超时'))"]){
    const {run,json}=ready();
    const first=run('life();Game._runNpcLife()');
    run('Game._runNpcLife()');
    assert.equal(run('jobs.length'),1);
    const second=run('state.turn++;life();Game._runNpcLife()');
    run(late);
    await first;
    assert.deepEqual(json('[seen,hide,phase,state.npcLife.staged]'),[[],[],'NARRATING',null]);
    run('news(1)');
    await second;
    assert.deepEqual(json('[seen,hide,phase,state.npcLife.staged]'),[[11],[11],'FOCUS_SELECT',11]);
  }
});

test('份例案等近况时不算已展示，中途读档可开原卷，旧回包和重复进旬首不重弹',async()=>{
  const {run,json}=ready();
  run('pay();Game._xunStartPop();saveActionProgress(true)');
  assert.equal(run('jobs.length'),1);
  assert.ok(!run('loadCurrent().state.schemes[0].supply.opened'));
  run("restoreSave(loadCurrent());phase='FOCUS_SELECT';Game._xunStartPop();news()");
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(run('jobs.length'),2);
  assert.equal(run('seen.length'),0);
  run('news(1)');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(json('[seen,Game._xunSupply,state.schemes[0].supply.opened,Game.supplyForOpening()]'),
    [[['剧情详情','S']],true,true,null]);
  assert.equal(run('loadCurrent().state.schemes[0].supply.opened'),true);
});

test('等近况时份例案办结或撤销，续走简报，不错开新案、不残留弹窗锁',async()=>{
  for(const change of ['state.schemes[0].done=true',"state.schemes[0].id='B'"]){
    const {run,json}=ready();
    run('pay();'+change+';news()');
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(json('[seen,!!Game._xunSupply,!!state.schemes[0].supply.opened]'),[[10],false,false]);
  }
});
