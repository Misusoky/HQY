import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const ui=readFileSync('js/ui.js','utf8'),game=readFileSync('js/game.js','utf8');
const css=readFileSync('css/game.css','utf8'),html=readFileSync('index.html','utf8');
function fixture(){
  const other={inert:false},preexisting={inert:true};
  const set=new Set();
  const busy={classList:{add:x=>set.add(x),remove:x=>set.delete(x),contains:x=>set.has(x)}};
  const nodes={'#busyModal':busy,'#globalbar':{querySelectorAll:()=>[other,preexisting]}};
  const opened=[];
  const env=vm.createContext({$:s=>nodes[s],phase:'NARRATING',clearInterval(){},setInterval(){},busyPoemHtml:()=>'',toast(){},opened});
  const busyCode=ui.slice(ui.indexOf('  showBusy('),ui.indexOf('  errCard('));
  vm.runInContext('var UI={'+busyCode+'openSheet:n=>opened.push(n)};',env);
  const openCode=game.slice(game.indexOf('  openSettings(p){'),game.indexOf('  apiFields(){'));
  vm.runInContext('var Game={'+openCode+'};',env);
  return {run:s=>vm.runInContext(s,env),other,preexisting,set,opened};
}
test('铺排中设置能打开并定位返回入口，不放行顶栏其他按钮',()=>{
  const f=fixture();
  f.run("UI.showBusy('铺排中','...',false);Game.openSettings()");
  assert.equal(f.other.inert,true);
  assert.equal(f.preexisting.inert,true);
  assert.equal(f.set.has('on'),true);
  assert.deepEqual(f.opened,['设置']);
  assert.equal(f.run('UI._paneSel.settings'),'返回主界面');
  f.run('UI.hideBusy()');
  assert.equal(f.other.inert,false);
  assert.equal(f.preexisting.inert,true,'原来已经锁住的按钮不能被放开');
  assert.equal(f.set.has('on'),false);
});
test('普通设置保留上次标签，显式 API 入口不受铺排影响',()=>{
  const f=fixture();
  f.run("Game.openSettings('存档');Game.openSettings()");
  assert.equal(f.run('UI._paneSel.settings'),'存档');
  f.run("UI.showBusy('铺排中','...',false);Game.openSettings('API')");
  assert.equal(f.run('UI._paneSel.settings'),'API设置');
});
test('遮罩、设置按钮、设置页按层级排列，确认返回沿用既有首页入口',()=>{
  const bar=css.match(/#globalbar\.on\{z-index:(\d+);pointer-events:none\}/)?.[1];
  const sheet=css.match(/#sheet\.settings-sheet\.on\{z-index:(\d+)\}/)?.[1];
  const shield=css.match(/#scrim\.on\{z-index:(\d+)\}/)?.[1];
  assert.ok(Number(sheet)>Number(shield)&&Number(shield)>Number(bar)&&Number(bar)>80);
  assert.match(css,/#globalbar \.gb-settings\{\s*pointer-events:auto;background:rgba/);
  assert.match(ui,/classList\?\.toggle\?\.\('settings-sheet',name==='设置'\)/);
  assert.match(ui,/onclick="location.reload\(\)">确认返回/);
  assert.match(html,/gb-settings" type="button" onclick="Game.openSettings\(\)">设置/);
});

test('换一句只更换本地诗句和出处，不重启铺排或计时',()=>{
  const poem={innerHTML:''},elapsed={style:{},textContent:''};
  const busy={classList:new Set()};
  busy.classList.remove=busy.classList.delete.bind(busy.classList);
  busy.classList.contains=busy.classList.has.bind(busy.classList);
  const env=vm.createContext({
    $:s=>({'#busyModal':busy,'#busyPoemText':poem,'#busyElapsed':elapsed}[s]),
    esc:s=>s,document:{hidden:false},clearInterval(){},setInterval:()=>({}),Math:Object.create(Math)
  });
  const content=readFileSync('js/content.js','utf8');
  vm.runInContext(content.slice(content.indexOf('const BUSY_POEMS'),content.indexOf('/* 宫人人物库')),env);
  vm.runInContext('Math.random=()=>0',env);
  vm.runInContext('var UI={'+ui.slice(ui.indexOf('  showBusy('),ui.indexOf('  errCard('))+'};',env);
  const run=s=>vm.runInContext(s,env);
  run("UI.showBusy('铺排中','正在铺排……');var timer=UI._busyTimer");
  const first=poem.innerHTML;
  run('UI.nextBusyPoem()');
  assert.notEqual(poem.innerHTML,first);
  assert.ok(run('UI._busyTimer===timer'));
  assert.ok(run('BUSY_POEMS[_lastBusyPoem].every(x=> x && typeof x==="string")'));
  assert.ok(poem.innerHTML.includes(run('BUSY_POEMS[_lastBusyPoem][0]')));
  assert.ok(poem.innerHTML.includes(run('BUSY_POEMS[_lastBusyPoem][1]')));
  assert.ok(poem.innerHTML.includes(run('BUSY_POEMS[_lastBusyPoem][2]')));
  assert.ok(poem.innerHTML.includes(run('BUSY_POEMS[_lastBusyPoem][3]')));
  run('UI.hideBusy()');const closed=poem.innerHTML;run('UI.nextBusyPoem()');
  assert.equal(poem.innerHTML,closed);
  run("UI.showBusy('整理六宫近况','',false,true);UI.nextBusyPoem()");
  assert.equal(poem.innerHTML,'');
  assert.match(html,/class="busy-poem-change" onclick="UI.nextBusyPoem\(\)">换一句<\/button>/);
  assert.match(css,/\.busy-poem-change\{[^}]*background:none;border:0;box-shadow:none/);
});
