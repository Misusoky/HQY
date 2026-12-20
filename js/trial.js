/* 内测笔墨和自配接口分开保存。不读、不改公开试玩余额。 */
const Trial=(()=>{
  const root=new URL('./api/trial/',location.href), scope=location.hostname==='dev.hongqiangyin-preview.pages.dev';
  const models={hui:'deepseek-flash',songyan:'claude-haiku-5-5'}, names={hui:'徽墨',songyan:'松烟墨'};
  const aliases={'@ink-hui':'hui','@ink-songyan':'songyan'};
  const selectedKey='hqy_dev_ink_on', typeKey='hqy_dev_ink_type';
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const write=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}};
  let snapshot=null,sequence=0,pending=null,draftType=null,selected=null;
  const enabled=id=>snapshot?.available===true&&Array.isArray(snapshot.enabledInkTypes)&&snapshot.enabledInkTypes.includes(id);
  const active=()=>scope&&(selected??(read(selectedKey)==='1'));
  const select=on=>{selected=on;write(selectedKey,on?'1':null);paint()};
  const defaultType=()=>(draftType??read(typeKey))==='songyan'?'songyan':'hui';
  const profile=(s,lane)=>configuredApi(s,lane).profileId||'';
  const routeType=(s,lane)=>aliases[profile(s,lane)]||defaultType();
  const routeModel=(s,lane)=>models[routeType(s,lane)];
  function usesInk(s,lane){if(!scope)return false;const id=profile(s,lane);return id==='@ink'||!!aliases[id]||(!id&&active())}
  function choose(value){if(enabled(value)){draftType=value;write(typeKey,draftType)}paint()}
  function statusText(){
    if(!snapshot)return '正在读取内测笔墨…';
    if(snapshot.available!==true)return '内测笔墨暂不可用，自配接口不受影响。';
    if(!snapshot.active)return snapshot.eligible?'尚未领取内测名额。':'内测名额暂不可领。';
    return Number.isSafeInteger(snapshot.ink)?'剩余笔墨：'+snapshot.ink+' / '+snapshot.inkLimit:'暂时读不到内测笔墨。';
  }
  const canToggle=()=>active()||(snapshot?.available&&(snapshot.active||snapshot.eligible));
  const toggleText=()=>active()?'关闭优先使用':snapshot?.active?'优先使用笔墨':'领取并使用笔墨';
  function paint(){
    const get=id=>document.getElementById(id);
    const status=get('trialQuotaText');if(status)status.textContent=statusText();
    for(const radio of document.querySelectorAll('input[data-dev-ink]')){
      const x=radio.dataset.devInk;radio.disabled=!enabled(x);radio.checked=defaultType()===x;
    }
    for(const badge of document.querySelectorAll('[data-dev-ink-off]'))badge.hidden=enabled(badge.dataset.devInkOff);
    const action=get('devInkUse');if(action){action.disabled=!canToggle();action.textContent=toggleText()}
    for(const option of document.querySelectorAll('option[data-ink-type]'))option.disabled=!enabled(option.dataset.inkType);
  }
  async function request(action,post=false){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8500);
    const options={cache:'no-store',redirect:'error',credentials:'same-origin',signal:ctrl.signal};
    if(post)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    try{const r=await fetch(new URL(action,root),options);return {ok:r.ok,data:await r.json()}}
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
    if(active()){select(false);toast('已关闭优先使用笔墨。API 页单独指定的分工不变。');return}
    button.disabled=true;try{await claim();select(true);toast('已优先使用笔墨')}catch(e){toast(e.message||'暂时领不到内测名额。')}finally{paint()}
  }
  function priorityPane(){return '<p class="sheet-note">默认用哪种墨、是否优先用墨，可以在「笔墨」页调整。</p>';}
  function showInfo(button){
    const info=document.getElementById('devInkInfo');
    if(!info)return;
    info.hidden=!info.hidden;
    button.setAttribute('aria-expanded',String(!info.hidden));
  }
  function pane(){
    if(!snapshot||(snapshot.nextRefillAt&&Date.now()>=snapshot.nextRefillAt))void refresh();
    const rows=Object.keys(models).map(x=>
      '<label style="display:flex;align-items:center;gap:12px;cursor:pointer;padding:10px 0;border-bottom:1px solid var(--line)">'+
      '<input type="radio" style="flex:none;width:18px;height:18px;accent-color:var(--cinnabar)" name="devInkType" value="'+x+'" data-dev-ink="'+x+'" onchange="Trial.choose(this.value)"'+(defaultType()===x?' checked':'')+(enabled(x)?'':' disabled')+'>'+
      '<span class="sk">'+names[x]+' <small data-dev-ink-off="'+x+'"'+(enabled(x)?' hidden':'')+'>暂不可用</small></span></label>').join('');
    const info='<div id="devInkInfo" hidden style="margin:2px 0 12px;padding:9px 12px;border:1px solid var(--line);border-radius:8px">'+
      '<p class="sheet-note" style="margin:0 0 7px"><strong>笔墨用在哪？</strong> 生成对白或剧情会用到笔墨。徽墨是默认选项，松烟墨的对白偏简练，可能要多等一会儿。两种墨共用同一份余额，换墨不会多领一份。</p>'+
      '<p class="sheet-note" style="margin:0 0 7px"><strong>笔墨用完了怎么办？</strong> 每天北京时间零点补到 1000，不是每天再加 1000。也可以去「设置 → API设置」使用自己的接口，这样不会扣这里的笔墨。</p>'+
      '<p class="sheet-note" style="margin:0"><strong>想让两种墨做不同的事？</strong> 去「API设置 → 接口分工」，可以分别给剧情对话和其他用途选墨。指定过的就按分工走；选「笔墨（跟随笔墨页）」才用这里的默认。</p></div>';
    return '<div class="sec"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'+
      '<div class="sec-cap" style="flex:1;margin:0">笔墨</div>'+
      '<button type="button" class="btn btn-ghost" aria-label="笔墨说明" aria-expanded="false" aria-controls="devInkInfo" onclick="Trial.showInfo(this)" style="display:grid;place-items:center;width:36px;height:36px;min-width:36px;padding:0"><span aria-hidden="true" style="display:grid;place-items:center;width:17px;height:17px;border:1px solid currentColor;border-radius:50%;font:600 italic 12px/1 Georgia,serif">i</span></button></div>'+info+
      '<div class="sheet-note" id="trialQuotaText" aria-live="polite" style="margin:0 0 5px">'+statusText()+'</div>'+rows+
      '<div class="setbtns"><button type="button" class="btn btn-line" onclick="Trial.refresh()">刷新笔墨</button>'+
      '<button id="devInkUse" type="button" class="btn btn-paper" onclick="Trial.toggle(this)"'+(canToggle()?'':' disabled')+'>'+toggleText()+'</button></div></div>';
  }
  if(scope)document.addEventListener('DOMContentLoaded',refresh);
  return {scope,active,usesInk,routeModel,routeType,enabled,claim,refresh,pane,priorityPane,toggle,choose,showInfo,stop:()=>select(false),endpoint:()=>new URL('chat',root).href};
})();
function hasStoryApi(){const s=loadSettings();return Trial.usesInk(s,'story')||!!configuredApi(s,'story').apiKey}
