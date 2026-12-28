// 合成存档和固定回执。只加载脚本定义，不启动游戏、不联网。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=['content','rules','social-visits','wardrobe','storage','model','ui','game','life-endings'].map(name=>
  new vm.Script(readFileSync('js/'+name+'.js','utf8'),{filename:name+'.js'}));
function fixture(){
  const c=vm.createContext({console,navigator:{},window:{addEventListener(){}},location:{search:''},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelectorAll:()=>[]},setTimeout(){},clearTimeout(){},
    localStorage:{getItem(){return null},setItem(){}}});
  for(const f of source)f.runInContext(c);
  const run=code=>vm.runInContext(code,c);
  run(`
    const A='柳妃',B='陈贵人',C='文嫔',D='容答应',P=PalaceBonds;
    const npc=(name,realName,rank,faction,traits=[])=>({known:true,name,realName,rank:rankWithGrade(rank),favor:39,fear:36,faction,profile:{traits},lifeArc:{ties:{}}});
    state={turn:8,time:{year:2,month:3,xun:'上旬',era:'承庆'},system:{},energy:70,
      world:{residence:'清宁殿',emperor:{name:'周景明'}},protagonist:{name:'庄芸',rank:'嫔',attributes:{忌惮:20,体质:65},silver:80},
      npcs:{[A]:npc(A,'柳晴','妃','西宫',['执拗']),[B]:npc(B,'陈绮','贵人','东宫'),
        [C]:npc(C,'文静','嫔','南宫',['刚直']),[D]:npc(D,'容雪','答应','北宫'),
        宫人:{name:'宫人',known:true,rank:'宫女'},皇帝:{known:true,name:'皇帝',rank:'天子'}},
      npcLife:{news:[]},relationships:{皇帝:{type:'宠爱',value:25},[A]:{type:'好感',value:44},[B]:{type:'好感',value:41},[C]:{type:'好感',value:25}},
      schemes:[],factions:[],inventory:[],pending:[],plots:[],chronicle:[],servantIds:[],secrets:[],npcMeets:{[A]:7,[B]:6}};
    const reload=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)))};
    const pair=(a=A,b=B)=>P.pair(state,a,b),row=(kind,ref,opts,by=A,to=B)=>P.record(state,by,to,kind,ref,opts);
    const known=()=>P.known(state),brief=(who,peer)=>P.brief(state,who,[peer],true);
    const verified={open:true,seen:'亲见'};
    const net=()=>{gongpuPane='关系网';return UI.sheetRegistry()};
    const ties=()=>[courtTie(A,B),courtTie(B,A)];
    phase='FOCUS_SELECT';UI.updateStatusbar=UI.flashDeltas=schedulePalaceNotices=()=>{};
    callModel=()=>{throw Error('不应有网络请求')};
  `);
  return {run,json:src=>JSON.parse(run('JSON.stringify('+src+')'))};
}
test('一份相助留下单向人情，偿还与正式结盟有各自前提，跨旬可背弃、言和、停争',()=>{
  const {run,json}=fixture();
  for(const k of ['结盟','还情','背弃','修好','伪造'])assert.equal(run(`row('${k}','bad')`),undefined);
  assert.equal(run('pair()'),null);
  run("row('相助','help');row('相助','help');row('结盟','quick')");
  assert.deepEqual(json('ties()'),[8,8]);
  assert.equal(run('pair().ally'),false);
  assert.match(run("P.view(state,B,A).text"),/欠她人情/);
  assert.ok(run("P.leaning(state,B,A)>P.leaning(state,A,B)"));
  assert.equal(run("row('还情','fake')"),undefined);
  run("state.turn++;row('还情','return',{},B,A);row('结盟','vow',verified)");
  assert.deepEqual(json('pair().owed'),[0,0]);
  assert.equal(run('pair().ally'),true);
  assert.equal(run('courtTension(A,B)'),undefined);
  assert.equal(run('known()[0].tag'),'盟友');
  run("state.turn++;row('背弃','desert',verified)");
  assert.equal(run('pair().ally'),false);
  assert.equal(run('known()[0].tag'),'反目');
  run("state.turn++;row('争宠','contest');row('结怨','clash')");
  assert.ok(run('courtTension(A,B)'));
  run("state.turn++;row('修好','peace',verified)");
  assert.equal(run('known()[0].tag'),'和缓');
  assert.equal(run('courtTension(A,B)'),undefined);
  assert.equal(run('courtTension(B,A)'),undefined);
});
test('私下往来独立滚动。隐瞒的改口、私账详情和未核实传闻不改变宫谱、盟友选择或第三人上下文',()=>{
  const {run}=fixture();
  const empty=run('net()');
  assert.match(empty,/宫谱分类.*>关系网<.*bond-empty/s);
  assert.doesNotMatch(empty,/柳妃|陈贵人/);
  run(`row('互保','sealed',{subject:'半枚旧印藏在箱底'});
    state.npcs[A].npcRumor='据说她们已成仇';`);
  assert.equal(run('net()'),empty);
  assert.equal(run('brief(C,A)'),'');
  assert.equal(run("layoutAllies(state,A,'player').includes(B)"),false);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'拜访文嫔',null,C))"),/箱底|sealed|bonds|owed/);
  run("row('作保','public',{...verified,subject:'联名保结'})");
  const visible=run('net()');
  const preview=run(`const item={id:'lead',spyLeverage:{npc:A,level:2,fact:'证物'}};
    const preview=()=>UI.layoutGoalPreview(item,{id:'bond',ally:B});preview()`);
  assert.match(preview,/交情 −3/);
  assert.match(visible,/盟友.*亲见.*联名保结/s);
  assert.doesNotMatch(visible,/箱底|据说|信任|亲疏值|反目/);
  run("const before=xunSerial(state.time);state.turn++;state.time=advanceTime(state.time);paceRememberDate(state,before);row('背弃','quiet');for(let n=0;n<18;n++)row('结怨','secret-'+n)");
  assert.equal(run('net()'),visible);
  assert.equal(run('preview()'),preview);
  assert.equal(run("layoutAllies(state,A,'player').includes(B)"),true);
  assert.equal(run('pair().events.length'),8);
  assert.equal(run('pair().seen.length'),1);
  const old=run('JSON.stringify(state)');
  run('net();net();bondTalkOptions(state,{who:C},C);P.memories(state,A);P.known(state)');
  assert.equal(run('JSON.stringify(state)'),old);
  run("reload();reload()");
  assert.equal(run('known()[0].tag'),'盟友');
  assert.equal(run('pair().ally'),false);
});
test('旧档只有单向亲疏时不追造来历，坏键、伪造秘密、越界时间与冒名回执均不认',()=>{
  const {run,json}=fixture();
  run(`delete state.npcLife;state.npcs[A].lifeArc.ties={[B]:13,[C]:'not a number',宫人:15,失踪者:11,[A]:2};
    state.npcs[B].lifeArc.ties={[A]:-5};reload();reload();`);
  assert.deepEqual(json('ties()'),[13,-5]);
  assert.deepEqual(json('state.npcs[A].lifeArc.ties'),{陈贵人:13});
  assert.equal(run('known().length'),0);
  assert.equal(run('P.view(state,A,B)'),undefined);
  run(`row('相助','a',verified);const a=pair();
    a.seen.push(a.seen[0],{...a.seen[0],kind:'构陷',ref:'forged'},{...a.seen[0],by:C,ref:'impossible'},
      {...a.seen[0],kind:'结盟',ref:'nonexistent'});
    a.events.push({...a.events[0],turn:99,ref:'future'},{...a.events[0],kind:'constructor',ref:'bad'});
    a.trust=[1000,NaN];a.owed=[-20,88];state.npcLife.bonds.伪={...a,ids:[A,C]};
    state.dialogueReceipts=[{kind:'bond',npc:A,target:B,action:'合谋',stage:'promised',text:'捏造',turn:8}];reload();`);
  assert.equal(run('Object.keys(state.npcLife.bonds).length'),1);
  assert.equal(run('pair().events.length'),1);
  assert.equal(run('pair().seen.length'),1);
  assert.equal(run('known()[0].tag'),'交好');
  assert.deepEqual(json('pair().trust'),[24,0]);
  assert.deepEqual(json('pair().owed'),[0,3]);
  assert.equal(run('state.dialogueReceipts.length'),0);
});
test('按当前名册与居所判断。晋位同人、迁居不抹旧情，退场停用，同键换人不继承',()=>{
  const {run}=fixture();
  run(`state.npcs[A].residence='玉堂殿正殿';state.npcs[B].residence='玉堂殿侧殿';
    row('结怨','a',verified);const old=courtTension(A,B)`);
  assert.match(run('old.reason'),/同住玉堂殿/);
  run("state.npcs[B].residence='清宁殿侧殿';state.npcs[A].rank=rankWithGrade('贵妃');state.npcs[A].lifeArc.rankChanged=true");
  assert.doesNotMatch(run('courtTension(A,B).reason'),/同住/);
  assert.equal(run('courtTension(A,B).score'),run('old.score')-12);
  assert.match(run('net()'),/柳贵妃/);
  assert.doesNotMatch(run('net()'),/柳妃/);
  run('reload()');
  assert.equal(run('courtTie(A,B)'),-8);
  for(const flag of ['dead=true','left=true','alive=false','status="离宫"','status="冷宫幽禁"','rank="宫女"']){
    const before=run('JSON.stringify(state.npcs[B])');
    run('state.npcs[B].'+flag);
    assert.equal(run('known().length'),0,flag);
    assert.equal(run("P.view(state,A,B)"),undefined);
    assert.equal(run("row('相助','stale')"),undefined);
    assert.equal(run("P.leaning(state,A,B)"),0);
    run('state.npcs[B]='+before);
  }
  run('state.npcs[B].realName="陈新月";reload()');
  assert.equal(run('pair()'),null);
  assert.equal(run('courtTie(A,B)'),0);
  assert.equal(run('courtTie(B,A)'),0);
  assert.equal(run('known().length'),0);
});
test('两类旧事并存，真正说到的对象优先。普通问候不复述整段私事，位号与正文均转义',()=>{
  const {run}=fixture();
  run(`row('相助','thing',{...verified,subject:'<b>木契</b>'});
    row('构陷','plot',{subject:'夹层暗记'},A,C);
    row('交好','friend',{},A,D);
    sceneCtx={who:A,cast:[A],lines:[],ordinaryVisit:true};`);
  assert.match(run("buildSceneSystem(A,false,'陈贵人近来可好？')"),/帮了陈贵人/);
  assert.doesNotMatch(run("buildSceneSystem(A,false,'赏花可好？')"),/夹层暗记|帮了陈贵人|向容答应示好/);
  assert.doesNotMatch(run("buildSceneSystem(C,false,'谈谈柳妃？')"),/夹层暗记|构陷过|曾暗中/);
  assert.doesNotMatch(run('net()'),/<b>木契/);
  assert.match(run('net()'),/&lt;b&gt;木契/);
  assert.equal(run('P.memories(state,A,[D]).length'),2);
  assert.match(run('P.memories(state,A,[D])[0]'),/容答应/);
  assert.ok(run('brief(A,B).length')<250);
});
test('求援按当时是否已知发难人落账。晚查明的身份不回填给先前帮忙的人，婉拒也不算',()=>{
  for(const mode of ['已知','未知','迟知','拒绝']){
    const {run}=fixture();
    run(`const sc={id:'case-s',who:A,method:'allotment',severity:1,stage:'布子',clues:[]};
      state.schemes=[sc];openResponse(sc);sc.response.identified=${['已知','拒绝'].includes(mode)};
      state.relationships[C].value=${mode==='拒绝'?1:67};const a=askResponseAid(state,sc,C)`);
    assert.equal(run('a.points>0'),mode!=='拒绝');
    assert.equal(run('askResponseAid(state,sc,C)'),null);
    if(mode==='迟知')run('sc.response.identified=true');
    run('resolveResponse(sc);resolveResponse(sc)');
    assert.equal(run('known().length'),Number(mode==='已知'),mode);
    if(mode==='已知')assert.equal(run('pair(A,C).events[0].kind'),'反制');
  }
});
test('玩家布局只按原结算扣一次交情，未赢、目标无效、无盟约均不扣。私盟不会成为选择项',()=>{
  const {run,json}=fixture();
  run(`const item={id:'ledger',createdTurn:1,spyLeverage:{npc:A,quality:40,level:2,fact:'纸上有误'}};
    const goal={id:'bond',ally:B};state.spyLeverages=[item];
    row('作保','private');`);
  assert.equal(run('resolveLeverageLayout(state,item,goal)'),null);
  run(`row('作保','open',verified);const start=ties();
    layoutRoll=()=>({roll:0,won:true});const res=resolveLeverageLayout(state,item,goal);`);
  assert.ok(run('res.loss>0'));
  assert.deepEqual(json('ties()'),json('start.map(n=>n-res.loss)'));
  assert.equal(run('pair().events.filter(x=>x.kind==="离间").length'),1);
  assert.equal(run('resolveLeverageLayout(state,item,goal)'),null);
  assert.equal(run('known()[0].events[0].source'),'布局');
  run(`layoutRoll=()=>({roll:99,won:false});
    const second={...item,id:'ledger2'};state.spyLeverages=[second];
    state.factions=[{leader:A,members:[B],name:'西宫'}];
    const failed=resolveLeverageLayout(state,second,goal);`);
  assert.equal(run('failed.status'),'failure');
  assert.deepEqual(json('ties()'),json('start.map(n=>n-res.loss)'));
});

