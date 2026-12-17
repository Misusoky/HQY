/* Only included in the public edition. Trial credentials and balances are server-side. */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href);
  const pref='hqy_trial_selected';
  let snapshot=null, pending=false, latest=0, picked=false;
  const selected=()=>{try{return picked||localStorage.getItem(pref)==='1'}catch{return picked}};
  const select=on=>{picked=!!on;try{if(on)localStorage.setItem(pref,'1');else localStorage.removeItem(pref)}catch{}};
  // A network failure must not silently switch an existing player to a paid personal key.
  function active(){return selected()}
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
      if(!active()&&!loadSettings().apiKey){
        const acquire=async()=>{
          const current=await refresh();
          if(current?.active){select(true);return}
          if(current?.available&&!current.eligible){toast(copy());return}
          const r=await request('start',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
          if(!r.ok||!r.data.active)throw new Error(r.data.message||'暂时领不到笔墨。');
          select(true);
          void refresh();
        };
        try{
          if(typeof navigator!=='undefined'&&navigator.locks?.request)
            await navigator.locks.request('hqy-ink-claim',acquire);
          else await acquire();
        }catch(e){toast(e?.name==='AbortError'?'暂时连不上笔墨服务，稍后可重试。':e?.message||'暂时领不到笔墨。')}
      }
      // Do not block reading an existing save or the normal opening if the grant service fails.
      if(mode==='continue')await Game.continueGame();
      else await Game.showStartPath();
    }finally{pending=false;buttons.forEach(b=>b.disabled=false)}
  }
  const backupKey='hqy_before_standard_v1';
  const saveSlots=[['sgd_current','当前档'],['sgd_slot_auto','自动档'],...Array.from({length:3},(_,i)=>['sgd_slot_'+(i+1),'档位 '+(i+1)])];
  function backup(){
    const key=backupKey;
    try{
      if(localStorage.getItem(key))return;
      const saved={};for(const [k] of saveSlots){const v=localStorage.getItem(k);if(v)saved[k]=v;}
      localStorage.setItem(key,JSON.stringify(saved));
    }catch{}
  }
  function readBackup(){try{return JSON.parse(localStorage.getItem(backupKey)||'{}')||{}}catch{return {}}}
  function downloadBackup(i){
    const item=saveSlots[i];if(!item)return;
    const raw=readBackup()[item[0]];
    if(!raw){toast('这个位置没有切版前的备份。');return}
    const a=document.createElement('a');const u=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    a.href=u;a.download='红墙引-切版前-'+item[1]+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  }
  function backupPane(){
    const saved=readBackup();
    const buttons=saveSlots.map(([key,label],i)=>saved[key]?`<button type="button" class="btn btn-line" onclick="Trial.downloadBackup(${i})">${label}</button>`:'').join('');
    return buttons?'<div class="sec"><div class="sec-cap">切版前备份</div><div class="setbtns">'+buttons+'</div></div>':'';
  }
  backup(); // Preserve the previous raw slots in this same browser before the game can rewrite them.
  document.addEventListener('DOMContentLoaded',refresh);
  // Compatibility for a briefly stale cached home page: enter by its normal save choice.
  const start=()=>enter(typeof loadCurrent==='function'&&loadCurrent()?'continue':'new');
  return {start,enter,active,refresh,stop:()=>{select(false);paint()},endpoint:()=>new URL('chat',root).href,downloadBackup,
    pane:()=>`<div class="sec"><div class="sec-cap">笔墨</div>
    <div class="sheet-note" id="trialQuotaText" aria-live="polite">${copy()}</div>
    <div class="sheet-note" id="trialRefillText">${refillText()}</div>
    <div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh()">查看最新笔墨</button></div>
    <div class="sheet-note">笔墨用完后，原档还在，也可到「API设置」用自己的接口继续。</div></div>
    ${backupPane()}`};
})();
function hasStoryApi(){return (typeof Trial!=='undefined'&&Trial.active())||!!loadSettings().apiKey}
