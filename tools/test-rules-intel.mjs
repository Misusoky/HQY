import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function cases(){
  const f=fixture();
  f.run(`cleanStart();
    const [target,first,second]=palaceConsortIds(state);
    for(const id of [target,first,second])unlockNpc(id);
    state.courtIntel=[];state.spyLeverages=[];state.layoutResults=[];
    const newSpy=(level=1)=>{
      const authored=COURT_INTEL_TRIVIAL.find(x=>x.level===level);
      const steps=[{id:'answer',quote:authored.quote,lead:authored.lead}];
      if(level===2)steps.push({id:'corroborate',quote:'复查原卷的另一人指出涂改所在。'});
      return addCourtIntel({id:'test-spy',source:'spy',report:authored.report,suspect:target,steps,level});
    };
    const newCase=()=>addCourtIntel({id:'rival-court-case',title:'旧席无人',source:'public',report:'旧案未明。',suspect:target,level:3,steps:[
      {id:'letter',who:first,type:'act',reserve:'怕连累送信的人',quote:'她把原信交到你手上，信里写明有人拿亲信去留逼她单独赴约。'},
      {id:'order',who:second,quote:'事后当事人亲口说是她授意，只准对外说急病。'}]});
    const restore=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const allDone=row=>{row.closed=true;row.found=row.steps.map(x=>x.id)};
    const messages=[];layoutPercent=()=>0;routedModelReady=()=>true;
    toast=t=>messages.push(t);UI.sheetBack=UI.closeSheet=UI.renderSheet=UI.updateStatusbar=schedulePalaceNotices=()=>{};
    UI.openNativePopup=d=>d.showModal();UI.closeNativePopup=d=>d.close();`);
  return f;
}
test('查证原单必须在册、步骤不重号、材料齐备且目标有效，不能凭空证或空步骤获奖',()=>{
  for(const change of ['state.courtIntel=[]','row.steps=[];row.found=[]','row.steps.push({...row.steps[0]})',
    'row.steps.pop()','row.steps[1].quote=""','row.found.pop()','row.found.push("冒名")',
    'row.archived=true','row.level=3','state.npcs[target].dead=true','state.courtIntel.push({...row})',
    'row.spyInvestigation={outcome:"unproven"}']){
    const {run}=cases();
    run('const row=newSpy(2);allDone(row);'+change);
    assert.equal(run('grantCourtLeverage(row)'),null,change);
    assert.equal(run('spyLeverageRows().length'),0,change);
  }
});
test('单人不能拆成两份证词，嫌疑人不能代证。错步、换案和空白旧档均不能查结',()=>{
  const {run,json}=cases();
  run(`const row=newCase(),letter=row.steps[0],order=row.steps[1];
    const stranger={...order};
    const bad=[stranger,{...order,id:'missing'},null].map(x=>verifyCourtTestimony(row,x,null,null,true));
    order.who=first;const same=verifyCourtTestimony(row,letter,null,null,true);
    order.who=target;const involved=verifyCourtTestimony(row,letter,null,null,true);
    row.steps=[];row.closed=true;restore();`);
  assert.deepEqual(json('[...bad,same,involved,!!grantCourtLeverage(state.courtIntel[0]),state.courtIntel[0].found]'),[false,false,false,false,false,false,[]]);
  assert.doesNotMatch(run('UI.sheetCourtIntel(row.id)'),/去查|已取得把柄/);
});
test('问证和阅读需要原单，未交、代交、已归档、已结案、交接值异常都不读出原信',()=>{
  for(const change of ['delete row.received','row.received.letter="否"','row.archived=true','row.closed=true',
      'phase="EVENT_CHOICE";sceneCtx={who:second,investigation:{id:row.id,stepId:"letter"}}',
      'state.courtIntel.push({...row})']){
    const {run,json}=cases();
    run('const row=newCase();row.received={letter:true};'+change+';Game.readCourtLetter(phase==="EVENT_CHOICE"?undefined:row.id)');
    assert.deepEqual(json('[row.found,spyLeverageRows().length,messages]'),[[],0,[]],change);
  }
});
test('未退场的第二人才能赴问。原信到手后即便经手人退场仍可返回案卷读一次',()=>{
  const {run,json}=cases();
  run(`const row=newCase();row.received={letter:true};
    state.npcs[first].dead=true;state.npcs[second].lifeArc={penaltyUntil:state.turn+1};
    const closed=row.steps.map(x=>!!courtIntelInquiry(row,x));
    Game.readCourtLetter(row.id);Game.readCourtLetter(row.id);state.turn++;restore();
    const record=courtIntelById(row.id);`);
  assert.deepEqual(json('[closed,record.found,!!courtIntelInquiry(record,record.steps[1]),spyLeverageRows().length]'),
    [[false,false],['letter'],true,0]);
});
test('暗查 65% 边界、未查实和无过失均只结一次。旧档残留卡不能重领或重判',()=>{
  for(const [roll,level,outcome] of [[64,1,'leverage'],[65,1,'unproven'],[0,0,'cleared'],[12,2,'leverage']]){
    const {run,json}=cases();
    run(`const row=newSpy(${level});layoutPercent=()=>${roll};
      const result=settleSpyInvestigation(row),secondResult=settleSpyInvestigation(row);row.closed=false;delete row.awarded;
      restore();restore();const record=courtIntelById(row.id);`);
    const rewards=outcome==='leverage'?1:0;
    assert.deepEqual(json('[result.outcome,secondResult,record.closed,!!settleSpyInvestigation(record),!!grantCourtLeverage(record),spyLeverageRows().length]'),
      [outcome,null,true,false,false,rewards]);
    if(rewards)assert.equal(run('spyLeverageByKey(pendingKey(spyLeverageRows()[0])).evidence.length'),level);
  }
});
test('布局已留回执，查结标志部分丢失也不重建把柄',()=>{
  const {run,json}=cases();
  run(`const row=newSpy();settleSpyInvestigation(row);
    const receipt=resolveLeverageLayout(state,spyLeverageRows()[0],{id:'fear'});
    delete row.awarded;delete row.closed;delete row.spyInvestigation;
    restore();const record=courtIntelById(row.id);`);
  assert.deepEqual(json('[!!receipt,record.closed,record.awarded,!!settleSpyInvestigation(record),!!grantCourtLeverage(record),spyLeverageRows().length]'),
    [true,true,true,false,false,0]);
});
test('查证结果先落盘，改口径和超时保留原判。重复点击、读档后的迟回包不改新档',async()=>{
  for(const action of ['delay','timeout','wrong']){
    const {run,json}=cases();
    run(`const row=newSpy();const jobs=[];
      callModel=()=>new Promise((resolve,reject)=>jobs.push({resolve,reject}));`);
    const request=run('Game.openCourtIntel(row.id)');
    run('Game.openCourtIntel(row.id)');
    assert.deepEqual(json('[jobs.length,row.closed,row.spyInvestigation.outcome,spyLeverageRows().length]'),[1,true,'leverage',1]);
    if(action==='delay')run('cancelInFlight();cleanStart()');
    if(action==='timeout')run('jobs[0].reject(Error("offline"))');
    else run(`jobs[0].resolve(JSON.stringify({outcome:"${action==='wrong'?'cleared':'leverage'}",story:"另一份旧档的叙述不应写到这份案卷里，这里只是离线回包的标记。"}))`);
    await request;
    assert.equal(run('phase'),'FOCUS_SELECT');
    if(action==='delay')assert.deepEqual(json('[courtIntelRows().length,spyLeverageRows().length]'),[0,0]);
    else{
      assert.equal(run('spyLeverageRows().length'),1);
      assert.match(run('$("#spyInvestigationStatus").textContent'),/已查结果.*65%/);
      assert.doesNotMatch(run('row.spyInvestigation.story'),/另一份旧档/);
    }
  }
});

