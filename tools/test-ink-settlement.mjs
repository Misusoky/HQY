import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
const path=new URL('../functions/api/trial/[[path]].js',import.meta.url);
const handler=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path)).toString('base64'));
const schema=fs.readFileSync(new URL('../docs/dev-ink-schema.sql',import.meta.url),'utf8');
const ORIGIN='https://dev.hongqiangyin-preview.pages.dev';
const body={inkType:'songyan',messages:[{role:'user',content:'hello'}]};
function reply(input,output,cache=0){return Response.json({choices:[{message:{content:'{"ok":true}'}}],usage:{prompt_tokens:input,completion_tokens:output,prompt_cache_hit_tokens:cache}})}
async function fixture(){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const env={TRIAL_DB:{prepare:q=>({bind:(...x)=>({first:async()=>db.prepare(q).get(...x),run:async()=>db.prepare(q).run(...x)})})},DEEPSEEK_API_KEY:'test-deepseek',DDTOKENS_API_KEY:'test-haiku'};
 let cookie,behavior,calls=[],aborted=false,now=Date.parse('2026-12-20T15:59:00Z');
 const req=(route,body)=>handler.handleTrial({env,request:new Request(ORIGIN+'/api/trial/'+route,body?{method:'POST',body:JSON.stringify(body),headers:{origin:ORIGIN,'content-type':'application/json',...(cookie?{cookie}:{})}}:{headers:{cookie:cookie||''}})},async(_url,opts)=>{
    const b=JSON.parse(opts.body); calls.push(b.model);
    return behavior?behavior(b,opts.signal):reply(14386,328);
 },()=>now,{haikuMs:25,deepSeekMs:50});
 const status=async()=>await (await req('status')).json();
 const get=async act=>await (await req('chat',{...body,actionId:act})).json();
 const settle=async(act,r)=>await (await req('settle',{actionId:act,inkReceipt:r.inkReceipt})).json();
 cookie=(await req('start',{})).headers.get('set-cookie').split(';')[0];
 return {db,req,status,get,settle,calls,behavior(f){behavior=f},markAborted(){aborted=true},get aborted(){return aborted},advance(ms){now+=ms}};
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
 assert.ok(provider.charge>16_000,'unknown Haiku upstream cost remains budgeted');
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
 assert.equal(r.inkCharge,24);assert.equal((await f.settle(act,r)).inkCharge,24);
});
test('never settle a receipt owned by another action or debit the wrong Beijing day',async()=>{
 const f=await fixture(),act=crypto.randomUUID(),r=await f.get(act);
 assert.equal((await f.req('settle',{actionId:crypto.randomUUID(),inkReceipt:r.inkReceipt})).status,409);
 f.advance(2*60_000);
 assert.equal((await f.settle(act,r)).inkCharge,8.177);assert.equal((await f.status()).remaining,1000000);
});
