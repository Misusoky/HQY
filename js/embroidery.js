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
  const practicePatterns=Object.freeze([
    ['一字平针','M55 112 L265 112'],
    ['雨丝斜落','M71 55 L246 169'],
    ['疏篱一角','M77 65 L77 148 Q77 164 93 164 L248 164'],
    ['檐下一折','M57 141 L156 66 Q160 63 164 66 L263 141'],
    ['初月','M75 72 C104 183 216 183 245 72'],
    ['石桥拱','M62 150 C122 49 198 49 258 150'],
    ['浅浪','M50 125 C88 71 122 71 160 125 S232 179 270 125'],
    ['燕过水','M54 88 Q91 146 127 117 Q160 80 193 117 Q229 146 266 88'],
    ['新柳','M58 158 C127 158 119 73 189 75 C220 76 241 86 263 102'],
    ['半扇','M65 153 A95 95 0 0 1 255 153'],
    ['圆珠','M160 48 A64 64 0 1 1 159.9 48'],
    ['细雨珠','M160 47 C136 85 98 116 110 151 C122 185 198 185 210 151 C222 116 184 85 160 47'],
    ['初展叶','M68 144 Q98 73 252 81 Q218 158 68 144'],
    ['长梭','M61 112 Q160 49 259 112 Q160 175 61 112'],
    ['小如意','M62 152 C124 152 143 129 155 93 C165 59 208 55 229 80 C247 105 222 132 198 114']
  ].map(([name,d])=>Object.freeze({name,d})));
  const practiceBonus=score=>score?.coverage>=.90?1:0;
  const step = 3, margin = 18; // 虚线中心两侧留出触屏的指腹容差。
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  function tracker(points) {
    const covered=new Uint8Array(Math.max(0,points.length-1));
    const segments=points.slice(1).map((p,i)=>({x:(p.x+points[i].x)/2,y:(p.y+points[i].y)/2}));
    let prev, travelled, off, total;
    function reset(){covered.fill(0);prev=null;travelled=off=total=0}
    reset();
    function contact(p){
      const a=prev;prev=p;
      if(!a)return; // 抬手移动不会补上一根跨越空白的虚构针线。
      const dx=p.x-a.x,dy=p.y-a.y,length=Math.hypot(dx,dy);
      if(!length)return;
      const n=Math.ceil(length/step),unit=length/n;
      // 覆盖按实际画过的轨迹计算。漏一针不锁住后续，也不能靠单点或横切补完整段。
      for(let k=0;k<segments.length;k++){
        if(covered[k])continue;
        const b=segments[k],x=b.x-a.x,y=b.y-a.y,along=(x*dx+y*dy)/length;
        if(along>=0&&along<=length&&Math.abs(x*dy-y*dx)/length<=margin){
          covered[k]=1;total++;
        }
      }
      // 偏离按整张针样的最近距离计，与漏绣率是两回事。
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,q={x:a.x+dx*t,y:a.y+dy*t};
        if(!points.some(b=>distance(q,b)<=margin+3))off+=unit;
      }
      travelled+=length;
    }
    function lift(){prev=null}
    function result(){
      const coverage=segments.length?total/segments.length:0,offRatio=travelled?off/travelled:0;
      return {coverage,offRatio,penalty:coverage<.83||offRatio>.28?1:0};
    }
    return {contact,lift,reset,result};
  }
  function open({pattern,canDowngrade=true,practice=false}={}){
    const pool=practice?practicePatterns:patterns;
    pattern=pattern||pool[Math.floor(Math.random()*pool.length)];
    const modal=document.getElementById('embroideryModal'), warning=document.getElementById('embroideryWarning');
    const redraw=warning.querySelector('#embroideryRedraw'), title=modal.querySelector('#embroideryTitle');
    const controller=new AbortController();
    const board=modal.querySelector('svg'), guide=modal.querySelector('#embroideryGuide');
    const ink=modal.querySelector('#embroideryInk'), glint=modal.querySelector('#embroideryGlint');
    const needle=modal.querySelector('#embroideryNeedle'), startDot=modal.querySelector('#embroideryStart');
    const bar=modal.querySelector('progress'), percent=modal.querySelector('#embroideryPercent');
    const done=modal.querySelector('#embroideryDone'), reset=modal.querySelector('#embroideryReset');
    const msg=modal.querySelector('#embroideryHint'), name=modal.querySelector('#embroideryPattern');
    const gameStatus=modal.querySelector('#embroideryStatus'), cancelPractice=modal.querySelector('#embroideryPracticeCancel');
    const kicker=modal.querySelector('#embroideryKicker');
    const from=document.activeElement;
    title.textContent=practice?'女红走针':'绣绷走针';
    kicker.textContent=practice?'才艺修习 · 女红':'手作 · 绣作';
    cancelPractice.hidden=false;
    cancelPractice.textContent=practice?'取消修习':'取消制作';
    modal.classList.toggle('stitch-practice',practice);
    guide.setAttribute('d',pattern.d); name.textContent=pattern.name;
    // 提前绘制初始状态，避免与原工坊收起同一帧时跳过渐进。
    void modal.offsetWidth;modal.classList.add('on');
    const len=guide.getTotalLength(), count=practice?100:Math.ceil(len/step);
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
      msg.textContent=practice
        ?(practiceBonus(score)?'已达到 90%，收针可额外获得 1 点女红。':'从金点沿虚线走针，完成度达到 90% 额外加 1 点女红。')
        :score.coverage>=.95?'针样已走完，可以收针。':'从金点起针。抬手不扣分，漏过的地方可以补绣。';
    }
    function position(e){
      const frame=board.getScreenCTM();
      const b=board.getBoundingClientRect(),{width,height}=board.viewBox.baseVal;
      const p=frame?new DOMPoint(e.clientX,e.clientY).matrixTransform(frame.inverse())
        :{x:(e.clientX-b.left)*width/b.width,y:(e.clientY-b.top)*height/b.height};
      return {x:Math.max(-18,Math.min(width+18,p.x)),y:Math.max(-18,Math.min(height+18,p.y))};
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
      gameStatus.textContent=practice?'正在结算修习……':completedModel?'正在收好绣品……':'已收针，等绣品生成……';
      render();resolve(trace.result());
    }
    listen(reset,'click',restart);
    listen(done,'click',()=>{
      if(finished||confirming||pointer!==null||!moved)return;
      if(!practice&&canDowngrade&&trace.result().penalty){setWarning(true);render();return;}
      finish();
    });
    listen(redraw,'click',()=>{if(confirming){restart();title.focus({preventScroll:true});}});
    listen(warning.querySelector('#embroideryAccept'),'click',()=>{if(confirming)finish();});
    function cancelWork(){
      if(controller.signal.aborted||practice&&finished)return;
      finished=true;setWarning(false);resolve(null);controller.abort();
    }
    listen(warning.querySelector('#embroideryCancel'),'click',cancelWork);
    listen(cancelPractice,'click',cancelWork);
    listen(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelWork();return}
      if(e.key==='Tab'&&!confirming){
        const buttons=[cancelPractice,reset,done].filter(b=>!b.disabled);
        const i=buttons.indexOf(document.activeElement);
        e.preventDefault();buttons[i<0?(e.shiftKey?buttons.length-1:0):(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
      }
    });
    show();
    gameStatus.textContent=practice?'没达标也照常修习，不降档。':'绣品正在生成，可以先走针。';
    title.focus({preventScroll:true});
    return {
      result, signal:controller.signal,
      modelReady(){completedModel=true;if(!finished)gameStatus.textContent='绣品已备好，收针后即可查看。';},
      close(cancelled=false){
        if(cancelled)cancelWork();
        listeners.abort();setWarning(false);
        if(pointer!==null && board.hasPointerCapture(pointer))board.releasePointerCapture(pointer);
        needle.style.visibility='hidden';
        if(practice&&modal.contains(document.activeElement))document.activeElement.blur();
        modal.classList.remove('on');
        if(practice&&from?.isConnected&&from.getClientRects().length)from.focus({preventScroll:true});
      }
    };
  }
  return {patterns,practicePatterns,practiceBonus,tracker,open};
})();
