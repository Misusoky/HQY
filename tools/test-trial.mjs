import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const {handleTrial}=await import('../functions/api/trial/[[path]].js');
const origin='https://hongqiangyin-preview.pages.dev';
const poolMigration=readFileSync(new URL('./trial-pool-totals.sql',import.meta.url),'utf8');
const fixture=()=>{
  const db=new DatabaseSync(':memory:'), statements=[];
  db.exec(readFileSync(new URL('../docs/trial-schema.sql',import.meta.url),'utf8'));
  db.exec(poolMigration);
  db.exec(readFileSync(new URL('./trial-call-billing.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./trial-pool-reconcile.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./trial-ink-migration.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./trial-ink-rollout.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./trial-balance-index.sql',import.meta.url),'utf8'));
  const execute=(fn)=>{db.exec('BEGIN');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
  const env={TRIAL_ENABLED:'1',DEEPSEEK_API_KEY:'server-only-test',TRIAL_DB:{
    prepare(sql){statements.push(sql);return {bind(...args){return {
      first:async()=>db.prepare(sql).get(...args),run:async()=>db.prepare(sql).run(...args),
      apply:()=>({results:db.prepare(sql).all(...args)})
    }},first:async()=>db.prepare(sql).get()}},
    async batch(rows){return execute(()=>rows.map(r=>r.apply()));}
  }};
  let calls=0,now=Date.parse('2026-12-18T15:00:00+08:00');
  const reply=async(url,req)=>{
    calls++;
    assert.equal(url,'https://api.deepseek.com/v1/chat/completions');
    assert.equal(req.headers.Authorization,'Bearer server-only-test');
    const body=JSON.parse(req.body);
    assert.equal(body.model,'deepseek-flash');assert.equal(body.stream,false);
    assert.ok(body.max_tokens<=4096);assert.equal(body.tools,undefined);
    return Response.json({choices:[{message:{content:'好'}}],usage:{prompt_tokens:30,prompt_cache_hit_tokens:0,completion_tokens:3}});
  };
  const request=(action,options={})=>{
    const {key,from=origin,data,out=reply,method=data===undefined?'GET':'POST'}=options;
    const headers=method==='POST'?{'content-type':'application/json',origin:from}:{};
    if(key)headers.cookie=key;
    return handleTrial({request:new Request(origin+'/api/trial/'+action,{
      method,headers,...(data===undefined?{}:{body:JSON.stringify(data)})
    }),env},out,()=>now,options.routing);
  };
  const claim=async()=>{const r=await request('start',{data:{}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]};
  return {db,env,request,claim,statements,calls:()=>calls,now:()=>now,setTime:value=>{now=Date.parse(value)}};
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
 assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n,84);
 const quota=await (await f.request('status',{key})).json();
 assert.equal(quota.budget,1_000_000);assert.equal(quota.remaining,999_916);assert.equal(quota.ink,999);
});
test('concurrent signup bursts are bounded and per-day reservations are atomic',async()=>{
 const f=fixture();
 const results=await Promise.all(Array.from({length:130},()=>f.request('start',{data:{}})));
 assert.equal(results.filter(r=>r.status===200).length,120);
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
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('other','other-pass',99_999_999,0);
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
  assert.match(q.textContent,/剩余笔墨：632/);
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
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('pool','other-pass',97_900_000,0);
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

test('only pre-call ink denial carries the fallback code, not an upstream failure',async()=>{
 const f=fixture(),key=await f.claim();
 const denied=await f.request('chat',{data});
 assert.equal(denied.status,429);
 assert.equal((await denied.json()).code,'ink_unavailable');
 const upstream=await f.request('chat',{key,data,out:async()=>new Response(null,{status:429})});
 assert.equal(upstream.status,502);
 assert.notEqual((await upstream.json()).code,'ink_unavailable');
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM trial_calls').get().n,1);
});

test('priority switch retains personal key and only falls back after an explicit zero-cost denial',async()=>{
 const {createContext,runInContext}=await import('node:vm');
 const store=new Map([['sgd_current','old-game']]);
 const s={apiKey:'test-personal',baseUrl:'https://own.example/v1',model:'own-model',stream:false};
 const seen=[],alerts=[];
 let upstream='ink-ok';
 const ctx=createContext({URL,location:{href:'https://hongqiangyin-preview.pages.dev/'},document:{addEventListener(){},getElementById(){return null}},
   AbortController,TextDecoder,setTimeout,clearTimeout,runEpoch:0,state:null,
   localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
   toast:m=>alerts.push(m),loadSettings:()=>s,storyExitAliases:()=>new Set(),
   fetch:async(url,opts)=>{
     const u=new URL(url);seen.push({path:u.pathname,host:u.host,key:opts.headers?.Authorization});
     if(u.pathname.endsWith('/status'))return Response.json({available:true,active:true,ink:245,inkLimit:1000});
     if(u.pathname==='/api/trial/chat'&&upstream!=='ink-ok'){
       if(upstream==='ink-empty')return Response.json({message:'empty',code:'ink_unavailable'},{status:429});
       return Response.json({message:'upstream or network failed'},{status:502});
     }
     return Response.json({choices:[{message:{content:'好'}}]});
   },
   console
 });
 const run=s=>runInContext(s,ctx);
 for(const p of ['content','rules','trial','model'])run(readFileSync(new URL('../js/'+p+'.js',import.meta.url),'utf8'));
 ctx.toast=m=>alerts.push(m);
 const play=()=>run("callModel('',{messages:[{role:'user',content:'继续'}],expect:'text',noRetry:true})");
 assert.equal(await play(),'好');
 assert.equal(seen.at(-1).key,'Bearer test-personal');
 await run("Trial.setPriority({checked:true});");
 assert.equal(run('Trial.prefersInk()'),true);
 assert.equal(s.apiKey,'test-personal');
 assert.equal(store.get('sgd_current'),'old-game');
 await play();
 assert.deepEqual(seen.at(-1),{path:'/api/trial/chat',host:'hongqiangyin-preview.pages.dev',key:undefined});
 upstream='ink-empty';
 await play();
 assert.deepEqual(seen.slice(-2).map(x=>x.host),['hongqiangyin-preview.pages.dev','own.example']);
 assert.equal(alerts.at(-1),'这次笔墨不足，改用你自己的接口。');
 assert.equal(seen.at(-1).key,'Bearer test-personal');
 assert.equal(run('Trial.prefersInk()'),true);
 upstream='upstream-error';const before=seen.length;
 await assert.rejects(play(),/upstream or network failed/);
 assert.equal(seen.length,before+1);
 assert.equal(seen.at(-1).key,undefined);
 upstream='ink-empty';s.apiKey='';const beforeNoKey=seen.length;
 await assert.rejects(play(),/empty/);
 assert.equal(seen.length,beforeNoKey+1);
 s.apiKey='test-personal';
 await run("Trial.setPriority({checked:false});");await play();
 assert.equal(seen.at(-1).host,'own.example');
 assert.equal(run('Trial.prefersInk()'),false);
});

test('笔墨可只分给一路；另一条明确分配的接口不会被全局开关改写',async()=>{
 const {createContext,runInContext}=await import('node:vm');
 const prefs=new Map([['hqy_ink_priority','1']]),calls=[];
 const settings={apiKey:'current-fixture',baseUrl:'https://current.example/v1',model:'current',
  storyApiProfile:'story-saved',otherApiProfile:'@ink',apiProfiles:[
   {id:'story-saved',baseUrl:'https://story.example/v1',apiKey:'story-fixture',model:'custom-story'},
   {id:'aux-saved',baseUrl:'https://aux.example/v1',apiKey:'aux-fixture',model:'custom-aux'}
  ]};
 const ctx=createContext({URL,location:{href:'https://hongqiangyin-preview.pages.dev/'},document:{documentElement:{dataset:{}},addEventListener(){},getElementById(){return null}},
  console,AbortController,TextDecoder,setTimeout,clearTimeout,runEpoch:0,state:null,
  localStorage:{getItem:k=>k==='sgd_settings'?JSON.stringify(settings):prefs.get(k)||null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)},
  fetch:async(url,opts)=>{
   calls.push([new URL(url).host,opts.headers.Authorization,JSON.parse(opts.body).model]);
   return Response.json({choices:[{message:{content:'好'}}]});
  }});
 const run=x=>runInContext(x,ctx);
 for(const p of ['content','rules','storage','trial','model'])run(readFileSync(new URL('../js/'+p+'.js',import.meta.url),'utf8'));
 ctx.toast=()=>{};
 const play=lane=>run(`callModel('',{messages:[{role:'user',content:'继续'}],expect:'text',noRetry:true,modelLane:"${lane}"})`);
 await play('story');await play('other');
 assert.deepEqual(calls.splice(0),[
  ['story.example','Bearer story-fixture','custom-story'],
  ['hongqiangyin-preview.pages.dev',undefined,'徽墨']
 ]);
 settings.storyApiProfile='@ink';settings.otherApiProfile='aux-saved';
 prefs.set('hqy_ink_priority','0');await play('story');await play('other');
 assert.deepEqual(calls.splice(0),[
  ['hongqiangyin-preview.pages.dev',undefined,'徽墨'],
  ['aux.example','Bearer aux-fixture','custom-aux']
 ]);
 settings.otherApiProfile='';
 await play('other');
 assert.deepEqual(calls.at(-1),['hongqiangyin-preview.pages.dev',undefined,'徽墨']);
});

test('cached input settles at its peak discount, while caps and old spending stay unchanged',async()=>{
 const f=fixture(),key=await f.claim();
 const pass=f.db.prepare('select id from trial_passes').get().id;
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('preexisting',pass,700,f.now());
 const run=async(usage,n)=>{
   const before=f.db.prepare('select sum(cost) n from trial_calls').get().n;
   const r=await f.request('chat',{key,data,out:async()=>Response.json({choices:[{message:{content:'好'}}],usage})});
   assert.equal(r.status,200);
   assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n-before,n);
 };
 await run({prompt_tokens:18642,prompt_cache_hit_tokens:13824,completion_tokens:93},10933);
 await run({prompt_tokens:5000,completion_tokens:100,prompt_tokens_details:{cached_tokens:4001}},2959);
 await run({prompt_tokens:5000,completion_tokens:100,prompt_cache_hit_tokens:0},10800);
 await run({prompt_tokens:26,completion_tokens:0,prompt_cache_hit_tokens:26},2);
 const reply=await f.request('status',{key}),balance=await reply.json();
 assert.equal(reply.headers.get('x-hqy-trial-accounting'),'metered-v4');
 assert.equal(balance.budget,1_000_000);
 assert.equal(balance.remaining,1_000_000-(700+10933+2959+10800+2));
 assert.equal(f.db.prepare("select cost from trial_calls where id='preexisting'").get().cost,700);
 const before=f.db.prepare('select sum(cost) n from trial_calls').get().n;
 const bad=await f.request('chat',{key,data,out:async()=>new Response(null,{status:502})});
 assert.equal(bad.status,502);
 assert.ok(f.db.prepare('select sum(cost) n from trial_calls').get().n-before>=32768);
});

