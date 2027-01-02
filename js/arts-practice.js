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
  // 楷书笔顺以 GF 0023—2020 为准；下列为独立绘制的示意笔画。
  glyphs.push(
    ['方',[['上点',46,11,'M46 12L55 23'],['横',14,32,'M15 32L87 32'],['横折钩',45,50,'M43 49L74 49Q72 78 60 89L53 82'],['撇',46,37,'M45 34Q42 73 16 88']]],
    ['万',[['横',15,24,'M15 24L86 24'],['横折钩',46,44,'M44 44L76 44Q73 76 62 87L53 80'],['撇',47,29,'M46 27Q45 65 16 86']]],
    ['及',[['撇',43,22,'M42 21Q42 65 14 88'],['横折折撇',23,19,'M22 19L70 19L57 44L78 43Q69 68 35 88'],['捺',42,47,'M42 44Q59 78 91 88']]],
    ['必',[['左点',16,51,'M17 50Q15 58 11 66'],['卧钩',33,43,'M35 42Q37 73 71 79Q78 78 75 67'],['上点',48,16,'M46 17L55 30'],['长撇',75,18,'M75 17Q58 67 18 84'],['右点',80,42,'M80 43L90 57']]],
    ['母',[['竖折',34,18,'M34 18L22 70L82 70'],['横折钩',35,17,'M35 17L75 17Q73 72 64 89L55 83'],['上点',47,25,'M46 26L55 36'],['中横',10,45,'M11 45L92 45'],['下点',44,53,'M43 53L52 64']]],
    ['成',[['横',24,29,'M25 29L86 29'],['左撇',28,30,'M27 30Q26 67 11 89'],['横折钩',29,46,'M28 45L51 45Q50 68 43 73L36 67'],['斜钩',60,11,'M60 11Q61 67 82 87Q87 91 90 77'],['右撇',80,44,'M81 43Q73 72 48 88'],['右上点',74,13,'M74 12L83 22']]],
    ['里',[['日字左竖',23,13,'M24 13L24 56'],['横折',24,14,'M24 14L77 14L77 55'],['日字中横',25,32,'M26 32L75 32'],['日字底横',25,52,'M25 51L76 51'],['贯中竖',51,14,'M51 15L51 87'],['下部短横',24,68,'M23 68L78 68'],['最底长横',13,87,'M12 87L89 87']]],
    ['我',[['左上撇',44,12,'M44 13Q29 24 16 24'],['左横',12,39,'M12 39L88 39'],['竖钩',35,22,'M35 23L35 84Q34 90 22 80'],['提',11,67,'M12 68L51 55'],['斜钩',62,12,'M62 12Q61 68 82 86Q88 90 90 76'],['右撇',80,50,'M83 49Q76 71 49 88'],['右上点',77,15,'M76 15L86 26']]],
    ['戒',[['上横',17,31,'M17 31L88 31'],['下横',13,63,'M12 62L65 62'],['左撇',35,46,'M34 45Q34 73 18 87'],['短竖',52,43,'M52 43L52 87'],['斜钩',66,12,'M66 11Q66 70 84 87Q88 89 91 75'],['右撇',82,50,'M83 49Q72 76 52 87'],['右上点',79,14,'M79 14L87 23']]],
    ['垂',[['上撇',71,11,'M70 10Q55 20 29 21'],['上横',22,31,'M21 31L80 31'],['中竖',51,20,'M50 19L50 89'],['中间长横',12,48,'M11 48L90 48'],['左短竖',34,33,'M33 33L33 66'],['右短竖',66,33,'M66 33L66 66'],['下部短横',24,67,'M24 67L77 67'],['最底长横',12,88,'M11 88L90 88']]],
    ['春',[['首横',26,18,'M25 18L76 18'],['第二横',31,29,'M30 29L70 29'],['第三横',16,41,'M16 41L85 41'],['撇',53,12,'M53 11Q46 50 13 68'],['捺',55,43,'M53 39Q67 59 89 67'],['日字左竖',30,57,'M31 58L31 91'],['横折',32,58,'M32 58L70 58L70 91'],['日字中横',33,72,'M32 72L69 72'],['日字底横',32,87,'M32 87L70 87']]],
    ['重',[['上撇',72,11,'M73 10Q56 18 25 19'],['上横',15,29,'M16 29L86 29'],['日字左竖',24,40,'M25 39L25 66'],['横折',26,40,'M26 39L77 39L77 66'],['日字中横',26,50,'M26 50L75 50'],['日字底横',26,63,'M26 63L76 63'],['贯中竖',50,18,'M50 18L50 89'],['下部短横',22,75,'M22 75L79 75'],['最底长横',12,88,'M12 88L88 88']]]
  );
  let glyphDeck=[];
  const shuffle=(list,rand=Math.random)=>{
    const a=[...list];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  };
  function choicesFor(glyph,step,random=Math.random){
    const points=glyph[1], [,x,y]=points[step];
    const nearest=points.map(([,bx,by],i)=>[i,Math.hypot(x-bx,y-by)])
      .filter(([i])=>i>step).sort((a,b)=>a[1]-b[1]).slice(0,4);
    return shuffle([step,...shuffle(nearest,random).slice(0,2).map(([i])=>i)],random);
  }
  const labels=['宫','商','角','徵','羽'];
  const last={琴:-1,书:-1};
  let context;
  const svgNS='http://www.w3.org/2000/svg';
  function pick(kind,random=Math.random){
    if(kind==='书'){
      if(!glyphDeck.length){
        const basic=shuffle([0,1,2,3,4,5],random),hard=shuffle(glyphs.map((_,i)=>i).slice(6),random);
        const deck=basic.flatMap((i,j)=>[hard[j*2],i,hard[j*2+1]]);
        if(deck[0]===last.书)[deck[0],deck[1]]=[deck[1],deck[0]];
        glyphDeck=deck;
      }
      return glyphs[last.书=glyphDeck.shift()];
    }
    const bank=phrases;
    const offset=Math.floor(random()*(bank.length-1));
    last[kind]=last[kind]<0?Math.floor(random()*bank.length):(last[kind]+offset+1)%bank.length;
    return bank[last[kind]];
  }
  function open(kind,{isCurrent=()=>true}={}){
    const get=id=>document.getElementById(id);
    const modal=get('artsPractice'), board=get('artsBoard'), title=get('artsTitle'), line=get('artsRules'), status=get('artsStatus');
    const play=get('artsPlay'), retry=get('artsRetry'), skip=get('artsSkip'), cancel=get('artsCancel');
    const choiceBox=get('artsChoices'), learn=get('artsLearn'), order=get('artsOrder');
    const poem=kind==='琴', selected=pick(kind), original=document.activeElement;
    const abort=new AbortController(),timers=new Set(), sound=new Set();
    let stage='ready',phrase=0,step=0,settled=false,closed=false,resolve;
    const result=new Promise(r=>{resolve=r});
    const bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:abort.signal});
    let buttons=[],strokes=[],choiceList=[];
    choiceBox.hidden=poem;choiceBox.replaceChildren();learn.hidden=true;order.hidden=true;order.replaceChildren();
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
      settled=true;silence();
      if(poem&&context?.state==='running')context.suspend?.().catch(()=>{});
      resolve(value);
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
        strokes.forEach((path,i)=>path.classList.toggle('inked',i<step));
        play.hidden=true;
        if(stage==='answer')drawChoices();
        else buttons.forEach(b=>b.disabled=true);
      }
      retry.hidden=stage!=='miss';learn.hidden=poem||stage!=='miss';skip.disabled=stage==='won';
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
        stage='miss';update();
        if(poem)status.textContent='这一弦接错了。';
        else{
          const names=selected[1].map(row=>row[0]);
          status.textContent='你点了「'+names[i]+'」，第 '+(step+1)+' 笔应写「'+names[step]+'」。';
          strokes[step].classList.add('hint-next');
        }
        retry.focus({preventScroll:true});return;
      }
      step++;
      if(step<(poem?seq.length:selected[1].length)){
        update();status.textContent=(poem?'已弹 ':'已落 ')+step+'／'+(poem?seq.length:selected[1].length);return;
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
      step=0;stage=poem?'ready':'answer';order.hidden=true;strokes.forEach(path=>path.classList.remove('hint-next','demo'));update();
      if(poem)demonstrate();
      else {status.textContent='从第一笔再来。';buttons[0]?.focus({preventScroll:true});}
    }
    board.className=poem?'arts-strings':'arts-glyph';
    board.setAttribute('aria-label',poem?'五弦琴':'字帖：'+selected[0]);
    board.replaceChildren();
    function mark(i){
      const svg=document.createElementNS(svgNS,'svg');
      svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
      selected[1].forEach(([,x,y,d],j)=>{
        const p=document.createElementNS(svgNS,'path');p.setAttribute('d',d);
        if(j===i)p.classList.add('marked');
        svg.append(p);
      });
      return svg;
    }
    function drawChoices(){
      if(step>=selected[1].length)return;
      // Keep a fixed-size hit target for each choice even when starts overlap on the full glyph.
      const hadFocus=choiceBox.contains(document.activeElement);
      choiceList=choicesFor(selected,step);
      buttons=choiceList.map((i,j)=>{
        const b=button('',i,'选项 '+(j+1)+'：'+selected[1][i][0]);
        b.append(mark(i));return b;
      });
      choiceBox.replaceChildren(...buttons);
      if(hadFocus)buttons[0]?.focus({preventScroll:true});
    }
    function showOrder(){
      if(poem||stage!=='miss'||!guard())return;
      silence();order.hidden=false;
      order.textContent='正确笔顺：'+selected[1].map(([name],i)=>(i+1)+' '+name).join(' → ');
      strokes.forEach(path=>path.classList.remove('inked','hint-next','demo'));
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      strokes.forEach((path,i)=>{
        if(reduced){path.classList.add('inked');return;}
        later(()=>{
          strokes[i-1]?.classList.remove('demo');
          if(i>0)strokes[i-1].classList.add('inked');
          path.classList.add('demo');
        },i*390);
      });
      if(!reduced)later(()=>{
        strokes.at(-1)?.classList.remove('demo');strokes.at(-1)?.classList.add('inked');
      },strokes.length*390);
    }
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
      buttons=[];
    }
    title.textContent=poem?'听弦成句':'临帖起笔';
    get('artsKind').textContent=poem?'才艺修习 · 琴艺':'才艺修习 · 书法';
    line.textContent=poem?'先看弦亮，再按原次序弹回两句。静音也能玩。':'看字帖，每次从下方选出下一笔。';
    status.textContent=poem?'准备好就听第一句。':'帖上写的是「'+selected[0]+'」。';
    stage=poem?'ready':'answer';
    bind(play,'click',demonstrate);bind(retry,'click',startOver);bind(learn,'click',showOrder);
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
  return {open,pick,choicesFor};
})();
