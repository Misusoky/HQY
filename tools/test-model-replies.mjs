import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

function fixture(){
  const events={},nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',hidden:['#chatMiaoMenu','#chatInter','#chatStrategyMenu'].includes(id),contains(target){return this===target},setAttribute(k,v){this[k]=v},classList:{add(){},remove(){}}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({window:{addEventListener(){}},document:{addEventListener(type,fn){events[type]=fn},querySelector:get},
    navigator:{},location:{search:'',protocol:'file:'},localStorage:{getItem(){return null}},
    UI:{markHtml:s=>s,isEmperorId:()=>false},setTimeout(){},$:get,console,AbortController});
  const run=s=>vm.runInContext(s,ctx);
  for(const f of ['js/content.js','js/rules.js','js/game.js'])run(readFileSync(f,'utf8'));
  run(`state={turn:1,time:{},protagonist:{rank:'从二品贤妃'},npcs:{皇后:{rank:'正一品皇后'}}};
    Game.renderActChip=()=>{};
    sceneCtx={who:'皇后',round:1,lines:[{who:'npc',text:'本宫听说，御前那封家书的章程，是你拟的？'}],
      displayTalk:{who:'皇后',reply:'由前端编造的话，不应出现。'}};`);
  return {run,get,events,nodes};
}

function strategyFixture(){
  const f=fixture(),{run}=f;
  f.get('#chatInput').focus=()=>{};
  run(readFileSync('js/model.js','utf8'));
  run(`state.protagonist.name='明妆';
    Object.assign(state.npcs.皇后,{known:true,profile:{traits:['多疑']},hidden:{真实性情:'未公开性情'},lifeArc:{observed:'未读近况'}});
    sceneCtx.meta={when:'入夜',where:'廊下'};
    sceneCtx.intrigue={npc:'皇后',goal:'请她收回旧话',fact:'私下所见的签押',privatePlan:'先问清交班时辰',
      evidence:[{title:'交割簿',text:'未上屏的旁证细节'}],pressure:{roll:33},courtRuling:'未宣读的判词'};
    const calls=[],notes=[],sent=[];
    toast=text=>notes.push(text);
    Game.bubble=()=>{throw Error('拟稿不能进入对白')};
    Game.sceneRound=text=>sent.push(text);
    let reply='{"reply":"娘娘可记得那日是谁当值？"}';
    callModel=async(msg,opts)=>{calls.push({msg,opts});return reply};
    Game.renderSceneOpts([]);`);
  return f;
}

test('锦囊只在本场有效的谋划或冲突中出现，普通对白、旧案和幕后排程不触发',async()=>{
  const {run,get}=strategyFixture();
  const shown=src=>{
    run(src+';Game.renderSceneOpts([])');
    return get('#chatOpts').innerHTML.includes('id="chatStrategyTrigger"');
  };
  assert.ok(shown(''));
  assert.ok(!shown('sceneCtx.intrigue.settled=true'));
  assert.ok(!shown(`delete sceneCtx.intrigue;sceneCtx.lines.push({who:'me',text:'布局、对质、借刀杀人'});
    sceneCtx.courtVisit=true;sceneCtx.lifeMeeting={fixed:'隐情'};state.schemes=[{stage:'布子'}]`));
  await run("Game.makeMiaoyan('借刀杀人')");
  assert.ok(!shown("sceneCtx.plotId='案';state.plots=[{id:'案',stage:'进行中',line:'交游'}]"));
  assert.ok(shown("state.plots[0].line='敌对'"));
  assert.ok(!shown("state.plots[0].stage='已兑现'"));
  assert.ok(!shown("sceneCtx.scheme={stage:'发难',firedTurn:0}"));
  assert.ok(shown('sceneCtx.scheme.firedTurn=state.turn'));
  assert.ok(!shown('sceneCtx.scheme.done=true'));
  for(const flag of ['banquet','chamber','promotion','heirFamily','outside']){
    assert.ok(!shown(`sceneCtx={who:'皇后',lines:[],${flag}:{},scheme:{stage:'发难'}}`));
  }
  assert.equal(run('calls.length'),0);
});

test('互动内的锦囊只展示成语与提示，切菜单、点外面和 Esc 均不请求',()=>{
  const {run,get,events}=strategyFixture();
  const html=get('#chatOpts').innerHTML;
  assert.match(html,/id="chatInter"[^]*?id="chatStrategyTrigger" aria-controls="chatStrategyMenu"[^>]*>锦囊<\/button><\/div>/);
  const names=Array.from(run('Object.keys(STRATEGY_TIPS)'));
  assert.deepEqual(names,['以退为进','声东击西','引蛇出洞','投石问路','借刀杀人','釜底抽薪','四两拨千斤','同舟共济']);
  for(const name of names)assert.ok(html.includes(`Game.makeMiaoyan('${name}')"><span>${name}</span><span>${run('STRATEGY_TIPS.'+name)}</span>`));
  const open=()=>run("Game.toggleInter();Game.interAct('strategy')");
  open();
  assert.ok(get('#chatInter').hidden&&!get('#chatStrategyMenu').hidden);
  assert.equal(get('#chatStrategyTrigger')['aria-expanded'],'true');
  run("Game.chatMenuKey({key:'Escape',preventDefault(){},stopPropagation(){}})");
  assert.equal(get('#chatStrategyTrigger')['aria-expanded'],'false');
  open();
  events.click({target:get('#chatInput')});
  assert.ok(get('#chatStrategyMenu').hidden);
  open();
  run('Game.openMiaoyan()');
  assert.ok(get('#chatStrategyMenu').hidden&&!get('#chatMiaoMenu').hidden);
  assert.equal(run('calls.length'),0);
});

