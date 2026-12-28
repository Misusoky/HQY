import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function opening(){
  const f=fixture();
  f.run(`cleanStart();
    for(const [id,d] of openingPeople(state))unlockNpc(id,d);
    state.mainLine={id:'an',startAt:xunSerial(state.time)};applyOpeningBuff('an');
    const w=pickWooVisitor(),guest=w.id,peer=Object.keys(state.npcs).find(k=>k!==guest&&isConsortNpc(k,state.npcs[k]));
    const n=state.npcs[guest],entry=()=>state.openingWoo.done;
    const room=state.world.residence,paid=state.energy;
    state.turn=2;state.time.xun='下旬';state.pending=[];state.plots=[];
    state.plotMeta={graceTurn:3};state.npcLife={turn:state.turn,slots:[],news:[]};state.schemeMeta={tickTurn:state.turn};
    const calls=[],results=[],errors=[],bubbles=[];
    const packet=(who=guest,where=room)=>({hasEvent:true,changes:[],statePatch:{},scene:{who,where,state:'ongoing',
      parts:[{type:'say',who,text:'今日来认门，往后住得近，遇事不妨照应一二。'}]}});
    callModel=async (msg,opts)=>{
      calls.push([msg,opts]);if(!results.length)throw Error('未安排模拟回包');
      const p=results.shift();
      return JSON.stringify(await (typeof p==='function'?p():p));
    };
    toast=schedulePalaceNotices=()=>{};persistCurrent=()=>true;syncActionState=()=>{};
    servantGateReporter=()=>null;Game._runNpcLife=()=>{};
    Object.assign(Game,{applySceneBg(){},setChatBg(){},bubble(...x){bubbles.push(x)},quoteBubble(){},scrollChatEnd(){},
      handleCallErr(e){errors.push(e.message)},errBackHome(){phase='FOCUS_SELECT'}});
    Object.assign(UI,{goHome(){},markHtml:x=>x,closeSheet(){},syncGlobalBar(){},renderSheet(){},updateStatusbar(){},renderTurnCard(){},
      showBusy(){},hideBusy(){},flashDeltas(){},actResult(){},errCard(x){errors.push(x)}});
    const outcome=()=>[entry(),n.known,npcVisitEnergy(state,guest),state.energy-paid,state.npcMeets[guest]||0];`);
  return f;
}

test('有合规人选就能兑现初赐，初次登门不向普通邀帖泄露未相识者，不扩充等级窗口',()=>{
  const {run}=fixture(390);
  const totals=run(`['正九品 采女','正七品 常在','正六品 美人','从四品 嫔','正二品 贵妃'].map(rank=>{
    let first=0,possible=0;
    for(let i=0;i<12;i++){
      cleanStart({rank});for(const [id,d] of openingPeople(state))unlockNpc(id,d);
      const suitable=Object.keys(state.npcs).filter(k=>npcLifeEligible(k)&&rankTitleOf(state.npcs[k].rank)!=='皇后'&&Math.abs(rankGapToMe(k))<4);
      const v=pickWooVisitor();
      if(!suitable.length){if(v)throw Error('越级拉拢');continue}
      possible++;
      if(!v||!suitable.includes(v.id))throw Error('漏掉在册人选 '+rank);
      if(!state.npcs[v.id].known){
        first++;if(inviteCandidates().some(p=>p.id===v.id))throw Error('提前暴露来客');
      }
    }
    return [first,possible]
  })`);
  assert.ok(totals.every(([first,n])=>n>0&&first<=n));
  assert.ok(totals[0][0]>0&&totals[1][0]>0);
});

test('自然当面相识，邀请和关注不自动变成结盟，重入和读档不重复派人',async()=>{
  const {run,json}=opening();
  assert.equal(run('n.known'),false);
  const party=run('JSON.stringify(state.factions)');
  run('results.push(packet())');
  await run("Game._xunStartPop()");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run("calls.length"),1);
  assert.match(run("calls[0][0]"),/初见先自报身份/);
  assert.doesNotMatch(run("calls[0][0]"),/一开口就有实际来意|须把结盟/);
  assert.equal(run("entry()&&n.known"),true);
  run("Game.incidentGo()");
  assert.equal(run("state.npcMeets[guest]"),1);
  assert.equal(run('JSON.stringify(state.factions)'),party);
  assert.equal(run("state.energy-paid"),0);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)));phase='FOCUS_SELECT';sceneCtx=null;Game._xunStartPop()");
  assert.equal(run("calls.length"),1);
  assert.equal(run("openingWooActive()"),false);
  assert.equal(run("applyOpeningBuff('an')"),'');
});

