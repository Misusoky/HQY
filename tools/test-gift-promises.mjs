import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function makeEnv(){
  const store=new Map();
  const nodes=new Map();
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,{value:'',innerHTML:'',textContent:'',scrollTop:0,scrollHeight:0,
      classList:{add(){},remove(){},toggle(){}},style:{},setAttribute(){},getAttribute(){return ''}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({
    console,setTimeout(){},clearTimeout(){},navigator:{},location:{search:'',hostname:''},
    window:{addEventListener(){}},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get,getElementById:get},
    localStorage:{
      getItem:k=>store.has(k)?store.get(k):null,
      setItem:(k,v)=>{if(ctx._failSave)throw new Error('QuotaExceeded');store.set(k,String(v))},
      removeItem:k=>store.delete(k)
    }
  });
  for(const name of ['content','rules','wardrobe','storage','model','ui','game']){
    vm.runInContext(readFileSync('js/'+name+'.js','utf8'),ctx,{filename:name+'.js'});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`
    globalThis._failSave=false;
    const baseInvCount=0;
    state={
      turn:4,energy:80,runId:'gift-promise-test',craftSeeded:true,
      time:{era:'景和',year:1,month:3,xun:'上旬'},
      world:{emperor:{name:'周景明'}},emperor:{},
      protagonist:{name:'闻人令仪',rank:'妃',silver:20,attributes:{忌惮:60},skills:{},maids:['晚晴']},
      servantIds:['晚晴'],
      npcs:{
        方嫔:{name:'方嫔',rank:'嫔',known:true,silver:10},
        沈美人:{name:'沈美人',rank:'美人',known:true,silver:10,inventory:[
          {name:'玫瑰酥',kind:'食物',count:1,quality:'寻常'},
          {name:'易容膏',kind:'道具',count:1},
          {name:'万年灵芝',mat:true,matTier:4,count:1}
        ]},
        晚晴:{name:'晚晴',rank:'宫女',servant:{status:'当差'}},
        皇帝:{name:'皇帝',rank:'天子'}
      },
      relationships:{
        皇帝:{type:'宠爱',value:50},
        方嫔:{type:'好感',value:40},
        沈美人:{type:'好感',value:30},
        晚晴:{type:'好感',value:25}
      },
      inventory:[],pending:[],chronicle:[],plots:[],npcLife:{turn:4,news:[]},
      dialogueReceipts:[],dialogueTaskClosed:[],factions:[],acquiredQueue:[]
    };
    const resetScene=(who='方嫔')=>{
      sceneCtx={who,cast:[who],lines:[],standalone:true,round:1};
      phase='EVENT_CHOICE';
    };
    resetScene('方嫔');
    const toasts=[],bubbles=[],logs=[];
    toast=m=>toasts.push(String(m));
    logXunAction=m=>logs.push(String(m));
    syncActionState=()=>{};
    UI.updateStatusbar=()=>{};
    UI.flashDeltas=()=>{};
    UI.sheetBack=()=>{};
    UI.markHtml=t=>t;
    schedulePalaceNotices=()=>{};
    settleAtXun=f=>f();
    storyInk=()=>null;
    Game.chatBusy=()=>{};
    Game.renderSceneOpts=()=>{};
    Game.scrollChatEnd=()=>{};
    Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false;
    Game.sceneMeta=()=>{};
    Game.handleCallErr=e=>{globalThis.lastErr=e;};
    Game.bubble=(who,name,text)=>bubbles.push({who,name,text:String(text)});
    const say=(text,who=sceneCtx.who)=>sceneCtx.lines.push({who:'npc',name:who,text});
    const act=(text,who=sceneCtx.who)=>sceneCtx.lines.push({who:'npc',name:who,text:'（'+text+'）'});
    const player=(text,listener=sceneCtx.who)=>sceneCtx.lines.push({who:'me',listener,text});
    const reload=()=>{
      state=JSON.parse(JSON.stringify(state));
      state.pending=normalizePending(state.pending,state.turn);
      state.dialogueReceipts=recentDialogueReceipts(state.dialogueReceipts,state.turn);
      state.dialogueTaskClosed=Array.isArray(state.dialogueTaskClosed)?state.dialogueTaskClosed.filter(row=>row&&typeof row==='object'&&Number.isSafeInteger(row.turn)&&row.turn<=state.turn):[];
      state.pending=state.pending.filter(row=>!dialogueProxyClosed(state,row)&&!dialogueOrderClosed(state,row));
      resetScene(sceneCtx?.who||'方嫔');
    };
    const advance=(turns=1)=>{
      for(let i=0;i<turns;i++){
        state.turn++;
        state.time=advanceTime(state.time,false);
        dialogueGiftArrivalTick();
      }
    };
    const reviewPrompts=[];
    const runAudit=(reviewReply,end=false)=>{
      callModel=async(msg,opts)=>{
        if(opts.expect==='dialogueReview'){
          reviewPrompts.push(opts.messages);
          if(reviewReply instanceof Error)throw reviewReply;
          return JSON.stringify(typeof reviewReply==='function'?reviewReply(JSON.parse(opts.messages.at(-1).content)):reviewReply);
        }
        return JSON.stringify({narrative:'',scene:{state:end?'resolve':'ongoing',who:sceneCtx.who,parts:[]}});
      };
      const p={dialogueFacts:[],dialogueGifts:[],taskUpdates:[],statePatch:{}};
      const rows=Game.sceneItemReviewRows(sceneCtx);
      const entries=dialogueTaskEntries(state,sceneCtx,rows.filter(r=>r.type==='say').map(r=>r.who));
      const items=Game.sceneItemCandidates(sceneCtx,rows);
      return Game.reviewDialogue(p,sceneCtx,rows,entries,items,end).then(ok=>{
        Game.dialogueTaskResult(p,entries,'',sceneCtx,{review:rows,deferSave:false});
        return {ok,p};
      });
    };
    flushAcquired=()=>{};
    phase='FOCUS_SELECT';
    saveActionProgress(true);
    phase='EVENT_CHOICE';
  `);
  return {ctx,run,store};
}

