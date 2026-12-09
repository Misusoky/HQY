import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('手作投入精力保留滚动与手动展开，重开默认收起，隐藏方位于最后',()=>{
  const title={textContent:''};
  let html='';
  const sheet={
    scrollTop:0,
    get innerHTML(){return html;},
    set innerHTML(v){this.scrollTop=0;html=v;},
    querySelector(s){
      return s==='.craft-formulas'&&html.includes('craft-formulas')?{open:/<details class="sec craft-formulas" open>/.test(html)}:null;
    }
  };
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},querySelector:s=>s==='#sheetTitle'?title:sheet,addEventListener(){}},window:{addEventListener(){}},
    location:{search:''},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx);
  const run=s=>vm.runInContext(s,ctx);
  run("state={energy:80,inventory:[],protagonist:{skills:{}}};UI.markHtml=v=>v;hiddenFormulaKnown=()=>true;craftSel={mats:{},kind:null,energy:20,inspiration:'留着这句'};UI.renderSheet('手作')");
  assert.match(html,/<details class="sec craft-formulas"><summary class="sec-cap">隐藏方/);
  assert.match(html,/class="paper-workbench" aria-label="手作"/);
  assert.match(html,/class="studio-efforts" role="group"/);
  assert.ok(html.indexOf('id="craftGo"')<html.indexOf('隐藏方'));
  html=html.replace('<details class="sec craft-formulas">','<details class="sec craft-formulas" open>');
  sheet.scrollTop=370;
  run('Game.craftEnergy(40)');
  assert.equal(sheet.scrollTop,370);
  assert.match(html,/<details class="sec craft-formulas" open>/);
  assert.match(html,/class="studio-effort" aria-pressed="true"[^>]+craftEnergy\(40\)/);
  assert.match(html,/paper-submit[^>]*><span>开做<\/span><small>精力 −40<\/small>/);
  assert.match(html,/留着这句/);
  run("UI.renderSheet('手作')");
  assert.equal(sheet.scrollTop,0);
  assert.match(html,/<details class="sec craft-formulas">/);
});
