// node --test tools/test-model-efficiency.mjs。所有请求都在本地拦截。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const calls=[],replies=[],targets=[];
  const settings={apiKey:'offline',baseUrl:'https://invalid.example/v1',model:'sample',stream:false};
  const ctx=vm.createContext({
    crypto:{randomUUID:()=> '12345678-1234-4123-8123-123456789abc'},
    URL,AbortController,TextDecoder,console:{info(){},warn(){}},setTimeout(){},clearTimeout,
    document:{documentElement:{dataset:{}},addEventListener(){}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>JSON.stringify(settings)},
    fetch:async(url,opts)=>{
      calls.push(JSON.parse(opts.body));targets.push({url,key:opts.headers.Authorization,redirect:opts.redirect});
      const r=replies.shift();
      assert.notEqual(r,undefined,'意外增加了请求');
      if(typeof r==='function')return r(opts.signal);
      if(r instanceof Response)return r;
      return Response.json({choices:[{message:{content:r},finish_reason:'stop'}],
        usage:{prompt_tokens:70,completion_tokens:10,prompt_tokens_details:{cached_tokens:20}}});
    }
  });
  const run=code=>vm.runInContext(code,ctx);
  for(const f of ['content','rules','storage','model','ui','game'])run(readFileSync('js/'+f+'.js','utf8'));
  ctx.setTimeout=setTimeout; // 跳过封面定时器，接口仍用真实的超时逻辑。
  run(`state={turn:80,time:{year:4,month:5,xun:'上旬'},location:'桂宫',energy:80,world:{dynasty:'晏'},
    protagonist:{name:'叶初晴',rank:'正七品常在',skills:{},attributes:{体质:65}},
    relationships:{冯嫔:{value:32}},npcs:{冯嫔:{name:'冯嫔',known:true,rank:'嫔',profile:{traits:['谨慎']},
    memories:[{text:'她曾亲自替你解围。'}]}},secrets:[{id:'sec1',who:'冯嫔',kind:'旧事',text:'未揭晓的密函'},
    {id:'sec2',who:'冯嫔',kind:'旧事',text:'已经证实的玉佩来历',learned:true}],
    inventory:[],plots:[],pending:[]};
    Game.homeLocation=()=>'桂宫';`);
  const messages=[{role:'user',content:'原始请求'}];
  const ask=opts=>ctx.callModel('',{messages,...opts});
  return {run,settings,ask,messages,calls,replies,targets};
}

test('各轮保留独立的输入预算、真实分寸和收场契约，不预写玩家的接话',()=>{
  const {run}=fixture();
  run("sceneCtx={who:'冯嫔',lines:[],round:2,ledger:[]}");
  const routine=run("buildStaticSystem('routine')"),event=run("buildStaticSystem('event')");
  const talk=run("buildSceneSystem('冯嫔')"),settle=run("buildSettleSystem()");
  assert.ok(routine.length<6500&&event.length<10000&&talk.length<7000&&settle.length<7400);
  assert.match(routine,/本轮无戏/);
  assert.doesNotMatch(routine,/【开场】|scene\.parts 分段/);
  assert.match(event,/【开场】/);
  assert.match(talk,/她曾亲自替你解围/);
  assert.match(talk,/已经证实的玉佩来历/);
  assert.match(settle,/scene\.state="resolve"/);
  for(const s of [event,talk]){
    assert.match(s,/"options":\[\]/);
    assert.doesNotMatch(s,/两项接话|接话写法|未揭晓的密函/);
  }
});

test('长档只取相关旧物、在办凭证和近期内容；本地存档、已知把柄和进度不变',()=>{
  const {run}=fixture();
  run(`state.plots=[{id:'案卷',title:'核实账目',stage:'进行中',next:'出示原件'}];
    state.pending=[{text:'旧约',work:{note:'纸张已备',next:'等来信',due:82}}];
    state.inventory=[{name:'紫檀匣',count:1},{name:'原件',count:1,plotId:'案卷'},
      ...Array.from({length:300},(_,i)=>({name:'娟花'+i,count:1,crafted:true,effect:'旧作'.repeat(40)}))];
    state.repertoire=[{name:'旧曲'},...Array.from({length:100},(_,i)=>({name:'曲目'+i}))];
    state.localExtra='只留本机'.repeat(2000);
    history=Array.from({length:80},(_,i)=>({turn:i,log:'旧记录第'+i+'条',narrative:'正文第'+i+'条'}));
    const before=JSON.stringify({state,history});`);
  run("sceneWhoHint='冯嫔'");
  const text=run("JSON.stringify(buildMessages('拿出紫檀匣，弹奏旧曲',{kind:'event'}))");
  const close=run("JSON.stringify(buildSettleMessages('已拿出紫檀匣，弹奏旧曲'))");
  for(const prompt of [text,close]){
    assert.match(prompt,/紫檀匣/);
    assert.match(prompt,/原件/);
    assert.match(prompt,/旧曲/);
    assert.match(prompt,/娟花299/);
    assert.match(prompt,/纸张已备/);
    assert.match(prompt,/已经证实的玉佩来历/);
    assert.doesNotMatch(prompt,/未揭晓的密函|只留本机|娟花100|旧记录第1条/);
  }
  assert.match(text,/正文第79条/);
  assert.equal(run("compactState(state,'拿出紫檀匣').inventory.length"),12);
  assert.equal(run('before===JSON.stringify({state,history})'),true);
});

