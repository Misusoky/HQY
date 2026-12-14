import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(replies=[]){
  const calls=[];
  const ctx=vm.createContext({
    runEpoch:0,abortCtrl:null,AbortController,setTimeout,clearTimeout,
    console:{info(){}},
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
test('指定场景的负面提示在已有上下文和输出协议之后发送，不混入其他场景',async()=>{
  for(const [mode,positive,negative] of [
    ['scene',/只一句[\s\S]*章程|章程[\s\S]*只一句/,/不顺延/],
    ['settle',/整场原话[\s\S]*已有待办/,/证词/],
    ['intel',/已查结果[\s\S]*明确无凭/,/收件人/],
    ['proxy',/原物退回[\s\S]*不顺延/,/章程/]
  ]){
    const {call,calls}=fixture([{content:'{"narrative":"完整回包"}',finish:'stop'}]);
    await call('',{storyCheck:mode,messages:[{role:'system',content:'既有要求'},{role:'user',content:'本轮场景与既有 JSON 协议'}]});
    const sent=calls[0].messages.at(-1).content;
    assert.match(sent,/^本轮场景与既有 JSON 协议\n【交卷前·不要这样写】/);
    assert.match(sent,positive);
    assert.doesNotMatch(sent,negative);
    assert.match(sent,/不输出核对过程。$/);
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