test('锦囊保留整场可见对白、已知筹码和私下打算，换计及重试仍只拟稿，实际发送只用编辑后的话',async()=>{
  const {run,get}=strategyFixture();
  run(`state.secrets=[{who:'皇后',learned:true,text:'我已掌握的旧事'},{who:'皇后',text:'未学到的隐秘'},
      {who:'皇后',holder:'旁人',learned:true,text:'他人掌握的隐秘'}];
    history=[{turn:0,playerWords:[{who:'皇后',text:'曾请她代为核账'},{who:'旁人',text:'向别宫私下所托'}],text:'未公开的旧案'}];
    sceneCtx.lines=[{who:'narr',text:'开场'+ '甲'.repeat(430)+'最初的物件'},
      {who:'quote',name:'宫人',text:'这是转述'}, {who:'me',listener:'皇后',text:'（起身）我先请教一件事。'},
      ...Array.from({length:16},(_,i)=>({who:'npc',name:'皇后',text:'第'+i+'轮'})),
      {who:'sys',text:'已经当众比试过'}];
    sceneCtx.ledger=['未经核实的摘要'];sceneCtx.lastOptions=[{text:'未点过的旧建议'}];
    const before=JSON.stringify([state,sceneCtx.lines,sceneCtx.intrigue,history]);
    reply=JSON.stringify({reply:'娘娘可记得那日是谁当值？',statePatch:{pending:['凭空来的差事']},schemeOutcome:'win'});`);
  await run("Game.makeMiaoyan('投石问路')");
  const {msg,opts}=run('calls[0]'),data=JSON.parse(msg);
  assert.equal(data.锦囊,'投石问路');
  assert.equal(data.用意,run('STRATEGY_TIPS.投石问路'));
  assert.equal(data.本场对话.length,20);
  assert.equal(data.本场对话[1].转述,true);
  for(const word of ['最初的物件','起身','第15轮','当众比试','入夜','廊下','多疑','皇后','贤妃','先问清交班时辰','签押','交割簿','我已掌握的旧事'])assert.ok(msg.includes(word),word);
  assert.match(msg,/曾请她代为核账/);
  assert.doesNotMatch(msg,/未公开|未读|未学到|他人掌握|未上屏|未宣读|未点过|未经核实|向别宫|pressure|roll/);
  assert.equal(opts.expect,'miaoyan');
  assert.equal(run('modelLaneFor(calls[0].opts)'),'other');
  assert.ok(opts.background&&opts.noRetry&&opts.noStream);
  assert.equal(get('#chatInput').value,'娘娘可记得那日是谁当值？');
  await run('Game.makeMiaoyan()');
  assert.equal(run('calls[1].msg'),msg);
  await run("Game.makeMiaoyan('四两拨千斤')");
  assert.equal(JSON.parse(run('calls[2].msg')).锦囊,'四两拨千斤');
  assert.match(get('#chatMiaoRetry').title,/四两拨千斤/);
  assert.equal(run('before===JSON.stringify([state,sceneCtx.lines,sceneCtx.intrigue,history])'),true);
  assert.equal(run('sent.length'),0);
  get('#chatInput').value='';
  run('Game.sceneCustom()');
  assert.equal(run('sent.length'),0);
  get('#chatInput').value='请先把签押的日子对一对。';
  run('Game.bubble=()=>{};Game.sceneCustom()');
  assert.deepEqual(Array.from(run('sent')),['请先把签押的日子对一对。']);
});

