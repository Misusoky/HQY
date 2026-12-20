// Temporary internal diagnostic; fixed synthetic prompt, scoped to dev, expires automatically.
const HOST='dev.hongqiangyin-preview.pages.dev', UNTIL=1797735042000, CHECK='9c066f310241bccf3a98c23c0b99e346e6fe058103e7e37c838a420d8536b327';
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
 const model='gemini-3.5-flash-lite', started=Date.now(), controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),34000);
 try{
   const r=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:controller.signal,
     headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
     body:JSON.stringify({model,messages:[
       {role:'system',content:'你写虚构古风游戏的对白。只输出 JSON 对象，含一个字符串字段 dialogue。'},
       {role:'user',content:'虚构场景：曲水亭散席后，苏才人叫住李采女，借还书提起昨晚的雨。让苏才人说一句自然的对白，四十字以内。'}
     ],max_tokens:256,response_format:{type:'json_object'},stream:false})});
   const ms=Date.now()-started;
   if(!r.ok)return resp({ok:false,status:r.status,ms},502);
   const d=await r.json();let line;
   try{line=JSON.parse(d?.choices?.[0]?.message?.content)?.dialogue}catch{}
   return resp({ok:typeof line==='string'&&!!line.trim(),ms,reportedModel:typeof d.model==='string'&&/^[\w.\/-]{1,100}$/.test(d.model)?d.model:null,
    input:Number.isSafeInteger(d.usage?.prompt_tokens)?d.usage.prompt_tokens:null,
    output:Number.isSafeInteger(d.usage?.completion_tokens)?d.usage.completion_tokens:null,
    jsonValid:typeof line==='string'&&!!line.trim()});
 }catch{return resp({ok:false,reason:controller.signal.aborted?'timeout':'transport_or_invalid_json',ms:Date.now()-started},502);}
 finally{clearTimeout(timer)}
};