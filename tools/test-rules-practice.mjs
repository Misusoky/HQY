import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function practice(){
  const f=fixture();
  f.run("cleanStart();state.energy=80;state.protagonist.skills=Object.fromEntries(SKILL_POOL.map(k=>[CR_SKILLNAME[k],19]));");
  f.run([
    "const results=[],messages=[],sessions=[];toast=x=>messages.push(x);",
    "Object.assign(UI,{updateStatusbar(){},closeSheet(){},renderSheet(){},flashDeltas(){},actResult(...args){results.push(args)}});",
    "syncActionState=()=>{};Math.random=()=>0;",
    "function open(kind,opt){let done,fail;const job={kind,opt,closed:0,close(){this.closed++},",
    "result:new Promise((resolve,reject)=>{done=resolve;fail=reject}),done,fail};sessions.push(job);return job}",
    "const StudioPractice={has:k=>['骑射','医术','莳花','画','舞','歌'].includes(k),open,bonus:(k,r,m)=>r?.arts===k&&r.solved?m:0},",
    "ArtsPractice={open},GoPuzzle={open:()=>open('棋')},Embroidery={open:o=>open('女红',o),practiceBonus:r=>r?.coverage>=.90?1:0},",
    "IncenseDial={open:o=>open('香道',o)};",
    "const start=(k,mode='solo',id)=>{selSkill=k;return k==='骑射'?Game.horseTrain():Game.practiceSkill(mode,id)};",
    "const end=(result,i=-1)=>sessions.at(i).done(result),success=k=>({arts:k,solved:true}),",
    "value=k=>state.protagonist.skills[skillKeyIn(state.protagonist.skills,k)],",
    "summary=()=>[phase,state.energy,results.length,sessions.length,history.length];",
    "const addTeacher=(id,level,bond)=>{state.npcs[id]={name:id,realName:id+'氏',known:true,rank:'正三品嫔',",
    "skills:{琴艺:level},skillIntel:{琴艺:{src:'听说'}}};state.relationships[id]={type:'好感',value:bond}};"
  ].join('\n'));
  return f;
}

test('十艺和骑射走各自小游戏。连点只开一局，奖励、慧心、功课和气血按实际跨槛落一次',async()=>{
  for(const k of ['琴','棋','书','画','歌','舞','女红','医术','莳花','香道','骑射']){
    const {run,json}=practice();
    run("const art='"+k+"';state.wisdomPractice={[art]:19};const pendingRun=start(art);start(art)");
    assert.deepEqual(json("summary()"),['RESOLVING',80,0,1,0],k);
    assert.equal(run('sessions[0].kind'),k);
    run("end(art==='女红'?{coverage:.9}:art==='香道'?[]:success(art))");
    await run('pendingRun');
    assert.deepEqual(json("summary()"),['FOCUS_SELECT',k==='骑射'?60:65,1,1,1],k);
    assert.equal(run('sessions[0].closed'),1);
    assert.equal(run('value(art)'),k==='香道'?20:k==='骑射'?22:21,k);
    assert.equal(run('wisdomOf(state)'),61);
    if(k==='骑射')assert.deepEqual(json('[state.protagonist.attributes.体质,state.protagonist.constitutionBase]'),[66,66]);
    else assert.equal(run('state.skillWorks[CR_SKILLNAME[art]].progress'),1,k);
  }
});

test('取消、跳过与报错分别处理。只跳过仍结算本次实练，报错原样抛回且恢复操作',async()=>{
  const {run,json}=practice();
  const cancel=run("start('棋')");run("end(null)");await cancel;
  assert.deepEqual(json("summary()"),['FOCUS_SELECT',80,0,1,0]);
  const skip=run("start('琴')");run("end({arts:'琴',solved:false})");await skip;
  assert.deepEqual(json("summary()"),['FOCUS_SELECT',65,1,2,1]);
  assert.equal(run("value('琴')"),20);
  const failed=run("start('骑射')");run("sessions.at(-1).fail(Error('窗口异常'))");
  await assert.rejects(failed,/窗口异常/);
  assert.deepEqual(json("summary()"),['FOCUS_SELECT',65,1,3,1]);
  assert.equal(run("sessions.every(s=>s.closed===1)"),true);
});