test('同类手作不反复列出上百条，明确指定的旧物和任务专用物仍在',()=>{
  const {run}=fixture();
  const hits=run(`plotEvidenceItems([
    {name:'旧契',plotId:'p1'},{name:'银线绣花手帕'},
    ...Array.from({length:160},(_,i)=>({name:'素色绣花手帕'+i}))
  ],{id:'p1',next:'交付银线绣花手帕'},'一件绣花手帕').map(it=>it.name)`);
  assert.ok(hits.includes('旧契')&&hits.includes('银线绣花手帕')&&hits.includes('素色绣花手帕159'));
  assert.equal(hits.length,6);
  assert.equal(run("plotTextMatcher('当面完成任务',2)('当面')"),false);
  assert.equal(run("plotTextMatcher('绣花手帕',4)('刚做好绣花手帕')"),true);
});

test('普通轮只传一次本轮输入，收尾逐句看完整记录，早段证词与转述仍分开',()=>{
  const {run}=fixture();
  run(`sceneCtx={who:'冯嫔',meta:{where:'御花园'},ledger:['约好下旬回话'],lines:[
    {who:'npc',name:'冯嫔',text:'我答应你下旬回话。'},
    ...Array.from({length:40},(_,n)=>({who:'narr',text:'场面变化'+n})),
    {who:'quote',name:'管事',text:'未核实的转述'},
    {who:'me',text:'还请过目'}]};`);
  assert.doesNotMatch(run("Game.sceneContextBlock({currentChoice:'还请过目'})"),/还请过目/);
  const close=run("Game.sceneContextBlock({review:true})+dialogueTaskPrompt([],false,Game.sceneItemReviewRows(sceneCtx))");
  assert.match(close,/御花园[\s\S]*未核实的转述[\s\S]*约好下旬回话/);
  assert.equal(close.split('我答应你下旬回话。').length,2);
  assert.equal(close.split('还请过目').length,2);
  assert.equal(run('Game.sceneItemReviewRows(sceneCtx).length'),42);
});

test('空白、截断、格式和内容纠正共用一次重试，统计合并两次已报告用量',async()=>{
  for(const first of ['', '{"narrative":"半截"', '无效文本', '{"narrative":"漏了场景"}']){
    const {run,ask,calls,replies,messages}=fixture();
    replies.push(first,'{"narrative":"没写完"');
    await assert.rejects(ask({review:()=> '重新开场'}),e=>e.truncated===true);
    assert.equal(calls.length,2);
    assert.ok(calls[1].messages[0].content.startsWith('原始请求\n'));
    assert.equal(messages[0].content,'原始请求');
    assert.equal(run('lastApiStat.in'),140);
    assert.equal(run('lastApiStat.cache'),40);
    assert.equal(run('modelControllers.size'),0);
  }
});

test('当面台词可省略空旁白，不补无效对象或截断的结算',async()=>{
  const {ask,calls,replies,run}=fixture();
  replies.push('{"scene":{"state":"ongoing","who":"冯嫔","parts":[{"type":"say","who":"冯嫔","text":"请坐。"}]}}');
  const raw=await ask();
  assert.equal(calls.length,1);
  assert.equal(run('parsePayload('+JSON.stringify(raw)+').hasEvent'),true);
  assert.throws(()=>run("parsePayload('{}')"),/narrative/);
});

test('只为明确拒绝的参数回退，同接口后续不试错，换模型恢复原始设置',async()=>{
  const {ask,calls,replies,settings}=fixture();
  settings.stream=true;
  const ok='{"narrative":"已读"}';
  replies.push(new Response('unsupported stream',{status:400}),new Response('invalid response_format',{status:422}),ok,ok,ok);
  await ask();await ask();settings.model='other';await ask();
  assert.deepEqual(calls.map(c=>[!!c.stream,!!c.response_format]),[[true,true],[false,true],[false,false],[false,false],[true,true]]);
  replies.push(new Response('rate limited',{status:429}));
  await assert.rejects(ask(),/429/);
  assert.equal(calls.length,6);
});

test('流式收到 DONE 即读完，中文跨数据块也能拼好，不等待服务器断开',async()=>{
  const {ask,replies,calls,settings}=fixture();
  settings.stream=true;
  const raw='{"narrative":"你起身告退。"}';
  const bytes=new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta:{content:raw}}]})+'\r\n\r\ndata: [DONE]\r\n\r\n');
  let cancelled=false;
  const stream=new ReadableStream({
    start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b))},
    cancel(){cancelled=true}
  });
  replies.push(new Response(stream,{headers:{'Content-Type':'text/event-stream; charset=UTF-8'}}));
  assert.equal(await ask({timeoutMs:400}),raw);
  assert.equal(cancelled,true);assert.equal(calls.length,1);
});

test('脱困时同时停止前台和后台请求，不能在原请求结束后偷偷重试',async()=>{
  const {ask,run,replies,calls}=fixture();
  const pending=signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
  replies.push(pending,pending);
  const first=ask(),second=ask({background:true});
  assert.equal(run('modelControllers.size'),2);
  run('cancelInFlight()');
  for(const r of await Promise.allSettled([first,second]))assert.equal(r.reason?.name,'AbortError');
  assert.equal(run('modelControllers.size'),0);
  assert.equal(calls.length,2);
});

test('取消后才送到的回复不能覆盖新一轮的用量，也不会重新生成',async()=>{
  const {ask,run,replies,calls}=fixture();
  let deliver;
  replies.push(()=>new Promise(resolve=>{deliver=resolve}),'{"narrative":"新一轮"}');
  const late=ask();
  run('cancelInFlight()');
  await ask();
  deliver(Response.json({choices:[{message:{content:''}}],usage:{prompt_tokens:999}}));
  await assert.rejects(late,e=>e.name==='AbortError');
  assert.equal(run('lastApiStat.in'),70);
  assert.equal(run('modelControllers.size'),0);
  assert.equal(calls.length,2);
});

