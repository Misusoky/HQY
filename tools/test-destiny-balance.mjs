import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(setup=''){
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),env);
  const run=src=>vm.runInContext(src,env);
  run(setup);
  return run;
}
const check='mlStageCheck(state,state.mainLine)';

test('普通选秀与和亲开局可安顿，但既没有完成关目，也不满足终局',()=>{
  const run=fixture();
  for(const opening of [
    "crRollAttrs(); state=buildOpeningWorld({name:'段清如',rank:'答应',attributes:cr.attrs,constitutionBase:cr.constitutionBase,skills:{}}).state;",
    'state=buildHeqinOpening();'
  ]){
    run(opening+"startMainLine('an',true)");
    assert.equal(run(check+'.all'),true);
    assert.equal(run(check+'.done'),false);
    assert.match(run('UI.sheetDestiny()'),/气血 60／根基 60（最多差 5）/);
    run('state.mainLine.stage=5');
    assert.equal(run(check+'.all'),false);
    assert.doesNotMatch(run('UI.sheetDestiny()'),/三才|极差/);
  }
});

test('结善、修艺与持盈按新门槛显示，门槛达标仍须有对应关目',()=>{
  const run=fixture("state=buildHeqinOpening();startMainLine('an',true);state.mainLine.stage=2;");
  run("state.npcs={甲:{rank:'更衣'},乙:{rank:'美人'}};state.relationships={甲:{type:'好感',value:50},乙:{type:'好感',value:49}};");
  assert.equal(run(check+'.all'),false);
  run('state.relationships.乙.value=50');
  assert.equal(run(check+'.all'),true);
  run("state.relationships.乙={type:'仇恨',value:40}");
  assert.equal(run(check+'.all'),false);
  run("state.mainLine.stage=3;state.protagonist.skills={琴:50,棋:50,书:50,画:49,歌:1};");
  assert.equal(run(check+'.all'),false);
  assert.match(run('UI.sheetDestiny()'),/至少 4 门才艺各达 50（现有 3 门）/);
  run('state.protagonist.skills.画=50');
  assert.equal(run(check+'.all'),true);
  assert.equal(run(check+'.done'),false);
  run("mainLineNoteBeat('grace');mainLineAfterSettle()");
  assert.equal(run('state.mainLine.stage'),4);
  run("state.protagonist.attributes['外貌']=65;state.protagonist.attributes['才华']=66;state.mainLine.beats.storm=0;");
  assert.equal(run(check+'.done'),false);
  run("state.protagonist.attributes['外貌']=66");
  assert.equal(run(check+'.done'),true);
});

test('岁安终局六门各60，外貌才华72，气血差5；既有旧档进度与完成记录不重置',()=>{
  const run=fixture("state=buildHeqinOpening();startMainLine('an',true);state.mainLine.stage=5;state.mainLine.beats.safe=3;state.mainLine.switched=true;");
  run("state.protagonist.skills={琴:60,棋:60,书:60,画:60,歌:60,舞:59};state.protagonist.attributes['外貌']=72;state.protagonist.attributes['才华']=130;state.protagonist.attributes['体质']=55;state.relationships={};");
  run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('state.mainLine.stage'),5);
  assert.equal(run('state.mainLine.beats.safe'),3);
  assert.equal(run('state.mainLine.switched'),true);
  assert.match(run('UI.sheetDestiny()'),/至少 6 门才艺各达 60（现有 5 门）/);
  assert.equal(run(check+'.done'),false);
  run('state.mainLine.forcePass=true; mainLineAfterSettle()');
  assert.equal(run('state.mainLine.finished'),false);
  run('state.protagonist.skills.舞=60');
  assert.equal(run(check+'.done'),true);
  run("state.protagonist.attributes['体质']=54");
  assert.equal(run(check+'.done'),false);
  run("state.protagonist.attributes['体质']=55;state.relationships.甲={type:'仇恨',value:50}");
  assert.equal(run(check+'.done'),false);
  run('state.relationships.甲.value=49;mainLineAfterSettle();');
  assert.equal(run('state.mainLine.finished'),true);
  run('state.protagonist.skills={};state=normalizeState(JSON.parse(JSON.stringify(state)));mainLineAfterSettle();');
  assert.equal(run('state.mainLine.finished'),true);
  assert.match(run('UI.sheetDestiny()'),/圆满/);
});

test('白首五阶数值一致，宠爱64、知心59不结局，知心60还要走完一心',()=>{
  const run=fixture("state=buildHeqinOpening();startMainLine('tong',true);state.mainLine.stage=5;");
  assert.equal(run("JSON.stringify(MAIN_LINES.tong.stages.map(s=>s.reqs.map(r=>r.need)))"),JSON.stringify([[30,12],[40,22],[48,34],[56,46],[64,60]]));
  run("state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:64};state.emperor={intimacy:59}");
  assert.equal(run(check+'.all'),false);
  run('state.emperor.intimacy=60');
  assert.equal(run(check+'.all'),true);
  assert.equal(run(check+'.done'),false);
  run("mainLineNoteBeat('vow')");
  assert.equal(run(check+'.done'),true);
});

test('翻手终局从正三品妃起，仍须掌权、无人施压和独掌关目',()=>{
  const run=fixture("state=buildHeqinOpening();startMainLine('fan',true);state.mainLine.stage=5;state.factions=[];state.palaceOffice={suspended:false};");
  assert.equal(run("JSON.stringify(MAIN_LINES.fan.stages.slice(0,4).map(s=>s.reqs.find(r=>r.label==='忌惮').need))"),JSON.stringify([30,42,50,58]));
  run("state.protagonist.rank='从三品昭仪'");
  assert.equal(run(check+'.all'),false);
  assert.match(run('UI.sheetDestiny()'),/晋至正三品（妃）/);
  assert.doesNotMatch(run('UI.sheetDestiny()'),/晋至从二品/);
  run("state.protagonist.rank='正三品妃';state.palaceOffice.suspended=true;");
  assert.equal(run(check+'.all'),false);
  run('state.palaceOffice.suspended=false');
  assert.equal(run(check+'.all'),true);
  assert.equal(run(check+'.done'),false);
  run("mainLineNoteBeat('cloud')");
  assert.equal(run(check+'.done'),true);
});