test('锦囊问证只用已核材料、当面说过的部分和公开线索，原信到手也不提前读信',async()=>{
  const {run,get}=strategyFixture();
  run(`delete sceneCtx.intrigue;
    const row={id:'rival-court-case',source:'public',level:3,report:'待核传闻',suspect:'未明主使',found:['order'],received:{letter:true},
      partial:{letter:['亲口讲过的半句']},partialWitness:{letter:'皇后'},findings:{order:'已核证词'},
      steps:[{id:'order',who:'另一位证人',quote:'未问证言'},{id:'letter',type:'act',who:'皇后',lead:'已知线索',quote:'未读信文',reserve:'未说的顾虑'}]};
    state.courtIntel=[row];sceneCtx.investigation={id:row.id,stepId:'letter'};
    Game.renderSceneOpts([])`);
  const menu=get('#chatOpts').innerHTML;
  assert.match(menu,/查看原信/);
  assert.match(menu,/chatStrategyTrigger/);
  assert.doesNotMatch(menu,/Game.interAct\('(gift|perform|consult|chess)'/);
  await run("Game.makeMiaoyan('以退为进')");
  assert.match(run('calls[0].msg'),/待核传闻.*已知线索.*亲口讲过的半句.*已核证词/);
  assert.doesNotMatch(run('calls[0].msg'),/未明主使|未读信文|未问证言|未说的顾虑/);
  await run("state.npcs.皇后.dead=true;Game.makeMiaoyan()");
  run("delete state.npcs.皇后.dead");
  for(const edit of ["row.level=1","row.suspect='皇后'","row.steps[0].who='皇后'","row.awarded=true"]){
    run("globalThis.savedRow=JSON.stringify(row);"+edit);
    assert.equal(run("strategyScene(state,sceneCtx)"),null,edit);
    run("delete row.awarded;Object.assign(row,JSON.parse(savedRow))");
  }
  run("row.found.push('letter');Game.renderSceneOpts([])");
  assert.doesNotMatch(get('#chatOpts').innerHTML,/chatStrategyTrigger/);
  await run('Game.makeMiaoyan()');
  assert.equal(run('calls.length'),1);
  run(`delete sceneCtx.investigation;
    state.schemes=[{id:'份例',who:'递状人',clueAt:0,fireAt:0,supply:{ledger:true}}];
    sceneCtx.supplyHearing={id:'份例',action:'clear',host:'皇后',goal:'自辩',proof:'已核副册',standard:'判定底本'};
    Game.renderSceneOpts([])`);
  assert.match(get('#chatOpts').innerHTML,/chatStrategyTrigger/);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/Game.interAct\('gift'/);
  await run("Game.makeMiaoyan('釜底抽薪')");
  assert.match(run('calls[1].msg'),/主持对证、核验凭据.*自辩.*已核副册/);
  assert.match(run('calls[1].opts.messages[0].content'),/主持对证的人负责听取证据.*证据不足时采用试探、请核或澄清/);
  assert.doesNotMatch(run('calls[1].msg'),/判定底本|未读信文/);
  await run("state.schemes[0].insider='皇后';Game.makeMiaoyan()");
  await run("delete state.schemes[0].insider;state.schemes[0].done=true;Game.makeMiaoyan('以退为进')");
  assert.equal(run('calls.length'),2);
});

test('御前布局分清受话人和目标，伪件只能作伪件，失去把柄后不能再拟',async()=>{
  const {run,get}=strategyFixture();
  run(`state.spyLeverages=[{id:'known',spyLeverage:{npc:'皇后',fact:sceneCtx.intrigue.fact},note:'上回应允核对日期'}];
    Object.assign(sceneCtx.intrigue,{key:'known',judge:'皇帝',forgery:{quality:100}});
    sceneCtx.who='皇帝';sceneCtx.lines=[{who:'narr',text:'你获准入御书房陈情。'}];
    state.world={emperor:{name:'元靖',persona:'行事审慎'}};
    UI.isEmperorId=id=>id==='皇帝'`);
  await run("Game.makeMiaoyan('以退为进')");
  const msg=run('calls[0].msg'),draft=JSON.parse(msg);
  assert.equal(draft.说话对象,'皇帝');
  assert.equal(draft.对方.性情,'行事审慎');
  assert.equal(draft.称谓.我称对方,'陛下');
  assert.equal(draft.当前局面.目标人物,'皇后');
  assert.match(msg,/主控伪造.*上回应允核对日期/);
  assert.doesNotMatch(msg,/quality|未宣读的判词/);
  await run('state.spyLeverages=[];Game.renderSceneOpts([]);Game.makeMiaoyan()');
  assert.doesNotMatch(get('#chatOpts').innerHTML,/chatStrategyTrigger/);
  assert.equal(run('calls.length'),1);
});

test('暗流私访须有当事人已知见闻，求助按本案实际查证和已求助记录拟稿',async()=>{
  const {run,get}=strategyFixture();
  run(`delete sceneCtx.intrigue;sceneCtx.courtVisit=true;sceneCtx.visitId='皇后';
    const news={notice:'已阅公报',about:['皇后'],fact:'幕后事实',tip:{who:'皇后',line:'私下证言'}};
    const story={kind:'seal',trail:[news,{notice:'未读公报',about:['皇后']}]};
    state.npcLife={currents:[story]};Game.renderSceneOpts([])`);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/chatStrategyTrigger/);
  await run("news.heard=0;Game.makeMiaoyan('声东击西')");
  assert.match(run('calls[0].msg'),/已阅公报/);
  assert.doesNotMatch(run('calls[0].msg'),/幕后事实|私下证言|未读公报/);
  await run("news.tip.heard=1;Game.makeMiaoyan('引蛇出洞')");
  assert.match(run('calls[1].msg'),/私下证言/);
  run(`story.closed=1;state.npcs.宁妃={name:'宁妃'};
    const sc={who:'宁妃',stage:'发难',firedTurn:1,response:{kind:'frame',purpose:'fear',seed:'幕后随机数',
      evidence:[{title:'库房留底',text:'尚未披露的细节'}],aid:[{id:'甲',name:'半夏',role:'婉拒'}]}};
    state.schemes=[sc];Game.renderSceneOpts([])`);
  assert.equal(run('Game.responseVisitor()'),'皇后');
  const before=run('JSON.stringify(state)');
  await run("Game.makeMiaoyan('同舟共济')");
  assert.match(run('calls[2].msg'),/冒领宫物.*未明.*库房留底.*半夏.*婉拒/);
  assert.doesNotMatch(run('calls[2].msg'),/宁妃|幕后随机数|尚未披露|封匣印样/);
  assert.equal(run('JSON.stringify(state)'),before);
  await run("sc.response.identified=true;Game.makeMiaoyan('借刀杀人')");
  assert.match(run('calls[3].msg'),/宁妃/);
  run('sceneCtx.visitId="旁人";Game.renderSceneOpts([])');
  assert.doesNotMatch(get('#chatOpts').innerHTML,/chatStrategyTrigger/);
});

test('暗流交涉只带这场已经出手的原话，不传暗账、别案或未发生的应变',async()=>{
  const {run}=strategyFixture();
  run(`delete sceneCtx.intrigue;sceneCtx.courtMove=true;
    const move={turn:1,heard:0,move:'protect',recipient:'皇后',input:'请把原物留底。',fact:'暗账结果'};
    state.npcLife={currents:[{id:'甲',trail:[move],reply:'未发生的应变'},
      {id:'乙',trail:[{...move,recipient:'宁妃',input:'另一桩事'}]}]}`);
  await run("Game.makeMiaoyan('引蛇出洞')");
  assert.match(run('calls[0].msg'),/请把原物留底/);
  assert.doesNotMatch(run('calls[0].msg'),/暗账结果|另一桩事|未发生的应变/);
  await run("move.turn=0;Game.makeMiaoyan('同舟共济')");
  assert.equal(run('calls.length'),1);
  await run(`move.turn=1;move.recipient='宁妃';sceneCtx.courtCaseId='甲';
    state.npcLife.currents[1].trail[0].recipient='皇后';Game.makeMiaoyan('同舟共济')`);
  assert.match(run('calls[1].msg'),/请把原物留底/);
  assert.doesNotMatch(run('calls[1].msg'),/另一桩事/);
  await run('state.npcLife.currents[0].closed=1;Game.makeMiaoyan()');
  assert.equal(run('calls.length'),2);
});