test('超时、无密钥、内容过长或网关内部错误都不重复发送',async()=>{
  const {ask,run,replies,calls,settings}=fixture();
  settings.stream=true;
  replies.push(signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason))),
    new Response('upstream context too long',{status:400}),new Response('stream unavailable',{status:500}));
  await assert.rejects(ask({timeoutMs:15}),e=>e.timeout);
  await assert.rejects(ask(),/400/);
  await assert.rejects(ask(),/500/);
  settings.apiKey='';settings.baseUrl=null;
  await assert.rejects(ask(),e=>e.noKey);
  assert.equal(calls.length,3);
  assert.equal(run('modelControllers.size'),0);
});

test('道具请求失败会退回，连点重试也只扣一次，提示词不叠加',async()=>{
  const {run,replies,calls}=fixture();
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  run(`let failed=false,result='',errorText='';
    const errModal={classList:{contains:()=>failed,remove:()=>{failed=false}}};
    document.querySelector=()=>errModal;
    UI.errCard=msg=>{failed=true;errorText=msg};
    toast=UI.showBusy=UI.hideBusy=UI.updateStatusbar=UI.closeSheet=Game.backHome=()=>{};
    UI.actResult=(_,text)=>{result=text};
    syncActionState=()=>{};settleAtXun=action=>action();
    phase='FOCUS_SELECT';
    state.inventory=[{name:'莲纹安神符',count:1,usable:true}];
    const cost=focusEnergyCost('使用道具');`);
  replies.push(new Response('限流',{status:429}),new Response('限流',{status:429}),
    '{"narrative":"你收起纸符。","hasEvent":false,"statePatch":{"log":"用了纸符。"}}');
  run('for(let i=0;i<5;i++)Game.useItem(0)');
  for(let n=1;n<=2;n++){
    await tick();
    assert.equal(calls.length,n);
    assert.match(run('errorText'),/429/);
    assert.equal(run('state.inventory[0].count'),1);
    assert.equal(run('state.energy'),80);
    run('for(let i=0;i<5;i++)Game.errRetry()');
  }
  await tick();
  assert.equal(calls.length,3);
  assert.deepEqual(calls[0].messages,calls[2].messages);
  assert.equal(run('state.inventory[0]?.count||0'),0);
  assert.equal(run('state.energy===80-cost'),true);
  assert.equal(run('result'),'你收起纸符。',run('errorText'));
  assert.equal(run('lastRequest'),null);
});

test('对话失败后重试，整场证词、交物复核和收尾请求仍各只有一次',async()=>{
  const {run,replies,calls}=fixture();
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  run(`let failed=false,settles=0;
    document.querySelector=()=>({classList:{contains:()=>failed,remove:()=>{failed=false}}});
    UI.errCard=()=>{failed=true};
    Game.chatBusy=Game.renderSceneOpts=()=>{};
    Game._sceneResolve=()=>{settles++};
    settleAtXun=action=>action();
    state.inventory=[{name:'梅花帕',count:1}];
    sceneCtx={who:'冯嫔',round:3,ledger:[],lines:[
      {who:'me',text:'这方梅花帕你且看看。'},
      {who:'npc',name:'冯嫔',text:'颜色配得雅致。'}
    ]};phase='EVENT_CHOICE';`);
  replies.push(new Response('限流',{status:429}),'{"narrative":"你起身告退。","scene":{"state":"resolve","who":"冯嫔"},"taskUpdates":[]}',
    '{"dialogueFacts":[],"dialogueGifts":[],"taskUpdates":[],"itemTransfers":[],"payments":[]}');
  run("Game.requestScene('收场','（结束对话）',undefined,undefined,undefined,true)");
  await tick();
  assert.equal(run('failed'),true);
  run('for(let i=0;i<5;i++)Game.errRetry()');
  await tick();
  assert.equal(calls.length,3);
  assert.deepEqual(calls[0].messages,calls[1].messages);
  const record=JSON.parse(calls[2].messages.at(-1).content);
  assert.equal(record.rows.filter(r=>r.text==='这方梅花帕你且看看。').length,1);
  assert.equal(record.items.filter(r=>r.name==='梅花帕').length,1);
  for(const word of ['全场物品复核','这方梅花帕你且看看。','整场待办审查']){
    assert.equal(calls[1].messages.at(-1).content.split(word).length,2,word);
  }
  assert.equal(run('settles'),1);
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('lastRequest'),null);
});

test('妙言生成中手写接话会立即停掉旧请求，手写内容保留，仍能重新生成',async()=>{
  const {run,replies,calls}=fixture();
  run(`const editor={value:'',addEventListener(type,fn){this.onedit=fn},removeEventListener(){this.onedit=null}};
    const elements={};
    document.querySelector=id=>id==='#chatInput'?editor:(elements[id]??={});
    Game.closeMiaoyan=()=>{};
    phase='EVENT_CHOICE';
    sceneCtx={who:'冯嫔',round:2,lines:[{who:'npc',name:'冯嫔',text:'新茶可还合口？'}]};`);
  let cancelled=false;
  replies.push(signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>{
    cancelled=true;reject(signal.reason);
  })),'{"reply":"这茶香得很。"}');
  const pending=run("Game.makeMiaoyan('拟一句')");
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(calls.length,1);
  run("editor.value='多谢娘娘。';editor.onedit()");
  assert.equal(cancelled,true);
  await pending;
  assert.equal(run('editor.value'),'多谢娘娘。');
  assert.equal(run('editor.onedit'),null);
  assert.equal(run('modelControllers.size'),0);
  assert.equal(run('sceneCtx.miaoyan.busy'),false);
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(run('editor.value'),'这茶香得很。');
  assert.equal(calls.length,2);
});

