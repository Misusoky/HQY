/* Only included in the public edition. Trial credentials and balances are server-side. */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href),scope=root.hostname==='hongqiangyin-preview.pages.dev';
  const noticeSeen='hqy_trial_ink_update_20261220';
  let showed=false,noticePending=false,lastDebit='';
  async function maybeShowNotice(){
    if(showed||noticePending||!snapshot?.inkV2||!snapshot.active||snapshot.poolExhausted)return;
    try{if(localStorage.getItem(noticeSeen)==='1')return}catch{}
    const d=document.getElementById('trialInkNotice');
    if(!d||d.open||typeof d.showModal!=='function')return;
    noticePending=true;
    try{
      const r=await request('notice',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if(!r.ok||r.data.pending)return;
      if(r.data.show){
        if(typeof UI!=='undefined'&&UI.openNativePopup)UI.openNativePopup(d);
        else d.showModal();
      }
      showed=true;try{localStorage.setItem(noticeSeen,'1')}catch{}
    }catch{}finally{noticePending=false}
  }
  function closeInkNotice(){
    const dialog=document.getElementById('trialInkNotice');
    if(dialog?.open&&typeof dialog.close==='function')dialog.close();
  }
  async function settle(actionId,inkReceipt,type){
    const body=JSON.stringify({actionId,inkReceipt});
    for(let i=0;i<2;i++){
      try{
        const r=await request('settle',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body});
        if(r.ok&&r.data.settled&&typeof r.data.inkCharge==='number'){
          lastDebit='上次消耗：'+(type==='songyan'?'松烟墨':'徽墨')+' '+r.data.inkCharge+' 笔';
          paint();
        }
        if(r.ok||r.data?.message)break;
      }catch{}
    }
    void refresh(true);
  }
  const pref='hqy_trial_selected';
  const preferenceKey='hqy_ink_priority';
  let statusInFlight=null, statusAt=-Infinity;
  let snapshot=null, pending=false, latest=0, picked=false, preference=null, changing=false, fallbackNotified=false, surveyBusy=false;
  const selected=()=>{try{return picked||localStorage.getItem(pref)==='1'}catch{return picked}};
  const select=on=>{picked=!!on;try{if(on)localStorage.setItem(pref,'1');else localStorage.removeItem(pref)}catch{}};
  // A network failure must not silently switch an existing player to a paid personal key.
  function prefersInk(){try{return (preference??localStorage.getItem(preferenceKey))==='1'}catch{return preference==='1'}}
  function active(){return scope&&(prefersInk()||selected())}
  function configuredHere(s,lane){return typeof configuredApi==='function'?configuredApi(s,lane):s}
  function usesInk(s,lane){
    if(!scope)return false;
    const route=configuredHere(s,lane);
    return ['@ink','@ink-hui','@ink-songyan'].includes(route.profileId)||(!route.profileId&&active());
  }
  function savePriority(on){
    preference=on?'1':'0';
    try{localStorage.setItem(preferenceKey,preference)}catch{}
    select(on);fallbackNotified=false;
  }
  function notePersonalFallback(){
    if(!fallbackNotified){fallbackNotified=true;toast('这次笔墨不足，改用你自己的接口。')}
  }
  async function acquire(){
    const current=await refresh(true);
    if(current?.active)return;
    if(current?.available&&!current.eligible)throw Error(copy());
    const r=await request('start',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    if(!r.ok||!r.data.active)throw Error(r.data.message||'暂时领不到笔墨。');
    void refresh(true);
  }
  function claim(){
    return typeof navigator!=='undefined'&&navigator.locks?.request?navigator.locks.request('hqy-ink-claim',acquire):acquire();
  }
  async function setPriority(input){
    if(changing){input.checked=active();return}
    if(!input.checked&&!loadSettings().apiKey){
      input.checked=active();toast('还没有自己的接口。保存接口后再关闭笔墨。');return;
    }
    const on=input.checked;
    changing=true;input.disabled=true;
    try{
      if(on)await claim();
      savePriority(on);
      toast(on?'已优先使用笔墨':'已改用自己的接口');
    }catch(e){toast(e?.name==='AbortError'?'暂时连不上笔墨服务。':e.message||'暂时领不到笔墨。')}
    finally{input.checked=active();input.disabled=false;changing=false}
  }
  function priorityPane(){
    return `<div class="sec"><label class="setrow" for="inkPriority"><span class="sk">优先使用笔墨</span>
    <input id="inkPriority" type="checkbox" role="switch"${active()?' checked':''} onchange="Trial.setPriority(this)"></label>
    <div class="sheet-note">未单独分配的用途优先用免费笔墨。已指定接口的用途按所选项走。开启时，笔墨不足可转用已保存的当前接口并按其规则计费；不删除密钥或存档。</div></div>`;
  }
  function copy() {
    if(!snapshot)return '正在读取笔墨…';
    if(!snapshot.available)return '暂时无法读取笔墨，请重试。';
    if(snapshot.accountingPaused)return snapshot.active?'试玩免扣笔墨，原余额保持不变。':(snapshot.eligible?'开新档或继续进度时，可以领试玩并免扣笔墨。':'本轮试玩暂不可领取。');
    if(!snapshot.active){
      if(snapshot.poolExhausted)return '本轮共享笔墨已用完。';
      return snapshot.eligible?'从首页开新档或继续进度时，自动领取笔墨。':'本轮笔墨暂不可领取，可使用自己的接口。';
    }
    if(!Number.isInteger(snapshot.ink))return '暂时无法读取笔墨，请重试。';
    return '剩余笔墨：'+(Number.isSafeInteger(snapshot.remaining)?Number((snapshot.remaining/1000).toFixed(3)):snapshot.ink)+
      (snapshot.poolExhausted?'（本轮共享笔墨已用完）':'');
  }
  function refillText(){
    if(!snapshot?.available)return '在这里查看剩余笔墨。';
    if(snapshot.accountingPaused)return '笔墨余额和问卷稍后恢复。';
    if(snapshot.nextRefillAt)return '每天零点（北京时间）不足 1,000 时补足，已有更多则保留。';
    if(snapshot.replenishes&&!snapshot.poolExhausted)return '今天是本轮最后一次补充。';
    return '本轮不再补充笔墨。';
  }
  const turn=()=>typeof state==='undefined'?0:Number(state?.turn)||0;
  const surveyReady=()=>turn()>=4&&!!snapshot?.available&&!snapshot.surveyAnswered
    && !snapshot.poolExhausted&&!!snapshot.replenishes&&(snapshot.active||snapshot.eligible);
  function surveyOpen(){
    if(!surveyReady())return;
    const dialog=document.getElementById('trialSurveyDialog');
    if(!dialog||dialog.open)return;
    if(typeof UI!=='undefined'&&UI.openNativePopup)UI.openNativePopup(dialog);
    else dialog.showModal();
  }
  function surveyClose(){
    const dialog=document.getElementById('trialSurveyDialog');
    if(!dialog?.open)return;
    if(typeof UI!=='undefined'&&UI.closeNativePopup)UI.closeNativePopup(dialog);
    else dialog.close();
  }
  async function surveySubmit(event){
    event.preventDefault();
    if(surveyBusy||!surveyReady())return;
    const form=event.currentTarget, data=new FormData(form), b=form.querySelector('button[type="submit"]');
    const improve=String(data.get('improve')||'').trim();
    if(!improve){form.elements.improve.focus();toast('请填写第二题；没有的话可以填「无」。');return}
    surveyBusy=true;b.disabled=true;
    try{
      if(!snapshot.active)await claim();
      const res=await request('survey',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({turn:turn(),stars:Number(data.get('stars')),improve,wish:String(data.get('wish')||'').trim()})});
      if(!res.ok||!res.data.submitted)throw Error(res.data.message||'暂时交不了问卷。');
      if(snapshot)snapshot={...snapshot,surveyAnswered:true};
      surveyClose();paint();form.reset();void refresh(true);
      toast(res.data.reward?'问卷已提交，获赠 1,000 笔墨。':'这份问卷已经提交过了。');
    }catch(e){toast(e.name==='AbortError'?'提交超时，请再试一次。':e.message||'暂时交不了问卷。')}
    finally{surveyBusy=false;b.disabled=false}
  }
  let redeemTrigger=null;
  function redeemOpen(button){
    const dialog=document.getElementById('trialPaidRedeemDialog');
    if(!dialog||dialog.open||!snapshot?.redemptionOpen)return;
    const note=dialog.querySelector('#trialPaidRedeemFeedback');if(note)note.textContent='';
    if(typeof UI!=='undefined'&&UI.openNativePopup)UI.openNativePopup(dialog);
    else dialog.showModal();
    dialog.querySelector?.('#trialPaidRedeemTitle')?.focus({preventScroll:true});
    redeemTrigger=button;button.setAttribute('aria-expanded','true');
  }
  function redeemClose(){
    const dialog=document.getElementById('trialPaidRedeemDialog');
    if(!dialog?.open)return;
    if(typeof UI!=='undefined'&&UI.closeNativePopup)UI.closeNativePopup(dialog);
    else dialog.close();
  }
  function redeemClosed(){
    const button=redeemTrigger;redeemTrigger=null;
    button?.setAttribute('aria-expanded','false');button?.focus?.({preventScroll:true});
  }
  let redeemBusy=false;
  async function redeemSubmit(event){
    event.preventDefault();
    const form=event.currentTarget, field=form.elements.code, button=form.querySelector('button[type="submit"]');
    if(redeemBusy||!snapshot?.redemptionOpen)return;
    const code=String(field.value||'').trim();
    if(!code){field.focus();return}
    redeemBusy=true;button.disabled=true;
    const note=form.querySelector('#trialPaidRedeemFeedback');if(note)note.textContent='';
    try{
      const response=await request('redeem',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
      if(!response.ok||!response.data?.redeemed)throw Error(response.data?.message||'暂时无法兑换，请稍后再试。');
      form.reset();redeemClose();
      await refresh(true);
      toast('已兑换 '+response.data.amount+' 笔墨。');
    }catch(e){
      const message=e.name==='AbortError'?'请求超时，请先查看余额再重试。':e.message||'兑换失败。';
      if(note&&document.getElementById('trialPaidRedeemDialog')?.open)note.textContent=message;
      else toast(message);
    }
    finally{redeemBusy=false;button.disabled=false}
  }
  async function createRecovery(button){
    if(button.disabled||!(snapshot?.purchasedInk>0))return;
    button.disabled=true;
    try{
      const r=await request('ink-recovery-new',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if(!r.ok||!r.data.recoveryKey)throw Error(r.data.message||'暂时不能生成找回码。');
      const out=document.getElementById('trialRecoveryResult');
      if(out){out.hidden=false;out.textContent=r.data.recoveryKey;}
      toast('请私下保存新的找回码。旧找回码已失效。');
    }catch(e){toast(e.message||'暂时不能生成找回码。')}
    finally{button.disabled=false}
  }
  async function recoverSubmit(event){
    event.preventDefault();
    const form=event.currentTarget,button=form.querySelector('button[type="submit"]');
    if(button.disabled||!snapshot?.recoveryAvailable)return;
    button.disabled=true;
    try{
      const r=await request('ink-recover',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code:String(form.elements.recovery.value||'').trim()})});
      if(!r.ok||!r.data.recovered)throw Error(r.data.message||'暂时不能找回笔墨。');
      form.reset();await refresh(true);toast('已找回剩余笔墨。请保存新的找回码。');
    }catch(e){toast(e.name==='AbortError'?'请求超时，请先查看余额。':e.message||'暂时不能找回笔墨。')}
    finally{button.disabled=false}
  }
  function paint() {
    const d=document.getElementById('trialQuotaText');if(d)d.textContent=copy();
    const recent=document.getElementById('trialInkLastDebit');if(recent){recent.hidden=!lastDebit;recent.textContent=lastDebit}
    const hint=document.getElementById('trialRefillText');if(hint)hint.textContent=refillText();
    const redeem=document.getElementById('trialPaidRedeem');
    if(redeem)redeem.hidden=!snapshot?.redemptionOpen;
    const recover=document.getElementById('trialPaidRecover');if(recover)recover.hidden=!snapshot?.recoveryAvailable;
    const save=document.getElementById('trialPaidSaveRecovery');if(save)save.hidden=!(snapshot?.purchasedInk>0);
    const ready=surveyReady(), box=document.getElementById('trialSurveyBox'), done=document.getElementById('trialSurveyDone');
    if(box)box.hidden=!ready;
    if(done)done.hidden=!snapshot?.surveyAnswered;
    const dot=document.getElementById('trialSurveyDot');
    if(dot)dot.hidden=!ready;
  }
  async function request(action,opts={}){
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),5000);
    try{
      const url=new URL(action,root);
      if(action==='status')url.searchParams.set('_',Date.now()+'-'+latest);
      const r=await fetch(url,{cache:'no-store',credentials:'same-origin',...opts,signal:ctrl.signal});
      return {ok:r.ok,data:await r.json()};
    }finally{clearTimeout(timer)}
  }
  function refresh(force=false){
    if(!scope)return Promise.resolve(null);
    if(!force){
      if(statusInFlight)return statusInFlight;
      if(snapshot?.available&&Date.now()-statusAt<3000){paint();return Promise.resolve(snapshot)}
    }
    const seq=++latest;
    const run=(async()=>{
      try {
        const r=await request('status');
        if(seq===latest){snapshot=r.ok?r.data:{available:false};statusAt=Date.now()}
      }catch{if(seq===latest)snapshot={available:false}}
      if(seq===latest){paint();maybeShowNotice()}
      else if(statusInFlight)return statusInFlight;
      return snapshot;
    })();
    statusInFlight=run;
    const clear=()=>{if(statusInFlight===run)statusInFlight=null};
    void run.then(clear,clear);
    return run;
  }
  async function enter(mode){
    if(!scope)return mode==='continue'?Game.continueGame():Game.askNewGame();
    if(pending)return;
    pending=true;
    const buttons=['btnContinue','btnNewGame'].map(id=>document.getElementById(id)).filter(Boolean);
    buttons.forEach(b=>b.disabled=true);
    try{
      const settings=loadSettings();
      const routes=['story','other'].map(lane=>configuredHere(settings,lane));
      if(!routes.some(x=>x.apiKey||x.profileId)){
        const current=await refresh();
        if(!active()||(current?.available&&!current.active&&current.eligible)){
          try{await claim();select(true)}
          catch(e){toast(e?.name==='AbortError'?'暂时连不上笔墨服务，稍后可重试。':e?.message||'暂时领不到笔墨。')}
        }
      }
      // Do not block reading an existing save or the normal opening if the grant service fails.
      if(mode==='continue')await Game.continueGame();
      else await Game.showStartPath();
    }finally{pending=false;buttons.forEach(b=>b.disabled=false)}
  }
  document.addEventListener('DOMContentLoaded',refresh);
  // Compatibility for a briefly stale cached home page: enter by its normal save choice.
  const start=()=>enter(typeof loadCurrent==='function'&&loadCurrent()?'continue':'new');
  return {scope,start,enter,active,usesInk,claim,refresh,settle,enabled:id=>!!snapshot?.available&&(id==='hui'||!!snapshot.inkV2),closeInkNotice,routeType:(s,lane)=>configuredHere(s,lane).profileId==='@ink-songyan'?'songyan':'hui',routeModel:(s,lane)=>configuredHere(s,lane).profileId==='@ink-songyan'?'松烟墨':'徽墨',priorityPane,setPriority,prefersInk,notePersonalFallback,stop:()=>{if(!prefersInk())select(false);paint()},endpoint:()=>new URL('chat',root).href,
    surveyOpen,surveyClose,surveySubmit,surveyReady,redeemOpen,redeemClose,redeemClosed,redeemSubmit,createRecovery,recoverSubmit,
    pane:(routing='')=>{Promise.resolve().then(refresh);return `<div class="sec"><div class="sec-cap" style="position:relative">笔墨
    <button type="button" class="rule-info" style="position:absolute;right:0;top:0" aria-label="笔墨说明" aria-controls="trialInkInfo" aria-expanded="false" onclick="const p=document.getElementById('trialInkInfo');p.hidden=!p.hidden;this.setAttribute('aria-expanded',String(!p.hidden))">i</button></div>
    <p id="trialInkInfo" class="sheet-note" hidden>笔墨用来生成剧情和对白。每天北京时间零点，不足 1,000 就补到 1,000，已有更多照常保留。同一个试玩凭证只能提交一次问卷、领取一次奖励，用完也可以用自己的接口继续原档。</p>
    <div class="sheet-note" id="trialQuotaText" aria-live="polite">${copy()}</div>
    <p id="trialInkLastDebit" class="sheet-note" aria-live="polite" ${lastDebit?'':'hidden'}>${lastDebit}</p>
    <div class="sheet-note" id="trialRefillText">${refillText()}</div>
    <p class="sheet-note"><strong>徽墨：</strong>回话更快，行文直白，叙述偏长；同等用量多扣约四分之一。<br><strong>松烟墨：</strong>回话稍慢，文风凝练灵动；同等用量更省。</p>
    <div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh(true)">查看最新笔墨</button></div>
    <div id="trialPaidRedeem" ${snapshot?.redemptionOpen?'':'hidden'}>
      <div class="setbtns"><button type="button" class="btn btn-line" aria-haspopup="dialog" aria-controls="trialPaidRedeemDialog" aria-expanded="false" onclick="Trial.redeemOpen(this)">兑换笔墨</button></div>
      <style>#trialPaidRedeemTitle:focus{outline:none}#trialPaidRedeemClose:focus-visible{outline:none;text-decoration:underline;text-underline-offset:3px}</style>
      <dialog id="trialPaidRedeemDialog" aria-labelledby="trialPaidRedeemTitle" onclose="Trial.redeemClosed()"
        style="position:fixed;inset:0;margin:auto;width:min(330px,calc(100vw - 36px));max-height:76vh;box-sizing:border-box;overflow:auto;background:var(--card);color:var(--ink);border:0;border-radius:12px;padding:14px 16px 16px;box-shadow:0 12px 36px #382a2340">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px">
          <strong id="trialPaidRedeemTitle" tabindex="-1" autofocus>笔墨补给包</strong>
          <button type="button" id="trialPaidRedeemClose" aria-label="关闭兑换笔墨" onclick="Trial.redeemClose()" style="appearance:none;background:transparent;border:0;border-radius:50%;padding:0;width:36px;height:36px;color:var(--ink);font-size:23px;cursor:pointer">×</button>
        </div>
        <p class="sheet-note">1 元 = 1000 笔墨。补给包只补充笔墨，不解锁玩法。</p>
        <form onsubmit="Trial.redeemSubmit(event)">
          <label for="trialPaidCode" style="display:block;margin-bottom:6px">兑换码</label>
          <input id="trialPaidCode" name="code" type="text" maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" required style="width:100%;box-sizing:border-box;font-size:16px;min-height:40px">
          <p id="trialPaidRedeemFeedback" role="alert"></p>
          <div class="setbtns"><button type="submit" class="btn btn-line" style="width:100%">确认兑换</button></div>
          <p class="sheet-note">每个码只可兑换一次。请用平时游玩的浏览器兑换，并保存找回码。</p>
        </form>
      </dialog>
    </div>
    <details id="trialPaidRecover" ${snapshot?.recoveryAvailable?'':'hidden'}>
      <summary>找回已购笔墨</summary>
      <div class="sec">
        <button type="button" class="btn btn-line" id="trialPaidSaveRecovery" ${snapshot?.purchasedInk>0?'':'hidden'} onclick="Trial.createRecovery(this)">生成新的找回码</button>
        <output id="trialRecoveryResult" class="sheet-note" aria-live="polite" hidden></output>
        <p class="sheet-note">换设备或清理浏览器前，请私下保存找回码。找回只转移已购笔墨，不转移存档。</p>
        <form onsubmit="Trial.recoverSubmit(event)">
          <label for="trialRecoveryCode">找回码</label>
          <input id="trialRecoveryCode" name="recovery" maxlength="65" autocomplete="off" spellcheck="false" required>
          <div class="setbtns"><button type="submit" class="btn btn-line">找回笔墨</button></div>
        </form>
      </div>
    </details>
    ${routing}
    <section id="trialSurveyBox" ${surveyReady()?'':'hidden'}>
      <button type="button" id="trialSurveyOpen" class="btn btn-line" aria-haspopup="dialog" aria-controls="trialSurveyDialog" onclick="Trial.surveyOpen()">填写问卷 · 送 1,000 笔墨</button>
    </section>
    <p id="trialSurveyDone" class="sheet-note" ${snapshot?.surveyAnswered?'':'hidden'}>问卷已提交，多谢。</p></div>`}};
})();
function hasStoryApi(){const s=loadSettings();return Trial.usesInk(s,'story')||!!configuredApi(s,'story').apiKey}
