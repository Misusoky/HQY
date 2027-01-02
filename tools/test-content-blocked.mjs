import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {world,BASE_SETUP} from './prompt-audit/harness.mjs';

function makeDom(){
  const els=new Map();
  const mk=id=>{
    const classes=new Set();
    const children=[];
    const el={
      id,value:'',textContent:'',innerHTML:'',hidden:false,disabled:false,style:{},children,
      classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
      querySelector(sel){
        if(sel==='#errBackBtn')return get('errBackBtn');
        if(sel==='#errSettingsBtn')return get('errSettingsBtn');
        if(sel==='#errRetryBtn')return get('errRetryBtn');
        if(sel==='.rm-ops .btn-line')return get('errBackBtn');
        if(sel==='.rm-ops .btn-primary')return get('errRetryBtn');
        if(sel==='.bubble.me')return this.classList.contains('me-wrap')?this:null;
        return null;
      },
      focus(){el.focused=true},
      remove(){if(el.parent){const i=el.parent.children.indexOf(el);if(i>=0)el.parent.children.splice(i,1)}},
      appendChild(c){c.parent=el;children.push(c);return c},
      insertAdjacentHTML(_pos,html){
        const node=mk('bubble-'+children.length);
        node.innerHTML=html;
        if(html.includes('bubble me'))node.classList.add('me-wrap');
        el.appendChild(node);
      },
      get lastElementChild(){return children[children.length-1]||null},
      addEventListener(){}
    };
    return el;
  };
  const get=id=>{if(!els.has(id))els.set(id,mk(id));return els.get(id)};
  return {get,selector:sel=>sel.startsWith('#')?get(sel.slice(1)):mk(sel)};
}

function setupWorld(){
  const w=world();
  const dom=makeDom();
  const toasts=[];
  w.ctx.$=dom.selector;
  w.ctx.document={...w.ctx.document,getElementById:id=>dom.get(id),querySelector:dom.selector,querySelectorAll:()=>[],addEventListener(){}};
  w.ctx.toast=(m)=>toasts.push(m);
  w.run(BASE_SETUP);
  w.run(`
    UI.hideBusy=UI.showBusy=UI.goHome=UI.syncGlobalBar=UI.updateStatusbar=UI.flashDeltas=UI.openSheet=()=>{};
    UI.renderTurnCard=()=>{};
    Game.chatBusy=Game.renderSceneOpts=Game.scrollChatEnd=Game.leavePlace=Game.backHome=()=>{};
    saveActionProgress=()=>true;
    persistCurrent=()=>true;
    const origSaveSetting=saveSettings;
    saveSettings({...loadSettings(),apiKey:'sk-test',baseUrl:'https://mock.local/v1',model:'mock',stream:false});
    state.relationships={...state.relationships,方嫔:{type:'好感',value:45},皇帝:{type:'宠爱',value:50}};
    state.npcs.方嫔={name:'方嫔',realName:'方岚',rank:'嫔',known:true,memories:[],profile:{traits:['温婉'],biography:[],recent:[]}};
    state.npcs.皇帝={name:'皇帝',rank:'皇帝',known:true,memories:[],profile:{traits:['沉稳'],biography:[],recent:[]}};
    state.secrets=[];state.secretSeq=0;
    state.chronicle=[];
    state.plots=[];
    state.pending=[];
    history=[];
  `);
  return {...w,dom,toasts};
}

function installFetch(ctx,handler){
  ctx.fetch=async(_url,init)=>{
    const body=JSON.parse(init.body);
    return handler(body);
  };
}

function jsonResp(obj){
  return {ok:true,status:200,headers:{get:()=>'application/json'},text:async()=>JSON.stringify({
    choices:[{message:{content:typeof obj==='string'?obj:JSON.stringify(obj)},finish_reason:'stop'}]
  })};
}

