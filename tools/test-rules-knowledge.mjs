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
