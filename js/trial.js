/* 内测笔墨和自配接口分开保存。不读、不改公开试玩余额。 */
const Trial=(()=>{
  const scope=location.hostname==='dev.hongqiangyin-preview.pages.dev';
  // 试玩框（srcDoc）里 location.href 是 about:srcdoc，拼相对地址会直接抛错，
  // 整个 Trial 留在未初始化状态，点继续就报 Cannot access 'Trial'。非内测站用占位地址，不发请求。
  const root=scope?new URL('./api/trial/',location.href):new URL('https://dev.hongqiangyin-preview.pages.dev/api/trial/');
  const aliases=new Set(['@ink','@ink-hui','@ink-songyan']); // 旧的通用笔墨跟随默认徽墨。
  const selectedKey='hqy_dev_ink_on';
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const write=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}};
  let snapshot=null,sequence=0,pending=null,selected=null,pendingDaily=false;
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
  const daily=()=>snapshot?.available?snapshot.dailyReward:null;
  const dailyCanClaim=()=>!!daily()?.funded&&!daily()?.claimed&&canToggle()&&!pendingDaily;
  const dailyLabel=()=>daily()?.claimed?'今日已领':daily()?.funded?'每日领取 '+daily().amount+' 笔墨':'免费份额暂已用完';
  function dailyText(){
    const r=daily();if(!r)return '';
    const parts=['每日最多 '+r.amount+' 笔墨，北京时间零点清除未用免费额度。'];
    if(r.claimed)parts.push('今日已领，免费余 '+r.remaining+'。');
    if(!r.funded)parts.push(snapshot.paidFunded===false?'免费份额暂已用完。':'免费份额暂已用完，兑换笔墨仍可使用。');
    if(snapshot.active&&Number.isFinite(snapshot.redeemedInk))parts.push('兑换余 '+snapshot.redeemedInk+'；'+(snapshot.paidFunded===false?'兑换线路暂不可用，余额保留。':'免费额度或份额不足时使用兑换笔墨。'));
    return parts.join('');
  }
  function dailyInfo(){
    const transition='2027年1月1日起改为每日手动领取，最多200笔墨，免费份额用完即暂停领取和使用。北京时间零点清除未用免费额度；兑换笔墨不受影响。';
    return (daily()?'': '2026年12月31日前，每日零点（北京时间）免费笔墨补足至 1000，不是每天再加 1000。')+
      transition+'兑换笔墨可叠加。松烟墨两条线路共等 12 秒仍未回话时切换徽墨，仍按松烟墨扣费。';
  }
  function paint(){
    const get=id=>document.getElementById(id);
    const status=get('trialQuotaText');if(status)status.textContent=statusText();
    const dailyEntry=get('devDailyInk');if(dailyEntry)dailyEntry.hidden=!daily();
    const dailyNote=get('devDailyInkNote');if(dailyNote)dailyNote.textContent=dailyText();
    const dailyButton=get('devDailyInkClaim');if(dailyButton){dailyButton.disabled=!dailyCanClaim();dailyButton.textContent=dailyLabel()}
    const dailyInfoText=get('devInkDailyInfo');if(dailyInfoText)dailyInfoText.textContent=dailyInfo();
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
  async function dailyClaim(){
    if(!dailyCanClaim())return;
    pendingDaily=true;paint();
    try{
      await claim(); // preserve ordinary seat acquisition; do not force model selection
      const r=await request('daily-claim',true);
      if(!r.ok||!r.data.claimed)throw Error(r.data.message||'暂时领不到免费笔墨。');
      await refresh();
      toast(r.data.alreadyClaimed?'今日已领。':'已领取 '+r.data.amount+' 笔墨。');
    }catch(e){
      await refresh();
      toast(e.name==='AbortError'?'请求超时，请先查看余额再试。':e.message||'暂时领不到免费笔墨。');
    }finally{pendingDaily=false;paint()}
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
      '<p class="sheet-note" style="margin:0 0 7px"><strong>笔墨怎么扣？</strong> 每段成功采用的回复按用量扣 1～24 笔墨，命中缓存更少。妙言写入草稿即扣，换一句另计；生成失败或填入前取消不扣，修复格式的重试不重复扣费。</p>'+
      '<p class="sheet-note" style="margin:0 0 7px"><strong>每日额度与兑换</strong> <span id="devInkDailyInfo">'+dailyInfo()+'</span></p>'+
      '<p class="sheet-note" style="margin:0"><strong>换用自配接口</strong> 到「API设置」添加并存为常用，再回本页分配剧情对话与其他用途。指定过的就按分工走，自配接口不扣笔墨。</p></dialog>';
    return '<div class="sec"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'+
      '<div class="sec-cap" style="flex:1;margin:0">笔墨</div>'+
      '<button type="button" aria-label="笔墨说明" aria-haspopup="dialog" aria-expanded="false" aria-controls="devInkInfo" onclick="Trial.showInfo(this)" style="display:grid;place-items:center;width:36px;height:36px;min-width:36px;padding:0;appearance:none;border:0;border-radius:50%;background:transparent;color:var(--ink);box-shadow:none;cursor:pointer"><span aria-hidden="true" style="display:grid;place-items:center;width:17px;height:17px;border:1px solid currentColor;border-radius:50%;font:600 italic 12px/1 Georgia,serif">i</span></button></div>'+info+
      '<div class="sheet-note" id="trialQuotaText" aria-live="polite" style="margin:0 0 5px">'+statusText()+'</div>'+
      '<p class="sheet-note"><strong>徽墨：</strong>响应快、行文直白偏长（同等用量多扣约四分之一）<br><strong>松烟墨：</strong>响应稍慢、文风凝练（更省笔墨）</p>'+
      '<div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh()">刷新笔墨</button>'+
      (active()?'':'<button id="devInkUse" type="button" class="btn btn-paper" onclick="Trial.toggle(this)"'+(canToggle()?'':' disabled')+'>'+toggleText()+'</button>')+'</div>'+
      '<div id="devDailyInk"'+(daily()?'':' hidden')+'><p class="sheet-note" id="devDailyInkNote" aria-live="polite">'+dailyText()+'</p>'+
      '<div class="setbtns"><button id="devDailyInkClaim" type="button" class="btn btn-line" onclick="Trial.dailyClaim()"'+(dailyCanClaim()?'':' disabled')+'>'+dailyLabel()+'</button></div></div>'+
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
  return {scope,active,usesInk,routeModel,routeType,enabled,claim,dailyClaim,refresh,pane,redeem,showRedeem,redeemClosed,priorityPane,toggle,showInfo,infoClosed,stop:()=>select(false),endpoint:()=>new URL('chat',root).href};
})();
function hasStoryApi(){const s=loadSettings();return Trial.usesInk(s,'story')||!!configuredApi(s,'story').apiKey}
