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
const payload={messages:[{role:'user',content:'测试'}],max_tokens:100};
const replyUsage=u=>Response.json({id:'provider-id',choices:[{message:{content:'好'}}],usage:u});
const enable=f=>{f.db.exec('UPDATE trial_ink_rollout SET enabled=1 WHERE id=1');};
const receipt=f=>f.db.prepare('SELECT * FROM trial_ink_receipts ORDER BY rowid DESC LIMIT 1').get();
const cacheUsage={prompt_tokens:1000,prompt_cache_hit_tokens:900,prompt_cache_miss_tokens:100,completion_tokens:100};
test('official usage records the published peak and off-peak rates even without the relay key',async()=>{
 const f=fixture();enable(f);f.setTime('2026-12-23T10:00:00+08:00');let key=await f.claim();
 let out=await f.request('chat',{key,data:{...payload,inkType:'hui'},out:async()=>replyUsage(cacheUsage)});
 assert.equal(out.status,200);let r=receipt(f);assert.equal(r.hold,1036);assert.equal(r.settled,1);
 assert.equal(JSON.parse(r.attempts)[0].costBasis,'official_usage');
 f.setTime('2026-12-23T13:00:00+08:00');key=await f.claim();
 out=await f.request('chat',{key,data:{...payload,inkType:'hui'},out:async()=>replyUsage(cacheUsage)});
 r=receipt(f);assert.equal(r.hold,518);assert.equal(r.settled,1);
});
test('official cache info may be absent; measured usage uses uncached allowance, not maximum request reservation',async()=>{
 const f=fixture();enable(f);f.setTime('2026-12-23T10:01:00+08:00');const key=await f.claim();
 const out=await f.request('chat',{key,data:payload,out:async()=>replyUsage({prompt_tokens:1000,completion_tokens:100})});
 assert.equal(out.status,200);const r=receipt(f);assert.equal(r.hold,2800);
 assert.equal(JSON.parse(r.attempts)[0].costBasis,'usage_estimate');
});
test('two relay timeouts followed by official success are estimated at modest amounts; one selected player debit',async()=>{
 const f=fixture();enable(f);f.env.DDTOKENS_API_KEY='fake';f.setTime('2026-12-23T10:03:00+08:00');const key=await f.claim();
 let sent=0;const upstream=async(url,opt)=>{sent++;if(url.includes('deepseek'))return replyUsage(cacheUsage);
   return new Promise((_,rej)=>opt.signal.addEventListener('abort',()=>rej(new Error('abort')),{once:true}));};
 const out=await f.request('chat',{key,data:{...payload,inkType:'songyan'},out:upstream,routing:{relayMs:18,reserve45Ms:7,officialMs:50}});
 assert.equal(out.status,200);assert.equal(sent,3);
 const r=receipt(f),a=JSON.parse(r.attempts);
 assert.equal(a.length,3);assert.equal(a[0].costBasis,'usage_missing_estimate');assert.equal(a[1].costBasis,'usage_missing_estimate');
 assert.equal(a[0].hold,3000);assert.equal(a[1].hold,3000);assert.equal(a[2].hold,1036);assert.equal(r.hold,7036);
 assert.equal(r.settled,1);assert.equal(r.quote,1917);assert.equal(f.db.prepare('select sum(cost) cost from trial_calls').get().cost,1917);
});
test('three failed attempts never charge player; explicit official no-admission costs zero',async()=>{
 const f=fixture();enable(f);f.env.DDTOKENS_API_KEY='fake';f.setTime('2026-12-23T10:04:00+08:00');const key=await f.claim();
 const out=await f.request('chat',{key,data:{...payload,inkType:'songyan'},out:async(url)=>url.includes('deepseek')?Response.json({error:{code:'rate_limit'}},{status:429}):Response.json({error:{code:'model_not_found'}},{status:404})});
 assert.equal(out.status,502);const r=receipt(f);assert.equal(r.hold,0);assert.equal(r.quote,0);assert.equal(r.settled,0);
 assert.equal(f.db.prepare('select sum(cost) cost from trial_calls').get().cost,0);
});
test('successful Haiku usage (including native cache creation and reads) is estimated separately',async()=>{
 const f=fixture();enable(f);f.env.DDTOKENS_API_KEY='fake';f.setTime('2026-12-23T10:05:00+08:00');const key=await f.claim();
 const u={billing_usage:{claude_usage:{input_tokens:100,cache_creation_input_tokens:50,cache_read_input_tokens:900,output_tokens:100}}};
 const out=await f.request('chat',{key,data:{...payload,inkType:'songyan'},out:async()=>replyUsage(u)});
 assert.equal(out.status,200);const r=receipt(f),a=JSON.parse(r.attempts)[0];assert.equal(r.hold,1136);assert.equal(a.quotedAtKnownRate,false);assert.equal(a.costBasis,'usage_estimate');
 assert.equal(r.quote,2102);
});
test('interrupted reservation is reduced once after ten minutes; live pending work remains reserved',async()=>{
 const f=fixture();enable(f);f.setTime('2026-12-23T14:00:00+08:00');const key=await f.claim();
 const id=f.db.prepare('select id from trial_passes').get().id;
 for(const [n,age] of [['old',700000],['new',2000]]){
  f.db.prepare('insert into trial_calls values(?,?,?,?)').run(n,id,0,f.now()-age);
  f.db.prepare('insert into trial_ink_receipts(call_id,pass_id,action_id,created_at,quote,hold) values(?,?,?,?,?,?)').run(n,id,n,f.now()-age,0,300000);
 }
 assert.equal((await f.request('status',{key})).status,200);
 let rows=f.db.prepare('select call_id,hold,attempts from trial_ink_receipts order by call_id').all();
 assert.equal(rows[0].hold,300000);assert.equal(rows[1].hold,15000);assert.equal(JSON.parse(rows[1].attempts)[0].outcome,'interrupted');
 f.setTime('2026-12-23T14:02:00+08:00');await f.request('status',{key});
 assert.equal(f.db.prepare("select hold from trial_ink_receipts where call_id='old'").get().hold,15000);
});
test('invoice can correct underestimated cost as well as credit excess',async()=>{
 const f=fixture();enable(f);f.setTime('2026-12-23T15:00:00+08:00');const key=await f.claim();
 f.db.prepare('insert into trial_passes values(?,?,?)').run('prior',0,1);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('prior-call','prior',99_900_000,0);
 const day=Date.parse('2026-12-22T00:00:00+08:00');
 assert.equal((await (await f.request('status',{key})).json()).poolExhausted,false);
 f.db.prepare('insert into trial_pool_invoice_reconciliation values(?,?,?,?,?,?,?)').run('DDTokens',day,f.now(),100000,300000,0,'test scoped invoice');
 assert.equal((await (await f.request('status',{key})).json()).poolExhausted,true);
});