test('席签问责按原案定性，别的情报不能冒号串案。原持权人只可按原案处分一次',()=>{
  const {run,json}=cases();
  run(`state.protagonist.rank='妃';state.npcs[target].rank='嫔';state.feastOffice={holder:FEAST_ME};
    const src=COURT_INTEL_TRIVIAL.find(x=>x.kind==='宴席');
    const row=addCourtIntel({id:'seat',source:'spy',subject:src.kind,suspect:target,report:src.report,
      steps:[{id:'answer',quote:src.quote}],level:1});
    settleSpyInvestigation(row);
    const card=spyLeverageRows()[0],copy={...row};state.courtIntel.push(copy);
    const duplicate=[reviewSeats(row),!!spyLeverageByKey(pendingKey(card))];
    state.courtIntel.pop();row.subject='衣饰';const other=reviewSeats(row);
    row.subject='宴席';const original=reviewSeats(row);restore();`);
  assert.deepEqual(json('[duplicate,other,original,reviewSeats(courtIntelById(row.id)),!!courtIntelById(row.id).seatRuling]'),
    [[false,false],false,true,false,true]);
});
test('暗查所得不能改目标、伪装成高一级或用另一单接管。缺失来源的旧卡保留既有读法',()=>{
  for(const bad of ['item.spyLeverage.npc=second','item.spyLeverage.level=2','item.intelId="别案"',
      'delete item.intelId;row.suspect=second','state.courtIntel=[{...row},{...row}]']){
    const {run,json}=cases();
    run('const row=newSpy();settleSpyInvestigation(row);const item=spyLeverageRows()[0];'+bad);
    assert.deepEqual(json('[!!spyLeverageByKey(pendingKey(item)),!!resolveLeverageLayout(state,item,{id:"fear"})]'),[false,false],bad);
  }
  const {run}=cases();
  run(`state.spyLeverages=[{id:'verified-旧案',spyLeverage:{fact:'存档里剩下的亲见原证',npc:target,level:1}}];restore();`);
  assert.equal(run('!!spyLeverageByKey(pendingKey(spyLeverageRows()[0]))'),true);
});

