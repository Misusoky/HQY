import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function court(){
  const f=fixture();
  f.run(`state=normalizeState(buildHeqinOpening());
    Game._dreamStart=()=>{};persistCurrent=()=>true;UI.syncGlobalBar=()=>{};
    Game._finishHeqin();delete state.tutorialOpening;
    const emp=emperorKey(),[a,b]=palaceConsortIds(state);
    for(const k of [a,b,emp])unlockNpc(k);
    state.turn=4;phase='FOCUS_SELECT';
    const reset=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)));history=JSON.parse(JSON.stringify(history))};
    const view=k=>{
      sceneCtx=null;sceneWhoHint=null;
      const first=buildMessages('去见她',{kind:'event',openingWho:k});
      sceneCtx={who:k,cast:[k],lines:[],round:0,standalone:true};
      const lines=buildSceneSystem(k),end=buildSettleMessages('散场');
      sceneCtx=null;return JSON.stringify([first,lines,end]);
    };
    UI.renderTurnCard=UI.flashDeltas=UI.updateStatusbar=()=>{};toast=()=>{};
    syncActionState=()=>{};UI.markHtml=t=>t;`);
  return f;
}

test('和亲大婚夜全文只在本地，御前只带亲见。换人、收场与无听者开场不外传信中原文、私递物和行踪',()=>{
  const {run}=court();
  run(`state.inventory.push({heqinRelic:true,name:HEQIN_SECRET_ITEM,note:'兄长递来的私物',count:1});
    state.familyHouse.people[0].name='闻人平川';
    state.familyHouse.mail.push({contact:0,via:'secret',heqin:true,text:'在旧关等候',arrived:true});
    reset()`);
  assert.match(run('history[0].narrative'),/杏花开得早/);
  assert.equal(run('state.familyHouse.relicSent'),true);
  for(const old of [false,true]){
    if(old)run('delete history[0].knownTo;for(const row of state.chronicle)delete row.knownTo;reset()');
    for(const k of ['emp','a','b']){
      const text=run('view('+k+')');
      assert.doesNotMatch(text,/杏花开得早|兄长在逃|兄长逃出去|闻人平川|旧关等候|兄长递来的私物/);
      if(k==='emp')assert.match(text,/帝将先王后生前写的信原封交给你/);
      else assert.doesNotMatch(text,/帝将先王后生前写的信原封交给你|你当面收下，没有念出内容/);
    }
    const nobody=run('JSON.stringify(buildMessages("来访",{kind:"event",openingWho:""}))');
    assert.doesNotMatch(nobody,/杏花开得早|闻人平川|旧关等候|帝将先王后生前写的信原封交给你/);
  }
});

test('部分迁移的旧家录剔除退役原单，保留已知履历、同名独立差事、在途密信及败露标记，不从事后叙述推定呈交',()=>{
  const {run,json}=court();
  run(`const h=state.familyHouse;
    h.people.push({role:'母亲',name:'故人甲'});h.exposedAt=2;
    h.mail=[{contact:1,via:'official',text:'旧信乙'},{contact:0,via:'secret',heqin:true,text:'在途丙',sent:4,due:5}];
    state.pending=[{id:HEQIN_LETTER_ID,t:'旧约甲'},{t:'另拟新章程',id:'e2'},
      {id:'e3',t:HEQIN_LETTER_TITLE,dialogueTask:{actor:'npc',npc:a,scope:'ordinary'}}];
    state.plots=[{id:'p1',title:HEQIN_LETTER_TITLE,stage:'进行中'},{id:'p2',title:'两国和约的旧史抄本',stage:'进行中'}];
    state.nextStep=HEQIN_LETTER_TITLE;
    state.chronicle.push({text:'「雁国家书递送章程」办结。旧事丁。'});
    state.recentConfirmedFacts.push('雁国议和，等候御批。');
    reset();reset()`);
  assert.deepEqual(json('state.pending.map(x=>x.id)'),['e2','e3']);
  assert.deepEqual(json('state.plots.map(x=>x.id)'),['p2']);
  assert.equal(run('state.nextStep'),'');
  assert.ok(!run('state.openingRoute.letterRulesSubmitted'));
  assert.ok(run('state.chronicle.some(x=>x.text.includes("旧事丁"))'));
  assert.doesNotMatch(run('view(a)'),/旧事丁|故人甲|旧信乙|在途丙|雁国议和/);
  assert.equal(run('state.familyHouse.archive.mail[0].text'),'旧信乙');
  assert.deepEqual(json('state.familyHouse.mail.map(m=>m.text)'),['在途丙']);
  assert.deepEqual(json('[state.familyHouse.exposedAt,state.familyHouse.people.length]'),[2,1]);
});

