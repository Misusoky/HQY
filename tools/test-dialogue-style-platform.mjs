import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

test('小红书正常与压缩请求都把自然收束规则放在最终请求，短请求不增加模型调用',async()=>{
  const calls=[];
  const ctx=vm.createContext({window:{xhs:{AI:{createModel:()=>({generateText:async x=>{
    calls.push(x);return {choices:[{message:{content:'规则摘要'},finish_reason:'stop'}]};
  }})}}},console,Blob});
  vm.runInContext(readFileSync('platforms/xhs/adapter/xhs-runtime.js','utf8'),ctx);
  for(const len of [40,15000]){
    calls.length=0;
    const words='{"words":"只是路过，见花开得好。"}';
    const msgs=[{role:'system',content:'规则'.repeat(len)},{role:'user',content:words}];
    const result=await ctx.XhsRuntime.fit(msgs);
    assert.ok(result.at(-1).content.startsWith(words));
    assert.match(result.at(-1).content,/只问一句.*有具体问题则自然直问/);
    assert.match(result.at(-1).content,/不照搬台词/);
    assert.ok(result.reduce((n,m)=>n+m.content.length,0)<=12000);
    assert.ok(len<100?calls.length===0:calls.length>0);
  }
});