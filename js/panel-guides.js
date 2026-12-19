// 键取自已打开的页面，不取入口、人物名、存档或物品数量。
const PanelGuides=(()=>{
  const pages={
    状态:'在这里查自己的底子，点分类换页。',位份:'对照晋位条件，先看还缺哪一项，再决定本旬行动。',位份表:'从当前品级往上看，可比较各级位份与待遇。',
    差事安排:'先点差事再选宫人，核对分工后确认。',待办详情:'先看期限与所需物品，备齐后回来交付。',情报详情:'先看消息来源与牵涉的人，再决定是否追查。',伪造把柄:'选定对象后核对才智要求与风险，再决定是否动手。',把柄详情:'先查把柄指向谁，再看可用手段和代价。',提交待办物品:'按要求选中行囊里的物品，核对数量再交付。',暗流重案:'先读案情和已有线索，再选应对办法。',剧情详情:'先看事情进展和期限，按线索去找相关人物。',命途:'查看主线目标，先对照当前阶段未达成的条件。',
    行囊:'点分类找东西。',才艺修习:'选一门想练的才艺，先看精力够不够。',才艺详情:'查看这门才艺的进度和已有作品，再选练法。',修习练法:'比较练法的消耗，选适合本旬精力的一项。',节宴献艺:'先看宴席要求，再选拿手的才艺登场。',求艺:'先看谁精于此道，再找交情足够的人请教。',
    物品:'选要送出的物件。',献艺:'挑一门擅长的才艺，再选作品给对方看。',对弈:'先看对手和消耗，再决定是否落子。',问诊:'选想请教的病症，再听太医怎么说。',藏书阁:'展开书架选书，先看研读条件与抄录花费。',墨妙斋:'在这里创作字画。',传膳:'先看各道膳食的效果和花费，再选一道。',手作:'先备好行囊中的材料。',手作结果:'先看成品的品质与用途，收好后去行囊找。',小厨房:'在这里把食材做成菜。',小厨房结果:'先看菜品效果，收好后可去行囊吃用或赠人。',
    物品详情:'先看用途和余量，再从可用操作里选一项。',陈设住处:'先选摆放位置，再确认要陈设的物件。',择人:'先看人选与关系，点名字选定对象。',迷香:'先选施用对象，确认风险后再用香。',密用:'先核对秘方效果，再选要用在谁身上。',赠结:'先看交情，选想把绳结送给的人。',商城:'用积分兑换物品，点商品先看用途。',商品详情:'核对所需积分和效果，再决定是否兑换。',采买:'用银两添置物品，按分类找货，点货品看详情。',采买详情:'先核对价格与存量，再决定买多少。',出宫:'先核对出宫条件，通过宫门再选去处。',东市:'选摊位看货，核对余量和银两再买。',西市:'先挑摊位，再按价钱和本月余量选货。',黑市:'先看稀罕货的用途和要价，再决定是否入手。',种植:'先备种子，点空地播种，之后记得照料和采收。',
    大事记:'按时间回顾往事，从最近一旬查起。',六宫:'选想拜访的妃嫔，先看对方能否会客。',太医院:'按需要选求医或查案，先看每项花费。',翻阅妃嫔脉案:'先选想了解的妃嫔，核对查阅费用。',份例簿:'逐人核对份例，留意与位份不符之处。',内务府案卷:'先看案由，再挑一卷核查。',司衣坊:'先选衣料和风格，再确认裁制。',核查宫务:'先对照案卷与线索，再选核查办法。',拜访太医:'点一位太医，向他问诊或打听。',个人脉案:'从最近一次诊断查起，留意身体变化。',药房错旬簿:'比对领药日期，先选一条查证途径。',马球场:'想练骑射，先看精力再下场。',子女:'选孩子查看成长近况与教养安排。',子女详情:'先看孩子的年龄与所长，再安排陪伴或求学。',择师:'比较各位老师的专长，再为孩子选一位。',
    宫谱:'按关系找人。',亲眷详情:'先看亲眷近况，再决定如何往来。',家中来信:'先读家人所求，再考虑如何答复。',回府家事:'先看家中近况，选想过问的事。',NPC详情:'先查交情与近况，展开条目看此人的经历。',宫人详情:'先看擅长和现职，再决定派什么差事。',完整记录:'从最近一条查起，回顾此人经历。',宫务:'在这里安排宫中日常。',布局:'在这里经营消息和人手。',设置:'点分类调整游戏。',编辑数值:'内测调试会改变进度，先留一份手动档。',查看暗流账:'按条目查暗中发生的事，注意剧透。'
  };
  const items={work:'点作品看品质和用途。',gift:'点饰物查看赠送或搭配用途。',story:'点信物查看来历和相关剧情。',prop:'点道具，先读效果再使用。',food:'点食品查看吃用效果。',embroidery:'查看绣材，备好后去手作选绣作。',fabric:'查看衣料颜色，去司衣坊选料裁衣。',incense:'查看香料，备好后去手作合香。',medicine:'查看药材，备好后去手作制药。',flower:'点花料看用途和余量。',ingredient:'查看食材，备好后去小厨房下厨。'};
  const tabs={
    状态:{属性:'先看剩余精力，量力安排行动。',才艺:'点一门才艺查看进度和练法。',孕事:'先看承宠记录和身体动静。'},
    宫谱:{后宫:'点人名查交情与近况。',宫人:'点住处下的宫人看差事与所长。',家族:'点亲眷查近况，留意家书。',派系:'先看各派成员和彼此关系。'},
    宫务:{行事:'先看要紧事和期限，点条目看详情。',承宠:'先选今夜的打算，留意条件。',邀请:'选想邀来的人，再核对消耗。',宫权:'先看能管哪些事，再选要办的一项。',装潢:'挑一处喜欢的布置，看花费再换。',宴席:'先看节宴要求，再安排赴宴或献艺。'},
    布局:{眼线:'先选可用人手，安排打探。',情报:'点一条消息查来源和线索。',把柄:'点已有把柄查看能对谁使用。'},
    设置:{存档:'选空档位保存，读档前先保存当前进度。',通用:'用下拉菜单调声音、配色等选项。',API设置:'先选接口，再填地址、密钥和模型。',返回主界面:'先确认进度已保存，再返回封面。'},
    行囊:items,物品:items,手作:{绣:'挑绣材，选用料与精力后动针。',香:'挑香料，看配方再合香。',药:'先选药材，再按方制丸。',杂:'选杂材与投入的精力，再开工。'},
    小厨房:{self:'选食材与精力，亲手做一道菜。',maid:'选代做的宫女，再配食材。'},
    墨妙斋:{字:'先选书体与纸张，再动笔。',画:'先选画法与纸张，再作画。',新作:'看作品品质，收好后到行囊查看。'},
    fitting:{top:'点上装试穿，满意后确认。',skirt:'点下装与上衣搭配，满意后确认。',full:'点整套衣裳预览，再确认换装。',hair:'点发型试梳，满意后确认。',makeup:'点妆容试妆，满意后确认。'},
    fanScrollDialog:{绘卷:'先翻看画卷，点主线进度查章节。',查看主线进度:'选已开放的章节进入剧情。',剧情对话:'读完本段，再按提示推进对话。'},
    butterflyDialog:{初遇:'读完来意，再决定是否与她相识。',问答:'先翻手册，仍有疑问再填写问题。',手册:'展开相应主题，查找玩法说明。',附档:'只勾选愿意附上的资料，发送前检查内容。',预览:'先核对接收接口与资料，再决定是否发送。'}
  };
  tabs.提交待办物品=items;
  const overview={overview:'先看关系和近况。',tastes:'从已知喜好挑合适的赠礼。'};
  tabs.NPC详情={...overview,activity:'按时间查动向，点完整记录追溯往事。',mind:'先看可知的心意，再决定是否探听。'};
  tabs.宫人详情={...overview,job:'先看现职，再按所长分派差事。',loyalty:'先看忠心和异状，再定赏罚或查底。',movement:'对照近期动向，留意可疑之处。',lore:'从出身查起，了解她为何入宫。',old:'回看以往恩怨，判断能否托付。'};
  tabs.设置.常用接口='先给接口写备注，方便以后切换。';
  tabs.手作.配方='对照配方备齐材料，再回上方选料。';
  tabs.藏书阁={经史子集:'先选感兴趣的典籍，再读书目说明。',藏书夹页:'先看才艺门槛，达标后查阅秘方。'};
  tabs.chatview={chatInter:'点可用的互动方式，再选要做的事。',chatMiaoMenu:'选一种说话态度，生成后先看草稿再发。'};
  tabs.命途={章节一览:'对照章节条件，找下一步目标。',开局之赐与长赐:'先看哪些增益只在入宫时生效。',改道:'比较新旧命途，改道机会有限，确认后再选。',结案实绩:'查已办结的案子，对照目标找缺口。',清册详情:'先查各方人数，再核对自己一系。'};
  tabs.子女详情={'听孩子说':'读完孩子的心愿，再决定是否答应。',安排常来照看:'先看可选人手，再选一人探望孩子。',成长记录与属性:'对照各项成长，再安排功课。'};
  tabs.子女=tabs.子女详情;
  tabs.宫务.已结份例案='按案名查先前核查的结果。';
  tabs.布局.已归档='翻查旧情报，核对消息的来龙去脉。';
  tabs.把柄详情={派宫人查证:'选可信的宫人查证，下旬等回报。'};
  tabs.大事记={旧档沿革:'从旧记录里追溯过往事件。'};
  tabs.差事安排={分配:'先点宫人查看详情，再核对差事名额。'};
  tabs.才艺详情={作品:'点一件功课，查看所学与成色。'};
  tabs.修习练法={作品:'对照已有作品，再选练习的内容。'};
  tabs.编辑数值={all:'先搜索要改的数值。',basic:'查主角当前属性，改前核对单位。',people:'按人物名查关系，先核对对象。',skills:'找到才艺名称，核对等级再改。',other:'用关键词筛选，先核对字段含义。'};
  const places={
    yangxin:'想见皇帝，先看是否方便求见。',liugong:'点拜访，再挑想见的人。',library:'先选进阁翻书，再挑书架。',studio:'先选创作，再挑字画和纸张。',hospital:'先按需要选求医或查看脉案。',palaceOffice:'先选要查的账簿或要办的差事。',garden:'点一项游园行动，看看会遇见谁。',qushui:'想接诗，先看精力再入席。',polo:'想练骑射，先选下场。',eastMarket:'先看摊位，再选要买的货。',westMarket:'先逛摊位，再核对货价。',market:'先选市集，再挑摊位。',teahouse:'选一项茶楼行动，听听宫外消息。',temple:'按心愿挑一项行动，先看花费。',family:'点家事，看看亲眷近况。',blackMarket:'先看货色与价格，谨慎出手。',courtyard:'点去处下厨、种植或探望孩子。',nursery:'选孩子探望，查看成长情况。',kitchen:'选下厨方式，再挑食材。'
  };
  Object.assign(pages,{
    mapview:'点地名进景，再选行动。想练字画可去墨妙斋。',cityview:'点地名逛京城，办完事点回宫。',chatview:'在下方写话或动作，聊完点结束对话结算。',
    fitting:'点分类试换。',fanScrollDialog:'翻阅命途故事。',butterflyDialog:'迷糊蝶能解答玩法疑问。',familyCompose:'先写想托付的事，核对收信人再递出。',shiftModal:'选预设或自己写帝王性情，检查后再用符。',restModal:'休息会推进一旬，先确认待办和剩余精力。',poetryMeet:'看本轮令字，填含此字的诗句再点接令。'
  });
  const except={
    rulesDialog:'规则原文',familyNotice:'来信通知',heqinFinale:'结局',fanScrollLocked:'未解锁条件',butterflyEndConfirm:'结局确认',butterflyEnding:'结局',
    dawnModal:'晨报',pregModal:'孕事通知',palaceNewsModal:'宫闻',questModal:'任务通知',dreamModal:'开局剧情与命途说明',actModal:'行动结果与探望叙事',promoteModal:'册命通知',dutyIntro:'差事系统说明',visitGateModal:'拜访说明',incidentModal:'剧情事件',collapseModal:'强制休息',busyModal:'等待',errModal:'报错',embroideryWarning:'收针确认',
    embroideryModal:'已有绣线操作提示 embroideryHint',incenseModal:'已有合香步骤 incenseStatus',artsPractice:'按才艺自带操作指示 artsStatus',goPuzzle:'棋题自带目标 goStatus',pillModal:'自带制药步骤 pillStatus',cookCatch:'限时操作自带提示 catchStatus'
  };
  const aliases={人物:'宫谱',局面:'大事记',吩咐:'宫谱'};
  const inlineExceptions={
    '题名、后宫设定、故事、入梦':'新档必经流程保留原说明，不插入引导',
    '规则折叠、人物名单分组、已办家事、暗流账条目':'原文说明或同类记录展示，不产生独立操作',
    '采买锚点、材料与风格选择、换页':'同页定位或填写选项，不切换玩法'
  };
  const registry={pages,tabs,places,except,aliases,inlineExceptions};
  if(typeof document==='undefined')return registry;
  const find=s=>document.querySelector(s);
  const seen=new Set();
  function unread(key){
    try{return !seen.has(key)&&!localStorage.getItem('hqy.guide.'+key)}
    catch{return !seen.has(key)}
  }
  function mark(key){
    seen.add(key);
    try{localStorage.setItem('hqy.guide.'+key,'1')}catch{}
  }
  // 同一时间只解析最前层。子页采用实际选中项，不遍历预渲染的隐藏内容。
  let fold;
  function child(root,key){
    const one=s=>root.querySelector(s);
    if(key==='fanScrollDialog')return one('#fanScrollTitle').textContent;
    if(key==='butterflyDialog')return !one('#butterflyMeet').hidden?'初遇':!one('#butterflyReview').hidden?'预览':!one('#butterflySaveOptions').hidden?'附档':one('#butterflyManual').open?'手册':'问答';
    if(key==='chatview')return one('.miao-panel:not([hidden])')?.id;
    if(fold?.open&&root.contains(fold)&&fold.getClientRects().length){
      if(fold.dataset.foldKey)return fold.dataset.foldKey.split('|').pop();
      if(fold.matches('.craft-formulas'))return '配方';
      if(key==='设置'&&fold.querySelector('#apiProfNote0'))return '常用接口';
      if(fold.matches('.duty-section'))return '分配';
      if(fold.matches('.piecegroup'))return '作品';
      const label=fold.querySelector('summary')?.textContent.split(' · ')[0].trim();
      if(Object.hasOwn(tabs[key]||{},label))return label;
      if(key==='藏书阁')return fold.querySelector('.lg-name')?.textContent;
    }
    if(key==='NPC详情'||key==='宫人详情')return one('.npc-section[open]')?.dataset.foldKey.split('|').pop();
    if(key==='墨妙斋'&&one('.craftresult'))return '新作';
    const button=one('.dev-number-categories [aria-pressed=true],.sheet-snav button.on,.workbench-tabs button.on,.studio-tab[aria-pressed=true],.fit-rack nav [aria-pressed=true]');
    if(!button)return;
    return button.dataset.pane||button.getAttribute('onclick')?.match(/\('([^']+)'/)?.[1]||button.firstChild.textContent.trim();
  }
  function current(){
    const root=[...document.querySelectorAll('dialog[open]')].pop()||find('.restmodal.on[id]')||find('#sheet.on')||find('#chatview.on')||find('#placeview.on')||find('.mapview.on');
    if(!root||document.hidden||root.closest('[inert],[hidden]')||!root.getClientRects().length)return;
    if(root.id==='placeview')return [root,'place/'+Game._place,places[Game._place]];
    const name=root.id==='sheet'?find('#sheetTitle').textContent:root.id;
    const key=aliases[name]||name;
    if(!pages[key])return;
    const sub=child(root,key);
    const tip=tabs[key]?.[sub]||(key==='藏书阁'&&sub?'选一本'+sub+'书，先查研读条件再决定是否抄录。':'');
    return [root,key,pages[key],tip&&key+'/'+sub,tip];
  }
  let note,active;
  function update(){
    const [root,key,text,id,tip]=current()||[];
    const token=id||key;
    if(token===active&&note?.isConnected)return;
    note?.remove();active=token;
    if(!text)return;
    const keys=[key,id].filter(k=>k&&unread(k));
    if(!keys.length)return;
    note=document.createElement('button');
    note.type='button';note.className='panel-guide';
    note.textContent=(keys.includes(key)?text:'')+(keys.includes(id)?tip:'');
    note.setAttribute('aria-label',note.textContent+' 点此收起');
    note.onclick=()=>{keys.forEach(mark);note.remove()};
    const head=root.querySelector('.sheet-head,.chat-head,.rm-title,.poetry-mast,.fit-rack nav');
    if(head)head.after(note);else root.prepend(note);
    // 同一帧里若又切了页，避免把没有绘制出来的页签记作已读。
    const shown=note;
    requestAnimationFrame(()=>{
      if(shown.isConnected&&shown.getClientRects().length&&!document.hidden){
        keys.forEach(mark);
      }
    });
  }
  let frame;
  function schedule(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;update()});
  }
  document.addEventListener('toggle',e=>{
    if(e.target.matches('#sheetBody details')){
      if(e.target.open)fold=e.target;
      schedule();
    }
  },true);
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-pressed','inert','open']});
  document.addEventListener('visibilitychange',schedule);
  schedule();
  return registry;
})();
