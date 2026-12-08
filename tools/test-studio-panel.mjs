import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const title={textContent:''},focus={dataset:{studioChoice:'energy-30'}};
  let html='',restored=false;
  const sheet={scrollTop:0,contains:n=>n===focus,
    get innerHTML(){return html},
    set innerHTML(v){html=v;this.scrollTop=0},
    querySelector:()=>null,
    querySelectorAll:()=>[{dataset:focus.dataset,focus(opts){restored=opts.preventScroll}}]};
  const document={activeElement:focus,querySelector:id=>id==='#sheetTitle'?title:sheet,
    documentElement:{dataset:{}},addEventListener(){}};
  const c=vm.createContext({document,window:{addEventListener(){}},navigator:{},location:{search:''},
    localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){}});
  for(const f of ['content','rules','storage','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),c);
  const run=s=>vm.runInContext(s,c);
  run(`state={turn:9,time:{year:9,month:6,xun:'上旬'},energy:100,
    protagonist:{silver:100,skills:{书法:102,丹青:102}},inventory:[]};
    UI.markHtml=v=>v;UI.renderSheet('墨妙斋');`);
  return {run,sheet,html:()=>html,focused:()=>restored};
}
test('墨妙斋仍可切换题材、纸张和精力；保留滚动、焦点与题款',()=>{
  const x=fixture();
  assert.equal((x.html().match(/aria-pressed="true"/g)||[]).length,4);
  assert.equal((x.html().match(/class="studio-seal"/g)||[]).length,1);
  assert.doesNotMatch(x.html(),/耗银|craftmat/);
  x.run("Game.studioTitle('一点春山');Game.studioPaper('chengxin');Game.studioPick('画')");
  x.sheet.scrollTop=196;
  x.run('Game.studioEnergy(30)');
  assert.equal(x.sheet.scrollTop,196);
  assert.equal(x.focused(),true);
  assert.match(x.html(),/studio-swatch--chengxin" aria-pressed="true"/);
  assert.match(x.html(),/一点春山/);
  assert.match(x.html(),/paper-submit[^>]*>\s*<span>落笔<\/span><small>精力 −30 · 银两 −25<\/small>/);
});
test('份额、银两、精力不足时仍禁用原动作',()=>{
  const x=fixture();
  x.run("studioState().made=STUDIO_QUOTA;state.protagonist.silver=0;state.energy=8;UI.renderSheet('墨妙斋')");
  assert.match(x.html(),/本旬用尽/);
  assert.match(x.html(),/aria-pressed="true" data-studio-choice="paper-li" disabled/);
  assert.match(x.html(),/paper-submit" type="button" disabled/);
});
