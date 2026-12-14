/* 宫中六艺短局：只返回练习结果，由原入口扣精力和记档。 */
const StudioPractice=(()=>{
  const names={画:'点景留白',舞:'踏纹回旋',莳花:'择枝入瓶',歌:'依句换气',医术:'灯纹归案',骑射:'马场试靶'};
  const rules={
    画:'按题签在画面上点一叶小舟。留白、远近都要顾到。',
    舞:'依舞帖落脚。左右脚交替，照每一拍的方向往绢毯上走。',
    莳花:'选两枝插成一瓶，两枝各司其职，不必选同色。',
    歌:'在七字词的两处字缝换气；按题签所示的长短接成一阕。',
    医术:'对照医馆暗记，把灯纹归进对应的架空案册。这不是现实医术。',
    骑射:'准星扫到靶心时点「击靶」，两靶皆中即过。也可逐格瞄准。'
  };
  const layouts=[
    ['山在左，舟靠远岸，但别挡山脚。',2,0],
    ['山在右，舟靠远岸，但别挡山脚。',0,2],
    ['山在左，舟放近水，右侧留白。',3,0],
    ['山在右，舟放近水，左侧留白。',5,2]
  ];
  const dances=[
    [[0,1,2,5,4],0], [[0,3,4,1,2],1],
    [[2,1,4,3,0],0], [[2,5,4,1,0],1],
    [[3,4,1,2,5],0], [[5,4,3,0,1],1]
  ];
  const flowers=[
    ['主枝要挺直，陪枝要轻，不可再用红色。',[['朱梅','挺直 · 红'],['玉兰','挺直 · 白'],['粉杏','弯垂 · 粉'],['青蕙','轻细 · 青']], [1,3]],
    ['主枝用紫色且要弯垂，陪枝取白色，不能太重。',[['紫藤','弯垂 · 紫'],['白芍','丰厚 · 白'],['银兰','轻细 · 白'],['紫菊','挺直 · 紫']], [0,2]],
    ['主枝取丰厚的红花，陪枝取无花的轻叶。',[['碧蕙','轻细 · 绿花'],['绯芍','丰厚 · 红花'],['金菊','丰厚 · 黄花'],['芦叶','轻细 · 无花']], [1,3]],
    ['主枝要黄要挺，陪枝选弯垂的白花。',[['迎春','弯垂 · 黄'],['素棠','弯垂 · 白'],['金菊','挺直 · 黄'],['白梅','挺直 · 白']], [2,1]]
  ];
  const songs=[
    ['春风又绿江南岸',[2,4]], ['半江瑟瑟半江红',[2,4]], ['一行白鹭上青天',[2,4]], ['明月松间照归客',[2,5]],
    ['轻舟已过万重山',[2,4]], ['行到水穷处听泉',[2,5]], ['满地梨花春又暮',[2,4]], ['檐前疏雨过黄昏',[2,4]]
  ];
  // 虚构符号与归档册名，不映射任何真实症候、药材或医嘱。
  const records=[['弯月','散点','素月册'],['弯月','双线','弦月册'],['圆灯','双线','映灯册'],['圆灯','散点','落星册']];
  const direction=d=>({1:'右','-1':'左',3:'后','-3':'前'})[d];
  const correctBeat=(path,first,i,spot,foot)=>path[i+1]===spot&&((first+i)%2)===foot;
  const checkSong=(expected,selected)=>expected.length===selected.size&&expected.every(i=>selected.has(i));
  const bonus=(kind,score,pace=1)=>score?.arts===kind&&score.solved===true&&Object.hasOwn(names,kind)?pace:0;
  const recent={};
  function draw(kind,list){
    const options=list.map((_,i)=>i).filter(i=>i!==recent[kind]);
    const i=options[Math.floor(Math.random()*options.length)];
    recent[kind]=i;return list[i];
  }
  function open(kind,{isCurrent=()=>true}={}){
    const $id=id=>document.getElementById(id),modal=$id('artsPractice'),board=$id('artsBoard'),title=$id('artsTitle');
    const play=$id('artsPlay'),retry=$id('artsRetry'),skip=$id('artsSkip'),cancel=$id('artsCancel'),status=$id('artsStatus');
    const choices=$id('artsChoices'),learn=$id('artsLearn'),order=$id('artsOrder');
    const original=document.activeElement, abort=new AbortController();
    let resolve,timer=0,winTimer=0,winning=false,settled=false,closed=false,missed=false,hand=false,playing=false,frame=0,round=0,step=0,foot=0,cursor=0,goal=0,selection=new Set(),choiceMade=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    hand=reduced;
    const sample=kind==='画'?draw(kind,layouts):kind==='舞'?draw(kind,dances):kind==='莳花'?draw(kind,flowers):kind==='歌'?draw(kind,songs):kind==='医术'?draw(kind,records):null;
    const goals=[2,3,4,5,6];const n=Math.floor(Math.random()*goals.length);
    const targets=[goals[n],goals[(n+1+Math.floor(Math.random()*(goals.length-1)))%goals.length]];
    const result=new Promise(r=>{resolve=r});
    const bind=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal});
    const active=()=>isCurrent()&&!settled&&!closed&&!winning;
    function clear(){clearInterval(timer);timer=0;}
    function finish(value){if(settled||closed)return;settled=true;clear();clearTimeout(winTimer);resolve(value);}
    function close(){
      if(closed)return;
      finish(null);closed=true;abort.abort();
      modal.classList.remove('on');modal.inert=true;modal.setAttribute('aria-hidden','true');
      if(original?.isConnected&&original.getClientRects().length)original.focus({preventScroll:true});
    }
    function btn(label,fn,attrs={}){
      const el=document.createElement('button');el.type='button';el.textContent=label;
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      bind(el,'click',()=>{if(!isCurrent()){finish(null);return}if(active()&&!missed)fn()});
      return el;
    }
    function label(str,cls='studio-prompt'){const el=document.createElement(cls==='studio-name'||cls==='studio-guide'?'span':'p');el.className=cls;el.textContent=str;return el}
    function miss(str){
      clear();missed=true;status.textContent=str;retry.hidden=false;play.hidden=true;
      board.querySelectorAll('button').forEach(b=>b.disabled=true);retry.focus({preventScroll:true});
    }
    function win(str){
      clear();winning=true;status.textContent=str;
      board.querySelectorAll('button').forEach(b=>b.disabled=true);skip.disabled=true;cancel.disabled=true;
      winTimer=setTimeout(()=>finish(isCurrent()?{solved:true,arts:kind}:null),reduced?15:330);
    }
    function grid(cls){const el=document.createElement('div');el.className=cls;board.append(el);return el}
    function render(){
      const refocus=board.contains(document.activeElement);
      board.replaceChildren();board.className='studio-board';play.hidden=true;retry.hidden=!missed;
      switch(kind){
        case '画':{
          const [note,target,hill]=sample;board.append(label(note));
          const g=grid('studio-paint');g.classList.toggle('mountain-right',hill===2);
          const range=['远岸左','远岸中','远岸右','近水左','近水中','近水右'];
          range.forEach((x,i)=>{
            const b=btn(x,()=>i===target?win('小舟已落，画面透了口气。'):miss(i%3===target%3?'左右对了，再看看小舟离远岸多近。':'再看题签，别把原要空下的一侧填满。'),{'data-studio-cell':i});
            g.append(b);
          });
          break;
        }
        case '舞':{
          const [path,first]=sample,here=path[step],there=path[step+1],need=(first+step)%2;
          board.append(label('第 '+(step+1)+' 拍 · '+(need?'右':'左')+'脚向'+direction(there-here)));
          const feet=grid('studio-feet');
          ['左脚','右脚'].forEach((x,i)=>feet.append(btn(x,()=>{foot=i;render()},{'aria-pressed':String(foot===i)})));
          const g=grid('studio-dance');
          ['前左','前中','前右','后左','后中','后右'].forEach((x,i)=>{
            const b=btn(i===here?'●':x,()=>{
              if(!correctBeat(path,first,step,i,foot))return miss(foot!==need?'方向先搁下，这一拍要换'+(need?'右':'左')+'脚。':'脚对了，落点要从当前花纹数一格。');
              step++;
              if(step===path.length-1)return win('最后一拍踏稳，没抢也没拖。');
              render();
            },{'aria-label':x+(i===here?'（站在这里）':''),'data-studio-cell':i});
            b.classList.toggle('is-current',i===here);g.append(b);
          });break;
        }
        case '莳花':{
          const [note,rows,keys]=sample;
          board.append(label(note),label(step?'再选陪枝':'先选主枝','studio-guide'));
          const g=grid('studio-flower');
          rows.forEach(([x,y],i)=>{
            const b=btn('',()=>{
              if(i!==keys[step])return miss(step?'这一枝不合陪枝的要求，重读形态和颜色。':'这一枝不合主枝的要求，重读形态和颜色。');
              if(step++)return win('两枝长短疏密各有着落。');
              choiceMade=i;render();
            },{'data-studio-cell':i});
            const plant=document.createElement('i');
            plant.className='studio-sprig';
            plant.dataset.form=y.split(' · ')[0];plant.dataset.hue=y.split(' · ')[1][0];plant.setAttribute('aria-hidden','true');
            b.append(plant,label(x,'studio-name'),label(y,'studio-guide'));
            if(step&&i===choiceMade){b.disabled=true;b.classList.add('is-current');b.setAttribute('aria-label',x+'，已作主枝')}
            g.append(b);
          });break;
        }
        case '歌':{
          const [verse,keys]=sample;
          const [a,b]=keys;board.append(label('腔谱：'+[a,b-a,7-b].map(i=>i+' 字').join(' ／ ')));
          const g=grid('studio-verse');
          [...verse].forEach((char,i)=>{
            const group=document.createElement('div');group.append(label(char,'studio-char'));
            if(i<6)group.append(btn(selection.has(i+1)?'│':'·',()=>{
              if(selection.has(i+1))selection.delete(i+1);else if(selection.size<2)selection.add(i+1);else{status.textContent='最多两处。再点一次可撤去那处换气。';return}
              render();board.querySelector('[data-gap="'+(i+1)+'"]')?.focus({preventScroll:true});
            },{'aria-label':'「'+char+'」后换气','aria-pressed':String(selection.has(i+1)),'data-gap':i+1}));
            g.append(group);
          });
          board.append(btn('按此唱一遍',()=>selection.size!==2?status.textContent='要留两处换气。':checkSong(keys,selection)?win('三段唱完，换气没截断词句。'):miss('气口没落在腔谱对应的字后。'),{class:'studio-action'}));
          break;
        }
        case '医术':{
          const clue=round?records[(records.indexOf(sample)+2)%records.length]:sample;
          board.append(label('案签 '+(round+1)+'／2 · '+clue[0]+' ＋ '+clue[1]));
          const g=grid('studio-record');
          for(const [mark,thread,name] of records){
            const card=btn(name,()=>{
              if(name!==clue[2])return miss('灯纹与墨记须两项都对上。');
              if(round++)return win('两张案签都归对了册。');
              render();
            },{'aria-label':name+'：'+mark+'配'+thread});
            card.append(label(mark+' · '+thread,'studio-guide'));g.append(card);
          }
          break;
        }
        case '骑射':{
          board.append(label('第 '+(round+1)+'／2 靶'));
          const track=grid('studio-track');
          goal=targets[round];
          for(let i=0;i<9;i++){
            const cell=document.createElement('span');
            cell.textContent=i===goal?'靶':'·';cell.classList.toggle('aim',i===goal);
            cell.setAttribute('aria-hidden','true');track.append(cell);
          }
          const move=()=>{cursor=(cursor+1)%9;updateAim()};
          function updateAim(){[...track.children].forEach((v,i)=>v.classList.toggle('is-current',playing&&cursor===i));}
          const controls=grid('studio-ride-controls');
          const mode=btn(hand?'用连续瞄准':'用逐格瞄准',()=>{
            clear();hand=!hand;playing=false;frame=0;cursor=0;render();
          });
          const hit=btn('击靶',()=>{
            if(!playing)return;
            if(cursor!==goal)return miss('这一靶没中。准星到靶字上再点。');
            clear();playing=false;frame=0;cursor=0;
            if(round++)return win('两靶皆中。');
            status.textContent='第一靶已中。';render();
          });
          const moveButton=btn(hand?(playing?'移一格':'开始瞄准'):'开始瞄准',()=>{
            if(playing&&hand){move();status.textContent='准星第 '+(cursor+1)+' 格，靶心第 '+(goal+1)+' 格。';return}
            if(playing)return;
            playing=true;cursor=0;updateAim();hit.disabled=false;mode.disabled=true;
            moveButton.disabled=!hand;
            if(hand){moveButton.textContent='移一格';status.textContent='准星第 1 格，靶心第 '+(goal+1)+' 格。';}
            else timer=setInterval(()=>{
              if(!active()){finish(null);return}
              if(++frame>=27){miss('准星已经扫过三趟。可再试一次，或改用逐格瞄准。');return}
              move();
            },315);
          });
          hit.disabled=!playing;controls.append(moveButton,hit,mode);
          break;
        }
      }
      if(refocus)board.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    }
    function reset(){
      if(!active())return;
      clear();step=round=frame=foot=cursor=0;playing=false;missed=false;selection=new Set();choiceMade=false;
      status.textContent='从头再来。';render();board.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    }
    choices.hidden=true;choices.replaceChildren();learn.hidden=true;order.hidden=true;order.replaceChildren();skip.disabled=false;cancel.disabled=false;
    title.textContent=names[kind];$id('artsKind').textContent=kind==='骑射'?'马球场 · 骑射':'才艺修习 · '+kind;
    $id('artsRules').textContent=rules[kind];status.textContent='';
    bind(retry,'click',reset);
    bind(skip,'click',()=>finish(isCurrent()?{solved:false,arts:kind}:null));
    bind(cancel,'click',()=>finish(null));bind(window,'pagehide',()=>finish(null));
    bind(document,'visibilitychange',()=>{if(document.hidden)finish(null)});
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(null);}
      if(e.key!=='Tab')return;
      const focusable=[...modal.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
      e.preventDefault();if(!focusable.length)return;
      const i=focusable.indexOf(document.activeElement),next=i<0?(e.shiftKey?focusable.length-1:0):(i+focusable.length+(e.shiftKey?-1:1))%focusable.length;
      focusable[next].focus();
    });
    // If a save is swapped with the panel still open, cancel the old session.
    const ownerTimer=setInterval(()=>{if(!isCurrent())finish(null)},220);
    result.then(()=>clearInterval(ownerTimer));
    render();modal.inert=false;modal.setAttribute('aria-hidden','false');modal.classList.add('on');title.focus({preventScroll:true});
    return {result,close};
  }
  return {open,has:k=>Object.hasOwn(names,k),bonus,correctBeat,checkSong};
})();