test('historical repricing is idempotent and preserves reconciled day and player debits',async()=>{
 const f=fixture();enable(f);f.setTime('2026-12-23T15:01:00+08:00');const key=await f.claim();
 const id=f.db.prepare('select id from trial_passes').get().id;
 const day=Date.parse('2026-12-22T00:00:00+08:00'),prior=day-86400000;
 for(const [n,dt] of [['a',prior+1000],['b',day+1000]]){
  f.db.prepare('insert into trial_calls values(?,?,?,?)').run(n,id,1000,dt);
  const attempts=JSON.stringify([{model:'claude-haiku-5-5',outcome:'timeout',hold:100000,input:null,output:null},{model:'deepseek-flash',outcome:'generated',hold:1200,input:400,output:50}]);
  f.db.prepare('insert into trial_ink_receipts(call_id,pass_id,action_id,created_at,quote,hold,settled,attempts) values(?,?,?,?,?,?,?,?)').run(n,id,n,dt,1000,101200,1,attempts);
 }
 f.db.prepare('insert into trial_pool_invoice_reconciliation values(?,?,?,?,?,?,?)').run('DDTokens',day,f.now(),100000,5000,95000,'test');
 const sql=readFileSync(new URL('./trial-provider-reprice.sql',import.meta.url),'utf8').replace("unixepoch('now','-10 minutes')*1000",String(f.now()-600000));
 f.db.exec(sql);
 assert.equal(f.db.prepare("select hold from trial_ink_receipts where call_id='a'").get().hold,4200);
 assert.equal(f.db.prepare("select hold from trial_ink_receipts where call_id='b'").get().hold,101200);
 assert.equal(f.db.prepare('select sum(cost) total from trial_calls').get().total,2000);
 f.db.exec(sql);assert.equal(f.db.prepare("select hold from trial_ink_receipts where call_id='a'").get().hold,4200);
});

test('a usable response without usage is charged only the successful attempt estimate',async()=>{
 const f=fixture();enable(f);const key=await f.claim();
 const res=await f.request('chat',{key,data:{...payload,inkType:'hui'},out:async()=>Response.json({choices:[{message:{content:'好'}}]})});
 assert.equal(res.status,200);const r=receipt(f);
 assert.equal(r.hold,4200);assert.equal(r.quote,9713);
 assert.equal(r.settled,1);
});
