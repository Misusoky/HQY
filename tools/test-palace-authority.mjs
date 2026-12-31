import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

function fixture(offered=true){
  const data=new Map();
  const ctx=vm.createContext({console,window:{addEventListener(){}},setTimeout(){},navigator:{},location:{search:''},
    document:{documentElement:{dataset:{}},addEventListener(){}},
    localStorage:{getItem:key=>data.get(key)||null,setItem:(key,val)=>data.set(key,val)}});
  for(const file of ['content','rules','storage','model','ui','game','life-endings'])
    vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file});
  const run=s=>vm.runInContext(s,ctx);
  run(`state=normalizeState(buildOpeningWorld({name:'董秋水',rank:'答应',attributes:{外貌:72,才华:72,体质:72,忌惮:90},constitutionBase:72,skills:{棋:62}}).state);
    state.time={year:2,month:7,xun:'上旬'};state.turn=36;state.protagonist.rank='妃';
    state.npcs={方嫔:{arc:'合成',name:'方嫔',rank:'嫔',skills:{棋:10}},罗贵妃:{arc:'合成',name:'罗贵妃',rank:'贵妃',skills:{棋:60}},林嫔:{arc:'合成',name:'林嫔',rank:'嫔'}};
    state.relationships={方嫔:{value:55},林嫔:{type:'仇恨',value:60}};
    state.factions=[{name:'东阁',leader:'罗贵妃',members:[],attitude:'敌对'}];
    state.chronicle=[];state.pending=[];state.plots=[];state.schemes=[];
    phase='FOCUS_SELECT'; UI.renderSheet=UI.updateStatusbar=UI.flashDeltas=schedulePalaceNotices=()=>{};
    for(let i=0;i<100&&feastDelegationOffered()!==${offered};i++)state.protagonist.name='董秋水'+i;
    const act=(a,id)=>feastDecide(36,a,id),end=()=>{Game.recordFestivalAttendance();return settleFeast()};
    const reload=()=>{persistCurrent();state=normalizeState(loadCurrent().state)};`);
  return run;
}
test('留熟手、留权，待办、宣功、已散席、归属跨读档一致',()=>{
  const run=fixture();
  assert.equal(run("act('reserve')"),false);
  run("act('take');act('lead',FEAST_CLERK);reload()");
  assert.equal(run('state.pending.filter(feastDutyPending).length'),1);
  assert.match(run('end()'),/宣功/);
  assert.equal(run("act('keep');reload();feastHolder()"),'主控');
  assert.equal(run('state.pending.filter(feastDutyPending).length'),0);
  assert.equal(run('state.feastOffice.last.credit[0]'),run('FEAST_CLERK'));
  assert.equal(run('settleFeast()'),'');
  assert.equal(run("act('take')"),false);
  assert.match(run("feastBrief()"),/已散席/);
  assert.equal(run("state.npcLife.news.filter(x=>x.kind.startsWith('宫权/')).length"),2);
});
test('换新手，荐人失察交差，无额外好感惩罚；副手须另应承并有侧席',()=>{
  for(const rescue of [true,false]){
    const r=fixture();
    r("act('take');act('lead','方嫔');act('reserve')");
    if(rescue)r("act('second',FEAST_CLERK)");
    assert.equal(r('state.pending.length'),rescue?2:1);
    assert.match(r('end()'),rescue?/救场/:/失察/);
    assert.equal(r("reload();state.feastOffice.last.blame.includes('主控')"),!rescue);
    assert.equal(r('relNumOf("方嫔")'),55);
    assert.equal(r("act('keep')"),rescue);
  }
});
test('低位不得留任，辞差后合资格者接任，不能替她改席，退场失权',()=>{
  const r=fixture();
  r("state.protagonist.rank='答应';act('take');act('lead',FEAST_CLERK);end()");
  assert.equal(r("act('keep')"),false);
  const a=fixture();
  a("act('pass')");
  assert.equal(a("act('reserve')"),false);
  assert.equal(a('end();feastHolder()'),'罗贵妃');
  assert.equal(a("state.npcs.罗贵妃.dead=true;feastHolder()"),'尚仪局');
});
test('拒绝与退场不入差，模型补丁不能授职、删承诺或伪造入席',()=>{
  const r=fixture();
  r("act('take');act('lead','林嫔')");
  assert.equal(r('feastJob().lead'),'');
  assert.equal(r("state.npcs.林嫔.dead=true;act('lead','林嫔')"),false);
  r("act('lead','方嫔');applyPatch({feastOffice:{holder:'主控'},'palaceOffice.name':'份例核查',lastFestSerial:36,'pending.remove':[state.pending[0]]})");
  assert.equal(r("state.pending.length"),1);
  assert.equal(r('!!state.palaceOffice||!!state.lastFestSerial'),false);
  assert.equal(r("state.npcs.方嫔.status='冷宫';prepareFeast();feastJob().lead"),'');
});
test('只凭已查实的添改席签案问责，撤差一次',()=>{
  const r=fixture();
  r(`act('take');act('lead','方嫔');const src=COURT_INTEL_TRIVIAL.find(x=>x.kind==='宴席');
    const row=addCourtIntel({id:'seat',source:'spy',suspect:'方嫔',report:src.report+'（'+fmtTime()+'）。',steps:[{id:'answer',quote:src.quote}],level:1});`);
  assert.equal(r('reviewSeats(row)'),false);
  assert.equal(r("row.closed=true;row.found=['answer'];grantCourtLeverage(row);reviewSeats(row)"),true);
  assert.equal(r("act('lead','方嫔')"),false);
  assert.equal(r("reviewSeats(row)"),false);
});
test('旧核查权保留，按案调册传人，三证裁定解除派系压力，不重复发奖或改分权',()=>{
  const r=fixture();
  r(`state.palaceOffice={name:'份例核查',staffing:'御前裁定',delegated:true};
    reload();const sc={id:'court',who:'罗贵妃',supply:{},clueAt:36,fireAt:36};
    state.schemes=[sc];state.plots=[{id:'court',stage:'进行中'}];
    const go=a=>Game.supplyCaseAction(a,'court');`);
  assert.equal(r("auditAuthority()"),'御前裁定');
  assert.equal(r("go('submitCase');!!sc.done"),false);
  r("go('summonBook');go('summonClerk');sc.supply.order=true;go('openCase')");
  assert.equal(r("!!sc.done"),false);
  assert.equal(r("go('submitCase');sc.done"),true);
  assert.equal(r("state.factions[0].supplyTruce"),true);
  assert.equal(r('auditAuthority()'),'御前裁定');
  assert.equal(r("const old=JSON.stringify(state);go('submitCase');JSON.stringify(state)===old"),true);
});
test('对手门下的熟手能照旧当差，宣功不泄露私交，不另弹待办',()=>{
  const r=fixture();
  r("state.factions[0].members=['方嫔'];state.relationships.方嫔.value=1;state.npcs.方嫔.skills.棋=50;act('take');act('lead','方嫔')");
  assert.equal(r("feastJob().lead"),'方嫔');
  assert.equal(r("palaceExtraNotices(state).some(x=>x.id.includes('feast-duty-'))"),false);
  assert.match(r("end()"),/方嫔/);
  assert.doesNotMatch(r('JSON.stringify(state.npcLife.news)'),/东阁|方嫔|宣功/);
  assert.equal(r("act('return');feastHolder()"),'尚仪局');
});
test('口头提议不任命，本人当面辞差后撤下现有承诺，不能再硬派',()=>{
  const r=fixture();
  r(`act('take');const say=(text,stage)=>{
    const rows=[{type:'say',who:'方嫔',text}],ctx={who:'方嫔'};
    const p={dialogueFacts:stage?[{kind:'office',target:'player',stage,line:'L1',serial:feastJob().serial,action:'lead',effective:true}]:[]};
    bindDialogueEvidence(p,rows);settleDialogueFacts(state,p,ctx,rows);
  };say('要不我来引座？','proposed')`);
  assert.equal(r('feastJob().lead'),'');
  r("act('lead','方嫔');say('妾身不能再替娘娘引座。');");
  assert.equal(r('feastJob().lead'),'方嫔');
  r("say('妾身不能再替娘娘引座。','withdrawn')");
  assert.equal(r('feastJob().lead'),'');
  assert.equal(r("reload();act('lead','方嫔')"),false);
  assert.equal(r('state.pending.length'),0);
});
test('受托者未赴宴，旬末照实结账；高位新人自己漏签也会失权',()=>{
  const r=fixture();
  r("state.npcs.罗贵妃.skills.棋=5;state.relationships.罗贵妃={value:50};act('pass');prepareFeast();settleFeast()");
  assert.equal(r("state.feastOffice.last.blame[0]"),'罗贵妃');
  assert.equal(r("feastHolder()"),'尚仪局');
  assert.equal(r("state.lastFestSerial"),undefined);
});
test('入席后中断读档，不能重赴，只能散席一次并照旧决定归属',()=>{
  const r=fixture();
  r("act('take');act('lead',FEAST_CLERK);Game.recordFestivalAttendance();reload()");
  assert.match(r('UI.feastControls()'),/散席论功/);
  assert.equal(r("Game.recordFestivalAttendance()"),false);
  assert.equal(r("Game.finishAttendedFeast(36);act('keep')"),true);
  assert.equal(r("const n=state.chronicle.length;Game.finishAttendedFeast(36);state.chronicle.length===n"),true);
});

