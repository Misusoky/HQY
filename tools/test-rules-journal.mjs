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

function scoped(){
  const env=journal();
  env.run(`const today={私心:'想给母亲添一件冬衣',经过:'李嫔在灯下整理旧物，挑出两块料子裁成了衣襟。',实况:'当面',在场:[],来往:[]};
    const shared={...today,经过:'李嫔说起尚妃擅长的针法，赵美人拿出一幅新绣样给李嫔。',在场:['赵美人'],来往:['赵美人','互惠','当面']};
    const check=o=>npcJournalRows(draft,{李嫔:{...today,...o}});
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const row=()=>state.npcLife.journals.at(-1).rows[0];`);
  return env;
}
test('本旬有平静的具体经过，不以“整理旧物”等用词当作空行动，也不擅补当事人',()=>{
  const {run}=scoped();
  assert.match(run('draft.messages[1].content'),/"实况":"","在场":\[\]/);
  assert.equal(run('check({})[0].text'),run('today.经过'));
  assert.equal(run("check({实况:'未行'}).length"),0);
  assert.equal(run("check({经过:'她把两块新料子都交给了母亲。'}).length"),0);
  assert.equal(run("check({经过:'李嫔已获封贵妃，又接掌六宫。'}).length"),0);
  assert.equal(run("check({经过:'李嫔替尚妃定罪，皇帝下诏。'}).length"),0);
});

test('谈及第三人不会给她添亲历和交情，实际在场者可以保留同一段经过，读档不串人',()=>{
  const {run,json}=scoped();
  assert.equal(run('accept({李嫔:shared})'),1);
  for(const pass of [0,1]){
    if(pass)run('reload()');
    assert.deepEqual(json('row().guests'),['秋']);
    assert.equal(run('npcJournalRecent("秋")[0].text'),run('shared.经过'));
    assert.equal(run('npcJournalRecent("秋")[0].why'),'');
    assert.equal(run('npcJournalRecent("尚妃").length'),0);
    assert.equal(run('PalaceBonds.pair(state,"春","秋").events.length'),1);
    assert.ok(!run('PalaceBonds.pair(state,"春","尚妃")'));
    assert.equal(run('row().sceneScope'),'当面');
    assert.equal(run('npcJournalPublic(row())'),false);
  }
});
test('有名无人在场、范围不明或已退场不能带出关系或知情',()=>{
  const {run}=scoped();
  for(const invalid of [
    {在场:['李嫔']},{在场:['赵美人','赵美人']},{在场:['不存在']},{在场:'赵美人'},
    {在场:[]},{在场:['尚妃']},{实况:'公开吗'},{实况:null},{实况:'当众'},
    {来往:['尚妃','还情','当面']},{来往:['赵美人','互惠','当众']},
    {经过:'李嫔亲手抄录了两卷书稿。'}
  ])assert.equal(run('check({...shared,...'+JSON.stringify(invalid)+'}).length'),0,JSON.stringify(invalid));
  assert.equal(run('check({在场:undefined}).length'),0);
  assert.equal(run("check({实况:undefined}).length"),0);
  assert.equal(run("state.npcs.秋.left=true;check(shared).length"),0);
});
test('私下提到当众并不登报，也不让眼线或会面取得密事，明示当众可播报且只播一次',()=>{
  for(const [scope,publicly] of [['私下',false],['当面',false],['当众',true]]){
    const {run}=scoped();
    const words=publicly?'李嫔把亲手抄成的春联送到了众姊妹手里。':'李嫔写下不宜当众宣读的几句诗，将信纸折成一朵花。';
    assert.equal(run('accept({李嫔:{...today,经过:'+JSON.stringify(words)+',实况:'+JSON.stringify(scope)+'}})'),1);
    for(const pass of [0,1]){
      if(pass)run('reload()');
      assert.equal(run('npcJournalPublic(row())'),publicly,scope);
      assert.equal(run('row().sceneScope'),scope);
      if(scope==='私下'){
        assert.equal(run('npcLifeObservation(state.npcs.春)'),null);
        assert.equal(run('npcLifeMeeting("春")'),null);
      }
      run('npcJournalBulletin(state.npcLife);npcJournalBulletin(state.npcLife)');
      assert.equal(run('(state.npcLife.news||[]).filter(n=>n.journalFact).length'),Number(publicly));
      assert.equal(run('JSON.stringify(state.npcLife.news||[]).includes(today.私心)'),false);
    }
  }
});

