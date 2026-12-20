const HOST='dev.hongqiangyin-preview.pages.dev', EXP=1797740508000, DIGEST='20e2655e8f16468d60cb4860d13b55c90bc8521308816547061ebf46b9fdd712', PROVIDER='https://ddtnew.com/v1/chat/completions';
const BODY="{\"model\":\"gemini-3.5-flash-lite\",\"messages\":[{\"role\":\"system\",\"content\":\"你写虚构古风游戏的对白。只输出 JSON 对象，含一个字符串字段 dialogue。\"},{\"role\":\"user\",\"content\":\"虚构场景：曲水亭散席后，苏才人叫住李采女，借还书提起昨晚的雨。让苏才人说一句自然的对白，四十字以内。\"}],\"max_tokens\":256,\"temperature\":0.75,\"stream\":false,\"response_format\":{\"type\":\"json_object\"}}";
const PAGE="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"referrer\" content=\"no-referrer\"><title>松烟墨 · 双路对照</title><style>body{background:#f7f0e4;color:#3a251c;font:17px/1.6 system-ui,sans-serif;margin:0}main{max-width:33rem;margin:auto;padding:1.7rem}h1{font-size:1.5rem}input:not([type=checkbox]),button{font:inherit;padding:.6rem;margin:.4rem 0;box-sizing:border-box;max-width:100%}button{background:#753d32;color:white;border:0;border-radius:.6rem}button:disabled{opacity:.55}section{margin:1rem 0;padding:1rem;background:#fff9ef;border-radius:.65rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font:inherit}small{color:#61493d}</style><main><h1>松烟墨 · 双路对照</h1><p>同一段虚构对白，分别由这台手机和 Cloudflare 调用 Gemini 3.5。不会读取或发送存档。</p><section><div id=\"setup\"></div><label id=\"fallback\" hidden>DDTokens 测试令牌（只在本页临时使用）<br><input id=\"entry\" type=\"password\" autocomplete=\"off\" spellcheck=\"false\" placeholder=\"用刚才填进 Cloudflare 的同一把\"></label><p><label><input id=\"same\" type=\"checkbox\"> 我确认两边用的是同一把测试令牌</label></p><button id=\"run\" disabled>跑一次对照</button><br><small id=\"info\">正在确认内测连接…</small></section><section aria-live=\"polite\"><pre id=\"out\">还未发送。</pre><button id=\"copy\" hidden>复制结果</button></section></main><script src=\"?js\"></script></html>";

