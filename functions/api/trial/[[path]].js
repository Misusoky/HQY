import {inkQuote} from '../../_lib/ink-tariff.mjs';
import {routeTrial} from '../../_lib/trial-route.mjs';
import {ensureDevInkCodes,demoBalanceSql,redeemDevInk} from '../../_lib/dev-ink-redeem.mjs';
/* Isolated dev ink ledger, never shared with the public trial or provider billing. */
const HOST='dev.hongqiangyin-preview.pages.dev', COOKIE='__Host-hqy_dev_ink';
const SLOTS=4, DAILY=1_000_000, TOTAL=6_000_000, DAY=86400_000, TTL=3*DAY, MAX_BODY=140_000;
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
    WHERE id IN(SELECT id FROM dev_ink_calls WHERE outcome='held' AND created_at<? ORDER BY created_at LIMIT 50)`)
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
const totalSql="COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE outcome!='billed'),0)";
const passSql=(demo=false)=>demo?`COALESCE((SELECT SUM(c.charge-COALESCE(d.amount,0)) FROM dev_ink_calls c LEFT JOIN dev_ink_code_debits d ON d.bill_id=c.id
 WHERE c.pass_id=? AND c.created_at>=? AND c.outcome IN ('billed','generated')),0)`:"COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE pass_id=? AND created_at>=? AND outcome IN ('billed','generated')),0)";
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)?x:null;
async function settleInk(db,pass,act,receipt,now,demo){
  const bill='bill:'+pass+':'+act,attempt='try:'+act+':'+receipt;
  // Same-action retries can produce multiple candidates, but only one debit can be inserted.
  const existing=await db.prepare("SELECT charge FROM dev_ink_calls WHERE id=? AND pass_id=? AND outcome='billed'").bind(bill,pass).first();
  if(existing)return json({settled:true,inkCharge:existing.charge/1000});
  const from=await db.prepare("SELECT ink_type,created_at,outcome FROM dev_ink_calls WHERE id=? AND pass_id=?").bind(attempt,pass).first();
  if(!from||from.created_at<now-RECEIPT_TTL||!/^ready:[0-9]+$/.test(from.outcome))return err('这次笔墨回执已失效，未扣笔墨。',409,'receipt_invalid');
  const cost=Number(from.outcome.slice(6));
  const inserted=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge)
    SELECT ?,?,?,?,'billed',? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql(demo)}+?<=?+${demo?demoBalanceSql("dev_ink_passes.id"):0}
    ON CONFLICT(id) DO NOTHING RETURNING charge`)
    .bind(bill,pass,from.ink_type,from.created_at,cost,pass,now,pass,dayStart(from.created_at),cost,DAILY).first();
  if(inserted)return json({settled:true,inkCharge:inserted.charge/1000});
  const other=await db.prepare("SELECT charge FROM dev_ink_calls WHERE id=? AND outcome='billed'").bind(bill).first();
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
  const token=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hqy_dev_ink=([a-f0-9]{64})(?:;|$)/)?.[1];
  const id=token?await digest(token):null;
  try{
    const demo=await ensureDevInkCodes(db);
    await settleInterrupted(db,now);
    const regularSeats=demo?' AND NOT EXISTS(SELECT 1 FROM dev_ink_redemption_sessions rs WHERE rs.pass_id=dev_ink_passes.id)':'';
    if(action==='status'&&request.method==='GET'){
      const row=await db.prepare(`SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?) AS active,${passSql(demo)} AS used,${totalSql} AS total,(SELECT COUNT(*) FROM dev_ink_passes WHERE expires_at>?${regularSeats}) AS seats`).bind(id,now,id,today,now).first();
      if(!row||!Number.isSafeInteger(row.total))return json({available:false},503);
      const pool=Math.max(0,TOTAL-row.total);
      const redeemed=demo&&row.active?(await db.prepare(`SELECT ${demoBalanceSql('?')} AS current`).bind(id,id).first()).current:0;
      const remaining=row.active?Math.max(0,DAILY-row.used)+redeemed:null; // provider reserves can pause generation, not shrink the player's balance
      return json({available:true,enabledInkTypes,devMetered:true,billingVersion:'actual-v1',active:!!row.active,eligible:!row.active&&pool>0&&row.seats<SLOTS,
        remaining,ink:remaining===null?null:inkOf(remaining),inkLimit:demo?null:inkOf(DAILY),redeemEnabled:demo,redeemedInk:redeemed/1000,poolExhausted:pool===0,nextRefillAt:pool>0?today+DAY:null});
    }
    if(request.method!=='POST'||request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return err('请求无效',403);
    if(action==='start'){
      if(id&&await db.prepare('SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?').bind(id,now).first())return json({active:true});
      const pass=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const row=await db.prepare(`INSERT INTO dev_ink_passes(id,expires_at) SELECT ?,? WHERE
       (SELECT COUNT(*) FROM dev_ink_passes WHERE expires_at>?${regularSeats})<? AND ${totalSql}<? RETURNING id`).bind(await digest(pass),now+TTL,now,SLOTS,TOTAL).first();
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
    const receipt=crypto.randomUUID(),callId='try:'+act+':'+receipt,bill='bill:'+id+':'+act;
    // The shared cost ceiling protects all in-flight calls; player credit is checked separately.
    const row=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge)
       SELECT ?,?,?,?,? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql(demo)}<?+${demo?demoBalanceSql('dev_ink_passes.id'):0}
       AND ${totalSql}+?<=?
       AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id=?)
       AND (SELECT COUNT(*) FROM dev_ink_calls WHERE pass_id=? AND id GLOB ?)<2 RETURNING id`)
      .bind(callId,id,ink,now,reserve,id,now,id,today,DAILY,reserve,TOTAL,bill,id,'try:'+act+':*').first();
    const safetyError=()=>err('上游可用额度暂不足以承接这段剧情，未扣笔墨。可稍后再试或使用自配接口。',429,'ink_safety_busy');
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
    const costOf=attempts=>attempts.reduce((sum,a)=>sum+devProviderAttemptCost(a,reserve),0);
    // Each fallback reserves the next call against the shared ceiling before sending it.
    const reserveAttempt=async attempts=>{
      const hold=costOf(attempts)+reserve;
      return !!await db.prepare(`UPDATE dev_ink_calls SET charge=? WHERE id=? AND pass_id=? AND outcome='held'
        AND ${totalSql}-charge+?<=? RETURNING id`)
        .bind(hold,callId,id,hold,TOTAL).first();
    };
    const core={messages,max_tokens,stream:false};
    const deepSeekBody={...core,temperature:.75,thinking:{type:'disabled'},...(b.response_format?.type==='json_object'?{response_format:{type:'json_object'}}:{})};
    const res=await routeTrial({upstream,relayKey:ink==='songyan'?keys.songyan:'',deepSeekKey:keys.hui,relayBody:core,deepSeekBody,
      relayMs:haikuMs,officialMs:deepSeekMs,wallClock:clock,reserveAttempt});
    const final=res.attempts.at(-1), model=res.model||final?.model||null;
    const providerCost=costOf(res.attempts);
    const u=usageOf(res.data?.usage),quote=res.outcome==='generated'&&!ping?inkQuote(res.data?.usage,pick):0;
    await db.prepare('UPDATE dev_ink_calls SET outcome=?,model=?,provider_id=?,input_tokens=?,output_tokens=?,cache_read=?,cache_write=?,charge=? WHERE id=?')
      .bind(res.outcome==='generated'?'ready:'+quote:final?.outcome||'unknown',model,final?.providerId??null,u.input,u.output,u.read,u.write,providerCost,callId).run();
    if(res.outcome==='budget')return safetyError();
    if(res.outcome!=='generated')return providerFailure(res);
    if(legacy){const accepted=await settleInk(db,id,act,receipt,clock(),demo);if(!accepted.ok)return accepted}
    return json({choices:res.data.choices,usage:res.data.usage,model,inkReceipt:receipt,inkCharge:quote/1000});
  }catch{return err('内测笔墨服务暂不可用，原档不受影响。',503,'ink_service_error')}
}
export const onRequest=ctx=>handleTrial(ctx);