function questioning(which='letter'){
  const f=cases();
  f.run(`const row=newCase(),jobs=[],failures=[];
    UI.syncGlobalBar=Game.setChatBg=Game.setChatSpeaker=Game.scrollChatEnd=()=>{};
    Game.bubble=(role,who,text)=>messages.push([role,who,text]);Game.handleCallErr=e=>failures.push(e.message);
    callModel=(msg,opts)=>new Promise((resolve,reject)=>jobs.push({msg:JSON.parse(msg),opts,answer:reply=>resolve(JSON.stringify(reply)),reject}));
    function reopen(key){
      phase='FOCUS_SELECT';Game.openCourtIntel(row.id,key);
    }
    reopen('${which}');
    const say=text=>({type:'say',text,who:sceneCtx.who});
    const act=text=>({type:'act',text,who:sceneCtx.who});
    const evidence=(n,text)=>({n,text});
    const deliver=(n,text)=>({n,text,from:first,to:'player',stage:'done',item:'letter',accepted:true,effective:true});
    const turnReply=(parts,fields={})=>({narrative:'',scene:{who:sceneCtx.who,parts},
      investigation:{who:sceneCtx.who,caseId:row.id,stepId:sceneCtx.investigation.stepId,status:'open',lines:[],...fields}});
    const give='她低头把那封沾了泥的信交到了你掌心。';
    const words='是她亲口叮嘱我把这个死因报作急病的。';
    const inspect=()=>[courtLetterHeld(row),row.found,!!row.closed,spyLeverageRows().length];
    const finish=()=>{Game.sceneEnd();Game.sceneEnd()};
    const reply=expr=>jobs.at(-1).answer(expr);`);
  return f;
}
test('真实会面入口接收交信动作，回到情报读信，再问另一人。逐轮取证，不在收场二次请求',async()=>{
  const {run,json}=questioning();
  assert.equal(run('sceneCtx.who===first&&Game.currentInquiry(sceneCtx).row===row'),true);
  const one=run("Game.sceneRound('可否借我看一眼原件？')");
  assert.equal(run("JSON.stringify(jobs.at(-1).msg).split('可否借我看一眼原件？').length"),2);
  run('reply(turnReply([act(give)],{letter:deliver(1,give)}))');
  await one;
  assert.deepEqual(json('inspect()'),[true,[],false,0]);
  assert.match(run('$("#chatOpts").innerHTML'),/查看原信/);
  run("finish();phase='FOCUS_SELECT';Game.readCourtLetter(row.id);reopen('order')");
  const two=run("Game.sceneRound('后来她交代了什么？')");
  assert.equal(run('JSON.stringify(jobs.at(-1).msg).includes(row.steps[0].quote)'),false);
  run("reply(turnReply([say(words)],{status:'confirmed',source:'firsthand',lines:[evidence(1,words)]}))");
  await two;
  assert.deepEqual(json('inspect()'),[true,['letter','order'],true,1]);
  assert.equal(run('spyLeverageRows()[0].spyLeverage.fact.includes(words)'),true);
  run('finish()');
  assert.deepEqual(json('[jobs.length,failures.length]'),[2,0]);
});

