/* 更新公告随发布版本维护，同一设备的全局存储记录已展示版本。 */
const UPDATE_NOTICE=Object.freeze({
  version:'570',
  items:['1. 小红书里导入存档不再卡住：粘贴后只显示字数，点确认导入就行；导出也能一键复制带走。','2. 待办页清爽了：只留现在真能办的事，点「去办」直接开始，不再有「接下此事」；还没到期、等自动交割的事先不占位置，到期需要你操作时会自己回来。','3. 铺排时换诗句，窗口大小不再跳来跳去。','4. 御花园偶遇更热闹了：王爷和侍卫也进了偶遇池，闲逛时能自然遇见，不再单独放按钮；谁都遇不到的时候也少了。','5. 绘卷里每个结局都写了达成条件：已达成的能看清是怎么达成的，没达成的也能看清还差什么。','6. 安插眼线不再纯靠运气：同一人失败一次，下次成算加两成；连败三次后，下次必成。','7. 去御花园闲逛不再莫名扣体质：气血高于根基时照原样每旬慢慢回落，不会在普通剧情里一次扣完。','8. 皇后还在位时，贵妃、皇贵妃的晋位路也通了：位份页能看宠爱、忌惮等实绩和晋位窗口，可继续积攒；查实皇后的二级或三级真把柄后，可在把柄里入御书房请废皇后，帝下旨后中宫空出，再按实绩册后。','9. 界面清爽了：要紧事多条合并一窗、点「去办」直达；宫务待办只在快到期时标旬数；行囊空分类收起；宫谱数字前标明好感。','10. 本旬新鲜事清爽了：每栏标题前的红色竖条换成古风小纹样，重复的经手、行事提示删掉了。','11. 行事里不再显示可达成的结局，结局只在绘卷里看，红点也只留在绘卷。','12. 日常说明不再刻意强调成年，角色默认成年，年龄只在和情节有关时才提。','13. 曲水亭不再单独放向亲王见礼的按钮，去闲逛就可能自然遇见王爷，和御花园一样。','14. 应对暗流时点查证，会弹个小窗说清查的过程和结果，关掉还留在原处，不再跳回顶部。','15. 各种弹窗里碍眼的焦点框删掉了。','16. 问迷糊蝶攻略时，「结合当前存档回答」只剩一个勾选，勾上就附带存档信息，不用再逐项选栏目。','17. 六宫拜访名册右侧能直接看到当前好感度，不用再去宫谱翻；还没有记录的显示「好感 —」。','18. 对话更稳了：回包偶尔多一个符号或格式小毛病时能自动纠正走下去，不再莫名弹出生成失败。','19. 住处换新图了：素居、青绫、紫绡、玄炉、朱帷、碧纱六间都重画了一遍，更清晰干净，装潢里切换就能看。','20. 问迷糊蝶攻略不用再预览确认了：写好问题点「问一问」直接发，附不附存档还是你勾选说了算，积分规则不变。','21. 宫谱宗室与宿卫列表删掉了一句多余说明，人物和关系照常看。','22. 位份页清爽了：删掉了冗余说明和单独的请废皇后入口；查实皇后把柄后，在布局的把柄里入御书房呈证，照样能请帝裁断废后。','23. 宫务·装潢里六张预览小图对齐了，素居不再比旁边低一截。','24. 本旬新鲜事里能直接回话了。想晚点拿主意，就去宫务的行事里找，花多少精力和银两都写在选项上。','25. 宫务里能挑一件三旬内想办的事，和人走近些、查清把柄或攒功绩。办成有积分，不想争也没关系。','26. 妃嫔会主动来谈条件了。你可以先验一验、压价或回绝。答应的事在宫务里办，想反悔也能写下缘故。','27. 开局捏主角换了顺序：先定身世人设，再按身世拟初封位份、体己银、属性和才艺，拟好的都能自己改；皇帝人设和后宫位份表挪到下一页。皇帝新添八份预设，主控新添六份身世，盐商钱多位低、戏班自带歌舞，身世和开局对得上了。','28. 修了一些其他的 UI 和小 bug。'],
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
