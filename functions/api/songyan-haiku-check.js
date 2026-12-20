// Temporary internal diagnostic; fixed synthetic prompt, scoped to dev, expires automatically.
const HOST='dev.hongqiangyin-preview.pages.dev', UNTIL=1797739809528, CHECK='e088a7bafb1c964e744fe9f08de000ebc648244cd826d95e950c914a8ec71e0b';
const resp=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
export const onRequest=async({request,env})=>{
 if(new URL(request.url).hostname!==HOST || !['POST','GET'].includes(request.method) || Date.now()>UNTIL) return new Response(null,{status:404});
 const auth=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!auth)return new Response(null,{status:404});
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(auth))),x=>x.toString(16).padStart(2,'0')).join('');
 if(sum!==CHECK)return new Response(null,{status:404});
 if(request.method==='GET')return resp({ready:true,binding:typeof env.DDTOKENS_API_KEY==='string'&&!!env.DDTOKENS_API_KEY.trim()});
 const key=String(env.DDTOKENS_API_KEY||'').trim();
 if(!/^[!-~]+$/.test(key))return resp({ok:false,reason:'binding_missing_or_invalid'},503);
 const model='claude-haiku-4-5', started=Date.now(), controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),110000);
 let upstreamStatus=null, phase='headers';
 try{
   const r=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:controller.signal,
     headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
     body:JSON.stringify({model,messages:[
       {role:'system',content:'你写虚构古风游戏的对白。只输出 JSON 对象，含一个字符串字段 dialogue。'},
       {role:'user',content:'虚构场景：曲水亭散席后，苏才人叫住李采女，借还书提起昨晚的雨。让苏才人说一句自然的对白，四十字以内。'}
     ],max_tokens:256,response_format:{type:'json_object'},stream:false})});
   const ms=Date.now()-started;const rid=r.headers.get('x-request-id')||r.headers.get('new-api-request-id')||r.headers.get('x-oneapi-request-id')||'';const requestId=/^[\w.-]{1,100}$/.test(rid)?rid:null;
   upstreamStatus=r.status; phase='body';
   if(!r.ok){
     let err;try{err=(await r.json())?.error}catch{}
     const raw=String(err?.code||err?.type||'')+' '+String(err?.message||'');
     const type=/model_not_found|no available channel|no channel|模型不存在|无可用渠道/i.test(raw)?'model_unavailable':/invalid_api_key|token_invalid|unauthorized|无效.*(令牌|密钥)/i.test(raw)?'auth_rejected':/quota|balance|额度|余额/i.test(raw)?'quota_or_balance':/rate_limit|too many requests|限流/i.test(raw)?'rate_limited':/upstream access forbidden/i.test(raw)?'upstream_access_forbidden':'unclassified';
     return resp({ok:false,upstreamStatus,errorType:type,requestId,ms:Date.now()-started},502);
   }
   const d=await r.json();let line;
   try{line=JSON.parse(d?.choices?.[0]?.message?.content)?.dialogue}catch{}
   return resp({upstreamStatus,requestId,ok:typeof line==='string'&&!!line.trim(),ms,reportedModel:typeof d.model==='string'&&/^[\w.\/-]{1,100}$/.test(d.model)?d.model:null,
    input:Number.isSafeInteger(d.usage?.prompt_tokens)?d.usage.prompt_tokens:null,
    output:Number.isSafeInteger(d.usage?.completion_tokens)?d.usage.completion_tokens:null,
    jsonValid:typeof line==='string'&&!!line.trim()});
 }catch{return resp({ok:false,reason:controller.signal.aborted?'timeout':'transport_or_invalid_json',phase,upstreamStatus,ms:Date.now()-started},502);}
 finally{clearTimeout(timer)}
};