import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(replies=[]){
  const calls=[];
  const ctx=vm.createContext({
    runEpoch:0,abortCtrl:null,AbortController,setTimeout,clearTimeout,
    console:{info(){}},
    configuredApi:settings=>settings,
    loadSettings:()=>({apiKey:'fake',baseUrl:'https://invalid.example',stream:false}),
    fetch:async(_url,opts)=>{
      calls.push(JSON.parse(opts.body));
      const item=replies.shift();
      if(!item)throw Error('unexpected retry');
      return {ok:true,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({
        choices:[{message:{content:item.content},finish_reason:item.finish}]
      })};
    }
  });
  for(const name of ['content','rules','model'])vm.runInContext(readFileSync('js/'+name+'.js','utf8'),ctx,{filename:name});
  return {parse:ctx.parsePayload,call:ctx.callModel,calls};
}

test('结构修复保留对白字面标点和已写出的收礼字段，不发额外请求',async()=>{
  const malformed='{"narrative":"他说"收下这份字"。保留,}，还有下一行\n见君。","scene":{"state":"ongoing",},"giftFollowup":{"status":"accepted",},}';
  const {parse,call,calls}=fixture([{content:malformed,finish:'stop'}]);
  const parsed=parse(await call('',{messages:[{role:'user',content:'继续对话'}]}));
  assert.equal(parsed.narrative,'他说"收下这份字"。保留,}，还有下一行\n见君。');
  assert.equal(parsed.scene.state,'ongoing');
  assert.equal(parsed.giftFollowup.status,'accepted');
  assert.equal(calls.length,1);
});
test('正文前缀有内层闭括号但外层被截断：不接半段，按原请求精简重试',async()=>{
  const broken='{"narrative":"前半段","scene":{"state":"ongoing"},"statePatch":{"inventory.add":[{"name":"短笺"}]';
  const good='{"narrative":"完整回包","scene":{"state":"ongoing"}}';
  const {parse,call,calls}=fixture([{content:broken,finish:'stop'},{content:good,finish:'stop'}]);
  assert.throws(()=>parse(broken),e=>e.truncated===true);
  const raw=await call('',{messages:[{role:'user',content:'你的原请求'}]});
  assert.equal(parse(raw).narrative,'完整回包');
  assert.equal(calls.length,2);
  assert.match(calls[1].messages[0].content,/^你的原请求[\s\S]*上次输出被截断/);
});
test('不猜缺少的字段分隔与上游已报的截断；明确关闭重试时原样报错',async()=>{
  const invalid='{"narrative":"前半段" "scene":{"state":"ongoing"}}';
  const {parse,call,calls}=fixture([{content:invalid,finish:'stop'},{content:'{"narrative":"形式完整"}',finish:'Length'}]);
  assert.throws(()=>parse(invalid),e=>e.invalidJson===true&&e.truncated===false);
  const opts={messages:[{role:'user',content:'继续'}],noRetry:true};
  await assert.rejects(call('',opts),/模型回包格式错误/);
  await assert.rejects(call('',opts),e=>e.truncated===true);
  assert.equal(calls.length,2);
});
test('指定场景的核对提示接在本轮协议之后，不混入其他场景',async()=>{
  for(const [mode,positive,negative] of [
    ['scene',/旧事沿用已有进度[\s\S]*问一个具体问题/,/原物退回/],
    ['settle',/整场原话[\s\S]*旧待办/,/新证词/],
    ['intel',/已查结果[\s\S]*确实无凭/,/原物退回/],
    ['proxy',/原物退回[\s\S]*按实际接手处置/,/问一个具体问题/]
  ]){
    const {call,calls}=fixture([{content:'{"narrative":"完整回包"}',finish:'stop'}]);
    await call('',{storyCheck:mode,messages:[{role:'system',content:'既有要求'},{role:'user',content:'本轮场景与既有 JSON 协议'}]});
    const sent=calls[0].messages.at(-1).content;
    assert.match(sent,/^本轮场景与既有 JSON 协议\n【交卷前】/);
    assert.match(sent,positive);
    assert.doesNotMatch(sent,negative);
    assert.match(sent,/只交约定格式的 JSON。$/);
  }
});

