import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function palace(){
  const f=fixture();
  f.run(`cleanStart();state.turn=16;
    for(const [id,d] of openingPeople(state))unlockNpc(id,d);
    const [a,b,h]=palaceConsortIds(state).filter(courtAvailable);
    const [A,B,H]=[a,b,h].map(k=>npcLifeName(k));
    if(!H)throw Error('需要两名妃嫔及经手人');
    for(const id of [a,b,h]){state.npcs[id].known=true;state.npcs[id].lifeArc??={}}
    const item='女学花名册',stake='谁能举荐第一位讲授';
    const docket=()=>({turn:state.turn,cast:[a,b,h],pairs:[{a,b,w:h,reason:'两宫正为女学讲授的人选争执。',
      moves:['争取','设局','结盟','要挟','试探']}],roll:0});
    const book=()=>state.npcLife;
    state.npcLife={turn:state.turn,deliberation:docket(),slots:[],news:[],currents:[]};
    state.chronicle=[];state.energy=80;state.protagonist.silver=60;
    toast=UI.flashDeltas=UI.updateStatusbar=UI.showBusy=UI.hideBusy=()=>{};
    const risk={stage:'出手',via:'构陷对手',itemKind:'文书',stakeKind:'推举',mark:'实痕',nextMove:'争取'};
    const plan={pair:1,move:'设局',stake,item,why:'舍不得老师多年的心血',
      act:A+'将'+item+'里'+B+'的那一页浸在砚池里',seen:item+'送到了书房',
      sign:'第三页右下角还粘着半片荷叶',next:'亲去向御前说明原委',step:risk};
    const file=()=>courtCurrents().at(-1),read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const check=(proposal=plan,d=book().deliberation,c=file())=>checkCourtPlan(liveCourtPlan(proposal),d,c);
    const change=step=>({...plan,step:{...risk,...step}});
    const stage=(p=plan,ch='旬首')=>{courtPlanRequest(ch);npcLifeStage([],liveCourtPlan(p));npcLifeResolve()};
    const prepare=()=>{state.turn++;book().turn=state.turn;book().deliberation=courtDocket();book().slots=[]};
    const proof=(move,via,who,act,d=book().deliberation)=>({
      pair:d.pairs.findIndex(p=>p.a===who)+1,move,act:npcLifeName(who)+act,why:'给女学留个公允的说法',
      step:{stage:'出手',via,trace:courtStepTraceId(file(),file().traces[0])}});
    const result=()=>{const r=file()?.trail.at(-1);return [r?.source,r?.title,r?.step?.via,r?.success,r?.fallback]};`);
  return f;
}

test('旬首谋划按选定的动作入卷，不改写实作。不含固定动词的动作也能留证，跨旬原件和后手不丢',()=>{
  const {run,json}=palace();
  assert.equal(run('check().reject'),undefined);
  assert.equal(run('check().act'),run('plan.act.slice(A.length)'));
  run('stage();read();npcLifeResolve()');
  assert.deepEqual(json('result()'),['谋划','设局','构陷对手',true,null]);
  assert.deepEqual(json('[file().trail.length,courtTraceOrigin(file(),file().traces[0]),courtOpportunity(file()),courtProofCopy(file())]'),
    [1,true,'推举','副本']);
  assert.equal(run('file().traces[0].sign'),run('plan.sign'));
  assert.equal(run('file().trail[0].step.nextMove'),'争取');
  assert.doesNotMatch(run('file().trail[0].notice'),/砚池|荷叶|老师多年/);
});

