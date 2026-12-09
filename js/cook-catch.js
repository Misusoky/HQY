/* 小厨房接料：牌序、锅沿判定和重来都在本地；小游戏不改菜式品质。 */
const CookCatch=(()=>{
  // 与 assets/ui/kitchen/ingredients.webp 的 8×5 图集按行一一对应。
  const names='燕麦 红豆 荸荠 丝瓜 芋头 石榴 柿子 新豆苗 粳米 糯米 白面 鸡蛋 鸡脯 鲜鱼 羊肉 乳鸽 冬笋 鲜藕 山药 青菜 菌子 豆腐 莲子 红枣 栗子 姜 椒 盐 酱 醋 蜂蜜 干桂花 干茉莉 荷花瓣 白菊 忍冬 黄酒'.split(' ');
  const indexes=new Map(names.map((n,i)=>[n,i]));
  const lanes=[.18,.39,.61,.82];
  let exitTimer=0;
  const potMin=.16,potMax=.84,fallMs=1740,pauseMs=255;
  function shuffled(list,rng){
    const out=list.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function makeRound(selected,rng=Math.random){
    const wanted=[...new Set(selected)];
    if(!wanted.length||wanted.some(name=>!indexes.has(name)))throw new Error('有食材未备好图样');
    const decoys=shuffled(names.filter(n=>!wanted.includes(n)),rng).slice(0,Math.max(2,Math.ceil(wanted.length*.67)));
    const targets=shuffled(wanted,rng),last=targets.pop();
    const queue=[...shuffled(targets.concat(decoys),rng),last];
    let prior=-1;
    return queue.map(name=>{
      const available=lanes.filter((_,i)=>i!==prior);
      const x=available[Math.floor(rng()*available.length)];
      prior=lanes.indexOf(x);
      return {name,x,target:wanted.includes(name)};
    });
  }
  function resolveDrop(drop,potX,rim=.122){
    const caught=Math.abs(drop.x-potX)<=rim;
    return drop.target?(caught?'target':'miss'):(caught?'wrong':'pass');
  }
  function icon(node,name){
    const i=indexes.get(name);
    node.style.backgroundPosition=`${(i%8)*100/7}% ${Math.floor(i/8)*25}%`;
  }
  function open(selected){
    const modal=document.getElementById('cookCatch');
    const get=id=>document.getElementById('catch'+id);
    const field=get('Field'),steer=get('Steer'),list=get('Recipe'),wok=get('Wok'),token=get('Token'),sprite=get('Sprite');
    const status=get('Status'),progress=get('Count'),action=get('Action'),cancel=get('Cancel'),title=get('Title');
    const from=document.activeElement;
    const controls=new AbortController(),request=new AbortController();
    const chips=new Map(),caught=new Set();
    let finish,result=new Promise(done=>{finish=done});
    let mode='ready',px=.5,queue=[],index=0,elapsed=0,frame=0,last=0,pointer=null,finger=null,signed=false,closed=false;
    function showProgress(){
      progress.textContent=caught.size+' / '+selected.length;
      for(const [name,row] of chips){
        const ok=caught.has(name);row.el.classList.toggle('caught',ok);
        row.tick.textContent=ok?'✓':'';
        row.el.setAttribute('aria-label',name+(ok?'，已接住':'，未接住'));
      }
    }
    function move(x){
      px=Math.max(potMin,Math.min(potMax,x));wok.style.left=100*px+'%';steer.value=String(Math.round(100*px));
    }
    function stop(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;pointer=null;finger=null;last=0;
    }
    function settle(value){
      if(signed)return;
      signed=true;finish(value);
    }
    function dispose(cancelled=false){
      if(closed)return;
      closed=true;stop();controls.abort();
      if(modal.contains(document.activeElement))document.activeElement.blur();
      modal.classList.remove('on');modal.setAttribute('aria-hidden','true');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        modal.classList.add('catch-leaving');
        exitTimer=setTimeout(()=>modal.classList.remove('catch-leaving'),340);
      }
      if(cancelled){settle(false);request.abort();}
      if(from?.isConnected&&from.getClientRects().length)from.focus({preventScroll:true});
    }
    function endWithError(message){
      stop();mode='failed';steer.disabled=true;status.textContent=message;
      action.textContent='重来';action.hidden=false;action.focus({preventScroll:true});
    }
    function nextFrame(t){
      frame=0;
      if(mode!=='playing')return;
      const dt=last?Math.min(48,t-last):0;last=t;elapsed+=dt;
      const drop=queue[index];
      const top=Math.max(0,elapsed-pauseMs)/fallMs;
      const rimY=wok.offsetTop+wok.offsetHeight*.40;
      if(top>0){
        token.hidden=false;
        token.style.top=(28+(rimY-28)*Math.min(1,top))+'px';
      }
      if(top>=1){
        const rim=wok.offsetWidth*.39/Math.max(1,field.clientWidth);
        const outcome=resolveDrop(drop,px,rim);
        token.hidden=true;
        if(outcome==='wrong'){endWithError('接错了：'+drop.name+'不在菜谱里。');return}
        if(outcome==='miss'){endWithError('漏接了：'+drop.name+'。');return}
        if(outcome==='target'){
          caught.add(drop.name);showProgress();status.textContent='已接住 '+drop.name;
        }
        if(++index===queue.length){
          stop();mode='cleared';steer.disabled=true;status.textContent='食材齐了，正在起灶……';
          action.hidden=true;settle(true);cancel.focus({preventScroll:true});return;
        }
        setDrop();
      }
      frame=requestAnimationFrame(nextFrame);
    }
    function setDrop(){
      elapsed=0;
      const drop=queue[index];icon(sprite,drop.name);
      token.style.left=(100*drop.x)+'%';token.style.top='28px';token.hidden=true;
    }
    function start(){
      if(!['ready','failed'].includes(mode))return;
      queue=makeRound(selected);caught.clear();showProgress();
      index=0;last=0;mode='playing';steer.disabled=false;action.hidden=true;
      status.textContent='只接菜谱里的食材';setDrop();
      field.focus({preventScroll:true});frame=requestAnimationFrame(nextFrame);
    }
    function slide(clientX){
      const box=field.getBoundingClientRect();
      if(box.width)move((clientX-box.left)/box.width);
    }
    const canSlide=()=>mode==='ready'||mode==='playing';
    const bind=(el,event,fn,options)=>el.addEventListener(event,fn,{...options,signal:controls.signal});
    for(const name of selected){
      const el=document.createElement('li'),pic=document.createElement('span'),tick=document.createElement('b');
      pic.className='catch-icon';icon(pic,name);pic.setAttribute('aria-hidden','true');
      tick.className='catch-tick';tick.setAttribute('aria-hidden','true');
      el.append(pic,tick);chips.set(name,{el,tick});
    }
    list.replaceChildren(...[...chips.values()].map(row=>row.el));
    showProgress();move(.5);steer.disabled=false;token.hidden=true;
    status.textContent='只接菜谱里的图样';
    action.textContent='开始接料';action.hidden=false;
    const steerInput=()=>{if(canSlide())move(steer.valueAsNumber/100)};
    bind(steer,'input',steerInput);bind(steer,'change',steerInput);
    bind(action,'click',start);
    bind(cancel,'click',()=>dispose(true));
    // iPhone 用原生触摸事件跟踪当前手指；不依赖 Pointer Capture 或触摸的 button 值。
    bind(field,'touchstart',e=>{
      if(!canSlide()||finger!==null)return;
      const touch=e.changedTouches[0];
      if(!touch)return;
      e.preventDefault();finger=touch.identifier;slide(touch.clientX);
    },{passive:false});
    bind(field,'touchmove',e=>{
      const touch=Array.from(e.changedTouches).find(t=>t.identifier===finger);
      if(!canSlide()||!touch)return;
      e.preventDefault();slide(touch.clientX);
    },{passive:false});
    const releaseFinger=e=>{
      if(Array.from(e.changedTouches).some(t=>t.identifier===finger))finger=null;
    };
    bind(field,'touchend',releaseFinger);bind(field,'touchcancel',releaseFinger);
    bind(field,'pointerdown',e=>{
      if(!canSlide()||pointer!==null||(e.pointerType!=='touch'&&e.button!==0))return;
      if(e.pointerType!=='touch')e.preventDefault();
      pointer=e.pointerId;
      try{field.setPointerCapture?.(pointer)}catch{} // Touch Events 和滑杆不依赖捕获。
      slide(e.clientX);
    });
    bind(field,'pointermove',e=>{if(canSlide()&&pointer===e.pointerId)slide(e.clientX)});
    const release=e=>{if(pointer===e.pointerId)pointer=null};
    bind(field,'pointerup',release);bind(field,'pointercancel',release);bind(field,'lostpointercapture',release);
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dispose(true);return}
      if(canSlide()&&e.target!==steer&&['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();move(px+(e.key==='ArrowLeft'?-.09:.09));return;
      }
      if(e.key==='Tab'){
        const options=[field,steer,cancel,action].filter(el=>!el.hidden&&!el.disabled);
        const current=options.indexOf(document.activeElement);
        e.preventDefault();options[current<0?(e.shiftKey?options.length-1:0):(current+(e.shiftKey?-1:1)+options.length)%options.length].focus();
      }
    });
    clearTimeout(exitTimer);modal.classList.remove('catch-leaving');modal.setAttribute('aria-hidden','false');modal.classList.add('on');
    title.focus({preventScroll:true});
    return {result,signal:request.signal,close:dispose};
  }
  return {names,makeRound,resolveDrop,open};
})();
