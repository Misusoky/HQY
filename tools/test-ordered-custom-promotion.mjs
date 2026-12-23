import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

function fixture(){
  const dom=new Map(),element=id=>{
    if(!dom.has(id)){
      const cls=new Set();
      dom.set(id,{textContent:'',innerHTML:'',value:'',classList:{contains:c=>cls.has(c),add:c=>cls.add(c),remove:c=>cls.delete(c)}});
    }
    return dom.get(id);
  };
  const c=vm.createContext({console,document:{documentElement:{dataset:{}},addEventListener(){},querySelector:element},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){}});
  for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),c,{filename:f});
  const run=s=>vm.runInContext(s,c);
  run(`state={turn:5,time:{year:1,month:3,xun:'下旬'},protagonist:{name:'李云卿',rank:rankWithGrade('官女子'),
    attributes:{忌惮:21}},rankProg:{merit:0},npcs:{},relationships:{},heirs:[],chronicle:[],inventory:[],
    pending:[],courtTable:defaultCourtTable()};
    phase='FOCUS_SELECT';syncActionState=()=>{};UI.updateStatusbar=UI.closeSheet=UI.flashDeltas=()=>{};
    Game.showPromotion=()=>{};Game.closePromotion=()=>{};`);
  return {run,element};
}
test('原截图数值只有忌惮达标；位份面板和实际册命都从从九品晋到正九品，并可自选同品异称',()=>{
  const {run,element}=fixture();
  run(`state.courtTable.正九品.names=['采女','奉花'];`);
  assert.equal(run('rankLadder(state).met'),1);
  assert.match(run('UI.rankPaneHtml()'),/下一阶：采女、奉花/);
  assert.equal(run('Game.seekPromotion()'),true);
  assert.match(element('#promoteTitle').textContent,/正九品/);
  assert.equal(run('state.protagonist.rank'),'从九品官女子');
  run('Game.chooseTopTitle(1)');
  assert.equal(run('state.protagonist.rank'),'正九品采女');
  assert.equal(run('courtLabel(state.protagonist.rank)'),'正九品奉花');
  assert.equal(run('rankLadder(state).next'),'更衣');
});
test('两项达标能走两品，一品满额不能免费跳，人数设零则停用该阶',()=>{
  const {run}=fixture();
  run(`state.courtTable.正九品.cap=1; state.npcs.旁人={rank:'正九品采女'};`);
  assert.equal(run('rankLadder(state).next'),'采女');
  assert.equal(run('rankLadder(state).full'),true);
  assert.equal(run('promotionResult(rankLadder(state))'),'');
  assert.equal(run('Game.seekPromotion()'),undefined);
  run('state.rankProg.merit=1');
  assert.equal(run('promotionResult(rankLadder(state))'),'更衣');
  run('state.rankProg.merit=0; delete state.npcs.旁人; state.courtTable.正九品.cap=0');
  assert.equal(run('rankLadder(state).next'),'更衣');
  assert.equal(run('promotionResult(rankLadder(state))'),'更衣');
});
test('所有启用的品级各占一阶，普通档保留旧晋位顺序',()=>{
  const {run}=fixture();
  assert.equal(run('new Set(rankPromotionRungs(state).map(x=>RANK_GRADE[x])).size'),17);
  assert.equal(run("rankPromotionRungs(state).slice(0,6).join('、')"),'采女、更衣、选侍、答应、常在、宝林');
  run('delete state.courtTable');
  assert.equal(run('promotionResult(rankLadder(state))'),'更衣');
});
test('从一品可正常晋正一品异称；中宫在位时不出现皇后选项',()=>{
  const {run}=fixture();
  run(`state.protagonist.rank='从一品皇贵妃';state.protagonist.attributes.忌惮=96;
    state.npcs.中宫={rank:'正一品皇后',topGrant:{name:'皇后',office:'中宫'}};
    state.courtTable.正一品.names=['皇后','元仪'];state.courtTable.正一品.cap=2;`);
  assert.equal(run('promotionResult(rankLadder(state))'),run('TOP_PEER'));
  assert.equal(run("courtPromotionOptions(state,TOP_PEER).join('、')"),'元仪');
});

test('子嗣 1／1 晋位后为 1／2，不可重复用；两位再晋后为 2／3，读档保留',()=>{
  const {run}=fixture();
  run("state.protagonist.attributes.忌惮=0;state.heirs=[{name:'安宁',mother:'李云卿'}]");
  assert.equal(run('rankLadder(state).met'),1);
  assert.equal(run('Game.seekPromotion()'),true);
  assert.equal(run('state.rankProg.heirAidSpent'),1);
  run(`state=JSON.parse(JSON.stringify(state));state.turn=11;state.time={year:1,month:6,xun:'下旬'};
    applyPatch({'rankProg.heirAidSpent':0});`);
  assert.equal(run('state.rankProg.heirAidSpent'),1);
  assert.equal(run('rankLadder(state).met'),0);
  assert.match(run('UI.rankPaneHtml()'),/子嗣<\/span><span class="cnt num">1／2/);
  assert.equal(run('Game.seekPromotion()'),undefined);
  run("state.heirs.push({name:'和宁',mother:'李云卿'})");
  assert.equal(run('rankLadder(state).met'),1);
  assert.equal(run('Game.seekPromotion()'),true);
  assert.equal(run('state.rankProg.heirAidSpent'),2);
  assert.match(run('UI.rankPaneHtml()'),/子嗣<\/span><span class="cnt num">2／3/);
});

