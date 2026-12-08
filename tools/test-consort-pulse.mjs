import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(silver=10){
  const confirm={disabled:false};
  const c=vm.createContext({
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:id=>id==='#consortPulsePay'?confirm:null},
    window:{addEventListener(){}},navigator:{},location:{search:''},
    localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},
  });
  for(const f of ['content','rules','storage','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),c);
  const run=code=>vm.runInContext(code,c);
  run(`state={turn:7,energy:38,protagonist:{silver:${silver}},relationships:{},npcs:{
    '陆嫔':{rank:'嫔',known:false,formulaVitality:71},
    '皇后韩氏':{rank:'皇后',known:true,formulaVitality:96},
    '王贵妃':{rank:'贵妃',formulaVitality:24},
    '吴贵人':{rank:'贵人',dead:true,formulaVitality:-6},
    '林太医':{rank:'太医',formulaVitality:55}
  }}; phase='FOCUS_SELECT';syncActionState=()=>{};toast=()=>{};
  var result=''; UI.updateStatusbar=()=>{};UI.renderSheet=(name,param)=>{result=UI.sheetConsortPulse(param)};`);
  return run;
}

test('妃嫔脉案付款一次，包含未见过的活跃妃嫔，按位份显示；不会重复扣费',()=>{
  const r=fixture();
  assert.match(r('UI.sheetConsortPulse()'),/查看全部 · 5 两/);
  assert.doesNotMatch(r('UI.sheetConsortPulse()'),/气血 71/);
  r('Game.readConsortPulse();Game.readConsortPulse()');
  assert.equal(r('state.protagonist.silver'),5);
  assert.equal(r('state.energy'),38);
  assert.match(r('result'),/皇后韩氏[\s\S]*气血 96[\s\S]*王贵妃[\s\S]*气血 24[\s\S]*陆嫔[\s\S]*气血 71/);
  assert.doesNotMatch(r('result'),/吴贵人|林太医|consortPulsePay/);
});

test('银两不足或无可查妃嫔时不扣费',()=>{
  const r=fixture(4);
  assert.match(r('UI.sheetConsortPulse()'),/disabled[^>]*>银两不足 · 需 5 两/);
  r('Game.readConsortPulse()');
  assert.equal(r('state.protagonist.silver'),4);
  assert.equal(r('result'),'');
  r('state.protagonist.silver=10;state.npcs={};Game.readConsortPulse()');
  assert.match(r('UI.sheetConsortPulse()'),/暂无妃嫔脉案可查/);
  assert.equal(r('state.protagonist.silver'),10);
});
