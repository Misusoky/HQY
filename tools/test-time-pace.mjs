import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const store=new Map(), node={textContent:'',classList:{add(){},remove(){}}};
  const vmc=vm.createContext({console,window:{addEventListener(){}},document:{querySelector:()=>node,addEventListener(){},documentElement:{dataset:{}}},
    navigator:{},location:{search:''},localStorage:{getItem:key=>store.get(key),setItem:(key,v)=>store.set(key,v)},setTimeout(){},clearTimeout(){}});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),vmc);
  const run=code=>vm.runInContext(code,vmc);
  run(`state={turn:23,time:{era:'元朔',year:1,month:12,xun:'上旬'},energy:90,
    protagonist:{name:'段清如',rank:'贵人',skills:{琴:19},constitutionBase:55,attributes:{体质:50,外貌:60,忌惮:15,才华:60},silver:45,points:0},
    emperor:{intimacy:30},relationships:{皇帝:{type:'宠爱',value:40},王贵妃:{type:'好感',value:40},赵嫔:{type:'好感',value:40}},
    npcs:{皇帝:{name:'皇帝',rank:'皇帝'},王贵妃:{name:'王贵妃',rank:'贵妃'},赵嫔:{name:'赵嫔',rank:'嫔'}},
    inventory:[{name:'某件衣物',count:1}],pending:[],plots:[],servantIds:[]};
  phase='FOCUS_SELECT';
  toast=()=>{};UI.flashDeltas=()=>{};UI.renderSheet=()=>{};UI.closeSheet=()=>{};UI.actResult=()=>{};UI.updateStatusbar=()=>{};
  syncActionState=()=>{};advanceSkillWork=()=>({completed:false,work:{title:'琴课',progress:1,need:3}});
  Math.random=()=>0;
  // 与 Game.finishXun 相同的月界推进器，不能把仍在生效的本月流速当作下月偏好。
  const step=()=>advanceCourtClock(state);
  const enterNextMonth=fast=>{
    Game.setTimePace(fast);
    const month=state.time.month;
    step();
    if(state.time.month!==month||fastPace())throw Error('本月下旬须沿用通常流速');
    step();
    if(state.time.month!==1||state.time.year!==2||fastPace()!==fast)throw Error('跨年月界未切换流速');
  };
  const pack=x=>JSON.stringify(x);`);
  return run;
}
test('设置按档保存，旧档默认通常；跨年、节宴、到期标签与晋位窗口保留',()=>{
  const run=fixture();
  assert.match(run('UI.sheetSettings()'),/通常 · 每月两旬/);
  run('captureXunStart();Game.setTimePace(true);');
  assert.equal(run('loadCurrent().state.fastPace && safePoint.state.fastPace'),true);
  assert.equal(run('turnDateLabel(state.turn+1)'), '腊月下旬');
  assert.equal(run('turnDateLabel(state.turn+2)'), '明年正月');
  assert.equal(run('rankLadder(state).nextWinIn'),1);
  run('step()');
  assert.equal(run('festivalOf(state.time).id'),'chuxi');
  assert.equal(run('rankWindowAt(xunSerial(state.time)).open'),true);
  run('step()');
  assert.equal(run('fmtTime()'),'元朔二年·正月');
  assert.equal(run('festivalOf(state.time).id'),'yuandan');
  run('for(let i=0;i<4;i++)step();');
  assert.equal(run('festivalOf(state.time).id'),'duanwu');
  assert.equal(run('turnDateLabel(state.turn+2)'),'七月');
  assert.equal(run('paceElapsedSince(state,23)'),11);
  run('Game.setTimePace(false);step()');
  assert.equal(run('fmtTime()'),'元朔二年·六月上旬');
  run('step()');
  assert.equal(run('fmtTime()'),'元朔二年·六月下旬');
  assert.equal(run('paceSerialAtTurn(state,24)'),23);
});
test('模型对话的绝对值只翻差额，守住出场校验、上限、一次交付和普通流速',()=>{
  const run=fixture();
  const invoke=`applyPatch({protagonist:{silver:48,attributes:{忌惮:12,体质:54}},relationships:{王贵妃:{value:43},赵嫔:{value:42}},
    'relationships.皇帝.value':44,emperor:{intimacy:32},fastPace:false},new Set(['王贵妃']))`;
  const pending=fixture();
  pending('Game.setTimePace(true);'+invoke);
  assert.equal(pending("pack([state.protagonist.silver,state.protagonist.attributes.忌惮,state.protagonist.attributes.体质,relNumOf('王贵妃'),relNumOf('赵嫔'),relNumOf('皇帝'),state.emperor.intimacy,state.inventory[0].count,state.fastPace])"),'[48,12,54,43,40,44,32,1,true]');
  run('enterNextMonth(true);'+invoke);
  assert.equal(run("pack([state.protagonist.silver,state.protagonist.attributes.忌惮,state.protagonist.attributes.体质,relNumOf('王贵妃'),relNumOf('赵嫔'),relNumOf('皇帝'),state.emperor.intimacy,state.inventory[0].count,state.fastPace])"),'[51,9,55,46,40,48,34,1,true]');
  const normal=fixture();normal(invoke);
  assert.equal(normal("pack([state.protagonist.silver,relNumOf('王贵妃'),relNumOf('赵嫔'),relNumOf('皇帝'),state.emperor.intimacy,state.inventory[0].count])"),'[48,43,40,44,32,1]');
});
test('才艺进益加倍但一次修习只扣一次原本精力；慧心按实际跨门槛计算',()=>{
  for(const on of [false,true]){
    const run=fixture();
    run(`state.wisdomPractice={琴:19};enterNextMonth(${on});Game.localPractice('琴','solo');`);
    assert.equal(run('state.protagonist.skills.琴'),on?21:20);
    assert.equal(run('wisdomOf(state)'),61);
    assert.equal(run("state.energy"),run("90-focusEnergyCost('才艺修习')"));
  }
});
test('快进时代码仍按十个月算孕期，年龄按日历而非点击次数',()=>{
  const run=fixture();
  run(`state.time={era:'元朔',year:1,month:2,xun:'下旬'};state.turn=0;
    state.pregnancy={startTurn:0,confirmTurn:1,dueTurn:20,confirmed:true,month:1,health:'平稳'};
    Game.setTimePace(true);for(let i=0;i<9;i++)step();`);
  assert.equal(run('pregnancyTimeLeft(state,state.pregnancy)'),1);
  run('step()');
  assert.equal(run('pregnancyTimeLeft(state,state.pregnancy)'),0);
  run('step();step()');
  assert.equal(run('heirAgeOf({birthTurn:0},state.turn,state)'),1);
});

