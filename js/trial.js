/* Anonymous trial uses an HttpOnly session; saved personal API settings stay separate. */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href);
  let active=false, pending=false;
  const selected=()=>{try{return localStorage.getItem('hqy_trial_selected')==='1'}catch{return false}};
  const select=on=>{try{if(on)localStorage.setItem('hqy_trial_selected','1');else localStorage.removeItem('hqy_trial_selected')}catch{}};
  const trialOn=()=>active&&selected();
  const button=()=>document.getElementById('trialStart');
  async function status(){
    if(!button())return;
    try{
      const r=await fetch(new URL('status',root),{cache:'no-store'});
      const data=await r.json();
      active=!!data.active;
      if(!active)select(false);
      button().hidden=!r.ok||!data.available;
      const note=document.getElementById('trialNote');if(note)note.hidden=button().hidden;
    }catch{button().hidden=true}
  }
  async function start(){
    if(pending)return;
    pending=true;button().disabled=true;
    try{
      const r=await fetch(new URL('start',root),{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      const data=await r.json();
      if(!r.ok||!data.active)throw new Error(data.message||'本轮试玩暂未开放。');
      active=true;select(true);
      if(typeof state!=='undefined'&&state){ toast('已切换到试玩，可继续当前存档。'); }
      else await Game.showStartPath();
    }catch(e){toast(e.message||'暂时无法开始试玩。')}
    finally{pending=false;button().disabled=false}
  }
  document.addEventListener('DOMContentLoaded',status);
  return {start,active:trialOn,stop:()=>select(false),endpoint:()=>new URL('chat',root).href};
})();
function hasStoryApi(){return (typeof Trial!=='undefined'&&Trial.active())||!!loadSettings().apiKey}