const safeId=v=>typeof v==='string'&&/^[a-z0-9_-]{4,110}$/i.test(v)?v:null;
async function requestCheck(key,fetcher=(...a)=>fetch(...a)){
 const at=Date.now(),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),65000);
 let status=null;
 try{
  const r=await fetcher(PROVIDER,{method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:BODY});
  status=r.status;let doc=null;try{doc=await r.json()}catch{}
  const p=Array.isArray(doc)?doc.find(v=>v?.choices?.[0]||v?.candidates?.[0])||doc.find(v=>v?.error):doc;
  const line=p?.choices?.[0]?.message?.content??p?.candidates?.[0]?.content?.parts?.filter(x=>!x.thought).map(x=>x.text||'').join('');
  let ok=false;try{ok=r.ok&&typeof JSON.parse(line).dialogue==='string'}catch{}
  const em=String(p?.error?.message||'');
  const error=ok?null:/upstream access forbidden/i.test(em)?'上游拒绝访问':r.ok?'没返回符合格式的对白':'接口返回错误';
  return {at,ms:Date.now()-at,status,ok,error,responseId:safeId(r.headers.get('x-request-id'))||safeId(p?.id)};
 }catch{return {at,ms:Date.now()-at,status,ok:false,error:ctrl.signal.aborted?'等待超时':'网络或跨域限制，未读到接口回包'};}
 finally{clearTimeout(timer);}
}
function browserMain(){
 const $=s=>document.getElementById(s),token=location.hash.slice(1), run=$('run'),same=$('same'),entry=$('entry'),info=$('info'),out=$('out');
 const claim=/^[a-f0-9]{64}$/.test(token);
 if(claim)try{history.replaceState(null,'',location.pathname)}catch{}
 let profile=null;
 try{
  const settings=JSON.parse(localStorage.getItem('sgd_settings')||'{}'),id=settings.storyApiProfile||'';
  const profiles=(settings.apiProfiles||[]).slice(0,3);
  const match=x=>x&&String(x.baseUrl||'').trim().replace(/\/+$/,'')==='https://ddtnew.com/v1'&&x.model==='gemini-3.5-flash-lite'&&/^[!-~]+$/.test(String(x.apiKey||'').trim());
  const selected=profiles.find((p,i)=>(p?.id||'legacy-'+i)===id);
  profile=[selected,settings,...profiles].find(match)||null;
 }catch{}
 $('setup').textContent=profile?'已找到本机保存的 DDTokens G3.5 接口。':'本机这个站点未找到已保存的 DDTokens G3.5 接口。';
 $('fallback').hidden=!!profile;
 let ready=false,busy=false;
 const dis=()=>{run.disabled=!ready||busy||!same.checked||(!profile&&!/^[!-~]+$/.test(entry.value.trim()));};
 same.onchange=dis;entry.oninput=dis;
 const send=method=>fetch(location.pathname,{method,credentials:'omit',cache:'no-store',headers:{Authorization:'Bearer '+token}});
 if(!claim)info.textContent='需要从小砚发的完整测试链接打开。';
 else {
  let pending=true;
  const startupTimeout=setTimeout(()=>{if(pending){info.textContent='内测连通检查还没回来；先不用填令牌，可从测试链接重新打开。';}},8000);
  send('GET').then(r=>r.json()).then(j=>{ready=j.ready===true&&j.binding===true;info.textContent=ready?'两路各发一次，不会自动重试。':'内测测试令牌还没配置好。';dis();}).catch(()=>{info.textContent='测试链接已失效或内测暂不可用。';}).finally(()=>{pending=false;clearTimeout(startupTimeout);});
 }
 const fmt=(name,v)=>{
  const stamp=new Date(v.at||Date.now()).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
  return name+'｜'+stamp+'｜'+(v.ok?'成功':(v.error||'未成功'))+'｜'+(v.status?'HTTP '+v.status:'无上游状态')+(Number.isFinite(v.ms)?'｜'+(v.ms/1000).toFixed(1)+' 秒':'')+(v.responseId?'｜编号 '+v.responseId:'');
 };
 run.onclick=async()=>{
  if(run.disabled)return;
  busy=true;dis();out.textContent='正在发送两条一模一样的请求…';info.textContent='最长等 65 秒。';
  const key=String(profile?.apiKey||entry.value).trim();
  entry.value=''; profile=null;
  const cloud=send('POST').then(async r=>{if(!r.ok)throw Error();return await r.json()}).catch(()=>({ok:false,error:'内测请求未完成'}));
  const lines=await Promise.all([requestCheck(key),cloud]);
  out.textContent='Gemini 3.5 · 同一虚构对白\n'+fmt('手机直连',lines[0])+'\n'+fmt('Cloudflare',lines[1]);
  info.textContent='对照结束。截图或复制下面这段给小砚即可。';
  $('copy').hidden=false;$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.textContent);$('copy').textContent='已复制';}catch{const sel=window.getSelection(),range=document.createRange();range.selectNodeContents(out);sel.removeAllRanges();sel.addRange(range);}};
 };
}
const common={'cache-control':'no-store','referrer-policy':'no-referrer','x-robots-tag':'noindex,nofollow','x-content-type-options':'nosniff'};
function resp(body,extra={},status=200){return new Response(body,{status,headers:{...common,...extra}})}
function json(x,status=200){return resp(JSON.stringify(x),{'content-type':'application/json; charset=utf-8'},status)}
function notFound(){return resp('Not found',{'content-type':'text/plain; charset=utf-8'},404)}
export async function onRequest({request,env}){
 const u=new URL(request.url);
 if(u.hostname!==HOST||Date.now()>EXP||!['GET','POST'].includes(request.method))return notFound();
 const auth=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(request.method==='GET'&&!auth){
  if(u.searchParams.has('js'))return resp('const PROVIDER='+JSON.stringify(PROVIDER)+',BODY='+JSON.stringify(BODY)+';const safeId='+safeId.toString()+';'+requestCheck.toString()+';('+browserMain.toString()+')();',{'content-type':'text/javascript; charset=utf-8'});
  const nonce=crypto.randomUUID().replace(/-/g,'');
  const script='const __name=(fn)=>fn;const PROVIDER='+JSON.stringify(PROVIDER)+',BODY='+JSON.stringify(BODY)+';const safeId='+safeId.toString()+';'+requestCheck.toString()+';('+browserMain.toString()+')();';
  const html=PAGE.replace('<script src="?js"></script>','<script nonce="'+nonce+'">'+script+'</script>');
  return resp(html,{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self' https://ddtnew.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
 }
 if(!auth)return notFound();
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(auth))),x=>x.toString(16).padStart(2,'0')).join('');
 if(sum!==DIGEST)return notFound();
 const key=String(env.DDTOKENS_API_KEY||'').trim(),binding=/^[!-~]+$/.test(key);
 if(request.method==='GET')return json({ready:true,binding});
 if(!binding)return json({ok:false,error:'内测未配置令牌'},503);
 return json(await requestCheck(key));
}
