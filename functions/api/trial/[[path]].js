import {inkQuote} from '../../_lib/ink-tariff.mjs';
import {routeTrial} from '../../_lib/trial-route.mjs';
import {ensureDevInkCodes,demoBalanceSql,redeemDevInk,REWARD_START,REWARD_AMOUNT,LEGACY_DAILY,dailyGrantSql,freeBalanceSql} from '../../_lib/dev-ink-redeem.mjs';
/* Isolated dev ink ledger, never shared with the public trial or provider billing. */
const HOST='dev.hongqiangyin-preview.pages.dev', COOKIE='__Host-hqy_dev_ink';
const SLOTS=4, DAILY=LEGACY_DAILY, DAY=86400_000, TTL=3*DAY, MAX_BODY=140_000;
const BEIJING=8*3_600_000, HEADROOM=8192, RECEIPT_TTL=10*60_000;
const PRICE_CALENDAR_END=Date.parse('2027-01-31T00:00:00+08:00');
const CN_NEW_YEAR=new Set(['2027-01-01','2027-01-02','2027-01-03']);
const dayStart=now=>Math.floor((now+BEIJING)/DAY)*DAY-BEIJING;
const inkOf=n=>Math.max(0,Math.floor(n/1000));
function isOffPeak(now){
  if(now>=PRICE_CALENDAR_END)return false;
  const bj=new Date(now+BEIJING),day=bj.getUTCDay(),hour=bj.getUTCHours();
  return day===0||day===6||CN_NEW_YEAR.has(bj.toISOString().slice(0,10))||!((hour>=9&&hour<12)||(hour>=14&&hour<18));
}
function meteredCost(a){
  const u=a.usage,official=a.model==='deepseek-flash',c=official?null:u?.billing_usage?.claude_usage;
  const total=c?(c.input_tokens??NaN)+(c.cache_creation_input_tokens??0)+(c.cache_read_input_tokens??0):u?.prompt_tokens;
  const miss=official?u?.prompt_cache_miss_tokens:undefined;
  const cached=c?c.cache_read_input_tokens??0:u?.prompt_cache_hit_tokens??u?.prompt_tokens_details?.cached_tokens??
    (Number.isSafeInteger(miss)&&Number.isSafeInteger(total)?total-miss:0);
  const output=c?c.output_tokens:u?.completion_tokens;
  if([total,cached,output].some(v=>!Number.isSafeInteger(v)||v<0)||cached>total)return null;
  if(miss!=null&&(!Number.isSafeInteger(miss)||miss!==total-cached))return null;
  const nano=((total-cached)*2000+cached*40+output*8000)/(official&&isOffPeak(a.startedAt)?2:1);
  return Number.isSafeInteger(nano)?Math.ceil(nano/1000):null;
}
export function devProviderAttemptCost(a,reserve){
  const cost=meteredCost(a);
  if(cost!==null)return cost;
  if(a.outcome==='not_admitted'||a.outcome==='context_limit')return 0;
  const average=a.model==='deepseek-flash'?4200:3000;
  return Math.min(reserve,Math.max(average,Math.ceil(reserve*.03)));
}
const sweepAt=new WeakMap();
async function settleInterrupted(db,now){
  const last=sweepAt.get(db)??0;
  if(now>=last&&now-last<60_000)return;
  sweepAt.set(db,now);
  await db.prepare(`UPDATE dev_ink_calls SET outcome='interrupted',charge=MIN(charge,MAX(10000,CAST((charge+19)/20 AS INTEGER)))
    WHERE id IN(SELECT id FROM dev_ink_calls WHERE outcome='held' AND id NOT GLOB 'try:*:r' AND id NOT GLOB 'try:*:p' AND created_at<? ORDER BY created_at LIMIT 50)`)
    .bind(now-600_000).run();
}
const enc=new TextEncoder();
const json=(x,status=200,headers={})=>Response.json(x,{status,headers:{'cache-control':'no-store',...headers}});
const err=(message,status,code)=>json({message,...(code?{code}:{})},status);
const noInk=()=>err('内测笔墨不足，或尚未领取。原档还在，可继续使用自己的 API。',429,'ink_unavailable');
// Report only the stage, class and status. Provider messages may contain game text or credentials.
const upstreamFailure={
  timeout:'上游生成超时',network_error:'笔墨服务与上游连接中断',invalid_response:'上游返回的格式无法读取',
  filtered:'上游没有放行这段内容',empty:'上游没有返回正文',context_limit:'本场内容超出上游的上下文限制',
  not_admitted:'上游暂时没有可用线路',upstream_error:'上游接口出错',unavailable:'上游线路不可用'
};
function providerFailure(res){
  const last=res.attempts.at(-1),type=last?.outcome||'unavailable';
  const status=last?.status>=400?'（HTTP '+last.status+'）':'';
  return err((upstreamFailure[type]||'上游生成失败')+status+'，未扣笔墨。',502,type==='upstream_error'?type:'upstream_'+type);
}
const key=v=>typeof v==='string'&&/^[!-~]+$/.test(v.trim())?v.trim():'';
const int=v=>Number.isSafeInteger(v)&&v>=0?v:null;
// User debits and provider safety reserves deliberately never share a sum.
const passSql=(demo=false)=>demo?`COALESCE((SELECT SUM(c.charge-COALESCE(d.amount,0)) FROM dev_ink_calls c LEFT JOIN dev_ink_code_debits d ON d.bill_id=c.id
 WHERE c.pass_id=? AND c.created_at>=? AND c.outcome IN ('billed','generated')),0)`:"COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE pass_id=? AND created_at>=? AND outcome IN ('billed','generated')),0)";
