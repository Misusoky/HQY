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