test('normal chat admission uses bounded queries; expired and unknown passes fail closed',async()=>{
 const f=fixture(),key=await f.claim();
 f.statements.length=0;
 let upstream=0;
 const out=async()=>{
   upstream++;
   assert.ok(f.statements.length<=4);
   assert.match(f.statements.at(-1),/INSERT INTO trial_calls/);
   assert.match(f.statements.at(-1),/trial_passes WHERE id=\? AND expires_at>\?/);
   return Response.json({choices:[{message:{content:'好'}}],usage:{prompt_tokens:2000,prompt_cache_hit_tokens:1600,completion_tokens:60}});
 };
 const r=await f.request('chat',{key,data,out});
 assert.equal(r.status,200);
 assert.ok(f.statements.length<=7);
 const unknown=await f.request('chat',{key:'__Host-hqy_trial='+'a'.repeat(64),data,out});
 assert.equal(unknown.status,429);
 assert.match((await unknown.json()).message,/没有可用的笔墨资格/);
 f.db.prepare('update trial_passes set expires_at=?').run(f.now());
 const expired=await f.request('chat',{key,data,out});
 assert.equal(expired.status,429);
 assert.match((await expired.json()).message,/没有可用的笔墨资格/);
 assert.equal(upstream,1);
 assert.equal(f.db.prepare('select count(*) n from trial_calls').get().n,1);
});