test('没有结构化回执、只出示、答应交、改口收回与明确拒绝，均不能靠出现交付字眼记账',async()=>{
  const bad=[
    'delete p.investigation;p.testimony={id:"letter",quote:give}',
    'delete p.investigation.letter',
    'p.investigation.letter.stage="promised"',
    'p.investigation.letter.effective=false',
    'p.investigation.letter.accepted=false',
    'p.investigation.letter.rumor=true',
    'p.investigation.letter.verified=false',
    'p.investigation.verified=false',
    'p.investigation.letter.who=second',
    'p.verified=false',
    'p.scene.parts[0].listeners=[second]',
    'p.scene.parts[0].speakers=[target]',
    'p.scene.transition={kind:"threshold"}',
    'p.investigation.letter.to=second',
    'p.investigation.letter.from=target',
    'p.investigation.letter.item="花笺"',
    'p.investigation.letter.text=give.slice(5)',
    'p.scene.parts[0].type="say"',
    'p.scene.parts[0].to=target',
    'p.scene.who=second',
    'p.scene.speakers=[first,second]',
    'p.scene.speaker=second',
    'p.scene.verified=false',
    'p.scene.parts[0].verified=false',
    'p.scene.parts[0].speaker=target',
    'p.scene.listeners=[target]',
    'p.scene.to=target',
    'p.scene.name=second',
    'p.scene.entered=target',
    'p.scene.departures=[{who:first,quote:give}]',
    'p.scene.where="含章殿"',
    'p.scene.parts[0].who=second',
    'p.investigation.caseId="另一案"',
    'p.investigation.stepId="order"',
    'p.investigation.who=second'
  ];
  for(const edit of bad){
    const {run,json}=questioning();
    const job=run('Game.sceneRound("她真的交过信吗？")');
    run(`const p=turnReply([act(give)],{letter:deliver(1,give)});${edit};reply(p);`);
    await job;
    assert.deepEqual(json('inspect()'),[false,[],false,0],edit);
    assert.equal(run('phase'),'EVENT_CHOICE');
    run('finish()');
    assert.equal(run('jobs.length'),1);
  }
});
test('听说、关键内容只在底本、截半句话、借前一轮动作、不明证人、口供来源错误不能记实',async()=>{
  for(const change of ['p.investigation.source="rumor"','p.investigation.rumor=true',
      'p.investigation.lines[0].text=words.slice(1)','p.investigation.lines[0].n=1',
      'p.investigation.lines[0].verified=false','p.investigation.lines[0].who=first',
      'p.investigation.verified=false','p.investigation.lines[0].rumor=true',
      'p.investigation.lines.push(evidence(2,words))','p.investigation.source="document"',
      'p.scene.parts[0].unverified=true','p.scene.parts[0].who=first','p.scene.parts[0].text="听说而已。"',
      'p.investigation.lines=[]','p.scene.parts[0].text=p.investigation.lines[0].text="（她在回想）是。"']){
    const {run,json}=questioning('order');
    const initial=run('Game.sceneRound("请坐。")');
    run('reply(turnReply([say(words)]))');
    await initial;
    const later=run('Game.sceneRound("你当时在场么？")');
    run(`const p=turnReply([say(words)],{status:'confirmed',source:'firsthand',lines:[evidence(2,words)]});${change};reply(p)`);
    await later;
    assert.deepEqual(json('inspect()'),[false,[],false,0],change);
    assert.match(run('$("#chatOpts").innerHTML'),/未改案卷/);
  }
});
test('跨旬读档只带回本名证人先前当面说过的半段。补充来源后按两段证词确认一次',async()=>{
  const {run,json}=questioning('order');
  const initial=run('const q="那一日，是她一个人留我在内室。";Game.sceneRound("她可曾同你说过话？")');
  run('reply(turnReply([say(q)],{status:"partial",source:"firsthand",lines:[evidence(1,q)]}))');
  await initial;
  run("finish();state.turn++;restore();const again=courtIntelById(row.id);reopen('order')");
  const later=run('Game.sceneRound("她当面交待了什么？")');
  assert.deepEqual(json('jobs.at(-1).msg.证人实录.map(x=>[x.who===second,x.n,x.text])'),[[true,1,'那一日，是她一个人留我在内室。']]);
  run('reply(turnReply([say(words)],{status:"confirmed",source:"firsthand",lines:[evidence(1,q),evidence(2,words)]}))');
  await later;
  assert.deepEqual(json('[again.found,again.findings.order===q+"\\n"+words,!!again.partial.order,jobs.length]'),[['order'],true,false,2]);
  assert.equal(run('row.found.length'),0);
});
test('原信只出示、后交付、明确归还，归还后不能读未公开内容，不能用交付当轮动作再取走',async()=>{
  const {run,json}=questioning();
  const one=run('Game.sceneRound("给我看一眼。")');
  run('reply(turnReply([act("她把原信举到你眼前，仍握着一角。")]))');
  await one;
  assert.equal(run('courtLetterHeld(row)'),false);
  const two=run('Game.sceneRound("给我吧。")');
  run('reply(turnReply([act(give)],{letter:deliver(2,give)}))');
  await two;
  assert.equal(run('courtLetterHeld(row)'),true);
  const wrong=run('Game.sceneRound("假如我改主意呢？")');
  run(`const back='她抬手接了回去，压进匣底。',offer='原物还你。';
    const ret=(n,request)=>({...deliver(n,back),from:'player',to:first,request});
    reply(turnReply([act(back)],{letter:ret(3,offer)}))`);
  await wrong;
  assert.equal(run('courtLetterHeld(row)'),true);
  const three=run('Game.sceneRound(offer)');
  run('reply(turnReply([act(back)],{letter:ret(3,offer)}))');
  await three;
  run('Game.readCourtLetter();finish();phase="FOCUS_SELECT";Game.readCourtLetter(row.id);restore()');
  assert.deepEqual(json('[...inspect(),courtLetterHeld(courtIntelById(row.id))]'),[false,[],false,0,false]);
});
test('原件交付与证人读出关键内容可以同轮完成。只陈述内容而没有原件时不得提前勾销',async()=>{
  const {run,json}=questioning();
  const firstTry=run("const content='我看了原信，写着她拿身边人的去留作要挟，叫她独自赴约。';Game.sceneRound('上面写着什么？')");
  run('reply(turnReply([say(content)],{source:"document",status:"confirmed",lines:[evidence(1,content)]}))');
  await firstTry;
  assert.deepEqual(json('inspect()'),[false,[],false,0]);
  const retry=run('Game.retry()');
  run('reply(turnReply([act(give),say(content)],{source:"document",status:"confirmed",letter:deliver(1,give),lines:[evidence(2,content)]}))');
  await retry;
  assert.deepEqual(json('[...inspect(),row.findings.letter,jobs.length,sceneCtx.lines.filter(x=>x.who==="me").length]'),
    [true,['letter'],false,0,run('content'),2,1]);
});
test('慢回包、同轮重试、改品级、证人离场、换场、换档和请求失败都不抢用证词',async()=>{
  for(const change of ['state.npcs[first].dead=true','state.npcs[first].rank="皇后"',
    'row.archived=true','row.suspect=second','state.turn++','restore()','reopen("order")','sceneCtx.lines.push({who:"me",text:"先别交。"})',
    'cancelInFlight();cleanStart()']){
    const {run,json}=questioning();
    const request=run('const p=turnReply([act(give)],{letter:deliver(1,give)});Game.sceneRound("给我吧。")');
    run('Game.retry();Game.requestCourtIntel("重复");'+change+';reply(p)');
    await request;
    assert.deepEqual(json('[...inspect(),jobs.length]'),[false,[],false,0,1],change);
  }
  const {run,json}=questioning();
  const failed=run('Game.sceneRound("先给我看看。")');
  run("jobs[0].reject(Error('本地模拟失败'))");
  await failed;
  assert.deepEqual(json('[...inspect(),failures]'),[false,[],false,0,['本地模拟失败']]);
  const retry=run('Game.retry()');
  run('Game.retry();reply(turnReply([act(give)],{letter:deliver(1,give)}))');
  await retry;
  assert.deepEqual(json('[...inspect(),jobs.length]'),[true,[],false,0,2]);
});
test('顾虑按该证人和当轮玩家原话记。模糊安慰不变成承诺，明确撤回覆盖旧答复',async()=>{
  const {run,json}=questioning();
  for(const [i,text] of ['能说么？','也不一定会问到他。','我来接手，不提你身边的人。','适才那句就当我没说。'].entries()){
    const response=run(`Game.sceneRound(${JSON.stringify(text)})`);
    run(`{
      const words=['我怕旁人从字里瞧出是哪个人递的信。','我还拿不准。','若是如此，我想一想。','那便先搁着吧。'][${i}];
      const concern=[{stage:'raised',n:1,text:words},null,{stage:'addressed',explicit:true,answer:jobs.at(-1).msg.本轮主控言行},
        {stage:'declined',explicit:true,answer:jobs.at(-1).msg.本轮主控言行}][${i}];
      reply(turnReply([say(words)],{concern}));
    }`);
    await response;
    assert.equal(run('row.concerns.letter.stage'),['raised','raised','addressed','declined'][i]);
  }
  assert.deepEqual(json('[row.concerns.letter.answer,!!row.concerns.order,jobs.length]'),['适才那句就当我没说。',false,4]);
});

