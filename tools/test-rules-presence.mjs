import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function meeting(){
  const f=fixture();
  f.run(`cleanStart();
    state.npcs={陆嫔:{name:'陆嫔',rank:'从四品嫔',realName:'陆宁'},章美人:{name:'章美人',rank:'正六品美人',realName:'章绫'},
      陆贵人:{name:'陆贵人',rank:'正五品贵人',realName:'陆宁'},章美人之侍女:{rank:'宫女',servant:{role:'maid'}},
      皇后魏氏:{rank:'正一品皇后',realName:'魏如意'},李大夫:{rank:'太医'},乌总领:{rank:'侍卫总领'},皇帝:{rank:'皇帝'}};
    state.relationships={皇帝:{type:'宠爱',value:18},陆嫔:{type:'好感',value:1},章美人:{type:'好感',value:2}};
    sceneWhoHint=null;sceneCtx={who:'陆嫔',cast:['陆嫔','章美人'],meta:{},lines:[],ledger:[],round:1};
    Game.bubble=()=>{};Game.setChatBg=()=>{};Game.quoteBubble=()=>{};`);
  return f;
}

test('存档索引不随晋降变化，重复本名和任意前缀不能指认在场人，称号只认唯一现任',()=>{
  const {run}=meeting();
  assert.equal(run("canonicalSceneWho('陆宁')"),'');
  assert.equal(run("factionNpcKey(state,'陆宁')"),'');
  assert.equal(run("sameNpcName('陆嫔','陆')"),false);
  assert.equal(run("sameNpcName('章美人','章美人之侍女')"),false);
  assert.equal(run("sameNpcName('皇后','皇后魏氏')"),true);
  assert.equal(run("canonicalSceneWho('陛下')"),'皇帝');
  run("state.npcs.陆嫔.rank='正二品贵妃';state.npcs.陆嫔.rankEpithet='淳'");
  assert.equal(run("dispName('陆嫔')"),'淳贵妃');
  assert.equal(run("canonicalSceneWho('淳贵妃')"),'陆嫔');
  assert.equal(run("canonicalSceneWho('陆嫔')"),'陆嫔');
  assert.equal(run("sceneAddress('淳贵妃').iCall"),'淳贵妃娘娘');
  assert.equal(run("sceneAddress('章美人之侍女').对方自称"),'奴婢');
});

test('同一说话人面对玩家、上位、帝和宫人按听者分开，私下亲称须有真实交情',()=>{
  const {run,json}=meeting();
  run(`state.protagonist={name:'欧阳岚',rank:'正五品贵人'};
    sceneCtx.cast.push('李大夫','皇帝');
    const matrix=sceneCastAddress(state,'章美人',sceneCtx.cast);
    const z=matrix.find(r=>r.who==='章美人').to;
    const l=matrix.find(r=>r.who==='陆嫔').to;`);
  assert.deepEqual(json('z.player'),['嫔妾','欧阳贵人']);
  assert.deepEqual(json('z.陆嫔'),['嫔妾','陆嫔娘娘']);
  assert.deepEqual(json('l.章美人'),['本宫','章美人']);
  assert.deepEqual(json('l.皇帝'),['臣妾','陛下']);
  assert.deepEqual(json("matrix.find(x=>x.who==='李大夫').to.player"),['臣','小主']);
  assert.equal(run("miaoyanAddress('乌总领').我自称"),'我');
  assert.equal(run("sceneAddress('乌总领').对方自称"),'卑职');
  assert.equal(run("sceneAddress('皇后').mySelf"),'嫔妾');
  run("state.relationships.陆嫔.value=99;state.npcMeets.陆嫔=1");
  assert.equal(run("sceneAddress('陆嫔').亲称"),undefined);
  run("state.npcMeets.陆嫔=8");
  assert.match(run("sceneAddress('陆嫔').亲称"),/私下/);
  assert.match(run("buildSceneSystem('陆嫔')"),/castAddress.*章美人/s);
});

