import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function setup(){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};
    const me=state.protagonist,place='玉堂殿',peer=(name,realName,rank)=>({
      name,realName,rank:rankWithGrade(rank),known:true,lifeArc:{},favor:20,fear:62,residence:place+'侧殿'
    });
    me.rank=rankWithGrade('昭仪');me.attributes.忌惮=66;
    state.world.residence=place+'正殿';state.world.mainPalace=place;state.world.residenceRegistry=true;
    state.world.factionLeaders=[];state.turn=16;state.time={year:2,month:3,xun:'下旬'};
    state.npcLife={news:[],turn:16};state.pending=[];state.plots=[];state.factions=[];
    const a='林旧称',b='赵旧称',c='江旧称';
    const na=peer('林修仪','林安','修仪'),nb=peer('赵妃','赵宁','妃'),nc=peer('江宝林','江月','宝林');
    state.npcs={[a]:na,[b]:nb,[c]:nc};state.relationships={};delete state.courtTable;
    const relation=(id,value=65,type='好感',note='')=>state.relationships[id]={value,type,note};
    const group=(leader,members=[])=>{const f={name:'榴花一系',leader,members,attitude:'观望'};
      state.factions.push(f);return f};`);
  return f;
}

test('四妃与九嫔内部没有尊卑差。同品不能召人，能同系，来访、避嫌与布局取同一位差',()=>{
  const {run,json}=setup();
  run("relation(a);const f=group(a)");
  for(const titles of [json("RANK_ORDER.filter(t=>RANK_GRADE[t]==='从三品')"),json("RANK_ORDER.filter(t=>RANK_GRADE[t]==='从二品')")]){
    for(const title of titles){
      run("me.rank=rankWithGrade('"+titles.at(-1)+"');na.rank=rankWithGrade('"+title+"')");
      assert.deepEqual(json("[rankGapToMe(a),layoutStanding(state,a).rank,samePalaceActions(state,a),schemeHostReluctant(state,a),factionMemberRank(a)===courtStanding(me.rank)]"),[0,0,[],true,true],title);
      run("f.members=[me.name];pruneFactionMembers(f,state)");
      assert.equal(run('f.members.includes(me.name)'),true,title);
    }
  }
  run("na.rank='从三品·锦贵妃';me.rank='从三品·清昭仪';nb.rank='从三品·和妃';f.members=[b];pruneFactionMembers(f,state)");
  assert.deepEqual(json("[rankGapToMe(a),rankGapToMe(b),samePalaceActions(state,a),f.members]"),[0,0,[],['赵旧称']]);
  assert.equal(run('joinFaction(f)'),true);
  run("me.rank='正三品妃';pruneFactionMembers(f,state)");
  assert.equal(run('protagonistFactionOf(state)'),null);
  assert.deepEqual(json("samePalaceActions(state,a)"),['summon']);
  assert.equal(run('joinFaction(f)'),false);
});

test('旧称重名不带来死讯、处分、好感或归系。官女子入册，纯关系账与冒名宫人不入册',()=>{
  const {run,json}=setup();
  run(`nb.name=na.name='林修仪';nc.rank='官女子';
    state.npcs.宫婢={rank:'宫女',servant:{},name:'旧日的赵妃'};
    relation('林修仪',78,'好感','已故');relation('某贵妃',70);relation('江月',44);
    const f=group(a,['林修仪']);f.attitude='盟友'`);
  assert.deepEqual(json("[courtNpcKey(state,'林修仪'),npcStoryExit(state,a),npcStoryExit(state,b),layoutRelation(state,b).value]"),['','','',0]);
  assert.deepEqual(json("palaceConsortIds(state).sort()"),json("[a,b,c].sort()"));
  assert.deepEqual(json("[mlFanRivals(state).includes(b),factionLeaderCandidates(state),unaffiliatedConsortWith(state,40)]"),[true,['江旧称'],'江旧称']);
  run("relation(a,55,'好感','已故');relation('赵宁',81,'好感','禁足中')");
  assert.deepEqual(json("[npcStoryExit(state,a),npcStoryExit(state,b),mlFanActiveOf(state,b,nb)]"),['已故','',false]);
  run("relation('赵宁',81,'好感','听说别人被禁足，曾劝她出宫散心。')");
  assert.equal(run('mlFanActiveOf(state,b,nb)'),true);
});

test('入系、自立与派系行动只认仍在宫中、身份有效的本人，旧账正数仇恨不作好感',()=>{
  const {run}=setup();
  run("relation('赵宁',90,'仇恨');relation(a);const f=group('林安');na.status='禁足两旬'");
  assert.equal(run('unaffiliatedConsortWith(state,40)'),null);
  assert.equal(run('joinFaction(f)'),false);
  assert.equal(run('activeFactionLeader(state,f)'),'');
  run("na.status='';f.members=['赵宁'];relation('赵宁');");
  assert.equal(run('unaffiliatedConsortWith(state,40)'),null);
  assert.equal(run('foundAutoFaction(b).ok'),false);
  run("f.defunct=true;na.left=true;nb.status='离宫为尼'");
  assert.equal(run('joinFaction(f)'),false);
  assert.equal(run('foundAutoFaction(b).ok'),false);
  run("nb.status='在宫';const u=autoFactionSync()");
  assert.equal(run('u.f.leader'),run('b'));
  assert.equal(run('u.f.members.includes(me.name)'),true);
});

test('暂时不可走动与尚未认识不让出位号，实际退场才腾空。旧中宫离宫后不能再占正一品',()=>{
  const {run}=setup();
  run(`state.courtTable=defaultCourtTable();state.courtTable.从三品.cap=2;
    na.status='禁足';na.known=false;const count=()=>courtCount(state,'从三品')`);
  assert.equal(run("courtVacant(state,'昭容')"),false);
  assert.equal(run("count()"),2);
  assert.equal(run("ordinaryVisitorAvailable(state,a,true)"),false);
  for(const field of ['left','dead']){
    run("na."+field+"=true");assert.equal(run('count()'),1);
    run("delete na."+field);assert.equal(run('count()'),2);
  }
  run("nb.rank=rankWithGrade('皇后');nb.status='禁足'");
  assert.equal(run("courtVacant(state,'皇后')"),false);
  run("nb.status='已离宫'");
  assert.equal(run("courtVacant(state,'皇后')"),true);
});

test('同一旬晋位审查只一次，普通阶与自定义品级各按本档梯次、空缺和实绩办理',()=>{
  for(const [mode,expected] of [['ordinary','美人'],['table','宝林'],['zero','美人'],['full','常在']]){
    const {run}=setup();
    run(`na.rank=rankWithGrade('常在');na.fear=1;na.favor=90;nb.fear=nc.fear=1`);
    if(mode!=='ordinary')run("state.courtTable=defaultCourtTable()");
    if(mode==='zero')run("state.courtTable.从六品.cap=0;nc.rank='正七品常在'");
    if(mode==='full')run("state.courtTable.从六品.cap=1");
    run("npcLifeRankReview();const first=na.rank;npcLifeRankReview()");
    assert.equal(run('rankTitleOf(first)'),expected,mode);
    assert.equal(run('na.rank===first'),true,mode);
  }
});
