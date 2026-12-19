import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=file=>readFileSync(file,'utf8');
const ui=read('js/ui.js'),html=read('index.html'),game=read('js/game.js'),rules=read('js/rules.js');
const src=read('js/panel-guides.js');
const {pages,tabs,places,except,aliases}=vm.runInNewContext(src+';PanelGuides');
const ids=(s,r)=>[...s.matchAll(r)].map(m=>m[1]);
function check(table,keys){
  assert.ok(keys.length,'没有找到入口，检查扫描规则');
  for(const key of keys)assert.ok(Object.hasOwn(table,key)&&table[key].length>0,'缺少引导或例外 '+key);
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
  check(pages,ids(html+ui+game,/\b(?:goSheet|openSheet|renderSheet)\(['"]([^'"]+)/g).map(k=>aliases[k]||k));
  check(places,ids(rules.split('const PLACES={')[1].split('\n};')[0],/^  (\w+):\{name:/gm));
  const windows=html.match(/<(?:dialog|div)\b[^>]*>/g).filter(t=>/^<dialog|class="(?:restmodal|mapview|chatview|placeview|sheet )/.test(t));
  check({...pages,...except,placeview:'场景按地点登记',sheet:'按实际路由登记'},windows.map(t=>t.match(/id="([^"]+)"/)?.[1]).filter(Boolean));
});
test('子面板独立覆盖，新增标签未登记时失败',()=>{
  const section=name=>ui.split('  '+name+'(')[1].split('\n  },')[0];
  for(const [key,method] of [['状态','sheetStatus'],['设置','sheetSettings']])check(tabs[key],ids(section(method),/\{k:'([^']+)'/g));
  for(const [key,method] of [['宫务','sheetGongwu'],['布局','sheetIntrigue']])check(tabs[key],ids(section(method),/tab\('([^']+)'/g));
  check(tabs.宫务,['宴席']);
  check(tabs.宫谱,ids(section('sheetRegistry').split('];')[0],/'([^']+)'/g));
  for(const key of ['行囊','提交待办物品','物品'])check(tabs[key],ids(read('js/storage.js').split('const ITEM_TABS=')[1].split(';')[0],/\['([^']+)'/g));
  check(tabs.fitting,ids(html,/Fitting.tab\('([^']+)'/g));
  check(tabs.命途,ids(ui,/this.destinyFold\('([^']+)'/g));
  for(const [key,method] of [['NPC详情','sheetNpcDetail'],['宫人详情','sheetServantDetail']])check(tabs[key],ids(section(method),/section\('([^']+)'/g));
  check(tabs.墨妙斋,ids(ui,/typeRow\('([^']+)'/g));
  check(tabs.小厨房,ids(section('sheetKitchen').split('const tabs=')[1].split('.map')[0],/\['([^']+)'/g));
  check(tabs.手作,ids(section('sheetCraft').split('kindsAvail=')[1].split('.filter')[0],/'([^']+)'/g));
  console.log('页面',Object.keys(pages).length,'场景',Object.keys(places).length,'子页',Object.values(tabs).reduce((n,x)=>n+Object.keys(x).length,0),'例外',Object.keys(except).length);
});
test('按前台面板记录，跨入口、刷新不重复，父页与子页独立',()=>{
  const saved=new Map();
  function browser(){
    let title='宫谱',tab='后宫',note=null,visible=false,frame,change;
    const root={id:'sheet',getClientRects:()=>visible?[{}]:[],closest:()=>null,
      querySelector:s=>s.includes('sheet-head')?{after(n){note=n;n.isConnected=true}}:
        s.includes('sheet-snav')?{dataset:{pane:tab}}:null};
    const document={body:{},addEventListener(){},querySelectorAll:()=>[],
      querySelector:s=>s==='#sheet.on'?root:s==='#sheetTitle'?{textContent:title}:null,
      createElement:()=>({setAttribute(){},remove(){this.isConnected=false;note=null},getClientRects:()=>[{}]})};
    vm.runInNewContext(src,{document,localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
      MutationObserver:class{constructor(cb){change=cb}observe(){}},requestAnimationFrame(cb){frame=cb;return 1}});
    return (name,pane,open=true)=>{
      title=name;tab=pane;visible=open;change();
      while(frame){const cb=frame;frame=null;cb()}
      return note?.textContent;
    };
  }
  const open=browser();
  assert.equal(open('宫谱','后宫',false),undefined);
  assert.equal(saved.size,0);
  assert.equal(open('人物','后宫'),pages.宫谱+tabs.宫谱.后宫);
  assert.equal(open('宫谱','派系'),tabs.宫谱.派系);
  assert.equal(open('宫谱','后宫'),undefined);
  assert.equal(browser()('宫谱','派系'),undefined);
  assert.equal(browser()('宫谱','家族'),tabs.宫谱.家族);
});
