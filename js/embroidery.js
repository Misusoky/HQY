/* 绣作走针：固定绣绷坐标评分，缩放或改变触屏采样频率都不改判定。 */
const Embroidery = (() => {
  const patterns = Object.freeze([
    ['折枝梅','M34 193 C84 192 112 176 146 149 Q175 127 201 109 C233 98 247 84 254 62 C268 73 283 61 270 48 C287 38 278 18 261 29 C257 12 237 18 237 33 C216 23 211 44 225 50 C212 60 227 75 242 65 Q212 118 145 114 Q106 108 90 81 Q83 61 60 48'],
    ['双叶竹','M53 202 Q139 176 174 112 Q197 76 214 27 C241 52 203 106 177 116 Q212 111 267 138 C233 159 199 154 164 133 Q139 161 91 170 Q64 152 54 109 C87 119 107 145 111 163'],
    ['双翎燕','M41 90 C65 52 108 44 143 88 Q153 99 161 106 Q194 58 253 47 Q250 70 224 91 L259 76 Q246 104 202 123 Q194 142 208 178 L173 153 L145 182 Q140 157 155 130 Q110 129 92 119 Q72 103 41 90'],
    ['卷云如意','M40 167 Q74 193 114 176 C153 159 166 121 143 98 C124 79 93 86 92 111 C91 126 107 132 118 120 Q125 104 109 104 C110 75 141 69 162 82 Q171 46 207 38 C244 28 274 60 259 87 C244 115 204 108 207 84 Q213 68 229 78'],
    ['回流云','M35 158 C72 180 100 161 113 136 C124 116 115 87 137 71 C160 54 186 72 177 98 Q170 111 152 105 C148 85 181 56 210 63 Q257 67 265 94 C272 119 244 134 226 119 Q214 107 225 96 Q234 89 245 101'],
    ['重瓣莲','M57 156 C65 126 85 118 109 122 C86 100 86 71 100 58 Q131 63 148 96 C139 72 146 47 161 30 C181 46 187 75 177 96 Q201 54 229 61 Q241 91 214 123 Q253 111 269 150 Q251 183 215 183 Q182 177 165 198 Q142 182 107 188 Q74 181 57 156'],
    ['三叠曲水','M34 53 C76 26 115 53 122 78 S89 130 56 109 C34 94 63 73 86 92 S124 145 169 121 C214 98 186 64 160 78 Q145 92 165 104 C202 122 211 58 253 60 C287 63 287 102 261 133 Q239 164 286 182'],
    ['秋芦','M64 199 Q126 151 155 101 Q168 75 175 38 Q185 20 200 29 Q210 43 198 51 Q221 56 200 76 Q223 93 192 100 Q201 125 167 130 Q150 143 132 149 Q164 151 191 164 Q212 168 257 147 Q238 186 207 184 Q176 186 145 169'],
    ['蝶戏花','M154 174 Q94 165 72 136 C52 109 77 83 106 106 Q113 67 91 40 Q143 41 161 92 Q180 51 239 34 Q250 65 221 105 Q253 97 262 122 Q266 151 224 169 Q182 184 167 148 Q156 122 162 104 Q168 86 189 77'],
    ['庭前玉兰','M144 204 C159 186 154 157 140 141 C110 135 86 114 80 84 Q104 88 132 105 Q115 75 125 46 Q148 52 160 85 Q173 52 196 31 Q219 51 198 88 Q229 68 253 76 Q252 114 215 129 Q195 145 165 145 Q186 170 242 185 Q214 207 186 185']
  ].map(([name, d]) => Object.freeze({ name, d })));
  const step = 3, margin = 18; // 虚线中心两侧留出触屏的指腹容差。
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
  function open({pattern=patterns[Math.floor(Math.random()*patterns.length)],canDowngrade=true}={}){
    const modal=document.getElementById('embroideryModal'), warning=document.getElementById('embroideryWarning');
    const redraw=warning.querySelector('#embroideryRedraw'), title=modal.querySelector('#embroideryTitle');
    const controller=new AbortController();
    const board=modal.querySelector('svg'), guide=modal.querySelector('#embroideryGuide');
    const ink=modal.querySelector('#embroideryInk'), glint=modal.querySelector('#embroideryGlint');
    const needle=modal.querySelector('#embroideryNeedle'), startDot=modal.querySelector('#embroideryStart');
    const bar=modal.querySelector('progress'), percent=modal.querySelector('#embroideryPercent');
    const done=modal.querySelector('#embroideryDone'), reset=modal.querySelector('#embroideryReset');
    const msg=modal.querySelector('#embroideryHint'), name=modal.querySelector('#embroideryPattern');
    const gameStatus=modal.querySelector('#embroideryStatus');
    modal.querySelector('#embroideryLane').setAttribute('d',pattern.d);
    guide.setAttribute('d',pattern.d); name.textContent=pattern.name;
    // 提前绘制初始状态，避免与原工坊收起同一帧时跳过渐进。
    void modal.offsetWidth;modal.classList.add('on');
    const len=guide.getTotalLength(), count=Math.ceil(len/step);
    const points=Array.from({length:count+1},(_,i)=>guide.getPointAtLength(len*i/count));
    startDot.setAttribute('cx',points[0].x); startDot.setAttribute('cy',points[0].y);
    const trace=tracker(points), listeners=new AbortController();
    let pointer=null, path='', last=null, moved=false, finished=false, confirming=false, completedModel=false, resolve;
    const result=new Promise(r=>{resolve=r;});
    function setWarning(on){
      confirming=on;
      if(on)void warning.offsetWidth;
      warning.classList.toggle('on',on);
      modal.querySelector('.rm-card').inert=on;
      if(on)redraw.focus({preventScroll:true});
    }
    const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal:listeners.signal});
    function render(){
      const score=trace.result(), value=Math.round(score.coverage*100);
      bar.value=value; percent.textContent=value+'%'; done.disabled=!moved||finished||confirming;
      reset.disabled=!path||finished||confirming;
      msg.textContent=score.coverage>=.95?'针样已走完，可以收针。':'从金点起针。抬手后，沿上一次停下的位置接着绣。';
    }
    function position(e){
      const b=board.getBoundingClientRect();
      const {width,height}=board.viewBox.baseVal;
      return {x:Math.max(-18,Math.min(width+18,(e.clientX-b.left)*width/b.width)),
        y:Math.max(-18,Math.min(height+18,(e.clientY-b.top)*height/b.height))};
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
      if(finished||confirming||pointer!==null||e.button!==0)return;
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
    function restart(){
      if(pointer!==null||finished)return;
      setWarning(false);trace.reset();path='';last=null;moved=false;show();
    }
    function finish(){
      setWarning(false);finished=true;
      gameStatus.textContent=completedModel?'正在收好绣品……':'已收针，等绣品生成……';
      render();resolve(trace.result());
    }
    listen(reset,'click',restart);
    listen(done,'click',()=>{
      if(finished||confirming||pointer!==null||!moved)return;
      if(canDowngrade&&trace.result().penalty){setWarning(true);render();return;}
      finish();
    });
    listen(redraw,'click',()=>{if(confirming){restart();title.focus({preventScroll:true});}});
    listen(warning.querySelector('#embroideryAccept'),'click',()=>{if(confirming)finish();});
    listen(warning.querySelector('#embroideryCancel'),'click',()=>{
      if(!confirming||finished)return;
      finished=true;setWarning(false);resolve(null);controller.abort();
    });
    show();
    gameStatus.textContent='绣品正在生成，可以先走针。';
    return {
      result, signal:controller.signal,
      modelReady(){completedModel=true;if(!finished)gameStatus.textContent='绣品已备好，收针后即可查看。';},
      close(){
        listeners.abort();setWarning(false);
        if(pointer!==null && board.hasPointerCapture(pointer))board.releasePointerCapture(pointer);
        needle.style.visibility='hidden';
        modal.classList.remove('on');
      }
    };
  }
  return {patterns,tracker,open};
})();