test('私交初见不泄玩家本名，不让王爷套用宫人称呼。宿卫沿用卑职',()=>{
  const {run,json}=meeting();
  run(`function first(id){
    const p={...Romance.cast[id],name:'谢川',memories:[]};
    return JSON.parse(RomanceModel.openingMessages({s:state,p,id,first:true,near:[],place:'garden',turn:1})[1].content)
  }`);
  const prince=json("first('fr-yun')"),guard=json("first('fr-luo')");
  assert.equal(prince.player.name,undefined);
  assert.equal(prince.player.speakerSelf,'本王');
  assert.doesNotMatch(prince.player.address,/小主|江/);
  assert.equal(guard.player.speakerSelf,'卑职');
  assert.equal(guard.player.address,'小主');
  assert.doesNotMatch(guard.scene.playerReason,/行礼|见礼/);
});

test('说话、听见、援引与转述分开，第三人原话和结构化台词不被改写',()=>{
  const {run,json}=meeting();
  run(`const sc={who:'陆嫔',parts:[
    {who:'陆嫔',to:'章美人',type:'say',text:'我倒记得你说「本宫的花」。'},
    {who:'陆嫔',to:'player',type:'say',text:'你见过她说的花吗？'},
    {who:'李大夫',type:'quote',text:'帝说先帝在此种花。'},
    {type:'narr',text:'谁会知道你几时才把花带回去？'}]};
    Game.sayParts(Game.sceneParts(sc));`);
  const rows=json("Game.sceneItemReviewRows(sceneCtx)");
  assert.equal(rows.length,3);
  assert.equal(rows[0].text,'我倒记得你说「本宫的花」。');
  assert.equal(rows[0].to,'章美人');
  assert.equal(rows[1].type,'say');
  assert.equal(rows[2].type,'narr');
  assert.equal(run("sceneCtx.lines[2].text"),'帝说先帝在此种花。');
  assert.deepEqual(json("sceneLinesForListener(sceneCtx.lines,'章美人').map(x=>x.text)"),[rows[0].text]);
  assert.equal(run("castSetOf({scene:{state:'resolve',who:'李大夫',parts:[{who:'李大夫',type:'say',text:'臣在。'}]}}).has('李大夫')"),false);
});

test('离场必须引用实际旁白，再进场须有本人开口，转述、点名和旧回应不构成新听者',()=>{
  const {run,json}=meeting();
  run(`const gone={who:'章美人',quote:'她作别，出了角门。'};
    const sc={departures:[gone],parts:[{type:'narr',text:gone.quote}]};
    Game.sceneDepart({departures:[{...gone,quote:'改了的话'}]},sc.parts);
    Game.sceneDepart(sc,[...sc.parts,{type:'say',who:'章美人',text:'我还在。'}])`);
  assert.equal(run("sceneCtx.cast.includes('章美人')"),true);
  run(`Game.sceneDepart(sc,sc.parts);
    Game.recordLine('me','烦请将此物带走。');
    const parts=[{type:'say',who:'章美人',text:'交给我。'}];
    Game.dialogueAudience(sceneCtx,{listeners:['章美人']},parts)`);
  assert.deepEqual(json("sceneCtx.cast"),['陆嫔']);
  assert.deepEqual(json("sceneCtx.lines.at(-1).listeners"),[]);
  assert.match(run("guardScenePresence({scene:{parts}},sceneCtx)"),/退场/);
  assert.match(run("guardScenePresence({scene:{parts,entered:'章美人',entryQuote:'无凭据'}},sceneCtx)"),/退场/);
  run(`const returning={narrative:'章美人挑帘进来。',scene:{entered:'章美人',entryQuote:'章美人挑帘进来。',parts}}`);
  assert.equal(run("guardScenePresence(returning,sceneCtx)"),'');
  run("Game.sceneAttendance(returning,parts)");
  assert.deepEqual(json("sceneCtx.cast"),['陆嫔','章美人']);
  assert.deepEqual(json("sceneLinesForListener(sceneCtx.lines,'章美人')"),[]);
});

test('移动凭本轮已显示的原文，委托他人前往不搬动玩家，越日无效',()=>{
  const {run}=meeting();
  run(`Game.sceneMeta({where:'檐下',when:'午后'},null,true);
    const q='雨脚渐密，一行人已在东暖阁内。';
    const move={actor:'player',where:'东暖阁',quote:q};
    function go(extra={},when=''){Game.sceneMeta({where:'东暖阁',when,move:{...move,...extra}},[{type:'narr',text:q}])}
    go({actor:'李大夫'});go({quote:'转述'});go({},'次日清晨')`);
  assert.equal(run('sceneCtx.meta.where'),'檐下');
  run('go()');
  assert.equal(run('sceneCtx.meta.where'),'东暖阁');
});