test('复现1：NPC 承诺「下旬送你个小玩意儿」（未指定具体物品）经复核后记入待办、期限为下旬、保留原话',async()=>{
  const {run}=makeEnv();
  run(`
    resetScene('方嫔');
    player('姐姐今日忙什么呢？');
    say('也没什么，下旬我送你个小玩意儿。');
  `);
  await run(`runAudit({
    dialogueFacts:[],taskUpdates:[],itemTransfers:[],
    dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',
      npc:'方嫔',item:'小玩意儿',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]
  })`);
  assert.equal(run('state.pending.length'),1,'未指定小礼应记入一条待办');
  assert.equal(run('state.pending[0].work.due'),5,'下旬应为 turn+1=5');
  assert.equal(run('state.pending[0].dialogueGift.direction'),'receive');
  assert.equal(run('state.pending[0].dialogueGift.unspecified'),true);
  assert.equal(run('state.pending[0].dialogueGift.giftType'),'trinket');
  assert.equal(run('state.pending[0].dialogueGift.promisedTurn'),4);
  assert.equal(run('state.pending[0].dialogueGift.proofLine'),'L2');
  assert.match(run('state.pending[0].dialogueGift.quote'),/小玩意儿/);
  assert.match(run('state.pending[0].work.note'),/小玩意儿/);
  assert.match(run('state.pending[0].t'),/方嫔.*小礼/);
  assert.equal(run('state.inventory.length'),0,'承诺当时不能提前入囊');
  assert.match(run('bubbles.map(b=>b.text).join("\\n")'),/待办已记下 · 等方嫔送来小礼｜三月下旬/);

  // 重复复核不得新增待办或改到期日
  await run(`runAudit({
    dialogueFacts:[],taskUpdates:[],itemTransfers:[],
    dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',
      npc:'方嫔',item:'小玩意儿',unspecified:true,giftType:'trinket',count:1,wait:3,line:'L2'}]
  })`);
  assert.equal(run('state.pending.length'),1,'重复复核不能新增');
  assert.equal(run('state.pending[0].work.due'),5,'重复复核不能改到期日');
});

