/* 内测笔墨和自配接口分开保存。不读、不改公开试玩余额。 */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href), scope=location.hostname==='dev.hongqiangyin-preview.pages.dev';
  const aliases=new Set(['@ink','@ink-hui','@ink-songyan']); // 旧的通用笔墨跟随默认徽墨。
  const selectedKey='hqy_dev_ink_on';
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const write=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}};
  let snapshot=null,sequence=0,pending=null,selected=null;
  const enabled=id=>snapshot?.available===true&&Array.isArray(snapshot.enabledInkTypes)&&snapshot.enabledInkTypes.includes(id);
  const active=()=>scope&&(selected??(read(selectedKey)==='1'));
  const select=on=>{selected=on;write(selectedKey,on?'1':null);paint()};
  const profile=(s,lane)=>configuredApi(s,lane).profileId||'';
  const routeType=(s,lane)=>profile(s,lane)==='@ink-songyan'?'songyan':'hui';
  const routeModel=(s,lane)=>routeType(s,lane)==='songyan'?'claude-haiku-5-5':'deepseek-flash';
  function usesInk(s,lane){if(!scope)return false;const id=profile(s,lane);return aliases.has(id)||(!id&&active())}
  function statusText(){
    if(!snapshot)return '正在读取内测笔墨…';
    if(!enabled('songyan')&&!enabled('hui'))return '内测笔墨暂不可用，自配接口不受影响。';
    if(!snapshot.active)return snapshot.eligible?'尚未领取内测名额。':'内测名额暂不可领。';
    return Number.isSafeInteger(snapshot.ink)?'剩余笔墨：'+(Number.isSafeInteger(snapshot.remaining)?Number((snapshot.remaining/1000).toFixed(3)):snapshot.ink)+(snapshot.redeemEnabled?'':' / '+snapshot.inkLimit):'暂时读不到内测笔墨。';
  }
  const canToggle=()=>snapshot?.available&&(snapshot.active||snapshot.eligible);
  const toggleText=()=>snapshot?.active?'优先使用笔墨':'领取并使用笔墨';
  function paint(){
    const get=id=>document.getElementById(id);
    const status=get('trialQuotaText');if(status)status.textContent=statusText();
    const entry=get('devRedeemInk');if(entry)entry.hidden=!snapshot?.redeemEnabled;
    const action=get('devInkUse');if(action){if(active())action.remove();else{action.disabled=!canToggle();action.textContent=toggleText()}}
    for(const option of document.querySelectorAll('option[data-ink-type]'))option.disabled=!enabled(option.dataset.inkType);
  }
  async function request(action,post=false,data={}){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8500);
    const options={cache:'no-store',redirect:'error',credentials:'same-origin',signal:ctrl.signal};
    if(post)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const url=new URL(action,root);
    if(action==='status')url.searchParams.set('_',String(Date.now())+'-'+sequence);
    try{const r=await fetch(url,options);return {ok:r.ok,data:await r.json()}}
    finally{clearTimeout(timer)}
  }
  async function refresh(){
    if(!scope)return null;
    const latest=++sequence;let next;
    try{const r=await request('status');next=r.ok?r.data:{available:false}}catch{next={available:false}}
    if(latest===sequence){snapshot=next;paint()}
    return snapshot;
  }
  async function acquire(){
    const status=snapshot?.active?snapshot:await refresh();
    if(!status?.available)throw Error('暂时连不上笔墨服务。');
    if(status.active)return;
    if(!status.eligible)throw Error('暂时领不到内测名额。');
    const r=await request('start',true);if(!r.ok||!r.data.active)throw Error(r.data.message||'暂时领不到内测名额。');
    snapshot={...status,active:true};paint();void refresh();
  }
  function claim(){
    if(!pending)pending=Promise.resolve().then(()=>navigator.locks?.request?navigator.locks.request('hqy-dev-ink-claim',acquire):acquire()).finally(()=>{pending=null});
    return pending;
  }
  async function toggle(button){
    if(active())return;
    button.disabled=true;try{await claim();select(true);toast('已优先使用笔墨')}catch(e){toast(e.message||'暂时领不到内测名额。')}finally{paint()}
  }
  let redeemTrigger=null;
  function showRedeem(button){
    const dialog=document.getElementById('devInkRedeemDialog');
    if(!dialog||dialog.open||!snapshot?.redeemEnabled)return;
    const feedback=dialog.querySelector('#devInkRedeemFeedback');
    if(feedback)feedback.textContent='';
    dialog.showModal();
    dialog.querySelector?.('#devInkRedeemTitle')?.focus({preventScroll:true});
    redeemTrigger=button;
    button.setAttribute('aria-expanded','true');
  }
  function redeemClosed(){
    const button=redeemTrigger;
    redeemTrigger=null;
    button?.setAttribute('aria-expanded','false');
    button?.focus?.({preventScroll:true});
  }
  async function redeem(event){
    event.preventDefault();
    const f=event.currentTarget,b=f.querySelector('button[type="submit"]');
    if(b.disabled||!snapshot?.redeemEnabled)return;
    const code=String(f.elements.code.value||'').trim();
    if(!code)return;
    b.disabled=true;
    const feedback=f.querySelector('#devInkRedeemFeedback');
    if(feedback)feedback.textContent='';
    try{
      const r=await request('redeem',true,{code});
      if(!r.ok||!r.data.redeemed)throw Error(r.data.message||'兑换暂不可用。');
      f.reset();
      f.closest('dialog')?.close();
      await refresh();toast('已兑换 '+r.data.amount+' 笔墨。');
    }catch(e){
      const message=e.name==='AbortError'?'请求超时，请先查看余额再重试。':e.message||'兑换失败。';
      if(feedback&&f.closest('dialog')?.open)feedback.textContent=message;
      else toast(message);
    }
    finally{b.disabled=false}
  }
  function priorityPane(){return '<p class="sheet-note">可以在「笔墨」页分别指定内置笔墨或自配接口。</p>';}
  let infoTrigger=null;
  function showInfo(button){
    const info=document.getElementById('devInkInfo');
    if(!info||info.open)return;
    info.showModal();
    info.querySelector?.('#devInkInfoTitle')?.focus({preventScroll:true});
    infoTrigger=button;
    button.setAttribute('aria-expanded','true');
  }
  function infoClosed(){
    const button=infoTrigger;
    infoTrigger=null;
    button?.setAttribute('aria-expanded','false');
    button?.focus?.();
  }
  function pane(routes=''){
    if(!snapshot||(snapshot.nextRefillAt&&Date.now()>=snapshot.nextRefillAt))void refresh();
    const info='<style>#devInkClose:focus-visible{outline:none;text-decoration:underline;text-underline-offset:3px}</style><dialog id="devInkInfo" aria-labelledby="devInkInfoTitle" onclose="Trial.infoClosed()" onkeydown="if(event.key===\'Escape\')event.stopPropagation()" style="position:fixed;inset:0;margin:auto;width:min(330px,calc(100vw - 36px));max-height:76vh;box-sizing:border-box;overflow:auto;background:var(--card);color:var(--ink);border:0;border-radius:12px;padding:14px 16px 16px;box-shadow:0 12px 36px #382a2340">'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 6px"><strong id="devInkInfoTitle" tabindex="-1" autofocus style="font-size:15px;outline:none">笔墨说明</strong><button type="button" id="devInkClose" aria-label="关闭笔墨说明" onclick="this.closest(\'dialog\').close()" style="appearance:none;background:transparent;border:0;border-radius:50%;padding:0;width:34px;height:34px;color:var(--ink);font-size:20px;cursor:pointer">×</button></div>'+
      '<p class="sheet-note" style="margin:0 0 7px"><strong>笔墨用在哪？</strong> 松烟墨两条线路共等 12 秒还没回话，会改用徽墨备用，但仍按松烟墨扣费。</p>'+
      '<p class="sheet-note" style="margin:0 0 7px"><strong>笔墨用完了怎么办？</strong> 每段成功生成按实际用量扣 1～24 笔墨，缓存命中扣得更少。只收实际采用的答复。妙言写入草稿就算采用，换一句另计。未填入就取消、生成失败不扣，为修复格式而重生成也不重复扣。每天北京时间零点只补免费笔墨到 1000，不是每天再加 1000。兑换笔墨可以叠加，不受每日免费额度限制。</p>'+
      '<p class="sheet-note" style="margin:0"><strong>想用自己的接口？</strong> 先去「API设置」添加并存为常用，再回笔墨页分配「剧情对话」和「其他用途」。指定过的就按分工走，用自己的接口不扣这里的笔墨。</p></dialog>';
    return '<div class="sec"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'+
      '<div class="sec-cap" style="flex:1;margin:0">笔墨</div>'+
      '<button type="button" aria-label="笔墨说明" aria-haspopup="dialog" aria-expanded="false" aria-controls="devInkInfo" onclick="Trial.showInfo(this)" style="display:grid;place-items:center;width:36px;height:36px;min-width:36px;padding:0;appearance:none;border:0;border-radius:50%;background:transparent;color:var(--ink);box-shadow:none;cursor:pointer"><span aria-hidden="true" style="display:grid;place-items:center;width:17px;height:17px;border:1px solid currentColor;border-radius:50%;font:600 italic 12px/1 Georgia,serif">i</span></button></div>'+info+
      '<div class="sheet-note" id="trialQuotaText" aria-live="polite" style="margin:0 0 5px">'+statusText()+'</div>'+
      '<p class="sheet-note"><strong>徽墨：</strong>回话更快，行文直白，叙述偏长；同等用量多扣约四分之一。<br><strong>松烟墨：</strong>回话稍慢，文风凝练灵动；同等用量更省。</p>'+
      '<div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh()">刷新笔墨</button>'+
      (active()?'':'<button id="devInkUse" type="button" class="btn btn-paper" onclick="Trial.toggle(this)"'+(canToggle()?'':' disabled')+'>'+toggleText()+'</button>')+'</div>'+
      '<div id="devRedeemInk"'+(snapshot?.redeemEnabled?'':' hidden')+'>'+
      '<div class="setbtns"><button type="button" class="btn btn-line" aria-haspopup="dialog" aria-expanded="false" aria-controls="devInkRedeemDialog" onclick="Trial.showRedeem(this)">兑换笔墨</button></div>'+
      '<style>#devInkRedeemTitle:focus{outline:none}#devInkRedeemClose:focus-visible{outline:none;text-decoration:underline;text-underline-offset:3px}</style>'+
      '<dialog id="devInkRedeemDialog" aria-labelledby="devInkRedeemTitle" onclose="Trial.redeemClosed()" onkeydown="if(event.key===\'Escape\')event.stopPropagation()" style="position:fixed;inset:0;margin:auto;width:min(330px,calc(100vw - 36px));max-height:76vh;box-sizing:border-box;overflow:auto;background:var(--card);color:var(--ink);border:0;border-radius:12px;padding:14px 16px 16px;box-shadow:0 12px 36px #382a2340">'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px"><strong id="devInkRedeemTitle" tabindex="-1" autofocus style="font-size:16px">兑换笔墨</strong><button type="button" id="devInkRedeemClose" aria-label="关闭兑换笔墨" onclick="this.closest(\'dialog\').close()" style="appearance:none;background:transparent;border:0;border-radius:50%;padding:0;width:36px;height:36px;color:var(--ink);font-size:23px;cursor:pointer">×</button></div>'+
      '<form id="devInkRedeemForm" onsubmit="Trial.redeem(event)"><label for="devInkCode" style="display:block;margin-bottom:6px">内测兑换码</label>'+
      '<input id="devInkCode" name="code" maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" required style="width:100%;box-sizing:border-box;font-size:16px;min-height:40px">'+
      '<p id="devInkRedeemFeedback" role="alert" style="margin:7px 0 0;color:var(--ink);min-height:0"></p>'+
      '<div class="setbtns"><button type="submit" class="btn btn-line" style="width:100%">确认兑换</button></div>'+
      '<p class="sheet-note">仅限内测，不用于正式或试玩；内测凭证保留 3 天。</p></form></dialog></div></div>'+routes;
  }
  if(scope)document.addEventListener('DOMContentLoaded',refresh);
  return {scope,active,usesInk,routeModel,routeType,enabled,claim,refresh,pane,redeem,showRedeem,redeemClosed,priorityPane,toggle,showInfo,infoClosed,stop:()=>select(false),endpoint:()=>new URL('chat',root).href};
})();
function hasStoryApi(){const s=loadSettings();return Trial.usesInk(s,'story')||!!configuredApi(s,'story').apiKey}
