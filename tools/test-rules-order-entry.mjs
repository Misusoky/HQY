import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function action(){
  const f=fixture();
  f.run(`cleanStart();
    Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},updateStatusbar(){},flashDeltas(){},
      renderTurnCard(p){shown.push(p.narrative)},
      actResult(title,story,changes,report){visible={title,story,changes,report}}});
    toast=()=>{};schedulePalaceNotices=()=>{};Game.backHome=()=>{};
    const left='田嫔',right='曹妃',handler='谢贵人',doc='协理印';
    for(const [name,rank] of [[left,'嫔'],[right,'妃'],[handler,'贵人']])
      state.npcs[name]={name,rank:rankWithGrade(rank),known:true,lifeArc:{},profile:{traits:[]}};
    const courtCase={id:'宫内印信',actor:left,victim:right,witness:handler,kind:'seal',moves:{},step:1,
      trail:[{title:'签押',heard:state.turn,notice:'协理印原件在谢贵人手里。',fact:'尚无真凭实据',about:[left,right,handler]}]};
    state.npcLife={news:[],currents:[courtCase]};state.energy=100;state.protagonist.silver=30;
    const reports=[],shown=[],input='把协理印的骑缝底稿誊两份，各处画押入柜，别任人翻动。';
    let visible,answer,problem;
    Game.handleCallErr=e=>{problem=e};
    callModel=async (q,o)=>{reports.push(q);return JSON.stringify(answer)};
    function send(text,mode){
      const narrative=mode==='done'?'底稿和另誊的一份分别画押，随后一同锁进柜里。':'你叫人停了笔，底稿仍放在案上。';
      const ref=courtOrderBook(state,text).entries.find(x=>x.opt.action==='protect').view.ref;
      answer={hasEvent:false,narrative,changes:[],statePatch:{'protagonist.silver':300},
        courtOrders:[{ref,stage:mode,receipt:narrative,quote:text}]};
      document.getElementById('focusText').value=text;Game.customFocus();Game.customFocus();
    }`);
  return f;
}

for(const [stage,applied] of [['done',true],['withdrawn',false]]){
  test('宫务吩咐经真实开场、回执与收尾，只发一轮且不采纳附带奖惩 · '+stage,async()=>{
    const {run}=action();
    run(`send(input+(${stage==='withdrawn'}?'算了，先停一停。':''),'${stage}')`);
    await new Promise(resolve=>setImmediate(resolve));
    if(run('problem'))throw run('problem');
    assert.equal(run('reports.length'),1);
    assert.match(run('reports[0]'),/courtOrders/);
    assert.doesNotMatch(run('reports[0]'),/本轮行动已判|至少落下一项实质/);
    assert.equal(run('!!courtCase.moves.protect'),applied);
    assert.equal(run('state.protagonist.silver'),30);
    assert.equal(run('state.energy'),run('100-focusEnergyCost(input)'));
    assert.equal(run('shown.length'),1);
    assert.equal(run('visible.story'),run('shown[0]'));
  });
}

test('宫务草稿只列可选行动与已知风险，问句、否定、同名物件和不同措辞不改变封条回执',()=>{
  const {run,json}=action();
  run(`courtCase.moves.protect=true;
    state.npcLife.currents.push({...courtCase,id:'另一份',moves:{protect:true},trail:courtCase.trail.slice()});
    const stored=JSON.stringify(state);
    planCourtMove=planCourtCounsel=()=>{throw Error('输入预览不能调用旧版判意')};
    const preview=text=>{
      UI.editFocus(text);
      return [$('#focusCost').textContent,$('#focusRisks').textContent].filter(Boolean).join(' · ');
    };`);
  const labels=json(`['撕掉协理印','协理印怎么保管？','不要毁了协理印','只是有人谈起协理印','墨点可洗吗',''].map(preview)`);
  for(const label of labels){
    assert.equal(label.split('已有封条').length,2,label);
    assert.match(label,/宠爱 .*→.*忌惮 .*→/);
    assert.doesNotMatch(label,/只接话|未认出|已经毁去|已经扣除/);
  }
  assert.equal(run('JSON.stringify(state)===stored&&!reports.length'),true);
  run('for(const c of courtCurrents())c.trail[0].heard=null');
  assert.doesNotMatch(run("preview('协理印')"),/协理印|封条|露馅/);
});
test('人物草稿提示只核可见的当事人。已离宫、未相识和旧名都不能当成答应相助',()=>{
  const {run}=action();
  run(`npcJournalEnabled=()=>true;
    planCourtMove=planCourtCounsel=()=>{throw Error('不判草稿')};
    const hint=()=>UI.courtDraftLabel('请谢贵人不要再提上回的事。')`);
  assert.match(run('hint()'),/可劝和、相助或示警.*谢贵人.*本人回应/);
  for(const change of ["state.npcs[handler].known=false","state.npcs[handler].known=true;state.npcs[handler].rank='正四品贵嫔'",
    "state.npcs[handler].rank='正五品贵人';state.npcs[handler].dead=true"]){
    assert.doesNotMatch(run(change+';hint()'),/可劝和|请援|答应/,change);
  }
});
