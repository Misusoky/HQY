/* Only included in the public edition. Trial credentials and balances are server-side. */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href);
  const pref='hqy_trial_selected';
  let snapshot=null, pending=false, latest=0;
  const selected=()=>{try{return localStorage.getItem(pref)==='1'}catch{return false}};
  const select=on=>{try{if(on)localStorage.setItem(pref,'1');else localStorage.removeItem(pref)}catch{}};
  // During refresh, retain the chosen mode and let the server decide whether its cookie is valid.
  // Never fall back to a personal API silently.
  function active(){return selected()}
  function copy() {
    if(!snapshot)return '正在读取试玩额度…';
    if(!snapshot.available)return '暂时无法读取试玩额度，请重试。';
    if(!snapshot.active)return snapshot.eligible?'还没领取试玩额度，不用充值。':'本批名额已领完，可使用自己的 API。';
    const budget=Number(snapshot.budget), remaining=Number(snapshot.remaining);
    if(!Number.isFinite(budget)||budget<=0||snapshot.remaining==null||!Number.isFinite(remaining))return '暂时无法读取试玩额度，请重试。';
    const percent=Math.max(0,Math.min(100,remaining/budget*100));
    return '剩余试玩额度：'+(percent>0&&percent<1?'不到 1%':Math.floor(percent)+'%');
  }
  function paint() {
    const b=document.getElementById('trialStart');
    if(b)b.hidden=!snapshot?.available;
    const d=document.getElementById('trialQuotaText');if(d)d.textContent=copy();
  }
  async function refresh(){
    const seq=++latest;
    try {
      const u=new URL('status',root);u.searchParams.set('_',String(Date.now()));
      const r=await fetch(u,{cache:'no-store',credentials:'same-origin'});
      const d=await r.json();if(seq===latest)snapshot=r.ok?d:{available:false};
    }catch{if(seq===latest)snapshot={available:false}}
    if(seq===latest)paint();
  }
  async function start(){
    if(pending)return;
    pending=true;
    const b=document.getElementById('trialStart');if(b)b.disabled=true;
    try {
      const r=await fetch(new URL('start',root),{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      const d=await r.json();if(!r.ok||!d.active)throw new Error(d.message||'本轮试玩暂未开放。');
      select(true);
      if(typeof state!=='undefined'&&state){toast('已切换到试玩，原档保留。');}
      else if(typeof loadCurrent==='function'&&loadCurrent()){Game.continueGame();}
      else {await Game.showStartPath();}
    }catch(e){toast(e.message||'暂时无法开始试玩。')}
    finally{pending=false;if(b)b.disabled=false;void refresh();}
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
  return {start,active,refresh,stop:()=>{select(false);paint()},endpoint:()=>new URL('chat',root).href,downloadBackup,
    pane:()=>`<div class="sec"><div class="sec-cap">试玩额度</div>
    <div class="sheet-note" id="trialQuotaText" aria-live="polite">${copy()}</div>
    <div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh()">刷新额度</button></div>
    <div class="sheet-note">对话由 DeepSeek 生成。额度用完后，原档还在，可到「API设置」接自己的接口。</div></div>
    ${backupPane()}`};
})();
function hasStoryApi(){return (typeof Trial!=='undefined'&&Trial.active())||!!loadSettings().apiKey}
