const HOST='dev.hongqiangyin-preview.pages.dev', UNTIL=1797736172000, CHECK='f6a7606fe1bb4cd04c67073ec74809d62e29aca7e315132f76c1e78a6c529efa';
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
 const controller=new AbortController(),started=Date.now(),timer=setTimeout(()=>controller.abort(),58000);
 let status=null, firstText=null, content='', input=null, output=null, done=false, finish=null, error=null;
 function record(packet){
  if(!packet||typeof packet!=='object')return;
  if(packet.error){error='upstream_error_frame';return}
  const t=packet?.choices?.[0]?.delta?.content??packet?.choices?.[0]?.message?.content??packet?.candidates?.[0]?.content?.parts?.filter(x=>!x.thought).map(x=>x.text||'').join('');
  if(typeof t==='string'&&t){ if(firstText===null)firstText=Date.now()-started; content=(content+t).slice(0,16384); }
  finish=packet?.choices?.[0]?.finish_reason??packet?.candidates?.[0]?.finishReason??finish;
  if(Number.isSafeInteger(packet?.usage?.prompt_tokens))input=packet.usage.prompt_tokens;
  if(Number.isSafeInteger(packet?.usage?.completion_tokens))output=packet.usage.completion_tokens;
 }
 try{
  const r=await fetch('https://ddtnew.com/v1/chat/completions',{method:'POST',redirect:'manual',signal:controller.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({model,messages,max_tokens:256,temperature:.75,stream:true,response_format:{type:'json_object'}})});
  status=r.status;
  if(!r.ok)return respond({ok:false,status,ms:Date.now()-started,error:'upstream_http'});
  let pending='', reader=r.body.getReader(), dec=new TextDecoder(), bytes=0;
  function line(l){
   if(!l.startsWith('data:'))return;
   const p=l.slice(5).trim();if(p==='[DONE]'){done=true;return}
   try{record(JSON.parse(p))}catch{}
  }
  try{
   for(;;){const o=await reader.read();if(o.done)break;bytes+=o.value.length;if(bytes>250000){error='response_too_large';break}pending+=dec.decode(o.value,{stream:true});let i;while((i=pending.indexOf('\n'))!==-1){line(pending.slice(0,i).trim());pending=pending.slice(i+1)}if(done||error)break}
   pending+=dec.decode();if(pending.trim()){line(pending.trim());if(firstText===null){try{record(JSON.parse(pending))}catch{}}}
  } finally {reader.cancel().catch(()=>{});}
  let json=false;try{json=typeof JSON.parse(content).dialogue==='string'}catch{}
  return respond({ok:json&&!error,status,ms:Date.now()-started,firstText,json,input,output,done,finish:typeof finish==='string'&&/^[a-z_]{1,32}$/i.test(finish)?finish:null,error});
 }catch{return respond({ok:false,status,ms:Date.now()-started,firstText,error:controller.signal.aborted?'timeout':'transport'});}
 finally{clearTimeout(timer)}
}