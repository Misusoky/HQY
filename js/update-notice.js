/* 更新公告随发布版本维护，同一设备的全局存储记录已展示版本。 */
const UPDATE_NOTICE=Object.freeze({
  version:'539',
  items:['1. 修好对话被审核拦下后整档卡死，旧存档打开就能恢复。','2. 修好份例多领卡死、反复扣宠爱。','3. 每日免费额度用完，可在设置看备用办法，导出到网页版填自己接口接着玩。','4. 画质提升；服装精简为三种风格，行囊更简洁，御赐发簪可试梳。'],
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
