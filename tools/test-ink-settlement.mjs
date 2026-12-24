import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
const handler=await import('../functions/api/trial/[[path]].js');
const schema=fs.readFileSync(new URL('../docs/dev-ink-schema.sql',import.meta.url),'utf8');
const ORIGIN='https://dev.hongqiangyin-preview.pages.dev';
const body={inkType:'songyan',messages:[{role:'user',content:'hello'}]};
function reply(input,output,cache=0){return Response.json({choices:[{message:{content:'{"ok":true}'}}],usage:{prompt_tokens:input,completion_tokens:output,prompt_cache_hit_tokens:cache}})}
async function fixture(){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const env={TRIAL_DB:{prepare:q=>({bind:(...x)=>({first:async()=>db.prepare(q).get(...x),run:async()=>db.prepare(q).run(...x),apply:()=>({results:db.prepare(q).all(...x)})})}),
 batch:async q=>{db.exec('BEGIN');try{const out=q.map(x=>x.apply());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}},DEEPSEEK_API_KEY:'test-deepseek',DDTOKENS_API_KEY:'test-haiku'};
 let cookie,behavior,calls=[],aborted=false,now=Date.parse('2026-12-20T15:59:00Z');
 const req=(route,body)=>handler.handleTrial({env,request:new Request(ORIGIN+'/api/trial/'+route,body?{method:'POST',body:JSON.stringify(body),headers:{origin:ORIGIN,'content-type':'application/json',...(cookie?{cookie}:{})}}:{headers:{cookie:cookie||''}})},async(_url,opts)=>{
    const b=JSON.parse(opts.body); calls.push(b.model);
    return behavior?behavior(b,opts.signal):reply(14386,328);
 },()=>now,{haikuMs:25,deepSeekMs:50});
 const status=async()=>await (await req('status')).json();
 const get=async act=>await (await req('chat',{...body,actionId:act})).json();
 const settle=async(act,r)=>await (await req('settle',{actionId:act,inkReceipt:r.inkReceipt})).json();
 cookie=(await req('start',{})).headers.get('set-cookie').split(';')[0];
 return {db,req,status,get,settle,calls,clearCookie(){cookie=undefined},useCookie(v){cookie=v},behavior(f){behavior=f},markAborted(){aborted=true},get aborted(){return aborted},advance(ms){now+=ms}};
}
test('actual charge varies; only one accepted repair result debits; status excludes provider holds',async()=>{
 const f=await fixture(),act=crypto.randomUUID(),r=await f.get(act);
 assert.equal((await f.status()).billingVersion,'actual-v1');
 assert.equal(r.inkCharge,8.177);assert.equal((await f.status()).remaining,1000000);
 f.behavior(()=>reply(4000,100));
 const fix=await f.get(act);assert.equal(fix.inkCharge,2.3);assert.equal((await f.settle(act,fix)).inkCharge,2.3);
 assert.equal((await f.settle(act,r)).inkCharge,2.3);assert.equal((await f.status()).remaining,997700);
 assert.equal((await f.req('chat',{...body,actionId:act})).status,429);
});
test('Haiku deadline aborts its own request and charges only selected DeepSeek result',async()=>{
 const f=await fixture(),act=crypto.randomUUID();
 f.behavior((b,signal)=>b.model.startsWith('claude')?new Promise(()=>signal.addEventListener('abort',()=>f.markAborted())):reply(14386,328,10000));
 const r=await f.get(act);assert.equal(r.model,'deepseek-flash');assert.equal(r.inkCharge,4.177);assert.equal(f.aborted,true);
 assert.deepEqual(f.calls,['claude-haiku-5-5','deepseek-flash']);
 assert.equal((await f.status()).remaining,1000000);
 assert.equal((await f.settle(act,r)).inkCharge,4.177);assert.equal((await f.status()).remaining,995823);
 const provider=f.db.prepare("SELECT charge FROM dev_ink_calls WHERE outcome LIKE 'ready:%'").get();
 assert.equal(provider.charge,8898,'one estimated relay attempt plus the metered DeepSeek winner');
});
test('legacy failed call and free connection ping do not debit; large accepted action has a cap',async()=>{
 const f=await fixture(),prev=f.db.prepare("SELECT SUM(charge) AS n FROM dev_ink_calls WHERE outcome!='billed'").get().n;
 f.behavior(()=>new Response(null,{status:502}));
 assert.equal((await f.req('chat',body)).status,502);assert.equal((await f.status()).remaining,1000000);
 assert.ok(f.db.prepare("SELECT SUM(charge) AS n FROM dev_ink_calls WHERE outcome!='billed'").get().n>prev);
 f.behavior(()=>reply(100,4));
 assert.equal((await f.req('chat',{messages:[{role:'user',content:'ping'}],max_tokens:1})).status,200);
 assert.equal((await f.status()).remaining,1000000);
 f.behavior(()=>reply(120000,2500));
 const act=crypto.randomUUID(),r=await f.get(act);
 assert.equal(r.inkCharge,19.2);assert.equal((await f.settle(act,r)).inkCharge,19.2);
});
test('never settle a receipt owned by another action or debit the wrong Beijing day',async()=>{
 const f=await fixture(),act=crypto.randomUUID(),r=await f.get(act);
 assert.equal((await f.req('settle',{actionId:crypto.randomUUID(),inkReceipt:r.inkReceipt})).status,409);
 f.advance(2*60_000);
 assert.equal((await f.settle(act,r)).inkCharge,8.177);assert.equal((await f.status()).remaining,1000000);
});

test('dev redemption provisions 1000 test ink atomically and a second browser cannot reuse the code',async()=>{
 const f=await fixture(),{demoCodeSet}=await import('../functions/_lib/dev-ink-code-list.mjs');
 const {createHash}=await import('node:crypto');
 const code='HQYDEV-'+crypto.randomUUID().replaceAll('-','').toUpperCase();
 const digest=createHash('sha256').update('hqy-dev-redeem-v1:'+code.replaceAll('-','')).digest('hex');
 demoCodeSet.add(digest);
 try {
   f.clearCookie();
   const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
   const oldBits=Array.from(Buffer.from(code.slice(7),'hex'),x=>x.toString(2).padStart(8,'0')).join('')+'00';
   const short=oldBits.match(/.{5}/g).map(x=>alphabet[parseInt(x,2)]).join('');
   assert.equal(short.length,26);
   const invalid=short.slice(0,-1)+alphabet[alphabet.indexOf(short.at(-1))+1];
   assert.ok(!(await f.req('redeem',{code:invalid})).ok);
   const tries=await Promise.all([f.req('redeem',{code:short.toLowerCase()}),f.req('redeem',{code})]);
   assert.deepEqual(tries.map(x=>x.status).sort(),[200,409]);
   const success=tries.find(x=>x.ok);
   assert.equal((await success.json()).amount,1000);
   f.useCookie(success.headers.get('set-cookie').split(';')[0]);
   const status=await f.status();
   assert.equal(status.remaining,2000000);
   assert.equal(status.redeemedInk,1000);
   assert.equal(status.inkLimit,null);
   assert.equal(f.calls.length,0);
   const ledger=f.db.prepare('SELECT pass_id FROM dev_ink_code_redemptions WHERE digest=?').get(digest);
   const clock=Date.parse('2026-12-20T15:59:00Z');
   const b=f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge) VALUES(?,?,'hui',?,'billed',?)");
   b.run('fixture-free',ledger.pass_id,clock,999000);
   b.run('fixture-split',ledger.pass_id,clock,1250);
   assert.equal((await f.status()).redeemedInk,999.75);
   f.advance(2*60_000);
   assert.equal((await f.status()).remaining,1999750);
   for(let i=0;i<2;i++){
     const another='HQYDEV'+crypto.randomUUID().replaceAll('-','').toUpperCase();
     const hash=createHash('sha256').update('hqy-dev-redeem-v1:'+another).digest('hex');
     demoCodeSet.add(hash);
     try{assert.equal((await f.req('redeem',{code:another})).status,200)}
     finally{demoCodeSet.delete(hash)}
   }
   const stacked=await f.status();
   assert.equal(stacked.remaining,3999750);
   assert.equal(stacked.redeemedInk,2999.75);
   assert.equal(stacked.inkLimit,null);
 } finally {demoCodeSet.delete(digest)}
});