test('非合写近况按在册对象和实际行动落账，同旬双写只收一份。隐约不可从旁人的上下文、宫谱或来访由头得知',()=>{
  const {run,json}=fixture();
  run(`delete state.npcs[A].lifeArc;
    const step={topic:'信义',goal:'找回家中走失的老仆',fact:'柳妃替陈贵人找回老仆，送回铜牌。',
      observed:'柳妃把紫藤铜牌交还陈贵人。',others:[B],with:B,effect:'相助'};
    const act=(patch={},who=A)=>npcLifeApplyStep(who,{...step,...patch});`);
  for(const patch of ["{others:[]}","{with:C}","{fact:'柳妃在院里找到失落许久的旧物。'}","{effect:'背弃'}","{effect:'结盟'}"]){
    assert.equal(run('act('+patch+')'),false,patch);
    assert.equal(run('state.npcs[A].lifeArc'),undefined);
  }
  assert.equal(run('act()'),true);
  assert.equal(run("act({others:[A],with:A},B)"),false);
  assert.deepEqual(json('ties()'),[8,8]);
  assert.equal(run('pair().events.length'),1);
  assert.equal(run('pair().events[0].direct'),true);
  assert.match(run('brief(A,B)'),/紫藤铜牌/);
  assert.doesNotMatch(run('brief(A,B)'),/走失的老仆/);
  assert.doesNotMatch(run('brief(C,A)+brief(B,A)'),/紫藤铜牌|走失的老仆/);
  assert.match(run('bondTalkOptions(state,{who:A,lines:[]},A).facts[0].observed'),/紫藤铜牌/);
  assert.equal(run('state.npcs[B].lifeArc.rev'),undefined);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'柳妃把什么还给陈贵人',null,C))"),/紫藤铜牌/);
  assert.doesNotMatch(run('consortVisitReason(A).text'),/陈贵人/);
  assert.ok(run(`state.turn++;act({topic:'恩情',fact:'柳妃与陈贵人在竹林里约好互为后援。',observed:'两人交换紫竹密约。',effect:'结盟'})`));
  assert.equal(run('pair().ally'),true);
  assert.equal(run('state.npcs[A].lifeArc.observed'),'');
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'柳妃和陈贵人',null,C))"),/竹林|紫竹|援手/);
  assert.doesNotMatch(run('net()'),/立约|竹林|紫竹|盟友/);
  run('reload()');
  assert.equal(run('pair().ally'),true);
  assert.equal(run('known().length'),0);
  assert.doesNotMatch(run('consortVisitReason(A).text'),/陈贵人/);
});
test('同键换人无需等到下次读档。只有新发生的事改变来访由头，旧人情、旧约和双向亲疏立即失效',()=>{
  const {run,json}=fixture();
  run(`row('作保','old',verified);row('声援','old2',verified);`);
  assert.match(run('consortVisitReason(A).text'),/陈贵人/);
  run('state.npcs[B].realName="陈新月"');
  assert.deepEqual(json('ties()'),[0,0]);
  assert.equal(run('pair()'),null);
  assert.equal(run("row('还情','fake',{},B,A)"),undefined);
  run("row('交好','first',verified,B,A)");
  assert.deepEqual(json('ties()'),[8,8]);
  assert.equal(run('pair().ally'),false);
  assert.deepEqual(json('pair().owed'),[0,0]);
  assert.deepEqual(json('pair().events.map(e=>e.ref)'),['first']);
});
test('只见摩擦不能推出破盟。公开旧约保留来历，后经证实的背弃才改变盟友选项',()=>{
  const {run}=fixture();
  run(`row('作保','joint',verified);for(let i=0;i<8;i++){state.turn++;row('交好','have-tea-'+i,verified)}
    row('离间','story',verified);`);
  assert.equal(run('pair().seen.length'),4);
  assert.equal(run('known()[0].tag'),'盟友有隙');
  assert.match(run('net()'),/作保/);
  assert.equal(run("layoutAllies(state,A,'player').includes(B)"),true);
  run("row('背弃','change',verified)");
  assert.equal(run('known()[0].tag'),'反目');
  assert.equal(run("layoutAllies(state,A,'player').includes(B)"),false);
});
test('通用模型补丁不能写入暗账、双人关系、人物私档、应允或已知经过',()=>{
  const {run}=fixture();
  run(`row('交好','only');const baseline=JSON.stringify([state.npcLife,state.npcs[A].lifeArc,state.dialogueReceipts]);
    applyPatch({npcLife:{bonds:{}},'npcLife.bonds':{a:'伪造'},'npcs.柳妃.lifeArc.ties.陈贵人':40,
      npcs:{柳妃:{lifeArc:{ties:{陈贵人:40}}}},'dialogueReceipts.0':{kind:'bond'},dialogueReceipts:[{kind:'bond'}]});`);
  assert.equal(run('JSON.stringify([state.npcLife,state.npcs[A].lifeArc,state.dialogueReceipts])'),run('baseline'));
  assert.equal(run('known().length'),0);
});

