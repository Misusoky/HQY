import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function file(){
  const f=fixture();
  f.run(`cleanStart();state.turn=16;
    for(const [id,d] of openingPeople(state))unlockNpc(id,d);
    const [a,b,h]=palaceConsortIds(state).filter(courtAvailable);
    if(!h)throw Error('需在册当事人和经手人');
    for(const id of [a,b,h]){state.npcs[id].known=true;state.npcs[id].lifeArc??={}}
    state.npcLife={turn:state.turn,currents:[],news:[]};
    state.energy=80;state.protagonist.silver=60;state.chronicle=[];
    toast=UI.flashDeltas=UI.updateStatusbar=()=>{};
    const plan={pair:{a,b,w:h,reason:'争取主持讲学的机会'},move:'设局',stake:'谁先入席试讲',item:'女学花名册',
      why:'保住讲学的差事',act:'把对手填过的名次换到末页',sign:'朱印少了左下角',seen:'女学花名册到了案前。'};
    const launch=(p=plan)=>{
      const c=courtOpenPlan({turn:state.turn},p);courtMoveOutcome(c,p,0);return c;
    };
    const file=()=>courtCurrents().at(-1),read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const charge=c=>{c.traces[0].checked=true;c.moves.testify=true;c.claim={by:b,against:a,index:0}};
    const marks=()=>[state.npcs[a].lifeArc?.censures?.length||0,!!state.npcs[a].dead,!!state.npcs[b].dead,state.energy,state.protagonist.silver];
    const pass=()=>{state.turn++;tickCourtRivalCase()};
    const origin=(c=file())=>courtTraceOrigin(c,c.traces[0]);`);
  return f;
}

test('出手留原件、持有人与痕迹。取证、告发、读档、再看结案始终同一案，重复收束没有奖惩',()=>{
  const {run,json}=file();
  run("launch();read();const c=file();charge(c);const t=c.traces[0];settleCourtPlan(c)");
  assert.equal(run("origin()&&c.proven&&c.guilty===a"),true);
  const settled=json('[marks(),c.trail.length,c.trail.at(-1).proofKey]');
  assert.equal(settled.at(-1),'trace-0');
  assert.equal(settled[0][0],1);
  run('courtVerdict(c,t);settleCourtPlan(c);tickCourtConsequences(c);read();settleCourtPlan(file())');
  assert.deepEqual(json('[marks(),file().trail.length,file().trail.at(-1).proofKey]'),settled);
});

test('兼容旧卷确有原始出手记录的痕迹，亲验之前的传闻不作已核，呈词本身仍不能定罪',()=>{
  const {run,json}=file();
  run(`const old=launch();delete old.trail[0].traceOrigin;delete old.traces[0].caseId;read();
    const c=file(),t=c.traces[0];`);
  assert.equal(run('origin()&&courtEvidence(c,a)===t&&courtActions(c,b).includes("取证")'),true);
  assert.equal(run('courtActions(c,b).includes("告发")'),false);
  run('c.claim={by:b,against:a,index:0};settleCourtPlan(c)');
  assert.equal(run('c.proven'),false);
  assert.deepEqual(json('marks()'),[0,false,false,80,60]);
});

test('同号冲突、另案借痕、冒名指控、原件与原步骤不符，运行和读档均不能追责',()=>{
  const {run,json}=file();
  run(`const c=launch(),t=c.traces[0];charge(c);
    const baseline=JSON.stringify(state);
    const reset=()=>state=JSON.parse(baseline);
    const rule=()=>{const c=file();if(c.closed==null)settleCourtPlan(c);return [!c.guilty,!c.proven,!!c.closed,marks()]};`);
  for(const change of ["t.by=h","t.target=h","t.holder=a","t.index='0'","t.act='另一件'","t.turn--",
      "t.sign='空白文书'","t.sign=''","t.checked='true'","c.id='异案'","c.item='一封信'",
      "delete c.trail[0].traceOrigin","c.traces.push({...t})","c.traces.push(t)","c.trail[0].act='换一张原稿'",
      "c.claim.index=1","c.claim.by=h","c.claim.against=b","t.caseId='另一案'"]){
    for(const load of [false,true]){
      run(`reset();{const c=file(),t=c.traces[0];${change}};${load?'read()':''}`);
      const actual=json("rule()");
      assert.deepEqual(actual,[true,true,true,[0,false,false,80,60]],change+' reload='+load);
    }
  }
});

test('险情必须能指回原加害人和实际受害人，回包后换案、错人和重复推进不追加身故',()=>{
  const {run,json}=file();
  run(`const c=launch({...plan,move:'逼险',act:'强留对手在雪地久候，命人关闭廊门',sign:'当值门簿上留有两道改笔'});
    const before=JSON.stringify(state);
    const change=fn=>{state=JSON.parse(before);fn(file());pass();tickCourtConsequences(file());pass()};`);
  for(const alter of ["x.hazard.victim=h","x.hazard.by=h","x.hazard.index=2","x.traces[0].turn++","x.trail[0].by=h"]){
    run('change(x=>{'+alter+'})');
    assert.deepEqual(json('marks()'),[0,false,false,80,60]);
    assert.equal(run('!!file().closed&&!file().inquest'),true);
    assert.equal(run('file().trail.length'),2);
  }
});