test('签出后原单、实物、签署人与完整证词继续一一相符，改称和读档不妨碍补证',()=>{
  const {run,json}=cases();
  run(`const r=newCase();allDone(r);const card=grantCourtLeverage(r),key=pendingKey(card);
    const get=()=>spyLeverageByKey(key);
    const before=card.spyLeverage.fact;
    state.npcs[first].rank='贵人';state.npcs[first].epithet='嘉';
    state.npcs[second].rank='妃';state.npcs[second].epithet='惠';
    state.energy=70;restore();
    const added=collectLeverageEvidence(state,get(),null,()=>0);restore();`);
  assert.deepEqual(json('[get()?.spyLeverage.fact===before,added?.found,get()?.evidence.length,state.energy]'),[true,true,3,62]);
  run("const item=get();const result=resolveLeverageLayout(state,item,{id:'fear'});state.spyLeverages.push(item)");
  assert.deepEqual(json('[result?.caseTopic,!!get(),!!collectLeverageEvidence(state,item),state.energy]'),['其他',false,false,62]);
  run('restore()');
  assert.equal(run('spyLeverageRows().length'),0);
});
test('复用查证单号但换证词、删原签、换证人或级别，不能续查、入局或再签出',()=>{
  const {run,json}=cases();
  run(`const row=newCase();allDone(row);const doc=grantCourtLeverage(row);
    const key=pendingKey(doc),copy=JSON.stringify([row,doc]);
    const reset=()=>{const [r,item]=JSON.parse(copy);state.courtIntel=[r];state.spyLeverages=[item];state.energy=80;return [r,item]};
    const verify=(r,item)=>[!!spyLeverageByKey(key),!!collectLeverageEvidence(state,item),!!resolveLeverageLayout(state,item,{id:'fear'}),
      !!grantCourtLeverage(r),state.energy];`);
  for(const edit of ["item.spyLeverage.fact='同一张单上的另一句话'","r.steps[0].who=target","r.steps[0].quote='改过的原件'",
    "r.steps[1].who=aNew()","item.evidence[0].text+='补写'","item.evidence.splice(1,1)","item.createdTurn++",
    "r.suspect=item.spyLeverage.npc=second","r.subject='宴席'","r.issued.signers.pop()","r.awarded=false"]){
    const before=run('(()=>{const [r,item]=reset(),aNew=()=>state.servantIds[0];'+edit+';return verify(r,item)})()');
    assert.deepEqual(Array.from(before),[false,false,false,false,80],edit);
    assert.equal(json('state.layoutResults').length,0,edit);
  }
});

test('眼线确认席签、门禁、琴谱、例差、家书各认实事。伪称告病不会引出药案',()=>{
  const {run,json}=cases();
  run(`state.turn=14;state.schemes=[];
    const decide=subject=>{
      const x=COURT_INTEL_TRIVIAL.find(r=>r.kind===subject);
      const steps=[{id:'answer',quote:x.quote}];if(x.level===2)steps.push({id:'corroborate',quote:'第二份见证。'});
      const r=addCourtIntel({id:'spy-'+subject,source:'spy',subject,level:x.level,report:x.report,suspect:target,steps});
      allDone(r);const item=grantCourtLeverage(r),result=resolveLeverageLayout(state,item,{id:'fear'});
      result.reaction='还击';state.turn++;restore();
      return [result.caseTopic,responseSource(state,target)?.kind];
    };`);
  for(const [k,topic,kind] of [['宴席','席次','seat'],['琴谱','曲乐','music'],['门禁','其他',null],
    ['女学','当值','duty'],['家书','书信','rumor']]){
    assert.deepEqual(json("decide('"+k+"')"),[topic,kind],k);
  }
});
