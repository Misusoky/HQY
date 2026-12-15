const MODEL = 'deepseek-flash';
const LIMIT = 3_000_000; // millionths of CNY, not client-facing credit
const TOTAL = 30_000_000; // shared spending ceiling; independent of individual credit
const SLOTS = 100;
// Limits are budget-derived, not a smaller independent cap on game requests.
const INPUT_RATE = 2, OUTPUT_RATE = 8, HEADROOM = 8192;
const MAX_AFFORDABLE_BODY = Math.floor((LIMIT-OUTPUT_RATE)/INPUT_RATE)-HEADROOM;
const COOKIE = '__Host-hqy_trial';
const enc = new TextEncoder();
const json = (obj,status=200,extra={}) => new Response(JSON.stringify(obj),{
  status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...extra}
});
const error = (message,status) => json({message},status);
const exhausted = () => error('本轮试玩额度已用完。原档仍在，可在设置里换成自己的 API 继续。',429);
const cookie = (request) => request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hqy_trial=([a-f0-9]{64})(?:;|$)/)?.[1];
async function digest(s) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function read(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const dec = new TextDecoder('utf-8',{fatal:true});
  let size = 0, text = '';
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_AFFORDABLE_BODY) { await reader.cancel().catch(()=>{}); return {unaffordable:true}; }
      text += dec.decode(value,{stream:true});
    }
    return {body:JSON.parse(text+dec.decode()),size};
  } catch { return null; }
}
export async function handleTrial({request,env},upstream=(...args)=>fetch(...args)) {
  try {
    if (new URL(request.url).hostname !== 'hongqiangyin-preview.pages.dev' ||
        env.TRIAL_ENABLED !== '1' || !env.TRIAL_DB || !env.DEEPSEEK_API_KEY) return json({available:false},503);
    const apiKey=String(env.DEEPSEEK_API_KEY).trim();
    if (!/^[\x21-\x7e]+$/.test(apiKey)) return json({message:'内测试玩密钥格式不正确。',upstreamStatus:'key_format'},503);
    const db=env.TRIAL_DB, url=new URL(request.url), action=url.pathname.split('/').pop(), now=Date.now();
    const token=cookie(request), id=token ? await digest(token) : null;
    const pass=id ? await db.prepare('SELECT id, expires_at FROM trial_passes WHERE id=?').bind(id).first() : null;
    if (action==='status' && request.method==='GET') {
      await db.prepare('SELECT id FROM trial_passes LIMIT 1').first();
      const active=!!pass&&pass.expires_at>now;
      const ledger=await db.prepare('SELECT COUNT(*) AS passes FROM trial_passes').first();
      const spent=active ? await db.prepare('SELECT COALESCE(SUM(cost),0) AS cost FROM trial_calls WHERE pass_id=?').bind(id).first() : null;
      const total=await db.prepare('SELECT COALESCE(SUM(cost),0) AS cost FROM trial_calls').first();
      const shared=TOTAL-(total?.cost||0);
      return json({available:true,active,eligible:!pass&&ledger.passes<SLOTS&&shared>0,budget:LIMIT,
        remaining:active?Math.max(0,Math.min(LIMIT-(spent?.cost||0),shared)):null});
    }
    if (request.method!=='POST' || request.headers.get('origin')!==url.origin ||
        !request.headers.get('content-type')?.startsWith('application/json')) return error('请求无效',403);
    if (action==='start') {
      if (pass) return pass.expires_at>now ? json({active:true}) : exhausted();
      const raw=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
      const expires=now+30*86400_000;
      const row=await db.prepare('INSERT INTO trial_passes(id,created_at,expires_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM trial_passes) < ? RETURNING id')
        .bind(await digest(raw),now,expires,SLOTS).first();
      if (!row) return error('本轮试玩名额已领完。你仍可填写自己的 API 开始。',429);
      return json({active:true},200,{'set-cookie':COOKIE+'='+raw+'; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict'});
    }
    if (action!=='chat') return error('没有这个试玩入口',404);
    if (!pass || pass.expires_at<=now) return exhausted();
    const input=await read(request);
    if(input?.unaffordable)return error('这次需要携带的剧情记录超过可用试玩预算，未扣额度。可在设置里换用自己的 API 继续原档。',429);
    if (!input || !Array.isArray(input.body?.messages) || !input.body.messages.length ||
        input.body.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m?.content!=='string'))
      return error('这次剧情请求的格式不对，未消耗试玩额度。可回到上一页再试。',400);
    const messages=input.body.messages.map(({role,content})=>({role,content}));
    const inputReserve=(input.size+HEADROOM)*INPUT_RATE;
    const requested=Number(input.body.max_tokens);
    const maxTokens=Math.min(Math.max(1,Math.trunc(Number.isFinite(requested)&&requested>0?requested:4096)),
      Math.floor((LIMIT-inputReserve)/OUTPUT_RATE));
    if(maxTokens<1)return exhausted();
    // Conservative reservation at current published peak price: CNY 2/M input, 8/M output.
    // UTF-8 bytes plus protocol headroom; unknown outcomes keep the reservation.
    const reserve=inputReserve+maxTokens*OUTPUT_RATE;
    const callId=crypto.randomUUID();
    const row=await db.prepare(`INSERT INTO trial_calls(id,pass_id,cost,created_at)
      SELECT ?,?,?,? WHERE
        COALESCE((SELECT SUM(cost) FROM trial_calls WHERE pass_id=?),0)+? <= ? AND
        COALESCE((SELECT SUM(cost) FROM trial_calls),0)+? <= ?
      RETURNING id`).bind(callId,id,reserve,now,id,reserve,LIMIT,reserve,TOTAL).first();
    if (!row) return exhausted();
    const payload={model:MODEL,messages,max_tokens:maxTokens,temperature:0.75,stream:false,thinking:{type:'disabled'}};
    if (input.body.response_format?.type==='json_object') payload.response_format={type:'json_object'};
    let result, phase='request';
    const ctrl=new AbortController();
    const timeout=setTimeout(()=>ctrl.abort(),55_000);
    try {
      const res=await upstream('https://api.deepseek.com/v1/chat/completions',{
        method:'POST',redirect:'manual',signal:ctrl.signal,
        headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
        body:JSON.stringify(payload)
      });
      if (res.status>=300 && res.status<400) {
        const location=res.headers.get('location');
        let destination='unavailable';
        try {
          const redirected=new URL(location,'https://api.deepseek.com');
          destination=redirected.hostname==='api.deepseek.com'?'same_host':
            /(^|\.)deepseek\.com$/.test(redirected.hostname)?'deepseek_host':
            /cloudflare|workers\.dev/.test(redirected.hostname)?'cloudflare_host':'other_host';
        } catch {}
        return json({message:'模型接口返回了跳转，试玩已停在此步。',upstreamStatus:res.status,destination},502);
      }
      if (!res.ok) return json({message:'模型暂时没有回应，请稍后再试。',upstreamStatus:res.status},502);
      phase='response';
      result=await res.json();
    } catch(e) { const detail=String(e?.message||''); const cause=/redirect/i.test(detail)?'redirect':/ByteString|invalid header|invalid character/i.test(detail)?'key_format':/invocation|this reference/i.test(detail)?'invocation':/DNS|resolve/i.test(detail)?'dns':/TLS|certificate|SSL/i.test(detail)?'tls':/connection|socket|reset/i.test(detail)?'connection':/subrequest|egress|outbound/i.test(detail)?'egress':/internal/i.test(detail)?'internal':'network'; return json({message:'模型暂时没有回应，请稍后再试。',upstreamStatus:ctrl.signal.aborted?'timeout':phase==='response'?'invalid_response':cause},502); }
    finally { clearTimeout(timeout); }
    const u=result?.usage, p=u?.prompt_tokens, c=u?.completion_tokens;
    if (Number.isSafeInteger(p)&&p>=0&&Number.isSafeInteger(c)&&c>=0) {
      await db.prepare('UPDATE trial_calls SET cost=? WHERE id=?').bind(Math.max(100,p*INPUT_RATE+c*OUTPUT_RATE),callId).run();
    }
    if (!Array.isArray(result?.choices)) return error('模型暂时没有回应，请稍后再试。',502);
    const measured=await db.prepare('SELECT COALESCE(SUM(cost),0) AS cost FROM trial_calls WHERE pass_id=?').bind(id).first();
    return json({choices:result.choices,usage:u,model:MODEL},200,{'x-hqy-trial-ended':measured?.cost>=LIMIT?'1':'0'});
  } catch { return error('试玩目前不可用，请稍后再试，或使用自己的 API。',503); }
}
export const onRequest=ctx=>handleTrial(ctx);