test('锦囊沿妙言的辅助通道拟稿，展开不发请求，连点只结算一份笔墨，缺少台词不结算',async()=>{
  const {run,calls,replies,targets}=fixture();
  run(`const elements={},lanes=[],notes=[];
    document.querySelector=id=>(elements[id]??={hidden:true});
    toast=msg=>notes.push(msg);
    globalThis.Trial={scope:true,usesInk:(_s,lane)=>{lanes.push(lane);return true},
      routeType:()=> 'songyan',routeModel:()=> 'offline',endpoint:()=> 'https://invalid.example/api/trial/chat',refresh:async()=>{}};
    phase='EVENT_CHOICE';
    state.protagonist.familyBackstory='从小谨慎，不轻易开口。';
    sceneCtx={who:'冯嫔',scheme:{stage:'发难',who:'未明对手'},round:2,
      lines:[{who:'npc',name:'冯嫔',text:'你当真见过那封信？'}]};
    Game.toggleInter();Game.interAct('strategy')`);
  assert.equal(calls.length,0);
  const reply=content=>Response.json({choices:[{message:{content},finish_reason:'stop'}],inkReceipt:'test-receipt'});
  replies.push(reply('{"reply":"娘娘是几时见到的？"}'),Response.json({ok:true}));
  await Promise.all([run("Game.makeMiaoyan('投石问路')"),run("Game.makeMiaoyan('引蛇出洞')")]);
  assert.deepEqual(Array.from(run('lanes')),['other']);
  assert.deepEqual(targets.map(t=>new URL(t.url).pathname),['/api/trial/chat','/api/trial/settle']);
  assert.deepEqual(calls[1],{actionId:calls[0].actionId,inkReceipt:'test-receipt'});
  const messages=JSON.stringify(calls[0].messages);
  assert.match(messages,/从小谨慎/);
  assert.match(messages,/投石问路/);
  assert.doesNotMatch(messages,/未明对手|未揭晓的密函/);
  replies.push(reply('{"options":[]}'));
  await run('Game.makeMiaoyan()');
  assert.equal(calls.length,3);
  assert.deepEqual(calls[2].messages,calls[0].messages);
  assert.equal(run("$('#chatInput').value"),'娘娘是几时见到的？');
  assert.match(run('notes.at(-1)'),/重试/);
});

test('剧情开场与接话走主模型，其他走辅助模型，留空沿用原配置；同一请求的重试不换模型',async()=>{
  const {run,settings,ask,calls,replies}=fixture();
  settings.otherModel=' support ';
  for(const opts of [{kind:'event'},{storyCheck:'scene'},{modelLane:'story'},{storyCheck:'settle'},{kind:'routine'},{expect:'openingRank'},{expect:'miaoyan'}]){
    replies.push(opts.expect==='miaoyan'?'{"reply":"妾明白。"}':'{"narrative":"已处理。"}');
    await ask(opts);
  }
  assert.deepEqual(calls.map(x=>x.model),['sample','sample','sample','support','support','support','support']);
  assert.equal(run('lastApiStat.lane'),'other');
  replies.push('不完整','{"narrative":"已处理。"}');
  await ask({storyCheck:'scene'});
  assert.deepEqual(calls.slice(-2).map(x=>x.model),['sample','sample']);
  settings.otherModel='  ';
  replies.push('{"narrative":"已处理。"}');
  await ask({storyCheck:'settle'});
  assert.equal(calls.at(-1).model,'sample');
});

test('试玩继续走统一入口；带存档的迷糊蝶确认只认可其他用途模型',async()=>{
  const {run,settings,ask,calls,replies}=fixture();
  settings.otherModel='support';
  run("globalThis.Trial={usesInk:()=>true,routeType:(_,lane)=>lane==='other'?'hui':'songyan',routeModel:(_,lane)=>lane==='other'?'deepseek-flash':'claude-haiku-5-5',endpoint:()=>'/api/trial-chat',refresh(){}}");
  replies.push('{"narrative":"已处理。"}');
  await ask({storyCheck:'settle'});
  assert.equal(calls.at(-1).model,'deepseek-flash');
  assert.equal(calls.at(-1).inkType,'hui');
  assert.equal(run('lastApiStat.lane'),'trial');
  replies.push('{"narrative":"已开场。"}');
  await ask({kind:'event'});
  assert.equal(calls.at(-1).model,'claude-haiku-5-5');
  assert.equal(calls.at(-1).inkType,'songyan');
  run("Trial.usesInk=()=>false;globalThis.ButterflySaveConsent={endpoint:()=> 'https://invalid.example/v1/chat/completions'}");
  const opts={expect:'butterflyGuide',approvedEndpoint:'https://invalid.example/v1/chat/completions'};
  await assert.rejects(ask({...opts,approvedModel:'sample'}),/重新确认/);
  replies.push('{"status":"answer","answer":"看宫谱。"}');
  await ask({...opts,approvedModel:'support'});
  assert.equal(calls.at(-1).model,'support');
});

test('API 页面呈现两档；切换常用配置时恢复两档，旧配置可清空辅助模型',()=>{
  const {run}=fixture();
  assert.match(run('UI.paneApi()'),/routeStoryApi[\s\S]*routeOtherApi/);
  const result=run(`var config={model:'saved-main',otherModel:'saved-other',apiKey:'fake',baseUrl:'https://example.invalid'};
    saveSettings=s=>{config=s;};loadSettings=()=>config;
    UI.renderSheet=()=>{};toast=()=>{};readApiProfiles=()=>[
      {baseUrl:config.baseUrl,apiKey:'fake',model:'new-main',otherModel:'new-other'},
      {baseUrl:config.baseUrl,apiKey:'fake',model:'old-main'}
    ];
    Game.applyApiProfile(0);
    const a=configuredModel(config,'other');
    Game.applyApiProfile(1);
    [a,configuredModel(config,'other')].join(',')`);
  assert.equal(result,'new-other,old-main');
});

