/* 按钮音效：统一用 Kenney UI Audio 的 click1（CC0）。
   只绑真正的按钮；音量压低、连点节流，避免一串叠音。
   用 WebAudio 的 GainNode 控音量（iOS 上 HTMLAudio 的 volume 不可靠）。
   设置→音乐「界面音效」（sfx，默认开）可关；单个按钮加 data-nosfx 可静音。 */
const Sfx=(function(){
  // 将同包 click1.wav 直接解码，本地文件也能播放。
  const SRC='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';
  const VOLUME=0.18;
  let enabled=true,ctx=null,buf=null,loading=null,lastAt=0,idleTimer=null;
  try{enabled=loadSettings().sfx!==false}catch(e){}
  function ensureCtx(){
    if(ctx)return ctx;
    try{ctx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){ctx=null}
    return ctx;
  }
  function suspend(){
    clearTimeout(idleTimer);
    if(ctx?.state==='running')ctx.suspend?.().catch(()=>{});
  }
  function suspendLater(){
    clearTimeout(idleTimer);
    idleTimer=setTimeout(suspend,1500);
  }
  function load(){
    if(buf)return Promise.resolve(buf);
    if(loading)return loading;
    const c=ensureCtx();if(!c)return Promise.resolve(null);
    loading=Promise.resolve(Uint8Array.from(atob(SRC),v=>v.charCodeAt(0)).buffer)
      .then(ab=>new Promise((res,rej)=>{c.decodeAudioData(ab,res,rej)}))
      .then(b=>{buf=b;return b})
      .catch(()=>null)
      .finally(()=>{loading=null});
    return loading;
  }
  function fire(){
    const c=ctx;if(!c||!buf||c.state!=='running')return;
    try{
      const src=c.createBufferSource();src.buffer=buf;
      const g=c.createGain();g.gain.value=VOLUME;
      src.connect(g);g.connect(c.destination);src.start(0);
    }catch(e){}
  }
  function play(){
    if(!enabled||document.hidden)return;
    const now=Date.now();
    if(now-lastAt<45)return; // 连点只留一声
    lastAt=now;
    const c=ensureCtx();if(!c)return;
    suspendLater();
    if(c.state==='running'&&buf){fire();return}
    // iOS 需要在点按当下解锁音频，等下载或解码完成再解锁会错过这次手势。
    let resumed;
    try{resumed=c.state==='running'?Promise.resolve():c.resume()}
    catch(e){return}
    Promise.all([resumed,load()]).then(()=>{
      if(enabled&&!document.hidden&&lastAt===now)fire();
    }).catch(()=>{});
  }
  function setEnabled(on){
    enabled=!!on;
    if(!enabled)suspend();
    else if(!buf)load().then(suspendLater);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
  document.addEventListener('click',function(e){
    if(!enabled)return;
    const t=e.target&&e.target.closest?e.target.closest('button,[role="button"]'):null;
    if(!t||t.disabled||t.getAttribute('aria-disabled')==='true'||t.hasAttribute('data-nosfx'))return;
    play();
  },true);
  // 首次交互前把音频读进来，减少第一声的延迟
  if(enabled)try{load().then(suspendLater)}catch(e){}
  return {play,setEnabled,isEnabled:()=>enabled,get volume(){return VOLUME},get lastPlayedAt(){return lastAt},get ready(){return !!buf}};
})();
