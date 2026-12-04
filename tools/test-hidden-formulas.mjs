import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const context=vm.createContext({
    document:{addEventListener(){},documentElement:{dataset:{}}},
    window:{addEventListener(){}}, navigator:{}, location:{search:''},
    localStorage:{getItem(){return null}}, setTimeout(){}, clearTimeout(){},
    confirm:()=>true, console,
  });
  for(const name of ['content','rules','storage','ui','game']){
    const path='js/'+name+'.js';
    vm.runInContext(readFileSync(path,'utf8'),context,{filename:path});
  }
  const run=code=>vm.runInContext(code,context);
  run(`
    state={turn:5,time:{era:'绍兴',year:7,month:9},energy:100,inventory:[],relationships:{},
      protagonist:{name:'闻人令仪',silver:100,skills:{香道:60,医术:80}},
      npcs:{queen:{name:'皇后韩氏',rank:'皇后',known:true},
        consort:{name:'王贵妃',rank:'贵妃',known:true},doctor:{name:'林太医',rank:'太医',known:true}}};
    phase='FOCUS_SELECT';
    ensureXunBook=()=>{}; logXunAction=()=>{}; syncActionState=()=>{}; toast=()=>{};
    UI.updateStatusbar=()=>{}; UI.renderSheet=()=>{}; UI.goSheet=()=>{};
    UI.closeSheet=()=>{}; UI.actResult=()=>{};
  `);
  return run;
}

test('藏书阁按严格门槛发现隐藏方，发现一次后记在存档里',()=>{
  const run=fixture();
  run('Game.findHiddenFormulas()');
  assert.equal(run('state.library.hiddenFormulas'),undefined);
  run('state.protagonist.skills.香道=61; Game.findHiddenFormulas(); Game.findHiddenFormulas()');
  assert.equal(run('state.library.hiddenFormulas.join()'),'incense');
  run('state.protagonist.skills.医术=81; Game.findHiddenFormulas()');
  assert.equal(run('state.library.hiddenFormulas.join()'),'incense,medicine');
  assert.match(run('UI.sheetLibrary()'),/幽篆残页[\s\S]*隐脉遗抄/);
  run('state=JSON.parse(JSON.stringify(state)); Game.findHiddenFormulas()');
  assert.equal(run('state.library.hiddenFormulas.join()'),'incense,medicine');
});

test('进黑市遵循宫门，买料扣银，解锁后才能制作并扣料与精力',()=>{
  const run=fixture();
  assert.match(run('UI.sheetBlackMarket()'),/夜纹砂/);
  run("Game._place='blackMarket'; Game.buyBlackMarket('incense')");
  assert.equal(run('state.protagonist.silver'),100);
  run("addToInventory([{name:'出宫腰牌'},{name:'墨萤珀',mat:true,matKind:'药'}]); Game.buyBlackMarket('incense')");
  assert.equal(run('state.protagonist.silver'),76);
  assert.equal(run("craftInventoryCount('夜纹砂')"),1);
  assert.equal(run("craftInventoryCount('墨萤珀')"),0);
  assert.equal(run("Craft.validate({materials:{夜纹砂:1},energy:20}).ok"),false);
  assert.equal(run("makeHiddenFormula('incenseWeak')"),null);
  run("state.protagonist.skills.香道=61; Game.findHiddenFormulas(); Game.craftHiddenFormula('incenseWeak')");
  assert.equal(run('craftResult.name'),'薄霜篆');
  assert.equal(run('state.energy'),80);
  assert.equal(run("craftInventoryCount('夜纹砂')"),0);
  assert.equal(run('giftAllowed(craftResult)'),false);
  assert.equal(run("makeHiddenFormula('incenseFertility')"),null);
  run("state.protagonist.silver=10; Game.buyBlackMarket('medicine')");
  assert.equal(run('state.protagonist.silver'),10);
  assert.equal(run("craftInventoryCount('墨萤珀')"),0);
});

test('密用选人、跨旬损伤、受孕减半及身故只结算一次',()=>{
  const run=fixture();
  run(`
    Object.assign(state.protagonist.skills,{香道:61,医术:81});
    Game.findHiddenFormulas();
    addToInventory([{name:'夜纹砂',mat:true,matKind:'香',count:2},{name:'墨萤珀',mat:true,matKind:'药'}],{blackMarket:true});
    Game.craftHiddenFormula('incenseWeak');
    Game.useItem(state.inventory.indexOf(craftResult));
  `);
  assert.match(run('UI.sheetHiddenFormulaTargets()'),/皇后韩氏/);
  assert.doesNotMatch(run('UI.sheetHiddenFormulaTargets()'),/林太医/);
  run("Game.useHiddenFormula('queen'); Game.useHiddenFormula('queen')");
  assert.equal(run('state.energy'),75);
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen)'),100);
  run("Game.craftHiddenFormula('incenseFertility'); applyHiddenFormula(craftResult,'queen')");
  assert.equal(run('npcConceptionChance(state.npcs.queen,5)'),0.08);
  run('state.turn++; tickHiddenFormulaEffects(); tickHiddenFormulaEffects()');
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen)'),94);
  assert.equal(run('npcConceptionChance(state.npcs.queen,6)'),0.04);
  run('state.turn++; tickHiddenFormulaEffects(); state.turn++; tickHiddenFormulaEffects()');
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen)'),82);
  run('state.turn++; tickHiddenFormulaEffects()');
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen)'),82);
  assert.equal(run('npcConceptionChance(state.npcs.queen,12)'),0.08);
  run("addToInventory([{name:'墨萤珀',mat:true,matKind:'药'}],{blackMarket:true}); Game.craftHiddenFormula('medicineWeak'); applyHiddenFormula(craftResult,'queen')");
  run("Game.craftHiddenFormula('medicineDeath'); applyHiddenFormula(craftResult,'consort')");
  assert.equal(run('npcLifeEligible("consort")'),true);
  run('state=JSON.parse(JSON.stringify(state)); state.turn++; tickHiddenFormulaEffects(); tickHiddenFormulaEffects()');
  assert.equal(run('npcLifeEligible("consort")'),false);
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen)'),72);
  assert.equal(run("state.npcLife.news.filter(n=>n.kind==='身故').length"),1);
  assert.match(run('state.npcLife.news[0].text'),/王贵妃.*身故/);
});
