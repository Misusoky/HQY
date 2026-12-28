import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function trial(){
  const f=fixture();
  f.run(`cleanStart();state.protagonist.skills={琴艺:78,书法:21,画艺:53};
    const judge=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id]));
    const choice='（调弦，弹完面前这一曲）',proof='此曲合格，明日便照此排演。';
    const remark=()=>({who:'npc',name:judge,text:proof});
    sceneCtx={who:judge,cast:[judge],ledger:[],round:2,lines:[remark(),{who:'me',text:choice}]};
    const evt={skill:'琴',performed:true,dc:70,quote:choice,what:'试琴'};
    const check=(extra={},text=choice)=>Game.skillTestRoll({...evt,...extra},text);
    const receipt={done:true,skill:'琴',gain:2,quote:proof};
    const settle=(...rows)=>settleSkillTrials({skillResults:rows},sceneCtx);
    Game.bubble=()=>{};UI.flashDeltas=()=>{};toast=()=>{};`);
  return f;
}

test('考较只认当前完整动作、已定义的艺名和确认门槛。拒绝、错轮、错技能不得偷掷',()=>{
  const {run}=trial();
  for(const patch of ['performed:false','quote:"上旬弹过"','quote:"调弦"','dc:29','dc:71','dc:40.2',
    'dc:"45"','dc:null','skill:"琴歌词"','skill:"constructor"']){
    run('check({'+patch+'})');
    assert.equal(run('sceneCtx.skillTests'),undefined,patch);
  }
  run("sceneCtx.supplyHearing={};check();delete sceneCtx.supplyHearing;check({},'下次吧。')");
  assert.equal(run('sceneCtx.skillTests'),undefined);
  assert.match(run('sceneSkillTestRule()'),/30—70/);
});

test('同场同艺只判一次，新旧名取同一修为，多艺各自记录成败，未习者不能借考较入门',()=>{
  const {run,json}=trial();
  run(`check();check({skill:'琴艺',dc:30});check({skill:'书法',dc:30});check({skill:'书'});check({skill:'女红'});`);
  assert.deepEqual(json('sceneCtx.skillTests.map(t=>[t.skill,t.dc,t.val,t.win])'),
    [['琴艺',70,78,true],['书法',30,21,false],['女红',70,0,false]]);
  assert.match(run('sceneCtx.skillVerdict'),/琴艺.*成功.*书法.*失利.*女红.*失利/);
  run(`sceneCtx.lines.push(remark());settle({...receipt,skill:'书'},{...receipt,skill:'女红'});`);
  assert.deepEqual(json('state.protagonist.skills'),{琴艺:78,书法:21,画艺:53});
});

test('开考前的旧话、转述、复述及收场补写不算办成，旧补丁不能另加修为',()=>{
  const {run}=trial();
  run(`check();
    sceneCtx.lines.push({who:'me',text:proof},{...remark(),rumor:true},{...remark(),unverified:true},
      {...remark(),closing:true},{...remark(),evidence:[{type:'say',text:proof,unverified:true}]},
      {...remark(),evidence:[{type:'say',text:proof,to:'另一个人'}]});
    settle(receipt);
    const patch=settlementPatch({statePatch:{'protagonist.skills.琴艺':200,protagonist:{skills:{琴艺:500}}}});
    applyPatch(patch,new Set([judge]));`);
  assert.equal(run('state.protagonist.skills.琴艺'),78);
  run(`sceneCtx.lines.push(remark());
    settle({...receipt,done:false},{...receipt,quote:'并未说过'},{...receipt,gain:3});`);
  assert.equal(run('state.protagonist.skills.琴艺'),78);
});

test('办成实练只结一次，依当前流速换算，实练累计与慧心和回执一致',()=>{
  for(const fast of [false,true]){
    const {run,json}=trial();
    run('state.time.fastMonth='+fast);
    run(`state.wisdomPractice={琴:19};
      const before=statSnapshot();
      check();sceneCtx.lines.push(remark());settle(receipt,receipt);settle(receipt);
      const changes=statDeltaList(before);`);
    const delta=fast?4:2;
    assert.equal(run('state.protagonist.skills.琴艺'),78+delta);
    assert.equal(run('state.wisdomPractice.琴'),delta-1);
    assert.ok(json('changes').includes('琴艺 +'+delta));
    assert.ok(json('changes').includes('慧心 +1'));
    run(`state=normalizeState(JSON.parse(JSON.stringify(state)));settle(receipt)`);
    assert.equal(run('state.protagonist.skills.琴艺'),78+delta);
  }
});

test('接话考较进普通收场，一次只认现场结果，绝对数值与重复回包不能覆盖实练',()=>{
  const {run,json}=trial();
  run(`UI.renderTurnCard=()=>{};UI.updateStatusbar=()=>{};
    check();sceneCtx.lines.push(remark());
    const close=()=>{const p={scene:{state:'resolve'},changes:['琴艺 +80'],
      narrative:'你收好琴。',statePatch:{'protagonist.skills.琴艺':158},skillResults:[receipt]};
      guardDialoguePatch(p,sceneCtx);finalize(p,{choice:'剧情应对'});return p.changes};
    const single=close();`);
  assert.equal(run('state.protagonist.skills.琴艺'),80);
  assert.deepEqual(json('single.filter(v=>v.includes("琴艺"))'),['琴艺 +2']);
  run('close()');
  assert.equal(run('state.protagonist.skills.琴艺'),80);
});