const answers={turn:4,stars:5,improve:'无',wish:'御花园多一些偶遇'};
const remaining=async(f,key)=>(await (await f.request('status',{key})).json()).remaining;
test('survey validates all three fields and rejects a submission before four xun',async()=>{
 const f=fixture(),key=await f.claim();
 for(const changes of [{turn:3},{stars:0},{stars:6},{improve:'  '},{wish:'a'.repeat(1201)}])
   assert.equal((await f.request('survey',{key,data:{...answers,...changes}})).status,400);
 assert.equal((await f.request('survey',{data:answers})).status,429);
 assert.equal((await f.request('survey',{key,from:'https://example.com',data:answers})).status,403);
 assert.equal(f.db.prepare('SELECT count(*) n FROM trial_surveys').get().n,0);
});
test('two submissions store one form and reward only once, including a lost-response retry',async()=>{
 const f=fixture(),key=await f.claim();
 assert.equal(await remaining(f,key),1_000_000);
 const rows=await Promise.all([f.request('survey',{key,data:answers}),f.request('survey',{key,data:{...answers,wish:''}})]);
 assert.deepEqual((await Promise.all(rows.map(r=>r.json()))).map(r=>r.reward).sort((a,b)=>a-b),[0,1000]);
 assert.equal(await remaining(f,key),2_000_000);
 const status=await (await f.request('status',{key})).json();
 assert.equal(status.surveyAnswered,true);assert.equal(status.ink,2000);
 assert.doesNotMatch(JSON.stringify(status),/御花园/);
 assert.equal((await f.request('survey',{key})).status,403);
});
test('reward carries across midnight and later days only refill to the floor',async()=>{
 const f=fixture(),key=await f.claim(), pass=f.db.prepare('SELECT id FROM trial_passes').get().id;
 const add=(id,cost)=>f.db.prepare('INSERT INTO trial_calls VALUES(?,?,?,?)').run(id,pass,cost,f.now());
 add('before',400_000);
 assert.equal(await remaining(f,key),600_000);
 assert.equal((await (await f.request('survey',{key,data:answers})).json()).reward,1000);
 assert.equal(await remaining(f,key),1_600_000);
 add('d0',300_000);
 f.setTime('2026-12-19T00:00:00+08:00');
 assert.equal(await remaining(f,key),1_300_000);
 add('d1',100_000);
 f.setTime('2026-12-20T00:00:00+08:00');
 assert.equal(await remaining(f,key),1_200_000);
 add('d2',900_000);
 assert.equal(await remaining(f,key),300_000);
 f.setTime('2026-12-21T00:00:00+08:00');
 assert.equal(await remaining(f,key),1_000_000);
});
test('bonus can pay for calls after daily allowance is spent, without widening the shared budget',async()=>{
 const f=fixture(),key=await f.claim(), pass=f.db.prepare('SELECT id FROM trial_passes').get().id;
 f.db.prepare('INSERT INTO trial_calls VALUES(?,?,?,?)').run('initial',pass,999_999,f.now());
 assert.equal((await f.request('chat',{key,data})).status,429);
 await f.request('survey',{key,data:answers});
 assert.equal((await f.request('chat',{key,data})).status,200);
 f.db.prepare('INSERT INTO trial_passes VALUES(?,?,?)').run('other',f.now(),f.now()+1);
 f.db.prepare('INSERT INTO trial_calls VALUES(?,?,?,?)').run('shared', 'other',99_000_000,f.now());
 assert.equal(await remaining(f,key),0);
 assert.equal((await f.request('chat',{key,data})).status,429);
});

test('rollup backfills old rows once and tracks reserve, settlement, cancellation, and deletes atomically',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../docs/trial-schema.sql',import.meta.url),'utf8'));
  db.exec("INSERT INTO trial_passes VALUES ('p',0,999);INSERT INTO trial_calls VALUES ('old','p',300,0)");
  db.exec(poolMigration);
  const total=()=>db.prepare('SELECT cost FROM trial_pool_totals WHERE id=1').get().cost;
  assert.equal(total(),300);
  db.exec("INSERT INTO trial_calls VALUES('hold','p',900,0);");
  assert.equal(total(),1200);
  db.exec("UPDATE trial_calls SET cost=50 WHERE id='hold'");
  assert.equal(total(),350);
  db.exec(poolMigration);
  assert.equal(total(),350);
  db.exec("DELETE FROM trial_calls WHERE id='hold'");
  assert.equal(total(),300);
  assert.throws(()=>db.exec("UPDATE trial_calls SET cost=-1 WHERE id='old'"));
  assert.equal(total(),300);
});
test('shared pool runtime never sums the whole ledger and a missing total fails closed',async()=>{
 const f=fixture(),key=await f.claim();
 assert.equal((await f.request('status',{key})).headers.get('x-hqy-trial-ledger'),'rolling-v1');
 assert.equal((await f.request('chat',{key,data})).status,200);
 assert.equal(f.db.prepare('SELECT cost FROM trial_pool_totals WHERE id=1').get().cost,84);
 assert.ok(f.statements.every(s=>!/SUM\(cost\) FROM trial_calls\s*\)/i.test(s)));
 f.db.exec("DELETE FROM trial_pool_totals");
 assert.equal((await f.request('status',{key})).status,503);
 const before=f.calls();
 assert.equal((await f.request('chat',{key,data})).status,429);
 assert.equal(f.calls(),before);
});

