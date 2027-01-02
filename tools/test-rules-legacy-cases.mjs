import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function legacy(){
  const f=fixture();
  f.run(`cleanStart();state.turn=32;state.time={era:'庆历',year:3,month:2,xun:'上旬'};
    const [a,b,c]=palaceConsortIds(state),now=xunSerial(state.time);
    const old=(id,who)=>({id,who,mainLine:true,mlStage:2,fireAt:now-1,clueAt:now-2,
      stage:'发难',firedTurn:state.turn-1,method:'frame',methodName:'过期关目',clues:['旧章旧事']});
    const mirror=(id,other={})=>({id,schemeId:id,line:'敌对',title:'旧章镜像'+id,stage:'进行中',latest:now,...other});
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const assets=()=>[state.energy,state.protagonist.points,state.protagonist.silver,
      state.protagonist.attributes.忌惮,state.mainLine.openingBuff,!!state.butterflyEnd];
    state.mainLine={id:'fan',stage:2,openingBuff:'既领',debt:2,fireScheme:'old',fireOpen:true};
    state.system.activeQuest='翻手为云·下一关';
    state.schemeMeta={lastResponseTurn:32,lastSpawn:now};
    state.schemes=[old('old',a),{...old('waiting',b),firedTurn:null,fireAt:now+1,stage:'布子'}];
    state.plots=[mirror('old'),mirror('waiting',{id:'second'}),mirror(DESTINY_PLOT_ID,{schemeId:null,line:'主线'})];
    state.plotMeta={graceTurn:42,plotNoticeV1:true,seenMain:[],ackedMain:[]};
    UI.flashDeltas=toast=()=>{};
    const before=assets()`);
  return f;
}

test('已撤旧考在读档时归档，不再过旬自动判负、挡住当期暗流或触发仇怨，不重发长赐',()=>{
  const {run,json}=legacy();
  run('reload();reload();const after=schemeTick();reload();state.turn++;const next=schemeTick()');
  assert.deepEqual(json('[after,next,state.schemes]'),[[],[],[]]);
  assert.deepEqual(json('state.archivedDestinyCases.map(sc=>sc.id)'),['old','waiting']);
  assert.deepEqual(json('state.plots.map(p=>[p.stage,p.latest])'),Array(3).fill(['已归档',null]));
  assert.equal(run('state.mainLine.debt'),2);
  assert.deepEqual(json('assets()'),json('before'));
  assert.equal(run("applyOpeningBuff('fan')"),'');
  assert.equal(run('adjudicateSchemes(now+4).fire.length'),0);
  assert.equal(run('factionHostileEvidence({leader:a,members:[b]}).near'),0);
  assert.equal(run('plotUrgency().due.length'),0);
  assert.doesNotMatch(run('JSON.stringify(compactState(state,"",null,a))'),/过期关目|旧章镜像|旧章旧事/);
  assert.doesNotMatch(run("UI.sheetPlotDetail('old')"),/去办|截止|进行中/);
  assert.match(run("UI.sheetPlotDetail('old')"),/已归档/);
});
test('历史结果、宫权份例案、真实应对和普通主线各走原路，不用心愿或标题猜旧章',()=>{
  const {run,json}=legacy();
  run(`state.schemes.push({...old('done',a),done:true,stage:'已了',result:'lose',loss:'已罚俸'},
      {...old('office',b),supply:{opened:true}},
      {...old('real',c),response:{kind:'allotment',purpose:'silver',checked:[1]}});
    state.plots.push(mirror('done',{stage:'已兑现',paid:true}),mirror('office'),
      {id:'present',stage:'进行中',line:'主线',title:'翻手为云·旧章抄本',latest:now+3});
    reload();reload()`);
  assert.deepEqual(json("state.schemes.map(x=>x.id)"),['done','office','real']);
  assert.equal(run("state.schemes[0].loss"),'已罚俸');
  assert.ok(run("state.plots.find(x=>x.id==='done').paid"));
  assert.equal(run("pendingResponse()?.id"),'real');
  assert.deepEqual(json("officeSupplyCases().map(x=>x.id)"),['office']);
  assert.deepEqual(json("activePlots().map(x=>x.id)"),['office','present']);
  assert.deepEqual(json("assets()"),json("before"));
});
test('归档后的编号不可再派给新暗流，发生在同旬也不吞原案',()=>{
  const {run}=legacy();
  run(`const id='sc-'+now+'-0';state.schemes=[old(id,a)];state.plots=[mirror(id)];
    reload();const fresh=spawnScheme(state,b,SCHEME_METHOD_BY_ID.accounts);`);
  assert.equal(run('fresh.id===id'),false);
  assert.equal(run("state.plots.find(p=>p.id===fresh.id).stage"),'进行中');
  assert.equal(run("state.plots.find(p=>p.id===id).stage"),'已归档');
  run('reload()');
  assert.equal(run('state.schemes.length===1&&state.schemes[0].id===fresh.id'),true);
});

