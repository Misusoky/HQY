import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(route){
  const ctx=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},
    window:{addEventListener(){}},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','ui','fan-story','game']){
    vm.runInContext(readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8'),ctx);
  }
  const run=expr=>vm.runInContext(expr,ctx);
  run(route==='heqin'?"state=buildHeqinOpening()":"crRollAttrs();state=buildOpeningWorld({name:'段清如',rank:'答应',attributes:cr.attrs,constitutionBase:cr.constitutionBase,skills:{}}).state;");
  run("startMainLine('fan',true);state.mainLine.rankBase=0;state.protagonist.attributes['忌惮']=100;");
  return run;
}

test('秀女绘卷：门槛到了也不靠旬数或模型代演；和亲路线不改',()=>{
  const run=fixture('normal');
  assert.equal(run("mlStageCheck(state,state.mainLine).all"),true);
  assert.equal(run("mainLineNoteBeat('awe')"),false);
  run("state.mainLine.beatWait=7; for(let i=0;i<12;i++)mainLineAfterSettle();");
  assert.equal(run("state.mainLine.stage"),1);
  assert.equal(run("state.mainLine.beatWait"),0);
  assert.match(run("mainLineBrief()"),/只在玩家主动打开/);
  assert.match(run("UI.sheetDestiny()"),/绘卷/);
  const old=fixture('heqin');
  assert.equal(old("mainLineNoteBeat('awe')"),true);
  assert.doesNotMatch(old("mainLineBrief()"),/主动打开「绘卷」/);
});

test('旧档已过的阶数不回退，模型不能回写绘卷正文和演员',()=>{
  const run=fixture('normal');
  run("state.mainLine.stage=4;state.mainLine.fanScroll={cast:{ally:'甲'},history:['旧戏']};state=normalizeState(JSON.parse(JSON.stringify(state)));");
  assert.equal(run("state.mainLine.stage"),4);
  assert.equal(run("state.mainLine.fanScroll.cast.ally"),'甲');
  assert.notEqual(run("state.mainLine.fanScroll.history[0]"),'');
  const src=readFileSync(new URL('../js/model.js',import.meta.url),'utf8');
  assert.match(src,/delete out\.mainLine\.fanScroll/);
});

test('宫务不重复显示命途，绘卷仍通往命途总览，原存档记录不变',()=>{
  for(const route of ['normal','heqin']){
    const run=fixture(route);
    run("state.pending=[{id:'test-rite',t:'试写家书',touch:state.turn}];mainLineSync();");
    const output=run("UI.questLedgerHtml()");
    assert.match(output,/试写家书/);
    assert.doesNotMatch(output,/长远目标|翻手为云/);
    assert.equal(run("state.plots.some(p=>p.id===DESTINY_PLOT_ID)"),true);
  }
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/id="fanScrollDialog"[^>]*>[\s\S]*?onclick="FanScrollUI.destiny\(\)">命途总览/);
});