test('DeepSeek local price bands match on weekdays, weekends and New Year',async()=>{
 const f=fixture(),key=await f.claim();
 const uses={prompt_tokens:1100,prompt_cache_hit_tokens:100,prompt_cache_miss_tokens:1000,completion_tokens:100};
 const expected=[['2026-12-18T17:59:59+08:00','peak',2804000],
  ['2026-12-18T18:00:00+08:00','off_peak',1402000],['2026-12-19T15:00:00+08:00','off_peak',1402000],
  ['2026-12-21T12:00:00+08:00','off_peak',1402000],['2026-12-21T14:00:00+08:00','peak',2804000],
  ['2027-01-01T14:00:00+08:00','off_peak',1402000]];
 for(const [date,band,nano] of expected){
  f.setTime(date);
  assert.equal((await f.request('chat',{key,data,out:async()=>Response.json({id:'ds-test',choices:[{}],usage:uses})})).status,200);
  const row=f.db.prepare('SELECT * FROM trial_call_billing ORDER BY rowid DESC LIMIT 1').get();
  assert.equal(row.price_band,band);assert.equal(row.cost_nano,nano);
  assert.equal(row.provider_id,'ds-test');assert.equal(row.uncached_input,1000);
 }
});
test('known pre-admission refusal releases reservation; 400 and missing usage stay visibly unresolved',async()=>{
 const f=fixture(),key=await f.claim();
 const cached={prompt_tokens:1000,prompt_cache_hit_tokens:1000,completion_tokens:0};
 for(const [status,response,outcome,expected] of [
   [429,{error:{message:'Rate limit reached'}},'not_admitted',0],
   [400,{error:{message:'Rejected'}},'unresolved',null],
   [400,{error:{message:'Rejected'},usage:cached},'metered',40],
   [200,{choices:[{}]},'unresolved',null]
 ]){
  const r=await f.request('chat',{key,data,out:async()=>Response.json(response,{status})});
  assert.equal(r.status,status===200?200:502);
  const row=f.db.prepare('SELECT b.outcome,b.cost_nano,c.cost FROM trial_call_billing b JOIN trial_calls c ON b.call_id=c.id ORDER BY b.rowid DESC LIMIT 1').get();
  assert.equal(row.outcome,outcome);
  if(expected===null){assert.ok(row.cost>100);assert.equal(row.cost_nano,null);}else assert.equal(row.cost,expected);
 }
});

test('verified provider baseline replaces only the historical shared total, not individual ink',async()=>{
 const f=fixture(),key=await f.claim(),id=f.db.prepare('SELECT id FROM trial_passes').get().id;
 const n=f.now();
 const add=f.db.prepare('INSERT INTO trial_calls VALUES (?,?,?,?)');
 add.run('legacy-player',id,800_000,n-30*60_000);
 f.db.exec("INSERT INTO trial_passes VALUES ('other',0,1000)");
 add.run('legacy-other','other',48_000_000,n-30*60_000);
 add.run('overlap','other',200_000,n-2000);
 assert.equal((await (await f.request('status',{key})).json()).remaining,200_000);
 const cutoff=n-10_000, provider=13_540_000;
 f.db.prepare(`INSERT INTO trial_pool_reconciliation
   SELECT 1,?,?,?,(SELECT COALESCE(SUM(cost),0) FROM trial_calls WHERE created_at>=?)`).run(cutoff,n,provider,cutoff);
 const snap=()=>f.db.prepare('SELECT provider_micros,since_micros FROM trial_pool_reconciliation').get();
 assert.equal(snap().since_micros,200_000);
 assert.equal((await (await f.request('status',{key})).json()).remaining,200_000);
 f.db.exec("UPDATE trial_calls SET cost=47000000 WHERE id='legacy-other'");
 assert.equal(snap().since_micros,200_000);
 const r=await f.request('chat',{key,data});
 assert.equal(r.status,200);
 assert.equal(snap().since_micros,200_084);
 assert.equal((await (await f.request('status',{key})).json()).remaining,199_916);
 assert.equal(f.db.prepare("SELECT cost FROM trial_calls WHERE id='legacy-player'").get().cost,800_000);
 add.run('fill-global','other',100_000_000-provider-snap().since_micros,n);
 assert.equal((await f.request('chat',{key,data})).status,429);
 assert.equal((await (await f.request('status',{key})).json()).poolExhausted,true);
});

test('temporary trial works without touching D1 for an existing pass and auto-expires',async()=>{
 const f=fixture(),key=await f.claim();
 const id=(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key.split('=')[1])));
 const db=f.env.TRIAL_DB, before=f.db.prepare('SELECT count(*) AS c FROM trial_calls').get().c;
 f.env.TRIAL_EMERGENCY_PASSES=Buffer.from(id).toString('base64');
 f.env.TRIAL_DB={prepare(){assert.fail('paused calls must not access D1')}};
 f.setTime('2026-12-19T18:00:00+08:00');
 const s=await f.request('status',{key});assert.equal(s.status,200);
 assert.equal((await s.json()).accountingPaused,true);
 const anon=await (await f.request('status')).json();assert.equal(anon.active,false);assert.equal(anon.eligible,false);
 assert.equal((await f.request('start',{key,data:{}})).status,200);
 assert.equal((await f.request('start',{data:{}})).status,429);
 const fake='__Host-hqy_trial='+'c'.repeat(64);
 assert.equal((await f.request('chat',{key:fake,data})).status,429);
 assert.equal((await f.request('chat',{key,from:'https://outside.invalid',data})).status,403);
 assert.equal((await f.request('survey',{key,data:{}})).status,503);
 const chat=await f.request('chat',{key,data});assert.equal(chat.status,200);assert.equal((await chat.json()).choices[0].message.content,'好');
 assert.equal(f.calls(),1);
 assert.equal(f.db.prepare('SELECT count(*) AS c FROM trial_calls').get().c,before);
 f.env.TRIAL_DB=db;
 f.setTime('2026-12-20T08:15:00+08:00');
 assert.equal((await (await f.request('status',{key})).json()).accountingPaused,undefined);
 assert.equal((await f.request('chat',{key,data})).status,200);
 assert.equal(f.db.prepare('SELECT count(*) AS c FROM trial_calls').get().c,before+1);
});

