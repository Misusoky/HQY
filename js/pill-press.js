/* 合模压丸：两次松手都落在标记内才放行成品。 */
const PillPress=(()=>{
  const duration=1600,target=2,starts=[34,42,50,58,66],width=24;
  function nextZone(previous=null,rng=Math.random){
    const choices=starts.filter(start=>start!==previous?.start);
    const start=choices[Math.floor(rng()*choices.length)];
    return {start,low:start/100,high:(start+width)/100};
  }
  const level=ms=>Math.max(0,Math.min(1,ms/duration));
  const judge=(p,zone)=>p<zone.low?'soft':p>zone.high?'hard':'ok';
  function open(){
    const get=id=>document.getElementById('pill'+id);
    const modal=get('Modal'),title=get('Title'),hold=get('Hold'),status=get('Status'),
      retry=get('Retry'),cancel=get('Cancel'),fill=get('Fill'),mold=get('Mold'),dots=get('Dots');
    const before=document.activeElement,events=new AbortController(),request=new AbortController();
    let settled=false,closed=false,failed=false,active=null,frame=0,made=0,resolve,zone=null;
    const result=new Promise(done=>{resolve=done});
    const bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:events.signal});
    function pickZone(){
      zone=nextZone(zone);
      modal.style.setProperty('--pill-low',zone.start+'%');
      modal.style.setProperty('--pill-high',(zone.start+width)+'%');
    }
    function paint(p){
      fill.style.transform='scaleX('+p+')';
      mold.style.setProperty('--pill-depth',(p*24)+'px');
    }
    function showCount(){
      dots.dataset.made=made;
      dots.setAttribute('aria-label','已压好 '+made+' / '+target+' 颗');
    }
    function releaseCapture(token){
      if(typeof token==='number'&&hold.hasPointerCapture?.(token))hold.releasePointerCapture(token);
    }
    function stop(){
      const old=active;active=null;cancelAnimationFrame(frame);
      hold.classList.remove('pressing');paint(0);
      if(old)releaseCapture(old.token);
      return old;
    }
    function close(cancelled=false){
      if(closed)return;
      closed=true;stop();events.abort();
      if(modal.contains(document.activeElement))document.activeElement.blur();
      modal.classList.remove('on');modal.setAttribute('aria-hidden','true');
      if(cancelled){resolve(null);request.abort();}
      if(before?.isConnected&&before.getClientRects().length&&!before.closest('[aria-hidden="true"]'))before.focus({preventScroll:true});
    }
    function tick(t){
      if(!active)return;
      const p=level(t-active.start);paint(p);
      if(p<1)frame=requestAnimationFrame(tick);
    }
    function begin(token){
      if(closed||settled||failed||active)return false;
      active={token,start:performance.now()};
      hold.classList.add('pressing');frame=requestAnimationFrame(tick);
      return true;
    }
    function finish(token,interrupted=false){
      if(active?.token!==token)return;
      const p=level(performance.now()-active.start);
      stop();
      if(interrupted){
        status.textContent='按压中断了，再试这一颗。';
        return;
      }
      const hit=judge(p,zone);
      if(hit!=='ok'){
        failed=true;retry.hidden=false;
        retry.focus({preventScroll:true});hold.disabled=true;
        status.textContent=(hit==='soft'?'松早了，这颗没压实。':'松晚了，这颗压裂了。')+' 可以重压这一颗。';
        return;
      }
      made++;showCount();
      if(made===target){
        settled=true;cancel.focus({preventScroll:true});hold.disabled=true;
        status.textContent='两颗都压好了，正在结算成品……';
        resolve(true);
      }else{
        pickZone();
        status.textContent='压好一颗。看准新标记，再来一颗。';
      }
    }
    bind(hold,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||!begin(e.pointerId))return;
      e.preventDefault();hold.focus({preventScroll:true});
      try{hold.setPointerCapture(e.pointerId)}catch{}
    });
    bind(hold,'pointerup',e=>finish(e.pointerId));
    for(const type of ['pointercancel','lostpointercapture'])bind(hold,type,e=>finish(e.pointerId,true));
    const isPressKey=e=>e.key===' '||e.key==='Enter';
    bind(hold,'keydown',e=>{
      if(!isPressKey(e))return;
      e.preventDefault();
      if(!e.repeat)begin(e.key);
    });
    bind(hold,'keyup',e=>{if(isPressKey(e)){e.preventDefault();finish(e.key);}});
    bind(hold,'blur',()=>{if(typeof active?.token==='string')finish(active.token,true);});
    bind(window,'blur',()=>{if(active)finish(active.token,true);});
    bind(document,'visibilitychange',()=>{if(document.hidden&&active)finish(active.token,true);});
    bind(retry,'click',()=>{
      if(!failed)return;
      failed=false;pickZone();hold.disabled=false;
      status.textContent='已压好的保留，重压这一颗。';
      hold.focus({preventScroll:true});retry.hidden=true;
    });
    bind(cancel,'click',()=>close(true));
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(e.key!=='Tab')return;
      const focus=[hold,retry,cancel].filter(b=>!b.hidden&&!b.disabled);
      const i=focus.indexOf(document.activeElement);
      e.preventDefault();focus[i<0?(e.shiftKey?focus.length-1:0):(i+focus.length+(e.shiftKey?-1:1))%focus.length].focus();
    });
    hold.disabled=false;retry.hidden=true;pickZone();paint(0);showCount();
    status.textContent='先压第一颗。';
    modal.setAttribute('aria-hidden','false');modal.classList.add('on');
    title.focus({preventScroll:true});
    return {result,signal:request.signal,close};
  }
  return {open,level,judge,nextZone};
})();
