import {inkQuote,inkReservation} from '../../_lib/ink-tariff.mjs';
import {routeTrial} from '../../_lib/trial-route.mjs';
import {paidInkConfig,paidBalanceSql,paidHoldSql,redeemPaidInk,issueInkRecovery,recoverInk} from '../../_lib/paid-ink.mjs';
const MODEL = 'deepseek-flash';
const LIMIT = 1_000_000; // 1,000 笔墨; storage is in millionths of CNY
const SURVEY_REWARD = 1_000_000;
const TOTAL = 100_000_000; // cumulative shared budget, in microyuan
const DAY = 86_400_000, BEIJING = 8*3_600_000;
const REFILL_END = Date.parse('2027-01-01T00:00:00+08:00');
const dayStart = now => Math.floor((Math.min(now,REFILL_END-1)+BEIJING)/DAY)*DAY-BEIJING;
const inkOf = cost => Math.max(0,Math.floor(cost/1000));
// Only the shared budget uses the verified provider baseline. Personal ink still
// derives from the original per-player rows and the current day/reward rules.
const poolTotal = `COALESCE(
  (SELECT provider_micros+since_micros FROM trial_pool_reconciliation WHERE id=1),
  (SELECT cost FROM trial_pool_totals WHERE id=1))`;
const uuid = x => typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)?x:null;
// For v2, trial_calls.cost remains the player debit. The singleton adjusts the
// old shared rollup by the difference between provider holds and settled debits.
const freeOnly=paid=>paid?' AND NOT EXISTS(SELECT 1 FROM trial_paid_ink_calls pc WHERE pc.call_id=c.id)':'';
const dailySql=paid=>`SELECT SUM(c.cost) FROM trial_calls c WHERE c.pass_id=? AND c.created_at>=? AND c.cost<>0${freeOnly(paid)}`;
const earnedSql=paid=>`SELECT ? - COALESCE((SELECT SUM(c.cost) FROM trial_calls c WHERE c.pass_id=s.pass_id AND c.created_at>=s.reward_day AND c.cost<>0${freeOnly(paid)}),0) FROM trial_surveys s WHERE s.pass_id=?`;
const balanceSql=(pool,paid)=>`SELECT
  COALESCE((${dailySql(paid)}),0) AS daily,
  COALESCE((${earnedSql(paid)}),0) AS carried,
  EXISTS(SELECT 1 FROM trial_surveys WHERE pass_id=?) AS answered,
  ${pool} AS total`;
const balanceBindings = (id,today) => [id,today,LIMIT+SURVEY_REWARD,id,id];
const personalBalance = row => Math.max(0,LIMIT-row.daily,row.carried);
const cleanAnswer = value => typeof value==='string'?value.trim():'';
// Burst protection is independent from lifetime admissions; old passes never fill it.
const GRANT_BURST = 120, GRANT_WINDOW = 60_000;
const MAX_EMERGENCY_SNAPSHOT = 100; // shape of the historical snapshot, not an admission cap
const recentGrantsSql = `(SELECT COUNT(*) FROM
  (SELECT created_at FROM trial_passes ORDER BY rowid DESC LIMIT ${GRANT_BURST})
  WHERE created_at > ?)`;