test('换人、换地点或只有传话都未兑现，重试成功才认第一次到访',async()=>{
  for(const bad of ["packet(peer)","packet(guest,'御花园')","{hasEvent:false,narrative:'她遣人送来一张名帖。'}"]){
    const {run,json}=opening();
    run("results.push("+bad+",packet())");
    await run("Game._xunStartPop()");
    assert.equal(run("errors.length"),1,bad);
    assert.deepEqual(json("[entry(),n.known,state.energy-paid]"),[false,false,0]);
    await run("Game.retry()");
    assert.deepEqual(json("[entry(),n.known,calls.length]"),[true,true,2]);
    await run("Game.retry()");
    assert.equal(run("calls.length"),2);
  }
});

test('门房来报可以拒见，初赐只用一次。对象离场或被另一个人物顶替时无损',()=>{
  for(const mutate of ['', "n.left=true", "state.npcs[guest]={...n,realName:'另一人'}"]){
    const {run,json}=opening();
    run("servantGateReporter=()=>'玉檀';Game._xunStartPop()");
    assert.equal(run('phase'),'VISIT_GATE');
    run(mutate+";Game.answerGateVisit(false);Game.answerGateVisit(false)");
    assert.deepEqual(json("[entry(),n.known,state.npcMeets[guest]||0,relNumOf(guest)??0,state.energy-paid,calls.length]"),
      mutate?[false,false,0,0,0,0]:[true,true,0,-1,0,0]);
  }
});

test('帝至与登门同旬仅按原有先后接一位，闲谈和初见不安排额外差事',async()=>{
  const {run,json}=opening();
  run(`state.plotMeta={graceTurn:0,visitHit:true,visitRollTurn:state.turn};
    state.relationships[emperorKey()]={type:'宠爱',value:79};state.emperor.lastContact=xunSerial(state.time)-5;
    results.push(packet())`);
  await run("Game._xunStartPop()");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('state.plotMeta.visitPending'),true);
  assert.doesNotMatch(run("calls[0][0]"),/帝主动与主控相见|帝已在本宫门外通传/);
  assert.match(run("visitorBrief({reasonKind:'friend'})"),/安静闲聊/);
  assert.doesNotMatch(run("consortVisitReason(guest).text"),/新近照过面/);
});

test('旬首慢回包不替换角色或迁居后的本人完成初赐',async()=>{
  for(const change of ["n.left=true","n.realName='顾桐'","state.world.residence='延祥宫侧殿'","state.turn++"]){
    const {run,json}=opening();
    run("let back;results.push(()=>new Promise(resolve=>back=resolve));const job=Game._xunStartPop()");
    run(change+";back(packet())");
    await run("job");
    assert.deepEqual(json("[entry(),n.known,state.energy-paid]"),[false,false,0],change);
  }
});

function imperial(){
  const f=opening();
  f.run(`state.openingWoo.done=true;state.plotMeta.graceTurn=0;state.relationships[emperorKey()]={type:'宠爱',value:79};
    const ruler=canonicalSceneWho('皇帝'),e=state.emperor,now=xunSerial(state.time);
    e.memories=[];e.lastContact=now-5;e.intimacy=33;e.absence=null;
    const mine='下回我还带这支箫来。',his='好，我这回去找谱，咱们下次一同试。';
    const vow={type:'约定',text:'下回带箫试谱',open:true,player:mine,quote:his};
    const rows=()=>[{who:'me',text:mine,listener:ruler},{who:'npc',name:ruler,text:his}];
    const meet=()=>sceneCtx={who:ruler,cast:[ruler,guest],lines:rows()};
    const post=(fields,extra={},meta={choice:'剧情应对'})=>{
      const p={scene:{state:'resolve'},statePatch:fields,...extra};
      guardDialoguePatch(p,sceneCtx);applyPatch(settlementPatch(p,null,meta),castSetOf(p))
    };
    let rolls=0;rankBreakRoll=()=>{rolls++;return false};
    const imperialPacket=()=>({...packet(ruler),statePatch:{emperor:{contact:'伪造相处',intimacy:80}}});
    const openingStateNow=()=>[e.lastContact,e.intimacy,e.memories.length,rolls];`);
  return f;
}

