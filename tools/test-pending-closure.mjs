import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(title='为闻人采女添笔墨'){
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),c,{filename:file});
  }
  const run=code=>vm.runInContext(code,c);
  c.title=title;
  run(`const item={id:'existing',t:title,work:{note:'',next:'',due:null}};
    state={turn:5,energy:100,pending:[item],inventory:[],protagonist:{},npcs:{},relationships:{}};
    const logs=[],act={key:'existing',text:title,cost:20};
    chronicleAdd=t=>logs.push(t);syncActionState=()=>{}; toast=()=>{}; Game.bubble=()=>{};`);
  return {c,run,apply(p,extra=''){c.payload=p;run(extra+'; Game.applyPendingOutcome(act,payload)')}};
}
const supplied='你叫素心去内务府问笔墨的事。她去了一炷香，回来回话：内务府说玉堂殿西偏院添笔墨的条子已批，纸墨昨日就送去了，闻人采女亲手接的。你让她把话再说一遍。';

test('漏标或误标了空泛追问，正文却明确送达并亲收：同一事项只办结扣费一次',()=>{
  for(const pendingOutcome of [undefined,{status:'progress',note:supplied,next:'继续追问结果。'}]){
    const {c,run,apply}=fixture();
    apply({narrative:supplied,pendingOutcome});
    assert.equal(c.payload.pendingOutcome.status,'done');
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.energy'),80);
    assert.match(run('logs[0]'),/纸墨昨日就送去了，闻人采女亲手接的/);
    run('Game.applyPendingOutcome(act,payload)');
    assert.equal(run('state.energy'),80);
  }
});

test('其他事项也可凭实际演出的照应补办结，不能照信玩家猜测或编造引文',()=>{
  const {c,run,apply}=fixture('查明朱钗的来处');
  const quote='内务府已查清朱钗原从南库拨出';
  apply({narrative:'她看了你一眼。',pendingOutcome:{status:'progress',goalReached:true,completionEvidence:quote}},
    `sceneCtx={pendingWork:act,lines:[{who:'me',text:${JSON.stringify(quote)}}]}`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.energy'),100);
  apply({narrative:'她把卷条打开。',pendingOutcome:{status:'progress',goalReached:true,completionEvidence:quote}},
    `sceneCtx.lines.push({who:'npc',name:'素心',text:${JSON.stringify(quote)}})`);
  assert.equal(c.payload.pendingOutcome.status,'done');
  assert.equal(run('state.pending.length'),0);
});

test('只批未送、对方不对、客观还要下一步和实际交物未获确认都不能补办结',()=>{
  for(const narrative of [
    '内务府已准补纸墨，明日再给闻人采女送去，她尚未亲手接。',
    '纸墨昨日送去了，刘采女亲手接的。闻人采女还在等。',
    '传闻纸墨昨日送去了，闻人采女亲手接的。',
  ]){
    const f=fixture();
    f.apply({narrative,pendingOutcome:{status:'progress',next:'继续追问结果。'}});
    assert.equal(f.run('state.pending.length'),1);
    assert.equal(f.run('state.energy'),100);
  }
  const f=fixture();
  f.apply({narrative:supplied,pendingOutcome:{status:'progress',next:'去西偏院取回笔墨收条。'}});
  assert.equal(f.run('state.pending.length'),1);
  const h=fixture();
  h.apply({narrative:supplied,pendingOutcome:{status:'progress',accepted:false}},`act.delivery={it:{name:'笔墨',count:1},need:{name:'笔墨'}};state.inventory=[act.delivery.it]`);
  assert.equal(h.run('state.inventory[0].count'),1);
  assert.equal(h.run('state.pending.length'),1);
  assert.equal(h.run('state.energy'),100);
});

test('旧档已有明确回话，点办理只补归档，不重跑差事或扣第二次精力',()=>{
  const {c,run}=fixture();
  c.saved=supplied;
  run(`item.work.note=saved;item.work.next='继续追问结果。';phase='FOCUS_SELECT';
    UI.closeSheet=()=>{};Game.round1=()=>{throw Error('不应重跑')};Game.pendingAction('existing')`);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('state.energy'),100);
  assert.match(run('logs[0]'),/闻人采女亲手接的/);
});

test('初次交办允许约回音；到期回话无结果时保留日期，可再试且不另开一场',()=>{
  const {run,apply}=fixture('问娘娘能否借藏书阁的书');
  apply({narrative:'素心去传了话，娘娘答应下旬回话。',pendingOutcome:{status:'waiting',wait:1,success:false}});
  assert.equal(run('item.work.due'),6);
  run(`state.turn=6;phase='FOCUS_SELECT';UI.closeSheet=()=>{};
    var req;Game.round1=(msg,focus,cost,opts)=>{req={msg,opts}};Game.pendingAction('existing');`);
  assert.equal(run('req.opts.allowScene'),false);
  assert.equal(run('req.opts._pendingWork.finalReply'),true);
  assert.match(run('req.msg'),/一次给出能兑现的结论.*不能下旬再报/);
  apply({narrative:'这件事还没决定，下旬再回话。',pendingOutcome:{status:'waiting',wait:1}},'act.finalReply=true;act.cost=0');
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('item.work.due'),6);
  assert.equal(run('logs.length'),0);
  assert.match(run('payload.pendingOutcome.note'),/听回话.*重试/);
  assert.equal(run('state.energy'),100);
});