test('旧关目总单、各关、改道和最终章统一保留，不再排期、弹窗、刷入提示或派发',()=>{
  const {run,json}=legacy();
  run(`const ids=['p-destiny','p-destiny-1','p-destiny-12','p-destiny-switch','p-destiny-final'];
    const retired=ids.map((id,i)=>mirror(id,{schemeId:null,line:'主线',goal:'下关要取「银杏绣样」',
      dueText:'明日',next:'过关再领赏',...(i===4?{paid:true,paidXun:now-1,stage:'已兑现'}:{})}));
    state.plots=[...retired,mirror('p-destiny-letter',{schemeId:null,line:'主线',title:'花信',goal:'交还旧信'})];
    state.inventory.push({name:'银杏绣样',bag:'story',count:1},{name:'旧章回签',bag:'story',plotId:'p-destiny-final',count:1});
    delete state.plotItemLinksV1;
    const effects=autoSettleDuePlots({due:retired});
    const refused=mergePlots([],ids.map(id=>({id,title:'行文'+id,line:'目标'})),now);
    const scheduled=plotSchedule(state,retired);
    const queued=ids.map(id=>queueQuest({id,kind:'new'}));`);
  assert.deepEqual(json('[effects,refused,activePlots().map(p=>p.id),scheduled.due,scheduled.overdue,queued]'),
    [[],[],['p-destiny-letter'],[],[],Array(5).fill(false)]);
  assert.ok(run('retired.every(p=>!UI.plotRow(p)&&!activeScenePlot(state,p.id)&&!describePlot(p))'));
  run('reload();reload()');
  assert.deepEqual(json('state.plots.slice(0,5).map(p=>[p.stage,p.latest,p.dueText])'),
    [...Array(4).fill(['已归档',null,'']),['已兑现',null,'']]);
  assert.deepEqual(json('state.plots.filter(p=>p.paid).map(p=>[p.id,p.paidXun])'),[['p-destiny-final',run('now-1')]]);
  assert.deepEqual(json("state.inventory.filter(it=>['银杏绣样','旧章回签'].includes(it.name)).map(it=>[it.name,it.count,it.plotId||''])"),
    [['银杏绣样',1,''],['旧章回签',1,'p-destiny-final']]);
  assert.equal(run("currentScrollNotice({id:'p-destiny-letter'})"),true);
  assert.deepEqual(json("compactState(state,'',null,a).plots.map(p=>[p.id,p.line])"),[['p-destiny-letter','目标']]);
  assert.equal(run("activePlots()[0].line"),'主线');
  assert.match(run("describePlot(activePlots()[0])"),/花信.*目标/);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'',null,a))+sceneConflictContinuity(state,a)"),/旧章镜像|过关再领赏|旧章回签/);
  assert.match(run("UI.sheetPlotDetail('p-destiny-final')"),/已了结/);
  assert.doesNotMatch(run("UI.sheetPlotDetail('p-destiny-final')"),/下一步|绘卷|截止|过关再领赏/);
  assert.deepEqual(json('assets()'),json('before'));
});

function noticeFixture(){
  const f=legacy();
  f.run(`reload();state.plots=[];state.pending=[];state.schemes=[];
    state.time.xun='下旬';state.time.fastMonth=true;
    const end=xunSerial(state.time);
    const card=(id,left=0,extra={})=>({id,stage:'进行中',title:'花册'+id,line:'主线',
      latest:end-1+left,goal:'核对花名册'+id,...extra});
    const tips=[];toast=t=>tips.push(t);
    Game._questQueue=[];Game._questOpen=false;Game._questNotice=null;
    initPalaceNotices(state);`);
  return f;
}
test('已快进月份的上旬仍在本次窗口，下个窗口才提示，已撤或已过宽限的另走原流程',()=>{
  const {run,json}=noticeFixture();
  run(`const due=card('甲'),later=card('乙',1);
    state.plots=[due,later,card('丙',-1,{rumor:true}),card('丁',-1,{schemeId:'藏'}),
      card('戊',-1,{factionId:'未露'}),card('己',-1,{paid:true}),card('庚',-1,{stage:'已作废'}),
      card('辛',-1-STALE_PLOT_XUN),card('p-destiny-4',-1)];
    phase='CHAT';xunMainQuestCheck();`);
  assert.deepEqual(json('[tips,Game._questQueue.map(q=>q.id),plotSchedule(state,[due,later]).due.map(p=>p.id)]'),
    [[],['甲','乙'],['甲','乙']]);
  assert.match(run("UI.sheetPlotDetail('甲')"),/本旬截止/);
  run('state.time.fastMonth=false;xunMainQuestCheck();xunMainQuestCheck()');
  assert.equal(run('tips.length'),1);
  assert.match(run('tips[0]'),/长远目标「花册甲」已过原定期限/);
  assert.doesNotMatch(run('tips[0]'),/乙|丙|丁|戊|己|庚|辛|主线|务必|p-destiny/);
  assert.match(run("UI.sheetPlotDetail('甲')"),/已逾期 1 旬/);
  run('state.time.month++;state.turn++;xunMainQuestCheck()');
  assert.equal(run('tips.length'),2);
  assert.match(run('tips[1]'),/花册甲.*花册乙/);
});