// Limits are budget-derived, not a smaller independent cap on game requests.
const INPUT_RATE = 2, OUTPUT_RATE = 8, HEADROOM = 8192;
// DeepSeek CN Flash list price: weekends and statutory holidays are off-peak.
// This trial stops granting at New Year; keep the calendar explicit for carried passes.
const PRICE_CALENDAR_END = Date.parse('2027-01-31T00:00:00+08:00');
const CN_NEW_YEAR = new Set(['2027-01-01','2027-01-02','2027-01-03']);
function isOffPeak(now){
  if(now >= PRICE_CALENDAR_END)return false; // Conservative once the verified window ends.
  const bj=new Date(now+BEIJING),day=bj.getUTCDay(),hour=bj.getUTCHours();
  return day===0||day===6||CN_NEW_YEAR.has(bj.toISOString().slice(0,10))||
    !((hour>=9&&hour<12)||(hour>=14&&hour<18));
}
function completedCost(usage,at){
  const input=usage?.prompt_tokens,output=usage?.completion_tokens;
  const miss=usage?.prompt_cache_miss_tokens;
  const reported=usage?.prompt_cache_hit_tokens??usage?.prompt_tokens_details?.cached_tokens;
  const seen=reported??(Number.isSafeInteger(input)&&Number.isSafeInteger(miss)?input-miss:0);
  if(![input,output,seen].every(Number.isSafeInteger)||input<0||output<0||seen<0||seen>input||
    (miss!=null&&(!Number.isSafeInteger(miss)||miss!==input-seen)))return null;
  const uncached=input-seen,offPeak=isOffPeak(at);
  // Nanoyuan records the exact published-rate product; existing quota units are microyuan.
  const nano=(uncached*2000+seen*40+output*8000)/(offPeak?2:1);
  if(!Number.isSafeInteger(nano))return null;
  return {nano,micro:Math.ceil(nano/1000),cached:seen,uncached,output,cacheKnown:reported!=null||miss!=null,band:offPeak?'off_peak':'peak'};
}
function relayUsage(u){
  const c=u?.billing_usage?.claude_usage;
  if(c){
    const cached=c.cache_read_input_tokens??0;
    return {prompt_tokens:(c.input_tokens??NaN)+(c.cache_creation_input_tokens??0)+cached,
      prompt_cache_hit_tokens:cached,completion_tokens:c.output_tokens};
  }
  return {prompt_tokens:u?.prompt_tokens,completion_tokens:u?.completion_tokens,
    prompt_cache_hit_tokens:u?.prompt_cache_hit_tokens??u?.prompt_tokens_details?.cached_tokens??0};
}
// Estimated relay prices are calibrated against the provider's observed invoices.
const RELAY_UNKNOWN_MICROS=3000, DIRECT_UNKNOWN_MICROS=4200;
function providerAttemptCost(a, ceiling){
  const official=a.model===MODEL;
  const normalized=official?a.usage:relayUsage(a.usage);
  const cost=completedCost(normalized,a.startedAt);
  if(cost){
    return {hold:official?cost.micro:Math.ceil(cost.uncached*2+cost.cached*.04+cost.output*8),
      costBasis:official&&cost.cacheKnown?'official_usage':'usage_estimate',cost};
  }
  if(a.outcome==='not_admitted')return {hold:0,costBasis:'not_admitted',cost:null};
  const average=official?DIRECT_UNKNOWN_MICROS:RELAY_UNKNOWN_MICROS;
  return {hold:Math.min(ceiling,Math.max(average,Math.ceil(ceiling*.03))),costBasis:'usage_missing_estimate',cost:null};
}
let lastSweepAt=0;
async function settleInterrupted(db,now){
  if(now>=lastSweepAt&&now-lastSweepAt<60_000)return;
  lastSweepAt=now;
  const estimate='MIN(hold,MAX(10000,CAST((hold+19)/20 AS INTEGER)))';
  await db.prepare(`UPDATE trial_ink_receipts SET hold=${estimate},
    attempts=json_array(json_object('model',NULL,'outcome','interrupted','at',created_at,'hold',${estimate},'costBasis','interrupted_estimate'))
    WHERE call_id IN(SELECT call_id FROM trial_ink_receipts WHERE attempts='[]' AND created_at<? AND settled=0 AND quote=0 ORDER BY created_at LIMIT 50)`)
    .bind(now-600_000).run();
}
async function settleReceipt(db,id,actionId,receipt,now){
  const found=()=>db.prepare('SELECT quote FROM trial_ink_receipts WHERE pass_id=? AND action_id=? AND settled=1').bind(id,actionId).first();
  const existing=await found();
  if(existing)return json({settled:true,inkCharge:existing.quote/1000});
  const settled=await db.prepare(`UPDATE OR IGNORE trial_ink_receipts SET settled=1
    WHERE call_id=? AND pass_id=? AND action_id=? AND quote>0 AND created_at>=?
    AND NOT EXISTS(SELECT 1 FROM trial_ink_receipts r2 WHERE r2.pass_id=? AND r2.action_id=? AND r2.settled=1)
    RETURNING quote`).bind(receipt,id,actionId,now-600_000,id,actionId).first();
  const winner=settled||await found();
  return winner?json({settled:true,inkCharge:winner.quote/1000}):error('这次笔墨回执已失效。',409);
}
async function recordBilling(db,callId,{outcome,at,providerId,status,usage}){
  const cost=outcome==='metered'?completedCost(usage,at):null;
  const record=cost||outcome!=='metered'?outcome:'unresolved';
  const insert=db.prepare(`INSERT INTO trial_call_billing
    (call_id,outcome,provider_id,provider_status,at_ms,price_band,cached_input,uncached_input,output,cost_nano)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(callId,record,typeof providerId==='string'?providerId.slice(0,160):null,
      status??null,at,cost?.band??null,cost?.cached??null,cost?.uncached??null,cost?.output??null,
      cost?.nano??(record==='not_admitted'?0:null));
  if(cost||record==='not_admitted'){
    await db.batch([db.prepare('UPDATE trial_calls SET cost=? WHERE id=?').bind(cost?.micro??0,callId),insert]);
  }else await insert.run(); // Unknown provider usage stays reserved, not counted as a verified bill.
}
const MAX_AFFORDABLE_BODY = Math.floor((LIMIT-OUTPUT_RATE)/INPUT_RATE)-HEADROOM;
const EMERGENCY_END = Date.parse('2026-12-20T08:15:00+08:00');
// Encrypted Pages binding contains concatenated, already-hashed existing pass IDs.
// This switch never issues a new pass and expires automatically.
let cachedEmergency;
function emergencyPasses(env,now){
  const packed=env.TRIAL_EMERGENCY_PASSES;
  if(now>=EMERGENCY_END||typeof packed!=='string'||!packed||packed.length>4300)return null;
  if(cachedEmergency?.packed===packed)return cachedEmergency.ids;
  try {
    const bytes=atob(packed);
    if(!bytes.length||bytes.length%32||bytes.length>32*MAX_EMERGENCY_SNAPSHOT)return null;
    const ids=new Set();
    for(let i=0;i<bytes.length;i+=32){
      ids.add(Array.from(bytes.slice(i,i+32),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join(''));
    }
    if(ids.size!==bytes.length/32)return null;
    cachedEmergency={packed,ids};
    return ids;
  } catch { return null; }
}
const emergencyHeaders={'x-hqy-trial-accounting':'paused-existing-passes-v1'};
const COOKIE = '__Host-hqy_trial';
const EMERGENCY_COOKIE = '__Host-hqy_trial_proof';
const hexBytes = s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hexString = a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
function emergencyKey(env){
  const hex=env.TRIAL_EMERGENCY_SIGN_KEY;
  if(typeof hex!=='string'||!/^[a-f0-9]{64}$/.test(hex))return null;
  return crypto.subtle.importKey('raw',hexBytes(hex),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
const proofData = token => enc.encode('hqy-emergency-pass:'+EMERGENCY_END+':'+token);
const proofCookie = request => request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hqy_trial_proof=([a-f0-9]{64})(?:;|$)/)?.[1];
const cookieAttrs = '; Path=/; HttpOnly; Secure; SameSite=Strict';
const enc = new TextEncoder();
const json = (obj,status=200,extra={}) => new Response(JSON.stringify(obj),{
  status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...extra}
});
const error = (message,status) => json({message},status);
// This code is only returned before reserving or sending a model request.
const inkUnavailable = message => json({message,code:'ink_unavailable'},429);
const depleted = now => inkUnavailable(now<REFILL_END
  ? '今天的笔墨不足。明天零点（北京时间）补充；原档还在，也可在设置里使用自己的接口继续。'
  : '这轮笔墨补充已结束。原档还在，可在设置里使用自己的接口继续。');
const poolEmpty = () => inkUnavailable('本轮共享笔墨已用完。原档还在，可在设置里使用自己的接口继续。');
const noPass = () => inkUnavailable('当前没有可用的笔墨资格。原档还在，可在设置里使用自己的接口继续。');
const cookie = (request) => request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hqy_trial=([a-f0-9]{64})(?:;|$)/)?.[1];
async function digest(s) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function read(request, maxBytes=MAX_AFFORDABLE_BODY) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const dec = new TextDecoder('utf-8',{fatal:true});
  let size = 0, text = '';
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel().catch(()=>{}); return {unaffordable:true}; }
      text += dec.decode(value,{stream:true});
    }
    return {body:JSON.parse(text+dec.decode()),size};
  } catch { return null; }
}
export async function handleTrial({request,env},upstream=(...args)=>fetch(...args), clock=()=>Date.now(),routing={}) {
  try {
    if (new URL(request.url).hostname !== 'hongqiangyin-preview.pages.dev' ||
        env.TRIAL_ENABLED !== '1' || !env.TRIAL_DB || !env.DEEPSEEK_API_KEY) return json({available:false},503);
    const apiKey=String(env.DEEPSEEK_API_KEY).trim();
    if (!/^[\x21-\x7e]+$/.test(apiKey)) return json({message:'内测试玩密钥格式不正确。',upstreamStatus:'key_format'},503);
    const db=env.TRIAL_DB, url=new URL(request.url), action=url.pathname.split('/').pop(), now=clock(), today=dayStart(now);
    const token=cookie(request), id=token ? await digest(token) : null;
    const cachedPasses=emergencyPasses(env,now);
    const paused=!!cachedPasses;
    // Fail closed to the old route until the production smoke test has passed.
    let rollout=null;
    if(!paused){
      rollout=await db.prepare('SELECT enabled, pilot=? AS is_pilot FROM trial_ink_rollout WHERE id=1').bind(id).first();
    }
    const useLedger=!!rollout;
    if(useLedger&&id&&(action==='status'||action==='chat')){
      try{await settleInterrupted(db,now)}catch{lastSweepAt=now}
    }
    const metered=useLedger&&(rollout.enabled===1||rollout.is_pilot===1);
    const paid=useLedger?await paidInkConfig(db):null;
    const redemptionOpen=useLedger&&rollout.enabled===1&&!paused&&paid?.enabled===1&&paid.provider_cap>0;
    const poolTotalSql=useLedger?`(${poolTotal}+COALESCE((SELECT adjustment FROM trial_ink_pool WHERE id=1),0)${paid?'-'+paidHoldSql:''}-COALESCE((SELECT SUM(credit_micros-MAX(billed_upper_micros-held_micros,0)) FROM trial_pool_invoice_reconciliation),0))`:poolTotal;
    const selectBalance=balanceSql(poolTotalSql,paid);
    const paidOnly=paid&&id?!!(await db.prepare('SELECT pass_id FROM trial_paid_ink_only_passes WHERE pass_id=?').bind(id).first()):false;

    const paidBalance=async()=>paid&&id?(await db.prepare(`SELECT ${paidBalanceSql('?')} AS balance`).bind(id,id).first()).balance:0;
    const proof=paused&&token?proofCookie(request):null;
    const newGrantConfigured=paused&&typeof env.TRIAL_EMERGENCY_SIGN_KEY==='string'&&/^[a-f0-9]{64}$/.test(env.TRIAL_EMERGENCY_SIGN_KEY);
    const emergencyActive=paused&&(cachedPasses.has(id)||
      (proof&&newGrantConfigured&&await crypto.subtle.verify('HMAC',await emergencyKey(env),hexBytes(proof),proofData(token))));
    const mayClaim=newGrantConfigured;
    const pausedEntry=()=>inkUnavailable('暂缓领取新的试玩笔墨。已领过的玩家可以照常使用。');
    const bill=async (...args)=>{ if(!paused)await recordBilling(db,...args); };
    if (action==='status' && request.method==='GET') {
      if(paused)return json({available:true,active:!!emergencyActive,eligible:!emergencyActive&&mayClaim,accountingPaused:true,
        budget:null,remaining:null,ink:null,inkLimit:null,surveyAnswered:false,poolExhausted:false,
        replenishes:false,nextRefillAt:null,resumesAt:EMERGENCY_END},200,{...emergencyHeaders,'x-hqy-trial-admission':'open-v1'});
      const pass=id ? await db.prepare('SELECT id, expires_at FROM trial_passes WHERE id=?').bind(id).first() : null;
      const active=!!pass&&pass.expires_at>now;
      const freeBalance=active&&!paidOnly;
      const remaining=freeBalance
        ? await db.prepare(selectBalance).bind(...balanceBindings(id,today)).first()
        : await db.prepare(`SELECT ${poolTotalSql} AS total, EXISTS(SELECT 1 FROM trial_surveys WHERE pass_id=?) AS answered`).bind(id).first();
      if(!Number.isSafeInteger(remaining?.total)||remaining.total<0)return json({available:false},503);
      const shared=Math.max(0,TOTAL-remaining.total);
      const purchased=active?await paidBalance():0;
      const left=active?(paidOnly?0:Math.max(0,Math.min(personalBalance(remaining),shared)))+purchased:null;
      const replenishes=now<REFILL_END;
      return json({available:true,inkV2:metered,sharedNotice:true,active,eligible:!active&&shared>0&&replenishes,
        budget:Math.max(LIMIT,left??0),remaining:left,ink:left===null?null:inkOf(left),inkLimit:Math.max(inkOf(LIMIT),inkOf(left??0)),surveyAnswered:!!remaining.answered,
        poolExhausted:shared===0&&purchased===0,replenishes,
        ...(paid?{purchasedInk:purchased/1000,redemptionOpen:!!redemptionOpen,recoveryAvailable:!!paid.provider_cap}:{}),
        nextRefillAt:shared>0&&today+DAY<REFILL_END?today+DAY:null},200,{'x-hqy-trial-accounting':'metered-v4','x-hqy-trial-ledger':'rolling-v1','x-hqy-trial-budget':'provider-baseline-v1','x-hqy-trial-release':'pool-20261223-relay-v6','x-hqy-trial-admission':'open-v1'});
    }
    if (request.method!=='POST' || request.headers.get('origin')!==url.origin ||
        !request.headers.get('content-type')?.startsWith('application/json')) return error('请求无效',403);
    if (action==='start') {
      if(paused){
        if(emergencyActive)return json({active:true},200,emergencyHeaders);
        if(!mayClaim)return pausedEntry();
        // Only first-time enrollment touches D1. Create
        // the regular pass now so the same cookie still works after emergency mode.
        const newToken=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
        const signed=hexString(await crypto.subtle.sign('HMAC',await emergencyKey(env),proofData(newToken)));
        let inserted;
        try {
          inserted=await db.prepare(`INSERT INTO trial_passes(id,created_at,expires_at)
            SELECT ?,?,? WHERE ${recentGrantsSql} < ?
            RETURNING id`).bind(await digest(newToken),now,now+30*DAY,now-GRANT_WINDOW,GRANT_BURST).first();
        } catch {
          return error('暂时领不到试玩，请稍后再试。',503);
        }
        if(!inserted)return error('刚才进入试玩的人比较多，请过一分钟再试。',429);
        const res=json({active:true},200,emergencyHeaders);
        res.headers.append('set-cookie',COOKIE+'='+newToken+cookieAttrs+'; Max-Age=2592000');
        res.headers.append('set-cookie',EMERGENCY_COOKIE+'='+signed+cookieAttrs+'; Max-Age='+Math.ceil((EMERGENCY_END-now)/1000));
        return res;
      }
      const pass=id ? await db.prepare('SELECT id, expires_at FROM trial_passes WHERE id=?').bind(id).first() : null;
      if (pass&&pass.expires_at>now) return json({active:true});
      if (now>=REFILL_END) return depleted(now);
      const raw=crypto.randomUUID()+crypto.randomUUID();
      const token=raw.replaceAll('-','');
      const expires=now+30*DAY;
      const row=await db.prepare(`INSERT INTO trial_passes(id,created_at,expires_at)
        SELECT ?,?,? WHERE ${recentGrantsSql} < ?
          AND ${poolTotalSql} < ?
        RETURNING id`).bind(await digest(token),now,expires,now-GRANT_WINDOW,GRANT_BURST,TOTAL).first();
      if (!row) return error('暂时领不到试玩笔墨，请稍后再试。也可在设置里使用自己的接口。',429);
      return json({active:true},200,{'set-cookie':COOKIE+'='+token+'; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict'});
    }
    if(action==='ink-recovery-new'){
      if(paused||!paid?.provider_cap||!id)return error('暂时不能生成找回码。',503);
      const recoveryKey=await issueInkRecovery(db,id,now);
      return recoveryKey?json({recoveryKey}):error('此浏览器没有可找回的已购笔墨。',409);
    }
    if(action==='ink-recover'){
      if(paused||!paid?.provider_cap)return error('暂时不能找回笔墨。',503);
      const input=(await read(request,512))?.body;
      const pass=id?await db.prepare('SELECT id FROM trial_passes WHERE id=? AND expires_at>?').bind(id,now).first():null;
      const recoveryToken=pass?null:(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const destination=pass?.id??await digest(recoveryToken);
      const won=await recoverInk(db,destination,input?.code,now,!!recoveryToken);
      return won?json({recovered:true},200,recoveryToken?{'set-cookie':COOKIE+'='+recoveryToken+cookieAttrs+'; Max-Age=2592000'}:{})
        :error('找回码无效、已用过，或原来的笔墨正在结算。',409);
    }
    if(action==='redeem'){
      if(!redemptionOpen)return error('兑换暂未开放。',503);
      const pass=id?await db.prepare('SELECT id FROM trial_passes WHERE id=? AND expires_at>?').bind(id,now).first():null;
      const packet=(await read(request,512))?.body;
      const newToken=pass?null:(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
      const destination=pass?.id??await digest(newToken);
      const receipt=await redeemPaidInk(db,destination,packet?.code,now,!!newToken);
      return receipt?json({redeemed:true,amount:receipt.amount/1000},200,newToken?
        {'set-cookie':COOKIE+'='+newToken+cookieAttrs+'; Max-Age=2592000'}:{})
        :error('兑换码无效或已使用。',409);
    }
    if (action==='survey') {
      if(paidOnly)return error('此浏览器没有可用的试玩问卷资格。',401);
      if(paused)return error('问卷暂时关闭，稍后可再填写。',503);
      if(!id)return noPass();
      const input=await read(request,12_000);
      const {stars,turn}=input?.body||{};
      const improve=cleanAnswer(input?.body?.improve), wish=cleanAnswer(input?.body?.wish);
      if(!Number.isSafeInteger(turn)||turn<4||!Number.isInteger(stars)||stars<1||stars>5||
        !improve||improve.length>1200||wish.length>1200)return error('请完成必填题，再提交问卷。',400);
      const pass=await db.prepare('SELECT id FROM trial_passes WHERE id=? AND expires_at>?').bind(id,now).first();
      if(!pass)return noPass();
      const row=await db.prepare(`INSERT INTO trial_surveys(pass_id,stars,improve,wish,created_at,reward_day)
        SELECT ?,?,?,?,?,? WHERE ?<? AND ${poolTotalSql} < ?
        ON CONFLICT(pass_id) DO NOTHING RETURNING pass_id`).bind(id,stars,improve,wish,now,today,now,REFILL_END,TOTAL).first();
      if(row)return json({submitted:true,reward:inkOf(SURVEY_REWARD)});
      if(await db.prepare('SELECT 1 FROM trial_surveys WHERE pass_id=?').bind(id).first())
        return json({submitted:true,reward:0});
      return inkUnavailable('本轮问卷奖励已结束。');
    }
    if(action==='notice'){
      if(!metered||!id)return json({show:false});
      if(rollout.enabled!==1)return json({show:false,pending:true});
      const won=await db.prepare(`INSERT INTO trial_ink_notice_seen(pass_id,opened_at)
        SELECT id,? FROM trial_passes WHERE id=? AND expires_at>?
        ON CONFLICT(pass_id) DO NOTHING RETURNING pass_id`).bind(now,id,now).first();
      return json({show:!!won});
    }
    if(action==='settle'&&useLedger&&id){
      const packet=(await read(request,512))?.body;
      const act=uuid(packet?.actionId),receipt=uuid(packet?.inkReceipt);
      return act&&receipt?settleReceipt(db,id,act,receipt,now):error('笔墨回执无效。',400);
    }
    if (action!=='chat') return error('没有这个试玩入口',404);
    if (!id || (paused&&!emergencyActive)) return noPass();
    const input=await read(request);
    if(input?.unaffordable)return error('这次需要携带的剧情记录超过可用笔墨，未扣笔墨。可在设置里换用自己的 API 继续原档。',429);
    if (!input || !Array.isArray(input.body?.messages) || !input.body.messages.length ||
        input.body.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m?.content!=='string'))
      return error('这次剧情请求的格式不对，未消耗笔墨。可回到上一页再试。',400);
    const messages=input.body.messages.map(({role,content})=>({role,content}));
    const inputReserve=(input.size+HEADROOM)*INPUT_RATE;
    const requested=Number(input.body.max_tokens);
    const desired=Math.max(1,Math.trunc(Number.isFinite(requested)&&requested>0?requested:4096));
    // Keep the output size the game asked for; only shrink unusually large requests
    // to fit a full personal day, not a nearly exhausted balance.
    const maxTokens=Math.min(desired,Math.floor((LIMIT-inputReserve)/OUTPUT_RATE));
    if(maxTokens<1)return depleted(now);
    // Reserve at peak price before the external request. Atomic checks cover parallel turns.
    const prefer=input.body.inkType==='songyan'?'songyan':'hui';
    if(metered&&input.body.inkType!=null&&!['hui','songyan'].includes(input.body.inkType))
      return error('请选择可用的笔墨。',400);
    const providerUnit=inputReserve+maxTokens*OUTPUT_RATE;
    const relayEnabled=metered&&prefer==='songyan'&&/^[!-~]+$/.test(String(env.DDTOKENS_API_KEY??'').trim());
    const reserve=relayEnabled?providerUnit*3:providerUnit;
    const actionId=metered?(input.body.actionId==null?crypto.randomUUID():uuid(input.body.actionId)):null;
    if(metered&&!actionId)return error('这次请求编号不对。',400);
    const callId=crypto.randomUUID();
    let reservedInk=0,paidReserved=0;
    const personalReserve=inkReservation(providerUnit,prefer);
    if (!paused) {
    const availableFree=`MAX(?-COALESCE((${dailySql(paid)}),0),COALESCE((${earnedSql(paid)}),0))`;
    const availableArgs=[LIMIT,id,today,LIMIT+SURVEY_REWARD,id];
    const pendingFree=`COALESCE((SELECT SUM(r.reserved) FROM trial_ink_receipts r
      WHERE r.pass_id=? AND r.created_at>=? AND r.settled=0
      AND (r.quote>0 OR r.attempts='[]') ${paid?'AND NOT EXISTS(SELECT 1 FROM trial_paid_ink_calls pc WHERE pc.call_id=r.call_id)':''}
      AND NOT EXISTS(SELECT 1 FROM trial_ink_receipts done WHERE done.pass_id=r.pass_id AND done.action_id=r.action_id AND done.settled=1)),0)`;
    const pendingArgs=[id,now-600_000];
    const admission=db.prepare(`INSERT INTO trial_calls(id,pass_id,cost,created_at)
      SELECT ?,?,?,? FROM trial_passes WHERE id=? AND expires_at>?
        AND ${availableFree}${metered?`-${pendingFree}`:''} >= ?
        AND ${poolTotalSql}+? <= ?
      RETURNING id`).bind(callId,id,metered?0:reserve,now,id,now,...availableArgs,...(metered?pendingArgs:[]),metered?1:reserve,reserve,TOTAL);
    let row;
    if(metered&&!paidOnly){
      const receipt=db.prepare(`INSERT INTO trial_ink_receipts(call_id,pass_id,action_id,created_at,quote,hold,reserved)
        SELECT id,?,?,?,0,?,MIN(?,MAX(0,${availableFree}-${pendingFree})) FROM trial_calls WHERE id=? RETURNING reserved`)
        .bind(id,actionId,now,reserve,personalReserve,...availableArgs,...pendingArgs,callId);
      const [admitted,r]=await db.batch([admission,receipt]);
      row=admitted?.results?.[0];
      reservedInk=r?.results?.[0]?.reserved??0;
    }else if(!paidOnly)row=await admission.first();
    if(!row&&metered&&paid?.provider_cap>0){
      // Paid work never consumes the free pool. One unsettled paid action per pass.
      // Reserve the provider worst-case estimate and at most the remaining paid ink.
      const start=db.prepare(`INSERT INTO trial_calls(id,pass_id,cost,created_at)
        SELECT ?,p.id,0,? FROM trial_passes p
        WHERE p.id=? AND p.expires_at>? AND ${paidBalanceSql('p.id')}>0
        AND ${paidHoldSql}+? <= (SELECT provider_cap FROM trial_paid_ink_config WHERE id=1)
        AND NOT EXISTS(SELECT 1 FROM trial_paid_ink_calls d JOIN trial_ink_receipts r ON r.call_id=d.call_id
          WHERE d.pass_id=p.id AND r.settled=0 AND r.created_at>=? AND (r.quote>0 OR r.attempts='[]')
          AND NOT EXISTS(SELECT 1 FROM trial_ink_receipts done WHERE done.pass_id=r.pass_id AND done.action_id=r.action_id AND done.settled=1))`)
        .bind(callId,now,id,now,reserve,now-600_000);
      const classify=db.prepare(`INSERT INTO trial_paid_ink_calls(call_id,pass_id,reserved)
        SELECT c.id,c.pass_id,MIN(?,${paidBalanceSql('c.pass_id')}) FROM trial_calls c WHERE c.id=? RETURNING reserved`).bind(personalReserve,callId);
      const addReceipt=db.prepare(`INSERT INTO trial_ink_receipts(call_id,pass_id,action_id,created_at,quote,hold,reserved)
        SELECT call_id,pass_id,?,?,0,?,reserved FROM trial_paid_ink_calls WHERE call_id=?`).bind(actionId,now,reserve,callId);
      const [,credit]=await db.batch([start,classify,addReceipt]);
      paidReserved=credit?.results?.[0]?.reserved??0;
      row=paidReserved?{id:callId}:null;
    }
    if (!row) {
      const latest=await db.prepare(`SELECT ${poolTotalSql} AS total, EXISTS(SELECT 1 FROM trial_passes WHERE id=? AND expires_at>?) AS active`)
        .bind(id,now).first();
      if(!latest.active)return noPass();
      return TOTAL-latest.total<reserve?poolEmpty():depleted(now);
    }
    }
    const payload={model:MODEL,messages,max_tokens:maxTokens,temperature:0.75,stream:false,thinking:{type:'disabled'}};
    if (input.body.response_format?.type==='json_object') payload.response_format={type:'json_object'};
    if(metered){
      const relayBody={messages,max_tokens:maxTokens,stream:false};
      const outcome=await routeTrial({...routing,upstream,wallClock:clock,relayKey:relayEnabled?env.DDTOKENS_API_KEY:'',deepSeekKey:apiKey,
        relayBody,deepSeekBody:payload});
      let reserveUsed=0;
      const attempts=outcome.attempts.map(a=>{
        const {hold,costBasis,cost}=providerAttemptCost(a,providerUnit);
        reserveUsed+=hold;
        return {model:a.model,status:a.status??null,id:a.providerId??null,at:a.startedAt,elapsedMs:a.elapsedMs,outcome:a.outcome,hold,costBasis,
          quotedAtKnownRate:costBasis==='official_usage',input:cost?.uncached??null,cache:cost?.cached??null,output:cost?.output??null};
      });
      const u=outcome.data?.usage;
      const quote=outcome.outcome==='generated'?(inkQuote(u,prefer)||inkReservation(attempts.at(-1)?.hold??0,prefer)):0;
      const charge=Math.min(paidReserved||reservedInk,quote);
      // Keep all provider holds, including abandoned attempts, out of personal balances.
      await db.prepare('UPDATE trial_ink_receipts SET attempts=?,quote=?,hold=?,reserved=? WHERE call_id=?')
        .bind(JSON.stringify(attempts),charge,reserveUsed,charge,callId).run();
      if(outcome.outcome!=='generated')return error('刚刚还在研墨，这次没扣笔墨。点「重试」继续聊吧～',502);
      if(!input.body.actionId&&charge)await settleReceipt(db,id,actionId,callId,clock());
      return json({choices:outcome.data.choices,usage:u,model:outcome.model,...(charge?{inkReceipt:callId,inkCharge:charge/1000}:{})});
    }
    let result, phase='request', status;
    const sentAt=clock();
    const ctrl=new AbortController();
    const timeout=setTimeout(()=>ctrl.abort(),55_000);
    try {
      const res=await upstream('https://api.deepseek.com/v1/chat/completions',{
        method:'POST',redirect:'manual',signal:ctrl.signal,
        headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
        body:JSON.stringify(payload)
      });
      status=res.status;
      if (res.status>=300 && res.status<400) {
        const location=res.headers.get('location');
        let destination='unavailable';
        try {
          const redirected=new URL(location,'https://api.deepseek.com');
          destination=redirected.hostname==='api.deepseek.com'?'same_host':
            /(^|\.)deepseek\.com$/.test(redirected.hostname)?'deepseek_host':
            /cloudflare|workers\.dev/.test(redirected.hostname)?'cloudflare_host':'other_host';
        } catch {}
        phase='billing';
        await bill(callId,{outcome:'unresolved',at:sentAt,status});
        return json({message:'模型接口返回了跳转，试玩已停在此步。',upstreamStatus:res.status,destination},502);
      }
      if(!res.ok){
        let body;try{body=await res.json()}catch{}
        // A blocked safety prompt can be an HTTP 400 and still have a bill; don't infer free.
        const outcome=completedCost(body?.usage,sentAt)?'metered':
          [401,402,422,429].includes(status)&&body?.error?'not_admitted':'unresolved';
        phase='billing';
        await bill(callId,{outcome,at:sentAt,status,usage:body?.usage,providerId:body?.id});
        return json({message:'模型暂时没有回应，请稍后再试。',upstreamStatus:status},502);
      }
      phase='response';
      result=await res.json();
    } catch(e) { if(phase==='billing')throw e; await bill(callId,{outcome:'unresolved',at:sentAt,status}); const detail=String(e?.message||''); const cause=/redirect/i.test(detail)?'redirect':/ByteString|invalid header|invalid character/i.test(detail)?'key_format':/invocation|this reference/i.test(detail)?'invocation':/DNS|resolve/i.test(detail)?'dns':/TLS|certificate|SSL/i.test(detail)?'tls':/connection|socket|reset/i.test(detail)?'connection':/subrequest|egress|outbound/i.test(detail)?'egress':/internal/i.test(detail)?'internal':'network'; return json({message:'模型暂时没有回应，请稍后再试。',upstreamStatus:ctrl.signal.aborted?'timeout':phase==='response'?'invalid_response':cause},502); }
    finally { clearTimeout(timeout); }
    const u=result?.usage;
    await bill(callId,{outcome:'metered',at:sentAt,status,usage:u,providerId:result?.id});
    if (!Array.isArray(result?.choices)) return error('模型暂时没有回应，请稍后再试。',502);
    if(paused)return json({choices:result.choices,usage:u,model:MODEL},200,emergencyHeaders);
    const measured=await db.prepare(selectBalance).bind(...balanceBindings(id,today)).first();
    return json({choices:result.choices,usage:u,model:MODEL},200,{'x-hqy-trial-ended':(personalBalance(measured)===0||measured.total>=TOTAL)?'1':'0'});
  } catch { return error('试玩目前不可用，请稍后再试，或使用自己的 API。',503); }
}
export const onRequest=ctx=>handleTrial(ctx);
