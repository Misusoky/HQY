/* 页面显示、面板与主角档案 */

/* showModal 和脚本聚焦也可能命中 :focus-visible，只在键盘移动焦点时显示弹窗焦点框。 */
(()=>{
  let navigating=false;
  const mark=on=>document.documentElement.classList.toggle('popup-keyboard',on);
  document.addEventListener('keydown',e=>{
    navigating=/^(Tab|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End)$/.test(e.key);
    if(navigating)mark(true);
  },true);
  document.addEventListener('keyup',()=>{navigating=false},true);
  document.addEventListener('focus',()=>{if(!navigating)mark(false)},true);
  document.addEventListener('pointerdown',()=>{navigating=false;mark(false)},true);
})();

/* 自绘确认弹窗：Muse 试玩等沙盒会拦截原生 confirm 并直接当取消，
   开新档这类关键确认点了没反应。关键处用 UI.askConfirm(文案, 确认后)；
   其余点击触发的 confirm() 由下面统一接管：先弹自绘窗，点确认后
   带着放行标记重放刚才那次点击，原流程照常走。非点击触发的
   （如结算中途）仍走原生，避免误放行。 */
const AskConfirm=(()=>{
  let dialog=null,pending=null,bypass=false,lastClick=null;
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('button,[onclick],a,[role="button"]')||e.target;
    lastClick={el,time:Date.now()};
  },true);
  function build(){
    dialog=document.createElement('div');
    dialog.className='restmodal';dialog.id='askConfirmModal';
    dialog.setAttribute('aria-hidden','true');
    dialog.innerHTML='<section class="rm-card" role="dialog" aria-modal="true" aria-labelledby="askConfirmText">'+
      '<div class="rm-body" id="askConfirmText" style="font-size:15px;color:var(--ink)"></div>'+
      '<div class="rm-ops"><button type="button" class="btn" id="askConfirmNo">取消</button>'+
      '<button type="button" class="btn btn-primary" id="askConfirmYes">确认</button></div></section>';
    document.body.appendChild(dialog);
    dialog.querySelector('#askConfirmNo').addEventListener('click',()=>close(false));
    dialog.querySelector('#askConfirmYes').addEventListener('click',()=>close(true));
    dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(false)}});
  }
  function close(yes){
    if(!dialog||!dialog.classList.contains('on'))return;
    dialog.classList.remove('on');dialog.setAttribute('aria-hidden','true');
    const cb=pending;pending=null;
    if(yes&&cb)cb();
  }
  function ask(text,onYes){
    if(!dialog)build();
    pending=onYes||null;
    dialog.querySelector('#askConfirmText').textContent=text;
    dialog.getBoundingClientRect();
    dialog.classList.add('on');dialog.setAttribute('aria-hidden','false');
    dialog.querySelector('#askConfirmYes').focus({preventScroll:true});
  }
  const nativeConfirm=typeof window.confirm==='function'?window.confirm.bind(window):()=>false;
  window.confirm=text=>{
    if(bypass)return true;
    const click=lastClick;
    if(!click||Date.now()-click.time>1500||!click.el?.isConnected)return nativeConfirm(text);
    ask(String(text),()=>{
      bypass=true;
      try{click.el.click()}finally{bypass=false}
    });
    return false;
  };
  return {ask};
})();

/* ============================================================ UI */
const UI={
  npcDetailOpen:new Map(),
  show(id){document.querySelectorAll('.screen').forEach(e=>e.classList.remove('active'));$(id).classList.add('active');window.scrollTo(0,0);this.syncGlobalBar()},
  syncGlobalBar(){ // 对局内共用顶栏，并同步高度
    const bar=$('#globalbar');
    const main=$('#screen-main');
    const on=!!(state&&main&&main.classList.contains('active')&&phase!=='PROFILE');
    if(bar){
      bar.classList.toggle('on',on);
      if(on){const h=Math.round(bar.getBoundingClientRect().height);if(h)document.documentElement.style.setProperty('--gbar-h',h+'px')}
    }
  },
  updateStatusbar(){this.updateHomebar()}, // 状态统一由常驻顶栏呈现
  festivalUnread(fest=state?.time&&festivalOf(state.time)){
    return !!fest&&state.lastFestSerial!==xunSerial(state.time)&&!palaceNoticeReceipts(state).includes(festivalNoticeKey(state));
  },
  syncFestivalBadge(){
    const choices=typeof xunChoices==='function'&&xunChoices().length>0;
    const unread=this.festivalUnread(),response=typeof pendingResponse==='function'&&!!pendingResponse(state),intel=!!(state&&chamberIntelCurrent()?.kind==='npc'&&chamberIntelCurrent()?.status==='pending'&&chamberIntelCanAct());
    const scroll=typeof LifeEndingUI!=='undefined'&&LifeEndingUI.unread(state);
    const sign=$('#hsScroll');
    if(sign){
      sign.toggleAttribute('data-scroll-unread',scroll);
      sign.setAttribute('aria-label',scroll?'绘卷，已有可达成的结局':'绘卷');
    }
    for(const button of document.querySelectorAll?.('.tabbar .tab[data-tab="宫务"]')||[]){
      button.toggleAttribute('data-festival-unread',unread);
      button.toggleAttribute('data-response-pending',response);
      button.toggleAttribute('data-choice-pending',choices);
      button.toggleAttribute('data-chamber-intel',intel);
      button.setAttribute('aria-description',choices?'行事里有事待答复':'');
      button.setAttribute('aria-label','宫务'+(response?'，有待应对的布局':'')+(intel?'，有御前消息':'')+(unread?'，有未查看的宴席':''));
    }
  },
  updateHomebar(){ // 常驻顶栏：时间、位份、精力、银两、积分
    this.syncGlobalBar();
    this.syncFestivalBadge();
    if(typeof ButterflyChronicle!=='undefined')ButterflyChronicle.refreshBadge(state);
    if(!state||!state.protagonist)return;
    const p=state.protagonist;
    const t=state.time||{};
    const home=$('#homeName');
    if(home)home.textContent=Game.homeLocation()||'住处';
    // 封号、位份和金额独立排版，不让长名字挤掉相邻的栏位。
    const write=(id,value,limit=4)=>{
      const cell=$(id);
      const text=String(value??'—');
      cell.textContent=text;
      cell.classList.toggle('compact',text.length>limit);
      cell.classList.toggle('long',text.length>limit+1);
    };
    write('#tbEra',(t.era||'')+(t.year?toCN(t.year)+'年':''));
    write('#tbXun',fmtTime().replace(/^.*?年·?/,''));
    const {epithet,title:rankTitle,rank}=protagonistRankParts(state);
    const epCell=$('#tbEpithetStat');
    if(epCell){
      epCell.hidden=!epithet;
      epCell.parentElement.classList.toggle('with-epithet',!!epithet);
      write('#tbEpithet',epithet||'—',2);
    }
    write('#tbRank',courtInExile()?'冷宫':courtLabel(rankTitle||rank)||'—',2);
    write('#tbSilver',roundSilver(p.silver));
    write('#tbPoints',p.points);
    const e=Math.round(state.energy??ENERGY_MAX);
    const en=$('#tbEnergy');
    if(en){
      en.innerHTML=e+'<small>/'+ENERGY_MAX+'</small>';
      en.style.color=e>50?'#fffbf4':(e>20?'#f4d9a7':'#ffbfac');
    }
    const ab=$('#hsAllowance');if(ab)ab.style.display=(typeof allowanceDue==='function'&&allowanceDue())?'flex':'none';
  },
  sheetRoomDisplay(kind){
    const guard=this.stockButtons();
    const list=(state.inventory||[]).map((it,i)=>({it,i})).filter(({it})=>displayKind(it)&&Keepsakes.canMove(state,it));
    if(!Object.hasOwn(DISPLAY_SKILLS,kind))return '<button type="button" class="backbtn" onclick="UI.sheetBack()">◀ 返回装潢</button>'+Object.keys(DISPLAY_SKILLS).map(k=>{
      const current=list.find(({it})=>it.displayed&&displayKind(it)===k)?.it;
      return `<button class="itemrow" onclick="UI.renderSheet('陈设住处','${k}')"><span>${k}</span><span class="cnt">${esc(current?.name||'未陈设')}</span><span class="go">›</span></button>`;
    }).join('')+'<div class="sheet-note">来客品评陈设时，接话可额外获得好感，每旬最多一次。</div>';
    const rows=list.filter(({it})=>displayKind(it)===kind).map(({it,i})=>
      `<button class="itemrow" onclick="${guard(i)}Game.toggleDisplay(${i})" ${phase==='FOCUS_SELECT'?'':'disabled'}><span>${esc(it.name)}</span><span class="cnt">${esc(it.quality||'')}${it.displayed?' · 收起':' · 陈设'}</span></button>`).join('');
    return `<button class="backbtn" onclick="UI.renderSheet('陈设住处')">◀ 返回陈设</button>
      <div class="sec"><div class="sec-cap">${kind}</div>${rows||'<div class="sheet-note">尚无可陈设的作品。</div>'}</div>`;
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
    if(typeof getComputedStyle!=='function'||typeof matchMedia!=='function'||
      matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
    const view=document.querySelector('#chatview.on .chat-bg')||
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

  goHome(){ // 住处即全部主界面：无第二层视图可退
    const ae=document.activeElement;
    if(ae&&/^(INPUT|TEXTAREA)$/.test(ae.tagName))ae.blur(); // 收起手机键盘，避免键盘把视口顶偏后只看到空白
    window.scrollTo(0,0);
    this.updateHomebar();this.layoutHotspots();applyDecor();
    if(typeof RoomPan!=='undefined'&&state){RoomPan.sync(state.decor?.current);RoomPan.resetView()}
  },
  pushCard(html){
    const stream=$('#stream');
    if(cardCount>=CARD_CAP){ // 更早的折叠为「回顾」
      let arch=stream.querySelector('details.archive');
      if(!arch){arch=document.createElement('details');arch.className='archive';arch.innerHTML='<summary>回顾更早的旬</summary>';stream.prepend(arch)}
      const first=stream.querySelector(':scope>.turncard');if(first)arch.appendChild(first);
    }
    const div=document.createElement('div');div.innerHTML=this.markHtml(html);const card=div.firstElementChild;
    stream.appendChild(card);cardCount++;
    setTimeout(()=>card.scrollIntoView({behavior:'smooth',block:'start'}),60);
    return card;
  },
  seal(){return `<div class="seal"><span>${esc(MONTHS[state.time.month]||'')}</span><span>${esc(displayedXun(state.time))}</span></div>`},
  /* 强调字色：把已知专名（人物称谓/姓名、道具名）包进 <em>，正文、对话、面板共用 */
  nameTerms(){
    if(!state)return [];
    const set=new Set();
    const add=v=>{
      const s=String(v==null?'':v).trim();
      if(s.length>=2&&s.length<=12&&!/[，。、；：！？\s]/.test(s))set.add(s);
    };
    const npcs=state.npcs||{};
    for(const k in npcs){const n=npcs[k]||{};add(k);add(n.name);add(n.realName);if(isConsortNpc(k,n))add(npcLifeName(k))}
    const emp=state.world&&state.world.emperor;if(emp)add(emp.name);
    if(state.protagonist)add(state.protagonist.name);
    for(const it of (state.inventory||[]))add(it&&it.name);
    for(const h of (state.heirs||[]))add(h&&h.name);
    // 同样多的物品也可能换过名字。每块文案只核对一次，专名没变就复用整条匹配规则。
    const names=Array.from(set),sig=JSON.stringify(names);
    if(this._termState===state&&this._termSig===sig)return this._terms;
    this._termState=state;this._termSig=sig;this._terms=names.sort((a,b)=>b.length-a.length);
    this._termPattern=names.length?new RegExp(names.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g'):null;
    return this._terms;
  },
  markNode(text,re=this.nameTerms().length?this._termPattern:null){ // 纯文本 → 文字节点＋<em> 组成的小片段（气泡用）
    const fr=document.createDocumentFragment();
    const s=String(text==null?'':text);
    if(!re||!s){if(s)fr.appendChild(document.createTextNode(s));return fr}
    re.lastIndex=0;
    let last=0,m;
    while((m=re.exec(s))!==null){
      if(!m[0]){re.lastIndex++;continue}
      if(m.index>last)fr.appendChild(document.createTextNode(s.slice(last,m.index)));
      const em=document.createElement('em');em.textContent=m[0];fr.appendChild(em);
      last=re.lastIndex;
    }
    if(last<s.length)fr.appendChild(document.createTextNode(s.slice(last)));
    return fr;
  },
  markNames(root){ // 直接在现有节点上标记，保留表单、折叠状态和事件，只改包含专名的文本。
    if(!root.firstChild||!this.nameTerms().length)return;
    const re=this._termPattern;
    const skip=/^(EM|TEXTAREA|INPUT|SELECT|OPTION|SCRIPT|STYLE)$/;
    const walk=node=>{
      for(let ch=node.firstChild,next;ch;ch=next){
        next=ch.nextSibling;
        if(ch.nodeType===3){
          re.lastIndex=0;
          if(re.test(ch.nodeValue))node.replaceChild(this.markNode(ch.nodeValue,re),ch);
        }else if(ch.nodeType===1&&!skip.test(ch.tagName)&&!ch.classList.contains('em')){
          walk(ch);
        }
      }
    };
    walk(root);
  },
  markHtml(html){ // 已转义的 HTML → 文本节点里的专名包 <em>，标签与属性不动
    const s=String(html==null?'':html);
    if(!s||!state)return s;
    const tpl=document.createElement('template');
    tpl.innerHTML=s;
    this.markNames(tpl.content);
    return tpl.innerHTML;
  },
  deltaHtml(changes){
    if(!changes||!changes.length)return'';
    return '<div class="deltas">'+changes.map(c=>{
      const s=String(c),amount=s.match(/^(.*?)\s+([+＋\-－−–]\s*\d+(?:\.\d+)?(?:\s*[^\s\d]+)?)$/);
      if(!amount)return `<div class="delta"><span>${esc(s)}</span></div>`;
      const down=/^[\-－−–]/.test(amount[2]);
      return `<div class="delta${down?' down':''}"><span>${esc(amount[1])}</span><span class="dv">${esc(amount[2])}</span></div>`;
    }).join('')+'</div>';
  },
  renderTurnCard(payload,meta){
    const news=filterText(payload.haremNews||'');
    const todo=(payload.todo&&payload.todo.length)?`<div class="todo"><b>待续</b>　${esc(payload.todo.join('；'))}</div>`:'';
    const title=meta.choice?`<div class="card-title">应对</div>`:'';
    this.pushCard(`<article class="turncard">
      <div class="card-head"><div>
        <div class="card-focus">${meta.choice?'当场应对 ·':'本旬安排 · '}<b>${esc(meta.focus)}</b></div>${title}</div>
        ${this.seal()}</div>
      <div class="card-body">${esc(filterText(payload.narrative))}</div>
      ${news?`<div class="news"><b>后宫动态</b>${esc(news)}</div>`:''}
      ${this.deltaHtml(payload.changes)}${todo}</article>`);
  },
  showBusy(title,body,elapsed=true,brief=false){ // 例行近况用窄状态条，其他剧情仍用铺排窗
    const t=$('#busyTitle'),b=$('#busyBody'),e=$('#busyElapsed'),p=$('#busyPoemText');
    if(t)t.innerHTML=title+'<span class="busy-dots"><i>·</i><i>·</i><i>·</i></span>';
    if(b)b.innerHTML=body;
    if(e)e.style.display=elapsed?'':'none';
    if(p)p.innerHTML=brief?'':busyPoemHtml();
    const overlay=$('#busyModal');
    if(brief)overlay.classList.add('busy-brief');
    else overlay.classList.remove('busy-brief');
    overlay.classList.add('on');
    const locked=this._busyTopButtons??=new Set();
    for(const button of $('#globalbar')?.querySelectorAll?.('button:not(.gb-settings)')||[]){
      if(!button.inert){button.inert=true;locked.add(button)}
    }
    // 启动计时器
    clearInterval(this._busyTimer);this._busyTimer=null;
    if(elapsed&&!brief){
      const started=Date.now();
      const tick=()=>{if(e&&!document.hidden)e.textContent=`已等候 ${Math.round((Date.now()-started)/1000)} 秒`};
      tick();
      this._busyTimer=setInterval(tick,1000);
    }
  },
  nextBusyPoem(){
    const overlay=$('#busyModal'),p=$('#busyPoemText');
    if(!p||!overlay?.classList.contains('on')||overlay.classList.contains('busy-brief'))return;
    p.innerHTML=busyPoemHtml();
  },
  hideBusy(){
    $('#busyModal').classList.remove('on');
    $('#busyModal').classList.remove('busy-brief');
    for(const button of this._busyTopButtons||[])button.inert=false;
    this._busyTopButtons?.clear();
    if(this._busyTimer){clearInterval(this._busyTimer);this._busyTimer=null}
  },
  _errBackFn:null,
  errCard(msg,raw,opts){ // 错误弹窗（原地呈现，可重试/去设置；contentBlocked 时可隐藏重试并改写出口）
    const modal=$('#errModal');
    $('#errTitle').textContent=opts?.title||'出了岔子';
    $('#errBody').innerHTML=`<div style="color:var(--cinnabar);font-size:14px;margin-bottom:6px">${esc(msg)}</div>${raw?`<div style="font-size:12px;color:var(--ink-soft);white-space:pre-wrap;word-break:break-all;background:var(--paper);border:1px solid var(--line-strong);border-radius:2px;padding:8px;max-height:120px;overflow:auto">${esc(String(raw).slice(0,1200))}</div>`:''}`;
    this._errBackFn=typeof opts?.onBack==='function'?opts.onBack:null;
    const backBtn=modal?.querySelector?.('#errBackBtn')||modal?.querySelector?.('.rm-ops .btn-line');
    if(backBtn)backBtn.textContent=opts?.backLabel||'回住处';
    const settingsBtn=modal?.querySelector?.('#errSettingsBtn');
    if(settingsBtn)settingsBtn.hidden=!!opts?.hideSettings;
    const retryBtn=modal?.querySelector?.('#errRetryBtn'),hideRetry=!!(opts?.hideRetry||opts?.noRetry);
    const retryEl=retryBtn||modal?.querySelector?.('.rm-ops .btn-primary');
    if(retryEl){retryEl.hidden=hideRetry;retryEl.disabled=hideRetry;retryEl.style.display=''}
    modal.classList.add('on');
  },
  /* 旬首安排 */
  courtDraftOptions(){
    if(!state||state.butterflyEnd||courtDetained()||disguiseActive(state))return [];
    return courtActionOptions(state,'',true,true);
  },
  courtDraftLabel(value,options=this.courtDraftOptions()){
    const text=value.trim();
    if(!text||state.butterflyEnd||courtDetained()||disguiseActive(state))return '';
    const notes=[];
    // 名册只定位人物，题名只定位已读案卷。不要替玩家判定这句话是追问、否决还是命令。
    const named=npcJournalEnabled()?customActionPeople(text).filter(id=>dialogueCounselReady(state,id)):[];
    if(named.length)notes.push('可劝和、相助或示警 · '+named.map(id=>npcLifeName(id)).join('、')+'，听其本人回应');
    const lead=openCourtLead();
    const cases=new Set(options.filter(o=>o.subject&&text.includes(o.subject)).map(o=>o.caseId));
    if(!cases.size&&lead&&!named.length)cases.add(lead.c.id);
    for(const id of cases){
      const rows=options.filter(o=>o.caseId===id);
      const labels=[...new Set(rows.filter(o=>!o.sealed).map(o=>courtActionTitle(o.action)))];
      if(labels.length)notes.push(rows[0].subject+'可办 · '+labels.join('、'));
    }
    return notes.join('。');
  },
  focusCostLabel(value,options=this.courtDraftOptions()){
    const text=value.trim(),hint=this.courtDraftLabel(text,options);
    // 完整输入物件名时，在实时读屏区读一次该物风险。固定提示仍保留所有其他封条。
    const risks=this.focusRisks(text,options,true);
    return [customEffortPreview(state.energy),hint,risks].filter(Boolean).join(' · ');
  },
  focusRisks(value,options,live){
    const subjects=new Set(options.filter(o=>o.sealed&&o.subject&&value.trim().endsWith(o.subject)===live).map(o=>o.subject));
    return [...subjects].map(courtSealWarning).join('。');
  },
  editFocus(text){
    this._focusDraft={owner:state,turn:state.turn,text};
    const options=this.courtDraftOptions();
    $('#focusCost').textContent=this.focusCostLabel(text,options);
    $('#focusRisks').textContent=this.focusRisks(text,options,false);
  },
  sheetFocus(){
    const draft=this._focusDraft;
    const value=draft?.owner===state&&draft.turn===state.turn?draft.text:'';
    const options=this.courtDraftOptions();
    const lead=openCourtLead(),hint=lead?.example?'例如　'+lead.example:'查一查份例的账 / 写封家书 / 差人去内务府领料 / 去给柳妃递句话…';
    return this.responseHtml()+(chamberIntelCanAct()?'':this.chamberIntelHtml())+this.courtStakeCard()+`<section class="sec"><h2 class="sec-cap focus-section-title">要紧事</h2>${this.questLedgerHtml()}</section>
      <section class="sec"><h2 class="sec-cap focus-section-title">自己安排一件</h2>
        <textarea class="craftinsp" id="focusText" aria-describedby="focusCost focusRisks" maxlength="120" oninput="UI.editFocus(this.value)" placeholder="${escAttr(hint)}" ${lead?.sealed?'data-court-sealed="1"':lead?.example?(lead.review?'data-court-review="1"':lead.label==='可留底'&&courtNeedsDrawing(lead.c)?'data-court-sketch="1"':'data-court-action="1"'):''}>${esc(value)}</textarea>
        <div id="focusCost" class="sheet-note" aria-live="polite"${npcJournalEnabled()&&!disguiseActive(state)&&!courtDetained()?' data-counsel':''}>${esc(this.focusCostLabel(value,options))}</div>
        <div id="focusRisks" class="sheet-note">${esc(this.focusRisks(value,options,false))}</div>
        <div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.customFocus()">安排下去</button></div>
      </section>${this.questCaseArchiveHtml()}`;
  },
  sheetFestPerf(){ // 节宴献艺：选一门已入门的才艺；歌舞若已成曲目，可直接择曲
    const {fest,cost,reason}=festivalStage(state,phase==='EVENT_CHOICE'?sceneCtx:null);
    if(!fest)return '<div class="sec"><div class="sheet-note">'+reason+'</div></div>';
    const done=!!reason;
    const sk=(state.protagonist&&state.protagonist.skills)||{};
    const rows=ART_SKILLS.filter(k=>skillKeyIn(sk,k)&&!skillRestriction(state,k)).map(k=>{
      const key=skillKeyIn(sk,k),v=Number(sk[key])||0;
      const choices=festivalPieces(k);
      if(choices.length){
        return choices.map(pc=>{
          const mt=Math.max(0,Math.min(100,Number(pc.mastery)||0));
          return `<button class="npcrow" ${done?'disabled style="opacity:.45"':''} data-id="${escAttr(pc.id)}" onclick="Game.festPerform('${k}',this.dataset.id)"><span class="nr-name">${esc(pc.name)}</span><span class="nr-depth">${esc(pc.quality||'寻常')} · 熟练 ${mt} · 成算更稳</span></button>`;
        }).join('')+`<button class="npcrow" ${done?'disabled style="opacity:.45"':''} onclick="Game.festPerform('${k}')"><span class="nr-name">${k==='琴'?'即席抚一曲':`即席${k==='歌'?'唱':'舞'}一段`}</span><span class="nr-depth">${SKILL_LEVEL(v)} ${v} · 未成曲目，全看临场</span></button>`;
      }
      const note=v>=70?'出众，压得住场':v>=50?'娴熟，不怯场':v>=30?'入门，看临场':'生疏，容易怯场';
      return `<button class="npcrow" ${done?'disabled style="opacity:.45"':''} onclick="Game.festPerform('${k}')"><span class="nr-name">${k}</span><span class="nr-depth">${SKILL_LEVEL(v)} ${v} · ${note}</span></button>`;
    }).join('');
    return `<div class="sec"><div class="sec-cap">${esc(fest.name)} · 席间献艺</div>
      <div class="sheet-note">耗精力 ${cost} · 一宴一回。${reason?'<br>'+esc(reason):''}</div>
      ${rows||'<div class="sheet-note">眼下没有可献的才艺。</div>'}
      <div class="setbtns"><button class="btn btn-line" onclick="${phase==='EVENT_CHOICE'?'UI.closeSheet()':'UI.openSheet(\'宫务\')'}">${phase==='EVENT_CHOICE'?'返回':'返回宫务'}</button></div></div>`;
  },
  inviteHtml(){
    const kind=Object.hasOwn(SocialVisits.kinds,Game._socialKind)?Game._socialKind:'home';
    const used=state.inviteTurn===state.turn,low=(state.energy??0)<INVITE_ENERGY;
    const options=Object.entries(SocialVisits.kinds).map(([k,v])=>`<button class="btn btn-line" aria-pressed="${kind===k}" onclick="Game.chooseSocialKind('${k}')">${v.label}</button>`).join('');
    const rows=inviteCandidates().map(c=>{
      const pct=Math.round(SocialVisits.chance(c.id,kind)*100);
      const off=used||low||pct===0;
      return `<button class="npcrow"${off?' disabled style="opacity:.45"':''} data-id="${escAttr(c.id)}" onclick="Game.inviteNpc(this.dataset.id,'${kind}')"><span class="nr-name">${esc(dispName(c.id))}</span><span class="nr-depth">成算 ${pct}% · 精力 ${INVITE_ENERGY}</span></button>`;
    }).join('');
    return `<div class="sec" data-guide-page="交游邀约"><div class="sec-cap">递帖相邀</div><div class="setbtns social-kinds">${options}</div>
      <div class="sheet-note" style="margin:0 0 6px">耗 ${INVITE_ENERGY} 精力 · 一旬一回。${used?'<br>本旬已递过。':(low?'<br>精力不足。':'')}</div>
      ${rows||'<div class="sheet-note">眼下没有可递帖的人。</div>'}</div>`+(typeof RomanceTalk!=='undefined'?RomanceTalk.invitations():'');
  },
  gongServantHtml(){ // 宫谱 · 本宫住处名册
    const rows=servantRows().filter(({id,n})=>!npcStoryExit(state,id,n)).sort((a,b)=>
      Number(servantEffectiveLoyalty(b.id)<SERVANT_BOND.disaffected)-Number(servantEffectiveLoyalty(a.id)<SERVANT_BOND.disaffected)
      ||SERVANT_JOB_ORDER.indexOf(a.sv.job)-SERVANT_JOB_ORDER.indexOf(b.sv.job)
      ||String(a.n.name||a.id).localeCompare(String(b.n.name||b.id),'zh'));
    if(!rows.length)return '<div class="sheet-note">暂无配属宫人。</div>';
    const quota=servantQuota(state.protagonist&&state.protagonist.rank);
    const bonus=stewardLoyaltyBonus(),warn=rows.filter(r=>servantEffectiveLoyalty(r.id,state,bonus)<SERVANT_BOND.disaffected).length,personal=servantJobCount('贴身');
    const row=r=>{
      const v=servantAffinity(r.id),loyal=servantEffectiveLoyalty(r.id,state,bonus),pill=loyal>=35?'p-good':(loyal>=SERVANT_BOND.disaffected?'p-mid':'p-bad');
      const role=SERVANT_ROLE_LABEL[r.sv.role]||'宫人';
      return `<button class="npcrow" data-id="${escAttr(r.id)}" onclick="UI.goSheet('宫人详情',this.dataset.id)">
        ${avatarHtml(r.id,'nr-av')}
        <span class="nr-main"><span class="nr-name">${esc(r.n.name||r.id)}</span><span class="nr-role">${esc(role)} · ${esc(servantJobLabel(r.sv))}</span></span>
        <span class="nr-rel"><span class="relpill ${pill}">${esc(servantTier(loyal))}</span><span class="rel-v num">${v}</span></span>
      </button>`;
    };
    return `<div class="sec"><div class="sec-cap">宫人 · ${rows.length}／${quota}${warn?` · 离心 ${warn}`:''}</div>
      ${rows.length<quota?`<div class="setbtns" style="margin:0 0 8px"><button class="btn btn-line" onclick="Game.servantHire()">请内务府添人</button></div>`:''}
      <div class="sheet-note">贴身侍女 ${personal}／2 · 名册数值为好感；实际忠诚低于 ${SERVANT_BOND.disaffected} 才会离心。${bonus?' 掌事在职：本宫忠诚 +'+bonus+'。':''}</div>
      ${rows.map(row).join('')}</div>`;
  },
  dutyChoiceLabel(action,selected){
    return selected&&action!=='已满'?'确认'+action:action;
  },
  chooseDutyPerson(btn){
    if($('#sheetTitle').textContent!=='差事安排'||!btn?.dataset)return;
    const {id,job,dutyAction}=btn.dataset;
    if(!Object.hasOwn(SERVANT_JOBS,job)||job==='闲差'||!state.servantIds?.includes(id))return;
    const sel=this._dutySelection;
    if(sel?.id===id&&sel.job===job){
      if(dutyAction==='已满'){toast('这个差事的名额已满');return}
      if(phase!=='FOCUS_SELECT'){toast('请先结束当前旬务');return}
      this._dutySelection=null;
      Game.servantAssignJob(id,job,true);
      return;
    }
    this._dutySelection={id,job};
    const body=$('#sheetBody');
    for(const row of body.querySelectorAll('.duty-person')){
      const chosen=row===btn;
      const card=row.closest('.duty-card');
      card.classList.toggle('picked',chosen);
      card.querySelector('.duty-person-view').hidden=!chosen;
      row.setAttribute('aria-pressed',String(chosen));
      row.querySelector('.duty-person-action').textContent=this.dutyChoiceLabel(row.dataset.dutyAction,chosen);
    }
  },
  openDutyPerson(btn){
    const sel=this._dutySelection,person=btn?.closest('.duty-card')?.querySelector('.duty-person');
    if(!sel||!person||btn.hidden||sel.id!==person.dataset.id||sel.job!==person.dataset.job||$('#sheetTitle').textContent!=='差事安排')return;
    this._dutyReturnJob=sel.job;
    this.goSheet('宫人详情',sel.id);
  },
  dutyEffect(job,assigned){
    if(job==='掌事')return '本宫忠诚 +'+stewardLoyaltyBonus()+'，好感不变';
    if(job==='针线')return needleworkDutyDiscount('绣')?'绣品精力 −3':'绣品暂无减耗';
    if(job==='守门')return assigned.length?'来客先通报':'来客直接进场';
    if(job==='膳食'){
      const cooks=kitchenMaidCooks();
      if(!cooks.length)return '暂无宫女可代做';
      return (cooks.some(c=>c.specialist)?'有擅长膳食的宫女 · ':'')+(kitchenDelegatedThisTurn()?'本旬已代做':'本旬可代做一次');
    }
    if(job==='贴身'){
      const dress=assigned.length&&typeof Fitting!=='undefined'&&Fitting.dressingEnabled?'可梳妆 · ':'';
      return dress+(assigned.some(r=>servantDutyQualified(r,job))?'可托递私信':'托递私信需贴身侍女忠诚达 '+SERVANT_BOND.privateMail);
    }
    return '';
  },
  sheetDutyCouncil(openJob){
    const rows=servantRows().filter(({id,n})=>!npcStoryExit(state,id,n));
    const sel=this._dutySelection;
    const head='<div class="sheet-note">可兼差。再点同一人确认领差或卸任。</div>';
    return head+SERVANT_JOB_ORDER.filter(job=>job!=='闲差').map(job=>{
      const people=rows.filter(({sv})=>job!=='贴身'||sv.role==='maid');
      const assigned=people.filter(({sv})=>servantHasJob(sv,job));
      const cap=SERVANT_JOBS[job].cap;
      const status=!assigned.length?'无人当值':assigned.some(row=>servantDutyQualified(row,job))?'合适的人当值':'有人当值';
      const roster=people.map(({id,n,sv})=>{
        const on=servantHasJob(sv,job),full=!on&&assigned.length>=cap;
        const fit=servantDutyQualified({id,n,sv},job);
        const name=n.name||id,skill=[String(sv.skill||'').trim(),sv.stewardSkill&&sv.skill!=='掌事'?'掌事':''].filter(Boolean).join('、');
        const jobs=servantJobs(sv).join('、');
        const detail=[skill?'擅'+skill:'',jobs?'现任'+jobs:'暂无差事'].filter(Boolean).join(' · ');
        const action=on?'卸任':full?'已满':'领差';
        const chosen=sel?.id===id&&sel.job===job;
        return `<li class="duty-card${on?' on':''}${chosen?' picked':''}">
          <button type="button" class="duty-person" aria-pressed="${chosen}" data-id="${escAttr(id)}" data-job="${job}" data-duty-action="${action}" onclick="UI.chooseDutyPerson(this)" onkeydown="if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault()">
            <span class="duty-person-main">${avatarHtml(id,'duty-avatar')}<span class="duty-person-name" title="${escAttr(name)}">${esc(name)}</span></span>
            <span class="duty-person-detail">${esc(detail)}</span>
            <span class="duty-person-foot">${on?'<small>当值</small>':''}${fit?(SERVANT_JOBS[job].skill?'<small>擅长</small>':'<small>得力</small>'):''}<span class="duty-person-action${full?' full':''}">${this.dutyChoiceLabel(action,chosen)}</span></span>
          </button>
          <button type="button" class="duty-person-view" ${chosen?'':'hidden'} aria-label="查看${escAttr(name)}详情" onclick="UI.openDutyPerson(this)">查看详情</button></li>`;
      }).join('');
      return `<section class="sec"><div class="sec-cap">${job} · ${assigned.length}/${cap}</div><div class="sheet-note"><b>${status}</b> · ${esc(this.dutyEffect(job,assigned))}</div><details class="duty-section" ${(openJob||sel?.job)===job?'open':''}><summary class="itemrow duty-summary"><span>分配${job}</span><span class="cnt">${esc(assigned.map(({id,n})=>n.name||id).join('、')||'暂缺')}</span></summary><div class="sheet-note">${esc(SERVANT_DUTY_INFO[job])}</div>${roster?`<ul class="duty-roster">${roster}</ul>`:'<div class="sheet-note">暂无合适人手。</div>'}</details></section>`;
    }).join('');
  },
  npcTastesHtml(id){
    const known=knownNpcTastes(state,id);
    return known.length?known.map(({label,value})=>`<div class="rowline"><span class="rk">${esc(label)}</span><span class="rv">${esc(value)}</span></div>`).join('')
      :'<div class="sheet-note">尚未得知。</div>';
  },
  sheetServantDetail(id){ // 单个宫人：差事、好感、来历与旧账
    const n=state.npcs?.[id],sv=servingHere(id);
    if(!sv)return '<div class="sheet-note">此人已不在本宫当差。</div>';
    const role=SERVANT_ROLE_LABEL[sv.role]||'宫人',bond=servantAffinity(id),loyal=servantEffectiveLoyalty(id),warning=servantVisibleWarning(id);
    const tone=v=>v>=35?'m-indigo':(v>=SERVANT_BOND.disaffected?'m-gold':'m-cinnabar');
    const section=(key,title,body)=>{
      const foldKey='servant|'+id+'|'+key;
      const open=this.npcDetailOpen.get(foldKey)??(key==='overview');
      return `<details class="sec npc-section" data-fold-key="${escAttr(foldKey)}" ${open?'open':''}
        ontoggle="UI.npcDetailOpen.set(this.dataset.foldKey,this.open)">
        <summary class="sec-cap">${title}<span class="fold" aria-hidden="true"></span></summary>${body}</details>`;
    };
    const identity=`<div class="nd-head">${avatarHtml(id,'nd-av')}<div><div class="nd-nm">${esc(n.name||id)}</div>
        <div class="nd-rk">${esc(role)} · ${esc(servantJobLabel(sv))}${servantIsDowry(sv)?' · 陪嫁':''}</div></div></div>`;
    const overview=`${this.meter('好感',bond,tone(loyal),servantTier(loyal))}
        <div class="rowline"><span class="rk">慧心</span><span class="rv">${servantWisdomValue(sv,id)}</span></div>
        ${loyal>bond?`<div class="sheet-note">掌事照应：实际忠诚 ${loyal}（+${loyal-bond}）</div>`:''}
        ${warning?`<div class="rowline"><span class="rk">近况</span><span class="rv">${esc(warning)}</span></div>`:''}
        ${sv.mole&&sv.mole.known?`<div class="rowline"><span class="rk">往来</span><span class="rv">${servantMoleStopReason(id)?'旧记录：与'+esc(archivedCourtName(sv.mole.who))+'一方曾有来往，已断线':'与'+esc(archivedCourtName(sv.mole.who))+'一方有过来往'+(sv.mole.exposed?'（已记档）':'')}</span></div>`:''}`;
    const jobBtns=SERVANT_JOB_ORDER.filter(job=>job!=='贴身'||sv.role==='maid').map(job=>{
      const on=servantHasJob(sv,job);
      const full=!on&&job!=='闲差'&&servantJobCount(job)>=SERVANT_JOBS[job].cap;
      return `<button class="minibtn ${on?'on':''}" ${full||(on&&job==='闲差')?'disabled':''} aria-pressed="${on}" data-id="${escAttr(id)}" onclick="Game.servantAssignJob(this.dataset.id,'${job}')">${job==='闲差'?(on?'闲差':'卸下全部差事'):on?'卸任'+job:full?job+'已满':'领'+job}</button>`;
    }).join('');
    const job=`<div class="itemrow"><span>本事</span><span class="cnt">${esc([sv.skill,sv.stewardSkill&&sv.skill!=='掌事'?'掌事':''].filter(Boolean).join('、')||'—')}</span></div>
      <div class="servant-acts">${jobBtns}</div>
      ${servantJobs(sv).map(job=>`<div class="sheet-note">${job} · ${esc(this.dutyEffect(job,servantRows().filter(r=>!npcStoryExit(state,r.id,r.n)&&servantHasJob(r.sv,job))))}</div>`).join('')}
      ${sv.role==='maid'?'<div class="sheet-note">贴身只留两名，照应起居、可托私事。调任不改变好感。</div>':''}`;
    const acts=`<div class="servant-acts">
        <button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantReward(this.dataset.id,5)">赏 5 两</button>
        <button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantReward(this.dataset.id,20)">赏 20 两</button>
        <button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantReward(this.dataset.id,50)">赏 50 两</button>
      </div>
      <div class="servant-acts">
        <button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantReprimand(this.dataset.id)">训诫</button>
        <button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantInvestigate(this.dataset.id)">查底 · 精力 10 · 银两 10</button>
        ${canExposeServantMole(state,id)?`<button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantExposeMole(this.dataset.id)">拿住把柄</button>`:''}
      </div>`;
    const movement=`<div class="servant-acts">
      <button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantInvestigateMovements(this.dataset.id)">查真实动向 · ${SERVANT_MOVEMENT_COST} 两 · 忠诚 −${paceDelta(SERVANT_MOVEMENT_LOSS)}</button>
      ${sv.movementReport?`<button class="minibtn" data-id="${escAttr(id)}" onclick="Game.servantReadMovements(this.dataset.id)">重看上次报告</button>`:''}
      </div><div class="sheet-note">花银两查她本人实际卷入的暗流；查过会降低忠诚，同一旬重看不再扣。</div>`;
    const lore=[
      `<div class="rowline"><span class="rk">出身</span><span class="rv">${esc(sv.origin||'—')}</span></div>`,
      (Number(sv.lore)||0)>=1?`<div class="sheet-note" style="margin-top:6px">${esc(sv.story)}</div>`:'',
      (Number(sv.lore)||0)>=2?`<div class="rowline" style="align-items:flex-start"><span class="rk">所求</span><span class="rv">${esc(sv.want)}</span></div>`:'',
      (Number(sv.lore)||0)>=3?`<div class="rowline" style="align-items:flex-start"><span class="rk">底细</span><span class="rv">${esc(sv.secret)}</span></div>`:'',
      (Number(sv.lore)||0)>=1&&sv.voice?`<div class="sheet-note" style="margin-top:6px">${esc(sv.voice)}</div>`:''
    ].join('');
    const mem=(Array.isArray(n.memories)?n.memories:[]).slice(-6).reverse();
    const old=mem.length?`<div class="tl npc-timeline">${mem.map(m=>`<div class="tl-item"><div class="tl-time">${esc(m.xun||'')}</div><div>${esc(m.text||'')}</div></div>`).join('')}</div>`:'<div class="sheet-note">尚无旧账。</div>';
    const backLabel=this.sheetStack.at(-1)==='差事安排'?'返回差事安排':'返回宫人';
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ ${backLabel}</button><div class="npcbody">
      ${identity}
      ${section('overview','概况',overview)}
      ${section('tastes','喜好',this.npcTastesHtml(id))}
      ${section('job','差事',job)}
      ${section('loyalty','赏罚与查底',acts)}
      ${section('movement','真实动向',movement)}
      ${section('lore','来历',lore)}
      ${section('old','旧账',old)}
      <div class="setbtns"><button class="btn btn-line" data-id="${escAttr(id)}" onclick="Game.maidTalk(this.dataset.id)">问话</button><button class="btn btn-ghost" data-id="${escAttr(id)}" onclick="Game.servantDismiss(this.dataset.id)">发落出宫</button></div>
    </div>`;
  },
  gongDecorHtml(){ // 宫务·装潢：住处背景与陈设
    const d=ensureDecor(state),silver=Number(state.protagonist.silver)||0,preview=decorFreePreview();
    return (preview?'':`<div class="sheet-note" style="margin:0 0 10px">每幅 ${DECOR_COST} 两。</div>`)+
      `<div class="decorgrid">`+DECOR_ROOMS.map(r=>{
        const on=d.current===r.id,owned=decorAvailable(d,r.id);
        return `<button class="decorcard${on?' on':''}${owned?'':' lock'}" onclick="Game.pickDecor('${r.id}')">
          <span class="dc-thumb" style="background-image:url('${(typeof RoomArt!=='undefined'&&RoomArt.thumb[r.id])||r.thumb+'?v=564'}')"></span>
          <span class="dc-name">${esc(r.name)}</span>
          <span class="dc-state">${on?'使用中':owned?'已解锁':r.cost+' 银两解锁'}</span>
          ${r.beta?'<span class="dc-beta">内测限定</span>':''}
        </button>`;
      }).join('')+`</div>${preview?'':`<div class="sheet-note">现有银两 ${silver} 两。</div>`}
      <button type="button" class="itemrow" onclick="UI.goSheet('陈设住处')"><span>陈设住处</span><span class="go">›</span></button>`;
  },
  gongAuthorityHtml(){
    const j=feastJob(),last=state.feastOffice?.last,mode=auditAuthority();
    const now=xunSerial(state.time),fest=festivalOf(state.time),attended=state.lastFestSerial===now;
    const held=j?.host||feastHolder(),mine=held===FEAST_ME;
    const busy=phase!=='FOCUS_SELECT'||courtDetained(state)||disguiseActive(state);
    const cases=officeSupplyCases().slice().sort((a,b)=>a.fireAt-b.fireAt);
    const note=text=>`<p class="sheet-note">${esc(text)}</p>`;
    const row=(label,value)=>`<div class="itemrow"><span>${esc(label)}</span><span class="cnt">${esc(value)}</span></div>`;
    const action=(label,call,disabled=false)=>`<button type="button" class="itemrow" onclick="${call}" ${disabled?'disabled':''}><span>${esc(label)}</span><span class="go">›</span></button>`;
    const permanent=feastHolder()===FEAST_ME,partner=officeCoSigner(state);
    const auditStatus=mode?'你 · '+mode:state.palaceOffice?.suspended?'暂扣':courtInExile(state)&&state.palaceOffice?'暂不可用':'尚未掌握';
    const auditScope=!mode?'':mode==='自行裁定'?'每月可复核一笔账记 1 点功绩；份例案可凭权调册、传人，三证齐备可直接公开复核。':
      mode==='盟友分担'?(partner?'每月可复核一笔账记 1 点功绩；份例案可凭权调册、传人，三证齐备会同'+npcLifeName(partner)+'联署复核。':'每月可复核一笔账记 1 点功绩；联署人暂缺，份例案三证齐备可呈御前裁定。'):
      '每月可复核一笔账记 1 点功绩；份例案可凭权调册、传人，三证齐备呈御前裁定。';
    const feastStatus=permanent?'你已掌宴':mine?'你承办本场':'尚未掌握';
    const feastScope=permanent||mine?'节宴时可定主事、设副手、另备侧席，并可问责擅改座次。':'';
    let feastNext,feastButton='',feastPlanHtml='';
    if(!fest)feastNext=mine?'你负责往后的节宴，下次开宴时再排席。':'下次节宴时，留意尚仪局有没有排席委托。';
    else if(last?.serial===now){
      const keep=last.offer&&feastQualified(FEAST_ME);
      const returnIt=last.offer&&!keep;
      feastNext=keep?fest.name+'已办成。本旬可决定留任掌宴，过旬不选将交还尚仪局。':
        returnIt?fest.name+'已办结。当前位份不能留任，可把差事交还尚仪局。':fest.name+'已散席。';
      feastButton=action(keep?'去决定是否留任':returnIt?'查看交还宴差':'查看散席结果','Game.openFestival()');
    }else if(attended&&mine&&j){
      feastNext=fest.name+'已入席。散席后结算领功与掌宴归属。';
      feastButton=action('去散席结算','Game.openFestival()');
    }else if(attended)feastNext=fest.name+'已入席，无须另接排席差事。';
    else if(mine){
      const plan=j?feastPlanSummary(j):null;
      if(plan)feastPlanHtml=`<div class="palace-status${plan.warn?' is-warn':''}">${esc(plan.text)}</div>`;
      feastNext=j?`${fest.name} · ${j.seats} · 主事${j.lead?feastName(j.lead):'待定'}${j.second?' · 副手'+feastName(j.second):''}`:
        fest.name+'仍由你经办，请前往排席用人。';
      feastButton=action(j?.lead?'查看安排与赴宴':'去安排本场排席','Game.openFestival()',busy);
    }else if(held===FEAST_OFFICE&&feastDelegationOffered()){
      feastNext=fest.name+'尚仪局缺人手，向你发出排席委托。你可以接下排席，或只赴宴。';
      feastButton=action('查看排席委托','Game.openFestival()',busy);
    }else{
      feastNext=fest.name+(held===FEAST_OFFICE?'由尚仪局照旧经办':'由'+feastName(held)+'承办')+'，你照常赴宴即可。';
      feastButton=action('查看本场宴席','Game.openFestival()');
    }
    const audit=state.officeAudit,month=allowanceMonthKey();
    let auditBody='',auditButton='';
    if(mode&&audit?.status==='waiting'){
      const ready=now>=audit.due,title=OFFICE_AUDITS[audit.key]?.title||'份例复核';
      auditBody=`<div class="palace-card">${row('待结账目',title)}${row('回话日期',ready?'本旬可听':serialTimeText(audit.due))}<p class="sheet-note">${esc(audit.result)}</p></div>`;
      if(ready)auditButton=action('去听经手人回话（办结记 1 点功绩）','Game.goOfficeAudit()',busy);
    }else if(mode&&audit?.month===month){
      const title=OFFICE_AUDITS[audit.key]?.title||'份例复核';
      auditBody=`<div class="palace-card">${row('本月已查',title)}${row('本次实绩','功绩 +1')}<p class="sheet-note">${esc(audit.result)}</p></div>`+note('本月名额已用，下月可再查一笔。');
    }else if(mode){
      const preview=Object.values(OFFICE_AUDITS).map(x=>row(x.title,x.summary)).join('');
      auditBody=`<div class="palace-card">${row('本月可查','1 笔 · 办结记 1 点功绩')}${preview}</div>`+
        note(`花 ${OFFICE_AUDIT_COST} 精力当场改账，或花 ${OFFICE_AUDIT_ASK_COST} 精力先问经手人、下旬听回话。`);
      auditButton=action('去内务府选一笔账','Game.goOfficeAudit()',busy);
    }else if(cases.length){
      auditBody=note('备齐三份凭据并当众对证、查实授意者，即可接管份例查账权。');
    }else{
      const pending=state.schemes?.find(x=>x.supply&&!x.done);
      const turn=state.turn||0;
      const first=now+Math.max(state.schemeMeta?.tickTurn===turn?1:0,(state.plotMeta?.graceTurn||0)-turn);
      const earliest=Math.max(first,dailySupplyAt(state))+1;
      const waitText=pending?'领用簿待核，'+serialTimeText(pending.clueAt)+'回来查副册。':
        courtDetained(state)?'等你能出门后，再来查看份例案。':
        !Number.isFinite(earliest)?'眼下另有要事，待风波平息后再来查看。':
        '旬首可能有人冒你的名领绸缎，最早'+serialTimeText(earliest)+'可来查看。';
      auditBody=note(waitText+' 查齐副册、经手人证词与传令存根并当众查实授意者，即可掌份例查账权。');
    }
    const caseLinks=cases.map(sc=>{
      const c=sc.supply,status=supplyCaseProgress(sc,now);
      const evidence=[['副册',c.ledger],['经手人证词',c.witness],['传令存根',c.order]];
      const doneCount=evidence.filter(([,ok])=>ok).length;
      const list=done=>evidence.filter(([,ok])=>!!ok===done).map(([label])=>label).join('、');
      const deadline=sc.fireAt+1===now?'本旬截止':serialTimeText(sc.fireAt+1)+'截止';
      return `<div class="palace-card${c.penalty?' is-warn':''}">${row('份例案 · '+status.stage,deadline)}
        ${row('凭据进度',`已齐 ${doneCount} / 3`)}${list(false)?row('尚缺',list(false)):''}
        <p class="sheet-note">异常：领用簿多记一笔你未领过的绸缎。${c.penalty?'这是最后的申辩机会。':''}${esc(status.next)}</p></div>
        <button type="button" class="itemrow" data-id="${escAttr(sc.id)}" onclick="Game.openSupplyCase(this.dataset.id)" ${phase==='FOCUS_SELECT'?'':'disabled'}><span>办理份例案</span><span class="go">›</span></button>`;
    }).join('');
    const seatReviews=courtIntelRows().filter(canReviewSeats).map(r=>`<button class="itemrow" data-id="${escAttr(r.id)}" onclick="UI.goSheet('情报详情',this.dataset.id)"><span>${esc(r.title)}</span><span>问责 ›</span></button>`).join('');
    const latest=state.schemes?.findLast(x=>x.supply&&x.done);
    const verdict=latest&&({clear:'上回份例案你已洗清嫌疑。',peace:'上回份例案对方已撤告，你留下了把柄。',expose:'上回份例案你已当众查实冒领一事。'}[supplyDisposition(latest)]||
      (latest.result==='lose'?'上回份例案败诉。':''));
    const guide=cases.length?'宫权办案':mode?'宫权查账':'宫权入门';
    return `<section class="sec" data-guide-page="${guide}"><h2 class="sec-cap">你的宫权</h2>
      <div class="palace-card">${row('份例查账',auditStatus)}${mode==='盟友分担'?row('联署人',partner?npcLifeName(partner):'暂不能联署，可呈御前'):''}${auditScope?`<p class="sheet-note">${esc(auditScope)}</p>`:''}
      ${row('掌宴',feastStatus)}${feastScope?`<p class="sheet-note">${esc(feastScope)}</p>`:''}</div></section>
      <section class="sec" data-guide-audit><h2 class="sec-cap">${cases.length?'查办份例案':mode?'本月查账':'如何取得查账权'}</h2>
      ${!cases.length&&verdict?note(verdict):''}${caseLinks}${auditBody}${auditButton}</section>
      <section class="sec" data-guide-feast><h2 class="sec-cap">${permanent||mine?'安排节宴':'如何掌宴'}</h2>
      ${feastPlanHtml}${note(feastNext)}${feastButton}${seatReviews}
      ${!permanent?note('接排席委托不限位份；晋至妃位或更高后，办妥本场即可在散席当旬选「留任掌宴」。'):''}
      ${last?'<details><summary class="sheet-note">上回'+esc(last.name)+'结果</summary>'+note(last.result)+'</details>':''}</section>`+this.questCaseArchiveHtml();
  },
  feastControls(){
    const serial=xunSerial(state.time),j=feastJob(),last=state.feastOffice?.last;
    const locked=phase!=='FOCUS_SELECT'||courtDetained(state)||disguiseActive(state);
    const btn=(act,label,id='',cls='itemrow')=>cls==='itemrow'
      ?`<button type="button" class="itemrow" data-id="${escAttr(id)}" onclick="Game.arrangeFeast(${serial},'${act}',this.dataset.id)" ${locked?'disabled':''}><span>${esc(label)}</span><span class="go">›</span></button>`
      :`<button type="button" class="${cls}" data-id="${escAttr(id)}" onclick="Game.arrangeFeast(${serial},'${act}',this.dataset.id)" ${locked?'disabled':''}>${esc(label)}</button>`;
    const row=(label,value)=>`<div class="itemrow"><span>${esc(label)}</span><span class="cnt">${esc(value)}</span></div>`;
    const note=t=>`<p class="sheet-note">${esc(t)}</p>`;
    if(last?.serial===serial){
      const canKeep=last.offer&&feastQualified(FEAST_ME);
      return `<div class="palace-card">${row('散席结果',last.credit?.length?'办妥':'失察')}
        ${last.credit?.length?row('当众领功',last.credit.map(feastName).join('、')):''}
        ${last.blame?.length?row('失察受责',last.blame.map(feastName).join('、')):''}
        ${row('掌宴归属',last.offer?'待你决定（过旬交还尚仪局）':feastName(last.owner))}
        <p class="sheet-note">${esc(last.result)}</p></div>`+
        (last.offer?`<div class="setbtns">${canKeep?btn('keep','留任掌宴','','btn btn-primary btn-paper'):''}${btn('return','交还尚仪局','','btn btn-line')}</div>`+
          note(canKeep?'留任后，往后节宴皆由你排席用人。':'当前位份未至妃位，本场办结后须交还尚仪局。'):'');
    }
    if(state.lastFestSerial===serial){
      if(!j)return '';
      return phase==='FOCUS_SELECT'&&!sceneCtx?`<div class="setbtns"><button type="button" class="btn btn-primary btn-paper" onclick="Game.finishAttendedFeast(${serial})">已入席 · 散席论功</button></div>`:note('已入席，散席结算。');
    }
    if(!j){
      const holder=feastHolder();
      if(holder!==FEAST_OFFICE&&holder!==FEAST_ME)return note(feastName(holder)+'留任，女史照原单引座。');
      if(holder===FEAST_OFFICE&&!feastDelegationOffered())return '';
      if(holder===FEAST_ME)return `<div class="palace-card">${row('本场承办','你（掌宴）')}<p class="sheet-note">这场宴席仍由你经办。接下后须选主事核对同姓席签，也可交由尚仪局另派。</p></div>`+
        btn('take','安排本场排席')+btn('pass','交由尚仪局另派');
      return '<h3 class="sec-cap">排席委托</h3>'+
        `<div class="palace-card">${row('宴席难点','席单有两位同姓，须核签辨认')}<p class="sheet-note">尚仪局这次忙不过来，请你临时负责排席。接下后须选主事核签引座；也可只赴宴，不接差事。</p></div>`+
        btn('take','接下排席差事')+btn('pass','不接，交由尚仪局另派');
    }
    if(j.host!==FEAST_ME){
      return `<div class="palace-card">${row('本场承办',feastName(j.host))}${row('席位安排',j.seats)}
        ${row('主事（核签引座）',j.lead?feastName(j.lead):'待定')}
        ${row('副手（侧席补位）',j.second?feastName(j.second):'未设')}</div>`;
    }
    const plan=feastPlanSummary(j);
    const leadLabel=j.lead?feastName(j.lead)+'（'+(plan.leadExpert?'熟手':'新手')+'）':'待定（必填）';
    const seatAction=j.seats==='依原席单'?'reserve':'standard';
    const seatLabel=j.seats==='依原席单'?'另备侧席':'改回原席单';
    const renderCand=(id,name,traits,isClerk=false)=>{
      const isLead=id===j.lead,isSecond=id===j.second,refused=j.refused.includes(id);
      const badge=isLead?'<span class="palace-tag is-on">已任主事</span>':
        isSecond?'<span class="palace-tag is-on">已任副手</span>':
        refused?'<span class="palace-tag">已辞差</span>':'';
      const acts=refused||isLead||isSecond?'':
        btn('lead',isClerk?'请主事':'任主事',id,'btn btn-line btn-sm')+
        (j.lead?btn('second','作副手',id,'btn btn-line btn-sm'):'');
      return `<div class="feast-cand"${isClerk?' data-feast-clerk':''}><div class="feast-cand-info"><span class="feast-cand-name">${esc(name)}</span><span class="feast-cand-meta">${esc(traits)}</span></div><div class="feast-cand-acts">${badge}${acts}</div></div>`;
    };
    const candList=renderCand(FEAST_CLERK,'原掌席女史','尚仪局 · 熟手',true)+
      feastCandidates().map(c=>renderCand(c.id,feastName(c.id),
        [c.ally?'同系':c.patron?feastName(c.patron)+'门下':'',c.skilled?'熟手':'新手'].filter(Boolean).join(' · '))).join('');
    return `<h3 class="sec-cap">备宴排席</h3>
      <div class="palace-card${plan.warn?' is-warn':''}">
        ${row('宴席要求','两位同姓客人，须防漏签错引')}
        ${row('主事（核签引座）',leadLabel)}
        <div class="itemrow"><span>席位 · ${esc(j.seats)}</span><span class="feast-inline-act">${btn(seatAction,seatLabel,'','btn btn-line btn-sm')}</span></div>
        <div class="itemrow"><span>副手 · ${esc(j.second?feastName(j.second):'未设')}</span><span class="feast-inline-act">${j.second?btn('dismiss','撤下副手','','btn btn-line btn-sm'):'<span class="cnt">新手主事时用于救场</span>'}</span></div>
        <div class="palace-status${plan.warn?' is-warn':''}">${esc(plan.text)}</div>
        ${j.reply?`<div class="palace-status" role="status">${esc(j.reply)}</div>`:''}
      </div>
      <h3 class="sec-cap">挑选人手</h3>
      <div class="feast-cands">${candList}</div>`;
  },
  gongFestivalHtml(fest){
    const serial=xunSerial(state.time),attended=state.lastFestSerial===serial,detained=courtDetained(state);
    const look=typeof Wardrobe!=='undefined'?Wardrobe.feastLook(state,fest):null;
    const j=feastJob(),hosting=!attended&&!detained&&j?.host===FEAST_ME;
    const plan=hosting?feastPlanSummary(j):null;
    const attendBtn=attended||detained?'':`<div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.attendFestival(${serial})">赴宴</button></div>`+
      (hosting?`<p class="sheet-note">${plan?.ready?'排席已就绪，点「赴宴」入席，散席时按当前安排论功。':'请先在上方选定主事，再点「赴宴」。'}</p>`:'');
    return `<section class="sec"><h2 class="sec-cap focus-section-title">${esc(fest.name)}</h2>
      <div class="itemrow"><span>${esc(fest.scale)}</span><span class="cnt">${attended?'已赴宴':detained?'禁足中':'赴宴 · 忌惮 +'+paceDelta(1)}</span></div>
      ${!attended&&!detained&&look?`<p class="sheet-note">赴宴宜穿${esc(look.allowed.join('或'))}（全身装或上装风格），合宜则散席额外忌惮 +1。${look.fits?'眼下这身合宜。':'可先回住处梳妆，不换也能赴宴。'}</p>`:''}
      ${hosting?this.feastControls()+attendBtn:attendBtn+this.feastControls()}
      ${attended&&!feastJob()&&phase==='FOCUS_SELECT'&&!sceneCtx&&typeof Wardrobe!=='undefined'&&Wardrobe.feastLookPending(state,serial)?`<button class="itemrow" onclick="Game.finishAttendedFeast(${serial})">已入席 · 散席结算</button>`:''}
    </section>`;
  },
  sheetGongwu(){
    const fest=festivalOf(state.time);
    if(gongPane==='宫人'||!fest&&gongPane==='宴席')gongPane='行事';
    const festUnread=this.festivalUnread(fest);
    const festTab=fest?`<button class="${gongPane==='宴席'?'on':''}" onclick="Game.openFestival()">宴席${festUnread?'<span class="festival-unread" role="img" aria-label="未读"></span>':''}</button>`:'';
    const tab=(k,label)=>`<button class="${gongPane===k?'on':''}" onclick="Game.setGongPane('${k}')">${label}</button>`;
    const body=gongPane==='装潢'?this.gongDecorHtml()
      :gongPane==='承宠'?this.nightIntentHtml()
      :gongPane==='邀请'?this.inviteHtml()
      :gongPane==='宫权'?this.gongAuthorityHtml()
      :gongPane==='宴席'?this.gongFestivalHtml(fest)
      :this.sheetFocus();
    return `<div class="sheet-split"><div class="sheet-snav" data-slide-tabs>${tab('行事','行事')}${tab('承宠','承宠')}${tab('邀请','邀请')}${tab('宫权','宫权')}${tab('装潢','装潢')}${festTab}</div><div class="sheet-spane">${body}</div></div>`;
  },
  layoutEvidenceHtml({response:r,id}){
    const c=LAYOUT_RULES,rows=leverageEvidenceRows(r),leads=RESPONSE_CASES[r.kind].leads;
    const locked=phase!=='FOCUS_SELECT'||disguiseActive(state)||state.energy<c.searchCost;
    const buttons=rows.length>=c.proofLimit||r.evidenceAttempts>=c.proofLimit?'':leads.map(([route,title],i)=>{
      if(r.checked?.includes(i)||rows.some(e=>e.title===title))return '';
      return `<button type="button" class="itemrow" data-case="${escAttr(id)}" ${locked?'disabled':''}
        onclick="Game.checkLayoutEvidence(this.dataset.case,${i})">
        <span>${esc(route)}</span><span class="cnt">${layoutSearchChance(state,i===0)}% · ${c.searchCost} 精力</span></button>`;
    }).join('');
    return `<div class="case-evidence"><strong>证据 · ${rows.length}</strong>${rows.length?'　'+rows.map(e=>esc(e.title)).join('、'):''}</div>
      ${r.evidenceReport?`<div class="sheet-note" role="status">${esc(r.evidenceReport)}</div>`:''}
      ${buttons?`<div class="sheet-note">查证每处限一次，每份实证最多 +${c.proof} 个百分点。</div>${buttons}`:''}`;
  },
  layoutLossText(d){
    return d.label+' −'+d.amount+(d.loss<d.amount?'（眼下最多扣 '+d.loss+'）':'');
  },
  courtStakeCard(){
    const lead=openCourtLead(),c=lead?.c;
    if(!c)return '';
    const done=c.trail.findLast(r=>r.move==='sponsor'&&r.turn===state.turn&&r.effect);
    const title='<h2 class="sec-cap focus-section-title">六宫纷争 · '+esc(c.item)+'</h2>';
    if(done){
      const {cost,gain,loss,edge}=done.effect;
      return '<section class="sec layout-case">'+title+esc(done.fact)+'<div class="sheet-note">精力 −'+cost+' · '+
        esc(npcLifeName(done.recipient))+' 声势 +'+edge+'，好感 +'+gain+' · '+esc(npcLifeName(done.opposed))+' 好感 '+loss+'</div></section>';
    }
    const offer=courtStakeOffer(c);
    if(!offer)return '';
    const {edge,gratitude,slight,moveCost}=LAYOUT_RULES.rivalry;
    const action=who=>`<button type="button" class="itemrow" data-case="${escAttr(c.id)}" data-side="${escAttr(who)}"
      onclick="Game.takeCourtSide(this.dataset.case,this.dataset.side,${state.turn},${offer.revision})"
      ${phase==='FOCUS_SELECT'&&state.energy>=moveCost?'':'disabled'}><span>替${esc(npcLifeName(who))}说话</span><span class="cnt">精力 ${moveCost}</span></button>`;
    return `<section class="sec layout-case">${title}<div>${esc(sceneNameNow(offer.last.notice))}</div>
      <div class="sheet-note">${esc(offer.reason)}。声援一方，助她声势 +${edge}、好感 +${gratitude}，另一方好感 −${slight}。此事限一次，也可旁观。</div>
      ${offer.actors.map(action).join('')}</section>`;
  },
  responseHtml(brief=false){
    const sc=pendingResponse();
    if(!sc)return '';
    const r=sc.response,d=RESPONSE_CASES[r.kind],odds=responseOdds(sc),guard=responseProtected(state,sc);
    const cost=responseDamage(state,sc);
    if(!cost)return '<section class="sec layout-case">'+esc(d.title)+' · 涉及的人已不在，此案旬末撤回，无损失。</section>';
    const title=`<div class="case-head"><strong>${esc(d.title)} · ${['','一','二','三'][sc.severity]}级</strong><span>应对成算 ${odds.counter}%</span></div>`;
    const risk=`<div class="case-risk">${sc.severity===3?'重案 · ':''}失手代价 · ${esc(LAYOUT_GOALS[r.purpose])}　<span>${esc(this.layoutLossText(cost))}</span>${guard&&cost.loss?'（'+esc(guard)+'可抵挡，生效后耗去一件）':''}</div>`;
    if(brief)return `<section class="sec layout-case">${title}${risk}<div class="sheet-note">歇下即结案。还可返回宫务查证，或拜访求助。</div></section>`;
    const aid=responseAidRows(sc),c=LAYOUT_RULES;
    const overflow=odds.baseCounter+odds.guard+odds.proof+odds.aid-odds.counter;
    const details=aid.map(a=>esc(a.name)+' · '+esc(a.role)+(a.delta?'（+'+a.delta+'）':'')).join('、');
    const actor=responseAccuser(sc),history=responseHistory(sc),tier=layoutTier(sc.severity);
    return `<section class="sec layout-case">
      <h2 class="sec-cap focus-section-title">待应对 · 本旬末截止</h2>
      ${title}<div class="case-meter" aria-hidden="true"><i style="width:${odds.counter}%"></i></div>
      <div>${esc(d.claim)}</div><div class="sheet-note">幕后人${r.identified?' · ':''}${esc(actor)}${r.identified?'（已核实递状人）':''}</div>
      ${history?'<div class="sheet-note">'+esc(history)+'</div>':''}${risk}
      <div class="sheet-note">反制得手：你忌惮 +${tier.gain}，对方 −${tier.gain}；若失手，对方忌惮 +${tier.gain}。</div>
      <div class="sheet-note">成算构成：基础 ${odds.baseCounter}%${odds.guard?(r.bellUsed?' · 耳报铃已示警，耗去一件 +':' · 预备 +')+odds.guard:''} · 查证 +${odds.proof} · 援助 +${odds.aid}（上限 ${100-c.min}%${overflow?'，已满':''}，歇下时结案）。</div>
      ${this.layoutEvidenceHtml(sc)}
      <div class="case-evidence"><strong>求助</strong>${details?'　'+details:''}</div>
      <div class="sheet-note">拜访熟人或找当值宫人问话可求助（每人一次，合计至多 +${c.aidLimit}%）；点「求助」按钮会说出已查明的递状人。</div>
    </section>`;
  },
  caseHelpHtml(who){
    const sc=pendingResponse();
    if(!sc||!who||!responseAidParticipant(state,factionNpcKey(state,who)))return '';
    const a=responseAidRows(sc).find(x=>sameSchemeActor(state,x.id,who));
    const odds=responseOdds(sc),label=a?a.role:odds.aid>=LAYOUT_RULES.aidLimit?'援助已足':sc.response.identified?'求助并点名':'求助';
    return `<div class="chat-tools case-ask"><span id="caseAskOdds" aria-live="polite">${esc(RESPONSE_CASES[sc.response.kind].title)} · 成算 ${odds.counter}%</span>
      <button type="button" class="chat-tool" id="caseAsk" data-case="${escAttr(sc.id)}" onclick="Game.askCaseHelp(this.dataset.case)"
        ${a||odds.aid>=LAYOUT_RULES.aidLimit?'disabled':''}>${esc(label)}</button></div>`;
  },
  layoutLedgerHtml(){
    const active=pendingResponse();
    const pending=active?`<section class="sec"><div class="sec-cap">本旬待应对</div>
      ${esc(RESPONSE_CASES[active.response.kind].claim)}<div class="sheet-note">幕后人 · ${esc(responseAccuser(active))}　请在宫务查证。</div></section>`:'';
    const records=[...layoutResultRows(state),...(state.schemes||[]).map(sc=>sc.receipt).filter(Boolean)]
      .reverse().sort((a,b)=>b.turn-a.turn);
    // 旧暗流只摘已读公报，绝不读案底、私下证词或未公开的参与人。
    const book=state.npcLife||{};
    const notices=[...(book.fixedResults||[]),...(book.currents||[]).flatMap(c=>c.trail||[])]
      .filter(row=>row?.heard!=null&&row.notice).sort((a,b)=>b.turn-a.turn);
    const bulletin=notices.length?'<section class="sec"><div class="sec-cap">宫中暗流 · 已阅公报</div>'+
      notices.map(row=>'<div class="tl-item"><div class="tl-time">第 '+esc(xunNoOf(row.turn))+' 旬</div><p>'+esc(row.notice)+'</p></div>').join('')+'</section>':'';
    const deals=(state.bargainLog||[]).slice().reverse();
    const terms=deals.length?'<section class="sec" data-terms-log><div class="sec-cap">说项与许诺</div>'+deals.map(row=>
      '<div class="tl-item"><div class="tl-time">第 '+esc(xunNoOf(row.turn))+' 旬</div><p>'+esc(row.text)+'</p></div>').join('')+'</section>':'';
    return pending+terms+(typeof RomanceTalk!=='undefined'?RomanceTalk.ledger():'')+'<section class="sec"><div class="sec-cap">结案记录</div>'+
      (records.map(r=>`<details class="case-record"><summary>第 ${xunNoOf(r.turn)} 旬 · ${esc(r.title)} · ${esc(r.claim?r.goal:r.name)}</summary>
        ${r.claim||r.leverage?'<p>'+esc(r.claim||r.leverage)+'</p>':''}<p>${esc(r.summary)}</p>
        ${r.purpose&&LAYOUT_GOALS[r.purpose]?'<div class="sheet-note">所图 · '+esc(LAYOUT_GOALS[r.purpose])+'</div>':''}
        <div class="sheet-note">${r.dialogue?'当面交锋':(r.claim?'应对':'布局')+'成算 '+Number(r.chance)+'%'} · 证据 ${r.evidence?.length||r.evidenceCount||0}${r.evidence?.length?' · '+esc(r.evidence.join('、')):''}
        ${r.claim?'<br>求助 · '+esc(r.aid?.join('、')||'未求助'):''}</div>
        ${r.storyMeta?'<div class="sheet-note">'+(r.storyMeta.source==='model'?'模型演绎':'本地简述')+'</div>':''}
        <p>${esc(r.story||'')}</p><div class="case-risk">${esc(r.effect)}</div>
        ${r.echo?.text?'<p>第 '+xunNoOf(r.echo.turn)+' 旬 · '+esc(r.echo.text)+'</p>':''}</details>`).join('')||'<div class="sheet-note">尚无结案记录。</div>')+'</section>'+bulletin;
  },
  layoutGoalPreview(item,selection){
    const spec=leverageGoalSpec(item,selection);
    if(!spec)return !selection.id?'选定目的后可查看得手的效果。':selection.id==='bond'?'请选一位相识的盟友。':'写下想办成的事后，可在这里查看得手的效果。';
    const l=item.spyLeverage,d=layoutDamage(state,l.npc,l.level,spec);
    // 只示本次最多能削减多少。按隐藏亲疏算出的剩余额度会提前暴露两人私下的变化。
    if(spec.purpose==='bond'&&d)return '得手　你的忌惮 +'+layoutTier(l.level).gain+'，'+d.label+' −'+d.amount+'（至多）';
    return '得手　你的忌惮 +'+layoutTier(l.level).gain+'，'+(d?this.layoutLossText(d):'只记所求之事，不扣对方属性。');
  },
  sheetIntrigue(){
    const tab=k=>`<button class="${intriguePane===k?'on':''}" onclick="Game.setIntriguePane('${k}')">${k}</button>`;
    const body=intriguePane==='暗流账'?this.layoutLedgerHtml():intriguePane==='情报'?this.courtIntelHtml():intriguePane==='把柄'?this.gongLeveragesHtml():this.gongSpiesHtml();
    return `<div class="sheet-split"><div class="sheet-snav" data-slide-tabs>${tab('眼线')}${tab('情报')}${tab('把柄')}${tab('暗流账')}</div><div class="sheet-spane">${body}</div></div>`;
  },
  gongSpiesHtml(){
    const silver=Number(state.protagonist.silver)||0;
    const targets=Object.keys(state.npcs||{}).filter(id=>npcSpyTerms(id));
    targets.sort((a,b)=>Number(!!state.npcs[b].spy?.active)-Number(!!state.npcs[a].spy?.active)
      ||rankScoreOf(state.npcs[b].rank)-rankScoreOf(state.npcs[a].rank));
    const rows=targets.map(id=>{
      const n=state.npcs[id],spy=n.spy,terms=npcSpyTerms(id);
      const data=escAttr(id);
      const status=spy?.active?`败露风险 ${spy.risk}% · 每旬 +${npcSpyRiskGrowth(spy)} 个百分点 · ${npcSpyStatus(state,spy)}`
        :`${spy?.exposed?'已败露':spy?.ended==='已撤回'?'已撤回':'未安插'} · 成算 ${terms.guaranteed?100:terms.chance}%${terms.guaranteed?' · 已连败三次，下次必成':terms.fails?` · 连败 ${terms.fails} 次，已加${terms.fails*2}成`:''}`;
      const action=spy?.active
        ?`<button class="btn btn-line" data-who="${data}" onclick="Game.payNpcSpy(this.dataset.who)" ${silver<terms.maintenance||spy.risk<=1?'disabled':''}>打点 · ${terms.maintenance} 两</button>
          <button class="btn btn-line" type="button" data-who="${data}" onclick="Game.recallNpcSpy(this.dataset.who)">撤回眼线</button>`
        :`<button class="btn btn-line" data-who="${data}" onclick="Game.hireNpcSpy(this.dataset.who)" ${silver<terms.cost?'disabled':''}>安插眼线 · ${terms.cost} 两 · 成算 ${terms.guaranteed?100:terms.chance}%</button>`;
      return `<div class="sec spy-entry"><div class="spy-identity"><strong>${esc(dispName(id))}</strong><span>${esc(courtLabel(n.rank,id))}</span></div>
        <div class="spy-controls"><span class="spy-status">${status}</span><div class="spy-actions">${action}</div></div>
        ${spy?.lastText?'<div class="sheet-note">最近回报'+(Number.isInteger(spy.lastReport)?' · '+esc(turnDateLabel(spy.lastReport)):'')+'：'+esc(spy.lastText)+'</div>':''}</div>`;
    }).join('');
    return `<div class="sec"><div class="sec-cap">眼线</div><div class="sheet-note">现银 ${silver} 两。安插时付款，可能被拒；失败一次，下次成算加两成，连败三次后下次必成。成功后每三旬回报一次，风险通常每旬增加 5 个百分点（协助密用毒物后增 10 个百分点，不叠加）；败露将断线并损对方好感。</div></div>${rows||'<div class="sheet-note">暂无可安插眼线的人物。</div>'}`;
  },
  chamberIntelHtml(){
    const chief=chamberChief(),b=state.chamberIntel,p=chamberIntelCurrent(),c=CHAMBER_INTEL;
    if(!chief||!b?.told&&!p)return '';
    const phaseOK=phase==='FOCUS_SELECT';
    const name=esc(dispName(chief)),bond=chamberIntelBond(state,chief);
    const visit='<button class="btn btn-line" onclick="Game.visitChamberChief()" '+(!phaseOK||courtDetained()||npcVisitedThisXun(chief)||Number(state.energy)<focusEnergyCost('社交拜访')?'disabled':'')+'>拜访'+name+'</button>';
    let body='';
    if(chamberCurrent())body='<div class="sheet-note">你已收到今夜的传召。</div>';
    else if(!p)body='<div class="sheet-note">'+name+'好感 '+bond+' / '+c.chiefBond+' · 可拜访打点</div><div class="setbtns">'+visit+'</div>';
    else{
      const target=esc(p.target?dispName(p.target):'');
      body='<div class="sheet-note">'+name+'来话：'+(p.kind==='npc'?'陛下今夜原定去'+target+'处。':p.kind==='me'?'陛下今夜原定召你。':'陛下今夜暂不召人。')+'</div>';
      if(p.status==='attempted')body+='<div class="sheet-note">已递话 · 成算 '+p.chance+'% · 待旬末回音</div>';
      else if(p.status==='passed')body+='<div class="sheet-note">本旬不动声色。</div>';
      else if(p.kind==='npc'){
        const eligible=chamberIntelCanAct(),can=phaseOK&&eligible&&Number(state.energy)>=c.cost;
        if(eligible)body+='<div class="sheet-note">成算 '+chamberIntelChance(p.target)+'% · 精力 '+c.cost+' · 银两 0</div><div class="setbtns"><button class="btn btn-line" onclick="Game.actChamberIntel(\'attempt\')" '+(can?'':'disabled')+'>托内侍递话</button><button class="btn btn-line" onclick="Game.actChamberIntel(\'pass\')" '+(!phaseOK?'disabled':'')+'>不动声色</button></div>';
        else body+='<div class="sheet-note">本旬暂不能递话。</div>';
      }
      if(bond<c.chiefBond)body+='<div class="setbtns">'+visit+'</div>';
    }
    return '<section class="sec chamber-intel"><h2 class="sec-cap focus-section-title">御前消息</h2>'+body+'</section>';
  },
  nightIntentHtml(){ // 承宠：本旬争/候/避；结果在旬末结算，点结束本旬后弹出夜账
    const cur=nightIntentStatus(),mode=cur.mode;
    const unavailable=!!cur.issue||phase!=='FOCUS_SELECT';
    const canStrive=!unavailable&&!cur.strive;
    const opt=(m,label,desc,dis)=>`<button class="nightopt${mode===m?' on':''}" ${dis?'disabled':''} onclick="Game.setNightIntent('${m}')"><span class="no-main">${esc(label)}</span><span class="no-sub">${esc(desc)}</span></button>`;
    let status='尚未选择（默认静候）。';
    if(mode==='strive')status=`已递牌子${cur&&cur.paid?'，敬事房已打点':'，银两不足未打点'}。`;
    else if(mode==='avoid')status='已称病避宠。';
    else if(mode==='wait')status='本旬静候。';
    if(cur.submitted&&mode!=='strive')status+='本旬已递过牌子，恢复争取不再扣费。';
    const hint=cur.strive?cur.strive+'。':'';
    return this.chamberIntelHtml()+`<div class="sec"><div class="sec-cap">承宠 · 本旬打算</div>
      <div class="sheet-note" style="margin:0 0 6px">${esc(status)}${hint?'　'+esc(hint):''}</div>
      ${opt('strive','争取',cur.submitted?'本旬已递牌 · 不重复扣费':'精力 −'+NIGHT_PETITION_COST.energy+' · 银两 −'+NIGHT_PETITION_COST.silver+'（银两不足则只递牌子）',!canStrive||mode==='strive')}
      ${opt('wait','静候','不耗精力 · 听凭敬事房安排',unavailable)}
      ${opt('avoid','避宠','不耗精力 · 免争宠风险，宠爱可能缓跌',unavailable)}
      <div class="sheet-note" style="margin-top:6px">歇下后揭晓是否夜召；接到传召仍可辞召或只谈心。</div>
    </div>`;
  },
  nightLedgerHtml(){ // 状态页：只放主控自己的孕事与皇嗣（帝的侍寝只在旬末通报一句，不留记档）
    const p=state.pregnancy;
    let preg='';
    if(p){
      if(!p.confirmed)preg=`<div class="sheet-note">月信未至，晨起发闷；太医尚未请脉。</div>`;
      else{
        const m=Math.max(1,Math.min(10,Number(p.month)||1)),left=pregnancyTimeLeft(state,p);
        const envy=Array.isArray(p.envy)&&p.envy.length?`<div class="sheet-note">六宫生嫉：${p.envy.slice(0,4).map(x=>esc(dispName(x?.who||x))).join('、')}</div>`:'';
        preg=`<div class="meter m-cinnabar"><span class="meter-nm">孕期</span><span class="meter-track"><span class="meter-fill" style="width:${m*10}%"></span></span><span class="meter-v num">${m}/10</span></div><div class="itemrow"><span>胎象</span><span class="cnt">${esc(p.health||'平稳')} · ${esc(physicianLabel(state,hospitalPhysician(state,p.doctor)))}当值 · 约${left}旬后临盆</span></div>${envy}`;
      }
    }
    const mine=heirMine(state);
    const heirs=mine.map(h=>`<button class="itemrow" onclick="UI.goSheet('子女')"><span>${esc(h.gender)}${esc(h.name)}</span><span class="cnt">${heirAgeOf(h,state.turn)}岁${h.health==='偏弱'?' · 体弱':''}${heirFamilyRequest(h)?' · 有话想说':''} · 学识${Math.round(Number(h['学识'])||0)} 礼仪${Math.round(Number(h['礼仪'])||0)}</span><span class="go">教养›</span></button>`).join('');
    return `<div class="sec"><div class="sec-cap">孕事与皇嗣</div>
      ${preg||'<div class="sheet-note">尚无身孕。</div>'}
      ${heirs||'<div class="sheet-note">尚无子女。</div>'}
      ${mine.length?`<div class="setbtns"><button class="btn btn-line" onclick="UI.goSheet('子女')">庭院 · 子女</button></div>`:''}
    </div>`;
  },
  heirVisitScene(name,lines){
    const body=$('#actBody'),list=document.createElement('div');
    list.className='heir-visit';
    for(const line of lines)list.appendChild(Game.bubbleNode('npc',line.who,'',[line.act&&{act:line.act},line.text&&{text:line.text}]));
    $('#actTitle').textContent='探望 · '+name;
    body.replaceChildren(list);
    body.scrollTop=0;
    $('#actModal').classList.add('on');
  },
  heirFamilyActions(h,i){
    if(!heirCanLearn(h))return '';
    const request=heirFamilyRequest(h);
    const rows=heirFamilyActList(h).map(([k,a])=>{
      const why=heirFamilyStatus(h,k);
      return `<button class="npcrow heir-family-action" ${why?'disabled':''} onclick="Game.heirFamilyAction(${i},'${k}')">
        <span class="nr-main"><span class="nr-name">${a.label}</span>${why?`<span class="nr-role">${esc(why)}</span>`:''}</span>
        <span class="nr-rel num">精力 ${a.cost}</span></button>`;
    }).join('');
    return `<div class="heir-family"><div class="sec-cap">相伴</div>
      ${request?`<div class="heir-request"><span class="em">${esc(h.name)}</span> · ${esc(request.text.replace(h.name,''))}</div>`:''}
      ${rows}</div>`;
  },
  heirFamilyResult(h,label,flavor,deltas,kind){
    $('#actTitle').innerHTML=this.markHtml(esc(h.name+' · '+label));
    $('#actBody').innerHTML=this.markHtml(`<div class="heir-visit heir-family-result">
      ${kind==='garden'?'<div class="heir-garden-view" role="img" aria-label="御花园"></div>':''}
      <div class="heir-story">${esc(flavor).replace(/\n/g,'<br>')}</div>
      <div class="heir-result-deltas">${deltas.map(d=>`<div class="delta">${esc(d)}</div>`).join('')}</div></div>`);
    $('#actModal').classList.add('on');
  },
  heirGrowth(h,i,acts,stats){
    const g=h.growth||{},age=heirAgeOf(h,state.turn),visitor=heirVisitor(h);
    const stage=age<1?'婴儿期':age<3?'学步期':age<6?'幼年':age<13?'学龄期':'少年期';
    const choices=heirContacts(h).filter(id=>id!==visitor);
    const l=g.leaf,ready=heirLeafReady(h),resume=heirLeafAvailable(h);
    const canVisit=visitor&&g.lastVisit!==state.turn;
    const next=HEIR_ACTIONS.find(a=>a.min>age);
    const teachers=Object.entries(HEIR_TEACHERS).filter(([k,t])=>k!==h.teacher?.kind&&heirTeacherAge(t)<=age);
    const canHire=teachers.some(([,t])=>t.silver<=state.protagonist.silver);
    const leafHint=age>=6&&!l&&!ready?(h.teacher?.kind!=='scholar'?'想做叶谱，先请老翰林。':
      !g.lessons?'跟老翰林上一次「启蒙读书」，再来看看。':'做叶谱还需与同一位常客描过两回叶子。'):'';
    let story='';
    if(resume){
      story=`<button class="minibtn" onclick="Game.heirLeaf(${i})">续做叶谱 · ${esc(l.plan)}（学识 +${heirLeafGain(l)}，至多 100）</button>`;
    }else if(ready){
      story=`<details class="libgroup"><summary>听孩子说 · 一册叶谱</summary>
        <div class="sheet-note">老翰林把描了一半的叶子从字帖里取出来。「今日又少了两行字。往后还是专心临帖吧。」<br>
        ${esc(h.name)}捏着叶柄，小声问你。「可我跟${esc(visitor)}学了好些日子了。下一回，还能请她陪我做完这册叶谱吗？」</div>
        <div class="setbtns"><button class="minibtn" onclick="Game.heirLeaf(${i},true)">准她陪做</button>
        <button class="minibtn" onclick="Game.heirLeaf(${i},false)">不准她陪做</button></div></details>`;
    }
    return `<div class="heir-detail">
      <div class="heir-stage">${stage}　·　${esc(h.traits?.join('、')||'性情待察')}${h.health==='偏弱'?' · 体弱':''}</div>
      ${this.meter('亲密度',h.依赖||0,'m-ink')}
      ${this.heirFamilyActions(h,i)}
      ${story}
      ${acts}
      ${!acts&&HEIR_ACTIONS.some(a=>(a.k!=='bond'||age>12)&&age>=a.min&&(h[a.cap]||0)<100)?'<div class="heir-info">精力不足，歇息后再来。</div>':''}
      ${l&&!l.done&&!resume?`<div class="heir-info">${state.turn<=l.turn?'下旬可续做叶谱。':'原约的人眼下不在，叶谱暂搁。'}</div>`:''}
      ${canVisit?`<button class="minibtn" onclick="Game.heirVisit(${i})">请来探望</button>`:''}
      ${choices.length?`<details class="libgroup heir-picker"><summary>安排常来照看</summary>
        ${choices.map(id=>`<button class="itemrow" data-who="${escAttr(id)}" onclick="Game.heirVisit(${i},this.dataset.who)">准许${esc(id)}常来</button>`).join('')}</details>`:''}
      ${g.visitor?`<div class="heir-info">常来照看 · ${esc(visitor||g.visitor+'（暂不能来）')}${g.lastVisit===state.turn?' · 本旬已探望':''}
        <button class="minibtn" onclick="Game.heirVisit(${i},'')">停止常来</button></div>`:
        !choices.length?'<div class="heir-info">照看需相识的妃嫔。</div>':''}
      ${age>=3||h.teacher?`<div class="heir-info">师傅 · ${esc(h.teacher?.name||'尚未聘请')}
        ${canHire?`<button class="minibtn" onclick="UI.goSheet('择师',${i})">择师</button>`:teachers.length?' · 束脩至少 '+Math.min(...teachers.map(([,t])=>t.silver))+' 两':''}</div>`:''}
      ${next?`<div class="heir-info">${next.min} 岁可${age<3?'择师并开始':''}${next.label}。</div>`:''}
      ${leafHint?`<div class="heir-info">${leafHint}</div>`:''}
      ${heirNameConflict(h)?`<div class="heir-info">孩子与家人同名，可改一次。
        <button class="minibtn" onclick="Game.renameHeir(${i})">更名</button></div>`:''}
      <details class="libgroup"><summary>成长记录与属性</summary>
        ${stats}
        ${h.previousName?`<div class="heir-info">曾用名 · ${esc(h.previousName)}</div>`:''}
        ${l?`<div class="heir-info">${esc(l.summary)}<br>${esc(l.reply)}<br>${esc(l.result||'')}</div>`:''}
        <div class="heir-info">${g.parentVisits?'你已陪伴 '+g.parentVisits+' 回　':''}${g.lessons?'现任师傅已授课 '+g.lessons+' 回':''}</div>
        ${(g.visits||[]).map(v=>`<div class="heir-info">${esc(v.who)}探望过 ${v.count} 回</div>`).join('')}
        ${(g.notes||[]).slice().reverse().map(n=>`<div class="heir-info">第 ${n.turn} 旬 · ${esc(n.text)}</div>`).join('')}
      </details>
    </div>`;
  },
  sheetHeirs(index){ // 子女教养：旧入口可看全部，子女房只展开所选的孩子
    const mine=heirMine(state).filter(h=>index===undefined||state.heirs[index]===h);
    if(!mine.length)return `<div class="sec"><div class="sec-cap">子女</div><div class="sheet-note">尚无子女。</div></div>`;
    const blocks=mine.map(h=>{
      const i=(state.heirs||[]).indexOf(h);
      const tr=(Array.isArray(h.traits)&&h.traits.length)?h.traits.join('、'):'';
      const tinfo=h.teacher?`${esc(h.teacher.name)} · ${esc(h.teacher.label||'')}`:'未择师';
      const detail=index!==undefined&&heirCanLearn(h)&&phase==='FOCUS_SELECT';
      const acts=HEIR_ACTIONS.filter(a=>a.k!=='bond'||heirAgeOf(h,state.turn)>12).map(a=>{
        const {cost=0,capped,young,why}=heirLessonStatus(h,a);
        const ok=phase==='FOCUS_SELECT'&&!why;
        if(detail&&!ok)return '';
        return `<button class="npcrow" ${ok?'':'disabled style="opacity:.45"'} onclick="Game.trainHeir(${i},'${a.k}')">
          <span class="nr-main"><span class="nr-name">${a.label}</span><span class="nr-role">${capped?'已至顶':(young?`须 ${a.min} 岁`:`${a.cap} ${Number(h[a.cap])||0}/100`)}</span></span>
          <span class="nr-rel num">精力 ${cost}</span></button>`;
      }).join('');
      const stats=`${this.meter('学识',h['学识']||0,'m-indigo')}
        ${this.meter('礼仪',h['礼仪']||0,'m-gold')}
        ${this.meter('体魄',h['体魄']||0,'m-cinnabar')}
        ${this.meter('亲密度',h['依赖']||0,'m-ink')}`;
      const header=`<div class="sec-cap heir-name">${esc(h.name)} · ${esc(h.gender)} · ${heirAgeOf(h,state.turn)}岁</div>`;
      if(detail)return `<div class="sec">${header}${this.heirGrowth(h,i,acts,stats)}</div>`;
      return `<div class="sec">${header}
        <div class="itemrow"><span>性情</span><span class="cnt">${esc(tr||'—')}${h.health==='偏弱'?' · 体弱':''}</span></div>
        ${this.heirFamilyActions(h,i)}
        ${stats}
        <div class="itemrow"><span>师傅</span><span class="cnt">${tinfo}</span></div>
        <div class="setbtns"><button class="minibtn" ${!heirCanLearn(h)||heirAgeOf(h,state.turn)<3?'disabled':''} onclick="UI.goSheet('择师',${i})">择师${heirAgeOf(h,state.turn)<3?'（三岁起）':''}</button></div>
        ${acts}</div>`;
    }).join('');
    return blocks;
  },
  sheetHeirTeacher(i){ // 择师：三种师傅，束脩一次付清，此后同课多加一成
    const h=(state.heirs||[])[i];if(!h)return '';
    const silver=Number(state.protagonist.silver)||0;
    const rows=Object.keys(HEIR_TEACHERS).map(k=>{
      const t=HEIR_TEACHERS[k],on=!!(h.teacher&&h.teacher.kind===k),poor=silver<t.silver,young=heirAgeOf(h,state.turn)<heirTeacherAge(t);
      if(young&&!on)return '';
      return `<button class="npcrow" ${(on||poor||young||!heirCanLearn(h))?'disabled style="opacity:.45"':''} onclick="Game.setHeirTeacher(${i},'${k}')">
        <span class="nr-name">${esc(t.name)}</span><span class="nr-depth">${esc(t.label)} 进益 +1</span>
        <span class="nr-rel num">${on?'在任':t.silver+' 两'+(poor?' · 不足':'')}</span></button>`;
    }).join('');
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回${this.sheetStack.at(-1)==='子女详情'?'子女详情':'子女'}</button>
      <div class="sec"><div class="sec-cap">择师 · ${esc(h.gender)}${esc(h.name)}</div>
        ${rows}
        <div class="sheet-note">现有 ${silver} 两 · 束脩一次付清，换师另付。</div></div>`;
  },
  plotRow(p,adj){ // 要紧事一行：只留事名，真快到期才标旬数；整行可点
    if(!p||retiredDestinyId(p.id))return '';
    const left=plotTimeLeft(state,p);
    const cnt=left==null?'':left<0?`已逾期 ${-left} 旬`:left===0?'本旬截止':left<=2?`还剩 ${left} 旬`:'';
    return `<button class="itemrow" data-id="${escAttr(p.id)}" onclick="UI.goSheet('剧情详情',this.dataset.id)"><span>${esc(sceneNameNow(p.title,state))}</span>${cnt?`<span class="cnt"${left<=1?' data-urgent':''}>${cnt}</span>`:''}<span class="go">去办 ›</span></button>`;
  },
  sheetCourtCrisis(){
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    const c=courtCrisisActive(),old=state.courtCrisis?.last;
    if(!c)return back+(old?`<div class="sec"><div class="sec-cap">已了结</div><div class="sheet-note">${esc(old.text)}</div></div>`:'');
    const d=COURT_CRISIS_TYPES[c.kind],due=state.turn>=c.hearing;
    const account=c.struck?'太医已验出异状。气血已减 '+c.struck+' 点。'+(c.tended?'已请太医照看，病势没有恶化。':'可先安顿病情，也可先追查。'):(due?d.hearing:d.warning);
    const risk=c.struck?(c.tended?'已止住病势；不查证就不能追责。':'若不处置，病势还会加重。'):'若放着不办：'+d.harm+'。';
    const button=(act,title,disabled=false)=>`<button class="itemrow" onclick="Game.courtCrisisAction('${act}')" ${disabled?'disabled':''}><span>${esc(title)}</span><span class="go">›</span></button>`;
    return back+`<div class="sec"><div class="sec-cap">重案 · ${esc(d.title)}</div>
      <div class="sheet-note">${esc(account)}</div>
      ${c.insiderNotice?`<div class="sheet-note">${esc(c.insiderNotice)}</div>`:''}
      <div class="sheet-note">${esc(turnDateLabel(c.deadline-1)||'本旬')}结束前处置。${esc(risk)}</div></div>
      <div class="sec"><div class="sec-cap">取证 ${c.evidence.length} / 2</div>
      ${courtCrisisChecks(c).map(([label,cost,proof],i)=>c.evidence.includes(i)?`<div class="sheet-note">${esc(proof)}</div>`:button('check'+i,label+' · '+cost+' 精力',state.energy<cost)).join('')}
      ${c.evidence.length===2?button('answer',c.kind==='charge'?'呈证对质':'凭证叫停'):''}
      ${c.struck&&!c.tended?button('tend','请太医稳住病势 · 8 精力',state.energy<8):''}
      ${due&&c.evidence.length===1&&!c.struck?button('yield','先保全自己 · '+d.light):''}
      ${c.kind==='harm'&&!c.struck&&poisonGuard()?button('ward','用'+poisonGuard()+'挡一次'):''}</div>`;
  },
  sheetPlotDetail(id){ // 任务卡：任务名／类别·状态·截止／当前进展／下一步建议；份例案的本地动作也挂在这里
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    const p=(state.plots||[]).find(x=>String(x.id)===String(id));
    if(!p)return back+'<div class="sec"><div class="sheet-note">这条已不在账上。</div></div>';
    const now=xunSerial(state.time);
    const left=plotTimeLeft(state,p);
    if(p.stage==='进行中'&&p.factionId&&!p.rivalry&&isFactionPlanNote(p.note))
      return back+'<div class="sheet-note">尚无已知进展。</div>';
    if(p.stage==='已归档'||retiredDestinyId(p.id)){
      const status=p.stage==='已兑现'?'已了结':p.stage==='已作废'?'已作废':'已归档';
      return back+`<div class="sec" data-guide-page="已结案"><div class="nd-nm">${esc(p.title)}</div><div class="nd-rk">${status}</div></div>`;
    }
    const stageText=p.stage==='已兑现'?'已了结':(p.stage==='已作废'?'已作废':'进行中');
    const endShort=p.latest!=null?serialTimeText(p.latest).replace(/^.*?年/,''):'';
    const when=left!=null?(left<0?`已逾期 ${-left} 旬`:(left===0?'本旬截止':`${endShort||'本旬'}截止`)):(p.dueText?`${p.dueText}截止`:'不设期限');
    const supply=(state.schemes||[]).find(x=>x&&x.id===p.id&&x.supply&&x.clueAt<=now);
    const bucket=plotBucketOf(p,now);
    if(supply)return back+`<div class="sec" data-guide-page="${supply.done?'已结案':'份例案'}"><div class="nd-nm">${esc(p.title)}</div>
      <div class="nd-rk">${supply.done?'已结案':esc(when)}</div></div>`+this.supplyActionRows(supply,p);
    const active=!p.factionId&&activeScenePlot(state,p.id)===p;
    const cost=focusEnergyCost('宫务');
    let actions='';
    if(!active)actions='';
    else if(p.rivalry){
      const ref=rivalryMeeting(state,p,'a');
      const visit=side=>`<div class="setbtns"><button class="btn btn-line" data-id="${escAttr(p.id)}" onclick="Game.intervene(this.dataset.id,'${side}')" ${state.energy>=INTERVENE_ENERGY?'':'disabled'}>先问${esc(dispName(ref[side]))} · ${INTERVENE_ENERGY} 精力</button></div>`;
      actions=(ref?visit('a')+visit('b'):'<div class="sheet-note">双方眼下无法对谈。</div>')+
        '<div class="setbtns"><button class="btn btn-line" onclick="UI.sheetBack()">不插手，先观望</button></div>';
    }
    else if(p.rumor||bucket==='rumor')actions=`<div class="setbtns" style="margin-top:8px"><button class="btn btn-primary" data-id="${escAttr(p.id)}" onclick="Game.plotChase(this.dataset.id)">开始追查</button></div>
      <div class="setbtns"><button class="btn btn-line" data-id="${escAttr(p.id)}" onclick="Game.plotDefer(this.dataset.id)">暂不追查</button></div>`;
    else actions=`<div class="setbtns" style="margin-top:8px"><button class="btn btn-primary" data-id="${escAttr(p.id)}" onclick="Game.plotAct(this.dataset.id)">去办 · ${cost} 精力</button></div>
      <div class="setbtns"><button class="btn btn-line" data-id="${escAttr(p.id)}" onclick="Game.plotDefer(this.dataset.id)">暂不处理，承担后果</button></div>`;
    return back+`<div class="sec">
        <div class="nd-nm">${esc(p.title)}</div>
        <div class="nd-rk">${esc(PLOT_BUCKETS[bucket]||'')} · ${esc(stageText)} · ${esc(when)}</div>
      </div>
      <div class="sec"><div class="sec-cap">来龙去脉</div>
        <div class="sheet-note" style="margin:0;line-height:1.9;color:var(--ink)">${esc(p.goal||'尚无说明。')}</div>
        ${(p.tie||p.earliest!=null)?`<div class="sheet-note">${p.tie?`所系 ${esc(p.tie)}`:''}${(p.tie&&p.earliest!=null)?' · ':''}${p.earliest!=null?`起于 ${esc(serialTimeText(p.earliest))}`:''}</div>`:''}
      </div>
      <div class="sec"><div class="sec-cap">当前进展</div>
        <div class="sheet-note" style="margin:0;line-height:1.9;color:var(--ink)">${esc(p.note||'尚无进展。')}</div>
      </div>
      <div class="sec"><div class="sec-cap">下一步建议</div>
        <div class="sheet-note" style="margin:0;line-height:1.9;color:var(--ink)">${esc(p.next||'尚无。')}</div>
        ${!active?'':p.rivalry?'<div class="sheet-note" data-guide-page="两派争执">先找一方听听缘由，见面后再决定帮谁、劝和或告辞。双方都听见并回应了你的做法，才算插手。</div>':`<div class="sheet-note">也可在宫务·行事里自己安排。需交物时，当面说清原件与收取人，核对回执。</div>`}
        ${actions}
      </div>
      ${active?`<div class="setbtns"><button class="btn btn-line" data-id="${escAttr(p.id)}" onclick="UI.dropPlot(this.dataset.id)">与实情不符，作废此条</button></div>`:''}`;
  },
  supplyActionRows(sc,plot){
    const c=sc.supply,now=xunSerial(state.time);
    if(sc.done){
      return '<div class="sec"><div class="sec-cap">结案结果</div><div class="palace-card"><p class="sheet-note">'+esc((c.disposition&&c.resultText)||plot.note)+'</p></div></div>';
    }
    const {hearing,ready,canRequestOrder,next,stage}=supplyCaseProgress(sc,now);
    const button=(action,label,enabled=true,primary=false)=>`<div class="setbtns" style="margin-top:8px"><button type="button" class="btn ${primary?'btn-primary btn-paper':'btn-line'}" ${enabled&&phase==='FOCUS_SELECT'?'':'disabled'} data-id="${escAttr(sc.id)}" onclick="Game.supplyCaseAction('${action}',this.dataset.id)">${esc(label)}</button></div>`;
    const row=(name,status)=>`<div class="itemrow"><span>${esc(name)}</span><span class="cnt">${esc(status)}</span></div>`;
    const has=name=>guardOn(name,state);
    const cost=SUPPLY_EVIDENCE_COST;
    const enough=state.energy>=cost;
    const leads=!c.lead&&!c.ledger;
    const witness=c.ledger&&!c.witness;
    const doneCount=[c.ledger,c.witness,c.order].filter(Boolean).length;
    const officeActs=Object.entries(officeEvidenceActions(sc));
    const options=[
      ['clear','提交副册 · 当面自辩',c.ledger,'需：副册','说清两册出入可洗清嫌疑（不追究对方）。','尚缺库房副册'],
      ['peace','私下对质 · 谈撤告',c.ledger&&c.witness,'需：副册 + 证词','谈成撤告可得对方把柄、忌惮 +2。','尚缺副册或经手人证词'],
      ['expose','当众对证 · 追问授意者',c.ledger&&c.witness&&c.order,'需：三证齐备','坐实授意者可接管份例核查权、忌惮 +7。','尚缺副册、证词或传令存根']
    ].map(([action,label,hasProof,req,outcome,missing])=>{
      const canRun=!!hasProof&&hearing&&c.hearingAttemptTurn!==(state.turn||0);
      const statusText=c.hearingAttemptTurn===(state.turn||0)?'本旬已对证':hasProof?(hearing?'可开启':serialTimeText(sc.fireAt)+'起可办'):missing;
      return `<div class="palace-card${canRun?' is-ready':''}">
        ${row(req,statusText)}
        <p class="sheet-note">${esc(outcome)}</p>
        ${button(action,label,canRun,canRun&&action==='expose')}</div>`;
    }).join('');
    return `<div class="sec"><div class="sec-cap">案情与凭据 · ${esc(stage)}</div>
      <div class="palace-card${c.penalty?' is-warn':''}">
        ${row('异常所在','领用簿多记一笔你未领过的绸缎')}
        ${row('逾期后果',c.penalty?'已'+supplyHoldText(state)+'，再逾期败诉':'将'+supplyHoldText(state)+'（留一旬申辩）')}
        ${row('凭据进度',`已齐 ${doneCount} / 3`)}
        ${row('库房副册',c.ledger?'已核对押记':c.lead?'已有收存线索':'待查')}
        ${row('经手人证词',c.witness?'已签字':'待取')}
        ${row('传令存根',c.order?'已核实 · '+dispName(sc.who):c.orderDue!=null?(ready?'已送到，待查验':serialTimeText(c.orderDue)+'送到'):'待调取')}
        ${row('对证日期',c.hearingAttemptTurn===(state.turn||0)?'本旬已办':hearing?'本旬可办':serialTimeText(sc.fireAt)+'起')}
        ${c.resultText?`<div class="palace-status" role="status">${esc(c.resultText)}</div>`:''}
      </div></div>
      <div class="sec"><div class="sec-cap">当前可办</div><div class="sheet-note">${esc(next)}</div>
      ${officeActs.length?`<div class="palace-card is-ready">${row('凭份例核查权','可免费调册传人或直接复核')}${officeActs.map(([a,t])=>button(a,t,true,true)).join('')}</div>`:''}
      ${!c.ledger?button('ledger',c.lead?'取库房副册 · 免费':`查库房副册 · ${cost} 精力`,c.lead||enough):''}
      ${leads&&state.familyHouse?.lead&&(state.familyHouse.outsideLeadFor==null||state.familyHouse.outsideLeadFor===sc.id)?button('family',state.familyHouse.leadFrom?'按宫外所得线索查副册 · 免费':'按家书中的线索查副册 · 免费'):''}
      ${leads&&state.protagonist.maids?.length?button('maid',`吩咐宫女打听副册 · ${MAID_TALK_COST} 精力`,state.energy>=MAID_TALK_COST):''}
      ${leads&&state.hospital?.case?.stage==='closed'?button('hospital','沿药房错旬簿清单找副册 · 免费'):''}
      ${leads&&has('读心笺')?button('read','用读心笺 · 查经手人的疑点'):''}
      ${witness?button('witness',`请经手人作证 · ${cost} 精力`,enough):''}
      ${witness&&has('邂逅笺')?button('meet','用邂逅笺 · 约见经手人'):''}
      ${c.witness&&!c.order&&c.orderDue==null?button('requestOrder',`调取传令存根 · ${cost} 精力 · 下旬到`,enough&&canRequestOrder):''}
      ${c.witness&&!c.order&&ready?button('readOrder','查验传令存根 · 免费',true,true):''}
      ${hearing&&!c.penalty&&!c.protected&&guardOn('免罪金牌（小）')?button('guard','用免罪金牌 · 延后处分'):''}
      ${hearing&&!c.penalty&&!c.protected&&!c.ledger?button('plead','先答话 · 保留申辩机会'):''}</div>
      <div class="sec"><div class="sec-cap">对证结案</div><div class="sheet-note">${c.hearingAttemptTurn===(state.turn||0)?'本旬已对证，若尚未逾期，下旬可再议。':'备齐对应凭据后进入当面对话，凭据让你开口，还须当面把话说清。'}</div>${options}</div>
      <div class="setbtns"><button class="btn btn-line" data-id="${escAttr(sc.id)}" onclick="Game.plotDefer(this.dataset.id)">暂不处理</button></div>`;
  },
  dropPlot(id){ // 玩家自行作废一条剧情账：模型硬编出来的主线、与标题不符的旧条目，不必留着膈应自己
    const p=activeScenePlot(state,id);
    if(!p||p.factionId||phase!=='FOCUS_SELECT')return;
    if(!confirm(`作废「${p.title}」？作废后不再出现在「要紧事」与到期裁决里。`))return;
    p.stage='已作废';p.touch=xunSerial(state.time);
    const meta=ensurePlotMeta();meta.ackedMain=(Array.isArray(meta.ackedMain)?meta.ackedMain:[]).concat([p.id]); // 玩家自己作废的，不再弹「主线了结」
    chronicleAdd(`${PLOT_BUCKETS[plotBucketOf(p)]}「${p.title}」：由你自行作罢`);
    syncActionState();UI.updateStatusbar();
    toast('已作废');
    this.sheetBack();
  },
  destinyFold(cap,body){
    return '<details class="sec destiny-fold"><summary class="sec-cap">'+cap+'<span class="fold"></span></summary>'+body+'</details>';
  },
  sheetDestiny(){return typeof LifeEndingUI!=='undefined'?LifeEndingUI.directory(state):''},
  palaceWork(){
    const now=xunSerial(state.time);
    const visibleCases=new Set((state.schemes||[]).filter(sc=>sc?.supply&&!sc.done&&sc.clueAt<=now).map(sc=>sc.id));
    const plots=activePlots(state).filter(p=>!p.factionId&&(!p.schemeId||visibleCases.has(p.schemeId)));
    const house=state.familyHouse;
    const letters=familyLetters(house).filter(({record})=>!record.resolved&&(state.turn||0)>=record.letterAt);
    const mail=(house?.mail||[]).filter(m=>typeof OutsideTalk!=='undefined'?OutsideTalk.visible(house,m):
      house.people[m.contact]&&!m.rejected&&!m.read);
    const audit=state.officeAudit?.status==='waiting'?state.officeAudit:null;
    const short=state.allowance?.shortfall;
    const shortage=short?.status==='pending'&&now<=short.due?short:null;
    const hospital=state.hospital;
    const openHospitalCase=hospital?.case?.stage!=='closed'?hospital?.case:null;
    const review=hospital?.review;
    return {now,plots,house,letters,mail,audit,shortage,openHospitalCase,review};
  },
  questLedgerHtml(){ // 待办集中展示，紧急事项优先
    const adj=plotUrgency(); // 只读判定：面板不掷骰、不改账
    const idOf=o=>String(o&&o.id);
    const over=new Set((adj.overdue||[]).map(idOf)),soon=new Set((adj.due||[]).map(idOf)),stale=new Set((adj.stale||[]).map(idOf));
    const rank=p=>over.has(String(p.id))?0:soon.has(String(p.id))?1:stale.has(String(p.id))?2:3;
    const {now,plots,house,letters,mail,audit,shortage,openHospitalCase,review}=this.palaceWork();
    const active=plots.filter(p=>p.schemeId||activeScenePlot(state,p.id)===p&&(!p.rivalry||rivalryMeeting(state,p,'a'))).sort((a,b)=>rank(a)-rank(b));
    const groups={urgent:[],doing:[],long:[],rumor:[]};
    for(const p of active)groups[plotBucketOf(p,now)].push(p);
    const rowsOf=k=>groups[k].map(p=>this.plotRow(p,adj)).join('');
    const pStale=new Set(adj.pendStale||[]);
    const pending=(state.pending||[]).filter(x=>pendingNeedsAction(x,state));
    const pendingRow=item=>{
      const {title,status,care}=pendingLedgerRow(item,state,pStale.has(item));
      const go=care?"UI.goSheet('太医院')":`UI.goSheet('待办详情','${pendingKey(item)}')`;
      return `<button class="itemrow" onclick="${go}"><span>${esc(title)}</span><span class="cnt">${esc(status)}</span><span class="go">${item.unverifiedOrder?'移出待办':'去办'} ›</span></button>`;
    };
    const pend=pending.map(pendingRow).join('');
    const auditRow=audit&&now>=audit.due?`<button class="itemrow" onclick="Game.goOfficeAudit()"><span>内务府核查</span>
      <span class="cnt">可听回话</span><span class="go">去办 ›</span></button>`:'';
    const shortRow=shortage?`<button class="itemrow" onclick="Game.goAllowanceRegister()"><span>份例少发</span>
      <span class="cnt">${esc(shortage.name)} × 1 待核对</span><span class="go">去办 ›</span></button>`:'';
    const letter=house?familyLetter(house):null;
    const familyRow=(title,tag,onclick='Game.openFamily()')=>`<button class="itemrow" onclick="${onclick}"><span>${esc(title)}</span><span class="cnt">${esc(tag)}</span><span class="go">去办 ›</span></button>`;
    const familyRows=letters.filter(({record})=>record===letter?.record&&!record.reply)
      .map(({key,record,story})=>familyRow('家书 · '+story.title,'待回复',`Game.openFamily('${key}')`)).join('')
      +mail.filter(m=>m.arrived&&(!m.read||['open','later'].includes(m.ask?.status))).map(m=>{
        if(m.outside&&typeof OutsideTalk!=='undefined')return OutsideTalk.ledger(m,familyRow);
        const person=house.people[m.contact];
        const i=house.mail.indexOf(m);
        return familyRow(person.name+'来信','待拆阅',`Game.readFamilyMail(${i})`);
      }).join('');
    const hospitalRows=(openHospitalCase?`<button class="itemrow" onclick="UI.goSheet(HOSPITAL_CASE.title)"><span>${HOSPITAL_CASE.title}</span><span class="cnt">${this.hospitalCaseStatus(openHospitalCase)}</span><span class="go">去办 ›</span></button>`:'')
      +(review&&!review.done&&state.turn>=review.due?`<button class="itemrow" onclick="UI.goSheet('太医院')"><span>${esc(review.title)}</span><span class="cnt">已到期</span><span class="go">去办 ›</span></button>`:'');
    const approach=currentFactionApproach();
    const appeal=approach?`<button class="itemrow" onclick="UI.goSheet('待办详情','faction-approach')"><span>${esc(dispName(approach.npc))}私下递话</span><span class="cnt">愿来投靠</span><span class="go">去办 ›</span></button>`:'';
    const severe=courtCrisisActive();
    const crisisRow=severe?`<button class="itemrow" onclick="Game.openCourtCrisis()"><span>重案 · ${esc(COURT_CRISIS_TYPES[severe.kind].title)}</span><span class="cnt">${esc(turnDateLabel(severe.deadline-1)||'本旬')}前处置 · 去办 ›</span></button>`:'';
    const socialRows=typeof SocialVisits!=='undefined'?SocialVisits.ledger(state,xunChoices().map(r=>r.key)):'';
    const body=crisisRow+this.promiseRow()+this.xunChoiceRows()+this.chanceRow()+(typeof RomanceTalk!=='undefined'?RomanceTalk.ledger(true):'')+rowsOf('urgent')+pend+familyRows+hospitalRows+auditRow+shortRow+rowsOf('doing')+socialRows+appeal+rowsOf('rumor')+rowsOf('long');
    return '<section class="focus-group"><h3 class="focus-group-title">待办</h3>'+(body||'<div class="sheet-note">暂无待办。</div>')+'</section>';
  },
  questCaseArchiveHtml(){
    const closedCases=(state.schemes||[]).filter(sc=>sc?.supply&&sc.done&&sc.clueShown&&state.plots?.some(p=>p.id===sc.id)).slice(-6).reverse();
    return closedCases.length?`<details class="sec"><summary>已结份例案</summary>
      ${closedCases.map(sc=>`<button class="itemrow" data-id="${escAttr(sc.id)}" onclick="UI.goSheet('剧情详情',this.dataset.id)"><span>份例账上的栽赃</span><span class="cnt">第 ${xunNoOf(sc.resolvedTurn)} 旬结案</span><span class="go">详情 ›</span></button>`).join('')}</details>`:'';
  },
  courtIntelHtml(){
    const rows=courtIntelRows().filter(r=>courtIntelById(r.id)===r&&courtIntelShape(r)&&!courtIntelObservation(r)).reverse();
    const active=rows.filter(r=>!r.closed&&!r.archived),archived=rows.filter(r=>r.closed||r.archived);
    const render=r=>`<button class="itemrow" data-id="${escAttr(r.id)}" onclick="UI.goSheet('情报详情',this.dataset.id)">
        <span style="flex:1;min-width:0;overflow-wrap:anywhere"><strong>${esc(r.title)}</strong><br>${esc(r.report)}</span>
        <span class="cnt">${r.closed?'已查结':r.archived?'已搁置':(r.found.length||Object.values(r.partial||{}).some(x=>x.length))?'可续查':'未查'}</span></button>`;
    return '<div class="sec"><div class="sec-cap">待查情报 · '+active.length+'</div>'+
      (active.map(render).join('')||'<div class="sheet-note">暂无待查情报。</div>')+'</div>'+
      (archived.length?`<details class="sec"><summary class="sec-cap">已归档 · ${archived.length}</summary>${archived.map(render).join('')}</details>`:'');
  },
  sheetCourtIntel(id){
    const r=courtIntelById(id),back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回情报</button>';
    if(!r||!courtIntelShape(r))return back+'<div class="sheet-note">情报已不在册或凭据不全。</div>';
    if(courtIntelObservation(r))return back+`<div class="sec"><div class="nd-nm">${esc(dispName(r.suspect))} · 眼线见闻</div><div class="sheet-note">${esc(r.report)}</div><div class="sheet-note">仅供知悉，没有可追查的线索。</div></div>`;
    const archive=r.closed?'':`<button type="button" class="btn btn-line" data-id="${escAttr(r.id)}" onclick="Game.shelveCourtIntel(this.dataset.id)">${r.archived?'恢复追查':'先不查 · 归档'}</button>`;
    if(!courtIntelBasis(r))return back+'<div class="sec"><div class="nd-nm">'+esc(r.title)+'</div><div class="sheet-note">'+esc(r.report)+'</div><p>旧案凭据不全，暂无法查实。</p></div>'+archive;
    if(r.source==='spy'&&(r.spyInvestigation||!r.closed)){
      const result=r.spyInvestigation,ok=!!courtIntelInquiry(r,r.steps.find(step=>!r.found.includes(step.id)));
      return back+`<div class="sec"><div class="nd-nm">${esc(r.title)}</div><div class="sheet-note">${esc(r.report)}</div></div>
        <div class="sec spy-direct-intel">${result?`<div class="sec-cap">查证结果</div><div class="sheet-note">${esc(result.story)}</div><div class="sheet-note">${esc(result.summary)}</div>`:
        r.archived?'':`<div class="sheet-note">查证成算 ${SPY_INVESTIGATION_CHANCE}% · 查实后有机会获得把柄</div><button class="itemrow" data-id="${escAttr(r.id)}" onclick="Game.openCourtIntel(this.dataset.id)" ${!ok||phase!=='FOCUS_SELECT'?'disabled':''}><span>去查</span><span class="cnt">›</span></button>`}</div>
        ${archive}`;
    }
    const steps=r.steps.map(step=>{
      const inquiry=courtIntelInquiry(r,step),privateSpy=r.source==='spy';
      const name=privateSpy?'托亲信暗查':esc(dispName(step.who));
      if(r.found.includes(step.id))return `<div class="sheet-note">${privateSpy?'暗查所得':name}：${esc(courtIntelEvidenceText(r,step))}</div>`;
      if(r.closed||r.archived)return '';
      if(step.id==='letter'&&courtLetterHeld(r))return `<button class="itemrow" data-id="${escAttr(r.id)}" onclick="Game.readCourtLetter(this.dataset.id)"><span>查看原信</span><span class="cnt">已到手</span></button>`;
      const ok=!!inquiry;
      const partial=r.partial?.[step.id]||[];
      return (partial.length?`<div class="sheet-note">已问到：${esc(partial.join(' '))}</div>`:'')+`<button class="itemrow" data-id="${escAttr(r.id)}" data-step="${escAttr(step.id)}" onclick="Game.openCourtIntel(this.dataset.id,this.dataset.step)" ${!ok||phase!=='FOCUS_SELECT'?'disabled':''}><span>${name}${inquiry?.lead?'<br>'+esc(inquiry.lead):''}</span><span class="cnt">${ok?'去查 ›':'暂无法追查'}</span></button>`;
    }).join('');
    return back+`<div class="sec"><div class="nd-nm">${esc(r.title)}</div><div class="sheet-note">${esc(r.report)}</div></div>
      <div class="sec"><div class="sec-cap">追查进展</div>${steps}${r.closed?'<div class="sheet-note">'+(r.awarded?'已取得把柄。':'已查结，未形成把柄。')+'</div>':''}</div>
      ${r.seatRuling?`<p class="sheet-note">${esc(r.seatRuling)}</p>`:canReviewSeats(r)?`<button class="itemrow" data-id="${escAttr(r.id)}" onclick="Game.ruleOnSeats(this.dataset.id)">复原席签 · 撤经手资格</button>`:''}
      ${archive}`;
  },
  gongLeveragesHtml(){
    const names=leverageChoiceNames(state);
    const items=spyLeverageRows().filter(x=>x?.id&&spyLeverageByKey(pendingKey(x))===x).sort((a,b)=>(b.createdTurn||0)-(a.createdTurn||0));
    const list=items.map(item=>{
      const {npc,goal,level,forgery}=item.spyLeverage;
      const title=names.get(npc)||dispName(npc);
      const evidence=leverageEvidenceRows(item);
      const subject=!level&&!evidence.length?item.spyLeverage.fact.slice(0,32):item.t||forgery?.title||'把柄';
      return `<button type="button" class="itemrow" data-key="${escAttr(pendingKey(item))}" onclick="UI.goSheet('把柄详情',this.dataset.key)">
        <span style="flex:1;min-width:0;overflow-wrap:anywhere"><strong>${esc(title)}</strong><br>${esc(subject)}</span><span class="cnt">证据 ${evidence.length}/${LEVERAGE_EVIDENCE_LIMIT} · ${level?['','一级','二级','三级'][level]:goal?'可续演':'查看'}${forgery?' · 伪造':item.discoverySource?' · '+esc(item.discoverySource):''}</span></button>`;
    }).join('');
    return `<div class="sec"><div class="sec-cap">把柄 · ${items.length}</div><div class="sheet-note">眼线查实、御花园亲见、读心窥得和伪造的把柄都收在这里。读心所见可作试探，不能拿去御前定案。</div>
      <div class="setbtns"><button type="button" class="btn btn-line" onclick="UI.goSheet('伪造把柄')">伪造把柄</button></div>
      ${list||'<div class="sheet-note">暂未掌握把柄。</div>'}</div>`;
  },
  sheetForgeLeverage(){
    const wisdom=wisdomOf(state);
    const names=leverageChoiceNames(state);
    const targets=[...names.keys()]
      .sort((a,b)=>rankScoreOf(state.npcs[b].rank)-rankScoreOf(state.npcs[a].rank));
    const {used,available}=forgeryTierState(state,1);
    const unavailable=phase!=='FOCUS_SELECT'||!targets.length||!available;
    const rows=[1,2].map(level=>{
      const tier=forgeryTierState(state,level),{locked,tooTired}=tier;
      const name=level===1?'一级':'二级';
      return `<label class="itemrow"><span><input type="radio" name="forgeTier" value="${level}" required ${unavailable||locked||tooTired?'disabled':''}> ${name}</span>
        <span class="cnt">慧心 ${tier.wisdom} · 精力 −${tier.cost}${locked?' · 未解锁':tooTired?' · 精力不足':''}</span></label>`;
    }).join('');
    return `<button type="button" class="backbtn" onclick="UI.sheetBack()">◀ 返回把柄</button>
      <form class="sec" id="forgeLeverageForm" onsubmit="event.preventDefault();Game.submitForgedLeverage(this)" oninput="Game.forgeLeverageDraftChanged(this)" onchange="Game.forgeLeverageDraftChanged(this)">
        <div class="sec-cap">伪造把柄</div><div class="itemrow"><span>慧心</span><span class="cnt">${wisdom}</span></div>
        <label class="sheet-note" for="forgeTarget">伪造对象</label>
        <div class="leverage-goal-select"><select id="forgeTarget" name="target" class="leverage-goal-choice" required ${unavailable?'disabled':''}>
          <option value="" disabled selected>选择对象</option>${targets.map(id=>`<option value="${escAttr(id)}">${esc(names.get(id))}</option>`).join('')}</select></div>
        <fieldset style="border:0;margin:0;padding:0;min-width:0"><legend class="sheet-note">把柄等级</legend>${rows}</fieldset>
        <div id="forgeDraftFields" hidden>
        <label class="sheet-note" for="forgeText">把柄内容</label>
        <textarea id="forgeText" name="text" class="craftinsp" rows="4" style="font-size:16px" required minlength="${FORGED_LEVERAGE_TEXT_MIN}" maxlength="${FORGED_LEVERAGE_TEXT_MAX}"
          placeholder="写下你伪造的物件和它声称发生的事。" ${unavailable?'disabled':''}></textarea>
        <div class="workshop-draft-tools"><button type="button" id="forgeDraftSuggest" class="chat-tool" onclick="Game.suggestForgedLeverage(this.form)" ${unavailable?'disabled':''}>AI 帮我写</button>
          <span id="forgeDraftStatus" class="sheet-note" role="status"></span></div>
        </div>
        <div class="sheet-note">${used?'本旬已伪造过一件。':'伪件用于布局时有败露风险，不能当作真证。'}</div>
        <button type="submit" class="btn btn-primary btn-paper" ${unavailable?'disabled':''}>伪造</button>
      </form>`;
  },
  pendingIntrigueGoal(){
    const id=$('#intrigueGoalChoice')?.value;
    if(id==='bond')return {id,ally:$('#layoutAlly')?.value||''};
    const text=id==='custom'||id==='help'?$('#intrigueGoal')?.value||'':'';
    return id==='custom'?{id,text,effect:$('#layoutCustomEffect')?.value||'story'}:{id,text};
  },
  updateLeverageGoal(key,focus=false){
    const selected=this.pendingIntrigueGoal();
    const item=spyLeverageByKey(key),wrap=$('#intrigueCustom'),input=$('#intrigueGoal'),hint=$('#intrigueChance');
    if(!item||!wrap||!input||!hint)return;
    const needsText=selected.id==='custom'||selected.id==='help';
    wrap.hidden=!needsText;
    if(focus&&needsText){input.placeholder=selected.id==='help'?'例如：替我取回留在值房的花帖':'例如：让她撤回对晚晴的指控';input.focus()}
    const picker=$('#layoutAllyLabel'),preview=$('#layoutPreview'),effect=$('#layoutEffectLabel');
    if(effect){
      effect.hidden=selected.id!=='custom';
      if(effect.hidden&&$('#layoutCustomEffect'))$('#layoutCustomEffect').value='story';
    }
    if(picker)picker.hidden=selected.id!=='bond';
    if(preview)preview.textContent=this.layoutGoalPreview(item,selected);
    this._leverageDraft={owner:state,key,id:selected.id,text:input.value,ally:selected.ally,effect:selected.effect};
    hint.textContent=layoutOdds(item)+'%';
  },
  leverageGoalHtml(item,key,names=leverageChoiceNames(state)){
    const goal=item.spyLeverage.goal,partner=layoutPartner(state,item);
    const draft=this._leverageDraft?.owner===state&&this._leverageDraft.key===key?this._leverageDraft:null;
    const id=draft?.id||'';
    const text=draft?.text||'';
    const effect=draft?.effect||'story';
    const allies=layoutAllies(state,item.spyLeverage.npc,'player'),tier=layoutTier(item.spyLeverage.level);
    const choices=Object.entries(LEVERAGE_GOAL_PRESETS).filter(([k])=>k!=='bond'||allies.length);
    const needsText=id==='help'||id==='custom';
    return `<div class="sec"><div class="sec-cap" data-leverage-goals>这场要办成什么</div>
      <div class="leverage-goal-select">
        <select id="intrigueGoalChoice" class="leverage-goal-choice" aria-label="选布局目的" data-key="${escAttr(key)}" onchange="UI.updateLeverageGoal(this.dataset.key,true)">
          <option value="" disabled ${!id?'selected':''}>选择目的</option>
          ${choices.map(([value,label])=>`<option value="${value}" ${id===value?'selected':''}>${esc(label)}</option>`).join('')}
        </select>
      </div>
      <label class="sheet-note" id="layoutAllyLabel" ${id==='bond'?'':'hidden'}>离间谁
        <span class="leverage-goal-select"><select id="layoutAlly" class="leverage-goal-choice" data-key="${escAttr(key)}" onchange="UI.updateLeverageGoal(this.dataset.key)">
          <option value="">${allies.length?'选择同派或已知盟友':'尚无合适人选'}</option>
          ${allies.map(k=>`<option value="${escAttr(k)}" ${draft?.ally===k?'selected':''}>${esc(names.get(k)||npcLifeName(k))}</option>`).join('')}
        </select></span>
      </label>
      <div id="intrigueCustom" ${needsText?'':'hidden'}><input id="intrigueGoal" class="inp" aria-label="写明布局目的" maxlength="48"
       value="${escAttr(text)}" placeholder="${id==='help'?'例如：替我取回留在值房的花帖':'例如：让她撤回对晚晴的指控'}" data-key="${escAttr(key)}" oninput="UI.updateLeverageGoal(this.dataset.key)"></div>
      <label class="sheet-note" id="layoutEffectLabel" ${id==='custom'?'':'hidden'}>得手效果
        <span class="leverage-goal-select"><select id="layoutCustomEffect" class="leverage-goal-choice" aria-label="自定义得手效果"
          data-key="${escAttr(key)}" onchange="UI.updateLeverageGoal(this.dataset.key)">
          ${CUSTOM_LAYOUT_EFFECTS.map(k=>`<option value="${k}" ${effect===k?'selected':''}>${k==='story'?'只记所求之事':esc(LEVERAGE_GOAL_PRESETS[k])}</option>`).join('')}
        </select></span>
      </label>
      <div class="itemrow"><span>施压成算</span><span class="cnt" id="intrigueChance" aria-live="polite">${layoutOdds(item)}%</span></div>
      ${partner?`<p class="sheet-note" data-bond-partner>${esc(npcLifeName(partner.npc))}应过此事。成算暂按她出力估计，她若改口，结案时会少至多 ${LAYOUT_RULES.aid[0]} 个百分点。</p>`:''}
      <div class="case-risk" id="layoutPreview" role="status">${esc(this.layoutGoalPreview(item,{id,text,effect,ally:draft?.ally}))}</div>
      <p class="sheet-note">对方的才华、位份与忌惮会影响成算。每条不同的旁证 +${LAYOUT_RULES.proof} 个百分点，最高 ${100-LAYOUT_RULES.min}%。</p>
      ${goal?`<p class="sheet-note">上次目的：${esc(goal)}</p>`:''}
      <p class="sheet-note">被反制时，对方忌惮 +${tier.gain}，你的忌惮 −${tier.gain}。点「布局」即结算，成败都消耗把柄，对方对你的好感 −${LAYOUT_RULES.goodwill}。</p></div>`;
  },
  leverageEvidenceHtml(item,key){
    const evidence=leverageEvidenceRows(item),left=LEVERAGE_EVIDENCE_LIMIT-leverageEvidenceAttempts(item);
    const job=item.evidenceAssignment;
    const locked=phase!=='FOCUS_SELECT'||!!disguiseActive(state)||!eligibleForgeryTarget(state,item.spyLeverage?.npc);
    const canSearch=!locked&&!job&&left>0&&evidence.length<LEVERAGE_EVIDENCE_LIMIT;
    const maidChoices=leverageEvidenceMaids(state).sort((a,b)=>servantWisdomValue(b.sv,b.id)-servantWisdomValue(a.sv,a.id));
    const keyAttr=escAttr(key);
    const evidenceList=evidence.map(x=>`<div class="itemrow"><span>${esc(x.title)}</span></div>`).join('');
    const ask=maidChoices.map(({id,n,sv})=>`<button type="button" class="itemrow" data-key="${keyAttr}" data-maid="${escAttr(id)}" onclick="Game.gatherLeverageEvidence(this.dataset.key,this.dataset.maid)"><span>${esc(n.name||id)}</span><span class="cnt">慧心 ${servantWisdomValue(sv,id)} · ${leverageEvidenceChance(servantWisdomValue(sv,id))}%</span></button>`).join('');
    const message=job?'已派'+job.name+'，下旬在「本旬新鲜事」听回话。':evidence.length>=LEVERAGE_EVIDENCE_LIMIT?'证据已齐。':left<=0?'本案查证机会已用完。':'';
    return `<div class="sec"><div class="sec-cap">证据 ${evidence.length}/${LEVERAGE_EVIDENCE_LIMIT}</div>
      ${evidenceList||'<p class="sheet-note">还没有旁证。</p>'}

      ${message?`<p class="sheet-note">${esc(message)}</p>`:''}
      ${canSearch?`<button type="button" class="itemrow" data-key="${keyAttr}" onclick="Game.gatherLeverageEvidence(this.dataset.key)" ${courtDetained(state)||state.energy<LEVERAGE_EVIDENCE_COST?'disabled':''}><span>亲往查证 · ${LEVERAGE_EVIDENCE_COST} 精力</span><span class="cnt">${leverageEvidenceChance(wisdomOf(state))}%</span></button>
        <details class="sec"><summary class="sheet-note">派宫人查证 · 下旬回报</summary>${ask||'<p class="sheet-note">暂无可派的宫女或姑姑。</p>'}</details>`:''}</div>`;
  },
  sheetLeverageDetail(key){
    const item=spyLeverageByKey(key),back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回把柄</button>';
    if(!item)return back+'<div class="sheet-note">这条把柄已不在册。</div>';
      const {npc,fact,level,forgery}=item.spyLeverage,names=leverageChoiceNames(state);
      return back+`<div class="sec"><div class="nd-nm">${esc('把柄 · '+(names.get(npc)||dispName(npc)))}</div><div class="nd-rk">${level?['','一级把柄','二级把柄','三级把柄'][level]:'旧档把柄'} · ${esc(dispName(npc))}</div></div>
        <div class="sec"><div class="sec-cap">${forgery?'伪造之物':item.discoverySource?esc(item.discoverySource):level?'已核实的证据':'眼线所见'}</div><div class="sheet-note">${esc(fact)}<br>${forgery?'成色 '+forgery.quality+'／100 · 亮出后可能败露。':item.discoverySource==='读心笺'?'心中隐秘可作试探，不能当作御前证据。':level?'取证不等于裁断。':'这是你掌握的见闻，不等于已经当众查实。'}</div></div>
        ${canPetitionQueen(state,item)?`<div class="sec"><div class="sheet-note">以贵妃或皇贵妃之身请废皇后，须亲自呈证。帝未裁断，把柄仍可再用。若遭反击，按原等级结算。</div>
          <button class="minibtn" data-petition data-key="${escAttr(key)}" onclick="Game.pendingIntrigue(this.dataset.key,{id:'deposeQueen'})" ${phase!=='FOCUS_SELECT'||courtDetained()||disguiseActive(state)?'disabled':''}>入御书房请废皇后</button></div>`:''}
        ${this.leverageGoalHtml(item,key,names)}
        ${this.leverageEvidenceHtml(item,key)}
        ${item.note?`<div class="sec"><div class="sec-cap">上一场进展</div><div class="sheet-note">${esc(item.note)}</div></div>`:''}
        <div class="setbtns"><button class="btn btn-primary" ${phase!=='FOCUS_SELECT'?'disabled':''} data-key="${escAttr(key)}" onclick="Game.settleLeverageNow(this.dataset.key,UI.pendingIntrigueGoal())">布局</button></div>
        <div class="setbtns"><button class="btn btn-line" onclick="Game.dropSpyLeverage('${key}')">不再用这个把柄</button></div>`;
  },
  promiseRow(){
    const b=Bargain.active();
    if(b?.stage!=='promised')return '';
    return `<button class="itemrow" data-promise onclick="UI.goSheet('待办详情','xun-terms')" ${phase!=='FOCUS_SELECT'?'disabled':''}><span>许诺 · 替${esc(dispName(b.who))}说项</span><span class="cnt">剩 ${3+b.from-state.turn} 旬</span><span class="go">去办 ›</span></button>`;
  },
  termsDetail(){
    const b=state.bargain,back=this.choiceBack();
    if(!b)return back;
    const actions=Bargain.actions(b),agreed=b.stage==='promised',name=esc(dispName(b.who));
    const buttons=actions.map(([action,label,cost])=>{
      if(action==='talk'&&!routedModelReady('story'))return '';
      const button=`<button type="button" class="btn btn-line" data-deal-action="${action}" onclick="Game.bargainAction('${action}',${b.from},${b.rev})" ${state.energy<cost?'disabled':''}>${esc(label)}${cost?' · 精力 '+cost:''}</button>`;
      return ['talk','break'].includes(action)?`<textarea class="craftinsp" maxlength="120" placeholder="${agreed?'写下反悔的缘故':'自己写一句'}"></textarea>`+button:button;
    }).join('');
    const last=b.lines.at(-1);
    const reply=last?`<div class="deal-reply"><div>你 · ${esc(last.said)}</div><p>${name}：「${esc(last.reply)}」</p></div>`:'';
    const bill=Bargain.active()?`<p>${esc(Bargain.terms(b))}</p><div class="itemrow">写信 · 精力 ${Bargain.price(b)} · 银两 0${agreed?' · 剩 '+(3+b.from-state.turn)+' 旬':''}</div>`:'';
    const problem=Bargain.active()&&!actions.length?Bargain.reason(b)||'眼下不便来往。':'';
    return back+`<section class="sec" data-deal data-guide-page="${buttons?agreed?'履约':'谈条件':'交涉回音'}"><h2 class="sec-cap">${name} · ${agreed?'许诺':buttons?'来帖':'回音'}</h2>${reply}${bill}
      ${b.verified&&buttons?'<div>已核过'+(b.chip==='silver'?'银两':'来历')+'</div>':''}
      ${b.result||problem?'<p>'+esc(b.result||problem)+'</p>':''}<output aria-live="polite"></output>
      <div class="choice-actions">${buttons}</div></section>`;
  },
  chanceRow(butterfly=false){
    const a=state?.shortChance;
    if(!chanceOpen(a))return '';
    const left=3+a.from-state.turn;
    return `<button type="button" class="itemrow" data-chance onclick="${butterfly?'Game.openChance()':"UI.goSheet('待办详情','short-chance')"}" ${phase!=='FOCUS_SELECT'?'disabled':''}><span>${esc(a.title)}</span><span class="cnt">${left===1?'本旬截止':'剩 '+left+' 旬'}</span><span class="go">${a.status==='taken'?'进度':'机会'} ›</span></button>`;
  },
  chanceDetail(){
    const a=state.shortChance,back=this.choiceBack();
    if(!chanceOpen(a))return back;
    const taken=a.status==='taken',ready=chanceReady(a),bond=a.kind==='bond';
    const target=bond?(taken?a.base:relNumOf(a.who)||0)+1:0;
    const goal=bond?'见她一面，好感达到 '+target+'。':a.kind==='merit'?'新得 1 点功绩。':'查实这条情报，拿到真把柄。';
    const progress=bond&&taken?'好感 '+(relNumOf(a.who)||0)+' / '+target+' · '+(meetCountOf(a.who)>a.meets?'已见面':'还没见面'):'';
    const cost=bond?npcVisitEnergy(state,a.who):0;
    const label=bond?'去拜访 · 精力 '+cost:a.kind==='merit'?'去核查宫务':'去查证';
    const act=taken?`<button class="btn btn-primary" onclick="Game.pursueChance(${a.from})" ${!ready||bond&&(npcVisitedThisXun(a.who)||state.energy<cost)?'disabled':''}>${label}</button>`:
      `<button class="btn btn-primary" onclick="Game.chooseChance(true,${a.from})" ${ready?'':'disabled'}>争取一下</button><button class="btn btn-line" onclick="Game.chooseChance(false,${a.from})">这回算了</button>`;
    return back+`<section class="sec" data-guide-page="${taken?'争取中':'三旬机会'}"><h2 class="sec-cap">${esc(a.title)}</h2><p>${esc(goal)}</p>
      <div class="itemrow">含本旬还剩 ${3+a.from-state.turn} 旬 · 办成 +${SHORT_CHANCE_REWARD} 积分</div>
      ${progress?'<p>'+esc(progress)+'</p>':''}${ready?'':'<p>眼下办不了。</p>'}<div class="choice-actions">${act}</div></section>`;
  },
  xunChoiceRows(){
    return xunChoices().map(r=>`<button class="itemrow" data-choice="${escAttr(r.key)}" onclick="Game.openXunChoice(this.dataset.choice)" ${phase!=='FOCUS_SELECT'?'disabled':''}><span>${esc(r.title)}</span><span class="go">答复 ›</span></button>`).join('');
  },
  choiceBack(){return '<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>'},
  choiceDetail(key){
    const row=xunChoices().find(r=>r.key===key),back=this.choiceBack();
    if(!row){
      const reply=state.xunDecisions?.reply;
      return back+'<div class="sec">'+esc(reply?.key===key?reply.text:'这件事已不用答复。')+'</div>';
    }
    const buttons=decisionActions(row).map(([label,e,s],i)=>
      `<button class="btn btn-line" onclick="Game.answerXun('${key}',${i},${state.turn})" ${state.energy<e||(state.protagonist.silver||0)<s?'disabled':''}>${esc(label)} · 精力 ${e} · 银两 ${s}</button>`).join('');
    const custom=key==='xun-house'?`<textarea class="craftinsp" id="focusText" maxlength="120" placeholder="自己回一句"></textarea><div id="focusCost">${esc(customEffortPreview(state.energy))}</div><button class="btn btn-line" onclick="Game.customFocus(${state.turn})">照这句办</button>`:'';
    return back+`<section class="sec" data-guide-page="答复"><h2 class="sec-cap">${esc(row.title)}</h2><p>${esc(row.ask)}</p><div class="choice-actions">${buttons}${custom}</div></section>`;
  },
  sheetPendingDetail(key){
    if(key==='xun-terms')return this.termsDetail();
    if(key==='short-chance')return this.chanceDetail();
    if(String(key).startsWith('xun-'))return this.choiceDetail(key);
    if(typeof SocialVisits!=='undefined'&&String(key||'').startsWith('social-'))return SocialVisits.details(SocialVisits.get(state,key));
    const item=pendingByKey(key),back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    if(key==='faction-approach'){
      const offer=currentFactionApproach();
      if(!offer)return back+'<div class="sheet-note">此人已不再候你的答复。</div>';
      return back+`<div class="sec"><div class="nd-nm">${esc(dispName(offer.npc))}愿来投靠</div><div class="sheet-note">${esc(offer.note)}${esc(turnDateLabel(offer.until)||'')||''}之前可答复。</div></div>
        <div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.answerFactionApproach(true)">接纳入系</button><button class="btn btn-line" onclick="Game.answerFactionApproach(false)">婉拒</button></div>`;
    }
    if(!item)return back+'<div class="sheet-note">此事已结清。</div>';
    if(item.unverifiedOrder){
      const drop=item.unverifiedOrder.proxyGift?'':`<button class="btn btn-line" onclick="Game.dropPending('${key}')">移出待办</button>`;
      return back+`<div class="sec"><div class="nd-nm">${esc(pendText(item))}</div>
        <div class="sheet-note">原单信息无法核实，请对照较早的存档检查物品、件数和去向。未动用银物或精力。</div></div>${drop}`;
    }
    if(hospitalCareRow(item))return this.sheetHospital();
    if(feastDutyPending(item))return back+`<div class="sec"><div class="sec-cap">${esc(item.t)}</div><p class="sheet-note">宫务 · 宴席，散席时核验。</p></div>`;
    if(isHeirRiteRow(item))return back+`<div class="sec"><div class="nd-nm">${esc(sceneNameNow(pendText(item),state))}</div><div class="nd-rk">按日程行礼</div></div>
      <div class="sec"><div class="sec-cap">礼仪日程</div><div class="sheet-note">${esc(item.work?.note||'')}</div>
      <div class="sec-cap">下一步</div><div class="sheet-note">${esc(item.work?.next||'')}</div></div>
      <div class="sheet-note">礼成后见于「本旬新鲜事」和大事记，不用催办。</div>`;
    const work=item.work,qty=pendingDeliveryQuantity(item),proxy=item.proxyGift;
    const inTransit=proxy&&(proxy.item?proxy.item.name+' ×'+dialogueQuantity(proxy.item):proxy.amount+' 两');
    const role=proxy?'在途 · '+inTransit+'，由'+dispName(proxy.carrier)+'经手，交给'+(proxy.target==='player'?'你':dispName(proxy.target))+'。':
      item.dialogueTask?.draftOnly?'只托拟稿，待你过目。发出、花钱或送礼须另行交代。':'';
    if(item.dialogueGift?.direction==='receive'&&item.dialogueGift.stage==='arrived'){
      const disabled=phase==='FOCUS_SELECT'?'':'disabled';
      const shownItem=item.dialogueGift.resolvedItem||(item.dialogueGift.unspecified?UNSPECIFIED_GIFT_LABEL:item.dialogueGift.item);
      const quoteNote=item.dialogueGift.quote&&!(work?.note||'').includes(item.dialogueGift.quote)
        ?`<div class="sheet-note">原话：「${esc(item.dialogueGift.quote)}」</div>`:'';
      return back+`<div class="sec"><div class="nd-nm">来礼 · ${esc(shownItem)} ×${qty}</div>
        <div class="sheet-note">${esc(work?.note||'')}</div>${quoteNote}</div>
        <div class="setbtns"><button class="btn btn-primary" ${disabled} onclick="Game.answerIncomingGift('${key}',true)">收下</button>
        <button class="btn btn-line" ${disabled} onclick="Game.answerIncomingGift('${key}',false)">谢绝</button></div>`;
    }
    const {waiting,automatic,need,cost,status,label}=pendingWorkStep(item);
    const disabled=phase!=='FOCUS_SELECT'||waiting||automatic||need?.invalid;
    const short=!waiting&&cost>Number(state.energy||0)?cost-Number(state.energy||0):0;
    const giftQuote=item.dialogueGift?.direction==='receive'&&item.dialogueGift.quote&&!(work?.note||'').includes(item.dialogueGift.quote)
      ?`<div class="sheet-note">原话：「${esc(item.dialogueGift.quote)}」</div>`:'';
    return back+`<div class="sec"><div class="nd-nm">${esc(sceneNameNow(pendText(item),state))}</div><div class="nd-rk">${esc(status)}</div>${role?'<div class="sheet-note" data-dialogue-account="'+(proxy?'在途':'拟稿')+'">'+esc(role)+'</div>':''}</div>
      ${item.legacyCourtNote?`<div class="sec"><div class="sec-cap">旧档备注 · 待核</div><div class="sheet-note">${esc(item.legacyCourtNote)}</div></div>`:''}
      ${work?`<div class="sec"><div class="sec-cap">当前进展</div><div class="sheet-note">${esc(work.note||'尚未着手。')}</div>${giftQuote}
      <div class="sec-cap">下一步</div><div class="sheet-note">${esc(work.next||'前去交代此事。')}</div></div>`:(item.note||item.next)?`<div class="sec">
      ${item.note?`<div class="sec-cap">当前进展</div><div class="sheet-note">${esc(item.note)}</div>`:''}
      ${item.next?`<div class="sec-cap">下一步</div><div class="sheet-note">${esc(item.next)}</div>`:''}</div>`:''}
      ${label?`<div class="setbtns"><button class="btn btn-primary" ${disabled?'disabled':''} onclick="Game.pendingAction('${key}')">去办</button></div>`:''}
      ${!waiting&&cost?`<div class="sheet-note">办成才扣 ${cost} 点精力。${short?'当前还差 '+short+' 点。':''}</div>`:''}
      ${need?`<div class="sheet-note"${qty>1?' data-dialogue-quantity':''}>${need.invalid?'原单物品信息不全，暂不能提交。':`须从行囊提交 ${esc(pendingDeliveryLabel(need))} ×${qty}。`}</div>`:''}
       ${automatic?'<div class="sheet-note">届时在「本旬新鲜事」回报，不用再跑一趟。</div>':item.proxyGift?'<div class="sheet-note">已交经手人，不用再递。确认收下才记送达，原款或原物实际退到手上才能收回。</div>':`<div class="setbtns"><button class="btn btn-line" onclick="Game.dropPending('${key}')">移出待办</button></div>`}`;
  },
  sheetPendingDelivery(key){
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    const item=pendingByKey(key),need=pendingDeliveryOf(item);
    if(!need||need.invalid){this._itemPicker=null;return back+'<div class="sheet-note">'+(need?'原单物品信息不全，暂不能提交。':'这一步不需要交物。')+'</div>'}
    const eligible=pendingDeliveryOptions(item,need),qty=pendingDeliveryQuantity(item),picker=this.itemPickerCategory('提交待办物品',key,eligible);
    Object.assign(this._itemPicker.view,{item,signature:JSON.stringify(item)});
    const name=esc(pendingDeliveryLabel(need)),cost=focusEnergyCost('宫务');
    return back+`<div class="sheet-note" style="margin-top:0">从行囊选 ${name} ×${qty}。${qty>1?'要在同一格备齐。':''}对方收下才扣物品和 ${cost} 点精力。</div>
      <div class="sheet-split">${picker.nav}<div class="sheet-spane"><div class="sec">${picker.rows.length?`
      <label for="pendingItemChoice" class="sheet-note">选中后点提交，再进入剧情。</label>
      <select id="pendingItemChoice" aria-label="选择提交物品" class="craftinsp" style="min-height:44px"><option value="">请选择</option>
        ${picker.rows.map(({it,i})=>`<option value="${i}">${esc(it.name)}${[it.quality,it.maker||it.src].filter(Boolean).map(t=>' · '+esc(t)).join('')}（有 ${esc(it.count)} 件）</option>`).join('')}</select>
      <div class="setbtns"><button class="btn btn-primary btn-paper" data-key="${escAttr(key)}" onclick="${picker.guard}Game.pendingSubmit(this.dataset.key)">${qty>1?'提交这 '+qty+' 件':'提交这一件'}</button></div>`
        :`<div class="sheet-note">${eligible.length?'这一类没有符合要求的物品。':'行囊里没有可提交的'+name+'。'}</div>`}</div></div></div>`;
  },
  /* 才艺修习：选才艺后进练法与曲目页 */
  sheetSkills(){
    const sk=state.protagonist.skills||{};
    const cells=SKILL_POOL.map(k=>{
      const key=skillKeyIn(sk,k);
      const locked=!key&&k!=='烹饪'&&k!=='骑射';
      const action=locked?`UI.goSheet('求艺','${k}')`:`UI.pickSkill('${k}')`;
      const val=key?Number(sk[key])||0:0;
      return `<button class="skillcell${locked?' lock':''}" onclick="${action}">
        <span class="skill-stamp" aria-hidden="true" data-glyph="${escAttr(k[0])}"></span>
        <span class="sk-name">${k}</span>${locked?'<span class="sk-lv">求艺 · 未入门</span>':
          `<span class="num">${val}</span><span class="sk-lv">${SKILL_LEVEL(val)}</span>`}</button>`;
    }).join('');
    return `<div class="skillgrid">${cells}</div>`;
  },
  sheetSkillPractice(){
    const k=selSkill;
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回才艺</button>';
    const sk=state.protagonist.skills||{};
    const value=Number(sk[skillKeyIn(sk,k)])||0;
    const name=CR_SKILLNAME[k]||k;
    const canAct=phase==='FOCUS_SELECT';
    if(k==='骑射'||k==='烹饪'){
      const ride=k==='骑射';
      const go=ride?"UI.goSheet('马球场')":"Game.goKitchen()";
      return `<div class="skill-practice">${back}
        <div class="sec"><div class="sec-cap">${k} · ${value}</div>
          <button class="npcrow" ${canAct?'':'disabled'} onclick="${go}">${ride?'往马球场':'往小厨房'}</button>
        </div></div>`;
    }
    const cost=focusEnergyCost('才艺修习');
    const restricted=skillRestriction(state,k);
    const canPractice=canAct&&(Number(state.energy)||0)>=cost;
    const hasBook=!!libHeldBook(state,k);
    const bookDiscount=practiceScentDiscount('book');
    const canRead=canAct&&(Number(state.energy)||0)>=Math.max(0,cost-bookDiscount);
    const teacher=practiceTeacherFor(k);
    const label=PIECE_LABELS[k];
    const pieces=label?piecesOfSkill(k):[];
    const work=skillWorks()[name];
    const workHtml=work?`<div class="sec"><div class="sec-cap">手上的功课</div>
      <div class="itemrow"><span>${esc(work.title)}</span><span class="num">${work.progress}／${work.need}</span></div></div>`:'';
    return `<div class="skill-practice">${back}
      <div class="sec"><div class="sec-cap">${esc(name)} · ${esc(SKILL_LEVEL(value))} ${value}</div>
        <div class="itemrow"><span>余精力 ${state.energy}</span><span class="num">每次 −${cost}</span></div>
        ${!canAct?'<div class="sheet-note">当前只能查看，请先结束应对。</div>':!canPractice&&canRead&&hasBook?'<div class="sheet-note">精力只够凭书修习。</div>':!canPractice?'<div class="sheet-note">精力不足，可回住处歇息或吃用食品。</div>':''}
        ${restricted?`<div class="sheet-note">${esc(restricted)}</div>`:''}
        <div class="skillgrid practice-methods">
          <button class="skillcell" ${canPractice&&!restricted?'':'disabled'} onclick="Game.practiceSkill('solo')">独自修习</button>
          <button class="skillcell" ${canRead&&hasBook&&!restricted?'':'disabled'} onclick="Game.practiceSkill('book')">临帖／读谱${bookDiscount?' · 精力 −'+Math.max(0,cost-bookDiscount):''}</button>
          <button class="skillcell" ${canPractice&&teacher&&!restricted?'':'disabled'} data-teacher="${escAttr(teacher?.id||'')}" onclick="Game.practiceSkill('teacher',this.dataset.teacher)">请教／陪练${teacher?' · '+esc(teacher.name):''}</button>
          ${label&&pieces.length?`<button class="skillcell" ${canPractice&&!restricted?'':'disabled'} onclick="UI.focusPieces()">温习${label}</button>`:''}
        </div>
        ${hasBook?'':'<div class="sheet-note">缺同艺谱册，可去藏书阁借阅或抄录。</div>'}
        ${teacher?'':`<div class="sheet-note">陪练需知其擅长此艺，好感 ≥${SKILL_PRACTICE_BOND}，技艺 ≥${Math.max(SKILL_PRACTICE_MIN,Math.floor(value)+1)}。</div>`}
      </div>
      ${label?this.pieceListHtml(k,pieces,canPractice&&!restricted):''}
      ${workHtml}
    </div>`;
  },
  pieceListHtml(k,list,canPractice){ // 曲目／舞段／棋谱／医案：温习与对人施用
    const label=PIECE_LABELS[k];
    const inScene=phase==='EVENT_CHOICE'&&sceneCtx&&!sceneCtx.chamber;
    const kind=k==='棋'?'chess':k==='医术'?'consult':'perform';
    const act=k==='医术'?'施治':k==='棋'?'对弈':'献艺';
    const qRank=q=>{const i=CRAFT_QUALITY.indexOf(q||'寻常');return i<0?1:i};
    const sorted=list.slice().sort((a,b)=>qRank(b.quality)-qRank(a.quality)||(Number(b.mastery)||0)-(Number(a.mastery)||0));
    const rows=sorted.map(pc=>{
      const canPerf=inScene&&!sceneCtx.perfBusy&&!interactionIssue(state,sceneCtx,{kind,who:sceneCtx.who,piece:pc,cost:focusEnergyCost(act==='施治'?'问诊':act)});
      const mt=Math.max(0,Math.min(100,Number(pc.mastery)||0));
      return `<div class="piececard">
        <div class="piece-top"><span class="pc-name">${esc(pc.name)}</span><span class="qbadge ${this.qualityClass(pc.quality)}">${esc(pc.quality||'寻常')}</span></div>
        <div class="practice-mastery">熟练 ${mt}／100</div>
        <div class="pc-btns">
          <button class="btn btn-line" data-practice-piece ${canPractice?'':'disabled'} data-id="${escAttr(pc.id)}" onclick="Game.practicePiece(this.dataset.id)">温习</button>
          <button class="btn btn-line" ${canPerf?'':'disabled'} data-id="${escAttr(pc.id)}" onclick="Game.performPiece(this.dataset.id)">${act}</button>
        </div>
      </div>`;
    }).join('');
    const open=pieceOpen[k]!=null?pieceOpen[k]:true;
    return `<details class="libgroup piecegroup" id="practicePieces"${open?' open':''} ontoggle="UI.pieceToggle('${k}',this.open)">
      <summary><span class="lg-name">手上的${label}</span><span class="lg-count">${list.length} 件</span></summary>
      <div class="piecegroup-body">${rows||`<div class="itemrow">暂无${label}</div>`}</div></details>`;
  },
  sheetSkillDetail(k){ // 状态页点才艺进来：只读，看已会的成品与熟练
    const name=CR_SKILLNAME[k]||k;
    const sk=(state.protagonist&&state.protagonist.skills)||{};
    const key=skillKeyIn(sk,k);
    const v=key?Number(sk[key])||0:0;
    if(k==='骑射'){
      const next=Math.floor(v/20)*20+20;
      return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回状态</button>
        <div class="sec"><div class="sec-cap">骑射</div>
          ${this.meter('骑射',v,(v>100?'m-gold':'m-indigo'))}
          <div class="itemrow"><span>距下一槛</span><span class="cnt num">${esc(Math.max(1,next-v))} 点（${esc(next)}）</span></div>
          <div class="sheet-note">每满 20 点，气血根基 +1；根基与骑射都不设上限。只在马球场下场修习。</div>
          <div class="setbtns"><button class="btn btn-line" onclick="UI.goSheet('马球场')">往马球场</button></div></div>`;
    }
    if(k==='烹饪'){
      const next=v<20?`距「精巧」还差 ${20-v} 点`:v<50?`距「珍品」还差 ${50-v} 点`:v<80?`距「绝品」还差 ${80-v} 点`:'火候已到';
      return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回状态</button>
        <div class="sec"><div class="sec-cap">烹饪</div>
          ${this.meter('烹饪',v,(v>100?'m-gold':'m-indigo'))}
          <div class="itemrow"><span>火候</span><span class="cnt">${esc(next)}</span></div>
          <div class="sheet-note">在小厨房下厨，菜式做得越精，长进越快。</div>
          <div class="setbtns"><button class="btn btn-line" onclick="Game.goKitchen()">往小厨房</button></div></div>`;
    }
    if(!key)return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回状态</button>
      <div class="sec"><div class="sec-cap">${esc(name)}</div><div class="sheet-note">此艺尚未入门。</div></div>`;
    const work=skillWorks()[name];
    const workHtml=work?`<div class="sec"><div class="sec-cap">手上的功课</div>
        <div class="itemrow"><span>${esc(work.title)}（${esc(work.kind)}）</span><span class="cnt">${work.progress}／${work.need}</span></div>
        <div class="sheet-note">再修习 ${Math.max(0,work.need-work.progress)} 次可成。</div></div>`:'';
    let body='';
    if(PIECE_SKILLS[k]){
      const list=piecesOfSkill(k);
      body=list.length?`<details class="libgroup piecegroup" open><summary>已会的${PIECE_LABELS[k]}（${list.length}）</summary>${list.map(pc=>{
        const mt=Math.max(0,Math.min(100,Number(pc.mastery)||0));
        const traitText=Array.isArray(pc.traits)&&pc.traits.length?`<div class="pc-meta">${pc.traits.map(t=>esc(t)).join('、')}</div>`:'';
        return `<div class="piececard">
          <div class="piece-top"><span class="pc-name">${esc(pc.name)}</span><span class="qbadge ${this.qualityClass(pc.quality)}">${esc(pc.quality||'寻常')}</span></div>
          <div class="pc-meta">${esc(pc.kind||'')}${pc.perfCount?` · 已用 ${pc.perfCount} 回`:''}</div>${traitText}
          <div class="pc-meta">熟练 ${mt}／100（${this.masteryText(mt)}）</div>
          <div style="height:4px;background:var(--paper-deep);border-radius:2px;overflow:hidden;margin-top:6px"><span style="display:block;height:100%;width:${mt}%;background:var(--gold)"></span></div>
        </div>`;
      }).join('')}</details>`:'<div class="sec"><div class="sheet-note">修习三次成一件。</div></div>';
    }else{
      const items=(state.inventory||[]).filter(it=>it&&it.src==='功课'&&String(it.note||'').indexOf(name)>-1);
      body=items.length?`<details class="libgroup piecegroup" open><summary>已成的功课（${items.length}）</summary>${items.map(it=>`<div class="piececard">
          <div class="piece-top"><span class="pc-name">${esc(it.name)}</span><span class="qbadge ${this.qualityClass(it.quality)}">${esc(it.quality||'—')}</span></div>
          <div class="pc-meta">${esc(it.category||'功课')}${it.displayed?' · 已陈设在住处':''}${Array.isArray(it.traits)&&it.traits.length?' · '+it.traits.map(t=>esc(t)).join('、'):''}</div>
        </div>`).join('')}<div class="sheet-note">成品入行囊。</div></details>`
        :'<div class="sec"><div class="sheet-note">成品入行囊。</div></div>';
    }
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回状态</button>
      <div class="sec"><div class="sec-cap">${esc(name)}</div>
        ${this.meter('修为',v,(v>100?'m-gold':'m-indigo'),SKILL_LEVEL(v))}
        <div class="sheet-note">才艺越高，修习进益越慢。</div>
      </div>
      ${workHtml}${body}`;
  },
  pickSkill(k){selSkill=k;this.goSheet('修习练法')},
  /* 求艺：未习之艺——先打听“谁会”，再登门求师 */
  sheetUnlock(k){
    if(k==='骑射')return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回才艺</button>
      <div class="sec"><div class="sec-cap">骑射</div><div class="sheet-note">骑射不必求师：往马球场下场便是。</div>
      <div class="setbtns"><button class="btn btn-line" onclick="UI.goSheet('马球场')">往马球场</button></div></div>`;
    if(k==='烹饪')return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回才艺</button>
      <div class="sec"><div class="sec-cap">烹饪</div><div class="sheet-note">烹饪不必求师：往庭院小厨房下厨便是。</div>
      <div class="setbtns"><button class="btn btn-line" onclick="Game.goKitchen()">往小厨房</button></div></div>`;
    const skillName=CR_SKILLNAME[k]||k;
    const sk=(state.protagonist&&state.protagonist.skills)||{};
    if(skillUnlocked(sk,k)){
      const key=skillKeyIn(sk,k),v=Number(sk[key])||0;
      return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回才艺</button>
        <div class="sec"><div class="sec-cap">${esc(skillName)}</div>
          <div class="sheet-note">已入门：${esc(skillName)} ${v}（${SKILL_LEVEL(v)}）。</div></div>`;
    }
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回才艺</button>
      <div class="sec"><div class="sec-cap">未习之艺 · ${esc(k)}</div></div>
      <div class="sec"><div class="sec-cap">一、藏书阁寻书</div>
        <div class="sheet-note">借谱修习取高档；未习之艺可依书入门。</div>
        <div class="setbtns"><button class="btn btn-line" onclick="UI.goSheet('藏书阁')">往藏书阁寻书</button></div></div>
      <div class="sec"><div class="sec-cap">二、结交求师</div>
        <div class="sheet-note">与人好感达 ${SKILL_INTEL_BOND}，便能在人物档案知晓其才艺；若其此艺高于 ${SKILL_TEACH_MIN}，便可向其求师。</div></div>`;
  },
  libToggle(skill,open){libOpen[skill]=!!open},
  pieceToggle(skill,open){pieceOpen[skill]=!!open},
  focusPieces(){ // 「修习曲目」：先展开手上的曲目，再把第一件温习按钮置焦
    const d=$('#practicePieces');
    if(d&&!d.open){d.open=true;pieceOpen[selSkill]=true}
    const b=d&&d.querySelector('[data-practice-piece]');
    if(b)b.focus();
  },
  sheetLibrary(){
    const L=libState();
    const formulas=HIDDEN_FORMULAS.filter(hiddenFormulaKnown);
    const active=phase==='FOCUS_SELECT',energy=Number(state.energy)||0;
    const searched=L.lastSearchTurn===state.turn;
    const unseen=libUnseenBooks(L).length;
    const classicsVisible=LIB_CLASSICS.filter(book=>L.classicsRevealed.includes(book.id));
    const tierQ=t=>['','q-rough','q-fine','q-rare'][t]||'q-normal';
    const mini=(label,onclick,dis,on)=>`<button class="minibtn${on?' on':''}"${!active||dis?' disabled':''} onclick="${onclick}">${label}</button>`;
    const classics=`<details class="libgroup"${libOpen['经史子集']?' open':''} ontoggle="UI.libToggle('经史子集',this.open)">
      <summary><span class="lg-name">经史子集</span><span class="lg-count">${classicsVisible.length} 部</span><span class="lg-meta">已读 ${L.classicsRead.length}</span></summary>
      ${classicsVisible.length?classicsVisible.map(book=>{
        const read=L.classicsRead.includes(book.id);
        return `<div class="librow"><span class="lr-name">${esc(book.name)} <span class="qbadge q-normal">${esc(book.category)}</span></span>
          <span class="lr-state">${read?'已读':'阁内研读 · 慧心 +'+paceDelta(LIB_CLASSIC_WISDOM)}</span>
          <span class="lr-act">${mini(read?'已读':`研读 · 精力 −${LIB_CLASSIC_COST}`,`Game.libReadClassic('${book.id}')`,read||libraryReadingIssue(state,L))}</span>
          <span class="lr-desc">${esc(book.desc)}</span></div>`;
      }).join(''):'<div class="sheet-note">尚未翻见经史子集。</div>'}</details>`;
    const held=[];
    if(L.borrowed){const b=libBook(L.borrowed);if(b)held.push({b,tag:'借阅中 · 旬末归还'})}
    const heldHtml=held.length?`<div class="sec"><div class="sec-cap">手头谱册</div>`+held.map(({b,tag})=>
      `<div class="librow"><span class="lr-name">${esc(b.name)} <span class="qbadge ${tierQ(b.tier)}">${esc(LIB_TIERS[b.tier])}</span></span><span class="lr-state">${esc(tag)} · 涉「${esc(b.skill)}」</span><span class="lr-act">${mini('提前归还',`Game.libReturn('${b.id}')`)}</span></div>`
    ).join('')+`</div>`:'';
    const groups={};
    for(const id of L.revealed){const b=libBook(id);if(b)(groups[b.skill]=groups[b.skill]||[]).push(b)}
    const order=[...SKILL_POOL,...Object.keys(groups).filter(k=>!SKILL_POOL.includes(k))];
    const groupHtml=order.filter(k=>groups[k]&&groups[k].length).map(k=>{
      const books=groups[k].slice().sort((a,b)=>{
        const pri=x=>L.borrowed===x.id?0:L.owned.includes(x.id)?1:2;
        return pri(a)-pri(b)||a.tier-b.tier;
      });
      const inHand=books.filter(b=>L.borrowed===b.id||L.owned.includes(b.id)).length;
      const open=!!libOpen[k];
      const rows=books.map(b=>{
        const {owned,borrowed,rare,key,value,read,intro,advanced,borrow,copy}=libraryBookPlan(state,L,b);
        const gain=intro?'入门 '+intro.map(n=>paceDelta(n)).join('—'):advanced?'过百 +'+paceDelta(1):'';
        const acts=[];
        if(borrowed)acts.push(mini('提前归还',`Game.libReturn('${b.id}')`));
        if(!rare&&!owned){
          if(!borrowed)acts.push(mini('借阅',`Game.libBorrow('${b.id}')`,borrow));
          acts.push(mini(`抄录 ${b.copy} 两 · 精力 −${LIB_COPY_COST}`,`Game.libCopy('${b.id}')`,copy));
        }
        if(gain)acts.push(mini(`研读 −${LIB_READ_COST}（${gain}）`,`Game.libRead('${b.id}')`,read));
        const status=rare?'阁内研读':owned?'已入藏书':borrowed?'在你手中':'在架';
        const hint=key&&value<100?(rare?'本艺过百后可研读':'持谱回住处临习'):'';
        return `<div class="librow">
          <span class="lr-name">${esc(b.name)} <span class="qbadge ${tierQ(b.tier)}">${esc(LIB_TIERS[b.tier])}</span></span>
          <span class="lr-state">${esc(status)}</span>
          ${acts.length?`<span class="lr-act">${acts.join('')}</span>`:''}
          <span class="lr-desc">${esc(b.desc)}${hint?` · ${hint}`:''}</span>
        </div>`;
      }).join('');
      return `<details class="libgroup"${open?' open':''} ontoggle="UI.libToggle('${k}',this.open)">
        <summary><span class="lg-name">${esc(k)}</span><span class="lg-count">${books.length} 部</span><span class="lg-meta">${inHand?`在手/已抄 ${inHand}`:''}</span></summary>
        ${rows}</details>`;
    }).join('');
    return `<div class="sheet-note" style="margin-top:2px">可借一册（旬末还）或抄录，孤本仅限阁内研读；临帖自动用手头最好的一册。百点前可抄录蒙学（6 两，+${paceDelta(3)}～${paceDelta(4)}）或进阶（16 两，+${paceDelta(5)}～${paceDelta(7)}）谱册。</div>
      <div class="sec"><div class="sec-cap">寻书</div>
        <div class="librow" style="border-bottom:0;padding-top:0">
          <span class="lr-state">寻书每旬一次（精力 −${LIB_SEARCH_COST}）；研读每旬一次（精力 −${LIB_READ_COST}）</span>
          <span class="lr-act">${mini(searched?'本旬已寻过':'翻阅书目','Game.libSearch()',searched||energy<LIB_SEARCH_COST||!unseen)}</span>
        </div>
        <div class="sheet-note" style="margin:0">${unseen>0?`尚有 ${unseen} 部未翻见。`:'书目已翻遍。'}</div>
      </div>
      ${heldHtml}
      <div class="sec"><div class="sec-cap">已翻见的书目（${L.revealed.length+classicsVisible.length} 部）</div>
        ${groupHtml}${classics}</div>
      ${formulas.length?`<details class="libgroup"${libOpen['藏书夹页']?' open':''} ontoggle="UI.libToggle('藏书夹页',this.open)">
        <summary><span class="lg-name">藏书夹页</span><span class="lg-count">${formulas.length} 篇</span></summary>
        ${formulas.map(f=>`<div class="librow"><span class="lr-name">${f.title}</span>
          <span class="lr-state">${f.products.map(p=>p.name).join('、')}</span>
          <span class="lr-desc">用料：${f.material}（宫外黑市）</span></div>`).join('')}</details>`:''}`;
  },
  /* 墨妙斋：写字作画（前端自结，不走模型） */
  sheetStudio(){
    if(studioResult)return this.sheetStudioResult();
    const p=state.protagonist||{}, stu=studioState();
    const energy=Math.round(state.energy??0);
    const silver=Number(p.silver)||0;
    const sel=studioSel;
    const skillName=sel.type==='字'?'书':'画';
    const typeRow=(t,label)=>{
      const skill=studioSkillOf(state,t),name=t==='字'?'书':'画';
      const lv=skill.key?SKILL_LEVEL(skill.value)+' '+skill.value:'未入门';
      return `<button type="button" class="studio-tab" aria-pressed="${sel.type===t}" data-studio-choice="type-${t}" onclick="Game.studioPick('${t}')"><span>${label}</span><small>${esc(name+' '+lv)}</small></button>`;
    };
    const forms=(STUDIO_FORMS[sel.type]||[]).map(f=>`<button type="button" class="studio-form" aria-pressed="${sel.form===f.id}" data-studio-choice="form-${f.id}" onclick="Game.studioForm('${f.id}')">${esc(f.name)}</button>`).join('');
    const left=Math.max(0,STUDIO_QUOTA-stu.made);
    const papers=STUDIO_PAPERS.map(pp=>{
      const free=pp.id==='li',dis=free?left<=0:silver<pp.cost;
      const meta=free?(left?'免费 · 余 '+left+' 幅':'本旬用尽'):`${pp.cost} 两／幅`;
      return `<button type="button" class="studio-swatch studio-swatch--${pp.id}" aria-pressed="${sel.paper===pp.id}" data-studio-choice="paper-${pp.id}" ${dis?'disabled':''} onclick="Game.studioPaper('${pp.id}')">
        <span class="studio-swatch-title">${esc(pp.name)}</span><span class="studio-swatch-price">${esc(meta)}</span>
        <span class="studio-swatch-desc">${esc(pp.desc)}${!free&&dis?' · 银两不足':''}</span>
        ${sel.paper===pp.id?'<span class="studio-seal" aria-hidden="true"></span>':''}
      </button>`;
    }).join('');
    const energyChips=STUDIO_ENERGIES.map(v=>{
      const label={10:'随笔',20:'经心',30:'殚思'}[v];
      return this.effortPick(v,sel.energy,energy<v,'studioEnergy',label);
    }).join('');
    const paper=studioPaper(sel.paper);
    const why=phase!=='FOCUS_SELECT'?'请先结束当前应对':studioPlan(state,sel).error||'';
    const canGo=!why;
    const title=String(sel.title||'');
    return `<div class="studio-entry">
      <section aria-label="写字或作画">
        <div class="studio-tabs" role="group" aria-label="写字或作画">${typeRow('字','写字')}${typeRow('画','作画')}</div>
        <div class="studio-forms" role="group" aria-label="体式">${forms}</div>
      </section>
      <section class="studio-section" aria-labelledby="studioPaperLabel">
        <div class="studio-section-head"><h3 id="studioPaperLabel">择纸</h3><span>每旬份例两幅</span></div>
        <div class="studio-paper-stack">${papers}</div>
      </section>
      <section class="studio-section" aria-labelledby="studioEffortLabel">
        <div class="studio-section-head"><h3 id="studioEffortLabel">用几分心</h3><span>余精力 ${energy}／${ENERGY_MAX}</span></div>
        <div class="studio-efforts" role="group" aria-labelledby="studioEffortLabel">${energyChips}</div>
      </section>
      <section class="studio-section studio-inscription">
        <div class="studio-section-head"><label for="studioTitle">题款</label><span>可空 · <span id="studioTitleCount">${title.length}／${STUDIO_TITLE_MAX}</span></span></div>
        <textarea id="studioTitle" rows="2" maxlength="${STUDIO_TITLE_MAX}" placeholder="一行诗，或一个想写下的名字。" oninput="Game.studioTitle(this.value)">${esc(title)}</textarea>
        <div class="workshop-draft-tools"><button type="button" class="chat-tool" onclick="Game.pickStudioPoem()">帮我写一句</button></div>
      </section>
      ${this.workshopSubmit('落笔',`精力 −${sel.energy}${paper.cost?` · 银两 −${paper.cost}`:''}`,
        'studioSubmit',canGo,`作品收入行囊，品质取决于${skillName}的造诣。`,why)}</div>`;
  },
  workshopSubmit(label,detail,action,enabled,footnote,reason='',id=''){
    return `<div class="studio-foot">
      ${reason?`<div class="studio-reason">${esc(reason)}</div>`:''}
      <button class="btn btn-primary btn-paper paper-submit" type="button"${id?` id="${escAttr(id)}"`:''}${enabled?'':' disabled'} onclick="Game.${action}()"><span>${esc(label)}</span><small>${esc(detail)}</small></button>
      <p>${esc(footnote)}</p>
    </div>`;
  },
  sheetStudioResult(){
    const r=studioResult;
    if(!r||!r.item)return '<div class="sheet-note">暂无新作。</div>';
    const it=r.item;
    const q=this.qualityClass(it.quality);
    const traits=(Array.isArray(it.traits)?it.traits:[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('');
    const canAgain=(state.energy??0)>=10;
    return `<div class="sec"><div class="sec-cap">新作</div>
      <div class="craftresult">
        <div class="cr-name">${esc(it.name)} <span class="qbadge ${q}">${esc(it.quality)}</span></div>
        <div class="cr-tags">${traits}<span class="tag">${esc(it.workType)}·${esc(it.form)}</span></div>
        <div class="cr-desc">${esc(r.flavor)}</div>
        <div class="cr-desc" style="font-size:13px;color:var(--ink-soft)">${esc(it.description)}</div>
        <div class="cr-effect"><b>可用</b>　${esc(it.effect)}</div>
        <div class="itemrow"><span>用纸</span><span class="cnt">${esc(it.paper)}${r.silverCost?` · 银 ${esc(r.silverCost)} 两`:''}</span></div>
        <div class="itemrow"><span>耗精力</span><span class="cnt num">${esc(it.energy)}</span></div>
        ${r.wisdomGain?`<div class="itemrow"><span>慧心</span><span class="cnt num">+${esc(r.wisdomGain)}</span></div>`: ''}
        ${r.gain?`<div class="itemrow"><span>今旬进益</span><span class="cnt">${esc(r.skillName)} +${esc(r.gain)}</span></div>`:''}
        <div class="itemrow"><span>作于</span><span class="cnt">${esc(fmtTime())}</span></div>
      </div></div>
      <div class="setbtns">
        <button class="btn btn-line" ${canAgain?'':'disabled style="opacity:.45"'} onclick="Game.studioAgain()">再写一幅</button>
        <button class="btn btn-primary" onclick="Game.studioDone()">收好</button>
      </div>
      <div class="sheet-note">已入行囊。</div>`;
  },
  /* 传膳菜单：本旬膳单 + 剩余次数（前端自结，不调 API） */
  sheetMeal(){
    const p=state.protagonist||{};
    const menu=mealMenu();
    const left=mealLeft();
    const energy=Math.round(state.energy??ENERGY_MAX);
    const silver=Number(p.silver)||0;
    const full=energy>=ENERGY_MAX;
    const rows=menu.dishes.map((d,i)=>{
      const lack=silver<d.cost;
      const dis=full||left<=0||lack;
      const gain=paceDelta(mealGainOf(d,i));
      const after=Math.min(ENERGY_MAX,energy+gain);
      const attrGain=d.attr==='体质'?paceDelta(1):Math.min(paceDelta(1),Math.max(0,100-(Number(p.attributes?.[d.attr])||0)));
      const tag=d.attr?`<span class="m-tag">${esc(d.attr==='体质'?'根基':d.attr)} +${attrGain}</span>`:'';
      return `<button class="mealrow"${dis?' disabled':''} onclick="Game.eatDish(${i})">
        <span class="m-name">${esc(d.name)}</span>${tag}
        <span class="m-meta"><b>精力 +${after-energy}</b>${after-energy<gain?'（近满）':''}<br>${esc(String(d.cost))} 两${lack?' · 银两不足':''}</span></button>`;
    }).join('');
    const hint=full?'精力已满，先用过早膳了。':(left<=0?'本旬三次传膳已用尽，待下旬再传。':'点一味传上来，即刻用毕。');
    return `<div class="mealhead"><span>本旬膳单 · ${esc(menu.theme)}</span><span>本旬余 ${left}／${MEAL_LIMIT_PER_XUN} 次</span></div>
      ${rows}
      <div class="sheet-note">${hint}　精力 ${energy}／${ENERGY_MAX}　银两 ${silver} 两。</div>`;
  },
  /* 手作：选做什么、选料、投精力、可选写灵感 → 调 API 生成成品 */
  workshopDraft(field,sel,kind,max,placeholder,change){
    const draft=sel.draftSuggestion;
    const busy=draft?.busy?' disabled':'';
    return `<div class="workshop-draft-compose">
      <textarea class="craftinsp" id="${field}" maxlength="${max}" aria-label="灵感（可留空）" placeholder="${escAttr(placeholder)}" oninput="Game.${change}(this.value)">${esc(sel.inspiration||'')}</textarea>
      <button id="${field}Retry" type="button" class="miao-retry" title="重新生成灵感" aria-label="重新生成灵感"${draft?'':' hidden'}${busy} onclick="Game.suggestWorkshopDraft('${kind}')">↻</button>
    </div><div class="workshop-draft-tools">
      <button id="${field}Suggest" type="button" class="chat-tool"${busy} onclick="Game.suggestWorkshopDraft('${kind}')">帮我写一句</button>
      <span id="${field}Status" class="miao-status" role="status"${draft?.busy?'':' hidden'}>正在想灵感…</span>
      <div class="craftcount" id="${field}Count">${String(sel.inspiration||'').length}／${max}</div>
    </div>`;
  },
  materialEffectHint(name){return craftMaterialBias(name)==='recovery'?craftMaterialHint(name):''},
  ingredientIcon(name){
    const pos=typeof CookCatch!=='undefined'&&CookCatch.iconPosition?.(name);
    return pos?`<span class="catch-icon" aria-hidden="true" style="background-position:${pos}"></span>`:'';
  },
  materialPickCard(m,selected,limit,kitchen=false){
    const sel=Object.hasOwn(selected,m.name);
    const left=Math.max(0,m.count-(sel?1:0));
    const bias=kitchen?'':this.materialEffectHint(m.name);
    const disabled=!sel&&Object.keys(selected).length>=limit;
    return `<button type="button" class="studio-swatch workbench-material" aria-pressed="${sel}" ${disabled?'disabled':''} data-craft-material="${escAttr(m.name)}" onclick="Game.${kitchen?'kitMat':'craftMat'}(this.dataset.craftMaterial)">
      <span class="studio-swatch-title">${esc(m.name)}</span><span class="studio-swatch-desc">余 ${left} 份${bias?' · '+esc(bias):''}</span>
      ${kitchen?this.ingredientIcon(m.name):''}
      ${sel?'<span class="studio-seal" aria-hidden="true"></span>':''}
    </button>`;
  },
  effortPick(v,selected,disabled,action,label=''){
    return `<button type="button" class="studio-effort" aria-pressed="${selected===v}" data-studio-choice="energy-${v}" ${disabled?'disabled':''} onclick="Game.${action}(${v})">${label?esc(label)+' <small>· '+v+'</small>':v+' <small>点</small>'}</button>`;
  },
  workbenchEffort(label,chips,energy,discount=0){
    return `<section class="studio-section" aria-labelledby="${label}">
      <div class="studio-section-head"><h3 id="${label}">投入精力</h3><span>余精力 ${energy}／${ENERGY_MAX}</span></div>
      <div class="studio-efforts" role="group" aria-labelledby="${label}">${chips}</div>
      ${discount?`<div class="workbench-effort-note">针线相助 · 实耗少 ${discount} 点</div>`:''}
    </section>`;
  },
  sheetCraft(formulaOpen=false){
    const energy=Math.round(state.energy??0);
    const mats=Craft.materials();
    const kindLabel={绣:'绣作',香:'合香',药:'丸散',花:'花作',杂:'杂件'};
    const kindsAvail=['绣','香','药','杂'].filter(k=>mats.some(m=>m.kind===k));
    if(!kindsAvail.includes(craftSel.kind))craftSel.kind=kindsAvail[0]||null;
    const kindChips=kindsAvail.map(k=>{
      const n=mats.filter(m=>m.kind===k).reduce((a,m)=>a+m.count,0);
      return `<button class="craftchip${craftSel.kind===k?' on':''}" aria-pressed="${craftSel.kind===k}" onclick="Game.craftKind('${k}')">${kindLabel[k]||k} ${n}</button>`;
    }).join('');
    const list=craftSel.kind?mats.filter(m=>m.kind===craftSel.kind):[];
    const cells=list.map(m=>this.materialPickCard(m,craftSel.mats,CRAFT_MAX_KINDS)).join('');
    const matHtml=cells?`<div class="studio-paper-stack workbench-materials">${cells}</div>`
      :(kindsAvail.length?'<div class="sheet-note">此类暂无材料。</div>'
      :'<div class="sheet-note">暂无材料。可领月份例或去市集采买。</div>');
    const selList=Object.keys(craftSel.mats).map(name=>({name,count:craftSel.mats[name]}));
    const selText=selList.length?selList.map(x=>`${x.name}×${x.count}`).join('、'):'尚未放料';
    const total=selList.reduce((a,b)=>a+b.count,0);
    const selMatValue=selList.reduce((a,x)=>{const m=mats.find(y=>y.name===x.name);const t=Math.max(1,Math.min(4,Math.round(Number(m&&m.tier)||1)));return a+(CRAFT_MAT_VALUE[t]||2)*x.count},0);
    const needleDiscount=needleworkDutyDiscount(craftSel.kind);
    const chips=[10,20,30,40,50].map(v=>this.effortPick(v,craftSel.energy,energy<v-needleDiscount,'craftEnergy')).join('');
    const v=Craft.validate({materials:selList,energy:craftSel.energy,inspiration:craftSel.inspiration});
    const errs=v.errors;
    const canGo=v.ok;
    const skills=(state.protagonist&&state.protagonist.skills)||{};
    const skillLine=['女红','香道','医术'].map(k=>{const key=skillKeyIn(skills,k);return `${k} ${key?skills[key]+'（'+SKILL_LEVEL(Number(skills[key])||0)+'）':'未习'}`}).join(' · ');
    const formulas=HIDDEN_FORMULAS.filter(hiddenFormulaKnown);
    return `<div class="paper-workbench" aria-label="手作">
      <div class="sec"><div class="sec-cap">相关才艺</div><div class="workbench-skill">${esc(skillLine)}</div></div>
      <div class="sec"><div class="sec-cap">做什么</div>
        <div class="craftchips workbench-tabs" role="group" aria-label="材料分类">${kindChips}</div></div>
      <section class="studio-section" aria-labelledby="craftMaterialsLabel">
        <div class="studio-section-head"><h3 id="craftMaterialsLabel">放料</h3><span>同类至多 ${CRAFT_MAX_KINDS} 种 · 各一份</span></div>
        ${matHtml}
      </section>
      ${this.workbenchEffort('craftEffortLabel',chips,energy,needleDiscount)}
      <div class="sec"><div class="sec-cap">写一句灵感 · 可留空</div>
        ${this.workshopDraft('craftInsp',craftSel,'craft',CRAFT_INSPIRATION_MAX,'想做什么，或想送给谁？','craftInsp')}</div>
      <div class="sec"><div class="sec-cap">本件用料</div>
        <div class="craftsum"><b>${esc(selText)}</b>${total?`（${selList.length} 种 / ${total} 份 · 料钱约 ${selMatValue} 两）`:''}</div></div>
      ${this.workshopSubmit('开做',`精力 −${craftSel.energy-needleDiscount}`,
        'craftSubmit',canGo,'做成后才扣材料和精力。',errs[0],'craftGo')}
      ${formulas.length?`<details class="sec craft-formulas"${formulaOpen?' open':''}><summary class="sec-cap">隐藏方<span class="craft-chevron" aria-hidden="true">›</span></summary>${formulas.map(f=>{
        const count=craftInventoryCount(f.material);
        const ready=count>0&&craftSkillValue(f.skill)>f.threshold&&energy>=HIDDEN_FORMULA_ENERGY;
        return `<div class="sheet-note" style="margin:0 0 4px"><strong style="color:var(--emphasis)">${esc(f.material)}</strong> · 宫外黑市有售，${f.price} 两／份。</div>`+f.products.map(p=>`<button class="npcrow" ${ready?'':'disabled'} onclick="Game.craftHiddenFormula('${p.id}')">
          <span class="nr-main"><span class="nr-name">${p.name}</span><span class="nr-role">${p.effect}</span>
            <span class="nr-role"><strong style="color:var(--emphasis)">${esc(f.material)}</strong>×1（存 ${count}） · 精力 −${HIDDEN_FORMULA_ENERGY}</span></span></button>`).join('');
      }).join('')}</details>`:''}</div>`;
  },
  qualityClass(q){return {'粗陋':'q-rough','寻常':'q-normal','精巧':'q-fine','珍品':'q-rare','绝品':'q-epic'}[q]||'q-normal'},
  masteryText(v){v=Math.max(0,Math.min(100,Number(v)||0));return v>=100?'炉火纯青':v>=85?'烂熟':v>=60?'娴熟':v>=30?'渐熟':'生疏'},
  sheetCraftResult(){
    const it=craftResult;
    if(!it)return '<div class="sheet-note">暂无成品。</div>';
    const q=this.qualityClass(it.quality);
    const traits=(Array.isArray(it.traits)?it.traits:[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('');
    const canAgain=(state.energy??0)>=minCraftEnergy();
    return `<div class="paper-workbench"><div class="sec"><div class="sec-cap">成品</div>
      <div class="craftresult">
        <div class="cr-name">${esc(it.name)} <span class="qbadge ${q}">${esc(it.quality)}</span></div>
        <div class="cr-tags">${traits}<span class="tag">${esc(it.category||'手作')}</span></div>
        <div class="cr-desc">${esc(it.description||'')}</div>
        ${it.stitchPenalty?'<div class="sheet-note">走针少了些火候，品质降一档（最低为粗陋）。</div>':''}
        ${it.scentOrder?.length?`<div class="itemrow"><span>香序</span><span class="cnt">${esc(it.scentOrder.join(' → '))}</span></div>`:''}
        <div class="cr-effect"><b>效用</b>　${esc(craftEffectDescription(it))}</div>
        <div class="itemrow"><span>耗料</span><span class="cnt">${esc((it.materials||[]).join('、'))}</span></div>
        <div class="itemrow"><span>耗精力</span><span class="cnt num">${esc(it.energy??'—')}${it.needleworkSaved?' · 针线相助省 '+esc(it.needleworkSaved)+' 点':''}</span></div>
        <div class="itemrow"><span>手作人</span><span class="cnt">${esc(it.maker||'')}</span></div>
      </div></div>
      <div class="setbtns">
        <button class="btn btn-line" ${canAgain?'':'disabled style="opacity:.45"'} onclick="Game.craftAgain()">再做一个</button>
        <button class="btn btn-primary btn-paper" onclick="Game.closeCraftResult()">收好</button>
      </div></div>`;
  },
  /* 小厨房：选食材、投精力、写灵感 → 调 API 出一道菜 */
  sheetKitchen(){
    const energy=Math.round(state.energy??0);
    const mats=Cook.materials();
    const cells=mats.map(m=>this.materialPickCard(m,kitSel.mats,COOK_MAX_KINDS,true)).join('');
    const matHtml=cells?`<div class="studio-paper-stack workbench-materials">${cells}</div>`
      :'<div class="sheet-note">暂无食材。可领月份例或去市集采买。</div>';
    const selList=Object.keys(kitSel.mats).map(name=>({name,count:kitSel.mats[name]}));
    const selText=selList.length?selList.map(x=>`${x.name}×${x.count}`).join('、'):'尚未放食材';
    const total=selList.reduce((a,b)=>a+b.count,0);
    const selMatValue=selList.reduce((a,x)=>{const m=mats.find(y=>y.name===x.name);const t=Math.max(1,Math.min(4,Math.round(Number(m&&m.tier)||1)));return a+(CRAFT_MAT_VALUE[t]||2)*x.count},0);
    const chips=[10,20,30,40,50].map(v=>this.effortPick(v,kitSel.energy,energy<v,'kitEnergy')).join('');
    const delegated=kitSel.mode==='maid';
    const cooks=Cook.maidCooks(),done=Cook.delegatedThisTurn();
    const tabs=[['self','亲自下厨'],['maid','宫女代做']].map(([id,label])=>`<button class="craftchip${(delegated?id==='maid':id==='self')?' on':''}" aria-pressed="${delegated?id==='maid':id==='self'}" onclick="Game.kitMode('${id}')">${label}</button>`).join('');
    const maidChoices=cooks.map(c=>`<button type="button" class="studio-swatch workbench-maid" aria-pressed="${kitSel.maidId===c.id}" data-kitchen-maid="${escAttr(c.id)}" onclick="Game.kitMaid(this.dataset.kitchenMaid)"><span class="studio-swatch-title">${esc(c.name)}${c.specialist?' · 擅膳食':''}</span>${kitSel.maidId===c.id?'<span class="studio-seal" aria-hidden="true"></span>':''}</button>`).join('');
    const v=Cook.validate(Game.kitInput());
    const errs=v.errors;
    const canGo=v.ok;
    const skill=cookSkillValue();
    const book=libHeldBook(state,'烹饪'),bookCost=Math.max(0,focusEnergyCost('才艺修习')-practiceScentDiscount('book'));
    const next=skill<20?`距「精巧」还差 ${20-skill} 点`:skill<50?`距「珍品」还差 ${50-skill} 点`:skill<80?`距「绝品」还差 ${80-skill} 点`:'火候已到';
    return `<div class="paper-workbench" aria-label="小厨房">
      <div class="sec"><div class="sec-cap">厨下</div><div class="craftchips workbench-tabs" role="group" aria-label="下厨方式">${tabs}</div>
        ${delegated?`<div class="craftchips workbench-maids" role="group" aria-label="代做宫女">${done?'本旬已代做':maidChoices||'暂无负责膳食的宫女'}</div>`:`<div class="itemrow"><span>烹饪</span><span class="cnt num">${skill} · ${esc(SKILL_LEVEL(skill))}</span></div>
        <div class="itemrow"><span>火候</span><span class="cnt">${esc(next)}</span></div>
        ${book?`<button type="button" class="btn btn-line" ${energy<bookCost?'disabled':''} onclick="Game.practiceCookingBook()">照食谱修习 · ${esc(book.name)} · 精力 −${bookCost}</button>`:''}`}</div>
      <section class="studio-section" aria-labelledby="kitchenMaterialsLabel">
        <div class="studio-section-head"><h3 id="kitchenMaterialsLabel">放食材</h3><span>至多 ${COOK_MAX_KINDS} 种 · 各一份</span></div>
        ${matHtml}
      </section>
      ${delegated?'':this.workbenchEffort('kitchenEffortLabel',chips,energy)}
      <div class="sec"><div class="sec-cap">写一句灵感 · 可留空</div>
        ${this.workshopDraft('kitInsp',kitSel,'kitchen',COOK_INSPIRATION_MAX,'想做什么菜、什么口味、给谁吃？','kitInsp')}</div>
      <div class="sec"><div class="sec-cap">本道用料</div>
        <div class="craftsum"><b>${esc(selText)}</b>${total?`（${selList.length} 种 / ${total} 份 · 料钱约 ${selMatValue} 两）`:''}</div></div>
      ${this.workshopSubmit(delegated?'请宫女代做':'下厨',delegated?'不耗精力':`精力 −${kitSel.energy}`,
        'kitSubmit',canGo,'菜成后才扣食材；食材配得离谱，可能做成黑暗料理。',errs[0],'kitGo')}</div>`;
  },
  sheetCookResult(){
    const it=cookResult;
    if(!it)return '<div class="sheet-note">暂无菜式。</div>';
    const q=this.qualityClass(it.quality);
    const traits=(Array.isArray(it.traits)?it.traits:[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('');
    const canAgain=(state.energy??0)>=COOK_ENERGY_MIN||((state.energy??0)>=0&&Cook.maidCooks().length&&!Cook.delegatedThisTurn());
    return `<div class="paper-workbench"><div class="sec"><div class="sec-cap">${it.dark?'黑暗料理':'菜成'}</div>
      <div class="craftresult">
        <div class="cr-name">${esc(it.name)} <span class="qbadge ${q}">${esc(it.quality)}</span>${it.dark?'<span class="qbadge q-rough">黑暗</span>':''}</div>
        <div class="cr-tags">${traits}<span class="tag">小厨房</span></div>
        <div class="cr-desc">${esc(it.description||'')}</div>
        <div class="cr-effect"><b>尝味</b>　${esc(it.effect||'')}</div>
        <div class="itemrow"><span>耗料</span><span class="cnt">${esc((it.materials||[]).join('、'))}</span></div>
        <div class="itemrow"><span>耗精力</span><span class="cnt num">${esc(it.energy??'—')}</span></div>
        ${it.craftValue?`<div class="itemrow"><span>估价</span><span class="cnt num">${it.dark?`残料半价 ${esc(it.craftValue)} 两`:`料钱 ${esc(it.matValue||0)} ＋ 工钱 ${esc(it.labor||0)} ＝ ${esc(it.craftValue)} 两`}</span></div>`:''}
        <div class="itemrow"><span>吃用回补</span><span class="cnt num">${it.dark?'看运气':'精力 +'+foodRestoreOf(it)}</span></div>
        ${it.wisdomGain?`<div class="itemrow"><span>慧心</span><span class="cnt num">+${esc(it.wisdomGain)}</span></div>`:''}
        ${it.skillGain===0?'':`<div class="itemrow"><span>烹饪</span><span class="cnt num">+${esc(it.skillGain||1)}</span></div>`}
        <div class="itemrow"><span>下厨人</span><span class="cnt">${esc(it.maker||'')}</span></div>
      </div></div>
      <div class="setbtns">
        <button class="btn btn-line" ${canAgain?'':'disabled style="opacity:.45"'} onclick="Game.kitAgain()">再下一厨</button>
        <button class="btn btn-primary btn-paper" onclick="Game.closeCookResult()">收好</button>
      </div>
      <div class="sheet-note">可在行囊中吃用或赠人。</div></div>`;
  },
  hideRestTip(){$('#restModal').classList.remove('on')},
  dawnReport(r){
    const night=r&&r===chamberCurrent()?r:null;
    Game._chamberReport=night;
    $('#dawnTitle').textContent=night?(night.paused?'夜话暂歇':night.visit?'今夜 · 迎驾':'今夜 · 赴召'):'敬事房 · 昨夜';
    $('#dawnBody').innerHTML=this.markHtml(dawnReportHtml(r));
    $('#dawnOps').innerHTML=night?.paused?
      `<button class="btn btn-primary btn-paper" onclick="Game.openChamberScene()">${CHAMBER_BUTTONS.resume}</button>`:
      night?'<button class="btn btn-line" onclick="Game.closeDawn()">略过</button><button class="btn btn-primary btn-paper" onclick="Game.openChamberScene()">入帐相见</button>':
      '<button class="btn btn-primary" onclick="Game.closeDawn()">记下了</button>';
    $('#dawnModal').classList.add('on');
  },
  courtNewsLine(row,c){
    const step=c.trail[row.beat];
    const prior=c.trail.slice(0,row.beat).findLast(r=>r.heard!=null&&(r.notice||r.input));
    const lead=publicCourtLead(c,step);
    const label=lead?.label&&!courtDetained()&&!disguiseActive(state)?lead.label:'';
    const route=lead?.review?'court-review':lead?.hurt&&!c.moves.rescue?'court-rescue':'';
    const request=['试探','私请'].includes(step?.title)?
      (step.success?step.title==='试探'?' court-offer':' court-plea':' court-return'):'';
    const cap='<div class="court-tidings'+request+'"><b>'+esc(c.item)+'</b></div>';
    // 上回只摘已读的公开结果或自己的回音。暗账里记的动机、作证顾虑、扣减不能带进来。
    const echoed=prior?.move==='sponsor'&&state.npcLife?.counsels?.some(r=>r.caseId===c.id&&r.act==='sponsor'&&r.echo===state.turn);
    const last=prior?.notice?.slice(prior.breakAt||0)||(prior?.input&&!echoed?prior.fact:'')||'';
    const before=last&&last!==row.text?'<div class="court-before">上回　'+esc(last.length>72?last.split(/[。！？]/).filter(Boolean)[0]+'。':last)+'</div>':'';
    const bond=step?.success&&['结盟','策反'].includes(step.title)?(step.spokenSupport?' court-support':' court-guarantee'):'';
    const split=step?.breakAt;
    const hint=label&&lead.example?' data-court-example="'+escAttr(lead.example)+'"':'';
    const body='<div class="court-account'+bond+'"'+hint+'>'+(split?esc(row.text.slice(0,split))+
      '<div class="court-reply">'+esc(row.text.slice(split))+'</div>':esc(row.text))+'</div>';
    const guide=label&&route?'<div class="court-route '+route+'"><span>'+esc(label)+'</span></div>':'';
    return cap+before+body+guide;
  },
  courtStepHtml(c,r){
    const part=(key,t)=>t?'<p><b>'+key+'</b>'+esc(t)+'</p>':'';
    if(r.ruling)return '<div class="court-choice court-judgment">'+part('人证',r.testimony)+
      part('裁断',r.ruling)+part('处分',r.penalty)+'</div>';
    if(!r.by)return '<p>'+esc(r.fact)+'</p>';
    const label=r.source==='谋划'?'模型谋划':r.adopted?'模型起意，依局势行动':'依局势行动';
    const source=[label,r.grounded&&'动机依实情',r.follow&&'延续上回打算',
      (!r.fallback||r.channel==='应变')&&r.channel,r.fallback].filter(Boolean).join(' · ');
    const status=r.odds===0?'警信拦下了这一步':r.odds!=null?(r.success?'得手':'受阻')+' · 当时成算 '+r.odds+'%':'';
    const info=[status,'两人交情 '+(r.tie>0?'+':'')+r.tie].filter(Boolean).join('　');
    return '<div class="court-choice"><div class="court-step-source">'+esc(source)+'</div>'+
      part('所求',r.why)+part('出手',r.act)+part('结果',r.impact)+part('打算',r.intent)+
      '<div class="court-impact">'+esc(info)+'</div></div>';
  },
  courtStakesHtml(c,name,r){
    const edge=c.edge[0]-c.edge[1],leader=edge>0?c.actor:c.victim;
    const balance=Math.abs(edge)<2?'两宫相持':name(leader)+'暂占上风';
    const seat=c.ally&&courtHandler(c)?name(c.witness)+'替'+name(c.ally)+(c.spokenSupport?'说话':'作保'):'';
    const latest=c.trail.at(-1)===r;
    const live=latest&&c.closed==null;
    const text=live&&!c.inquest&&!c.hazard&&!c.claim?balance+'　'+seat:'';
    const proofs=c.traces.filter(t=>c.trail[t.index]===r).map(t=>{
      const status=c.moves.destroy||t.lost?'失证':c.moves.protect&&c.protectedAt>=t.index?'你已封存':t.checked?'已核过原物':'尚待复核';
      return '<span class="court-trace">第'+xunNoOf(c.trail[t.index].turn)+'旬　'+name(t.by)+' · '+esc(t.move)+'　'+status+
        '<span class="court-mark">留痕　'+esc(t.sign)+'</span></span>';
    });
    const active=live&&courtEvidence(c,c.claim?.against||c.hazard?.by);
    if(active&&active.holder&&!c.moves.destroy){
      const stance=courtWitnessChoice(c,active);
      proofs.push(name(active.holder)+(stance.who?'愿意作证':'不肯作证')+'　'+esc(stance.why));
    }
    if(latest&&c.held&&!c.reopened&&!c.reconsidered&&c.trail.at(-1).title==='悬案'){
      const w=name(c.witness);
      const question=courtReviewable(c,true)?'你还能劝'+w+'补证，最迟第'+xunNoOf(c.closed+2)+'旬':
        courtReviewable(c)?w+'如今肯署名，原告有机会重审':'原物已核，仍缺'+w+'的证词';
      proofs.push(question);
    }
    const found=proofs.length?'<div class="court-evidence">'+proofs.join('<br>')+'</div>':'';
    return '<div class="court-stakes">'+(r===c.trail[0]?'<strong>'+esc(c.stake)+'</strong><div>'+esc(c.reason)+'</div>':'')+
      (text?'<div class="court-balance">'+text+'</div>':'')+found+'</div>';
  },
  showPalaceNews(entries,letters=[],night=null){
    const echoes=entries.filter(row=>row.kind?.startsWith('递话/')||row.kind?.startsWith('暗流/回音/'));
    const spies=entries.filter(row=>row.kind?.startsWith('眼线/'));
    const warnings=entries.filter(row=>row.kind==='暗流/待应对');
    const severe=entries.filter(row=>row.kind?.startsWith('暗流/重案')||row.kind==='暗流/处分期满');
    const palace=entries.filter(row=>!privateCourtNews(row.kind)&&!severe.includes(row));
    const promises=entries.filter(row=>row.kind?.startsWith('约定/')||row.kind==='派系/回音');
    const grouped=new Set([...echoes,...spies,...warnings,...severe,...palace,...promises]);
    const privateNotes=entries.filter(row=>!grouped.has(row));
    const section=(title,body)=>body?`<section class="sec"><div class="sec-cap">${title}</div>${body}</section>`:'';
    const newsClass=row=>row.kind==='六宫/当众'?'journal-public':row.kind?.startsWith('暗流/回音/')?'layout-echo':
      echoes.includes(row)?'court-echo':row.current?(row.kind==='身故'?'court-obituary':'court-bulletin'):
      row.kind?.startsWith('暗流/败局/')?'court-defeat':'';
    const list=rows=>rows.length?'<ul>'+rows.map(row=>{
      const cls=newsClass(row);
      const story=row.current&&courtCurrents().find(c=>c.id===row.current);
      if(story?.kind==='free')return '<li class="'+cls+' court-free">'+this.courtNewsLine(row,story)+'</li>';
      const topic=story&&courtPublicSubject(story);
      const lead=topic?'<b class="court-subject">'+esc(topic)+'</b>':'';
      return (cls?'<li class="'+cls+'">':'<li>')+lead+esc(row.text)+'</li>';
    }).join('')+'</ul>':'';
    $('#palaceNewsTitle').textContent='本旬新鲜事';
    $('#palaceNewsBody').innerHTML=this.markHtml(
      section('等你拿主意',this.xunChoiceRows())+section('暗流',list(warnings)+list(severe)+(severe.length&&courtCrisisActive()?'<button class="btn btn-line" onclick="Game.openCourtCrisis()">查看重案</button>':''))
      +section('敬事房',night?dawnReportHtml(night,true):'')
      +section('你的言行有了回音',list(echoes))
      +section('宫中二三事',list(palace))
      +section(letters.some(a=>a.record?.outside)?'来信':'家书',letters.map((row,i)=>`<div class="itemrow"><span style="flex:1;min-width:0;overflow-wrap:anywhere"><strong>${esc(row.title)}</strong><br>${esc(row.record?.outside&&typeof OutsideTalk!=='undefined'?OutsideTalk.status(row.record):row.text||'')}</span><button type="button" class="minibtn" style="flex:none" onclick="Game.openPalaceNewsLetter(${i})">查看</button></div>`).join(''))
      +section('眼线密报',list(spies))+section('私下递话',list(privateNotes))+section('约定回音',list(promises)));
    $('#palaceNewsModal').classList.add('on');
    $('#palaceNewsClose').focus();
  },
  showQuestNotice(q){ // 要紧事：多条合并一窗，只留事名；详情在「宫务 · 行事」
    const list=(Array.isArray(q)?q:[q]).filter(Boolean);
    if(!list.length)return;
    Game._questNotice=list[0];Game._questNoticeList=list;Game._questOpen=true;
    const allDone=list.every(x=>x.kind==='done');
    $('#questTitle').textContent=allDone?'要紧事已结':'要紧事';
    const line=x=>{
      const suffix=x.kind==='done'?(x.stage==='已作废'?' · 已作废':' · 已完成')
        :x.kind==='reply'?' · 回音到了':x.kind==='todo'?' · 新增待办':'';
      const due=x.kind==='new'&&x.dueText?' · '+esc(x.dueText):'';
      return `<div class="itemrow"><span>${esc(x.title)}${suffix}</span><span class="cnt">${due}</span></div>`;
    };
    $('#questBody').innerHTML=this.markHtml(list.map(line).join(''));
    const go=$('#questGoBtn');if(go)go.style.display=allDone?'none':'';
    $('#questBtn').textContent='记下了';
    $('#questModal').classList.add('on');
  },
  actResult(title,flavor,deltas,receipt='',discussion=false){
    const list=Array.isArray(deltas)?deltas.filter(Boolean):[];
    $('#actTitle').innerHTML=this.markHtml(esc(title));
    const html=esc(flavor).replace(/\n/g,'<br>')+
      (list.length?'<div class="deltas" style="margin-top:12px">'+list.map(d=>`<div class="delta"><span>${esc(d)}</span></div>`).join('')+'</div>':'')+
      (receipt?'<div class="court-now court-receipt'+(discussion?' court-discussion':'')+'">'+esc(receipt)+'</div>':'<div class="act-note">数值变化记入旬末小结，歇下一旬时统一查看。</div>');
    $('#actBody').innerHTML=this.markHtml(html);
    $('#actModal').classList.add('on');
  },
  /* 面板 */
  sheetStack:[],
  openNurseryHeir(i){
    this._nurseryHeir=i;
    this.openSheet('子女详情');
  },
  openSheet(name,tabEl,param){
    if((name==='命途'||name==='结局'||name==='绘卷')&&phase==='FOCUS_SELECT'&&typeof LifeEndingUI!=='undefined'){
      if($('#sheet').classList.contains('on'))this.closeSheet();
      return LifeEndingUI.open();
    }
    if(name==='行囊')bagPaneTouched=false;
    if(name==='差事安排'){this._dutySelection=null;this._dutyReturnJob=null}
    if(name==='吩咐'){gongpuPane='宫人';name='宫谱'} // 旧入口兜底：本宫宫人统一从宫谱进入
    if(name==='局面')name='大事记'; // 局面页已撤：要紧事进宫务·行事，顶栏时间直开大事记
    if(name==='藏书阁'){libOpen={};Game.findHiddenFormulas();}
    if(name==='宫务'&&(typeof pendingResponse==='function'&&pendingResponse(state)||gongPane==='宴席'&&this.festivalUnread()))gongPane='行事'; // 上回的页签不替本旬新宴席消红点
    document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t===tabEl));
    this.sheetStack=[];this._itemPicker=null;this.renderSheet(name,param);
    const scrim=$('#scrim'),sheet=$('#sheet');
    // 新插入内容与开窗来自同一点击时，先提交关闭态再开始过渡。
    if(!sheet.classList.contains('on')&&globalThis.matchMedia?.('(prefers-reduced-motion:no-preference)').matches){
      void sheet.offsetWidth;
    }
    scrim.classList.add('on');sheet.classList.add('on');
  },
  closeSheet(){
    if(phase==='PROFILE'){toast('请先确认档案');return}
    Game.cancelBargain?.();
    Game.cancelMindRead?.();
    this._stockView=this._itemPicker=null;
    if(Game._shiftItem)Game.closeShiftCharm();
    Game._targetPick=null;
    Game._workshopDraft?.abort();
    Game.cancelForgeryDraft?.();
    Game.cancelSaveImport?.();
    if($('#sheetTitle')?.textContent==='墨妙斋')studioResult=null;
    document.querySelectorAll('.tab.active').forEach(t=>t.classList.remove('active'));
    $('#scrim').classList.remove('on');$('#sheet').classList.remove('on');
    if(state?.layoutReveal&&phase==='FOCUS_SELECT'&&!Game._layoutJob){
      Game.revealLayoutResult(layoutReceipt(state,state.layoutReveal.id));return;
    }
    const fromSupply=Game._xunSupply;
    Game._xunSupply=false;
    if(fromSupply){if(!flushQuestQueue()&&!Game._endXunOpening())Game.seekPromotion();}
    else if(state)schedulePalaceNotices(); // 等当前按钮发起的剧情或结果进入界面后再决定是否弹窗
  },
  renderSheet(name,param,keepScroll){
    if(typeof Game!=='undefined')Game.cancelBargain?.();
    this._stockView=null;
    if(this._itemPicker?.name!==name)this._itemPicker=null;
    if(typeof Game!=='undefined'&&Game._targetPick?.page!==name)Game._targetPick=null;
    if(typeof Game!=='undefined'&&Game._mindRequest&&(name!=='NPC详情'||param!==Game._mindRequest.id))Game.cancelMindRead();
    if((name==='命途'||name==='结局'||name==='绘卷')&&phase==='FOCUS_SELECT'&&typeof LifeEndingUI!=='undefined'){
      if($('#sheet').classList.contains('on'))this.closeSheet();
      return LifeEndingUI.open();
    }
    if(typeof Game!=='undefined'){
      Game._workshopDraft?.abort();
      Game.cancelForgeryDraft?.();
      Game.cancelSaveImport?.();
    }
    if(name==='吩咐'){gongpuPane='宫人';name='宫谱'}
    if(name==='局面')name='大事记';
    const title=$('#sheetTitle'),B=$('#sheetBody');
    B.classList?.remove('skill-sheet-enter');
    const studioChoice=keepScroll&&['墨妙斋','手作','小厨房'].includes(name)&&title.textContent===name&&document.activeElement&&B.contains(document.activeElement)?document.activeElement?.dataset?.studioChoice:'';
    const scrollTop=keepScroll?B.scrollTop:0;
    const paneScrollTop=keepScroll?(B.querySelector('.sheet-spane')?.scrollTop||0):0;
    const formulaOpen=keepScroll&&name==='手作'&&title.textContent===name&&B.querySelector('.craft-formulas')?.open;
    const oldNav=title.textContent===name?B.querySelector('[data-slide-tabs]'):null;
    const oldMarker=oldNav?.querySelector('.sheet-tab-marker');
    const previous=oldMarker?.getBoundingClientRect();
    const keepFocus=oldNav?.contains(document.activeElement);
    title.textContent=name==='NPC详情'?'人物详情':name;
    $('#sheet')?.classList?.toggle?.('settings-sheet',name==='设置');
    if(title.dataset){
      const marks={
        flower:['状态','位份','位份表','子女','子女详情','亲眷详情','宫外故交','NPC详情','妃嫔详情','宫人详情','迷糊蝶'],
        bag:['行囊','物品','物品详情','商城','商品详情','采买','采买详情','东市','西市','铺子','黑市','提交待办物品'],
        book:['宫谱','人物','藏书阁','大事记','绘卷','结局','命途','完整记录','家中来信','宫外来信','当面所托','递信回报','内务府案卷','份例簿','剧情详情'],
        lantern:['宫务','待办详情','情报详情','布局','差事安排','核查宫务','宴席','暗流重案','查看暗流账','设置'],
        fan:['手作','手作结果','墨妙斋','才艺修习','才艺详情','修习练法','献艺','对弈','求艺','节宴献艺','外观','陈设住处'],
        vessel:['小厨房','小厨房结果','传膳','太医院','问诊','个人脉案','翻阅妃嫔脉案','迷香','密用'],
      };
      title.dataset.mark=Object.keys(marks).find(key=>marks[key].includes(name))||'flower';
    }
    if(name==='状态')B.innerHTML=this.sheetStatus();
    else if(name==='位份')B.innerHTML=this.rankPaneHtml();
    else if(name==='位份表')B.innerHTML=this.rankTableHtml();
    else if(name==='差事安排')B.innerHTML=this.sheetDutyCouncil(param);
    else if(name==='待办详情')B.innerHTML=this.sheetPendingDetail(param);
    else if(name==='情报详情')B.innerHTML=this.sheetCourtIntel(param);
    else if(name==='伪造把柄'){
      B.innerHTML=this.sheetForgeLeverage();
      Game.bindForgeryForm?.($('#forgeLeverageForm'));
    }
    else if(name==='把柄详情')B.innerHTML=this.sheetLeverageDetail(param);
    else if(name==='提交待办物品')B.innerHTML=this.sheetPendingDelivery(param);
    else if(name==='暗流重案')B.innerHTML=this.sheetCourtCrisis();
    else if(name==='剧情详情')B.innerHTML=this.sheetPlotDetail(param);
    else if(name==='命途')B.innerHTML=this.sheetDestiny();
    else if(name==='行囊')B.innerHTML=this.sheetItems();
    else if(name==='才艺修习')B.innerHTML=this.sheetSkills();
    else if(name==='才艺详情')B.innerHTML=this.sheetSkillDetail(param);
    else if(name==='修习练法')B.innerHTML=this.sheetSkillPractice();
    else if(name==='节宴献艺')B.innerHTML=this.sheetFestPerf();
    else if(name==='求艺')B.innerHTML=this.sheetUnlock(param);
    else if(name==='物品')B.innerHTML=this.sheetGift();
    else if(name==='献艺')B.innerHTML=this.sheetInterPerform();
    else if(name==='对弈')B.innerHTML=this.sheetInterChess();
    else if(name==='问诊')B.innerHTML=this.sheetInterConsult();
    else if(name==='藏书阁')B.innerHTML=this.sheetLibrary();
    else if(name==='墨妙斋')B.innerHTML=this.sheetStudio();
    else if(name==='传膳')B.innerHTML=this.sheetMeal();
    else if(name==='手作')B.innerHTML=this.sheetCraft(formulaOpen);
    else if(name==='手作结果')B.innerHTML=this.sheetCraftResult();
    else if(name==='小厨房')B.innerHTML=this.sheetKitchen();
    else if(name==='小厨房结果')B.innerHTML=this.sheetCookResult();
    else if(name==='物品详情')B.innerHTML=this.sheetItemDetail(param);
    else if(name==='陈设住处')B.innerHTML=this.sheetRoomDisplay(param);
    else if(name==='择人')B.innerHTML=this.sheetMeetTargets();
    else if(name==='迷香')B.innerHTML=this.sheetIncenseTargets();
    else if(name==='密用')B.innerHTML=this.sheetHiddenFormulaTargets();
    else if(name==='赠结')B.innerHTML=this.sheetKnotTargets();
    else if(name==='商城')B.innerHTML=this.sheetShop();
    else if(name==='商品详情')B.innerHTML=this.sheetShopDetail(param);
    else if(name==='采买')B.innerHTML=this.sheetMarket();
    else if(name==='采买详情')B.innerHTML=this.sheetMarketDetail(param);
    else if(name==='出宫')B.innerHTML=this.sheetOuting();
    else if(name==='东市'||name==='西市')B.innerHTML=this.sheetCityMarket(name==='东市'?'eastMarket':'westMarket');
    else if(name==='铺子'){this._cityStall=param;B.innerHTML=this.sheetCityStall(param?.key,param?.index);}
    else if(name==='黑市')B.innerHTML=this.sheetBlackMarket();
    else if(name==='种植'&&typeof CourtyardPlanting!=='undefined')B.innerHTML=CourtyardPlanting.view();
    else if(name==='大事记')B.innerHTML=this.sheetChronicle();
    else if(name==='六宫')B.innerHTML=this.sheetPalaceResidence(param);
    else if(name==='太医院')B.innerHTML=this.sheetHospital();
    else if(name==='翻阅妃嫔脉案')B.innerHTML=this.sheetConsortPulse(param);
    else if(name==='份例簿')B.innerHTML=this.sheetAllowanceRegister();
    else if(name==='内务府案卷')B.innerHTML=this.sheetOfficeDocket();
    else if(name==='司衣坊'&&typeof Wardrobe!=='undefined')B.innerHTML=Wardrobe.getView();
    else if(name==='核查宫务')B.innerHTML=this.sheetOfficeAudit(param);
    else if(name==='拜访太医')B.innerHTML='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回太医院</button>'+this.sheetVisit('医');
    else if(name==='个人脉案')B.innerHTML=this.sheetHospitalRecords();
    else if(name===HOSPITAL_CASE.title)B.innerHTML=this.sheetHospitalCase();
    else if(name==='马球场')B.innerHTML=this.sheetHorse();
    else if(name==='子女')B.innerHTML=this.sheetHeirs();
    else if(name==='子女详情')B.innerHTML=this.sheetHeirs(this._nurseryHeir);
    else if(name==='择师')B.innerHTML=this.sheetHeirTeacher(param);
    else if(name==='宫谱'||name==='人物')B.innerHTML=this.sheetRegistry(param);
    else if(name==='亲眷详情')B.innerHTML=this.sheetFamilyPerson(param);
    else if(name==='宫外故交')B.innerHTML=OutsideTalk.friendDetail(param);
    else if(['家中来信','宫外来信','当面所托','递信回报'].includes(name))B.innerHTML=this.familyIncomingHtml(param);
    else if(name==='回府家事')B.innerHTML=this.sheetFamily(true,param);
    else if(name==='NPC详情')B.innerHTML=this.sheetNpcDetail(param);
    else if(name==='宫人详情')B.innerHTML=this.sheetServantDetail(param);
    else if(name==='完整记录')B.innerHTML=this.sheetNpcFullActivity(param);
    else if(name==='宫务')B.innerHTML=this.sheetGongwu();
    else if(name==='布局')B.innerHTML=this.sheetIntrigue();
    else if(name==='设置')B.innerHTML=this.sheetSettings();
    else if(name==='编辑数值')B.innerHTML=typeof DevNumbers!=='undefined'?DevNumbers.panel():'';
    else if(name==='查看暗流账')B.innerHTML=this.sheetPreviewLedger(param);
    this.markNames(B);
    B.scrollTop=scrollTop;
    const paneEl=B.querySelector('.sheet-spane');if(paneEl)paneEl.scrollTop=paneScrollTop;
    if(studioChoice){
      const next=[...B.querySelectorAll('[data-studio-choice]')].find(el=>el.dataset.studioChoice===studioChoice);
      next?.focus({preventScroll:true});
    }
    const nav=B.querySelector('[data-slide-tabs]');
    const tab=nav?.querySelector('button.on');
    if(tab)this.slideSheetTab(nav,tab,previous,oldNav?.scrollTop||0,keepFocus);
  },
  slideSheetTab(nav,tab,previous,scroll,keepFocus){
    nav.scrollTop=scroll;
    const box=nav.getBoundingClientRect(),target=tab.getBoundingClientRect();
    const marker=document.createElement('span');
    marker.className='sheet-tab-marker';
    marker.setAttribute('aria-hidden','true');
    marker.style.inset=`${target.top-box.top+nav.scrollTop}px auto auto ${target.left-box.left}px`;
    marker.style.width=target.width+'px';
    marker.style.height=target.height+'px';
    nav.append(marker);
    nav.classList.add('has-slide-marker');
    if(keepFocus)tab.focus({preventScroll:true});
    if(!previous||!target.width||!matchMedia('(prefers-reduced-motion:no-preference)').matches)return;
    const x=previous.left-target.left,y=previous.top-target.top;
    const scale=previous.width/target.width;
    if(x||y||scale!==1)marker.animate([{transform:`translate(${x}px,${y}px) scaleX(${scale})`},{transform:'none'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
  },
  goSheet(name,param){
    if(name==='编辑数值'&&(typeof DevNumbers==='undefined'||!DevNumbers.supported()))return;
    if(name==='查看暗流账'&&!this.previewLedgerEnabled())return;
    if(name==='藏书阁'){libOpen={};Game.findHiddenFormulas();}
    if(name==='采买详情')this._marketListScroll={body:$('#sheetBody').scrollTop,pane:$('#sheetBody .sheet-spane')?.scrollTop||0};
    const previousPage=$('#sheetTitle').textContent;
    this.sheetStack.push(previousPage==='人物详情'?'NPC详情':previousPage);
    if(name==='物品'||name==='提交待办物品')this._itemPicker=null;
    this.renderSheet(name,param);
    if(previousPage==='才艺修习'&&(name==='修习练法'||name==='求艺')){
      $('#sheetBody').classList.add('skill-sheet-enter');
    }
  },
  sheetBack(){const prev=this.sheetStack.pop();if(prev){this.renderSheet(prev,prev==='差事安排'?this._dutyReturnJob:undefined);if(prev==='采买'){const scroll=this._marketListScroll||{};$('#sheetBody').scrollTop=scroll.body||0;const pane=$('#sheetBody .sheet-spane');if(pane)pane.scrollTop=scroll.pane||0;}}else this.closeSheet()},
  splitPanes(key,panes){ // 左栏子菜单＋右侧分栏内容；key 记忆上次选中的子菜单
    const sel=(this._paneSel||{})[key];
    const act=panes.some(p=>p.k===sel)?sel:panes[0].k;
    (this._paneSel=this._paneSel||{})[key]=act;
    return `<div class="sheet-split" data-split="${escAttr(key)}"><div class="sheet-snav sliding-snav" style="--selection:${panes.findIndex(p=>p.k===act)}">${panes.map(p=>`<button class="${p.k===act?'on':''}" data-pane="${escAttr(p.k)}" onclick="UI.paneTo(this)">${esc(p.k)}${p.n!=null?`<span class="snav-n">${esc(p.n)}</span>`:''}</button>`).join('')}</div><div class="sheet-spane">${panes.map(p=>`<div class="sheet-pane${p.k===act?' on':''}" data-pane="${escAttr(p.k)}">${p.html}</div>`).join('')}</div></div>`;
  },
  paneTo(btn){ // 点左栏子菜单：右侧切换对应内容（不整页重渲染）
    const wrap=btn.closest('.sheet-split');if(!wrap)return;
    const key=wrap.dataset.split;if(key)(this._paneSel=this._paneSel||{})[key]=btn.dataset.pane;
    const nav=btn.parentElement;
    nav.style.setProperty('--selection',[...nav.children].indexOf(btn));
    for(const tab of nav.children)tab.classList.toggle('on',tab===btn);
    wrap.querySelectorAll(':scope > .sheet-spane > .sheet-pane').forEach(p=>p.classList.toggle('on',p.dataset.pane===btn.dataset.pane));
    wrap.querySelector(':scope > .sheet-spane').scrollTop=0;
    $('#sheetBody').scrollTop=0; // 矮屏由外层滚动，换页也应回到顶部
  },
  flashDeltas(list){ // 当场结算的数值变动：底部灰色小窗，几息自散
    if(!list||!list.length)return;
    const el=$('#deltas');if(!el)return;
    const rows=list.slice(0,6),more=list.length-rows.length;
    el.innerHTML=rows.map(t=>`<div>${this.markHtml(esc(t))}</div>`).join('')+(more>0?`<div class="dl-more">另 ${more} 项</div>`:'');
    el.classList.add('on');
    clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),4200);
  },
  meter(nm,v,cls,lv){return `<div class="meter ${cls}"><span class="meter-nm">${esc(nm)}</span><span class="meter-track"><span class="meter-fill" style="width:${clamp01_100(Number(v)||0)}%"></span></span><span class="meter-v num">${esc(v)}</span>${lv?`<span class="meter-lv">${esc(lv)}</span>`:''}</div>`},
  ruleInfoButton(kind,label){
    return `<button type="button" class="rule-info" aria-label="${label}" aria-haspopup="dialog" onclick="UI.showRules('${kind}')"><span aria-hidden="true">i</span></button>`;
  },
  // Older WebKit has no CSS overlay transition. Keep the native top layer
  // alive during its brief fade instead of replacing focus/keyboard behavior.
  nativePopupTransition(){
    return !globalThis.CSS||(CSS.supports('transition-behavior:allow-discrete')&&CSS.supports('overlay:auto'));
  },
  openNativePopup(dialog){
    if(!this.nativePopupTransition()&&!dialog._popupHandlers){
      dialog._popupHandlers=true;
      dialog.addEventListener('cancel',event=>{
        if(event.defaultPrevented)return;
        event.preventDefault();UI.closeNativePopup(dialog);
      });
      dialog.addEventListener('submit',event=>{
        const form=event.target;
        if(event.defaultPrevented||(event.submitter?.getAttribute('formmethod')||form.method)?.toLowerCase()!=='dialog')return;
        event.preventDefault();UI.closeNativePopup(dialog,event.submitter?.value||'');
      });
    }
    if(!dialog.open)dialog.showModal();
  },
  closeNativePopup(dialog,value){
    if(!dialog.open||dialog.classList.contains('popup-leaving'))return;
    const close=()=>{
      dialog.classList.remove('popup-leaving');
      dialog.inert=false;
      if(dialog.open)value===undefined?dialog.close():dialog.close(value);
    };
    if(this.nativePopupTransition()||globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches){
      close();return;
    }
    dialog.classList.add('popup-leaving');
    dialog.inert=true;
    const ended=e=>{if(e.target===dialog&&e.animationName==='popup-native-out')finish();};
    let timer;
    const finish=()=>{clearTimeout(timer);dialog.removeEventListener('animationend',ended);close();};
    dialog.addEventListener('animationend',ended);
    timer=setTimeout(finish,290); // 兼容动画被系统取消或页面切到后台
  },
  showEvidenceCheck({route,title,found,desc,report,cost}){
    const dialog=$('#evidenceDialog');if(!dialog||dialog.open)return;
    $('#evidenceDialogTitle').textContent='查证 · '+route;
    const lines=['你命人去'+route+'，把「'+title+'」调出来逐项核对。',found?desc:'问了一圈，没找到能核对的凭据，这条线索未能核实。',report,'精力 −'+cost];
    $('#evidenceDialogBody').innerHTML=lines.filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('');
    this.openNativePopup(dialog);
  },
  showRules(kind){
    const dialog=$('#rulesDialog');
    if(dialog.open)return;
    const faction=kind==='faction';
    $('#rulesDialogTitle').textContent=faction?'派系规则':'体质与根基';
    const body=$('#rulesDialogBody');
    body.innerHTML=faction?this.sheetFactionRules():this.constitutionRules();
    body.scrollTop=0;
    this.openNativePopup(dialog);
  },
  constitutionRules(){
    const p=state.protagonist,qi=Number(p.attributes?.体质)||0,base=Number(p.constitutionBase)||0;
    const status=base>0&&qi>base?`气血高出根基 ${qi-base} 点，每旬回落 1 点。`
      :base>0&&qi===base?'气血已达根基。':'';
    return `<p>斜线前是你现在的气血，后面是气血根基。体虚时可散步或用药恢复，普通恢复到根基就停。每低于气血上限 1 点，旬首少恢复 5 点精力，最低为 0。</p>
      <p>骑射每提高满 20 点，根基加 1 点；部分滋补也能提高根基。</p>
      ${status?`<p>${esc(status)}</p>`:''}`;
  },
  sheetStatus(){
    const p=state.protagonist,at=p.attributes||{},sk=p.skills||{};
    const base=Number(p.constitutionBase)||0;
    const salary=monthlySalaryFor(p.rank);
    const tiMeter=(base>0)?`<div class="meter m-ink meter-constitution"><span class="meter-nm"><span class="constitution-label">体质${this.ruleInfoButton('constitution','体质与根基说明')}</span></span><span class="meter-track"><span class="meter-fill" style="width:${clamp01_100(Number(at['体质'])||0)}%"></span></span><span class="meter-v num">${esc(at['体质']??'—')}／${esc(base)}</span></div>`:'';
    const attrs=Object.entries(at).filter(([k])=>!(k==='体质'&&base>0)).map(([k,v])=>this.meter(k==='才华'?'慧心':k,v,['忌惮','外貌'].includes(k)?'m-cinnabar':'m-indigo')).join('');
    const fall=state.npcLife?.downfall;
    const standing=fall?.log?.length||fall?.cold||mlFavor(state)<0?
      '<div class="itemrow court-standing"><span>宠爱</span><span class="cnt num">'+esc(mlFavor(state))+(fall?.cold?' · 冷宫':'')+'</span></div>':'';
    const skills=Object.entries(sk).map(([name,v])=>{
      const kk=skillPoolKeyOf(name);
      return `<div class="sklink" role="button" tabindex="0" data-skill="${escAttr(kk)}" onclick="UI.goSheet('才艺详情',this.dataset.skill)">${this.meter(name,v,(Number(v)||0)>100?'m-gold':'m-indigo',SKILL_LEVEL(Number(v)||0))}<span class="sk-go">详情›</span></div>`;
    }).join('');
    const talent=`<div class="itemrow"><span>慧心</span><span class="cnt num">${esc(wisdomOf(state))}</span></div>`;
    const dg=disguiseActive(state);
    const disguiseRow=dg?`<div class="sheet-note">易容：${esc(dg.name)}${dg.rank?` · ${esc(dg.rank)}`:''}（本旬）${dg.desc?`<br>${esc(dg.desc)}`:''}</div>`:'';
    const panes=[
      {k:'属性',html:`<div class="sec status-attributes"><div class="status-meters">${this.meter('精力',Math.round(state.energy??ENERGY_MAX),'m-cinnabar')}${tiMeter}${attrs||'<div class="sheet-note">—</div>'}</div>${standing}${disguiseRow}
        <div class="itemrow"><span>月俸</span><span class="cnt num">每月 ${esc(salary)} 两</span></div></div>`},
      {k:'才艺',html:`<div class="sec">${skills||'<div class="sheet-note">—</div>'}${talent}</div>`}
    ];
    panes.push({k:'孕事',html:this.nightLedgerHtml()});
    const {epithet,title,rank}=protagonistRankParts(state);
    const home=Game.homeLocation();
    const caption=courtInExile()?'冷宫':[epithet,courtLabel(title||rank),home].filter(Boolean).join(' · ');
    const portrait=`<div class="status-portrait">${avatarHtml(p.name,'status-avatar')}
      <div><div class="status-caption">${esc(caption)}</div><div class="status-name">${esc(p.name||'主角')}</div></div></div>`;
    return portrait+this.splitPanes('状态',panes);
  },
  rankPaneHtml(){ // 晋位：四项实绩满足一项即可呈报，每多一项多晋一阶
    const L=rankLadder(state);
    const p=state.protagonist||{};
    const {epithet,rank}=protagonistRankParts(state);
    const ci=rankScoreOf(rank),curTitle=RANK_ORDER[ci];
    const curText=curTitle?`${RANK_GRADE[curTitle]} ${courtLabel(curTitle)}`:(rank||'—');
    const epRow=epithet?`<div class="itemrow"><span>封号</span><span class="cnt">${esc(epithet)}</span></div>`:'';
    const tableRow='<button type="button" class="itemrow" onclick="UI.goSheet(\'位份表\')"><span>位份表</span><span class="go">查看 ›</span></button>';
    if(courtInExile())return `<div class="sec" data-guide-page="冷宫"><div class="sec-cap">冷宫 · 已撤牌</div>${epRow}
      <div class="itemrow"><span>原位份</span><span class="cnt">${esc(curText)}</span></div>${tableRow}</div>`;
    const high=L.queenOccupied&&queenPetitionRank(state);
    const waiting=high&&!L.next&&rankTitleOf(L.cur)==='皇贵妃'&&!state.courtTable;
    if(!L.next&&!waiting)return `<div class="sec">${epRow}
      <div class="itemrow"><span>当前位份</span><span class="cnt">${esc(curText)}</span></div>${tableRow}
      <div class="sheet-note">${rankBlockText(L)||(state.courtTable?(state.topGrant?.office?'已居中宫。':'已至正一品。份例与宫人编制沿用从一品，宫务另行授职。'):'位极六宫，无阶可升；往后是册后、夺位、废立，皆属变局。')}</div></div>`;
    const now=xunSerial(state.time||{});
    const okRow=(label,have,need,ok)=>`<div class="itemrow"><span>${esc(label)}</span><span class="cnt num">${esc(have)}／${esc(need)}${ok?' <span class="rk-ok">✓</span>':''}</span></div>`;
    const items=L.items.map(x=>okRow(x.label,x.have,x.k==='忌惮'&&x.need>100?'另择晋资':x.need,x.ok)).join('');
    const winText=L.windowOpen?(L.windowSerial===now?`本旬开（${rankWindowLabel(now)}）`:`晋位机会保留（${rankWindowLabel(L.windowSerial)}）`):(L.breakOpen?'帝意正洽 · 两旬内可越窗':`下一次 ${L.nextWinLabel} · 还差 ${L.nextWinIn} 旬`);
    const ledger=rankProgOf(state).meritLog;
    const logs=Array.isArray(ledger)?ledger.filter(x=>Number.isFinite(x?.xun)&&Number.isFinite(x.d)).slice(-3):[];
    const logText=logs.length?`<div class="sheet-note">功绩来历：${logs.map(x=>`${shortSerial(x.xun)} ${x.reason?esc(x.reason)+' ':''}+${x.d}`).join(' · ')}</div>`:'';
    return `<div class="sec">${epRow}
        <div class="itemrow"><span>当前位份</span><span class="cnt">${esc(curText)}</span></div>${tableRow}</div>
      <div class="sec"><div class="sec-cap">晋位条件 · 已满足 ${L.met} 项</div>${items}${logText}
        ${waiting?'':`<div class="sheet-note">${L.ok?'已达到呈报所需条件。':'还需满足任意一项条件，才能在晋位窗口呈报。'}每多满足一项，册命多晋一阶。${state.courtTable?'下一阶：'+esc(courtThreshold(L.next))+'。'+(L.next===TOP_PEER&&L.queenOccupied&&state.courtTable.正一品.names.includes('皇后')?'中宫在位，不能另立皇后。':''):L.queenOccupied?'中宫仍在位，最高晋至皇贵妃。':''}</div>`}</div>
      <div class="sec"><div class="sec-cap">晋位窗口</div>
        <div class="itemrow"><span>${L.canPush?'本旬可呈报 · ':''}${esc(winText)}</span></div>
        ${L.full||L.crownBlocked?`<div class="sheet-note">${esc(rankBlockText(L))}</div>`:''}
        ${L.canPush&&phase==='FOCUS_SELECT'?'<button class="minibtn" onclick="Game.seekPromotion()">争取晋位</button>':''}
        <div class="sheet-note">每年三、六、九、腊月下旬开放。窗口未开时可先递话、备礼、托人说项。</div>
        ${L.block?`<div class="sheet-note">阻力：${esc(L.block)}</div>`:''}
        ${L.lastDenied===state.turn?`<div class="sheet-note">本旬晋位呈报已被驳回，可留意阻力来源或下个窗口再争。</div>`:''}</div>
`;
  },
  rankTableHtml(){
    const current=RANK_ORDER[rankScoreOf(state.protagonist.rank)];
    if(state.courtTable){
      const selected=state.topGrant?.name||courtChosenRankName(state);
      const rows=[...COURT_GRADES,'从九品'].map(grade=>{
        const row=state.courtTable[grade],mine=RANK_GRADE[current]===grade;
        return `<div class="itemrow"${mine?' aria-current="true"':''}><span>${grade}</span><span>${row?esc(row.names.join('、')):'官女子'}${mine?' · 当前'+(selected?'：'+esc(selected):''):''}</span><span class="cnt">${courtCount(state,grade)}／${row?row.cap:'不限'}</span></div>`;
      }).join('');
      return `<button class="backbtn" onclick="UI.sheetBack()">‹ 返回位份</button><div class="sheet-note">在位人数／共用名额 · 含未相识者</div><div class="rank-table">${rows}</div>`;
    }
    const rows=[...RANK_ORDER].reverse().map(title=>`
      <div class="itemrow"${title===current?' aria-current="true"':''}>
        <span>${esc(RANK_GRADE[title])}</span><span>${esc(title)}</span>
        ${title===current?'<span class="cnt">当前位份</span>':''}
      </div>`).join('');
    return `<button type="button" class="backbtn" onclick="UI.sheetBack()">‹ 返回位份</button>
      <div class="rank-table">${rows}</div>`;
  },
  sheetChronicle(){
    const entries=visibleChronicle(state);
    const archive=hasOriginalArchive(state)&&(state.chronicleLegacy||!Array.isArray(state.chronicle));
    const md=archive?String(CHRONICLE_MD||'').replace(/^---\s*\n[\s\S]*?\n---\s*\n?/,''):'';
    const old=md?`<div class="sheet-note" style="white-space:pre-wrap">${esc(md)}</div>`:'';
    const html=entries.length?[...entries].reverse().map(e=>`<div class="tl-item"><div class="tl-time">${esc(e.time||'')}</div>${esc(typeof e==='string'?e:e.text||'')}</div>`).join(''):
      old||'<div class="sheet-note">本局还没有可查的大事。</div>';
    const legacy=old&&entries.length?`<details class="archive" style="margin-top:14px"><summary>旧档沿革</summary>${old}</details>`:'';
    return `<div class="sec"><div class="sec-cap">剧情大事记</div><div class="tl">${html}</div>${legacy}</div>`;
  },
  npcCard(who){ // 人物行：本名为主（不变），身份（位份）为辅（会随升降变动）
    const n=(state.npcs||{})[who];
    if(!n)return{name:dispName(who),role:'只知名讳'};
    const name=this.isEmperorId(who)?'帝':(n.realName||npcLifeName(who));
    let role=courtLabel(n.rank,who)||n.faction||'';
    if(n.topGrant?.office==='中宫'&&who===occupyingQueen(state)&&!role.includes('皇后'))role+=' · 中宫';
    if(role===name)role='';
    return{name,role};
  },
  isEmperorId(who){return isEmperorInSave(state,who)},
  empPill(who){ // 列表行知心徽标：只显阶段不显数字
    if(!this.isEmperorId(who)||!state.emperor)return '';
    return `<span class="relpill p-good">${esc(emperorStage(state.emperor.intimacy))}</span>`;
  },
  npcRowHtml(who,onclick,unavailable,badge=''){
    const c=this.npcCard(who);
    const role=c.role?`<span class="nr-role">${esc(c.role)}</span>`:'';
    return `<button class="npcrow" ${unavailable?'disabled':''}${unavailable==='病危谢客'?' data-court-ill':''} onclick="${onclick}">${avatarHtml(who,'nr-av')}<span class="nr-main"><span class="nr-name">${esc(c.name)}</span>${role}</span><span class="nr-rel">${badge?'<span class="relpill p-mid">'+esc(badge)+'</span> ':''}${unavailable?esc(unavailable):this.relBadge(who)+this.empPill(who)}</span></button>`;
  },
  sheetAllowanceRegister(){
    const due=allowanceDue(),held=due&&allowanceHeld(),ledger=state.allowance||{};
    const short=ledger.shortfall;
    const canReview=short?.status==='pending'&&xunSerial(state.time)<=short.due;
    const reviewBlock=!canReview?'':courtDetained(state)?'禁足期间不能去内务府核对。解除禁足后，须在截止前补领。':
      disguiseActive(state)?'须以本人的身份核对份例。':
      phase!=='FOCUS_SELECT'?'请先结束当前旬务。':
      (state.energy??0)<ALLOWANCE_REVIEW_COST?'精力不足，不能核对。':"";
    const silver=due||ledger.silver==null?allowanceSilverFor(state.protagonist.rank):ledger.silver;
    const status=due?(held?'暂扣':'可领取'):'已领取';
    const row=(title,value)=>`<div class="itemrow"><span>${esc(title)}</span><span class="cnt">${esc(value)}</span></div>`;
    const items=list=>Array.isArray(list)?(list.length?list.map(item=>`${item.name} × ${item.count}`).join('、'):'实领为零'):
      due?(held?'随份例暂扣':'领取时点清'):'旧账未存明细';
    const receivedAt=!due&&Number.isInteger(ledger.turn)?serialTimeText(xunSerial(state.time)-(state.turn-ledger.turn)):'';
    const cases=officeSupplyCases();
    const caseAction=cases.length===1?`Game.openSupplyCase('${escAttr(cases[0].id)}')`:"UI.goSheet('内务府案卷')";
    const shortActual=short?short.expected-(short.status==='recovered'?0:1):0;
    return `<div class="sec"><div class="sec-cap">${esc(MONTHS[state.time.month])}份例</div>
      <div class="palace-card">${row('发放状态',status)}${receivedAt?row('领取日期',receivedAt):''}
      ${row(due?'本月应领例银':'本月已领例银',!due&&ledger.silver==null?'旧账未存金额':silver+' 两')}
      ${row('手作料',items(due?null:ledger.materials))}
      ${row('厨下食料',items(due?null:ledger.food))}</div>
      ${due&&!held?`<div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.claimAllowance()" ${phase==='FOCUS_SELECT'?'':'disabled'}>领取本月份例</button></div>`:''}</div>
      ${short?`<div class="sec"><div class="sec-cap">份例异常 · 少发核对</div>
        <div class="palace-card${canReview?' is-warn':''}">
          ${row('异常物项',short.name+(canReview?' · 少发 1 份':short.status==='recovered'?' · 已补齐':' · 已逾期作废'))}
          ${row('应发',short.expected+' 份')}
          ${row('实收',shortActual+' 份')}
          ${row('差额',short.status==='recovered'?'已补领 1 份':'少发 1 份')}
          ${canReview?`<div class="palace-status is-warn">${esc(serialTimeText(short.due))}截止。逾期失去这份材料。核对领用簿与签收单后可当场补领 ${esc(short.name)} × 1。${reviewBlock?' '+esc(reviewBlock):''}</div>`:''}
        </div>
        ${canReview?`<div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.checkAllowanceShortfall()" ${reviewBlock?'disabled':''}>核对短发 · ${ALLOWANCE_REVIEW_COST} 精力</button></div>`:''}</div>`:''}
      ${cases.length?`<button class="itemrow" onclick="${caseAction}"><span>领用簿有疑点（冒名领绸缎）</span><span class="go">办理份例案 ›</span></button>`:''}`;
  },
  sheetOfficeDocket(){
    const back=this.sheetStack.length?'<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>':'';
    const cases=officeSupplyCases().map(sc=>`<button class="itemrow" data-id="${escAttr(sc.id)}" onclick="Game.openSupplyCase(this.dataset.id)">
      <span>份例账上的栽赃</span><span class="cnt">${esc(supplyCaseProgress(sc,xunSerial(state.time)).stage)}</span><span class="go">详情 ›</span></button>`).join('');
    return back+`<div class="sec"><div class="sec-cap">在办份例案</div>${cases||'<div class="sheet-note">眼下没有可查办的份例案。</div>'}</div>`;
  },
  sheetOfficeAudit(key){
    const office=state.palaceOffice;
    const row=(label,value)=>`<div class="itemrow"><span>${esc(label)}</span><span class="cnt">${esc(value)}</span></div>`;
    if(office&&courtInExile())return `<div class="sec" data-guide-page="冷宫"><div class="sec-cap">份例核查权</div><p class="sheet-note">人在冷宫，核查权已停。</p></div>`;
    if(!office||office.suspended)return `<div class="sec" data-guide-page="未掌核查"><div class="sec-cap">份例核查权</div>
      <p class="sheet-note">${office?'核查权暂扣，须先处理份例案。':'接掌份例核查权后，每月可复核一笔账，办结记 1 点功绩。'}</p></div>`;
    const audit=state.officeAudit,now=xunSerial(state.time);
    const open=phase==='FOCUS_SELECT'&&!disguiseActive(state);
    if(audit?.status==='waiting'){
      const ready=now>=audit.due,issue=OFFICE_AUDITS[audit.key];
      return `<div class="sec" data-guide-page="等回话"><div class="sec-cap">${esc(issue?.title||'份例复核')}</div>
        <div class="palace-card${ready?' is-ready':''}">
          ${issue?.anomaly?row('原账异常',issue.anomaly):''}
          ${row('经手人回话',ready?'本旬已到，可听取结案':serialTimeText(audit.due)+'回话')}
          ${row('办结所得','功绩 +1')}
          <p class="sheet-note">${esc(audit.result)}</p>
        </div>
        <div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.auditAllowance('review')" ${ready&&open?'':'disabled'}>听经手人回话</button></div></div>`;
    }
    if(audit?.month===allowanceMonthKey()){
      const issue=OFFICE_AUDITS[audit.key];
      return `<div class="sec" data-guide-page="本月已核查"><div class="sec-cap">本月已核查</div>
        <div class="palace-card">
          ${issue?row('核查账目',issue.title):''}
          ${row('本次实绩','功绩 +1')}
          <p class="sheet-note">${esc(audit.result)}</p>
        </div><p class="sheet-note">本月名额已用，下月可再选一笔复核。</p></div>`;
    }
    if(!Object.hasOwn(OFFICE_AUDITS,key)){
      return `<div class="sec"><div class="sec-cap">本月可复核一笔 · 功绩 +1</div>
        <p class="sheet-note">现有精力 ${esc(state.energy??0)}。点开账目查看签收单与账簿差异，再决定当场纠正或先问经手人。</p>
        ${Object.entries(OFFICE_AUDITS).map(([id,issue])=>
        `<button class="itemrow audit-entry" onclick="UI.renderSheet('核查宫务','${id}')"><span><strong>${esc(issue.title)}</strong><small>${esc(issue.summary)}</small></span><span class="go">核对 ›</span></button>`).join('')}</div>`;
    }
    const issue=OFFICE_AUDITS[key],energy=state.energy??0;
    const canCorrect=open&&energy>=OFFICE_AUDIT_COST,canAsk=open&&energy>=OFFICE_AUDIT_ASK_COST;
    return `<button class="backbtn" onclick="UI.renderSheet('核查宫务')">◀ 返回可核查账目</button>
      <div class="sec" data-guide-page="复核"><div class="sec-cap">${esc(issue.title)}</div>
        <div class="palace-card is-warn">
          ${row('实发 / 原签',issue.expected)}
          ${row('账簿所记',issue.actual)}
          ${row('异常所在',issue.anomaly)}
        </div>
        <div class="audit-choices">
          <div class="palace-card">
            <div class="setbtns" style="margin-top:0"><button class="btn btn-primary btn-paper" onclick="Game.auditAllowance('correct','${key}')" ${canCorrect?'':'disabled'}>照册纠正 · ${OFFICE_AUDIT_COST} 精力</button></div>
            <p class="sheet-note">${esc(issue.correctEffect)}，记 1 点功绩。${!canCorrect&&open?'（精力不足）':''}</p>
          </div>
          <div class="palace-card">
            <div class="setbtns" style="margin-top:0"><button class="btn btn-line" onclick="Game.auditAllowance('ask','${key}')" ${canAsk?'':'disabled'}>先问经手人 · ${OFFICE_AUDIT_ASK_COST} 精力</button></div>
            <p class="sheet-note">${esc(issue.askEffect)}，省 5 点精力，回话后记 1 点功绩。${!canAsk&&open?'（精力不足）':''}</p>
          </div>
        </div>
      </div>`;
  },
  sheetHospital(){
    const h=hospitalState(),care=hospitalCare(),turn=Number(state.turn)||0;
    const disguised=!!disguiseActive(state);
    const disabled=phase!=='FOCUS_SELECT'||disguised;
    const examined=h.examined===turn,treated=h.treated===turn;
    const fake=state.shopMedicine?.['假孕散'];
    const pulseText=fake?.lastCheckTurn===turn?falsePregnancyPulseText(fake.lastResult):'';
    const doctor=physicianLabel(state,hospitalPhysician(state,state.pregnancy?.doctor));
    const lowSilver=!Number.isFinite(+state.protagonist.silver)||+state.protagonist.silver<HOSPITAL_TREATMENT.silver;
    const treatment=treated?'本旬已领药':!care.gain?'气血已足，无须领药':!examined?'先请脉，再领药':
      lowSilver?`需 ${HOSPITAL_TREATMENT.silver} 两，银两不足`:`${HOSPITAL_TREATMENT.silver} 两 · 气血 +${care.gain}`;
    const review=h.review&&!h.review.done?h.review:null;
    const reviewReady=!!review&&turn>=review.due;
    const back=this.sheetStack.length?'<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>':'';
    const pct=care.cap>0?clamp01_100(care.qi/care.cap*100):0;
    return back+`<div class="hospital-summary">
      <div class="hospital-heading"><span>你的气血</span><strong class="num">${care.qi} <small>／上限 ${care.cap}</small></strong></div>
      <div class="meter-track" aria-hidden="true"><span class="meter-fill" style="width:${pct}%"></span></div>
      </div>
      <div class="sec"><div class="sec-cap">本旬诊疗</div>
      ${disguised?'<div class="hospital-note">易容期间，须恢复本来身份才能看诊。</div>':''}
      ${reviewReady?this.hospitalActionRow(review.title,'已到复诊日','review',disabled,true):''}
      ${h.review?.done&&h.records.some(row=>row.title===h.review.title&&row.time===fmtTime())?'<div class="hospital-note">本旬已复诊，结果已记入脉案。</div>':''}
      ${examined?`<div class="hospital-note"><strong>本旬已诊脉</strong><div>${esc(pulseText||care.advice)}</div></div>`:
        this.hospitalActionRow('请脉看诊',doctor+' · 免费','examine',disabled,!reviewReady)}
      ${this.hospitalActionRow('领药调养',treatment,'treat',disabled||!examined||treated||!care.gain||lowSilver,examined&&!reviewReady)}
      ${review&&!reviewReady?this.hospitalActionRow(review.title,turnDateLabel(review.due)+'起可复诊','review',true):''}
      </div>
      <div class="sec"><div class="sec-cap">查阅与往来</div>
        <button class="itemrow" ${disabled?'disabled':''} onclick="UI.goSheet('翻阅妃嫔脉案')"><span>打点翻脉案</span><span class="cnt">${HOSPITAL_PULSE_FEE} 两／次</span><span class="go">›</span></button>
        <button class="itemrow" onclick="UI.goSheet('个人脉案')"><span>个人脉案</span><span class="cnt">诊疗记录</span><span class="go">›</span></button>
        <button class="itemrow" onclick="UI.goSheet('拜访太医')"><span>拜访太医</span><span class="cnt">${focusEnergyCost('社交拜访')} 精力</span><span class="go">›</span></button>
      </div>
      ${h.case?`<div class="sec"><div class="sec-cap">药房案件</div><button class="itemrow" onclick="UI.goSheet(HOSPITAL_CASE.title)"><span>${HOSPITAL_CASE.title}</span><span class="cnt">${this.hospitalCaseStatus(h.case)}</span><span class="go">›</span></button></div>`:''}`;
  },
  hospitalActionRow(title,detail,action,disabled=false,primary=false){
    return `<button class="hospital-action${primary&&!disabled?' is-primary':''}" onclick="Game.hospitalAction('${action}')" ${disabled?'disabled':''}>
      <span>${esc(title)}</span><small>${esc(detail)}</small></button>`;
  },
  hospitalCaseStatus(c){
    if(c.stage==='clue')return '待核查';
    if(c.stage==='closed')return '已结案';
    if(c.stage!=='waiting'&&!hospitalCaseVerified(c))return '核查记录不全';
    return (state.turn||0)>=c.due?'可交更正条':'等回音';
  },
  sheetConsortPulse(rows){
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回太医院</button>';
    if(Array.isArray(rows))return back+
      '<div class="sec-cap">妃嫔气血</div><dl class="hospital-record">'+
      rows.map(({name,qi,cap})=>`<div class="hospital-heading"><dt>${esc(name)}</dt><dd class="num">气血 ${esc(qi)} / ${esc(cap)}</dd></div>`).join('')+'</dl>';
    if(!consortPulseChoices().length)return back+'<div class="sheet-note">暂无妃嫔脉案可查。</div>';
    const enough=Number(state.protagonist?.silver||0)>=HOSPITAL_PULSE_FEE;
    const can=phase==='FOCUS_SELECT'&&!disguiseActive(state)&&enough;
    return back+`<div class="setbtns"><button type="button" id="consortPulsePay" class="btn btn-primary btn-paper" ${can?'':'disabled'} onclick="Game.readConsortPulse()">${enough?'查看全部 · '+HOSPITAL_PULSE_FEE+' 两':'银两不足 · 需 '+HOSPITAL_PULSE_FEE+' 两'}</button></div>`;
  },
  sheetHospitalRecords(){
    const rows=hospitalState().records.map(row=>`<article class="hospital-record"><div class="hospital-heading"><strong>${esc(row.title)}</strong><span>${esc(row.time)}</span></div>
      <div class="hospital-note">${esc(row.doctor)}</div><p>${esc(row.text)}</p></article>`).join('');
    return '<button class="backbtn" onclick="UI.sheetBack()">◀ 返回太医院</button>'+
      (rows||'<div class="sheet-note">尚无诊疗记录。</div>');
  },
  sheetHospitalCase(){
    const c=hospitalState().case;
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    if(!c)return back;
    const disabled=phase!=='FOCUS_SELECT'||!!disguiseActive(state);
    const turn=Number(state.turn)||0;
    const clue='你请脉时瞧见，药房领用簿与脉案抄本记的日期相差一旬。院判请你核实后交回更正条。';
    const progress=`<div class="sec"><div class="sec-cap">当前进展 · ${this.hospitalCaseStatus(c)}</div>`;
    if(c.stage==='clue'){
      const routes=Object.entries(hospitalCaseOptions()).map(([id,route])=>
        this.hospitalActionRow(route.label,`${route.cost} 精力 · ${route.wait?'下旬有回音':'本旬有回音'}`,id,disabled||state.energy<route.cost)).join('');
      return back+progress+`<p class="hospital-note">${clue}</p></div><div class="sec"><div class="sec-cap">选一种办法核查</div>${routes}</div>`;
    }
    if(!hospitalCaseVerified(c))return back+progress+'<p class="hospital-note">旧案缺少核查记录。</p></div>';
    const route=HOSPITAL_CASE.routes[c.route];
    const witness=c.witness||(c.physician&&physicianOnDuty(state,c.physician)?physicianLabel(state,c.physician):'');
    const proof=(c.route==='witness'&&witness?witness+'当时作证。':'')+route.proof;
    const result=c.stage==='closed'?'<p class="hospital-note">院判收了更正条，命人重抄存档，赏银六两。</p>':
      turn<c.due?`<div class="itemrow"><span>${route.label}</span><span class="cnt">${esc(turnDateLabel(c.due))}有回音</span></div>`:
      this.hospitalActionRow('交回更正条',`赏银 ${HOSPITAL_CASE.reward} 两`,'closeCase',disabled,true);
    return back+progress+`<p class="hospital-note">${turn>=c.due?esc(proof):clue}</p>${result}</div>`;
  },
  sheetPalaceResidence(palace){
    const locations=residencePalaces(state);
    if(!locations.includes(palace))return '<div class="sec"><div class="sec-cap">各宫</div>'+
      locations.map(name=>`<button class="itemrow" data-palace="${escAttr(name)}" onclick="UI.renderSheet('六宫',this.dataset.palace)"><span>${esc(name)}</span><span class="cnt">${residenceResidents(state,name).length||'空置'}</span><span class="go">详情 ›</span></button>`).join('')+'</div>';
    const residents=residenceResidents(state,palace);
    const rows=residents.map(r=>{
      if(r.id==='player')return `<div class="itemrow"><span>你的住处</span><span class="cnt">${esc(r.hall)}</span></div>`;
      const card=this.npcCard(r.id);
      const unavailable=npcVisitBlock(state,r.id)||(npcVisitedThisXun(r.id)?'本旬已拜访':'');
      const actions=samePalaceActions(state,r.id).filter(kind=>kind==='summon'),cost=npcVisitEnergy(state,r.id);
      const actionLabels={summon:'传召'};
      const disabled=!!unavailable||phase!=='FOCUS_SELECT'||courtDetained()||(samePalacePeer(state,r.id)&&(state.energy??0)<cost);
      const extra=actions.length?'<div class="palace-actions">'+actions.map(kind=>`<button class="minibtn" data-id="${escAttr(r.id)}" onclick="Game.visitNpc(this.dataset.id,'${kind}')" ${disabled?'disabled':''}>${actionLabels[kind]} · ${cost}精力</button>`).join('')+'</div>':'';
      return `<button class="npcrow palace-resident" data-visit-cost="${cost}" ${disabled?'disabled':''}${unavailable==='病危谢客'?' data-court-ill':''} onclick="Game.visitNpc('${esc(r.id)}')"><span class="nr-main"><span class="nr-name">${esc(card.name)}</span><span class="nr-role">${esc(card.role||courtLabel(r.rank,r.id,state))}</span></span><span class="nr-rel"><span class="palace-affinity">${this.relBadge(r.id)||'好感 —'}</span><span>${esc(r.hall)} · ${esc(unavailable||'拜访 '+cost+'精力 ›')}</span></span></button>`+extra;
    }).join('');
    return `<button class="backbtn" onclick="UI.renderSheet('六宫')">◀ 各宫</button><div class="sec"><div class="sec-cap">${esc(palace)} · 宫室名册</div>
      ${rows||'<div class="sheet-note">此宫暂无妃嫔居住。</div>'}</div>${residents.some(r=>r.id!=='player')?'<div class="sheet-note">同宫往来耗5精力，其他拜访耗'+focusEnergyCost('社交拜访')+'精力，每人每旬一次。</div>':''}`;
  },
  sheetVisit(kind){ // 出门拜访：kind='妃'（六宫）/'医'（太医院）/缺省=全部相识
    const npcs=state.npcs||{};
    const ids=Object.keys(npcs).filter(id=>{
      const n=npcs[id];
      if(!n||!n.known&&layoutRelation(state,id).r==null||kind&&npcKind(id,n)!==kind)return false;
      return !npcVisitStatus(state,id).hidden;
    });
    const empty=kind==='医'?'暂无相识的太医。':(kind==='妃'?'尚无相识的妃嫔。<br>往来多了，六宫自然会熟。':'尚无相识可拜访。');
    const row=who=>this.npcRowHtml(who,`Game.visitNpc('${esc(who)}')`,npcVisitBlock(state,who)||(npcVisitedThisXun(who)?'本旬已拜访':''));
    return (ids.length?`<div class="sec"><div class="sec-cap">可拜访的人物（${ids.length}）</div>${ids.map(row).join('')}</div>`:`<div class="sec"><div class="sheet-note">${empty}</div></div>`)+
      `<div class="sheet-note">${kind==='医'?'拜访耗精力 '+focusEnergyCost('社交拜访'):'同宫往来耗5精力，其他拜访耗'+focusEnergyCost('社交拜访')+'精力'}，每人每旬一次。</div>`;
  },
  sheetHorse(){ // 马球场：观赛与学骑射；骑射每满20点，根基+1
    const p=state.protagonist||{},at=p.attributes||{},sk=p.skills||{};
    const key=skillKeyIn(sk,'骑射');
    const v=key?Number(sk[key])||0:0;
    const base=Number(p.constitutionBase)||0;
    const qi=Number(at['体质'])||0;
    const next=Math.floor(v/20)*20+20;
    const left=Math.max(1,next-v);
    const energy=Math.round(state.energy??0);
    const issue=ridingPracticeIssue(state),canTrain=phase==='FOCUS_SELECT'&&!issue;
    const trainNote=issue||(qi>=70?'气血充盈，进益更快':'基础骑射 +1—3，逢二十点根基 +1');
    return `<div class="sec"><div class="sec-cap">马球场</div>
      <div class="itemrow"><span>骑射</span><span class="cnt num">${esc(v)} · ${esc(SKILL_LEVEL(v))}</span></div>
      <div class="itemrow"><span>距下一槛</span><span class="cnt num">${esc(left)} 点（${esc(next)}）</span></div>
      <div class="itemrow"><span>气血</span><span class="cnt num">${esc(qi)}／根基 ${esc(base)}</span></div>
      <div class="sheet-note">每满 20 点，气血根基 +1；根基与骑射都不设上限。</div></div>
      <div class="sec"><div class="sec-cap">下场</div>
        <button class="npcrow" ${(phase!=='FOCUS_SELECT'||energy<HORSE_WATCH_COST)?'disabled style="opacity:.45"':''} onclick="Game.horseWatch()">
          <span class="nr-main"><span class="nr-name">场边观赛</span><span class="nr-role">看谁在打球、谁在看台，听几句场边闲话</span></span>
          <span class="nr-rel num">精力 ${HORSE_WATCH_COST}</span></button>
        <button class="npcrow" ${canTrain?'':'disabled style="opacity:.45"'} onclick="Game.horseTrain()">
          <span class="nr-main"><span class="nr-name">下场学骑射</span><span class="nr-role">${esc(trainNote)}</span></span>
          <span class="nr-rel num">精力 ${HORSE_TRAIN_COST}</span></button>
      </div>
      <button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>`;
  },
  itemCategoryNav(counts,selected,picker=false,guard=''){
    const action=picker?'setItemPickerPane':'setBagPane';
    const tabs=ITEM_TABS.filter(([k])=>counts[k]>0||k===selected).map(([k,label])=>`<button type="button" class="${selected===k?'on':''}" aria-pressed="${selected===k}" onclick="${guard}UI.${action}('${k}')">${label}<span class="snav-n num">${counts[k]||0}</span></button>`).join('');
    return `<div class="sheet-snav bag-nav" data-slide-tabs aria-label="行囊分类">${tabs}</div>`;
  },
  itemRows(rows){
    // 长列表按约一屏一组交给浏览器排版，仍保留全部按钮、顺序和原始物品索引。
    const size=10;
    if(rows.length<=size*3)return rows.join('');
    let html='';
    for(let i=0;i<rows.length;i+=size){
      const group=rows.slice(i,i+size);
      html+=`<div class="bag-group" style="--rows:${group.length}">${group.join('')}</div>`;
    }
    return html;
  },
  // 货架、陈设和行囊的数组位置会被复用。按这一次实际展示的对象及原价、数量检查点击。
  stockButtons(){
    const id=this._stockSerial=(this._stockSerial||0)+1;
    const view=this._stockView={id,owner:state,turn:state.turn,phase,rows:[]};
    return (i,list='bag')=>{
      const it=this.stockAt(list,i);
      const slot=view.rows.push({list,i,it,signature:JSON.stringify(it)})-1;
      return 'if(UI.stockCurrent('+id+','+slot+'))';
    };
  },
  stockAt(list,i){
    if(list==='market')return state.market?.ym===marketKey()?state.market.items?.[i]:null;
    if(list==='shop')return state.system?.shop?.[i];
    return state.inventory?.[i];
  },
  stockCurrent(id,slot){
    const view=this._stockView,row=view?.rows[slot];
    if(row?.it&&view.id===id&&view.owner===state&&state.turn===view.turn&&phase===view.phase&&
      row.it===this.stockAt(row.list,row.i)&&JSON.stringify(row.it)===row.signature)return true;
    toast('物品或货单已变，请重新选择');
    return false;
  },
  itemPickerCategory(name,key,entries){
    const counts=Object.fromEntries(ITEM_TABS.map(([k])=>[k,0]));
    const rows=entries.map(row=>{const k=itemDisplayCategory(itemFlags({...row.it}));counts[k]=(counts[k]||0)+1;return {...row,k}});
    if(!this._itemPicker||this._itemPicker.name!==name||this._itemPicker.key!==key){
      const tab=counts[bagPane]?bagPane:ITEM_TABS.find(([k])=>counts[k])?.[0]||ITEM_TABS[0][0];
      this._itemPicker={name,key,tab};
    }
    if(!counts[this._itemPicker.tab])this._itemPicker.tab=ITEM_TABS.find(([k])=>counts[k])?.[0]||ITEM_TABS[0][0];
    const {tab}=this._itemPicker,shown=rows.filter(x=>x.k===tab);
    const id=this._pickerSerial=(this._pickerSerial||0)+1;
    const guard=`if(UI.pickerLive(${id}))`;
    const ctx=sceneCtx;
    this._itemPicker.view={id,owner:state,turn:state.turn,phase,ctx,
      onStage:ctx&&sceneActionGuard(state,ctx),
      choices:new Map(shown.map(({i,it})=>[i,{it,signature:JSON.stringify(it)}]))};
    return {nav:this.itemCategoryNav(counts,tab,true,guard),guard,rows:shown,label:ITEM_TABS.find(([k])=>k===tab)?.[1]||''};
  },
  pickerLive(id){
    const view=this._itemPicker?.view;
    return !!view&&view.id===id&&view.owner===state&&view.turn===state.turn&&view.phase===phase&&
      view.ctx===sceneCtx&&(!view.onStage||view.onStage());
  },
  selectedStock(name,i){
    const picker=this._itemPicker,view=picker?.view,choice=view?.choices.get(i);
    return picker?.name===name&&choice&&this.pickerLive(view.id)&&choice.it===state.inventory?.[i]&&
      choice.signature===JSON.stringify(choice.it)?choice.it:null;
  },
  setItemPickerPane(tab){
    const x=this._itemPicker;
    if(!x||!ITEM_TABS.some(([k])=>k===tab)||$('#sheetTitle').textContent!==x.name)return;
    x.tab=tab;
    this.renderSheet(x.name,x.key,true);
  },
  setBagPane(p){bagPane=ITEM_TABS.some(([k])=>k===p)?p:'work';bagPaneTouched=true;UI.renderSheet('行囊')},
  sheetItems(){
    const guard=this.stockButtons();
    let h='';
    { // 手头书册：压成一行，点进藏书阁
      const L=libState();
      const held=[];
      if(L.borrowed){const b=libBook(L.borrowed);if(b)held.push(b.name+'（借阅中）')}
      const shelf=L.owned.length;
      if(held.length||shelf>0){
        h+=`<button class="npcrow libstrip" onclick="UI.goSheet('藏书阁')"><span class="nr-main"><span class="nr-name">手头谱册</span><span class="nr-role">${esc(held.join('、')||'无')}${shelf?` · 自抄 ${shelf} 册`:''}</span></span><span class="nr-rel">藏书阁 ›</span></button>`;
      }
    }
    const inv=state.inventory||[];
    const counts=Object.fromEntries(ITEM_TABS.map(([k])=>[k,0]));
    const rows=[];
    inv.forEach((it,i)=>{
      if(!it?.name)return;
      const k=itemDisplayCategory(itemFlags(it));
      counts[k]=(counts[k]||0)+1;
      rows.push({it,i,k});
    });
    if(!ITEM_TABS.some(([k])=>k===bagPane))bagPane='work';
    if(!counts[bagPane]){ // 空分类收起：落在第一类有东西的栏上
      const first=ITEM_TABS.find(([k])=>counts[k]);
      if(first)bagPane=first[0];
    }
    const notes={
      work:'绣作、书法和画作可以陈设在住处。',
      gift:'首饰、摆件和小玩意儿可作赠礼，御赐之物只供自用。',
      story:'信物、文书、御赐、符物与查案线索，多半不可典卖。',
      food:'吃用不耗精力，结算后回复；精力已满时不可吃用。'
    };
    const empties={
      work:'还没有修习、手作或书画的成品。',
      gift:'还没有首饰或小玩意儿。',
      story:'还没有任务、信物或查案所得。',
      prop:'还没有道具。可以点顶栏「积分」逛商城。',
      food:'还没有吃食。',
      embroidery:'还没有绣物。',
      fabric:'还没有衣料。',
      incense:'还没有香料。',
      medicine:'还没有药材。',
      flower:'还没有花料。',
      ingredient:'还没有食材。',
    };
    const matTab=MAT_TABS.has(bagPane);
    const list=this.itemRows(rows.filter(x=>x.k===bagPane).map(({it,i})=>{
      const use=inventoryUseKind(state,it);
      const dressTag=fittingItemAllowed(it,state)?'<span class="itag on">可梳妆</span>':'';
      const durableTag=it.durable?`<span class="itag${it.equipped!==false?' on':''}">${it.equipped!==false?'佩戴中':'已收存'}</span>`:'';
      const useTag=(matTab||bagPane==='prop')&&use&&use!=='equip'?'<span class="itag on">'+(use==='mind'?'人物谱使用':use==='auto'?'自动护身':'可使用')+'</span>':'';
      const count=(bagPane==='work'||it.durable)?'':(Number(it.count)>0?'×'+esc(it.count):'已典出');
      return `<button class="npcrow bag-item" onclick="${guard(i)}UI.goSheet('物品详情',${i})">
        <span class="nr-main"><span class="item-title-row"><span class="nr-name">${esc(it.name)}</span>${dressTag}${durableTag}${useTag}</span></span>
        <span class="nr-rel num">${count}</span></button>`;
    }));
    return h+`<div class="sheet-split">${this.itemCategoryNav(counts,bagPane)}<div class="sheet-spane">
      ${notes[bagPane]?`<div class="sheet-note" style="margin:16px 0 6px">${esc(notes[bagPane])}</div>`:''}`
      +(list||`<div class="sec"><div class="sheet-note" style="margin-top:16px">${esc(empties[bagPane]||'还没有东西。')}</div></div>`)+`</div></div>`;
  },
  sheetGift(){
    const entries=(state.inventory||[]).map((it,i)=>({it,i})).filter(({it})=>heldItemVisible(state,it));
    const picker=this.itemPickerCategory('物品',null,entries);
    const list=this.itemRows(picker.rows.map(({it,i})=>{
      const sub=[dialogueTransferable(it)?'':'仅可展示',Keepsakes.line(state,it)||it.note,it.quality,Array.isArray(it.traits)&&it.traits.length?it.traits.join('、'):''].filter(Boolean).join(' · ');
      return `<button class="npcrow" onclick="${picker.guard}Game.giftItem(${i})">
        <span class="nr-main"><span class="nr-name">${esc(it.name)}</span>${sub?`<span class="nr-role">${esc(sub)}</span>`:''}</span>
        <span class="nr-rel num">×${esc(it.count)}</span></button>`;
    }));
    return `<button class="backbtn" onclick="UI.closeSheet()">◀ 返回对话</button>
      <div class="sheet-note" style="margin-top:0">选一件拿出来。给人看、交过去还是送给对方，都可以自己写。</div>
      <div class="sheet-split">${picker.nav}<div class="sheet-spane"><div class="sec">
        ${list?`<div class="sec-cap">${esc(picker.label)}（${picker.rows.length}）</div>${list}`:`<div class="sheet-note">${entries.length?'这一类没有可拿出的物品。':'行囊中没有可拿出的物品。'}</div>`}
      </div></div></div>`;
  },
  sheetInterPerform(){ // 互动·献艺：琴曲、唱段、舞段，或即席一段
    const who=sceneCtx?sceneCtx.who:'';
    const sk=(state.protagonist&&state.protagonist.skills)||{};
    const sec=k=>{
      const restriction=skillRestriction(state,k);
      if(restriction)return '<div class="sheet-note">'+esc(restriction)+'</div>';
      const unlocked=!!skillKeyIn(sk,k);
      const list=piecesOfSkill(k);
      const rows=list.map(pc=>{
        const mt=Math.max(0,Math.min(100,Number(pc.mastery)||0));
        return `<button class="npcrow" data-id="${escAttr(pc.id)}" onclick="Game.interPerform(this.dataset.id)"><span class="nr-name">${esc(pc.name)}</span><span class="nr-depth">${esc(pc.quality||'寻常')} · 熟练 ${mt}</span></button>`;
      }).join('');
      const improvText=k==='琴'?'即席抚一曲':(k==='歌'?'即席唱一段':'即席舞一段');
      const improv=unlocked?`<button class="npcrow" onclick="Game.interImprov('${k}')"><span class="nr-name">${improvText}</span><span class="nr-depth">未成曲目 · 全看临场</span></button>`:'';
      return `<div class="sec"><div class="sec-cap">${k} · ${PIECE_LABELS[k]}</div>${unlocked?(rows+improv):`<div class="sheet-note">${k}尚未入门。</div>`}</div>`;
    };
    return `<button class="backbtn" onclick="UI.closeSheet()">◀ 返回对话</button>
      <div class="sheet-note" style="margin-top:0">耗精力 ${focusEnergyCost('献艺')}。</div>
      ${sec('琴')}${sec('歌')}${sec('舞')}`;
  },
  sheetInterChess(){ // 互动·对弈：胜负前端掷定，棋谱与熟练加成
    const who=sceneCtx?sceneCtx.who:'';
    const sk=(state.protagonist&&state.protagonist.skills)||{};
    const key=skillKeyIn(sk,'棋');
    const my=key?Number(sk[key])||0:0;
    const opp=npcSkillValue(who,'棋')||25;
    if(!key)return `<button class="backbtn" onclick="UI.closeSheet()">◀ 返回对话</button>
      <div class="sec"><div class="sheet-note">棋艺尚未入门。可到藏书阁寻棋谱，或在人物档案向精于棋艺的人求教。</div></div>`;
    const list=piecesOfSkill('棋');
    const rows=list.map(pc=>{
      const mt=Math.max(0,Math.min(100,Number(pc.mastery)||0));
      const est=Math.round(chessEstimate(my,opp,chessPieceBonus(pc))*100);
      return `<button class="npcrow" data-id="${escAttr(pc.id)}" onclick="Game.interChess(this.dataset.id)"><span class="nr-name">以${esc(pc.name)}应局</span><span class="nr-depth">${esc(pc.quality||'寻常')} · 熟练 ${mt} · 胜算约 ${est}%</span></button>`;
    }).join('');
    const basePct=Math.round(chessEstimate(my,opp,0)*100);
    return `<button class="backbtn" onclick="UI.closeSheet()">◀ 返回对话</button>
      <div class="sheet-note" style="margin-top:0">你 ${esc(my)}，对方约 ${esc(opp)}，空手胜算约 ${basePct}%。耗精力 ${focusEnergyCost('对弈')}。</div>
      ${rows?`<div class="sec"><div class="sec-cap">以棋谱应局</div>${rows}</div>`:''}
      <div class="sec"><div class="sec-cap">空手</div>
        <button class="npcrow" onclick="Game.interChess('')"><span class="nr-name">空手对弈</span><span class="nr-depth">胜算约 ${basePct}% · 全看临场</span></button></div>`;
  },
  sheetInterConsult(){ // 互动·问诊：可持医案，也可空手搭脉
    const who=sceneCtx?sceneCtx.who:'';
    const sk=(state.protagonist&&state.protagonist.skills)||{};
    const key=skillKeyIn(sk,'医术');
    if(!key)return `<button class="backbtn" onclick="UI.closeSheet()">◀ 返回对话</button>
      <div class="sec"><div class="sheet-note">医术尚未入门，不便为人诊看。</div></div>`;
    const rows=piecesOfSkill('医术').map(pc=>{
      const mt=Math.max(0,Math.min(100,Number(pc.mastery)||0));
      return `<button class="npcrow" data-id="${escAttr(pc.id)}" onclick="Game.interConsult(this.dataset.id)"><span class="nr-name">以${esc(pc.name)}诊看</span><span class="nr-depth">${esc(pc.quality||'寻常')} · 熟练 ${mt}</span></button>`;
    }).join('');
    return `<button class="backbtn" onclick="UI.closeSheet()">◀ 返回对话</button>
      <div class="sheet-note" style="margin-top:0">耗精力 ${focusEnergyCost('问诊')}。</div>
      ${rows?`<div class="sec"><div class="sec-cap">持医案</div>${rows}</div>`:''}
      <div class="sec"><div class="sec-cap">空手</div>
        <button class="npcrow" onclick="Game.interConsult('')"><span class="nr-name">凭所学搭脉</span><span class="nr-depth">无医案可参 · 全看手上功夫</span></button></div>`;
  },
  dressFromBag(i){
    const it=state?.inventory?.[i],dialog=$('#fitting');
    if(dialog.open||!fittingItemAllowed(it,state))return;
    Fitting.open(it);
  },
  sheetItemDetail(i){
    const guard=this.stockButtons();
    const it=(state.inventory||[])[i];
    if(!it)return '<div class="sheet-note">此物已不在囊中。</div>';
    itemFlags(it);
    if(it.bag==='fabric'&&typeof Wardrobe!=='undefined'){
      const tags=Wardrobe.tagsOf(it);
      return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回行囊</button><div class="sec">
        <div class="sec-cap">${esc(it.name)} ×${esc(it.count)}</div>
        <div class="itemrow"><span>颜色</span><span class="cnt">${esc(tags?.color||'未明')}</span></div>
        ${it.src==='御赐'?`<div class="itemrow"><span>来历</span><span class="cnt">御赐 · ${esc(it.note||'衣料')}</span></div>`:''}
        <p class="sheet-note">出门 → 内务府 → 司衣坊</p></div>`;
    }
    const gift=rankGiftOf(it);
    const origin=Keepsakes.line(state,it);
    const canDress=fittingItemAllowed(it,state);
    const dressBtn=canDress?`<button class="btn btn-paper" onclick="${guard(i)}UI.dressFromBag(${i})">梳妆</button>`:'';
    if(gift)return `<div class="sec rank-gift"${canDress?' data-guide-page="御赐试梳"':''}>
      <div class="sec-cap">${esc(gift.name)}</div><p>${esc(gift.desc)}</p>
      <div class="itemrow rank-gift-origin"><span>御赐</span><span class="cnt">${esc(origin||it.note)}</span></div>
      ${canDress?'<p>专属发式 · '+esc(gift.style)+'。'+esc(gift.look)+'</p>':''}
      ${dressBtn}</div><button class="backbtn" onclick="UI.sheetBack()">◀ 返回行囊</button>`;
    const display=displayKind(it)&&Keepsakes.canMove(state,it);
    const use=inventoryUseKind(state,it),isFood=use==='food';
    const cat=isPointShopProp(it)&&SHOP_CATALOG[it.name]||{};
    const sellable=pawnAllowed(it.displayed?{...it,displayed:false}:it)&&Keepsakes.canMove(state,it);
    const pawn=it.displayed&&sellable?'<button class="btn" disabled>先收起陈设再典卖</button>':sellable?`<button class="btn btn-primary" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(i)}Game.pawnItem(${i})">典卖 · 约得银 ${pawnPrice(it)} 两</button>`
      :`<button class="btn" disabled style="opacity:.45;letter-spacing:.1em;text-indent:.1em">不可典卖</button>`;
    const displayBtn=display?`<button class="btn btn-line" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(i)}Game.toggleDisplay(${i})" ${phase==='FOCUS_SELECT'?'':'disabled'}>${it.displayed?'收起陈设':'陈设在住处'}</button>`:'';
    const passive=use==='mind'?'人物谱使用':use==='auto'?'自动护身':use==='equip'?'无需使用 · 启用即生效':'';
    const useLabel=use==='scent'?'使用 · 点在本宫（不耗精力）':use==='formula'?`密用 · 择一人（精力 −${HIDDEN_FORMULA_USE_COST}）`
      :use==='shift'?'使用 · 重撰帝设'
      :use==='meet'||use==='incense'?'使用 · 择一人'
      :use==='instant'?'使用 · 即刻生效（不占本旬）'
      :isFood?(it.dark?'吃用 · 演一场（看运气）':`吃用 · 演一场（精力 +${foodRestoreOf(it)}）`)
      :'使用 · 演一场（耗精力 '+focusEnergyCost('使用道具')+'）';
    const act=it.displayed?'':use==='equip'
      ?`<button class="btn btn-primary" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(i)}Game.toggleEquip(${i})">${it.equipped!==false?'收存（停用效用）':'启用（随身佩戴）'}</button>`
      :it.craftFx==='recovery'?'<button class="btn" disabled>请托宫人代送</button>'
      :passive?'':use?`<button class="btn btn-primary" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(i)}Game.useItem(${i})">${useLabel}</button>`
      :'<button class="btn" disabled style="opacity:.45;letter-spacing:.1em;text-indent:.1em">不可使用</button>';
    const wide=(k,v)=>`<div class="rowline" style="align-items:flex-start"><span style="flex:none">${k}</span><span class="cnt" style="white-space:normal;text-align:right;max-width:70%">${esc(v)}</span></div>`;
    const crafted=!!it.crafted;
    const bagLabel=ITEM_TABS.find(([key])=>key===itemDisplayCategory(it))?.[1]||'剧情';
    const matKindLabel={绣:'绣作',香:'合香',药:'丸散',花:'花作',食:'食材',杂:'杂件'};
    const formulaMaterial=HIDDEN_FORMULAS.find(f=>f.material===it.name);
    const biasHint=it.mat?this.materialEffectHint(it.name):'';
    const matRow=(it.mat&&!crafted)?`<div class="itemrow"><span>${it.matKind==='食'?'入菜':'手作'}</span><span class="cnt">${formulaMaterial?'隐藏方专用':it.matKind==='花'?'可作为礼物赠送':it.matKind==='食'?'在小厨房选料下厨':`可作${esc(matKindLabel[it.matKind]||'手作')}材料，在手作面板放料`}</span></div>`:'';
    const kitchenRow=(it.mat&&it.matKind!=='食'&&typeof KITCHEN_SHARED!=='undefined'&&KITCHEN_SHARED.includes(it.name))?`<div class="itemrow"><span>入菜</span><span class="cnt">在小厨房选料下厨</span></div>`:'';
    const cookBlock=it.cook?`<div class="itemrow"><span>品质</span><span class="cnt"><span class="qbadge ${this.qualityClass(it.quality)}">${esc(it.quality||'—')}</span></span></div>
      ${it.craftValue?`<div class="itemrow"><span>估价</span><span class="cnt num">${it.dark?`残料半价 ${esc(it.craftValue)} 两`:`料钱 ${esc(it.matValue||0)} ＋ 工钱 ${esc(it.labor||0)} ＝ ${esc(it.craftValue)} 两`}</span></div>`:''}
      ${Array.isArray(it.traits)&&it.traits.length?`<div class="rowline" style="align-items:flex-start"><span style="flex:none">特质</span><span class="cnt" style="text-align:right;max-width:70%">${it.traits.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</span></div>`:''}
      ${Array.isArray(it.materials)&&it.materials.length?`<div class="itemrow"><span>耗料</span><span class="cnt">${esc(it.materials.join('、'))}</span></div>`:''}
      ${it.energy!=null?`<div class="itemrow"><span>耗精力</span><span class="cnt num">${esc(it.energy)}</span></div>`:''}
      ${it.inspiration?wide('灵感',it.inspiration):''}`:'';
    const craftedBlock=crafted?`<div class="itemrow"><span>类别</span><span class="cnt">${esc(it.category||'手作')} · ${it.src==='墨妙斋'?'亲笔':'手作'}</span></div>
      <div class="itemrow"><span>品质</span><span class="cnt"><span class="qbadge ${this.qualityClass(it.quality)}">${esc(it.quality||'—')}</span></span></div>
      ${it.craftValue?`<div class="itemrow"><span>估价</span><span class="cnt num">料钱 ${esc(it.matValue||0)} ＋ 工钱 ${esc(it.labor||0)} ＝ ${esc(it.craftValue)} 两</span></div>`:''}
      ${Array.isArray(it.traits)&&it.traits.length?`<div class="rowline" style="align-items:flex-start"><span style="flex:none">特质</span><span class="cnt" style="text-align:right;max-width:70%">${it.traits.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</span></div>`:''}
      ${it.description?wide(it.src==='墨妙斋'?'纸墨':'形貌',it.description):''}
      ${it.scentOrder?.length?wide('香序',it.scentOrder.join(' → ')):''}
      ${craftEffectDescription(it)?wide('效用',craftEffectDescription(it)):''}
      ${it.maker?`<div class="itemrow"><span>${it.src==='墨妙斋'?'落款':'手作人'}</span><span class="cnt">${esc(it.maker)}</span></div>`:''}
      ${Array.isArray(it.materials)&&it.materials.length?`<div class="itemrow"><span>${it.src==='墨妙斋'?'用纸':'耗料'}</span><span class="cnt">${esc(it.materials.join('、'))}</span></div>`:''}
      ${it.energy!=null?`<div class="itemrow"><span>耗精力</span><span class="cnt num">${esc(it.energy)}</span></div>`:''}
      ${it.inspiration?wide('灵感',it.inspiration):''}`:'';
    return `<div class="sec"><div class="sec-cap">${esc(it.name)}</div>
      ${matRow}
      ${biasHint?wide('成品倾向',biasHint+'，并非固定效用'):''}
      ${kitchenRow}
      ${cookBlock}
      ${foodTasteTags(it).length?wide('口味',foodTasteTags(it).join(' · ')):''}
      ${isFood?`<div class="itemrow"><span>吃用</span><span class="cnt num">不耗精力 · ${it.dark?'看相不对，福祸未定':'精力 +'+foodRestoreOf(it)}</span></div>`:''}
      ${cat.kind?`<div class="itemrow"><span>类别</span><span class="cnt">${cat.kind==='durable'?'长期之物 · 随身为用':'消耗品 · 用毕即无'}</span></div>`:''}
      <div class="itemrow"><span>行囊</span><span class="cnt">${esc(bagLabel)}</span></div>
      ${craftedBlock}
      ${it.durable?'':`<div class="itemrow"><span>${'件数'}</span><span class="cnt num">${'×'+esc(it.count)}</span></div>`}
      ${origin?`<p class="piece-origin" data-guide-page="信物来历">${esc(origin)}</p>`:it.src?`<div class="itemrow"><span>来历</span><span class="cnt">${esc(it.src)}</span></div>`:''}
      ${it.durable?`<div class="itemrow"><span>状态</span><span class="cnt">${it.equipped!==false?'佩戴中 · 效用生效':'已收存 · 效用暂停'}</span></div>`:''}
      ${it.note&&!origin?`<div class="rowline" style="align-items:flex-start"><span style="flex:none">备注</span><span class="cnt" style="white-space:normal;text-align:right;max-width:70%">${esc(it.note)}</span></div>`:''}
      ${display?`<div class="itemrow"><span>陈设</span><span class="cnt">${it.displayed?'已陈设在住处':'未陈设'}</span></div>`:''}
      ${it.name==='邂逅笺'&&state.gardenMeetWhom?`<div class="itemrow"><span>已记之人</span><span class="cnt">${esc(dispName(state.gardenMeetWhom))} · 下次御花园必遇</span></div>`:''}
      ${cat.usage?wide('用法',cat.usage):''}
      ${cat.fx?wide('效用',cat.fx):''}
      ${canDress&&!crafted&&it.description?wide('形貌',it.description):''}
      ${passive?`<div class="itemrow"><span>使用方式</span><span class="cnt">${esc(passive)}</span></div>`:''}</div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">${dressBtn}${canDress&&!use?'':act}${displayBtn}${pawn}</div>
      <button class="backbtn" onclick="UI.sheetBack()">◀ 返回行囊</button>`;
  },
  sheetShop(){
    const guard=this.stockButtons();
    const p=state.protagonist||{};const shop=(state.system&&state.system.shop)||[];
    const left=SHOP_CYCLE-(((Number(state.turn)||1)-1)%SHOP_CYCLE); // 本轮珍品还剩几旬
    const ownOf=nm=>(state.inventory||[]).filter(x=>x.name===nm).reduce((a,x)=>a+(Number(x.count)||0),0);
    const row=(it,i)=>{
      const cat=SHOP_CATALOG[it.name]||{};
      const durable=cat.kind==='durable';
      const owned=durable&&ownOf(it.name)>0;
      const mode=shopModeOf(it.name);
      const tag=`<span class="itag${mode==='instant'?' on':''}">${SHOP_MODE_LABEL[mode]||'消耗'}</span>`;
      const right=owned?'<span class="nr-rel" style="color:var(--ink-soft)">已拥有</span>'
        :`<span class="nr-rel num">积分 ${esc(it.cost)}${!durable&&ownOf(it.name)>0?` · 持有 ×${ownOf(it.name)}`:''}</span>`;
      return `<button class="npcrow" onclick="${guard(i,'shop')}UI.goSheet('商品详情',${i})"><span class="nr-name">${esc(it.name)}</span>${tag}${right}</button>`;
    };
    const take=names=>names.map(n=>{const i=shop.findIndex(x=>x.name===n);return i>=0?[shop[i],i]:null}).filter(Boolean);
    const staples=take(SHOP_STAPLES), guards=take(SHOP_GUARDS);
    const rot=shop.map((it,i)=>[it,i]).filter(([it])=>!SHOP_STAPLE_SET.has(it.name)&&!SHOP_GUARD_SET.has(it.name));
    const sec=(cap,note,list)=>list.length?`<div class="sec"><div class="sec-cap">${cap}</div>${note?`<div class="sheet-note" style="margin:0 0 6px">${note}</div>`:''}${list.map(([it,i])=>row(it,i)).join('')}</div>`:'';
    return `<div class="sec"><div class="sec-cap">积分商城</div>
      <div class="sheet-note" style="margin:0">可用积分：<b class="num">${esc(p.points??0)}</b> · 「即时」点用即结，「演一场」占本旬一轮。</div></div>`
      +sec('即用常备','',staples)
      +sec('护身常备','买入默认启用，可在行囊开关；挡险物触发时耗一件（子嗣缘符除外）。',guards)
      +sec('本轮珍品',`三旬一换，本轮还剩 ${left} 旬。`,rot);
  },
  sheetShopDetail(i){
    const guard=this.stockButtons();
    const it=((state.system&&state.system.shop)||[])[i];
    if(!it)return '<div class="sheet-note">此物已不在本轮货色中。</div>';
    const cat=SHOP_CATALOG[it.name]||{};
    const durable=cat.kind==='durable';
    const mode=shopModeOf(it.name);
    const own=(state.inventory||[]).filter(x=>x.name===it.name).reduce((a,x)=>a+(Number(x.count)||0),0);
    const owned=durable&&own>0;
    const invIdx=(state.inventory||[]).findIndex(x=>courtConsumable(x,it.name));
    const modeText=mode==='instant'?'即时 · 不占本旬、不耗精力（每旬限用一件）'
      :mode==='scene'?'剧情 · 占本旬一轮，耗 5 精力'
      :mode==='guard'?'护身 · 随身自动触发'
      :'专用入口 · 按下方用法使用';
    const wide=(k,v)=>`<div class="rowline" style="align-items:flex-start"><span style="flex:none">${k}</span><span class="cnt" style="white-space:normal;text-align:right;max-width:70%">${esc(v)}</span></div>`;
    const buy=owned
      ?`<button class="btn" disabled style="opacity:.45;letter-spacing:.1em;text-indent:.1em">已拥有 · 随身启用中</button>`
      :`<button class="btn btn-primary" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(i,'shop')}Game.buyItem(${i})">购买 · 积分 ${esc(it.cost)}</button>`;
    const useNow=(mode==='instant'&&invIdx>=0)
      ?`<button class="btn btn-line" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(invIdx)}Game.useItem(${invIdx})">现在就用 · 不占本旬</button>`:'';
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回商城</button>
      <div class="sec"><div class="sec-cap">${esc(it.name)}</div>
      <div class="itemrow"><span>类别</span><span class="cnt">${durable?'长期之物 · 随身为用':'消耗品 · 用毕即无'}</span></div>
      <div class="itemrow"><span>使用方式</span><span class="cnt">${modeText}</span></div>
      <div class="itemrow"><span>价格</span><span class="cnt num">积分 ${esc(it.cost)}</span></div>
      ${own>0?`<div class="itemrow"><span>持有</span><span class="cnt num">×${own}</span></div>`:''}
      ${cat.desc?wide('详情',cat.desc):''}
      ${cat.usage?wide('用法',cat.usage):''}
      ${cat.fx?wide('效用',cat.fx):''}</div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">${buy}${useNow}</div>`;
  },
  // 上一次择人的按钮，即使人物编号相同，也不能消费这一次才选中的另一件物品。
  targetButtons(page,ids){
    const pick=Game._targetPick;
    const id=this._targetSerial=(this._targetSerial||0)+1;
    if(pick?.page===page)pick.view={id,people:new Map(ids.map(w=>[w,dialogueCastGuard(state,{who:w})]))};
    return 'if(UI.targetCurrent('+id+',this.dataset.id))';
  },
  targetCurrent(id,who){
    const view=Game._targetPick?.view;
    if(view?.id===id&&view.people.get(who)?.())return true;
    toast('人选或物品有变，请重新选择');
    return false;
  },
  sheetMeetTargets(){ // 邂逅笺：择定下一次园中必遇之人
    const ids=courtItemTargets(state,'择人');
    const guard=this.targetButtons('择人',ids);
    const rows=ids.map(id=>{
      const c=this.npcCard(id);
      const role=c.role==='只知名讳'?'':c.role; // 帝的档案可能不在 npcs 里，别在名字下写“只知名讳”
      return `<button class="npcrow" data-id="${escAttr(id)}" onclick="${guard}Game.pickMeetTarget(this.dataset.id)"><span class="nr-main"><span class="nr-name">${esc(c.name)}</span>${role?`<span class="nr-role">${esc(role)}</span>`:''}</span><span class="nr-rel">${this.relBadge(id)}</span></button>`;
    }).join('');
    const pending=state.gardenMeetWhom;
    return `<div class="sheet-note" style="margin-top:0">下一次往御花园，必遇此人。${pending?`<br>当前已记：<b>${esc(dispName(pending))}</b>，重择即作废。`:''}</div>
      <div class="sec"><div class="sec-cap">可选之人</div>${rows||'<div class="sheet-note">宫中尚无相识之人，暂无可遇。</div>'}</div>
      <button class="backbtn" onclick="UI.sheetBack()">◀ 返回行囊</button>`;
  },
  sheetIncenseTargets(){ // 迷魂香：择定要迷的人；位份越高越难成，也越容易败露
    const npcs=state.npcs||{};
    const ids=courtItemTargets(state,'迷香');
    const guard=this.targetButtons('迷香',ids);
    ids.sort((a,b)=>rankScoreOf((npcs[b]||{}).rank)-rankScoreOf((npcs[a]||{}).rank)); // 高位在前：迷谁也在这里看分量
    const rows=ids.map(id=>{
      const c=this.npcCard(id);
      const role=c.role==='只知名讳'?'':c.role;
      const risk='成算 '+Math.round(incenseChance(id)*100)+'%';
      return `<button class="npcrow" data-id="${escAttr(id)}" onclick="${guard}Game.pickIncenseTarget(this.dataset.id)"><span class="nr-main"><span class="nr-name">${esc(c.name)}</span>${role?`<span class="nr-role">${esc(role)}</span>`:''}</span><span class="nr-rel">${esc(risk)}</span></button>`;
    }).join('');
    return `<div class="sec"><div class="sec-cap">迷谁</div>${rows||'<div class="sheet-note">宫中尚无相识之人。</div>'}</div>
      <button class="backbtn" onclick="UI.sheetBack()">◀ 返回行囊</button>`;
  },
  sheetKnotTargets(){ // 同心结：择一人相赠
    const ids=courtItemTargets(state,'赠结');
    const guard=this.targetButtons('赠结',ids);
    const rows=ids.map(id=>{
      const c=this.npcCard(id);
      const role=c.role==='只知名讳'?'':c.role;
      return `<button class="npcrow" data-id="${escAttr(id)}" onclick="${guard}Game.giveKnot(this.dataset.id)"><span class="nr-main"><span class="nr-name">${esc(c.name)}</span>${role?`<span class="nr-role">${esc(role)}</span>`:''}</span><span class="nr-rel">${this.relBadge(id)}</span></button>`;
    }).join('');
    return `<div class="sheet-note" style="margin-top:0">择一人相赠，通常好感 +${paceDelta(2)}，赠帝宠爱 +${paceDelta(1)}。与本旬其他即效之物共用一次，不耗精力。</div>
      <div class="sec"><div class="sec-cap">可赠之人</div>${rows||'<div class="sheet-note">宫中尚无相识之人。</div>'}</div>
      <button class="backbtn" onclick="UI.sheetBack()">◀ 返回行囊</button>`;
  },
  sheetOuting(){ // 出宫：腰牌与银两打点是各自独立的门禁方式
    const p=state.protagonist||{};
    const {pass,fav,cost,block}=palacePetition(),gate=cityAccess();
    const status=`<div class="itemrow"><span>御赐腰牌</span><span class="cnt">${pass?'在身':'无'}</span></div>
      <div class="itemrow"><span>银两</span><span class="cnt num">${esc(p.silver??0)} 两</span></div>`;
    if(cityTripActive(state))return `<div class="sec"><div class="sec-cap">已在宫外</div>
      <button class="npcrow" onclick="Game.openCity()">返回宫外地图 ›</button></div>`;
    if(gate.reason)return `<div class="sec"><div class="sec-cap">宫门</div>${status}
      <div class="sheet-note">${state.pregnancy?pregnancyRestriction('有孕在身，暂不出宫。'):esc(gate.reason)}</div></div>`;
    return `<div class="sec"><div class="sec-cap">宫门</div>${status}
      <div class="sheet-note">这一趟只过一次门禁；逛完每一处可回宫外地图，点「回宫」结束行程。</div></div>
      ${typeof RomanceTalk!=='undefined'?RomanceTalk.meeting('gate','npcrow')+(pass?RomanceTalk.escortHint():''):''}
      <div class="sec"><div class="sec-cap">出宫方式</div>
        ${pass?`<button class="npcrow" onclick="Game.departCity()">
          <span class="nr-main"><span class="nr-name">持腰牌出宫</span><span class="nr-role">验牌放行，不花银两</span></span><span class="nr-rel">京城图 ›</span></button>`:
        `<button class="npcrow" ${gate.canPay?'':'disabled'} onclick="Game.departCity(true)">
          <span class="nr-main"><span class="nr-name">打点出宫</span><span class="nr-role">本次离宫付一次，同一趟逛多处不重复付钱</span></span>
          <span class="nr-rel num">${CITY_GATE_COST} 两</span></button>
        <button class="npcrow" ${block?'disabled':''} onclick="Game.askPalacePass()">
          <span class="nr-main"><span class="nr-name">向皇帝求腰牌</span><span class="nr-role">帝宠 ${esc(fav)}／需 51${fav>50&&block?' · '+esc(block):''}</span></span>
          <span class="nr-rel num">精力 ${cost}</span></button>`}
      </div>`;
  },
  sheetBlackMarket(){
    const silver=Number(state.protagonist.silver)||0;
    return `<div class="sec"><div class="itemrow"><span>银两</span><span class="cnt">${silver} 两</span></div>
      ${BLACK_MARKET_GOODS.map(g=>`<button class="npcrow" ${silver<g.price?'disabled':''} onclick="Game.buyBlackMarket('${g.id}')">
        <span class="nr-main"><span class="nr-name">${g.name}</span><span class="nr-role">${g.material?'隐藏方用料':SHOP_CATALOG[g.name].fx}</span></span>
        <span class="nr-rel">${g.price} 两</span></button>`).join('')}</div>`;
  },
  sheetHiddenFormulaTargets(){
    const item=Game.targetStock('密用'),entry=heldFormula(item);
    if(!entry)return '<div class="sheet-note">此物已不在囊中。</div>';
    const ids=Object.keys(state.npcs||{}).filter(id=>hiddenFormulaTargetAllowed(id,entry.product));
    const guard=this.targetButtons('密用',ids);
    const rows=ids.map(id=>
      `<button class="npcrow" data-id="${escAttr(id)}" onclick="${guard}Game.useHiddenFormula(this.dataset.id)">
        <span class="nr-name">${esc(npcLifeName(id))}</span></button>`).join('');
    return `<div class="sec"><div class="sec-cap">${esc(item.name)}</div><div class="sheet-note">${entry.product.effect}</div>
      ${hiddenFormulaNeedsSpy(entry.product)?'<div class="sheet-note">密用此物需在对方宫里有仍在运作的眼线；成功后该眼线的败露风险此后每旬增加 10 个百分点，不叠加。</div>':''}
      ${rows||'<div class="sheet-note">眼下没有可选的妃嫔。</div>'}</div>`;
  },
  sheetCityMarket(key){
    const rows=cityMarketStalls(key).map((stall,index)=>[stall.label,index]);
    if(typeof CourtyardPlanting!=='undefined'&&CourtyardPlanting.hasMarketSeeds(key))rows.push(['种子铺',-1]);
    return '<div class="market-inventory"><div class="sec market-section">'+rows.map(([label,index])=>
      `<button type="button" class="itemrow city-stall-entry" onclick="UI.goSheet('铺子',{key:'${key}',index:${index}})"><span>${esc(label)}</span><span class="go">›</span></button>`
    ).join('')+'</div></div>';
  },
  refreshCityStall(key,index){
    if($('#sheetTitle')?.textContent==='铺子'&&this._cityStall?.key===key&&this._cityStall.index===index)
      this.renderSheet('铺子',this._cityStall,true);
  },
  sheetCityStall(key,index){
    const shop=CITY_MARKET_GOODS[key];
    if(!shop)return '';
    const silver=Number(state.protagonist?.silver)||0;
    const stall=cityMarketStalls(key)[index];
    const intro=`<button type="button" class="backbtn" onclick="UI.sheetBack()">◀ 返回${esc(shop.label)}</button>
      <div class="market-intro"><div class="sheet-note">囊中银两 <b class="num">${esc(silver)}</b> 两 · 买货不耗精力，每月初补货。</div></div>`;
    if(index===-1&&typeof CourtyardPlanting!=='undefined')return '<div class="market-inventory">'+intro+CourtyardPlanting.marketView(key)+'</div>';
    if(!stall)return '';
    return '<div class="market-inventory">'+intro+'<section class="sec market-section"><div class="sec-cap">'+esc(stall.label)+'</div>'+
      stall.goods.map(g=>{
        const [name,price,,type]=g,left=cityMarketStock(state,key,g),short=silver<price;
        const detail=type==='ornament'?(Dressing.stock(name)?.description||'首饰'):type==='fine'?'食物 · 精巧':type==='mat'?'手作原料':type==='curio'?'小玩意':'食物';
        return `<button type="button" class="npcrow market-row${type==='ornament'?' market-ornament':''}" ${!left||short?'disabled':''} onclick="Game.buyCityMarket('${key}','${name}')">
          <span class="nr-main"><span class="nr-name">${esc(name)}</span><span class="nr-role">${esc(detail)}${FOOD_TASTE_PRESET[name]?.length?' · '+esc(FOOD_TASTE_PRESET[name].join(' · ')):''}</span></span>
          <span class="nr-rel num">${!left?'售罄':price+' 两 · 余 '+left+(short?' · 银两不足':'')}</span></button>`;
      }).join('')+'</section></div>';
  },
  sheetMarket(){
    const guard=this.stockButtons();
    const p=state.protagonist||{},m=state.market||{};
    const rows=(m.items||[]).map((it,i)=>({it,i}));
    const row=({it,i})=>{
      const stock=Number(it.stock)||0,bias=it.mat?this.materialEffectHint(it.name):'';
      const label=stock<=0?'售罄':String(it.price)+' 两'+(stock>1?' · 存 '+stock:'');
      const ornament=it.origin==='ornament';
      return '<button type="button" class="npcrow market-row'+(ornament?' market-ornament':'')+'" onclick="'+guard(i,'market')+'UI.goSheet(\'采买详情\','+i+')">'+
        '<span class="nr-main"><span class="nr-name">'+esc(it.name)+'</span>'+
        '<span class="nr-role">'+esc(ornament&&it.desc||[it.kind,it.tier,bias,...foodTasteTags({...it,src:'市集'})].filter(Boolean).join(' · '))+'</span></span>'+
        '<span class="nr-rel num">'+esc(label)+'</span></button>';
    };
    const section=(id,title,list)=>'<section class="sec market-section" id="'+id+'"><div class="sec-cap">'+
      title+' · '+list.length+' 样</div>'+list.map(row).join('')+'</section>';
    const materials=rows.filter(({it})=>it.mat),fresh=rows.filter(({it})=>!it.mat&&it.origin!=='ornament');
    const ornaments=dressingOrnaments().length?rows.filter(({it})=>it.origin==='ornament'):[];
    const groups=[['绣','绣料'],['香','香料'],['药','药材']].map(([key,label])=>{
      const group=materials.filter(({it})=>it.matKind===key);
      return group.length?'<div class="market-kindcap">'+label+'</div>'+group.map(row).join(''):'';
    }).join('');
    const panes=[
      {k:'手作原料',html:'<section class="sec market-section" id="marketMaterial"><div class="sec-cap">手作原料 · '+materials.length+' 样</div>'+
        (groups||'<div class="sheet-note">本月原料尚未到。</div>')+'</section>'},
      ...(ornaments.length?[{k:'梳妆用品',html:section('marketOrnaments','发饰与妆品',ornaments)}]:[]),
      {k:'吃食杂物',html:section('marketFresh','吃食与小玩意',fresh)+
        (fresh.some(({it})=>it.origin==='standby')?'<div class="sheet-note">新鲜货未凑齐的部分，由市集常备货补上。</div>':'')}
    ];
    return '<div class="market-intro"><div class="sec-cap">宫市 · 宫人采买</div>'+
      '<div class="sheet-note">囊中银两 <b class="num">'+esc(p.silver??0)+'</b> 两 · 每月换货，本月库存不会刷新。</div></div>'+
      this.splitPanes('采买',panes);
  },
  sheetMarketDetail(i){
    const guard=this.stockButtons();
    const m=state.market;
    if(!m||!Array.isArray(m.items))return '<div class="sheet-note">本月货单未开，点顶栏「银两」遣人采买。</div>';
    const it=m.items[i];
    if(!it)return '<div class="sheet-note">此物已不在本月货色中。</div>';
    const p=state.protagonist||{};
    const wide=(k,v)=>`<div class="rowline" style="align-items:flex-start"><span style="flex:none">${k}</span><span class="cnt" style="white-space:normal;text-align:right;max-width:70%">${esc(v)}</span></div>`;
    const stock=Number(it.stock)||0;
    const lack=(Number(p.silver)||0)<it.price;
    const buy=stock<=0
      ?`<button class="btn" disabled style="opacity:.45;letter-spacing:.1em;text-indent:.1em">已售罄 · 待下月换新</button>`
      :lack
        ?`<button class="btn" disabled style="opacity:.45;letter-spacing:.1em;text-indent:.1em">银两不足（需 ${esc(it.price)} 两）</button>`
        :`<button class="btn btn-primary" style="letter-spacing:.1em;text-indent:.1em" onclick="${guard(i,'market')}Game.buyMarketItem(${i})">购入 · ${esc(it.price)} 两</button>`;
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回宫市</button>
      <div class="sec"><div class="sec-cap">${esc(it.name)}</div>
      <div class="itemrow"><span>品类</span><span class="cnt">${esc(it.kind)}${it.mat?' · 净材料':''}</span></div>
      <div class="itemrow"><span>品相</span><span class="cnt">${esc(it.tier)}</span></div>
      <div class="itemrow"><span>市价</span><span class="cnt num">${esc(it.price)} 两</span></div>
      <div class="itemrow"><span>存货</span><span class="cnt num">${stock>0?'×'+stock:'售罄'}</span></div>
      ${it.desc?wide('看相',it.desc):''}
      ${it.origin==='ornament'&&dressingOrnaments().length?wide('梳妆','可请贴身侍女按用品的类别搭配发型或妆容。'):''}
      ${foodTasteTags({...it,src:'市集'}).length?wide('口味',foodTasteTags({...it,src:'市集'}).join(' · ')):''}
      ${it.mat&&this.materialEffectHint(it.name)?wide('成品倾向',this.materialEffectHint(it.name)+'，只影响概率'):' '}
      ${craftEffectDescription(it)?wide('效用',craftEffectDescription(it)):''}
      <div class="itemrow"><span>可否典卖</span><span class="cnt">可</span></div></div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">${buy}</div>
      ${it.mat?'<div class="sheet-note" style="margin-top:10px">购入后归入「行囊 · 原料」。</div>':''}`;
  },
  relInfo(who){return registryRelation(state,who)},
  relBadge(who,info=this.relInfo(who),plain=false){
    const {num,label}=info;
    if(num==null)return '';
    const word=label==='宠爱'||label==='仇恨'?label:'好感';
    return `<span class="rel-v num">${plain?'':word+' '}${num}</span>`;
  },
  sheetRegistry(letterKey){
    const panes=['后宫','关系网','宫人','派系','家族'];
    const home=String(state.world?.residence||Game.homeLocation()||'本宫').trim()||'本宫';
    const parts=home.match(/^(.+?)[ ·　]*(正殿|侧殿|配殿)$/u);
    const residence=`<span class="gongpu-home-name">${esc(parts?.[1]||home)}</span>${parts?`<span class="gongpu-home-wing">${esc(parts[2])}</span>`:''}`;
    const tabs=panes.map(k=>`<button type="button" class="${[gongpuPane===k?'on':'',k==='宫人'?'gongpu-home':''].filter(Boolean).join(' ')}" aria-pressed="${gongpuPane===k}" onclick="UI.setGongpuPane('${k}')">${k==='宫人'?residence:k}</button>`).join('');
    const body=gongpuPane==='关系网'?this.sheetPalaceBonds():
      gongpuPane==='宫人'?this.gongServantHtml():gongpuPane==='派系'?this.sheetFactions():
      gongpuPane==='家族'?this.sheetFamily(false,letterKey):this.sheetNpcs();
    return `<div class="sheet-split gongpu-split"><div class="sheet-snav bag-nav" data-slide-tabs aria-label="宫谱分类">${tabs}</div><div class="sheet-spane">${body}</div></div>`;
  },
  setGongpuPane(p){gongpuPane=['关系网','宫人','派系','家族'].includes(p)?p:'后宫';UI.renderSheet('宫谱')},
  sheetPalaceBonds(){
    const rows=PalaceBonds.known(state);
    const head='<div class="sec-cap">后宫关系网</div>';
    if(!rows.length)return head+'<p class="sheet-note bond-empty">暂无已核实的往来，可留意「本旬新鲜事」或去六宫打听。</p>';
    return head+'<p class="sheet-note bond-note">仅记已核实的往来，亲疏以最新消息为准。</p>'+
      rows.map(({a,b,tag,events})=>{
        const tone=['盟友','交好'].includes(tag)?'p-good':['有隙','反目'].includes(tag)?'p-bad':'p-mid';
        const history=events.map(e=>`<li><small>${esc(turnDateLabel(e.turn)||'第'+xunNoOf(e.turn)+'旬')} · ${esc(e.source)}</small>${esc(e.text)}</li>`).join('');
        return `<details class="libgroup bond-pair"><summary>
          <span class="bond-names">${esc(npcLifeName(a))} 与 ${esc(npcLifeName(b))}<span class="bond-latest">${esc(events[0].text)}</span></span>
          <span class="relpill ${tone}">${esc(tag)}</span>
        </summary><ol>${history}</ol></details>`;
      }).join('');
  },
  sheetHeirRegistry(){
    const heirs=Array.isArray(state.heirs)?state.heirs.filter(h=>h?.name):[];
    const me=state.protagonist?.name;
    const parent=id=>id===me&&me?me+'（你）':id?dispName(String(id)):'未载';
    const rows=heirs.map(h=>{
      const age=heirAgeOf(h,state.turn,state);
      const exit=heirExit(state,h);
      const ageLabel=age<1?'未满周岁':age+'岁';
      const mother='生母：'+parent(h.mother);
      const raised=h.raisedBy&&h.raisedBy!==h.mother?' · 抚养：'+parent(h.raisedBy):'';
      return `<div class="npcrow"><span class="nr-main"><span class="nr-name">${esc(h.name)} · ${esc(h.gender||'皇嗣')}</span><span class="nr-role">${esc(mother+raised)}</span></span><span class="nr-rel">${esc(ageLabel+(exit?' · '+exit:''))}</span></div>`;
    }).join('');
    return `<details class="libgroup npcgroup"><summary>皇嗣（${heirs.length}）</summary>${rows||'<div class="sheet-note">宫中尚无皇嗣。</div>'}</details>`;
  },
  sheetFamily(visit=false,letterKey){
    const h=state.familyHouse;
    const nav=visit?'<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>':'';
    if(!h)return nav+'<div class="sheet-note">尚无家录。</div>';
    const talk=typeof OutsideTalk!=='undefined'?OutsideTalk:null;
    const friends=visit?'':talk?.friends(h)||'';
    if(h.customFamilyV===1){
      const kin=h.people.map((p,i)=>{
        const note={known:'可写家书',private:'可私递',unknown:p.contactInquiry?'正在打听':p.contactInquiryFailed?'未寻到门路':p.status,closed:p.status,dead:p.status}[customFamilyContact(p)];
        return `<button type="button" class="itemrow" onclick="UI.goSheet('亲眷详情',${i})">
        <span>${esc(p.role)}${p.name?' <em>'+esc(p.name)+'</em>':''}</span><span class="cnt">${esc(talk?talk.tag(i,note):note)}</span><span class="go">详情 ›</span></button>`;
      }).join('');
      return nav+`<div class="sec"><div class="sec-cap">${esc(state.protagonist.family||'家族')}</div>
      <p class="sheet-note family-letter-text">${esc(state.protagonist.familyBackstory||'')}</p></div>
      <div class="sec"><div class="sec-cap">${friends?'亲眷与故交':'家谱'}</div>${kin||'<p class="sheet-note">身世中尚未记明亲眷。</p>'}${friends}</div>`;
    }
    if(h.secret){
      const p=h.people[0];
      return nav+`<div class="sec"><div class="sec-cap">雁国遗族</div>
        <div class="sheet-note">雁国已亡，父母均殁于国破，唯有兄长逃出。书信只能托贴身侍女私递。</div>
        <button class="itemrow" onclick="UI.goSheet('亲眷详情',0)"><span>${esc(p.name)} · 兄长</span><span class="cnt">好感 ${p.affection}</span><span class="go">详情 ›</span></button>
        ${h.exposedAt!=null?'<div class="sheet-note">密信已败露，往来已断。</div>':''}${friends}</div>`;
    }
    const turn=state.turn||0;
    const letters=familyLetters(h);
    const {key,record,story,text}=letters.find(entry=>entry.key===letterKey)||familyLetter(h,turn);
    const action=(label,handler,disabled=false)=>`<button type="button" class="itemrow" onclick="${handler}" ${disabled?'disabled':''}><span>${esc(label)}</span></button>`;
    const due=t=>turnDateLabel(t);
    const cost=visit?OUTINGS.family.cost:FAMILY_LETTER_COST;
    const canVisit=familyResidenceAvailable(state)&&!state.pregnancy&&!courtDetained();
    const open=turn>=record.letterAt&&!record.reply&&!record.resolved;
    const buttons=open&&(!visit||cityTripActive(state))?story.choices.map((choice,i)=>action(
      choice.label+' · '+cost+' 精力'+(choice.silver?' · '+choice.silver+' 两':''),
      `Game.familyAction('${visit?'visit':'reply'}',${i},'${key}')`,
      phase!=='FOCUS_SELECT'||!familyReplyCost(i,visit,key)
    )).join(''):'';
    const visitButton=!visit&&open?action('回府当面办理'+(canVisit?'':' · '+(state.pregnancy?pregnancyRestriction('孕期暂缓'):'暂缓')),
      'Game.goFamilyOuting()',!canVisit||phase!=='FOCUS_SELECT'):'';
    const transcript=({record,story,text})=>{
      const choice=story.choices[record.reply?.index];
      const replyAt=record.reply?.turn??(record.reply?.via==='回府'?record.reply?.due:record.reply?.due-1);
      return `<div class="sheet-note">${esc(text)}</div>
        ${choice?`<div class="itemrow"><span>${esc(choice.label)}</span><span class="cnt">${due(replyAt)} · ${esc(record.reply.via)}</span></div>`:''}
        <div class="sheet-note">${esc(record.resolved.text)}</div>`;
    };
    const letter=record.resolved?transcript({record,story,text}):
      turn<record.letterAt?`<div class="itemrow"><span>家书</span><span class="cnt">${due(record.letterAt)}送达</span></div>`:
      `<div class="sheet-note">${esc(text)}</div>
      ${record.reply?`<div class="itemrow"><span>${esc(story.choices[record.reply.index].label)}</span><span class="cnt">${familyReplyLabel(record.reply.due)}</span></div>`:buttons+visitButton}
      ${open&&!visit?`<div class="sheet-note">本旬回信，${due(turn+1)}有回音。</div>`:''}`;
    const otherLetters=visit?[]:letters.filter(entry=>entry.record!==record);
    const archive=otherLetters.filter(entry=>entry.record.resolved).reverse().map(entry=>
      this.destinyFold(esc(entry.story.title)+' · 已办结',transcript(entry))).join('');
    const upcoming=otherLetters.filter(entry=>!entry.record.resolved).map(entry=>
      `<div class="itemrow"><span>${entry.record===h.followup&&turn<entry.record.letterAt?'下一封家书':esc(entry.story.title)}</span>
        <span class="cnt">${turn<entry.record.letterAt?due(entry.record.letterAt)+'送达':'待前信办结'}</span></div>`).join('');
    const aidCost=familyAidCost(h);
    const aidAt=familyAidDate(h);
    const kin=h.people.map((p,i)=>`<button type="button" class="itemrow" onclick="UI.goSheet('亲眷详情',${i})">
      <span>${esc(p.role)} <em>${esc(p.name)}</em></span><span class="cnt">${esc(talk?.tag(i,visit?'当面说话':'')||'')}</span><span class="go">详情 ›</span></button>`).join('');
    const aidStatus=h.request?`<div class="itemrow"><span>${h.request.contact==null?'已寄信求援':'托亲眷寻谱'}</span><span class="cnt">${due(h.request.due)}送达</span></div>`:
      familyAidPending(h)?'<div class="sheet-note">已有一件请托在办，等这桩事有了回音再求援。</div>':
      turn<aidAt?`<div class="itemrow"><span>下次可求援</span><span class="cnt">${due(aidAt)}</span></div>`:
      action(familyAid(h).label+(aidCost?' · '+aidCost+' 精力':' · 免精力'),"Game.familyAction('aid')",
        phase!=='FOCUS_SELECT'||!familyActionAllowed(false)||state.energy<aidCost);
    const assistance=h.resolved&&!visit?`<div class="sec"><div class="sec-cap">家中援手</div>
      ${h.lastAid?`<div class="itemrow"><span>上次捎来</span><span class="cnt">${esc(h.lastAid)}</span></div>`:''}
      ${h.lead?'<div class="sheet-note">份例簿线索在手，可在份例案中使用。</div>':''}
      ${h.aidCredit?`<div class="itemrow"><span>家中代为送信</span><span class="cnt">免精力 ${Number(h.aidCredit)} 次</span></div>`:''}
      ${aidStatus}</div>`:'';
    return nav+`${visit?'<div class="gongpu-body">':''}
      <div class="sec"><div class="sec-cap">${esc(story.title)}</div>${letter}${upcoming}</div>
      ${archive}
      <div class="sec"><div class="sec-cap">${esc(friends?'亲眷与故交':state.protagonist.family||'家中亲眷')}</div>${state.protagonist.familyBackstory?`<p class="sheet-note family-letter-text">${esc(state.protagonist.familyBackstory)}</p>`:''}${kin}${friends}</div>
      ${assistance}${visit?'</div>':''}`;
  },
  familyIncomingHtml(index){
    const house=state?.familyHouse,mail=house?.mail?.[index];
    if(!mail?.arrived)return '<div class="sheet-note">尚未收到这封来信。</div>';
    if(mail.outside&&typeof OutsideTalk!=='undefined')return OutsideTalk.incoming(index);
    const from=house.people?.[mail.contact];
    const sender=[from?.role,from?.name].filter(Boolean).join(' · ')||'家中亲眷';
    return `<div class="sec"><div class="sheet-note family-letter-text">${esc(mail.reply||'此信暂无正文。')}</div></div>
      <div class="sec"><div class="itemrow"><span>来信人</span><span class="cnt">${esc(sender)}</span></div></div>`;
  },
  sheetFamilyPerson(index){
    const h=state.familyHouse,p=h?.people[index];
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    if(!p)return back;
    const row=(label,value)=>`<div class="itemrow"><span>${label}</span><span class="cnt">${esc(String(value))}</span></div>`;

    const request=h.request?.contact===index?h.request:null;
    const book=h.resolved?familyContactBook(index,h):null;
    const talk=typeof OutsideTalk!=='undefined'&&!h.secret?OutsideTalk:null;
    const canSeek=book&&familyAidAvailable(h)&&phase==='FOCUS_SELECT'&&familyActionAllowed(false)&&state.energy>=familyAidCost(h)&&Number(state.protagonist.silver||0)>=book.copy;
    const mail=talk?talk.archive(index):h.mail.filter(m=>m.contact===index).slice().reverse().map(m=>`<div class="sec">
      <div class="sec-cap">${m.rejected?'退回':m.arrived?'家中回信':'等回信'}${m.via==='secret'?' · 私递':m.via==='official'?' · 按章':''}</div>
      ${!m.rejected&&!m.arrived&&m.due!=null?row('预计回信',familyReplyLabel(m.due)):''}
      ${m.text?`<div class="sheet-note family-letter-text">${esc(m.text)}</div>`:''}
      ${m.reply?`<div class="sheet-note family-letter-text">${esc(m.reply)}</div>`:''}</div>`).join('');
    if(h.customFamilyV===1){
      const channel=customFamilyContact(p),reachable=['known','private'].includes(channel);
      const info={known:fastPace(state)?'可通家书 · 按章或私递':'可通家书 · 按章递信每月下旬开放',private:'已寻到门路 · 可托贴身侍女私递',unknown:p.contactInquiry?'正在打听，下一旬回话':'尚未找到递信门路',closed:'眼下无法通书',dead:'已故，不可通书'}[channel];
      const why=channel==='unknown'?familyInquiryBlocked(index):'';
      const actions=reachable&&talk?talk.controls(index):reachable?`<button type="button" class="btn btn-primary" onclick="Game.openFamilyCompose(${index})" ${phase!=='FOCUS_SELECT'?'disabled':''}>写家书</button>`
        :channel==='unknown'&&!p.contactInquiry?`<p class="sheet-note">${esc(why||(p.contactInquiryFailed?'上一回没打听到，可以另托人再问。':''))}</p><button type="button" class="btn btn-line" onclick="Game.seekFamilyContact(${index})" ${why||phase!=='FOCUS_SELECT'?'disabled':''}>托人打听</button>`:'';
      return back+`<div class="sec family-note"><div class="sec-cap">${esc(p.role)}</div>
      ${row('姓名',p.name||'身世未载')}${p.identity&&p.identity!==p.role?row('身份',p.identity):''}${row('近况',p.situation||p.status)}${p.goal?row('牵挂',p.goal):''}${reachable&&talk?row('好感',OutsidePalace.bond(p)):''}${row('书信往来',info)}${!p.situation&&p.evidence?`<p class="sheet-note">${esc(p.evidence)}</p>`:''}</div>
      ${actions}${mail}`;
    }
    return back+`<div class="sec family-note"><div class="sec-cap">${esc(p.role)}</div>
      ${row('姓名',p.name)}${row('身份',p.identity)}${row('好感',p.affection)}
      ${p.status?row('近况',p.status):''}${talk?row('牵挂',OutsidePalace.profile(h,index,p).goal):''}${p.lastAid?row('上次相托',p.lastAid):''}</div>
      ${talk?talk.controls(index):`<button type="button" class="btn btn-primary" onclick="Game.openFamilyCompose(${index})" ${phase!=='FOCUS_SELECT'?'disabled':''}>${h.secret?'写密信':'写家书'}</button>`}
      ${request?row('寻谱',familyAidText(request.aid)+' · '+(turnDateLabel(request.due)?turnDateLabel(request.due)+'送达':'等送达')):book?`<button type="button" class="itemrow" onclick="Game.familyAction('book',${index})" ${canSeek?'':'disabled'}><span>托寻${esc(book.name)}</span><span class="cnt">${book.copy} 两</span></button>`:''}
      ${mail}`;
  },
  sheetNpcs(){
    const npcs=state.npcs||{},rels=Object.keys(state.relationships||{});
    const exits=storyExitAliases(state);
    const household=new Set([...(state.servantIds||[]),...(state.protagonist?.maids||[])]);
    Object.entries(npcs).forEach(([id,n])=>{
      if(n?.servant||household.has(id))for(const key of [id,n?.name,n?.realName])if(key)household.add(key);
    });
    const consortIds=palaceConsortIds(state).filter(id=>!household.has(id));
    const consortSet=new Set(consortIds);
    const consorts=consortIds.filter(id=>!(npcStoryExit(state,id)||exits.has(id)));
    const departed=consortIds.filter(id=>npcStoryExit(state,id)==='已故'&&courtCurrents().some(c=>c.inquest&&(c.deceased||c.victim)===id&&c.trail.some(r=>r.title==='薨逝'&&r.heard!=null)));
    const cold=consortIds.filter(id=>(npcStoryExit(state,id)||exits.get(id))==='冷宫');
    const ids=[...new Set([...Object.keys(npcs).filter(id=>npcs[id]?.known||palaceStaffInfo(state,id)?.public),
      ...rels.map(id=>courtNpcKey(state,id)||id)])];
    const top=[],others=[],seenTop=new Set();
    for(const id of ids){
      if(household.has(id)||consortSet.has(id)||exits.has(id)||npcStoryExit(state,id))continue;
      const n=npcs[id];
      const kind=this.isEmperorId(id)||n?.rank==='皇帝'?'皇帝':isDowagerOf(state,id)?'太后':'';
      if(kind){
        if(!seenTop.has(kind)){top.push(id);seenTop.add(kind)}
        continue;
      }
      if(palaceStaffInfo(state,id))others.push(id);
    }
    const row=(who,badge='')=>this.npcRowHtml(who,`UI.goSheet('NPC详情','${esc(who)}')`,'',badge);
    const block=(label,list,open,badge='')=>list.length?`<details class="libgroup npcgroup${badge==='已故'?' court-departed':''}"${open?' open':''}><summary>${label}（${list.length}）</summary>${list.map(id=>row(id,badge)).join('')}</details>`:'';
    const contacts=typeof RomanceTalk!=='undefined'?RomanceTalk.registry():'';
    if(!top.length&&!consorts.length&&!others.length&&!cold.length&&!departed.length)return '<div class="sec"><div class="sheet-note">尚无在册人物。</div></div>'+this.sheetHeirRegistry()+contacts;
    const topLabel=top.length>1?'皇帝与太后':[...seenTop][0];
    const self=state.topGrant?`<div class="sec"><button class="itemrow" onclick="UI.goSheet('位份')"><span>${esc(state.protagonist.name)} · 本人</span><span class="cnt">${esc(courtLabel(state.protagonist.rank))}</span></button></div>`:'';
    return self+(top.length?`<div class="sec"><div class="sec-cap">${topLabel}</div>${top.map(id=>row(id)).join('')}</div>`:'')
      +block('妃嫔',consorts,true)+this.sheetHeirRegistry()+contacts+block('其他宫人',others,false)
      +block('冷宫',cold,true,'冷宫')+block('故人',departed,false,'已故');
  },
  sheetFactions(){ // 宫中派系：只列主控可知的部分，暗中图谋仍在暗流账
    const fs=(state.factions||[]).slice();
    const rules=`<div class="gongpu-rule-link">派系规则${this.ruleInfoButton('faction','派系规则')}</div>`;
    const me=state.protagonist||{};
    const own=protagonistFactionOf();
    const ledByMe=factionLeaderKey(state,own)==='player';
    const label=(key,fullRank=false)=>{
      const player=key==='player',n=player?null:factionNpc(key);
      const name=player?(me.name||'你'):n?.realName||n?.name||key||'未明';
      const parts=player?protagonistRankParts(state):{rank:n?.rank,epithet:n?.rankEpithet};
      const rank=courtLabel(String(parts.rank||'').trim(),player?'':key);
      if(!rank)return name;
      const current=rankWithoutGrade(rank);
      // 历史位号只认人，本页显示当前册命和封号。
      const old=!(player||n?.realName)&&rankTitleOf(name);
      const clean=old&&name.length>old.length&&name.endsWith(old)?name.slice(0,-old.length):name;
      const heading=player&&factionPlayerToken(state)==='player'?clean+'（你）':clean;
      const title=parts.epithet?consortTitleOf(name,parts.rank,parts.epithet,state,player?'':key):current;
      return fullRank?[heading,rank.replace(current,title).replace(/\s+/g,'')].join(' '):heading===title?heading:heading+'（'+title+'）';
    };
    const memberLabels=ids=>ids.map(id=>esc(label(factionMemberKey(state,id)||id))).join('、');
    const lead=(text,aside)=>`<div class="fac-meta gongpu-fac-line"><span class="gongpu-fac-lead" title="${escAttr(text)}">${esc(text)}</span>${aside||''}</div>`;
    const power=f=>`<span class="gongpu-fac-stat">实力 <span class="num">${factionPowerOf(f,state)}</span></span>`;



    const ownBlock=`<div class="sec"><div class="sec-cap">你自己</div>`+
      (own
        ? (ledByMe
            ? `${lead('领袖 '+label('player',true),'<span>盟友</span>'+power(own))}
               <div class="rowline"><span class="rk">成员</span><span class="rv">${(own.members||[]).length?memberLabels(own.members):'尚无'}</span></div>`
            : `${lead('已入 '+own.name,'<span>领袖 '+esc(label(factionLeaderKey(state,own)||own.leader,true))+'</span>'+power(own))}
               <div class="rowline"><span class="rk">成员</span><span class="rv">${(own.members||[]).length?memberLabels(own.members):'尚无'}</span></div>`)
        : `<div class="sheet-note">尚未入派系。</div>`)+

      `</div>`;
    if(!fs.length)return rules+ownBlock+'<div class="sec"><div class="sheet-note">宫中尚无成形的派系。</div></div>';
    const order={敌对:0,压制:1,观望:2,拉拢:3,盟友:4};
    fs.sort((a,b)=>(a.defunct?9:(order[a.attitude]??8))-(b.defunct?9:(order[b.attitude]??8)));
    const cards=fs.map(f=>{
      const leader=factionLeaderKey(state,f),npc=leader==='player'?null:factionNpc(leader);
      const tr=npc?normalizePersona((npc.profile||{}).traits||[]).join('、'):'';
      const ls=leader?factionMemberRank(leader):0;
      const mem=factionSeats(state,f).filter(id=>{
        if(id==='player'||id===leader)return false;
        const n=state.npcs[id];if(!n?.known)return false;
        if(!isConsortNpc(id,n)||residenceIsQueen(n.rank)||npcStoryExit(state,id,n))return false;
        const sc=courtStanding(n.rank);return !(sc>0&&ls>0&&sc>ls);
      });

      const pill=f.defunct?'p-mid':(f.attitude==='敌对'||f.attitude==='压制')?'p-bad':(f.attitude==='盟友'||f.attitude==='拉拢')?'p-good':'p-mid';
      return `<div class="faccard${f.defunct?' off':''}">
        <div class="fac-head"><span class="fac-nm">${esc(f.name)}</span><span class="relpill ${pill}">${f.defunct?'已瓦解':esc(f.attitude)}</span></div>
        ${lead('领袖 '+label(leader||f.leader,true),f.stance?`<span>${esc(f.stance)}</span>`:'')}
        ${tr?`<div class="fac-meta gongpu-fac-traits">性情 <span>${esc(tr)}</span></div>`:''}
        <div class="rowline"><span class="rk">实力</span><span class="rv num">${factionPowerOf(f,state)}</span></div>
        ${f.defunct?'':`<div class="rowline"><span class="rk">对你</span><span class="rv num">${esc(f.attitude)}｜${esc(factionRelLine(f))}</span></div>`}
        <div class="rowline"><span class="rk">成员</span><span class="rv">${mem.length?memberLabels(mem):'尚无相识的成员'}</span></div>


      </div>`;
    }).join('');
    return rules+ownBlock+`<div class="sec"><div class="sec-cap">宫中派系（${fs.filter(f=>!f.defunct).length} 系在世）</div>${cards}</div>
      <div class="sheet-note">只列听说过的成员。</div>`;
  },
  sheetFactionRules(){ // 派系数值判断规则：只讲门槛与算法
    return `<div class="sec"><div class="sec-cap">对你的关系值</div>
      <div class="sheet-note" style="line-height:1.9">以「首领好感 ×0.6 ＋ 相识成员平均好感 ×0.4」折算，再按这一系近期真对你动过手的次数往下压：近四旬每次 −18，更早每次 −4。</div></div>
    <div class="sec"><div class="sec-cap">自动入系</div>
      <div class="sheet-note" style="line-height:1.9">与某一派系的关系值 ≥${BOND_GATE.factionJoin}，且位份不高于该系领袖，旬首自动加入；位份高过领袖则不入。</div></div>
    <div class="sec"><div class="sec-cap">自动自立</div>
      <div class="sheet-note" style="line-height:1.9">忌惮 >50，且与一位未入任何派系的妃嫔好感 ≥${BOND_GATE.factionFound}，旬首自动与她自立一系，位份最高者为首领（首领须为${esc(courtThreshold("嫔"))}及以上）。</div></div>
    <div class="sec"><div class="sec-cap">派系互斗 · 传闻</div>
      <div class="sheet-note" style="line-height:1.9">各派系争斗可在「宫务 · 行事」传闻中查看。派系实力为全员忌惮之和，低于 50 瓦解。介入见面耗 ${INTERVENE_ENERGY} 精力；当面确认相助后，受助方好感 +${paceDelta(10)}～${paceDelta(15)}，另一方 −${paceDelta(6)}～${paceDelta(10)}（仇恨反向增减）。</div></div>
    <div class="sec"><div class="sec-cap">态度五档</div>
      <div class="sheet-note" style="line-height:1.9">盟友／拉拢／观望／压制／敌对。近四旬动过手至少「压制」，近四旬两次或远八旬三次即「敌对」；只有关系转亲厚才从「敌对」松一档。</div></div>`;
  },
  mindSection(id){ // 对方对你：默认不可知；印象位即按钮，当场见到心声才耗读心笺一张，不落档
    const ta=npcSexOf(state,id)==='m'?'他':'她';
    const v=impView[id];
    if(v==='…')return `<div class="sheet-note">笺上火光一闪，${ta}的影子正在笺上聚拢……</div>`;
    const own=(state.inventory||[]).filter(x=>courtConsumable(x,'读心笺')).reduce((a,x)=>a+Number(x.count),0);
    const read=label=>`<button class="npcrow" style="width:100%" data-id="${escAttr(id)}" onclick="Game.readMind(this.dataset.id)"><span class="nr-name">${label}</span><span class="nr-depth">读心笺 ×1</span></button><div class="sheet-note">尚有 ${own} 张。</div>`;
    if(v&&typeof v==='object')return `<div class="rel" style="display:block;min-width:0;overflow-wrap:anywhere;white-space:normal">「${esc(v.text)}」</div>
      <p class="sheet-note">这是${ta}心里的话，止于第 ${xunNoOf(v.turn)} 旬。</p>
      ${v.secret?`<p class="sheet-note" style="overflow-wrap:anywhere">${v.discovery==='leverage'?'另窥得把柄：':'另窥得一桩私事：'}${esc(v.secret)}</p>`:''}
      ${v.discovery?`<p class="sheet-note">${v.discovery==='leverage'?'已收入「布局 → 把柄」。':v.discovery==='private'?'这桩私事不能用作把柄。':'这次只窥见心思，没有发现新的把柄。'}</p>`:''}`+(own?read('再窥一次'):'');
    if(own)return read('窥探'+ta+'的心思');
    return `<div class="sheet-note">未知 · 可用读心笺查看</div>`;
  },
  npcSkillsSection(id,n){
    const bond=bondValue(state,id)??0;
    const knowsAll=!!n?.known&&bond>=SKILL_INTEL_BOND;
    const known=Object.entries(n?.skills||{}).filter(([name,v])=>Number(v)>0&&(knowsAll||n.skillIntel?.[name]));
    if(!known.length)return `<div class="rowline"><span class="rk">才艺</span><span class="rv">${knowsAll?'暂无已知才艺。':`尚不知其才艺。好感达 ${SKILL_INTEL_BOND} 后可知晓。`}</span></div>`;
    const who=escAttr(id);
    const cost=focusEnergyCost('求师');
    return known.map(([name,value],i)=>{
      const k=skillPoolKeyOf(name),v=Number(value);
      const canTeach=!teachingCheck(state,id,k).error;
      return `<div class="rowline"><span class="rk">${i?'':'才艺'}</span><span class="rv">${esc(name)} · ${v}（${SKILL_LEVEL(v)}）</span>
        ${canTeach?`<button type="button" class="minibtn" data-who="${who}" data-skill="${escAttr(k)}" onclick="Game.askTeach(this.dataset.who,this.dataset.skill)">求师 · ${cost} 精力</button>`:''}</div>`;
    }).join('');
  },
  npcProfileSection(id,key,title,body,defaultKey='overview'){
    const foldKey=id+'|'+key;
    const open=this.npcDetailOpen.get(foldKey)??(key===defaultKey);
    return `<details class="sec npc-section" data-section="${key}" data-fold-key="${escAttr(foldKey)}" ${open?'open':''}
      ontoggle="UI.npcDetailOpen.set(this.dataset.foldKey,this.open)">
      <summary class="sec-cap">${title}<span class="fold" aria-hidden="true"></span></summary>${body}</details>`;
  },
  npcProfilePortrait(id,rank,name,bond=null){
    return `<div class="nd-head npc-portrait">
      <div class="portrait-sprig" aria-hidden="true"></div>${avatarHtml(id,'nd-av')}
      <div class="portrait-caption"><div class="nd-rk">${esc(rank)}</div><div class="nd-nm">${esc(name)}</div>
      ${bond?`<div class="portrait-bond ${bond.cls}">${esc(bond.tag)}</div>`:''}</div></div>`;
  },
  sheetNpcDetail(id){
    if(typeof RomanceTalk!=='undefined'&&Romance.isId(id))return RomanceTalk.detail(id);
    const n=state.npcs?.[id];
    const exit=npcStoryExit(state,id)||storyExitAliases(state).get(id);
    if(exit==='已故'&&!courtCurrents().some(c=>c.inquest&&(c.deceased||c.victim)===id&&c.trail.some(r=>r.title==='薨逝'&&r.heard!=null)))
      return '<button class="backbtn" onclick="UI.sheetBack()">◀ 返回人物谱</button>';
    const emperor=this.isEmperorId(id);
    const ta=emperor||npcSexOf(state,id)==='m'?'他':'她';
    const rank=emperor?'皇帝':n?.topGrant?.office==='中宫'?this.npcCard(id).role:courtLabel(n?.rank,id);
    const section=(key,title,body)=>this.npcProfileSection(id,key,title,body,exit==='已故'?'activity':'overview');
    const link=`<div class="npc-timeline-tools"><button type="button" class="minibtn" data-npc="${escAttr(id)}" onclick="UI.renderSheet('完整记录',this.dataset.npc)">查看完整记录</button></div>`;
    const traits=n?.known?normalizePersona(n.profile?.traits||[]):[];
    const bond=this.relInfo(id),staff=palaceStaffInfo(state,id);
    const showBond=bond.num!=null&&!exit;
    const cost=focusEnergyCost('社交拜访');
    const visit=staff&&!exit?`<div class="setbtns"><button class="btn btn-line" data-id="${escAttr(id)}" onclick="Game.visitPalaceStaff(this.dataset.id)" ${phase!=='FOCUS_SELECT'||courtDetained()||npcVisitedThisXun(id)||Number(state.energy)<cost?'disabled':''}>${npcVisitedThisXun(id)?'本旬已拜访':'拜访 · 精力 '+cost}</button></div>`:'';
    const identity=this.npcProfilePortrait(id,[rank,familySisterBrief(id)?.role,n?.faction,n?.lifeArc?.office].filter(Boolean).join(' · '),
      n?.realName||n?.name||id,showBond?bond:null);
    const overview=`${exit?`<div class="rowline"><span class="rk">近况</span><span class="rv">${esc(exit)}</span></div>`: ''}
        <div class="npc-metrics${showBond?' with-bond':''}">
        <div class="rowline"><span class="rk">${showBond?bond.label:'关系'}</span><span class="rv npc-detail-bond">${this.relBadge(id,bond,true)}</span></div>
        ${n?`<div class="npc-detail-stats"><div class="rowline"><span class="rk">忌惮</span><span class="rv num">${npcFearOf(n,id)}</span></div>
        ${isConsortNpc(id,n)?`<div class="rowline"><span class="rk">宠爱</span><span class="rv num">${clamp01_100(Number(n.favor)||0)}</span></div>`:''}</div>`:''}
        </div>
        <div class="rowline"><span class="rk">性情</span><span class="rv">${esc(traits.join('、')||'尚不清楚')}</span></div>
        ${exit?'':this.npcSkillsSection(id,n)}`;
    return `<button class="backbtn" onclick="UI.sheetBack()">◀ 返回人物谱</button><div class="npcbody" data-exit="${escAttr(exit||'')}">
      ${identity}
      ${section('overview','概况',overview)}
      ${visit}
      ${section('tastes','喜好',this.npcTastesHtml(id))}
      ${section('activity',ta+'近来',link+this.npcTimelineHtml(id))}
      ${exit||!mindReadable(state,id)?'':section('mind',ta+'对你',this.mindSection(id))}
    </div>`;
  },
  npcTimelineHtml(id,full=false){
    if(typeof RomanceTalk!=='undefined'&&Romance.isId(id))return RomanceTalk.timeline(id,full);
    return this.npcTimelineRowsHtml(npcActivityTimeline(id,full));
  },
  npcTimelineRowsHtml(records){
    const rows=records.map(row=>{
      const entries=row.entries;
      const body=entries.map(entry=>{
        const tags=(entry.sources||[entry.source]).map(source=>`<span class="tag${source==='传闻'?' t-rumor':''}">${esc(source)}</span>`).join(' ');
        const verified=entry.claim?'<span class="tag t-rumor">'+esc(entry.claim)+'</span>':
          entry.proof?'<span class="tag">已证实</span>':'';
        const correction=entry.corrected||entry.followed?'<div class="npc-correction">'+
          esc(entry.corrected||entry.followed)+(entry.corrected?' 已订正':' 续闻 · 仍存疑')+
          (entry.earlier?'<div>原传闻　'+esc(entry.earlier)+'</div>':'')+'</div>':'';
        return '<div class="npc-fact'+(entry.storyKey?' court-record':'')+'">'+tags+verified+
          (entry.subject?'<b class="court-thread">'+esc(entry.subject)+'</b>':'')+'<div>'+esc(entry.text)+'</div>'+correction+'</div>';
      }).join('');
      return '<div class="tl-item"><div class="tl-time">'+esc(row.time)+(body?'':' <span class="tag t-rumor">未知</span>')+'</div>'+body+'</div>';
    });
    return '<div class="tl npc-timeline">'+rows.join('')+'</div>';
  },
  sheetNpcFullActivity(id){
    return `<button type="button" class="backbtn" data-npc="${escAttr(id)}" onclick="UI.renderSheet('NPC详情',this.dataset.npc)">◀ 返回人物详情</button>${this.npcTimelineHtml(id,true)}`;
  },
  paneSaves(){
    const cur=state?`<div class="sheet-note">当前：第 ${xunNo()} 旬 · ${esc(fmtTime())}</div>`:'';
    const slotHtml=(key,label,auto)=>{
      let raw,p;
      try{raw=localStorage.getItem(key)}
      catch{return `<div class="slot"><div class="sl-head">${label}</div><div class="sl-log">暂时无法访问本机存储。</div></div>`}
      const edit=`${auto?'':`<button onclick="Game.overwriteSlot('${key}')">覆盖</button>`}<button class="danger" onclick="Game.deleteSlot('${key}')">删除</button>`;
      if(raw!==null){
        try{p=JSON.parse(raw);readSave(p)}
        catch{return `<div class="slot"><div class="sl-head">${label}</div><div class="sl-log">档案无法读取。${auto?'':'覆盖或'}删除将丢失原内容。</div><div class="sl-ops">${edit}</div></div>`}
      }
      const time=p?.savedAt!=null&&new Date(p.savedAt);
      const t=time&&Number.isFinite(time.getTime())?time.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'时间不详';
      if(!p)return auto?`<div class="slot empty"><div class="sl-head">${label}</div><div class="sl-log">空档位</div></div>`
        :`<div class="slot empty"><div class="sl-head">${label}</div><div class="sl-log">空档位</div>
        <div class="sl-ops"><button onclick="Game.overwriteSlot('${key}')">存入当前进度</button></div></div>`;
      return `<div class="slot"><div class="sl-head">${label}<span class="sl-time num">${t} · 第${p.turn==null?'?':xunNoOf(p.turn)}旬</span></div>
        <div class="sl-log">${esc(p.log||'（无摘要）')}</div>
        <div class="sl-ops"><button onclick="Game.loadSlot('${key}',${auto?1:0})">读取</button>${edit}</div></div>`;
    };
    return cur+`<div class="sec"><div class="sec-cap">自动档</div>${slotHtml(SV.auto,'自动存档',true)}</div>
      <div class="sec"><div class="sec-cap">手动档</div>${[1,2,3].map(i=>slotHtml(SV.manual(i),'档位 '+i,false)).join('')}</div>
      <div class="setbtns"><button class="btn btn-ghost" onclick="Game.exportSave()">导出当前档</button><button class="btn btn-line" onclick="Game.importSave()">导入 JSON</button></div>
      <input type="file" id="importFile" accept=".json,application/json" style="display:none" onchange="Game.onImportFile(this)">
      <div class="sheet-note">行动与会面结算时自动保存；导入会覆盖当前进度，请先导出备份。</div>`;
  },
  sheetSettings(){
    return this.splitPanes('settings',[
      {k:'存档',html:this.paneSaves()},
      ...(typeof XhsRuntime==='undefined'&&typeof Trial!=='undefined'&&Trial.scope?[{k:'笔墨',html:Trial.pane(this.inkApiRoutingPane())}]:[]),
      {k:'通用',html:this.paneGeneral()},
      {k:'API设置',html:this.paneApi()},
      {k:'返回主界面',html:`<div class="sec"><div class="sec-cap">返回主界面</div>
        <div class="sheet-note">回到标题页，可从「继续游戏」读取已保存的进度。</div>
        <div class="setbtns"><button type="button" class="btn btn-primary btn-paper" onclick="Game.returnToTitle()">确认返回</button></div></div>`}
    ]);
  },
  previewLedgerEnabled(){return npcJournalEnabled()},
  journalName(id){
    if(id==='@me')return '你的处境';
    const exit=npcStoryExit(state,id);
    return npcLifeName(id)+(exit?'（'+exit+'）':'');
  },
  journalCast(){
    const consorts=Object.keys(state.npcs||{}).filter(id=>isConsortNpc(id,state.npcs[id]));
    return [...consorts.filter(id=>!npcStoryExit(state,id)),...consorts.filter(id=>npcStoryExit(state,id)),
      '@me',...servantRows().map(s=>s.id)];
  },
  journalGo(id,turn){
    if(!this.previewLedgerEnabled()||!state||!this.journalCast().includes(id))return;
    const selected=turn==null?null:Number(turn);
    this.renderSheet('查看暗流账',{id,turn:selected});
    const row=Number.isInteger(selected)&&$('#sheetBody [data-journal-turn="'+selected+'"]');
    if(row){
      row.scrollIntoView({block:'center'});
      row.focus({preventScroll:true});
    }else $('#journalPerson')?.focus({preventScroll:true});
  },
  refreshJournal(){
    const body=$('#sheetBody'),writing=body?.querySelector?.('.journal-writing');
    if(!writing||!$('#sheet')?.classList.contains('on')||$('#sheetTitle').textContent!=='查看暗流账')return;
    const id=$('#journalPerson').value,focus=body.querySelector('.journal-day.is-linked');
    const active=focus?Number(focus.dataset.journalTurn):null;
    const timeline=body.querySelector('.journal-content');
    const anchor=[...timeline.querySelectorAll('.journal-day')].find(el=>el.getBoundingClientRect().bottom>body.getBoundingClientRect().top);
    const top=anchor?.getBoundingClientRect().top;
    const folds=Array.from(timeline.querySelectorAll('.journal-more[open]'),el=>[el.parentElement.dataset.journalTurn,
      Array.from(el.parentElement.querySelectorAll('.journal-more')).indexOf(el)]);
    writing.outerHTML=this.journalUsage();
    timeline.innerHTML=this.journalTimeline(id,this.journalCast(),active);
    const day=turn=>timeline.querySelector('[data-journal-turn="'+turn+'"]');
    for(const [turn,index] of folds){
      const el=day(turn)?.querySelectorAll('.journal-more')[index];
      if(el)el.open=true;
    }
    const next=anchor&&day(anchor.dataset.journalTurn);
    if(next&&body.scrollTop>0)body.scrollTop+=next.getBoundingClientRect().top-top;
  },
  journalAccess(c,r){
    const t=r.tip,id=t.who;
    if(t.heard!=null)return '第'+xunNoOf(t.heard)+'旬已听';
    if(!npcLifeEligible(id))return '未听 · 已退场';
    if(c.moves.silence)return '未听 · 已封口';
    if(c.trail.findLast(beat=>beat.tip?.who===id)!==r)return '未听 · 已有下文';
    if(state.turn-r.turn>3||c.closed!=null&&state.turn-c.closed>1)return '未听 · 已过时';
    if(courtDetained())return '未听 · 禁足中';
    if(state.npcs[id]?.known===false)return '未听 · 尚未相识';
    if(npcVisitedThisXun(id))return '未听 · 本旬已拜访';
    if(!['close','ally'].includes(relTier(id).key))return '未听 · 需亲厚';
    return courtPrivateCue(id,'',true)?.row===r?'未听 · 可私访':'未听 · 暂不可问';
  },
  journalRecord(c,r){
    const name=id=>esc(this.journalName(id)),tip=r.tip;
    const verified=tip&&!tip.proof&&tip.heard!=null&&c.trail.some(later=>
      ((later.key===tip.key||later.proofKey===tip.key)&&later.heard!=null)||(later.tip?.key===tip.key&&later.tip.proof&&later.tip.heard!=null));
    const heard=tip?'<div class="court-private"><b>'+name(tip.who)+' · '+esc(tip.why)+'</b>'+
      '<span>'+this.journalAccess(c,r)+' · '+(verified?'传闻已核实':tip.proof?'实据':'传闻')+'</span><div>「'+esc(tip.quote||tip.line)+'。」</div></div>':'';
    const prior=c.trail[0]===r&&courtCurrents().find(old=>old.id===c.origin);
    const cleared=prior?.kind==='seal'&&c.kind==='gate'&&prior.victim===c.victim&&prior.trail.at(-1)?.title==='失势';
    const link=prior?'<div>前情　'+(cleared?name(c.victim)+'平反后追查议储疏的来路。':esc(prior.trail.at(-1).fact))+'</div>':'';
    const q=c.inquest,why=q&&r.title==='薨逝'?'<div>身故时　宠爱 '+esc(q.favor)+' · 忌惮 '+esc(q.fear)+'　'+
      ['太医院复核','尚宫局过问','皇帝亲查'][q.level]+'</div>':'';
    const notice=r.notice?'<div class="court-public"><b>'+(r.heard!=null?'公报已读':'公报未读')+'</b>'+
      (c.kind==='free'?'<span class="court-news-source">旬报 · '+esc(r.report||'据实简述')+'</span>':'')+
      (r.notice!==r.fact?'<div>'+esc(r.notice)+'</div>':'')+'</div>':'';
    const next=c.next&&r===c.trail.at(-1)?'<div>预计 '+esc(turnDateLabel(c.due))+' · '+esc(c.next)+'</div>':'';
    const proof=c.kind==='free'?this.courtStakesHtml(c,name,r):'';
    const detail=link+why+(r.by||r.ruling?this.courtStepHtml(c,r):'')+proof+next+notice+heard;
    const flag=tip&&this.journalAccess(c,r).endsWith('可私访')?' · 可私访'+name(tip.who):'';
    return detail?'<details class="journal-more"><summary>核对经过'+(r.title?' · '+esc(r.title):'')+flag+'</summary>'+detail+'</details>':'';
  },
  journalUsage(){
    const b=state.npcLife,s=b?.journalStat,p=b?.journalPending;
    if(p)return '<div class="journal-writing" role="status">第'+xunNoOf(p.turn)+'旬 · 正在续写 '+p.size+' 人</div>';
    if(!s)return '';
    const valid=n=>Number.isFinite(n)&&n>=0;
    const tokens=[valid(s.input)&&'输入 '+s.input,valid(s.output)&&'输出 '+s.output,valid(s.cached)&&'缓存命中 '+s.cached].filter(Boolean);
    const info=[s.answers&&'另收回话 '+s.answers+' 人',tokens.length?tokens.join(' · ')+' token':'接口未报用量',valid(s.seconds)&&'用时 '+s.seconds+' 秒'].filter(Boolean);
    const count=s.count+' / '+s.size+' 人';
    const reasons=Object.entries(s.reasons||{}).map(([reason,n])=>esc(reason)+' '+n+' 人').join('，');
    const issue=({超时:'没等到回话',截断:'回话没写完',未取得回话:'没收到回话',读档中断:'读档时中断',已再过旬:'没赶上过旬'})[s.missed];
    return '<details class="journal-usage"><summary>第'+xunNoOf(s.turn)+'旬 · '+(s.missed?esc(issue||s.missed):'合写 '+count)+
      (valid(s.ink)?' · '+s.ink+' 笔墨':' · 用量')+'</summary><div>'+info.join('　')+'</div>'+
      (s.count<s.size?'<div class="journal-gap">'+(reasons||'缺了 '+(s.size-s.count)+' 人的近况')+'。已发生的事照算。</div>':'')+'</details>';
  },
  journalTimeline(id,cast,selected){
    const n=state.npcs[id],a=n?.lifeArc||{},me=id==='@me',now=state.turn||0;
    const days=new Map(),byDate=new Map();
    for(let i=now;i>=0;i--)byDate.set(paceSerialAtTurn(state,i),i);
    const add=(turn,text,others=[],detail='',kind='')=>{
      if(!text)return;
      turn=Number.isInteger(turn)?turn:-1;
      if(turn>now)return;
      if(!days.has(turn))days.set(turn,{seen:new Set(),lines:[],with:new Set(),details:[]});
      const day=days.get(turn),key=timelineTextKey(text);
      if(!day.seen.has(key)){
        const source=kind==='journal-prose'?'<span class="journal-origin">模型续写</span>':'';
        day.lines.push('<p'+(kind?' class="'+kind+'"':'')+'>'+source+esc(text)+'</p>');
      }
      day.seen.add(key);
      for(const who of others)if(who&&who!==id&&cast.includes(who))day.with.add(who);
      if(detail)day.details.push(detail);
    };
    // 老档的另一面只有对方看得见的那段经过。没有经过时不放一个跳向空白日期的入口。
    for(const owner of cast){
      if(owner===id||owner==='@me')continue;
      for(const row of state.npcs[owner]?.lifeArc?.ledger||[]){
        if(!row.observed||!row.others?.includes(id))continue;
        add(row.turn??byDate.get(npcActivitySerial(row.date)),row.observed,[owner,...row.others],'','journal-cross');
      }
    }
    for(const row of a.ledger||[]){
      const notes=[row.goal&&'当时所求　'+row.goal,row.observed&&row.observed!==row.fact&&'宫中所见　'+row.observed,
        row.next&&'当时打算　'+row.next,row.meeting&&row.meeting!==row.observed&&'会面　'+row.meeting].filter(Boolean);
      add(row.turn??byDate.get(npcActivitySerial(row.date)),row.fact,row.observed?row.others:[],
        notes.length?'<details class="journal-more"><summary>当时的打算与见闻</summary>'+notes.map(t=>'<div>'+esc(t)+'</div>').join('')+'</details>':'');
    }
    for(const fact of [...(a.facts||[]),...npcLifeFixedResults(id)]){
      if(!a.ledger?.some(x=>x.fact===fact))add(null,fact);
    }
    for(const c of courtCurrents()){
      for(const r of c.trail){
        const people=npcJournalPeople(c,r);
        if(r.input)people.push('@me');
        if(!people.includes(id))continue;
        // 旧档把经手人的第一人称证词接在覆核经过前。翻到故人页也须看得出是谁核验的。
        const quote=r.tip?.line&&r.fact.startsWith(r.tip.line+'。');
        const text=r.input?'你写下「'+r.input+'」。'+r.fact:quote?
          this.journalName(r.tip.who)+'说「'+r.tip.line+'。」'+r.fact.slice(r.tip.line.length+1):r.fact;
        add(r.turn,text,people,this.journalRecord(c,r),r.input?'journal-player':'');
      }
    }
    for(const r of state.npcLife?.counsels||[]){
      if(r.applied||!me&&(r.who!==id||r.failed))continue;
      const text=(r.face?'你对'+this.journalName(r.who)+'说「'+r.input+'」':courtCounselIntro(r))+'　'+r.report;
      const changes=[r.tie&&r.rival?this.journalName(r.who)+'对'+this.journalName(r.rival)+(r.tie>0?(r.kind==='请援'?'增进情分 ':'缓和 '):'加深敌意 ')+Math.abs(r.tie):'',
        r.edge?(r.kind==='请援'?this.journalName(r.rival):'她')+'在争执中多了 '+r.edge+' 分底气':''].filter(Boolean);
      const data='当时她对你的好感 '+r.favor+'，你的忌惮 '+r.fear+'。'+(r.superseded?'你后来改了主意，按最后一次结算。':changes.join('，'));
      const detail='<details class="journal-more journal-counsel"><summary>'+esc(r.kind)+' · '+(r.failed?'没递到':['没听进去','半信半疑','听进去了'][r.level])+'</summary>'+
        '<div>'+esc(data)+'</div>'+(r.answer?'<div>当时她答「'+esc(r.answer)+'」</div>':'')+
        (r.later?'<div>后来捎话「'+esc(r.later)+'」</div>':'')+'</details>';
      add(r.turn,text,r.failed?[]:[r.who,'@me'],detail,'journal-player');
    }
    for(const page of state.npcLife?.journals||[]){
      if(page.turn>now)continue;
      const parts=page.rows.map(r=>npcJournalSide(r,id)).filter(Boolean).sort((a,b)=>Number(b.own)-Number(a.own));
      for(const part of parts){
        add(page.turn,part.why+part.text,part.others,'',part.own?'journal-prose':'journal-cross');
        const day=days.get(page.turn);
        if(part.tie)(day.ties??=new Map()).set(part.other,part.tie);
        day.date=page.date;
      }
    }
    // 只借用已经入档的其它见闻。传闻有原出处，不能借内测视角改作事实。
    for(const [serial,entries] of Object.entries(n?.activityByXun||{})){
      if(!Array.isArray(entries))continue;
      for(const e of entries){
        if(!e?.text||e.storyKey)continue;
        const turn=byDate.get(Number(serial));
        if(days.get(turn)?.lines.some(line=>line.includes(esc(e.text))))continue;
        add(turn,(e.source==='传闻'?'传闻　':e.source?e.source+'　':'')+e.text,[],'','journal-heard');
      }
    }
    const crisis=state.courtCrisis||{},active=crisis.active;
    if(active&&[active.actor,active.insider].includes(id)){
      const others=[active.actor,active.insider].filter(Boolean),type=COURT_CRISIS_TYPES[active.kind];
      add(active.started,[archivedCourtName(active.actor),active.cause,type.warning,active.insider&&'内应是'+active.insider+'。'].filter(Boolean).join(' '),others);
      if(active.heard)add(active.hearing,[type.hearing,active.insiderNotice,...active.evidence.map(i=>courtCrisisChecks(active)[i]?.[2])].filter(Boolean).join(' '),others);
    }
    for(const row of crisis.caseHistory||(crisis.last?[crisis.last]:[])){
      const others=[row.actor,row.insider];
      if(row.text&&(me||others.includes(id)))add(row.turn,[row.text,...(row.changes||[])].join(' '),others);
    }
    for(const result of layoutResultRows(state)){
      if(me||result.target===id)add(result.turn,result.title+' · '+result.summary+' '+result.effect,[result.target,'@me'],
        result.story?'<details class="journal-more"><summary>当时经过</summary>'+esc(result.story)+'</details>':'','journal-prose');
    }
    for(const x of state.schemes||[]){
      if(x?.response){
        const r=x.receipt,identified=x.response.identified;
        if(r&&(me||identified&&x.who===id)){
          const details=[r.claim,...(r.evidence||[]),...(r.aid||[]),r.story].filter(Boolean);
          add(r.turn,r.summary+' '+r.effect,identified?[x.who,'@me']:['@me'],
            '<details class="journal-more"><summary>当时经过</summary>'+details.map(esc).join('。')+'</details>','journal-prose');
        }
        continue;
      }
      if(!x||ordinaryScheme(x)&&!x.done||!(x.who===id||x.insider===id||me&&(!x.who||!cast.includes(x.who))))continue;
      const body=[x.methodName||x.aim,x.stage,x.note,x.fire,
        Number.isFinite(x.fireAt)&&'发难在'+serialTimeText(x.fireAt),x.insider&&'内应是'+x.insider].filter(Boolean).join(' · ');
      add(x.turn??byDate.get(x.since),body,[x.who,x.insider],x.clues?.length?'<details class="journal-more"><summary>可能留下的线索</summary>'+x.clues.map(esc).join('。')+'</details>':'');
    }
    for(const who of servantRows()){
      for(const x of servantMovementRows(who.id)){
        if(id===who.id||x.owner===id)add(x.turn,servantMovementText(x,state,who.sv.mole?.who),[who.id,x.owner]);
      }
    }
    const old=state.npcLife?.rivalCase;
    if(old){
      const ids=[old.victim,old.suspect,...(old.witnesses||[])].filter(Boolean);
      if(ids.includes(id))add(old.started,'旧档记下了'+ids.map(x=>this.journalName(x)).join('、')+'之间的纠葛。',ids);
    }
    if(me)for(const r of state.npcLife?.downfall?.log||[]){
      add(r.turn,r.reason+'。'+r.warning+' 宠爱 '+r.before+' → '+r.favor+'　忌惮 '+r.oldFear+' → '+r.fear,[],'','court-fall');
    }
    const items=[...days].sort(([a],[b])=>b-a).map(([turn,day])=>{
      const date=turn<0?'旧档 · 未存日期':'第'+xunNoOf(turn)+'旬　'+(day.date||(turn===now?fmtTime():serialTimeText(paceSerialAtTurn(state,turn))));
      const focus=turn===selected;
      const links=[...day.with].map(who=>'<button type="button" class="minibtn journal-jump" data-id="'+escAttr(who)+
        '" data-turn="'+turn+'" onclick="UI.journalGo(this.dataset.id,this.dataset.turn)">'+esc(this.journalName(who))+(day.ties?.has(who)?' · '+esc(day.ties.get(who)):'')+' ›</button>');
      const join=links.length?'<div class="journal-links">'+links.join('')+'</div>':'';
      return '<div class="tl-item journal-day'+(focus?' is-linked':'')+'" data-journal-turn="'+turn+'" tabindex="-1">'+
        '<div class="tl-time">'+esc((focus?this.journalName(id)+' · ':'')+date)+'</div>'+day.lines.join('')+join+day.details.join('')+'</div>';
    });
    const empty=me?'还没有牵连到你的事。':n?.servant?'尚无动静。':npcStoryExit(state,id)?'旧档未留下经过。':
      state.npcLife?.journalPending?'上旬还在续写，先去忙别的也无妨。':'还没有她的近况。歇下一旬后再来翻看。';
    return items.length?'<div class="tl npc-timeline journal-days">'+items.join('')+'</div>':'<div class="sheet-note">'+empty+'</div>';
  },
  sheetPreviewLedger(view={}){
    if(!this.previewLedgerEnabled())return '';
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回设置</button>';
    if(!state)return back+'<div class="sheet-note">进一个存档再看暗流账。</div>';
    const cast=this.journalCast(),last=courtCurrents().at(-1),first=state.npcLife?.journals?.at(-1)?.rows[0];
    const recentLoss=state.npcLife?.downfall?.log?.at(-1);
    const involved=state.npcLife?.counsels?.findLast(r=>!r.failed&&!r.applied&&r.turn>=state.turn-1);
    const latest=state.npcLife?.journals?.at(-1);
    const shared=latest?.turn===state.turn-1&&latest.rows.find(r=>r.tie||r.partner||r.guests?.length);
    const featured=[view?.id,recentLoss?.turn===state.turn&&'@me',last?.inquest&&last.closed==null&&(last.deceased||last.victim),
      involved?.who,shared?.who,first?.who,last?.inquest&&(last.deceased||last.victim),last?.actor,last?.victim,courtCrisisActive()?.actor,
      ...cast.filter(id=>state.npcs[id]?.lifeArc?.ledger?.length),cast[0]].find(w=>cast.includes(w));
    const n=state.npcs[featured],i=cast.indexOf(featured);
    const label=featured==='@me'?'你的处境':npcSexOf(state,featured)==='m'?'他近来':'她近来';
    const nav=(step,word,sign)=>'<button type="button" aria-label="'+word+'" data-id="'+escAttr(cast[(i+step+cast.length)%cast.length])+
      '" onclick="UI.journalGo(this.dataset.id)"'+(cast.length===1?' disabled':'')+'>'+sign+'</button>';
    const options=cast.map(k=>'<option value="'+escAttr(k)+'"'+(k===featured?' selected':'')+'>'+esc(this.journalName(k))+'</option>').join('');
    const identity=n?.servant?[servantJobLabel(n.servant),n.servant.mole&&'曾被'+archivedCourtName(n.servant.mole.who)+'收买'+
      (servantMoleStopReason(featured)?'（已断线）':n.servant.mole.known?'（已察觉）':'')]:
      n?[n.realName!==npcLifeName(featured)&&n.realName,n.faction,n.lifeArc?.office,...npcTraits(n).slice(0,2)]:
        [state.protagonist?.name,courtInExile()&&'冷宫',state.playerIllness?.active?.label];
    return back+'<div class="court-book"><div class="court-caption"><span>第 '+xunNo()+' 旬 · 六宫</span><span>内测 · 幕后信息 · 只读</span></div>'+
      '<div class="journal-picker">'+nav(-1,'上一人','‹')+'<select aria-label="选择人物" id="journalPerson" onchange="UI.journalGo(this.value)">'+options+
      '</select>'+nav(1,'下一人','›')+'</div><div class="journal-identity">'+esc(identity.filter(Boolean).join(' · '))+'</div>'+
      '<div class="journal-heading"><div class="sec-cap">'+label+'</div>'+this.journalUsage()+'</div>'+
      '<div class="journal-content">'+this.journalTimeline(featured,cast,view?.turn)+'</div></div>';
  },
  paneGeneral(){
    const s=loadSettings();
    return `<div class="sec"><div class="sec-cap">音乐与音效</div>
      <div class="setrow"><label class="sk" for="setBgm">背景音乐</label><select id="setBgm" onchange="Game.chooseBgm(this.value)"><option value="0" ${s.bgm===false?'selected':''}>关闭</option>${BGM_TRACKS.map(t=>`<option value="${t.id}" ${s.bgm!==false&&(Number(s.bgmTrack)||1)===t.id?'selected':''}>${t.name}</option>`).join('')}</select></div>
      <div class="setrow"><label class="sk" for="setSfx">界面音效</label><select id="setSfx" onchange="Game.setSfx(this.value==='1')"><option value="1" ${s.sfx!==false?'selected':''}>开启（按钮轻响）</option><option value="0" ${s.sfx===false?'selected':''}>关闭</option></select></div></div>
      <div class="sec"><div class="sec-cap">外观</div>
      <div class="setrow"><label class="sk" for="setTheme">配色</label><select id="setTheme" onchange="Game.setTheme(this.value)"><option value="auto" ${s.theme==='auto'?'selected':''}>跟随系统</option><option value="light" ${s.theme==='light'?'selected':''}>宣纸（浅色）</option><option value="dark" ${s.theme==='dark'?'selected':''}>墨底（深色）</option></select></div>
      </div>
      <div class="sec"><div class="sec-cap">时间流速</div>
      ${state?`<div class="setrow"><label class="sk" for="setPace">当前存档</label><select id="setPace" aria-label="时间流速" onchange="Game.setTimePace(this.value==='fast')" ${phase!=='FOCUS_SELECT'?'disabled':''}><option value="normal" ${!requestedFastPace(state)?'selected':''}>通常 · 每月两旬</option><option value="fast" ${requestedFastPace(state)?'selected':''}>快进 · 每月一旬</option></select></div>
      <div class="sheet-note">${phase!=='FOCUS_SELECT'?'本场结束后可切换。':''}<span id="paceStatus">${esc(paceStatusText(state))}</span>。流速与行动数值倍率下月生效；精力消耗、物价、物品件数与门槛不变。</div>`:'<div class="sheet-note">进入存档后可调整时间流速。</div>'}</div>
      ${state&&this.previewLedgerEnabled()?`<div class="sec"><button class="btn btn-line court-ledger-link" onclick="UI.goSheet('查看暗流账')">查看暗流账</button></div>`:''}
      ${typeof DevNumbers!=='undefined'?DevNumbers.controls():''}`;
  },
  apiRouteLabel(p){
    return String(p.note||'').trim()||[apiHostOf(p.baseUrl),p.model||DEFAULT_SETTINGS.model].join(' · ');
  },
  apiRouteStatus(s){
    if(configuredApi(s,'story').missing||configuredApi(s,'other').missing)return '需重选';
    return selectedApiProfile(s,'story')||selectedApiProfile(s,'other')?'已指定':'默认';
  },
  async changeInkApiRoute(lane,select){
    await Game.assignApiProfile(lane,select.value,select);
    const current=selectedApiProfile(loadSettings(),lane);
    select.value=current==='@ink'?'@ink-hui':current;
  },
  apiRouteRows(s,profs,hasInk=false){
    const options=lane=>{
      const saved=selectedApiProfile(s,lane);
      const selected=hasInk&&saved==='@ink'?'@ink-hui':saved;
      const items=[['',lane==='story'?(hasInk?'默认（按笔墨开关）':'当前接口'):'跟随剧情对话'],
        ...(hasInk||lane==='other'?[['@current','当前接口']]:[]),
        ...(hasInk?[['@ink-hui','徽墨','hui'],['@ink-songyan','松烟墨','songyan']]:[]),
        ...(lane==='other'&&String(s.otherModel||'').trim()?[['@legacy','原其他模型 · '+s.otherModel]]:[]),
        ...profs.map(p=>[p.id,this.apiRouteLabel(p)])];
      if(selected&&!items.some(([id])=>id===selected))items.push([selected,'原接口已删除，请重选']);
      return items.map(([id,label,ink])=>`<option value="${escAttr(id)}"${id===selected?' selected':''}${ink?' data-ink-type="'+ink+'"'+(Trial.enabled(ink)?'':' disabled'):''}>${esc(label)}</option>`).join('');
    };
    return `
        <div class="api-route"><label for="routeStoryApi">剧情对话</label><select id="routeStoryApi" onchange="${hasInk?"UI.changeInkApiRoute('story',this)":"Game.assignApiProfile('story',this.value,this)"}">${options('story')}</select><button class="minibtn" id="btnTestApi" onclick="Game.testApi('story')">测试</button></div>
        <div class="api-route"><label for="routeOtherApi">其他用途</label><select id="routeOtherApi" onchange="${hasInk?"UI.changeInkApiRoute('other',this)":"Game.assignApiProfile('other',this.value,this)"}">${options('other')}</select><button class="minibtn" id="btnTestOtherApi" onclick="Game.testApi('other')">测试</button></div>
    `.trimStart();
  },
  inkApiRoutingPane(){
    return `<div class="sec" style="margin-top:14px">
      <div class="sec-cap">模型分工</div>
      ${this.apiRouteRows(loadSettings(),readApiProfiles(),true)}
      <div class="sheet-note">自配接口可在「API设置」添加并存为常用。</div>
    </div>`;
  },
  paneApi(){
    const s=loadSettings();
    const profs=readApiProfiles();
    const profHtml=profs.length?profs.map((p,i)=>{
      const note=esc(String(p.note||'').trim()).replace(/"/g,'&quot;');
      const url=esc(p.baseUrl),active=apiProfileActive(p,s);
      return `<div class="slot api-profile">
        <div class="api-profile-head">
          <input id="apiProfNote${i}" aria-label="接口备注" maxlength="20" placeholder="添加备注" value="${note}" onchange="Game.setApiProfileNote(${i},this.value)" onkeydown="if(event.key==='Enter'&&!event.isComposing)this.blur()">
          <span class="api-profile-url" title="${url.replace(/"/g,'&quot;')}">${url}</span>
        </div>
        <div class="sl-ops"><button onclick="Game.applyApiProfile(${i})" ${active?'disabled':''}>${active?'使用中':'使用'}</button><button class="danger" onclick="Game.deleteApiProfile(${i})">删除</button></div>
      </div>`;}).join(''):'';
    return `<div class="api-config">
      <div class="api-fields" oninput="Game.clearApiTest()">
        <label for="setKey">API Key</label>
        <input id="setKey" type="password" autocomplete="off" placeholder="sk-…" value="${escAttr(s.apiKey)}">
        <div class="api-address"><label for="setBase">接口地址</label>
          <select id="setApiPreset" aria-label="地址预设" onchange="if(this.value) $('#setBase').value=this.value;this.selectedIndex=0;Game.clearApiTest()">
            <option value="">地址预设</option>
            <option value="https://api.deepseek.com/v1">DeepSeek</option>
            <option value="https://api.siliconflow.cn/v1">硅基流动</option>
            <option value="https://open.bigmodel.cn/api/paas/v4">智谱 GLM</option>
          </select>
        </div>
        <input id="setBase" type="url" spellcheck="false" placeholder="https://api.deepseek.com/v1" value="${escAttr(s.baseUrl)}">
        <label for="setModel">模型</label>
        <input id="setModel" autocapitalize="off" spellcheck="false" placeholder="deepseek-chat" value="${escAttr(s.model)}">
        <div class="api-actions">
          <button id="btnTestDraftApi" onclick="Game.testApi('draft')">测试</button>
          <button class="btn btn-line" onclick="Game.saveApiProfile()">存为常用</button>
          <button class="btn btn-primary btn-paper" onclick="Game.saveSettingsFromUI()">保存当前</button>
        </div>
        <div id="apiTestRes" role="status" style="display:none"></div>
      </div>
      ${profs.length?`<details class="api-fold"><summary>常用接口<small>${profs.length}/${API_PROFILES_MAX}</small></summary>${profHtml}</details>`:''}
      ${typeof Trial!=='undefined'&&Trial.scope?'':`<details class="api-fold">
        <summary>接口分工<small id="apiRouteStatus">${this.apiRouteStatus(s)}</small></summary>
${this.apiRouteRows(s,profs)}      </details>`}
      <details class="api-fold"><summary>本地数据</summary>
        <div class="sheet-note">Key 只保存在本机浏览器。版本 ${BUILD}。</div>
        <button class="btn btn-ghost" onclick="Game.clearAll()">清空本地全部数据</button>
      </details>
      </div>
      ${typeof Trial!=='undefined'&&Trial.scope?Trial.priorityPane():''}`;
  }
};
/* 主角档案卡（新开局确认） */
UI.profileCard=function(){
  const p=state.protagonist;const at=p.attributes||{},sk=p.skills||{};
  const {epithet,rank}=protagonistRankParts(state);
  const row=([k,v])=>`<div class="rowline"><span class="rk">${esc(k)}</span><span class="rv num">${esc(v)}</span></div>`;
  const skRow=([k,v])=>`<div class="rowline"><span class="rk">${esc(k)}</span><span class="rv num">${esc(v)} · ${SKILL_LEVEL(Number(v)||0)}</span></div>`;
  return `<div class="sec"><div class="sec-cap">主角档案</div>
    <div class="nd-head">${avatarHtml(p.name,'nd-av')}<div><div class="nd-nm">${esc(p.name||'—')}</div><div class="nd-rk">${esc([courtLabel(rank),(p.family||'').split('：')[0]].filter(Boolean).join(' · '))}</div></div></div>
    <div class="rowline"><span class="rk">姓名</span><span class="rv">${esc(p.name||'—')}</span></div>
    ${epithet?`<div class="rowline"><span class="rk">封号</span><span class="rv">${esc(epithet)}</span></div>`:''}
    <div class="rowline"><span class="rk">位份</span><span class="rv">${esc(courtLabel(rank)||'—')}</span></div>
    <div class="rowline"><span class="rk">家世</span><span class="rv">${esc(p.family||'—')}</span></div>
    <div class="rowline"><span class="rk">出身</span><span class="rv">${esc(p.origin||'—')}</span></div>
    ${p.familyBackstory?`<div class="rowline"><span class="rk">自拟身世</span><span class="rv family-letter-text">${esc(p.familyBackstory)}</span></div>`:''}
    ${(normalizePersona(p.personality).length)?`<div class="rowline"><span class="rk">性情</span><span class="rv">${esc(normalizePersona(p.personality).join('、'))}</span></div>`:''}
    </div>
    <div class="sec"><div class="sec-cap">属性</div>${Object.entries(at).map(([k,v])=>row([k==='体质'&&p.constitutionBase?`体质（根基${p.constitutionBase}）`:k,v])).join('')}</div>
    <div class="sec"><div class="sec-cap">才艺</div>${Object.entries(sk).map(skRow).join('')}</div>
    <div class="setbtns"><button class="btn btn-primary btn-paper" onclick="Game.confirmProfile()">确认入宫</button></div>`;
};

// 按下时立即反馈，松开、移出按钮或取消操作时清除。
const pressedButtons = new Map();
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  const button = event.target.closest?.('button,[role="button"],summary');
  if (!button || button.matches(':disabled,[aria-disabled="true"]')) return;
  pressedButtons.set(event.pointerId, button);
  button.classList.add('is-pressed');
}, {capture:true, passive:true});
function releaseButton(event) {
  const button = pressedButtons.get(event.pointerId);
  if (!button) return;
  pressedButtons.delete(event.pointerId);
  button.classList.remove('is-pressed');
}
document.addEventListener('pointerup', releaseButton, true);
document.addEventListener('pointercancel', releaseButton, true);
document.addEventListener('pointerout', event => {
  const button = pressedButtons.get(event.pointerId);
  if (button && !button.contains(event.relatedTarget)) releaseButton(event);
}, true);