test('new emergency entry authenticates its free chat without D1 and has no lifetime seat cap',async()=>{
 const f=fixture(),old=await f.claim();
 const id=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(old.split('=')[1])));
 f.env.TRIAL_EMERGENCY_PASSES=id.toString('base64');
 f.env.TRIAL_EMERGENCY_SIGN_KEY='1'.repeat(64);
 f.setTime('2026-12-19T18:00:00+08:00');
 assert.equal((await (await f.request('status')).json()).eligible,true);
 const results=await Promise.all([f.request('start',{data:{}}),f.request('start',{data:{}})]);
 assert.ok(results.every(r=>r.status===200));
 const cookies=results[0].headers.getSetCookie().map(s=>s.split(';')[0]);
 assert.equal(cookies.length,2);
 const db=f.env.TRIAL_DB;
 f.env.TRIAL_DB={prepare(){assert.fail('new signed emergency pass must not recheck D1')}};
 assert.equal((await f.request('chat',{key:cookies[0],data})).status,429);
 assert.equal((await f.request('chat',{key:cookies[0]+'; '+cookies[1].replace(/=[a-f0-9]+$/,'='+'b'.repeat(64)),data})).status,429);
 assert.equal((await f.request('chat',{key:cookies.join('; '),data})).status,200);
 assert.equal(f.db.prepare('SELECT count(*) AS c FROM trial_calls').get().c,0);
 f.env.TRIAL_DB=db;
 for(let i=3;i<120;i++)f.db.prepare('INSERT INTO trial_passes VALUES(?,?,?)').run('mock-'+i,0,0);
 const final=await Promise.all([f.request('start',{data:{}}),f.request('start',{data:{}})]);
 assert.deepEqual(final.map(r=>r.status),[200,200]);
 assert.equal(f.db.prepare('SELECT count(*) AS c FROM trial_passes').get().c,122);
 f.setTime('2026-12-20T08:15:00+08:00');
 assert.equal((await (await f.request('status',{key:cookies[0]})).json()).active,true);
});

test('normal trial admits beyond 100 historical passes; burst protection is temporary',async()=>{
 const f=fixture();
 for(let i=0;i<150;i++)f.db.prepare('INSERT INTO trial_passes VALUES(?,?,?)').run('old-'+i,0,0);
 assert.equal((await (await f.request('status')).json()).eligible,true);
 for(let i=0;i<119;i++)f.db.prepare('INSERT INTO trial_passes VALUES(?,?,?)').run('recent-'+i,f.now(),0);
 const outcomes=await Promise.all([f.request('start',{data:{}}),f.request('start',{data:{}})]);
 assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,429]);
 f.setTime(new Date(f.now()+60_001).toISOString());
 assert.equal((await f.request('start',{data:{}})).status,200);
 assert.equal(f.db.prepare('SELECT count(*) AS c FROM trial_passes').get().c,271);
});
const enableV2 = f => {f.env.DDTOKENS_API_KEY='relay-test';f.db.exec('UPDATE trial_ink_rollout SET enabled=1');return f;};
const identifier='83e350e1-d8cb-4bc7-8bc1-59d4b005f1b2';
const sendNew={...data,actionId:identifier,inkType:'songyan'};
const v2reply=(usage={prompt_tokens:4000,completion_tokens:100})=>Response.json({choices:[{message:{content:'好'}}],usage});
test('v2 ordered fallback with a historical balance; successful debit settles exactly once',async()=>{
  const f=enableV2(fixture()),key=await f.claim();
  f.db.prepare('insert into trial_calls values(?,?,?,?)').run('older',f.db.prepare('select id from trial_passes').get().id,2000,f.now());
  const seen=[];
  const out=async(_,req)=>{
    const {model}=JSON.parse(req.body);seen.push(model);
    return seen.length===1?new Response('upstream 502',{status:502}):v2reply();
  };
  const chat=await f.request('chat',{key,data:sendNew,out});
  assert.equal(chat.status,200,await chat.clone().text());const body=await chat.json();
  assert.deepEqual(seen,['claude-haiku-5-5','claude-haiku-4-5']);assert.equal(body.inkCharge,16.28);
  const remaining=async()=>(await (await f.request('status',{key})).json()).remaining;
  assert.equal(await remaining(),998000);
  const another=await (await f.request('chat',{key,data:sendNew,out})).json();
  const a={actionId:identifier,inkReceipt:body.inkReceipt},b={...a,inkReceipt:another.inkReceipt};
  const results=await Promise.all([a,b,a].map(data=>f.request('settle',{key,data})));
  assert.ok(results.every(r=>r.ok));assert.equal(await remaining(),981720);
  assert.equal(f.db.prepare('select count(*) n from trial_ink_receipts where settled=1').get().n,1);
  const hold=f.db.prepare("select hold from trial_ink_receipts where call_id=?").get(body.inkReceipt).hold;
  assert.ok(hold>2300);
});
test('v2 all-provider failure does not take personal ink; without action id old client still charges on success',async()=>{
  const f=enableV2(fixture()),key=await f.claim(),calls=[];
  const chat=await f.request('chat',{key,data:sendNew,out:async(_,req)=>{
    calls.push(JSON.parse(req.body).model);return new Response(null,{status:502});
  }});
  assert.equal(chat.status,502,await chat.clone().text());
  assert.deepEqual(calls,['claude-haiku-5-5','claude-haiku-4-5','deepseek-flash']);
  const remaining=async()=>(await (await f.request('status',{key})).json()).remaining;
  assert.equal(await remaining(),1000000);
  const legacy=await f.request('chat',{key,data,out:async()=>v2reply()});
  assert.equal(legacy.status,200,await legacy.clone().text());assert.equal(await remaining(),979650);
});
test('v2 Beijing refill and survey credit use settled ink and preserve old rows',async()=>{
  const f=enableV2(fixture()),key=await f.claim();
  const survey=await f.request('survey',{key,data:{stars:5,turn:4,improve:'无',wish:''}});
  assert.equal(survey.status,200,await survey.clone().text());
  const payload=await (await f.request('chat',{key,data:sendNew,out:async()=>v2reply()})).json();
  await f.request('settle',{key,data:{actionId:identifier,inkReceipt:payload.inkReceipt}});
  f.setTime('2027-01-01T00:00:05+08:00');
  const status=await (await f.request('status',{key})).json();
  assert.equal(status.remaining,1983720);assert.equal(status.replenishes,false);
  assert.equal(status.nextRefillAt,null);assert.equal(status.surveyAnswered,true);
});
test('one-time announcement waits for activation and stays dismissed across reload',async()=>{
  const {createContext,runInContext}=await import('node:vm');
  const source=readFileSync(new URL('../js/trial.js',import.meta.url),'utf8');
  let openCount=0,enabled=false,shown=false;
  const storage=new Map();
  const reload=()=>{
    const dialog={open:false,showModal(){this.open=true;openCount++},close(){this.open=false}};
    const ctx=createContext({URL,AbortController,setTimeout,clearTimeout,
      location:{href:origin+'/'},document:{addEventListener(){},getElementById:id=>id==='trialInkNotice'?dialog:null},
      localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
      fetch:async url=>{if(new URL(url).pathname.endsWith('/notice')){const show=!shown;shown=true;return Response.json({show})} return Response.json({available:true,inkV2:enabled,active:true,ink:500})}});
    runInContext(source,ctx);
    const refresh=()=>runInContext('Trial.refresh()',ctx);
    refresh.dialog=dialog;refresh.close=()=>runInContext('Trial.closeInkNotice()',ctx);
    return refresh;
  };
  await reload()();assert.equal(openCount,0);
  enabled=true;
  const active=reload();
  await active();await new Promise(r=>setImmediate(r));
  assert.equal(active.dialog.open,true);
  active.close();assert.equal(active.dialog.open,false);
  await active();await reload()();
  assert.equal(active.dialog.open,false);
  assert.equal(openCount,1);
});
test('disabled rollout preserves DeepSeek for normal players and limits the new path to the pilot pass',async()=>{
  const f=fixture(); f.env.DDTOKENS_API_KEY='relay-test';
  const pass=await f.claim(), neighbor=await f.claim();
  const raw=pass.split('=')[1];
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))).toString('hex');
  f.db.prepare('update trial_ink_rollout set pilot=? where id=1').run(digest);
  assert.equal((await (await f.request('status',{key:pass})).json()).inkV2,true);
  assert.equal((await (await f.request('status',{key:neighbor})).json()).inkV2,false);
  assert.equal((await f.request('chat',{key:neighbor,data:sendNew})).status,200);
});
test('same usage: 徽墨 is 25% more, 松烟墨 keeps its rate if both relay models fail',async()=>{
  const f=enableV2(fixture()),key=await f.claim(),calls=[];
  const provider=async(_,req)=>{
    const {model}=JSON.parse(req.body);calls.push(model);
    return model.startsWith('claude')?new Response('failed',{status:502}):v2reply({prompt_tokens:4000,prompt_cache_hit_tokens:0,completion_tokens:100});
  };
  const hui=await (await f.request('chat',{key,data:{...sendNew,inkType:'hui'},out:provider})).json();
  assert.deepEqual(calls,['deepseek-flash']);assert.equal(hui.inkCharge,20.35);
  const backup=await (await f.request('chat',{key,data:{...sendNew,actionId:crypto.randomUUID()},out:provider})).json();
  assert.equal(backup.model,'deepseek-flash');assert.equal(backup.inkCharge,16.28);
  assert.deepEqual(calls.slice(1),['claude-haiku-5-5','claude-haiku-4-5','deepseek-flash']);
});


