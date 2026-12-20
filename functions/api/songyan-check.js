const HOST='dev.hongqiangyin-preview.pages.dev', UNTIL=1797735458000, CHECK='458688a355e3341a19b5d4abd4c93af95bc229b67f365289fd80b52b2b2070bc';
const respond=(x,s=200)=>Response.json(x,{status:s,headers:{'cache-control':'no-store'}});
const model='gemini-3.5-flash-lite';
const messages=[{role:'system',content:'你写虚构古风游戏的对白。只输出 JSON 对象，含一个字符串字段 dialogue。'},{role:'user',content:'虚构场景：曲水亭散席后，苏才人叫住李采女，借还书提起昨晚的雨。让苏才人说一句自然的对白，四十字以内。'}];
export async function onRequest({request,env}){
 const url=new URL(request.url);
 if(url.hostname!==HOST||!['GET','POST'].includes(request.method)||Date.now()>UNTIL)return new Response(null,{status:404});
 const auth=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!auth)return new Response(null,{status:404});
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(auth))),x=>x.toString(16).padStart(2,'0')).join('');
 if(sum!==CHECK)return new Response(null,{status:404});
 const key=String(env.DDTOKENS_API_KEY||'').trim(), binding=/^[!-~]+$/.test(key);
 if(request.method==='GET')return respond({ready:true,binding});
 if(!binding)return respond({ok:false,error:'missing_binding'},503);
 const kind=url.searchParams.get('case');
 if(!['ping','plain','format'].includes(kind))return respond({ok:false,error:'no_case'},400);
 const payload=kind==='ping'?{model,messages:[{role:'user',content:'ping'}],max_tokens:1}:
 {model,messages,max_tokens:256,temperature:.75,stream:false,...(kind==='format'?{response_format:{type:'json_object'}}:{})};
 const controller=new AbortController(),started=Date.now(),timer=setTimeout(()=>controller.abort(),58000);
 let status=null,r;
 try{
  r=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:controller.signal,
   headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  status=r.status;let j=null;try{j=await r.json()}catch{}
  const item=Array.isArray(j)?j.find(x=>x?.choices?.[0]||x?.candidates?.[0]):j;
  const choice=item?.choices?.[0]||item?.candidates?.[0];
  const content=choice?.message?.content; let json=false;
  if(typeof content==='string'){try{json=typeof JSON.parse(content.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,'')).dialogue==='string'}catch{}}
  const e=String(j?.error?.code||'')+' '+String(j?.error?.message||'');
  const error=/model_not_found|no available channel|no channel|模型不存在|无可用渠道/i.test(e)?'model_unavailable':/invalid_api_key|unauthorized|无效.*(令牌|密钥)/i.test(e)?'auth_rejected':/quota|balance|额度|余额/i.test(e)?'quota_or_balance':/rate_limit|限流/i.test(e)?'rate_limited':null;
  return respond({case:kind,ok:r.ok&&!!choice&&!j?.error,status,ms:Date.now()-started,choice:!!choice,json,error,
    tokenUsage:Number.isSafeInteger(item?.usage?.prompt_tokens)&&Number.isSafeInteger(item?.usage?.completion_tokens)});
 }catch{return respond({case:kind,ok:false,status,ms:Date.now()-started,error:controller.signal.aborted?'timeout':'transport'});}
 finally{clearTimeout(timer)}
}