test('皇帝亲临仍核对到场本人和准见地点，慢回包不替换来客，开场不预记接触、知心或破格',async()=>{
  for(const mutation of ["p.scene.where='御花园'","p.scene.who=guest;p.scene.parts[0].who=guest","p.scene.parts[0].unverified=true"]){
    const {run,json}=imperial();
    await run(`servantGateReporter=()=>'明珠';const p=imperialPacket();${mutation};results.push(p,imperialPacket());
      Game._xunStartPop();Game.answerGateVisit(true)`);
    assert.equal(run('calls.length'),1,mutation);
    assert.equal(run('errors.length'),1,mutation);
    await run('Game.retry()');
    assert.equal(run('calls.length'),2,mutation);
    assert.deepEqual(json('openingStateNow()'),[run('now-5'),33,0,0]);
    assert.equal(run("$('#incidentModal').classList.contains('on')&&Game._pendingEvent.scene.where===room"),true);
    run("Game.incidentGo()");
    // 帝不用妃嫔会面次数判断交情。确认进入对话后须有本人的一条直接发言。
    assert.equal(run("state.npcMeets[ruler]"),undefined);
    assert.deepEqual(json("[phase,sceneCtx.who,Game.sceneItemReviewRows(sceneCtx).filter(r=>r.who===ruler&&r.type==='say').length]"),['EVENT_CHOICE',run('ruler'),1]);
  }
  const {run}=imperial();
  run(`let back;results.push(()=>new Promise(resolve=>back=resolve));
    const job=Game._xunStartPop();e.absence={reason:'出巡'};back(imperialPacket())`);
  await run('job');
  assert.equal(run('e.lastContact===now-5&&rolls===0'),true);
});

test('未问候的名册、引述、给旁人的话、夜间互动与回话摘要不能算帝前相处，正式散场只结一次',()=>{
  const {run,json}=imperial();
  run(`const patch=()=>({'emperor.contact':'箫与乐谱',emperor:{intimacy:36,memories:[vow]}})`);
  for(const wrong of ["sceneCtx.lines.pop()","sceneCtx.lines[1].rumor=true","sceneCtx.lines[1].name=guest",
    "sceneCtx.lines[1].evidence=[{type:'say',to:guest,text:his}]","sceneCtx.chamber=true",
    "sceneCtx.proofEnd=1","sceneCtx.lines[1].closing=true"]){
    run("meet();"+wrong+";post(patch())");
    assert.deepEqual(json("openingStateNow()"),[run('now-5'),33,0,0],wrong);
  }
  run("meet();post(patch(),{},null);post(patch(),{},{});post(patch());post({'emperor.contact':'又来一笔','emperor.intimacy':89})");
  assert.deepEqual(json("openingStateNow()"),[run('now'),36,2,1]);
});

