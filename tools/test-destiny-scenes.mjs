import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(route){
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},
    localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','ui','fan-chapter-data','fan-story','destiny-scenes','game'])
    vm.runInContext(readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8'),env);
  const run=e=>vm.runInContext(e,env);
  run(`crRollAttrs();state=buildOpeningWorld({name:'董秋水',rank:'答应',attributes:cr.attrs,skills:{}}).state;
    state.npcs={'颜更衣':{rank:'更衣',name:'颜更衣',arc:'a'},'贺才人':{rank:'才人',name:'贺才人',arc:'a'},
      '方嫔':{rank:'嫔',name:'方嫔',arc:'a'},'罗贵妃':{rank:'贵妃',name:'罗贵妃',arc:'a'},'陈皇后':{rank:'皇后',name:'陈皇后',arc:'a'}};
    state.relationships={'皇帝':{type:'宠爱',value:100},'颜更衣':{type:'好感',value:25},'贺才人':{type:'好感',value:29},
      '方嫔':{type:'好感',value:29},'罗贵妃':{type:'仇恨',value:15}};
    state.factions=[];state.chronicle=[];startMainLine(${JSON.stringify(route)},true);
  `);
  return run;
}
test('三条五章对话只有秀女可玩；不卡固定人物，首个达到30的演员锁定',()=>{
  for(const route of ['fan','tong','an']){
    const run=fixture(route);
    for(let stage=1;stage<=5;stage++)
      assert.ok(run(`DestinyScenes.card(state,${stage}).beats.length>=2`));
    assert.equal(run('DestinyScenes.view(state,1).available'),false);
    run("state.relationships['颜更衣'].value=30;DestinyScenes.noteContacts(state);state.relationships['贺才人'].value=90;DestinyScenes.noteContacts(state)");
    assert.equal(run('DestinyScenes.view(state,1).available'),true);
    assert.equal(run("DestinyScenes.opener(state,1,'皇帝').cast.low"),'颜更衣');
    run("state.npcs['颜更衣'].dead=true;state=normalizeState(JSON.parse(JSON.stringify(state)));state.mainLine.stage=2");
    assert.equal(run('state.mainLine.destinyBook.contacts.low'),'颜更衣');
    assert.ok(run('DestinyScenes.view(state,2).reasons[0].includes("嫔及以上")'));
    run("state.relationships['方嫔'].value=30;DestinyScenes.noteContacts(state)");
    assert.equal(run("DestinyScenes.opener(state,2,'皇帝').cast.high"),'方嫔');
    run("state.openingRoute={id:'heqin'}");
    assert.equal(run('DestinyScenes.enabled(state)'),false);
  }
});
test('关目只按顺序核验出现在指定演员的新气泡，不认传闻／玩家写的词／越级标记，收场才推进',()=>{
  const run=fixture('fan');
  run("state.relationships['颜更衣'].value=30;DestinyScenes.noteContacts(state);const ctx=DestinyScenes.opener(state,1,'皇帝'); const q='这张座签昨日便被收走了。';const actual=(name,text)=>[{who:'npc',name,text}];");
  assert.equal(run("DestinyScenes.observe(ctx,{step:2,who:'陈皇后',quote:q},actual('陈皇后',q))"),false);
  assert.equal(run("DestinyScenes.observe(ctx,{step:1,who:'颜更衣',quote:q},[{who:'me',name:'颜更衣',text:q}])"),false);
  assert.equal(run("DestinyScenes.observe(ctx,{step:1,who:'颜更衣',quote:q},actual('贺才人',q))"),false);
  assert.equal(run("DestinyScenes.observe(ctx,{step:1,who:'颜更衣',quote:q},actual('颜更衣',q))"),true);
  assert.equal(run('DestinyScenes.finish(state,ctx)'),false);
  run("mainLineAfterSettle();const reply='把颜氏的座签放回来，今后仍照这个座次。';");
  assert.equal(run('state.mainLine.stage'),1);
  assert.equal(run("DestinyScenes.observe(ctx,{step:2,who:'陈皇后',quote:reply},actual('陈皇后',reply))"),true);
  assert.equal(run('state.mainLine.stage'),1);
  assert.equal(run('DestinyScenes.finish(state,ctx)'),true);
  assert.equal(run('DestinyScenes.finish(state,ctx)'),false);
  run('mainLineAfterSettle()');
  assert.equal(run('state.mainLine.stage'),2);
  assert.ok(run('DestinyScenes.view(state,1).completed'));
});
test('写死每章顺序与角色，拒绝不在场的模型台词和杜撰的状态回写',()=>{
  const run=fixture('an');
  run("state.relationships['颜更衣'].value=30;DestinyScenes.noteContacts(state);const ctx=DestinyScenes.opener(state,1,'皇帝');");
  assert.match(run("DestinyScenes.prompt(state,ctx,false,true)"),/本章按顺序.*关目.*已演/);
  const p=JSON.parse(run(`const p={scene:{who:'罗贵妃',parts:[{type:'say',who:'罗贵妃',text:'不在场'},{type:'say',who:'颜更衣',text:'本人开口'}]},
      mainBeat:'home',statePatch:{'protagonist.rank':'皇后'},options:['预设']};
      DestinyScenes.limitPayload(p,ctx);JSON.stringify(p)`));
  assert.deepEqual(p.scene.parts,[{type:'say',who:'颜更衣',text:'本人开口'}]);assert.deepEqual(p.statePatch,{});assert.deepEqual(p.options,[]);assert.equal(p.mainBeat,undefined);
});

