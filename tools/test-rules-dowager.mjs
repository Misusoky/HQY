import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function palace(seed){
  const f=fixture(seed);
  f.run(`cleanStart();state.turn=19;state.chronicle=[];
    const d='太后',title='太后周氏',stance='希望门下少树敌',active=title+'在世，'+stance;
    state.world.dowager={title,health:'尚健',stance};
    state.npcs[d]={name:d,rank:d,known:true,hidden:{健康:'尚健'},profile:{traits:['爱静']}};
    state.relationships[d]={type:'好感',value:60};
    state.gardenMeetWhom=d;state.recentConfirmedFacts=[active,'入宫时曾在外殿见到太后。'];
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const targets=()=>[npcStoryExit(state,d),dowagerCanReceive(state),dialogueGiftAlive(state,d),
      courtItemTargets(state,'择人').includes(d),!!npcSpyTerms(d),UI.sheetNpcs().includes('皇帝与太后')];
    const other=palaceConsortIds(state).find(id=>npcLifeEligible(id));
    const pool=(id=other)=>COURT_INTEL_TRIVIAL.map((_,i)=>spyIncident(state,id,i));
    const receipts=id=>pool(id).map(r=>[r.report,r.quote,r.lead].join('|')).join('~');`);
  return f;
}
const alive=['',true,true,true,true,true],dead=['已故',false,false,false,false,false];

test('太后谈先帝、亲眷及辟谣不离场。信息卡、物件、眼线、名册和御园仍认同一个人',()=>{
  const {run,json}=palace();
  for(const text of ['先帝驾崩后，每月静修。','族中已故亲眷的忌日将近。','想念去世的父亲。','旁人说太后薨逝，当日便已辟谣。','太后身故与否，哪能听市井之言。','她听人转述：太后薨逝。','先帝旧事，已故；遗物尚存。']){
    run(`delete state.dowagerObituary;
      state.npcs[d].note=state.relationships[d].note=${JSON.stringify(text)};
      state.chronicle.push({time:fmtTime(),text:state.npcs[d].note});reload()`);
    assert.deepEqual(json('targets()'),alive,text);
    assert.equal(run('Game._gardenMeetPick()'),'太后');
    assert.equal(run('compactState(state,"").world.dowager.title'),run('title'));
    assert.equal(run('dowagerContinuityBrief(state)'),'');
  }
  run("state.chronicle.push({time:fmtTime(),text:'太后已故。'});reload()");
  assert.deepEqual(json('targets()'),alive,'完成迁移后不再从新增纪事推断');
});

test('在册标志、独立状态、旧讣告与空缺档停用当下入口。原来的史实和生前活动不抹除',()=>{
  for(const edit of [
    'state.npcs[d].dead=true','state.npcs[d].alive=false',"state.npcs[d].lifeArc={dead:true}",
    "state.npcs[d].status='已故'","state.npcs[d].note='已故。'","state.npcs[d].hidden.健康='病故'",
    "state.relationships[d].note='已故'","state.relationships[title]={state:'薨逝'}","state.world.dowager.health='崩逝'",
    "delete state.dowagerObituary;state.chronicle=[{time:fmtTime(),text:'皇太后娘娘已薨逝。'}]",
    "delete state.dowagerObituary;state.chronicle=['太后已故。']",'state.world.dowager=false','state.world.dowager=null'
  ]){
    const {run,json}=palace();
    run(`${edit};reload();reload()`);
    assert.deepEqual(json('targets()'),dead,edit);
    assert.equal(run('state.gardenMeetWhom'),null,edit);
    assert.equal(run('compactState(state,"").world.dowager'),null,edit);
    assert.equal(run("storyExitAliases(state).get(title)"),'已故',edit);
    assert.deepEqual(json("storyFactsKnownTo(state,other)"),['入宫时曾在外殿见到太后。'],edit);
    assert.match(run('dowagerContinuityBrief(state)'),/不在世/,edit);
    if(edit.includes('皇太后娘娘'))assert.equal(run('dowagerUnavailable(state).since'),run('xunSerial(state.time)'));
  }
});
test('旧档仅凭正式讣告日期修正其后的海棠近况。新旧两次读取不重修早先的真见闻',()=>{
  const {run,json}=palace();
  run(`const story=npcLifeFixed('crabapple'),field=Object.keys(story.withoutDowager).find(k=>typeof story[k]==='string'&&story[k].includes('太后'));
    const line=story[field],revised=story.withoutDowager[field],stamp=xunSerial(state.time);
    if(!line||!revised)throw Error('缺少可变近况');
    state.npcs[other].activityByXun={[stamp-1]:[{text:line,src:'眼线'}],[stamp]:[{text:line,src:'眼线'}]};
    delete state.dowagerObituary;
    state.chronicle=[{time:fmtTime(),text:'太后驾崩。'}];reload();reload()`);
  assert.deepEqual(json('Object.values(state.npcs[other].activityByXun).flat().map(r=>r.text)'),json('[line,revised]'));
  assert.equal(run("state.chronicle[0].text"),'太后驾崩。');
});
test('三十类眼线按原序同级轮换。太后不在或正是被查人时不让她收自己的礼，新人不会由已故者引见',()=>{
  const {run,json}=palace();
  const original=json('pool().map(r=>[r.kind,r.level])');
  assert.equal(original.length,30);
  assert.match(run('receipts()'),/太后/);
  assert.doesNotMatch(run('receipts(d)'),/太后/);
  run(`state.world.dowager=null;delete state.npcs[d];delete state.relationships[d];reload()`);
  assert.deepEqual(json('pool().map(r=>[r.kind,r.level])'),original);
  assert.doesNotMatch(run('receipts()'),/太后/);
  run(`const oldSet=new Set(Object.keys(state.npcs));for(let i=0;i<15;i++){state.time.year++;annualConsortIntake()}`);
  assert.equal(run('Object.keys(state.npcs).filter(id=>!oldSet.has(id)).length'),15);
  assert.doesNotMatch(run('Object.entries(state.npcs).filter(([id])=>!oldSet.has(id)).map(([,n])=>n.emperorStory).join()'),/太后/);
});

test('妃嫔性情不生成侍疾或显赫家世。已离宫的关键宫人不留在压缩数据，原始名册仍在',()=>{
  for(const seed of [7,42,70,152,247,1157]){
    const {run,json}=palace(seed);
    assert.doesNotMatch(run("palaceConsortIds(state).map(id=>state.npcs[id].emperorStory).join()"),/侍过帝|十里红妆|母家势大/);
    run('const key=state.world.keyServants[1];state.npcs[key].left=true;reload()');
    assert.deepEqual(json("[state.world.keyServants.includes(key),compactState(state,'').world.keyServants.includes(key)]"),[true,false]);
  }
});
