import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function palace(){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};schedulePalaceNotices=()=>{};
    const enemy='王贵妃',fresh=(wish,hostile)=>{
      state.turn=4;state.time={era:'和熙',year:1,month:3,xun:'上旬'};
      state.mainLine=wish?{id:wish,startAt:0}:null;
      state.npcs={皇帝:{name:'皇帝',rank:'皇帝'},[enemy]:{name:enemy,rank:rankWithGrade('贵妃'),
        known:true,profile:{traits:['谨慎']},fear:76,favor:60,memories:[{turn:3,text:'你与她为库房的份银起过争执。'}]}};
      state.protagonist.attributes.忌惮=18;state.protagonist.rank=rankWithGrade('美人');
      state.relationships={皇帝:{type:'宠爱',value:23},[enemy]:{type:hostile?'仇恨':'好感',value:hostile?-60:76}};
      state.npcLife={news:[]};state.plotMeta={graceTurn:3};state.factions=[];state.inventory=[];state.plots=[];
      state.schemeMeta={lastSpawn:-99,tickTurn:-1};state.schemes=[];state.courtCrisis={};
      state.palaceOffice=null;
    };
    const step=()=>{state.turn++;state.time.month++;state.time.fastMonth=true;schemeTick();schemeTick()};
    const reopen=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)));schemeTick()};
  `);
  return f;
}

test('普通发难按全宫同一抽取进入宫务，份例案只占空档，同旬重进和读档保持原单',()=>{
  const {run,json}=palace();
  run(`fresh(null,true);
    const draws=[];
    for(let n=0;n<80;n++){
      fresh(['an','fan','tong',null][n%4],true);
      state.noticeRunId='局'+n;
      const planned=responsePlan(state);
      schemeTick();schemeTick();
      const row=state.schemes[0],tally=state.npcLife.news.filter(n=>n.kind==='暗流/待应对').length;
      draws.push([!!planned,row.method===planned?.method.id,!!row.supply,state.schemes.length,tally]);
    }`);
  const draws=json('draws');
  assert.ok(draws.some(x=>x[0])&&draws.some(x=>!x[0]));
  for(const [hit,match,supply,count,tally] of draws)assert.deepEqual([match,supply,count,tally],[hit,!hit,1,Number(hit)]);
  const first=json('state.schemes.map(x=>x.id)');
  run('reopen()');
  assert.deepEqual(json('state.schemes.map(x=>x.id)'),first);
});

test('三种心愿与无心愿旧档共用份例原案和宫权门槛，处于保护期、已有查账权时不重开',()=>{
  const {run,json}=palace();
  for(const wish of [...json('MAIN_LINE_IDS'),null]){
    run(`fresh(${JSON.stringify(wish)},false);state.plotMeta.graceTurn=5;schemeTick()`);
    assert.equal(run('state.schemes.length'),0);
    run('step();var pendingSupply=state.schemes.at(-1)');
    assert.equal(run('!!pendingSupply.supply&&!pendingSupply.clueShown'),true);
    run('step()');
    assert.equal(run('pendingSupply.clueShown&&state.schemes.length===1'),true);
    run(`fresh(${JSON.stringify(wish)},false);state.palaceOffice={delegated:true};schemeTick();step()`);
    assert.equal(run('state.schemes.length'),0);
  }
});
