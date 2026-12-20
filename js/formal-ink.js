/* Formal uses the public trial ledger through an explicit, same-browser one-time link. */
const Trial=(()=>{
  const hub=new URL('https://hongqiangyin-preview.pages.dev/');
  const root=new URL('api/trial/',hub), key='hqy_formal_ink_token_v1', pref='hqy_formal_ink_preferred';
  const pending='hqy_formal_ink_link_v1', seen='hqy_formal_ink_notice_v1';
  const hex=/^[a-f0-9]{64}$/;
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const put=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}};
  let snapshot=null,queue=0,noticePending=false,lastDebit='';
  const fmtUnits=n=>String(Number((n/1000).toFixed(3)));
  const credentials=()=>hex.test(read(key)??'')?{'Authorization':'Bearer '+read(key)}:{};
  const isLinked=()=>hex.test(read(key)??'')&&snapshot?.needsLink!==true;
  const active=()=>isLinked()&&read(pref)==='1';
  const routeType=(s,lane)=>configuredApi(s,lane).profileId==='@ink-songyan'?'songyan':'hui';
  const routeModel=(s,lane)=>routeType(s,lane)==='songyan'?'松烟墨':'徽墨';
  function usesInk(s,lane){
    const id=configuredApi(s,lane).profileId||'';
    return ['@ink','@ink-hui','@ink-songyan'].includes(id)||!id&&active();
  }
  const endpoint=()=>new URL('chat',root).href;
  const err='暂时连不上共享笔墨，可稍后重试或继续用自己的接口。';
  async function request(action,body,keepalive=false){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000);
    try{
      const opts={mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal,
        headers:action==='bridge-exchange'?{}:credentials()};
      if(body)Object.assign(opts,{method:'POST',keepalive,headers:{...opts.headers,'Content-Type':'application/json'},body:JSON.stringify(body)});
      const r=await fetch(new URL(action,root),opts);
      return {ok:r.ok,status:r.status,data:await r.json()};
    }finally{clearTimeout(timer)}
  }
  const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
  async function startLink(){
    if(!snapshot?.available){await refresh();if(!snapshot?.available){toast(err);return}}
    try{
      const state=rand(),verifier=rand();
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
      const challenge=btoa(String.fromCharCode(...digest)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
      sessionStorage.setItem(pending,JSON.stringify({state,verifier,at:Date.now()}));
      const url=new URL('ink-link/',hub);url.search=new URLSearchParams({state,challenge});
      location.assign(url.href);
    }catch{toast('这个浏览器暂时不能建立笔墨连接。自配接口仍可用。')}
  }
  async function finishLink(){
    const p=new URLSearchParams(location.hash.slice(1));
    const code=p.get('ink_code'),state=p.get('ink_state');
    if(!code&&!state)return;
    window.history.replaceState(null,'',location.pathname+location.search);
    try{
      const local=JSON.parse(sessionStorage.getItem(pending));sessionStorage.removeItem(pending);
      if(!hex.test(code??'')||!local||local.state!==state||Date.now()-local.at>600000)throw Error('连接已经过期，请重新连接。');
      const r=await request('bridge-exchange',{code,verifier:local.verifier});
      if(!r.ok||!hex.test(r.data.token??''))throw Error(r.data.message||'暂时连不上共享笔墨。');
      put(key,r.data.token);
      const s=loadSettings();
      if(!s.apiKey&&!s.storyApiProfile&&!s.otherApiProfile)put(pref,'1');
      toast('已连接共享笔墨，原存档和自配接口不变。');
    }catch(e){toast(e?.name==='AbortError'?err:e.message||err)}
  }
  async function claim(){
    if(!snapshot)await refresh();
    if(snapshot?.active&&isLinked())return;
    throw Error(snapshot?.available?'请先在「笔墨」页连接共享额度。':err);
  }
  function setPriority(input){
    if(input.checked&&(!snapshot?.active||!isLinked())){input.checked=false;toast('请先连接共享笔墨。');return}
    if(!input.checked&&!loadSettings().apiKey){input.checked=active();toast('请先保存自己的接口，再关闭默认笔墨。');return}
    put(pref,input.checked?'1':null);paint();
  }
  function copy(){
    if(!snapshot)return '正在读取笔墨…';
    if(!snapshot.available)return '共享笔墨暂未开放。自配接口照常可用。';
    if(snapshot.needsLink===true||!isLinked())return '连接后，使用同一浏览器在试玩站领取的额度。';
    if(!snapshot.active)return '笔墨连接已失效，请重新连接。';
    if(snapshot.poolExhausted)return '本轮共享笔墨已用完，自配接口照常可用。';
    return Number.isSafeInteger(snapshot.remaining)?'剩余笔墨：'+fmtUnits(snapshot.remaining):Number.isInteger(snapshot.ink)?'剩余笔墨：'+snapshot.ink:'暂时读不到余额。';
  }
  function paint(){
    const g=id=>document.getElementById(id);
    const menu=g('btnFormalInk');if(menu)menu.hidden=!snapshot?.available||snapshot.active===true;
    const line=g('formalInkBalance');if(line)line.textContent=copy();
    const recent=g('formalInkLastDebit');if(recent){recent.hidden=!lastDebit;recent.textContent=lastDebit}
    const btn=g('formalInkLink');if(btn)btn.hidden=!snapshot?.available||snapshot.active===true;
    const switchRow=g('formalInkSwitchRow');if(switchRow)switchRow.hidden=!snapshot?.active;
    const toggle=g('formalInkSwitch');if(toggle)toggle.checked=active();
    const survey=g('trialSurveyBox');if(survey)survey.hidden=!surveyReady();
    const done=g('trialSurveyDone');if(done)done.hidden=!snapshot?.surveyAnswered;
    const notice=g('trialInkNotice');
    if(snapshot?.inkV2&&!snapshot.poolExhausted&&snapshot.active&&notice&&!notice.open&&!noticePending&&!read(seen)){
      noticePending=true;
      void request('notice',{}).then(r=>{
        if(!r.ok||r.data.pending)return;
        if(r.data.show)notice.showModal();
        put(seen,'1');
      }).catch(()=>{}).finally(()=>{noticePending=false});
    }
  }
  async function refresh(){
    const sequence=++queue;
    let next;
    try{const r=await request('status');next=r.ok?r.data:{available:false}}catch{next={available:false}}
    if(sequence===queue){snapshot=next;paint()}
    return snapshot;
  }
  async function settle(actionId,inkReceipt,type){
    for(let i=0;i<2;i++){
      try{
        const r=await request('settle',{actionId,inkReceipt},true);
        if(r.ok&&r.data.settled&&typeof r.data.inkCharge==='number'){
          lastDebit='上次消耗：'+(type==='songyan'?'松烟墨':'徽墨')+' '+r.data.inkCharge+' 笔';
          paint();
        }
        if(r.ok||r.status<500)break;
      }catch{}
    }
    void refresh();
  }
  const turn=()=>typeof state==='undefined'?0:Number(state?.turn)||0;
  const surveyReady=()=>turn()>=4&&!!snapshot?.active&&snapshot.replenishes&&!snapshot.poolExhausted&&!snapshot.surveyAnswered;
  function surveyOpen(){const d=document.getElementById('trialSurveyDialog');if(surveyReady()&&d&&!d.open)d.showModal()}
  function surveyClose(){const d=document.getElementById('trialSurveyDialog');if(d?.open)d.close()}
  let surveyBusy=false;
  async function surveySubmit(event){
    event.preventDefault();if(!surveyReady()||surveyBusy)return;
    const form=event.currentTarget, data=new FormData(form), button=form.querySelector('button[type="submit"]');
    const improve=String(data.get('improve')||'').trim();
    if(!improve){form.elements.improve.focus();toast('请填写第二题；没有的话可以填「无」。');return}
    surveyBusy=true;button.disabled=true;
    try{
      const r=await request('survey',{stars:Number(data.get('stars')),turn:turn(),improve,wish:String(data.get('wish')||'').trim()});
      if(!r.ok||!r.data.submitted)throw Error(r.data.message||'暂时交不了问卷。');
      snapshot={...snapshot,surveyAnswered:true};surveyClose();form.reset();paint();void refresh();
      toast(r.data.reward?'问卷已提交，获赠 1,000 笔墨。':'这份问卷已经提交过了。');
    }catch(e){toast(e.message||err)}finally{surveyBusy=false;button.disabled=false}
  }
  document.addEventListener('DOMContentLoaded',async()=>{await finishLink();await refresh()});
  function pane(){
    Promise.resolve().then(refresh);
    return `<div class="sec"><div class="sec-cap">共享笔墨</div><p id="formalInkBalance" class="sheet-note" aria-live="polite">${copy()}</p><p class="sheet-note" id="formalInkLastDebit" aria-live="polite" ${lastDebit?'':'hidden'}>${lastDebit}</p>
      <p class="sheet-note">两站共用余额和问卷奖励；两站的存档各自保留。</p>
      <button type="button" class="btn btn-line" id="formalInkLink" ${!snapshot?.available||snapshot.active?'hidden':''} onclick="Trial.startLink()">连接共享笔墨</button>
      <p class="sheet-note"><strong>徽墨：</strong>回话更快，同等用量多扣约四分之一。<br><strong>松烟墨：</strong>文风更凝练，回话稍慢，同等用量更省。</p>
      <section id="trialSurveyBox" ${surveyReady()?'':'hidden'}>
        <button type="button" class="btn btn-line" onclick="Trial.surveyOpen()">填写问卷 · 送 1,000 笔墨</button></section>
      <p id="trialSurveyDone" class="sheet-note" ${snapshot?.surveyAnswered?'':'hidden'}>已提交问卷，两站不重复领取。</p>
      ${typeof UI!=='undefined'?UI.paneApiAssignments(true):''}</div>`;
  }
  return {endpoint,routeModel,routeType,active,usesInk,claim,refresh,settle,credentials,startLink,pane,setPriority,surveyOpen,surveyClose,surveySubmit,
    stop:()=>{},prefersInk:()=>false};
})();