test('XhsRuntime.safeError 对 AI_CONTENT_BLOCKED 和 AI_QUOTA_EXCEEDED 正确打标',async()=>{
  const {run,ctx}=world();
  run(readFileSync('platforms/xhs/adapter/xhs-runtime.js','utf8'));
  ctx.window.xhs={AI:{createModel:()=>({generateText:async()=>({error:{code:'AI_CONTENT_BLOCKED'}})})}};
  await assert.rejects(()=>ctx.XhsRuntime.request({messages:[{role:'user',content:'hi'}],max_tokens:100}),e=>e.contentBlocked===true);
  ctx.window.xhs={AI:{createModel:()=>({generateText:async()=>({error:{code:'AI_QUOTA_EXCEEDED'}})})}};
  await assert.rejects(()=>ctx.XhsRuntime.request({messages:[{role:'user',content:'hi'}],max_tokens:100}),e=>e.quota===true);
  ctx.window.xhs={AI:{createModel:()=>({generateText:async()=>({error:{code:'AI_ABORTED'}})})}};
  await assert.rejects(()=>ctx.XhsRuntime.request({messages:[{role:'user',content:'hi'}],max_tokens:100}),e=>e.name==='AbortError');
});

test('词表克制：宫斗正常用语不误伤，高确定性违禁词命中',()=>{
  const {run}=setupWorld();
  for(const ok of ['杀鸡儆猴','毒药案','赐死','争宠','同床','刺绣','药理','冷宫','废后','亲口交底','配制毒药','赌场之外','今天御花园花开了']){
    assert.equal(run(`hasSensitiveOutboundText(${JSON.stringify(ok)})`),false,'不应误伤: '+ok);
  }
  for(const bad of ['涉及色情内容','教唆自杀方法','毒品交易案','恐怖袭击']){
    assert.equal(run(`hasSensitiveOutboundText(${JSON.stringify(bad)})`),true,'应命中: '+bad);
  }
});

test('场景内自由对话含嫌疑词被拦：撤回玩家行、回填原稿、不弹 errCard、不自动降级重试，改写后请求不含原文',async()=>{
  const {run,ctx,dom}=setupWorld();
  const sent=[];
  const blockedWord='这是一句涉及色情的话';
  installFetch(ctx,body=>{
    sent.push(body);
    if(JSON.stringify(body.messages).includes('色情'))return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
    return jsonResp({narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',parts:[{type:'say',who:'方嫔',text:'今日天气甚好。'}]},options:[]});
  });
  dom.get('chatInput').value=blockedWord;
  run(`
    sceneCtx={who:'方嫔',cast:['方嫔'],meta:{where:'御花园',when:'申时'},lines:[{who:'npc',name:'方嫔',text:'你来了。'}],ledger:[],round:1,lastOptions:[]};
    phase='EVENT_CHOICE';
    Game.bubble=(who,name,text)=>{
      const body=$('#chatBody');
      if(who==='me')body.insertAdjacentHTML('beforeend','<div class="bubble me">'+text+'</div>');
      else body.insertAdjacentHTML('beforeend','<div class="bubble '+who+'">'+text+'</div>');
    };
    Game.bubble('npc','方嫔','你来了。');
  `);
  await run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,1,'含嫌疑词的当轮输入不应自动降级重试');
  assert.equal(dom.get('errModal').classList.contains('on'),false,'场景内自由对话被拦不应弹 errModal');
  assert.equal(dom.get('chatInput').value,blockedWord,'原稿应回填输入框');
  assert.equal(run('sceneCtx.lines.length'),1,'被拦玩家行应从 sceneCtx.lines 撤回');
  assert.equal(run('sceneCtx.lines.some(l=>l.text.includes("色情"))'),false);
  assert.match(dom.get('chatBody').lastElementChild.innerHTML,/未通过平台审核.*换个说法/);

  // 改写后再发
  dom.get('chatInput').value='今天御花园花开了吗？';
  await run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,2);
  assert.doesNotMatch(JSON.stringify(sent[1].messages),/色情/,'改写后请求体不得包含原文');
  assert.equal(run('sceneCtx.lines.some(l=>l.who==="npc"&&l.text.includes("天气甚好"))'),true);
});

