/* 旋纹香盘：同一幅纹样由三层同心盘裁出；三层相对方向一致即拼合。 */
const IncenseDial=(()=>{
  const patterns={
    practice:[
      ['一枝春竹','M54 233 C112 204 152 148 180 101 Q201 64 225 46 M146 150 Q123 114 83 102 Q99 137 146 150 M174 112 Q214 112 244 86 Q207 86 174 112 M114 187 Q88 169 54 176 Q84 192 114 187'],
      ['弯月照水','M201 42 Q105 60 93 134 Q81 210 168 241 Q114 230 86 200 Q49 153 73 101 Q111 35 201 42 M202 201 Q221 209 241 196 M182 225 Q205 234 228 220'],
      ['长尾纸鸢','M158 34 L222 109 L153 175 L83 108 Z M83 108 L222 109 M158 34 L153 175 C133 196 192 211 149 248 M141 193 L114 193 M166 210 L195 202'],
      ['汀边疏苇','M72 249 Q96 184 119 131 Q153 70 161 36 M119 131 Q87 104 51 114 Q85 124 108 155 M140 95 Q183 58 224 65 Q202 91 140 95 M99 183 Q144 151 188 157 Q157 186 99 183']
    ],
    craft:[
      ['折梅过窗','M54 236 Q93 205 125 178 Q183 143 222 72 M126 176 Q94 133 63 108 M149 158 Q192 162 240 184 M179 128 Q149 88 140 46','M218 74 Q206 58 219 51 Q219 36 231 41 Q245 37 246 50 Q259 53 252 65 Q263 78 248 81 Q236 89 225 76 M140 47 Q158 26 169 47 Q191 47 183 63 Q175 74 160 66 Q142 75 140 47 M63 109 Q43 108 40 88 Q62 81 72 96 Q89 90 94 107 Q85 121 63 109 M240 184 Q260 171 265 190 Q257 208 239 198 Q223 195 240 184'],
      ['云归鹤羽','M38 178 Q84 171 105 150 Q132 119 158 77 Q180 40 219 53 L252 61 L225 72 Q213 68 205 77 Q194 101 181 126 Q211 115 243 120 Q217 148 165 167 Q135 199 98 208 L49 226 Q61 206 72 192 Z','M106 150 Q75 102 40 112 Q51 146 87 156 M181 126 Q163 147 132 161 M124 187 Q175 204 247 177 M171 219 Q195 225 220 215 M48 71 Q66 75 81 61'],
      ['池莲映月','M44 216 Q88 196 139 213 Q199 238 246 211 M111 214 Q122 172 144 134 M144 134 Q92 154 53 105 Q88 101 119 116 Q77 72 93 51 Q130 61 148 100 Q156 55 187 43 Q205 74 174 111 Q218 85 245 106 Q207 150 144 134','M147 134 Q153 100 148 80 M144 134 Q182 130 197 106 M118 177 Q82 146 53 165 Q66 191 118 177 M123 187 Q191 161 217 182 Q184 210 123 187 M60 231 Q94 228 122 234 M185 70 Q204 59 213 40'],
      ['双鲤衔波','M61 135 Q106 76 170 99 Q197 109 215 117 L244 88 Q258 123 227 139 Q195 173 146 167 Q97 166 61 135 Z M75 137 Q110 145 131 121 M173 97 Q154 59 117 49 Q122 87 136 95','M224 206 Q190 231 151 222 Q113 212 97 181 L63 190 Q62 219 85 227 Q119 251 161 249 Q202 246 224 206 Z M107 196 Q138 202 146 221 M188 243 Q210 249 225 239 M45 152 Q56 159 72 158 M202 56 Q236 51 255 67']
    ]
  };
  const mod=(v,n)=>((v%n)+n)%n;
  function solved(turns,steps){
    return turns.length===3&&turns.every(t=>mod(t,steps)===mod(turns[0],steps));
  }
  function scramble(practice,rng=Math.random){
    const steps=practice?6:12,base=Math.floor(rng()*steps);
    if(practice){
      const i=Math.floor(rng()*3),s=rng()<.5?-1:1,turns=[base,base,base];
      turns[i]+=s;turns[(i+1)%3]-=s;return {steps,turns};
    }
    const slots=Array.from({length:steps},(_,i)=>i),turns=[];
    for(let i=0;i<3;i++)turns.push(slots.splice(Math.floor(rng()*slots.length),1)[0]);
    return {steps,turns};
  }
  const angleDelta=(a,b)=>mod(b-a+180,360)-180;
  const radii=[48,94,140], names=['内盘','中环','外环'];
  let exitTimer;
  const make=(tag,attributes={})=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attributes))node.setAttribute(k,String(v));
    return node;
  };
  const circle=r=>`M ${144+r} 144 a ${r} ${r} 0 1 0 ${-2*r} 0 a ${r} ${r} 0 1 0 ${2*r} 0 Z`;
  const circleNode=(r,cls)=>make('circle',{cx:144,cy:144,r,class:cls});
  function open({practice=false}={}){
    const get=id=>document.getElementById('incense'+id);
    const modal=get('Modal'),board=get('Board'),controls=get('Controls'),status=get('Status'),cancel=get('Cancel'),reset=get('Reset');
    const abort=new AbortController(),request=new AbortController(),before=document.activeElement;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pool=practice?patterns.practice:patterns.craft, [name,...paths]=pool[Math.floor(Math.random()*pool.length)];
    const {steps,turns}=scramble(practice),initial=turns.slice(),step=360/steps;
    const defs=make('defs'),surface=make('g'),seams=make('g'),motors=[];
    const dialWash=make('radialGradient',{id:'incense-disc-wash',cx:'.4',cy:'.36',r:'.68'});
    for(const [offset,color] of [[0,'#fcf1d4'],[.72,'#eddbaf'],[1,'#c8985f']]){
      dialWash.append(make('stop',{offset,'stop-color':color}));
    }
    defs.append(dialWash);
    for(let i=2;i>=0;i--){
      const r=radii[i],inner=i?radii[i-1]:0,id='incense-ring-'+i;
      const clip=make('clipPath',{id,clipPathUnits:'userSpaceOnUse'});
      clip.append(make('path',{d:circle(r)+(inner?circle(inner):''),'fill-rule':'evenodd','clip-rule':'evenodd'}));
      defs.append(clip);
      const mask=make('g',{'clip-path':`url(#${id})`}),motor=make('g',{class:'incense-ring-turn','data-incense-ring':i});
      for(let p=0;p<paths.length;p++)motor.append(make('path',{d:paths[p],class:'incense-motif'+(p?' accent':'')}));
      mask.append(circleNode(r,'incense-wash'),motor);
      surface.append(mask);seams.append(circleNode(r,'incense-seam'));motors[i]=motor;
    }
    board.replaceChildren(defs,circleNode(142,'incense-rim'),surface,seams);
    get('Kicker').textContent=practice?'才艺修习 · 香道':'手作 · 合香';
    get('Title').textContent=practice?'香道拼纹':'旋纹香盘';
    get('Pattern').textContent=name;cancel.textContent=practice?'取消修习':'取消制作';
    get('Rules').textContent='转动内盘、中环和外环，让断开的纹样接起来。可以在盘上拖转，也可以点下方箭头一格一格转。';
    status.textContent=practice?'拼合完成后，按原练法结算。':'拼合完成后，再揭晓这炉香的效用。';
    const bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:abort.signal});
    let resolve,timer,drag=null,closed=false,confirmed=false;
    const result=new Promise(done=>{resolve=done});
    function draw(){
      motors.forEach((el,i)=>el.style.transform=`rotate(${(turns[i]*step)+(drag?.ring===i?drag.delta:0)}deg)`);
    }
    function close(cancelled=false){
      if(closed)return;
      closed=true;clearTimeout(timer);abort.abort();
      if(modal.contains(document.activeElement))document.activeElement.blur();
      modal.classList.remove('on');modal.setAttribute('aria-hidden','true');
      if(!reduced){
        modal.classList.add('incense-leaving');exitTimer=setTimeout(()=>modal.classList.remove('incense-leaving'),340);
      }
      if(cancelled){resolve(null);request.abort()}
      if(before?.isConnected&&before.getClientRects().length)before.focus({preventScroll:true});
    }
    function check(){
      if(!solved(turns,steps))return;
      confirmed=true;board.classList.add('aligned');
      controls.querySelectorAll('button').forEach(b=>b.disabled=true);reset.disabled=true;
      status.textContent=practice?'纹样拼合，正在结算修习……':'纹样拼合，正在成香……';
      // 空数组表明已拼好；不把纹样方位当成香料顺序或效用选项。
      timer=setTimeout(()=>{if(!closed)resolve([])},reduced?0:320);
    }
    function advance(i,n){
      if(closed||confirmed||drag)return;
      turns[i]+=n;draw();check();
    }
    const keys=[];
    controls.replaceChildren(...names.map((label,i)=>{
      const row=document.createElement('div'),caption=document.createElement('span');
      row.className='incense-ring-control';caption.textContent=label;
      const arrow=(txt,n)=>{
        const btn=document.createElement('button');btn.type='button';btn.className='btn btn-line incense-step';btn.textContent=txt;
        btn.setAttribute('aria-label',label+(n<0?'逆时针转一格':'顺时针转一格'));
        bind(btn,'click',()=>advance(i,n));keys.push(btn);return btn;
      };
      row.append(caption,arrow('↶',-1),arrow('↷',1));return row;
    }));
    function coords(e){
      const rect=board.getBoundingClientRect();
      return {x:288*(e.clientX-rect.left)/rect.width-144,y:288*(e.clientY-rect.top)/rect.height-144};
    }
    const angle=p=>180/Math.PI*Math.atan2(p.y,p.x);
    bind(board,'pointerdown',e=>{
      if(closed||confirmed||drag||(e.pointerType==='mouse'&&e.button!==0))return;
      const p=coords(e),ring=radii.findIndex(r=>Math.hypot(p.x,p.y)<=r);
      if(ring<0)return;
      e.preventDefault();drag={id:e.pointerId,ring,last:angle(p),delta:0,travel:0};
      motors[ring].classList.add('dragging');
      try{board.setPointerCapture(e.pointerId)}catch{}
    });
    bind(board,'pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const p=coords(e);
      if(Math.hypot(p.x,p.y)<8)return;
      const a=angle(p),d=angleDelta(drag.last,a);drag.delta+=d;drag.travel+=Math.abs(d);drag.last=a;draw();
    });
    const release=(e,cancelled)=>{
      if(drag?.id!==e.pointerId)return;
      const {ring,delta,travel}=drag;drag=null;
      motors[ring].classList.remove('dragging');
      if(cancelled){draw();return}
      turns[ring]+=travel<6?1:Math.round(delta/step);draw();check();
    };
    bind(board,'pointerup',e=>release(e,false));
    for(const type of ['pointercancel','lostpointercapture'])bind(board,type,e=>release(e,true));
    bind(reset,'click',()=>{
      if(confirmed||drag)return;
      turns.splice(0,3,...initial.map((t,i)=>turns[i]+(mod(t-turns[i]+steps/2,steps)-steps/2)));
      draw();
    });
    bind(cancel,'click',()=>close(true));
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return}
      if(e.key==='Tab'){
        const items=[...keys,reset,cancel].filter(b=>!b.disabled),i=items.indexOf(document.activeElement);
        e.preventDefault();items[i<0?(e.shiftKey?items.length-1:0):(i+items.length+(e.shiftKey?-1:1))%items.length].focus();
      }
    });
    reset.disabled=false;board.classList.remove('aligned');
    motors.forEach(el=>el.classList.add('dragging'));draw();
    void board.getBoundingClientRect().width;
    motors.forEach(el=>el.classList.remove('dragging'));
    clearTimeout(exitTimer);modal.classList.remove('incense-leaving');
    modal.setAttribute('aria-hidden','false');modal.classList.add('on');get('Title').focus({preventScroll:true});
    return {result,signal:request.signal,close};
  }
  return {open,solved,scramble,angleDelta};
})();
