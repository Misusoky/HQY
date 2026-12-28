import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function chat(){
  const f=fixture();
  f.run(`cleanStart();
    state.courtTable=defaultCourtTable();
    state.courtTable['从四品'].names=['令仪'];
    state.courtTable['正七品'].names=['御侍'];
    state.npcs={陆嫔:{name:'陆嫔',rank:'从四品嫔',realName:'陆宁',known:true},
      崔美人:{name:'崔美人',rank:'正六品美人',realName:'崔蓉',known:true},
      秋荷:{name:'秋荷',rank:'宫女',status:'已遣出',known:true}};
    state.relationships={陆嫔:{value:10,type:'好感'}};
    sceneCtx={who:'陆嫔',cast:['陆嫔','崔美人'],ledger:[],ordinaryVisit:true,round:2,
      meta:{where:'御花园',when:'午后'},lines:[{who:'npc',name:'陆嫔',text:'你也喜欢这株茶花？'}]};
    phase='EVENT_CHOICE';const msgs=[];let answer;
    callModel=async(msg,opts)=>{msgs.push(JSON.parse(msg));return new Promise(resolve=>answer=resolve)};
    toast=()=>{};$('#chatInput').value='一枝白的。';`);
  return f;
}

test('妙言按当前听者、档内位号和实际来意提示。内容态度可空，只写草稿',async()=>{
  const {json,run,node}=chat();
  assert.ok(!json('miaoyanKnownPeople(state)').some(p=>p.id==='秋荷'));
  const task=run("Game.makeMiaoyan('拟一句')");
  const m=json('msgs[0]');
  assert.equal(m.说话对象,'陆令仪');
  assert.equal(m.实际听者位份,'从四品令仪');
  assert.equal(m.主控位份,'正七品御侍');
  assert.match(m.称谓.我称对方,/陆令仪/);
  assert.equal(m.态度,undefined);
  assert.equal(m.内容,undefined);
  assert.match(m.本场来意,/寻常拜访/);
  run(`answer(JSON.stringify({reply:'我最喜欢那一枝白的。'}))`);await task;
  assert.equal(node('#chatInput').value,'我最喜欢那一枝白的。');
  assert.equal(run('sceneCtx.lines.length'),1);
});

test('换听者、退场、封号晋降、场上换人、切档与跨旬使旧妙言和原重试失效',async()=>{
  for(const change of ["sceneCtx.wantWho='崔美人'","sceneCtx.departed=['陆嫔']","state.npcs.陆嫔.left=true",
    "state.npcs.陆嫔.rank='正三品妃'","state.npcs.陆嫔.rankEpithet='宁'","state.protagonist.rank='正三品妃'",
    'sceneCtx.cast.pop()','state.turn++','state=JSON.parse(JSON.stringify(state));runEpoch++']){
    const {run,node}=chat();
    const task=run("Game.makeMiaoyan('润色')");
    assert.equal(run('msgs[0].原草稿'),'一枝白的。');
    run(change+`;answer(JSON.stringify({reply:'这段话已经不合时宜了。'}))`);
    await task;
    assert.equal(node('#chatInput').value,'一枝白的。',change);
    await run('Game.makeMiaoyan()');
    assert.equal(run('msgs.length'),1,change);
  }
});

test('专属自由输入或人物退场时不发起请求，私下往来不送过长原稿',async()=>{
  for(const patch of ['sceneCtx.outside={}','sceneCtx.heirFamily={}',"state.npcs.陆嫔.dead=true",
    "sceneCtx.romance={session:{p:{id:'人',name:'梁'}}};$('#chatInput').value='春'.repeat(501)"]){
    const {run}=chat();
    run(patch);run("Game.makeMiaoyan('润色')");
    assert.equal(run('msgs.length'),0,patch);
  }
});