test('常用接口分流发送各自地址和密钥；删除一项不会把请求串到另一家',async()=>{
 const {run,settings,ask,replies,targets,calls}=fixture();
 Object.assign(settings,{apiKey:'',apiProfiles:[
   {baseUrl:'https://story.example/v1',model:'story-model',apiKey:'fixture-story'},
   {baseUrl:'https://aux.example/v1',model:'aux-model',apiKey:'fixture-aux'}
 ],storyApiProfile:'legacy-0',otherApiProfile:'legacy-1'});
 for(const opts of [{kind:'event'},{expect:'miaoyan'}]){
   replies.push(opts.kind?'{"narrative":"已开场。"}':'{"reply":"妾明白。"}');
   await ask(opts);
 }
 assert.deepEqual(targets,[
   {url:'https://story.example/v1/chat/completions',key:'Bearer fixture-story',redirect:'error'},
   {url:'https://aux.example/v1/chat/completions',key:'Bearer fixture-aux',redirect:'error'}
 ]);
 assert.deepEqual(calls.map(x=>x.model),['story-model','aux-model']);
 assert.equal(run("routedModelReady('story')&&routedModelReady('other')"),true);
 settings.apiProfiles=JSON.parse(run('JSON.stringify(readApiProfiles().slice(1))'));
 assert.equal(run("routedModelReady('story')"),false);
 await assert.rejects(ask({kind:'event'}),/所选常用接口已删除/);
 assert.equal(targets.length,2);
 replies.push('{"narrative":"仍可核账。"}');
 await ask({storyCheck:'settle'});
 assert.equal(targets.at(-1).key,'Bearer fixture-aux');
});
test('下拉即保存；改备注不改分工；另一路留空明确跟随剧情',()=>{
 const {run,settings}=fixture();
 settings.apiProfiles=[{baseUrl:'https://one.example/v1',apiKey:'test-one',model:'one'},{baseUrl:'https://two.example/v1',apiKey:'test-two',model:'two'}];
 const values=run(`var cfg=loadSettings();loadSettings=()=>cfg;saveSettings=s=>{cfg=s;};Game.clearApiTest=()=>{};
  Game.assignApiProfile('story','legacy-1');Game.assignApiProfile('other','legacy-0');
  const selected=readApiProfiles();selected[1].note='慢速';writeApiProfiles(selected);
  const result=[configuredApi(cfg,'story').model,configuredApi(cfg,'other').model];
  Game.assignApiProfile('other','');result.push(configuredApi(cfg,'other').model);
  result.join(',')`);
 assert.equal(values,'two,one,two');
 assert.doesNotMatch(run('UI.paneApi()'),/setOtherModel|两者共用/);
});

test('内测计费只结通过的那次，自动修复和重复确认共用行动号',async()=>{
  const {run,ask,calls,replies,targets}=fixture();
  run(`globalThis.Trial={scope:true,usesInk:()=>true,routeType:()=> 'songyan',routeModel:()=> 'haiku',
    endpoint:()=> 'https://dev.example/api/trial/chat',refresh:async()=>null};`);
  const valid=JSON.stringify({narrative:'听见鸟鸣。',hasEvent:false,options:[],statePatch:{log:'在树下小坐'}});
  const gateway=(text,receipt)=>Response.json({choices:[{message:{content:text},finish_reason:'stop'}],inkReceipt:receipt});
  replies.push(gateway('不是合法 JSON','discarded'),gateway(valid,'accepted'),Response.json({settled:true}));
  assert.equal(await ask({}),valid);
  assert.deepEqual(targets.map(x=>String(x.url)),['https://dev.example/api/trial/chat','https://dev.example/api/trial/chat','https://dev.example/api/trial/settle']);
  assert.ok(calls[0].actionId);assert.equal(calls[0].actionId,calls[1].actionId);
  assert.deepEqual(calls[2],{actionId:calls[0].actionId,inkReceipt:'accepted'});
});

test('内测剧情纠偏可以选定上屏回包后结账；旧候选、失败和自配接口不产生结账请求',async()=>{
  const {run,calls,replies,targets}=fixture();
  run(`globalThis.Trial={scope:true,usesInk:()=>true,routeType:()=> 'songyan',routeModel:()=> 'haiku',
    endpoint:()=> 'https://dev.example/api/trial/chat',refresh:async()=>null};
    globalThis.inkTestAction=newTrialInkAction()`);
  const a=JSON.stringify({narrative:'旧候选。',hasEvent:false,options:[],statePatch:{log:'旧'}});
  const b=JSON.stringify({narrative:'新候选。',hasEvent:false,options:[],statePatch:{log:'新'}});
  const gateway=(text,receipt)=>Response.json({choices:[{message:{content:text},finish_reason:'stop'}],inkReceipt:receipt});
  replies.push(gateway(a,'old'),gateway(b,'new'));
  await run(`callModel('',{messages:[{role:'user',content:'对话'}],inkAction:inkTestAction})`);
  await run(`callModel('',{messages:[{role:'user',content:'修正'}],inkAction:inkTestAction})`);
  assert.equal(calls.length,2);
  replies.push(Response.json({settled:true}));
  await run(`settleTrialInk(inkTestAction,${JSON.stringify(b)})`);
  await run(`settleTrialInk(inkTestAction,${JSON.stringify(a)})`);
  assert.equal(calls.length,3);assert.equal(calls[2].inkReceipt,'new');
  replies.push(Response.json({message:'请求失败'},{status:502}));
  await assert.rejects(run(`callModel('',{messages:[{role:'user',content:'对话'}]})`),/请求失败/);
  run(`Trial.usesInk=()=>false`);
  replies.push(a);
  await run(`callModel('',{messages:[{role:'user',content:'另一个接口'}]})`);
  assert.equal(calls.length,5);assert.ok(!calls[4].actionId);assert.match(String(targets[4].url),/invalid.example/);
});