function pressure(f,used=890000){
  const pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id,now=Date.parse('2026-12-20T15:59:00Z');
  f.db.prepare('INSERT INTO dev_ink_code_redemptions VALUES(?,?,?,?)').run('test',pass,now,1_000_000);
  const add=f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge) VALUES(?,?,'hui',?,?,?)");
  add.run('past',pass,now,'ready:1000',used);
  add.run('bill:past',pass,now,'billed',80_000);
}
const longScene=inkType=>({inkType,actionId:crypto.randomUUID(),max_tokens:1100,messages:[
  {role:'system',content:'宫'.repeat(7500)},{role:'user',content:'上旬'},
  {role:'assistant',content:' '},{role:'user',content:'拜访'.repeat(1700)}
]});
test('1920 笔墨仍可接住实际长度的登门请求，两墨均只为已发的线路占额，未上屏不扣',async()=>{
  for(const ink of ['hui','songyan']){
    const f=await fixture();pressure(f,914807);
    const scene=longScene(ink);
    let input;f.behavior(b=>{input=b;return Response.json({choices:[{message:{content:'{"narrative":"茶已温好。"}'}}],
      usage:{prompt_tokens:9000,completion_tokens:200}})});
    assert.equal((await f.status()).ink,1920);
    const r=await f.req('chat',scene),data=await r.json();
    assert.equal(r.status,200);assert.equal(f.calls.length,1);
    assert.equal(input.messages.length,2);
    assert.equal(input.messages[1].content,'上旬\n'+'拜访'.repeat(1700));
    assert.equal((await f.status()).ink,1920);
    assert.equal(f.db.prepare("SELECT charge FROM dev_ink_calls WHERE id LIKE 'try:%'").get().charge,ink==='hui'?9800:19600);
    const [a,b]=await Promise.all([f.settle(scene.actionId,data),f.settle(scene.actionId,data)]);
    assert.equal(a.settled,true);assert.deepEqual(a,b);
    assert.equal((await f.status()).remaining,1920000-Math.round(a.inkCharge*1000));
    const extra=await f.req('chat',scene);
    assert.equal((await extra.json()).code,'ink_already_settled');assert.equal(f.calls.length,1);
  }
});
test('累计成本超过此前额度时仍正常接话、接力和记账，个人扣费独立',async()=>{
  for(const known of [false,true]){
    const f=await fixture();pressure(f,7_000_000);
    const scene=longScene('songyan');
    f.behavior(()=>f.calls.length>1?reply(10000,300):known?
      Response.json({error:{code:'model_not_found'}},{status:404}):new Response(null,{status:502}));
    const r=await f.req('chat',scene),data=await r.json();
    assert.equal(r.status,200);
    assert.equal(f.calls.length,2);
    assert.equal((await f.status()).ink,1920);
    assert.equal((await f.status()).poolExhausted,false);
    assert.ok(f.db.prepare("SELECT SUM(charge) n FROM dev_ink_calls WHERE outcome!='billed'").get().n>7_000_000);
    const paid=await f.settle(scene.actionId,data);
    assert.equal(paid.settled,true);assert.equal((await f.status()).remaining,1920000-Math.round(paid.inkCharge*1000));
  }
});
test('累计成本不影响内测领取资格，席位限制仍按原规则',async()=>{
  const f=await fixture();pressure(f,7_000_000);
  f.clearCookie();
  const status=await f.status();
  assert.equal(status.eligible,true);assert.equal(status.poolExhausted,false);
  assert.equal((await f.req('start',{})).status,200);
});
test('区分请求过长、上游超时、HTTP 异常、空白、格式、内容与上下文限制，不暴露上游原文',async()=>{
  const cases=[
    [null,'ink_body_limit',413,'青'.repeat(48000)],
    [null,'ink_request_format',400,' '],
    [()=>new Promise(()=>{}),'upstream_timeout'],
    [()=>{throw Error('private-error')},'upstream_network_error'],
    [()=>new Response('private-error',{status:504}),'upstream_error'],
    [()=>new Response('private-error'),'upstream_invalid_response'],
    [()=>Response.json({choices:[{message:{content:' '}}]}),'upstream_empty'],
    [()=>Response.json({choices:[{finish_reason:'content_filter'}]}),'upstream_filtered'],
    [()=>Response.json({error:{message:'private-error',code:'context_length_exceeded'}},{status:400}),'upstream_context_limit']
  ];
  for(const [upstream,code,status=502,text='待办'] of cases){
    const f=await fixture();
    if(upstream)f.behavior(upstream);
    const r=await f.req('chat',{inkType:'hui',actionId:crypto.randomUUID(),messages:[{role:'user',content:text}]});
    const data=await r.json();
    assert.equal(r.status,status);assert.equal(data.code,code);
    assert.equal(f.calls.length,upstream?1:0);
    assert.doesNotMatch(JSON.stringify(data),/private-error|Bearer|test-deepseek/);
    assert.equal((await f.status()).remaining,1_000_000);
  }
});

