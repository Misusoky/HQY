const until=1797740909947;
const digest='6570d6e6ad1b657b33d0ed9737d246f7c0b3e0a1936d3e8a351921196e40d380';
const no=()=>new Response(null,{status:404});
const json=(obj,status=200)=>Response.json(obj,{status,headers:{'cache-control':'no-store'}});
export async function onRequest({request,env}){
 if(new URL(request.url).hostname!=='dev.hongqiangyin-preview.pages.dev'||Date.now()>until)return no();
 const token=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!token)return no();
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');if(sum!==digest)return no();
 const key=String(env.DDTOKENS_API_KEY||'').trim();
 if(request.method==='GET'){
  if(!key)return json({ready:false});
  if(new URL(request.url).searchParams.get('catalog')!=='1')return json({ready:true});
  try{const r=await fetch('https://ddtnew.com/v1/models',{method:'GET',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+key}});
  if(!r.ok)return json({catalogStatus:r.status});
  const d=await r.json(), rows=Array.isArray(d?.data)?d.data:[];
  return json({catalogStatus:r.status,haiku:rows.map(m=>String(m.id||'')).filter(m=>/^(?:[\w.-]+\/)?claude-haiku-[\w.-]{1,45}$/i.test(m)).slice(0,20)});}catch{return json({catalogStatus:null});}
 }
 if(request.method!=='POST'||!key||!request.headers.get('content-type')?.startsWith('application/json'))return no();
 const length=Number(request.headers.get('content-length')||0);if(length>170000||length<1)return json({error:'body_limit'},413);
 let b;try{b=await request.json()}catch{return json({error:'parse'},400)}
 if(!Array.isArray(b.messages)||!b.messages.length||b.messages.length>60||b.messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')||JSON.stringify(b.messages).length>95000)return json({error:'shape'},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000),t=Date.now();
 try{
 const u=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:ctrl.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'claude-haiku-5-5',messages:b.messages.map(({role,content})=>({role,content})),temperature:.75,max_tokens:Math.min(2200,Math.max(64,Number(b.max_tokens)||1800)),stream:false})});
 const h={'cache-control':'no-store','content-type':'application/json','x-hqy-upstream-ms':String(Date.now()-t)};
 if(!u.ok){
 let e;try{const out=await u.json();e=out?.error||out}catch{}
 const kind=String(e?.type||e?.code||'');const msg=String(e?.message||'');
 const reason=/group|分组|渠道|channel|routing/i.test(msg)?'group_or_channel':/model.*(invalid|not found|not supported|does not exist|unsupported)|模型.*(不支持|不存在|不可用)|model_not_found/i.test(msg+' '+kind)?'model_unavailable':/permission|not allowed|无权|授权/i.test(msg)?'not_allowed':/balance|quota|余额|额度/i.test(msg)?'balance_or_quota':/parameter|temperature|max_tokens|参数/i.test(msg)?'parameters':/forbidden|拒绝/i.test(msg)?'upstream_refused':'other';
 const rid=u.headers.get('x-request-id')||u.headers.get('new-api-request-id')||u.headers.get('x-oneapi-request-id')||'';
 return new Response(JSON.stringify({error:reason,status:u.status,kind:/^[\w.-]{1,70}$/.test(kind)?kind:null,requestId:/^[\w.-]{1,100}$/.test(rid)?rid:null}),{status:502,headers:h});
 }
 const d=await u.json();const c=d?.choices?.[0];if(!c?.message)return new Response(JSON.stringify({error:'no_choice'}),{status:502,headers:h});
 return new Response(JSON.stringify({choices:[{message:{content:c.message.content},finish_reason:c.finish_reason}],model:d.model,usage:d.usage}),{status:200,headers:h});
 }catch{return json({error:ctrl.signal.aborted?'timeout':'transport'},502)}finally{clearTimeout(timer)}
}