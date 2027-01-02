/* 更新公告随发布版本维护，同一设备的全局存储记录已展示版本。 */
const UPDATE_NOTICE=Object.freeze({
  version:'547',
  items:['1. 试玩标题页的黑框和点继续进不去修好了：是试玩框里有个地址拼不出来把页面拖住，存档没事，点继续就能进住处。','2. 小红书里导入存档不再卡住：粘贴后只显示字数，点确认导入就行；导出也能一键复制带走。','3. 待办页清爽了：只留现在真能办的事，点「去办」直接开始，不再有「接下此事」；还没到期、等自动交割的事先不占位置，到期需要你操作时会自己回来。','4. 试玩里开新档点不动、刷新又回住处的问题修好了：确认弹窗改成游戏自己的，打开和刷新都停在标题页，点继续才进旧档。'],
  xhs:[]
});
const UpdateNotice=(()=>{
  const key='hqy_update_notices_seen_v1';
  let displayed=false,dialog=null,previous=null;
  function readSeen(){try{const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data.filter(x=>typeof x==='string'):[]}catch(_){return []}}
  function markSeen(seen){try{localStorage.setItem(key,JSON.stringify([...new Set([...seen,UPDATE_NOTICE.version])]))}catch(_){} }
  function close(){if(!dialog||!dialog.classList.contains('on'))return;dialog.classList.remove('on');dialog.setAttribute('aria-hidden','true');if(previous&&previous!==document.body&&previous.isConnected)previous.focus();}
  function show(){
    const seen=readSeen();if(displayed||seen.includes(UPDATE_NOTICE.version))return false;
    const items=UPDATE_NOTICE.items.concat(typeof XhsRuntime!=='undefined'?UPDATE_NOTICE.xhs:[]);if(!items.length)return false;
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
    dialog=el('div','restmodal');dialog.id='updateNotice';dialog.setAttribute('aria-hidden','true');
    const card=el('section','rm-card');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-labelledby','updateNoticeTitle');
    const title=el('h2','rm-title','本次更新');title.id='updateNoticeTitle';title.tabIndex=-1;
    const body=el('div','rm-body');body.style.maxHeight='45dvh';body.style.overflow='auto';
    for(const text of items)body.appendChild(el('p','',text));
    const ops=el('div','rm-ops');const ok=el('button','btn btn-primary','知道了');ok.type='button';ok.addEventListener('click',close);ops.appendChild(ok);
    card.append(title,body,ops);dialog.appendChild(card);document.body.appendChild(dialog);
    dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='Tab'){e.preventDefault();ok.focus()}});
    previous=document.activeElement;displayed=true;markSeen(seen);dialog.getBoundingClientRect();dialog.classList.add('on');dialog.setAttribute('aria-hidden','false');title.focus();return true;
  }
  return {show,close};
})();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>UpdateNotice.show(),{once:true});
else UpdateNotice.show();
