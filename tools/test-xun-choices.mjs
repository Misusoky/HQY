import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';
function start(){
  const f=fixture();
  f.run(`cleanStart();state.turn=4;state.tutorialOpening=false;state.energy=80;state.protagonist.silver=20;
    const npc=palaceConsortIds(state).find(k=>!npcStoryExit(state,k)&&!/皇后/.test(k));
    state.npcs[npc].known=true;state.relationships[npc]={type:'好感',value:35};
    const guest={kind:'consort',id:npc,reasonKind:'familiar',reason:'叙话'};
    const keys=()=>xunChoices().map(r=>r.key),p=state.protagonist;
    UI.updateStatusbar=UI.renderSheet=UI.flashDeltas=()=>{};toast=()=>{};`);
  return f;
}
test('旧档尚未初始化旬号时，顶栏不展开待答复事项',()=>{
  const {run,json}=start();
  run('delete state.turn;delete state.xunDecisions');
  assert.deepEqual(json('keys()'),[]);
});
test('旧档家事每旬一次，余额不足、重复答复和跨旬旧按钮无损',()=>{
  const {run,json}=start();
  assert.deepEqual(json('keys()'),['xun-house']);
  run('delete state.xunDecisions;normalizeDecisions(state);p.silver=2;decideHouse(1);state.energy=9;decideHouse(0)');
  assert.deepEqual(json('[state.energy,p.silver,keys().length]'),[9,2,1]);
  run('p.silver=4;decideHouse(1);decideHouse(1)');
  assert.deepEqual(json('[p.silver,keys().length,state.npcLife.news.at(-1).release]'),[1,0,5]);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('keys().length'),0);
  run("state.turn++;Game.answerXun('xun-house',2,4)");
  assert.deepEqual(json('keys()'),['xun-house']);
});
test('来客与邀帖共用原人，换人不能代答，邀帖不弹窗',()=>{
  const {run,json}=start();
  assert.equal(run('holdVisitor(guest)'),true);
  assert.deepEqual(json('keys()'),['xun-guest']);
  run("state.npcs[npc].realName='换人';Game.answerXun('xun-guest',1,4)");
  assert.equal(run("keys().includes('xun-guest')"),false);
  run("Math.random=()=>0;Game.offerGateVisit=()=>{throw Error('多弹了窗')};SocialVisits.offer(guest,()=>{},true)");
  assert.equal(run("keys()[0]===SocialVisits.pending(state)[0].id"),true);
  assert.equal(run("SocialVisits.answer(keys()[0],true)"),true);
  assert.equal(run('SocialVisits.pending(state)[0].status'),'booked');
  assert.deepEqual(json('keys()'),[]);
});
test('三旬从出现时算，不接不领，先见本人再看好感，读档不重复发',()=>{
  const {run,json}=start();
  run(`state.palaceOffice=null;state.courtIntel=[];offerShortChance();const a=state.shortChance,before=p.points;
    const who=a.who;state.relationships[who]={type:'好感',value:32};checkShortChance()`);
  assert.equal(run('a.kind'),'bond');
  assert.equal(run('p.points'),run('before'));
  run('state.turn++;takeShortChance(true,4);state.relationships[who].value++;checkShortChance()');
  assert.equal(run('a.status'),'taken');
  run('state.turn++;state.npcMeets[who]=a.meets+1;checkShortChance();checkShortChance();state=normalizeState(JSON.parse(JSON.stringify(state)));checkShortChance()');
  assert.deepEqual(json('[state.shortChance.status,state.protagonist.points-before]'),['won',4]);
});
test('拒绝、错过、功绩及时抵扣均按本人选择和实际得到的功绩算',()=>{
  const {run,json}=start();
  run(`state.palaceOffice={};addCourtMerit(state,'原有功绩');offerShortChance();const before=p.points;`);
  assert.equal(run('state.shortChance.kind'),'merit');
  run('takeShortChance(false,4);addCourtMerit(state,"核查");checkShortChance();offerShortChance()');
  assert.deepEqual(json('[p.points-before,state.shortChance.status]'),[0,'passed']);
  run('state.shortChance=null;offerShortChance();takeShortChance(true,4);checkShortChance()');
  assert.equal(run('state.shortChance.status'),'taken');
  run('addCourtMerit(state,"核查");state.rankProg.merit=0;checkShortChance()');
  assert.equal(run('p.points-before'),4);
  run('state.shortChance=null;offerShortChance();takeShortChance(true,4);state.turn+=3;addCourtMerit(state,"过期");checkShortChance();offerShortChance()');
  assert.deepEqual(json('[p.points-before,state.shortChance.from]'),[4,7]);
});
test('查证只认同一原单核发的真把柄',()=>{
  const {run,json}=start();
  run(`const before=p.points,lead=addCourtIntel({source:'spy',id:'intel-check',suspect:npc,level:1,title:'私下换班',report:'两班宫人私下调了班。',steps:[{id:'answer',quote:'当值的人核对过了。'}]});
    offerShortChance();takeShortChance(true,4);`);
  assert.equal(run('state.shortChance.kind'),'proof');
  run(`state.spyLeverages=[{intelId:lead.id,spyLeverage:{npc,forgery:{}}}];checkShortChance()`);
  assert.equal(run('state.shortChance.status'),'taken');
  run("lead.found=['answer'];lead.closed=true;grantCourtLeverage(lead);checkShortChance()");
  assert.deepEqual(json('[p.points-before,state.shortChance.status]'),[4,'won']);
});
function deal(){
  const f=start();
  f.run(`const peer=palaceConsortIds(state).find(k=>npc!==k&&!npcStoryExit(state,k)&&!/皇后/.test(k));
    for(const k of palaceConsortIds(state))state.npcs[k].known=[npc,peer].includes(k);
    state.npcs[npc].silver=15;state.npcs[peer].silver=1;
    state.relationships[peer]={type:'好感',value:22};
    state.bargain=null;Bargain.offer();const b=state.bargain;
    const act=(action,note='',rev=b.rev)=>Bargain.commit(b,action,note,rev,'');
    const total=()=>[p.silver,state.npcs[npc].silver,state.energy,b.stage];`);
  return f;
}
test('交涉先验再压价，承诺不交银，履约只扣一次且来自本人私银',()=>{
  const {run,json}=deal();
  assert.deepEqual(json('total()'),[20,15,80,'offer']);
  assert.equal(run("act('check');act('press');act('accept')"),true);
  assert.deepEqual(json('total()'),[20,15,80,'promised']);
  assert.equal(run("act('send')"),true);
  assert.equal(run("act('send')"),false);
  assert.deepEqual(json('total()'),[25,10,75,'done']);
  assert.deepEqual(json("state.dialogueReceipts.filter(x=>x.kind==='bargain').map(x=>x.stage)"),['promised','done']);
  assert.match(run('UI.layoutLedgerHtml()'),/当面付了你五两/);
});
test('换人、改条件、转托、代理人二次授权和重复凭据均不能交割',()=>{
  for(const change of ["state.npcs[npc].realName='另一个人'","state.npcs[peer].left=true","r.carrier=peer","r.nextCarrier=peer",
      "r.direct=false","r.speaker=npc","r.price=1","b.light=true","state.dialogueReceipts.push({...r})","b.amount=90","state.npcs[npc].silver=1"]){
    const {run,json}=deal();
    run("act('accept');const r=state.dialogueReceipts.at(-1);"+change);
    assert.equal(run("act('send')"),false,change);
    assert.deepEqual(json('[p.silver,state.energy]'),[20,80]);
  }
});
test('可回绝、转帖、主动反悔、到期失信，对方无银撤约有缘故',()=>{
  for(const [moves,stage] of [["act('refuse')",'declined'],["act('turn')",'turned'],["act('accept');act('break','不愿替人作保')",'broken'],
      ["act('accept');state.turn+=3;Bargain.expire()",'broken'],["act('accept');state.npcs[npc].silver=0;Bargain.expire()",'void']]){
    const {run}=deal();run(moves);
    assert.equal(run('b.stage'),stage);assert.equal(run('p.silver'),20);assert.ok(run('b.result'));
    if(stage!=='declined')assert.ok(run('state.npcLife.news.length'));
  }
  const {run}=deal();
  assert.equal(run("act('accept');act('break')"),false);
});
test('核验私下往来不提前泄密，交付才允许本人亲述，暗中构陷不能拿来交易',()=>{
  const {run,json}=deal();
  run(`state.bargain=null;const e=PalaceBonds.record(state,npc,peer,'相助','case/demo',{subject:'替人保管绣样'});e.direct=true;
    Bargain.offer();const other=state.bargain;const choose=x=>Bargain.commit(other,x,'',other.rev,'');`);
  assert.equal(run('other.chip'),'word');
  assert.equal(run("choose('check');choose('accept');UI.termsDetail().includes('绣样')"),false);
  assert.equal(run("choose('send')"),true);
  assert.deepEqual(json('[p.silver,PalaceBonds.pair(state,npc,peer).seen.length]'),[20,1]);
  run("state.bargain=null;PalaceBonds.record(state,npc,peer,'构陷','case/hidden').direct=true;Bargain.offer()");
  assert.equal(run("state.bargain.chip"),'silver');
});
test('原承诺可读档履行，模型的台词和补丁不能改筹码',async()=>{
  const {run,json}=deal();
  run("act('accept');state=normalizeState(JSON.parse(JSON.stringify(state)));applyPatch({bargain:{amount:100},'bargain.amount':100,'shortChance.status':'won'})");
  assert.equal(run('state.bargain.amount'),5);
  assert.equal(run("Bargain.commit(state.bargain,'send','',state.bargain.rev,'')"),true);
  assert.deepEqual(json('[state.protagonist.silver,state.npcs[npc].silver]'),[25,10]);
  const x=deal();
  assert.equal(await x.run(`callModel=async()=>JSON.stringify({reply:'我替她应了。',statePatch:{silver:100}});bargainReply(b,Bargain.plan(b,'talk','谁来收信？'),'talk',{controller:new AbortController()})`),'');
  assert.deepEqual(x.json('total()'),[20,15,80,'offer']);
});
