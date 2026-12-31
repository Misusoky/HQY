import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`state={inventory:[],system:{shop:[{name:'益气丸',cost:25}]},protagonist:{points:40},turn:1};
    phase='FOCUS_SELECT';
    ensureXunBook=()=>{};logXunAction=()=>{};syncActionState=()=>{};toast=()=>{};
    UI.renderSheet=()=>{};UI.updateStatusbar=()=>{};`);
  return run;
}
test('积分购买与旧库存自动归入道具，保留件数、使用入口与装备状态',()=>{
  const run=fixture();
  run(`Game.buyItem(0);
    state.inventory.push({name:'读心笺',src:'商城购入',count:2,bag:'story'},
      {name:'安神香',count:1,bag:'incense'},
      {name:'避毒珠',count:1,bag:'story',equipped:false});
    UI.setBagPane('prop');`);
  assert.equal(run('state.protagonist.points'),15);
  const html=run('UI.sheetItems()');
  for(const name of ['益气丸','读心笺','安神香','避毒珠'])assert.ok(html.includes(name));
  assert.match(html,/道具<span[^>]*>4/);
  assert.match(html,/人物谱使用/);
  assert.equal(run('state.inventory[1].count'),2);
  assert.equal(run('state.inventory[3].equipped'),false);
  assert.match(run('UI.sheetItemDetail(0)'),/使用 · 即刻生效/);
  assert.match(run('UI.sheetItemDetail(3)'),/启用（随身佩戴）/);
  assert.match(run('UI.sheetItemDetail(0)'),/行囊<\/span><span class="cnt">道具/);
});
test('食物、药材、作品和剧情物品不因新增道具栏而挪动',()=>{
  const run=fixture();
  assert.equal(run(`[
      {name:'桂花糕',cook:true}, {name:'川贝母',mat:true,matKind:'药'},
      {name:'同心结',crafted:true}, {name:'皇后旧函',src:'剧情'}
    ].map(o=>itemFlags(o).bag).join(',')`),'food,medicine,work,story');
  assert.match(run("UI.setBagPane('prop');UI.sheetItems()"),/还没有道具/);
});

test('行囊物品名称与数量保留，图标、备注移入独立详情',()=>{const run=fixture();run("state.inventory=[{name:'家传玉佩',kind:'饰物',count:1,note:'贴身之物，不典不卖',pawnable:false}];bagPane='gift'");const html=run('UI.sheetItems()');assert.match(html,/家传玉佩/);assert.doesNotMatch(html,/item-stamp|贴身之物/);assert.match(run('UI.sheetItemDetail(0)'),/贴身之物/);});