// The reward fund is a cumulative operator-funded provider-cost ceiling,
// in micro-CNY, not a daily refill. Missing/invalid funding grants nothing.
const configuredBudget=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:
  typeof v==='string'&&/^(0|[1-9][0-9]{0,11})$/.test(v)?Number(v):null;
const providerSpendSql=lane=>`COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE id GLOB 'try:*:${lane}'),0)`;
const costOverrunSql=lane=>`EXISTS(SELECT 1 FROM dev_ink_calls WHERE id GLOB 'try:*:${lane}' AND outcome GLOB '*:cost_overrun')`;
const MIN_PROVIDER_RESERVE=(HEADROOM+1)*2+64*8;
const paidOnlyBill=bill=>bill+':p';
const rewardAttempt=(base,lane)=>base+':'+lane;
const reservedInkSql=(lane=null)=>`24000*(SELECT COUNT(DISTINCT SUBSTR(c.id,5,36)) FROM dev_ink_calls c
 WHERE c.pass_id=a.pass AND c.id GLOB 'try:*' AND SUBSTR(c.id,5,36)<>a.act
 AND (c.outcome='held' OR c.outcome GLOB 'ready:*') AND c.created_at>=a.now-${RECEIPT_TTL}
 ${lane?"AND c.id GLOB 'try:*:"+lane+"'":''}
 AND NOT EXISTS(SELECT 1 FROM dev_ink_calls b WHERE b.id IN
 ('bill:'||a.pass||':'||SUBSTR(c.id,5,36),'bill:'||a.pass||':'||SUBSTR(c.id,5,36)||':p')))`;