test('白首同心五章按本档帝设起心结，跨章读档不变，旧章不重演',()=>{
  const run=fixture('tong');
  run("state.world.emperor.persona='爱逗弄，故意激她吃醋';state.world.emperor.traits='暴戾';state.relationships['颜更衣'].value=32;state.relationships['方嫔'].value=45;DestinyScenes.noteContacts(state)");
  const expected=['偷闲','偏心','当真','失约','相见'];
  assert.deepEqual(JSON.parse(run("JSON.stringify(Array.from({length:5},(_,i)=>DestinyScenes.card(state,i+1).title))")),expected);
  assert.equal(run("DestinyScenes.opener(state,1,'皇帝').romance"),'test');
  run("state.world.emperor.persona='把她当玩物，控制欲强';state=normalizeState(JSON.parse(JSON.stringify(state)));state.mainLine.stage=2");
  assert.equal(run("DestinyScenes.opener(state,2,'皇帝').romance"),'test');
  assert.match(run("DestinyScenes.prompt(state,DestinyScenes.opener(state,2,'皇帝'),false,true)"),/激她吃醋来试/);
  run("delete state.mainLine.destinyBook.chapters[2].romanceVersion;");
  assert.equal(run('DestinyScenes.card(state,2).title'),'灯下不见客');
  assert.equal(run("DestinyScenes.opener(state,2,'皇帝').romance"),'');
  for(const [traits,want] of [['多疑、偏执','keep'],['冷面端方，顾礼避嫌','distance']]){
    const f=fixture('tong');
    f(`state.world.emperor.persona='';state.world.emperor.traits=${JSON.stringify(traits)};state.relationships['颜更衣'].value=32;DestinyScenes.noteContacts(state);`);
    assert.equal(f("DestinyScenes.opener(state,1,'皇帝').romance"),want);
  }
});

test('相见不能代替承诺，须引用真实玩家原话且不能无视最新拒绝',()=>{
 const run=fixture('tong');
 run(`state.emperor={intimacy:65};state.mainLine.stage=5;const ctx=DestinyScenes.opener(state,5,'皇帝');
   const q='你若愿见，朕在外面候着。';const r='往后有所顾虑，朕先与你说明白。';
   const say=t=>[{who:'npc',name:'皇帝',text:t}];
   const reply=(playerQuote,answer)=>DestinyScenes.observe(ctx,{step:2,who:'皇帝',quote:r,playerQuote,answer},say(r),ctx.c.lines);
   DestinyScenes.observe(ctx,{step:1,who:'皇帝',quote:q},say(q));`);
 assert.equal(run("reply('臣妾愿意','willing')"),false);
 run("ctx.c.lines.push({who:'me',text:'我愿意和陛下从头来过。'},{who:'me',text:'今日不见，请陛下回吧。'})");
 assert.equal(run("reply('我愿意和陛下从头来过','willing')"),false);
 run("ctx.c.lines.pop()");
 assert.equal(run("reply('我愿意和陛下从头来过','')"),false);
 assert.equal(run("reply('我愿意和陛下从头来过','willing')"),true);
 assert.equal(run('DestinyScenes.finish(state,ctx)'),true);
 assert.equal(run('state.mainLine.stage'),5);
 run('mainLineAfterSettle()');
 assert.equal(run('state.mainLine.finished'),true);
});
