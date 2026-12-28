import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
  const boxes=new Map(), get=id=>{
    if(!boxes.has(id))boxes.set(id,{innerHTML:'',classList:{add(){},remove(){},toggle(){}}});
    return boxes.get(id);
  };
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
  const run=code=>vm.runInContext(code,c);
  run("state={turn:4,energy:90,time:{era:'元朔',year:1,month:3,xun:'上旬'},inventory:[],pending:[],factions:[],relationships:{},protagonist:{name:'闻人令仪',rank:'妃',silver:12,skills:{书:30,女红:30,医术:30,香道:30},attributes:{}},npcs:{王贵妃:{name:'王贵妃',rank:'贵妃',known:true,formulaVitality:45,formulaVitalityMax:60,health:'养病'},赵美人:{name:'赵美人',rank:'美人',known:true},青禾:{name:'青禾',rank:'宫女',known:true}}};phase='FOCUS_SELECT'; const notices=[]; toast=x=>notices.push(x); syncActionState=()=>{};logXunAction=()=>{};chronicleAdd=()=>{}; UI.closeSheet=()=>{};UI.updateStatusbar=()=>{};UI.actResult=(a,b,changes)=>notices.push(...changes)");
  return run;
}
test('同一手作品名与效用独立，绣作不加效用；新色料进份例，独立花材不进手作',()=>{
  const run=fixture();
  const get=fx=>run("craftAssignOutcome({category:'香'},state,()=>.2,()=>"+fx+")");
  assert.equal(get(.1).name,get(.5).name);
  assert.equal(get(.1).craftFx,'quiet');assert.equal(get(.5).craftFx,'guest');assert.equal(get(.9).craftFx,'');
  assert.equal(run("craftAssignOutcome({category:'绣',effect:' +100'},state,()=>.1,()=>0).effect"),'只作赏玩或相赠，无额外加成。');
  assert.equal(run("craftAssignOutcome({category:'药'},state,()=>.1,()=>0).craftFx"),'recovery');
  run("state.inventory=[{name:'海棠枝',mat:true,matKind:'花',count:1}];");
  assert.equal(run("Craft.materials().length"),0);
  assert.match(run("Craft.validate({materials:[{name:'海棠枝',count:1}],energy:20}).errors.join(' ')"),/花料可赠送.*小厨房入菜/);
  assert.ok(run('CRAFT_RESTOCK_POOL.length>25 && Object.keys(CRAFT_MATERIALS).length>65'));
  assert.ok(run("rollAllowanceMaterials(35).every(m=>CRAFT_MATERIALS[m.name].kind!=='花')"));
});
test('行囊点香不耗精力，临帖每次少耗两点，叠加失败不扣香，换旬失效',()=>{
  const run=fixture();
  run("state.inventory=[{name:'疏月香篆',crafted:true,category:'香',craftFx:'quiet',usable:true,count:2}];Game.useItem(0)");
  assert.equal(run('state.energy'),90);
  assert.equal(run('state.inventory[0].count'),1);
  run('Game.useItem(0)');
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run("practiceScentDiscount('book')"),2);
  assert.equal(run("practiceScentDiscount('solo')"),0);
  run("ensureXunBook=()=>{};libHeldBook=()=>({name:'书册',tier:1});advanceSkillWork=()=>({completed:false,work:{title:'临帖',progress:1,need:3}});Game.localPractice('书','book');Game.localPractice('书','book')");
  assert.equal(run('state.energy'),90-2*(run("focusEnergyCost('才艺修习')")-2));
  run('state.turn++');assert.equal(run("practiceScentDiscount('book')"),0);
});
test('待客香在实际会见才核销，仅一场；留到下一旬，换人和拒见都保留',()=>{
  const run=fixture();
  run("state.inventory=[{name:'疏月香篆',crafted:true,category:'香',craftFx:'guest',usable:true,count:1}]; Game.useItem(0); state.turn++");
  assert.equal(run('state.energy'),90);
  assert.equal(run("consumeCraftGuestScent(craftGuestScent('王贵妃'),'青禾')"),false);
  assert.equal(run("consumeCraftGuestScent(craftGuestScent('王贵妃'),'王贵妃')"),true);
  assert.equal(run("craftGuestScent('王贵妃')"),null);
  assert.equal(run('Object.keys(state.relationships).length'),0);
});
test('代送须本人真实接受且用过，才加气血一次；未服、旁人用、将来服均不加',()=>{
  const run=fixture();
  for(const [use,usedBy,expected] of [['','',45],['王贵妃说打算明日服下「疏月丸」。','',45],
      ['王贵妃的宫女亲自服下「疏月丸」。','青禾',45],['王贵妃亲自服下「疏月丸」。','王贵妃',55]]){
    run("state.npcs.王贵妃.formulaVitality=45; var parcel={t:'托药',proxyGift:{carrier:'青禾',target:'王贵妃',item:{name:'疏月丸',count:1,category:'药',crafted:true,craftFx:'recovery'}}}; state.pending=[parcel];");
    const narr='王贵妃当场收下「疏月丸」。'+use;
    const receipt={status:'received',quote:'王贵妃当场收下「疏月丸」',narrative:narr,usedBy,useQuote:usedBy?use:''};
    assert.equal(run("Game.finishProxyGift(parcel,"+JSON.stringify(receipt)+",{quiet:true})"),true);
    assert.equal(run('state.npcs.王贵妃.formulaVitality'),expected);
    assert.equal(run("Game.finishProxyGift(parcel,{narrative:"+JSON.stringify(narr)+"},{quiet:true})"),false);
  }
  assert.equal(run("craftRecoveryEligible('赵美人')"),false);
});
test('气血低于零才身故，零不退场；庭院种植已开放',()=>{
  const run=fixture();
  run("state.npcs.王贵妃.formulaVitality=-1; state.npcs.赵美人.formulaVitality=0; state.npcs.赵美人.formulaVitalityMax=65; tickHiddenFormulaEffects();tickHiddenFormulaEffects();");
  assert.equal(run("npcStoryExit(state,'王贵妃')"),'已故');
  assert.equal(run("npcStoryExit(state,'赵美人')"),'');
  assert.equal(run("state.npcLife.courtAftermath.names.length"),1);
  run("Game._place='courtyard';Game.renderPlaceActs()");
  assert.match(run("$('#placeActs').innerHTML"),/<button class="place-act"\s+onclick="Game\.placeAct\(\d+\)"><span>种植<\/span><\/button>/);
});

