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

test('玩家旧名席位与同名妃嫔各有归属，份例、盟友拜访、敌对记录和自立互不顶替',()=>{
  const {run,json}=setup();
  run(`nb.realName=me.name;nb.fear=73;na.fear=51;
    const f=group(a,[me.name,'player']);f.attitude='拉拢';relation(a,20);relation(b,61);
    state.schemes=[{who:b,stage:'发难',fireAt:xunSerial(state.time)}]`);
  assert.deepEqual(json("[factionPowerOf(f),protagonistFactionOf(state)===f,talkFactionMember(state,f,b),factionRelMix(f),factionHostileEvidence(f).near]"),
    [117,true,false,20,0]);
  assert.deepEqual(json("[...mlFanOwnSet(state)]"),['林旧称']);
  assert.deepEqual(json("[factionFreeAgent(state,b),unaffiliatedConsortWith(state,40),allyVisitEligible(state,b),supplyFaction(state,b)?.name||'',supplyHost(state)]"),
    [true,'赵旧称',false,'','赵旧称']);
  run("pruneFactionMembers(f,state);factionUpdateMembers(state,f,[c])");
  assert.deepEqual(json("[f.members,nb.faction||'',nc.faction,factionPowerOf(f)]"),[['江洄','江旧称'],'','榴花一系',179]);
  run("state.factions=[];const u=foundAutoFaction(b)");
  assert.deepEqual(json("[u.f.leader,u.f.members,u.f.power,protagonistFactionOf(state)===u.f]"),['赵旧称',['player'],139,true]);
  run("factionUpdateMembers(state,u.f,[]);state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.deepEqual(json("[protagonistFactionOf(state).members,protagonistFactionOf(state).power,compactState(state,'').factions[0].members]"),
    [['player'],139,['player']]);
  const html=run('UI.sheetFactions()');
  assert.match(html,/江洄（你）/);
  assert.match(html,/领袖 江洄 正三品妃/);
  assert.doesNotMatch(html,/player|赵旧称/);
});

test('自领旧档不把同名者当自己，领袖限制、派系回写和开场只认实际本人',()=>{
  const {run,json}=setup();
  run(`nb.realName=me.name;nb.profile={traits:['多疑']};na.fear=71;me.rankEpithet='宜';
    const f=group(me.name,[a]);f.player=true;f.attitude='盟友';
    const other={name:'晚晴一系',leader:b,members:[],attitude:'敌对',player:false};state.factions.push(other);
    ensureFactions(state);const F=()=>protagonistFactionOf(state);`);
  assert.deepEqual(json("[F().power,F().player,F().members,activeFactionLeader(state,F()),factionCanCollapse(F()),supplyHost(state)]"),
    [137,true,['林旧称'],'',false,'赵旧称']);
  assert.equal(run('talkFactionDestination(state,b)'),null);
  assert.equal(run("factionInScene(F().name,b,[{type:'quote',who:a,text:'引她的话'}])"),false);
  assert.equal(run("factionInScene(F().name,b,[{type:'say',who:a,text:'她亲自到场'}])"),true);
  assert.deepEqual(json("compactState(state,'').factions.map(f=>[f.leader,f.members])"),[['player',['林旧称']],['赵旧称',[]]]);
  assert.match(run("UI.sheetFactions()"),/领袖 江洄（你） 从三品宜昭仪/);
  run(`applyPatch({factions:{[me.name]:{members:[c]}}})`);
  assert.deepEqual(json("state.factions.map(f=>f.members)"),[['林旧称'],['江旧称']]);
  run("nb.dead=true;syncPalaceRoster(state,b)");
  assert.deepEqual(json("[state.factions[1].defunct,!!F().defunct,storyExitAliases(state).has(me.name),compactState(state,'').factions[0].leader]"),
    [true,false,false,'player']);
});

