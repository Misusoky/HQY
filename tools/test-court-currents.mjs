import {legacyOpenings} from './legacy-court-fixtures.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const sources=['content','rules','storage','model','ui','game','scroll-stories','destiny-scenes','life-endings','life-card','butterfly-chronicle']
  .map(name=>new vm.Script(readFileSync('js/'+name+'.js','utf8'),{filename:name+'.js'}));
function game(){
  const elements=new Map();
  const get=id=>{
    if(!elements.has(id))elements.set(id,{style:{},innerHTML:'',classList:{add(){},remove(){},contains(){return false}},
      insertAdjacentHTML(_side,html){this.innerHTML+=html},focus(){},removeAttribute(){},showModal(){this.open=true}});
    return elements.get(id);
  };
  const context=vm.createContext({console,navigator:{},setTimeout(){},window:{addEventListener(){}},
    location:{search:'',hostname:'dev.hongqiangyin-preview.pages.dev'},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get,querySelectorAll:()=>[],getElementById:get},
    localStorage:{getItem(){return null},setItem(k,v){this[k]=v}},$:get});
  for(const src of sources)src.runInContext(context);
  const run=code=>vm.runInContext(code,context);
  run(legacyOpenings);
  run(`
    const consort=(name,rank,favor,fear,faction,ties={})=>({name,rank:rankWithGrade(rank),favor,fear,faction,known:true,lifeArc:{ties}});
    state={turn:0,time:{year:1,month:2,xun:'上旬'},energy:100,system:{},world:{residence:'清宁殿'},
      protagonist:{rank:'嫔',name:'令仪',attributes:{忌惮:20,体质:60}},relationships:{皇帝:{type:'宠爱',value:10},李贵人:{type:'好感',value:76}},
      npcs:{王贵妃:consort('王贵妃','贵妃',55,82,'西宫',{赵妃:-18}),赵妃:consort('赵妃','妃',90,62,'东宫'),
        李贵人:consort('李贵人','贵人',18,30,'东宫',{赵妃:12}),周答应:consort('周答应','答应',10,15,'西宫')},
      schemes:[],plots:[],pending:[],factions:[],npcMeets:{李贵人:7}};
    state.npcs.王贵妃.lifeArc.office='宴仪协理';
    const calls=[],notes=[];
    callModel=(...args)=>{calls.push(args);throw Error('旬推演不应请求模型')};
    UI.flashDeltas=()=>{};syncActionState=()=>{};persistCurrent=()=>true;saveActionProgress=()=>true;
    UI.openNativePopup=el=>el.showModal();
    const readNews=()=>npcLifeReadNews(npcLifeReadyNews());
    function go(target,read=true){
      while(state.turn<target){
        const before=xunSerial(state.time);
        state.time=advanceTime(state.time,fastPace(state));state.turn++;
        paceRememberDate(state,before);
        tickCourtRivalCase();tickCourtRivalCase();
        if(read)readNews();
      }
    }
    const current=()=>courtCurrents().at(-1);
    const steps=()=>current().trail.map(r=>r.title).join(' ');
    const facts=(who='赵妃')=>Object.values(state.npcs[who].activityByXun||{}).flat();
    const clue=(who='赵妃')=>facts(who).filter(r=>r.storyKey?.endsWith('/summons'));
    const cue=(who='李贵人',question='上次的急召，后来查到什么了？')=>courtPrivateCue(who,question);
    const say=(c,name='李贵人',s=c.row.tip.line)=>hearCourtCue(c,[{who:'npc',name,text:s}]);
    const act=(s,id)=>commitCourtMove(planCourtMove(s,id));
  `);
  return run;
}