test('点整张材料卡选一份，盖选印并显示预计余量；点回取消，不先扣行囊',()=>{
  const run=fixture();
  run("state.npcs={};state.protagonist.skills.女红=30;state.inventory=[{name:'素绢',count:3,mat:true,matKind:'绣'},{name:'檀香末',count:2,mat:true,matKind:'香'}]; craftSel={mats:{},energy:20,inspiration:'',kind:'绣'}; const renders=[]; UI.renderSheet=(...args)=>renders.push(args)");
  assert.match(run("UI.sheetCraft()"),/aria-pressed="false"[^>]+data-craft-material="素绢"[^>]+>\s*<span class="studio-swatch-title">素绢<\/span><span class="studio-swatch-desc">余 3 份/);
  run("Game.craftMat('素绢');Game.craftMat('檀香末')");
  assert.equal(run("JSON.stringify(craftSel.mats)"),'{"素绢":1}');
  assert.match(run('UI.sheetCraft()'),/class="studio-swatch workbench-material" aria-pressed="true"[^>]+data-craft-material="素绢"[^>]+>\s*<span class="studio-swatch-title">素绢<\/span><span class="studio-swatch-desc">余 2 份/);
  assert.equal(run('state.inventory[0].count'),3);
  assert.equal(run('renders[0][2]'),true);
  run("Game.craftMat('素绢')");
  assert.equal(run('Object.keys(craftSel.mats).length'),0);
  assert.match(run("Craft.validate({materials:[{name:'素绢',count:2}],energy:20}).errors.join(' ')"),/每种材料只能放 1 份/);
  assert.equal(run("Craft.validate({materials:[{name:'素绢',count:1}],energy:20}).ok"),true);
});

test('厨房共用手作点选卡，食材最多一份，选择和取消都不先扣行囊',()=>{
  const run=fixture();
  run("state.inventory=[{name:'粳米',count:4,mat:true,matKind:'食'}];kitSel={mats:{},energy:20,inspiration:''};const renders=[];UI.renderSheet=(...x)=>renders.push(x)");
  assert.match(run('UI.sheetKitchen()'),/class="paper-workbench" aria-label="小厨房"/);
  assert.match(run('UI.sheetKitchen()'),/paper-submit[^>]*><span>下厨<\/span><small>精力 −20<\/small>/);
  assert.match(run('UI.sheetKitchen()'),/aria-pressed="false"[^>]*data-craft-material="粳米"[^>]*Game.kitMat/);
  run("Game.kitMat('粳米')");
  assert.equal(run('kitSel.mats.粳米'),1);
  assert.equal(run('state.inventory[0].count'),4);
  assert.match(run("UI.sheetKitchen()"),/class="studio-swatch workbench-material" aria-pressed="true"[^>]*>\s*<span class="studio-swatch-title">粳米<\/span><span class="studio-swatch-desc">余 3 份/);
  assert.equal(run('renders[0][2]'),true);
  assert.match(run("Cook.validate({materials:[{name:'粳米',count:2}],energy:20}).errors.join(' ')"),/每种食材只能放 1 份/);
  run("Game.kitMat('粳米')");
  assert.equal(run('Object.keys(kitSel.mats).length'),0);
});

