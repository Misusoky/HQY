/* Only included in the public edition. Trial credentials and balances are server-side. */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href);
  const pref='hqy_trial_selected';
  const preferenceKey='hqy_ink_priority';
  let snapshot=null, pending=false, latest=0, picked=false, preference=null, changing=false, fallbackNotified=false;
  const selected=()=>{try{return picked||localStorage.getItem(pref)==='1'}catch{return picked}};
  const select=on=>{picked=!!on;try{if(on)localStorage.setItem(pref,'1');else localStorage.removeItem(pref)}catch{}};
  // A network failure must not silently switch an existing player to a paid personal key.
  function prefersInk(){try{return (preference??localStorage.getItem(preferenceKey))==='1'}catch{return preference==='1'}}
  function active(){return prefersInk()||selected()}
  function configuredHere(s,lane){return typeof configuredApi==='function'?configuredApi(s,lane):s}
  function usesInk(s,lane){
    const route=configuredHere(s,lane);
    return route.profileId==='@ink'||(!route.profileId&&active());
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
    const current=await refresh();
    if(current?.active)return;
    if(current?.available&&!current.eligible)throw Error(copy());
    const r=await request('start',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    if(!r.ok||!r.data.active)throw Error(r.data.message||'暂时领不到笔墨。');
    void refresh();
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
    if(!snapshot.active){
      if(snapshot.poolExhausted)return '本轮共享笔墨已用完。';
      return snapshot.eligible?'从首页开新档或继续进度时，自动领取笔墨。':'本轮笔墨暂不可领取，可使用自己的接口。';
    }
    if(!Number.isInteger(snapshot.ink)||!Number.isInteger(snapshot.inkLimit))return '暂时无法读取笔墨，请重试。';
    return '剩余笔墨：'+snapshot.ink+' / '+snapshot.inkLimit+
      (snapshot.poolExhausted?'（本轮共享笔墨已用完）':'');
  }
  function refillText(){
    if(!snapshot?.available)return '在这里查看剩余笔墨。';
    if(snapshot.nextRefillAt)return '每天零点（北京时间）补到 1,000 笔墨，不累积。';
    if(snapshot.replenishes&&!snapshot.poolExhausted)return '今天是本轮最后一次补充。';
    return '本轮不再补充笔墨。';
  }
  function paint() {
    const d=document.getElementById('trialQuotaText');if(d)d.textContent=copy();
    const hint=document.getElementById('trialRefillText');if(hint)hint.textContent=refillText();
  }
  async function request(action,opts={}){
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),5000);
    try{
      const r=await fetch(new URL(action,root),{cache:'no-store',credentials:'same-origin',...opts,signal:ctrl.signal});
      return {ok:r.ok,data:await r.json()};
    }finally{clearTimeout(timer)}
  }
  async function refresh(){
    const seq=++latest;
    try {
      const r=await request('status');
      if(seq===latest)snapshot=r.ok?r.data:{available:false};
    }catch{if(seq===latest)snapshot={available:false}}
    if(seq===latest)paint();
    return snapshot;
  }
  async function enter(mode){
    if(pending)return;
    pending=true;
    const buttons=['btnContinue','btnNewGame'].map(id=>document.getElementById(id)).filter(Boolean);
    buttons.forEach(b=>b.disabled=true);
    try{
      const settings=loadSettings();
      const routes=['story','other'].map(lane=>configuredHere(settings,lane));
      if(!active()&&!routes.some(x=>x.apiKey||x.profileId)){
        try{await claim();select(true)}
        catch(e){toast(e?.name==='AbortError'?'暂时连不上笔墨服务，稍后可重试。':e?.message||'暂时领不到笔墨。')}
      }
      // Do not block reading an existing save or the normal opening if the grant service fails.
      if(mode==='continue')await Game.continueGame();
      else await Game.showStartPath();
    }finally{pending=false;buttons.forEach(b=>b.disabled=false)}
  }
  document.addEventListener('DOMContentLoaded',refresh);
  // Compatibility for a briefly stale cached home page: enter by its normal save choice.
  const start=()=>enter(typeof loadCurrent==='function'&&loadCurrent()?'continue':'new');
  return {start,enter,active,usesInk,claim,refresh,priorityPane,setPriority,prefersInk,notePersonalFallback,stop:()=>{if(!prefersInk())select(false);paint()},endpoint:()=>new URL('chat',root).href,
    pane:()=>`<div class="sec"><div class="sec-cap">笔墨</div>
    <div class="sheet-note" id="trialQuotaText" aria-live="polite">${copy()}</div>
    <div class="sheet-note" id="trialRefillText">${refillText()}</div>
    <div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh()">查看最新笔墨</button></div>
    <div class="sheet-note">笔墨用完后，原档还在，也可到「API设置」用自己的接口继续。</div></div>`};
})();
function hasStoryApi(){return (typeof Trial!=='undefined'&&Trial.active())||!!loadSettings().apiKey}