test('梁贤妃普通接话保留同场人物、相关暗流与旧约，不带无关人物账和未揭晓内情',t=>{
  const {run}=fixture();
  run(`Object.assign(state.npcs,{
    梁贤妃:{name:'梁贤妃',realName:'梁清和',rank:'贤妃',known:true,profile:{traits:['谨慎']},lifeArc:{ties:{周才人:-12}},memories:[{text:'你曾借她一册琴谱'}]},
    周才人:{name:'周才人',realName:'周惜玉',rank:'才人',known:true},
    陆美人:{name:'陆美人',rank:'美人',known:true}
  });
  sceneCtx={who:'梁贤妃',lines:[],cast:['梁贤妃'],brief:{kind:'social'}};
  history=[{turn:76,log:'陆美人昨夜抄了书'}, {turn:77,log:'梁清和亲自归还琴谱'}];
  state.pending=[{text:'陆美人来取绣样'},{text:'梁清和约你明日试琴'},{text:'无经手人：备好茶'}];
  state.recentConfirmedFacts=['陆美人换了一支簪','梁清和把琴谱交给周才人'];
  state.npcLife={currents:[
    {actor:'周才人',victim:'梁贤妃',trail:[
      {turn:78,date:'上旬',heard:79,notice:'周才人把试琴的名单退了回来，两宫起了争执。',fact:'未公开的底细'},
      {turn:79,notice:'未展示的公报'},
      {turn:79,tip:{heard:79,who:'冯嫔',line:'不能给外人的私话'}}
    ]},
    {actor:'陆美人',victim:'冯嫔',trail:[{turn:79,heard:79,notice:'陆美人托冯嫔修书。'}]}
  ]};
  const saved=JSON.stringify({state,history,sceneCtx});`);
  const scoped=run("buildSceneSystem('梁贤妃',false,'娘娘今日可想听琴？')");
  assert.match(scoped,/两宫起了争执/);
  assert.match(scoped,/她与周才人目前有芥蒂/);
  run(`state.pending.push(...Array.from({length:6},(_,i)=>({text:'陆美人的第'+i+'桩私事：'+'琐事细节'.repeat(25)}))); `);
  const before=run("buildSceneSystem('梁贤妃')");
  const after=run("buildSceneSystem('梁贤妃',false,'娘娘今日可想听琴？')");
  t.diagnostic('同一合成长档，模型系统提示 '+before.length+' → '+after.length+' 字符');
  assert.ok(after.length<before.length);
  run('state.pending.splice(-6);');
  assert.match(scoped,/你曾借她一册琴谱|你曾借她一册琴譜/);
  assert.match(scoped,/梁清和约你明日试琴/);
  assert.match(scoped,/无经手人：备好茶/);
  assert.match(scoped,/梁清和亲自归还琴谱/);
  assert.doesNotMatch(scoped,/陆美人|未公开的底细|未展示的公报|不能给外人的私话/);
  assert.match(run("buildSceneSystem('梁贤妃',false,'陆美人那边呢？')"),/陆美人来取绣样/);
  assert.match(run("buildSceneSystem('梁贤妃',true,'拿出礼物')"),/陆美人来取绣样/);
  for(const key of ['destiny','investigation','plotId','lifeMeeting','courtMove','banquet']){
    const unscoped=run(`sceneCtx[${JSON.stringify(key)}]=true;{
      const result=buildSceneSystem('梁贤妃',false,'今日可想听琴？');delete sceneCtx[${JSON.stringify(key)}];result;}`);
    if(key==='destiny')assert.doesNotMatch(unscoped,/陆美人来取绣样/); // 旧志向不再是活动场景入口。
    else assert.match(unscoped,/陆美人来取绣样/,key);
  }
  assert.equal(run('saved===JSON.stringify({state,history,sceneCtx})'),true);
});

test('窥心纠正只重试一次；仍串写的回包不会交回游戏',async()=>{
  const {ask,calls,replies}=fixture();
  const wrong=JSON.stringify({impression:'你是织户出身。'});
  const okay=JSON.stringify({impression:'我记得你今日来劝我。'});
  const opts={expect:'impression',strictReview:true,review:({impression})=>impression.startsWith('你是')?'分清两人的身世。':''};
  replies.push(wrong,wrong);
  await assert.rejects(ask(opts),/读心笺已退回/);
  assert.equal(calls.length,2);
  assert.match(calls[1].messages.at(-1).content,/分清两人的身世/);
  replies.push(wrong,okay);
  assert.equal(await ask(opts),okay);
  assert.equal(calls.length,4);
});

