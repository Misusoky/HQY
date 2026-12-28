import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

function fixture(){
  const data=new Map();
  const ctx=vm.createContext({console,window:{addEventListener(){}},setTimeout(){},navigator:{},location:{search:''},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]},
    localStorage:{getItem:key=>data.get(key)||null,setItem:(key,val)=>data.set(key,val)}});
  for(const p of ['js/content.js','js/rules.js','js/storage.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  const run=s=>vm.runInContext(s,ctx);
  run(`state={time:{year:2,month:7,xun:'上旬'},turn:36,energy:70,protagonist:{name:'段清如',attributes:{忌惮:20}},plotMeta:{graceTurn:0},plots:[],npcs:{}};
    phase='FOCUS_SELECT'; UI.sheetFocus=()=> '行事内容'; UI.renderSheet=()=>{}; UI.closeSheet=()=>{}; UI.flashDeltas=()=>{};`);
  return run;
}

test('有节宴的旬才显示红点，打开就标为已读但不会赴宴，跨到下一场重新提示',()=>{
  const run=fixture();
  assert.match(run('UI.sheetGongwu()'),/>宴席<span class="festival-unread"/);
  run("Game.round1=()=>{throw Error('只查看不应开席')};Game.openFestival()");
  const read=run('UI.sheetGongwu()');
  assert.doesNotMatch(read,/festival-unread/);
  assert.match(read,/七夕乞巧宴.*\n.*忌惮 \+1/);
  assert.match(read,/Game\.attendFestival\(36\)/);
  assert.equal(run('state.protagonist.attributes.忌惮'),20);
  assert.equal(run('state.lastFestSerial'),undefined);
  assert.doesNotMatch(run("state.time.xun='下旬';UI.sheetGongwu()"),/Game\.openFestival|festival-unread/);
  assert.match(run("state.time.month=8;state.time.xun='上旬';UI.sheetGongwu()"),/festival-unread/);
});

test('赴宴独立触发且仅成功入席才加一次忌惮，不扣精力也不允许重复赴宴',()=>{
  const run=fixture();
  run(`let requests=[];Game.round1=(msg,focus,cost,opts)=>requests.push({focus,cost,kind:opts.mode.kind});
    Game.attendFestival(37);Game.openFestival();Game.attendFestival(36);`);
  assert.deepEqual(JSON.parse(run('JSON.stringify(requests)')),[{focus:'赴宴 · 七夕乞巧宴',cost:0,kind:'fest'}]);
  assert.equal(run('state.protagonist.attributes.忌惮'),20);
  assert.equal(run('Game.recordFestivalAttendance()'),true);
  assert.equal(run('Game.recordFestivalAttendance()'),false);
  run('Game.attendFestival(36)');
  assert.equal(run('requests.length'),1);
  assert.equal(run('state.protagonist.attributes.忌惮'),21);
  assert.equal(run('state.energy'),70);
  assert.match(run('UI.sheetGongwu()'),/已赴宴/);
  assert.doesNotMatch(run('UI.sheetGongwu()'),/attendFestival|festival-unread/);
});

test('旬首和普通行动不会拿日历自动开宴，赴宴提示与到期和暗流分开',()=>{
  const run=fixture();
  assert.equal(run('adjudicatePlots(true).fest'),null);
  assert.match(run('adjudicatePlots(false,{kind:"act"}).text'),/仅作背景.*不得替主控赴宴/);
  assert.doesNotMatch(run('adjudicatePlots(true).text'),/【定例·本旬节宴】/);
  assert.equal(run('adjudicatePlots(true,{kind:"fest"}).fest.name'),'七夕乞巧宴');
  assert.match(run('adjudicatePlots(true,{kind:"fest"}).text'),/【定例·本旬节宴】/);
  assert.equal(run('adjudicatePlots(true,{kind:"fest"}).schemeFire.length'),0);
  assert.doesNotMatch(readFileSync('js/game.js','utf8'),/_festivalPop|旬首·节宴/);
});

test('底栏宫务图标和宴席一行共用未读：开宫务不清，开宴席同时清',()=>{
  const run=fixture();
  run(`const tabs=[{},{}]; const elements=tabs.map(t=>({
    toggleAttribute:(k,v)=>t[k]=v,setAttribute:(k,v)=>t[k]=v
  }));document.querySelectorAll=sel=>sel==='.tabbar .tab[data-tab="宫务"]'?elements:[];
  UI.syncFestivalBadge();`);
  const badge=()=>JSON.parse(run("JSON.stringify(tabs.map(x=>x['data-festival-unread']))"));
  assert.deepEqual(badge(),[true,true]);
  assert.match(run('UI.sheetGongwu()'),/festival-unread/);
  assert.deepEqual(badge(),[true,true]);
  run('Game.openFestival()');
  assert.deepEqual(badge(),[false,false]);
  assert.equal(run("tabs[0]['aria-label']"),'宫务');
  assert.doesNotMatch(run('UI.sheetGongwu()'),/festival-unread/);
  run("state.time.xun='下旬';UI.syncFestivalBadge()");
  assert.deepEqual(badge(),[false,false]);
  run("state.time.month=8;state.time.xun='上旬';UI.syncFestivalBadge()");
  assert.deepEqual(badge(),[true,true]);
});

test('住处和对话的宴席标记由实际图标承载，回到旧宴席页签不会误作已读',()=>{
  const html=readFileSync('index.html','utf8');
  const css=readFileSync('css/game.css','utf8');
  assert.equal([...html.matchAll(/<button class="tab" data-tab="宫务"[^>]*>\s*<span class="tab-icon" aria-hidden="true"><span class="festival-tab-dot"><\/span>/g)].length,2);
  assert.match(css,/\.tab\[data-festival-unread\] \.festival-tab-dot\{display:block\}/);
  assert.doesNotMatch(css,/\.tab\[data-festival-unread\]::before/);
  const run=fixture();
  run(`document.querySelectorAll=()=>[];document.querySelector=()=>({toggleAttribute(){},setAttribute(){},classList:{add(){},contains(){return false}}});
    UI.renderSheet=()=>{};Game.openFestival();state.time.month=8;
    if(gongPane!=='宴席')throw Error('测试应从上次已读的宴席页签返回');
    UI.openSheet('宫务');`);
  assert.equal(run('gongPane'),'行事');
  assert.equal(run('UI.festivalUnread()'),true);
  run('Game.openFestival()');
  assert.equal(run('UI.festivalUnread()'),false);
});