test('复现2：主叙事漏报 dialogueGifts 且未标 dialogueCheck=action 时，复核仍会触发并记账',async()=>{
  const {run}=makeEnv();
  run(`
    resetScene('方嫔');
    player('姐姐下回还来吗？');
    say('下回过来，下旬我送你个小玩意儿。');
    const p={dialogueCheck:'none',scene:{state:'ongoing',who:'方嫔',parts:[]}};
    callModel=async(msg,opts)=>{
      if(opts.expect==='dialogueReview'){
        reviewPrompts.push(opts.messages);
        return JSON.stringify({dialogueFacts:[],taskUpdates:[],itemTransfers:[],
          dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',
            npc:'方嫔',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});
      }
      return JSON.stringify(p);
    };
    const rows=Game.sceneItemReviewRows(sceneCtx);
    const entries=dialogueTaskEntries(state,sceneCtx,['方嫔']);
    const items=Game.sceneItemCandidates(sceneCtx,rows);
    globalThis._res=Game.reviewDialogue(p,sceneCtx,rows,entries,items,false).then(ok=>{
      Game.dialogueTaskResult(p,entries,'',sceneCtx,{review:rows,deferSave:false});
      return ok;
    });
  `);
  await run('globalThis._res');
  assert.equal(run('reviewPrompts.length'),1,'主叙事漏标时也应触发独立复核');
  assert.equal(run('state.pending.length'),1,'应成功入账');
});

test('复现3：未定名小礼到期从赠主库存（有账）或低价目录（无账）确定性选取，刷新不重选，收下入库一次、谢绝为零',async()=>{
  // A. 有库存账的沈美人：只选普通可赠物（玫瑰酥），绝不选易容膏或稀有素材
  for(const accept of [true,false]){
    const {run}=makeEnv();
    run(`
      resetScene('沈美人');
      player('多谢姐姐记挂。');
      say('下旬我给你带个小玩意儿。');
    `);
    await run(`runAudit({
      dialogueFacts:[],taskUpdates:[],itemTransfers:[],
      dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',
        npc:'沈美人',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]
    })`);
    run(`advance(1);`);
    const firstPick=run('state.pending[0].dialogueGift.resolvedItem');
    assert.equal(firstPick,'玫瑰酥','有库存账须选可赠普通物，排除道具和稀有素材');
    assert.equal(run('state.pending[0].dialogueGift.stage'),'arrived');
    assert.match(run("state.npcLife.news.at(-1).text"),/沈美人遣人送来了先前答应的小礼——玫瑰酥/);
    run(`reload();advance(0);dialogueGiftArrivalTick();phase='FOCUS_SELECT';`);
    assert.equal(run('state.pending[0].dialogueGift.resolvedItem'),'玫瑰酥','刷新读档后不能重选');
    assert.match(run('UI.sheetPendingDetail(pendingKey(state.pending[0]))'),/来礼 · 玫瑰酥/);
    assert.equal(run('state.inventory.length'),0,'签收前不能入库');
    run(`const key=pendingKey(state.pending[0]);Game.answerIncomingGift(key,${accept});Game.answerIncomingGift(key,true);reload();advance(1);`);
    assert.equal(run('state.inventory.filter(x=>x.name==="玫瑰酥").reduce((s,x)=>s+x.count,0)'),accept?1:0);
    assert.equal(run('state.npcs.沈美人.inventory.find(x=>x.name==="玫瑰酥")?.count||0'),accept?0:1);
    assert.equal(run('state.pending.length'),0);
    assert.ok(run('state.dialogueReceipts.some(r=>r.kind==="gift"&&r.orderId?.startsWith("dialogue-gift-")&&r.stage==="'+(accept?'done':'refused')+'")'),'终态回执须关联原单 ID');
  }

  // B. 无库存账的方嫔：从低价普通商品确定性选取，刷新不重选
  const {run}=makeEnv();
  run(`
    resetScene('方嫔');
    player('那便多谢了。');
    say('下旬送你个小玩意儿。');
  `);
  await run(`runAudit({
    dialogueFacts:[],taskUpdates:[],itemTransfers:[],
    dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',
      npc:'方嫔',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]
  })`);
  run('advance(1);');
  const picked=run('state.pending[0].dialogueGift.resolvedItem');
  assert.ok(picked&&picked!=='小玩意'&&picked!=='小礼','应确定具体低价普通商品');
  run('reload();dialogueGiftArrivalTick();');
  assert.equal(run('state.pending[0].dialogueGift.resolvedItem'),picked,'刷新不能重选');
  assert.equal(run("MARKET_FALLBACK.find(x=>x.name==="+JSON.stringify(picked)+")?.tier"),'寻常');
});