test('短笺按已有请求合写，采用一份最多记一次笔墨。缺失实作状态、退回或迟到的回复不计采用',async()=>{
  for(const mode of ['ok','缺字段','反悔','回包前读档','当事人离宫','同键换人','经手人调差','经手人迁居']){
    const {run,json}=palace();
    run(`let reply,paid=0;const calls=[];routedModelReady=()=>true;
      Game._endXunOpening=()=>{npcLifeResolve();return true};
      callModel=(_,opts)=>new Promise(done=>{calls.push(opts);opts.deferInk.acceptInk=()=>paid++;reply=p=>done(JSON.stringify({statePatch:{courtPlan:p}}))});
      const job=Game._runNpcLife();Game._runNpcLife();`);
    assert.equal(run('calls.length'),1);
    const prompt=run('calls[0].messages.at(-1).content');
    assert.match(prompt,/step\.stage填出手/);
    assert.match(prompt,/请经手人作保\/请经手人声援/);
    if(mode==='回包前读档')run('read()');
    if(mode==='同键换人')run('state.npcs[a]={...state.npcs[a]}');
    if(mode==='经手人调差')run("state.npcs[h].lifeArc.office='改掌宫膳'");
    if(mode==='经手人迁居')run("state.npcs[h].residence='旧宫乙殿';state.npcs[h].palace='旧宫乙殿'");
    if(mode==='当事人离宫')run('state.npcs[a].left=true');
    await run("reply("+(mode==='缺字段'?'({...plan,step:undefined})':mode==='反悔'?'change({stage:"撤回"})':'plan')+");job");
    if(mode==='回包前读档')assert.equal(run('file()'),undefined);
    else run('npcLifeResolve()');
    assert.equal(run('paid'),mode==='ok'?1:0,mode);
    if(mode==='ok')assert.deepEqual(json('result()'),['谋划','设局','构陷对手',true,null]);
    else assert.notEqual(run('result()[0]'),'谋划',mode);
  }
});

test('留痕要合本件、未验先取证，验后才可呈告，不能借他案或失物，跨旬读档仍用原号',()=>{
  const {run,json}=palace();
  run(`stage();prepare();const ask=proof('取证','核对原件',b,'将'+item+'逐页与留底对在一处');
    const accuse=()=>proof('告发','呈告旧案',b,'把'+item+'上'+A+'所为向御前陈明');`);
  assert.match(run('courtPlanPrompt(book().deliberation)'),/free-16-0\/trace-0/);
  assert.equal(run('check(ask).reject'),undefined);
  assert.ok(run('check(accuse()).reject'));
  assert.ok(run("check({...ask,step:{...ask.step,trace:'free-17-2/trace-0'}}).reject"));
  run(`book().deliberation.channel='近况';npcLifeStage([],liveCourtPlan(ask));read();npcLifeResolve();`);
  assert.deepEqual(json('result()'),['谋划','取证','核对原件',true,null]);
  run('prepare()');
  assert.equal(run('check(accuse()).reject'),undefined);
  assert.ok(run('check(ask).reject'));
  run('file().traces[0].lost=true');
  assert.ok(run('check(accuse()).reject'));
  run('file().traces[0].lost=false;stage(accuse());read()');
  assert.deepEqual(json('result()'),['谋划','告发','呈告旧案',true,null]);
  assert.equal(run('file().claim.index'),0);
  assert.equal(run('file().guilty'),undefined);
});

test('同样的“争取”按实际收件方式分私请、联署和面陈。未签不能算签，退回不能再以同一邀约议和',()=>{
  for(const [via,verb,title] of [['私请对手','将女学花名册托给','私请'],['邀对手联署','捧着女学花名册央','试探'],['独自陈情','把女学花名册呈到御前','争取']]){
    for(const roll of [0,99]){
      const {run,json}=palace();
      run(`const via=${JSON.stringify(via)};
        const act=A+${JSON.stringify(verb)}+(via==='私请对手'?B+'，请她提携老师':via==='邀对手联署'?B+'落上芳名':'');
        const proposal={...plan,move:'争取',act,sign:'',step:{...risk,via,mark:''}};
        book().deliberation.roll=${roll};stage(proposal);read();`);
      assert.deepEqual(json('result()'),['谋划',title,via,!roll,null]);
      assert.equal(run('courtInvitation(file())'),!roll&&title==='试探');
      assert.equal(run('courtPrivatePlea(file())'),!roll&&title==='私请');
      assert.equal(run('!!file().firstSpeaker'),title==='争取');
      assert.equal(run('!!file().ally'),false);
      if(title==='试探'){
        run("prepare();const d=book().deliberation;const joint={pair:1,move:'议和',act:B+'在'+item+'上与'+A+'并书名姓',why:'同办女学能使两边安心',step:{stage:'出手',via:'接受联署'}}");
        assert.equal(run('!!check(joint).reject'),!!roll);
        if(!roll){
          run('stage(joint)');
          assert.deepEqual(json('result()'),['谋划','议和','接受联署',true,null]);
        }
      }
    }
  }
});

