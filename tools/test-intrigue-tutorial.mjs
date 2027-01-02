import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=file=>readFileSync(file,'utf8');
const ui=read('js/ui.js'),html=read('index.html'),game=read('js/game.js'),rules=read('js/rules.js');
const src=read('js/panel-guides.js'),outside=read('js/outside-talk.js');
const {pages,tabs,places,except,aliases}=vm.runInNewContext(src+';PanelGuides');
const ids=(s,r)=>[...s.matchAll(r)].map(m=>m[1]);
function check(table,keys){
  assert.ok(keys.length,'没有找到入口，检查扫描规则');
  for(const key of keys){
    const entry=table[key];
    assert.ok(Object.hasOwn(table,key)&&entry,'缺少引导或例外 '+key);
    if(typeof entry==='function'||typeof entry==='string'||entry.skip?.trim())continue;
    const steps=[].concat(entry);
    assert.ok(steps.length&&steps.every(s=>s.target&&s.title?.trim()&&s.text?.trim()),'步骤缺少目标、标题或正文 '+key);
  }
}
test('定途后直接进入第一旬，接续旧档并保留开局故事',()=>{
  assert.doesNotMatch(html+game,/showTutorial\(|guideSkip|guideSpot|_tutorialCapture/);
  assert.match(game,/opening.phase==='interface'\)this._afterOpening/);
  const after=game.slice(game.indexOf('  _afterOpening(){'),game.indexOf('  startWorldGen(){'));
  for(const key of ['unlockNpc','delete state.tutorialOpening','npcLifePrepare','saveXunStart','_runNpcLife'])assert.ok(after.includes(key));
  assert.match(game,/phase:'story'/);
});
test('检查实际路由、直达入口、场景、原生窗口和弹窗',()=>{
  const routes=ui.slice(ui.indexOf('  renderSheet('),ui.indexOf('  slideSheetTab('));
  const names=ids(routes,/name\s*===\s*['"]([^'"]+)/g);
  assert.ok(names.length>=65);
  check(pages,names.map(k=>aliases[k]||k).concat(ids(rules,/const HOSPITAL_CASE=\{title:'([^']+)'/g)));
  check(pages,['宫外故交','宫外来信','家中来信','当面所托','递信回报','亲眷详情','familyCompose','回府家事']);
  check(tabs.chatview,['寝殿夜话','夜话互动','夜话应邀']);
  assert.match(tabs.chatview.夜话应邀.text,/亲自确认.*婉拒.*确认共寝/);
  check(tabs.chatview,['宫外交谈','子女聊天','私下往来','说明原委','散席相识']);
  check(tabs.familyCompose,['私信','私约']);
  check(tabs.待办详情,['私约']);
  check(tabs.宫务,['私约','私事问话']);
  check(tabs.宫谱,['宗室宿卫']);
  check(tabs.NPC详情,['宗室宿卫']);
  check(tabs.布局,['私下往来']);
  check(tabs['place/garden'],['偶遇']);
  for(const k of ['qushui','polo','temple','teahouse','eastMarket','westMarket'])check(tabs['place/'+k],['相识']);
  check(tabs.出宫,['相识']);
  check(pages,ids(html+ui+game+outside+read('js/romance-talk.js'),/\b(?:goSheet|openSheet|renderSheet)\(['"]([^'"]+)/g).map(k=>aliases[k]||k));
  check(places,ids(rules.split('const PLACES={')[1].split('\n};')[0],/^  (\w+):\{name:/gm));
  const windows=html.match(/<(?:dialog|div)\b[^>]*>/g).filter(t=>/^<dialog|class="(?:restmodal|mapview|chatview|placeview|sheet )/.test(t));
  check({...pages,...except,placeview:'场景按地点登记',sheet:'按实际路由登记'},windows.map(t=>t.match(/id="([^"]+)"/)?.[1]).filter(Boolean));
});
test('宫城图与京城图每个真实地点均有唯一引导，遗漏或新增未登记入口即失败',()=>{
  for(const id of ['mapview','cityview']){
    // 京城图开头含独立背景元素，使用下一场景之前的区间提取按钮。
    const body=html.split('id="'+id+'"')[1].split(id==='mapview'?'id="cityview"':'id="placeview"')[0];
    const labels=ids(body,/<button[^>]*onclick="Game\.(?:mapGo|cityGo)\([^)]*\)"[^>]*><i><\/i><span>([^<]+)<\/span><\/button>/g);
    assert.equal(labels.length,id==='mapview'?10:7);
    const steps=pages[id];assert.equal(steps.length,labels.length);
    assert.deepEqual(Array.from(steps,s=>s.target.slice(1)).sort(),labels.sort());
  }
});
test('子面板独立覆盖，新增标签未登记时失败',()=>{
  const section=name=>ui.split('  '+name+'(')[1].split('\n  },')[0];
  for(const [key,method] of [['状态','sheetStatus'],['设置','sheetSettings']])check(tabs[key],ids(section(method),/\{k:'([^']+)'/g));
  for(const [key,method] of [['宫务','sheetGongwu'],['布局','sheetIntrigue']])check(tabs[key],ids(section(method),/tab\('([^']+)'/g));
  const apiFolds=ids(section('paneApi'),/<details class="api-fold">\s*<summary>([^<]+)/g);
  assert.ok(apiFolds.length>=3);
  check(tabs.设置,apiFolds);
  const planting=read('js/courtyard-planting.js');
  check(pages,ids(planting,/\b(?:openSheet|renderSheet)\(['"]([^'"]+)/g));
  check(tabs.种植,ids(planting.split('const groups={')[1].split('}')[0],/([^,:]+):/g));
  check(tabs.宫务,['宴席','交游邀约']);
  check(tabs.待办详情,['邀帖','赴约']);
  check(tabs.宫谱,ids(section('sheetRegistry').split('];')[0],/'([^']+)'/g));
  for(const key of ['行囊','提交待办物品','物品'])check(tabs[key],ids(read('js/storage.js').split('const ITEM_TABS=')[1].split(';')[0],/\['([^']+)'/g));
  check(tabs.fitting,ids(html,/Fitting.tab\('([^']+)'/g));
  for(const [key,method] of [['NPC详情','sheetNpcDetail'],['宫人详情','sheetServantDetail']])check(tabs[key],ids(section(method),/section\('([^']+)'/g));
  check(tabs.墨妙斋,ids(ui,/typeRow\('([^']+)'/g));
  check(tabs.小厨房,ids(section('sheetKitchen').split('const tabs=')[1].split('.map')[0],/\['([^']+)'/g));
  check(tabs.手作,ids(section('sheetCraft').split('kindsAvail=')[1].split('.filter')[0],/'([^']+)'/g));
  console.log('页面',Object.keys(pages).length,'场景',Object.keys(places).length,'子页',Object.values(tabs).reduce((n,x)=>n+Object.keys(x).length,0),'例外',Object.keys(except).length);
});
test('说明步骤有明确目标，例外有理由，同名子页按真实页面单独登记',()=>{
  for(const table of [pages,places,...Object.values(tabs)])check(table,Object.keys(table));
  check(tabs.剧情详情,['已结案','份例案']);
  for(const [page,method] of [['核查宫务','sheetOfficeAudit'],['位份','rankPaneHtml']]){
    check(tabs[page],ids(ui.split('  '+method+'(')[1].split('\n  },')[0],/data-guide-page="([^"$]+)"/g));
  }
  check(tabs.fanScrollDialog,['绘卷','进度','成就']);
  const menus=ids(game,/class="miao-panel(?: [^"]*)?" id="([^"]+)"/g);
  assert.ok(menus.includes('chatStrategyMenu'));
  check(tabs.chatview,['对证',...menus]);
  for(const k of ['完整记录','位份表','个人脉案','大事记'])assert.ok(pages[k].skip);
  assert.ok(pages['screen-main'].some(s=>s.target==='#hsAllowance'));
  assert.deepEqual(Array.from(tabs.核查宫务.复核,s=>s.target),['@照册纠正','@先问经手人']);
  assert.match(tabs.核查宫务.复核[0].text,/10 点精力/);
  assert.match(tabs.核查宫务.复核[1].text,/5 点精力.*下旬.*回话/);
});
test('暗流的新入口、消息与结果各有首次说明，旧页面已读和空态不能提前消耗',()=>{
  const arc={trail:[]},state={turn:3};
  const ctx={courtCurrents:()=>[arc],state,sceneCtx:null,courtDetained:()=>false,disguiseActive:()=>false};
  const {courtTopics}=vm.runInNewContext(src+';PanelGuides',ctx);
  const topics=(key,sub,...visible)=>Array.from(courtTopics({querySelector:s=>visible.includes(s)},key,sub).filter(Boolean));
  const required={设置:['按人翻账','笔墨余额','选墨','续写接口'],restModal:['六宫合写'],查看暗流账:['分量','逐人核对','选人','逐旬','同旬交情','续写中','用量','核对','谋划','旬报来源','留痕','私话','裁断','失手'],palaceNewsModal:['布局回音','言行下文','当众','六宫','自主暗流','旬报因果','声援','作保','私请','试探','退回','可出手','补证','施救','死讯','败局'],
    宫务:['捎话','介入','自由出手','补证','验样','封条'],六宫:['打听','病危'],actModal:['递话','出手'],chatview:['言行','私访','问证','布局','发难'],宫谱:['故人'],NPC详情:['六宫见闻','同一桩事','订正'],
    完整记录:['案情'],布局:['败局'],把柄详情:['联合布局'],位份:['冷宫'],状态:['失势'],核查宫务:['冷宫'],'screen-main':['冷宫'],butterflyEnding:['失势']};
  for(const [page,keys] of Object.entries(required)){
    check(tabs[page],keys);
    for(const key of keys)assert.ok(!tabs[page][key].skip,page+' / '+key+' 不可免提示');
  }
  assert.equal(pages.查看暗流账.target,'.court-caption');
  assert.deepEqual(topics('把柄详情',null),[]);
  assert.deepEqual(topics('把柄详情',null,'[data-bond-partner]'),['联合布局']);
  const bonds=has=>tabs.宫谱.关系网({querySelector:s=>has&&s==='.bond-pair'});
  assert.equal(bonds(false).manualOnly,true);
  assert.deepEqual(Array.from(bonds(true),x=>x.target),['.bond-pair>summary','.bond-note']);
  assert.match(bonds(true)[1].text,/拉拢.*劝和.*离间.*试探.*布局.*拒绝/);
  assert.match(tabs.palaceNewsModal.言行下文.text,/当时听了几分.*后来做了什么.*私下说情.*签字.*近来/);
  assert.match(tabs.查看暗流账.逐人核对.text,/每人分开.*请人作保.*签了才算.*递话.*下旬/);
  assert.match(tabs.查看暗流账.同旬交情.text,/交好.*结怨.*两人/);
  assert.deepEqual(topics('查看暗流账'),[]);
  assert.deepEqual(topics('查看暗流账',null,'.journal-picker'),['选人']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-writing'),['续写中']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-gap'),[]);
  assert.deepEqual(topics('查看暗流账',null,'.journal-usage[open] .journal-gap'),['逐人核对']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-usage>summary','.journal-day .tl-time','.journal-jump','.journal-more:not(.journal-counsel)>summary'),['用量','逐旬','同旬交情','核对']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-more .court-trace','.journal-more .court-judgment'),[]);
  assert.deepEqual(topics('查看暗流账',null,'.court-fall'),['失手']);
  assert.deepEqual(topics('restModal'),[]);
  assert.deepEqual(topics('restModal',null,'.journal-rest'),['六宫合写']);
  assert.deepEqual(topics('设置','通用','.court-ledger-link'),['按人翻账']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-more[open] .court-trace'),['留痕']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-more[open] .court-judgment'),['裁断']);
  assert.deepEqual(topics('设置','通用'),[]);
  assert.deepEqual(topics('设置','笔墨'),[]);
  assert.deepEqual(topics('设置','笔墨','#trialQuotaText','#routeOtherApi'),['笔墨余额','续写接口']);
  assert.deepEqual(topics('设置','笔墨','#trialQuotaText','#devInkUse:enabled'),['笔墨余额','选墨']);
  assert.match(tabs.设置.笔墨余额.text,/刷新笔墨.*用量.*旬报.*计入/);
  assert.deepEqual(topics('设置','笔墨','#devInkUse:enabled'),['选墨']);
  assert.deepEqual(topics('palaceNewsModal'),[]);
  assert.deepEqual(topics('palaceNewsModal',null,'.layout-echo'),['布局回音']);
  assert.deepEqual(topics('palaceNewsModal',null,'.layout-echo','.court-echo'),['布局回音','言行下文']);
  assert.match(tabs.palaceNewsModal.布局回音.text,/旧怨.*暗流账.*宫务查证.*求助/);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-echo'),['言行下文']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-echo','.journal-public'),['言行下文','当众']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-counsel>summary'),['分量']);
  assert.deepEqual(topics('actModal',null,'.court-discussion','.court-receipt'),['递话']);
  assert.deepEqual(topics('宫务','行事','#focusCost[data-counsel]'),['捎话']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-account'),['旬报因果']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-tidings','.court-account','.court-route'),['旬报因果']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-account','.court-support'),['旬报因果']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-account','.court-guarantee'),['旬报因果']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-more[open] .court-news-source'),['旬报来源']);
  assert.deepEqual(topics('宫务','行事'),[]);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-bulletin','.court-tidings','.court-route'),['自主暗流','可出手']);
  assert.deepEqual(topics('查看暗流账',null,'.journal-more[open]','.journal-more[open] .court-step-source'),['谋划']);
  assert.deepEqual(topics('NPC详情',null,'[data-section="activity"][open] .court-thread'),['同一桩事']);
  arc.trail.push({notice:'公报',about:['李贵人']});
  assert.deepEqual(topics('六宫'),[]);
  arc.trail[0].heard=0;
  assert.deepEqual(topics('六宫'),['打听']);
  assert.deepEqual(topics('宫务','行事'),['介入']);
  assert.deepEqual(topics('宫务','行事','#focusText[data-court-action]'),['自由出手']);
  assert.deepEqual(topics('宫务','行事','#focusText[data-court-sealed]'),['封条']);
  assert.deepEqual(topics('宫务','行事','#focusText[data-court-review]'),['补证']);
  assert.deepEqual(topics('宫务','行事','#focusText[data-court-sketch]'),['验样']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-tidings','.court-route','.court-plea'),['自主暗流','私请']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-tidings','.court-route','.court-return'),['自主暗流','退回']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-tidings','.court-route','.court-offer'),['自主暗流','试探']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-tidings','.court-route','.court-review'),['自主暗流','补证']);
  assert.deepEqual(topics('palaceNewsModal',null,'.court-tidings','.court-route','.court-rescue'),['自主暗流','施救']);
  assert.deepEqual(topics('六宫',null,'[data-court-ill]'),['病危','打听']);
  assert.deepEqual(topics('宫务','差事'),[]);
  arc.closed=3;
  assert.deepEqual(topics('宫务','行事'),[]);
  ctx.sceneCtx={courtVisit:true,banquet:true};
  assert.deepEqual(topics('chatview'),[]);
  ctx.sceneCtx.banquet=null;
  ctx.sceneCtx.who='皇帝';
  assert.deepEqual(topics('chatview'),[]);
  ctx.sceneCtx.who='李贵人';
  assert.deepEqual(topics('chatview'),['私访']);
  arc.kind='free';
  assert.deepEqual(topics('chatview'),['问证']);
  state.turn=5;
  assert.deepEqual(topics('chatview'),[]);
  assert.deepEqual(topics('NPC详情',null,'.court-record'),['六宫见闻']);
  assert.deepEqual(topics('NPC详情',null,'.court-record','[data-section="activity"][open] .npc-correction'),['六宫见闻','订正']);
});
test('首次串门与私访引导只用公开称谓和已听回话，故人页不再教求师',()=>{
  const tip={who:'高才人',key:'summons',line:'听跟诊的说，太医二更就叩过门了'};
  const row={title:'过问',notice:'皇帝命高才人誊录口供。',about:['高才人'],tip};
  const story={kind:'gate',witness:'高才人',trail:[row]};
  const env={state:{turn:12},sceneCtx:{courtVisit:true,who:'高才人'},courtCurrents:()=>[story],
    disguiseActive:()=>false,npcLifeName:id=>id,focusEnergyCost:()=>20,routedModelReady:()=>true};
  const {pages,tabs}=vm.runInNewContext(src+';PanelGuides',env);
  const person=(id,name)=>({classList:{contains:()=>true},dataset:{visitCost:'20'},getAttribute:()=>"Game.visitNpc('"+id+"')",querySelector:s=>({textContent:s==='.nr-name'?name:'从五品'})});
  const unrelated=person('郑妃','郑灵'),witness=person('高才人','高繁枝');
  const root={querySelectorAll:()=>[unrelated,witness]};
  assert.equal(pages.六宫(root).filter(Boolean)[0].target,unrelated);
  row.heard=12;
  assert.equal(pages.六宫(root).filter(Boolean)[0].target,witness);
  assert.equal(tabs.六宫.打听(root).target,witness);
  assert.match(tabs.六宫.打听(root).text,/高才人（高繁枝）/);
  assert.match(tabs.chatview.私访().text,/太医何时到/);
  assert.doesNotMatch(tabs.chatview.私访().text,/二更|三更/);
  assert.doesNotMatch(JSON.stringify(pages.chatview()),/点心/);
  tip.heard=12;
  assert.match(tabs.chatview.私访().text,/上回的急召/);
  story.kind='free';story.item='白釉章盒';story.stake='禁中查封权';tip.line='未说出的密信证言';delete tip.heard;
  assert.match(tabs.chatview.问证().text,/白釉章盒/);
  assert.doesNotMatch(tabs.chatview.问证().text,/密信|证言/);
  assert.equal(pages.NPC详情({querySelector:()=>true}).length,0);
  assert.match(pages.NPC详情({querySelector:()=>false}).text,/求师/);
});
test('人物详情沿用已有的说明记录，金框指向当前人物的近来栏',()=>{
  assert.equal(aliases.人物详情,'NPC详情');
  for(const label of ['她近来','他近来']){
    const target='[data-section="activity"]>summary';
    const [first,step]=pages[aliases.人物详情]({querySelector:s=>s===target?{textContent:label}:null});
    assert.equal(first.target,'[data-section="overview"]>summary');
    assert.match(first.text,/求师/);
    assert.equal(step.target,target);
    assert.ok(step.text.includes('「'+label+'」'));
  }
});
test('孕事只按眼下能看到的内容说明，未请脉不提前报喜，有子女才引导教养',()=>{
  const state={pregnancy:null};
  const guide=vm.runInNewContext(src+';PanelGuides.tabs.状态.孕事',{state});
  const page={querySelector:()=>null};
  const [empty]=guide(page);
  assert.ok(empty.manualOnly);
  assert.match(empty.text,/孕月.*胎象/);
  assert.doesNotMatch(empty.text,/气血|才艺/);
  state.pregnancy={confirmed:false};
  const [pending]=guide(page);
  assert.ok(pending.manualOnly);
  assert.match(pending.text,/太医.*请脉/);
  assert.doesNotMatch(pending.text,/有孕|胎象|临盆/);
  state.pregnancy.confirmed=true;
  const child={};
  const [record,action]=guide({querySelector:()=>child});
  assert.ok(record.manualOnly);
  assert.match(record.text,/胎象.*临盆/);
  assert.ok(!action.manualOnly);
  assert.equal(action.target,child);
  assert.match(action.text,/庭院 · 子女/);
});
test('按实际前台页面记已读，别名、刷新和换档不重弹，手动重看只操作讲解',()=>{
  const saved=new Map();
  function browser(){
    let title,tab,visible,backdrop=false,frame=0,change;
    const queue=[];
    class Node{
      constructor(type='div'){
        this.type=type;this.children=[];this.style={setProperty(){}};this.dataset={};
        this.classList={contains:k=>k===this.className};this.offsetWidth=300;this.offsetHeight=140;
      }
      matches(){return false}
      closest(){return null}
      append(...nodes){this.children.push(...nodes);for(const n of nodes)if(typeof n==='object')n.isConnected=true}
      replaceChildren(...nodes){this.children=[];this.append(...nodes)}
      insertBefore(n){this.append(n)}
      getClientRects(){return visible?[{}]:[]}
      getBoundingClientRect(){return {top:300,left:22,bottom:344,right:172,width:150,height:44}}
      getAnimations(){return []}
      remove(){this.isConnected=false}
      scrollIntoView(){}
      focus(){}
      setAttribute(){}
      querySelector(){return null}
      find(cls){
        if(!this.isConnected)return;
        if(this.className===cls)return this;
        for(const n of this.children){const result=n.find?.(cls);if(result)return result}
      }
    }
    const head=new Node(),button=new Node(),body=new Node(),root=new Node(),cover=new Node();
    root.id='sheet';cover.id='busyModal';root.append(head,button);body.isConnected=true;
    root.querySelector=s=>s.includes('.sheet-head')?head:tab&&s.includes('sheet-snav')?{dataset:{pane:tab}}:null;
    root.querySelectorAll=()=>[button];
    const document={body,addEventListener(){},querySelectorAll:()=>[],createElement:t=>new Node(t),
      querySelector:s=>s==='#sheet.on'?root:s==='#sheetTitle'?{textContent:title}:s==='.restmodal.on[id]'&&backdrop?cover:null};
    vm.runInNewContext(src,{document,window:{addEventListener(){}},innerWidth:390,innerHeight:844,
      getComputedStyle:()=>({visibility:'visible'}),localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
      MutationObserver:class{constructor(cb){change=cb}observe(){}},requestAnimationFrame(cb){queue.push(cb);return ++frame}});
    function flush(){
      let n=0;
      while(queue.length){assert.ok(++n<16);queue.shift()()}
      return body.find('guide-head')?.children[0].textContent;
    }
    return {
      open(name,pane,shown=true,covered=false){
        title=name;tab=pane;visible=shown;backdrop=covered;button.textContent=tab;
        change();return flush();
      },
      hasReplay(){return !!head.find('guide-open')},
      press(cls){(head.find(cls)||body.find(cls)).onclick();return flush()}
    };
  }
  const b=browser();
  assert.equal(b.open('宫谱','后宫',false),undefined);
  assert.equal(b.open('宫谱','后宫',true,true),undefined);
  assert.equal(saved.size,0);
  assert.equal(b.open('人物','后宫'),pages.宫谱.title);
  assert.deepEqual([...saved.keys()],['hqy.guide.宫谱','hqy.guide.宫谱/后宫']);
  assert.equal(b.press('guide-advance'),tabs.宫谱.后宫.title);
  assert.equal(b.press('guide-prev'),pages.宫谱.title);
  assert.equal(b.press('guide-close'),undefined);
  assert.equal(b.press('guide-open'),pages.宫谱.title);
  assert.equal(b.open('宫谱','派系'),tabs.宫谱.派系.title);
  assert.equal(b.open('宫谱','后宫'),undefined);
  assert.equal(browser().open('宫谱','派系'),undefined);
  assert.equal(browser().open('宫谱','家族'),tabs.宫谱.家族.title);
  saved.set('hqy.guide.宫务','1');
  assert.equal(browser().open('宫务','行事'),tabs.宫务.行事[0].title);
  assert.equal(browser().open('位份表',''),undefined);
  assert.ok(!saved.has('hqy.guide.位份表'));
  const settings=browser();
  assert.equal(settings.open('设置','通用'),undefined);
  assert.ok(!settings.hasReplay()&&!saved.has('hqy.guide.设置'));
  assert.equal(settings.open('设置','存档'),pages.设置.title);
  assert.equal(settings.open('设置','通用'),undefined);
  assert.ok(!settings.hasReplay());
  assert.equal(settings.open('行囊','work'),pages.行囊.title);
  settings.press('guide-close');
  assert.equal(settings.open('行囊','story'),undefined);
  assert.equal(settings.press('guide-open'),pages.行囊.title);
});
test('旬报说明只用当前这一则公开可办的行动，不替换成别的案子',()=>{
  const explain=tabs.palaceNewsModal.旬报因果;
  const guide=example=>explain({querySelector:sel=>sel==='.court-account'?{dataset:{courtExample:example}}:null});
  const step=guide('给冯嫔递话，先别签原稿的联名呈词');
  assert.equal(step.target,'.court-account');
  assert.doesNotMatch(step.text,/要查|经手/);
  assert.match(step.text,/记下了.*宫务.*行事.*自己安排一件.*给冯嫔递话.*原稿.*安排下去/);
  assert.match(step.text,/不想插手.*歇下/);
  assert.ok(step.text.length<100);
  const active={dataset:{courtExample:'把药方底稿封存，留一份副本'}};
  const actionable=explain({querySelector:sel=>sel==='.court-account[data-court-example]'?active:sel==='.court-account'?{dataset:{}}:null});
  assert.equal(actionable.target,'.court-account[data-court-example]');
  assert.match(actionable.text,/药方底稿封存.*安排下去/);

  assert.doesNotMatch(step.text,/何贵人|名簿/);
  assert.match(guide().text,/近来/);
  assert.doesNotMatch(guide().text,/宫务|行事|递话|原稿/);
});

test('把柄详情的首次说明定位到目的和成算',()=>{
  const guides=readFileSync('js/panel-guides.js','utf8');
  assert.match(guides,/把柄详情:tip\('\[data-leverage-goals\]'/);
  assert.match(guides,/旁证.*施压成算.*立即结案/);
  check(tabs.宫务,['待应对']);
  check(tabs.chatview,['求助']);
  check(tabs.布局,['暗流账']);
  assert.match(ui,/id="caseAsk".*Game\.askCaseHelp/);
  assert.match(ui,/Game\.checkLayoutEvidence/);
  assert.match(ui,/tab\('暗流账'\)/);
});

test('结局指引说明不同心愿可自主选择落幕',()=>{
 const guide=vm.runInNewContext(src+';PanelGuides.tabs.fanScrollDialog.绘卷');
 assert.equal(guide.target,'.scroll-endings');
 assert.match(guide.text,/继续游玩/);
});

test('交割、备齐、拟稿与转递各用独立说明，空态、专场和只读页面不消耗',()=>{
  const ctx={sceneCtx:{who:'甲'},state:{},currentDialogueLesson:()=>true};
  const {courtTopics,tabs}=vm.runInNewContext(src+';PanelGuides',ctx);
  check(tabs.chatview,['交割','求师']);
  check(tabs.待办详情,['在途','拟稿','备齐']);
  const topics=(key,sub,...visible)=>Array.from(courtTopics({querySelector:s=>visible.includes(s)},key,sub).filter(Boolean));
  const shown=['#chatInput:not(:disabled)','#chatInterTrigger'];
  assert.deepEqual(topics('chatview'),[]);
  assert.deepEqual(topics('chatview',null,...shown),['交割']);
  ctx.sceneCtx.lesson={npc:'甲',skill:'琴'};
  assert.deepEqual(topics('chatview',null,...shown),['求师','交割']);
  ctx.currentDialogueLesson=()=>false;
  assert.deepEqual(topics('chatview',null,...shown),['交割']);
  for(const sub of ['子女聊天','对证','chatMiaoMenu','chatInter','chatStrategyMenu'])assert.deepEqual(topics('chatview',sub,...shown),[]);
  assert.deepEqual(topics('chatview','chatInter','#chatStrategyTrigger'),['锦囊']);
  assert.equal(tabs.chatview.锦囊.target,'#chatStrategyTrigger');
  assert.match(tabs.chatview.chatStrategyMenu.text,/草稿.*发送/);
  for(const key of ['heirFamily','supplyHearing','investigation','promotion','banquet']){
    ctx.sceneCtx={[key]:true};
    assert.deepEqual(topics('chatview',null,...shown),[]);
  }
  assert.deepEqual(topics('待办详情'),[]);
  for(const key of ['在途','拟稿','备齐']){
    const t=tabs.待办详情[key];
    assert.deepEqual(topics('待办详情',null,t.target),[key]);
    assert.ok(ui.includes(t.target.slice(1,-1).split('=')[0]));
  }
  assert.match(tabs.待办详情.在途.text,/退到手上/);
  assert.match(tabs.chatview.交割.text,/宫务.*行事/);
});