test('复现4：明确桂花糕与未定名小礼各一例到期送达；反悔四原因各自有明确私下说明且关闭原单',async()=>{
  // 关系恶化
  {
    const {run}=makeEnv();
    run(`resetScene('方嫔');player('好啊。');say('下旬送你个小玩意儿。');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
    run(`state.relationships.方嫔={type:'仇恨',value:-10};advance(1);`);
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.inventory.length'),0);
    assert.match(run('state.npcLife.news.at(-1).text'),/你与方嫔的关系已有变化.*不再履行先前的赠礼之约/);
    assert.equal(run('state.dialogueReceipts.at(-1).stage'),'failed');
    assert.equal(run('state.dialogueReceipts.at(-1).failReason'),'relation');
    assert.equal(run('state.chronicle.some(c=>!c.knownTo&&/赠礼之约/.test(c.text||c))'),false,'失败说明必须是私下通知，不进公开宫闻');
  }
  // 人物退出
  {
    const {run}=makeEnv();
    run(`resetScene('方嫔');player('好啊。');say('下旬送你桂花糕。');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'桂花糕',count:1,wait:1,line:'L2'}]});`);
    run(`state.npcs.方嫔.dead=true;advance(1);`);
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.inventory.length'),0);
    assert.match(run('state.npcLife.news.at(-1).text'),/方嫔如今已不在宫中.*无法兑现/);
    assert.equal(run('state.dialogueReceipts.at(-1).failReason'),'exit');
  }
  // 无实物（有库存账但无可赠品）
  {
    const {run}=makeEnv();
    run(`resetScene('沈美人');state.npcs.沈美人.inventory=[{name:'易容膏',kind:'道具',count:1}];player('好啊。');say('下旬送你个小玩意儿。');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'沈美人',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
    run(`advance(1);`);
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.inventory.length'),0);
    assert.match(run('state.npcLife.news.at(-1).text'),/沈美人先前答应的礼物未能备齐.*就此作罢/);
    assert.equal(run('state.dialogueReceipts.at(-1).failReason'),'no_stock');
  }
  // 本人明确撤回（未指定小礼）
  {
    const {run}=makeEnv();
    run(`resetScene('方嫔');player('好啊。');say('下旬送你个小玩意儿。');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
    run(`player('上次说的东西呢？');say('先前的赠礼我收回了，不送了。');`);
    await run(`runAudit({dialogueFacts:[{kind:'gift',npc:'方嫔',target:'player',item:'小玩意',unspecified:true,stage:'withdrawn',source:'say',line:'L4'}],taskUpdates:[],itemTransfers:[],dialogueGifts:[]});`);
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.inventory.length'),0);
    assert.equal(run('state.dialogueReceipts.at(-1).stage'),'withdrawn');
    assert.match(run('state.dialogueReceipts.at(-1).text'),/方嫔收回了先前的赠礼之约/);
  }
});

test('复现5：已送达未签收后失去可交付条件（无库存/关系恶化），点收下不留空礼并结清说明；存档失败则原子回滚',async()=>{
  // A. 到期后原物被耗尽 -> 点收下结清并关闭原单
  {
    const {run}=makeEnv();
    run(`resetScene('沈美人');player('谢姐姐。');say('下旬送你玫瑰酥。');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'沈美人',item:'玫瑰酥',count:1,wait:1,line:'L2'}]});`);
    run(`advance(1);state.npcs.沈美人.inventory=[];phase='FOCUS_SELECT';`);
    assert.equal(run('state.pending[0].dialogueGift.stage'),'arrived');
    run(`Game.answerIncomingGift(pendingKey(state.pending[0]),true);`);
    assert.equal(run('state.pending.length'),0,'签收失败不能留下无法领取的空礼');
    assert.equal(run('state.inventory.length'),0);
    assert.equal(run('state.dialogueReceipts.at(-1).stage'),'failed');
    assert.equal(run('state.dialogueReceipts.at(-1).failReason'),'no_stock');
    assert.match(run('toasts.at(-1)'),/未能备齐.*就此作罢/);
  }
  // B. 存档失败原子回滚
  {
    const {run,ctx}=makeEnv();
    run(`resetScene('沈美人');player('谢姐姐。');say('下旬送你玫瑰酥。');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'沈美人',item:'玫瑰酥',count:1,wait:1,line:'L2'}]});`);
    run(`advance(1);phase='FOCUS_SELECT';`);
    ctx._failSave=true;
    run(`Game.answerIncomingGift(pendingKey(state.pending[0]),true);`);
    ctx._failSave=false;
    assert.equal(run('state.pending.length'),1,'保存失败必须保留待办');
    assert.equal(run('state.inventory.length'),0,'保存失败不能入库');
    assert.equal(run('state.npcs.沈美人.inventory.find(x=>x.name==="玫瑰酥").count'),1,'保存失败不能扣赠主库存');
    assert.equal(run('state.dialogueReceipts.length'),0,'保存失败不能留终态回执');
  }
  // C. 用 real normalizeState 验证旧档无新字段（使用真实在册妃嫔）
  {
    const {run}=makeEnv();
    run(`
      const raw={turn:4,energy:80,runId:'old-save',time:{era:'景和',year:1,month:3,xun:'上旬'},
        world:{emperor:{name:'周景明'}},emperor:{},
        protagonist:{name:'闻人令仪',rank:'妃',silver:20,attributes:{忌惮:60},skills:{}},
        npcs:{皇帝:{name:'皇帝',rank:'天子'}},relationships:{皇帝:{type:'宠爱',value:50}},
        inventory:[],pending:[{id:'dialogue-gift-4-receive-皇帝-桂花糕',t:'等皇帝送来 · 桂花糕',touch:4,createdTurn:4,
          dialogueGift:{npc:'皇帝',direction:'receive',item:'桂花糕',catalogue:1,sender:'皇帝',target:'player',stage:'promised'},
          work:{note:'皇帝答应差人送来「桂花糕」。',next:'等皇帝遣人送来。',due:5}}],
        chronicle:[],plots:[],npcLife:{turn:4,news:[]},factions:[]};
      state=normalizeState(raw);
    `);
    assert.equal(run('state.pending.length'),1);
    assert.equal(run('state.pending[0].dialogueGift.item'),'桂花糕');
    assert.equal(run('state.pending[0].dialogueGift.unspecified'),undefined);
    assert.equal(run('state.inventory.filter(x=>x.name==="桂花糕").length'),0);
  }
});

test('复现6：越权与边界——伪造说话者、转述、玩家主动give泛指、保护物品、错误数量、旧档无新字段均安全',async()=>{
  const {run}=makeEnv();
  run(`
    resetScene('方嫔');
    player('给我带个小玩意儿吧。');
    say('沈美人说她下旬要送你个小玩意儿。','方嫔');
  `);
  await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[
    {effective:true,asset:'item',stage:'promised',direction:'receive',npc:'沈美人',item:'小玩意',unspecified:true,count:1,wait:1,line:'L2'},
    {effective:true,asset:'item',stage:'promised',direction:'give',npc:'方嫔',item:'小玩意',unspecified:true,count:1,wait:1,line:'L1'},
    {effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'出宫腰牌',count:1,wait:1,line:'L2'},
    {effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,count:0,wait:1,line:'L2'},
    {effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,count:-2,wait:1,line:'L2'},
    {effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,count:1,wait:9,line:'L2'}
  ]})`);
  assert.equal(run('state.pending.length'),0,'以上非法礼约均不得入账');

  // 旧档无新字段正常读取，不补发
  run(`
    state.pending=[{id:'dialogue-gift-4-receive-方嫔-桂花糕',t:'等方嫔送来 · 桂花糕',touch:4,createdTurn:4,
      dialogueGift:{npc:'方嫔',direction:'receive',item:'桂花糕',catalogue:1,sender:'方嫔',target:'player',stage:'promised'},
      work:{note:'方嫔答应差人送来「桂花糕」。',next:'等方嫔遣人送来。',due:5}}];
    reload();
  `);
  assert.equal(run('state.pending.length'),1);
    assert.equal(run('state.pending[0].dialogueGift.item'),'桂花糕');
  assert.equal(run('state.pending[0].dialogueGift.unspecified'),undefined);
  assert.equal(run('state.inventory.length'),0);
});