test('旧回包的场景文本字段共用转换规则，保留缺省和空值',()=>{
  const {parse}=fixture();
  const parseScene=scene=>parse(JSON.stringify({narrative:'',scene})).scene;
  const scene=parseScene(JSON.stringify({who:['甲','乙'],when:0,where:{宫:'西'},line:false}));
  assert.deepEqual({...scene},{who:'["甲","乙"]',when:'0',where:'{"宫":"西"}',line:'false'});
  assert.deepEqual({...parseScene({line:null,where:''})},{line:null,where:''});
});

test('普通接话的截断、空白与内容纠偏共用一次额外请求',async()=>{
  const {call,calls}=fixture([{content:'{',finish:'length'},{content:' ',finish:'stop'},
    {content:'{"narrative":"不应取第三次"}',finish:'stop'}]);
  const sceneBudget={retried:false};
  await assert.rejects(call('',{messages:[{role:'user',content:'继续'}],sceneBudget}),e=>e.empty);
  assert.equal(calls.length,2);
  assert.equal(sceneBudget.retried,true);
});

test('布局结果模式只接收前端既定结果对应的短剧情',async()=>{
 const good=JSON.stringify({status:'failure',reply:'她听完，把那张札记推回了案边，没有让步。'});
 const wrong=JSON.stringify({status:'success',reply:'她当场把那件事办了，领着旁人一同离去。'});
 const messages=[{role:'user',content:'省略无关背景，只写已定的结果'}];
 const mock=fixture([{content:good,finish:'stop'},{content:wrong,finish:'stop'}]);
 const opts={messages,expect:'layoutResult',layoutStatus:'failure',noRetry:true};
 assert.equal(await mock.call('',opts),good);
 await assert.rejects(mock.call('',opts),/既有布局结果/);
 assert.equal(mock.calls.length,2);
});

test('来访提示区分宾主与位次，明确却之不恭是在收礼',()=>{
 const c=vm.createContext({console,setTimeout(){},clearTimeout(){},document:{addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem(){return null}}});
 for(const f of ['content','rules','storage','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),c);
 const out=JSON.parse(vm.runInContext(`crRollAttrs();state=buildOpeningWorld({name:'邢霜',rank:'美人',rankEpithet:'邢',attributes:cr.attrs,skills:{}}).state;
   state.npcs.谢嫔={rank:'嫔',name:'谢嫔',known:true};
   state.npcs.李常在={rank:'常在',name:'李常在',known:true};
   state.npcs.纪美人={rank:'美人',name:'纪美人',known:true};
   JSON.stringify({high:visitCourtesyBrief(state,'谢嫔'),low:visitCourtesyBrief(state,'李常在'),equal:visitCourtesyBrief(state,'纪美人'),
     gift:visitorGiftReadingBrief('谢嫔娘娘客气了，这果子嫔妾便却之不恭了。'),
     review:visitorGiftReadingBrief('',[{who:'npc',text:'带来了一匣时令果子。'},{who:'me',text:'嫔妾便却之不恭了。'}]),
     noGift:visitorGiftReadingBrief('外面雨停了吗？',[{who:'npc',text:'廊下积着水。'}])})`,c));
 assert.match(out.high,/谢嫔在上位[\s\S]*美人向谢嫔行/);
 assert.match(out.low,/李常在在下位[\s\S]*先向.*美人见礼/);
 assert.match(out.equal,/平辈相见/);
 assert.match(out.gift,/「却之不恭」[\s\S]*是在客气地接受/);
 assert.match(out.review,/最后确实发生的动作/);
 assert.equal(out.noGift,'');
});
