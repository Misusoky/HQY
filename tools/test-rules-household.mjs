import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function palace(){
  const f=fixture();
  f.run(`cleanStart();delete state.tutorialOpening;
    state.turn=4;state.energy=100;state.protagonist.silver=50;
    const rows=servantRows(),{id,sv,n}=rows.at(-1),other=rows[0].id;
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    toast=Game.setChatBg=Game.bubble=Game.scrollChatEnd=syncActionState=()=>{};
    UI.flashDeltas=UI.renderSheet=UI.closeSheet=UI.updateStatusbar=()=>{};
    const fact=(overrides={})=>({kind:'silver',stage:'returned',payer:'player',npc:id,target:id,
      returnId:state.dialogueReceipts[0].transferId,line:'L1',handed:true,source:'act',amount:20,...overrides});
    function settle(data,who=id,ctx={who:id}){
      const lines=[{type:'act',text:'解下荷包递还。',who,to:'player'}];
      const p={dialogueFacts:[data]};
      bindDialogueEvidence(p,lines);
      return settleDialogueFacts(state,p,ctx,lines);
    }
  `);
  return f;
}

test('宫人面板按实转账并签收，重按、回忆、错人退还或冒用原号均不改账，跨旬读档按原单退回一次',()=>{
  const {run,json}=palace();
  run('setServantAffinity(id,50);Game.servantReward(id,20);Game.servantReward(id,20)');
  assert.deepEqual(json('[state.protagonist.silver,n.silver,servantAffinity(id),state.dialogueReceipts.length]'),[30,20,55,1]);
  assert.ok(run("state.dialogueReceipts[0].transferId&&dialogueReturnable(state.dialogueReceipts[0])"));
  run('state.turn++;reload()');
  for(const send of ['settle(fact(),other)','settle(fact({amount:5}))','settle(fact({handed:false}))',
    "settle(fact({returnId:'fake'}))","settle(fact({stage:'promised'}))"]){
    assert.equal(run(send+'.length'),0);
  }
  assert.equal(run("settle(fact()).length"),1);
  run('reload();settle(fact())');
  assert.deepEqual(json('[state.protagonist.silver,state.npcs[id].silver,state.dialogueReceipts.length]'),[50,0,2]);
});

test('面板与明确当面新赏同档不重发好感。余额错、满值与不足不吞银',()=>{
  const {run,json}=palace();
  run(`setServantAffinity(id,50);Game.servantReward(id,5);
    const ctx={who:id},lines=[{type:'player',text:'这份也归你。',listener:id},{type:'act',text:'又接过一份。',who:id}];
    const p={dialogueFacts:[{kind:'silver',npc:id,payer:'player',target:id,amount:5,authorized:true,handed:true,
      fresh:true,stage:'done',source:'act',basis:'L1',line:'L2',gift:true}]};
    bindDialogueEvidence(p,lines);settleDialogueFacts(state,p,ctx,lines);settleDialogueFacts(state,p,ctx,lines);
  `);
  assert.deepEqual(json('[state.protagonist.silver,n.silver,servantAffinity(id),state.dialogueReceipts.length]'),[40,10,52,2]);
  run("state.turn++;Game.servantReward(id,50);n.silver=-4;Game.servantReward(id,5);n.silver=10;setServantAffinity(id,100);Game.servantReward(id,20)");
  assert.deepEqual(json('[state.protagonist.silver,n.silver,servantAffinity(id),state.dialogueReceipts.length]'),[40,10,100,2]);
});

test('代赏交付成功才记录成就。跨旬以托付时余额为准，退回不记录',()=>{
  for(const success of [false,true]){
    const {run}=palace();
    run(`setServantAffinity(id,72);
      const g={kind:'silver',payer:'player',carrier:other,target:id,amount:50,gift:true};
      bookSilverDelivery(state,g,1);
      const earned=()=>{Achievements.save(()=>true);return Achievements.list(state).map(x=>x.id)};
    `);
    assert.equal(run("earned().includes('last')"),false);
    run("state.turn++;state.protagonist.silver=16;const delivery=state.pending.find(x=>x.proxyGift===g)");
    const finish=success?'received':'returned';
    run("settleSilverReport(state,delivery,50,'"+finish+"')");
    assert.equal(run("earned().includes('last')"),success);
    assert.equal(run("earned().includes('fifty')"),success);
    assert.equal(run("state.protagonist.silver"),success?16:66);
  }
});

