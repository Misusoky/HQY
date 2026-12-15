/* 宫中六艺短局：只返回练习结果，由原入口扣精力和记档。 */
const StudioPractice=(()=>{
  const names={画:'拼回山水',舞:'踏拍舞袖',莳花:'移花成景',歌:'听腔接唱',医术:'药盏分露',骑射:'马场试靶'};
  const rules={
    画:'点两块画片就能交换。把山线和水岸接起来；拿不准可以看小样。',
    舞:'看见「现在踏步」就点一下。六拍踩中四拍即过，点早了还能等下一次亮起。',
    莳花:'点一盆花，再点它旁边的空格。把三盆花移到各自的花印上；不能斜移或越过石头。',
    歌:'先听示范，留意最后三声的高低。选一段尾音接上去。没开声音也可以看光点。',
    医术:'先点有水的盏，再点接水的盏。每次倒到接水盏满，或原来的盏空。量出目标刻数即可。',
    骑射:'准星扫到靶心时点「击靶」，两靶皆中即过。也可逐格瞄准。'
  };
  const layouts=[
    ['雁渡秋汀','#a9aca1','#718179','#485e54','#b7765e',false],
    ['山寺晚钟','#b4a9a0','#878382','#665a55','#bc8767',true],
    ['春江烟雨','#abb9ae','#738a83','#476964','#a7716a',true]
  ];
  function scrollArt([,far,near,bank,accent,flip]){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 228">'+
      '<rect width="360" height="228" fill="#eee1c5"/><circle cx="260" cy="47" r="17" fill="'+accent+'" opacity=".54"/>'+
      '<g'+(flip?' transform="translate(360) scale(-1 1)"':'')+'>'+
      '<path fill="'+far+'" d="M0 126Q35 91 56 60Q70 52 83 73L101 102Q131 77 154 47Q168 29 182 49L226 98Q256 114 276 100Q298 70 325 77L360 112V157H0Z"/>'+
      '<path fill="'+near+'" d="M0 132Q16 119 32 105L62 98Q87 119 99 111Q116 86 137 74Q152 64 168 87L206 124Q239 128 267 110Q315 93 360 137V158Q306 166 262 158Q185 144 137 155Q62 173 0 157Z"/>'+
      '<path fill="#b9b9a5" opacity=".48" d="M0 165Q90 151 142 162T265 169T360 157V228H0Z"/>'+
      '<path fill="'+bank+'" d="M0 185Q36 154 78 163Q109 165 147 186Q179 195 213 188L230 196Q164 198 126 193Q60 181 0 213ZM280 205Q317 176 360 179V228H257Z"/>'+
      '<g fill="none" stroke="#f2e7cd" stroke-width="1.6" opacity=".7"><path d="M24 142Q88 135 133 140M177 151Q233 150 277 145M160 176H201M74 207H143M236 215H265"/></g>'+
      '<g fill="none" stroke="#4f5141" stroke-linecap="round"><path d="M286 96q7-6 13 0q5-6 12-5m-6 10q6-6 12-1q6-6 12-5M25 170q6-43 18-50m-16 43q15-24 30-25m-37 39q-7-32-16-39m323 55q7-32 19-41m-23 45q-4-24-12-35"/><path d="M211 179l28-1-6 5-17 1zM223 177q2-10 8-10m-1 1 11 12" stroke-width="2"/></g></g>'+
      '<rect x="335" y="20" width="10" height="13" rx="1" fill="'+accent+'" opacity=".8"/></svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  }
  const swap=(arr,a,b)=>{const next=arr.slice();[next[a],next[b]]=[next[b],next[a]];return next};
  const solvedScroll=arr=>arr.length===6&&arr.every((v,i)=>v===i);
  function shuffleScroll(){
    const arr=[0,1,2,3,4,5];
    for(let i=5;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
    return arr.filter((v,i)=>v!==i).length>=4?arr:[4,2,5,0,3,1];
  }
  // 每拍先收袖再亮拍。留足触屏点按时间，间隔长短模拟换步和转身。
  const dancePatterns=[
    [920,720,640,870,620,820],
    [920,630,850,650,740,910],
    [920,775,660,660,900,730]
  ];
  const danceMoves=['起袖','移步','转身','展袖','回身','收势'];
  const danceWins=hits=>hits>=4;
  const flowerNames=['梅','兰','菊'];
  const flowerBeds=[
    {stone:4,start:[5,8,6],goal:[0,2,8]},
    {stone:4,start:[7,6,0],goal:[2,8,6]},
    {stone:4,start:[1,5,6],goal:[8,6,0]}
  ];
  // 仅用清水和架空刻度的量杯谜题，不包含药材或药量。
  const vessels=[
    {capacity:[8,5,3],goal:2},
    {capacity:[10,7,3],goal:4},
    {capacity:[12,7,5],goal:10}
  ];
  const adjacent=(a,b)=>Math.abs(Math.floor(a/3)-Math.floor(b/3))+Math.abs(a%3-b%3)===1;
  const sameLayout=(a,b)=>a.every((v,i)=>v===b[i]);
  function moveFlower(positions,from,to,stone){
    if(to<0||to>8||to===stone||!positions.includes(from)||positions.includes(to)||!adjacent(from,to))return null;
    return positions.map(v=>v===from?to:v);
  }
  function pour(amounts,from,to,capacity){
    if(from===to)return null;
    const n=Math.min(amounts[from],capacity[to]-amounts[to]);
    if(!(n>0))return null;
    const next=amounts.slice();next[from]-=n;next[to]+=n;return next;
  }
  function firstMove(start,size,done,advance){
    const queue=[{values:start,first:null}],seen=new Set([start.join(',')]);
    for(let i=0;i<queue.length;i++){
      const {values,first}=queue[i];
      if(done(values))return first;
      for(let from=0;from<size;from++)for(let to=0;to<size;to++){
        const next=advance(values,from,to);
        if(!next)continue;
        const key=next.join(',');
        if(!seen.has(key)){seen.add(key);queue.push({values:next,first:first||[from,to]})}
      }
    }
    return null;
  }
  const songs=[
    [[0,1,2,1,0],[1,0,1,2,1]],
    [[1,2,0,1,0],[0,1,2,2,1]],
    [[2,1,0,1,2],[1,2,1,0,1]],
    [[1,0,1,1,0],[2,1,0,0,1]],
    [[0,2,1,2,0],[2,0,1,0,2]]
  ];
  const pitchNames=['低','中','高'];
  const pitchHz=[293.66,369.99,440];
  function tails(phrase,weight){
    const tail=phrase.slice(-3);
    const choices=[tail,tail.map((v,i)=>i===1?(v+1)%3:v),tail.map((v,i)=>i===2?(v+2)%3:v)];
    return choices.slice(weight).concat(choices.slice(0,weight));
  }
  const sameTune=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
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
    let resolve,timer=0,winTimer=0,winning=false,settled=false,closed=false,missed=false,hand=false,playing=false,frame=0,round=0,step=0,cursor=0,goal=0,choiceMade=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    hand=reduced;
    const sample=kind==='画'?draw(kind,layouts):kind==='舞'?draw(kind,dancePatterns):kind==='莳花'?draw(kind,flowerBeds):kind==='歌'?draw(kind,songs):kind==='医术'?draw(kind,vessels):null;
    const shuffled=kind==='画'?shuffleScroll():null;
    let tiles=shuffled?.slice(),picked=-1,showSample=false,listen=false,audio=null,previewTimer=0;
    const tones=new Set();
    let danceTimer=0;
    const offsets=kind==='歌'?[0,1].map(()=>Math.floor(Math.random()*3)):null;
    const boardPuzzle=kind==='莳花'||kind==='医术',flowerPuzzle=kind==='莳花';
    const initial=boardPuzzle?(flowerPuzzle?sample.start:[sample.capacity[0],0,0]):null;
    let puzzleValues=initial?.slice(), puzzleSelected=-1, puzzleTip=null, puzzleFocus=-1;
    const puzzleUndo=[];
    const advance=(v,from,to)=>flowerPuzzle?moveFlower(v,from,to,sample.stone):pour(v,from,to,sample.capacity);
    const puzzleDone=v=>flowerPuzzle?sameLayout(v,sample.goal):v.includes(sample.goal);
    function puzzleClick(cell){
      puzzleFocus=cell;
      if(puzzleSelected===cell){puzzleSelected=-1;status.textContent='已取消选择。';render();return}
      if(puzzleSelected>=0){
        const next=advance(puzzleValues,puzzleSelected,cell);
        if(next){
          puzzleUndo.push(puzzleValues);puzzleValues=next;puzzleSelected=-1;puzzleTip=null;
          render();
          if(puzzleDone(next)){
            win(flowerPuzzle?'三盆花都归到自己的花位了。':'量出了 '+sample.goal+' 刻，分露完成。');
          }else status.textContent=flowerPuzzle?'花盆已移。':'已倒好，可以再选一只盏。';
          return;
        }
      }
      const canSelect=flowerPuzzle?puzzleValues.includes(cell):puzzleValues[cell]>0;
      if(canSelect){
        puzzleSelected=cell;status.textContent=flowerPuzzle?'再点相邻的空格。':'再点一只能接水的盏。';
      }else status.textContent=flowerPuzzle?'先选花盆，只能移到紧挨着的空格。':'先点有水的盏，再点没装满的另一只盏。';
      render();
    }
    function puzzleTools(){
      const tools=grid('studio-puzzle-tools');
      const undo=btn('撤一步',()=>{
        puzzleValues=puzzleUndo.pop();puzzleSelected=-1;puzzleTip=null;
        status.textContent='已撤回一步。';render();
      },{'data-puzzle-control':'undo'});
      undo.disabled=!puzzleUndo.length;
      const hint=btn('提示',()=>{
        puzzleTip=firstMove(puzzleValues,flowerPuzzle?9:3,puzzleDone,advance);
        if(puzzleTip){
          const [from,to]=puzzleTip;
          puzzleSelected=from;
          status.textContent=flowerPuzzle?'把高亮的'+flowerNames[puzzleValues.indexOf(from)]+'花盆移到标了「下一步」的格子。':
            '从第 '+(from+1)+' 盏倒向第 '+(to+1)+' 盏。';
        }
        render();
      },{'data-puzzle-control':'hint'});
      tools.append(undo,hint);
    }
    function stopTune(){
      clearTimeout(previewTimer);previewTimer=0;listen=false;
      for(const voice of tones)try{voice.stop()}catch{}
      tones.clear();
    }
    function hum(pitch){
      if(!audio||audio.state!=='running')return;
      try{
        const t=audio.currentTime,voice=audio.createOscillator(),vol=audio.createGain();
        voice.type='sine';
        voice.frequency.setValueAtTime(pitchHz[pitch]*.99,t);
        voice.frequency.linearRampToValueAtTime(pitchHz[pitch],t+.06);
        vol.gain.setValueAtTime(.001,t);vol.gain.linearRampToValueAtTime(.13,t+.055);
        vol.gain.exponentialRampToValueAtTime(.001,t+.32);
        voice.connect(vol);vol.connect(audio.destination);tones.add(voice);
        voice.onended=()=>{tones.delete(voice);voice.disconnect();vol.disconnect()};
        voice.start(t);voice.stop(t+.34);
      }catch{}
    }
    function unlockSong(){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      try{audio ||=new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
    }
    const goals=[2,3,4,5,6];const n=Math.floor(Math.random()*goals.length);
    const targets=[goals[n],goals[(n+1+Math.floor(Math.random()*(goals.length-1)))%goals.length]];
    const result=new Promise(r=>{resolve=r});
    const bind=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal});
    const active=()=>isCurrent()&&!settled&&!closed&&!winning;
    function clear(){clearInterval(timer);timer=0;clearTimeout(danceTimer);danceTimer=0;}
    function finish(value){if(settled||closed)return;settled=true;clear();stopTune();if(audio)try{audio.close().catch(()=>{})}catch{};clearTimeout(winTimer);resolve(value);}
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
      const oldControl=boardPuzzle&&refocus?document.activeElement.getAttribute?.('data-puzzle-control'):null;
      board.replaceChildren();board.className='studio-board';play.hidden=true;retry.hidden=!missed;
      switch(kind){
        case '画':{
          const ink=scrollArt(sample);
          board.append(label('《'+sample[0]+'》'));
          const g=grid('studio-paint');
          tiles.forEach((part,i)=>{
            const b=btn('',()=>{
              if(picked===i){picked=-1;status.textContent='已取消这块。'}
              else if(picked<0){picked=i;status.textContent='再点另一块，交换位置。'}
              else{tiles=swap(tiles,picked,i);picked=-1;status.textContent='已交换。'}
              render();
              if(solvedScroll(tiles))win('山线与水岸接上了，画卷拼好了。');
            },{'aria-label':'第 '+(i+1)+' 格画片','aria-pressed':String(picked===i),'data-studio-cell':i});
            b.style.backgroundImage=ink;
            b.style.backgroundPosition=(part%3)*50+'% '+Math.floor(part/3)*100+'%';
            g.append(b);
          });
          board.append(btn(showSample?'收起小样':'看原画小样',()=>{showSample=!showSample;render();},{'aria-expanded':String(showSample),class:'studio-action'}));
          if(showSample){
            const thumb=grid('studio-paint-sample');
            thumb.style.backgroundImage=ink;
            thumb.setAttribute('role','img');thumb.setAttribute('aria-label','完整画卷《'+sample[0]+'》');
          }
          break;
        }
        case '舞':{
          const stage=grid('studio-dance-stage');
          const progress=label('踩中 0／6 拍');
          const dots=grid('studio-dance-count');
          dots.setAttribute('aria-hidden','true');
          for(let i=0;i<danceMoves.length;i++)dots.append(document.createElement('span'));
          const action=label('起袖','studio-guide');
          const feedback=label('点「开始」后，看踏步按钮上的字。','studio-dance-feedback');
          feedback.setAttribute('role','status');
          let beat=0,hits=0,lit=false,running=false,between=false;
          const hit=btn('等拍子',()=>{
            if(!running||between)return;
            if(!lit){feedback.textContent='还没亮，等「现在踏步」。';return}
            settleBeat(true);
          },{class:'studio-dance-hit'});
          hit.disabled=true;
          stage.append(action,hit,progress,feedback);
          function after(fn,ms){
            danceTimer=setTimeout(()=>{danceTimer=0;if(active())fn();else if(!isCurrent())finish(null)},ms);
          }
          function prepare(){
            if(beat===danceMoves.length){
              running=false;
              const result='踩中 '+hits+'／6 拍。';
              if(danceWins(hits))win(result+' 这段舞跳完了。');
              else miss(result+' 踩中四拍就能过，再来一次？');
              return;
            }
            between=false;action.textContent=(beat+1)+'／6 · '+danceMoves[beat];
            hit.textContent='等拍子';hit.classList.remove('is-landed');
            after(()=>{
              lit=true;hit.textContent='现在踏步';hit.classList.add('is-lit');
              after(()=>settleBeat(false),560);
            },sample[beat]);
          }
          function settleBeat(ok){
            clearTimeout(danceTimer);danceTimer=0;lit=false;between=true;
            if(ok)hits++;
            dots.children[beat].classList.add(ok?'is-hit':'is-miss');
            hit.classList.remove('is-lit');hit.classList.toggle('is-landed',ok);
            hit.textContent=ok?'踩中了':'这一拍错过了';
            feedback.textContent=ok?'好，等下一拍。':'漏一拍没关系，接着跳。';
            progress.textContent='踩中 '+hits+'／6 拍';
            beat++;after(prepare,350);
          }
          const start=btn('开始',()=>{
            if(running)return;
            running=true;start.disabled=true;hit.disabled=false;
            start.hidden=true;feedback.textContent='看按钮，亮了再点。';hit.focus({preventScroll:true});prepare();
          },{class:'studio-action'});
          board.append(start);
          break;
        }
        case '莳花':{
          const g=grid('studio-flower-bed');
          g.setAttribute('role','group');g.setAttribute('aria-label','三行三列花圃');
          for(let i=0;i<9;i++){
            const planted=puzzleValues.indexOf(i),mark=sample.goal.indexOf(i);
            const where='第 '+(Math.floor(i/3)+1)+' 行第 '+(i%3+1)+' 格';
            const flower=planted<0?'空格':flowerNames[planted]+'花盆';
            const target=mark<0?'':'，'+flowerNames[mark]+'花位';
            const cell=btn('',()=>puzzleClick(i),{'aria-label':where+'：'+(i===sample.stone?'石头':flower+target),
              'aria-pressed':String(puzzleSelected===i),'data-puzzle-cell':i});
            if(i===sample.stone){cell.classList.add('is-stone');cell.textContent='石';cell.disabled=true}
            if(mark>=0){
              const stamp=label(flowerNames[mark]+'位','studio-guide');
              stamp.classList.add('bed-mark');cell.append(stamp);
            }
            if(planted>=0){
              const plant=label(flowerNames[planted],'studio-name');plant.classList.add('bed-flower');plant.dataset.bloom=planted;cell.append(plant);
            }
            if(planted>=0&&planted===mark)cell.classList.add('is-home');
            if(puzzleTip?.[1]===i){
              cell.classList.add('is-next');cell.append(label('下一步','studio-guide'));
            }
            g.append(cell);
          }
          const placed=puzzleValues.filter((v,i)=>v===sample.goal[i]).length;
          board.append(label('已归位 '+placed+'／3 盆','studio-guide'));puzzleTools();break;
        }
        case '歌':{
          const phrase=sample[round], options=tails(phrase,offsets[round]);
          board.append(label('第 '+(round+1)+'／2 句 · 听最后三声'));
          const track=grid('studio-song-track');
          track.setAttribute('aria-hidden','true');
          for(let i=0;i<phrase.length;i++)track.append(document.createElement('span'));
          const cue=label('准备听示范','studio-guide');
          cue.setAttribute('aria-live','polite');board.append(cue);
          const controls=grid('studio-song-choices');
          const optionsBtns=[];
          function playTune(notes,isDemo){
            if(listen)return;
            listen=true;unlockSong();
            demo.setAttribute('aria-disabled','true');
            optionsBtns.forEach(b=>{b.disabled=true});
            let i=0;
            function next(){
              if(!active()||!listen)return;
              for(const x of track.children){x.textContent='';x.className='';}
              if(i===notes.length){
                listen=false;
                demo.removeAttribute('aria-disabled');
                optionsBtns.forEach(b=>{b.disabled=false});
                cue.textContent=isDemo?'从下面选出刚才的最后三声。':'可以再听示范，或确认接唱。';
                return;
              }
              const pitch=notes[i], dot=track.children[isDemo?i:i+2];
              dot.textContent='●';dot.dataset.pitch=pitch;dot.className='is-sounding';
              cue.textContent=(isDemo&&i>=2?'尾音 ':'')+pitchNames[pitch]+'音';
              hum(pitch);i++;previewTimer=setTimeout(next,i===notes.length?460:375);
            }
            next();
          }
          const demo=btn('听示范',()=>{demo.textContent='再听一遍';playTune(phrase,true)},{class:'studio-action'});
          board.insertBefore(demo,controls);
          options.forEach((arr,i)=>{
            const b=btn(arr.map(v=>pitchNames[v]).join(' · '),()=>{
              if(listen)return;
              choiceMade=i;
              optionsBtns.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
              confirm.disabled=false;playTune(arr,false);
            },{'aria-pressed':'false','data-song-choice':i});
            b.disabled=true;optionsBtns.push(b);controls.append(b);
          });
          const confirm=btn('确认接唱',()=>{
            if(listen||choiceMade===false)return;
            if(!sameTune(phrase.slice(-3),options[choiceMade])){
              const right=phrase.slice(-3).map(v=>pitchNames[v]).join('、');
              return miss('这句的尾音是'+right+'。再听听最后三声。');
            }
            if(round===1)return win('两句的尾音都接上了。');
            round++;choiceMade=false;
            status.textContent='第一句接上了，再听下一句。';render();
          },{class:'studio-action'});
          confirm.disabled=true;board.append(confirm);
          break;
        }
        case '医术':{
          board.append(label('目标：任意一盏正好 '+sample.goal+' 刻'));
          const g=grid('studio-vessels');
          const colors=['大盏','中盏','小盏'];
          puzzleValues.forEach((value,i)=>{
            const cap=sample.capacity[i];
            const cup=btn('',()=>puzzleClick(i),{'aria-label':colors[i]+'：现在 '+value+' 刻，最多 '+cap+' 刻',
              'aria-pressed':String(puzzleSelected===i),'data-puzzle-cell':i});
            const scale=document.createElement('span');scale.className='vessel-scale';scale.setAttribute('aria-hidden','true');
            scale.style.setProperty('--fill',100*value/cap+'%');scale.style.setProperty('--tick',100/cap+'%');
            const amount=label(value+'／'+cap+' 刻','studio-guide');
            cup.append(label(colors[i],'studio-name'),scale,amount);
            if(puzzleTip?.[1]===i){cup.classList.add('is-next');cup.append(label('倒向这里','studio-guide'))}
            g.append(cup);
          });
          puzzleTools();break;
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
      if(refocus){
        const selector=oldControl?'[data-puzzle-control="'+oldControl+'"]':boardPuzzle&&puzzleFocus>=0?'[data-puzzle-cell="'+puzzleFocus+'"]':'';
        const keep=selector?board.querySelector(selector+':not(:disabled)'):null;
        (keep||board.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
      }
    }
    function reset(){
      if(!active())return;
      clear();step=round=frame=cursor=0;playing=false;missed=false;stopTune();choiceMade=false;if(shuffled){tiles=shuffled.slice();picked=-1;showSample=false;}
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
  return {open,has:k=>Object.hasOwn(names,k),bonus,danceWins,sameTune,tails,swap,shuffleScroll,solvedScroll,moveFlower,pour,firstMove,flowerBeds,vessels};
})();
