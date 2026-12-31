'use strict';
// 不执行来自文本或存档的指令。每次渲染给本容器重新分配回调，旧页按钮不能作用于新页。
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const htmlAttr=v=>esc(v).replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const panes=Object.create(null),clicks=Object.create(null);
const actionScopes=new Map();
let building=null,buttonSerial=0,toastHandle,options=loadSettings();
function toast(text,ms=2700){
  if(!text)return;
  const el=$('#toast');
  el.textContent=text;el.classList.add('on');
  clearTimeout(toastHandle);toastHandle=setTimeout(()=>el.classList.remove('on'),ms);
}
function messageError(error){
  if(!(error instanceof RuleError))console.error(error);
  toast(error instanceof RuleError?error.message:'这一步没有完成，请重新查看当前进度。',3700);
}
function draw(root,build){
  const node=typeof root==='string'?$(root):root,previous=building;
  const scope={buttons:new Map(),epoch:runEpoch,revision:state?.rev};
  building=scope;
  try{
    const html=build();
    node.innerHTML=html;
    actionScopes.set(node,scope);
    if(typeof Fitting!=='undefined')node.querySelectorAll('hqx-avatar').forEach(n=>Fitting.displayAvatar?.(n));
  }finally{building=previous}
}
function bind(fn){
  if(!fn)return '';
  const id=String(++buttonSerial);
  building.buttons.set(id,fn);return ' data-ink="'+id+'"';
}
function action(text,fn,{hint='',cls='',disabled=false,aria='',tag='',pressed=null,raw=false}={}){
  const attr=(disabled?' disabled':'')+(aria?' aria-label="'+htmlAttr(aria)+'"':'')+
    (pressed!=null?' aria-pressed="'+!!pressed+'"':'')+(tag?' data-do="'+htmlAttr(tag)+'"':'');
  const label=raw?text:'<span>'+esc(text)+'</span>';
  return '<button type="button" class="'+htmlAttr(cls||'ink-act')+'"'+bind(fn)+attr+'>'+label+(hint?'<small>'+esc(hint)+'</small>':'')+'</button>';
}
const cmd=(label,key,args=[],hint='',opt={})=>action(label,()=>UI.run(key,args,opt),{tag:key,hint,...opt});
const openPane=(label,key,args=[],hint='',opt={})=>action(label,()=>UI.openSheet(key,...args),{tag:'open-'+key,hint,...opt});
const group=(...buttons)=>'<div class="ink-actions">'+buttons.flat(3).filter(Boolean).join('')+'</div>';
const stack=(...buttons)=>'<div class="ink-list">'+buttons.flat(3).filter(Boolean).join('')+'</div>';
const cap=(text,aside='')=>'<h3 class="sec-cap">'+esc(text)+(aside?'<small>'+esc(aside)+'</small>':'')+'</h3>';
const para=(text,cls='')=>'<p class="ink-copy '+cls+'">'+esc(text)+'</p>';
const empty=text=>para(text,'is-empty');
const tag=(text,cls='')=>'<span class="ink-tag '+cls+'">'+esc(text)+'</span>';
const tabs=(rows,active,fn)=>'<nav class="ink-tabs">'+rows.map(row=>{
  const [key,label]=typeof row==='string'?[row,row]:row;
  return action(label,()=>fn(key),{cls:active===key?'current':'off',pressed:active===key});
}).join('')+'</nav>';
function sections(key,choices,chosen=null,args=[]){
  return tabs(choices,chosen??choices[0],id=>UI.swap(key,...args,id));
}
const rootSplitPages=new Set(['状态','行囊','宫谱','宫务','布局','设置']);
function splitRootPage(body,key){
  if(!rootSplitPages.has(key))return;
  const tabs=body.querySelector(':scope > .ink-tabs');
  if(!tabs)return;
  const split=document.createElement('div'),content=document.createElement('div');
  split.className='sheet-split hqx-split';content.className='sheet-spane';
  tabs.before(split);tabs.classList.add('sheet-snav');
  tabs.querySelectorAll('button.current').forEach(b=>b.classList.add('on'));
  while(tabs.nextSibling)content.append(tabs.nextSibling);
  split.append(tabs,content);
}
function sheetScroller(){return $('#sheetBody > .hqx-split > .sheet-spane')||$('#sheetBody')}
function facts(...entries){
  return '<dl class="ink-facts">'+entries.filter(x=>x&&x[1]!=null&&x[1]!=='').map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
}
function entryRow(name,info,fn,suffix='›',pic='',opt={}){
  const inner=pic+'<span class="ink-main"><b>'+esc(name)+'</b>'+(info?'<small>'+esc(info)+'</small>':'')+'</span>'+(suffix?'<span class="ink-tail">'+esc(suffix)+'</span>':'');
  return fn?action(inner,fn,{raw:true,cls:'ink-row',...opt}):'<div class="ink-row">'+inner+'</div>';
}
function effort(energy,silver=0,points=0){
  return [energy?'精力 '+energy:'',silver?silver+' 两':'',points?'积分 '+points:''].filter(Boolean).join(' · ');
}
function portrait(id,s=state){
  if(id==='me'||id==='player')return assetURL('assets/appearance/portraits/'+(s.dressLayers?.makeup||'original')+'.webp');
  if(Romance.isId(id)){
    const v=Romance.cast[id].portrait;
    return assetURL(AV(v));
  }
  return assetURL(s.npcs[id]?.avatar||s.avatarMap?.[id]||'');
}
function faceMark(id,cls=''){
  if(id==='me'||id==='player')return '<hqx-avatar class="ink-face '+cls+'"></hqx-avatar>';
  const src=portrait(id);
  return src?'<img class="ink-face '+cls+'" decoding="async" alt="" src="'+htmlAttr(src)+'">':'';
}
function placesBack(key){
  return ['kitchen','nursery'].includes(key)?'courtyard':key==='courtyard'||key==='map'?'home':outerPlaces.includes(key)?'city':'map';
}
function moveLabel(key){return Locations[key]?.[0]||key}
function closer(){
  const win=$('#confirm');if(win.open)win.close();UI.confirmed=null;
}
function confirmBox(title,text,yes,go='确认'){
  const win=$('#confirm');
  $('#confirmTitle').textContent=title;$('#confirmMessage').textContent=text;
  $('[data-local="confirm"]').textContent=go;UI.confirmed=yes;
  win.showModal();
}
function feedback(deltas,notes=state?.receipts||[]){
  const info=notes.join('\n');
  if(!state?.scene&&!state?.mini){
    const text=[...notes,deltas.slice(0,7).join('　')].filter(Boolean).join('\n');
    if(text)toast(text,Math.min(5400,1900+text.length*30));
  }else if(info&&state.scene)toast(info);
}
const UI={
  history:[],titles:Object.create(null),busy:false,confirmed:null,readingLog:[],
  get pane(){return this.history.at(-1)},
  label(name){this.caption=name},
  openSheet(key,...args){
    requireGame(owns(panes,key),'这扇门还未打开。');
    if(this.pane)this.pane.y=sheetScroller().scrollTop;
    else this.returnFocus=document.activeElement;
    this.history.push({key,args,y:0});this.panel();
  },
  swap(key,...args){
    if(!this.pane)return this.openSheet(key,...args);
    this.history[this.history.length-1]={key,args,y:0};
    this.panel();
  },
  panel(keep=false){
    const panel=$('#sheet'),body=$('#sheetBody'),page=this.pane;
    if(!page)return;
    const {key,args}=page;
    const scroll=keep?sheetScroller().scrollTop:page.y;
    this.caption=this.titles[key]||key;
    draw(body,()=>panes[key](...args));
    splitRootPage(body,key);
    $('#sheetTitle').textContent=this.caption;
    $('.hqx-back').hidden=this.history.length<2;
    panel.dataset.pane=key;
    panel.classList.add('on');$('#scrim').classList.add('on');
    PanelGuides.sheet(page);
    sheetScroller().scrollTop=scroll||0;
    body.tabIndex=-1;
    if(!keep)body.focus({preventScroll:true});
    body.animate?.(options.reduce||keep?[]:[{opacity:.4,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
  },
  back(){
    this.history.pop();if(this.pane)this.panel();else this.closeSheet();
  },
  closeSheet(){
    this.history=[];
    PanelGuides.off('sheet');
    $('#sheet').classList.remove('on');$('#scrim').classList.remove('on');
    actionScopes.delete($('#sheetBody'));
    this.returnFocus?.focus?.({preventScroll:true});this.returnFocus=null;
    requestAnimationFrame(()=>{if(state&&!state.scene&&!this.pane&&$('#placeview').classList.contains('on')&&$('#placeActs').dataset.was===state.at)PanelGuides.place(state.at)});
  },
  syncGlobalBar(){
    const el=$('#globalbar');
    el.classList.toggle('on',!!state&&!state.butterflyEnd);
    if(!el.offsetHeight||!state)return;
    document.documentElement.style.setProperty('--gbar-h',el.offsetHeight+'px');
  },
  updateHomebar(){
    this.syncGlobalBar();if(!state)return;
    const {time,protagonist:p,energy}=state;
    const write=(id,value,limit=4)=>{
      const cell=$(id),text=String(value);
      cell.textContent=text;
      cell.classList.toggle('compact',text.length>limit);
      cell.classList.toggle('long',text.length>limit+1);
    };
    write('#tbEra',time.era+toCN(time.year)+'年');
    write('#tbXun',MONTHS[time.month]+displayedXun(time));
    $('#tbRank').textContent=rankWithoutGrade(courtLabel(p.rank));
    $('#tbEnergy').textContent=energy;
    write('#tbSilver',p.silver);
    write('#tbPoints',p.points);
    $('#globalbar').classList.toggle('quiet',!!(state.scene||state.mini));
    for(const b of $$('#globalbar button:not(.gb-settings)'))b.disabled=!!(state.scene||state.mini);
    this.syncGlobalBar();
  },
  layoutHotspots(){ // 与 .homebg（center bottom/cover）同一裁剪框换算热区像素坐标
    const box=$('#screen-main');if(!box)return;
    const cw=box.clientWidth,ch=box.clientHeight;if(!cw||!ch)return;
    const s=Math.max(cw/804,ch/1748),dw=804*s,dh=1748*s;
    const ox=(cw-dw)/2,oy=ch-dh; // 锚定底部
    const tb=document.querySelector('#globalbar');
    if(tb&&tb.classList.contains('on')){const h=Math.round(tb.getBoundingClientRect().height);if(h)document.documentElement.style.setProperty('--gbar-h',h+'px')}
    const barHeight=tb?tb.offsetHeight:54;
    const nav=document.querySelector('#screen-main .tabbar');
    const navTop=nav?nav.getBoundingClientRect().top:ch-66; // 页签实际顶边：随底部安全区浮动
    // 先统一读取尺寸。边量边写位置会让浏览器为每个按钮重新排版。
    const positions=Array.from(document.querySelectorAll('#hotspots .hs'),el=>{
      const anchor=typeof RoomPan!=='undefined'?RoomPan.hotspotAnchor(el.id):null;
      const halfW=el.offsetWidth/2;
      const px=anchor?Math.max(anchor.x,halfW+5):Math.min(Math.max(ox+parseFloat(el.dataset.x)*dw,58),cw-58);
      const halfH=(el.offsetHeight||54)/2;
      const minY=barHeight+(anchor?halfH+6:16);
      const floor=anchor||el.classList.contains('hs-up')?navTop-12-halfH:ch-158; // 标签在上的键须整体停在页签上方
      const py=Math.min(Math.max(anchor?.y??(oy+parseFloat(el.dataset.y)*dh),minY),floor);
      return {el,px,py,halfW,halfH,anchor};
    });
    // 按实际签宽留缝。短屏裁掉了部分门楣，顶栏下的几个入口要彼此让开。
    const sign=Object.fromEntries(positions.filter(p=>p.anchor).map(p=>[p.el.id,p]));
    const beside=(left,right)=>{
      if(left&&right&&Math.abs(left.py-right.py)<left.halfH+right.halfH+4)
        right.px=Math.max(right.px,left.px+left.halfW+right.halfW+6);
    };
    // 先在居中的门厅里摆下才艺签。长景窄屏的右缘原来会从字中间裁开。
    const edge=($('#homeRoomCanvas').clientWidth-cw)/2;
    if(sign.hsSkills&&edge>0){
      const {hsSkills:skill,hsCraft:craft,hsMeal:meal}=sign;
      skill.px=Math.min(skill.px,edge+cw-skill.halfW-10);
      if(craft&&craft.px<edge+craft.halfW&&craft.px>edge-craft.halfW&&cw<ch)
        craft.px=edge+craft.halfW+8;
      if(meal&&Math.abs(skill.px-meal.px)<skill.halfW+meal.halfW+5)
        skill.py=Math.min(skill.py,meal.py-meal.halfH-skill.halfH-6);
    }
    beside(sign.hsScroll,sign.hsRest);
    for(const [upper,lower] of [[sign.hsOut,sign.hsCourtyard]]){
      if(upper&&lower)lower.py=Math.max(lower.py,upper.py+upper.halfH+lower.halfH+4);
    }
    for(const {el,px,py} of positions){
      el.style.left=px+'px';
      el.style.top=py+'px';
    }
  },
  sceneBackdrop(){
    if(options.reduce||typeof getComputedStyle!=='function'||typeof matchMedia!=='function'||
      matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
    const view=document.querySelector('#reading:not([hidden]) .read-backdrop')||
      document.querySelector('#placeview.on #placeBg')||
      document.querySelector('#cityview.on .map-bg')||
      document.querySelector('#mapview.on .map-bg')||
      (document.querySelector('#screen-main.active')?(typeof RoomPan==='undefined'?document.querySelector('.homebg'):RoomPan.art()):null);
    if(!view?.getBoundingClientRect)return null;
    const frame=view.closest?.('.home-room-canvas')?.closest('#screen-main')||view.parentElement, rect=view.getBoundingClientRect(), outer=frame?.getBoundingClientRect();
    if(!outer?.width||!rect?.width)return null;
    const style=getComputedStyle(view), frameStyle=getComputedStyle(frame);
    return {view,img:style.backgroundImage,position:style.backgroundPosition,size:style.backgroundSize,
      repeat:style.backgroundRepeat,color:style.backgroundColor,frameColor:frameStyle.backgroundColor,
      bounds:[outer.left,outer.top,outer.width,outer.height],
      crop:[rect.left-outer.left,rect.top-outer.top,rect.width,rect.height]};
  },
  withSceneMotion(kind,action){
    const old=this.sceneBackdrop();
    const result=action(); // Never defer navigation, saving, or time advancement for an animation.
    if(!old)return result;
    const now=this.sceneBackdrop();
    if(kind==='fade'&&now?.view===old.view&&now.img===old.img)return result;
    this.sceneMotionOverlay(old,kind);
    return result;
  },
  sceneMotionOverlay(old,kind){
    this._sceneOverlay?.remove();
    const shell=document.createElement('div'),art=document.createElement('div');
    const setBox=(el,b)=>Object.assign(el.style,{left:b[0]+'px',top:b[1]+'px',width:b[2]+'px',height:b[3]+'px'});
    shell.className='scene-motion '+(kind==='ink'?'scene-motion-ink':'scene-motion-fade');
    shell.setAttribute('aria-hidden','true');setBox(shell,old.bounds);
    shell.style.backgroundColor=old.frameColor;
    art.className='scene-motion-art';setBox(art,old.crop);
    Object.assign(art.style,{backgroundImage:old.img,backgroundPosition:old.position,backgroundSize:old.size,
      backgroundRepeat:old.repeat,backgroundColor:old.color});
    shell.append(art);
    if(kind==='ink'){
      const veil=document.createElement('div');veil.className='scene-motion-veil';shell.append(veil);
    }
    this._sceneOverlay=shell;
    const retire=()=>{shell.remove();if(this._sceneOverlay===shell)this._sceneOverlay=null;};
    // Animation end and fallback both remove only this overlay even if navigation happens again.
    shell.addEventListener('animationend',event=>{if(event.target===shell)retire();});
    document.body.append(shell);setTimeout(retire,kind==='ink'?540:330);
  },


  run(command,args=[],opt={}){
    if(this.busy)return;
    this.busy=true;
    try{
      const revision=state.rev,epoch=runEpoch;
      const before=state,old=state.scene;
      const deltas=Archive.play(command,args,revision,epoch);
      const go=state.at!==before.at||old&&!state.scene||!old&&state.scene||state.butterflyEnd;
      if(state.mini||go||state.scene||opt.close)this.closeSheet();
      if(command==='page'&&old?.lines?.[old.cursor]||command==='leave'||command==='choose'||command==='nightDecision')
        this.logReading(old,command,args);
      const update=()=>{
        this.showGame();
        if(this.pane)this.panel(true);
        // Hand-written dialogue choices show their qualitative result below the reply.
        if(!state.scene||!(command==='choose'||command==='interact'&&args[0]==='talk'))feedback(deltas);
      };
      if(go)this.withSceneMotion(state.at!==before.at?'ink':'fade',update);
      else update();
      if(opt.after)opt.after(deltas);
      return true;
    }catch(e){messageError(e);return false}finally{this.busy=false}
  },
  settleStart(){
    this.readingLog=[];this.seenEndings=new Set();this.closeSheet();closer();RoomPan.resetView();this.showGame();
  },
  showGame(){
    this.updateHomebar();
    $('#screen-start').classList.remove('active');
    $('#screen-creation').classList.remove('active');
    const at=state.at,q=state.scene,end=!!state.butterflyEnd,world=!end&&!q;
    $('#screen-main').classList.toggle('active',world&&at==='home');
    $('#mapview').classList.toggle('on',world&&at==='map');
    $('#cityview').classList.toggle('on',world&&at==='city');
    const place=world&&!['map','city','home'].includes(at);
    $('#placeview').classList.toggle('on',place);
    const nav=document.querySelector('.tabbar'),host=place?$('#placeview'):$('#screen-main');
    if(nav.parentElement!==host)host.append(nav);
    $('#reading').hidden=!q;$('#endScreen').hidden=!end;
    if(!world||['home','map','city'].includes(at))PanelGuides.off('place');
    if(end){this.end();return}
    if(q){this.read(q);return}
    if(at==='home'){
      this.home();
      if(this._previousPlace!=='home')RoomPan.resetView();
    }
    else if(!['map','city'].includes(at))this.place(at);
    this._previousPlace=at;
    if(state.mini)this.startBoard();
    this.layoutHotspots();
  },
  start(){
    this.closeSheet();PanelGuides.off('place');this.readingLog=[];
    if($('#lifeCardImage'))LifeCard.reset();
    if(state)Archive.home();
    this.syncGlobalBar();
    $('#screen-start').classList.add('active');
    $('#screen-creation').classList.remove('active');
    for(const id of ['mapview','cityview','placeview'])$('#'+id).classList.remove('on');
    $('#screen-main').classList.remove('active');
    const nav=document.querySelector('.tabbar');if(nav.parentElement!==$('#screen-main'))$('#screen-main').append(nav);
    $('#reading').hidden=$('#endScreen').hidden=true;
    const a=Archive.slot(0);$('#btnContinue').disabled=!a||a.damaged;
    $('#btnContinue').textContent=a&&!a.damaged?'继续 · '+a.name:'继续本机进度';
    if(Archive.temporary)toast('浏览器未允许保存本机进度。离开前请在设置中导出存档。',5000);
  }
};
Object.assign(clicks,{
  settings:()=>UI.openSheet('设置'),sheet:k=>UI.openSheet(k),close:()=>UI.closeSheet(),back:()=>UI.back(),
  confirm(){const yes=UI.confirmed;closer();yes?.()},decline:closer,
  undress:()=>Fitting.close(),revert:()=>Fitting.reset(),tab:k=>Fitting.tab(k),wear:()=>Fitting.confirm()
});
function localTap(e){
  const el=e.target.closest('[data-ink],[data-local]');
  if(!el||el.disabled||!el.isConnected)return;
  try{
    const key=el.dataset.local;
    if(key){
      requireGame(owns(clicks,key),'这个入口已关闭。');clicks[key](el.dataset.key,el,e);return;
    }
    for(const [root,scope] of actionScopes){
      const fn=scope.buttons.get(el.dataset.ink);
      if(!fn||!root.contains(el))continue;
      if(scope.epoch!==runEpoch||scope.revision!==state?.rev)return;
      fn(el,e);return;
    }
  }catch(err){messageError(err)}
}
function styleOptions(){
  document.documentElement.classList.toggle('reduce-motion',options.reduce);
  document.documentElement.classList.toggle('large-script',options.large);
}
function initUI(){
  styleOptions();
  // 进入下一页或按下新动作时，上一笔收支不再遮住对白和按钮。
  document.addEventListener('click',()=>$('#toast').classList.remove('on'),true);
  document.addEventListener('click',localTap);
  let pressed;
  const clear=()=>{pressed?.classList.remove('is-pressed');pressed=null};
  document.addEventListener('pointerdown',e=>{clear();pressed=e.target.closest('button');pressed?.classList.add('is-pressed')},{passive:true});
  for(const name of ['pointerup','pointercancel','dragstart'])document.addEventListener(name,clear,{passive:true});
  window.addEventListener('blur',clear);
  window.addEventListener('resize',()=>{UI.syncGlobalBar();UI.layoutHotspots()});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||$('dialog[open]')||state?.mini)return;
    if(e.key==='Escape'&&UI.pane){e.preventDefault();UI.back()}
    if(e.key==='Tab'&&UI.pane){
      const list=$$('#sheet button:not(:disabled),#sheet input,#sheet select').filter(x=>x.getClientRects().length);
      const first=list[0],last=list.at(-1);
      if(!$('#sheet').contains(document.activeElement)||(!e.shiftKey&&document.activeElement===last)||(e.shiftKey&&document.activeElement===first)){
        e.preventDefault();(e.shiftKey?last:first)?.focus();
      }
    }
  });
  $('#confirm').addEventListener('cancel',closer);
  $('#fitting').addEventListener('cancel',e=>{e.preventDefault();Fitting.close()});
  $('#fitting .restmodal').addEventListener('click',e=>{if(e.target===e.currentTarget)Fitting.close()});
  if(options.music)document.addEventListener('click',()=>{if(options.music&&!BGM.playing)BGM.setTrack(options.track,true)},{once:true,capture:true});
  UI.start();
}