test('announcement has an opaque card and a dedicated close button inside the dialog',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../css/game.css',import.meta.url),'utf8');
  const notice=html.match(/<dialog id="trialInkNotice"[\s\S]*?<\/dialog>/)?.[0];
  assert.match(notice,/class="rm-card ink-notice-card"/);
  assert.match(notice,/<button type="button"[^>]*Trial.closeInkNotice\(\)/);
  assert.doesNotMatch(notice,/method="dialog"/);
  assert.match(css,/#trialInkNotice \.ink-notice-card\{background:var\(--paper,#f5ecdc\)/);
});

async function paidFixture(){
 const f=fixture();
 f.db.exec(readFileSync(new URL('./trial-paid-ink.sql',import.meta.url),'utf8'));
 f.env.DDTOKENS_API_KEY='relay-test';
 f.db.prepare('update trial_ink_rollout set enabled=1 where id=1').run();
 f.db.prepare('update trial_paid_ink_config set enabled=1,provider_cap=50000000 where id=1').run();
 const {digestInkCode}=await import('../functions/_lib/paid-ink.mjs');
 const seed=async(code,amount=1000000,revoked=0)=>f.db.prepare('insert into trial_paid_ink_codes(digest,added_at,amount,revoked) values(?,?,?,?)')
   .run(await digestInkCode(code),f.now(),amount,revoked);
 return {...f,seed};
}
test('paid ink redemption is enabled explicitly, value is server-sourced and cannot be redeemed twice',async()=>{
 const f=await paidFixture(),a=await f.claim(),b=await f.claim();
 const code='HQY'+'AB'.repeat(16), bad='HQY'+'CD'.repeat(16);
 await f.seed(code,3000000);await f.seed(bad,1000000,1);
 f.db.prepare('update trial_paid_ink_config set enabled=0 where id=1').run();
 assert.equal((await f.request('redeem',{key:a,data:{code}})).status,503);
 f.db.prepare('update trial_paid_ink_config set enabled=1 where id=1').run();
 assert.equal((await f.request('redeem',{key:a,from:'https://outside.invalid',data:{code}})).status,403);
 assert.equal((await f.request('redeem',{data:{code:'invalid'}})).status,409);
 assert.equal((await f.request('redeem',{key:a,data:{code:bad}})).status,409);
 const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
 const codeBits=Array.from(Buffer.from(code.slice(3),'hex'),x=>x.toString(2).padStart(8,'0')).join('')+'00';
 const short=codeBits.match(/.{5}/g).map(x=>alphabet[parseInt(x,2)]).join('');
 const attempts=await Promise.all([a,b].map((key,i)=>f.request('redeem',{key,data:{code:i===0?short.toLowerCase():code,amount:999999}})));
 assert.deepEqual(attempts.map(x=>x.status).sort(),[200,409]);
 assert.equal((await attempts.find(x=>x.ok).json()).amount,3000);
 const balances=await Promise.all([a,b].map(async key=>(await (await f.request('status',{key})).json()).purchasedInk));
 assert.deepEqual(balances.sort((a,b)=>a-b),[0,3000]);
 assert.equal(f.calls(),0);
});
test('paid ink works when trial pool is out, and only settles once',async()=>{
 const f=await paidFixture(), key=await f.claim(), code='HQY'+'EF'.repeat(16);
 await f.seed(code);assert.equal((await f.request('redeem',{key,data:{code}})).status,200);
 const state=()=>f.request('status',{key}).then(x=>x.json());
 assert.equal((await state()).purchasedInk,1000);
 assert.equal((await state()).remaining,2000000);
 // Exercise free-first before exhausting the free pool.
 const free=await f.request('chat',{key,data:{...data,actionId:crypto.randomUUID()}});
 assert.equal(free.status,200);
 assert.equal(f.db.prepare('select count(*) n from trial_paid_ink_calls').get().n,0);
 f.db.prepare('update trial_pool_totals set cost=100000000 where id=1').run();
 const actionId=crypto.randomUUID();
 const gen=await f.request('chat',{key,data:{...data,actionId}});
 assert.equal(gen.status,200);const body=await gen.json();assert.ok(body.inkReceipt);
 assert.equal((await state()).purchasedInk,1000);
 const args={key,data:{actionId,inkReceipt:body.inkReceipt}};
 assert.equal((await f.request('settle',args)).status,200);
 assert.equal((await f.request('settle',args)).status,200);
 const s=await state();
 assert.equal(s.purchasedInk,998.75);
 assert.equal(s.remaining,998750);
 assert.equal(s.poolExhausted,false);
 f.setTime('2026-12-19T15:00:00+08:00');
 assert.equal((await state()).purchasedInk,998.75);
});
test('paid provider budget and pending reservation protect sends; rejected or failed requests do not debit paid ink',async()=>{
 const f=await paidFixture(), key=await f.claim(), code='HQY'+'01'.repeat(16);
 await f.seed(code);await f.request('redeem',{key,data:{code}});
 f.db.prepare('update trial_pool_totals set cost=100000000 where id=1').run();
 f.db.prepare('update trial_paid_ink_config set provider_cap=1 where id=1').run();
 const opts={key,data:{...data,actionId:crypto.randomUUID()}};
 assert.equal((await f.request('chat',opts)).status,429);
 assert.equal(f.calls(),0);
 f.db.prepare('update trial_paid_ink_config set provider_cap=50000000 where id=1').run();
 const first=await f.request('chat',opts);assert.equal(first.status,200);
 assert.equal((await f.request('chat',{key,data:{...data,actionId:crypto.randomUUID()}})).status,429);
 const s=await (await f.request('status',{key})).json();assert.equal(s.purchasedInk,1000);
});