test('听者交叉时逐句回忆按当场对象，整场同闻者才可取得私事摘要。穿插练艺、存读档及旧档都不越权',()=>{
  const {run,json}=court();
  run(`const said=(text,ids)=>({text,who:'me',listeners:ids});
    const ctx={who:a,lines:[said('紫薇花下的约定',[a,b]),said('梅树旁的旧物',[b])]};
    const ids=sceneRecordAudience(ctx),text='临别时的私约甲';
    history.push({turn:4,log:text,narrative:'私下的话乙',knownTo:ids,playerWords:scenePlayerWords(ctx)});
    recordLastNode(text,ids);chronicleAdd(text,ids);
    history.push({turn:4,log:'弈棋',focus:'研读',narrative:'独自研读棋谱'});
    reset()`);
  assert.deepEqual(json('ids'),json('[b]'));
  for(const old of [false,true]){
    if(old)run('delete state.lastNodeKnownTo');
    const one=run('view(a)'),two=run('view(b)');
    assert.match(one,/紫薇花下的约定/);
    assert.doesNotMatch(one,/梅树旁的旧物|私约甲|私下的话乙/);
    for(const t of ['紫薇花下的约定','梅树旁的旧物','私约甲','私下的话乙'])assert.ok(two.includes(t),t);
    assert.equal(run('Object.hasOwn(compactState(state,"",null,a),"lastNode")'),false);
    assert.equal(run('compactState(state,"",null,b).lastNode'),'临别时的私约甲');
  }
  assert.deepEqual(json('sceneRecordAudience({lines:[said("甲",[a]),said("乙",[b])]})'),[]);
  assert.deepEqual(json('sceneRecordAudience({lines:[{who:"me",text:"听者未明"}]})'),[]);
  run('recordLastNode("节宴献艺")');
  assert.equal(run('compactState(state,"",null,a).lastNode'),'节宴献艺');
});

test('子女私语、夜间选择和夜账内部字段不交给旁人。公开记录只记已经发生的安置',()=>{
  const {run}=court();
  run(`const night={kind:'company',turn:2,note:'单独说了心愿丙',source:'incense',intent:'avoid',paid:true};
    state.bedchamber={log:[night],last:night};
    history.push({turn:3,focus:'子女·谈天',narrative:'孩子讲的悄悄话丁',knownTo:['阿盈']});
    history.push({turn:3,focus:'子女·共读',narrative:'孩子讲的悄悄话戊'})`);
  assert.doesNotMatch(run('view(b)'),/心愿丙|悄悄话丁|悄悄话戊/);
  const record=run('JSON.stringify(compactState(state,"",null,b).bedchamber)');
  assert.doesNotMatch(record,/intent|paid|incense|心愿丙/);
  assert.match(record,/分寝安置/);
  assert.equal(run('storyRecordKnown(state,history.at(-2),"阿盈")'),true);
});

test('从开场到结束用同一范围登记。只有前一句共同听过时，摘要不会给已退场者或世界旁观者',()=>{
  const {run,json}=court();
  run(`sceneCtx=null;
    finalize({narrative:'屏后说了一桩私事己',scene:{who:a},hasEvent:true,statePatch:{},changes:[]},{focus:'本宫小坐'});
    const start=history.at(-1).knownTo;
    sceneCtx={who:a,lines:[{who:'npc',name:a,text:'私事庚'},{who:'me',text:'你我再议。',listeners:[a]},
      {who:'me',text:'单问一句。',listeners:[b]},{who:'npc',name:b,text:'偏房私事辛'}]};
    finalize({narrative:'当面约定了私事壬',statePatch:{log:'当面的约定癸'},changes:[]},
      {focus:'小坐',choice:'剧情应对',playerWords:scenePlayerWords(sceneCtx)});
    const end=history.at(-1).knownTo;reset()`);
  assert.deepEqual(json('[start,end,state.lastNodeKnownTo]'),json('[[a],[],[]]'));
  assert.match(run('view(a)'),/屏后说了一桩私事己/);
  assert.doesNotMatch(run('view(b)'),/屏后说了一桩私事己|当面的约定癸|私事壬/);
  assert.doesNotMatch(run('view(a)'),/单问一句|当面的约定癸|私事壬/);
  assert.match(run('view(b)'),/单问一句/);
});

