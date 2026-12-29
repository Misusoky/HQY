import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function court(){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};
    delete state.courtTable;
    const chief='卢妃',a='沈贵人',b='姜美人';
    const person=(name,rank,realName,hall='侧殿')=>({name,realName,rank:rankWithGrade(rank),known:true,
      residence:'玉堂殿'+hall,favor:30,fear:71,lifeArc:{},avatar:{}});
    state.npcs={皇帝:{name:'皇帝',rank:'皇帝'},[chief]:person(chief,'妃','卢满','正殿'),
      [a]:person(a,'贵人','沈锦遥'),[b]:person(b,'美人','姜小意')};
    state.protagonist.rank=rankWithGrade('贵人');
    state.world.residence=state.location='玉堂殿侧殿';
    state.world.mainPalace='玉堂殿';state.world.mainConsort=chief;
    state.world.residenceRegistry=true;state.world.factionLeaders=[];
    state.pending=[];state.relationships={皇帝:{type:'宠爱',value:40},[chief]:{type:'好感',value:50}};
    state.factions=[{name:'卢氏',leader:chief,members:[a],attitude:'观望'}];
    state.npcs[chief].faction=state.npcs[a].faction='卢氏';
    state.npcs[b].residence='长信宫侧殿';
    const roles=()=>{state.feastOffice={holder:chief,job:{host:chief,serial:xunSerial(state.time),lead:a,second:b}};
      state.npcs[chief].spy={active:true};state.npcs[chief].lifeArc.office='协理';
      state.socialVisits=[{turn:state.turn,from:'npc',who:chief,kind:'tea',status:'booked'}];state.gardenMeetWhom=chief};
    const validHalls=()=>residencePalaces(state).every(p=>{
      const people=residenceResidents(state,p);return people.filter(x=>x.hall==='正殿').length<=1&&people.filter(x=>x.hall!=='正殿').length<=2});
    const normalize=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    syncPalaceRoster(state);`);
  return f;
}

test('主位晋降立即重排正侧殿，旧居、同宫权限和掌宴资格同步，读档不再迁一次',()=>{
  const {run}=court();
  assert.equal(run("samePalaceActions(state,chief).includes('respect')"),true);
  run("roles();npcLifeSetRank(chief,'贵人','降')");
  assert.equal(run("residenceParts(state,residenceOf(state,chief)).hall"),'侧殿');
  assert.equal(run("state.feastOffice.holder===FEAST_OFFICE"),true);
  assert.equal(run("state.world.mainConsort"),'');
  assert.equal(run("state.factions[0].defunct"),true);
  assert.equal(run('validHalls()'),true);
  run("npcLifeSetRank(a,'嫔','晋')");
  assert.equal(run("state.world.mainConsort"),'沈贵人');
  assert.equal(run("residenceOf(state,a)"),'玉堂殿正殿');
  assert.equal(run("samePalaceActions(state,a).includes('shelter')"),true);
  run("const address=residenceOf(state,chief),moves=state.chronicle.length;normalize()");
  assert.equal(run('residenceOf(state,chief)===address&&state.chronicle.length===moves&&validHalls()'),true);
});

test('预定事件不等于退场，实际退场后取消在任与未赴邀约，旧案历史保留',()=>{
  const {run,json}=court();
  run(`roles();state.npcs[chief].secretFormulaEffects={death:{due:state.turn+1}};
    const priorName=npcLifeName(chief);normalize()`);
  assert.equal(run('npcLifeEligible(chief)'),true);
  assert.equal(run('state.world.mainConsort'),'卢妃');
  run("state.turn++;tickHiddenFormulaEffects();tickHiddenFormulaEffects()");
  assert.deepEqual(json('[npcStoryExit(state,chief),state.world.mainConsort,state.npcs[chief].spy.active,state.socialVisits[0].status]'),
    ['已故','',false,'cancelled']);
  assert.equal(run("state.npcLife.news.filter(x=>x.kind==='身故').length"),1);
  run("state.npcs[chief].spy.active=true;state.feastOffice.holder=chief;normalize()");
  assert.equal(run('state.npcs[chief].spy.active'),false);
  assert.equal(run('state.feastOffice.holder===FEAST_OFFICE'),true);
  assert.equal(run('state.npcs[chief].lifeArc.office'),undefined);
  assert.equal(run('state.npcLife.news.some(x=>x.text.includes(priorName))'),true);
});

test('冷宫成员、跨派领袖和主控不能被回包加入，瓦解不能复活，别名不重复计数',()=>{
  const {run,json}=court();
  run(`state.factions.push({name:'另一系',leader:b,members:[]});
    applyPatch({factions:{卢氏:{members:[a,'沈锦遥',b,'姜小意',state.protagonist.name,'皇帝']}}});`);
  assert.deepEqual(json('state.factions[0].members'),['沈贵人']);
  run("applyCourtDisposition({npc:a,level:3});applyPatch({factions:{卢氏:{members:[a]}}})");
  assert.equal(run('state.factions[0].members.length'),0);
  assert.equal(run('factionPowerOf(state.factions[0])'),71);
  run("applyCourtDisposition({npc:chief,level:3});applyPatch({factions:{卢氏:{defunct:false,step:'旧事重提'}}})");
  assert.equal(run("state.factions[0].defunct&&!state.factions[0].step"),true);
  assert.equal(run("state.world.mainConsort"),'');
});

test('登门按当时宫室扣费，同宫请安与求助均为五点，迁居后恢复跨宫拜访',()=>{
  const {run,json}=court();
  run(`phase='FOCUS_SELECT';UI.closeSheet=()=>{};const visits=[];
    Game.round1=(msg,focus,cost,opts)=>visits.push([opts.visitId,cost,opts.visitWhere||null]);
    Game.visitNpc(chief);Game.visitNpc(chief,'respect');Game.visitNpc(chief,'shelter');
    Game.visitNpc(a);Game.visitNpc(b);
    state.energy=4;Game.visitNpc(chief);Game.visitNpc(a);
    state.energy=100;state.npcs[a].residence='长信宫侧殿';Game.visitNpc(a);`);
  assert.deepEqual(json('visits'),[
    ['卢妃',5,null],['卢妃',5,'玉堂殿正殿'],['卢妃',5,'玉堂殿正殿'],
    ['沈贵人',5,null],['姜美人',20,null],['沈贵人',20,null]]);
});

test('后宫公开当差人员可查可访，私属与已遣宫人不混入，冷宫留在现役名册之后',()=>{
  const {run}=court();
  run(`Object.assign(state.npcs,{
      惠贞:{rank:'宫女',known:true,servant:{role:'maid',job:'守门'}},
      迎夏:{rank:'宫女',known:true,servant:{role:'maid',status:'已遣出'}},
      岑太医:{name:'岑太医',rank:'太医'},丘侍卫:{name:'丘侍卫',known:true,rank:'侍卫'}});
    state.servantIds=['惠贞'];state.npcs[b].status='冷宫幽禁';`);
  const page=run('UI.sheetNpcs()');
  assert.match(page,/其他宫人（2）[\s\S]*岑太医[\s\S]*丘侍卫[\s\S]*冷宫（1）/);
  assert.doesNotMatch(page,/惠贞|迎夏/);
  assert.match(run("UI.sheetNpcDetail('岑太医')"),/拜访/);
  assert.doesNotMatch(run("UI.sheetNpcDetail(b)"),/拜访 · 精力/);
});

test('大事记缺页或带旧沿革标记时不借静态样本。旧样本仍可查原事，首条新纪事不会抹去旧事',()=>{
  const {run,json}=fixture();
  run(`const again=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const old=()=>UI.sheetChronicle().includes('云麾将军崔家嫡女');
    state=JSON.parse(JSON.stringify(DEFAULT_SAVE));state.location='御花园';again();`);
  assert.deepEqual(json('[old(),state.world.residence,Game.homeLocation(),state.location]'),[true,'披香殿侧殿','披香殿侧殿','御花园']);
  run("chronicleAdd('当面托付妥当。');again()");
  assert.equal(run("old()&&UI.sheetChronicle().includes('当面托付妥当。')"),true);
  for(const change of ["state.protagonist.name='陈清'","state.world.emperor.name='陆珏'","state.time.era='瑞和'","state.saveVersion='web-2'"]){
    run(`state=JSON.parse(JSON.stringify(DEFAULT_SAVE));${change};state.chronicleLegacy=true;again()`);
    assert.deepEqual(json('[old(),!!state.chronicleLegacy,Game.homeLocation()]'),[false,false,''],change);
    run("chronicleAdd('皇后赐茶。');again()");
    assert.deepEqual(json("[old(),UI.sheetChronicle().includes('皇后赐茶。')]"),[false,true],change);
  }
});
test('旧档不能凭旁人迁宫、传闻、在外地点和未读公报给玩家安置宫室',()=>{
  const {run,json}=fixture();
  run(`syncActionState=()=>true;
    const lost=()=>{cleanStart();delete state.world.residence;delete state.world.mainPalace;state.location='椒房殿侧殿';
      state.chronicle=undefined;state.chronicleLegacy=true;state.lastNode='吴贵人迁居椒房殿侧殿。';
      state.recentConfirmedFacts=['说是你有意迁居流霞阁侧殿。']};
    const again=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));lost();again();`);
  assert.deepEqual(json("[Game.homeLocation(),UI.sheetChronicle().includes('崔家嫡女'),state.location]"),['',false,'椒房殿侧殿']);
  run("Game.backHome();again()");
  assert.equal(run("state.location"),'本宫住处');
  run(`lost();state.chronicle=[{text:'赐居：吴贵人由椒房殿侧殿迁居明华宫侧殿。'},
    {text:'迁宫：你迁居明华宫侧殿。',pendingBulletin:'unread'},{text:'传闻你迁居玉堂殿侧殿。'}];again()`);
  assert.equal(run('Game.homeLocation()'),'');
});
test('旧档只按本人初封或最后一次完整迁宫回执恢复并核宫室容量，有名册时始终服从当前名册',()=>{
  const {run,json}=fixture();
  run(`cleanStart();state.location='御花园';const start=state.world.residence;
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const forget=()=>{delete state.world.residence;delete state.world.mainPalace};
    forget();reload()`);
  assert.equal(run('Game.homeLocation()'),run('start'));
  run(`const palace=residenceOptions(state,'player').find(name=>name!==state.world.mainPalace);
    const receipt=residenceApply(state,'player',palace,{reason:'赐居'});
    const actual=state.world.residence;
    state.chronicle.push({text:'迁宫：吴贵人迁居椒房殿侧殿。'});forget();reload();reload()`);
  assert.ok(run('receipt&&actual!==start'));
  assert.deepEqual(json('[Game.homeLocation(),state.location,state.world.mainPalace]'),json("[actual,'御花园',palace]"));
  run("state.chronicle.push({text:'迁宫：你迁居'+start+'。'});reload()");
  assert.equal(run('Game.homeLocation()'),run('actual'));
});