test('排席委托有无两种结果，同席反复开菜单与读档均不重抽',()=>{
  for(const offered of [false,true]){
    const r=fixture(offered);
    assert.equal(r('feastDelegationOffered()'),offered);
    assert.equal(r("const before=JSON.stringify(state); UI.feastControls(); UI.feastControls(); JSON.stringify(state)===before"),true);
    assert.equal(r('reload();feastDelegationOffered()'),offered);
    const panel=r('UI.gongFestivalHtml(festivalOf(state.time))');
    assert.match(panel,/>赴宴<\/button>/);
    if(offered){
      assert.match(panel,/排席委托.*接下排席差事/s);
      assert.match(panel,/不接，交由尚仪局另派/);
      assert.equal(r("act('take');reload();feastJob().host"),'主控');
    }else{
      assert.doesNotMatch(panel,/排席委托|接下排席差事|另派/);
      assert.equal(r("act('take')||act('pass')"),false);
      assert.equal(r("Game.recordFestivalAttendance()"),true);
    }
  }
});
test('已有留任掌宴人不受临时委托概率影响',()=>{
  const r=fixture(false);
  assert.match(r("state.feastOffice={holder:'罗贵妃'};UI.feastControls()"),/罗贵妃留任/);
  assert.equal(r("act('take')"),false);
  assert.match(r("state.feastOffice.holder=FEAST_ME;UI.feastControls()"),/安排本场排席/);
  assert.equal(r("act('take')"),true);
});

