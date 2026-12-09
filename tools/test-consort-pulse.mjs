import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(silver=10){
  const confirm={disabled:false};
  const c=vm.createContext({
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:id=>id==='#consortPulsePay'?confirm:null},
    window:{addEventListener(){}},navigator:{},location:{search:''},
    localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},
  });
  for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),c);
  const run=code=>vm.runInContext(code,c);
  run(`state={turn:7,energy:38,time:{era:'元朔',year:1,month:3,xun:'上旬'},protagonist:{silver:${silver}},relationships:{},npcs:{
    '陆嫔':{rank:'从四品 嫔',known:false},
    '皇后韩氏':{rank:'皇后',known:true,formulaVitality:96},
    '王贵妃':{rank:'正二品 贵妃',formulaVitality:24,formulaVitalityMax:66},
    '吴贵人':{rank:'贵人',dead:true,formulaVitality:-6},
    '林太医':{rank:'太医',formulaVitality:55}
  }}; phase='FOCUS_SELECT';syncActionState=()=>{};toast=()=>{};
  var result=''; UI.updateStatusbar=()=>{};UI.renderSheet=(name,param)=>{result=UI.sheetConsortPulse(param)};`);
  return run;
}

test('妃嫔脉案付款一次，包含未见过的活跃妃嫔，按位份显示；不会重复扣费',()=>{
  const r=fixture();
  assert.match(r('UI.sheetConsortPulse()'),/查看全部 · 5 两/);
  assert.doesNotMatch(r('UI.sheetConsortPulse()'),/气血 \d/);
  r('Game.readConsortPulse();Game.readConsortPulse()');
  assert.equal(r('state.protagonist.silver'),5);
  assert.equal(r('state.energy'),38);
  assert.match(r('result'),/皇后韩氏[\s\S]*气血 \d+ \/ \d+[\s\S]*王贵妃[\s\S]*气血 24 \/ 66[\s\S]*陆嫔[\s\S]*气血 \d+ \/ \d+/);
  assert.equal(r("state.npcs.皇后韩氏.formulaVitalityMax-state.npcs.皇后韩氏.formulaVitality"),4);
  assert.equal(r("state.npcs.陆嫔.formulaVitalityMax-state.npcs.陆嫔.formulaVitality"),0);
  assert.doesNotMatch(r('result'),/吴贵人|林太医|consortPulsePay/);
});

test('银两不足或无可查妃嫔时不扣费',()=>{
  const r=fixture(4);
  assert.match(r('UI.sheetConsortPulse()'),/disabled[^>]*>银两不足 · 需 5 两/);
  r('Game.readConsortPulse()');
  assert.equal(r('state.protagonist.silver'),4);
  assert.equal(r('result'),'');
  r('state.protagonist.silver=10;state.npcs={};Game.readConsortPulse()');
  assert.match(r('UI.sheetConsortPulse()'),/暂无妃嫔脉案可查/);
  assert.equal(r('state.protagonist.silver'),10);
});

test('旧档气血保留伤势且只迁移一次，极重伤不因读档自动退场',()=>{
  const r=fixture();
  r("state.npcs.陆嫔.formulaVitality=82; state.npcs.王贵妃.formulaVitality=1; delete state.npcs.王贵妃.formulaVitalityMax; normalizeState(state)");
  assert.equal(r("state.npcs.陆嫔.formulaVitalityMax-state.npcs.陆嫔.formulaVitality"),18);
  assert.equal(r("state.npcs.王贵妃.formulaVitality"),0);
  const old=r("JSON.stringify([state.npcs.陆嫔.formulaVitalityMax,state.npcs.陆嫔.formulaVitality])");
  r("state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.equal(r("JSON.stringify([state.npcs.陆嫔.formulaVitalityMax,state.npcs.陆嫔.formulaVitality])"),old);
  assert.equal(r("state.npcs.林太医.formulaVitalityMax"),undefined);
});

test('入宫初始满血，每人一次性生成包含 50 与 70 的气血上限',()=>{
  const r=fixture();
  const generated=r(`Array.from({length:3},()=>Object.entries(buildOpeningWorld({
      name:'段清如',rank:'正八品 更衣',attributes:{体质:60},skills:{}
    }).state.npcs).filter(([id,n])=>isConsortNpc(id,n)).map(([,n])=>[n.formulaVitalityMax,n.formulaVitality]))`);
  for(const rows of generated){
    assert.equal(rows.length,8);
    for(const [cap,qi] of rows){assert(cap>=50&&cap<=70);assert.equal(qi,cap);}
  }
  const edges=r(`(()=>{
    const a={rank:'嫔'},b={rank:'嫔'},rand=Math.random;
    try{Math.random=()=>0;ensureConsortVitality('赵嫔',a,true);Math.random=()=>.999;ensureConsortVitality('陆嫔',b,true);ensureConsortVitality('赵嫔',a,true)}
    finally{Math.random=rand}
    return [a.formulaVitalityMax,a.formulaVitality,b.formulaVitalityMax,b.formulaVitality]
  })()`);
  assert.deepEqual(Array.from(edges),[50,50,70,70]);
});

test('同位妃嫔满血的概率权重相同；治疗不超上限，模型不读数值',()=>{
  const r=fixture();
  assert.equal(r(`nightNpcWeight('甲嫔',{rank:'嫔',favor:30,formulaVitalityMax:50,formulaVitality:50})`),
    r(`nightNpcWeight('乙嫔',{rank:'嫔',favor:30,formulaVitalityMax:70,formulaVitality:70})`));
  r("state.npcs.王贵妃.formulaVitality=63;state.npcs.王贵妃.known=true;");
  assert.equal(r("applyCraftRecovery('王贵妃')"),3);
  assert.equal(r("applyCraftRecovery('王贵妃')"),0);
  assert.equal(r("state.npcs.王贵妃.formulaVitality"),66);
  r("npcFocusIds=()=>new Set(['王贵妃']);");
  assert.equal(r("compactState(state,'王贵妃').npcs.王贵妃.health"),undefined);
  assert.equal(r("compactState(state,'王贵妃').npcs.王贵妃.formulaVitalityMax"),undefined);
  r("state.npcs.王贵妃.formulaVitality-=1");
  assert.equal(r("compactState(state,'王贵妃').npcs.王贵妃.health"),'气血亏虚');
});
