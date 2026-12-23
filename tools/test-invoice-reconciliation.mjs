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
test('invoice removes only confirmed excess from public pool, preserves raw receipt and personal balance, is idempotent',async()=>{
 const f=fixture();f.setTime('2026-12-23T12:24:00+08:00');
 f.env.DDTOKENS_API_KEY='fake-relay-key';
 f.db.exec('UPDATE trial_ink_rollout SET enabled=1 WHERE id=1');
 const key=await f.claim();
 const day=Date.parse('2026-12-22T00:00:00+08:00'),observed=f.now();
 f.db.prepare('insert into trial_passes values(?,?,?)').run('other-pass',0,1);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('prior','other-pass',85_000_000,0);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('relay','other-pass',0,day+1000);
 f.db.prepare('insert into trial_ink_receipts(call_id, pass_id, action_id, created_at, quote, hold,settled,attempts) values(?,?,?,?,?,?,?,?)').run('relay','other-pass','relay-action',day+1000,0,15_584_006,0,'[{"model":"claude-haiku-5-5","hold":15584006,"outcome":"timeout"}]');
 const beforeReceipt=f.db.prepare('select * from trial_ink_receipts').get();
 let before=await (await f.request('status',{key})).json();
 assert.equal(before.poolExhausted,true);assert.equal(before.ink,0);
 const add=f.db.prepare('INSERT OR IGNORE INTO trial_pool_invoice_reconciliation VALUES(?,?,?,?,?,?,?)');
 assert.equal(add.run('DDTokens',day,observed,15_584_006,621_342,14_962_664,'confirmed upper bound').changes,1);
 assert.equal(add.run('DDTokens',day,observed,15_584_006,621_342,14_962_664,'duplicate').changes,0);
 assert.deepEqual(f.db.prepare('select * from trial_ink_receipts').get(),beforeReceipt);
 const after=await (await f.request('status',{key})).json();
 assert.equal(after.poolExhausted,false);assert.equal(after.ink,1000);
 assert.equal((await f.request('chat',{key,data:{messages:[{role:'user',content:'测试'}],max_tokens:40}})).status,200);
 f.db.prepare('insert into trial_calls values(?,?,?,?)').run('new','other-pass',15_000_000,day+1000);
 assert.equal((await (await f.request('status',{key})).json()).poolExhausted,true);
 assert.throws(()=>f.db.prepare('INSERT INTO trial_pool_invoice_reconciliation VALUES(?,?,?,?,?,?,?)').run('other',day,observed,100,90,100,'invalid'));
});