test('同一档撤回、重新进入、旧局慢回、切档都不跨窗结算',async()=>{
  for(const k of ['骑射','女红','棋','香道','歌','琴']){
    const {run,json}=practice();
    const old=run("const art='"+k+"';start(art)");
    const next=run("cancelInFlight();phase='FOCUS_SELECT';start(art)");
    await old;
    run("end(success(art),0)");
    assert.deepEqual(json("summary()"),['RESOLVING',80,0,2,0]);
    assert.deepEqual(json("sessions.map(j=>j.closed)"),[1,0]);
    run("cleanStart();state.energy=75;end(success(art))");await next;
    assert.deepEqual(json("summary()"),['FOCUS_SELECT',75,0,2,0]);
  }
});

test('陪练以选中的实际人为准。婉拒只按独练，承领才欠人情。不允许换人、失联和过期情报',async()=>{
  const gates=practice();
  gates.run("addTeacher('容嫔',30,20)");
  assert.equal(gates.run("practiceTeacherFor('琴')?.bond"),20);
  assert.equal(gates.run("state.npcs.容嫔.skillIntel={};practiceTeacherFor('琴')?.id"),'容嫔');
  assert.equal(gates.run("state.protagonist.skills.药理=58;craftSkillValue('药')"),58);
  assert.equal(gates.run("state.relationships.容嫔.value=29;practiceTeacherFor('琴')?.id"),'容嫔');
  assert.equal(gates.run("state.protagonist.skills.琴艺=30;practiceTeacherFor('琴')"),null);
  for(const ok of [true,false]){
    const {run,json}=practice();
    const pending=run("addTeacher('容嫔',60,35);addTeacher('乔嫔',80,70);start('琴','teacher','容嫔')");
    run("Math.random=()=>"+(ok?0:0.99)+";end({arts:'琴',solved:false})");await pending;
    assert.deepEqual(json("[value('琴'),state.energy,state.pending.filter(x=>pendText(x).includes('容嫔氏')).length]"),[ok?22:21,65,ok?1:0]);
    assert.match(run("results[0][1]"),/容嫔氏/);
  }
  for(const change of ['n.dead=true','n.left=true',"n.status='禁足'",'n.known=false','n.skills={琴艺:0}',
    'n.skills.琴艺=29','state.relationships.容嫔.value=SKILL_PRACTICE_BOND-1','state.npcs.容嫔={...n}']){
    const {run,json}=practice();
    const pending=run("addTeacher('容嫔',30,30);const n=state.npcs.容嫔;start('琴','teacher','容嫔')");
    run("addTeacher('乔嫔',80,70);"+change+";end(success('琴'))");await pending;
    assert.deepEqual(json("summary()"),['FOCUS_SELECT',80,0,1,0],change);
  }
});

test('原书、原技能、所点练法与耗费都须有效。谱册归还、精力变化和跨旬不偷扣',async()=>{
  for(const change of ["libState(state).borrowed=null","state.turn++","selSkill='棋'","state.energy=8",
    "state.craft={quietTurn:state.turn,quietDiscount:4}","state.protagonist.skills.琴艺=20"]){
    const {run,json}=practice();
    const pending=run("libState(state).borrowed='q1';start('琴','book')");
    run(change+";end(success('琴'))");await pending;
    assert.deepEqual(json("summary()"),['FOCUS_SELECT',change==='state.energy=8'?8:80,0,1,0],change);
  }
  const {run,json}=practice();
  run("state.protagonist.skills={琴谱:300,丹青:28};start('琴');start('画','伪造');start('烹饪');start('画','book');start('琴歌词')");
  assert.deepEqual(json("summary()"),['FOCUS_SELECT',80,0,0,0]);
  assert.equal(run("value('画')"),28);
  assert.equal(run("skillPoolKeyOf('书画装潢')"),'书画装潢');
});

