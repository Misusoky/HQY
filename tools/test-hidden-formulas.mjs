import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const elements=new Map();
  const get=id=>{
    if(!elements.has(id)){const classes=new Set();elements.set(id,{style:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)}})}
    return elements.get(id);
  };
  const context=vm.createContext({
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get},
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
    UI.closeSheet=()=>{}; UI.openSheet=()=>{}; UI.actResult=()=>{}; UI.syncGlobalBar=()=>{}; UI.goHome=()=>{};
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
  run("addToInventory([{name:'出宫腰牌',src:'御赐'}],{palacePass:true}); addToInventory([{name:'墨萤珀',mat:true,matKind:'药'}]); Game.goCity(); Game.cityGo('blackMarket'); Game.buyBlackMarket('incense')");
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
    state.npcs.queen.spy={active:true};state.npcs.consort.spy={active:true};
  `);
  assert.match(run('UI.sheetHiddenFormulaTargets()'),/皇后韩氏/);
  assert.doesNotMatch(run('UI.sheetHiddenFormulaTargets()'),/林太医/);
  run("Game.useHiddenFormula('queen'); Game.useHiddenFormula('queen')");
  assert.equal(run('state.energy'),75);
  const full=run("consortVitalityCap(state.npcs.queen,'queen')");
  assert(full>=50&&full<=70);
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen,"queen")'),full);
  run("Game.craftHiddenFormula('incenseFertility'); applyHiddenFormula(craftResult,'queen')");
  assert.equal(run('npcConceptionChance(state.npcs.queen,5)'),0.08);
  run('state.turn++; tickHiddenFormulaEffects(); tickHiddenFormulaEffects()');
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen,"queen")'),full-6);
  assert.equal(run('npcConceptionChance(state.npcs.queen,6)'),0.04);
  run('state.turn++; tickHiddenFormulaEffects(); state.turn++; tickHiddenFormulaEffects()');
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen,"queen")'),full-18);
  run('state.turn++; tickHiddenFormulaEffects()');
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen,"queen")'),full-18);
  assert.equal(run('npcConceptionChance(state.npcs.queen,12)'),0.08);
  run("addToInventory([{name:'墨萤珀',mat:true,matKind:'药'}],{blackMarket:true}); Game.craftHiddenFormula('medicineWeak'); applyHiddenFormula(craftResult,'queen')");
  run("Game.craftHiddenFormula('medicineDeath'); applyHiddenFormula(craftResult,'consort')");
  assert.equal(run('npcLifeEligible("consort")'),true);
  run('state=JSON.parse(JSON.stringify(state)); state.turn++; tickHiddenFormulaEffects(); tickHiddenFormulaEffects()');
  assert.equal(run('npcLifeEligible("consort")'),false);
  assert.equal(run('hiddenFormulaVitality(state.npcs.queen,"queen")'),full-28);
  assert.equal(run("state.npcLife.news.filter(n=>n.kind==='身故').length"),1);
  assert.match(run('state.npcLife.news[0].text'),/王贵妃.*身故/);
});

test('密用毒物全品类只认目标的在岗眼线，拦截不消耗',()=>{
  const run=fixture();
  run(`state.inventory=[{name:'孤烬丸',hiddenFormula:'medicineDeath',count:1,usable:true},{name:'沉枝篆',hiddenFormula:'incenseFertility',count:1,usable:true}];
    state.npcs.consort.spy={active:true};Game.useItem(0);`);
  assert.match(run('UI.sheetHiddenFormulaTargets()'),/需在对方宫里有仍在运作的眼线/);
  assert.match(run('UI.sheetHiddenFormulaTargets()'),/王贵妃/);
  assert.doesNotMatch(run('UI.sheetHiddenFormulaTargets()'),/皇后韩氏/);
  assert.equal(run("applyHiddenFormula(state.inventory[0],'queen')"),false);
  run("state.npcs.queen.spy={active:true,exposed:true};Game.useHiddenFormula('queen')");
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('state.energy'),100);
  assert.equal(run('state.npcs.queen.secretFormulaEffects'),undefined);
  run("delete state.npcs.queen.spy; Game.useItem(1)");
  assert.doesNotMatch(run('UI.sheetHiddenFormulaTargets()'),/皇后韩氏/);
  assert.match(run('UI.sheetHiddenFormulaTargets()'),/需在对方宫里有仍在运作的眼线/);
  assert.equal(run("applyHiddenFormula(state.inventory[1],'queen')"),false);
  run("state.npcs.queen.spy={active:true};");
  assert.equal(run("applyHiddenFormula(state.inventory[1],'queen')"),true);
  assert.equal(run('npcSpyRiskGrowth(state.npcs.queen.spy)'),10);
  run("Game.useItem(0);Game.useHiddenFormula('queen')");
  assert.equal(run('state.inventory.length'),0);
  assert.equal(run('state.energy'),90);
  assert.equal(run('state.npcs.queen.secretFormulaEffects.death.due'),6);
  assert.equal(run('npcSpyRiskGrowth(state.npcs.queen.spy)'),10);
});

test('出宫只收一次十五两，回宫再出重新收费，御赐腰牌不收费',()=>{
  const run=fixture();
  run("Game.openCity(); Game.cityGo('market'); Game.outing('market')");
  assert.equal(run("$('#cityview').classList.contains('on')"),false);
  run("state.protagonist.silver=14; Game.departCity(true)");
  assert.equal(run('state.outsidePalace'),undefined);
  assert.equal(run('state.protagonist.silver'),14);
  run("state.protagonist.silver=40; Game.departCity(true); Game.departCity(true); Game.cityGo('market'); Game.placeBack(); Game.cityGo('teahouse'); Game.placeBack()");
  assert.equal(run('state.protagonist.silver'),25);
  assert.equal(run("$('#cityview').classList.contains('on')"),true);
  run("Game.cityBack(); Game.departCity(true)");
  assert.equal(run('state.protagonist.silver'),10);
  run("Game.cityBack(); addToInventory([{name:'出宫腰牌',src:'御赐'}]); Game.goCity()");
  assert.equal(run('state.outsidePalace'),undefined);
  run("addToInventory([{name:'出宫腰牌',src:'御赐'}],{palacePass:true}); Game.goCity()");
  assert.equal(run('state.protagonist.silver'),10);
  assert.equal(run('state.outsidePalace'),'pass');
});

test('非剧情结果与对话收尾都回宫外地图，无须再次打点',()=>{
  const run=fixture();
  run("state.world={residence:'含凉殿正殿'}; Game.departCity(true); Game.cityGo('temple'); Game._placeCloseAfterResult=true; phase='NARRATING'; Game.closeActResult()");
  assert.equal(run("[$('#cityview').classList.contains('on'),$('#placeview').classList.contains('on'),state.location,phase].join('|')"),'true|false|京城·宫外|FOCUS_SELECT');
  run("Game.cityGo('teahouse'); $('#chatview').classList.add('on'); sceneCtx={who:'掌柜'}; phase='RESOLVING'; Game.sceneDone()");
  assert.equal(run("[$('#cityview').classList.contains('on'),$('#chatview').classList.contains('on'),state.location,phase].join('|')"),'true|false|京城·宫外|FOCUS_SELECT');
  assert.equal(run('state.protagonist.silver'),85);
  run("Game.cityBack()");
  assert.equal(run("state.location+'|'+$('#mapview').classList.contains('on')"),'含凉殿正殿|true');
  assert.equal(run('state.outsidePalace'),undefined);
});

test('易容膏不再上架或入囊，旧易容记录不再生效',()=>{
  const run=fixture();
  run("state.disguise={name:'王贵妃',turn:state.turn}; addToInventory([{name:'易容膏'}]); refreshShop(state)");
  assert.equal(run("disguiseActive(state)"),null);
  assert.equal(run("state.inventory.some(x=>x.name==='易容膏')"),false);
  assert.equal(run("state.system.shop.some(x=>x.name==='易容膏')"),false);
  assert.equal(run("BLACK_MARKET_GOODS.some(x=>x.name==='易容膏')"),false);
  assert.equal(run("marketNormalize([{name:'易容膏',kind:'药品'}],1).some(x=>x.name==='易容膏')"),false);
});

test('毒物成功后只加快协助眼线今后的败露风险，持久、不叠加、不传给新眼线',()=>{
  const run=fixture();
  run(`Math.random=()=>0.99;
    state.npcs.queen.spy={active:true,since:1,risk:6};
    state.npcs.consort.spy={active:true,since:1,risk:6};
    state.inventory=[{name:'薄霜篆',hiddenFormula:'incenseWeak',count:2,usable:true},
      {name:'沉枝篆',hiddenFormula:'incenseFertility',count:1,usable:true}];`);
  run('state.energy=4');
  assert.equal(run("applyHiddenFormula(state.inventory[0],'queen')"),false);
  assert.equal(run('npcSpyRiskGrowth(state.npcs.queen.spy)'),5);
  run('state.energy=100');
  assert.equal(run("applyHiddenFormula(state.inventory[0],'queen')"),true);
  assert.equal(run('state.npcs.queen.spy.risk'),6);
  assert.match(run('UI.gongSpiesHtml()'),/每旬 \+10 个百分点/);
  run('state=JSON.parse(JSON.stringify(state));state.turn++;tickNpcSpies()');
  assert.equal(run('state.npcs.queen.spy.risk'),16);
  assert.equal(run('state.npcs.consort.spy.risk'),11);
  run('delete state.npcs.queen.secretFormulaEffects.weak');
  assert.equal(run("applyHiddenFormula(state.inventory[0],'queen')"),true);
  run("Game.payNpcSpy('queen');state.turn++;tickNpcSpies()");
  assert.equal(run('state.npcs.queen.spy.risk'),11);
  assert.equal(run('state.npcs.consort.spy.risk'),16);
  run("state.npcs.queen.spy.active=false;Math.random=()=>0;Game.hireNpcSpy('queen')");
  assert.equal(run('npcSpyRiskGrowth(state.npcs.queen.spy)'),5);
});
