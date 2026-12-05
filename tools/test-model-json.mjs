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