test('借势回击必须对准已经发生的原案、受托者和递状者，拒绝伪造或已核销的往来依据',()=>{
  for(const patch of ['{}','{reaction:"隐忍"}','{backer:C}','{usedAgainstPlayer:true}','{turn:8}','{target:D}']){
    const {run}=fixture();
    run(`const previous={id:'布局-上案',reaction:'借势',turn:6,target:B,backer:A,...${patch}};
      state.layoutResults=[previous];
      const host={source:{type:'借势',id:'布局-上案',origin:B}};
      const sc={id:'counter',who:A,method:'allotment',severity:1,stage:'布子',clues:[]};
      state.schemes=[sc];`);
    assert.equal(run('pair()'),null);
    run('openResponse(sc,host);openResponse(sc,host)');
    assert.ok(run('sc.response'));
    assert.equal(run('pair()?.events.length||0'),Number(patch==='{}'),patch);
    if(patch==='{}'){
      assert.equal(run('pair().events[0].kind'),'相助');
      assert.equal(run('pair().events[0].ref'),'backer/布局-上案');
      assert.match(run('P.view(state,B,A).text'),/欠她人情/);
    }
    assert.equal(run('known().length'),0);
  }
});

test('对白按公开现称、本名和身份区分同姓妃嫔，未相识者及私事不送入身份表',()=>{
  const {run,json}=fixture();
  run(`state.npcs[B].name='柳贵人';state.npcs[B].realName='柳绮';state.npcs[D].name='柳答应';state.npcs[D].realName='柳雪';state.npcs[D].known=false;
    state.npcs[A].residence='长信宫';state.npcs[B].residence='甘泉宫';
    state.npcs[B].hidden={私事:'密室旧约'};
    sceneCtx={who:C,cast:[C],lines:[],ordinaryVisit:true};`);
  const identities=json('sceneConsortIdentities(state,new Set([B]))');
  assert.deepEqual(identities.map(r=>[r.id,r.现称,r.本名,r.位份]),[['柳妃','柳妃','柳晴','妃'],['陈贵人','柳贵人','柳绮','贵人']]);
  assert.doesNotMatch(JSON.stringify(identities),/柳雪|密室旧约/);
  const prompt=run("buildSceneSystem(C,false,'柳贵人是否愿意帮忙？')");
  assert.match(prompt,/consortIdentities.*柳绮/);
  assert.match(prompt,/同姓但不同位份或本名者是不同人/);
  assert.doesNotMatch(prompt,/柳雪|密室旧约/);
});
