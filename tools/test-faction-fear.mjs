import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),env);
  const run=source=>vm.runInContext(source,env);
  run(`
    state={time:{year:1,month:3,xun:'下旬'},turn:5,protagonist:{name:'女主',attributes:{'忌惮':60}},
      npcs:{lead:{name:'王贵妃',realName:'王清',rank:'贵妃',fear:43,faction:'王氏'},member:{name:'妙音',fear:8,faction:'王氏'},late:{name:'病逝旧人',fear:100,dead:true}},
      factions:[{name:'王氏',leader:'王贵妃',members:['妙音','member','王清','late'],power:99,step:'发难',stepNow:5}],
      plots:[{id:'test',factionId:'王氏',stage:'进行中'}],
      mainLine:{id:'fan',stage:2,routeStartAt:4,fanBase:0}};
  `);
  return run;
}

test('别名去重、排除已故成员，等于 50 不散，跌至 49 真正瓦解并推进剪羽',()=>{
  const run=fixture();
  assert.equal(run('factionPowerOf(state.factions[0])'),51);
  assert.equal(run("applyIntrigueFearLoss(state,'member',1)"),1);
  assert.equal(run('state.factions[0].power'),50);
  assert.equal(run('!!state.factions[0].defunct'),false);
  assert.equal(run('mlStageCheck(state,state.mainLine).beatDone'),false);
  assert.equal(run("applyIntrigueFearLoss(state,'王清',1)"),1);
  assert.equal(run('state.factions[0].power'),49);
  assert.equal(run('state.factions[0].defunct'),true);
  assert.equal(run('state.factions[0].step'), '');
  assert.equal(run('state.npcs.lead.faction'), '');
  assert.equal(run('state.plots[0].stage'), '已作废');
  assert.equal(run('mlStageCheck(state,state.mainLine).done'),true);
  run("applyIntrigueFearLoss(state,'lead',100); ensureFactions(state)");
  assert.equal(run('state.npcs.lead.fear'),0);
  assert.equal(run('state.factions[0].fearDissolution.power'),49);
  assert.equal(run('state.chronicle.length'),1);
  run("applyPatch({factions:{王氏:{defunct:false,power:99,step:'不应复活'}}})");
  assert.equal(run('state.factions[0].defunct'),true);
  assert.equal(run('state.factions[0].step'), '');
});

test('主控入系或领系只计一次；己方瓦解不算拆掉对手',()=>{
  const run=fixture();
  run("state.factions[0].members.push('女主','女主')");
  assert.equal(run('factionPowerOf(state.factions[0])'),111);
  run("state.factions[0].player=true; state.factions[0].leader='女主'; state.factions[0].members=[]");
  assert.equal(run('factionPowerOf(state.factions[0])'),60);
  assert.equal(run("applyIntrigueFearLoss(state,'player',11)"),11);
  assert.equal(run('state.factions[0].defunct'),true);
  assert.equal(run('mlStageCheck(state,state.mainLine).beatDone'),false);
});

test('旧档嫔位可撑住一系，明确 0 不重置；模型不能另改实力',()=>{
  const run=fixture();
  run("delete state.npcs.lead.fear; state.npcs.lead.rank='从四品嫔'; state.npcs.member.fear=0; state.factions[0].members=[]; ensureFactions(state)");
  assert.equal(run('state.factions[0].power'),52);
  assert.equal(run('npcFearOf(state.npcs.member)'),0);
  run("applyPatch({factions:{王氏:{power:99}}})");
  assert.equal(run('state.factions[0].power'),52);
  assert.match(run('UI.sheetFactions()'),/实力<\/span><span class="rv num">52/);
});

test('派系成员与领袖按宫谱实时位份显示，不把存档旧称当当前位份',()=>{
  const run=fixture();
  run(`
    state.protagonist.rank='正一品皇后';
    state.npcs.lead.rank='正二品贵妃';
    state.npcs.ma={name:'马常在',realName:'马红绡',rank:'正五品贵人',known:true,faction:'含凉殿一系'};
    state.npcs.xie={name:'谢才人',rank:'正六品美人',known:true,faction:'含凉殿一系'};
    state.npcs.unknown={name:'何选侍',realName:'何燕婉',rank:'正八品选侍',known:false};
    state.factions.push({name:'含凉殿一系',leader:'女主',members:['马常在','xie'],player:true,attitude:'盟友'});
    state.factions[0].members=['unknown'];
  `);
  let html=run('UI.sheetFactions()');
  assert.match(html,/领袖 王清 正二品贵妃/);
  assert.equal((html.match(/马红绡（贵人）/g)||[]).length,2);
  assert.match(html,/谢（美人）/);
  assert.doesNotMatch(html,/马常在|谢才人|何燕婉/);
  run("state.npcs.ma.rank='正六品美人'");
  html=run('UI.sheetFactions()');
  assert.match(html,/马红绡（美人）/);
  assert.doesNotMatch(html,/马红绡（贵人）/);
  assert.equal(run('state.factions[1].members[0]'),'马常在');
});