test('寒暄从宫人当前姓名、差事身份和主位实品取礼数，进场一次只扣五点',()=>{
  for(const [role,self] of [['maid','奴婢'],['matron','老奴'],['eunuch','奴才']]){
    const {run}=palace();
    run("sv.role='"+role+"';n.name='小柳';sv.lastTouch=1;sv.dowry=false;sv.origin='宫中拨属';state.protagonist.rank='正七品常在';Game.maidTalk(id);Game.maidTalk(id)");
    assert.equal(run('sceneCtx.who'),run('id'));
    assert.equal(run("state.energy"),95);
    assert.match(run("sceneCtx.lines[0].text"),new RegExp('小主安，'+self+'小柳'));
    assert.equal(run("servantSceneBrief('小柳').role"),run('SERVANT_ROLE_LABEL[sv.role]'));
  }
});

test('一次遣空，外宫人和历史档案不自动归入。实际晋位或本人点添人才补',()=>{
  const {run}=palace();
  run(`for(const row of rows)Game.servantDismiss(row.id);
    state.npcs.碧玉={name:'碧玉',rank:'宫女'};reload();reload();`);
  assert.equal(run("state.servantIds.length+state.protagonist.maids.length"),0);
  run("Game.servantHire()");
  assert.equal(run("state.servantIds.length"),run("servantQuota(state.protagonist.rank)"));
  assert.equal(run("state.servantIds.includes('碧玉')||state.servantIds.includes(id)"),false);
});

test('无名册旧档只迁有所属证据的随侍与掌事，真实空编、离宫及不在册者没有问话、赏罚、泄密权限',()=>{
  const {run}=palace();
  run(`const legacy={protagonist:{maids:['春霁']},world:{keyServants:['甲','乙','蒋姑姑']},npcs:{
      春霁:{rank:'宫女'},佩兰:{rank:'宫女'},蒋姑姑:{rank:'掌事姑姑'},张嬷嬷:{rank:'嬷嬷'} }};
    ensureServants(legacy);ensureServants(legacy)`);
  assert.equal(run("legacy.servantIds.sort().join(',')"),'春霁,蒋姑姑');
  for(const change of ["n.dead=true","delete n.dead;n.left=true","delete n.left;state.servantIds=state.servantIds.filter(x=>x!==id)"]){
    run(change);
    const snap=run('JSON.stringify(state)');
    run(`Game.servantReward(id,5);Game.servantReprimand(id);Game.servantInvestigate(id);
      Game.servantInvestigateMovements(id);Game.servantAssignJob(id,'闲差');Game.servantDismiss(id);
      Game.servantExposeMole(id);Game.maidTalk(id)`);
    assert.equal(run('JSON.stringify(state)'),snap);
    assert.equal(run("servantFocusBrief(id)"),'');
    assert.equal(run("servantSceneBrief(id)"),null);
    assert.match(run("UI.sheetServantDetail(id)"),/已不在/);
  }
});

test('已查实本宫内应只给活着且身份明确的收买者立一条把柄，带原人原旬凭据',()=>{
  const {run}=palace();
  run(`state.secrets=[];setServantAffinity(id,0);stewardLoyaltyBonus=()=>0;
    sv.mole={known:true,who:'乌有',since:2};Game.servantExposeMole(id);
    state.npcs.沈嫔={name:'沈嫔',rank:'嫔',dead:true};sv.mole.who='沈嫔';Game.servantExposeMole(id);
    state.npcs.沈嫔.dead=false;sv.mole.known=false;Game.servantExposeMole(id)`);
  assert.equal(run("state.secrets.length"),0);
  run("sv.mole.known=true;Game.servantExposeMole(id);Game.servantExposeMole(id);reload();Game.servantExposeMole(id)");
  assert.equal(run("state.secrets.length"),1);
  assert.equal(run("state.secrets[0].source.id===id&&state.secrets[0].source.turn===2&&state.secrets[0].learned"),true);
});

test('历史实名记录补品阶，未在册的伪收买人和全无身世凭据的称号不搭车入宫',()=>{
  const {run}=palace();
  run(`state.npcs.孟嫔={rank:'嫔',name:'孟嫔'};state.npcs.程嫔={rank:'嫔',name:'程嫔'};
    sv.mole={known:true,who:'孟嫔',since:1};reload();reload()`);
  assert.equal(run("state.npcs.孟嫔.rank"),run("normalizeNpcRank('嫔')"));
  assert.equal(run("state.npcs.程嫔"),undefined);
  run("state.factions=[{leader:'虚构之人',attitude:'压制'}];state.npcs.孟嫔.dead=true");
  assert.equal(run("servantMoleActive(id)"),false);
  assert.ok(run("Array.from({length:50},()=>servantMoleOwner()).every(owner=>!owner||servantPatron(state,owner))"));
});