test('主角名与名册索引相同仍能加入对方，旧档读回不混同，成员晋过领袖才离系',()=>{
  const {run,json}=setup();
  run(`me.name=b;nb.fear=80;relation(b);const f=group(b);
      const mine=()=>protagonistFactionOf(state);`);
  assert.equal(run("mine()"),null);
  assert.equal(run("activeFactionLeader(state,f)"),'赵旧称');
  assert.equal(run("joinFaction(f)"),true);
  assert.deepEqual(json('[f.members,factionPowerOf(f),factionRelMix(f),factionSeats(state,f)]'),
    [['player'],146,65,['赵旧称','player']]);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.deepEqual(json("[mine().player,mine().leader,mine().power,mine().members]"),[false,'赵旧称',146,['player']]);
  run("state.protagonist.rank=rankWithGrade('贵妃');pruneFactionMembers(mine(),state)");
  assert.equal(run("mine()"),null);
  assert.equal(run("factionPowerOf(state.factions[0])"),80);
});

test('旧名册损坏，按派系补回人物时不把玩家席位变成陌生人',()=>{
  const {run,json}=setup();
  run(`state.npcs={};state.world={};state.relationships={};
    group(me.name,[a,'player']);state.factions.push({name:'春照一系',leader:b,members:[me.name,c]});
    state.npcGoalCards={};state.secrets=[];repairNpcRegistry(state)`);
  assert.deepEqual(json("[a,b,c,me.name,'player'].map(k=>Object.hasOwn(state.npcs,k))"),[true,true,true,false,false]);
});

test('两个妃嫔本名也相同，保留各自名册索引并单列本人',()=>{
  const {run,json}=setup();
  run("nb.realName=na.realName=me.name;const f=group(b,[a]);relation(b);joinFaction(f)");
  assert.deepEqual(json("[factionSeats(state,f),f.members,factionPowerOf(f)]"),[['赵旧称','林旧称','player'],['林旧称','player'],190]);
  assert.match(run("UI.sheetFactions()"),/江洄（你）/);
});

test('旧联署同时记录本系与另一位具名协办，只认已有任命，不给同名者席位、泄露邀约或绕过回避',()=>{
  const {run}=setup();
  run(`const f=group(a);f.player=true;relation(a,58);
    state.palaceOffice={name:'份例核查',staffing:'盟友分担',partner:{id:a,identity:na.realName}}`);
  assert.equal(run("officeCoSigner(state)"),'林旧称');
  assert.equal(run("factionHasNpc(state,f,a)||allyVisitEligible(state,a)"),false);
  assert.equal(run("officeCoSigner(state,{who:a})"),'');
  assert.equal(run("na.realName='同号新人';officeCoSigner(state)"),'');
  assert.equal(run("na.realName='林安';me.name=a;officeCoSigner(state)"),'');
  assert.equal(run("me.name='江洄';state=normalizeState(JSON.parse(JSON.stringify(state)));officeCoSigner(state)"),'林旧称');
  assert.equal(run("state.npcs[a].faction='另一系';officeCoSigner(state)"),'');
  assert.equal(run("state.npcs[a].faction='';state.factions[0].defunct=true;officeCoSigner(state)"),'');
});

test('原版后台审位按在册人数看贵妃与皇贵妃空缺。禁足、失势、未识均占位，废黜及离宫后才让出',()=>{
  for(const [from,to] of [['贤妃','贵妃'],['贵妃','皇贵妃']])for(const [tag,keeps] of [
    ['禁足中',true],['失势',true],['待罪',true],['',true],['废黜',false],['已废为庶人',false],['已离宫',false],['已故',false]
  ]){
    const {run}=setup();
    run(`na.rank=rankWithGrade('${from}');na.fear=1;na.favor=90;nb.fear=nc.fear=1;
      nb.rank=rankWithGrade('${to}');nb.status='${tag}';nb.known=false;
      const count=()=>courtCount(state,RANK_GRADE['${to}'])`);
    assert.equal(run('count()'),Number(keeps),to+tag);
    run('npcLifeRankReview();npcLifeRankReview()');
    assert.equal(run('rankTitleOf(na.rank)'),keeps?from:to,to+tag);
    assert.equal(run('count()'),1);
  }
});