test('两种墨的拜访、接话、收场、赴宴、待办都接受已有正文的变体，仍拒绝空结果和单独数值',async()=>{
  const line='请坐，这盏是桂花茶。',who='冯嫔';
  const shapes=[
    ['visit',{scene:{who,state:'ongoing',parts:[{type:'say',who,dialogue:line}]}}],
    ['talk',{scene:{who,state:'ongoing',line}}],
    ['close',{statePatch:{log:'在桂宫饮茶作别。'}}],
    ['banquet',{scene:{who,state:'ongoing',parts:JSON.stringify([{role:'npc',who,speech:line}])}}],
    ['pending',{pendingOutcome:{status:'done',note:'太医诊过脉，嘱本月静养。',success:true}}]
  ];
  for(const ink of ['hui','songyan']){
    const {run,ask,replies,calls}=fixture();
    run(`globalThis.Trial={scope:true,usesInk:()=>true,routeType:()=>'${ink}',routeModel:()=>'fixture',
      endpoint:()=> 'https://dev.example/api/trial/chat',refresh:async()=>null}`);
    for(const [storyAction,body] of shapes){
      const content=JSON.stringify(body);
      const action=run('newTrialInkAction()');
      replies.push(Response.json({choices:[{message:{content},finish_reason:'stop'}],inkReceipt:storyAction}));
      const result=await ask({storyAction,inkAction:action});
      assert.equal(result,content);assert.equal(action.receipts.get(result),storyAction);
      assert.equal(calls.at(-1).inkType,ink);
      const normalized=run('parsePayload('+JSON.stringify(result)+',"'+storyAction+'")');
      if(storyAction==='pending')assert.equal(normalized.narrative,body.pendingOutcome.note);
      else if(storyAction!=='close')assert.equal(normalized.hasEvent,true);
      assert.equal(action.posted,false);
    }
    assert.equal(calls.length,5);
    const finished={scene:{state:'resolve'},changes:[],statePatch:{}};
    const read=body=>run('parsePayload('+JSON.stringify(JSON.stringify(body))+',"close")');
    assert.equal(read(finished).narrative,'');
    assert.equal(read({...finished,narrative:''}).narrative,'');
    assert.throws(()=>read({...finished,scene:{state:'ongoing'}}));
    assert.throws(()=>read({scene:finished.scene}));
    for(const [kind,p] of [['talk',{}],['close',{statePatch:{'protagonist.silver':80}}],['close',{changes:['银两 +80']}],
      ['pending',{pendingOutcome:{status:'done'}}],['banquet',{hasEvent:true,narrative:'空席。'}]]){
      assert.throws(()=>run('parsePayload('+JSON.stringify(JSON.stringify(p))+',"'+kind+'")'));
    }
    assert.throws(()=>run(`parsePayload('{"statePatch":{"log":"未落盘"}','close')`),/未闭合/);
  }
});

test('笔墨遇 HTTP 或缺回执立即停下，格式不符只纠正一次，截断才恢复本场原输出预算',async()=>{
  const {run,ask,calls,replies}=fixture();
  run(`globalThis.Trial={scope:true,usesInk:()=>true,routeType:()=> 'songyan',routeModel:()=> 'haiku',
    endpoint:()=> 'https://dev.example/api/trial/chat',refresh:async()=>null};`);
  const trial=()=>ask({inkAction:run('newTrialInkAction()'),storyAction:'visit',openingForm:'appointment',maxTokens:2100});
  const reply=(text,finish_reason,inkReceipt)=>Response.json({choices:[{message:{content:text},finish_reason}],inkReceipt});
  const text=JSON.stringify({narrative:'你来桂宫问安。',hasEvent:false});
  replies.push(Response.json({code:'upstream_timeout',message:'上游生成超时，未扣笔墨。'},{status:502}));
  await assert.rejects(trial(),e=>e.status===502&&/松烟墨.+502.+upstream_timeout/.test(e.detail));
  assert.equal(calls.length,1);
  replies.push(reply(text,'stop'));await assert.rejects(trial(),/回执/);
  assert.equal(calls.length,2);
  replies.push(reply('{}','stop','bad-1'),reply('{}','stop','bad-2'));
  await assert.rejects(trial(),e=>/剧情校验/.test(e.detail));assert.equal(calls.length,4);
  assert.deepEqual(calls.slice(-2).map(x=>x.max_tokens),[1100,1100]);
  replies.push(reply('{"narrative":"','length','short'),reply(text,'stop','complete'));
  assert.equal(await trial(),text);
  assert.deepEqual(calls.slice(-2).map(x=>x.max_tokens),[1100,2100]);
  assert.equal(calls[4].actionId,calls[5].actionId);
  assert.equal(calls.length,6);
});

test('普通会面不把派系安排与未读消息当成共同经历；只有授权场景能演新计划',()=>{
  const {run}=fixture();
  run(`state.factions=[{name:'西宫',leader:'冯嫔',stance:'主和',goal:'结交',members:['冯嫔'],step:'安排人去扣住画室的掌灯宫女',notes:[{xun:'上旬',text:'安排人去扣住画室的掌灯宫女'}],stepNow:xunSerial(state.time)}];
    state.chronicle=[{text:'已呈交的竹签',time:'上旬'},{text:'尚未听闻的另一份账册已呈交',time:'本旬'}];
    state.npcLife={news:[{text:'尚未听闻的另一份账册已呈交'}]};
    sceneCtx={who:'冯嫔',cast:['冯嫔'],lines:[],round:1};`);
  const opening=run("buildSystem('赴冯嫔之约','appointment')");
  assert.doesNotMatch(opening,/安排人去扣住画室|尚未听闻的另一份账册/);
  assert.match(opening,/已呈交的竹签/);
  assert.match(opening,/第一次引入一件具体事.*交代发生了什么/);
  assert.match(run("buildSceneSystem('冯嫔')"),/玩家表示不知情.*先补足/);
  assert.equal(run("factionOpeningAgenda(state,false)"),'');
  assert.match(run("factionOpeningAgenda(state,true)"),/安排人去扣住画室.*尚未发生/);
});
test('NPC已做的事与玩家已知事实分开，第一次见面要有来由，已闻后可接着说',()=>{
  const {run}=fixture();
  run(`const fact='冯嫔亲自验过两宫交割的绢料名册，写下核对结果。';
    state.npcs.冯嫔.lifeArc={observed:fact,observedTurn:state.turn,meeting:'核对结果交给了掌事',due:state.turn+1,rev:1};`);
  assert.match(run("npcLifeMeetingBrief(npcLifeMeeting('冯嫔'))"),/玩家此前未收到.*绢料名册.*核对结果交给了掌事.*先交代/s);
  run("recordNpcActivity('冯嫔',fact,'亲见',xunSerial(state.time))");
  assert.match(run("npcLifeMeetingBrief(npcLifeMeeting('冯嫔'))"),/玩家已收到这件事的消息/);
});