test('相同台词改换听者，签收与委办只凭实际对玩家的回应；反复复核不重扣',()=>{
  for(const to of ['章美人','player']){
    const {run,json}=meeting();
    run(`state.pending=[];state.protagonist.silver=30;state.npcs.陆嫔.silver=5;
      state.relationships.陆嫔.value=60;state.npcs.陆嫔.known=true;
      syncActionState=()=>{};UI.updateStatusbar=UI.flashDeltas=()=>{};
      sceneCtx.lines=[{who:'me',text:'请收下这份心意，回头把我的信带给她。',listener:'陆嫔'},
        {who:'npc',name:'陆嫔',text:'好，我收下了，信也一并带去。',evidence:[{type:'say',to:'${to}',text:'好，我收下了，信也一并带去。'}]}];
      const rows=Game.sceneItemReviewRows(sceneCtx),reply=JSON.stringify({
        payments:[{status:'paid',target:'recipient',basis:'L1',line:'L2',amount:2.75,gift:true}],
        taskUpdates:[{op:'accept',decision:'accepted',effective:true,nonSilver:true,scope:'ordinary',
          basis:'L1',line:'L2',part:2,topic:'递信',wait:1}]});
      const review=()=>{const p=parseDialogueReview(reply,['payments','taskUpdates'],rows);
        reviewedDialoguePayloads.add(p);Game.dialogueTaskResult(p,dialogueTaskEntries(state,sceneCtx),'',sceneCtx,{review:rows})};
      review();review();`);
    assert.deepEqual(json('[state.protagonist.silver,state.npcs.陆嫔.silver,state.pending.length]'),
      to==='player'?[27.25,7.75,1]:[30,5,0]);
    assert.equal(run("castSetOf({scene:{state:'resolve',who:'陆嫔'}}).has('陆嫔')"),to==='player');
  }
});

test('交接动作保留对象，第三人的答复不能充当赠受凭据，双向交棒按两位经手人核对',()=>{
  const {run,json}=meeting();
  run(`const parts=Game.sceneParts({who:'陆嫔',parts:[
    {type:'act',who:'陆嫔',to:'章美人',text:'将封好的信递过去。'},
    {type:'act',who:'章美人',to:'陆嫔',text:'接在手里。'}]});
    Game.sayParts(parts);
    const rows=Game.sceneItemReviewRows(sceneCtx)`);
  assert.deepEqual(json('rows.map(x=>x.to)'),['章美人','陆嫔']);
  assert.equal(run("giftWitness(rows,'L1','陆嫔')"),null);
  assert.equal(run("dialogueDecisionWitness(rows[0],{kind:'handoff',nextCarrier:'章美人'})"),true);
  assert.equal(run("dialogueDecisionWitness(rows[0],{kind:'handoff',nextCarrier:'李大夫'})"),false);
  assert.equal(run("dialogueWitnessFor(rows[1],'陆嫔')"),true);
});