test('阻塞中的要紧事会按原单换成当前期限与结果，作废和失联的旧卡不会复活',()=>{
  const {run,json}=noticeFixture();
  run(`const revised=card('甲'),closed=card('乙'),lost=card('丙'),cancelled=card('丁');
    state.plots=[revised,closed,lost,cancelled];
    phase='SCENE';checkPlotNotices();`);
  assert.deepEqual(json('Game._questQueue.map(q=>q.id)'),['甲','乙','丙','丁']);
  run(`revised.goal='重誊两份花册';revised.dueText='二月下旬';
    closed.stage='已兑现';closed.note='收齐花册';cancelled.stage='已作废';
    state.plots=state.plots.filter(p=>p!==lost);
    Game._questQueue.push({kind:'new',id:'p-destiny-final'});
    phase='FOCUS_SELECT';checkPlotNotices()`);
  assert.deepEqual(json('[Game._questNotice.id,Game._questQueue.map(q=>[q.kind,q.id])]'),['甲',[['done','乙']]]);
  assert.match(run("$('#questBody').innerHTML"),/重誊两份花册.*二月下旬/s);
  run("revised.goal='只誊一份';Game.closeQuestNotice()");
  assert.match(run("$('#questBody').innerHTML"),/只誊一份/);
  assert.equal(run("state.plotMeta.seenMain.includes('甲')"),false);
  run('Game.closeQuestNotice()');
  assert.deepEqual(json('[Game._questNotice.kind,Game._questNotice.id]'),['done','乙']);
  run('Game.closeQuestNotice();Game.closeQuestNotice();checkPlotNotices()');
  assert.deepEqual(json('[Game._questOpen,Game._questQueue.length]'),[false,0]);
  assert.deepEqual(json("state.chronicle.filter(x=>x.text.includes('花册')).map(x=>x.text)"),
    ['长远目标发布：「花册甲」——只誊一份（期限：二月下旬）','长远目标完成：「花册乙」——收齐花册']);
  assert.deepEqual(json("palaceNoticeReceipts(state).filter(k=>k.startsWith('plot:'))"),['plot:new:甲','plot:done:乙']);
});

test('屏上原单已撤或落入旧关目时，关卡不写新发任务和已读凭据',()=>{
  const {run,json}=noticeFixture();
  run(`const shown=card('撤');state.plots=[shown];checkPlotNotices();
    shown.stage='已作废';Game.closeQuestNotice();
    const stale={id:'p-destiny-switch',kind:'new',title:'改道旧章',line:'主线'};
    Game._questOpen=true;Game._questNotice=stale;Game.closeQuestNotice();`);
  assert.deepEqual(json("[Game._questOpen,palaceNoticeReceipts(state),state.chronicle.filter(x=>/花册撤|改道旧章/.test(x.text))]"),
    [false,[],[]]);
});

test('剧情草案、假设、否认与计划不按备注关键词升格为宫务纪事，也不阻止原单排期',()=>{
  const {run,json}=legacy();
  run(`reload();
    const plans=['若太监持册来问，你打算作何回答？','宫人尚未捧册来问；并没有你当面答允一事。',
      '你答什么由你自己定。','传闻说她会奉例查问。','约明日合册回去。'];
    state.pending=plans.map((note,i)=>({id:'p'+i,t:'听雨轩彩线账亏空'+i,touch:0,
      createdTurn:1,next:'等你查明缘由',note}));
    state.plots=plans.map((note,i)=>({id:'q'+i,title:'库房领用短缺'+i,line:'引线',stage:'进行中',
      touch:0,goal:'请当事人分说',note}));
    reload();const once=adjudicatePlots(true);const twice=adjudicatePlots(true);reload();`);
  assert.deepEqual(json('state.chronicle.filter(e=>e.courtTopic)'),[]);
  assert.deepEqual(json('state.pending.map(x=>x.note)'),json('plans'));
  assert.deepEqual(json('[once.pendStale.length,twice.pendStale.length,plotSchedule(state,state.plots).stale.length]'),[5,5,5]);
  assert.doesNotMatch(run("chronicleContinuity(state,'听雨轩')"),/你答|合册|持册|奉例|你当面/);
});