test('只展示半句或寒暄不能凭模型的标记把NPC暗账写成玩家亲见',()=>{
  const {run}=fixture();
  run(`const fact='冯嫔亲自将藏书阁借来的画样登记在名册中，又请女史确认归还日期。';
    state.npcs.冯嫔.lifeArc={observed:fact,observedTurn:state.turn,meeting:'画样已归还',due:state.turn+1,rev:1};
    sceneCtx={who:'冯嫔',cast:['冯嫔'],lines:[{who:'npc',name:'冯嫔',text:'妹妹过来喝茶罢。'}]};
    syncActionState=()=>{};
    Game.recordSceneActivity({npcLifeMeeting:true},0,npcLifeMeeting('冯嫔'));`);
  assert.equal(run("Boolean(state.npcs.冯嫔.lastLifeDisclosure)"),false);
  assert.equal(run("playerKnowsNpcFact('冯嫔',fact)"),false);
  run("sceneCtx.lines=[{who:'npc',name:'冯嫔',text:fact}];Game.recordSceneActivity({npcLifeMeeting:true},0,npcLifeMeeting('冯嫔'))");
  assert.equal(run("playerKnowsNpcFact('冯嫔',fact)"),true);
});

 test('赴约开场未谈近况时，后续只记录本人实际说出的话',()=>{
  const {run}=fixture();
  run(`const fact='冯嫔验看尚衣局交割名册，发现少了两匹湖色纱，又请女史核对。';
    state.npcs.冯嫔.lifeArc={observed:fact,observedTurn:state.turn,meeting:'清单已呈掌事',due:state.turn+2,rev:1,journalAt:state.turn};
    sceneCtx={who:'冯嫔',cast:['冯嫔'],lines:[],round:1,lifeCandidate:npcLifeMeeting('冯嫔'),lifeMeeting:null};syncActionState=()=>{};`);
  assert.match(run("buildSceneSystem('冯嫔')"),/玩家此前未收到.*交割名册/s);
  run(`sceneCtx.lines=[{who:'npc',name:'冯嫔',text:'前些日子衣料点数，湖色的纱少了两匹。'}];
    const report={speaker:'冯嫔',who:'冯嫔',scope:'ordinary',stage:'done',firsthand:true,
      quote:sceneCtx.lines[0].text,text:'少了两匹纱，女史答应核对'};
    Game.recordSceneActivity({npcActivity:report},0,sceneCtx.lifeCandidate);
    if(state.npcs.冯嫔.lastActivityTell)throw Error('近况中混入后台事实');
    Game.recordSceneActivity({npcActivity:{...report,text:'湖色的纱少了两匹'}},0,sceneCtx.lifeCandidate);`);
  assert.equal(run("state.npcs.冯嫔.lastActivityTell.text"),'湖色的纱少了两匹');
  assert.equal(run("playerKnowsNpcFact('冯嫔',fact)"),false);
 });

 test('本人谈到近况时，缺活动字段不能凭相同片段推断已交底',()=>{
  const {run}=fixture();
  run(`const fact='冯嫔验看尚衣局交割名册，发现少了两匹湖色纱，又请女史核对。';
    state.npcs.冯嫔.lifeArc={observed:fact,observedTurn:state.turn,meeting:'清单已呈掌事',due:state.turn+2,rev:1,journalAt:state.turn};
    sceneCtx={who:'冯嫔',cast:['冯嫔'],lines:[{who:'npc',name:'冯嫔',text:'前些日子清点入夏衣料，竟发现少了两匹湖色纱。'}],round:1,lifeCandidate:npcLifeMeeting('冯嫔'),lifeMeeting:null};syncActionState=()=>{};
    Game.recordSceneActivity({},0,sceneCtx.lifeCandidate);`);
  assert.equal(run("state.npcs.冯嫔.lastActivityTell"),undefined);
  assert.equal(run("playerKnowsNpcFact('冯嫔',fact)"),false);
 });
test('普通相见中本人经历作为可选谈资，问法不改变信息范围，未曾披露不作已知',()=>{
  const {run}=fixture();
  run(`const fact='冯嫔亲自清点绒线四箱，发觉有一箱混入旧线。';
    state.npcs.冯嫔.lifeArc={observed:fact,observedTurn:state.turn,meeting:'交割结果已呈女史',due:state.turn+2,rev:1};
    state.npcs.冯嫔.hidden={当前目标:'请出母家旧账'};
    sceneCtx={who:'冯嫔',cast:['冯嫔'],lines:[],round:1,ordinaryVisit:true,lifeCandidate:npcLifeMeeting('冯嫔'),lifeMeeting:null};`);
  const opening=run("buildSystem('访冯嫔【寻常相见】','appointment')");
  assert.doesNotMatch(opening,/混入旧线|交割结果已呈女史|请出母家旧账/);
  const small=run("buildSceneSystem('冯嫔',false,'今日花开得不错。')");
  assert.match(small,/玩家此前未收到.*混入旧线.*备用谈资/s);
  assert.doesNotMatch(small,/请出母家旧账/);
  const ask=run("buildSceneSystem('冯嫔',false,'姐姐近日忙什么？')");
  assert.match(ask,/玩家此前未收到.*混入旧线.*交割结果已呈女史/s);
  assert.doesNotMatch(ask,/请出母家旧账/);
  assert.equal(run('state.npcs.冯嫔.lifeArc.observed'),run('fact'));
  assert.equal(run("Boolean(state.npcs.冯嫔.lastLifeDisclosure)"),false);
});
