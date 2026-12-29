import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function journal(twins=false){
  const env=fixture();
  env.run(`cleanStart();location.hostname='dev.hongqiangyin-preview.pages.dev';
    state.turn=5;state.npcLife={turn:5};
    const person=(realName,name='李嫔',rank='嫔')=>({name,rank:rankWithGrade(rank),realName,lifeArc:{},known:true,profile:{traits:['端方']}});
    state.npcs={春:person('李澜'),秋:${twins?"person('李蔚')":"person('赵辛','赵美人','美人')"},尚妃:person('尚素','尚妃','妃')};
    const replies=state.npcLife.counsels=['春','秋'].map(who=>({who,kind:'示警',level:2,input:'你也多留个心。',answer:'好。',turn:state.turn}));
    const draft=npcJournalRequest(7),key=id=>npcJournalKey(draft.people.find(p=>p.id===id));
    function read(body){return parsePrivateLife(JSON.stringify({statePatch:{npcLife:body}}),draft.people)}
    function accept(body){
      state.turn=state.npcLife.journalTurn=6;
      return npcJournalApply(draft,read(body),{});
    }
    const book=state.npcLife,last=()=>book.journals?.at(-1)?.rows;
    const first={私心:'她想替妹妹作主',经过:'李澜把旧庚帖原样退还娘家。',回话:'你说得对，我会留心。'};
    const second={私心:'她要留下一份底稿',经过:'李蔚把书稿交给了抄书的宫女。',回话:'多谢你相护。'};
  `);
  return env;
}

test('合写同称分键，错层回话仍按歇下时的人领取，每位人物各记一次',()=>{
  const {run,json}=journal(true);
  assert.notEqual(run("key('春')"),run("key('秋')"));
  assert.equal(run("key('尚妃')"),'尚妃');
  assert.equal(run('draft.people.every(p=>draft.messages[1].content.includes(JSON.stringify(npcJournalKey(p))+":{"))'),true);
  assert.equal(run("accept({[key('春')]:{...first,[key('秋')]:second}})"),2);
  assert.deepEqual(json("replies.map(x=>x.later)"),['你说得对，我会留心','多谢你相护']);
  assert.deepEqual(json('last().map(x=>[x.who,x.text])'),[['春','李澜把旧庚帖原样退还娘家。'],['秋','李蔚把书稿交给了抄书的宫女。']]);
  assert.equal(run("accept({[key('春')]:first})"),0);
  assert.equal(run('book.journalStat.answers'),2);
});

test('同称用裸称上报不能交给第一人，正文夹带名册键或错人也不收',()=>{
  const {run}=journal(true);
  assert.equal(run("npcJournalRows(draft,{[key('秋')]:first}).length"),0);
  assert.equal(run("npcJournalRows(draft,{[key('春')]:{...first,经过:key('春')+first.经过}}).length"),0);
  assert.equal(run("accept({李嫔:first})"),0);
  assert.equal(run("replies.some(x=>x.later)"),false);
});

test('预取后原位换了同名同品者，或只改了实际品阶，未改动的另一人仍有本旬近况',()=>{
  for(const change of ["state.npcs.春=structuredCopy(state.npcs.春)","state.npcs.春.rank=rankWithGrade('贵妃')"]){
    const {run,json}=journal(true);
    run('const structuredCopy=v=>JSON.parse(JSON.stringify(v));'+change);
    assert.equal(run("accept({[key('春')]:first,[key('秋')]:second})"),1);
    assert.deepEqual(json("last().map(x=>x.who)"),['秋']);
    assert.equal(run('replies[0].later'),undefined);
    assert.equal(run('book.journalStat.answers'),1);
  }
});

test('同称两行争同一对象，不按姓名挑首行。行号有空缺仍按原行定位和核验经手人',()=>{
  const {run}=journal(true);
  run(`const d={turn:6,pairs:[{line:2,a:'春',b:'尚妃',moves:['设局']},{line:3,a:'秋',b:'尚妃',moves:['设局']}]};
    const plan={who:'李嫔',target:'尚妃',move:'设局'};draft.docket=d;`);
  assert.equal(run('checkCourtPlan(plan,d).reject'),'当事人不合');
  assert.equal(run("courtPlanParties(d,{...plan,who:'李蔚'}).a"),'秋');
  assert.equal(run("courtPlanParties(d,{...plan,pair:1})"),undefined);
  assert.equal(run("courtPlanParties(d,{...plan,pair:2}).a"),'春');
  assert.equal(run("book.deliberation={turn:6,pairs:[{...d.pairs[1],line:4}]};npcJournalPlan(draft,{...plan,pair:3})"),true);
  assert.equal(run('book.deliberation.proposal.pair'),4);
  assert.equal(run("courtPlanParties(book.deliberation,book.deliberation.proposal).a"),'秋');
});

test('两人旧称相同，晋位后不对整段旧账做全局替换',()=>{
  const {run}=journal(true);
  assert.equal(run(`state.npcs.春.name='李妃';state.npcs.秋.name='李美人';
    npcJournalRetell('春',{others:['秋'],names:{春:'李嫔',秋:'李嫔'}},'李嫔和李嫔各领了一盆花。')`),'李嫔和李嫔各领了一盆花。');
});

test('删行的提案仍隔开原案经手人的记忆与涨落，行号不得是数组',()=>{
  const {run,json}=journal();
  run(`const d=book.deliberation={turn:6,pairs:[{line:3,a:'春',b:'秋',w:'尚妃',moves:['相助']}]};
    const scoped={statePatch:{courtPlan:{pair:3,move:'相助'},npcMemory:{尚妃:'尚未实施的行动',秋:'尚未发生的见闻',旁人:'旧事'}}};
    separateCourtPlan(scoped);`);
  assert.deepEqual(json('scoped.statePatch.npcMemory'),{旁人:'旧事'});
  assert.equal(run("courtPlanParties(d,{pair:[3]})"),undefined);
  assert.equal(run("shortCourtPlan({pair:[3],move:'相助'}).pair"),undefined);
});
