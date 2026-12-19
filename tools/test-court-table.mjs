import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map();
  const get=id=>{
    if(!els.has(id))els.set(id,{textContent:'',classList:{toggle(_cls,on){this.on=on}},style:{}});
    return els.get(id);
  };
  get('#tbEpithetStat').parentElement=get('.gb-stats');
  const ctx=vm.createContext({$:get,window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem(){return null}},setTimeout(){},document:{documentElement:{dataset:{}},querySelector:get,addEventListener(){}},console});
  for(const p of ['js/content.js','js/rules.js','js/storage.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  return {ctx,get,run:code=>vm.runInContext(code,ctx)};
}

test('检查重名、保留位号、非法人数和预留主控后的席位',()=>{
  const {run}=fixture();
  for(const value of ["{names:['采女','采女'],cap:1}","{names:['皇帝'],cap:1}","{names:['官女子'],cap:1}","{names:['云'],cap:1.2}","{names:['云'],cap:-1}"]){
    assert.throws(()=>run(`validateCourtTable({...defaultCourtTable(),正九品:${value}})`));
  }
  run("const table=defaultCourtTable();for(const t of Object.keys(WL_LOW_RANKS))table[RANK_GRADE[t]].cap=0;table.正七品.cap=5");
  assert.throws(()=>run("openingSeats(table,'常在')"),/至少/);
  assert.throws(()=>run("openingSeats(table,'采女')"),/初封/);
  assert.equal(run("openingSeats(table,'官女子').low.length"),5);
});

test('同阶共额，主控与未识 NPC 都占位，年选托底，读档保留称谓及命途门槛',()=>{
  const {run}=fixture();
  run(`const table=defaultCourtTable();
    for(const t of Object.keys(WL_LOW_RANKS))table[RANK_GRADE[t]].cap=0;
    table.正七品={names:['月华','星华','云华'],cap:6};
    crRollAttrs();state=buildOpeningWorld({name:'李初雪',rank:'常在（正七品）',attributes:cr.attrs,skills:{}},table).state;
    table.正七品.cap=0;`);
  assert.equal(run("courtCount(state,'正七品')"),6);
  assert.equal(run("Object.values(state.npcs).filter(n=>rankTitleOf(n.rank)).length"),8);
  assert.equal(run("mlRankNow(state)"),5);
  assert.equal(run("sceneAddress('皇帝').title"),'李月华');
  assert.equal(run("state.time.year++;rankTitleOf(annualConsortIntake().rank)"),'官女子');
  assert.equal(run("readSave(JSON.parse(JSON.stringify({format:'hqy-court-1',courtSave:{state}}))).state.courtTable.正七品.cap"),6);
  assert.throws(()=>run("state.courtTable.正七品.cap=5;readSave({state})"),/超出/);
  assert.equal(run("readSave({protagonist:{rank:'常在'}},true).state.courtTable"),undefined);
});

test('晋位满额不能越资，降位跳过满阶，和亲沿用宁号',()=>{
  const {run}=fixture();
  run(`state={turn:1,time:{year:1,month:3,xun:'下旬'},courtTable:defaultCourtTable(),protagonist:{rank:'贵人',attributes:{忌惮:99}},npcs:{甲:{rank:'嫔'}},relationships:{}};
    state.courtTable.从四品={names:['丽仪','云仪'],cap:1};`);
  assert.equal(run("rankLadder(state).full"),true);
  assert.equal(run("promotionResult(rankLadder(state))"),'');
  assert.equal(run("courtLower(state,'贵嫔')"),'贵人');
  assert.equal(run("state.npcs.甲.dead=true;promotionResult(rankLadder(state))"),'嫔');
  assert.equal(run("const t=defaultCourtTable();t.正三品.names=['夫人'];state=buildHeqinOpening(t);sceneAddress('皇帝').title"),'宁夫人');
});

function topFixture(names,cap){
  const {run}=fixture();
  run(`state={turn:15,time:{year:1,month:6,xun:'下旬'},courtTable:defaultCourtTable(),
      protagonist:{name:'闻人令仪',rank:'从一品皇贵妃',rankEpithet:'宁',attributes:{忌惮:99}},
      npcs:{皇后赵氏:{name:'皇后赵氏',realName:'赵玉',rank:'正一品 皇后',health:'病重'}},relationships:{},rankProg:{merit:9}};
    state.courtTable.正一品={names:${JSON.stringify(names)},cap:${cap}};
    const queen=state.npcs.皇后赵氏;
    phase='FOCUS_SELECT';disguiseActive=()=>null;
    UI.closeSheet=UI.updateStatusbar=UI.flashDeltas=syncActionState=toast=removeCompletedPlotItems=()=>{};
    servantQuotaSync=syncAvatarsToRanks=longBuffAfterGains=()=>{};
    UI.markHtml=x=>x;
    for(const sel of ['#palaceNewsModal','#promoteModal']){
      const flags=new Set();$(sel).classList={add:x=>flags.add(x),remove:x=>flags.delete(x),contains:x=>flags.has(x)};
    }`);
  return run;
}

test('正一品同阶可逐个选，模型不能代选；授位、封号与职权各自独立',()=>{
  for(const names of [['皇后','昭仪首席','元妃'],['元妃','昭仪首席']]){
    for(const selected of ['元妃','昭仪首席']){
      const run=topFixture(names,2);
      run("applyPatch({'protagonist.rank':'皇后',topGrant:{name:'皇后',office:'中宫'},palaceOffice:{suspended:false}})");
      assert.equal(run('state.protagonist.rank'),'从一品皇贵妃');
      assert.equal(run("Game.seekPromotion();Game._topPick.names.join('/')"),names.filter(n=>n!=='皇后').join('/'));
      assert.equal(run("Game.closePromotion();state.topGrant"),undefined);
      run(`Game.seekPromotion();Game.chooseTopTitle(Game._topPick.names.indexOf('${selected}'));Game.chooseTopTitle(0)`);
      assert.equal(run('state.topGrant.name'),selected);
      assert.equal(run('state.topGrant.office'),'');
      assert.equal(run('sceneAddress("皇帝").title'),'宁'+selected);
      assert.equal(run("courtCount(state,'正一品')"),2);
      assert.equal(run('mlRankNow(state)'),28);
      assert.equal(run('monthlySalaryFor(state.protagonist.rank)'),105);
      assert.equal(run('servantQuota(state.protagonist.rank)'),15);
      assert.equal(run('chamberRankTier(state.protagonist.rank)'),1.7);
      assert.equal(run('!!(state.palaceOffice||state.feastOffice)'),false);
      assert.doesNotMatch(run("$('#promoteBody').innerHTML"),/皇后|中宫|册后/);
      assert.equal(run("state.chronicle.filter(x=>x.text.startsWith('晋位：')).length"),1);
      assert.equal(run("state=readSave(JSON.parse(JSON.stringify({format:'hqy-court-2',courtSave:{state}}))).state;repairOccupiedQueenRank(state);courtLabel(state.protagonist.rank)"),'正一品'+selected);
      assert.equal(run("applyPatch({'protagonist.rank':'皇后','topGrant.name':'皇后'});state.topGrant.name"),selected);
      assert.equal(run("applyPatch({'protagonist.rank':sceneAddress('皇帝').title});state.topGrant.name"),selected);
      assert.equal(run("applyPatch({'protagonist.rank':'贵妃'});state.topGrant"),undefined);
    }
  }
});

test('正一品真满、空缺再授、仅皇后时独占，选择前复核席位',()=>{
  const run=topFixture(['元妃','皇后'],1);
  assert.equal(run('rankLadder(state).full'),true);
  assert.equal(run("queen.status='废黜';Game.seekPromotion();Game._topPick.names.length"),2);
  assert.equal(run("queen.status='';Game.chooseTopTitle(1);state.protagonist.rank"),'从一品皇贵妃');
  assert.equal(run("queen.dead=true;Game.seekPromotion();Game.chooseTopTitle(1);state.topGrant.office"),'中宫');
  assert.equal(run('monthlySalaryFor(state.protagonist.rank)'),125);
  assert.equal(run('servantQuota(state.protagonist.rank)'),18);
  assert.equal(topFixture(['皇后'],2)('rankLadder(state).crownBlocked'),true);
});

test('上一版自定义最高阶按当时所见首名恢复，默认和亲档照旧册后',()=>{
  const run=topFixture(['昭仪首席','元妃'],1);
  assert.equal(run(`queen.dead=true;state.protagonist.rank='正一品皇后';
    state=readSave({format:'hqy-court-1',courtSave:{state}}).state;
    normalizeTopGrant(state);sceneAddress('皇帝').title`),'宁昭仪首席');
  assert.equal(run("state.topGrant.office"),'');
  const original=topFixture(['皇后'],1);
  assert.equal(original("delete state.courtTable;state.openingRoute={id:'heqin'};queen.dead=true;Game.seekPromotion();state.protagonist.rank"),'正一品皇后');
  assert.equal(original('state.protagonist.rankEpithet'),'宁');
  assert.equal(original('state.topGrant'),undefined);
});

test('从三品等普通同阶位号由玩家选择，保留品级、称呼、册命和存档',()=>{
  const run=topFixture(['皇后','元妃'],2);
  run(`state.protagonist.rank='正四品贵嫔';state.rankProg.merit=0;
    state.courtTable.从三品={names:['昭仪','昭容','昭媛'],cap:9};`);
  assert.equal(run('promotionResult(rankLadder(state))'),'昭仪');
  assert.equal(run("applyPatch({'protagonist.rank':'昭容',courtRankChoice:{grade:'从三品',name:'昭容'}});state.protagonist.rank"),'正四品贵嫔');
  assert.equal(run("Game.seekPromotion();Game._topPick.names.join('/')"),'昭仪/昭容/昭媛');
  assert.match(run("$('#promoteTitle').textContent"),/从三品/);
  assert.equal(run('Game.closePromotion();state.protagonist.rank'),'正四品贵嫔');
  run("Game.seekPromotion();Game.chooseTopTitle(1)");
  assert.equal(run('state.protagonist.rank'),'从三品昭仪');
  assert.equal(run("courtCount(state,'从三品')"),1);
  assert.equal(run('courtLabel(state.protagonist.rank)'),'从三品昭容');
  assert.equal(run('sceneAddress("皇帝").title'),'宁昭容');
  assert.match(run("$('#promoteBody').innerHTML"),/从三品昭容/);
  assert.match(run('UI.rankTableHtml()'),/昭仪、昭容、昭媛 · 当前：昭容/);
  run("state=readSave(JSON.parse(JSON.stringify({format:'hqy-court-2',courtSave:{state}}))).state");
  assert.equal(run('courtLabel(state.protagonist.rank)'),'从三品昭容');
  run("applyPatch({'courtRankChoice.name':'昭媛','protagonist.rank':'昭媛'})");
  assert.equal(run('courtLabel(state.protagonist.rank)'),'从三品昭容');
  run("applyPatch({'protagonist.rank':'贵嫔'})");
  assert.equal(run('state.courtRankChoice'),undefined);
});

test('并列位号弹出后席位被占，不能凭旧列表越过人数限制',()=>{
  const run=topFixture(['皇后','元妃'],2);
  run(`state.protagonist.rank='正四品贵嫔';state.rankProg.merit=0;
    state.courtTable.从三品={names:['昭仪','昭容'],cap:1};Game.seekPromotion();
    state.npcs.陆昭仪={rank:'从三品昭仪',health:'康健'};Game.chooseTopTitle(1);`);
  assert.equal(run('state.protagonist.rank'),'正四品贵嫔');
  assert.equal(run('state.courtRankChoice'),undefined);
});

test('开局表单可重排原位号，九嫔、四妃和「妃」均可挪，仍检查全表重名与保留头衔',()=>{
  const {run}=fixture();
  run(`const table=defaultCourtTable();
    const old=table.从一品.names;
    table.从一品.names=['淑妃','德妃','贤妃','妃'];
    table.从二品.names=['良妃'];
    table.正三品.names=old;
    [table.从三品.names,table.正四品.names]=[table.正四品.names,table.从三品.names];
    $('#courtCustom').checked=true;
    $('#courtRows').children=COURT_GRADES.map(g=>({querySelectorAll:()=>[
      {value:table[g].names.join('、')},{value:String(table[g].cap)}]}));`);
  assert.equal(run("Game.readCourt().从一品.names.join('、')"),'淑妃、德妃、贤妃、妃');
  assert.equal(run("Game.readCourt().正三品.names[0]"),'皇贵妃');
  assert.equal(run("openingRankChoices(Game.readCourt()).find(x=>x.grade==='正四品').label"),'昭仪');
  assert.throws(()=>run("table.从二品.names=['妃'];Game.readCourt()"),/重复/);
  assert.throws(()=>run("table.正一品.names=['元妃'];table.从二品.names=['皇后'];Game.readCourt()"),/保留/);
  assert.throws(()=>run("table.从二品.names=['官女子'];Game.readCourt()"),/保留/);
});

test('互换的默认位号不干扰前端晋位、名额俸禄、称呼和存档',()=>{
  const run=topFixture(['皇后','元妃'],2);
  run(`state.protagonist.rank='从二品贤妃';
    const t=state.courtTable;
    [t.从一品.names,t.正二品.names]=[t.正二品.names,t.从一品.names];
    t.正二品.names.push('婕妤');
    state.rankProg.merit=0;validateCourtTable(t);`);
  assert.equal(run("courtPatchRank(state,'贵妃')"),'皇贵妃');
  assert.equal(run("courtPatchRank(state,'从一品贵妃')"),'皇贵妃');
  assert.equal(run("courtPatchRank(state,'正二品贵妃')"),'');
  assert.equal(run("Game.seekPromotion();Game._topPick.names.join('、')"),'皇贵妃、婕妤');
  assert.equal(run("Game.chooseTopTitle(0);state.protagonist.rank"),'正二品贵妃');
  assert.equal(run("courtLabel(state.protagonist.rank)"),'正二品皇贵妃');
  assert.equal(run("sceneAddress('皇帝').title"),'宁皇贵妃');
  assert.equal(run("monthlySalaryFor(state.protagonist.rank)"),run("monthlySalaryFor('正二品贵妃')"));
  assert.equal(run("courtCount(state,'正二品')"),1);
  assert.equal(run("applyPatch({'protagonist.rank':'正二品皇贵妃'});state.protagonist.rank"),'正二品贵妃');
  assert.equal(run("state=readSave(JSON.parse(JSON.stringify({format:'hqy-court-2',courtSave:{state}}))).state;courtLabel(state.protagonist.rank)"),'正二品皇贵妃');
});