test('同为结盟，声援和签保分开。不能给未作保的人写上担保，不能用备选结局代替当场回绝',()=>{
  for(const via of ['请经手人声援','请经手人作保'])for(const roll of [0,99]){
    const {run,json}=palace();
    run(`const via=${JSON.stringify(via)};
      const act=A+'拿着'+item+'请'+H+(via==='请经手人声援'?'明日为她说句公道话':'在保人一栏写下姓名');
      book().deliberation.roll=${roll};stage({...plan,move:'结盟',act,sign:'',step:{...risk,via,mark:''},
        news:A+'要留着'+item+'的名次，'+B+'坚持另考。',ifSigned:'旁人假报她已画押担保。',ifRefused:'旁人假报她已经回绝。'});
      read();`);
    assert.deepEqual(json('result()'),['谋划','结盟',via,!roll,null]);
    assert.equal(run('file().ally===a'),!roll);
    assert.equal(run('!!file().spokenSupport'),!roll&&via==='请经手人声援');
    assert.doesNotMatch(run('file().trail[0].notice'),/旁人假报|砚池|荷叶|心血/);
    assert.match(run('file().trail[0].notice'),/坚持另考/);
  }
});

test('单一真凭据不能兼做别案。拒收未出手、错位、错人、漏报原物、额外裁定和无来源的签记',()=>{
  const {run,json}=palace();
  const errors=[
    '{stage:"询问"}','{stage:"承诺"}','{stage:"撤回"}','{stage:"refused"}','{stage:""}',
    '{via:"请经手人作保"}','{via:"借别人之手"}','{trace:"旧卷/trace-0"}','{mark:"猜测"}','{mark:""}',
    '{itemKind:"珠宝"}','{stakeKind:"赐封"}','{winner:"甲"}','{via:["构陷对手"]}'
  ];
  for(const v of errors)assert.ok(run('check(change('+v+')).reject'),v);
  for(const v of ["{step:null}","{step:undefined}","{effect:'赐位'}","{step:[]}","{who:b}",
    "{target:h}","{pair:3}","{move:'向对方设局'}","{sign:''}","{sign:plan.act}",
    "{act:B+plan.act}","{act:A+'把'+item+'中'+H+'的名字划掉'}","{item:'别处名册'}",
    "{why:'想保住名下刚抱来的养子'}","{step:{...risk,via:'牵连经手人'}}"]){
    assert.ok(run('check({...plan,...'+v+'}).reject'),v);
  }
  run(`const draft=docket();
    const bad={...plan,news:A+'已把'+B+'打入冷宫，'+item+'也要彻查。'};
    stage(bad);`);
  assert.deepEqual(json('result()'),['谋划','设局','构陷对手',true,null]);
  assert.doesNotMatch(run('file().trail[0].notice'),/冷宫|彻查|荷叶/);
});

test('经手人改投和胁迫沿用交情与资格。牵连局外人、假借宫人、改换收件人都不能执行',()=>{
  const {run,json}=palace();
  run(`state.npcs[b].faction=state.npcs[h].faction='外廷旧交';
    const collateral={...change({via:'牵连经手人'}),act:A+'在'+item+'里换上了'+H+'的旧笔迹'};
    const threat={...change({via:'逼经手人改口'}),move:'要挟',act:A+'把'+item+'压在'+H+'眼前，不依就牵连她弟弟'};
    const bargain={...change({via:'请经手人作保'}),move:'结盟',act:A+'请'+H+'在'+item+'画押，愿为此让出一班差事',sign:''};`);
  assert.equal(run('check(collateral).collateral'),run('h'));
  assert.equal(run('check(threat).reject'),undefined);
  assert.ok(run('check({...threat,act:threat.act.replace(H,B)}).reject'));
  run("stage(bargain);prepare();const flip={move:'策反',pair:book().deliberation.pairs.findIndex(p=>p.a===b)+1,act:B+'邀'+H+'为'+item+'的旧名次作保',why:'不能让人搅了旧规矩',step:{stage:'出手',via:'请经手人作保'}}");
  assert.equal(run('check(flip).reject'),undefined);
  run('file().moves.silence=true');
  assert.ok(run('check(flip).reject'));
  run('delete file().moves.silence;book().deliberation.roll=0;stage(flip)');
  assert.deepEqual(json('result()'),['谋划','策反','请经手人作保',true,null]);
  assert.equal(run('file().ally'),run('b'));
});

