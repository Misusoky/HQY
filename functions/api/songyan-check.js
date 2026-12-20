const D='cea85a8bcb7e93770b3d057ed2c2d986e5faa9d552e832f58692a7593e2ac0bd', END=1797737325000;
const reply=(x)=>Response.json(x,{headers:{'cache-control':'no-store'}});
export async function onRequest({request,env}){
 if(new URL(request.url).hostname!=='dev.hongqiangyin-preview.pages.dev'||Date.now()>END||!['GET','POST'].includes(request.method))return new Response(null,{status:404});
 const token=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!token)return new Response(null,{status:404});
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==D)return new Response(null,{status:404});
 const key=String(env.DDTOKENS_API_KEY||'').trim(),binding=/^[!-~]+$/.test(key);
 if(request.method==='GET')return reply({ready:true,binding});
 if(!binding)return reply({ok:false,error:'no_binding'});
 const started=Date.now(),model='gemini-3.1-flash-lite', ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),22000);
 let status=null;
 try{
 const r=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:ctrl.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'user',content:'ping'}],max_tokens:1})});
 status=r.status;let j=null;try{j=await r.json()}catch{}
 const v=Array.isArray(j)?j.find(v=>v?.choices?.[0]||v?.candidates?.[0]):j;
 const requestId=r.headers.get('x-request-id')||r.headers.get('x-oneapi-request-id')||v?.id;
 return reply({at:started,ms:Date.now()-started,status,model,ok:r.ok&&!!(v?.choices?.[0]||v?.candidates?.[0])&&!v?.error,id:typeof requestId==='string'&&/^[a-z0-9_-]{4,110}$/i.test(requestId)?requestId:null});
 }catch{return reply({at:started,ms:Date.now()-started,status,model,ok:false,error:ctrl.signal.aborted?'timeout':'transport'});}
 finally{clearTimeout(timer)}
}