test('孕事在习舞、温习舞段、对白献艺、节宴、考较和骑射均生效，未确认不泄露诊断',async()=>{
  const {run,json}=practice();
  const pending=run("start('舞')");
  run("state.pregnancy={confirmed:false};end(success('舞'))");await pending;
  await run("start('骑射')");
  run("const dance={id:'z',skill:'舞',name:'春回',mastery:6};state.repertoire=[dance];selSkill='舞';Game.practicePiece('z')");
  assert.deepEqual(json("summary()"),['FOCUS_SELECT',80,0,1,0]);
  assert.match(run("UI.sheetSkillPractice()"),/data-practice-piece disabled/);
  assert.doesNotMatch(run("UI.sheetHorse()+UI.sheetSkillPractice()+messages.join('')"),/有孕|孕中/);
  run("state.time.month=12;state.time.xun='下旬';state.pregnancy.confirmed=true;sceneCtx={who:emperorRelKeyIn(state),lines:[],banquet:true};phase='EVENT_CHOICE';Game.festPerform('舞','z','')");
  assert.doesNotMatch(run('UI.sheetFestPerf()'),/春回|festPerform\('舞'/);
  assert.equal(run("sceneCtx.banquet=false;!!interactionIssue(state,sceneCtx,{kind:'perform',piece:dance,who:sceneCtx.who,cost:15})"),true);
  assert.doesNotMatch(run("UI.sheetInterPerform()"),/春回|interImprov\('舞'/);
  assert.equal(run("skillTestProposal(state,sceneCtx,{performed:true,skill:'舞艺',dc:40,quote:'动作'},'动作')"),null);
  assert.deepEqual(json('[value("舞"),state.energy,dance.mastery]'),[19,80,6]);
});

test('同一节宴献艺面板在未入席、入席、已献、离席、精力不足时都有真实说明，重开不报错',()=>{
  const {run}=practice();
  run("state.time.month=12;state.time.xun='下旬';const serial=xunSerial(state.time),show=()=>UI.sheetFestPerf()");
  assert.match(run('show()'),/入席后/);
  assert.match(run('state.lastFestSerial=serial;show()'),/宴已过/);
  assert.doesNotMatch(run("phase='EVENT_CHOICE';sceneCtx={banquet:true};show()"),/宴已过|本旬已献过/);
  assert.match(run('state.energy=14;show()'),/精力不足/);
  assert.match(run('state.lastFestPerfSerial=serial;show()'),/本旬已献过/);
});

test('骑射在收局时复核精力、气血和身孕。已经不能骑时不以清空精力代替支付',async()=>{
  for(const change of ['state.energy=19','state.protagonist.attributes.体质=19','state.pregnancy={confirmed:true}']){
    const {run,json}=practice();
    const pending=run("start('骑射')");run(change+";end(success('骑射'))");await pending;
    assert.deepEqual(json("[state.energy,value('骑射'),results.length]"),[change==='state.energy=19'?19:80,19,0]);
  }
});

test('档案与求师共用在场、禁足和习舞限制，交情已达标不依赖旧情报刷新',()=>{
  const {run}=practice();
  run("addTeacher('宁嫔',65,20);const n=state.npcs.宁嫔;n.skills={舞艺:65};n.skillIntel={};delete state.protagonist.skills.舞艺;const panel=()=>UI.npcSkillsSection('宁嫔',n)");
  assert.match(run("panel()"),/求师 ·/);
  assert.doesNotMatch(run("n.status='禁足';panel()"),/求师 ·/);
  assert.doesNotMatch(run("n.status='';state.pregnancy={confirmed:false};panel()"),/求师 ·/);
  assert.match(run("teachingCheck(state,'宁嫔','舞').error"),/请脉/);
  assert.match(run("state.pregnancy=null;panel()"),/求师 ·/);
});
