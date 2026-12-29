import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function records(){
  const env=fixture();
  env.run(`cleanStart();state.turn=21;
    const [one,two,other]=Object.keys(state.npcs).filter(id=>npcLifeEligible(id)&&rankTitleOf(state.npcs[id].rank)!=='皇后');
    const n=id=>state.npcs[id],arc=id=>n(id).lifeArc;
    for(const id of [one,two,other]){n(id).lifeArc={};n(id).favor=42}
    const queen=occupyingQueen(state),office='苑囿照料';
    const job=(id=one,issuer='皇帝')=>{
      const basis=npcLifeName(issuer)+'将苑囿照料交给'+npcLifeName(id)+'主理';
      return {npc:id,topic:'技艺',goal:'重植御苑里的旧树',fact:basis+'，她接了花册。',issuer,office,
        effect:'得差',result:'已授任',basis};
    };
    const release={npc:one,topic:'宫礼',goal:'请人暂接旧差',fact:'她交还了苑囿照料的差事，留下一本手记。',effect:'失差',office,
      result:'已卸任',basis:'交还了苑囿照料的差事'};
    const merit={npc:one,topic:'信义',goal:'替邻宫解围',fact:'她救回了落水的宫女，管事逐一核对了人证。',effect:'立功',result:'成果已核',
      basis:'救回了落水的宫女，管事逐一核对了人证'};
    const fault={npc:one,topic:'营生',goal:'退还多余用料',fact:'库房查实私取三匹绢，附上原账呈报中宫。',effect:'呈报过失',
      result:'查实已呈',basis:'库房查实私取三匹绢，附上原账呈报中宫'};
    function start(ids=[one]){
      state.npcLife={turn:state.turn,slots:ids,slotRevisions:Object.fromEntries(ids.map(id=>[id,arc(id)?.rev||0])),
        news:[],reviewed:state.turn};return npcLifePrompt();
    }
    function take(rows){npcLifeStage(rows);npcLifeResolve();npcLifeResolve()}
    const apply=row=>npcLifeApplyStep(row.npc,row);
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    start();`);
  return env;
}

test('得差须实授、有本人接手的空缺、存活的有权者与对应事实，直到结算仍再验一次',()=>{
  for(const [expected,change] of [
    [true,''],[false,'n(two).lifeArc.office=office'],[false,"n(one).courtOfficeBar=true"],
    [false,"n('皇帝').dead=true"],[false,"state.emperor.absence={reason:'出巡'}"]
  ]){
    const {run}=records();
    run("npcLifeStage([job()]);"+change+";npcLifeResolve();npcLifeResolve()");
    assert.equal(run('arc(one).office===office'),expected,change);
    assert.equal(run('arc(one).credits?.length||0'),Number(expected),change);
    assert.equal(run("state.npcLife.news.filter(r=>r.kind==='差事').length"),Number(expected),change);
    if(expected){
      assert.equal(run("arc(one).ledger.at(-1).issuer"),'皇帝');
      assert.equal(run("arc(one).ledger.at(-1).basis"),run('job().basis'));
    }
  }
});
test('同旬两人不能各领一次相同差事，原差可依实据卸任，重读不重记功',()=>{
  const {run}=records();
  run('start([one,two]);npcLifeStage([job(),job(two,queen)]);reload();npcLifeResolve();reload();npcLifeResolve()');
  assert.equal(run('arc(one).office'),run('office'));
  assert.equal(run('arc(two).office'),undefined);
  assert.equal(run('arc(one).credits.length'),1);
  assert.equal(run('state.npcLife.news.length'),1);
  assert.equal(run("state.turn++;apply({...release,office:'女学讲授'})"),false);
  assert.equal(run("apply({...release,office:undefined})"),false);
  assert.equal(run("apply({...release,result:'请求卸任'})"),false);
  assert.equal(run('arc(one).office'),run('office'));
  assert.equal(run('apply(release)'),true);
  assert.equal(run('arc(one).office'),undefined);
  assert.equal(run('apply(release)'),false);
  assert.equal(run('state.npcLife.news.length'),2);
  assert.equal(run('apply(job(two,queen))'),true);
});

test('只凭六字依据、传闻、无权授差、自授、错引和非当前差事均不改变暗账',()=>{
  const {run}=records();
  for(const row of ["job(one,two)","job(one,one)","{...job(),issuer:'player'}","{...job(),issuer:undefined}",
    "{...job(),office:'宫册校勘'}","{...job(),result:'商议'}","{...merit,basis:'上回帮过御前的人'}",
    "{...fault,result:'转述'}","{...fault,result:undefined}","{...fault,basis:'听闻她素来做事不周到'}",
    "{...release}","{...merit,effect:'constructor'}","{...job(),issuer:'太后'}"]){
    assert.equal(run('apply('+row+')'),false,row);
  }
  assert.deepEqual(run('JSON.stringify(arc(one))'),'{}');
  assert.equal(run('n(one).favor'),42);
});

