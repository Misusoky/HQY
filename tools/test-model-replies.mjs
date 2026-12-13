import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

function fixture(){
  const events={},nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',hidden:['#chatMiaoMenu','#chatInter'].includes(id),contains(target){return this===target},setAttribute(k,v){this[k]=v},classList:{add(){},remove(){}}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({window:{addEventListener(){}},document:{addEventListener(type,fn){events[type]=fn},querySelector:get},
    navigator:{},location:{search:'',protocol:'file:'},localStorage:{getItem(){return null}},
    UI:{markHtml:s=>s,isEmperorId:()=>false},setTimeout(){},$:get,console});
  const run=s=>vm.runInContext(s,ctx);
  for(const f of ['js/content.js','js/rules.js','js/game.js'])run(readFileSync(f,'utf8'));
  run(`state={turn:1,time:{},protagonist:{rank:'从二品贤妃'},npcs:{皇后:{rank:'正一品皇后'}}};
    Game.renderActChip=()=>{};
    sceneCtx={who:'皇后',round:1,lines:[{who:'npc',text:'本宫听说，御前那封家书的章程，是你拟的？'}],
      displayTalk:{who:'皇后',reply:'由前端编造的话，不应出现。'}};`);
  return {run,get,events};
}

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
  assert.deepEqual(options.map(m=>m[2]),['随机','润色','寒暄','附和','阴阳','告退']);
  assert.deepEqual(options.filter(m=>m[1].includes('miao-highlight')).map(m=>m[2]),['随机','润色']);
  assert.match(markup,/<div class="chat-compose"><textarea[^]*?<\/textarea><button id="chatMiaoRetry"[^]*?<\/button><\/div><button type="button" class="go btn btn-paper"/);
  const css=readFileSync('css/game.css','utf8');
  assert.match(css,/\.miao-panel\{position:absolute;[^}]*bottom:calc\(100%/);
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
  await run("Game.makeMiaoyan('寒暄')");
  assert.equal(get('#chatInput').value,'有劳娘娘记挂。');
  assert.equal(get('#chatMiaoRetry').hidden,false);
  await run('Game.makeMiaoyan()');
  assert.match(get('#chatInput').value,/桂花糕/);
  assert.equal(run('calls.length'),2);
  assert.equal(run('calls[0].msg===calls[1].msg'),true);
  assert.match(run('calls[0].msg'),/桂花糕/);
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
  let p=run("Game.makeMiaoyan('随机')");
  get('#chatInput').value='我正在写的新内容';
  run("release('{\"reply\":\"多谢娘娘。\"}')");
  await p;
  assert.equal(get('#chatInput').value,'我正在写的新内容');
  p=run("Game.makeMiaoyan()");
  run("sceneCtx.round++;sceneCtx.lines.push({who:'npc',text:'晚些再说。'});release('{\"reply\":\"多谢娘娘。\"}')");
  await p;
  assert.equal(get('#chatInput').value,'我正在写的新内容');
  run("callModel=async()=>'{\"options\":[]}'");
  await run("Game.makeMiaoyan('告退')");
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

test('妙言称崔贵人为崔贵人，误称小主不写进输入框，宫人对主控仍可称小主',async()=>{
  const {run,get}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(`state.protagonist.name='华明妆';state.protagonist.rank='答应';
    state.npcs['崔贵人']={name:'崔氏',rank:'正四品 贵人'};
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
  await run("Game.makeMiaoyan('告退')");
  assert.equal(get('#chatInput').value,'原草稿');
  assert.equal(run('got[0].称谓.我称对方'),'崔贵人');
  assert.equal(run('got[0].称谓.我自称'),'嫔妾');
  assert.deepEqual(JSON.parse(run('JSON.stringify(Object.keys(got[0].称谓))')),['我自称','我称对方']);
  await run('Game.makeMiaoyan()');
  assert.equal(get('#chatInput').value,'嫔妾便不耽搁崔贵人了，改日再来取模子。');
});