test('旧档连续备注只迁一次，展示原文供主动复核，不给任何人物充当共历或证据',async()=>{
  const {run,json}=legacy();
  run(`const separate='若有人来问；你答什么都可以。',title='回廊临水的芍药';
    state.pending=[{t:title,note:separate,touch:1,next:'问花房何日移栽'},{t:'孤本清点',note:'日后再看',touch:1}];
    delete state.courtNotesV2;reload();reload();adjudicatePlots(true);
    const key=pendingKey(state.pending[0]);`);
  assert.deepEqual(json('state.chronicle.filter(e=>e.courtTopic).map(e=>[e.courtStatus,e.knownTo])'),[['legacy',[]]]);
  assert.deepEqual(json('[state.pending[0].legacyCourtNote,stalePending().map(pendText)]'),[run('separate'),['孤本清点']]);
  assert.match(run("UI.sheetPendingDetail(key)"),/旧档备注 · 待核.*若有人来问.*去办/s);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'',null,a))+chronicleContinuity(state,title,a)"),/若有人来问|你答什么|旧档留有备注/);
  run("UI.renderSheet=()=>{};Game.round1=()=>{};UI.closeSheet=()=>{}");
  await run("Game.pendingAction(key)");
  assert.equal(run("pendingByKey(key).work.next"),'问花房何日移栽');
  assert.match(run("UI.sheetPendingDetail(key)"),/旧档备注 · 待核.*去办/s);
  run(`const topic=courtChronicleTopic(pendingByKey(key));
    rememberCourtScene(state,topic,'花房已来人接手。','progress',[b]);reload()`);
  assert.deepEqual(json('state.chronicle.filter(e=>e.courtTopic).map(e=>[e.courtStatus,e.knownTo])'),json("[['progress',[b]]]"));
  assert.match(run("chronicleContinuity(state,title,b)"),/花房已来人/);
  assert.doesNotMatch(run("chronicleContinuity(state,title,a)"),/花房已来人/);
  assert.ok(run('pendingByKey(key).legacyCourtNote===separate'));
  assert.deepEqual(json('assets()'),json('before'));
});

test('同题两人两案和同编号的另外一类记录分别追踪，重提旧案不再阻止新事',()=>{
  const {run,json}=legacy();
  run(`reload();const one={id:'a',t:'旧账重核',touch:1},two={...one,id:'b'};
    const plot={id:'a',title:one.t,line:'引线',stage:'进行中',touch:1};
    state.pending=[one,two];state.plots=[plot];
    const speech=courtTopicForScene(state,'旧账重核现在如何了？');
    const wrote=rememberCourtScene(state,courtChronicleTopic(one),'第一人退回原簿','failed',[a]);
    const again=rememberCourtScene(state,courtChronicleTopic(one),'误重报为成功','done',[a]);
    const beforeReload=[one,two,plot].map(row=>courtAlreadyShown(row));reload()`);
  assert.deepEqual(json('[speech,wrote,again,beforeReload]'),[null,true,false,[true,false,false]]);
  assert.deepEqual(json('[stalePending().map(x=>x.id),plotSchedule(state,state.plots).stale.map(x=>x.id)]'),[['b'],['a']]);
  assert.match(run('UI.sheetChronicle()'),/旧账重核」未成。第一人退回原簿/);
  assert.doesNotMatch(run('UI.sheetChronicle()'),/误重报为成功/);
  run(`state.chronicle.push({courtTopic:'青石井回报',text:'「青石井回报」已发生。',courtStatus:'seen'});
    const oldRow={t:'青石井回报'};`);
  assert.deepEqual(json("[courtAlreadyShown(oldRow),courtAlreadyShown({...oldRow,id:'新原单'}),courtAlreadyShown({t:'青石井·回报'})]"),[true,false,false]);
});

test('普通原单沿用实际办结回执，同人同题同一句答复按不同原单各记一次',()=>{
  const {run,json}=legacy();
  run(`reload();
    const ids=['pending-A','pending-B'],title='两处同题的勘误',proof='两处的誊抄本都送到了。';
    state.pending=ids.map(id=>({id,t:title,work:{note:'',next:'交还誊本',who:a,due:null}}));
    const settle=id=>Game.applyPendingOutcome({key:id,text:title,cost:20},
      {narrative:proof,pendingOutcome:{status:'done',success:true,completionEvidence:proof}});
    settle(ids[0]);settle(ids[0]);settle(ids[1]);settle(ids[1]);reload()`);
  assert.deepEqual(json('[state.pending.length,state.energy]'),[0,60]);
  assert.deepEqual(json("state.chronicle.filter(e=>e.text.includes(title)).map(e=>[e.orderId,e.knownTo,e.text])"),
    json("ids.map(id=>[id,[a],'「'+title+'」办结。'+proof])"));
});
