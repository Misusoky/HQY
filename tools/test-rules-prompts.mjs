import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

// 从真实入口截取发出前的 messages。无网络、无文本判分，也不让 mock 返回的剧情参与输入计量。
function sample(actor='方嫔'){
  const {run,json}=fixture();
  run(`cleanStart();state.turn=4;state.energy=80;state.inventory=[];state.pending=[];state.plots=[];
    const who='${actor}',when='申时',where='御花园',word='西边那棵老树今年还开花么？',all=[];
    state.npcs={方嫔:{name:'方嫔',realName:'方岚',rank:'嫔',known:true},沈美人:{name:'沈美人',realName:'沈钦',rank:'美人',known:true},
      抱琴:{name:'抱琴',rank:'宫女',known:true,servant:{role:'贴身宫女'}},皇帝:{name:'皇帝',rank:'皇帝',known:true}};
    state.servantIds=['抱琴'];state.relationships={皇帝:{type:'宠爱',value:51},方嫔:{type:'好感',value:44},沈美人:{type:'好感',value:42}};
    state.schemes=[];state.npcLife={turn:4,news:[]};state.plotMeta={graceTurn:5};
    const lines=[{who:'npc',name:who,text:'你也来赏花么？'}];
    sceneCtx={who,cast:[who],meta:{where,when},maid:who==='抱琴',lines,ledger:[],round:1,brief:{kind:'social',question:'寻常见面'}};
    phase='EVENT_CHOICE';Game.chatBusy=Game.bubble=UI.showBusy=()=>{};
    callModel=(msg,opts)=>{const sent=opts.messages||buildMessages(msg,opts);all.push(sent);return new Promise(()=>{})};`);
  const capture=code=>{
    run(code);
    assert.equal(run('all.length'),1);
    return json('all[0].map(x=>x.content)');
  };
  return {run,json,capture};
}
const occurrences=(text,part)=>text.split(part).length-1;
const answer="lines.push({who:'me',text:word,listener:who},{who:'npc',name:who,text:'开了，白得像一场雪。'})";
for(const [actor,entry,limit] of [
  ['方嫔','接话',12500],['方嫔','收场',15500],['皇帝','接话',12800],['沈美人','登门',17500],['抱琴','接话',12800]
])test(actor+entry+'只收本阶段的规则与一次输入',t=>{
  const {run,capture}=sample(actor);
  const messages=capture(entry==='登门'?"sceneCtx=null;phase='FOCUS_SELECT';Game.visitNpc(who)":
    entry==='收场'?answer+';Game.sceneEnd()':'Game.sceneRound(word)');
  const text=messages.join('');
  t.diagnostic(actor+entry+' 输入字符 '+text.length+'（'+messages.map(x=>x.length).join(' + ')+'）');
  assert.ok(text.length<limit);
  assert.equal(occurrences(text,run('word')),entry==='登门'?0:1);
  assert.equal(occurrences(text,run('DUTY_AUTHORIZATION_RULE')),1);
  assert.equal(occurrences(text,'【办理权限】'),1);
  assert.doesNotMatch(text,/只做事实复核|只填 L 编号|stopped 为本场|witnessLines|实录中的身份键/);
  assert.match(text,/实际目标.*petition.*inquiry/);
  assert.match(text,/status 用 paid.*held.*carrier.*pending.*refused.*withdrawn/);
  if(entry==='收场'){
    assert.match(text,/整场待办审查.*整场实况（按时序）/s);
    assert.equal(occurrences(text,'开了，白得像一场雪。'),1);
  }else if(entry==='接话'){
    assert.equal(occurrences(text,'你也来赏花么？'),1);
    assert.match(text,/dialogueCheck.*action.*uncertain.*none/);
    assert.match(text,/当场|当前/);
    if(actor==='皇帝') assert.match(text,/御前引荐只限 introductions/);
    if(actor==='抱琴') assert.match(text,/受合礼赏赐.*收礼与应承差事分开/);
    if(actor==='方嫔') assert.doesNotMatch(text,/若本场 servant 非空/);
  }
});

test('不同轮次确实说过的相同原话各留一份，未在场时的私话不补入',()=>{
  const {run,capture}=sample();
  const text=capture(`lines.unshift({who:'me',listener:'沈美人',text:'暗中替我收好。'},
    {who:'npc',name:'沈美人',text:'已收妥在柜中。'},{who:'me',text:word,listener:who});Game.sceneRound(word)`).join('');
  assert.equal(occurrences(text,run('word')),2);
  assert.doesNotMatch(text,/暗中替我收好|已收妥在柜中/);
});

test('只有实录复核得到跨轮行号、原授权与具体在场人的专用字段',()=>{
  const {run,capture}=sample();
  const [system,record]=capture(answer+`;reviewDialogueRecord(state,sceneCtx,Game.sceneItemReviewRows(sceneCtx),[],[],
    ['dialogueFacts','dialogueGifts','taskUpdates'])`);
  const data=JSON.parse(record);
  assert.deepEqual(data.rows.map(x=>[x.line,x.who]),[['L1','方嫔'],['L2','player'],['L3','方嫔']]);
  assert.equal(data.rows[1].text,run('word'));
  assert.equal(data.rows[1].listener,'方嫔');
  assert.deepEqual(data.roles.map(x=>x.npc),['方嫔']);
  assert.match(system,/只做事实复核.*引用只填 L 编号/);
  assert.doesNotMatch(system,/逐轮尚无行号|kind:charter|kind:life、|kind:office、|kind:teach、|kind:introduction、/);
  assert.match(system,/stopped 为本场.*原授权/);
  assert.match(system,/独立多笔款项.*更正.*原授权/);
  for(const field of ['dialogueFacts','dialogueGifts','taskUpdates','payments','itemTransfers'])assert.ok(data.fields.includes(field));
  const eligible=run('dialogueRoleRules([{charter:{},life:{},office:{},lesson:"舞",introductions:[]}])');
  for(const name of ['charter','life','office','teach','introduction'])assert.ok(eligible.includes('kind:'+name));
});

test('送物、献艺、对弈和问诊的附言在出站消息中各一次，仍保留完整玩家行',()=>{
  for(const action of [
    "Game.giftMsg({name:'丝帕',count:1},who,word,true,row)",
    "Game.perfMsg({improv:true,skill:'琴'},who,word,row)",
    "Game.chessMsg(null,who,{my:7,opp:5,bonus:0,result:'lose'},word,row)",
    "Game.consultMsg(null,who,word,row)"
  ]){
    const {run}=sample();
    const msg=run(`const row=Game.sendSceneAct(${action.includes('giftMsg')?"''":"'（见礼）'"},word);
      buildSceneSystem(who,true)+${action}`);
    assert.equal(occurrences(msg,run('word')),1);
    assert.equal(occurrences(msg,'你也来赏花么？'),1);
    assert.equal(run('Game.sceneItemReviewRows(sceneCtx).at(-1).text'),run('row.text'));
    assert.doesNotMatch(msg,/精力已由前端扣|用 statePatch 写关系、恩宠、任务|且必须结算|仍待决定 pending/);
    assert.match(msg,/物品、银两、送礼收益、精力和胜负由游戏核算/);
  }
});
