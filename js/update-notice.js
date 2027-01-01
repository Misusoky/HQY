/* 更新公告随发布版本维护，同一设备的全局存储记录已展示版本。 */
const UPDATE_NOTICE=Object.freeze({
  version:'538',
  items:['对话开场日期与本旬保持一致；已演过的送客礼节不再重复，收场保留新的进展。','修正宫人传话时发言人可能标错的问题，并精简重复的剧情回执。份例对证按已核案卷听取陈述。','交谈时，人物会按自己听到的前文接话。散场时，按你最后的决定和实际交付核对委托、银两与物品。','份例案按你所选的路子逐项核对陈述。自辩可直接请管事更正错账，无须对方撤告。','与王爷、侍卫交谈后可查看当前关系，点「继续」再离开。','为给高清素材留出空间，司衣坊精简为朴素、婉约、华丽三种风格，十二种颜色不变。已有衣裳和未完成的制衣订单仍会保留。','行囊列表更简洁，备注与来历可在详情查看；各品阶御赐发簪可直接试梳专属发式，无需调用模型。'],
  xhs:['对话太长、无法完整发送时，原话会留在输入框里，可改短后再发。为提升画质，本次减少了部分服装素材，将更多空间留给头像、住处和场景。部分旧衣会使用同色、同部位的款式展示。']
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
