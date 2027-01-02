import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map();
  const get=id=>{
    if(!els.has(id))els.set(id,{textContent:'',setAttribute(name,x){this[name]=x},removeAttribute(name){delete this[name]},toggleAttribute(name,on){this[name]=on},classList:{toggle(_cls,on){this.on=on}},style:{},dataset:{}});
    return els.get(id);
  };
  get('#tbEpithetStat').parentElement=get('.gb-stats');
  const ctx=vm.createContext({$:get,window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem(){return null}},setTimeout(){},document:{documentElement:{dataset:{}},querySelector:get,addEventListener(){}},console});
  for(const p of ['js/content.js','js/rules.js','js/storage.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  return {ctx,get,run:code=>vm.runInContext(code,ctx)};
}

test('和亲旧档拆封号，已晋位存档恢复封号且不动当前位份',()=>{
  const {run}=fixture();
  assert.equal(run(`state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'正三品宁妃'},npcs:{}};
    normalizeProtagonistRank(state);normalizeProtagonistRank(state);
    [state.protagonist.rankEpithet,state.protagonist.rank,consortTitleOf(state.protagonist.name,state.protagonist.rank,state.protagonist.rankEpithet)].join('|')`),'宁|正三品妃|宁妃');
  assert.equal(run(`state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'从二品贤妃'},npcs:{}};
    normalizeProtagonistRank(state);
    [state.protagonist.rankEpithet,state.protagonist.rank,sceneAddress('皇后').callMe].join('|')`),'宁|从二品贤妃|宁贤妃');
  assert.match(run('addressBrief(state)'),/现称「宁贤妃」.*升降沿用封号「宁」/);
});

test('晋升及降位都不接受模型夹带的封号，合称不混入位份',()=>{
  const {run}=fixture();
  const result=run(`
    state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'正三品宁妃'},turn:12,time:{},npcs:{},relationships:{}};
    normalizeProtagonistRank(state);
    statSnapshot=()=>({at:{}});relSnapshotNum=()=>({});disguiseActive=()=>null;
    rankLadder=()=>({canPush:true,items:[],windowSerial:10});promotionResult=()=>'贤妃';
    noteFamilyPromotion=()=>{};chronicleAdd=()=>{};toast=()=>{};removeCompletedPlotItems=()=>{};
    servantQuotaSync=()=>{};syncAvatarsToRanks=()=>{};longBuffAfterGains=()=>{};
    applyPatch({protagonist:{rank:'宁贤妃',rankEpithet:'假'},'protagonist.rankEpithet':''});
    const raised=state.protagonist.rank+'|'+sceneAddress('皇后').title;
    applyPatch({'protagonist.rank':'正三品妃'});
    raised+'|'+state.protagonist.rank+'|'+state.protagonist.rankEpithet;
  `);
  assert.equal(result,'从二品贤妃|宁贤妃|正三品妃|宁');
});

test('顶栏拆开封号与位份，无封号时不占位置',()=>{
  const {run,get}=fixture();
  run(`UI.syncGlobalBar=()=>{};fmtTime=()=> '七月下旬';
    state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'从二品贤妃'},npcs:{},energy:80};
    UI.updateHomebar();`);
  assert.equal(get('#tbEpithet').textContent,'宁');
  assert.equal(get('#tbRank').textContent,'贤妃');
  assert.equal(get('#tbEpithetStat').hidden,false);
  assert.equal(get('.gb-stats').classList.on,true);
  run(`state={protagonist:{name:'沈明月',rank:'正五品贵人'},npcs:{},energy:80};
    UI.updateHomebar()`);
  assert.equal(get('#tbEpithetStat').hidden,true);
  assert.equal(get('.gb-stats').classList.on,false);
  assert.equal(get('#tbRank').textContent,'贵人');
  assert.equal(run("sceneAddress('皇后').title"),'沈贵人');
  const html=readFileSync('index.html','utf8');
  assert.ok(html.indexOf('id="tbEpithetStat"')<html.indexOf('id="tbRank"'));
});


test('中宫在位：满条件仍只到皇贵妃，皇贵妃不显示争取晋位，模型也不能越过',()=>{
  const {run}=fixture();
  run(`state={turn:15,time:{year:1,month:6,xun:'下旬'},protagonist:{name:'闻人令仪',rank:'正三品妃',attributes:{忌惮:99}},
    npcs:{皇后赵氏:{name:'皇后赵氏',rank:'正一品 皇后',health:'病重'}},relationships:{},rankProg:{merit:9}};
    mlFavor=()=>100;heirSeatCount=()=>2;disguiseActive=()=>null;
    UI.flashDeltas=()=>{};
    noteFamilyPromotion=()=>{};chronicleAdd=()=>{};toast=()=>{};removeCompletedPlotItems=()=>{};
    servantQuotaSync=()=>{};syncAvatarsToRanks=()=>{};longBuffAfterGains=()=>{};phase='FOCUS_SELECT';`);
  assert.equal(run('promotionResult(rankLadder(state))'),'皇贵妃');
  assert.equal(run(`applyPatch({protagonist:{rank:'皇后'}});rankTitleOf(state.protagonist.rank)`),'皇贵妃');
  run(`state.turn++;state.rankProg={merit:9};`);
  assert.doesNotMatch(run('UI.rankPaneHtml()'),/争取晋位/);
  assert.doesNotMatch(run('UI.rankPaneHtml()'),/中宫仍在位，可继续积攒实绩|请废皇后|前往布局/);
  assert.equal(run(`applyPatch({'protagonist.rank':'皇后'});rankTitleOf(state.protagonist.rank)`),'皇贵妃');
  assert.equal(run(`state.npcs.皇后赵氏.dead=true;promotionResult(rankLadder(state))`),'皇后');
});

test('已误封的旧档按大事记恢复原位份，保留封号与其他进度；正常继后不回退',()=>{
  const {run}=fixture();
  run(`state={protagonist:{name:'闻人令仪',rank:'正一品皇后',rankEpithet:'宁',silver:802},npcs:{皇后赵氏:{rank:'正一品 皇后'}},
    chronicle:[{text:'晋位：正二品贵妃 → 正一品皇后'}]};
    repairOccupiedQueenRank(state);repairOccupiedQueenRank(state);`);
  assert.equal(run('rankTitleOf(state.protagonist.rank)'), '贵妃');
  assert.equal(run('state.protagonist.rankEpithet'), '宁');
  assert.equal(run('state.protagonist.silver'),802);
  assert.equal(run(`state.protagonist.rank='正一品皇后';state.npcs.皇后赵氏.status='废黜';
    repairOccupiedQueenRank(state);rankTitleOf(state.protagonist.rank)`),'皇后');
});

test('旧档用人物状态或关系备注记载先皇后已故时，读档保留继后及月俸',()=>{
  const {run}=fixture();
  for(const death of ["state.npcs.皇后赵氏.status='已死'", "state.relationships.赵玉={note:'已故'}"]){
    run(`state=JSON.parse(JSON.stringify(DEFAULT_SAVE));
      state.protagonist.rank='正一品皇后';
      state.npcs={皇后赵氏:{name:'皇后赵氏',realName:'赵玉',rank:'正一品 皇后',known:true}};
      state.relationships={};
      state.chronicle=[{text:'晋位：皇贵妃 → 皇后'}];
      ${death};
      normalizeState(state);`);
    assert.equal(run('rankTitleOf(state.protagonist.rank)'),'皇后',death);
    assert.equal(run('state.protagonist.salary'),`每月${run("monthlySalaryFor('皇后')")}两，月初份例领取`,death);
    assert.equal(run("state.protagonist.rank='从一品皇贵妃';rankLadder(state).next"),'皇后',death);
  }
});

test('养心殿御答只结算一次，拒绝不赐号，次旬准赐不晋位',()=>{
  const {run}=fixture();
  run(`state={turn:1,energy:80,protagonist:{rank:'正五品贵人'},npcs:{}};
    phase='FOCUS_SELECT';Game._place='yangxin';courtDetained=disguiseActive=()=>false;
    syncActionState=chronicleAdd=UI.updateStatusbar=Game.renderPlaceActs=()=>{};
    chamberFavor=()=>50;Game.askEpithet();Game.askEpithet()`);
  assert.equal(run('state.energy'),60);
  assert.equal(run('state.protagonist.rankEpithet'),undefined);
  assert.match(run('state.epithetPetition.reply'),/容后/);
  run('state.turn++;chamberFavor=()=>51;Game.askEpithet();Game.askEpithet()');
  assert.match(run('state.epithetPetition.reply'),/准了/);
  assert.equal(run('state.protagonist.rank'),'正五品贵人');
  assert.equal(run('state.turn++;Game.askEpithet();state.energy'),40);
  assert.equal(run('state.protagonist.rankEpithet.length'),1);
});
