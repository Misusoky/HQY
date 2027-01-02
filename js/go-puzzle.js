/* 一手解局：预排白棋仅剩一口气，棋盘不模拟整场对弈。 */
const GoPuzzle=(()=>{
  const size=5;
  // 坐标为从左上起的 0–24；白子相连，未堵的唯一相邻空点是落子处。
  const layouts=[
    [[12],7],[[0],1],[[9],8],[[6,7],2],[[16,21],15],
    [[3,4],8],[[11,12,17],16],[[5,6,10],15],[[8,13,14],18],[[20,21,22],23]
  ];
  const neighbors=i=>[i>=size?i-size:-1,i<(size-1)*size?i+size:-1,
    i%size?i-1:-1,i%size<size-1?i+1:-1].filter(i=>i>=0);
  const pick=(index)=>{
    const [white,answer]=layouts[index];
    const black=[...new Set(white.flatMap(neighbors))].filter(i=>i!==answer&&!white.includes(i));
    return {white:[...white],black,answer,hint:index<3};
  };
  const move=(puzzle,index)=>!Number.isInteger(index)||index<0||index>=size*size
    ||puzzle.black.includes(index)||puzzle.white.includes(index)?'occupied':index===puzzle.answer?'capture':'miss';
  let previous=-1,played=0;
  function open(){
    const get=id=>document.getElementById(id);
    const modal=get('goPuzzle'),board=get('goBoard'),status=get('goStatus'),skip=get('goSkip'),cancel=get('goCancel'),title=get('goTitle');
    const abort=new AbortController(),before=document.activeElement;
    // 前三局只从单子题出题，之后所有题都可以出现。
    const pool=layouts.map((_,i)=>i).filter(i=>i!==previous&&(played>=3||i<3));
    const index=pool[Math.floor(Math.random()*pool.length)];
    const puzzle=pick(index);
    let resolve,timer,done=false,closed=false;
    const result=new Promise(fn=>{resolve=fn});
    const bind=(el,type,callback)=>el.addEventListener(type,callback,{signal:abort.signal});
    const point=(i)=>`第${Math.floor(i/size)+1}行第${i%size+1}列`;
    function finish(solved){
      if(done||closed)return;
      done=true;played++;previous=index;
      if(solved){
        const placed=board.children[puzzle.answer];
        placed.classList.remove('go-hint');placed.classList.add('stone-black');
        puzzle.white.forEach(i=>board.children[i].classList.remove('stone-white'));
        status.textContent='吃到了！';skip.disabled=cancel.disabled=true;
        timer=setTimeout(()=>resolve({solved:true}),matchMedia('(prefers-reduced-motion: reduce)').matches?0:280);
      }else resolve({solved:false});
    }
    function close(){
      if(closed)return;
      closed=true;clearTimeout(timer);abort.abort();modal.classList.remove('on');
      if(modal.contains(document.activeElement))document.activeElement.blur();
      modal.setAttribute('aria-hidden','true');modal.inert=true;
      resolve(null);
      if(before?.isConnected&&before.getClientRects().length)before.focus({preventScroll:true});
    }
    function lightHint(){
      const hit=board.children[puzzle.answer];
      hit.classList.add('go-hint');
      hit.setAttribute('aria-label',point(puzzle.answer)+'，白棋的气');
    }
    board.replaceChildren(...Array.from({length:size*size},(_,i)=>{
      const b=document.createElement('button');
      b.type='button';b.className='go-point';
      const kind=puzzle.black.includes(i)?'black':puzzle.white.includes(i)?'white':null;
      b.setAttribute('aria-label',point(i)+(kind==='black'?'，黑棋':kind==='white'?'，白棋':'，空位'));
      if(kind){b.classList.add('stone-'+kind);b.disabled=true;}
      else bind(b,'click',()=>{
        if(done||closed)return;
        if(move(puzzle,i)==='capture'){finish(true);return;}
        status.textContent='这一步吃不到。试试白棋旁边亮着的那个空点。';
        lightHint();
      });
      return b;
    }));
    status.textContent=puzzle.hint?'亮点是白棋最后一口气。':'找找白棋旁边唯一没被堵住的空点。';
    if(puzzle.hint)lightHint();
    bind(skip,'click',()=>finish(false));
    const leave=()=>{if(!done)close()};
    bind(cancel,'click',leave);bind(window,'pagehide',leave);
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();leave();return;}
      if(e.key!=='Tab')return;
      const targets=[...board.querySelectorAll('button:not(:disabled)'),cancel,skip].filter(b=>!b.disabled);
      const i=targets.indexOf(document.activeElement);
      e.preventDefault();targets[i<0?(e.shiftKey?targets.length-1:0):(i+targets.length+(e.shiftKey?-1:1))%targets.length].focus();
    });
    skip.disabled=cancel.disabled=false;modal.inert=false;modal.setAttribute('aria-hidden','false');modal.classList.add('on');title.focus({preventScroll:true});
    return {result,close};
  }
  return {open,pick,move,neighbors,count:layouts.length};
})();
