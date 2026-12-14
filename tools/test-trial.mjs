import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const {handleTrial}=await import('data:text/javascript;base64,'+
  readFileSync(new URL('../functions/api/trial/[[path]].js',import.meta.url)).toString('base64'));
const origin='https://hongqiangyin-preview.pages.dev';
const fixture=()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../docs/trial-schema.sql',import.meta.url),'utf8'));
  const env={TRIAL_ENABLED:'1',DEEPSEEK_API_KEY:'server-only-test',TRIAL_DB:{
    prepare(sql){return {bind(...args){return {
      first:async()=>db.prepare(sql).get(...args),run:async()=>db.prepare(sql).run(...args)
    }},first:async()=>db.prepare(sql).get()}}
  }};
  let calls=0;
  const reply=async(url,req)=>{
    calls++;
    assert.equal(url,'https://api.deepseek.com/v1/chat/completions');
    assert.equal(req.headers.Authorization,'Bearer server-only-test');
    const body=JSON.parse(req.body);
    assert.equal(body.model,'deepseek-flash');assert.equal(body.stream,false);
    assert.ok(body.max_tokens<=4096);assert.equal(body.tools,undefined);
    return Response.json({choices:[{message:{content:'好'}}],usage:{prompt_tokens:30,completion_tokens:3}});
  };
  const request=(action,options={})=>{
    const {key,from=origin,data,out=reply,method=data===undefined?'GET':'POST'}=options;
    const headers=method==='POST'?{'content-type':'application/json',origin:from}:{};
    if(key)headers.cookie=key;
    return handleTrial({request:new Request(origin+'/api/trial/'+action,{
      method,headers,...(data===undefined?{}:{body:JSON.stringify(data)})
    }),env},out);
  };
  const claim=async()=>{const r=await request('start',{data:{}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]};
  return {db,env,request,claim,calls:()=>calls};
};
const data={messages:[{role:'user',content:'说话'}],model:'ignore-me',max_tokens:4096,tools:[{}]};
test('defaults closed, no upstream without valid session or on cross-origin request',async()=>{
 const f=fixture();
 assert.equal((await f.request('chat',{data})).status,429);
 assert.equal((await f.request('start',{from:'https://outside.invalid',data:{}})).status,403);
 const wrongHost=await handleTrial({request:new Request('https://dev.hongqiangyin-preview.pages.dev/api/trial/status'),env:f.env});
 assert.equal(wrongHost.status,503);
 f.env.TRIAL_ENABLED='0';assert.equal((await f.request('status')).status,503);
 assert.equal(f.calls(),0);
});
test('cookie resumes the same quota and key never leaves the server',async()=>{
 const f=fixture(),key=await f.claim();
 assert.equal((await f.request('status',{key})).status,200);
 assert.equal((await f.request('start',{key,data:{}})).headers.get('set-cookie'),null);
 const r=await f.request('chat',{key,data});assert.equal(r.status,200);
 assert.doesNotMatch(await r.text(),/server-only-test/);
 assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n,100);
 const quota=await (await f.request('status',{key})).json();
 assert.equal(quota.budget,2_000_000);assert.equal(quota.remaining,1_999_900);
});
test('concurrent claims stop at 30 and per-pass reservations are atomic',async()=>{
 const f=fixture();
 const results=await Promise.all(Array.from({length:36},()=>f.request('start',{data:{}})));
 assert.equal(results.filter(r=>r.status===200).length,30);
 const key=results.find(r=>r.ok).headers.get('set-cookie').split(';')[0];
 let count=0;
 const out=async()=>{count++;return new Response(null,{status:502})};
 const large={messages:[{role:'user',content:'a'.repeat(105_000)}],max_tokens:2800};
 const requests=await Promise.all(Array.from({length:9},()=>f.request('chat',{key,data:large,out})));
 assert.equal(count,8);assert.equal(requests.filter(r=>r.status===429).length,1);
 assert.ok(f.db.prepare('select sum(cost) n from trial_calls').get().n<2_000_000);
});
test('site cap gates every call and fail-safe keeps timeout reserve',async()=>{
 const f=fixture(),key=await f.claim();
 f.db.prepare('insert into trial_passes values(?,?,?)').run('other-pass',0,1);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('other','other-pass',29_999_999,0);
 assert.equal((await f.request('chat',{key,data})).status,429);assert.equal(f.calls(),0);
 assert.equal((await f.request('chat',{key,data:{messages:[{role:'tool',content:'x'}]}})).status,400);
});