test('入宫梦境、玩家自拟身世和入宫后的私约不混入公众经历',()=>{
  const {run}=fixture();
  run(`cleanStart();const a=palaceConsortIds(state)[0];history=[{turn:0,focus:'入宫',narrative:'梦中私语辛',log:'迷糊蝶引路'}]`);
  const messages=run('JSON.stringify(buildMessages("请安",{kind:"appointment",openingWho:a}))');
  assert.doesNotMatch(messages,/梦中私语辛|迷糊蝶入梦引路|迷糊蝶引路/);
  assert.match(messages,/初封/);
});

test('自拟独行、未遇和自办事项不自动进旁人的摘要。旧档静态入口标签也不算共同经历',()=>{
  const {run,json}=court();
  run(`const text='你在窗下写了乌梅小札。',task={title:'乌梅手抄本',actor:'player',status:'accepted',
      next:'独自抄完',request:'乌梅',evidence:text};
    finalize({narrative:text,statePatch:{log:'独自抄了乌梅小札',pending:{add:[task]}},changes:[]},
      {focus:'吩咐·我想抄乌梅小札',opts:{mode:{kind:'act',text:'我想抄乌梅小札'},freeAction:true}});
    const own=state.pending.find(x=>x.t===task.title);
    finalize({narrative:'她不在家，你拈了一朵紫菀。',statePatch:{},visitReception:'away'},
      {focus:'拜访',opts:{visitId:a}});
    history.push({focus:'墨妙斋·写字',narrative:'你写了上林赋残卷。'},
      {focus:'办理·取物',narrative:'你独自取了蕉叶杯。'});
    reset();`);
  assert.deepEqual(json('[own.knownTo,state.pending.find(x=>x.t===task.title).knownTo,state.lastNodeKnownTo]'),[[],[],[]]);
  assert.equal(run('history.some(x=>x.narrative===text)'),true);
  for(const k of ['a','b','emp'])assert.doesNotMatch(run('view('+k+')'),/乌梅|紫菀|上林赋残卷|蕉叶杯/);
  assert.deepEqual(json('matchPending(["乌梅"])'),[]);
  run('state.turn+=STALE_PLOT_XUN');
  assert.ok(run('dialogueTaskEntries(state,{who:a,errands:stalePending()}).some(x=>x.row.id===own.id)'));
});

test('陪练人情、约见、密信和旧宫务只按本人的名册记。相同纪事由不同人分别听到时都留存',()=>{
  const {run,json}=court();
  run(`addPending('旧琴漆记·陪练人情',[a]);
    history.push({focus:'才艺修习·琴',narrative:'陪你试过荷叶小琴。',knownTo:[a]});
    const t={key:'私下回话',title:'茜色暗线案'};
    rememberCourtScene(state,t,'茜色绣线余三尺','done',[a]);
    chronicleAdd('竹林小约已办结',[a]);chronicleAdd('竹林小约已办结',[a]);
    chronicleAdd('竹林小约已办结',[b]);chronicleAdd('家书·元日密信',[]);
    reset()`);
  assert.deepEqual(json("state.chronicle.filter(x=>x.text==='竹林小约已办结').map(x=>x.knownTo)"),json('[[a],[b]]'));
  assert.deepEqual(json('[matchPending(["旧琴漆记"],a).length,matchPending(["旧琴漆记"],b).length]'),[1,0]);
  for(const k of ['a','b','emp']){
    const body=run('view('+k+')');
    for(const detail of ['旧琴漆记','荷叶小琴','茜色绣线'])assert.equal(body.includes(detail),k==='a',k+detail);
    assert.equal(body.includes('竹林小约'),k!=='emp',k);
    assert.equal(body.includes('元日密信'),false);
  }
});