test('旧档同名不同单不混销，缺失计数不复用编号，终态单号只关闭原承办人',()=>{
  const {run,json}=meeting();
  run(`const order=(n,npc)=>({id:'dialogue-task-0-'+n,t:'捎一封信',createdTurn:0,work:{due:3},
      dialogueTask:{scope:'ordinary',npc,actor:'npc',stage:'working'}});
    state.dialogueTaskClosed=[{id:'dialogue-task-0-4',npc:'陆嫔',turn:0,stage:'withdrawn'},
      {id:'dialogue-task-0-2',npc:'陆嫔',turn:0,stage:'done'}];
    state.pending=[order(1,'陆嫔'),order(2,'章美人'),order(4,'陆嫔')];
    delete state.dialogueTaskSeq;
    state.dialogueReceipts=[{npc:'陆嫔',kind:'silver',text:'留存的原款',turn:0,transferId:'handover-0-3',paymentScene:5}];
    state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  assert.deepEqual(json('state.pending.filter(x=>x.dialogueTask).map(x=>x.id)'),['dialogue-task-0-1','dialogue-task-0-2']);
  assert.equal(run("pendingExact('捎一封信')"),null);
  assert.equal(run("pendingExact({id:'dialogue-task-0-2'}).dialogueTask.npc"),'章美人');
  assert.equal(run('dialogueReceiptId(state)'),'handover-0-6');
  run("state.dialogueTaskSeq=Number.MAX_SAFE_INTEGER");
  assert.equal(run('nextDialogueSequence(state)'),6);
});

test('同一结果照抄进另一张单、与成败相反或向旁人复命都不销单',()=>{
  const {run}=meeting();
  run(`const order={id:'dialogue-task-0-1',t:'捎一封信',work:{due:0},dialogueTask:{npc:'陆嫔',actor:'npc',scope:'ordinary'}};
    const reply={...dialogueWorkOrder(order),line:'L1',status:'done',goalReached:true,success:true};
    const prove=(to,patch={})=>verifiedDialogueOutcome(order,{...reply,...patch},'',
      [{type:'say',text:'信已经送到。',who:'陆嫔',to}]);`);
  assert.equal(run("prove('章美人')"),null);
  assert.equal(run("prove('player',{success:false})"),null);
  assert.equal(run("prove('player',{id:'dialogue-task-0-2'})"),null);
  assert.equal(run("prove('player').completionEvidence"),'信已经送到。');
});

test('先由宫人引见，访客本人到场后才累计一次会面，转述、失约与宴席均不冒认',()=>{
  const {run}=meeting();
  run(`state.npcMeets={};const npc='陆嫔',servant='章美人之侍女';
    const escort={type:'say',who:servant,text:'请稍坐。'};
    const speaker={type:'say',who:npc,text:'让你久等了。'};
    const present=(parts,other={})=>Game.sceneAttendance({scene:{who:servant,parts},...other},parts);
    sceneCtx={who:servant,visitId:npc,lines:[],cast:[]};
    present([escort,{...speaker,type:'quote'}]);present([{...speaker,unverified:true}]);
    present([speaker],{_exitBlocked:true});`);
  assert.equal(run('Object.keys(state.npcMeets).length'),0);
  run('present([speaker]);present([speaker]);sceneCtx.who=npc;present([speaker])');
  assert.equal(run('state.npcMeets[npc]'),1);
  for(const opt of ['envoy:{from:npc}','banquet:{}','heirFamily:{}','departed:[npc]']){
    run('sceneCtx={who:npc,lines:[],cast:[],'+opt+'};present([speaker])');
    assert.equal(run('state.npcMeets[npc]'),1,opt);
  }
});

test('初识由有出处的开场意图核对，请托和引见分开，问候中的遣词不决定是否重写',()=>{
  const {run}=meeting();
  run(`state.npcMeets={};state.npcs.陆嫔.known=false;
    const greeting='劳烦你坐一坐，隔着帘子会不会有些冷？';
    const first=(kind,quote=greeting,type='say',who='陆嫔',visitKind='visit')=>Game.visitOpeningClaimIssue({
      hasEvent:true,scene:{state:'ongoing',who:'陆嫔',parts:[{type,who:'陆嫔',text:greeting}],
        openingClaim:{kind,who,quote}}},'陆嫔',{visitKind});`);
  assert.match(run("relOpeningNote('陆嫔')"),/尚无当面记录.*自然见礼/);
  assert.equal(run("first('greeting')"),'');
  assert.match(run("first('personalRequest')"),/初识/);
  assert.match(run("first('priorMeeting')"),/初见/);
  assert.match(run("first('summons')"),/来意/);
  assert.equal(run("first('summons',greeting,'say','陆嫔','summon')"),'');
  assert.equal(run("first('personalRequest',greeting,'quote')"),'');
  assert.equal(run("first('personalRequest','另一句')"),'');
  assert.equal(run("first('personalRequest',greeting,'say','章美人')"),'');
  run("state.npcMeets.陆嫔=7;state.relationships.陆嫔.value=61");
  assert.equal(run("first('personalRequest')"),'');
  assert.equal(run("first('priorMeeting')"),'');
});

test('御花园已约定的人必须本人到场说话，转述、来使或已经收场都不能耗去约定',()=>{
  const {run}=meeting();
  run(`const line={type:'say',who:'陆嫔',text:'你也在此？'};
    const missed=(patch={},mode='ongoing')=>Game._gardenMeetMissed({hasEvent:true,scene:{
      state:mode,who:'陆嫔',parts:[{...line,...patch}]}},'陆嫔');`);
  assert.equal(run('missed()'),false);
  for(const arg of ["{who:'章美人'}","{type:'quote'}","{unverified:true}","{type:'narr'}","{},'resolve'"])
    assert.equal(run('missed('+arg+')'),true,arg);
});

test('册命品级、封号和现位号各有一栏，旧档残留的同名位号不覆盖实际品级',()=>{
  const {run,json}=meeting();
  run(`state.courtTable=defaultCourtTable();
    state.courtTable.从四品.names=['容华'];state.courtTable.正五品.names=['美仪'];
    Object.assign(state.npcs.陆嫔,{known:true,rank:'从四品贵人',rankEpithet:'安'});
    state.npcs.陆贵人.known=false;
    state.protagonist.rank='正五品嫔';`);
  assert.deepEqual(json("sceneConsortIdentities(state,new Set(['陆嫔'])).map(x=>[x.id,x.现称,x.封号,x.品级,x.位份])"),
    [['陆嫔','安容华','安','从四品','容华']]);
  assert.equal(run("sceneAddress('陆嫔').iCall"),'安容华娘娘');
  assert.equal(run("sceneAddress('陆嫔').callMe"),'江美仪');
  assert.equal(run("sceneAddress('章美人之侍女').callMe"),'小主');
});

test('同名不会串联暗流冷却、人证回避、口味和头像。升降后的唯一现称可回查原人',()=>{
  const {run,json}=meeting();
  run(`state.schemes=[{who:'陆嫔',firedTurn:8,response:{source:{origin:'章绫'}}}];
    const last=id=>schemeActorLastScene(state,id);
    const involved=id=>caseParticipant(state,state.schemes[0],id);
    state.npcs.陆嫔.avatar=AV(7);state.npcs.陆贵人.avatar=AV(5);
    state.avatarMap={陆宁:AV(7)};state.npcTastes={};`);
  assert.deepEqual(json("['陆嫔','陆贵人','陆宁','章美人'].map(involved)"),[true,false,false,true]);
  assert.equal(run("last('陆贵人')"),-Infinity);
  assert.equal(run("last('章美人')"),8);
  assert.equal(run("avatarOf('陆宁')"),'');
  assert.equal(run("npcTasteOf(state,'陆宁')"),null);
  assert.deepEqual(json('Object.keys(state.npcTastes)'),[]);
  run(`state.npcs.陆嫔.rank='正二品贵妃';state.npcs.陆嫔.rankEpithet='淳';syncNpcAvatar(state,'陆嫔')`);
  assert.equal(run("last('淳贵妃')"),8);
  assert.equal(run("npcTasteOf(state,'淳贵妃')===npcTasteOf(state,'陆嫔')"),true);
  assert.equal(run("avatarOf('淳贵妃')===avatarOf('陆嫔')&&!!avatarOf('陆嫔')"),true);
});

test('案主已离宫，即使现称被别人沿用，也按原号止案并准确记明离宫',()=>{
  const {run,json}=meeting();
  run(`state.npcs.陆嫔.left=true;state.npcs.陆贵人.name='陆嫔';
    const sc={id:'A',who:'陆嫔'},live={id:'B',who:'陆贵人'};
    state.plots=[{id:'A',stage:'进行中'},{id:'B',stage:'进行中'}];`);
  assert.equal(run('cancelExitedSchemeActor(sc)'),true);
  assert.equal(run('cancelExitedSchemeActor(live)'),false);
  assert.deepEqual(json("state.plots.map(p=>p.stage)"),['已作废','进行中']);
  assert.match(run('state.plots[0].note'),/已离宫/);
  assert.doesNotMatch(run('state.plots[0].note'),/已故/);
});

test('分段、同人合泡、上屏实录与收尾都保留传闻边界，可信句不殃及相邻句',()=>{
  const {run,json}=meeting();
  run(`const parts=[
    {type:'act',who:'陆嫔',text:'搁下扇子。'},
    {type:'say',who:'陆嫔',text:'我替她传个话。',to:'player',rumor:true},
    {type:'say',who:'陆嫔',text:'我想喝茶。',to:'player'},
    {type:'narr',text:'宫人传言有赏。',rumor:true},
    {type:'narr',text:'旧闻待核。',verified:false},
    {type:'act',who:'陆嫔',text:'已将赏银收讫。',rumor:true},
    {type:'say',who:'陆嫔',text:'人都走了。',to:['player']},
    {type:'narr',text:'你端起了茶。'}];
    const parsed=Game.sceneParts({who:'陆嫔',parts});
    Game.sayParts(parsed);`);
  assert.equal(run("sceneCtx.lines.filter(r=>r.rumor).length"),3);
  assert.equal(run("sceneCtx.lines.filter(r=>r.unverified).length"),5);
  assert.deepEqual(json('Game.sceneItemReviewRows(sceneCtx).map(x=>x.text)'),['搁下扇子。','我想喝茶。','你端起了茶。']);
  assert.equal(run("plotWitnesses({scene:{parts}}).some(r=>r.text==='已将赏银收讫。')"),false);
  assert.equal(run("schemeSettlementRows(sceneCtx.lines).some(r=>r.unverified)"),false);
  run(`Game.saySceneLine({who:'陆嫔',line:'「我也去。」',rumor:true});
    Game.sayParts([{type:'narr',text:'待办已经妥了。'}],'陆嫔',true)`);
  assert.equal(run("Game.sceneItemReviewRows(sceneCtx).length"),3);
});

test('场景调度需要完整实见，传闻、条件片段和委托他人不能当实际进出或换地',()=>{
  const {run}=meeting();
  run(`const line="章美人来了。",who='章美人';
    const sc={entered:who,entryQuote:line,parts:[{type:'say',text:'叨扰了。',who}]};
    const parts=[{type:'narr',text:line,rumor:true}];
    const move={actor:'player',where:'梅林外廊',quote:'你随她走到梅林外廊。'};
    const arrival={type:'narr',text:move.quote};
    Game.sceneMeta({where:'水榭'},[],true);`);
  assert.equal(run('sceneEntered({scene:sc,narrative:line},who)'),true);
  assert.equal(run('sceneEntered({scene:sc,narrative:"别以为"+line},who)'),false);
  assert.equal(run('sceneEntered({scene:{...sc,parts:[...parts,...sc.parts]}},who)'),false);
  assert.equal(run('sceneEntered({scene:{...sc,parts:[{...sc.parts[0],rumor:true}]},narrative:line},who)'),false);
  assert.equal(run('sceneDepartures({departures:[{who,quote:line}]},parts).size'),0);
  for(const code of ['Game.sceneMeta({where:move.where},[arrival])','Game.sceneMeta({where:move.where,move},[{...arrival,rumor:true}])',
    'Game.sceneMeta({where:move.where,move},[{...arrival,text:"假使"+arrival.text}])',
    'Game.sceneMeta({where:move.where,move:{...move,actor:who}},[arrival])']){
    run(code);assert.equal(run("sceneCtx.meta.where"),'水榭');
  }
  run("Game.sceneMeta({where:move.where,move},[arrival])");
  assert.equal(run('sceneCtx.meta.where'),'梅林外廊');
});

test('同人连贯动作不拆气泡。交给甲的物件和对乙的回话各自入档，私下转述不向未听者泄露',()=>{
  const {run,json}=meeting();
  run(`sceneCtx.cast.push('陆贵人','乌总领');
    const bubbles=[]; Game.bubble=(...args)=>bubbles.push(args);
    sceneCtx.lines.push({who:'me',listener:'章美人',text:'先听你的意见。'});
    const sc={who:'陆嫔',parts:[
      {type:'act',who:'陆嫔',to:'陆贵人',text:'递过一封蓝封信。'},
      {type:'say',who:'陆嫔',to:'章美人',text:'一道去看花。'},
      {type:'say',who:'陆嫔',to:'陆贵人',rumor:true,text:'捎话人说是茶单。'}]};
    Game.sayParts(Game.sceneParts(sc));
    const view=id=>sceneLinesForListener(sceneCtx.lines,id).map(r=>r.text);
    sceneCtx.wantWho='章美人';`);
  assert.equal(run('bubbles.length'),2);
  assert.deepEqual(json("view('陆贵人')"),['（递过一封蓝封信。）','捎话人说是茶单。']);
  assert.deepEqual(json("view('章美人')"),['先听你的意见。','一道去看花。']);
  assert.deepEqual(json("view('乌总领')"),[]);
  assert.doesNotMatch(run('Game.sceneContextBlock()'),/蓝封信|茶单/);
  assert.equal(run('sceneRecordAudience(sceneCtx).length'),0);
  assert.deepEqual(json('Game.sceneItemReviewRows(sceneCtx).map(x=>[x.type,x.to])'),
    [['player',null],['act','陆贵人'],['say','章美人']]);
});
test('有明确动作人时，句首代词也可能指另一人，保持原句和凭据。收件人含混的私话不随当前交谈人传播',()=>{
  const {run,json}=meeting();
  run(`sceneCtx.cast.push('乌总领');
    sceneCtx.lines.push({who:'me',listener:'章美人',text:'今日怎样？'});
    const act='她递来名帖时，乌总领退开半步。';
    Game.sayParts(Game.sceneParts({who:'乌总领',parts:[
      {type:'act',who:'乌总领',to:'陆嫔',text:act},
      {type:'say',who:'乌总领',to:'陆宁',text:'名单放在西边。'}]}));
    sceneCtx.wantWho='章美人';`);
  assert.deepEqual(json('Game.sceneItemReviewRows(sceneCtx).map(x=>x.text)'),['今日怎样？',run('act')]);
  assert.doesNotMatch(run('Game.sceneContextBlock()'),/退开|名单/);
  assert.match(run("sceneLinesForListener(sceneCtx.lines,'乌总领').map(x=>x.text).join('')"),/退开.*名单/);
});

test('使者在场不等于第三人也在场。显式听者、旧单句、退场后续言和次序倒置都不能递交证据',()=>{
  const {run}=meeting();
  run(`const from='章美人',who='章美人之侍女',outsider='陆贵人';
    sceneCtx={who,envoy:{who,from},cast:[who],lines:[]};
    const text='将花签交给我便是。';
    const speech=(who,to='player')=>({type:'say',who,to,text});
    const entered={type:'narr',text:'章美人推门进来。'};
    const arrival=parts=>({scene:{who:from,entered:from,entryQuote:entered.text,parts}});
    const check=(scene)=>guardScenePresence({scene},sceneCtx);`);
  for(const invalid of [
    'check({who:outsider,line:text})','check({who,parts:[speech(outsider)]})','check({who,parts:[speech(who,outsider)]})',
    'check({who,parts:[speech(who,from)]})','guardScenePresence(arrival([speech(from),entered]),sceneCtx)',
    'guardScenePresence(arrival([speech(who,from),entered,speech(from)]),sceneCtx)']){
    assert.match(run(invalid),/本人不在场|场外人/,invalid);
  }
  assert.equal(run('check({who,parts:[speech(who),{type:"quote",who:from,text}]})'),'');
  assert.equal(run('guardScenePresence(arrival([entered,speech(from)]),sceneCtx)'),'');
  assert.equal(run('sceneEntered({rumor:true,...arrival([entered,speech(from)])},from)'),false);
  run(`const bye={type:'narr',text:'她携侍女退了出去。'};
    sceneCtx.cast.push(from);delete sceneCtx.envoy;
    const after=part=>check({who,departures:[{who:from,quote:bye.text}],parts:[bye,part]});`);
  assert.match(run('after(speech(from))'),/退场/);
  assert.match(run('after(speech(who,from))'),/退场/);
  assert.equal(run('after({type:"quote",who:from,text})'),'');
});

test('使者的转述不让主人解锁初见，亲口在入场后说话才登记一次会面',()=>{
  const {run}=meeting();
  run(`const from='章美人',who='章美人之侍女',n=state.npcs[from];
    n.known=false;n.profile={depth:'听说',traits:[],biography:[],impressions:[],recent:[]};delete n.metAt;
    sceneCtx={who,visitId:from,envoy:{who,from},cast:[who],lines:[]};
    const prior=state.npcMeets[from]||0;
    const relay={scene:{who,parts:[{type:'quote',who:from,text:'你喜欢何种香？'}]}};
    Game.sceneAttendance(relay,relay.scene.parts);
    const words='章美人挑帘入内。';
    const came={scene:{who:from,entered:from,entryQuote:words,parts:[{type:'narr',text:words},{type:'say',who:from,text:'叨扰。',to:'player'}]}};
    const visit=()=>{Game.sceneAttendance(came,came.scene.parts);Game.followSceneSpeaker(came,came.scene.parts)};`);
  assert.equal(run('n.known'),false);
  assert.equal(run('state.npcMeets[from]||0'),run('prior'));
  run('visit();visit()');
  assert.equal(run('sceneCtx.who'),run('from'));
  assert.equal(run('!!n.known&&!!n.metAt&&!sceneCtx.envoy'),true);
  assert.equal(run('state.npcMeets[from]-prior'),1);
});