test('收场结算被拦：隐藏重试与设置，提供「不结算直接离场」，保留已落账且不重复结算',async()=>{
  const {run,ctx,dom}=setupWorld();
  const sent=[];
  let finalizeCount=0;
  ctx._countFinalize=()=>finalizeCount++;
  installFetch(ctx,body=>{
    sent.push(body);
    return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
  });
  run(`
    const _origFinalize=finalize;
    finalize=(p,m)=>{_countFinalize();return _origFinalize(p,m)};
    state.protagonist.silver=88;
    sceneCtx={who:'方嫔',cast:['方嫔'],meta:{where:'御花园',when:'申时'},
      lines:[{who:'npc',name:'方嫔',text:'你来了。'},{who:'me',text:'问安。',listener:'方嫔'}],
      ledger:[],round:2,confirmedDialogue:true,gifts:[{name:'玉簪',kind:'gift',removed:true,who:'方嫔',delta:2}]};
    phase='EVENT_CHOICE';
    Game.bubble=()=>{};
  `);
  await run(`Game.sceneEnd()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,2,'无嫌疑收场被拦先降级重试一次，仍被拦共2次');
  assert.equal(dom.get('errModal').classList.contains('on'),true);
  assert.equal(dom.get('errRetryBtn').hidden,true,'收场被拦不得提供原样重试');
  assert.equal(dom.get('errRetryBtn').disabled,true);
  assert.equal(dom.get('errSettingsBtn').hidden,true);
  assert.equal(dom.get('errBackBtn').textContent,'不结算直接离场');
  assert.match(dom.get('errBody').innerHTML,/尚未结算的部分作废/);

  // 点击不结算直接离场
  run('Game.errBackHome()');
  assert.equal(dom.get('errModal').classList.contains('on'),false);
  assert.equal(run('phase'),'FOCUS_SELECT');
  assert.equal(run('sceneCtx'),null);
  assert.equal(run('state.protagonist.silver'),88,'已确认数值保留');
  assert.equal(finalizeCount,0,'不得执行 finalize 或重复落账');
  assert.equal(run('history.length'),0);

  // 后续普通错误弹窗必须重置按钮与回调
  run(`UI.errCard('普通网络错误','')`);
  assert.equal(dom.get('errRetryBtn').hidden,false);
  assert.equal(dom.get('errRetryBtn').disabled,false);
  assert.equal(dom.get('errSettingsBtn').hidden,false);
  assert.equal(dom.get('errBackBtn').textContent,'回主界面');
});

test('中毒存档（playerWords/secrets/history/chronicle/memories/recent/plots/pending）：首次失败后单次精简重试成功，后续出站脱敏，本地原文保留',async()=>{
  const {run,ctx,dom}=setupWorld();
  const sent=[];
  // 注意：这里模拟「历史存档已经中毒」（无 quarantined 标记的旧档数据，用非词表词测试失败后自动精简重试）
  const unknownPoison='PLATFORM_UNKNOWN_BAD_TOKEN';
  installFetch(ctx,body=>{
    sent.push(body);
    if(JSON.stringify(body.messages).includes(unknownPoison)){
      return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
    }
    return jsonResp({narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',parts:[{type:'say',who:'方嫔',text:'坐下喝茶吧。'}]},options:[]});
  });
  run(`
    history=[{turn:1,focus:'旧事',choice:'旧选择',narrative:'叙述'+${JSON.stringify(unknownPoison)},log:'日志'+${JSON.stringify(unknownPoison)},
      playerWords:[{who:'方嫔',text:'原话'+${JSON.stringify(unknownPoison)}}]}];
    state.secrets=[{id:'sec99',who:'方嫔',text:'秘密'+${JSON.stringify(unknownPoison)},kind:'把柄',learned:true,used:false}];
    state.chronicle=[{time:'第1旬',text:'晋位与'+${JSON.stringify(unknownPoison)}}];
    state.npcs.方嫔.memories=[{turn:1,xun:'第1旬',text:'旧账'+${JSON.stringify(unknownPoison)}}];
    state.npcs.方嫔.profile.recent=['近况'+${JSON.stringify(unknownPoison)}];
    state.plots=[{id:'pl1',title:'茶会风波',stage:'进行中',note:'备注'+${JSON.stringify(unknownPoison)},next:'下步'+${JSON.stringify(unknownPoison)}}];
    state.pending=[{id:'pd1',text:'查明旧信',note:'待办'+${JSON.stringify(unknownPoison)},next:'追查'+${JSON.stringify(unknownPoison)}}];
    sceneCtx={who:'方嫔',cast:['方嫔'],meta:{where:'御花园',when:'申时'},lines:[{who:'npc',name:'方嫔',text:'你来了。'}],ledger:[],round:1,lastOptions:[]};
    phase='EVENT_CHOICE';
    Game.bubble=()=>{};
  `);
  dom.get('chatInput').value='今日茶水不错。';
  await run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));

  assert.equal(sent.length,2,'首次被拦后应自动精简重试一次');
  assert.match(JSON.stringify(sent[0].messages),new RegExp(unknownPoison),'首次请求带完整旧上下文');
  assert.doesNotMatch(JSON.stringify(sent[1].messages),new RegExp(unknownPoison),'精简重试必须剥离中毒文本');
  assert.match(JSON.stringify(sent[1].messages),/查明旧信/,'精简重试保留 pending 标题');
  const degraded=run('JSON.stringify(degradedCompactState(state,"方嫔"))');
  assert.match(degraded,/茶会风波/,'degradedCompactState 保留 plots 标题');
  assert.doesNotMatch(degraded,new RegExp(unknownPoison),'degradedCompactState 不含任何自由文本备注');
  assert.equal(dom.get('errModal').classList.contains('on'),false);

  // 本地展示和核对原文必须不变
  assert.match(run('history[0].narrative'),new RegExp(unknownPoison));
  assert.match(run('history[0].playerWords[0].text'),new RegExp(unknownPoison));
  assert.match(run('state.secrets[0].text'),new RegExp(unknownPoison),'secrets 原文保留供本地核对');
  assert.match(run('state.chronicle[0].text'),new RegExp(unknownPoison),'大事记原文保留');

  // 后续正常请求不得再携带被隔离的中毒文本
  dom.get('chatInput').value='这茶香很淡。';
  await run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,3,'隔离后后续请求应一次成功');
  assert.doesNotMatch(JSON.stringify(sent[2].messages),new RegExp(unknownPoison),'后续出站不得再含被隔离内容');
  assert.match(run('secretsBrief("方嫔")'),/旧事已略/,'secretsBrief 出站占位');
  assert.equal(run('scenePlayerWordRecall(state,"方嫔",history,true).length'),0,'出站 playerWords 跳过已隔离条目');
  assert.equal(run('scenePlayerWordRecall(state,"方嫔",history,false).length'),1,'本地 playerWords 仍可读');
});

test('精简后仍被拦：只自动重试一次，不循环、不误标存档为已中毒，并给出止血提示',async()=>{
  const {run,ctx,dom}=setupWorld();
  const sent=[];
  installFetch(ctx,body=>{
    sent.push(body);
    return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
  });
  run(`
    state.chronicle=[{time:'第1旬',text:'正常大事记'}];
    history=[{turn:1,focus:'读书',choice:'',narrative:'正常叙述',log:'正常日志',playerWords:[{who:'方嫔',text:'早安'}]}];
    sceneCtx={who:'方嫔',cast:['方嫔'],meta:{where:'御花园',when:'申时'},lines:[{who:'npc',name:'方嫔',text:'你来了。'}],ledger:[],round:1,lastOptions:[]};
    phase='EVENT_CHOICE';
    Game.bubble=()=>{};
  `);
  dom.get('chatInput').value='某平台未收录的词';
  await run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,2,'最多 1 次正常 + 1 次精简');
  assert.equal(dom.get('chatInput').value,'某平台未收录的词','撤回并回填原稿');
  assert.equal(run('sceneCtx.lines.length'),1,'被拦玩家行已撤回');
  assert.equal(run('!!history[0].quarantined'),false,'精简仍被拦时不误标历史为中毒');
});

test('round1 铺陈被拦：明说内容审核、隐藏重试、可跳过回主界面',async()=>{
  const {run,ctx,dom}=setupWorld();
  const sent=[];
  installFetch(ctx,body=>{
    sent.push(body);
    return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
  });
  run(`Game.round1('第2旬日常：看书。','日常·看书',0,{skipDice:true})`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,2,'round1 无嫌疑输入先精简重试一次');
  assert.equal(dom.get('errModal').classList.contains('on'),true);
  assert.equal(dom.get('errTitle').textContent,'未通过内容审核');
  assert.equal(dom.get('errRetryBtn').hidden,true);
  assert.equal(dom.get('errRetryBtn').disabled,true);
  assert.equal(dom.get('errBackBtn').textContent,'跳过并返回');
  run('Game.errBackHome()');
  assert.equal(run('phase'),'FOCUS_SELECT');
});

test('入库前过滤：finalize/chronicleAdd/npcMemoryAdd/secretAddS 命中敏感词自动打 quarantined，本地原文不变、出站占位',()=>{
  const {run}=setupWorld();
  run(`
    chronicleAdd('包含色情词汇的传闻');
    npcMemoryAdd('方嫔','提及教唆自杀之事');
    secretAddS(state,'方嫔','涉及冰毒的秘闻','把柄');
    state.secrets[0].learned=true;
    finalize({narrative:'涉及贩毒的故事',hasEvent:false,options:[],changes:[],statePatch:{log:'贩毒日志'}},
      {focus:'测试',choice:'普通选项',playerWords:[{who:'方嫔',text:'说及吸毒'}]});
  `);
  assert.equal(run('state.chronicle[0].quarantined'),true);
  assert.equal(run('state.npcs.方嫔.memories[0].quarantined'),true);
  assert.equal(run('state.secrets[0].quarantined'),true);
  assert.equal(run('history[0].quarantined'),true);
  assert.equal(run('history[0].playerWords[0].quarantined'),true);
  // 本地原文仍在
  assert.match(run('state.secrets[0].text'),/冰毒/);
  assert.match(run('state.chronicle[0].text'),/色情/);
  assert.match(run('history[0].narrative'),/贩毒/);
  // 出站已被隔离
  assert.doesNotMatch(run('secretsBrief("方嫔")'),/冰毒/);
  assert.doesNotMatch(run('JSON.stringify(buildMessages("hi",{kind:"routine"}))'),/色情|冰毒|贩毒|吸毒|教唆自杀/);
});

test('已知敏感词在老档中未打标时，出站隔离仍能替换占位并保留本地原文',()=>{
  const {run}=setupWorld();
  run(`
    state.secrets=[{id:'sec1',who:'方嫔',text:'旧档秘密涉及冰毒',kind:'把柄',learned:true,used:false}];
    history=[{turn:1,focus:'旧',choice:'旧',narrative:'旧档叙述涉及色情',log:'旧档日志涉及贩毒',
      playerWords:[{who:'方嫔',text:'旧档原话涉及吸毒'}]}];
  `);
  const out=run('JSON.stringify(buildMessages("今天好吗",{kind:"routine",openingWho:"方嫔"}))');
  assert.doesNotMatch(out,/冰毒|色情|贩毒|吸毒/);
  assert.match(out,/旧事已略/);
  assert.match(run('state.secrets[0].text'),/冰毒/);
  assert.match(run('history[0].narrative'),/色情/);
});

test('预设选项触发 sceneRound（无 _sceneDrafts）被拦时仍撤回玩家行并回填输入框',async()=>{
  const {run,ctx,dom}=setupWorld();
  installFetch(ctx,()=>Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true})));
  run(`
    sceneCtx={who:'方嫔',cast:['方嫔'],meta:{where:'御花园',when:'申时'},lines:[{who:'npc',name:'方嫔',text:'你来了。'}],ledger:[],round:1,lastOptions:[]};
    phase='EVENT_CHOICE';
    Game.bubble=(who,name,text)=>{
      const body=$('#chatBody');
      if(who==='me')body.insertAdjacentHTML('beforeend','<div class="bubble me">'+text+'</div>');
      else body.insertAdjacentHTML('beforeend','<div class="bubble '+who+'">'+text+'</div>');
    };
    Game.bubble('npc','方嫔','你来了。');
    Game.bubble('me','','提及色情');
    Game.sceneRound('提及色情');
  `);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(dom.get('errModal').classList.contains('on'),false);
  assert.equal(run('sceneCtx.lines.length'),1);
  assert.equal(dom.get('chatInput').value,'提及色情');
});

test('round1 自由行事被拦：原稿退回行事栏，不弹 errCard',async()=>{
  const {run,ctx,dom,toasts}=setupWorld();
  installFetch(ctx,()=>Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true})));
  run(`Game.round1('涉及色情的吩咐','吩咐·测试',0,{freeAction:true,draft:'涉及色情的吩咐',skipDice:true,mode:{kind:'act',text:'涉及色情的吩咐',who:''}})`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(dom.get('errModal').classList.contains('on'),false);
  assert.equal(run('phase'),'FOCUS_SELECT');
  assert.equal(run('UI._focusDraft?.text'),'涉及色情的吩咐');
  assert.ok(toasts.some(t=>t.includes('未通过平台审核')));
});

function setupChamber(){
  const w=setupWorld();
  w.run(`
    state.protagonist.age=19;state.world.emperor.age=24;
    state.pregnancy=null;state.postpartumUntil=0;state.energy=65;
    state.emperor.intimacy=46;state.emperor.favor=52;
    state.emperor.memories=[];
    state.emperor.privateMood='心下微动';
    state.relationships[emperorKey()]={type:'宠爱',value:52};
    state.nightForce=state.turn;
    const _v=resolveNight(state.turn);
    _v.phase='together';_v.step=1;_v.actions=['hand','hug','share'];
    _v.lines=[{who:'npc',name:emperorKey(),text:'你坐近些。'}];
    Game.setChatBg=Game.setChatSpeaker=Game.scrollChatEnd=Game.renderActChip=Game.saveChamber=Game.finishChamberMorning=()=>{};
    Game.renderSceneOpts=()=>{phase='EVENT_CHOICE'};
    Game.bubble=(who,name,text)=>{
      const body=$('#chatBody');
      body.insertAdjacentHTML('beforeend','<div class="bubble '+who+'">'+text+'</div>');
    };
    Game.resumeChamber(_v);
  `);
  return w;
}

test('侍寝夜话含嫌疑词被拦：不自动降级重试、撤回玩家行、回填原稿、明确提示审核拦截与可分寝，且能分寝离开',async()=>{
  const {run,ctx,dom}=setupChamber();
  const sent=[];
  const blockedWord='这是一句涉及色情的夜话';
  installFetch(ctx,body=>{
    sent.push(body);
    return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
  });
  dom.get('chatInput').value=blockedWord;
  run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,1,'含嫌疑词的夜话输入不应自动降级重试');
  assert.equal(dom.get('errModal').classList.contains('on'),false,'夜话被拦不应弹 errModal');
  assert.equal(dom.get('chatInput').value,blockedWord,'原稿应回填输入框');
  assert.equal(run('sceneCtx.lines.length'),1,'被拦玩家行应被撤回');
  assert.equal(run('chamberCurrent().lines.length'),1,'持久夜话记录不含被拦行');
  assert.match(dom.get('chatBody').lastElementChild.innerHTML,/未通过平台审核.*已撤回.*换个说法.*分寝/);
  // 验证可以正常分寝离开
  run(`Game.restChamber('separate',chamberCurrent().step)`);
  assert.equal(run('chamberCurrent().outcome'),'separate','应允许分寝离开');
});

test('侍寝夜话中毒在帝王记忆（含较早 open 记忆）时：单次精简重试自愈成功，后续出站脱敏且本地保留原文',async()=>{
  const {run,ctx,dom}=setupChamber();
  const poison='EMP_MEM_UNKNOWN_POISON';
  const sent=[];
  installFetch(ctx,body=>{
    sent.push(body);
    if(JSON.stringify(body.messages).includes(poison)){
      return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
    }
    return jsonResp({narrative:'',scene:{who:'皇帝',state:'ongoing',
      parts:[{who:'皇帝',type:'say',text:'朕知道了，早些歇息。'}],
      chamber:{phase:'together',action:'none',player:'none',emperor:'none',mood:'平和',actions:['hand','hug','share']}}});
  });
  run(`
    state.emperor.memories=[{xun:'第1旬',type:'分歧',open:true,text:'旧怨'+${JSON.stringify(poison)}}];
    for(let i=0;i<14;i++)state.emperor.memories.push({xun:'第'+(i+2)+'旬',type:'共历',open:false,text:'日常谈笑'+i});
  `);
  dom.get('chatInput').value='今夜风静。';
  run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,2,'首次被拦后应自动精简重试一次');
  assert.match(JSON.stringify(sent[0].messages),new RegExp(poison),'首次请求携带了较早的 open 帝王记忆');
  assert.doesNotMatch(JSON.stringify(sent[1].messages),new RegExp(poison),'精简重试必须剥离帝王记忆');
  assert.equal(run('state.emperor.memories[0].quarantined'),true,'较早的 open 帝王记忆应被标记隔离');
  assert.match(run('state.emperor.memories[0].text'),new RegExp(poison),'本地原文保留');
  assert.equal(run('chamberCurrent().step'),2,'精简自愈后本轮正常推进');
  // 后续正常请求不得再携带该毒词
  dom.get('chatInput').value='陛下近来可好？';
  run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,3,'隔离后下一轮一次成功');
  assert.doesNotMatch(JSON.stringify(sent[2].messages),new RegExp(poison),'后续请求不得再携带被隔离帝王记忆');
  assert.match(JSON.stringify(sent[2].messages),/旧事已略/,'被隔离帝王记忆应出站占位');
});

test('侍寝夜话精简重试后仍被拦：只重试一次、不误标帝王记忆、回填原稿并提示可分寝',async()=>{
  const {run,ctx,dom}=setupChamber();
  const sent=[];
  installFetch(ctx,body=>{
    sent.push(body);
    return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
  });
  run(`state.emperor.memories=[{xun:'第1旬',type:'共历',open:false,text:'正常旧事'}]`);
  dom.get('chatInput').value='平台未收录的某词';
  run(`Game.sceneCustom()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  assert.equal(sent.length,2,'最多 1 次正常 + 1 次精简');
  assert.equal(run('!!state.emperor.memories[0].quarantined'),false,'精简仍被拦时不误标帝王记忆');
  assert.equal(dom.get('chatInput').value,'平台未收录的某词','原稿应回填输入框');
  assert.match(dom.get('chatBody').lastElementChild.innerHTML,/未通过平台审核.*换个说法.*分寝/);
});

test('侍寝夜话赠礼/献艺被拦：明确提示未扣除精力或物品、未通过审核、可分寝',async()=>{
  const {run,ctx,dom}=setupChamber();
  installFetch(ctx,()=>Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true})));
  await run(`Game.requestChamberTurn('拿出玉簪',{gift:{item:{name:'玉簪'},who:'皇帝',intentText:'涉及色情的话',canTransfer:true}})`);
  assert.match(dom.get('chatBody').lastElementChild.innerHTML,/未通过平台审核.*未扣除精力或物品.*换个说法.*分寝/);
});