test('实测过高的旧安全账不拦下一次正常长剧情，未知成本按有限估算入账',async()=>{
  const f=await fixture();pressure(f,914807);
  f.behavior(b=>b.model.startsWith('claude')?new Response(null,{status:502}):reply(10000,200,8000));
  const scene=longScene('songyan');
  const r=await f.req('chat',scene);
  assert.equal(r.status,200);
  const data=await r.json();assert.equal(data.model,'deepseek-flash');
  assert.deepEqual(f.calls,['claude-haiku-5-5','claude-haiku-4-5','deepseek-flash']);
  assert.equal(f.db.prepare("SELECT charge FROM dev_ink_calls WHERE id LIKE 'try:%'").get().charge,8960);
  assert.equal((await f.status()).ink,1920);
  const a=await f.settle(scene.actionId,data);assert.equal(a.settled,true);
  assert.equal((await f.status()).remaining,1920000-Math.round(a.inkCharge*1000));
});
test('陈旧未完成的占额会回落为成本估算，进行中的请求和用户余额原样保留',async()=>{
  const f=await fixture(),id=f.db.prepare('SELECT id FROM dev_ink_passes').get().id,now=Date.parse('2026-12-20T15:59:00Z');
  const insert=f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge) VALUES(?,?,'songyan',?,?)");
  insert.run('stale',id,now-601000,200000);
  insert.run('fresh',id,now+59000,200000);
  f.advance(61000);
  assert.equal((await f.status()).remaining,1000000);
  assert.deepEqual({...f.db.prepare("SELECT outcome,charge FROM dev_ink_calls WHERE id='stale'").get()},{outcome:'interrupted',charge:10000});
  assert.deepEqual({...f.db.prepare("SELECT outcome,charge FROM dev_ink_calls WHERE id='fresh'").get()},{outcome:'held',charge:200000});
});
test('官方实际用量、缓存与中转估算采用当前计费口径',()=>{
  const {devProviderAttemptCost:cost}=handler;
  const now=Date.parse('2026-12-23T05:45:00Z'),usage={prompt_tokens:10000,prompt_cache_miss_tokens:2000,completion_tokens:200};
  assert.equal(cost({model:'deepseek-flash',startedAt:now,usage,outcome:'generated'},100000),2960);
  assert.equal(cost({model:'claude-haiku-5-5',startedAt:now,usage:{billing_usage:{claude_usage:{input_tokens:2000,cache_read_input_tokens:8000,output_tokens:200}}},outcome:'generated'},100000),5920);
  assert.equal(cost({model:'claude-haiku-5-5',outcome:'timeout',startedAt:now},100000),3000);
  assert.equal(cost({model:'deepseek-flash',outcome:'timeout',startedAt:now},100000),4200);
});

