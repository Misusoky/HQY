import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('陈设入口只放在装潢选图下方，陈设和收起后都能返回装潢',()=>{
  const title={textContent:'宫务'};
  const ctx=vm.createContext({$:()=>title,window:{addEventListener(){}},navigator:{},setTimeout(){},
    location:{search:''},localStorage:{getItem(){return null}},document:{querySelector:()=>title,documentElement:{dataset:{}},addEventListener(){}},console});
  for(const p of ['js/content.js','js/rules.js','js/storage.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  const run=code=>vm.runInContext(code,ctx);
  run(`state={protagonist:{name:'闻人令仪',silver:80},inventory:[
    {name:'墨梅',crafted:true,count:1,src:'墨妙斋',workType:'画'}]};
    phase='FOCUS_SELECT';gongPane='装潢';UI.markHtml=s=>s;
    UI.renderSheet=(name,param)=>{$('#sheetTitle').textContent=name;};
    syncActionState=()=>{};toast=()=>{};`);
  const decor=run('UI.sheetGongwu()');
  assert.match(decor,/Game\.pickDecor\('suju'\)/);
  assert.ok(decor.lastIndexOf('decorcard') < decor.indexOf('陈设住处'));
  assert.equal(decor.match(/UI\.goSheet\('陈设住处'\)/g)?.length,1);
  assert.doesNotMatch(readFileSync('index.html','utf8'),/homeDisplay|陈设住处/);
  assert.doesNotMatch(run(`UI.nightLedgerHtml=()=>'';UI.sheetStatus()`),/data-pane="陈设"|陈设住处/);

  run("UI.goSheet('陈设住处')");
  assert.equal(title.textContent,'陈设住处');
  assert.match(run('UI.sheetRoomDisplay()'),/UI\.sheetBack\(\).*返回装潢/);
  assert.match(run("UI.sheetRoomDisplay('画作')"),/Game\.toggleDisplay\(0\).*墨梅.*陈设/);
  run('Game.toggleDisplay(0)');
  assert.match(run('UI.sheetRoomDisplay()'),/墨梅/);
  assert.match(run("UI.sheetRoomDisplay('画作')"),/墨梅.*收起/);
  run('Game.toggleDisplay(0);UI.sheetBack()');
  assert.equal(title.textContent,'宫务');
  assert.equal(run('gongPane'),'装潢');
  assert.equal(run('state.inventory[0].displayed'),undefined);
});