test('皇后健康栏与诸人备注提及他人丧事、猜测令旨不动席。真废黜按在册状态收回宫室与职权',()=>{
  const {run,json}=setup();
  run(`na.rank=rankWithGrade('皇后');na.residence='椒房殿正殿';na.lifeArc.office='宴仪协理';na.known=true;
    na.health='为已故的兄长守丧，尚健';na.note='听说她可能被废黜。';nb.note='出宫在即，尚候准信。';
    state.courtTable=defaultCourtTable();state.gardenMeetWhom=a;na.spy={active:true};
    const top=()=>[occupyingQueen(state),courtCount(state,'正一品'),residenceLiving(state,a),npcVisitBlock(state,a)];`);
  assert.deepEqual(json('top()'),[run('a'),1,true,'']);
  assert.equal(run('mlFanActiveOf(state,b,nb)'),true);
  run("na.status='禁足两旬';syncPalaceRoster(state,a)");
  assert.deepEqual(json('top()'),[run('a'),1,true,'暂不见客']);
  run("na.status='废后';syncPalaceRoster(state,a)");
  assert.deepEqual(json('top()'),['',0,false,'此人已废黜，无法拜访']);
  assert.deepEqual(json('[na.spy.active,!!na.lifeArc.office,!!state.gardenMeetWhom]'),[false,false,false]);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.deepEqual(json('top()'),['',0,false,'此人已废黜，无法拜访']);
  assert.equal(run('state.npcs[a].dead'),undefined);
});

test('旧册缺晋降标记时，按现位更新复姓人物，拜访上下文和宫谱同称，引用往事和原索引不变',()=>{
  const {run,json}=setup();
  run(`const who='闻人贵人',lady=state.npcs[who]=peer(who,'闻人韶','贵嫔');
    me.rank=rankWithGrade('妃');
    const current=()=>[npcLifeName(who),dispName(who),sceneAddress(who).iCall,
      compactState(state,'请闻人贵嫔说两句').npcs[who].name,
      npcFocusIds('见闻人贵嫔',state).has(who),courtNpcKey(state,'闻人贵嫔'),UI.npcCard(who).role];
    const again=()=>state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  const expected=['闻人贵嫔','闻人贵嫔','闻人贵嫔','闻人贵嫔',true,'闻人贵人',run('lady.rank')];
  assert.deepEqual(json('current()'),expected);
  assert.equal(run("sceneNameNow('闻人贵人来了，当年还是闻人贵人。')"),'闻人贵嫔来了，当年还是闻人贵人。');
  run('again();again()');
  assert.deepEqual(json('current()'),expected);
  assert.equal(run("state.npcs[who].name"),'闻人贵人');
  assert.deepEqual(json("customActionPeople('闻人贵人')"),[]);
  assert.deepEqual(json("customActionPeople('闻人贵嫔')"),['闻人贵人']);
});
test('独立署名不从临时补名推断，原后位、复姓、自定义后位和名字中的位号字不截错',()=>{
  const {run,json}=setup();
  run(`const listed='李更衣',key='莫妃';
    state.npcs[key]=peer(listed,'','妃');
    state.npcs.皇后上官氏=peer('皇后上官氏','','贵嫔');
    state.npcs.周紫妃=peer('周紫妃','周紫妃','美人');
    const names=()=>[npcLifeName(key),npcLifeName('皇后上官氏'),npcLifeName('周紫妃')];
    const after=()=>{ensureNpcRealNames(state);return names()};`);
  assert.deepEqual(json('names()'),['李更衣','上官贵嫔','周紫妃']);
  assert.deepEqual(json('after()'),['李更衣','上官贵嫔','周紫妃']);
  run(`state.courtTable=defaultCourtTable();state.courtTable.正一品.names=['元后'];
    state.npcs.皇后上官氏=peer('皇后上官氏','上官秋水','皇后');`);
  assert.equal(run("npcLifeName('皇后上官氏')"),'元后上官氏');
});