test('松烟首选在旧切换时间后、总时限内回包时直接采用',async()=>{
  const {routeTrial}=await import('../functions/_lib/trial-route.mjs');
  const calls=[];
  const result=await routeTrial({upstream:async(_url,opts)=>{
    const model=JSON.parse(opts.body).model;
    calls.push(model);
    if(model==='claude-haiku-5-5')await new Promise(r=>setTimeout(r,75));
    return reply(1000,100);
  },relayKey:'relay',deepSeekKey:'deepseek',relayBody:{},deepSeekBody:{},relayMs:120,reserve45Ms:60});
  assert.equal(result.outcome,'generated');
  assert.equal(result.model,'claude-haiku-5-5');
  assert.deepEqual(calls,['claude-haiku-5-5']);
});
test('绘卷预算在中转封顶 2300，保留截断标记，同一行动只结完整一份',async()=>{
 const f=await fixture(),act=crypto.randomUUID(),wire=[];
 f.behavior(b=>{
   wire.push([b.max_tokens,b.stream]);
   const cut=wire.length===1;
   return Response.json({choices:[{message:{content:cut?'{"say":"':'{"who":"甲","say":"请看这里。"}'},finish_reason:cut?'length':'stop'}],usage:{prompt_tokens:1000,completion_tokens:cut?2300:40}});
 });
 const call=async max_tokens=>(await f.req('chat',{...body,actionId:act,max_tokens,stream:true})).json();
 const first=await call(2300),second=await call(4096);
 assert.deepEqual(wire,[[2300,false],[2300,false]]);
 assert.equal(first.choices[0].finish_reason,'length');
 assert.equal(second.choices[0].finish_reason,'stop');
 assert.equal((await f.status()).remaining,1000000);
 assert.equal((await f.settle(act,second)).inkCharge,second.inkCharge);
 assert.equal((await f.status()).remaining,1000000-Math.round(second.inkCharge*1000));
});
