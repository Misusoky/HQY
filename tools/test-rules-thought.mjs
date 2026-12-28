import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function ready(){
  const f=fixture();
  f.run(`cleanStart({familyBackstory:'不曾公开的家谱，失散多年。'});
    const [id,other]=palaceConsortIds(state).filter(k=>isConsortNpc(k,state.npcs[k]));
    const actor=state.npcs[id],p=state.protagonist;
    actor.known=true;
    const original=structuredOrigin=>({text:'出身织户之家',src:'听说',...structuredOrigin});
    const card={name:'读心笺',count:2},record={time:'旧日',text:'我在少时与永宁一道听过戏。',knownTo:[id]};
    state.inventory=[card];state.secrets=[];
    const notes=[],orders=[];
    toast=t=>notes.push(t);UI.renderSheet=UI.updateStatusbar=schedulePalaceNotices=()=>{};
    const realParser=callModel;
    callModel=(q,o)=>new Promise(resolve=>orders.push({options:o,payload:JSON.parse(q.slice(q.indexOf('{'))),finish:reply=>resolve(JSON.stringify(reply))}));
    const thought='你觉得她说得对，我倒想听听你的道理。';
    const reply=(patch={},impression=thought)=>({impression,mind:{speaker:id,listener:'player',
      rank:'none',mine:'none',yours:'none',refs:['status'],...patch}});
    const ask=()=>Game.readMind(id);`);
  return f;
}
test('开局生成的出身属于本人。听说、场外私话与传闻不进入本人资料和后台案册',()=>{
  const {run}=ready();
  const origin=run('mindReadOrigins(state,id).speaker');
  assert.ok(origin.length>=2);
  assert.ok(run('courtBirthFamily(id)').includes(origin));
  run(`const mark=actor.profile.biography[0];
    actor.profile.biography=[original(),{text:'出身盐商',src:'传闻'},{text:'出身医家',knownTo:[other]},
      {text:'出身盂县',doubt:true}];
    state.npcLife={turn:state.turn,slots:[id]};`);
  assert.equal(run('courtBirthFamily(id)'),'');
  assert.equal(run('mindReadOrigins(state,id).speaker'),'');
  assert.doesNotMatch(run('npcLifePrompt()'),/织户|盐商|医家|盂县/);
  run('actor.profile.biography.push(mark);state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('mindReadOrigins(state,id).speaker'),origin);
  run('state.time.year++;const fresh=annualConsortIntake();');
  assert.ok(run('npcBirthOrigin(state,fresh.name)').length>0);
  assert.equal(run('biographyKnownTo(state,fresh.profile.biography,id).length'),0);
  assert.equal(run('annualConsortIntake()')==null,true);
});
test('本档人物、当下品级、原话依据相符即保留原心声，不按字面拒绝转述或改写台词',async()=>{
  const f=ready(),{run,json}=f;
  run(`actor.profile.biography=[record];
    actor.hidden={真实性情:'爽直',secret:'未查实的案底',他人私语:'与我无关的对话'};
    state.relationships[id]={type:'好感',value:41,note:'关系备注背后的未揭隐情'};
    history=[{turn:0,knownTo:[id],narrative:'你们见面谈过戏。',
      playerWords:[{who:id,text:'我觉得她说得对。'}]}];`);
  const wait=run('ask()');
  const payload=json('orders[0].payload');
  assert.equal(payload.speakerId,run('id'));
  assert.equal(payload.heard[0].ref,'H1');
  assert.equal(payload.recentTogether[0].ref,'T1');
  assert.equal(payload.speakerProfile.biography[0].ref,'B1');
  assert.doesNotMatch(JSON.stringify(payload),/未查实|与我无关|未揭隐情|失散多年/);
  assert.match(run('orders[0].options.messages[0].content'),/speakerId/);
  const body=run('reply({refs:["H1"]})');
  run('orders[0].finish(reply({refs:["H1"]}))');await wait;
  assert.equal(run('impView[id].text'),body.impression);
  assert.equal(run('card.count'),1);
  assert.equal(run('orders.length'),1);
});
test('结构化读心把错人、无出处、身世互换、今昔错位、空壳或超长字段退回。不会降格为只验句式',async()=>{
  const f=ready(),{run}=f;
  run('actor.profile.biography=[{text:"出身医家",knownTo:[id]}];');
  for(const patch of ['{speaker:other}','{listener:id}','{refs:[]}','{refs:["T9"]}','{rank:"past"}',
    '{rank:"与主控同品级"}','{mine:"player"}','{yours:"speaker"}','{refs:["status","B3"]}']){
    const waiting=run('ask()');
    run('orders.at(-1).finish(reply('+patch+',"我记得你。"))');
    await waiting;
    assert.equal(run('card.count'),2,patch);
    assert.ok(!run('impView[id]'));
  }
  for(const value of ['{impression:"我只愿你顺心。",mind:null}', 'reply({},"字".repeat(81))']){
    const waiting=run('ask()');run('orders.at(-1).finish('+value+')');await waiting;
    assert.equal(run('card.count'),2);
  }
  const waiting=run('ask()');
  run('orders.at(-1).finish(reply({refs:["B1"],mine:"speaker",rank:"past"},"早年我在医家学的规矩，和今日不同。"))');
  await waiting;assert.equal(run('card.count'),1);
});
test('等待中人物的共同经历、原话或真实心境改变，旧答复不扣道具，不产生秘密和把柄',async()=>{
  for(const change of ['history.length=0','history[0].playerWords[0].text="已经改口"','actor.profile.traits=["果敢"]',
    'actor.hidden.真实性情="刚直"','state.protagonist={...state.protagonist}']){
    const {run}=ready();
    run(`state.secrets=[{id:'s',who:id,kind:'把柄',text:'仿过总管的印章。'}];
      actor.profile.traits=['内敛'];actor.hidden.真实性情='寡言';
      history=[{knownTo:[id],turn:0,narrative:'初次相见。',playerWords:[{who:id,text:'给你看看。'}]}];`);
    const waiting=run('ask()');
    run(change+';orders[0].finish(reply({refs:["H1"]},"我倒愿意看。"))');await waiting;
    assert.equal(run('card.count'),2,change);
    assert.equal(run('!!state.secrets[0].learned'),false);
    assert.equal(run('spyLeverageRows().length'),0);
  }
});

test('正式请求不接受缺核对栏的心声，错稿最多按既有额度改一次，格式弥补后只耗一张',async()=>{
  const f=ready(),{run,json}=f;
  run(`callModel=realParser;
    loadSettings=()=>({apiKey:'离线占位',baseUrl:'https://offline.invalid/v1',model:'本地替身',stream:false});
    actor.profile.biography=[{text:'出身织户',knownTo:[id]}];`);
  const calls=[],answers=[];
  f.ctx.fetch=async(url,opts)=>{
    calls.push({url,body:JSON.parse(opts.body)});
    const turn=answers.shift();
    if(!turn)throw Error('意外的额外请求');
    return Response.json({choices:[{message:{content:JSON.stringify(turn)},finish_reason:'stop'}]});
  };
  const bare={impression:'我觉得她说得对。'},good=json('reply({mine:"speaker"},"我出身织户，一眼便瞧出那经纬不对。")');
  answers.push(bare,bare);
  await run('ask()');
  assert.equal(calls.length,2);assert.equal(run('card.count'),2);
  assert.match(run('notes.at(-1)'),/退回/);
  assert.equal(run('impView[id]'),null);
  answers.push(json('reply({speaker:other})'),good);
  await run('ask()');
  assert.equal(calls.length,4);assert.equal(run('card.count'),1);
  assert.match(calls.at(-1).body.messages.at(-1).content,/不交换身世/);
  assert.equal(run('impView[id].text'),good.impression);
  answers.push(good);
  await run('ask()');
  assert.equal(calls.length,5);
  assert.equal(run('state.inventory.includes(card)'),false);
  assert.ok(calls.every(c=>c.url==='https://offline.invalid/v1/chat/completions'));
  assert.doesNotMatch(JSON.stringify(calls),/不曾公开的家谱/);
});
