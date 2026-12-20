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
const URLS={hui:'https://api.deepseek.com/v1/chat/completions',songyan:'https://ddtnew.com/v1/chat/completions'};
const MODELS={hui:'deepseek-flash',songyan:'claude-haiku-5-5'};
const enc=new TextEncoder();
const json=(x,status=200,headers={})=>Response.json(x,{status,headers:{'cache-control':'no-store',...headers}});
const err=(message,status,code)=>json({message,...(code?{code}:{})},status);
const noInk=()=>err('内测笔墨不足，或尚未领取。原档还在，可继续使用自己的 API。',429,'ink_unavailable');
const key=v=>typeof v==='string'&&/^[!-~]+$/.test(v.trim())?v.trim():'';
const int=v=>Number.isSafeInteger(v)&&v>=0?v:null;
// User debits and provider safety reserves deliberately never share a sum.
const totalSql="COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE outcome!='billed'),0)";
const passSafetySql="COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE pass_id=? AND created_at>=? AND outcome!='billed'),0)";
const passSql="COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE pass_id=? AND created_at>=? AND outcome IN ('billed','generated')),0)";
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)?x:null;
function playerQuote(u){
  const c=u?.billing_usage?.claude_usage;
  const total=c?(c.input_tokens??NaN)+(c.cache_creation_input_tokens??0)+(c.cache_read_input_tokens??0):u?.prompt_tokens;
  const read=c?c.cache_read_input_tokens??0:u?.prompt_cache_hit_tokens??u?.prompt_tokens_details?.cached_tokens??0;
  const output=c?c.output_tokens:u?.completion_tokens;
  if([total,read,output].some(v=>int(v)===null)||read>total||!total&&!output)return 0;
  return Math.min(24_000,Math.max(1000,Math.ceil((total-read)*.5+read*.1+output*3)));
}
async function settleInk(db,pass,act,receipt,now){
  const bill='bill:'+pass+':'+act,attempt='try:'+act+':'+receipt;
  // Same-action retries can produce multiple candidates, but only one debit can be inserted.
  const existing=await db.prepare("SELECT charge FROM dev_ink_calls WHERE id=? AND pass_id=? AND outcome='billed'").bind(bill,pass).first();
  if(existing)return json({settled:true,inkCharge:existing.charge/1000});
  const from=await db.prepare("SELECT ink_type,created_at,outcome FROM dev_ink_calls WHERE id=? AND pass_id=?").bind(attempt,pass).first();
  if(!from||from.created_at<now-RECEIPT_TTL||!/^ready:[0-9]+$/.test(from.outcome))return err('这次笔墨回执已失效，未扣笔墨。',409,'receipt_invalid');
  const cost=Number(from.outcome.slice(6));
  const inserted=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,outcome,charge)
    SELECT ?,?,?,?,'billed',? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql}+?<=?
    ON CONFLICT(id) DO NOTHING RETURNING charge`)
    .bind(bill,pass,from.ink_type,from.created_at,cost,pass,now,pass,dayStart(from.created_at),cost,DAILY).first();
  if(inserted)return json({settled:true,inkCharge:inserted.charge/1000});
  const other=await db.prepare("SELECT charge FROM dev_ink_calls WHERE id=? AND outcome='billed'").bind(bill).first();
  return other?json({settled:true,inkCharge:other.charge/1000}):noInk();
}
const idSafe=x=>typeof x==='string'&&/^[a-zA-Z0-9_.-]{1,110}$/.test(x)?x:null;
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
async function invoke(upstream,{ink,model,key,body,ms=38_000}){
  if(ms<=0)return {status:502,outcome:'timeout'};
  const ctrl=new AbortController();
  let timer;
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>{resolve({status:502,outcome:'timeout'});ctrl.abort()},ms)});
  const work=(async()=>{
    try{
      const r=await upstream(URLS[ink],{method:'POST',redirect:'manual',signal:ctrl.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({...body,model})});
      if(r.status>=300&&r.status<400)return {status:r.status,outcome:'unknown'};
      let data=null;try{data=await r.json()}catch{}
      if(ctrl.signal.aborted)return {status:502,outcome:'timeout'};
      const providerId=idSafe(data?.id)||idSafe(r.headers.get('x-request-id'))||idSafe(r.headers.get('new-api-request-id'));
      const code=String(data?.error?.code||'');
      const unavailable=!r.ok&&!data?.usage&&([400,404,503].includes(r.status))&&['model_not_found','no_available_channel','no_channel_available','channel_not_found'].includes(code);
      const content=data?.choices?.[0]?.message?.content;
      const generated=r.ok&&(typeof content==='string'?!!content.trim():Array.isArray(content)&&content.some(x=>typeof x?.text==='string'&&x.text.trim()));
      return {status:r.status,data,providerId,outcome:generated?'generated':unavailable?'not_admitted':'unknown'};
    }catch{return {status:502,outcome:ctrl.signal.aborted?'timeout':'unknown'}}
  })();
  try{return await Promise.race([timeout,work])}finally{clearTimeout(timer)}
}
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
    if(action==='status'&&request.method==='GET'){
      const row=await db.prepare(`SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?) AS active,${passSql} AS used,${totalSql} AS total,(SELECT COUNT(*) FROM dev_ink_passes WHERE expires_at>?) AS seats`).bind(id,now,id,today,now).first();
      if(!row||!Number.isSafeInteger(row.total))return json({available:false},503);
      const pool=Math.max(0,TOTAL-row.total);
      const remaining=row.active?Math.max(0,DAILY-row.used):null; // provider reserves can pause generation, not shrink the player's balance
      return json({available:true,enabledInkTypes,devMetered:true,billingVersion:'actual-v1',active:!!row.active,eligible:!row.active&&pool>0&&row.seats<SLOTS,
        remaining,ink:remaining===null?null:inkOf(remaining),inkLimit:inkOf(DAILY),poolExhausted:pool===0,nextRefillAt:pool>0?today+DAY:null});
    }
    if(request.method!=='POST'||request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return err('请求无效',403);
    if(action==='start'){
      if(id&&await db.prepare('SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?').bind(id,now).first())return json({active:true});
      const pass=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const row=await db.prepare(`INSERT INTO dev_ink_passes(id,expires_at) SELECT ?,? WHERE
       (SELECT COUNT(*) FROM dev_ink_passes WHERE expires_at>?)<? AND ${totalSql}<? RETURNING id`).bind(await digest(pass),now+TTL,now,SLOTS,TOTAL).first();
      if(!row)return noInk();
      return json({active:true},200,{'set-cookie':COOKIE+'='+pass+'; Path=/; Max-Age='+TTL/1000+'; HttpOnly; Secure; SameSite=Strict'});
    }
    if(action!=='chat'&&action!=='settle')return err('没有这个试玩入口',404);
    if(!id)return noInk();
    const requestBody=await read(request),b=requestBody?.body;
    if(action==='settle'){
      const act=uuid(b?.actionId),receipt=uuid(b?.inkReceipt);
      return act&&receipt?await settleInk(db,id,act,receipt,now):err('笔墨回执无效。',400);
    }
    const legacy=b?.actionId==null;
    const act=legacy?crypto.randomUUID():uuid(b.actionId);
    if(!act)return err('这次剧情编号无效，未扣笔墨。',400);
    if(!Array.isArray(b?.messages)||!b.messages.length||b.messages.length>80||b.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m?.content!=='string'))return err('这次剧情请求的格式不对，未扣内测笔墨。',400);
    if(b.inkType!=null&&!['hui','songyan'].includes(b.inkType))return err('内测笔墨类型无效。',400);
    const ink=keys.songyan?'songyan':'hui'; // 兼容旧页面请求，内置优先松烟墨
    const messages=b.messages.map(({role,content})=>({role,content}));
    if(ink==='songyan'&&messages.at(-1).role!=='user')return err('松烟墨这次无法接话，未扣内测笔墨。',400);
    const ping=legacy&&messages.length===1&&messages[0].role==='user'&&messages[0].content==='ping'&&b.max_tokens===1;
    const max_tokens=ping?4:Math.min(2300,Math.max(64,Math.trunc(Number(b.max_tokens)||1800)));
    const reserve=(requestBody.size+HEADROOM)*2+max_tokens*8;
    const safetyReserve=reserve*(ink==='songyan'&&keys.hui?2:1);
    const receipt=crypto.randomUUID(),callId='try:'+act+':'+receipt,bill='bill:'+id+':'+act;
    const row=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge)
       SELECT ?,?,?,?,? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql}<? AND ${passSafetySql}+?<=? AND ${totalSql}+?<=?
       AND NOT EXISTS(SELECT 1 FROM dev_ink_calls WHERE id=?)
       AND (SELECT COUNT(*) FROM dev_ink_calls WHERE pass_id=? AND id GLOB ?)<2 RETURNING id`)
      .bind(callId,id,ink,now,safetyReserve,id,now,id,today,DAILY,id,today,safetyReserve,DAILY,safetyReserve,TOTAL,bill,id,'try:'+act+':*').first();
    if(!row){
      const check=await db.prepare(`SELECT EXISTS(SELECT 1 FROM dev_ink_passes WHERE id=? AND expires_at>?) AS active,${passSql} AS used`)
        .bind(id,now,id,today).first();
      return check?.active&&check.used<DAILY?err('内测模型暂时繁忙，已结算余额不变。请稍后重试。',429,'ink_safety_busy'):noInk();
    }
    const core={messages,max_tokens,stream:false};
    const deepSeekBody={...core,temperature:.75,thinking:{type:'disabled'},...(b.response_format?.type==='json_object'?{response_format:{type:'json_object'}}:{})};
    const cutoff=Date.now()+haikuMs;
    let routedInk=ink,model=MODELS[ink],res=await invoke(upstream,{ink,model,key:keys[ink],body:ink==='hui'?deepSeekBody:core,ms:ink==='hui'?deepSeekMs:Math.max(0,cutoff-Date.now())});
    if(ink==='songyan'&&res.outcome==='not_admitted'){
      model='claude-haiku-4-5';
      res=await invoke(upstream,{ink,model,key:keys[ink],body:core,ms:Math.max(0,cutoff-Date.now())});
    }
    const safetyCost=(r,kind)=>{const amt=meteredCost(r.data?.usage,now,kind);return amt!==null?Math.min(reserve,amt):r.outcome==='not_admitted'?0:reserve};
    let providerCost=0;
    if(ink==='songyan'&&(res.outcome==='not_admitted'||res.outcome==='timeout')&&keys.hui){
      providerCost=safetyCost(res,'songyan'); // An aborted Haiku call could still be billed upstream.
      routedInk='hui';model=MODELS.hui;
      res=await invoke(upstream,{ink:routedInk,model,key:keys.hui,body:deepSeekBody,ms:deepSeekMs});
    }
    providerCost+=safetyCost(res,routedInk);
    const u=usageOf(res.data?.usage),quote=res.outcome==='generated'&&!ping?playerQuote(res.data?.usage):0;
    await db.prepare('UPDATE dev_ink_calls SET outcome=?,model=?,provider_id=?,input_tokens=?,output_tokens=?,cache_read=?,cache_write=?,charge=? WHERE id=?')
      .bind(res.outcome==='generated'?'ready:'+quote:res.outcome,model,res.providerId??null,u.input,u.output,u.read,u.write,providerCost,callId).run();
    if(res.outcome!=='generated')return err('笔墨暂未回应，未扣笔墨。可以稍后重试，或在 API 设置使用自己的接口。',502);
    if(legacy){const accepted=await settleInk(db,id,act,receipt,clock());if(!accepted.ok)return accepted}
    return json({choices:res.data.choices,usage:res.data.usage,model,inkReceipt:receipt,inkCharge:quote/1000});
  }catch{return err('内测笔墨暂时不可用，原档不受影响。',503)}
}
export const onRequest=ctx=>handleTrial(ctx);