test('旧合写稿只有配对行，过夜删行仍跟原人。应变若已换手或换位则丢弃，不能占用别人的新行号',()=>{
  const {run,json}=palace();
  run(`const prior={turn:state.turn,pairs:[{a:b,b:a,w:h,moves:['争取']},docket().pairs[0]]};
    const draft={people:[a,b,h].map(npcLifeSnapshot),docket:prior};
    const attach=()=>npcJournalPlan(draft,liveCourtPlan({...plan,pair:2}));
    const attachResult=attach();
    read();npcLifeResolve();`);
  assert.equal(run('attachResult'),true);
  assert.deepEqual(json('result()'),['谋划','设局','构陷对手',true,null]);
  assert.equal(run('file().actor'),run('a'));
  assert.equal(run('file().trail[0].channel'),'旬末合写');
  run(`const before=courtReplyDraft(null,file());
    const examine=proof('取证','核对原件',b,'比对'+item+'各页的笔迹',before.d);
    commitCourtMove({c:file(),turn:state.turn,beats:file().trail.length,key:'protect',who:h,input:'请把底稿和原册分存',fact:'原件已封存。'});
    const after=courtReplyDraft(null,file());
    after.d.pairs.reverse();
    keepCourtReply(after,liveCourtPlan(examine),before.d);read();`);
  assert.deepEqual(json('[file().reply?.proposal?.who,file().reply?.proposal?.target]'),json('[b,a]'));
  run("state.npcs[b].rankEpithet='华';prepare();npcLifeResolve()");
  assert.notEqual(run('result()[0]'),'谋划');
});

test('毁证只能销自己未核未封的旧痕，已保护、错人或换了留痕不收',()=>{
  const {run,json}=palace();
  run(`stage();prepare();
    const rub=id=>proof('毁证','毁己痕',id,'把'+item+'第三页浸在洗笔盂中搓净');
    const remove=rub(a);`);
  assert.equal(run('check(remove).reject'),undefined);
  assert.ok(run('check(rub(b)).reject'));
  run('file().moves.protect=true');
  assert.ok(run('check(remove).reject'));
  run('delete file().moves.protect;file().traces[0].checked=true');
  assert.ok(run('check(remove).reject'));
  run('file().traces[0].checked=false;book().deliberation.roll=0;stage(remove);read()');
  assert.deepEqual(json('result()'),['谋划','毁证','毁己痕',true,null]);
  assert.equal(run('courtEvidence(file(),a)'),undefined);
});

test('只因原经手人未肯署名而悬案，等她愿意时才可引用原件重审或撤诉，仍是原卷',()=>{
  for(const move of ['翻案','退让']){
    const {run,json}=palace();
    run(`stage();const id=file().id;
      const c=file(),t=c.traces[0];t.checked=true;c.ally=a;
      c.claim={by:b,against:a,index:t.index};settleCourtPlan(c);
      state.turn+=2;read();file().ally=b;prepare();
      const retry=proof('翻案','补证重审',b,'带着'+H+'的证词为'+item+'申请复查');
      const stop={move:'退让',pair:1,act:B+'撤回关于'+item+'的呈词',why:'不愿因旧事耽误女学',step:{stage:'出手',via:'撤回争取'}};
      const launch=${move==='翻案'?'retry':'stop'};`);
    assert.equal(run('book().deliberation?.review'),true);
    assert.equal(run('check(launch).reject'),undefined);
    run("file().ally=a");
    assert.ok(run('check(launch).reject'));
    run('file().ally=b;stage(launch);read()');
    assert.deepEqual(json('result()'),['谋划',move,move==='翻案'?'补证重审':'撤回争取',true,null]);
    assert.deepEqual(json('[file().id===id,!!file().reopened,file().traces.length]'),[true,move==='翻案',1]);
  }
});

test('逼险要先有旧害和深怨。具体险情按实作种类结算，提起旧雪不把久候改成受寒，也不当场宣判生死',()=>{
  const {run,json}=palace();
  run(`stage();prepare();book().deliberation.roll=0;
    const ask=proof('取证','核对原件',b,'将'+item+'和留底抄本逐页相校');
    stage(ask);state.npcs[a].fear=75;state.npcs[a].personality='果决';changeCourtTie(a,b,-80);prepare();
    const riskier={pair:book().deliberation.pairs.findIndex(p=>p.a===a)+1,move:'逼险',
      why:'怕砚池一事败露',act:A+'拿旧雪日的'+item+'作由头让'+B+'久候到灯尽',sign:'传话簿的戌时旁多了一圈红点',step:{stage:'出手',via:'久候',mark:'实痕'}};`);
  assert.equal(run('check(riskier).reject'),undefined);
  assert.ok(run("check({...riskier,step:{...riskier.step,via:'作保'}}).reject"));
  run('book().deliberation.roll=0;stage(riskier);read()');
  assert.deepEqual(json('result()'),['谋划','逼险','久候',true,null]);
  assert.match(run('file().trail.at(-1).impact'),/等到天黑/);
  assert.deepEqual(json('[file().hazard.victim===b,!!state.npcs[b].dead,courtCaseReferences(file())]'),[true,false,true]);
});