test('相约要双方本场实话，已赴约或撤约须核本人答复和原约，另约相似也不混并',()=>{
  const {run,json}=imperial();
  run(`const memory=row=>post({emperor:{memories:[row]}});
    const second='下一回咱们在亭里试那支新箫，试完曲谱再去见太后。';
    const third='下一回咱们在亭里试那支新箫，试完曲谱再去见皇后。';
    meet();memory({...vow,player:'并无此话'});meet();sceneCtx.lines[0].listener=guest;memory(vow);
    meet();memory({...vow,quote:'我不曾允准。'});
    meet();memory({...vow,open:false})`);
  assert.equal(run('e.memories.length'),0);
  run(`meet();memory(vow);state.turn++;state.time.month++;
    const closed={type:'约定',text:vow.text,open:false};
    meet();memory({...closed,quote:'不存在'});meet();memory({...closed,text:'另约',quote:his});`);
  assert.deepEqual(json('e.memories.map(x=>x.open)'),[true]);
  run(`meet();memory({...closed,quote:his});meet();memory({text:second});meet();memory({text:third});
    state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  assert.deepEqual(json('state.emperor.memories.map(x=>x.open)'),[false,false,false]);
});

test('已排定的事不夹带未了帝约，后台解除缺席不冒记会面，去世后不再涨宠或留共历',()=>{
  const {run,json}=imperial();
  run(`e.memories.push({...vow,xun:'上月'});const check=c=>adjudicateEmperor(now,c)`);
  assert.equal(run('check().due'),true);
  for(const busy of ['skipDice:true','playerAct:true','due:[{}]','overdue:[{}]','pendStale:[{}]']){
    assert.deepEqual(json('check({'+busy+'})'),{lines:[],due:false});
  }
  run(`e.absence={reason:'省亲'};sceneCtx=null;
    const off=()=>{const p={statePatch:{emperor:{absence:null,contact:'宫外',intimacy:88,memories:[vow]}}};
      applyPatch(settlementPatch(p),castSetOf(p))};off();`);
  assert.deepEqual(json('[e.absence,...openingStateNow()]'),[null,run('now-5'),33,1,0]);
  run("state.world.emperor.dead=true;meet();post({'relationships.皇帝.value':98,'emperor.contact':'旧事重述','emperor.intimacy':80})");
  assert.equal(run('mlFavor(state)'),79);
  assert.deepEqual(json('openingStateNow()'),[run('now-5'),33,1,0]);
});

test('礼物和新约逐件办理，后来取消不立约，同一原约跨旬不重建。已经相处不补排积压来访',()=>{
  const {run,json}=imperial();
  run(`const revoke={...vow,open:false,quote:'这一趟先取消。'};
    const later=()=>sceneCtx.lines.push({who:'npc',name:ruler,text:revoke.quote});
    const agreement=memories=>post({emperor:{memories}},{dialogueAction:true});
    meet();later();agreement([revoke,vow]);`);
  assert.equal(run('e.memories.length'),0);
  run(`meet();sceneCtx.confirmedDialogue=true;agreement([vow,vow]);state.time.month++;
    meet();agreement([vow]);`);
  assert.deepEqual(json("e.memories.map(m=>m.open)"),[true]);
  run(`state.plotMeta.visitPending=true;meet();later();
    post({'emperor.contact':vow.text,'emperor.memories':[revoke,vow]});`);
  assert.equal(run('e.memories.some(m=>m.open)'),false);
  assert.equal(run('state.plotMeta.visitPending'),false);
});

test('旧档缺席字段统一到实际身份，帝的任一档案明确身故即不再允许来访、择人或赠结',()=>{
  const {run}=imperial();
  run("e.absence='出宫未归';migrateEmperor(state)");
  assert.equal(run('e.absence.reason'),'出宫未归');
  assert.equal(run('imperialVisitWindow(state).available'),false);
  run("e.absence=null;state.world.emperor.dead=true");
  for(const kind of ['择人','迷香','赠结'])assert.equal(run("courtItemTargets(state,'"+kind+"').includes(ruler)"),false);
});

function visiting(){
  const f=opening();
  f.run(`state.openingWoo.done=true;state.energy=80;
    state.protagonist.rank=rankWithGrade('妃');state.world.residence='玉堂殿正殿';
    n.rank=rankWithGrade('常在');n.residence='玉堂殿侧殿';n.known=true;
    state.relationships[guest]={type:'好感',value:12};
    const visit=(kind='visit')=>Game.visitNpc(guest,kind),cash=state.protagonist.silver;
    const held=(where=n.residence)=>({...packet(guest,where),visitReception:'met'});
    const after=()=>[state.energy,npcVisitedThisXun(guest),state.npcMeets[guest]||0,relValueOf(guest),state.protagonist.silver-cash];
    Game.maybeIncomingVisit=()=>false;Game._endXunOpening=()=>false;`);
  return f;
}

test('正殿传召与普通串门地点不同，收到错误宫室、错误殿位和人物时不覆盖原文、不占次数',async()=>{
  for(const [kind,bad] of [['summon','held()'],['visit',"held('长信宫侧殿')"],['visit',"held('玉堂殿正殿')"],
    ['visit',"held('御花园')"],['visit',"packet(peer,n.residence)"],['visit',"{...held(),visitReception:'refused'}"]]){
    const {run,json}=visiting();
    run(`const where=${JSON.stringify(kind)}==='summon'?state.world.residence:n.residence;
      const rejected=${bad},wrong=JSON.stringify(rejected);results.push(rejected,held(where))`);
    await run("visit('"+kind+"')");
    assert.equal(run('errors.length'),1,kind+bad);
    assert.deepEqual(json('after()'),[80,false,0,12,0]);
    assert.equal(run('JSON.stringify(rejected)===wrong'),true);
    await run('Game.retry()');
    assert.equal(run('Game._pendingEvent?.scene.where===where'),true,kind+bad);
    run('Game.incidentGo()');
    assert.deepEqual(json('after()'),[75,true,1,12,0]);
    run("sceneCtx=null;phase='FOCUS_SELECT';visit();Game.retry()");
    assert.deepEqual(json('after()'),[75,true,1,12,0]);
    assert.equal(run('calls.length'),2);
  }
});

test('明确拒见、不在与等候是一次登门，不能凭这次回包冒领见面收益、代交钱物或立新差事',async()=>{
  for(const status of ['refused','away','waiting']){
    const {run,json}=visiting();
    run(`results.push({hasEvent:false,visitReception:'${status}',narrative:'门上回了话，你便先回去。',
      changes:['银两 −20','好感 +8'],statePatch:{relationships:{[guest]:{value:20}},protagonist:{silver:10},
        'pending.add':['冒领的差事'],'inventory.add':[{name:'冒领的玉佩',count:1}]}})`);
    await run('visit()');
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('after()'),[75,true,0,12,0],status);
    assert.equal(run("state.inventory.some(x=>x.name==='冒领的玉佩')||state.pending.some(x=>pendText(x)==='冒领的差事')"),false);
    assert.equal(run('!!Game._pendingEvent'),false);
    run("phase='FOCUS_SELECT';visit('summon')");
    assert.equal(run('calls.length'),1);
  }
});

test('拜访回包前迁居、主位更换、对方换职、同名替换、禁足、精力不足和跨旬都不扣',async()=>{
  for(const mutation of ["state.world.residence='青鸾宫正殿'","state.protagonist.rank=rankWithGrade('常在')",
    "n.residence='玉堂殿配殿'","n.rank='宫女'","n.realName='另一个人'","n.status='禁足两旬'",
    "state.npcs[guest]={...n}","state.energy=3","state.turn++","state=normalizeState(JSON.parse(JSON.stringify(state)))"]){
    const {run,json}=visiting();
    run(`let back;const p=held(state.world.residence);results.push(()=>new Promise(resolve=>back=resolve));
      const job=visit('summon');${mutation};const before=JSON.stringify(after());back(p)`);
    await run('job');
    assert.deepEqual(json("after()"),JSON.parse(run('before')),mutation);
    assert.equal(run('!!Game._pendingEvent'),false);
  }
});

test('太医名册认当前官职与当值情况，不借旧人名、正数仇恨、已故者或关系账造出可信见证',()=>{
  const {run,json}=visiting();
  run(`state.npcs={旧侍卫:{name:'杜青',rank:'太医',known:true},林守拙:{name:'林守拙',rank:'侍卫',known:true},
    秦狰:{name:'秦狰',rank:'正五品贵人',known:true},曾太医:{name:'曾太医',rank:'宫女',known:true},
    吕医官:{name:'吕医官',rank:'医官',known:true,dead:true},孙御医:{rank:'御医',known:true,status:'病休'}};
    state.relationships={回太医:50,杜青:{type:'仇恨',value:68}};
    const witness=()=>hospitalCaseOptions().witness;`);
  assert.deepEqual(json('hospitalPhysicians()'),['旧侍卫']);
  assert.equal(run('witness().wait'),1);
  assert.match(run("UI.sheetVisit('医')"),/旧侍卫/);
  assert.doesNotMatch(run("UI.sheetVisit('医')"),/曾太医|林守拙|回太医|吕医官|孙御医/);
  assert.match(run("UI.sheetVisit('妃')"),/秦狰/);
  run("state.relationships.杜青={type:'好感',value:15}");
  assert.deepEqual(json("[witness().wait,witness().physician]"),[0,'旧侍卫']);
  run("state.npcs.旧侍卫.left=true");
  assert.equal(run('witness().wait'),1);
});

test('漏写事件标志不能夹带别宫妃嫔、已离宫或仍在禁足的人，转述保留',()=>{
  const {run}=visiting();
  run(`state.npcs.掌事={rank:'宫女',name:'掌事'};const wrong=(who,type='say')=>{
    const p=held();p.hasEvent=false;p.scene.parts.push({type,who,text:'还请稍待。'});
    return Game.visitOpeningCastIssue(p,guest);
  }`);
  assert.equal(run("wrong('掌事')"),'');
  assert.equal(run("wrong(peer,'quote')"),'');
  for(const mutate of ["state.npcs.掌事.status='禁足'","state.npcs.掌事.status='离宫'","state.npcs.掌事.dead=true"]){
    assert.match(run(mutate+";wrong('掌事')"),/相见人物/);
  }
  assert.match(run("wrong(peer)"),/相见人物/);
});

function salon(){
  const f=opening();
  f.run(`state.relationships[guest]={type:'好感',value:45};
    const work={name:'疏梅',src:'墨妙斋',crafted:true,workType:'画',count:1,displayed:true,quality:'珍品'};
    state.inventory=[work];n.skills={画:60};
    const word='我看那一枝折得紧，仿佛是风吹的。你画时也有风么？';
    const response=()=>{const p=packet();p.scene.lookSmallTalk=true;
      p.scene.displayComment={who:guest,item:work.name,text:word};return p};
    const light=()=>state.craft={guestScent:{name:'待客香一炉',tone:2,id:'S15'}};
    const displayStatus=()=>[!!sceneCtx?.displayTalk,!!state.xunBook?.displayOffered,!!state.xunBook?.displayPaid,
      relNumOf(guest),bubbles.filter(x=>x[2]===word).length,!!state.craft?.guestScent];
    const react=(patch={})=>{
      const lines=sceneCtx.lines;
      lines.push({who:'me',text:'那日窗外风大，花枝正是这样弯的。',listener:guest},
        {who:'npc',name:guest,text:'难怪看着真切。'});
      const rows=Game.sceneItemReviewRows(sceneCtx);
      const fact={kind:'display',npc:guest,item:work.name,stage:'done',source:'say',effective:true,
        line:'L'+rows.length,basis:'L'+(rows.length-1),...patch};
      settleDialogueRoles(state,{dialogueFacts:[fact]},sceneCtx,rows);
    };
    const result={};const settle=()=>Game.settleLookTalk(result);`);
  return f;
}
test('本人来访时由同次开场拟陈设品评，保留原话，回答后按当月只结一次。回档和重开本旬不重给',async()=>{
  for(const [fast,before,after] of [[false,45,47],[true,45,49],[true,99,100],[false,100,100]]){
    const {run,json}=salon();
    run(`state.time.fastMonth=${fast};state.relationships[guest].value=${before};results.push(response())`);
    await run('Game._xunStartPop()');
    assert.deepEqual(json('errors'),[]);
    assert.match(run('calls[0][0]'),/【住处陈设】.*疏梅.*displayComment/);
    assert.equal(run('calls.length'),1);
    run('Math.random=()=>0.69;Game.incidentGo()');
    assert.deepEqual(json('displayStatus()'),[true,true,false,before,1,false]);
    assert.equal(run('Game.sceneItemReviewRows(sceneCtx).at(-1).text'),run('word'));
    run(`settle();react({basis:'L1'});react({item:'春山'});react({source:'act'});settle()`);
    assert.equal(run('relNumOf(guest)'),before);
    run('react();settle();settle()');
    assert.deepEqual(json('displayStatus()'),[true,true,true,after,1,false]);
    assert.equal(run('result.changes?.length||0'),before===after?0:1);
    if(before!==after)assert.ok(run('result.changes[0]').endsWith('+'+(after-before)));
    run('state=normalizeState(JSON.parse(JSON.stringify(state)));delete sceneCtx.lookPaid;settle()');
    assert.equal(run('relNumOf(guest)'),after);
  }
});

test('无作品、技艺不足、已有正事、错人错物、同名替换、未命中和退场不追加品评或结算',async()=>{
  for(const [start,after,asked=true] of [
    ['state.inventory=[]','',false],['n.skills.画=29','',false],['p.scene.npcActivity={who:peer}',''],
    ['p.scene.displayComment.who=peer',''],['p.scene.displayComment.item="梅"',''],['p.scene.lookSmallTalk=false',''],
    ['p.scene.displayComment.text=p.scene.parts[0].text',''],['p.scene.displayComment.rumor=true',''],
    ['','state.inventory=[{...work}]'],['','delete work.displayed'],['','Math.random=()=>0.7']
  ]){
    const {run,json}=salon(),why=start+' '+after;
    await run(`const p=response();${start};results.push(p);Game._xunStartPop()`);
    assert.deepEqual(json('errors'),[],why);
    assert.equal(run('calls[0][0].includes("【住处陈设】")'),asked,why);
    run(`Math.random=()=>0;${after};Game.incidentGo();react();settle()`);
    assert.deepEqual(json('displayStatus()'),[false,false,false,45,0,false],why);
  }
  const {run,json}=salon();
  await run('results.push(response());Game._xunStartPop()');
  run('Math.random=()=>0;Game.incidentGo();react();n.dead=true;settle()');
  assert.deepEqual(json('displayStatus()'),[true,true,false,45,1,false]);
});

test('登门与帝至核销同一炉待客香。取消、地点不符、其他来客及强塞陈设字段不消费',async()=>{
  for(const invalid of ['', 'p.scene.where="别院"', 'p.scene.who=peer;p.scene.parts[0].who=peer']){
    const {run,json}=salon();
    await run(`light();const p=response();${invalid};results.push(p);Game._xunStartPop()`);
    assert.match(run('calls[0][0]'),/【待客香】/);
    assert.doesNotMatch(run('calls[0][0]'),/【住处陈设】/);
    assert.equal(run('!!state.craft.guestScent'),true);
    if(!invalid)run('Game.incidentGo()');
    assert.deepEqual(json('displayStatus()'),[false,false,false,45,0,!!invalid]);
  }
  const {run}=imperial();
  run(`state.craft={guestScent:{name:'兰香',id:'1',tone:0}};
    const real=state.world.emperor.name;const offered=craftGuestScent(real);`);
  assert.equal(run('offered?.guest'),run('ruler'));
  assert.equal(run("consumeCraftGuestScent(offered,'皇帝')"),true);
  assert.equal(run("consumeCraftGuestScent(offered,real)"),false);
});

test('开场原话进入真实对白复核，玩家和当事人接话后才可获得本旬陈设回执',async()=>{
  const {run,json}=salon();
  await run('results.push(response());Game._xunStartPop()');
  run(`Math.random=()=>0;Game.incidentGo();
    sceneCtx.lines.push({who:'me',listener:guest,text:'我在花树底下画的，那天风很大。'},
      {who:'npc',name:guest,text:'这就难怪了，瞧那满纸的风。'});
    const ctx=sceneCtx,rows=Game.sceneItemReviewRows(ctx),items=Game.sceneItemCandidates(ctx,rows);
    const primary={dialogueCheck:'action',statePatch:{}},orders=dialogueTaskEntries(state,ctx);
    results.push({dialogueFacts:[{kind:'display',stage:'done',effective:true,item:work.name,
      basis:'L'+(rows.length-1),line:'L'+rows.length}],taskUpdates:[],dialogueGifts:[],itemTransfers:[]});`);
  await run('Game.reviewDialogue(primary,ctx,rows,orders,items,false)');
  assert.equal(run('calls[1][1].expect'),'dialogueReview');
  assert.ok(run('JSON.stringify(calls[1][1].messages).includes(word)'));
  run("Game.dialogueTaskResult(primary,orders,'',ctx,{review:rows});settle()");
  assert.deepEqual(json('displayStatus()'),[true,true,true,47,1,false]);
});