const findBill=(db,bill,pass)=>db.prepare("SELECT charge FROM dev_ink_calls WHERE id IN (?,?) AND pass_id=? AND outcome='billed'").bind(bill,paidOnlyBill(bill),pass).first();
async function dailyStatus(db,id,now,today,budget,paidBudget=null){
  const row=await db.prepare(`WITH a AS(SELECT ? AS pass,? AS now,? AS today)
    SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=a.pass AND expires_at>a.now) AS active,
    ${dailyGrantSql('a.pass','a.today')} AS grant,${freeBalanceSql('a.pass','a.today')} AS free,
    ${demoBalanceSql('a.pass')} AS redeemed,${providerSpendSql('r')} AS spent,${providerSpendSql('p')} AS paidSpent,
    ${costOverrunSql('r')} AS freeOverrun,${costOverrunSql('p')} AS paidOverrun
    FROM a`).bind(id,now,today).first();
  if(!row||[row.grant,row.free,row.redeemed,row.spent,row.paidSpent].some(x=>!Number.isSafeInteger(x)||x<0))throw Error('ink status');
  const funded=!row.freeOverrun&&budget-row.spent>=MIN_PROVIDER_RESERVE;
  return {active:!!row.active,free:row.active?row.free:0,redeemed:row.active?row.redeemed:0,
    claimed:!!row.active&&row.grant>0,funded,paidFunded:!row.paidOverrun&&(paidBudget===null||paidBudget-row.paidSpent>=MIN_PROVIDER_RESERVE)};
}
async function claimDaily(db,id,now,today,budget){
  const inserted=await db.prepare(`INSERT INTO dev_ink_daily_claims(pass_id,day,amount)
    SELECT id,?,? FROM dev_ink_passes WHERE id=? AND expires_at>?
    AND ${providerSpendSql('r')}+?<=? AND NOT ${costOverrunSql('r')}
    ON CONFLICT(pass_id,day) DO NOTHING RETURNING amount`).bind(today,REWARD_AMOUNT,id,now,MIN_PROVIDER_RESERVE,budget).first();
  if(inserted)return json({claimed:true,amount:inserted.amount/1000});
  const status=await dailyStatus(db,id,now,today,budget);
  if(status.claimed)return json({claimed:true,alreadyClaimed:true,amount:0});
  if(!status.active)return noInk();
  return err('免费笔墨暂已领完，可继续使用兑换笔墨或自配接口。',429,'ink_reward_pool');
}
async function reserveDailyAttempt(db,{id,act,receipt,ink,now,today,reserve,bill,freeBudget,paidBudget}){
  // Atomic INSERT both checks the per-pass spendable ink (including other
  // live action holds) and the entire provider fund before any upstream call.
  const free=freeBalanceSql('a.pass','a.today'),paid=demoBalanceSql('a.pass');
  for(const lane of ['r','p']){
    const budget=lane==='r'?freeBudget:paidBudget;
    if(lane==='r'&&!budget)continue;
    const callId=rewardAttempt('try:'+act+':'+receipt,lane);
    const room=lane==='r'?`(${free}>${reservedInkSql('r')} AND ${free}+${paid}>${reservedInkSql()})`:`${paid}>${reservedInkSql()}`;
    const condition=budget===null?'1':`${providerSpendSql(lane)}+a.reserve<=a.budget`;
    const row=await db.prepare(`WITH a AS(SELECT ? AS pass,? AS act,? AS now,? AS today,? AS reserve,? AS budget)
      INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge)
      SELECT ?,a.pass,?,a.now,a.reserve FROM a JOIN dev_ink_passes p ON p.id=a.pass
      WHERE p.expires_at>a.now AND ${room} AND ${condition} AND NOT ${costOverrunSql(lane)}
      AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id IN (?,?))
      AND (SELECT COUNT(*) FROM dev_ink_calls WHERE pass_id=a.pass AND id GLOB ?)<2
      RETURNING id`).bind(id,act,now,today,reserve,budget,callId,ink,bill,paidOnlyBill(bill),'try:'+act+':*').first();
    if(row)return {row,callId,lane,budget};
  }
  return {row:null};
}
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)?x:null;
async function settleInk(db,pass,act,receipt,now,demo){
  const bill='bill:'+pass+':'+act,attempt='try:'+act+':'+receipt;
  // Same-action retries can produce multiple candidates, but only one debit can be inserted.
  const existing=await findBill(db,bill,pass);
  if(existing)return json({settled:true,inkCharge:existing.charge/1000});
  const from=await db.prepare("SELECT id,ink_type,created_at,outcome FROM dev_ink_calls WHERE id IN (?,?,?) AND pass_id=?")
    .bind(attempt,rewardAttempt(attempt,'r'),rewardAttempt(attempt,'p'),pass).first();
  if(!from||from.created_at<now-RECEIPT_TTL||!/^ready:[0-9]+(?::cost_overrun)?$/.test(from.outcome))return err('这次笔墨回执已失效，未扣笔墨。',409,'receipt_invalid');
  const cost=Number(from.outcome.split(':')[1]);
  if(demo){
    const paidOnly=from.id.endsWith(':p'),chosen=paidOnly?paidOnlyBill(bill):bill;
    const balance=paidOnly?demoBalanceSql('a.pass'):`${freeBalanceSql('a.pass','a.today')}+${demoBalanceSql('a.pass')}`;
    const result=await db.prepare(`WITH a AS(SELECT ? AS pass,? AS today,? AS now,? AS cost)
      INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge)
      SELECT ?,a.pass,?,?,'billed',a.cost FROM a JOIN dev_ink_passes p ON p.id=a.pass
      WHERE p.expires_at>a.now AND ${balance}>=a.cost
      AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id IN (?,?)) RETURNING charge`)
      .bind(pass,dayStart(from.created_at),now,cost,chosen,from.ink_type,from.created_at,bill,paidOnlyBill(bill)).first();
    const same=result||await findBill(db,bill,pass);
    return same?json({settled:true,inkCharge:same.charge/1000}):noInk();
  }
  const inserted=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge)
    SELECT ?,?,?,?,'billed',? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql(demo)}+?<=?+${demo?demoBalanceSql("dev_ink_passes.id"):0}
    AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id=?)
    ON CONFLICT(id) DO NOTHING RETURNING charge`)
    .bind(bill,pass,from.ink_type,from.created_at,cost,pass,now,pass,dayStart(from.created_at),cost,DAILY,paidOnlyBill(bill)).first();
  if(inserted)return json({settled:true,inkCharge:inserted.charge/1000});
  const other=await findBill(db,bill,pass);
  return other?json({settled:true,inkCharge:other.charge/1000}):noInk();
}
function usageOf(u){
  const c=u?.billing_usage?.claude_usage;
  return c?{input:int(c.input_tokens),output:int(c.output_tokens),read:int(c.cache_read_input_tokens),write:int(c.cache_creation_input_tokens)}:
    {input:int(u?.prompt_tokens),output:int(u?.completion_tokens),read:int(u?.prompt_cache_hit_tokens??u?.prompt_tokens_details?.cached_tokens),write:int(u?.prompt_tokens_details?.cache_write_tokens)};
}
async function read(request){
  const reader=request.body?.getReader();
  if(!reader)return null;
  const dec=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
  try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.byteLength;if(n>MAX_BODY){await reader.cancel();return {tooLarge:true}} s+=dec.decode(p.value,{stream:true});}return {size:n,body:JSON.parse(s+dec.decode())}}catch{return null}
}
async function digest(s){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('')}
export async function handleTrial({request,env},upstream=(...a)=>fetch(...a),clock=()=>Date.now(),{haikuMs=12_000,deepSeekMs=25_000}={}){
  const url=new URL(request.url),db=env.TRIAL_DB;
  if(url.hostname!==HOST||!db)return json({available:false},503);
  const keys={hui:key(env.DEEPSEEK_API_KEY),songyan:key(env.DDTOKENS_API_KEY)};
  const enabledInkTypes=Object.keys(keys).filter(x=>keys[x]);
  if(!enabledInkTypes.length)return json({available:false},503);
  const action=url.pathname.split('/').at(-1),now=clock(),today=dayStart(now);
  const rewards=now>=REWARD_START,freeBudget=configuredBudget(env.HQY_DAILY_REWARD_BUDGET_MICROS)??0;
  const paidSetting=env.HQY_PAID_INK_PROVIDER_BUDGET_MICROS;
  const paidBudget=paidSetting==null?null:configuredBudget(paidSetting)??0;
  const token=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hqy_dev_ink=([a-f0-9]{64})(?:;|$)/)?.[1];
  const id=token?await digest(token):null;
  try{
    const demo=await ensureDevInkCodes(db,rewards);
    if(rewards&&!demo)return err('内测笔墨账暂不可用，原档不受影响。',503,'ink_service_error');
    await settleInterrupted(db,now);
    const regularSeats=demo?' AND NOT EXISTS(SELECT 1 FROM dev_ink_redemption_sessions rs WHERE rs.pass_id=dev_ink_passes.id)':'';
    if(action==='status'&&request.method==='GET'){
      if(rewards){
        const row=await dailyStatus(db,id,now,today,freeBudget,paidBudget);
        const seats=(await db.prepare(`SELECT COUNT(*) AS n FROM dev_ink_passes WHERE expires_at>?${regularSeats}`).bind(now).first()).n;
        const remaining=row.active?(row.funded?row.free:0)+(row.paidFunded?row.redeemed:0):null;
        return json({available:true,enabledInkTypes,devMetered:true,billingVersion:'actual-v1',active:row.active,
          eligible:!row.active&&seats<SLOTS,remaining,ink:remaining===null?null:inkOf(remaining),inkLimit:null,
          redeemEnabled:true,redeemedInk:row.redeemed/1000,paidFunded:row.paidFunded,poolExhausted:!row.funded&&(!row.paidFunded||row.redeemed===0),
          dailyReward:{amount:REWARD_AMOUNT/1000,claimed:row.claimed,remaining:row.free/1000,funded:row.funded},
          nextRefillAt:today+DAY});
      }
      const row=await db.prepare(`SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?) AS active,${passSql(demo)} AS used,(SELECT COUNT(*) FROM dev_ink_passes WHERE expires_at>?${regularSeats}) AS seats`).bind(id,now,id,today,now).first();
      if(!row||!Number.isSafeInteger(row.used))return json({available:false},503);
      const redeemed=demo&&row.active?(await db.prepare(`SELECT ${demoBalanceSql('?')} AS current`).bind(id,id).first()).current:0;
      const remaining=row.active?Math.max(0,DAILY-row.used)+redeemed:null; // settled player credit is independent of provider accounting
      return json({available:true,enabledInkTypes,devMetered:true,billingVersion:'actual-v1',active:!!row.active,eligible:!row.active&&row.seats<SLOTS,
        remaining,ink:remaining===null?null:inkOf(remaining),inkLimit:demo?null:inkOf(DAILY),redeemEnabled:demo,redeemedInk:redeemed/1000,poolExhausted:false,nextRefillAt:today+DAY});
    }
    if(request.method!=='POST'||request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return err('请求无效',403);
    if(action==='start'){
      if(id&&await db.prepare('SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?').bind(id,now).first())return json({active:true});
      const pass=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const row=await db.prepare(`INSERT INTO dev_ink_passes(id,expires_at) SELECT ?,? WHERE
       (SELECT COUNT(*) FROM dev_ink_passes WHERE expires_at>?${regularSeats})<? RETURNING id`).bind(await digest(pass),now+TTL,now,SLOTS).first();
      if(!row)return noInk();
      return json({active:true},200,{'set-cookie':COOKIE+'='+pass+'; Path=/; Max-Age='+TTL/1000+'; HttpOnly; Secure; SameSite=Strict'});
    }
    if(action==='redeem'){
      if(!demo)return err('兑换暂不可用。',503);
      const packet=(await read(request))?.body;
      const result=await redeemDevInk(db,id,packet?.code,now);
      if(result.amount)return json({redeemed:true,amount:result.amount/1000},200,result.token?{'set-cookie':COOKIE+'='+result.token+'; Path=/; Max-Age='+TTL/1000+'; HttpOnly; Secure; SameSite=Strict'}:{});
      if(result.used)return err('这个兑换码已经用过。',409);
      return err('这不是有效的内测兑换码。',400);
    }
    if(action==='daily-claim'){
      if(!rewards)return err('每日领取将从1月1日起开放。',409,'ink_reward_not_started');
      if(!id)return noInk();
      const packet=await read(request);
      if(!packet?.body||packet.tooLarge)return err('请求无效',400);
      return await claimDaily(db,id,now,today,freeBudget);
    }
    if(action!=='chat'&&action!=='settle')return err('没有这个试玩入口',404);
    if(!id)return noInk();
    const requestBody=await read(request),b=requestBody?.body;
    if(requestBody?.tooLarge)return err('本场内容过长，未送往上游，未扣笔墨。',413,'ink_body_limit');
    if(action==='settle'){
      const act=uuid(b?.actionId),receipt=uuid(b?.inkReceipt);
      return act&&receipt?await settleInk(db,id,act,receipt,now,demo):err('笔墨回执无效。',400);
    }
    const legacy=b?.actionId==null;
    const act=legacy?crypto.randomUUID():uuid(b.actionId);
    if(!act)return err('这次剧情编号无效，未扣笔墨。',400);
    if(!Array.isArray(b?.messages)||!b.messages.length||b.messages.length>80||b.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m?.content!=='string'))return err('这次剧情请求的格式不对，未扣内测笔墨。',400,'ink_request_format');
    if(b.inkType!=null&&!['hui','songyan'].includes(b.inkType))return err('内测笔墨类型无效。',400);
    const pick=b.inkType==='songyan'?'songyan':'hui';
    const ink=keys[pick]?pick:keys.hui?'hui':'songyan';
    // 空白历史在部分接口会被拒绝。合并连续的同角色记录，不改本轮内容和角色顺序。
    const messages=[];
    for(const {role,content} of b.messages){
      if(!content.trim())continue;
      const last=messages.at(-1);
      if(last?.role===role)last.content+='\n'+content;
      else messages.push({role,content});
    }
    if(!messages.length)return err('本次请求没有正文，未扣笔墨。',400,'ink_request_format');
    if(ink==='songyan'&&messages.at(-1).role!=='user')return err('这次笔墨未能接话，未扣内测笔墨。',400);
    const ping=legacy&&messages.length===1&&messages[0].role==='user'&&messages[0].content==='ping'&&b.max_tokens===1;
    const max_tokens=ping?4:Math.min(2300,Math.max(64,Math.trunc(Number(b.max_tokens)||1800)));
    // UTF-8 bytes bound input token count. Keep a margin for message framing, not JSON escaping or client metadata.
    const inputBytes=messages.reduce((n,m)=>n+enc.encode(m.content).length,0);
    const reserve=(inputBytes+HEADROOM)*2+max_tokens*8;
    const receipt=crypto.randomUUID(),bill='bill:'+id+':'+act;
    let callId='try:'+act+':'+receipt,lane=null,budget=null,row;
    // Record each in-flight provider estimate separately from the player's settled credit.
    if(rewards){
      ({row,callId,lane,budget}=await reserveDailyAttempt(db,{id,act,receipt,ink,now,today,reserve,bill,freeBudget,paidBudget}));
      if(!row){
        if(await findBill(db,bill,id))return err('该行动已结过笔墨，未重复扣费。',429,'ink_already_settled');
        const count=(await db.prepare('SELECT COUNT(*) AS n FROM dev_ink_calls WHERE pass_id=? AND id GLOB ?').bind(id,'try:'+act+':*').first()).n;
        if(count>=2)return err('本次生成和纠错机会已用完，未扣笔墨。',429,'ink_attempt_limit');
        return err('笔墨余额或免费份额暂不足，也可能有待结算的回复。请刷新余额再试。',429,'ink_unavailable');
      }
    }else row=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge)
       SELECT ?,?,?,?,? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql(demo)}<?+${demo?demoBalanceSql('dev_ink_passes.id'):0}
       AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id=?)
       AND (SELECT COUNT(*) FROM dev_ink_calls WHERE pass_id=? AND id GLOB ?)<2 RETURNING id`)
      .bind(callId,id,ink,now,reserve,id,now,id,today,DAILY,bill,id,'try:'+act+':*').first();
    const safetyError=()=>err('本次请求未能完成登记，未扣笔墨。请重试。',429,'ink_safety_busy');
    if(!row){
      const check=await db.prepare(`SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?) AS active,
        ${passSql(demo)} AS used,${demo?demoBalanceSql('?'):0} AS redeemed,
        EXISTS(SELECT 1 FROM dev_ink_calls WHERE id=?) AS billed,
        (SELECT COUNT(*) FROM dev_ink_calls WHERE pass_id=? AND id GLOB ?) AS tries`)
        .bind(id,now,id,today,...(demo?[id,id]:[]),bill,id,'try:'+act+':*').first();
      if(check?.billed)return err('该行动已结过笔墨，未重复扣费。',429,'ink_already_settled');
      if(check?.tries>=2)return err('本次生成和纠错机会已用完，未扣笔墨。',429,'ink_attempt_limit');
      return check?.active&&check.used<DAILY+check.redeemed?safetyError():noInk();
    }
    // A new funded attempt never releases unknown cost on timeout/error. The
    // actual metered cost is used only when the upstream provided valid usage.
    const costOf=attempts=>attempts.reduce((sum,a)=>sum+(lane?
      (meteredCost(a)??(['not_admitted','context_limit'].includes(a.outcome)?0:reserve)):devProviderAttemptCost(a,reserve)),0);
    // An upstream report exceeding its own request's estimated upper bound
    // signals that this price/token contract needs reconciliation. Do not
    // issue a fallback on that lane, and keep the actual metered cost.
    const costOverrun=attempts=>!!lane&&attempts.some(a=>(meteredCost(a)??0)>reserve);
    // Record the next provider attempt before sending it.
    const reserveAttempt=async attempts=>{
      if(costOverrun(attempts))return false;
      const hold=costOf(attempts)+reserve;
      const guard=lane&&budget!==null?` AND ${providerSpendSql(lane)}-charge+?<=?`:'';
      return !!await db.prepare(`UPDATE dev_ink_calls SET charge=? WHERE id=? AND pass_id=? AND outcome='held'${guard} RETURNING id`)
        .bind(hold,callId,id,...(guard?[hold,budget]:[])).first();
    };
    const core={messages,max_tokens,stream:false};
    const deepSeekBody={...core,temperature:.75,thinking:{type:'disabled'},...(b.response_format?.type==='json_object'?{response_format:{type:'json_object'}}:{})};
    const res=await routeTrial({upstream,relayKey:ink==='songyan'?keys.songyan:'',deepSeekKey:keys.hui,relayBody:core,deepSeekBody,
      relayMs:haikuMs,officialMs:deepSeekMs,wallClock:clock,reserveAttempt});
    const final=res.attempts.at(-1), model=res.model||final?.model||null;
    const providerCost=costOf(res.attempts);
    const u=usageOf(res.data?.usage),quote=res.outcome==='generated'&&!ping?inkQuote(res.data?.usage,pick):0;
    await db.prepare('UPDATE dev_ink_calls SET outcome=?,model=?,provider_id=?,input_tokens=?,output_tokens=?,cache_read=?,cache_write=?,charge=? WHERE id=?')
      .bind((res.outcome==='generated'?'ready:'+quote:final?.outcome||'unknown')+(costOverrun(res.attempts)?':cost_overrun':''),model,final?.providerId??null,u.input,u.output,u.read,u.write,providerCost,callId).run();
    if(res.outcome==='budget')return safetyError();
    if(res.outcome!=='generated')return providerFailure(res);
    if(legacy){const accepted=await settleInk(db,id,act,receipt,clock(),demo);if(!accepted.ok)return accepted}
    return json({choices:res.data.choices,usage:res.data.usage,model,inkReceipt:receipt,inkCharge:quote/1000});
  }catch{return err('内测笔墨服务暂不可用，原档不受影响。',503,'ink_service_error')}
}
export const onRequest=ctx=>handleTrial(ctx);