test('public-only UI exposes fresh quota and preserves the old raw save',async()=>{
  const {createContext,runInContext}=await import('node:vm');
  const current=JSON.stringify({state:{protagonist:{name:'春水'},testFutureField:7},history:[]});
  const local=new Map([['sgd_current',current]]);
  const b={hidden:true},q={textContent:''};let status;
  const ctx=createContext({
    URL,location:{href:'https://hongqiangyin-preview.pages.dev/'},document:{
      addEventListener(_,cb){status=cb},
      getElementById(id){return id==='trialStart'?b:id==='trialQuotaText'?q:null}
    },localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
    fetch:async(u,opts)=>{assert.equal(u.pathname,'/api/trial/status');assert.equal(opts.cache,'no-store');return Response.json({active:true,available:true,budget:2_000_000,remaining:1269000})},
  });
  runInContext(readFileSync(new URL('../js/trial.js',import.meta.url),'utf8'),ctx);
  await status();
  assert.equal(b.hidden,false);
  assert.match(q.textContent,/剩余试玩额度：63%/);
  assert.match(runInContext('Trial.pane()',ctx),/切版前备份/);
  assert.equal(JSON.parse(local.get('hqy_before_standard_v1')).sgd_current,current);
  assert.equal(local.get('sgd_current'),current);
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  assert.match(sw,/pathname\.startsWith\('\/api\/trial\/'\)\) return/);
});

test('完整外出请求能通过原先 110KB 的卡点，过大输入仍不花额度',async()=>{
 const f=fixture(),key=await f.claim();
 const {createContext,runInContext}=await import('node:vm');
 const src=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const ctx=createContext({});
 runInContext(src('js/content.js'),ctx);
 runInContext(src('js/model.js').split('function secretsBrief()')[0],ctx);
 const system=runInContext("buildStaticSystem('event')",ctx);
 for(const activity of ['御花园散步','马球场观赛','六宫拜访']){
   const sample={messages:[{role:'system',content:system+'\n当前档：'+'宫中旧事'.repeat(4000)},{role:'user',content:activity}],max_tokens:1800};
   assert.ok(Buffer.byteLength(JSON.stringify(sample))>110000);
   assert.equal((await f.request('chat',{key,data:sample})).status,200);
 }
 assert.equal(f.calls(),3);
 const over={messages:[{role:'user',content:'旧'.repeat(350000)}]};
 const before=f.db.prepare('select sum(cost) n from trial_calls').get().n;
 const response=await f.request('chat',{key,data:over});
 assert.equal(response.status,429);
 assert.match((await response.json()).message,/未扣额度/);
 assert.equal(f.calls(),3);
 assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n,before);
});

test('an existing pass keeps its usage and receives a larger personal ceiling; the pool stays independent',async()=>{
 const f=fixture(),key=await f.claim();
 const passId=f.db.prepare('select id from trial_passes').get().id;
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('pre-upgrade',passId,1_000_000,0);
 let status=await (await f.request('status',{key})).json();
 assert.equal(status.remaining/status.budget,.5);
 assert.equal((await f.request('chat',{key,data})).status,200);
 f.db.prepare('insert into trial_passes values(?,?,?)').run('other-pass',0,1);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('pool','other-pass',28_999_900,0);
 status=await (await f.request('status',{key})).json();
 assert.equal(status.remaining,0);
 assert.equal((await f.request('chat',{key,data})).status,429);
 assert.equal(f.calls(),1);
});