test('本宫密信与身边异动仍向玩家各提示一次，不作为公报解锁其他角色或散给全宫',()=>{
  const {run,node}=court();
  run(`state.npcLife={news:[]};
    state.npcs[b].known=false;
    npcLifeIssue('兄长','家族/密信','雁字书信已败露');
    npcLifeIssue(b,'身边异动/收买','门外拉拢丁香');
    npcLifeIssue(a,'派系/来意','愿来投靠');
    npcLifeIssue('本宫','约定/失约/12','今日的约没有去');
    npcLifeIssue(a,'位份','新位号已晋封');
    const rows=npcLifeReadyNews();
    UI.showPalaceNews(rows);npcLifeReadNews(rows);reset()`);
  const card=node('#palaceNewsBody').innerHTML;
  for(const detail of ['雁字书信已败露','门外拉拢丁香','愿来投靠','今日的约没有去','新位号已晋封'])
    assert.equal(card.split(detail).length,2,detail);
  assert.equal(run('state.npcs[b].known'),false);
  assert.equal(run('npcLifeReadyNews().length'),0);
  const text=run('view(emp)');
  assert.match(text,/新位号已晋封/);
  assert.doesNotMatch(text,/雁字书信已败露|门外拉拢丁香|愿来投靠|今日的约没有去/);
});

test('读心笺按真实听者取回，不凭姓名翻旁人背后的话。本人私语不必再出现名字，履历与和亲家世不串给旁人',async()=>{
  const {run,json}=court();
  await run(`const id=a,n=state.npcs[id];n.rank='正三品妃';n.rankEpithet='柔';(n.lifeArc??={}).rankChanged=true;
    const current=npcLifeName(id,state);n.profile.biography=[
      {text:'出身桑户',src:'听说'},{text:'出身针工之家',knownTo:[b]},{text:'出身绸庄',knownTo:[id]}];
    history.push(
      {turn:3,narrative:n.name+'听不得后窗那句话。',knownTo:[b],playerWords:[{who:b,text:'藏好檀木签。'}]},
      {turn:4,narrative:'上房另有消息。',knownTo:[],playerWords:[{who:id,text:'下回还赏梨花。'}]},
      {turn:4,narrative:'你们共同喂过红鲤。',knownTo:[id]},
      {turn:4,narrative:'私自把纸坊许给了人。',receiptOnly:true,log:'皮纸未交成。',knownTo:[id]},
      {turn:4,narrative:n.name+'凭什么拿到了银镯？'});
    state.inventory=[{name:'读心笺',count:1}];const written=[];UI.renderSheet=()=>{};
    callModel=async(msg)=>{written.push(JSON.parse(msg.slice(msg.indexOf('{'))));return JSON.stringify({impression:'我还记得那尾红鲤。'})};
    Game.readMind(id)`);
  const record=json('written[0]'),body=JSON.stringify(record);
  assert.equal(record.speaker,run('current'));
  assert.equal(record.currentCourt.npc.name,record.speaker);
  assert.equal(record.origins.speaker,'绸庄');
  assert.match(body,/共同喂过红鲤/);
  assert.match(body,/下回还赏梨花/);
  assert.match(body,/皮纸未交成/);
  assert.doesNotMatch(body,/桑户|针工|兄长在逃|檀木签|后窗|上房|许给了人|银镯/);
  assert.equal(run('impView[id].text'),'我还记得那尾红鲤。');
});

test('次旬才发的公报不提前出现在顶栏、会面、复核或大事记。长文按同一编号和纪事长度核对',()=>{
  for(const old of [false,true]){
    const {run,json}=court();
    run(`state.chronicle=[];state.npcLife={news:[],turn:4,finished:4};
      const text='新任女史李岚今日掌管书阁，'+'各馆按次借阅。'.repeat(40)+'月底交还。';
      const news=npcLifeIssue(a,'宫中近况',text,b);
      if(${old}){delete news.logged;delete state.chronicle[0].pendingBulletin}
      reset()`);
    assert.equal(run('state.chronicle.length'),1);
    assert.equal(run('state.chronicle[0].text.length'),200);
    assert.equal(run('npcLifeReadyNews().length'),0);
    assert.doesNotMatch(run('UI.sheetChronicle()+view(b)'),/女史李岚/);
    run('state.turn++;const shown=npcLifeNewsPreview();reset()');
    assert.equal(run('shown.length'),1);
    assert.doesNotMatch(run('UI.sheetChronicle()+view(b)'),/女史李岚/);
    run('npcLifeReadNews([{...shown[0],text:"另一件事"}]);npcLifeReadNews([{...shown[0],current:"另一案"}]);reset()');
    assert.deepEqual(json('[npcLifeReadyNews().length,visibleChronicle(state).length]'),[1,0]);
    run('npcLifeReadNews(shown);npcLifeReadNews(shown);reset()');
    assert.deepEqual(json('[npcLifeReadyNews().length,visibleChronicle(state).length,playerKnownChronicle(state,b).length]'),[0,1,1]);
    assert.match(run('UI.sheetChronicle()'),/女史李岚/);
    assert.match(run('view(b)'),/女史李岚/);
  }
});

