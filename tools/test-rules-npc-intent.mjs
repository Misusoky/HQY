import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function start(){
  const f=fixture();
  f.run(`cleanStart();
    const [id,ally,other]=Object.keys(state.npcs).filter(k=>npcLifeEligible(k)&&rankTitleOf(state.npcs[k].rank)!=='皇后');
    const n=state.npcs[id],actor=()=>state.npcs[id];
    for(const who of [id,ally,other]){
      state.npcs[who].known=true;
      state.relationships[who]={type:'好感',value:who===id?18:who===ally?42:86};
    }
    state.turn=16;
    const startRow={npc:id,topic:'心愿',goal:'丈夫家中有人说争宠就会失宠，她要保住自己的差事',
      fact:'她把花局的名册送回宫中，请管事点清花盆。',next:'明日再请教种兰花的老匠人。'};
    const add=(o={})=>npcLifeApplyStep(id,{...startRow,...o});
    const active=()=>npcLayoutPurpose(state,id);
    const openBook=()=>{state.npcLife={turn:state.turn,slots:[id],slotRevisions:{[id]:actor().lifeArc?.rev||0},news:[]}};
    const stage=data=>{openBook();npcLifeStage([{...startRow,...data}])};
    const target={target:'player',purpose:'silver'};
  `);
  return f;
}

test('开局和年选目录保留个人牵挂，不把标签、对玩家的强行试探带入提示',()=>{
  const {run}=start();
  assert.equal(run("Object.keys(state.npcs).filter(id=>npcLifeEligible(id)).every(id=>!npcLayoutPurpose(state,id))"),true);
  assert.equal(run("Object.hasOwn(promptNpcHidden(state,id,n),'aimTags')"),false);
  assert.deepEqual(run(`Object.keys(NPC_INITIAL_AIMS).map(k=>{
    const d=npcInitialAim(k);return Array.isArray(d.aimTags)&&!!d.当前目标;
  }).join(',')`),'true,true,true');
  run('state.time.year=9;const newcomer=annualConsortIntake()');
  assert.equal(run("state.npcGoalCards[newcomer.name]===newcomer.hidden.当前目标"),true);
  assert.equal(run("npcInterests(state,newcomer.name).patron"),true);
  assert.equal(run("npcLayoutPurpose(state,newcomer.name)"),null);
});

test('对他宫的行动、否定、自保和长段回忆不会自动指定玩家，也不能凭关键词猜处罚',()=>{
  for(const [next,intent] of [
    ['明早只劝主控切莫再动追缴份银的念头。',null],
    ['她与掌事对账，另寻失落的凭据。',{target:'player',purpose:'silver'}],
    ['她想问问掌事，另寻失落的花样。',{target:'player',purpose:'silver'}],
    ['不准再有人挑拨主控。',{target:'npc-17',purpose:'bond'}],
    ['主控已经无意追究。',{target:'player',purpose:'constructor'}],
    ['再去争一争自己的位份。',{target:'self',purpose:'standing'}],
    ['明天替主控留意新进的人。',{target:'player',purpose:'health',ally:'不存在'}]
  ]){
    const {run}=start();
    assert.equal(run('add('+JSON.stringify({next,intent})+')'),true,next);
    assert.equal(run("active()"),null,next);
    if(intent?.target==='self')assert.equal(run("npcInterests(state,id).standing"),true);
    assert.equal(run("Object.hasOwn(promptNpcHidden(state,id,actor()),'当前目标')"),false);
  }
});