test('设置用左栏四项，流速只在通用，旧的 API 快捷入口仍能直达',()=>{
  const run=fixture();
  const html=run('UI.sheetSettings()');
  assert.match(html, /data-split="settings"/);
  assert.deepEqual([...html.matchAll(/<button [^>]*?data-pane="([^"]+)"/g)].map(m=>m[1]),['存档','通用','API设置','返回主界面']);
  assert.match(html, /data-pane="通用"><div[^]*id="setBgm"[^]*id="setSfx"[^]*id="setPace"[^]*data-pane="API设置"><div/);
  assert.match(html, /data-pane="返回主界面"><div[^]*确认返回/);
  run("UI.openSheet=()=>{};Game.openSettings('API')");
  assert.match(run('UI.sheetSettings()'), /class="on" data-pane="API设置"/);
  run("state=null;");
  assert.match(run('UI.paneGeneral()'), /进入存档后可调整时间流速/);
  assert.doesNotMatch(run('UI.paneGeneral()'), /id="setPace"/);
});

test('旬首精力：每缺一点气血扣五点，满血、超根基和上限边界不乱扣',()=>{
  const run=fixture();
  assert.equal(run('xunVitalityEnergyPenalty(state)'),25);
  for(const [hp,base,expected] of [[54,55,5],[55,55,0],[56,55,0],[35,55,100],[0,55,100],[100,105,0],[54,0,0],[null,55,0]]){
    const s={protagonist:{constitutionBase:base,attributes:{体质:hp}}};
    assert.equal(run('xunVitalityEnergyPenalty('+JSON.stringify(s)+')'),expected);
  }
});
test('跨旬先结气血变化再扣恢复，快进不把每点五精力翻倍',()=>{
  const run=fixture();
  run(`
    Game.leavePlace=Game.endCityTrip=()=>{};Game._xunAfterDawn=()=>{};
    UI.goHome=()=>{};xunMainQuestCheck=()=>{};
    resolveNight=()=>null;prepareFeast=settleFeast=()=>{};
    expireAllowanceShortfall=()=>false;
    tickNpcSpies=servantTick=tickHiddenFormulaEffects=tickCourtRivalCase=npcLifePregnancyTick=()=>{};
    annualConsortIntake=()=>null;fearTick=resetXunBook=courtCrisisTick=()=>{};
    tickFamilyHouse=refreshShop=factionTick=factionRivalryTick=autoFactionSync=tickFactionApproach=syncFamilySisterFaction=npcLifePrepare=tickHeirRites=()=>{};
    tickPlayerIllness=(s)=>{s.protagonist.attributes.体质-=2};
    state.fastPace=true;
    Game.advanceXun();
  `);
  assert.equal(run('state.protagonist.attributes.体质'),48);
  assert.equal(run('state.energy'),65);
  assert.equal(run('loadCurrent().state.energy'),65);
});


test('琴书小局奖按流速换算，跳过不加奖，仍计算实际慧心与精力',()=>{
  for(const skill of ['琴','书'])for(const fast of [false,true])for(const solved of [true,false]){
    const run=fixture();
    run(`state.protagonist.skills['${skill}']=19;state.wisdomPractice={'${skill}':19};enterNextMonth(${fast});
      let displayed=[]; UI.actResult=(...a)=>{displayed=a[2]};
      Game.localPractice('${skill}','solo',null,{arts:'${skill}',solved:${solved}})`);
    const multiplier=fast?2:1;
    assert.equal(run(`state.protagonist.skills['${skill}']`),19+multiplier*(solved?2:1));
    assert.equal(run('wisdomOf(state)'),61);
    assert.equal(run('state.energy'),run("90-focusEnergyCost('才艺修习')"));
    assert.equal(run("displayed.find(x=>x.includes('已含额外进益'))?.split('+').at(-1)"),solved?String(multiplier):undefined);
  }
});

test('模型回写异常大幅好感时按单次交情上限结算，整表和点路径共用起始值',()=>{
  for(const fast of [false,true]){
    const run=fixture();
    run(`enterNextMonth(${fast});Game.setTimePace(${!fast});applyPatch({relationships:{王贵妃:{value:78}},
      'relationships.王贵妃.value':99},new Set(['王贵妃']))`);
    assert.equal(run("relNumOf('王贵妃')"),fast?60:50);
    run("applyPatch({'relationships.王贵妃.value':-100},new Set(['王贵妃']))");
    assert.equal(run("relNumOf('王贵妃')"),40);
    run("applyPatch({'relationships.赵嫔.value':99},new Set(['王贵妃']))");
    assert.equal(run("relNumOf('赵嫔')"),40);
  }
});