test('锦囊与妙言共用忙碌状态和重试，错误、无效计名或暂存互动不动原稿',async()=>{
  const {run,get}=strategyFixture(),input=get('#chatInput'),retry=get('#chatMiaoRetry');
  input.value='原稿';
  run("let finish;reply=new Promise(r=>finish=r)");
  const first=run("Game.makeMiaoyan('声东击西')");
  assert.equal(get('#chatMiaoStatus').hidden,false);
  assert.equal(retry.disabled,true);
  for(const s of ["'声东击西'","'借刀杀人'","'拟一句'",''])await run('Game.makeMiaoyan('+s+')');
  assert.equal(run('calls.length'),1);
  run("finish('坏回包')");
  await first;
  assert.equal(input.value,'原稿');
  assert.ok(get('#chatMiaoStatus').hidden&&!retry.disabled);
  assert.match(run('notes[0]'),/重试/);
  for(const bad of ['（取出手令）','（）','【起身】请讲。','甲'.repeat(37),'第一句\n第二句']){
    await run('reply='+JSON.stringify(JSON.stringify({reply:bad}))+';Game.makeMiaoyan()');
    assert.equal(input.value,'原稿');
  }
  await run(`reply='{"reply":"昨夜当值的，都在这里了么？"}';Game.makeMiaoyan()`);
  assert.equal(input.value,'昨夜当值的，都在这里了么？');
  assert.ok(run('calls.every(c=>c.msg===calls[0].msg)'));
  await run("Game.makeMiaoyan('__proto__')");
  await run("sceneCtx.pendingAct={text:'献艺'};Game.makeMiaoyan('以退为进')");
  assert.equal(run('calls.length'),7);
  assert.equal(run('sceneCtx.pendingAct.text'),'献艺');
});

test('锦囊不覆盖手写后又删空的输入，不串人、串轮、串存档或落进替换后的输入框',async()=>{
  for(const change of ['edit','sceneCtx.who="管事"','sceneCtx.round++','runEpoch++','state={...state}',
    'sceneCtx.intrigue.fact="已换凭据"','sceneCtx={...sceneCtx}','editor']){
    const {run,get,nodes}=strategyFixture(),input=get('#chatInput');
    input.addEventListener=(type,fn)=>{input.edit=fn};
    input.removeEventListener=()=>{input.edit=null};
    run(`let finish;callModel=(_m,opts)=>new Promise(resolve=>{calls.push(opts);finish=()=>resolve('{"reply":"谁掌着钥匙？"}')})`);
    input.value='';
    const task=run("Game.makeMiaoyan('投石问路')");
    if(change==='edit'){
      input.value='手写';input.edit();input.value='';
      assert.equal(run('calls.at(-1).signal.aborted'),true);
    }else if(change==='editor')nodes.set('#chatInput',{value:'新输入框'});
    else run(change);
    run('finish()');
    await task;
    assert.equal(input.value,'',change);
    if(change==='editor')assert.equal(get('#chatInput').value,'新输入框');
    assert.equal(input.edit,null);
    assert.equal(run('calls.length'),1);
  }
});