test('不插手也会争印、结盟、告发、反击、失势，复读公报或读档不过账两次',()=>{
  const r=game();
  r('go(2,false)');
  assert.equal(r('steps()'),'争印');
  assert.equal(r('current().actor'),'王贵妃');
  assert.equal(r('current().victim'),'赵妃');
  assert.equal(r('current().witness'),'李贵人');
  assert.equal(r('facts().length'),0);
  const before=r('JSON.stringify(state)');
  assert.match(r('UI.sheetPreviewLedger()'),/公报未读/);
  assert.equal(r('JSON.stringify(state)'),before);
  assert.equal(r('facts().length'),0);
  r('readNews();readNews();go(3)');
  assert.equal(r("courtTie('赵妃','李贵人')"),10);
  r('go(4);say(cue("李贵人","请印书呢？"));go(6)');
  assert.equal(r('steps()'),'争印 结盟 告发 反击 失势');
  assert.equal(r('state.npcs.王贵妃.favor'),45);
  assert.equal(r('state.npcs.王贵妃.fear'),66);
  assert.equal(r('state.npcs.王贵妃.lifeArc.office'),undefined);
  assert.equal(r('state.npcs.王贵妃.courtOfficeBar'),true);
  assert.equal(r('npcLifeRestricted(state.npcs.王贵妃)'),true);
  assert.equal(r('facts().filter(x=>x.storyKey.endsWith("/splice")).length'),1);
  assert.ok(r('facts().some(x=>x.corrected&&x.proof)'));
  r('state=normalizeState(JSON.parse(JSON.stringify(state)));tickCourtRivalCase()');
  assert.equal(r('current().trail.length'),5);
  assert.equal(r('state.npcs.王贵妃.favor'),45);
  assert.equal(r('calls.length'),0);
  assert.match(r('UI.sheetPreviewLedger()'),/王贵妃换页构陷/);
  assert.match(r('UI.sheetPreviewLedger()'),/传闻已核实/);
  r("location.hostname='hongqiangyin-preview.pages.dev'");
  assert.equal(r('UI.sheetPreviewLedger()'),'');
});

test('高宠妃嫔身故后隔旬私访，只有经手人亲口说过的话进档，实证在原日订正',()=>{
  const r=game();
  r('go(11)');
  assert.equal(r('steps()'),'夺钥 封门 薨逝');
  assert.equal(r('state.npcs.赵妃.dead'),true);
  assert.equal(r('current().inquest.level'),2);
  assert.equal(r('current().inquest.favor'),90);
  assert.match(r('UI.sheetNpcs()'),/故人/);
  assert.match(r('UI.sheetNpcDetail("赵妃")'),/猝然薨逝/);
  assert.doesNotMatch(r('UI.sheetNpcDetail("赵妃")'),/求师|拜访/);
  r('go(12);var tip1=cue()');
  assert.ok(r('tip1'));
  assert.match(r('current().trail.at(-1).notice'),/皇帝过问/);
  assert.doesNotMatch(r('JSON.stringify(compactState(state))+courtAftermathBrief()'),/二更|涂掉|私嘱|夜传宫中密议/);
  assert.equal(r('clue().length'),0);
  assert.equal(r('cue("王贵妃")'),undefined);
  r('state.relationships.李贵人.value=40');
  assert.equal(r('cue()'),undefined);
  assert.equal(r('say(tip1)'),false);
  r('state.relationships.李贵人.value=76');
  assert.equal(r('say(tip1,"周答应")'),false);
  assert.equal(r('say(tip1,"李贵人","只问天气。")'),false);
  assert.equal(r('say(tip1,"李贵人",tip1.row.tip.line+"？")'),false);
  assert.equal(r('hearCourtCue(tip1,[{who:"narr",text:tip1.row.tip.line}])'),false);
  assert.equal(r('say(tip1)'),true);
  assert.equal(r('say(tip1)'),false);
  assert.equal(r('clue()[0].source'),'传闻');
  const serial=r('xunSerial(state.time)');
  r('state=normalizeState(JSON.parse(JSON.stringify(state)));go(13);var tip2=cue()');
  assert.equal(r('clue().length'),1);
  assert.equal(r('clue()[0].proof'),false);
  assert.match(r('courtCueBrief(tip2)'),/上次本人已对主控说过/);
  assert.doesNotMatch(r('UI.sheetNpcDetail("赵妃")'),/两簿都记/);
  assert.equal(r('say(tip2)'),true);
  for(const id of ['赵妃','李贵人']){
    assert.equal(r('clue("'+id+'").length'),1);
    assert.ok(r('state.npcs.'+id+'.activityByXun['+serial+'].some(x=>x.proof&&x.corrected&&x.earlier.includes("跟诊"))'));
    assert.match(r('UI.sheetNpcDetail("'+id+'")'),/两簿都记/);
  }
  assert.equal(r('clue("王贵妃").length'),0);
  r('go(15)');
  assert.equal(r('steps()'),'夺钥 封门 薨逝 过问 覆核 追查 处分');
  assert.equal(r("npcStoryExit(state,'周答应')"),'冷宫');
  assert.match(r('current().trail.at(-1).notice'),/存疑/);
  assert.equal(r('calls.length'),0);
});