test('双方对同一场合的公开范围说法相反，不能据此立账或登报，即使没有来往变动',()=>{
  const {run}=scoped();
  assert.equal(run(`const a={...shared,来往:[]};const b={...a,私心:'想留一个新花样',实况:'当众',在场:['李嫔']};
    accept({李嫔:a,赵美人:b})`),0);
  assert.equal(run('last().length'),0);
  assert.equal(run('book.journalStat.reasons.来往说法不一'),2);
});

test('回话与实况独立，以听者原有态度为准，未决提案从另一栏剔除后仍可回话',()=>{
  const {run}=scoped();
  for(const [level,态度,原话] of [[2,'接受','你的话，往后照办就是。'],[1,'保留','且容我斟酌半日。'],[0,'拒绝','往后请免开尊口。']]){
    const raw=JSON.stringify({态度,原话});
    assert.equal(run('npcJournalReply({...replies[0],level:'+level+'},'+raw+')'),原话.slice(0,-1));
    assert.equal(run('npcJournalReply({...replies[0],level:'+((level+1)%3)+'},'+raw+')'),'');
  }
  run(`const reply={态度:'接受',原话:'承蒙你开解，这回照办。'};
    const patch=parsePrivateLife(JSON.stringify({statePatch:{courtPlan:{pair:1,move:'要挟',act:today.经过},
      npcLife:{李嫔:{...today,回话:reply}}}}),draft.people);
    state.turn=book.journalTurn=6;`);
  assert.equal(run("npcJournalApply(draft,patch,{})"),0);
  assert.equal(run("replies[0].later"),'承蒙你开解，这回照办');
  assert.equal(run("book.journalStat.answers"),1);
});

test('下一次合写标明非公开旧事只限谁知道，被提及的人不在名单里',()=>{
  const {run}=scoped();
  assert.equal(run("accept({李嫔:{...shared,实况:'私下'}})"),1);
  assert.equal(run("npcLifeObservation(state.npcs.春)"),null);
  const text=run("npcJournalRequest(33).messages[1].content");
  assert.match(text,/【仅(?:李澜、赵辛|赵辛、李澜)亲历】/);
  assert.doesNotMatch(text,/【仅[^】]*尚素/);
  assert.equal(run("PalaceBonds.known(state).length"),0);
  assert.equal(run("PalaceBonds.pair(state,'春','秋').events[0].direct"),undefined);
});
test('回音接实际见面的对手，不能把提到的第三人写成劝和成功',()=>{
  const {run}=scoped();
  run("accept({李嫔:{...shared,实况:'当众',来往:[]}})");
  assert.equal(run("courtCounselFollow({...replies[0],rival:'尚妃'},null,6)"),'');
  assert.equal(run("courtCounselFollow({...replies[0],rival:'秋'},null,6)"),run("'后来，'+shared.经过"));
});
test('两人同报一次行动却给出不同的在场名单，不能按先到者的版本报道',()=>{
  const {run}=scoped();
  assert.equal(run(`const a={...shared,实况:'当众',来往:[],在场:['赵美人','尚妃']};
    const b={...a,在场:['李嫔']};accept({李嫔:a,赵美人:b})`),0);
  assert.equal(run("book.journalStat.reasons.来往说法不一"),2);
});
test('公报晚一旬到仍能认出原页，重复点按只写一次。读档后缺原件或范围损坏不再公开',()=>{
  const {run}=scoped();
  run(`accept({李嫔:{...today,实况:'当众'}});
    book.finished=state.turn;
    npcJournalBulletin(book);
    const entry=book.news[0];`);
  assert.equal(run("entry.journalTurn"),5);
  assert.equal(run("npcLifeReadyNews().length"),0);
  run('state.turn++;reload()');
  assert.equal(run("npcLifeReadyNews().length"),1);
  assert.equal(run("journalNewsSource(entry).page.turn"),5);
  run('npcLifeReadNews([entry]);npcLifeReadNews([entry])');
  assert.equal(run("Object.values(state.npcs.春.activityByXun).flat().filter(x=>x.storyKey==='public/5/春').length"),1);
  run("row().sceneScope='未知';reload()");
  assert.equal(run("row().sceneScope"),'私下');
  assert.equal(run("npcLifeReadyNews().length"),0);
  assert.equal(run("journalNewsSource(entry)"),undefined);
  run("state.npcLife.journals=[]");
  assert.equal(run("npcLifeReadyNews().length"),0);
});
