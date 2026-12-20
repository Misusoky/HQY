/* Isolated dev ink ledger, never shared with the public trial or provider billing. */
const HOST='dev.hongqiangyin-preview.pages.dev', COOKIE='__Host-hqy_dev_ink';
const SLOTS=4, DAILY=1_000_000, TOTAL=6_000_000, DAY=86400_000, TTL=3*DAY, MAX_BODY=140_000;
const BEIJING=8*3_600_000, HEADROOM=8192;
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
const totalSql='COALESCE((SELECT SUM(charge) FROM dev_ink_calls),0)';
const passSql='COALESCE((SELECT SUM(charge) FROM dev_ink_calls WHERE pass_id=? AND created_at>=?),0)';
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
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
  try{
    const r=await upstream(URLS[ink],{method:'POST',redirect:'manual',signal:ctrl.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({...body,model})});
    if(r.status>=300&&r.status<400)return {status:r.status,outcome:'unknown'};
    let data=null;try{data=await r.json()}catch{}
    const providerId=idSafe(data?.id)||idSafe(r.headers.get('x-request-id'))||idSafe(r.headers.get('new-api-request-id'));
    const code=String(data?.error?.code||'');
    // Narrow pre-admission failures only. Rate limits, timeout, format errors and missing usage never trigger a second charge.
    const unavailable=!r.ok&&!data?.usage&&([400,404,503].includes(r.status))&&['model_not_found','no_available_channel','no_channel_available','channel_not_found'].includes(code);
    return {status:r.status,data,providerId,outcome:r.ok&&Array.isArray(data?.choices)?'generated':unavailable?'not_admitted':'unknown'};
  }catch{return {status:502,outcome:ctrl.signal.aborted?'timeout':'unknown'}}finally{clearTimeout(timer)}
}
export async function handleTrial({request,env},upstream=(...a)=>fetch(...a),clock=()=>Date.now()){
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
      const remaining=row.active?Math.max(0,Math.min(DAILY-row.used,pool)):null;
      return json({available:true,enabledInkTypes,devMetered:true,active:!!row.active,eligible:!row.active&&pool>0&&row.seats<SLOTS,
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
    if(action!=='chat')return err('没有这个试玩入口',404);
    if(!id)return noInk();
    const requestBody=await read(request),b=requestBody?.body;
    if(!Array.isArray(b?.messages)||!b.messages.length||b.messages.length>80||b.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m?.content!=='string'))return err('这次剧情请求的格式不对，未扣内测笔墨。',400);
    if(b.inkType!=null&&!['hui','songyan'].includes(b.inkType))return err('内测笔墨类型无效。',400);
    const ink=keys.songyan?'songyan':'hui'; // 兼容旧页面请求，内置优先松烟墨
    const messages=b.messages.map(({role,content})=>({role,content}));
    if(ink==='songyan'&&messages.at(-1).role!=='user')return err('松烟墨这次无法接话，未扣内测笔墨。',400);
    const max_tokens=Math.min(2300,Math.max(64,Math.trunc(Number(b.max_tokens)||1800)));
    const reserve=(requestBody.size+HEADROOM)*2+max_tokens*8;
    const callId=crypto.randomUUID();
    const row=await db.prepare(`INSERT INTO dev_ink_calls(id,pass_id,ink_type,created_at,charge)
       SELECT ?,?,?,?,? FROM dev_ink_passes WHERE id=? AND expires_at>? AND ${passSql}+?<=? AND ${totalSql}+?<=? RETURNING id`)
      .bind(callId,id,ink,now,reserve,id,now,id,today,reserve,DAILY,reserve,TOTAL).first();
    if(!row)return noInk();
    const core={messages,max_tokens,stream:false};
    const deepSeekBody={...core,temperature:.75,thinking:{type:'disabled'},...(b.response_format?.type==='json_object'?{response_format:{type:'json_object'}}:{})};
    let routedInk=ink,model=MODELS[ink],res=await invoke(upstream,{ink,model,key:keys[ink],body:ink==='hui'?deepSeekBody:core});
    if(ink==='songyan'&&res.outcome==='not_admitted'){
      model='claude-haiku-4-5';
      res=await invoke(upstream,{ink,model,key:keys[ink],body:core});
    }
    if(ink==='songyan'&&res.outcome==='not_admitted'&&keys.hui){
      routedInk='hui';model=MODELS.hui;
      res=await invoke(upstream,{ink:routedInk,model,key:keys.hui,body:deepSeekBody});
    }
    const u=usageOf(res.data?.usage);
    // Internal games use the same usage scale for both models; future retail discounts and actual DDTokens charges are separate.
    const amount=meteredCost(res.data?.usage,now,routedInk);
    const charge=amount!==null?Math.min(reserve,amount):res.outcome==='not_admitted'?0:reserve;
    try{await db.prepare('UPDATE dev_ink_calls SET outcome=?,model=?,provider_id=?,input_tokens=?,output_tokens=?,cache_read=?,cache_write=?,charge=? WHERE id=?').bind(res.outcome,model,res.providerId??null,u.input,u.output,u.read,u.write,charge,callId).run()}catch{/* An unverified outcome keeps the reservation. */}
    if(res.outcome!=='generated')return err('笔墨暂未回应。可以稍后重试，或在 API 设置使用自己的接口。',502);
    return json({choices:res.data.choices,usage:res.data.usage,model});
  }catch{return err('内测笔墨暂时不可用，原档不受影响。',503)}
}
export const onRequest=ctx=>handleTrial(ctx);
