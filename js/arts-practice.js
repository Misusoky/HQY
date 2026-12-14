/* 琴艺与书法的修习小局；本文件不写档、不结算精力。 */
const ArtsPractice=(()=>{
  const phrases=[
    [[0,1,2],[2,1,3,2]], [[2,3,4],[4,2,3,1]], [[1,3,2],[2,0,1,3]],
    [[0,2,1],[3,2,2,4]], [[3,2,0],[0,1,3,1]], [[4,3,1],[1,2,4,2]],
    [[1,0,2],[3,1,3,2]], [[2,4,3],[2,4,4,1]]
  ];
  // 按规范笔顺排列；每笔为单独的矢量路径和起笔标记。
  const glyphs=[
    ['木',[['横',17,35,'M19 37Q50 32 82 34'],['竖',51,11,'M50 13L49 91'],['撇',43,51,'M46 47Q34 64 14 80'],['捺',65,53,'M55 49Q71 69 89 80']]],
    ['火',[['点',23,34,'M21 32Q24 42 28 46'],['撇',76,30,'M78 29Q74 39 66 47'],['撇',50,14,'M49 13Q51 67 15 89'],['捺',59,56,'M54 54Q68 78 89 89']]],
    ['文',[['点',45,12,'M46 13Q51 20 54 25'],['横',17,34,'M18 37Q53 31 84 33'],['撇',68,46,'M65 39Q56 70 15 88'],['捺',33,55,'M33 44Q53 77 89 88']]],
    ['小',[['竖钩',53,14,'M51 14L49 84Q48 88 36 77'],['撇',25,46,'M27 44Q22 59 12 69'],['点',73,48,'M72 47Q82 56 89 66']]],
    ['水',[['竖钩',51,13,'M49 12L49 84Q47 90 35 79'],['横撇',17,43,'M16 42L41 37Q32 68 13 77'],['撇',75,30,'M78 28Q70 40 60 46'],['捺',62,59,'M53 44Q64 70 90 82']]],
    ['心',[['点',20,66,'M21 61Q20 71 15 77'],['卧钩',38,49,'M34 51Q40 86 75 85Q83 82 75 71'],['点',52,22,'M51 24Q58 32 60 39'],['点',81,43,'M79 43Q87 48 91 57']]]
  ];
  const labels=['宫','商','角','徵','羽'];
  const last={琴:-1,书:-1};
  let context;
  const svgNS='http://www.w3.org/2000/svg';
  function pick(kind,random=Math.random){
    const bank=kind==='琴'?phrases:glyphs;
    const offset=Math.floor(random()*(bank.length-1));
    last[kind]=last[kind]<0?Math.floor(random()*bank.length):(last[kind]+offset+1)%bank.length;
    return bank[last[kind]];
  }
  function open(kind,{isCurrent=()=>true}={}){
    const get=id=>document.getElementById(id);
    const modal=get('artsPractice'), board=get('artsBoard'), title=get('artsTitle'), line=get('artsRules'), status=get('artsStatus');
    const play=get('artsPlay'), retry=get('artsRetry'), skip=get('artsSkip'), cancel=get('artsCancel');
    const poem=kind==='琴', selected=pick(kind), original=document.activeElement;
    const abort=new AbortController(),timers=new Set(), sound=new Set();
    let stage='ready',phrase=0,step=0,settled=false,closed=false,resolve;
    const result=new Promise(r=>{resolve=r});
    const bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:abort.signal});
    let buttons=[],strokes=[];
    function later(fn,delay){
      const token=setTimeout(()=>{timers.delete(token);if(!closed&&guard())fn()},delay);
      timers.add(token);
    }
    function silence(){
      for(const t of timers)clearTimeout(t);
      timers.clear();
      for(const node of sound){try{node.stop()}catch{}}
      sound.clear();
    }
    function unlock(){
      if(!poem||!Sfx.isEnabled())return;
      try{
        context??=new (window.AudioContext||window.webkitAudioContext)();
        if(context.state==='suspended')context.resume().catch(()=>{});
      }catch{}
    }
    function note(n){
      if(!Sfx.isEnabled()||context?.state!=='running')return;
      try{
        const now=context.currentTime, o=context.createOscillator(), g=context.createGain();
        o.type='triangle';o.frequency.value=[261.63,293.66,329.63,392,440][n];
        g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.105,now+.014);
        g.gain.exponentialRampToValueAtTime(.001,now+.35);
        o.connect(g);g.connect(context.destination);sound.add(o);
        o.onended=()=>{sound.delete(o);o.disconnect();g.disconnect()};
        o.start(now);o.stop(now+.37);
      }catch{}
    }
    function finish(value){
      if(settled||closed)return;
      settled=true;silence();resolve(value);
    }
    function guard(){
      if(isCurrent())return true;
      finish(null);return false;
    }
    function close(){
      if(closed)return;
      finish(null);closed=true;abort.abort();
      modal.classList.remove('on');modal.inert=true;modal.setAttribute('aria-hidden','true');
      if(original?.isConnected&&original.getClientRects().length)original.focus({preventScroll:true});
    }
    function pulse(i,ms=325){
      buttons.forEach((b,j)=>b.classList.toggle('current',i===j));note(i);
      later(()=>buttons[i]?.classList.remove('current'),ms);
    }
    function update(){
      if(poem){
        buttons.forEach(b=>b.disabled=stage!=='answer');
        play.hidden=stage!=='ready'; play.textContent=phrase?'听第二句':'听第一句';
      }else{
        buttons.forEach((b,i)=>{b.disabled=stage!=='answer'||i<step;strokes[i].classList.toggle('inked',i<step);});
        play.hidden=true;
      }
      retry.hidden=stage!=='miss';skip.disabled=stage==='won';
      cancel.disabled=stage==='won';
    }
    function demonstrate(){
      if(!guard()||stage!=='ready'||!poem)return;
      unlock();stage='listen';update();status.textContent='看弦亮起，记住次序。';
      const seq=selected[phrase];
      seq.forEach((n,i)=>later(()=>{
        pulse(n); status.textContent='示范 · '+labels[n]+'　'+(i+1)+'／'+seq.length;
      },160+i*560));
      later(()=>{
        stage='answer';step=0;update();status.textContent='轮到你了。';
        buttons[0]?.focus({preventScroll:true});
      },seq.length*560+210);
    }
    function press(i){
      if(stage!=='answer'||!guard()||settled)return;
      const seq=poem?selected[phrase]:null;
      if(poem)pulse(i);
      if(poem?i!==seq[step]:i!==step){
        stage='miss';update();status.textContent=poem?'这一弦接错了。':'这一笔落早了。';
        retry.focus({preventScroll:true});return;
      }
      step++;
      if(step<(poem?seq.length:buttons.length)){
        update();status.textContent=(poem?'已弹 ':'已落 ')+step+'／'+(poem?seq.length:buttons.length);return;
      }
      if(poem&&phrase===0){
        phrase=1;stage='ready';update();status.textContent='第一句接上了。';play.focus({preventScroll:true});return;
      }
      stage='won';update();status.textContent=poem?'两句都接上了。':'这一字落笔无误。';
      later(()=>finish({solved:true,arts:kind}),matchMedia('(prefers-reduced-motion: reduce)').matches?20:480);
    }
    function startOver(){
      if(!guard()||stage!=='miss')return;
      silence();buttons.forEach(b=>b.classList.remove('current'));
      step=0;stage=poem?'ready':'answer';update();
      if(poem)demonstrate();
      else {status.textContent='从第一笔再来。';buttons[0]?.focus({preventScroll:true});}
    }
    board.className=poem?'arts-strings':'arts-glyph';
    board.setAttribute('aria-label',poem?'五弦琴':'字帖：'+selected[0]);
    board.replaceChildren();
    function button(text,i,label){
      const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);
      b.dataset.nosfx='';bind(b,'click',()=>press(i));return b;
    }
    if(poem){
      buttons=labels.map((label,i)=>button(label,i,label+'弦'));
      board.append(...buttons);
    }else{
      const svg=document.createElementNS(svgNS,'svg');
      svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
      strokes=selected[1].map(([,x,y,d])=>{
        const path=document.createElementNS(svgNS,'path');path.setAttribute('d',d);svg.append(path);return path;
      });
      board.append(svg);
      buttons=selected[1].map(([label,x,y],i)=>{
        const b=button('·',i,'落这一笔：'+label);b.style.left=x+'%';b.style.top=y+'%';return b;
      });
      board.append(...buttons);
    }
    title.textContent=poem?'听弦成句':'临帖起笔';
    get('artsKind').textContent=poem?'才艺修习 · 琴艺':'才艺修习 · 书法';
    line.textContent=poem?'先看弦亮，再按原次序弹回两句。静音也能玩。':'看字帖，按笔顺点各笔的起笔记号。';
    status.textContent=poem?'准备好就听第一句。':'帖上写的是「'+selected[0]+'」。';
    stage=poem?'ready':'answer';
    bind(play,'click',demonstrate);bind(retry,'click',startOver);
    bind(skip,'click',()=>{if(guard()&&stage!=='won')finish({solved:false,arts:kind})});
    bind(cancel,'click',()=>{if(stage!=='won')finish(null)});
    bind(window,'pagehide',()=>finish(null));
    bind(document,'visibilitychange',()=>{if(document.hidden)finish(null)});
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(stage!=='won')finish(null);return}
      if(e.key!=='Tab')return;
      const choices=[...modal.querySelectorAll('button:not(:disabled):not([hidden])')];
      if(!choices.length){e.preventDefault();return}
      const i=choices.indexOf(document.activeElement);
      e.preventDefault();choices[i<0?(e.shiftKey?choices.length-1:0):(i+choices.length+(e.shiftKey?-1:1))%choices.length].focus();
    });
    update();modal.inert=false;modal.setAttribute('aria-hidden','false');modal.classList.add('on');title.focus({preventScroll:true});
    return { result,close };
  }
  return {open};
})();