function localMatter(){
  const f=palace();
  f.run(`state.factions=[];state.heirs=[];
    for(const id of [a,b]){
      const n=state.npcs[id];n.lifeArc={};n.hidden={aimTags:[]};n.faction='';n.favor=0;
      state.relationships[id]={type:'好感',value:id===a?-8:0};
    }
    const d=docket(),pair=d.pairs[0];pair.moves=['设局'];
    const subject=()=>courtInterest(pair);
    const begin=()=>{
      const p=courtLocalPlan(d,null,'未取得回话'),c=courtOpenPlan(d,p);
      courtMoveOutcome(c,p,5);
      c.trail.push({turn:state.turn,heard:state.turn,move:'sponsor',opposed:a,recipient:b,fact:'你在场替人说了一句话。'});
      return p;
    };
    const records=()=>[courtOpportunity(file()),courtProofCopy(file()),courtResponseSource(state,a)?.kind];
    const reset=()=>book().currents=[];`);
  return f;
}

test('本地起案沿用名册和机会分类，皇嗣名、派系名中的药食与印信不能加重处分或改成药案',()=>{
  const {run,json}=localMatter();
  run(`state.npcs[a].hidden.aimTags=['study'];
    state.heirs=[{name:'药兰',age:5,gender:'皇女',mother:a}];
    const p=begin();state.turn++;read()`);
  assert.equal(run('file().item'),'药兰的荐师帖');
  assert.equal(run('p.trick.key'),'跨名');
  assert.deepEqual(json('records()'),['推举','副本','duty']);
  run(`reset();state.heirs=[];state.npcs[a].faction='印信堂';state.npcs[a].hidden={aimTags:['family']};
    state.npcs[a].lifeArc={};const first=subject();begin();state.turn++;read()`);
  assert.equal(run('first.item'),'印信堂命妇名册');
  assert.deepEqual(json('records()'),['省亲','副本','duty']);
});

test('差事按登记的载体留底。实物不能抽页，文书不能改匣，重读不改物件和案由',()=>{
  const {run,json}=localMatter();
  for(const [office,expected] of [
    ['宫人教习',['推举','副本','steal']],['宴仪协理',['呈献','副本','music']],
    ['苑囿照料',['呈献','验样图','steal']],['宫册校勘',['推举','副本','duty']],
    ['祝仪筹备',['呈献','副本','duty']],['女学讲授',['推举','副本','duty']]
  ]){
    run(`reset();state.npcs[b].lifeArc={office:'${office}'};d.turn=state.turn;begin();state.turn++`);
    assert.deepEqual(json('records()'),expected,office);
    const item=run('file().item');
    run('read()');
    assert.equal(run('file().item'),item);
    assert.deepEqual(json('records()'),expected,office);
    const keys=json('Array.from({length:18},(_,i)=>courtLocalTrick({...pair,preference:{次序:i}},file(),B).key)');
    assert.equal(keys.some(k=>expected[1]==='副本'?k==='易匣':['跨名','抽页'].includes(k)),false);
  }
});

test('同案下一招沿用已核字段，文书样式的实物和带实物字样的文书不因本地回退而更换原件',()=>{
  const {run,json}=localMatter();
  run(`const follow=(item,itemKind)=>{
    const c={actor:a,victim:b,stake:'谁能挑样',stakeKind:'挑样',itemKind,item,
      moves:{},edge:[0,0],traces:[],trail:[],step:2};
    const pick=move=>courtLocalPlan({...d,pairs:[{a,b,moves:[move]}]},c,'续招');
    return [courtProofCopy(c),pick('设局').trick.key,pick('要挟').trick.key]
  };`);
  assert.deepEqual(json("follow('名册','实物')"),['验样图','易匣','推责']);
  assert.equal(run("follow('印章','文书')[0]"),'副本');
  assert.equal(run("follow('印章','文书')[2]"),'冒责');
  assert.notEqual(run("follow('印章','文书')[1]"),'易匣');
});
