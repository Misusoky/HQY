import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {handleTrial} from '../functions/api/trial/[[path]].js';
const ORIGIN='https://dev.hongqiangyin-preview.pages.dev';
const START=Date.parse('2027-01-01T00:00:00+08:00'),DAY=86400000;
const SCHEMA=fs.readFileSync(new URL('../docs/dev-ink-schema.sql',import.meta.url),'utf8');
const action=(inkType='hui')=>({actionId:crypto.randomUUID(),inkType,max_tokens:64,messages:[{role:'user',content:'你好'}]});
function fixture({fund='1000000',at=START-60000}={}){
  const db=new DatabaseSync(':memory:');db.exec(SCHEMA);
  const env={TRIAL_DB:{prepare:q=>({bind:(...x)=>({first:async()=>db.prepare(q).get(...x),run:async()=>db.prepare(q).run(...x),
    apply:()=>({results:db.prepare(q).all(...x)})})}),
    batch:async q=>{db.exec('BEGIN');try{const out=q.map(x=>x.apply());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}},
    DEEPSEEK_API_KEY:'fixture-only',DDTOKENS_API_KEY:'fixture-only'};
  if(fund!==null)env.HQY_DAILY_REWARD_BUDGET_MICROS=fund;
  let now=at,behavior;const calls=[];
  const send=(route,cookie,data,origin=ORIGIN)=>handleTrial({env,request:new Request(ORIGIN+'/api/trial/'+route,
    data===undefined?{headers:cookie?{cookie}:{}}:{method:'POST',headers:{origin,'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)})},
    async(_,opts)=>{const payload=JSON.parse(opts.body);calls.push(payload);return behavior?behavior(payload):
      Response.json({choices:[{message:{content:'好'}}],usage:{prompt_tokens:100,completion_tokens:10}})},()=>now,{haikuMs:40,deepSeekMs:60});
  const start=async()=>{const r=await send('start',null,{});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]};
  const status=async c=>await (await send('status',c)).json();
  const paid=(pass,amount=1000000)=>db.prepare("INSERT INTO dev_ink_code_redemptions VALUES(?,?,?,?)").run(crypto.randomUUID(),pass,now,amount);
  const spend=lane=>db.prepare("SELECT COALESCE(SUM(charge),0) n FROM dev_ink_calls WHERE id GLOB ?").get('try:*:'+lane).n;
  const settle=(c,a,r)=>send('settle',c,{actionId:a.actionId,inkReceipt:r.inkReceipt});
  return {db,env,send,start,status,paid,spend,settle,calls,advance:ms=>{now+=ms},behavior:b=>{behavior=b}};
}
test('北京时间跨年：旧1000自动额度到点结束，兑换不丢，领取资格每日重置且不累计',async()=>{
 const f=fixture(),c=await f.start(),pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id;
 f.paid(pass);
 assert.equal((await f.status(c)).remaining,2000000);
 assert.equal((await f.send('daily-claim',c,{})).status,409);
 // A prior-day receipt remains billable against its original day.
 const prior=action(),pr=await (await f.send('chat',c,prior)).json();
 f.advance(60000);
 let s=await f.status(c);assert.equal(s.remaining,1000000);assert.equal(s.dailyReward.claimed,false);
 assert.equal(s.dailyReward.amount,200);assert.equal(s.dailyReward.remaining,0);
 const replies=await Promise.all(Array.from({length:8},()=>f.send('daily-claim',c,{})));
 assert.ok(replies.every(x=>x.ok));
 const claims=await Promise.all(replies.map(x=>x.json()));assert.equal(claims.reduce((n,x)=>n+x.amount,0),200);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM dev_ink_daily_claims').get().n,1);
 s=await f.status(c);assert.equal(s.remaining,1200000);assert.equal(s.dailyReward.claimed,true);
 const a=action();const response=await f.send('chat',c,a);assert.equal(response.status,200,await (response.ok?Promise.resolve(''):response.text()));
 const r=await response.json(),settles=await Promise.all([f.settle(c,a,r),f.settle(c,a,r)]);
 assert.ok(settles.every(x=>x.ok));assert.equal((await f.status(c)).remaining,1200000-r.inkCharge*1000);
 assert.equal((await f.status(c)).redeemedInk,1000);
 assert.equal((await f.settle(c,prior,pr)).status,200); // prior day not deducted from new grant
 assert.equal((await f.status(c)).remaining,1200000-r.inkCharge*1000);
 f.advance(DAY);s=await f.status(c);assert.equal(s.remaining,1000000);assert.equal(s.dailyReward.claimed,false);
 assert.equal((await (await f.send('daily-claim',c,{})).json()).amount,200);
 assert.equal((await f.status(c)).remaining,1200000);
});
test('无明确资金额不发、不调用免费模型；兑换仍独立使用，付费流水只扣一次',async()=>{
 for(const fund of [null,'0','bad']){
  const f=fixture({fund,at:START}),c=await f.start();
  assert.equal((await f.send('daily-claim',c,{amount:999999})).status,429);
  assert.equal((await f.send('chat',c,action())).status,429);assert.equal(f.calls.length,0);
  const pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id;f.paid(pass);
  const a=action(),response=await f.send('chat',c,a);assert.equal(response.status,200);
  const r=await response.json();assert.equal((await f.settle(c,a,r)).status,200);
  assert.equal((await f.settle(c,a,r)).status,200);
  assert.equal((await f.status(c)).redeemedInk,1000-r.inkCharge);
  assert.equal(f.spend('r'),0);assert.ok(f.spend('p')>0);
 }
});
test('匿名与异域请求、伪造领取量、跨身份回执不能改变余额',async()=>{
 const f=fixture({at:START}),a=await f.start(),b=await f.start();
 assert.equal((await f.send('daily-claim',null,{})).status,429);
 assert.equal((await f.send('daily-claim',a,{},'https://outside.example')).status,403);
 assert.equal((await (await f.send('daily-claim',a,{amount:50000,day:0,activity:'fake',pass:b})).json()).amount,200);
 assert.equal((await f.status(b)).remaining,0);
 const ar=action(),r=await (await f.send('chat',a,ar)).json();
 assert.equal((await f.settle(b,ar,r)).status,409);assert.equal((await f.status(b)).remaining,0);
 assert.equal((await f.settle(a,ar,r)).status,200);
});
test('免费资金全局并发上限，超时和未知成本不释放预留；失败不扣玩家笔墨',async()=>{
 // each 64-token short request reserves around 17k micros; exactly one can enter
 const f=fixture({fund:'20000',at:START}),a=await f.start(),b=await f.start();
 await f.send('daily-claim',a,{});await f.send('daily-claim',b,{});
 f.behavior(()=>new Promise(r=>setTimeout(()=>r(new Response(null,{status:502})),10)));
 const runs=await Promise.all([f.send('chat',a,action()),f.send('chat',b,action())]);
 assert.deepEqual(runs.map(r=>r.status).sort(),[429,502]);assert.equal(f.calls.length,1);
 assert.ok(f.spend('r')<=20000&&f.spend('r')>=16000);
 assert.ok((await f.status(a)).poolExhausted);assert.equal((await f.status(a)).dailyReward.remaining,200);
 assert.ok((await f.status(b)).poolExhausted);assert.equal((await f.status(b)).dailyReward.remaining,200);
 f.advance(12*60000);assert.equal((await f.send('chat',a,action())).status,429);assert.equal(f.calls.length,1);
});
test('备用线路要重新预留，超出资金不发，不能因退款重获资金',async()=>{
 const f=fixture({fund:'20000',at:START}),c=await f.start();
 await f.send('daily-claim',c,{});
 f.behavior(()=>new Response(null,{status:502}));
 const r=await f.send('chat',c,action('songyan'));
 assert.equal(r.status,429);assert.equal(f.calls.length,1);assert.ok(f.spend('r')<=20000&&f.spend('r')>=16000);
 assert.equal((await f.status(c)).dailyReward.remaining,200);
});
test('免费资金用尽后转独立兑换余额，不能把支付调用算成免费抵扣',async()=>{
 const f=fixture({fund:'20000',at:START}),c=await f.start();const pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id;
 f.paid(pass);await f.send('daily-claim',c,{});
 f.behavior(()=>new Response(null,{status:502}));
 await f.send('chat',c,action());const exhausted=f.spend('r');
 let s=await f.status(c);assert.equal(s.dailyReward.funded,false);assert.equal(s.remaining,1000000);assert.equal(s.dailyReward.remaining,200);
 f.behavior(null);const a=action(),r=await (await f.send('chat',c,a)).json();assert.ok(r.inkReceipt);
 assert.equal((await f.settle(c,a,r)).status,200);s=await f.status(c);
 assert.equal(s.redeemedInk,1000-r.inkCharge);assert.equal(s.dailyReward.remaining,200);
 assert.equal(f.spend('r'),exhausted);assert.ok(f.spend('p')>0);
 f.env.HQY_PAID_INK_PROVIDER_BUDGET_MICROS='0';assert.equal((await f.send('chat',c,action())).status,429);
});
test('已冻结的免费预算跨天不会自动恢复；管理员重新注资才开启领取',async()=>{
 const f=fixture({fund:'20000',at:START}),c=await f.start();
 await f.send('daily-claim',c,{});f.behavior(()=>new Response(null,{status:502}));await f.send('chat',c,action());
 f.advance(DAY);assert.equal((await f.status(c)).dailyReward.claimed,false);
 assert.equal((await f.send('daily-claim',c,{})).status,429);
 f.env.HQY_DAILY_REWARD_BUDGET_MICROS='100000';assert.equal((await (await f.send('daily-claim',c,{})).json()).amount,200);
});
test('免费+兑换混合扣账，跨旬结算和重复回执均不双扣',async()=>{
 const f=fixture({at:START}),c=await f.start(),pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id;
 f.paid(pass);await f.send('daily-claim',c,{});
 // 199 ink already spent. Next result requires more than the final one free ink.
 f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge) VALUES(?,?,'hui',?,'billed',?)").run('fixture-free',pass,START,199000);
 const a=action(),r=await (await f.send('chat',c,a)).json();assert.ok(r.inkCharge>1);
 assert.ok((await f.settle(c,a,r)).ok);assert.ok((await f.settle(c,a,r)).ok);
 let s=await f.status(c);assert.equal(s.dailyReward.remaining,0);assert.equal(s.redeemedInk,1001-r.inkCharge);
 f.advance(DAY);s=await f.status(c);assert.equal(s.dailyReward.remaining,0);assert.equal(s.redeemedInk,1001-r.inkCharge);
});

test('同日另一个行动尚未结算，独立动作最多按余额预留，已结算后释放占额',async()=>{
 const f=fixture({at:START}),c=await f.start(),pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id;
 await f.send('daily-claim',c,{});
 f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge) VALUES(?,?,'hui',?,'billed',?)").run('fixture-free',pass,START,170000);
 const a=action(),b=action(),d=action();
 const [r1,r2]=await Promise.all([f.send('chat',c,a),f.send('chat',c,b)]);
 assert.ok(r1.ok&&r2.ok);assert.equal((await f.send('chat',c,d)).status,429);
 const first=await r1.json();assert.ok((await f.settle(c,a,first)).ok);
 assert.ok((await f.send('chat',c,d)).ok);
});
test('续写进程中断后，资金池保留旧占额，不因自动清理再放出钱',async()=>{
 const f=fixture({fund:'20000',at:START}),c=await f.start();
 await f.send('daily-claim',c,{});
 const pass=f.db.prepare('SELECT id FROM dev_ink_passes').get().id;
 f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge) VALUES(?,?,'hui',?,'held',?)").run('try:'+crypto.randomUUID()+':'+crypto.randomUUID()+':r',pass,START,19000);
 f.advance(12*60000);assert.equal((await f.status(c)).dailyReward.funded,false);
 assert.equal(f.spend('r'),19000);assert.equal((await f.send('chat',c,action())).status,429);
});

test('已有触发器和已兑换旧数据迁移不丢账，仍按既有凭证识别',async()=>{
 const f=fixture({fund:'0',at:START}),token=crypto.randomUUID().replaceAll('-','').repeat(2);
 const pass=createHash('sha256').update(token).digest('hex'),c='__Host-hqy_dev_ink='+token;
 // Existing D1 deployment has old tables and trigger. Its paid record must
 // survive the schema update and the first post-Jan transaction.
 f.db.exec(`CREATE TABLE dev_ink_code_redemptions(digest TEXT PRIMARY KEY NOT NULL,pass_id TEXT NOT NULL REFERENCES dev_ink_passes(id),redeemed_at INTEGER NOT NULL,amount INTEGER NOT NULL CHECK(amount=1000000));
 CREATE TABLE dev_ink_code_debits(bill_id TEXT PRIMARY KEY NOT NULL REFERENCES dev_ink_calls(id),pass_id TEXT NOT NULL REFERENCES dev_ink_passes(id),amount INTEGER NOT NULL CHECK(amount>0));
 CREATE TRIGGER dev_ink_code_debit_after_bill AFTER INSERT ON dev_ink_calls WHEN NEW.outcome='billed' BEGIN SELECT 1; END;`);
 f.db.prepare('INSERT INTO dev_ink_passes VALUES(?,?)').run(pass,START+DAY);
 f.db.prepare('INSERT INTO dev_ink_code_redemptions VALUES(?,?,?,?)').run('old-code',pass,START-100000,1000000);
 f.db.prepare("INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge) VALUES('old-bill',?,'hui',?,'billed',1000)").run(pass,START-1000);
 f.db.prepare("INSERT INTO dev_ink_code_debits VALUES('old-bill',?,1000)").run(pass);
 assert.equal((await f.status(c)).redeemedInk,999);
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM dev_ink_code_debits").get().n,1);
 const a=action(),r=await (await f.send('chat',c,a)).json();
 assert.ok((await f.settle(c,a,r)).ok);
 assert.equal((await f.status(c)).redeemedInk,999-r.inkCharge);
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM dev_ink_code_debits").get().n,2);
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='trigger' AND name LIKE 'dev_ink_code_debit_after_bill%'").get().n,1);
});
test('元旦前既有扣费触发器完全保留，元旦后首个请求才事务替换',async()=>{
 const f=fixture();
 f.db.exec("CREATE TRIGGER dev_ink_code_debit_after_bill AFTER INSERT ON dev_ink_calls WHEN NEW.outcome='billed' BEGIN SELECT 12345; END;");
 const c=await f.start();
 assert.equal((await f.status(c)).remaining,1000000);
 const trigger=()=>f.db.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='dev_ink_code_debit_after_bill'").get().sql;
 assert.match(trigger(),/SELECT 12345/);
 f.advance(60000);assert.equal((await f.status(c)).remaining,0);
 assert.doesNotMatch(trigger(),/SELECT 12345/);
 assert.equal((await (await f.send('daily-claim',c,{})).json()).amount,200);
});
test('上游实际计量超过输入/输出预留时，不隐瞒费用、不继续备用，资金线路暂停',async()=>{
 const f=fixture({fund:'1000000',at:START}),c=await f.start();
 await f.send('daily-claim',c,{});
 f.behavior(()=>Response.json({choices:[{message:{content:'好'}}],usage:{prompt_tokens:120000,completion_tokens:10000}}));
 const a=action(),r=await (await f.send('chat',c,a)).json();assert.ok(r.inkReceipt);
 assert.ok(f.spend('r')>20000);assert.equal((await f.status(c)).dailyReward.funded,false);
 assert.equal((await f.settle(c,a,r)).status,200);assert.equal((await f.send('chat',c,action())).status,429);
 assert.equal(f.calls.length,1);
 assert.match(f.db.prepare("SELECT outcome FROM dev_ink_calls WHERE id GLOB 'try:*:r'").get().outcome,/:cost_overrun$/);
});
test('异常计量出现在中转失败时，中止备用及后续模型尝试',async()=>{
 const f=fixture({fund:'1000000',at:START}),c=await f.start();await f.send('daily-claim',c,{});
 f.behavior(()=>Response.json({error:{code:'upstream'},usage:{prompt_tokens:120000,completion_tokens:10000}},{status:503}));
 assert.equal((await f.send('chat',c,action('songyan'))).status,429);
 assert.equal(f.calls.length,1);assert.equal((await f.status(c)).dailyReward.funded,false);
 assert.equal((await f.send('chat',c,action())).status,429);assert.equal(f.calls.length,1);
});