test('待阅与旧事同文时保留原日、指定听众及玩家记忆。更正只影响待阅的那一份，过期页面不能签收',()=>{
  for(const old of [false,true]){
    const {run,json}=court();
    run(`state.chronicle=[];state.npcLife={news:[],turn:4};
      const text='御苑东墙外寻得一匣印泥。',fresh='更正：印泥在西苑。';
      state.chronicle.push({text,time:'旧时'});
      chronicleAdd(text,[a]);chronicleAdd(text,[]);
      const news=npcLifeIssue(a,'宫中近况',text,b),step={notice:text};
      if(${old}){delete news.logged;delete state.chronicle.at(-1).pendingBulletin}
      const oldPage=npcLifeNewsPreview();reset()`);
    assert.deepEqual(json('[visibleChronicle(state).length,playerKnownChronicle(state,a).length,playerKnownChronicle(state,b).length]'),[3,2,1]);
    run(`updateCourtBulletin(state,state.npcLife.news[0],step,fresh,'改写',0);
      npcLifeReadNews(oldPage);reset()`);
    assert.deepEqual(json('state.chronicle.map(r=>r.text)'),[...Array(3).fill(run('text')),run('fresh')]);
    assert.doesNotMatch(run('UI.sheetChronicle()+view(a)'),/印泥在西苑/);
    assert.equal(run('npcLifeReadyNews()[0].text'),run('fresh'));
    run('npcLifeReadNews(npcLifeNewsPreview());reset()');
    assert.match(run('UI.sheetChronicle()'),/印泥在西苑/);
    assert.equal(run("playerKnownChronicle(state,b).filter(e=>e.text===fresh).length"),1);
  }
});

test('重复公报、未送达私信与缺少原页的近况不能抹掉已知事实，且不能凭断开链接解锁',()=>{
  const {run,json}=court();
  run(`state.chronicle=[];state.npcLife={news:[],turn:4};
    const text='重修昭文馆。';chronicleAdd(text);
    npcLifeIssue(a,'宫中近况',text,b);
    npcLifeIssue(b,'眼线/见闻',text,a);
    const damaged=npcLifeIssue(a,'六宫/当众','茶亭里多了一盏灯。');
    damaged.journalTurn=3;damaged.journalFact=damaged.text;reset();
    npcLifeReadNews(npcLifeNewsPreview());reset()`);
  assert.deepEqual(json('visibleChronicle(state).map(r=>r.text)'),['重修昭文馆。']);
  assert.equal(run('npcLifeReadyNews().length'),0);
  run('state.npcLife.news=[];reset()');
  assert.doesNotMatch(run('view(a)+UI.sheetChronicle()'),/茶亭里多了一盏灯/);
});

test('未读公报须能指回原案、原步、公开措辞和当事人。旧档清退坏通知不会把同件事反当成已读',()=>{
  for(const change of [
    'state.npcLife.currents=[]',
    'entry.beat=2',
    "step.notice='另一套说法。'",
    'step.about=[b,a]',
    'entry.who="没有这位经手人"'
  ]){
    const {run,json}=court();
    run(`state.chronicle=[];state.npcLife={news:[],turn:4};
      const c=courtNewStory('school','女学',{}),line='女学新收半卷未署名的手稿。';
      const step=courtBeat(c,'查访','经手人正在查验来历。','复核',line,[a,b]),entry=state.npcLife.news[0];
      delete entry.logged;delete state.chronicle[0].pendingBulletin;
      const screen=npcLifeNewsPreview();${change};reset()`);
    assert.equal(run('screen.length'),1);
    run('npcLifeReadNews(screen);reset()');
    assert.deepEqual(json('[npcLifeReadyNews().length,visibleChronicle(state).length,playerKnownChronicle(state,b).length]'),[0,0,0],change);
    assert.doesNotMatch(run('UI.sheetChronicle()+view(b)'),/未署名的手稿/,change);
    assert.equal(run('state.chronicle.length'),1,'不删除历史');
  }
});
