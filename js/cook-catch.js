/* 小厨房翻牌：配齐本次菜谱的食材才可起灶；额外食材只是干扰。 */
const CookCatch=(()=>{
  // 与 ingredients.webp 的 8×5 图集按行一一对应。
  const names='燕麦 红豆 荸荠 丝瓜 芋头 石榴 柿子 新豆苗 粳米 糯米 白面 鸡蛋 鸡脯 鲜鱼 羊肉 乳鸽 冬笋 鲜藕 山药 青菜 菌子 豆腐 莲子 红枣 栗子 姜 椒 盐 酱 醋 蜂蜜 干桂花 干茉莉 荷花瓣 白菊 忍冬 黄酒'.split(' ');
  const indexes=new Map(names.map((n,i)=>[n,i]));
  function shuffled(list,rng){
    const out=list.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function makeDeck(selected,rng=Math.random){
    const wanted=[...new Set(selected)];
    if(!wanted.length||wanted.length>8||wanted.some(name=>!indexes.has(name)))throw new Error('有食材未备好图样');
    const decoys=shuffled(names.filter(n=>!wanted.includes(n)),rng).slice(0,8-wanted.length);
    return shuffled([...wanted,...decoys].flatMap(name=>[name,name]),rng);
  }
  function makeBoard(deck,selected){
    const wanted=new Set(selected),found=new Set(),matched=new Set();
    let first=null,second=null,locked=false;
    const cells=deck.map(name=>({name,face:'down',target:wanted.has(name)}));
    function flip(index){
      const card=cells[index];
      if(locked||found.size===wanted.size||card?.face!=='down')return null;
      card.face='up';
      if(first===null){first=index;return 'one'}
      second=index;locked=true;
      if(cells[first].name!==card.name)return 'miss';
      matched.add(card.name);
      if(card.target)found.add(card.name);
      cells[first].face=card.face='matched';first=second=null;
      return found.size===wanted.size?'clear':card.target?'target':'other';
    }
    function hideMismatch(){
      if(first===null||second===null)return;
      cells[first].face=cells[second].face='down';first=second=null;
    }
    function unlock(){if(first===null&&second===null)locked=false}
    return {cells,found,matched,flip,hideMismatch,unlock,get locked(){return locked}};
  }
  function iconPosition(name){
    const i=indexes.get(name);
    return i==null?'':`${(i%8)*100/7}% ${Math.floor(i/8)*25}%`;
  }
  function icon(node,name){
    node.className='catch-icon';
    node.style.backgroundPosition=iconPosition(name);
    node.setAttribute('aria-hidden','true');
  }
  let exitTimer;
  function open(selected){
    const modal=document.getElementById('cookCatch'),get=id=>document.getElementById('catch'+id);
    const grid=get('Grid'),list=get('Recipe'),status=get('Status'),progress=get('Count'),cancel=get('Cancel'),title=get('Title');
    const from=document.activeElement,controls=new AbortController(),request=new AbortController();
    const wanted=[...new Set(selected)],board=makeBoard(makeDeck(wanted),wanted),chips=new Map();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,turnMs=reduce?0:330;
    let finish,timer,closed=false,cleared=false;
    const result=new Promise(done=>{finish=done});
    function later(fn,ms){timer=setTimeout(()=>{if(!closed)fn()},ms)}
    function close(cancelled=false){
      if(closed)return;
      closed=true;clearTimeout(timer);controls.abort();
      if(modal.contains(document.activeElement))document.activeElement.blur();
      modal.classList.remove('on');modal.setAttribute('aria-hidden','true');
      if(!reduce){
        modal.classList.add('catch-leaving');exitTimer=setTimeout(()=>modal.classList.remove('catch-leaving'),340);
      }
      if(cancelled){finish(false);request.abort()}
      if(from?.isConnected&&from.getClientRects().length)from.focus({preventScroll:true});
    }
    function draw(){
      progress.textContent=board.found.size+' / '+wanted.length;
      for(const [name,{el,tick}] of chips){
        const yes=board.found.has(name);tick.textContent=yes?'✓':'';
        el.setAttribute('aria-label',name+(yes?'，已配齐':'，未配齐'));
      }
      board.cells.forEach(({name,face,target},i)=>{
        const btn=buttons[i];
        btn.classList.toggle('face-up',face!=='down');
        btn.classList.toggle('matched',face==='matched');
        btn.classList.toggle('decoy',face==='matched'&&!target);
        btn.setAttribute('aria-disabled',String(cleared||board.locked||face!=='down'));
        btn.setAttribute('aria-label',face==='down'?'第 '+(i+1)+' 张牌，未翻开':name+(face==='matched'?'，已配对':'，已翻开'));
      });
    }
    function flip(i){
      const outcome=board.flip(i);
      if(!outcome)return;
      if(outcome==='one'){status.textContent='再翻一张。';draw();return}
      if(outcome==='clear'){
        cleared=true;status.textContent='菜谱配齐了，准备起灶……';draw();
        later(()=>finish(true),turnMs+180);return;
      }
      if(outcome==='miss'){
        status.textContent='不是一对，这两张会翻回。';draw();
        later(()=>{
          board.hideMismatch();draw();
          later(()=>{board.unlock();status.textContent='继续找菜谱里的食材。';draw()},turnMs);
        },turnMs+650);
        return;
      }
      status.textContent=outcome==='target'?'配齐了一样食材。':'配成了，但不是菜谱所需。';draw();
      later(()=>{board.unlock();draw()},turnMs);
    }
    const bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:controls.signal});
    for(const name of wanted){
      const el=document.createElement('li'),pic=document.createElement('span'),tick=document.createElement('b');
      icon(pic,name);tick.className='catch-tick';tick.setAttribute('aria-hidden','true');
      el.append(pic,tick);chips.set(name,{el,tick});
    }
    list.replaceChildren(...[...chips.values()].map(row=>row.el));
    const buttons=board.cells.map(({name},i)=>{
      const btn=document.createElement('button'),panel=document.createElement('span');
      const down=document.createElement('span'),up=document.createElement('span'),pic=document.createElement('span');
      btn.type='button';btn.className='catch-card-button';panel.className='catch-card-turn';
      panel.setAttribute('aria-hidden','true');down.className='catch-card-back';down.textContent='膳';
      up.className='catch-card-front';icon(pic,name);up.append(pic);panel.append(down,up);btn.append(panel);
      bind(btn,'click',()=>flip(i));return btn;
    });
    grid.replaceChildren(...buttons);
    status.textContent='翻开任意一张牌。';draw();
    bind(cancel,'click',()=>close(true));
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return}
      if(e.key==='Tab'){
        const options=[...buttons.filter(btn=>btn.getAttribute('aria-disabled')==='false'),cancel];
        const current=options.indexOf(document.activeElement);
        e.preventDefault();options[current<0?(e.shiftKey?options.length-1:0):(current+(e.shiftKey?-1:1)+options.length)%options.length].focus();
      }
    });
    clearTimeout(exitTimer);modal.classList.remove('catch-leaving');
    modal.setAttribute('aria-hidden','false');modal.classList.add('on');title.focus({preventScroll:true});
    return {result,signal:request.signal,close};
  }
  return {names,makeDeck,makeBoard,iconPosition,open};
})();