test('旧格式接话只在内部解析，对话底部不显示预设',()=>{
  const {run,get}=fixture();
  run(`Game.renderSceneOpts([
    {text:'是臣妾拟的。娘娘觉得哪一处不妥？',stance:'坦承',evidence:'章程，是你拟的'},
    {text:'娘娘为何此时问起此事？',stance:'探问',evidence:'章程，是你拟的'}
  ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),2);
  assert.equal(run('sceneCtx.lastOptions[1].text'),'娘娘为何此时问起此事？');
  assert.doesNotMatch(get('#chatOpts').innerHTML,/data-refill-replies|由前端编造/);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/scenePick|chat-opt-text|娘娘为何此时问起此事/);
  assert.match(get('#chatOpts').innerHTML,/>妙言<[^]*>互动<[^]*>结束对话</);
});

test('无模型选项不造句，超限整条不取，自己输入仍可用',()=>{
  const {run,get}=fixture();
  run('Game.renderSceneOpts([])');
  assert.doesNotMatch(get('#chatOpts').innerHTML,/class="chat-opt"|何处听来|别往外传|由前端编造/);
  assert.match(get('#chatOpts').innerHTML,/id="chatInput".*Game\.sceneCustom/);
  assert.match(get('#chatOpts').innerHTML,/id="chatMiaoTrigger"/);
  run(`Game.renderSceneOpts([
    {text:'章'.repeat(37),evidence:'章程，是你拟的'},
    {text:'章'.repeat(36),evidence:'章程，是你拟的'}
  ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),1);
  assert.equal(run('Array.from(sceneCtx.lastOptions[0].text).length'),36);
  assert.match(run('SCENE_REPLY_PAIR_RULE'),/最多 36 字/);
});

test('当面问及传闻允许自然接话，但问句不是事情已证实的证据',()=>{
  const {run}=fixture();
  run(`sceneCtx.lines=[{who:'npc',text:'本宫听说，陛下授意你取章程，可有此事？'}];
    Game.renderSceneOpts([
      {text:'陛下授意我取章程，娘娘不必再问。',evidence:'陛下授意你取章程'},
      {text:'娘娘为何问起这份章程？',evidence:'陛下授意你取章程'}
    ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),1);
  assert.equal(run('sceneCtx.lastOptions[0].text'),'娘娘为何问起这份章程？');
});

test('合格台词漏标或错引，只补当轮引文；不造台词、不放行编造的旧事',()=>{
  const {run}=fixture();
  run(`sceneCtx.lines=[{who:'npc',text:'西殿送了两盒桂花糕，我留了一盒给你。'}];
    Game.renderSceneOpts([
      {text:'桂花糕留一块就好，另一盒不劳你送。',evidence:'我明日做桂花糕给你'},
      {text:'劳你留些桂花糕，我也想学这个方子。'},
      {text:'陛下授意你送桂花糕，倒叫我意外。'},
    ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),2);
  assert.equal(run('sceneCtx.lastOptions[0].text'),'桂花糕留一块就好，另一盒不劳你送。');
  assert.equal(run('sceneCtx.lastOptions[1].evidence[0]'),'西殿送了两盒桂花糕，我留了一盒给你。');
  run(`Game.renderSceneOpts([{text:'陛下授意你送桂花糕，倒叫我意外。'}]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),0);
});


test('结束对话须同一按钮二次确认；点别处取消',()=>{
  const {run,get,events}=fixture();
  const end=get('#chatEnd'), classes=new Set();
  end.classList={add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)};
  end.contains=target=>target===end;
  run(`let endings=0; Game.sceneEnd=()=>endings++; Game.renderSceneOpts([]);`);
  assert.match(get('#chatOpts').innerHTML,/id="chatEnd"[^>]*confirmSceneEnd\(this\)[^>]*>结束对话/);
  run("Game.confirmSceneEnd($('#chatEnd'))");
  assert.equal(end.textContent,'确定结束');
  assert.ok(classes.has('confirming'));
  assert.equal(run('endings'),0);
  events.click({target:get('#chatInput')});
  assert.equal(end.textContent,'结束对话');
  assert.equal(run('endings'),0);
  run("Game.confirmSceneEnd($('#chatEnd'))");
  events.click({target:end});
  run("Game.confirmSceneEnd($('#chatEnd'))");
  assert.equal(run('endings'),1);
  assert.equal(end.textContent,'结束对话');
});

test('妙言是贴着按钮的非模态菜单，重试放在输入框里面',()=>{
  const {run,get}=fixture();
  run('Game.renderSceneOpts([])');
  const markup=get('#chatOpts').innerHTML;
  assert.match(markup,/id="chatMiaoTrigger"[^>]*aria-expanded="false"[^]*?<div class="miao-panel"[^>]*role="group"[^>]*hidden/);
  assert.doesNotMatch(markup,/aria-modal|miao-overlay/);
  const options=[...markup.matchAll(/<button type="button" class="chat-tool([^"]*)" onclick="Game.makeMiaoyan\('([^']+)'\)">/g)];
  assert.deepEqual(options.map(m=>m[2]),['润色','拟一句']);
  assert.deepEqual(options.filter(m=>m[1].includes('miao-highlight')).map(m=>m[2]),['拟一句']);
  assert.match(markup,/内容[\s\S]*选择NPC/);
  assert.match(markup,/内容、态度均不选时，将根据当前对话自由拟句。/);
  assert.deepEqual([...markup.matchAll(/data-miao-topic="([^"]+)"/g)].map(x=>x[1]),['近况','随便聊聊','追问','反驳','告退']);
  assert.deepEqual([...markup.matchAll(/data-miao-style="([^"]+)"/g)].map(x=>x[1]),['恭敬','冷淡','亲昵','阴阳']);
  assert.match(markup,/<div class="chat-compose"><textarea[^]*?<\/textarea><button id="chatMiaoRetry"[^]*?<\/button><\/div><button type="button" class="go btn btn-paper"/);
  const css=readFileSync('css/game.css','utf8');
  assert.match(css,/\.miao-panel\{position:absolute;[^}]*bottom:calc\(100%/);
  assert.match(css,/#chatMiaoMenu\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.miao-panel\{[^}]*width:100%[^}]*linear-gradient\(to top/);
  assert.match(css,/\.miao-retry\{position:absolute;[^}]*background:transparent/);
  run('Game.openMiaoyan()');
  assert.equal(get('#chatMiaoMenu').hidden,false);
  run('Game.openMiaoyan()');
  assert.equal(get('#chatMiaoMenu').hidden,true);
});

test('互动与妙言共用贴边菜单，切换、Esc 和点击外部都能关闭',()=>{
  const {run,get,events}=fixture();
  run("Game.renderSceneOpts([])");
  const markup=get('#chatOpts').innerHTML;
  assert.match(markup,/id="chatInterTrigger" aria-controls="chatInter" aria-expanded="false"[^>]*>互动<\/button><div class="miao-panel inter-panel" id="chatInter"[^>]*hidden/);
  assert.match(markup,/献艺[\s\S]*对弈[\s\S]*问诊[\s\S]*物品/);
  assert.match(readFileSync('css/game.css','utf8'),/\.chat-head\{[^}]*linear-gradient\(to bottom/);
  run("Game.openMiaoyan();Game.toggleInter()");
  assert.equal(get('#chatMiaoMenu').hidden,true);
  assert.equal(get('#chatInter').hidden,false);
  assert.equal(get('#chatInterTrigger')['aria-expanded'],'true');
  run("Game.chatMenuKey({key:'Escape',preventDefault(){},stopPropagation(){}})");
  assert.equal(get('#chatInter').hidden,true);
  run("Game.toggleInter()");
  events.click({target:get('#chatInput')});
  assert.equal(get('#chatInter').hidden,true);
  run("Game.toggleInter(); Game.openGift=()=>{sceneCtx.testGift=true}; Game.interAct('gift')");
  assert.equal(run('sceneCtx.testGift'),true);
  assert.equal(get('#chatInter').hidden,true);
  run("sceneCtx.banquet=true;Game.renderSceneOpts([])");
  assert.doesNotMatch(get('#chatOpts').innerHTML,/>对弈<|>问诊<|>物品</);
  run("sceneCtx.banquet=false;sceneCtx.chamber=true;Game.renderSceneOpts([])");
  assert.match(get('#chatOpts').innerHTML,/>物品</);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/>对弈<|>问诊</);
});

test('妙言手动生成单条草稿，循环复用同一个态度与上下文',async()=>{
  const {run,get}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(`sceneCtx.lines=[{who:'npc',name:'皇后',text:'西殿送了两盒桂花糕，我留了一盒给你。'}];
    let calls=[];
    callModel=async(msg,opts)=>{calls.push({msg,opts});return JSON.stringify({reply:calls.length===1?'有劳娘娘记挂。':'这桂花糕来得正巧，多谢娘娘。'});};
    Game.renderSceneOpts([]);`);
  assert.equal(run('calls.length'),0);
  run('Game.openMiaoyan()');
  assert.equal(get('#chatMiaoMenu').hidden,false);
  await run("Game.pickMiaoyanTopic('近况');Game.pickMiaoyanStyle('恭敬');Game.makeMiaoyan('拟一句')");
  assert.equal(get('#chatInput').value,'有劳娘娘记挂。');
  assert.equal(get('#chatMiaoRetry').hidden,false);
  await run('Game.makeMiaoyan()');
  assert.match(get('#chatInput').value,/桂花糕/);
  assert.equal(run('calls.length'),2);
  assert.equal(run('calls[0].msg===calls[1].msg'),true);
  assert.match(run('calls[0].msg'),/桂花糕/);
  assert.equal(run('JSON.parse(calls[0].msg).内容'),'近况');
  assert.equal(run('JSON.parse(calls[0].msg).态度'),'恭敬');
  assert.ok(run('calls[0].opts.noRetry && calls[0].opts.background'));
  assert.equal(run('sceneCtx.lines.length'),1);
});
test('润色重生成仍用原稿；空稿不发请求，也不消费存档状态',async()=>{
  const {run,get}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(`let got=[];toast=()=>{};
    callModel=async(msg)=>{got.push(JSON.parse(msg));return '{"reply":"娘娘费心了。"}';};
    Game.renderSceneOpts([]);`);
  await run("Game.makeMiaoyan('润色')");
  assert.equal(run('got.length'),0);
  get('#chatInput').value='多谢，劳烦您费心啦。';
  await run("Game.makeMiaoyan('润色')");
  assert.equal(get('#chatInput').value,'娘娘费心了。');
  await run('Game.makeMiaoyan()');
  assert.equal(run('got[1].原草稿'),'多谢，劳烦您费心啦。');
  assert.equal(run('sceneCtx.lines.length'),1);
});
test('妙言慢回包不盖住手写内容，切轮后不落进下一轮，格式错仍可重试',async()=>{
  const {run,get}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(`let release;toast=()=>{};Game.renderSceneOpts([]);callModel=()=>new Promise(r=>release=r);`);
  get('#chatInput').value='我的草稿';
  let p=run("Game.makeMiaoyan('拟一句')");
  get('#chatInput').value='我正在写的新内容';
  run("release('{\"reply\":\"多谢娘娘。\"}')");
  await p;
  assert.equal(get('#chatInput').value,'我正在写的新内容');
  p=run("Game.makeMiaoyan()");
  run("sceneCtx.round++;sceneCtx.lines.push({who:'npc',text:'晚些再说。'});release('{\"reply\":\"多谢娘娘。\"}')");
  await p;
  assert.equal(get('#chatInput').value,'我正在写的新内容');
  run("callModel=async()=>'{\"options\":[]}'");
  await run("Game.pickMiaoyanTopic('告退');Game.makeMiaoyan('拟一句')");
  assert.equal(get('#chatInput').value,'我正在写的新内容');
  assert.equal(get('#chatMiaoRetry').disabled,false);
});

test('同一轮可保留旧候选，换轮须重新取证；单独筛选不写回对话',()=>{
  const {run}=fixture();
  run(`sceneCtx.lines=[];
    const candidate={text:'娘娘可愿看看这幅新画？'};
    sceneCtx.lastOptions=[candidate];
    sceneCtx.optionFrame=sceneReplyFrame(sceneCtx);`);
  assert.equal(run('filterSceneReplies([candidate],state,sceneCtx,sceneReplyFrame(sceneCtx)).length'),1);
  run('sceneCtx.round++');
  assert.equal(run('filterSceneReplies([candidate],state,sceneCtx,sceneReplyFrame(sceneCtx)).length'),0);
  assert.equal(run('sceneCtx.lastOptions[0]===candidate'),true);
});

test('妙言按实际听者提示称谓，但不以称谓文字筛掉可编辑草稿，宫人仍可称小主',async()=>{
  const {run,get}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(`state.protagonist.name='华明妆';state.protagonist.rank='答应';
    state.npcs['崔贵人']={name:'崔氏',rank:'正五品 贵人'};
    state.npcs['半夏']={name:'半夏',rank:'宫女'};
    sceneCtx.who='崔贵人'; phase='EVENT_CHOICE'; let got=[];toast=()=>{};
    callModel=async msg=>{got.push(JSON.parse(msg));return JSON.stringify({reply:got.length===1?'（起身）那嫔妾便不耽搁小主了，改日再来取模子。':'嫔妾便不耽搁崔贵人了，改日再来取模子。'})};`);
  assert.equal(run("sceneAddress('崔贵人').iCall"),'崔贵人');
  assert.equal(run("sceneAddress('半夏').callMe"),'小主');
  assert.equal(run("sceneReplyFitsAudience('崔贵人小主，嫔妾告退。',state,'崔贵人')"),false);
  assert.equal(run("sceneReplyFitsAudience('崔贵人娘娘，嫔妾告退。',state,'崔贵人')"),false);
  assert.equal(run("sceneReplyFitsAudience('那位小主方才来过么？',state,'崔贵人')"),true);
  assert.equal(run("sceneReplyFitsAudience('她只说「小主保重」。',state,'崔贵人')"),true);
  get('#chatInput').value='原草稿';
  await run("Game.pickMiaoyanTopic('告退');Game.makeMiaoyan('拟一句')");
  assert.equal(get('#chatInput').value,'（起身）那嫔妾便不耽搁小主了，改日再来取模子。');
  assert.equal(run('got[0].称谓.我称对方'),'崔贵人');
  assert.equal(run('got[0].称谓.我自称'),'嫔妾');
  assert.deepEqual(JSON.parse(run('JSON.stringify(Object.keys(got[0].称谓))')),['我自称','我称对方']);
  await run('Game.makeMiaoyan()');
  assert.equal(get('#chatInput').value,'嫔妾便不耽搁崔贵人了，改日再来取模子。');
});

test('妙言下拉只列已知人物，选择和取消态度不请求，拟稿仍面对实际听者',async()=>{
  const {run,get}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(readFileSync('js/outside-palace.js','utf8'));
  run(`state.npcs.皇后.known=true;
    state.npcs.太后={name:'太后',rank:'太后',known:true};
    state.npcs.端娘={rank:'宫女',known:true,name:'端娘',privatePlan:'不应出现在拟稿中的私谋'};
    state.npcs.未知={rank:'宫女',name:'未知人物'};
    state.npcs.故人={rank:'宫女',name:'故人',known:true,dead:true};
    state.heirs=[{name:'小皇子',gender:'皇子'},{name:'亡儿',dead:true}];
    state.familyHouse={people:[{name:'亲眷甲',role:'姐姐'}],friends:{eastMarket:{name:'吴巧娘',role:'东市绣坊掌柜',lastMeeting:1,mailAllowed:false}}};
    let got=[];toast=()=>{};callModel=async msg=>{got.push(JSON.parse(msg));return '{"reply":"娘娘近日可曾见过端娘？"}';};
    Game.renderSceneOpts([]);`);
  assert.match(get('#chatOpts').innerHTML,/端娘/);
  assert.match(get('#chatOpts').innerHTML,/小皇子/);
  assert.match(get('#chatOpts').innerHTML,/太后/);
  assert.match(get('#chatOpts').innerHTML,/吴巧娘/);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/未知人物|故人|亡儿|不应出现在拟稿中的私谋/);
  run("Game.pickMiaoyanNpc('端娘');Game.pickMiaoyanStyle('亲昵');Game.pickMiaoyanStyle('亲昵');Game.pickMiaoyanNpc('未知')");
  assert.equal(run('got.length'),0);
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(run('got[0].谈及人物'),'端娘');
  assert.equal(run('got[0].说话对象'),'皇后');
  assert.equal(run('got[0].态度'),undefined);
  assert.doesNotMatch(run('JSON.stringify(got[0])'),/不应出现在拟稿中的私谋|未知人物/);
  assert.equal(get('#chatInput').value,'娘娘近日可曾见过端娘？');
  get('#chatInput').value='自己改过的原稿';
  await run("Game.makeMiaoyan('润色')");
  assert.equal(run('got[1].原草稿'),'自己改过的原稿');
  await run('Game.makeMiaoyan()');
  assert.equal(run('got[2].原草稿'),'自己改过的原稿');
});


test('妙言追问和反驳是内容而不是态度，选择不调用模型，只在拟一句时生成草稿',async()=>{
  const {run,get}=fixture();run(readFileSync('js/model.js','utf8'));
  run(`let calls=[];callModel=async(msg)=>{calls.push(JSON.parse(msg));return JSON.stringify({reply:'娘娘，此事可有旁证？'})};Game.renderSceneOpts([])`);
  run("Game.pickMiaoyanTopic('追问');Game.pickMiaoyanStyle('恭敬')");assert.equal(run('calls.length'),0);
  await run("Game.makeMiaoyan('拟一句')");assert.equal(run('calls[0].内容'),'追问');assert.equal(run('calls[0].态度'),'恭敬');assert.match(run('calls[0].内容要求'),/尚未解释/);
  run("Game.pickMiaoyanTopic('反驳');Game.pickMiaoyanStyle('恭敬')");assert.equal(run('calls.length'),1);
  await run("Game.makeMiaoyan('拟一句')");assert.equal(run('calls[1].内容'),'反驳');assert.equal(run('calls[1].态度'),undefined);assert.match(run('calls[1].内容要求'),/不同看法/);
  assert.equal(get('#chatInput').value,'娘娘，此事可有旁证？');assert.equal(run('sceneCtx.lines.length'),1);
});


test('妙言内容可空，默认按上下文自由接话，重按选项及清空NPC恢复未选状态',async()=>{
 const {run,get}=fixture();run(readFileSync('js/model.js','utf8'));
 run(`let calls=[];callModel=async(msg)=>{calls.push(JSON.parse(msg));return '{"reply":"娘娘，这章程还有何处要改？"}'};Game.renderSceneOpts([])`);
 assert.equal(run('miaoyanSelection(sceneCtx).topic'), '');assert.equal(run('miaoyanSelection(sceneCtx).attitude'),'');
 assert.doesNotMatch(get('#chatOpts').innerHTML,/data-miao-topic="[^"]+"[^>]*aria-pressed="true"/);
 await run("Game.makeMiaoyan('拟一句')");assert.equal(run('calls[0].内容'),undefined);assert.equal(run('calls[0].态度'),undefined);assert.match(run('calls[0].内容要求'),/自然的一句接话/);
 run("Game.pickMiaoyanTopic('追问');Game.pickMiaoyanTopic('追问')");assert.equal(run('miaoyanSelection(sceneCtx).topic'),'');
 run("Game.pickMiaoyanNpc('皇后');Game.pickMiaoyanNpc('')");assert.equal(run('miaoyanSelection(sceneCtx).topic'),'');assert.equal(run('calls.length'),1);
 assert.equal(get('#chatInput').value,'娘娘，这章程还有何处要改？');
});

test('普通妙言展示已故人物的回忆、转述称谓及较长的有效草稿；无效回包不覆盖',async()=>{
  const {run,get}=fixture();run(readFileSync('js/model.js','utf8'));
  run(`state.npcs['故去的宋贵妃']={name:'宋贵妃',rank:'正二品 贵妃',dead:true,known:true};
    state.npcs['冯嫔']={name:'冯嫔',rank:'从三品 嫔',known:true};
    sceneCtx.who='皇后';sceneCtx.wantWho='冯嫔';phase='EVENT_CHOICE';
    let reply='';let got=[];toast=()=>{};callModel=async msg=>{got.push(JSON.parse(msg));return reply};`);
  const recollection='当年宋贵妃也说过「小主保重」，姐姐可还记得？';
  run('reply='+JSON.stringify(JSON.stringify({reply:recollection})));
  assert.equal(run('storyExitText('+JSON.stringify(recollection)+',storyExitAliases(state))'),true);
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(get('#chatInput').value,recollection);
  assert.equal(run('got[0].说话对象'),'冯嫔');
  assert.equal(run('got[0].实际听者位份'),'从三品 嫔');
  assert.equal(run('got[0].称谓.我称对方'),'冯嫔');
  assert.equal(run('sceneCtx.lines.length'),1);
  const long=recollection+'愿姐姐日后少烦心。'.repeat(14);
  run('reply='+JSON.stringify(JSON.stringify({reply:long})));
  await run('Game.makeMiaoyan()');assert.equal(get('#chatInput').value,long);
  get('#chatInput').value='玩家编辑过的草稿';
  for(const bad of ['非JSON','{}','{"reply":""}','{"reply":"   "}','{"reply":"「 」"}',JSON.stringify({reply:'长'.repeat(1501)})]){
    run('reply='+JSON.stringify(bad));await run("Game.makeMiaoyan('拟一句')");
    assert.equal(get('#chatInput').value,'玩家编辑过的草稿');
  }
  assert.equal(run('sceneCtx.lines.length'),1);
});

test('锦囊、润色和正文只读本案已核事实，主持人、告发方及经手证人分列，换卷不落旧稿',async()=>{
  const {run,get}=strategyFixture();
  run(`delete sceneCtx.intrigue;
    state.npcs.章嫔={name:'章嫔',rank:'嫔',known:true};
    const sc={id:'卷',who:'章嫔',clueAt:0,fireAt:0,supply:{ledger:true,witness:true,orderDue:0}};
    state.schemes=[sc];
    sceneCtx.supplyHearing={id:'卷',host:'皇后',action:'peace',goal:'把主持人当成告发者',proof:'假存根指向章嫔',standard:'不应交给锦囊'};
    sceneCtx.lines=[{who:'npc',name:'皇后',text:'你想如何核这两册？'}];
    Game.renderSceneOpts([])`);
  await run("Game.makeMiaoyan('以退为进')");
  const first=JSON.parse(run('calls[0].msg')),record=first.当前局面;
  assert.doesNotMatch(JSON.stringify(first),/假存根|章嫔|不应交给锦囊|把主持人当成告发者/);
  assert.equal(record.主持人,'皇后');
  assert.match(record.告发方,/撤告/);
  assert.match(record.证人,/经手人.*已签/);
  assert.match(record.已核凭据,/副册.*经手人/);
  assert.doesNotMatch(record.已核凭据,/传令存根/);
  assert.match(record.所求,/私下对质/);
  get('#chatInput').value='请主持核验两册。';
  await run("Game.makeMiaoyan('润色')");
  assert.deepEqual(JSON.parse(run('calls.at(-1).msg')).当前局面,record);
  get('#chatInput').value='';
  run(`let send;callModel=()=>new Promise(resolve=>send=resolve);`);
  const slow=run("Game.makeMiaoyan('借刀杀人')");
  run("sc.supply.order=true;send(reply)");
  await slow;
  assert.equal(get('#chatInput').value,'');
  const exposed=run("sceneCtx.supplyHearing.action='expose';strategyScene(state,sceneCtx)");
  assert.match(exposed.已核凭据,/传令存根.*章嫔/);
  assert.doesNotMatch(exposed.证据范围,/授意者.*待核实/);
  assert.equal(run("state.schemes.push({...sc});strategyScene(state,sceneCtx)"),null);
});

test('对证途中只有本案主持人能接话，转述保留原主，不能借入场或换听者冒认身份',()=>{
  const {run}=strategyFixture();
  run(`delete sceneCtx.intrigue;
    state.npcs.章嫔={name:'章嫔',rank:'嫔'};
    state.schemes=[{id:'案',who:'章嫔',clueAt:0,fireAt:0,supply:{ledger:true}}];
    sceneCtx.supplyHearing={id:'案',host:'皇后',action:'clear'};
    const hear=(part,extra={})=>guardScenePresence({scene:{state:'ongoing',who:'皇后',
      parts:[{type:'say',who:'皇后',text:'请陈说。'},part],...extra}},sceneCtx);`);
  assert.ok(run("hear({type:'say',who:'章嫔',text:'由我主持。'})"));
  assert.ok(run("hear({type:'say',speaker:'章嫔',text:'由我主持。'})"));
  assert.ok(run("hear({type:'say',who:'皇后',name:'章嫔',text:'由我主持。'})"));
  assert.ok(run("hear({type:'say',who:'皇后',text:'请陈说。'},{speaker:'章嫔'})"));
  assert.ok(run("hear({type:'say',who:'皇后',text:'请陈说。'},{who:'皇后',focus:'章嫔'})"));
  assert.ok(run("hear({type:'say',who:'皇后',text:'请陈说。'},{move:'别宫'})"));
  assert.ok(run("hear({type:'act',who:'经手人',text:'指向传令存根。'})"));
  assert.ok(run("hear({type:'say',who:'皇后',text:'请陈说。'},{who:'章嫔'})"));
  assert.ok(run("hear({type:'say',who:'皇后',text:'请陈说。'},{listeners:['章嫔']})"));
  assert.ok(run("hear({role:'dialogue',who:'皇后',content:'请陈说。',listeners:['章嫔']})"));
  assert.ok(run("hear({type:'say',who:'皇后',text:'请陈说。'},{name:'章嫔'})"));
  assert.equal(run("hear({role:'dialogue',who:'皇后',content:'请陈说。',to:'player',listeners:['皇后']})"),'');
  assert.equal(run("hear({role:'quote',who:'章嫔',content:'旁人提到的主张。'})"),'');
  assert.equal(run("hear({type:'quote',who:'章嫔',text:'旁人提到的主张。'})"),'');
  assert.equal(run("hear({type:'say',who:'皇后',text:'哪处押记有异？'})"),'');
  assert.equal(run("state.schemes[0].supply.coSigner='皇后';strategyScene(state,sceneCtx)"),null);
});

test('近况草稿等回包时原记录订正，旧稿不覆盖手写内容或扣笔墨，改问仍可取新近况',async()=>{
  const {run,get}=strategyFixture();
  run(`delete sceneCtx.intrigue;
    const now=xunSerial(state.time),n=state.npcs.皇后;
    n.activityByXun={[now]:[{source:'亲见',text:'河渠尚未疏通。'}]};
    Game.pickMiaoyanTopic('近况');
    let done,paid=0;
    callModel=async(msg,o)=>{calls.push(JSON.parse(msg));o.deferInk.acceptInk=()=>paid++;return new Promise(resolve=>done=resolve)};`);
  get('#chatInput').value='我另有一事。';
  const first=run("Game.makeMiaoyan('拟一句')");
  assert.equal(run("calls[0].已知近况[0].内容"),'河渠尚未疏通。');
  run("n.activityByXun[now][0].text='河渠已经疏通。';done(reply)");
  await first;
  assert.equal(get('#chatInput').value,'我另有一事。');
  assert.equal(run('paid'),0);
  assert.equal(run('miaoyanSelection(sceneCtx).topic'),'近况');
  await run('Game.makeMiaoyan()');
  assert.equal(run('calls.length'),1);
  const next=run("Game.makeMiaoyan('拟一句')");
  assert.equal(run("calls[1].已知近况[0].内容"),'河渠已经疏通。');
  run("done(reply)");await next;
  assert.equal(run('paid'),1);
});
