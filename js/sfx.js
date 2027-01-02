/* 按钮音效：统一用 Kenney UI Audio 的 click1（CC0）。
   只绑真正的按钮；音量压低、连点节流，避免一串叠音。
   用 WebAudio 的 GainNode 控音量（iOS 上 HTMLAudio 的 volume 不可靠）。
   设置→音乐「界面音效」（sfx，默认开）可关；单个按钮加 data-nosfx 可静音。 */
const Sfx=(function(){
  const SRC='assets/audio/ui/click1.wav';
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
    // 旧版 WebKit 的 suspend() 返回 undefined 而非 Promise，直接 .catch 会抛 TypeError
    if(ctx?.state==='running'){try{ctx.suspend?.()?.catch?.(()=>{})}catch(e){}}
  }
  function suspendLater(){
    clearTimeout(idleTimer);
    idleTimer=setTimeout(suspend,1500);
  }
  function load(){
    if(buf)return Promise.resolve(buf);
    if(loading)return loading;
    const c=ensureCtx();if(!c)return Promise.resolve(null);
    loading=fetch(SRC)
      .then(r=>{if(!r.ok)throw new Error('音效未载入');return r.arrayBuffer()})
      .then(ab=>new Promise((res,rej)=>c.decodeAudioData(ab,res,rej)))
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
