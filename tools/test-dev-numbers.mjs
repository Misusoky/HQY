import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function setup(){
  const dom=new Map(),b=new Map(),get=id=>dom.get(id)||dom.set(id,{textContent:'',innerHTML:''}).get(id);
  get('sheetTitle').textContent='编辑数值';
  const esc=s=>String(s).replace(/[&"'<>]/g,c=>({'&':'&amp;','"':'&quot;',"'":'&#39;','<':'&lt;','>':'&gt;'}[c]));
  const ctx=vm.createContext({state:{energy:25,protagonist:{name:'王氏',silver:7},npcs:{one:{name:'<春兰>',fear:3}},turn:1,notNumber:'15'},phase:'FOCUS_SELECT',history:[],
    location:{hostname:'dev.hongqiangyin-preview.pages.dev'},document:{getElementById:get},localStorage:{setItem:(k,v)=>{if(ctx.backupFailed)throw Error('quota');b.set(k,v)}},
    esc,escAttr:esc,persistCurrent:()=>!ctx.writeFailed,UI:{goSheet(){},updateStatusbar(){},renderSheet(){}}});
  vm.runInContext(readFileSync('js/dev-numbers.js','utf8'),ctx);
  const run=x=>vm.runInContext('DevNumbers.'+x,ctx);
  const input=(i,value)=>{ctx.input={dataset:{entry:String(i)},value};run('change(input)')};
  return {ctx,get,b,run,input};
}
test('查阅当前档全体数值，过滤按人物名或字段，文本安全显示',()=>{
  const x=setup();
  assert.match(x.run('controls()'),/编辑数值/);
  const panel=x.run('panel()');assert.match(panel,/精力/);assert.match(panel,/银两/);assert.match(panel,/&lt;春兰&gt;/);assert.doesNotMatch(panel,/notNumber/);
  x.run('search("春兰")');assert.match(x.get('devNumberList').innerHTML,/忌惮/);assert.doesNotMatch(x.get('devNumberList').innerHTML,/银两/);
});
test('批量保存前备份原档、只修改选中项，撤回不影响其他字段',()=>{
  const x=setup(),s=x.ctx.state;x.run('open()');
  x.input(0,'200');x.input(1,'-4.5');
  assert.equal(s.energy,25);assert.equal(x.run('apply()'),true);
  assert.equal(s.energy,200);assert.equal(s.protagonist.silver,-4.5);assert.equal(s.npcs.one.fear,3);
  const backup=JSON.parse([...x.b.values()][0]);assert.equal(backup.state.energy,25);assert.equal(backup.state.protagonist.silver,7);
  s.npcs.one.fear=8;
  assert.equal(x.run('revert()'),true);assert.equal(s.energy,25);assert.equal(s.protagonist.silver,7);assert.equal(s.npcs.one.fear,8);
});
test('非法值、存储失败、换档、进行互动时均不误写',()=>{
  const x=setup(),s=x.ctx.state;x.run('open()');x.input(0,'');assert.equal(x.run('apply()'),false);
  x.input(0,'Infinity');assert.equal(x.run('apply()'),false);x.input(0,'30');
  x.ctx.backupFailed=true;assert.equal(x.run('apply()'),false);x.ctx.backupFailed=false;
  x.ctx.writeFailed=true;assert.equal(x.run('apply()'),false);assert.equal(s.energy,25);x.ctx.writeFailed=false;
  x.ctx.phase='EVENT_CHOICE';assert.equal(x.run('apply()'),false);x.ctx.phase='FOCUS_SELECT';
  x.ctx.state={...s};assert.equal(x.run('apply()'),false);assert.equal(s.energy,25);
});
test('即使编辑器脚本被加载，正式和公开试玩也没有入口或写权限',()=>{
  const x=setup();x.run('open()');x.input(0,'90');
  for(const hostname of ['misusoky.github.io','hongqiangyin-preview.pages.dev','other.hongqiangyin-preview.pages.dev']){
    x.ctx.location.hostname=hostname;
    assert.equal(x.run('controls()'),'');assert.equal(x.run('panel()'),'');assert.equal(x.run('apply()'),false);
  }
  assert.equal(x.ctx.state.energy,25);assert.equal(x.b.size,0);
});
