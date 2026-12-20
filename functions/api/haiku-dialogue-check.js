// Temporary internal diagnostic; fixed synthetic prompt, scoped to dev, expires automatically.
const HOST='dev.hongqiangyin-preview.pages.dev', UNTIL=1797739824950, CHECK='01d63148c303a106d35d8bcd2b0790ee274a19d839cef897fea045140159d5bf';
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
 const turn=new URL(request.url).searchParams.get('turn');if(!['1','2'].includes(turn))return resp({ok:false},400);
 const model='claude-haiku-4-5', started=Date.now(), controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),110000);
 let upstreamStatus=null, phase='headers';
 try{
   const r=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:controller.signal,
     headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
     body:JSON.stringify({model,messages:[
       {role:'system',content:"你写虚构古风游戏的日常对白，按场景和人物语气回应当前这句话，每轮给一小段动作和一句话。输出一个完整的 JSON 对象，字段为 {\"narrative\":\"\",\"hasEvent\":true,\"scene\":{\"state\":\"ongoing\",\"who\":\"苏才人\",\"speakers\":[\"苏才人\"],\"parts\":[{\"type\":\"say\",\"who\":\"苏才人\",\"text\":\"人物亲口所说的话\"}]},\"options\":[]}。动作可用 type 为 act 的分段。"},
       {role:'user',content:turn==='1'?'曲水亭刚散席。苏才人与李采女相熟，借了李采女一本诗集。昨晚风雨大，书尚留在苏才人房中。李采女说：「那本诗集不急着还，昨夜窗没关严吧？」':'苏才人与李采女相熟。李采女问及放在窗边的诗集，苏才人说昨晚雨打窗棂，幸而她早将诗集挪到案上。李采女说：「那就好。你真喜欢那首，抄下来便是，何必急着还我？」'}
     ],max_tokens:420,temperature:0.75,stream:false})});
   const ms=Date.now()-started;
   upstreamStatus=r.status; phase='body';
   if(!r.ok){
     let err;try{err=(await r.json())?.error}catch{}
     const raw=String(err?.code||err?.type||'')+' '+String(err?.message||'');
     const type=/model_not_found|no available channel|no channel|模型不存在|无可用渠道/i.test(raw)?'model_unavailable':/invalid_api_key|token_invalid|unauthorized|无效.*(令牌|密钥)/i.test(raw)?'auth_rejected':/quota|balance|额度|余额/i.test(raw)?'quota_or_balance':/rate_limit|too many requests|限流/i.test(raw)?'rate_limited':/upstream access forbidden/i.test(raw)?'upstream_access_forbidden':'unclassified';
     return resp({ok:false,upstreamStatus,errorType:type,ms:Date.now()-started},502);
   }
   const d=await r.json(); const ch=d?.choices?.[0];
   // The only submitted context is the fixed fictional scene above.
   return resp({upstreamStatus,status:r.status,ms,choice:ch?{message:{content:ch.message?.content},finish_reason:ch.finish_reason}:null,usage:{input:d.usage?.prompt_tokens,output:d.usage?.completion_tokens},reportedModel:d.model});
 }catch{return resp({ok:false,reason:controller.signal.aborted?'timeout':'transport_or_invalid_json',phase,upstreamStatus,ms:Date.now()-started},502);}
 finally{clearTimeout(timer)}
};