test('原旬原人原修订才收意向，选择的案由和目标独立，意向不能自己扣数或立案',()=>{
  const {run,json}=start();
  const cash=run("state.protagonist.silver");
  run(`openBook();const prompt=npcLifePrompt();stage({next:'明日想把主控名下那份例银划归花局。',intent:target});
    npcLifeResolve();npcLifeResolve();`);
  assert.match(run('prompt'),/target:"player"/);
  assert.deepEqual(json("active()"),{purpose:'silver',named:[],directed:true});
  assert.deepEqual(json('[state.protagonist.silver,actor().lifeArc.rev,state.schemes.length]'),[cash,1,0]);
  run(`state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  assert.equal(run('active()?.purpose'),'silver');
  run(`state.turn++;
    stage({next:'要在主控面前示弱，请主控念旧。',intent:{target:'self',purpose:'patron'},
      fact:'花局已收下名册，另请人记下这几日的花期。'});
    actor().lifeArc.rev++;npcLifeResolve();`);
  assert.equal(run("active()?.purpose"),'silver');
  run(`state.turn++;add({fact:'她亲自来对过原本，答应不再追问此事。',next:'',intent:target})`);
  assert.equal(run("active()"),null);
  assert.equal(run('npcCurrentAim(state,id)'),'');
  run('openBook()');
  assert.doesNotMatch(run('npcLifePrompt().split("候选与前情：").at(-1)'),/丈夫家中有人说/);
});

test('离间按同一名册同时核原人、亲疏和指向，退场后不改选交情更深的人',()=>{
  const {run,json}=start();
  const who=run('ally');
  run(`const shown=npcLifeName(ally);
    const intent={target:'player',purpose:'bond',ally};
    const next='明日要让主控与'+shown+'生出嫌隙。';`);
  for(const cmd of ["{...intent,ally:id}","{...intent,ally:other}","{...intent,ally:'皇帝'}","{...intent,ally:null}"]){
    assert.equal(run('npcLifeIntent(state,id,'+cmd+',next)'),null);
  }
  run("add({next,intent})");
  assert.deepEqual(json('responseGoal(state,id,"allotment",active())'),{purpose:'bond',ally:who});
  run('state.npcs[ally].dead=true');
  assert.equal(run('responseGoal(state,id,"allotment",active())'),null);
  assert.equal(run('layoutAllies(state,"player",id).includes(other)'),true);
});

test('旬末合写的新一步只交接确认过的见闻，不沿用旧目标或抄入私心',()=>{
  const {run,json}=start();
  run(`add({next:'明日想取回主控那份银。',intent:target});
    state.turn+=4;openBook();
    const page={turn:state.turn-1,size:1,rows:[{who:id,why:'再不敢争宠，另想办法贴补自家。',text:npcLifeName(id)+'在花房新添了两架兰。'}]};
    npcJournalStore(state,page,{});`);
  assert.equal(run('actor().lifeArc.observed'),run('page.rows[0].text'));
  assert.deepEqual(json('[active(),npcCurrentAim(state,id),actor().lifeArc.intent]'),[null,'',null]);
  assert.equal(run("npcJournalStore(state,page,{})"),0);
});

test('引述已结束的事情不抢占题材，捏造题材和重复回包不推进、不盖过已收的下一步',()=>{
  const {run}=start();
  assert.equal(run("add({topic:'查旧账',intent:target,next:'想索回主控那份银。'})"),false);
  assert.equal(run("add({topic:'技艺',goal:'账已对过，不再查账，学会种兰花要紧。',next:'想向花房的老师傅求教。'})"),true);
  assert.equal(run("add({next:'想索回主控那份银。',intent:target})"),false);
  assert.equal(run('active()'),null);
  assert.equal(run('actor().lifeArc.rev'),1);
});

test('见闻提到玩家不等于要来商量，确有商量意愿也不是来为难玩家',()=>{
  const {run}=start();
  run("state.pending=[];state.plots=[];state.npcMeets={[id]:1};state.relationships[id]={type:'好感',value:15}");
  run("add({observed:'江洄派人送还了花盆。'})");
  assert.notEqual(run("consortVisitReason(id)?.kind"),"business");
  run("add({fact:'她已问清花匠的住处，写好了一纸请帖。',next:'想找主控商议如何移栽。',intent:{target:'player',purpose:'consult'}})");
  assert.equal(run("consortVisitReason(id)?.kind"),'business');
  assert.equal(run("active()"),null);
});

test('高宠低位遇温和领袖时只按当前牵挂判断争势，旧目录可还原，续写否定不再沿用',()=>{
  const {run}=start();
  run(`state.protagonist.rank='正七品常在';state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:58};
    state.rankProg={};state.bedchamber={};state.schemes=[];
    state.npcs[id]={rank:'贵妃',name:id,favor:10,hidden:{当前目标:'扶持自己人',aimTags:['support']}};
    state.factions=[{name:'甲',leader:id,members:[],attitude:'中立'}];
    const stake=()=>sharedLayoutInterest(state,id)?.type;`);
  assert.equal(run("stake()"),'争势');
  assert.equal(run("delete actor().hidden.aimTags;stake()"),'争势');
  assert.equal(run("actor().lifeArc={rev:2,goal:'无意扶持自己人',next:'留在宫中赏花'};stake()"),undefined);
  assert.equal(run("actor().lifeArc=null;actor().hidden.aimTags=[];stake()"),undefined);
});
