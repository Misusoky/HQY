import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import vm from 'node:vm';
const {handleTrial}=await import('../functions/api/trial/[[path]].js');
const origin='https://dev.hongqiangyin-preview.pages.dev';
const data={messages:[{role:'user',content:'说话'}],model:'ignored',temperature:.9,max_tokens:99999,tools:[{}]};
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(fs.readFileSync(new URL('../docs/dev-ink-schema.sql',import.meta.url),'utf8'));
 const env={DEEPSEEK_API_KEY:'hui-secret',DDTOKENS_API_KEY:'song-secret',TRIAL_DB:{prepare(s){
   return {bind(...a){return {first:async()=>db.prepare(s).get(...a),run:async()=>db.prepare(s).run(...a)}}};
 }}};
 const calls=[];let now=Date.parse('2026-12-20T15:50:00Z');
 const send=(action,{base=origin,cookie,body,from=origin,behavior}={})=>handleTrial({
   env,request:new Request(base+'/api/trial/'+action,body===undefined?{headers:cookie?{cookie}:{}}:
     {method:'POST',headers:{origin:from,'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)})
 },async(url,opts)=>{
   const b=JSON.parse(opts.body);
   calls.push({url,b,key:opts.headers.Authorization,redirect:opts.redirect});
   return behavior?behavior(b):Response.json({id:'synthetic123',choices:[{message:{content:'好'}}],usage:{prompt_tokens:300,prompt_cache_hit_tokens:100,completion_tokens:40,output_tokens:0,billing_usage:{claude_usage:{input_tokens:200,output_tokens:40,cache_read_input_tokens:100,cache_creation_input_tokens:0}}}});
 },()=>now);
 const claim=async()=>{const r=await send('start',{body:{}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]};
 return {db,env,calls,send,claim,advance:ms=>{now+=ms}};
}
test('only exact dev host; cross-origin and unadmitted calls never reach providers',async()=>{
 const f=fixture();
 assert.equal((await f.send('status',{base:'https://hongqiangyin-preview.pages.dev'})).status,503);
 assert.equal((await f.send('start',{from:'https://outside.invalid',body:{}})).status,403);
 assert.equal((await f.send('chat',{body:data})).status,429);
 assert.equal(f.calls.length,0);
});
test('status advertises only configured ink; unknown flavor and wrong Haiku ending denied',async()=>{
 const f=fixture(),cookie=await f.claim();
 assert.deepEqual((await (await f.send('status',{cookie})).json()).enabledInkTypes,['hui','songyan']);
 delete f.env.DDTOKENS_API_KEY;
 assert.deepEqual((await (await f.send('status',{cookie})).json()).enabledInkTypes,['hui']);
 assert.equal((await f.send('chat',{cookie,body:{...data,inkType:'songyan'}})).status,200);
 assert.equal(f.calls.pop().b.model,'deepseek-flash');
 f.env.DDTOKENS_API_KEY='song-secret';
 for(const body of [{...data,inkType:'https://other.invalid'},{...data,inkType:'songyan',messages:[{role:'assistant',content:'x'}]}])
   assert.equal((await f.send('chat',{cookie,body})).status,400);
 assert.equal(f.calls.length,0);
});
test('default and Songyan select only fixed upstream; Haiku strips random settings; settled usage uses actual output',async()=>{
 const f=fixture(),cookie=await f.claim();
 assert.equal((await f.send('start',{cookie,body:{}})).headers.get('set-cookie'),null);
 for(const inkType of [undefined,'songyan']){
  const r=await f.send('chat',{cookie,body:{...data,inkType}});
  assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/secret/);
 }
 assert.deepEqual(f.calls.map(c=>[c.url,c.b.model,c.key,c.redirect]),[
 ['https://api.deepseek.com/v1/chat/completions','deepseek-flash','Bearer hui-secret','manual'],
 ['https://ddtnew.com/v1/chat/completions','claude-haiku-5-5','Bearer song-secret','manual']]);
 const req=f.calls[1].b;assert.equal(req.temperature,undefined);assert.equal(req.tools,undefined);assert.equal(req.max_tokens,2300);
 const row=f.db.prepare("SELECT * FROM dev_ink_calls WHERE ink_type='songyan'").get();
 assert.equal(row.input_tokens,200);assert.equal(row.output_tokens,40);assert.equal(row.cache_read,100);assert.equal(row.outcome,'ready:1000');
 const state=await (await f.send('status',{cookie})).json();
 assert.equal(state.remaining,997750);assert.equal(state.ink,997);assert.equal(state.inkLimit,null);
});
test('fallback covers transport and relay errors with at most three provider attempts',async()=>{
 const f=fixture(),cookie=await f.claim(),body={...data,inkType:'songyan'};
 const reply=m=>m.model.endsWith('5-5')?Response.json({error:{code:'no_available_channel'}},{status:503}):Response.json({choices:[{message:{content:'好'}}]});
 assert.equal((await f.send('chat',{cookie,body,behavior:reply})).status,200);
 assert.deepEqual(f.calls.map(x=>x.b.model),['claude-haiku-5-5','claude-haiku-4-5']);
 for(const behavior of [()=>{throw Error('network')},
 ()=>Response.json({error:{code:'invalid_request_error'}},{status:400}),
 ()=>Response.json({error:{code:'model_not_found'},usage:{completion_tokens:10}},{status:404})]){
  const before=f.calls.length;assert.equal((await f.send('chat',{cookie,body,behavior})).status,502);assert.equal(f.calls.length,before+3);
 }
 assert.equal(f.db.prepare('select count(*) n from dev_ink_calls').get().n,5);
});
test('DeepSeek backs up two explicitly unavailable Haiku routes, with one player debit',async()=>{
 const f=fixture(),cookie=await f.claim();
 const behavior=b=>b.model.startsWith('claude')?Response.json({error:{code:'no_available_channel'}},{status:503}):Response.json({choices:[{message:{content:'好'}}],usage:{prompt_tokens:300,prompt_cache_hit_tokens:100,prompt_cache_miss_tokens:200,completion_tokens:40}});
 const res=await f.send('chat',{cookie,body:{...data,inkType:'songyan',response_format:{type:'json_object'}},behavior});
 assert.equal(res.status,200);assert.equal((await res.json()).model,'deepseek-flash');
 assert.deepEqual(f.calls.map(x=>x.b.model),['claude-haiku-5-5','claude-haiku-4-5','deepseek-flash']);
 assert.equal(f.calls[2].b.response_format.type,'json_object');
 assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM dev_ink_calls WHERE outcome='billed'").get().n,1);
});
test('keeps seats but no request-count cap; old selectors use the same balance and reset at Beijing midnight',async()=>{
 const f=fixture();
 const issued=await Promise.all(Array.from({length:8},()=>f.send('start',{body:{}})));
 const seats=issued.filter(x=>x.ok).map(x=>x.headers.get('set-cookie').split(';')[0]);
 assert.equal(seats.length,4);
 const start=await (await f.send('status',{cookie:seats[0]})).json();
 assert.equal(start.ink,1000);assert.equal(start.devMetered,true);
 for(let i=0;i<25;i++)assert.equal((await f.send('chat',{cookie:seats[0],body:{...data,inkType:i%2?'hui':'songyan'}})).status,200);
 const after=await (await f.send('status',{cookie:seats[0]})).json();assert.ok(after.ink<1000);assert.equal(f.calls.length,25);
 assert.equal((await (await f.send('status',{cookie:seats[1]})).json()).ink,1000);
 f.advance(11*60_000);
 assert.equal((await (await f.send('status',{cookie:seats[0]})).json()).ink,1000);
});
test('内测累计成本与个人余额分账，同一行动并发只准生成和纠错各一次',async()=>{
 const f=fixture(),cookie=await f.claim();
 const pass=f.db.prepare('select id from dev_ink_passes').get().id;
 const tx=Date.parse('2026-12-20T15:50:00Z');
 const seed=f.db.prepare("insert into dev_ink_calls(id,pass_id,ink_type,created_at,charge,outcome) values(?,?,?,?,?,'ready:1000')");
 seed.run('expensive',pass,'hui',tx,5966000);
 seed.run('shared',pass,'hui',tx-86400000,5100000);
 const body={inkType:'songyan',messages:[{role:'user',content:'several words'}],max_tokens:1000,actionId:crypto.randomUUID()};
 const runs=await Promise.all([1,2,3].map(()=>f.send('chat',{cookie,body,behavior:()=>new Response(null,{status:502})})));
 assert.deepEqual(runs.map(r=>r.status).sort(),[429,502,502]);
 assert.equal((await runs.find(r=>r.status===429).json()).code,'ink_attempt_limit');
 assert.equal(f.calls.length,6);
 const failed=f.db.prepare("SELECT outcome,charge FROM dev_ink_calls WHERE id LIKE 'try:%'").all();
 assert.equal(failed.length,2);
 for(const row of failed){
   assert.notEqual(row.outcome,'held');
   assert.notEqual(row.outcome,'billed');
   assert.equal(row.charge,3000+3000+4200);
 }
 const status=await (await f.send('status',{cookie})).json();
 assert.equal(status.remaining,1_000_000);
 assert.equal(status.poolExhausted,false);
 const accepted=await f.send('chat',{cookie,body:{...body,actionId:undefined}});
 assert.equal(accepted.status,200);
 assert.equal(f.calls.length,7);
 assert.equal((await (await f.send('status',{cookie})).json()).remaining,999_000);
});

test('内测最后一份个人余额只能结算一次，重复签收幂等，耗尽后不再请求',async()=>{
 const f=fixture(),cookie=await f.claim();
 const pass=f.db.prepare('select id from dev_ink_passes').get().id;
 f.db.prepare("insert into dev_ink_calls(id,pass_id,ink_type,created_at,charge,outcome) values('spent',?,'hui',?,999000,'billed')")
   .run(pass,Date.parse('2026-12-20T15:50:00Z'));
 const bills=await Promise.all([1,2].map(async()=>{
   const actionId=crypto.randomUUID();
   const result=await f.send('chat',{cookie,body:{...data,actionId,inkType:'songyan'}});
   assert.equal(result.status,200);
   const {inkReceipt,inkCharge}=await result.json();
   assert.equal(inkCharge,1);
   return {actionId,inkReceipt};
 }));
 const pay=body=>f.send('settle',{cookie,body});
 const outcomes=await Promise.all(bills.map(pay));
 assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,429]);
 assert.equal((await pay(bills[outcomes.findIndex(r=>r.ok)])).status,200);
 assert.equal(f.db.prepare("SELECT SUM(charge) n FROM dev_ink_calls WHERE outcome='billed'").get().n,1_000_000);
 assert.equal((await f.send('chat',{cookie,body:data})).status,429);
 assert.equal(f.calls.length,2);
});
test('frontend: single saved choice; dedicated profile overrides defaults; explicit own API stays untouched',async()=>{
 let redemptionPreview=false;const redeemDialog={open:false,showModal(){this.open=true},querySelector(){return null}};
 const values=new Map(),els=[],info={open:false,showModal(){this.open=true}}, button={setAttribute(k,v){this[k]=v},focus(){this.focused=true}};const ctx=vm.createContext({button,
  location:{hostname:'dev.hongqiangyin-preview.pages.dev',href:origin+'/'},
  document:{addEventListener(){},getElementById(id){return id==='devInkInfo'?info:id==='devInkRedeemDialog'?redeemDialog:null},querySelectorAll:()=>els},
  localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
  configuredApi:(s,lane)=>({profileId:s[lane]||''}), URL,AbortController,setTimeout,clearTimeout,navigator:{},fetch:async()=>Response.json({available:true,active:true,eligible:false,enabledInkTypes:['hui','songyan'],ink:973,inkLimit:1000,...(redemptionPreview?{redeemEnabled:true,remaining:1994825,ink:1994,redeemedInk:1000}:{} )}),
 });
 vm.runInContext(fs.readFileSync(new URL('../js/trial.js',import.meta.url),'utf8'),ctx);
 await vm.runInContext('Trial.refresh()',ctx);
 assert.equal(vm.runInContext("Trial.routeType({},'story')",ctx),'hui');
 assert.equal(vm.runInContext("Trial.routeModel({},'story')",ctx),'deepseek-flash');
 assert.equal(vm.runInContext("Trial.routeType({other:'@ink-hui'},'other')",ctx),'hui');
 assert.match(vm.runInContext('Trial.pane()',ctx),/id="devInkUse"[^>]*>优先使用笔墨/);
 values.set('hqy_dev_ink_on','1');
 assert.equal(vm.runInContext("Trial.usesInk({},'story')",ctx),true);
 assert.equal(vm.runInContext("Trial.usesInk({story:'personal-profile'},'story')",ctx),false);
 assert.equal(vm.runInContext("Trial.usesInk({other:'@ink-songyan'},'other')",ctx),true);
 assert.match(vm.runInContext('Trial.pane()',ctx),/指定过的就按分工走/);
 assert.match(vm.runInContext('Trial.pane()',ctx),/剩余笔墨：973 \/ 1000/);
 const markup=vm.runInContext("Trial.pane('<section aria-label=模型分工></section>')",ctx);
 assert.match(markup,/模型分工|先去「API设置」/);
 assert.doesNotMatch(markup,/devInkUse|关闭优先使用/);
 assert.match(markup,/刷新笔墨/);
 assert.doesNotMatch(markup,/data-dev-ink/);
 assert.match(markup,/徽墨[\s\S]*松烟墨[\s\S]*模型分工/);
 assert.equal(vm.runInContext("Trial.routeType({other:'@ink-songyan'},'other')",ctx),'songyan');
 assert.match(markup,/aria-expanded="false" aria-controls="devInkInfo"/);
 assert.match(markup,/<dialog id="devInkInfo" aria-labelledby=/);
 assert.match(markup,/aria-haspopup="dialog"/);
 assert.match(markup,/id="devInkInfoTitle" tabindex="-1" autofocus/);
 assert.match(markup,/#devInkClose:focus-visible\{outline:none;text-decoration:underline/);
 assert.doesNotMatch(markup,/class="btn btn-ghost" aria-label="笔墨说明"/);
 assert.match(markup,/不是每天再加 1000/);
 vm.runInContext('Trial.showInfo(button)',ctx);assert.equal(info.open,true);assert.equal(button['aria-expanded'],'true');
 info.open=false;vm.runInContext('Trial.infoClosed()',ctx);assert.equal(button.focused,true);assert.equal(button['aria-expanded'],'false');
 redemptionPreview=true;await vm.runInContext('Trial.refresh()',ctx);
 const redeemMarkup=vm.runInContext('Trial.pane()',ctx);
 assert.match(redeemMarkup,/剩余笔墨：1994.825<\/div>/);
 assert.match(redeemMarkup,/class="btn btn-line"[^>]*>刷新笔墨[\s\S]*class="btn btn-line"[^>]*>兑换笔墨/);
 assert.match(redeemMarkup,/<dialog id="devInkRedeemDialog" aria-labelledby="devInkRedeemTitle"/);
 assert.doesNotMatch(redeemMarkup,/兑换笔墨剩余|<details/);
 assert.match(redeemMarkup,/id="devInkRedeemTitle" tabindex="-1" autofocus/);
 assert.match(redeemMarkup,/#devInkRedeemClose:focus-visible\{outline:none;text-decoration:underline/);
 assert.doesNotMatch(redeemMarkup,/<button[^>]+autofocus[^>]+关闭兑换笔墨/);
 vm.runInContext('Trial.showRedeem(button)',ctx);
 assert.equal(redeemDialog.open,true);assert.equal(button['aria-expanded'],'true');
 redeemDialog.open=false;vm.runInContext('Trial.redeemClosed()',ctx);
 assert.equal(button['aria-expanded'],'false');assert.equal(button.focused,true);
});
