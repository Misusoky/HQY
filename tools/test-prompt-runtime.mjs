import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {world,BASE_SETUP} from './prompt-audit/harness.mjs';

test('全场独立复核从原始言行绑定第九件原物、第五张早单及真实听者，交出只扣一次',async()=>{
  const {run}=world();
  run(BASE_SETUP);
  run(`
    state.inventory=Array.from({length:26},(_,i)=>({name:'荷包第'+(i+1)+'件',count:2,category:'饰物',note:'原签'+i}));
    state.pending=Array.from({length:5},(_,i)=>({id:'pend-'+i,text:'差事'+i,work:{who:'方嫔',note:'原单'+i,next:'核对旧签',due:22}}));
    state.pending.push({id:'hidden',text:'密谈不可见',work:{who:'沈美人',note:'私账',due:26}});
    const chosen=state.inventory[8],who='方嫔';
    sceneCtx={who,cast:[who,'沈美人'],lines:[
      {who:'me',text:'差事0的旧签不要改，原样留下。',listener:who},
      {who:'npc',name:who,text:'我会照旧留着。'},
      {who:'me',text:'荷包第9件送你。',listener:who},
      {who:'npc',name:who,text:'我收下荷包第9件了。'}
    ],itemSelections:[{basis:2,who,item:chosen,canTransfer:true}]};
    const rows=Game.sceneItemReviewRows(sceneCtx),items=Game.sceneItemCandidates(sceneCtx,rows);
    const entries=dialogueTaskEntries(state,sceneCtx,['方嫔']);
    UI.updateStatusbar=UI.flashDeltas=()=>{};
    const captures=[];
    callModel=async(_,opts)=>{
      const data=JSON.parse(opts.messages.at(-1).content);captures.push(data);
      const result=Object.fromEntries(data.fields.map(k=>[k,[]]));
      result.playerItemTransfers=[{id:'I9',item:chosen.name,sender:'player',recipient:who,count:1,gift:false,
        status:'accepted',line:'L3',answerLine:'L4'}];
      return JSON.stringify(result);
    };
  `);
  await run(`reviewDialogueRecord(state,sceneCtx,rows,entries,items,['taskUpdates','sceneItemTransfers']).then(({result})=>{
    reviewedDialoguePayloads.add(result);
    Game.settleSceneItemReview(result,sceneCtx,items,rows);
    Game.settleSceneItemReview(result,sceneCtx,items,rows);
  })`);
  const [input,...rest]=JSON.parse(run('JSON.stringify(captures)'));
  assert.equal(rest.length,0);
  assert.equal(input.items.length,26);
  assert.equal(input.items.find(v=>v.id==='I9').note,'原签8');
  assert.equal(input.selections[0].id,'I9');
  assert.equal(input.tasks.length,5);
  assert.equal(input.tasks.find(v=>v.id==='T5').note,'原单0');
  assert.doesNotMatch(JSON.stringify(input),/密谈不可见|私账/);
  assert.equal(run('chosen.count'),1);
  assert.equal(run('state.inventory.filter(i=>i.count===2).length'),25);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run("state.inventory.find(i=>i.name==='荷包第9件').count"),1);
});

test('小红书按完整 UTF-16 内容含平台提示卡在 12000，超一字符或一条消息就不调用生成',async()=>{
  const {run,ctx}=world();
  run(readFileSync('platforms/xhs/adapter/xhs-runtime.js','utf8'));
  const calls=[];
  ctx.window.xhs={AI:{createModel:()=>({generateText:async spec=>{calls.push(spec);return {}}})}};
  const send=messages=>ctx.XhsRuntime.request({messages,max_tokens:6000});
  const msg=content=>({role:'user',content});
  const hint=(await ctx.XhsRuntime.fit([msg('')]))[0].content;
  const exact='𠮷'+'水'.repeat(11998-hint.length);
  await send([msg(exact)]);
  assert.equal(calls[0].messages[0].content,exact+hint);
  assert.equal(calls[0].max_output_tokens,2048);
  await assert.rejects(send([msg(exact+'。')]),e=>e.capacity===true);
  await assert.rejects(send(Array.from({length:41},()=>msg('旧事'))),e=>e.capacity===true);
  assert.equal(calls.length,1);
});

test('同一回合分别对两人说的话按分段听者传递，不改全场取证行',()=>{
  const {run}=world();
  run(BASE_SETUP);
  run(`sceneCtx={who:'方嫔',ledger:['密谈摘要'],lines:[{who:'npc',name:'抱琴',text:'花样给您。私信请藏好。',evidence:[
    {type:'say',text:'花样给您。',to:'方嫔'},{type:'say',text:'私信请藏好。',to:'沈美人'}
  ]}]}`);
  const reply=run('Game.sceneContextBlock()');
  assert.match(reply,/花样给您/);assert.doesNotMatch(reply,/私信|密谈摘要/);
  assert.equal(run('Game.sceneItemReviewRows(sceneCtx)[1].to'),'沈美人');
});

test('离场人物误入自拟行事回包及容量拒发均保留原稿，不扣资源、不退回本旬起点',async()=>{
  for(const reason of ['exit','capacity']){
    const {run,json}=world();
    run(BASE_SETUP);
    run(`
      state.npcs.方嫔.dead=true;
      const draft='请抱琴去内务府问问纸墨份例。';
      const original=JSON.stringify([state.energy,state.inventory,state.protagonist.silver,state.turn]);
      const errors=[],cards=[],escapes=[],toasts=[],sheets=[];
      Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},openSheet(x){sheets.push(x)},updateStatusbar(){},flashDeltas(){},errCard(s){cards.push(s)}});
      Game.handleCallErr=e=>errors.push(e.message);
      Game.escapeStuck=()=>escapes.push('escapeStuck');
      Game.applySceneBg=Game.backHome=schedulePalaceNotices=()=>{};
      toast=s=>toasts.push(s);
      const blocked={hasEvent:true,narrative:'方嫔亲自走来。',scene:{state:'ongoing',who:'方嫔',line:'请坐。'},statePatch:{}};
      const assertBlocked=guardExitedStory(JSON.parse(JSON.stringify(blocked)),state)._exitBlocked;
    `);
    assert.equal(run('assertBlocked'),true);
    await run(`callModel=async()=>{${reason==='capacity'?"throw Object.assign(Error('本轮超限，未发出。'),{capacity:true})":"return JSON.stringify(blocked)"}};
      Game.round1('离线普通工作','行事',20,{freeAction:true,mode:{kind:'act',text:draft},draft,allowScene:true})`);
    assert.equal(run('phase'),'FOCUS_SELECT');
    assert.equal(run('UI._focusDraft.text'),run('draft'));
    assert.equal(run('lastRequest'),null);
    assert.deepEqual(json('escapes'),[]);
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('cards'),[]);
    assert.deepEqual(json('sheets'),['宫务']);
    assert.match(run('toasts.at(-1)'),/原稿已放回行事栏/);
    assert.equal(run('JSON.stringify([state.energy,state.inventory,state.protagonist.silver,state.turn])'),run('original'));
  }
});
