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
  let calls=0,now=Date.parse('2026-12-18T18:00:00+08:00');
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
    }),env},out,()=>now);
  };
  const claim=async()=>{const r=await request('start',{data:{}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]};
  return {db,env,request,claim,calls:()=>calls,now:()=>now,setTime:value=>{now=Date.parse(value)}};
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
 assert.equal(quota.budget,1_000_000);assert.equal(quota.remaining,999_900);assert.equal(quota.ink,999);
});
test('concurrent claims stop at 100 and per-day reservations are atomic',async()=>{
 const f=fixture();
 const results=await Promise.all(Array.from({length:110},()=>f.request('start',{data:{}})));
 assert.equal(results.filter(r=>r.status===200).length,100);
 const key=results.find(r=>r.ok).headers.get('set-cookie').split(';')[0];
 let count=0;
 const out=async()=>{count++;return new Response(null,{status:502})};
 const large={messages:[{role:'user',content:'a'.repeat(105_000)}],max_tokens:2800};
 const requests=await Promise.all(Array.from({length:6},()=>f.request('chat',{key,data:large,out})));
 assert.equal(count,4);assert.equal(requests.filter(r=>r.status===429).length,2);
 assert.ok(f.db.prepare('select sum(cost) n from trial_calls').get().n<1_000_000);
});
test('site cap gates every call and fail-safe keeps timeout reserve',async()=>{
 const f=fixture(),key=await f.claim();
 f.db.prepare('insert into trial_passes values(?,?,?)').run('other-pass',0,1);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('other','other-pass',49_999_999,0);
 assert.equal((await f.request('chat',{key,data})).status,429);assert.equal(f.calls(),0);
 assert.equal((await f.request('chat',{key,data:{messages:[{role:'tool',content:'x'}]}})).status,400);
});

test('normal screen grants once, shows ink, preserves saves and never takes a personal key',async()=>{
  const {createContext,runInContext}=await import('node:vm');
  const current=JSON.stringify({state:{protagonist:{name:'春水'},testFutureField:7},history:[]});
  const local=new Map([['sgd_current',current],['hqy_before_standard_v1','old-backup']]);
  const q={textContent:''};let startup,claimed=false,starts=0,kept=0,opened=0,personal='';
  const ctx=createContext({
    URL,location:{href:'https://hongqiangyin-preview.pages.dev/'},document:{
      addEventListener(_,cb){startup=cb},getElementById(id){return id==='trialQuotaText'?q:null}
    },localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
    AbortController,setTimeout,clearTimeout,
    loadSettings:()=>({apiKey:personal}),Game:{continueGame(){kept++},showStartPath(){opened++}},
    fetch:async(u,opts)=>{
      assert.equal(opts.cache,'no-store');
      if(u.pathname==='/api/trial/start'){assert.equal(opts.method,'POST');claimed=true;starts++;return Response.json({active:true})}
      assert.equal(u.pathname,'/api/trial/status');
      return Response.json({active:claimed,available:true,eligible:!claimed,inkLimit:1000,ink:claimed?632:null,nextRefillAt:10});
    },
  });
  runInContext(readFileSync(new URL('../js/trial.js',import.meta.url),'utf8'),ctx);
  await startup();
  assert.equal(starts,0,'homepage visit cannot claim slots');
  await Promise.all([runInContext("Trial.enter('continue')",ctx),runInContext("Trial.enter('continue')",ctx)]);
  assert.equal(starts,1);assert.equal(kept,1);
  await runInContext('Trial.refresh()',ctx);
  assert.match(q.textContent,/剩余笔墨：632 \/ 1000/);
  assert.doesNotMatch(runInContext('Trial.pane()',ctx),/切版前备份|当前档|自动档/);
  assert.equal(local.get('hqy_before_standard_v1'),'old-backup');
  assert.equal(local.get('sgd_current'),current);
  runInContext('Trial.stop()',ctx);personal='existing-key';
  await runInContext("Trial.enter('new')",ctx);
  assert.equal(opened,1);assert.equal(starts,1);
  assert.equal(runInContext('Trial.active()',ctx),false);
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/id="trialStart"|直接试玩/);
  assert.match(html,/Trial.enter\('continue'\)/);assert.match(html,/Trial.enter\('new'\)/);
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  assert.ok(sw.includes("if (url.pathname.startsWith('/api/trial/')) return"));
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
   const sample={messages:[{role:'system',content:system+'\n当前档：'+'宫中旧事'.repeat(10000)},{role:'user',content:activity}],max_tokens:1800};
   assert.ok(Buffer.byteLength(JSON.stringify(sample))>110000);
   assert.equal((await f.request('chat',{key,data:sample})).status,200);
 }
 assert.equal(f.calls(),3);
 const over={messages:[{role:'user',content:'旧'.repeat(350000)}]};
 const before=f.db.prepare('select sum(cost) n from trial_calls').get().n;
 const response=await f.request('chat',{key,data:over});
 assert.equal(response.status,429);
 assert.match((await response.json()).message,/未扣笔墨/);
 assert.equal(f.calls(),3);
 assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n,before);
});

test('Beijing midnight refills the same old pass, not banked days, and retains all lifetime costs', async()=>{
 const f=fixture(),key=await f.claim();
 const id=f.db.prepare('select id from trial_passes').get().id;
 const use=(name,cost,time)=>f.db.prepare('insert into trial_calls values(?,?,?,?)').run(name,id,cost,Date.parse(time));
 const status=async()=>await (await f.request('status',{key})).json();
 use('old',1_500_000,'2026-12-17T23:59:59+08:00');
 use('today',600_000,'2026-12-18T00:00:00+08:00');
 assert.equal((await status()).ink,400);
 f.setTime('2026-12-18T23:59:59+08:00');
 assert.equal((await status()).ink,400);
 f.setTime('2026-12-19T00:00:00+08:00');
 assert.equal((await status()).ink,1000);
 f.setTime('2026-12-23T01:00:00+08:00');
 assert.equal((await status()).ink,1000);
 assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n,2_100_000);
 f.db.prepare('insert into trial_passes values(?,?,?)').run('other-pass',0,1);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('pool','other-pass',47_900_000,0);
 assert.equal((await status()).ink,0);
 assert.equal((await status()).poolExhausted,true);
 assert.equal((await f.request('chat',{key,data})).status,429);
 assert.equal((await f.request('start',{data:{}})).status,429);
 assert.equal(f.calls(),0);
});
test('no January refill or new grant; already granted December 31 ink is not erased',async()=>{
 const f=fixture(),key=await f.claim();
 const id=f.db.prepare('select id from trial_passes').get().id;
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('last-day',id,700_000,Date.parse('2026-12-31T15:10:00+08:00'));
 f.setTime('2026-12-31T23:59:59+08:00');
 let s=await (await f.request('status',{key})).json();
 assert.equal(s.ink,300);assert.equal(s.nextRefillAt,null);
 f.setTime('2027-01-01T00:00:00+08:00');
 s=await (await f.request('status',{key})).json();
 assert.equal(s.ink,300);assert.equal(s.replenishes,false);
 assert.equal((await f.request('start',{data:{}})).status,429);
 assert.equal((await f.request('chat',{key,data})).status,200);
 const remaining=await (await f.request('status',{key})).json();
 assert.equal(remaining.ink,299);
});