test('复现7：皇帝与宫人走实际入口均能记账、到期送达、签收及退出处理',async()=>{
  // 皇帝（男主语「他」）
  {
    const {run}=makeEnv();
    run(`resetScene('皇帝');player('臣妾谢陛下。');say('下旬朕让人给你送个小玩意儿。','皇帝');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'皇帝',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
    assert.equal(run('state.pending.length'),1);
    run(`advance(1);phase='FOCUS_SELECT';`);
    assert.equal(run('state.pending[0].dialogueGift.stage'),'arrived');
    run(`Game.answerIncomingGift(pendingKey(state.pending[0]),true);`);
    assert.equal(run('state.inventory.length'),1);
    assert.equal(run('state.inventory[0].src'),'御赐');
    assert.equal(run('state.inventory[0].pawnable'),false);
  }
  // 宫人（已遣出视为退出）
  {
    const {run}=makeEnv();
    run(`resetScene('晚晴');player('回头带给我吧。');say('下旬奴婢给娘娘送个小玩意儿。','晚晴');`);
    await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'晚晴',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
    assert.equal(run('state.pending.length'),1);
    run(`state.npcs.晚晴.servant.status='已遣出';advance(1);`);
    assert.equal(run('state.pending.length'),0);
    assert.match(run('state.npcLife.news.at(-1).text'),/晚晴如今已不在宫中.*无法兑现/);
  }
});

test('复现8：提前交付具体礼物会核销同一 NPC 未定名小礼礼约，到期不再发第二件',async()=>{
  const {run}=makeEnv();
  run(`resetScene('方嫔');player('那我便等着了。');say('下旬我给你送个小玩意儿。');`);
  await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
  assert.equal(run('state.pending.length'),1);
  run(`act('把桂花糕递给你。');player('多谢姐姐，我收下了。');`);
  await run(`runAudit({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],itemTransfers:[{sender:'方嫔',recipient:'player',item:'桂花糕',count:1,gift:true,status:'accepted',line:'L3',answerLine:'L4'}]});`);
  assert.equal(run('state.pending.length'),0,'提前交付应核销原小礼礼约');
  assert.equal(run('state.inventory.filter(x=>x.name==="桂花糕").reduce((s,x)=>s+x.count,0)'),1);
  run(`advance(1);`);
  assert.equal(run('state.inventory.length'),1,'到期不能发第二件');
});

test('复现9：复核请求失败时保留可重试状态，下一轮会重试而不是默默跳过',async()=>{
  const {run}=makeEnv();
  run(`resetScene('方嫔');player('明日见。');say('下旬我送你个小玩意儿。');`);
  await run(`runAudit(new Error('network fail'))`);
  assert.equal(run('state.pending.length'),0,'失败时绝不能绕过证据直接写账');
  run(`player('对了，别忘了。');say('记得呢。');`);
  await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[{effective:true,asset:'item',stage:'promised',direction:'receive',npc:'方嫔',item:'小玩意',unspecified:true,giftType:'trinket',count:1,wait:1,line:'L2'}]});`);
  assert.equal(run('state.pending.length'),1,'重试复核成功后应记下原礼约');
});

test('复现10：复核提示词包含未定名小礼指引且禁止补物件/入库',async()=>{
  const {run}=makeEnv();
  run(`resetScene('方嫔');player('明日见。');say('下旬我送你个小玩意儿。');`);
  await run(`runAudit({dialogueFacts:[],taskUpdates:[],itemTransfers:[],dialogueGifts:[]})`);
  const sys=run('reviewPrompts.at(-1)?.[0]?.content||""');
  assert.match(sys,/小玩意/);
  assert.match(sys,/unspecified:true/);
  assert.match(sys,/禁止擅自补具体物件|不得擅自补具体物件/);
});