test('突发身故按当时宠爱和忌惮分级，低势也复核，只有时辰没有凶手就不定罪',()=>{
  for(const [favor,fear,level] of [[0,0,0],[32,4,1],[6,86,2],[83,4,2]]){
    const r=game();
    r('Object.assign(state.npcs.赵妃,{favor:'+favor+',fear:'+fear+'});markNpcVitalityDeath("赵妃",state.npcs.赵妃);recordCourtDeath("赵妃")');
    assert.equal(r('courtCurrents().length'),1);
    assert.equal(r('current().inquest.level'),level);
    r('state.npcs.赵妃.favor=100;go(3)');
    if(level===2){assert.match(r('steps()'),/追查$/);r('go(4)')}
    assert.match(r('steps()'),/薨逝 过问 覆核 (追查 )?悬案/);
    assert.equal(r('state.npcs.王贵妃.favor'),55);
    assert.equal(r('clue().length'),0);
  }
});

test('自由递话和当面提醒能拦下落押，问一句、转述、否认和草拟均不算动手',()=>{
  for(const [input,listener] of [['托人给赵妃递一句话，请印书上千万不要签字。',''],['姐姐，千万别在请印书上留花押。','赵妃']]){
    const r=game();
    r('go(2)');
    for(const s of ['赵妃在请印书上签过字吗？','如果我递话提醒赵妃别落花押','我不打算给赵妃递话，小心请印书','让人给赵妃递话，催她签字','不要给赵妃递话叫她别签请印书','她说她要提醒赵妃别落花押']){
      assert.equal(r('planCourtMove('+JSON.stringify(s)+')'),undefined,s);
    }
    const plan='planCourtMove('+JSON.stringify(input)+','+JSON.stringify(listener)+')';
    r('var planned='+plan);
    assert.equal(r('current().trail.length'),1);
    assert.match(r('commitCourtMove(planned)'),listener?/当面的示警/:/警信/);
    assert.match(r('UI.sheetPreviewLedger()'),/拒绝合署/);
    assert.equal(r('commitCourtMove(planned)'),'');
    r('go(6)');
    assert.equal(r('steps()'),'争印 你出手 拒署');
    assert.equal(r('state.npcs.王贵妃.favor'),55);
    assert.match(r('UI.sheetPreviewLedger()'),/你的示警/);
  }
});

test('毁底稿或威胁证人会截断证据，保住底稿再封口仍能翻案；碰封条被识破只扣一次',()=>{
  for(const input of ['潜入书房，把骑缝底稿烧了','威胁李贵人不许出面作证']){
    const r=game();
    r('go(3)');
    for(const s of ['没有毁掉底稿','不要把骑缝底稿烧了','别动底稿','等下旬再说','听说她烧了底稿','我想把底稿烧了','把底稿烧了会怎样？','她把底稿烧了','担心有人撕掉底稿','别叫她毁掉底稿']){
      assert.equal(r('planCourtMove('+JSON.stringify(s)+')'),undefined,s);
    }
    assert.equal(r('planCourtMove("我已烧了底稿","周答应")'),undefined);
    assert.ok(r('act('+JSON.stringify(input)+')'));
    r('go(6)');
    assert.match(r('steps()'),/悬印$/);
    assert.equal(r('state.npcs.王贵妃.lifeArc.office'),'宴仪协理');
  }
  const r=game();
  r('go(3);act("当场封存请印书的底稿","李贵人")');
  assert.match(r('act("再把底稿烧了")'),/指认/);
  assert.equal(r('act("烧掉底稿")'),'');
  assert.equal(r('mlFavor(state)'),2);
  assert.equal(r('state.protagonist.attributes.忌惮'),15);
  r('act("收买李贵人让她改口");go(6)');
  assert.match(r('steps()'),/失势$/);
  assert.match(r('current().trail.at(-2).notice'),/你封存的底稿/);
});

test('玩家说清保全证物的用意，不会把想防住的事反过来办了',()=>{
  const r=game();
  r('go(3)');
  const protect='把底稿封好，千万别让她烧了。';
  assert.equal(r('planCourtMove("从她手里夺过底稿烧了").key'),'destroy');
  assert.match(r('act('+JSON.stringify(protect)+')'),/合封/);
  assert.equal(r('current().trail.at(-1).input'),protect);
  assert.ok(!r('current().moves.destroy'));
  r('go(6)');
  assert.match(r('steps()'),/失势$/);
});