test('旧版已用子嗣标记算一次，不丢也不锁死；第二次晋位后用新计数',()=>{
  const {run}=fixture();
  run(`state.protagonist.attributes.忌惮=0;state.rankProg.heirAidUsed=true;
    state.heirs=[{name:'安宁',raisedBy:'李云卿'},{name:'和宁',mother:'李云卿'}];`);
  assert.equal(run('rankLadder(state).items[2].need'),2);
  assert.equal(run('Game.seekPromotion()'),true);
  assert.equal(run('state.rankProg.heirAidSpent'),2);
  assert.equal(run('state.rankProg.heirAidUsed'),undefined);
  assert.equal(run('rankLadder(state).items[2].need'),3);
});
test('满额、没选同品位号不消耗；封到相同品级用不到子嗣也不消耗',()=>{
  const {run}=fixture();
  run(`state.protagonist.attributes.忌惮=0;state.pregnancy={confirmed:true};
    state.courtTable.正九品.cap=1;state.npcs.旁人={rank:'正九品采女'}`);
  assert.equal(run('Game.seekPromotion()'),undefined);
  assert.equal(run('state.rankProg.heirAidSpent'),undefined);
  run(`delete state.npcs.旁人;state.courtTable.正九品.names=['采女','奉花'];`);
  assert.equal(run('Game.seekPromotion()'),true);assert.equal(run('state.rankProg.heirAidSpent'),undefined);
  run('Game.chooseTopTitle(0)');assert.equal(run('state.rankProg.heirAidSpent'),1);
  const top=fixture().run;
  top(`state.protagonist.rank='从一品皇贵妃';state.protagonist.attributes.忌惮=96;
    state.pregnancy={confirmed:true};state.courtTable.正一品.names=['皇后','元仪'];state.courtTable.正一品.cap=2;`);
  assert.equal(top('Game.seekPromotion()'),true);top('Game.chooseTopTitle(1)');
  assert.equal(top('state.topGrant.name'),'元仪');
  assert.equal(top('state.rankProg.heirAidSpent'),undefined);
});
test('从九品到正四品起始忌惮每品增加，同品异称相同，读旧档不重置',()=>{
  const {run}=fixture();
  assert.equal(run("RANK_ORDER.slice(0,12).map(openingFearByRank).join('、')"),'5、8、11、14、17、20、23、26、29、32、35、38');
  assert.equal(run("openingFearByRank('昭容')===openingFearByRank('昭仪')"),true);
  run(`const proto={name:'李云卿',rank:'从九品官女子',attributes:{体质:60,忌惮:99},skills:{},family:'官员：父为大理寺官'};
    const low=buildOpeningWorld(proto).state,high=buildOpeningWorld({...proto,rank:'正四品贵嫔'}).state;
    const old=JSON.parse(JSON.stringify(high));old.protagonist.attributes.忌惮=11;
    state=normalizeState(old);`);
  assert.equal(run("low.protagonist.attributes['忌惮']"),5);
  assert.equal(run("high.protagonist.attributes['忌惮']"),38);
  assert.equal(run("state.protagonist.attributes['忌惮']"),11);
});

test('各品级初封威势不能直接晋位，正四品43点距离60门槛尚远',()=>{
  const {run}=fixture();
  assert.equal(run("RANK_ORDER.slice(0,12).every(r=>openingFearByRank(r)+5<rankFearNeed(r))"),true);
  run("state.protagonist.rank='正四品贵嫔';state.protagonist.attributes.忌惮=43");
  assert.equal(run("rankLadder(state).items[1].need"),60);
  assert.equal(run("rankLadder(state).items[1].ok"),false);
});
test('已用于晋位的威势不在下一个窗口重复晋位，继续立威后可晋',()=>{
  const {run}=fixture();
  run("state.protagonist.attributes.忌惮=35;Game.seekPromotion()");
  assert.equal(run("state.rankProg.fearAfterPromotion"),37);
  run("state.turn=11;state.time.month=6;state=JSON.parse(JSON.stringify(state))");
  assert.equal(run("rankLadder(state).items[1].need"),43);
  assert.equal(run("rankLadder(state).items[1].ok"),false);
  run("state.protagonist.attributes.忌惮=43");
  assert.equal(run("rankLadder(state).items[1].ok"),true);
});
