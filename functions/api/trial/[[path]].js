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
function meteredCost(u,when,ink){
  const c=u?.billing_usage?.claude_usage;
  const total=c?(c.input_tokens??NaN)+(c.cache_creation_input_tokens??0)+(c.cache_read_input_tokens??0):u?.prompt_tokens;
  const cached=c?c.cache_read_input_tokens??0:u?.prompt_cache_hit_tokens??u?.prompt_tokens_details?.cached_tokens??(ink==='songyan'?0:null);
  const output=c?c.output_tokens:u?.completion_tokens;
  if([total,cached,output].some(v=>!Number.isSafeInteger(v)||v<0)||cached>total)return null;
  const miss=u?.prompt_cache_miss_tokens;
  if(ink==='hui'&&miss!=null&&(!Number.isSafeInteger(miss)||miss!==total-cached))return null;
  const nano=((total-cached)*2000+cached*40+output*8000)/(isOffPeak(when)?2:1);
  return Number.isSafeInteger(nano)?Math.ceil(nano/1000):null;
}
const enc=new TextEncoder();
const json=(x,status=200,headers={})=>Response.json(x,{status,headers:{'cache-control':'no-store',...headers}});
const err=(message,status,code)=>json({message,...(code?{code}:{})},status);
const noInk=()=>err('内测笔墨不足，或尚未领取。原档还在，可继续使用自己的 API。',429,'ink_unavailable');
const key=v=>typeof v==='string'&&/^[!-~]+$/.test(v.trim())?v.trim():'';
const int=v=>Number.isSafeInteger(v)&&v>=0?v:null;
// User debits and provider safety reserves deliberately never share a sum.
const totalSql="COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE outcome!='billed'),0)";
const passSafetySql="COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE pass_id=? AND created_at>=? AND outcome!='billed'),0)";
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
  try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.byteLength;if(n>MAX_BODY){await reader.cancel();return null} s+=dec.decode(p.value,{stream:true});}return {size:n,body:JSON.parse(s+dec.decode())}}catch{return null}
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
    if(action==='settle'){
      const act=uuid(b?.actionId),receipt=uuid(b?.inkReceipt);
      return act&&receipt?await settleInk(db,id,act,receipt,now,demo):err('笔墨回执无效。',400);
    }
    const legacy=b?.actionId==null;
    const act=legacy?crypto.randomUUID():uuid(b.actionId);
    if(!act)return err('这次剧情编号无效，未扣笔墨。',400);
    if(!Array.isArray(b?.messages)||!b.messages.length||b.messages.length>80||b.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m?.content!=='string'))return err('这次剧情请求的格式不对，未扣内测笔墨。',400);
    if(b.inkType!=null&&!['hui','songyan'].includes(b.inkType))return err('内测笔墨类型无效。',400);
    const pick=b.inkType==='songyan'?'songyan':'hui';
    const ink=keys[pick]?pick:keys.hui?'hui':'songyan';
    const messages=b.messages.map(({role,content})=>({role,content}));
    if(ink==='songyan'&&messages.at(-1).role!=='user')return err('这次笔墨未能接话，未扣内测笔墨。',400);
    const ping=legacy&&messages.length===1&&messages[0].role==='user'&&messages[0].content==='ping'&&b.max_tokens===1;
    const max_tokens=ping?4:Math.min(2300,Math.max(64,Math.trunc(Number(b.max_tokens)||1800)));
    const reserve=(requestBody.size+HEADROOM)*2+max_tokens*8;
    const safetyReserve=reserve*(ink==='songyan'?(keys.hui?3:2):1);
    const receipt=crypto.randomUUID(),callId='try:'+act+':'+receipt,bill='bill:'+id+':'+act;
    const row=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge)
       SELECT ?,?,?,?,? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql(demo)}<?+${demo?demoBalanceSql('dev_ink_passes.id'):0} AND ${passSafetySql}+?<=? AND ${totalSql}+?<=?
       AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id=?)
       AND (SELECT COUNT(*) FROM dev_ink_calls WHERE pass_id=? AND id GLOB ?)<2 RETURNING id`)
      .bind(callId,id,ink,now,safetyReserve,id,now,id,today,DAILY,id,today,safetyReserve,DAILY,safetyReserve,TOTAL,bill,id,'try:'+act+':*').first();
    if(!row){
      const check=await db.prepare(`SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?) AS active,${passSql(demo)} AS used,${demo?demoBalanceSql('?'):0} AS redeemed`)
        .bind(id,now,id,today,...(demo?[id,id]:[])).first();
      return check?.active&&check.used<DAILY+check.redeemed?err('刚刚还在研墨，这次没扣笔墨。点「重试」继续聊吧～',429,'ink_safety_busy'):noInk();
    }
    const core={messages,max_tokens,stream:false};
    const deepSeekBody={...core,temperature:.75,thinking:{type:'disabled'},...(b.response_format?.type==='json_object'?{response_format:{type:'json_object'}}:{})};
    const res=await routeTrial({upstream,relayKey:ink==='songyan'?keys.songyan:'',deepSeekKey:keys.hui,relayBody:core,deepSeekBody,
      relayMs:haikuMs,officialMs:deepSeekMs,wallClock:clock});
    const final=res.attempts.at(-1), model=res.model||final?.model||null;
    const providerCost=res.attempts.reduce((sum,a)=>{
      const kind=a.model==='deepseek-flash'?'hui':'songyan';
      const amt=meteredCost(a.usage,a.startedAt,kind);
      return sum+(amt!==null?Math.min(reserve,amt):a.outcome==='not_admitted'?0:reserve);
    },0);
    const u=usageOf(res.data?.usage),quote=res.outcome==='generated'&&!ping?inkQuote(res.data?.usage,pick):0;
    await db.prepare('UPDATE dev_ink_calls SET outcome=?,model=?,provider_id=?,input_tokens=?,output_tokens=?,cache_read=?,cache_write=?,charge=? WHERE id=?')
      .bind(res.outcome==='generated'?'ready:'+quote:final?.outcome||'unknown',model,final?.providerId??null,u.input,u.output,u.read,u.write,providerCost,callId).run();
    if(res.outcome!=='generated')return err('笔墨暂未回应，未扣笔墨。可以稍后重试，或在 API 设置使用自己的接口。',502);
    if(legacy){const accepted=await settleInk(db,id,act,receipt,clock(),demo);if(!accepted.ok)return accepted}
    return json({choices:res.data.choices,usage:res.data.usage,model,inkReceipt:receipt,inkCharge:quote/1000});
  }catch{return err('内测笔墨暂时不可用，原档不受影响。',503)}
}
export const onRequest=ctx=>handleTrial(ctx);