test('收场结算降级重试成功（含已隔离旧档 marked=false）：向玩家明示未结算部分作废、已确认内容保留',async()=>{
  const {run,ctx,dom}=setupWorld();
  const sent=[];
  const unknownPoison='SETTLE_UNKNOWN_POISON';
  installFetch(ctx,body=>{
    sent.push(body);
    if(JSON.stringify(body.messages).includes(unknownPoison)){
      return Promise.reject(Object.assign(new Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true}));
    }
    return jsonResp({narrative:'各自散去。',scene:{state:'resolve',who:'方嫔'},changes:[],statePatch:{}});
  });
  const bubbles=[];
  ctx._recBubble=(side,name,text)=>bubbles.push({side,text});
  run(`
    history=[{turn:1,focus:'旧',choice:'旧',narrative:'旧'+${JSON.stringify(unknownPoison)},quarantined:true}];
    state.chronicle=[{time:'第1旬',text:'已隔离',quarantined:true}];
    state.lastNode='已隔离';state.lastNodeQuarantined=true;
    state.plots=[{id:'p1',title:'茶会风波',note:'旧注'+${JSON.stringify(unknownPoison)},stage:'进行中',noteQuarantined:true}];
    state.npcs.方嫔.memories=[];state.npcs.方嫔.profile.recent=[];
    state.emperor.memories=[];
    sceneCtx={who:'方嫔',cast:['方嫔'],meta:{where:'御花园',when:'申时'},
      lines:[{who:'npc',name:'方嫔',text:'你来了。'},{who:'me',text:'说及'+${JSON.stringify(unknownPoison)},listener:'方嫔'}],
      ledger:[],round:2};
    phase='EVENT_CHOICE';
    Game.bubble=(side,name,text)=>_recBubble(side,name,text);
  `);
  await run(`Game.sceneEnd()`);
  for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));
  const settleReqs=sent.filter(b=>String(b.messages?.[0]?.content||'').includes('当前存档'));
  assert.equal(settleReqs.length,2,'首次收场被拦后应触发一次降级重试');
  assert.match(JSON.stringify(settleReqs[0].messages),new RegExp(unknownPoison),'首次收场请求含毒词');
  assert.doesNotMatch(JSON.stringify(settleReqs[1].messages),new RegExp(unknownPoison),'降级收场请求不得含毒词');
  assert.ok(bubbles.some(b=>b.side==='sys'&&/已经确认并记下的内容会保留/.test(b.text)&&/尚未结算的部分作废/.test(b.text)),
    '降级收尾成功时应明示已确认内容保留、尚未结算部分作废，实际气泡: '+JSON.stringify(bubbles));
  assert.equal(dom.get('errModal').classList.contains('on'),false);
});