test('副手实际补位才有人情。缺席、未备侧席或主事自己办妥都不记第二个人的功',()=>{
  for(const mode of ['补位','无侧席','主事办妥','退场']){
    const r=fixture();
    r(`state.npcs.方嫔.known=true;state.npcs.林嫔.known=true;
      state.relationships.林嫔={value:50};act('take');act('lead','方嫔');act('second','林嫔')`);
    assert.equal(r('feastJob().second'),'林嫔');
    if(mode!=='无侧席')r("act('reserve')");
    if(mode==='主事办妥')r('state.npcs.方嫔.skills.棋=65');
    if(mode==='退场')r('state.npcs.林嫔.status="离宫"');
    assert.equal(r('PalaceBonds.known(state).length'),0);
    r('end();settleFeast()');
    assert.equal(r('PalaceBonds.known(state).length'),Number(mode==='补位'));
    if(mode==='补位'){
      assert.match(r('UI.sheetPalaceBonds()'),/林嫔在席间替方嫔补了漏签/);
      assert.equal(r("PalaceBonds.view(state,'林嫔','方嫔').event.kind"),'补位');
      assert.equal(r("courtTie('方嫔','林嫔')"),6);
    }
  }
});
test('份例案联署只记有核查权、确实联名且三证齐备的协办人，御前裁定不能替她结怨',()=>{
  for(const joint of [false,true]){
    const r=fixture();
    r(`state.npcs.方嫔.known=true;
      state.factions.push({name:'杏花社',leader:'方嫔',player:true,members:[]});
      state.palaceOffice={name:'份例核查',staffing:'盟友分担',partner:{id:'方嫔',identity:'方嫔'}};
      const sc={id:'court',who:'罗贵妃',supply:{ledger:true,witness:true},clueAt:36,fireAt:36};
      state.schemes=[sc];state.plots=[{id:'court',stage:'进行中'}];
      const go=what=>Game.supplyCaseAction(what,'court');`);
    r("go('jointCase')");
    assert.equal(r('PalaceBonds.known(state).length'),0);
    assert.ok(r('sc.supply.order=true;officeEvidenceActions(sc).jointCase'));
    r(joint?"go('jointCase');go('jointCase')":"go('submitCase')");
    assert.ok(r('sc.done'));
    assert.equal(r('PalaceBonds.known(state).length'),Number(joint));
    if(joint)assert.match(r('UI.sheetPalaceBonds()'),/宫权.*方嫔联署核实了罗贵妃授意冒领/s);
  }
});

test('排席预判和真实散席结果一致；准备面板只读，不加额外数值',()=>{
  for(const mode of ['empty','clerk','novice','rescue']){
    const r=fixture();r("act('take')");
    if(mode==='clerk')r("act('lead',FEAST_CLERK)");
    if(mode==='novice'||mode==='rescue')r("act('lead','方嫔')");
    if(mode==='rescue')r("act('reserve');act('second',FEAST_CLERK)");
    assert.equal(r("const snap=JSON.stringify(state);feastPlanSummary(feastJob());UI.feastControls();JSON.stringify(state)===snap"),true);
    if(mode==='empty')assert.equal(r('feastPlanSummary(feastJob()).ready'),false);
    else {
      assert.equal(r('feastPlanSummary(feastJob()).warn'),mode==='novice');
      assert.equal(r('feastOutcome(feastJob()).blame.length>0'),mode==='novice');
      assert.match(r('UI.gongFestivalHtml(festivalOf(state.time))'),/备宴排席[^]*赴宴/);
    }
  }
});