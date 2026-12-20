const until=1797740812012;
const digest='6570d6e6ad1b657b33d0ed9737d246f7c0b3e0a1936d3e8a351921196e40d380';
const no=()=>new Response(null,{status:404});
const json=(obj,status=200)=>Response.json(obj,{status,headers:{'cache-control':'no-store'}});
export async function onRequest({request,env}){
 if(new URL(request.url).hostname!=='dev.hongqiangyin-preview.pages.dev'||Date.now()>until)return no();
 const token=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!token)return no();
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');if(sum!==digest)return no();
 const key=String(env.DDTOKENS_API_KEY||'').trim();
 if(request.method==='GET')return json({ready:!!key});
 if(request.method!=='POST'||!key||!request.headers.get('content-type')?.startsWith('application/json'))return no();
 const length=Number(request.headers.get('content-length')||0);if(length>170000||length<1)return json({error:'body_limit'},413);
 let b;try{b=await request.json()}catch{return json({error:'parse'},400)}
 if(!Array.isArray(b.messages)||!b.messages.length||b.messages.length>60||b.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')||JSON.stringify(b.messages).length>95000)return json({error:'shape'},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000),t=Date.now();
 try{
 const u=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:ctrl.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'claude-haiku-4-5',messages:b.messages.map(({role,content})=>({role,content})),temperature:.75,max_tokens:Math.min(2200,Math.max(64,Number(b.max_tokens)||1800)),stream:false})});
 const h={'cache-control':'no-store','content-type':'application/json','x-hqy-upstream-ms':String(Date.now()-t)};
 if(!u.ok)return new Response(JSON.stringify({error:'upstream',status:u.status}),{status:502,headers:h});
 const d=await u.json();const c=d?.choices?.[0];if(!c?.message)return new Response(JSON.stringify({error:'no_choice'}),{status:502,headers:h});
 return new Response(JSON.stringify({choices:[{message:{content:c.message.content},finish_reason:c.finish_reason}],model:d.model,usage:d.usage}),{status:200,headers:h});
 }catch{return json({error:ctrl.signal.aborted?'timeout':'transport'},502)}finally{clearTimeout(timer)}
}