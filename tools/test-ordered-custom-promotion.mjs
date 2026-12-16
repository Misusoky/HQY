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
  run(`state.protagonist.rank='从一品皇贵妃';state.protagonist.attributes.忌惮=70;
    state.npcs.中宫={rank:'正一品皇后',topGrant:{name:'皇后',office:'中宫'}};
    state.courtTable.正一品.names=['皇后','元仪'];state.courtTable.正一品.cap=2;`);
  assert.equal(run('promotionResult(rankLadder(state))'),run('TOP_PEER'));
  assert.equal(run("courtPromotionOptions(state,TOP_PEER).join('、')"),'元仪');
});
