import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
function fixture(){
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},
    localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','ui','fan-chapter-data','fan-story','game'])vm.runInContext(src('js/'+file+'.js'),env);
  const run=x=>vm.runInContext(x,env);
  run(`crRollAttrs();state=buildOpeningWorld({name:'秦清如',rank:'答应',attributes:cr.attrs,skills:{}}).state;
    state.npcs={
      '沈皇后':{name:'沈皇后',rank:'皇后',fear:85,arc:'名册',profile:{traits:['圆融']}},
      '罗贵妃':{name:'罗贵妃',rank:'贵妃',fear:70,arc:'名册',profile:{traits:['好胜']}},
      '商更衣':{name:'商更衣',rank:'更衣',fear:35,arc:'名册',profile:{traits:['温婉']}},
      '段才人':{name:'段才人',rank:'才人',fear:65,arc:'名册',profile:{traits:['端方']}},
      '朱美人':{name:'朱美人',rank:'美人',fear:45,arc:'名册',profile:{traits:['争强']}}
    };
    state.world.factionLeaders=[];
    state.relationships={'皇帝':{type:'宠爱',value:72},'段才人':{type:'好感',value:22},'商更衣':{type:'好感',value:20},'罗贵妃':{type:'好感',value:5}};
    state.factions=[{name:'本宫',leader:'秦清如',members:['段才人'],attitude:'盟友',player:true},{name:'罗系',leader:'罗贵妃',members:['朱美人'],attitude:'敌对'}];
    state.heirs=[{id:'h1',name:'景宁',age:5,gender:'皇子',mother:'沈皇后',raisedBy:'沈皇后'}];
    startMainLine('fan',true);
    const go=(n,id)=>{if(!FanScroll.inspect(state,n).started)FanScroll.begin(state,n);return FanScroll.resolve(state,n,id);};
  `);
  return run;
}
test('定途即定角色及已有皇嗣，读档与晋位不动身份；和亲不生成',()=>{
  const run=fixture();
  const cast=JSON.parse(run('JSON.stringify(state.mainLine.fanScroll.cast)'));
  assert.equal(cast.beneficiary,'商更衣');assert.equal(cast.witness,'段才人');assert.equal(cast.firstRival,'罗贵妃');assert.equal(cast.prince,'h1');
  run("state.npcs['商更衣'].rank='正六品美人';state.npcs['商更衣'].lifeArc={rankChanged:true};state=normalizeState(JSON.parse(JSON.stringify(state)))");
  for(const [key,id] of Object.entries(cast))assert.equal(run('state.mainLine.fanScroll.cast['+JSON.stringify(key)+']'),id);
  assert.match(run('FanScroll.people(state).find(x=>x.id==="商更衣").name'),/美人/);
  run("state=buildHeqinOpening();startMainLine('fan',true)");
  assert.equal(run('state.mainLine.fanScroll'),undefined);
});
test('逐章只放行当前条件；提前查看具体 NPC 门槛不改变存档',()=>{
  const run=fixture();
  run("state.protagonist.attributes.忌惮=10");
  const old=run('JSON.stringify(state)');
  assert.ok(run("FanScroll.chapter(state,1).reasons.some(x=>x.includes('忌惮'))"));
  assert.match(run("FanScroll.chapter(state,3).reasons.join('；')"),/完成第 2 章.*段才人的好感达到 45/);
  assert.equal(run('JSON.stringify(state)'),old);
  assert.equal(run('FanScroll.chapter(state,3).available'),false);
});
test('固定台词走五章，在编故事内实际改变好感、派系、宫权与抚养',()=>{
  const run=fixture();
  run("state.protagonist.attributes.忌惮=90;state.protagonist.rank='妃'");
  assert.equal(run("go(1,'support:商更衣').proof"),true);
  assert.equal(run("state.relationships['商更衣'].value"),25);
  assert.equal(run("go(1,'support:商更衣').ok"),false);
  run("mainLineAfterSettle()");
  assert.equal(run('state.mainLine.stage'),2);
  assert.equal(run("go(2,'watch').proof"),true);
  assert.equal(run("state.factions[1].supplyChannelLost"),true);
  run("mainLineAfterSettle();state.relationships['段才人'].value=55;");
  assert.equal(run("go(3,'stand:段才人').proof"),true);
  run("mainLineAfterSettle();state.palaceOffice={suspended:false}");
  assert.equal(run("go(4,'hear').ok"),true);
  assert.equal(run('state.palaceOffice.suspended'),true);
  assert.equal(run("go(4,'appeal').proof"),true);
  assert.equal(run('state.palaceOffice.suspended'),false);
  run("mainLineAfterSettle();state.factions[1].supplyTruce=true;");
  assert.equal(run("go(5,'take').proof"),true);
  assert.equal(run('state.heirs[0].raisedBy'),'秦清如');
  run('mainLineAfterSettle()');
  assert.equal(run('state.mainLine.finished'),true);
  assert.equal(run('state.mainLine.fanScroll.chapters[4].dialogue.length'),2);
  assert.match(run('state.mainLine.fanScroll.chapters[4].dialogue[1].player'),/当面签字/);
});
test('私下联名的选择改变下一章援手，血缘分支不凭空补人',()=>{
  const run=fixture();
  run("state.protagonist.attributes.忌惮=90;state.protagonist.rank='妃';state.relationships['段才人'].value=55;state.mainLine.stage=3;");
  assert.equal(run("go(3,'soft:段才人').proof"),true);
  assert.equal(run("state.relationships['皇帝'].value"),74);
  run("mainLineAfterSettle();state.palaceOffice={suspended:false};");
  assert.equal(run("go(4,'challenge').ok"),true);
  assert.equal(run("FanScroll.inspect(state,4).choices.some(x=>x.id==='appeal')"),false);
  run("state.relationships['段才人'].value=65");
  assert.equal(run("FanScroll.inspect(state,4).choices.some(x=>x.id==='appeal')"),true);
  assert.doesNotMatch(run("FanScroll.inspect(state,4).body"),/母妃/);
});
test('目录调用标准剧情气泡，不另造自由输入框；旧对话可回看',()=>{
 const html=src('index.html'),code=src('js/fan-scroll-ui.js');
 assert.match(html,/id="fanScrollLocked"[^>]*aria-labelledby/);
 assert.match(code,/查看主线进度/);assert.match(code,/？？？/);
 assert.doesNotMatch(code,/<textarea|<input|callModel/);
 assert.match(code,/Game\.openScene/);assert.match(code,/Game\.requestScene/);
 assert.doesNotMatch(code,/openingRoute\?\.id==='heqin'[^\n]*暂未开放/);
});
