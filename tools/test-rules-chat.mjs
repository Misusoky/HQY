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

test('妙言逐行保留多人听者和存疑来源。旁白中带传闻字样的否认不另造一份相反的材料',async()=>{
  const {run,json}=chat();
  run(`sceneCtx.lines=[
    {who:'me',text:'请二位各自核实。',listeners:['陆嫔','崔美人']},
    {who:'npc',name:'崔美人',to:'陆嫔',text:'开库的事还要问。',unverified:true},
    {who:'npc',name:'陆嫔',text:'我从未传过那句传闻。',evidence:[{type:'say',to:'player',text:'我从未传过那句传闻。'}]}];`);
  const task=run("Game.makeMiaoyan('拟一句')");
  const prompt=json('msgs[0]'),lines=prompt.本场对话;
  assert.deepEqual(lines.map(l=>l.听者),[['陆嫔','崔美人'],'陆嫔','player']);
  assert.equal(lines[1].转述,true);
  assert.equal(lines[2].转述,false);
  assert.equal(JSON.stringify(prompt).split('我从未传过那句传闻').length,2);
  run(`answer(JSON.stringify({reply:'我也只是想问问。'}))`);await task;
});
test('旧妙言不能落到字句未变但受话人、可信度或同名人物已更换的会面',async()=>{
  for(const update of ["sceneCtx.lines[0].to='崔美人'","sceneCtx.lines[0].rumor=true",
    "state.npcs.陆嫔={...state.npcs.陆嫔}","state.npcs.崔美人={...state.npcs.崔美人}"]){
    const {run,node}=chat();
    const waiting=run("Game.makeMiaoyan('拟一句')");
    run(update+`;answer(JSON.stringify({reply:'我会替你开口。'}))`);await waiting;
    assert.equal(node('#chatInput').value,'一枝白的。',update);
    await run('Game.makeMiaoyan()');
    assert.equal(run('msgs.length'),1,update);
  }
});

test('谈资按身份键保留同名异人，只合并双重登记的同一皇嗣，不显示已退场皇嗣和无从知晓的宫人',()=>{
  const {run,json}=chat();
  run(`state.npcs.药房={name:'青荷',rank:'太医',known:true};
    state.npcs.绣房={name:'青荷',rank:'宫女',known:true,privatePlan:'藏在绣架下的私信'};
    state.npcs.绣房乙={name:'青荷',rank:'宫女',known:true};
    state.npcs.陌生={name:'另宫暗线',rank:'宫女',servant:{role:'maid'},known:false};
    state.heirs=[{name:'文成',id:'h-one',gender:'皇子'},{name:'昭文',id:'h-two',left:true},
      {name:'文华',id:'h-three',gender:'皇女',dead:true}];
    for(const h of state.heirs)state.npcs[h.name]={name:h.name,rank:'皇嗣',known:true};
    state.familyHouse={people:[{name:'青荷',role:'族姊'}]};
    const people=miaoyanKnownPeople(state);`);
  const people=json('people'),duplicates=people.filter(p=>p.name.includes('青荷'));
  assert.equal(duplicates.length,4);
  assert.equal(new Set(duplicates.map(p=>p.name)).size,4);
  assert.equal(people.filter(p=>p.name.includes('文成')).length,1);
  assert.match(people.find(p=>p.name.includes('文成')).name,/皇子/);
  assert.ok(duplicates.find(p=>p.id==='药房').name.includes('太医'));
  assert.equal(people.length,new Set(people.map(p=>p.id)).size);
  assert.doesNotMatch(JSON.stringify(people)+run('miaoyanMenuHtml(sceneCtx)'),/昭文|文华|另宫暗线|藏在绣架/);
});
test('已选谈资改名、换人、去世、出宫、失去可见身份后不能沿用旧稿或重试。收件人始终是当前听者',async()=>{
  for(const [selector,change] of [["'药房'",'state.npcs.药房={...state.npcs.药房}'],["'药房'",'state.npcs.药房.left=true'],
    ["'药房'","state.npcs.药房.name='青瑶'"],["'药房'",'state.npcs.药房.dead=true'],
    ["'药房'","state.npcs.药房.known=false;state.npcs.药房.rank='宫女'"],
    ["'kin:0'",'state.familyHouse.people[0]={...state.familyHouse.people[0]}'],
    ["'outside:eastMarket'",'state.familyHouse.friends.eastMarket.status="已故"'],
    ["who('文成')",'state.heirs[0]={...state.heirs[0]}'],["who('文成')",'state.heirs[0].left=true']]){
    const {run,node}=chat();
    run(`state.npcs.药房={name:'青荷',rank:'太医',known:true};
      state.familyHouse={people:[{name:'青荷',role:'族姊'}],friends:{eastMarket:{name:'绣坊来客',role:'掌柜'}}};
      state.heirs=[{id:'c',name:'文成',gender:'皇子'}];const who=key=>miaoyanKnownPeople(state).find(p=>p.name.includes(key)).id;
      Game.pickMiaoyanNpc(${selector})`);
    const draft=run("Game.makeMiaoyan('拟一句')");
    assert.equal(run('msgs[0].说话对象'),'陆令仪');
    assert.ok(run('msgs[0].谈及人物'));
    run(change+`;answer(JSON.stringify({reply:'又听到一件事。'}))`);await draft;
    assert.equal(node('#chatInput').value,'一枝白的。',change);
    assert.equal(node('#chatMiaoRetry').hidden,true,change);
    run("Game.makeMiaoyan()");
    assert.equal(run('msgs.length'),1,change);
  }
});
test('先选人物后换档内同键人，需要重新选谈资。无关人事变化不影响拟稿',async()=>{
  const {run,node}=chat();
  run(`state.npcs.药房={name:'青荷',rank:'太医',known:true};state.npcs.绣房={name:'青荷',rank:'宫女',known:true};
    Game.pickMiaoyanNpc('药房');state.npcs.药房={...state.npcs.药房};Game.makeMiaoyan('拟一句')`);
  assert.equal(run('msgs.length'),0);
  run("Game.pickMiaoyanNpc('药房')");
  const task=run("Game.makeMiaoyan('拟一句')");
  assert.match(run('msgs[0].谈及人物'),/青荷.*太医/);
  run("state.npcs.秋荷={...state.npcs.秋荷};answer(JSON.stringify({reply:'青荷太医今日当值吗？'}))");await task;
  assert.equal(node('#chatInput').value,'青荷太医今日当值吗？');
});