test('选中材料的专名继承纸卡文字颜色，不带默认强调色',()=>{
  const run=fixture();
  run("state.inventory=[{name:'雪茶香芯',count:4,mat:true,matKind:'香'}]; craftSel={mats:{雪茶香芯:1},energy:20,inspiration:'',kind:'香'};");
  run("document.createDocumentFragment=()=>({parts:[],appendChild(n){this.parts.push(n)}});document.createElement=tag=>({tag});document.createTextNode=text=>({text})");
  assert.equal(run("UI.markNode('雪茶香芯').parts[0].tag"),'em');
  assert.match(run('UI.sheetCraft()'),/class="studio-swatch-title">雪茶香芯<\/span>/);
  const css=readFileSync('css/game.css','utf8');
  assert.match(run('UI.sheetCraft()'),/studio-seal" aria-hidden="true"><\/span>/);
  assert.match(css,/\.workbench-material :is\(\.studio-swatch-title,\.studio-swatch-desc\) :is\(em,\.em\)\{color:inherit\}/);
});

test('小厨房代做只列本宫当膳食差的宫女，保留选料与灵感，出菜不练主控烹饪',async()=>{
  const run=fixture();
  run(`state.energy=3; state.protagonist.skills.烹饪=80; state.inventory=[{name:'粳米',count:4,mat:true,matKind:'食'}];
    Object.assign(state.npcs,{
      春杏:{name:'春杏',servant:{role:'maid',job:'贴身',extraJobs:['膳食'],skill:'膳食'}},
      秋月:{name:'秋月',servant:{role:'maid',job:'膳食',skill:'针线'}},
      夏荷:{name:'夏荷',servant:{role:'maid',job:'针线',skill:'膳食'}},
      明安:{name:'明安',servant:{role:'eunuch',job:'膳食',skill:'膳食'}},
      旧人:{name:'旧人',servant:{role:'maid',job:'膳食',status:'已遣出',skill:'膳食'}}});
    state.servantIds=['秋月','春杏','夏荷','明安','旧人'];
    Game._place='kitchen'; UI.renderSheet=()=>{};`);
  assert.equal(run("Cook.maidCooks().map(x=>x.id).join()"),'春杏,秋月');
  assert.match(run('UI.sheetKitchen()'),/亲自下厨.*宫女代做/);
  assert.throws(()=>run("Cook.parse('{}',{materials:[]})"),/缺少名字/);
  run("Game.kitMat('粳米');Game.kitInsp('做碗粥');Game.kitMode('maid');Game.kitMaid('春杏')");
  assert.match(run('UI.sheetKitchen()'),/春杏 · 擅膳食/);
  assert.doesNotMatch(run('UI.sheetKitchen()'),/二、投入精力|夏荷|明安|旧人/);
  assert.equal(run('Cook.validate(Game.kitInput()).ok'),true);
  assert.equal(run('Game.kitInput().inspiration'),'做碗粥');
  assert.equal(run("Cook.validate({...Game.kitInput(),maidId:'夏荷'}).ok"),false);
  run(`let cookReq; let cookRaw=JSON.stringify({name:'粳米粥',quality:'精巧',traits:['清甜']});
    callModel=async(msg)=>{cookReq=JSON.parse(msg.slice(msg.indexOf('{')));return cookRaw}`);
  const item=await run('Cook.make(Game.kitInput())');
  assert.equal(item.quality,'珍品');
  assert.equal(item.maker,'春杏');
  assert.equal(item.skillGain,0);
  assert.equal(run('cookReq.cook.skill'),55);
  assert.equal(run('cookReq.cook.delegated'),true);
  assert.equal(run('state.energy'),3);
  assert.equal(run('state.protagonist.skills.烹饪'),80);
  assert.equal(run("craftInventoryCount('粳米')"),3);
  assert.equal(run('state.kitchen.history[0].maker'),'春杏');
  assert.match(run("cookResult=state.inventory.find(x=>x.cook);UI.sheetCookResult()"),/下厨人<\/span><span class="cnt">春杏/);
  assert.doesNotMatch(run('UI.sheetCookResult()'),/烹饪<\/span>/);
  await assert.rejects(run('Cook.make(Game.kitInput())'),/本旬已请宫女代做/);
  run("state.turn++;Game.kitMaid('秋月')");
  assert.equal((await run('Cook.make(Game.kitInput())')).quality,'寻常');
  run("state.turn++;Game.kitMaid('春杏');cookRaw=JSON.stringify({name:'焦米粥',quality:'粗陋',traits:['焦糊'],dark:true})");
  assert.equal((await run('Cook.make(Game.kitInput())')).quality,'粗陋');
});

test('代做失败或宫女调岗不扣料、不占次数，自己下厨仍按主控技能结算',async()=>{
  const run=fixture();
  run(`state.inventory=[{name:'粳米',count:2,mat:true,matKind:'食'}];
    state.npcs.青禾.servant={role:'maid',job:'膳食',skill:'膳食'};state.servantIds=['青禾'];
    let input={materials:[{name:'粳米',count:1}],mode:'maid',maidId:'青禾',energy:20};
    callModel=async()=>{throw Error('模型无响应')}`);
  await assert.rejects(run('Cook.make(input)'),/模型无响应/);
  run(`let raw=JSON.stringify({name:'粳米羹',quality:'精巧',traits:['清甜']});
    callModel=async()=>{state.npcs.青禾.servant.job='守门';return raw}`);
  await assert.rejects(run('Cook.make(input)'),/代做条件已变/);
  assert.equal(run('Cook.delegatedThisTurn()'),false);
  assert.equal(run("craftInventoryCount('粳米')"),2);
  run('callModel=async()=>raw');
  const item=await run("Cook.make({...input,mode:'self'})");
  assert.equal(item.maker,'闻人令仪');
  assert.equal(item.quality,'寻常');
  assert.equal(run('state.protagonist.skills.烹饪'),1);
  assert.equal(run('state.energy'),70);
});

test('静读香按品质减耗；旧库存详情自动更新，同旬不叠加且原有旧存档仍能读',()=>{
  const run=fixture();
  assert.equal(run("['粗陋','寻常','精巧','珍品','绝品'].map(quietScentDiscount).join()"),'2,4,5,6,7');
  run(`const item={name:'香',crafted:true,usable:true,category:'香',craftFx:'quiet',quality:'寻常',effect:'旧文案少耗 2 点精力',count:2};
    state.inventory=[item];craftResult=item;state.craft={quietTurn:state.turn};`);
  assert.equal(run("practiceScentDiscount('book')"),2);
  assert.match(run('UI.sheetCraftResult()'),/少耗 4 点精力/);
  assert.match(run("craftAssignOutcome({quality:'珍品',category:'香'},state,()=>.2,()=>.1).effect"),/少耗 6 点精力/);
  run('state.turn++;Game.useItem(0);Game.useItem(0)');
  assert.equal(run('item.count'),1);
  assert.equal(run("practiceScentDiscount('book')"),4);
  run(`selSkill='书';ensureXunBook=()=>{};libHeldBook=()=>({name:'谱册',tier:1});
    advanceSkillWork=()=>({completed:false,work:{title:'读谱',progress:1,need:3}});Game.localPractice('书','book');`);
  assert.equal(run('state.energy'),90-(run("focusEnergyCost('才艺修习')")-4));
});

test('三处共用精力签；针线减耗和厨房代做规则不因界面合并改变',()=>{
  const run=fixture();
  run(`state.energy=17;studioSel.energy=10;
    state.inventory=[{name:'素绢',count:3,mat:true,matKind:'绣'},{name:'粳米',count:2,mat:true,matKind:'食'}];
    craftSel={kind:'绣',mats:{素绢:1},energy:20,inspiration:''};
    kitSel={mats:{粳米:1},energy:10,inspiration:'',mode:'self'};
    needleworkDutyDiscount=kind=>kind==='绣'?3:0;`);
  assert.match(run('UI.sheetStudio()'),/class="studio-effort" aria-pressed="true"[^>]*Game.studioEnergy\(10\)/);
  assert.match(run('UI.sheetCraft()'),/class="studio-effort" aria-pressed="true"[^>]*energy-20"\s+onclick/);
  assert.match(run('UI.sheetCraft()'),/精力 −17/);
  assert.match(run('UI.sheetKitchen()'),/class="studio-effort" aria-pressed="false"[^>]*energy-20" disabled[^>]*Game.kitEnergy/);
  run("kitSel.mode='maid'");
  assert.doesNotMatch(run('UI.sheetKitchen()'),/studio-efforts/);
  assert.match(run('UI.sheetKitchen()'),/class="studio-swatch workbench-material" aria-pressed="true"/);
});