test('明确拒绝和实际收到都在约期办结，不误扣物品或精力',()=>{
  for(const success of [true,false]){
    const {run,apply}=fixture();
    apply({narrative:success?supplied:'内务府拒绝补发，本次未成。',pendingOutcome:{status:'done',success}},
      'act.finalReply=true;act.cost=0');
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.energy'),100);
    assert.match(run('logs.at(-1)'),success?/办结/:/未成/);
  }
});

test('别的剧情遇到已到期的对方回话，明确推迟不再改约下一旬',()=>{
  const {run}=fixture('问沈选侍是否借伞');
  run(`state.npcs.沈选侍={name:'沈选侍',rank:'选侍'};item.dialogueTask={actor:'npc',npc:'沈选侍'};
    item.work.due=5;
    var delayed='我还没问清楚，下旬给你回话。';
    var ev=settleDialogueTasks(state,{taskUpdates:[{op:'update',id:'T1',actor:'npc',next:'下旬给回话',wait:1,
      source:'say',speaker:'沈选侍',quote:delayed}]},[{ref:'T1',row:item}],[{type:'say',who:'沈选侍',text:delayed}],{who:'沈选侍'});`);
  assert.equal(run('ev[0].result'),'failed');
  assert.equal(run('state.pending.length'),0);
});

test('主动问问不是到期听回话：保留原待办，实质进展只改原条目',()=>{
  const {run,apply}=fixture('追问嬷嬷能否收徒');
  run(`item.dialogueTask={actor:'npc',npc:'宋嬷嬷'};item.work.note='已托人去问。';item.work.next='等宋嬷嬷回话。';
    phase='FOCUS_SELECT';UI.closeSheet=()=>{};
    var req;Game.round1=(msg,focus,cost,opts)=>{req={msg,opts}};Game.pendingAction('existing');`);
  assert.match(run("UI.sheetPendingDetail('existing')"),/主动问问/);
  assert.equal(run('req.opts._pendingWork.finalReply'),false);
  assert.equal(run('req.opts._pendingWork.activeCheck'),true);
  assert.match(run('req.msg'),/主动问进度.*不是最终回话/);
  const mode='act.activeCheck=true;act.cost=0';
  const narrative='本轮没有得到明确结果，就此结案。';
  apply({narrative,pendingOutcome:{status:'done',success:false,note:narrative}},mode);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('item.work.note'),'已托人去问。');
  const progress='宋嬷嬷已经看过针线样子，还在考虑。';
  apply({narrative:progress,pendingOutcome:{status:'waiting',note:progress,wait:2,next:'改日去找她。'}},mode);
  assert.equal(run('state.pending.length'),1);
  assert.match(run('item.work.note'),/已经看过针线样子/);
  assert.equal(run('item.work.next'),'等宋嬷嬷回话。');
  assert.equal(run('item.work.due'),null);
  assert.equal(run('item.dialogueTask.actor'),'npc');
  const refused='宋嬷嬷明确拒绝收徒，因旧伤不能再教女红。';
  apply({narrative:refused,pendingOutcome:{status:'done',success:false,note:refused}},mode);
  assert.equal(run('state.pending.length'),0);
  assert.match(run('logs.at(-1)'),/未成.*旧伤/);
  assert.equal(run('state.energy'),100);
});

test('约期已到，即使由 NPC 负责也走听回话，不能误当主动问进度',()=>{
  const {run}=fixture();
  run(`item.dialogueTask={actor:'npc',npc:'素心'};item.work.due=5;phase='FOCUS_SELECT';
    UI.closeSheet=()=>{};var req;Game.round1=(msg,focus,cost,opts)=>{req={msg,opts}};Game.pendingAction('existing');`);
  assert.match(run("UI.sheetPendingDetail('existing')"),/听回话/);
  assert.equal(run('req.opts._pendingWork.finalReply'),true);
  assert.equal(run('req.opts._pendingWork.activeCheck'),false);
});

test('按实际台词说话人纠正宫人自称，不动妃嫔、转述、动作和宫室',()=>{
  const {run}=fixture();
  run(`state.protagonist.name='闻人令仪';
    state.npcs={青禾:{name:'青禾',servant:{role:'maid'}},小周:{name:'小周',servant:{role:'eunuch'}},
      宋嬷嬷:{name:'宋嬷嬷',servant:{role:'matron'}},王贵妃:{name:'王贵妃',rank:'正二品 贵妃'}};
    sceneCtx={who:'青禾',lines:[]};Game.bubble=()=>{};Game.quoteBubble=()=>{};
    Game.sayParts([{type:'say',who:'青禾',text:'药本宫去送，只说是娘娘的恩典。（抬眼）不打紧，本宫不多问一句旁的。'},
      {type:'quote',who:'闻人令仪',text:'明日替本宫送药。'},{type:'say',who:'王贵妃',text:'本宫去一趟。'}],'青禾');`);
  assert.match(run('sceneCtx.lines[0].text'),/药奴婢去送.*不打紧，奴婢不多问/);
  assert.equal(run('sceneCtx.lines[1].text'),'明日替本宫送药。');
  assert.equal(run('sceneCtx.lines[2].text'),'本宫去一趟。');
  assert.equal(run("sceneServantSpeech('小周','本宫这就去。')"),'奴才这就去。');
  assert.equal(run("sceneServantSpeech('宋嬷嬷','本宫已把话传下。')"),'老奴已把话传下。');
  assert.equal(run(`sceneServantSpeech('青禾','娘娘说：「本宫明日去。」奴婢已在本宫的值房候着。')`),'娘娘说：「本宫明日去。」奴婢已在本宫的值房候着。');
  assert.equal(run("sceneServantSpeech('闻人令仪','本宫要去送药。')"),'本宫要去送药。');
});
