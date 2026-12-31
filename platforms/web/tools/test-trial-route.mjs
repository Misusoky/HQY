import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeTrial} from '../functions/_lib/trial-route.mjs';

const good=()=>Response.json({id:'req_123',choices:[{message:{content:'请喝茶。'}}],
  usage:{prompt_tokens:4000,completion_tokens:100}});
const noChannel=()=>Response.json({error:{code:'no_available_channel'}},{status:503});
const stall=()=>new Promise(()=>{});
const modelNames=['claude-haiku-5-5','claude-haiku-4-5','deepseek-flash'];
const fixture=(handlers,extra={})=>{
  const seen=[];
  return {seen,run:()=>routeTrial({relayKey:'relay-test',deepSeekKey:'official-test',
    relayBody:{messages:[],stream:false},deepSeekBody:{messages:[],stream:false,thinking:{type:'disabled'}},
    ...extra,upstream:(url,opts)=>{
      const body=JSON.parse(opts.body), i=modelNames.indexOf(body.model);
      const official=i===2;
      assert.equal(new URL(url).hostname,official?'api.deepseek.com':'ddtnew.com');
      assert.equal(opts.headers.Authorization,official?'Bearer official-test':'Bearer relay-test');
      assert.equal(opts.redirect,'manual');
      assert.equal(!!body.thinking,official);
      seen.push({model:body.model,signal:opts.signal});
      if(!handlers[i])throw Error('unexpected model attempt');
      return handlers[i]();
    }})};
};
const names=f=>f.seen.map(x=>x.model);
test('5.5 works; does not invoke backups',async()=>{
  const f=fixture([good]), r=await f.run();
  assert.equal(r.model,modelNames[0]);assert.deepEqual(names(f),modelNames.slice(0,1));
  assert.equal(r.data.choices[0].message.content,'请喝茶。');
});
test('recognized 5.5 rejection falls through to working 4.5',async()=>{
  const f=fixture([noChannel,good]), r=await f.run();
  assert.equal(r.model,modelNames[1]);assert.deepEqual(names(f),modelNames.slice(0,2));
  assert.equal(r.attempts[0].outcome,'not_admitted');
});
for(const [label,err,expected] of [
  ['unclassified 502',()=>new Response('bad gateway',{status:502}),'invalid_response'],
  ['JSON 502 with no channel code',()=>Response.json({error:{message:'bad gateway'}},{status:502}),'upstream_error'],
  ['connection failure',()=>{throw Error('relay network error')},'network_error'],
  ['valid JSON with empty message',()=>Response.json({choices:[{message:{content:'  '}}]}),'invalid_response'],
  ['redirect without following it',()=>new Response(null,{status:302,headers:{location:'https://example.com'}}),'unavailable']
]){
  test(label+' from both relay models falls through to official DeepSeek',async()=>{
    const f=fixture([err,err,good]),r=await f.run();
    assert.equal(r.model,modelNames[2]);assert.deepEqual(names(f),modelNames);
    assert.deepEqual(r.attempts.map(a=>a.outcome),[expected,expected,'generated']);
  });
}
test('slow primary uses full relay budget, then switches directly to official',async()=>{
  const f=fixture([stall,null,good],{relayMs:75,reserve45Ms:30}),r=await f.run();
  assert.equal(r.model,modelNames[2]);assert.deepEqual(names(f),[modelNames[0],modelNames[2]]);
  assert.ok(f.seen[0].signal.aborted);
  assert.deepEqual(r.attempts.map(a=>a.outcome),['timeout','generated']);
  assert.ok(r.attempts[0].elapsedMs>=60);
});
test('5.5 can finish inside the full window, beyond the former backup split',async()=>{
  const f=fixture([()=>new Promise(resolve=>setTimeout(()=>resolve(good()),180))],{relayMs:260,reserve45Ms:120}),r=await f.run();
  assert.equal(r.model,modelNames[0]);assert.deepEqual(names(f),[modelNames[0]]);
  assert.ok(r.attempts[0].elapsedMs>=160);
});
test('late explicit error skips a backup with too little time',async()=>{
  const f=fixture([()=>new Promise(resolve=>setTimeout(()=>resolve(noChannel()),180)),null,good],{relayMs:260,reserve45Ms:120}),r=await f.run();
  assert.equal(r.model,modelNames[2]);assert.deepEqual(names(f),[modelNames[0],modelNames[2]]);
});
test('early rejection can try 4.5 for the remainder of the same total window',async()=>{
  const f=fixture([noChannel,stall,good],{relayMs:90,reserve45Ms:30}),r=await f.run();
  assert.equal(r.model,modelNames[2]);assert.deepEqual(names(f),modelNames);
  assert.ok(f.seen[1].signal.aborted);assert.equal(r.attempts[1].outcome,'timeout');
});
test('deadline also covers a hanging response body',async()=>{
  const f=fixture([()=>new Response(new ReadableStream({start(){}})),null,good],
    {relayMs:75,reserve45Ms:25}),r=await f.run();
  assert.equal(r.model,modelNames[2]);assert.ok(f.seen[0].signal.aborted);assert.deepEqual(names(f),[modelNames[0],modelNames[2]]);
});
test('three failures have no selected response to debit',async()=>{
  const f=fixture([noChannel,noChannel,()=>Response.json({id:'server_err',error:{message:'broken'}},{status:500})]),r=await f.run();
  assert.equal(r.outcome,'failed');assert.equal(r.data,undefined);assert.deepEqual(names(f),modelNames);
});
test('no relay secret leaves a functional direct official lane',async()=>{
  const f=fixture([null,null,good],{relayKey:''}),r=await f.run();
  assert.equal(r.model,modelNames[2]);assert.deepEqual(names(f),[modelNames[2]]);
});
test('explicit content filtering is not retried with a different model',async()=>{
  const f=fixture([()=>Response.json({choices:[{finish_reason:'content_filter'}]})]),r=await f.run();
  assert.equal(r.outcome,'filtered');assert.deepEqual(names(f),[modelNames[0]]);
});