test('a new browser can redeem paid ink after free admission ended, without creating free ink; recovery moves only the remaining entitlement',async()=>{
 const f=await paidFixture(),code='HQY'+'22'.repeat(16);
 await f.seed(code);
 f.setTime('2027-01-02T15:00:00+08:00');
 assert.equal((await f.request('start',{data:{}})).status,429);
 const first=await f.request('redeem',{data:{code}});assert.equal(first.status,200);
 const getKey=x=>x.headers.get('set-cookie').split(';')[0];
 const a=getKey(first), status=key=>f.request('status',{key}).then(x=>x.json());
 assert.equal((await status(a)).remaining,1000000);
 const turn=crypto.randomUUID();
 const reply=await (await f.request('chat',{key:a,data:{...data,actionId:turn}})).json();
 assert.ok(reply.inkReceipt);
 const key=(await (await f.request('ink-recovery-new',{key:a,data:{}})).json()).recoveryKey;
 assert.ok(key);
 assert.equal((await f.request('ink-recover',{data:{code:key}})).status,409,'cannot move an unsettled wallet');
 assert.equal((await f.request('settle',{key:a,data:{actionId:turn,inkReceipt:reply.inkReceipt}})).status,200);
 const moved=await Promise.all([1,2].map(()=>f.request('ink-recover',{data:{code:key}})));
 assert.deepEqual(moved.map(x=>x.status).sort(),[200,409]);
 assert.equal((await status(a)).remaining,0);
 const b=getKey(moved.find(x=>x.ok));
 assert.equal((await status(b)).remaining,998750);
 assert.equal((await f.request('redeem',{key:b,data:{code}})).status,409,'recovery cannot restore a redeemed code');
});