test('提案等待收场时，同名换人、改品和迁居只影响相关条目，原人原职读档仍能接办',()=>{
  for(const change of ["state.npcs[one]=JSON.parse(JSON.stringify(n(one)))","n(one).rank=rankWithGrade('贵妃')",
    "n(one).residence='新居东殿'","arc(one).office='宫册校勘'"]){
    const {run}=records();
    run("start([one,two]);const a=job(),b={...merit,npc:two};"+change+";take([a,b])");
    assert.notEqual(run('arc(one).office'),run('office'),change);
    assert.equal(run('arc(one).touched'),undefined,change);
    assert.equal(run('arc(two).credits.length'),1,change);
  }
});
test('同案分步核实只算一份功，过失按原冷却与原处分执行，同一事实跨旬不再罚',()=>{
  const {run}=records();
  run("apply({...merit,next:'明日交接手书'});state.turn++;apply({...merit,fact:'宫人清点了随身物件，复核后交还原主。',basis:'复核后交还原主'})");
  assert.equal(run('arc(one).credits.length'),1);
  assert.equal(run("state.turn++;apply(fault)"),true);
  assert.equal(run('n(one).favor'),36);
  assert.equal(run('arc(one).penaltyUntil-state.turn'),2);
  run("state.turn++;apply({...fault,topic:'宫人',fact:'库房查实私取一支金钗，附上单据呈报中宫。',basis:'查实私取一支金钗，附上单据呈报中宫'})");
  assert.equal(run("arc(one).censures.length"),1);
  assert.equal(run("state.turn+=4;reload();apply({...fault,topic:'恩情'})"),false);
  assert.equal(run('n(one).favor'),36);
});
test('普通站的眼线与会面只读获准亲见的原文，不能转述私心或杜撰的观察',()=>{
  for(const [scope,seen,allow] of [['private','她搬来两株新兰。',false],['visible','她搬来两株新兰。',true],['visible','她已迁到正殿。',false]]){
    const {run}=records();
    assert.equal(run(`apply({npc:one,topic:'心愿',goal:'给母亲留一盆花',fact:'她搬来两株新兰。',visibility:'${scope}',
      observed:'${seen}',next:'另找新盆栽种',meeting:'檐下摆着两株兰花。'})`),true);
    assert.equal(run('!!npcLifeObservation(n(one))'),allow);
    assert.equal(run('!!npcLifeMeeting(one)'),allow);
  }
});

test('正文写的受任人或出手人是别人，不能用另一个名册键领差、结交或改记人情',()=>{
  const {run}=records();
  assert.equal(run("apply({...job(one),npc:two})"),false);
  assert.equal(run("apply({...job(one,queen),issuer:'皇帝'})"),false);
  run(`const step={npc:one,topic:'信义',goal:'还旧情',fact:npcLifeName(one)+'替'+npcLifeName(two)+'找回了走失的白猫。',
    others:[other],with:other,effect:'相助'};`);
  assert.equal(run('apply(step)'),false);
  assert.equal(run('apply({...step,others:[two,two],with:two})'),false);
  assert.equal(run('apply({...step,others:[two],with:two})'),true);
  assert.equal(run("PalaceBonds.pair(state,one,two).events.length"),1);
  assert.ok(!run("PalaceBonds.pair(state,one,other)"));
});
test('预取到暂存及暂存到结账之间更换授者、修订提案或跨旬都不能套用旧稿',()=>{
  for(const when of ['before','after']){
    const {run}=records();
    run(`const grant=job(one,queen);const change=()=>state.npcs[queen]=JSON.parse(JSON.stringify(n(queen)));
      if('${when}'==='before')change();npcLifeStage([grant]);if('${when}'==='after')change();npcLifeResolve()`);
    assert.equal(run('arc(one).office'),undefined);
    assert.equal(run('state.npcLife.news.length'),0);
  }
  const {run}=records();
  run("const data=job();npcLifeStage([data]);Object.assign(data,fault);npcLifeResolve()");
  assert.equal(run('arc(one).office'),run('office'));
  assert.equal(run('n(one).favor'),42);
  run("state.turn++;start();npcLifeStage([release]);state.npcLife.turn=++state.turn;npcLifeResolve()");
  assert.equal(run('arc(one).office'),run('office'));
});
test('旧目标只能依存档键或唯一的人名取回，同名时不截取别人的心愿',()=>{
  const {run}=records();
  run(`n(one).realName=n(two).realName='程沅';
    delete n(one).hidden;delete n(two).hidden;
    state.npcGoalCards={程沅:'想学箫',[two]:'想学琴'};`);
  assert.equal(run('npcCurrentAim(state,one)'),'');
  assert.equal(run('npcCurrentAim(state,two)'),'想学琴');
  assert.equal(run("n(two).realName='程兰';npcCurrentAim(state,one)"),'想学箫');
});
