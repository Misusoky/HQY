const DDAPI='https://ddtnew.com/v1/chat/completions';
const OFFICIAL='https://api.deepseek.com/v1/chat/completions';
const HAIKU55='claude-haiku-5-5', HAIKU45='claude-haiku-4-5', DEEPSEEK='deepseek-flash';
const unavailableCodes=new Set(['model_not_found','no_available_channel','no_channel_available','channel_not_found']);
const filterCodes=new Set(['content_filter','content_policy_violation','safety_violation']);
const safeId=v=>typeof v==='string'&&/^[a-zA-Z0-9_.-]{1,160}$/.test(v)?v:null;
const key=v=>typeof v==='string'&&/^[!-~]+$/.test(v.trim())?v.trim():null;
const on=()=>performance.now();

async function attempt(fetcher,model,secret,url,payload,ms,wallClock){
  if(!secret||ms<=0)return null;
  const startedAt=wallClock(), startedMonotonic=on(), ctrl=new AbortController();
  let timer,status,providerId,usage;
  const result=(outcome,data)=>({model,startedAt,elapsedMs:Math.max(0,Math.round(on()-startedMonotonic)),status,providerId,usage,outcome,...(data?{data}:{})});
  const cutoff=new Promise(resolve=>{
    timer=setTimeout(()=>{
      resolve(result('timeout'));
      ctrl.abort();
    },ms);
  });
  const request=(async()=>{
    try{
      const response=await fetcher(url,{method:'POST',redirect:'manual',signal:ctrl.signal,
        headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},
        body:JSON.stringify({...payload,model})});
      status=response.status;
      providerId=safeId(response.headers.get('x-request-id')??response.headers.get('new-api-request-id'));
      if(status>=300&&status<400)return result('unavailable');
      let body;try{body=JSON.parse(await response.text())}catch{return result(response.ok?'invalid_response':'upstream_error')}
      if(ctrl.signal.aborted)return result('timeout');
      providerId=safeId(body?.id)??providerId;
      usage=body?.usage;
      const code=body?.error?.code;
      const choice=body?.choices?.[0];
      if(filterCodes.has(code)||choice?.finish_reason==='content_filter'||choice?.message?.refusal)
        return result('filtered');
      if(!response.ok||body?.error){
        if(code==='context_length_exceeded'||code==='input_too_long')return result('context_limit');
        if(!usage&&(unavailableCodes.has(code)||(model===DEEPSEEK&&[401,402,422,429].includes(status)&&!!body?.error)))return result('not_admitted');
        return result('upstream_error');
      }
      const content=choice?.message?.content;
      if(typeof content==='string'&&!content.trim())return result('empty');
      if((typeof content==='string'&&content.trim())||(Array.isArray(content)&&
        content.some(part=>typeof part?.text==='string'&&part.text.trim())))
        return result('generated',body);
      return result('invalid_response');
    }catch{return result(ctrl.signal.aborted?'timeout':'network_error')}
  })();
  try{return await Promise.race([cutoff,request])}finally{clearTimeout(timer)}
}

/** Run at most one request to each model. Provider-attempt metadata is for server accounting only. */
export async function routeTrial({ upstream, relayKey, deepSeekKey, relayBody, deepSeekBody,
  relayMs=12_000, reserve45Ms=3_000, officialMs=25_000, reserveAttempt, monotonic=on, wallClock=Date.now }){
  const relay=key(relayKey), official=key(deepSeekKey), attempts=[];
  const cutoff=monotonic()+relayMs;
  const take=async(model,secret,url,payload,ms)=>{
    if(!secret||ms<=0)return null;
    // Only the attempt about to start needs a new hold. A failed reserve is terminal.
    if(attempts.length&&reserveAttempt&&!await reserveAttempt(attempts))return {outcome:'budget',attempts};
    const item=await attempt(upstream,model,secret,url,payload,ms,wallClock);
    if(item){const {data,...meta}=item;attempts.push(meta);
      if(item.outcome==='generated')return {outcome:'generated',model,data,attempts};
      if(item.outcome==='filtered'||item.outcome==='context_limit')return {outcome:item.outcome,model,attempts};
    }
    return null;
  };
  if(relay){
    const shares=reserve45Ms>0&&reserve45Ms<relayMs?reserve45Ms:relayMs/4;
    const primary=await take(HAIKU55,relay,DDAPI,relayBody,Math.max(0,cutoff-monotonic()));
    if(primary)return primary;
    const remaining=cutoff-monotonic();
    if(attempts.at(-1)?.outcome!=='timeout'&&remaining>=shares){
      const backup=await take(HAIKU45,relay,DDAPI,relayBody,remaining);
      if(backup)return backup;
    }
  }
  return await take(DEEPSEEK,official,OFFICIAL,deepSeekBody,officialMs)??{outcome:'failed',attempts};
}
