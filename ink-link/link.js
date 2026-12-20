'use strict';
const state=new URL(location.href).searchParams.get('state');
const challenge=new URL(location.href).searchParams.get('challenge');
const statusNode=document.getElementById('status'), button=document.getElementById('connect');
const valid=/^[a-f0-9]{64}$/.test(state??'')&&/^[A-Za-z0-9_-]{43}$/.test(challenge??'');
if(!valid){button.disabled=true;statusNode.textContent='连接链接无效，请从正式站的「笔墨」页重新打开。'}
button.addEventListener('click',async()=>{
 if(!valid||button.disabled)return;
 button.disabled=true;statusNode.textContent='正在连接…';
 try{
  const request=async(action,data)=>{
   const opts={credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)};
   if(data)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
   const r=await fetch('/api/trial/'+action,opts);return {ok:r.ok,data:await r.json()};
  };
  let link=await request('bridge-authorize',{challenge});
  if(!link.ok&&link.data.message==='请先领取或恢复试玩笔墨。'){
    const start=await request('start',{});
    if(!start.ok||!start.data.active)throw Error(start.data.message||'暂时领不到笔墨。');
    link=await request('bridge-authorize',{challenge});
  }
  if(!link.ok||!/^[a-f0-9]{64}$/.test(link.data.code??''))throw Error(link.data.message||'暂时不能连接。');
  location.replace('https://misusoky.github.io/HQY/#'+new URLSearchParams({ink_code:link.data.code,ink_state:state}));
 }catch(e){statusNode.textContent=e?.name==='TimeoutError'?'连接超时，请再试一次。':e.message||'连接失败，请稍后再试。';button.disabled=false}
});