test('paid entry remains hidden until enabled and uses the existing settings pane',async()=>{
 const {createContext,runInContext}=await import('node:vm');
 const messages=[],requests=[];
 let enabled=false,quota=0,statusReads=0;
 const ctx=createContext({URL,location:{href:origin+'/'},document:{addEventListener(){},getElementById(){return null}},
    localStorage:{getItem(){return null},setItem(){}},AbortController,setTimeout,clearTimeout,
    toast:x=>messages.push(x),fetch:async(url,opts)=>{
      if(url.pathname.endsWith('/status')){statusReads++;return Response.json({available:true,active:true,redemptionOpen:enabled,recoveryAvailable:enabled,purchasedInk:quota,ink:quota})}
      requests.push([url.pathname,JSON.parse(opts.body)]);quota=1000;
      return Response.json({redeemed:true,amount:1000});
    }});
 runInContext(readFileSync(new URL('../js/trial.js',import.meta.url),'utf8'),ctx);
 await runInContext('Promise.all([Trial.refresh(),Trial.refresh()])',ctx);
 assert.match(runInContext('Trial.pane()',ctx),/id="trialPaidRedeem" hidden/);
 await runInContext('Trial.refresh()',ctx);
 assert.equal(statusReads,1,'overlapping and repeated passive renders use the same status');
 enabled=true;await runInContext('Trial.refresh(true)',ctx);
 assert.equal(statusReads,2,'manual refresh bypasses the passive cache');
 const openMarkup=runInContext('Trial.pane()',ctx);
 assert.match(openMarkup,/id="trialPaidRedeem" >/);
 assert.match(openMarkup,/<dialog id="trialPaidRedeemDialog" aria-labelledby="trialPaidRedeemTitle"/);
 assert.match(openMarkup,/1 元 = 1000 笔墨/);
 assert.doesNotMatch(openMarkup,/trialPaidBalance|<details id="trialPaidRedeem"/);
 assert.match(openMarkup,/id="trialPaidRedeemTitle" tabindex="-1" autofocus/);
 assert.match(openMarkup,/#trialPaidRedeemClose:focus-visible\{outline:none;text-decoration:underline/);
 assert.doesNotMatch(openMarkup,/<button[^>]+autofocus[^>]+关闭兑换笔墨/);
 assert.match(openMarkup,/行文直白，叙述偏长/);
 assert.match(openMarkup,/文风凝练灵动/);
 const code='HQY'+'CA'.repeat(16), button={disabled:false};
 let reset=false;ctx.ev={preventDefault(){},currentTarget:{elements:{code:{value:code}},querySelector:s=>s.startsWith('button')?button:null,reset(){reset=true}}};
 await runInContext('Trial.redeemSubmit(ev)',ctx);
 assert.deepEqual(requests,[['/api/trial/redeem',{code}]]);
 assert.equal(reset,true);assert.equal(button.disabled,false);assert.match(messages[0],/1,?000/);
 assert.equal(statusReads,3,'successful redemption immediately reads the updated balance');
});

test('status uses date-range indexes and does not read wallet history after rejected admission',async()=>{
 const f=fixture(),key=await f.claim();
 const id=f.db.prepare('SELECT id FROM trial_passes').get().id;
 const lastMidnight=Date.parse('2026-12-18T00:00:00+08:00');
 const add=f.db.prepare('INSERT INTO trial_calls VALUES(?,?,?,?)');
 for(let i=0;i<1000;i++)add.run('old-'+i,id,10,lastMidnight-1000-i);
 for(let i=0;i<100;i++)add.run('zero-'+i,id,0,lastMidnight+i);
 add.run('today',id,200000,lastMidnight+200);
 f.db.prepare("INSERT INTO trial_surveys VALUES(?,5,'x','',?,?)").run(id,f.now(),lastMidnight);
 f.statements.length=0;
 assert.equal((await (await f.request('status',{key})).json()).remaining,1800000);
 const query=f.statements.find(s=>s.includes('AS daily'));
 const plan=f.db.prepare('EXPLAIN QUERY PLAN '+query).all(id,lastMidnight,2000000,id,id).map(x=>x.detail);
 assert.equal(plan.filter(s=>/trial_calls_billable_by_pass_date.*created_at>/.test(s)).length,2,plan.join('\n'));
 f.db.prepare('UPDATE trial_passes SET expires_at=?').run(f.now());
 f.statements.length=0;
 await f.request('chat',{key,data,out:()=>assert.fail('expired pass reached model')});
 assert.doesNotMatch(f.statements.at(-1),/SUM\(c\.cost\)/);
});

test('the shared cap preserves existing personal quotas and prior spend',async()=>{
 const f=fixture(),key=await f.claim();
 f.db.exec("INSERT INTO trial_passes VALUES ('other-pass',0,1000)");
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('pre-topup','other-pass',49_903_915,0);
 const result=await f.request('status',{key});
 assert.equal(result.status,200);
 assert.equal((await result.json()).remaining,1_000_000);
 assert.equal(f.db.prepare("select cost from trial_calls where id='pre-topup'").get().cost,49_903_915);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('future-spend','other-pass',50_096_085,0);
 assert.equal((await (await f.request('status',{key})).json()).poolExhausted,true);
});

test('cost tariff prices long replies beyond the previous receipt limit with the selected ink ratio',async()=>{
 const f=enableV2(fixture()),key=await f.claim();
 const out=()=>v2reply({prompt_tokens:20_000,prompt_cache_hit_tokens:4_000,completion_tokens:1_000});
 const payload={messages:[{role:'user',content:'甲'.repeat(12_000)}],max_tokens:2000};
 const responses=[];
 for(const inkType of ['songyan','hui']){
   const actionId=crypto.randomUUID();
   const res=await f.request('chat',{key,data:{...payload,inkType,actionId},out});
   assert.equal(res.status,200,await res.clone().text());const body=await res.json();
   assert.ok(body.inkCharge>24);
   assert.equal((await f.request('settle',{key,data:{actionId,inkReceipt:body.inkReceipt}})).status,200);
   responses.push(body.inkCharge);
 }
 assert.equal(responses[0],74.296);assert.equal(responses[1],92.87);
 assert.equal(f.db.prepare('select sum(cost) n from trial_calls').get().n,167166);
});
test('two free requests reserve actual available balance, and failed requests release it',async()=>{
 const f=enableV2(fixture()),key=await f.claim(),id=f.db.prepare('select id from trial_passes').get().id;
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('past',id,995000,f.now());
 const out=()=>v2reply({prompt_tokens:4000,completion_tokens:100});
 const a=crypto.randomUUID(),b=crypto.randomUUID();
 const res=await f.request('chat',{key,data:{...sendNew,actionId:a},out});
 assert.equal(res.status,200);const body=await res.json();assert.equal(body.inkCharge,5);
 assert.equal((await f.request('chat',{key,data:{...sendNew,actionId:b},out})).status,429);
 await f.request('settle',{key,data:{actionId:a,inkReceipt:body.inkReceipt}});
 assert.equal((await (await f.request('status',{key})).json()).remaining,0);
 assert.equal(f.db.prepare("select cost from trial_calls where id='past'").get().cost,995000);
});
test('paid long reply can charge over 24 ink, without changing free pool or prior redeemed balance',async()=>{
 const f=await paidFixture(),key=await f.claim(),code='HQY'+'3A'.repeat(16);
 await f.seed(code);await f.request('redeem',{key,data:{code}});
 f.db.prepare('update trial_pool_totals set cost=100000000 where id=1').run();
 const actionId=crypto.randomUUID();
 const response=await f.request('chat',{key,data:{messages:[{role:'user',content:'甲'.repeat(12_000)}],max_tokens:2000,inkType:'hui',actionId},out:()=>v2reply({prompt_tokens:20_000,prompt_cache_hit_tokens:4_000,completion_tokens:1_000})});
 assert.equal(response.status,200,await response.clone().text());const r=await response.json();assert.equal(r.inkCharge,92.87);
 assert.equal((await (await f.request('status',{key})).json()).purchasedInk,1000);
 for(let i=0;i<2;i++)assert.equal((await f.request('settle',{key,data:{actionId,inkReceipt:r.inkReceipt}})).status,200);
 assert.equal((await (await f.request('status',{key})).json()).purchasedInk,907.13);
 assert.equal(f.db.prepare("select count(*) n from trial_paid_ink_calls").get().n,1);
});
