import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function legacy(){
  const f=fixture();
  f.run(`cleanStart();state.turn=32;state.time={era:'庆历',year:3,month:2,xun:'上旬'};
    const [a,b,c]=palaceConsortIds(state),now=xunSerial(state.time);
    const old=(id,who)=>({id,who,mainLine:true,mlStage:2,fireAt:now-1,clueAt:now-2,
      stage:'发难',firedTurn:state.turn-1,method:'frame',methodName:'过期关目',clues:['旧章旧事']});
    const mirror=(id,other={})=>({id,schemeId:id,line:'敌对',title:'旧章镜像'+id,stage:'进行中',latest:now,...other});
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const assets=()=>[state.energy,state.protagonist.points,state.protagonist.silver,
      state.protagonist.attributes.忌惮,state.mainLine.openingBuff,!!state.butterflyEnd];
    state.mainLine={id:'fan',stage:2,openingBuff:'既领',debt:2,fireScheme:'old',fireOpen:true};
    state.system.activeQuest='翻手为云·下一关';
    state.schemeMeta={lastResponseTurn:32,lastSpawn:now};
    state.schemes=[old('old',a),{...old('waiting',b),firedTurn:null,fireAt:now+1,stage:'布子'}];
    state.plots=[mirror('old'),mirror('waiting',{id:'second'}),mirror(DESTINY_PLOT_ID,{schemeId:null,line:'主线'})];
    state.plotMeta={graceTurn:42,plotNoticeV1:true,seenMain:[],ackedMain:[]};
    UI.flashDeltas=toast=()=>{};
    const before=assets()`);
  return f;
}

test('已撤旧考在读档时归档，不再过旬自动判负、挡住当期暗流或触发仇怨，不重发长赐',()=>{
  const {run,json}=legacy();
  run('reload();reload();const after=schemeTick();reload();state.turn++;const next=schemeTick()');
  assert.deepEqual(json('[after,next,state.schemes]'),[[],[],[]]);
  assert.deepEqual(json('state.archivedDestinyCases.map(sc=>sc.id)'),['old','waiting']);
  assert.deepEqual(json('state.plots.map(p=>[p.stage,p.latest])'),Array(3).fill(['已归档',null]));
  assert.equal(run('state.mainLine.debt'),2);
  assert.deepEqual(json('assets()'),json('before'));
  assert.equal(run("applyOpeningBuff('fan')"),'');
  assert.equal(run('adjudicateSchemes(now+4).fire.length'),0);
  assert.equal(run('factionHostileEvidence({leader:a,members:[b]}).near'),0);
  assert.equal(run('plotUrgency().due.length'),0);
  assert.doesNotMatch(run('JSON.stringify(compactState(state,"",null,a))'),/过期关目|旧章镜像|旧章旧事/);
  assert.doesNotMatch(run("UI.sheetPlotDetail('old')"),/去办|截止|进行中/);
  assert.match(run("UI.sheetPlotDetail('old')"),/已归档/);
});
test('历史结果、宫权份例案、真实应对和普通主线各走原路，不用心愿或标题猜旧章',()=>{
  const {run,json}=legacy();
  run(`state.schemes.push({...old('done',a),done:true,stage:'已了',result:'lose',loss:'已罚俸'},
      {...old('office',b),supply:{opened:true}},
      {...old('real',c),response:{kind:'allotment',purpose:'silver',checked:[1]}});
    state.plots.push(mirror('done',{stage:'已兑现',paid:true}),mirror('office'),
      {id:'present',stage:'进行中',line:'主线',title:'翻手为云·旧章抄本',latest:now+3});
    reload();reload()`);
  assert.deepEqual(json("state.schemes.map(x=>x.id)"),['done','office','real']);
  assert.equal(run("state.schemes[0].loss"),'已罚俸');
  assert.ok(run("state.plots.find(x=>x.id==='done').paid"));
  assert.equal(run("pendingResponse()?.id"),'real');
  assert.deepEqual(json("officeSupplyCases().map(x=>x.id)"),['office']);
  assert.deepEqual(json("activePlots().map(x=>x.id)"),['office','present']);
  assert.deepEqual(json("assets()"),json("before"));
});
test('归档后的编号不可再派给新暗流，发生在同旬也不吞原案',()=>{
  const {run}=legacy();
  run(`const id='sc-'+now+'-0';state.schemes=[old(id,a)];state.plots=[mirror(id)];
    reload();const fresh=spawnScheme(state,b,SCHEME_METHOD_BY_ID.accounts);`);
  assert.equal(run('fresh.id===id'),false);
  assert.equal(run("state.plots.find(p=>p.id===fresh.id).stage"),'进行中');
  assert.equal(run("state.plots.find(p=>p.id===id).stage"),'已归档');
  run('reload()');
  assert.equal(run('state.schemes.length===1&&state.schemes[0].id===fresh.id'),true);
});
