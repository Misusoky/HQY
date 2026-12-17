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
test('按中文名称查阅和搜索数值，文本安全显示',()=>{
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
function pendingRows(x,q,label){
  x.run('search('+JSON.stringify(q)+')');
  const html=x.get('devNumberList').innerHTML;
  assert.match(html,label);
  return [...html.matchAll(/data-entry="(\d+)"/g)].map(m=>Number(m[1]));
}
test('未学才艺和未相识人物可填，保存后落档且可完整撤销',()=>{
  const x=setup(),s=x.ctx.state;
  x.ctx.SKILL_POOL=['书','琴','骑射'];
  s.npcs.one.known=false;
  x.run('open()');
  assert.doesNotMatch(x.run('panel()'),/protagonist|relationships ›|npcs ›|› fear/);
  const [skill]=pendingRows(x,'书法',/未习得/);
  const [npc]=pendingRows(x,'春兰 好感',/尚未相识/);
  x.input(skill,'42');x.input(npc,'35');
  assert.equal(s.relationships,undefined);assert.equal(s.protagonist.skills,undefined);
  assert.equal(x.run('apply()'),true);
  assert.equal(s.protagonist.skills.书,42);assert.equal(s.relationships.one.type,'好感');
  assert.equal(s.relationships.one.value,35);assert.equal(s.npcs.one.known,true);
  assert.equal(x.run('revert()'),true);
  assert.equal(s.protagonist.skills,undefined);assert.equal(s.relationships,undefined);
  assert.equal(s.npcs.one.known,false);
});
test('已学别名不重复创建，未相识但已有好感可按同值解锁',()=>{
  const x=setup(),s=x.ctx.state;
  x.ctx.SKILL_POOL=['琴','书'];s.protagonist.skills={琴艺:17};
  s.relationships={one:{type:'好感',value:9}};s.npcs.one.known=false;
  x.run('open()');
  assert.equal(pendingRows(x,'琴艺',/value="17"/).length,1);
  const [npc]=pendingRows(x,'春兰 好感',/尚未相识/);
  x.input(npc,'9');assert.equal(x.run('apply()'),true);
  assert.equal(s.npcs.one.known,true);assert.equal(s.relationships.one.value,9);
  assert.equal(x.run('revert()'),true);assert.equal(s.npcs.one.known,false);
  assert.deepEqual(s.protagonist.skills,{琴艺:17});
});
test('新增项保存失败全部撤回；撤销不覆盖后来被替换的关系',()=>{
  const x=setup(),s=x.ctx.state;s.npcs.one.known=false;x.run('open()');
  const [npc]=pendingRows(x,'春兰 好感',/尚未相识/);
  x.input(npc,'23');x.ctx.writeFailed=true;assert.equal(x.run('apply()'),false);
  assert.equal(s.relationships,undefined);assert.equal(s.npcs.one.known,false);
  x.ctx.writeFailed=false;assert.equal(x.run('apply()'),true);
  s.relationships={one:{type:'好感',value:98}};
  assert.equal(x.run('revert()'),false);
  assert.equal(s.relationships.one.value,98);
});

test('已认识和未认识的妃嫔气血均以中文显示，编辑写回同一字段且不解锁人物',()=>{
  const x=setup(),s=x.ctx.state;
  Object.assign(s.npcs.one,{rank:'采女',known:false,formulaVitality:73});
  s.npcs.two={name:'何常在',rank:'常在',known:true,formulaVitality:81};
  x.run('open()');x.run('filter("people")');
  const [one]=pendingRows(x,'春兰 气血',/value="73"/);
  const [two]=pendingRows(x,'何常在 气血',/value="81"/);
  assert.ok(Number.isInteger(one)&&Number.isInteger(two)&&one!==two);
  assert.doesNotMatch(x.get('devNumberList').innerHTML,/formulaVitality/);
  x.input(one,'37');x.input(two,'65');
  assert.equal(x.run('apply()'),true);
  assert.equal(s.npcs.one.formulaVitality,37);
  assert.equal(s.npcs.two.formulaVitality,65);
  assert.equal(s.npcs.one.known,false);
  assert.equal(x.run('revert()'),true);
  assert.equal(s.npcs.one.formulaVitality,73);
  assert.equal(s.npcs.two.formulaVitality,81);
});

test('妃嫔气血上限可单独编辑，不写错当前气血',()=>{
  const x=setup(),n=x.ctx.state.npcs.one;
  Object.assign(n,{formulaVitality:57,formulaVitalityMax:85});
  x.run('open()');
  const [cap]=pendingRows(x,'春兰 气血上限',/value="85"/);
  x.input(cap,'92');assert.equal(x.run('apply()'),true);
  assert.equal(n.formulaVitalityMax,92);assert.equal(n.formulaVitality,57);
});

test('气血、忌惮和好感共用当前位号，不显示存档中的旧称，渲染不丢掉草稿',()=>{
  const x=setup(),n=x.ctx.state.npcs.one;
  Object.assign(n,{name:'何采女',realName:'何元君',rank:'从三品昭仪',formulaVitality:82});
  x.ctx.UI.npcCard=id=>({role:id==='one'?'从三品昭容':''});
  x.run('open()');
  const [i]=pendingRows(x,'何元君 昭容 气血',/何元君（从三品昭容） · 气血/);
  x.input(i,'45');
  n.rank='正三品妃';
  x.ctx.UI.npcCard=()=>({role:'正三品淑仪'});
  x.run('search("何元君 淑仪 气血")');
  const html=x.get('devNumberList').innerHTML;
  assert.match(html,/何元君（正三品淑仪） · 气血/);
  assert.match(html,/value="45"/);
  assert.doesNotMatch(html,/何采女|昭容/);
  assert.equal(x.run('apply()'),true);assert.equal(n.formulaVitality,45);assert.equal(n.rank,'正三品妃');
});


test('新档慧心未写入也能按默认值显示、保存到真实属性并撤销',()=>{
  const x=setup(),s=x.ctx.state;
  x.ctx.wisdomOf=s=>s.protagonist.attributes?.才华??60;
  x.run('open()');
  const [i]=pendingRows(x,'慧心',/主控 · 属性 · 慧心/);
  assert.match(x.get('devNumberList').innerHTML,/value="60"/);
  x.input(i,'33.5');assert.equal(x.run('apply()'),false);
  x.input(i,'1000');assert.equal(x.run('apply()'),false);
  x.input(i,'120');assert.equal(x.run('apply()'),true);assert.equal(x.ctx.wisdomOf(s),120);
  assert.equal(s.protagonist.attributes.慧心,undefined);
  assert.equal(x.run('revert()'),true);assert.equal(x.ctx.wisdomOf(s),60);
  assert.equal(s.protagonist.attributes,undefined);
});
test('旧档从慧心或旧称才华都能搜到同一个数值',()=>{
  const x=setup(),s=x.ctx.state;s.protagonist.attributes={才华:77,慧心:10};
  x.ctx.wisdomOf=s=>s.protagonist.attributes?.才华??60;
  x.run('open()');
  assert.equal(pendingRows(x,'慧心',/value="77"/).length,1);
  assert.equal(pendingRows(x,'才华',/主控 · 属性 · 慧心/).length,1);
});