/* 绣作走针：固定绣绷坐标评分，缩放或改变触屏采样频率都不改判定。 */
const Embroidery = (() => {
  const patterns = Object.freeze([
    ['梅枝','M44 148 C103 142 156 99 175 45 Q179 33 178 24 Q155 47 139 53 Q107 57 89 34'],
    ['竹叶','M70 151 Q126 126 192 34 Q180 112 105 132 Q148 120 239 136'],
    ['归燕','M43 101 Q97 40 159 92 Q216 43 277 93 Q227 80 181 121 Q166 137 153 156'],
    ['如意','M51 132 C99 147 147 117 144 88 C141 48 175 27 212 43 C254 62 235 110 201 101 Q181 96 184 76'],
    ['流云','M36 121 Q74 136 112 111 C144 89 145 53 185 54 C221 54 233 95 201 99 Q182 101 179 83'],
    ['莲瓣','M80 141 Q65 86 158 26 Q249 86 235 140 Q193 162 161 134 Q144 109 158 79'],
    ['曲水','M36 57 C94 28 114 121 164 95 S231 46 281 93 Q263 124 234 138'],
    ['芦穗','M99 150 Q150 97 168 35 Q173 18 182 25 Q198 41 183 72 Q166 100 140 110'],
    ['蝶翅','M87 132 C43 67 101 37 158 82 C222 28 272 60 241 113 Q224 142 187 133'],
    ['玉兰','M154 153 C155 115 105 90 98 53 Q138 61 155 91 Q156 43 192 26 Q214 60 179 105 L169 126']
  ].map(([name, d]) => Object.freeze({ name, d })));
  const step = 3, margin = 12;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  function tracker(points) {
    let index, prev, travelled, off, active, join;
    function reset(){ index=0; prev=null; travelled=off=0; active=false; join=0; }
    reset();
    function contact(p){
      if(!prev){
        if(!active && distance(p,points[index])<=margin+4) active=true;
        if(active) prev=p;
        return;
      }
      const start=prev, length=distance(start,p);
      if(!length) return;
      // Interpolate a fast swipe rather than jumping straight to its endpoint.
      const n=Math.ceil(length/step);
      for(let i=1;i<=n;i++){
        const q={x:start.x+(p.x-start.x)*i/n,y:start.y+(p.y-start.y)*i/n};
        travelled+=length/n;
        if(distance(q,points[index])<=margin){
          join+=1.45*length/n; // 折返处指腹会切过小弧，不因少走几个像素卡在转角。
          while(index<points.length-1 && join>=step && distance(q,points[index+1])<=margin){
            index++; join-=step;
          }
          // Don't bank distance by scribbling in one place.
          join=Math.min(join,step);
        }else{join=0;}
        // A few millimetres of wobble aren't considered off the silk.
        if(!points.slice(Math.max(0,index-6),index+8).some(a=>distance(q,a)<=margin+3)) off+=length/n;
      }
      prev=p;
    }
    function lift(){ prev=null; active=false; join=0; }
    function result(){
      const coverage=index/(points.length-1);
      return {coverage, offRatio:travelled?off/travelled:0,
        penalty:coverage<.83 || (travelled>0 && off/travelled>.28) ? 1 : 0};
    }
    return {contact,lift,reset,result};
  }
  function open(pattern=patterns[Math.floor(Math.random()*patterns.length)]){
    const modal=document.getElementById('embroideryModal');
    const board=modal.querySelector('svg'), guide=modal.querySelector('#embroideryGuide');
    const ink=modal.querySelector('#embroideryInk'), glint=modal.querySelector('#embroideryGlint');
    const needle=modal.querySelector('#embroideryNeedle'), startDot=modal.querySelector('#embroideryStart');
    const bar=modal.querySelector('progress'), percent=modal.querySelector('#embroideryPercent');
    const done=modal.querySelector('#embroideryDone'), reset=modal.querySelector('#embroideryReset');
    const msg=modal.querySelector('#embroideryHint'), name=modal.querySelector('#embroideryPattern');
    const gameStatus=modal.querySelector('#embroideryStatus');
    guide.setAttribute('d',pattern.d); name.textContent=pattern.name;
    // Attach/show before asking WebKit for SVG path length.
    modal.classList.add('on');
    const len=guide.getTotalLength(), count=Math.ceil(len/step);
    const points=Array.from({length:count+1},(_,i)=>guide.getPointAtLength(len*i/count));
    startDot.setAttribute('cx',points[0].x); startDot.setAttribute('cy',points[0].y);
    const trace=tracker(points), listeners=new AbortController();
    let pointer=null, path='', last=null, moved=false, finished=false, completedModel=false, resolve;
    const result=new Promise(r=>{resolve=r;});
    const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal:listeners.signal});
    function render(){
      const score=trace.result(), value=Math.round(score.coverage*100);
      bar.value=value; percent.textContent=value+'%'; done.disabled=!moved||finished;
      reset.disabled=!path||finished;
      msg.textContent=score.coverage>=.95?'针样已走完，可以收针。':'从金点起针。抬手后，沿上一次停下的位置接着绣。';
    }
    function position(e){
      const b=board.getBoundingClientRect();
      return {x:Math.max(-18,Math.min(338,(e.clientX-b.left)*320/b.width)),
        y:Math.max(-18,Math.min(204,(e.clientY-b.top)*186/b.height))};
    }
    function draw(p){
      needle.style.visibility='visible';
      needle.setAttribute('transform','translate('+p.x+' '+p.y+')');
      trace.contact(p);
      if(!last || distance(p,last)>=1.2){
        if(last) moved=true;
        path+=(last?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1);
        last=p;
      }
    }
    function show(){ink.setAttribute('d',path);glint.setAttribute('d',path);render();}
    function stop(e){
      if(pointer!==e.pointerId)return;
      pointer=null; last=null; trace.lift(); needle.style.visibility='hidden'; show();
    }
    listen(board,'pointerdown',e=>{
      if(finished||pointer!==null||e.button!==0)return;
      e.preventDefault();pointer=e.pointerId;
      board.setPointerCapture(pointer);
      draw(position(e));show();
    });
    listen(board,'pointermove',e=>{
      if(pointer!==e.pointerId)return;
      const samples=e.getCoalescedEvents?.()||[];
      for(const sample of samples.length?samples:[e])draw(position(sample));
      show();
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture']) listen(board,event,stop);
    listen(reset,'click',()=>{
      if(pointer!==null)return;
      trace.reset();path='';last=null;moved=false;show();
    });
    listen(done,'click',()=>{
      if(finished||pointer!==null||!moved)return;
      finished=true;
      gameStatus.textContent=completedModel?'正在收好绣品……':'已收针，等绣品生成……';
      render();resolve(trace.result());
    });
    show();
    gameStatus.textContent='绣品正在生成，可以先走针。';
    return {
      result,
      modelReady(){completedModel=true;if(!finished)gameStatus.textContent='绣品已备好，收针后即可查看。';},
      close(){
        listeners.abort();
        if(pointer!==null && board.hasPointerCapture(pointer))board.releasePointerCapture(pointer);
        needle.style.visibility='hidden';
        modal.classList.remove('on');
      }
    };
  }
  return {patterns,tracker,open};
})();