test('医官走侧门能救人；事后毁证只留悬案，不能凭猜测打人入冷宫',()=>{
  const first=game();
  first('go(10)');
  assert.match(first('act("求御前发通行令，带太医从侧门进去")'),/太医/);
  first('go(15)');
  assert.match(first('steps()'),/解禁$/);
  assert.ok(!first('state.npcs.赵妃.dead'));
  assert.ok(!first('current().inquest'));
  const next=game();
  next('go(12);act("把值门簿动了手脚");go(15)');
  assert.match(next('steps()'),/悬案$/);
  assert.equal(next('current().inquest.verified'),false);
  assert.equal(next('npcLifeEligible("周答应")'),true);
});

test('宫斗败局依实际后果扣两项，宠爱 −10 与忌惮 0 仍未越线，冷宫与毒汤可跨读档',()=>{
  const r=game();
  r('courtDefeat("小过",20,20)');
  assert.equal(r('mlFavor(state)'),-10);
  assert.equal(r('courtDetained()'),false);
  assert.equal(r('state.protagonist.attributes.忌惮'),0);
  assert.equal(r('state.butterflyEnd'),undefined);
  r('courtDefeat("经查有罪",1,0);Game.backHome();state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(r('mlFavor(state)'),-11);
  assert.equal(r('courtInExile()'),true);
  assert.equal(r('state.location'),'冷宫');
  assert.equal(r('Game.homeLocation()'),'冷宫');
  assert.equal(r('courtDetained()'),true);
  assert.match(r('UI.sheetPreviewLedger()'),/经查有罪/);
  r('courtDefeat("伪证败露",4,1);fearTick();clampStateAttrs();state=normalizeState(JSON.parse(JSON.stringify(state)));Game.showCourtEnding()');
  assert.equal(r('state.protagonist.attributes.忌惮'),-1);
  assert.equal(r('phase'),'DREAM_END');
  assert.match(r('document.getElementById("butterflyEndingText").textContent'),/伪证败露.*一个也没伸手/);
  assert.equal(r('ButterflyChronicle.wake()'),true);
  assert.match(r('document.getElementById("butterflyEndingText").textContent'),/毒汤/);
  r('Game.advanceXun();applyPatch({"protagonist.attributes.忌惮":99})');
  assert.equal(r('state.turn'),0);
  assert.equal(r('state.protagonist.attributes.忌惮'),-1);
});

test('受害人当面被罚和自己布局败露都只扣一笔，未决和处罚旁人不能算主控输',()=>{
  const r=game();
  r('var sc={who:"王贵妃",target:"恩宠",severity:2,methodName:"构陷"};resolveSchemeByModel(sc,"lose");resolveSchemeByModel(sc,"lose")');
  assert.equal(r('mlFavor(state)'),-4);
  assert.equal(r('state.protagonist.attributes.忌惮'),17);
  assert.equal(r('state.npcLife.downfall.log.length'),1);
  assert.equal(r('schemeSettlementResult({schemeOutcome:"lose",schemeEvidence:"皇帝当场罚俸王贵妃",narrative:"皇帝当场罚俸王贵妃"},[])'),'pending');
  r('var payload={changes:["忌惮 +5","宠爱 +5"],statePatch:{relationships:{皇帝:{value:88,type:"宠爱"}},protagonist:{attributes:{忌惮:88}},"relationships.皇帝.value":90,"protagonist.attributes.忌惮":99}};keepCourtSettlement(payload);applyPatch(payload.statePatch)');
  assert.equal(r('mlFavor(state)'),-4);
  assert.equal(r('state.protagonist.attributes.忌惮'),17);
});

test('私访验证说话人、关系与实质内容，语气不同也能认，席间、引述和没说出口的元数据均不算',()=>{
  const r=game();
  r('go(12);var heard=cue();Game.bubble=(_kind,_n,text)=>notes.push(text)');
  assert.equal(r('cue("李贵人","今日的茶好吃吗？")'),undefined);
  assert.equal(r('say(heard,"李贵人","（听跟诊的说，太医二更就叩过门了。）")'),false);
  assert.equal(r('say(heard,"李贵人","听跟诊的说，太医二更就叩过门了，是误传。")'),false);
  assert.equal(r('say(heard,"李贵人","太医二更来过。")'),false);
  r(`
    sceneCtx={who:'李贵人',banquet:{},lines:[{who:'npc',name:'李贵人',text:heard.row.tip.line}]};
    Game.hearCourtVisit(heard,0);sceneCtx.banquet=null;
    sceneCtx.cast=['李贵人','周答应'];Game.hearCourtVisit(heard,0);
    sceneCtx.cast=['李贵人','赵妃'];
    if(!Game.aloneWithCourtWitness(sceneCtx,'李贵人'))throw Error('提到已故者不等于有旁人在场');
    sceneCtx.lines.unshift({who:'npc',name:'周答应',text:'我也在呢。'});
    Game.hearCourtVisit(heard,0);
    sceneCtx.lines=[{who:'npc',name:'李贵人',text:'今日只说些闲话。'}];
    Game.recordNpcRumor({npcRumor:{speaker:'李贵人',who:'赵妃',text:heard.row.tip.line,quote:heard.row.tip.line}},null,{},0);
  `);
  assert.equal(r('clue().length'),0);
  assert.equal(r('notes.length'),0);
  assert.equal(r('say(heard,"李贵人","听随诊的药童说，太医早在二更就到门外了。")'),true);
  assert.match(r('clue()[0].text'),/随诊的药童/);
  assert.doesNotMatch(r('JSON.stringify(compactState(state))'),/跟诊的说|随诊的药童/);
  r('go(13);var checked=cue()');
  assert.equal(r('say(checked,"李贵人","我也听说，太医二更叩门，三更开门。")'),false);
  assert.equal(r('say(checked,"李贵人","我也听说，两簿都记着二更叩门，三更才放太医进去。")'),false);
  assert.equal(r('say(checked,"李贵人","两本簿子都对过了，太医在二更叩了门，三更才放进去。")'),true);
  assert.equal(r('clue()[0].proof'),true);
});

test('故人只可追述，不能出场、发新信、再因报喜吃醋或充当新案证人',()=>{
  const r=game();
  r("go(11);state.relationships.赵妃={type:'好感',value:-50};state.npcs.赵妃.profile={traits:['多疑','好胜']}");
  assert.equal(r("pregnancyEnvy().some(e=>e.who==='赵妃')"),false);
  assert.match(r("guardExitedStory({narrative:'赵妃身故当晚的急召已经找到了。'},state).narrative"),/急召/);
  assert.doesNotMatch(r("guardExitedStory({narrative:'赵妃身故后又走进殿里。赵妃派人传话。'},state).narrative"),/赵妃/);
  assert.match(r("guardExitedStory({narrative:'赵妃去世那晚，太医三更才进门。'},state).narrative"),/太医三更才进门/);
  assert.equal(r("guardExitedStory({scene:{who:'赵妃',line:'请坐。'}},state)._exitBlocked"),true);
  assert.ok(!r("courtContenders().includes('赵妃')"));
});

test('同一行动只能在所属档和当时证物状态下执行，幕后绝不能替玩家下令',()=>{
  const r=game();
  r('go(3);var old=planCourtMove("烧掉请印书底稿");act("先抄下骑缝底稿")');
  assert.equal(r('commitCourtMove(old)'),'');
  r('var late=planCourtMove("烧掉请印书底稿");state=JSON.parse(JSON.stringify(state))');
  assert.equal(r('commitCourtMove(late)'),'');
  r('applyPatch({"npcLife.currents":[],"npcLife.downfall.cold":true,"butterflyEnd.id":"poison","npcs.赵妃.dead":true});go(6)');
  assert.equal(r('steps()'),'争印 结盟 你出手 告发 反击 失势');
  assert.equal(r('courtInExile()'),false);
  assert.ok(!r('state.butterflyEnd||state.npcs.赵妃.dead'));
});

test('没有活证人时不得借她的口定罪，案中人退场或有孕也会止争',()=>{
  const r=game();
  r('go(9);state.npcs.李贵人.dead=true;go(15)');
  assert.equal(r('steps()'),'夺钥 封门 薨逝 过问 覆核 追查 悬案');
  assert.doesNotMatch(r('JSON.stringify(current().trail.slice(1))'),/李贵人/);
  assert.equal(r('npcLifeEligible("周答应")'),true);
  const other=game();
  other('go(4);state.npcs.赵妃.lifeArc.pregnancy={month:1};go(6)');
  assert.match(other('steps()'),/中止$/);
  assert.equal(other('state.npcs.王贵妃.favor'),55);
});

test('旧档过期的发难先给整旬，快进与帝王本名仍只按预告追银一次，收场改口不能定罪',()=>{
  const r=game();
  r(`state.world.emperor={name:'萧承安'};delete state.relationships.皇帝;
    state.relationships.萧承安={type:'宠爱',value:-5};state.fastPace=true;state.protagonist.silver=40;
    state.schemes.push({id:'miss',who:'王贵妃',methodName:'冒领',stage:'发难',target:'财物',severity:1,firedTurn:0});
    state.turn=1;schemeTick();schemeTick()`);
  assert.equal(r('pendingResponse().id'),'miss');
  assert.equal(r('pendingResponse().firedTurn'),1);
  assert.equal(r('state.protagonist.silver'),40);
  assert.equal(r('state.npcLife.news.filter(x=>x.kind==="暗流/待应对").length'),1);
  r('const incoming=pendingResponse();layoutRoll=()=>({won:true,roll:0});resolveResponse(incoming);resolveResponse(incoming)');
  assert.equal(r('state.protagonist.silver'),36);
  assert.equal(r('mlFavor(state)'),-5);
  assert.equal(r('state.protagonist.attributes.忌惮'),20);
  assert.equal(r('state.npcs.王贵妃.fear'),84);
  r('state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(r('mlFavor(state)'),-5);
  assert.equal(r('state.protagonist.silver'),36);
  assert.equal(r('layoutReceipt(state,"miss").effect'),'发难者忌惮 +2 · 银两 −4');
  assert.equal(r('pendingResponse()'),undefined);
  assert.equal(r('schemeSettlementResult({schemeOutcome:"lose",schemeEvidence:"管事当场揭穿你在布局",narrative:"管事当场揭穿你在布局"},[],{npc:"王贵妃"})'),'pending');
});

test('主动布局确被当面揭穿，只结算一次；真实把柄也会被反咬',()=>{
  const r=game();
  r(`state.spyLeverages=[{id:'lead',t:'王贵妃旧事',createdTurn:0,spyLeverage:{npc:'王贵妃',fact:'见过她的亲笔信',goal:'当场撤回指控'}}];
    const item=spyLeverageRows()[0],proof='管事当场揭穿你在布局';
    sceneCtx={who:'王贵妃',intrigue:{key:pendingKey(item),...item.spyLeverage},lines:[{who:'npc',name:'王贵妃',text:proof}]};
    Game.bubble=(_kind,_n,text)=>notes.push(text);UI.updateStatusbar=()=>{};logXunAction=()=>{};
    for(let i=0;i<2;i++)Game.finishPlayerIntrigue({schemeOutcome:'lose',schemeEvidence:proof},sceneCtx.lines);`);
  assert.equal(r('mlFavor(state)'),10);
  assert.equal(r('state.protagonist.attributes.忌惮'),18);
  assert.equal(r('state.npcs.王贵妃.fear'),84);
  assert.equal(r('state.relationships.王贵妃.value'),-1);
  assert.equal(r('spyLeverageRows().length'),0);
  assert.equal(r('state.layoutResults.length'),1);
  assert.equal(r('state.layoutResults[0].effect'),'王贵妃忌惮 +2 · 主控忌惮 −2 · 对主控好感 −1');
  assert.match(r('notes.join(" ")'),/布局被反击.*忌惮 −2/);
  assert.doesNotMatch(r('courtCrisisAftermath()'),/近日主控失势/);
  r('go(3)');
  assert.doesNotMatch(r('courtCrisisAftermath()'),/近日主控失势/);
});

test('公报指控仍待核，快进中从原日期追到构陷或存疑，旧档未读不提前改写',()=>{
  for(const hide of [false,true]){
    const r=game();
    r('state.fastPace=true;go(3)');
    if(hide)r('act("烧掉请印书底稿")');
    r(`go(4);var claim=()=>facts().find(e=>e.claim),at=xunSerial(state.time);`);
    assert.equal(r('claim().claim'),'指控待核');
    assert.equal(r('claim().proof'),false);
    r('go(5);go(6,false);state=normalizeState(JSON.parse(JSON.stringify(state)))');
    assert.equal(r('claim().claim'),'指控待核');
    r('readNews();readNews()');
    assert.equal(r('claim().claim'),hide?'指控未坐实':'构陷已查实');
    assert.equal(r('facts().filter(e=>e.claim).length'),1);
    assert.equal(r("npcActivityTimeline('赵妃').find(x=>x.entries.includes(claim())).serial===at"),true);
    assert.match(r('UI.sheetNpcDetail("赵妃")'),hide?/指控未坐实/:/构陷已查实/);
  }
});

test('证据不全时保留续闻和原传闻，私访时机只显示在内测暗流账',()=>{
  const r=game();
  r('go(12)');
  assert.match(r('UI.sheetPreviewLedger()'),/未听 · 可私访/);
  r('state.relationships.李贵人.value=30');
  assert.match(r('UI.sheetPreviewLedger()'),/未听 · 需亲厚/);
  r('state.relationships.李贵人.value=76;say(cue());act("撕掉急召存根");go(13);var changed=cue()');
  assert.equal(r('say(changed,"李贵人","听随诊的药童说，太医早在二更就到门外了。")'),false);
  assert.equal(r('say(changed)'),true);
  assert.equal(r('clue().length'),1);
  assert.equal(r('clue()[0].proof'),false);
  assert.match(r('UI.sheetNpcDetail("赵妃")'),/少了记时辰.*仍存疑.*跟诊/);
  assert.match(r('UI.sheetPreviewLedger()'),/第14旬已听 · 传闻/);
  r('go(15)');
  assert.match(r('steps()'),/悬案$/);
});

test('已触发毒汤时收场即封住自动档，无须再点继续',async()=>{
  const r=game();
  r(`phase='EVENT_CHOICE';saveActionProgress=force=>notes.push([force,state.butterflyEnd?.id]);
    queueActionAutosave();courtDefeat('伪证被拆穿',12,21);queueActionAutosave()`);
  await Promise.resolve();
  assert.equal(r('JSON.stringify(notes)'),'[[true,"poison"]]');
});

test('处分和识破要指向主控，不因她查出别人的罪或听到推测而受罚',()=>{
  const r=game();
  r(`const verdict=text=>schemeSettlementResult({schemeOutcome:'lose',schemeEvidence:text},[{who:'narr',text}])`);
  for(const text of ['令仪被当场罚俸三个月','皇帝罚了你三个月的俸禄','你被太后下旨禁足','你的圈套被太后当众识破','皇帝当场没收了你的私印','皇后看穿了你的计谋','皇帝即刻将你禁足']){
    assert.equal(r('verdict('+JSON.stringify(text)+')'),'lose',text);
  }
  for(const text of ['你当场揭穿王贵妃的布局','你当众罚俸王贵妃','皇帝降位你身边的妃嫔','你当场没收了王贵妃的私印','王贵妃被当场罚俸，你在旁边看着','传闻皇后看穿了你的计谋','你宫里的掌事被当场罚俸','她威胁要将你禁足']){
    assert.equal(r('verdict('+JSON.stringify(text)+')'),'pending',text);
  }
});

test('同一人平反才会顺查议储疏，提前提醒后下案不会引用未发生过的平反',()=>{
  const r=game();
  r('go(9)');
  assert.equal(r('current().origin===courtCurrents()[0].id'),true);
  assert.match(r('current().trail[0].notice'),/洗清.*进来.*东西两道门/);
  assert.match(r('UI.sheetPreviewLedger()'),/前情.*平反/);
  const other=game();
  other("go(2);act('叮嘱赵妃千万别在请印书上落款');go(9)");
  assert.equal(other('courtCurrents()[0].trail.at(-1).title'),'拒署');
  assert.equal(other('current().origin'),undefined);
  assert.doesNotMatch(other('current().trail[0].notice'),/洗清/);
});

test('同一份旧怨里，有门路的盟友会自主引医，势弱者会藏下不敢递呈的手令',()=>{
  const saved=game();
  saved('go(9);state.npcs.李贵人.favor=52;go(12)');
  assert.match(saved('steps()'),/封门 解禁$/);
  assert.match(saved('current().trail.at(-1).notice'),/李贵人替赵妃/);
  assert.ok(!saved('state.npcs.赵妃.dead'));
  assert.equal(saved('state.npcs.周答应.courtOfficeBar'),true);
  for(const protect of [false,true]){
    const r=game();
    r('go(9);state.npcs.周答应.fear=90;go(12)');
    assert.match(r("current().trail.find(row=>row.title==='薨逝').fact"),/李贵人怕周答应势大/);
    assert.doesNotMatch(r("JSON.stringify(facts())"),/没敢再往御前告急/);
    if(protect)assert.match(r("act('封存急召存根')"),/守卫署了花押/);
    r('go(15)');
    assert.equal(r('current().inquest.verified'),true);
    assert.equal(r('current().inquest.order'),protect);
    assert.match(r('steps()'),protect?/处分$/:/悬案$/);
    assert.match(r('current().trail.at(-2).fact'),protect?/你封的副本/:/报复/);
    assert.equal(r("npcStoryExit(state,'周答应')"),protect?'冷宫':'');
    if(!protect)assert.doesNotMatch(r('JSON.stringify(facts())'),/事后报复|藏了起来/);
  }
});

test('主控、掌宴妃嫔或主事退场当时交还在手差事，散席旧账和无关承诺不动',()=>{
  const r=game();
  r(`state.protagonist.rank=rankWithGrade('贵妃');
    state.palaceOffice={name:'份例核查'};state.pending=[{id:'别的事',t:'给家里回信',touch:0}];
    state.feastOffice={holder:FEAST_ME,job:{host:FEAST_ME,lead:'王贵妃',second:'赵妃',serial:xunSerial(state.time)},last:{host:FEAST_ME,result:'办妥了',offer:true}};
    feastPromises(feastJob());courtDefeat('构陷未能翻案',21,3);
    state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  assert.equal(r('courtInExile()'),true);
  assert.equal(r('nightSummonAllowed()'),false);
  assert.equal(r('feastHolder()'),'尚仪局');
  assert.equal(r('feastQualified(FEAST_ME)'),false);
  assert.equal(r('auditAuthority()'),'');
  assert.equal(r('feastJob().host'),'尚仪局');
  assert.equal(r('state.feastOffice.last.offer'),false);
  assert.equal(r('state.feastOffice.last.result'),'办妥了');
  assert.equal(r("state.pending.filter(feastDutyPending).length"),0);
  assert.equal(r("state.pending.some(x=>x.id==='别的事')"),true);
  const other=game();
  other(`state.feastOffice={holder:'王贵妃',job:{host:'王贵妃',lead:'赵妃',serial:xunSerial(state.time)}};
    markNpcVitalityDeath('赵妃',state.npcs.赵妃)`);
  assert.equal(other('feastJob().lead'),'');
  assert.equal(other('feastHolder()'),'王贵妃');
  other("applyVerifiedCourtImpact({npc:'王贵妃',level:2})");
  assert.equal(other('feastJob().host'),'尚仪局');
  assert.equal(other('state.feastOffice.holder'),'尚仪局');
});

test('平常旬报只沿用已经公开的短题，隔旬仍能认出誊录人，拜访过当旬就不能再约',()=>{
  const r=game();
  r('UI.markHtml=x=>x;go(2,false);UI.showPalaceNews(npcLifeReadyNews())');
  const text=()=>r("$('#palaceNewsBody').innerHTML");
  assert.match(text(),/court-subject">协理印/);
  assert.doesNotMatch(text(),/换页|议储|构陷|预计|先拿到/);
  assert.equal(r('facts().length'),0);
  r('readNews();go(8);go(9,false);UI.showPalaceNews(npcLifeReadyNews())');
  assert.match(text(),/court-subject">宫门钥牌/);
  assert.doesNotMatch(text(),/三更|阻医|涂掉|薨逝|私配/);
  r('readNews();go(12);state.xunBook={turn:12,visits:["李贵人"]}');
  assert.match(r('UI.sheetPreviewLedger()'),/未听 · 本旬已拜访/);
  r('go(13,false);UI.showPalaceNews(npcLifeReadyNews())');
  assert.match(text(),/宫门钥牌.*李贵人把两本簿子/);
  assert.doesNotMatch(text(),/二更|私嘱|手令藏/);
  assert.equal(r('clue().length'),0);
  r('readNews()');
  assert.match(r('UI.sheetPreviewLedger()'),/未听 · 可私访/);
  assert.equal(r('clue().length'),0);
});
