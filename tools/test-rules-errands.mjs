import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function orders(){
  const f=fixture();
  f.run(`cleanStart();state.turn=10;state.time={era:'景平',year:2,month:6,xun:'上旬'};
    state.pending=[];state.plots=[];state.schemes=[];state.chronicle=[];
    state.npcs.素心={name:'素心',rank:'宫女',known:true};state.npcs.春岚={name:'春岚',rank:'宫女',known:true};
    state.relationships.素心=state.relationships.春岚={type:'好感',value:32};
    const reset=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const all=()=>state.pending.filter(x=>!isHeirRiteRow(x));
    const titles=()=>all().map(pendText);
    const first='核对绣房领料簿上月彩线',second='核对绣房领料簿上月丝绢';
    const text='你把两桩事分别记了下来。一桩核对彩线，另一桩核对丝绢。';
    const input='我自己去看彩线和丝绢的用量。';
    const player=(title,request)=>({title,status:'accepted',actor:'player',next:'去问绣房',request,evidence:text});
    const a=player(first,'彩线'),b=player(second,'丝绢');
    const post=(patch,narrative=text,extra={},meta={opts:{mode:{kind:'act',text:input}}})=>{
      const p={narrative,statePatch:patch,...extra};const checked=settlementPatch(p,null,meta);
      applyPatch(checked,castSetOf(p));return checked;
    };
    const start=()=>post({pending:{add:[a,a,b]},'pending.add':b});
    const field=(x,status='done',evidence=text)=>({...pendingReference(x),status,evidence});
    const enter=()=>{const late=stalePending();return dialogueTaskEntries(state,{who:'素心',errands:late})};
    UI.flashDeltas=UI.updateStatusbar=()=>{};toast=()=>{};`);
  return f;
}

test('相同长句、不同物件与地点均不并单，正文提到下一步不吞掉另一件，跨旬、读档保持原编号',()=>{
  const {run,json}=orders();
  run(`start();const pair=all().map(x=>x.id);const third='去问绣房';
    addPending(third);addPending('到尚衣局查红绫领料簿');addPending('到内务府查红绫领料簿');
    state.turn++;reset();reset()`);
  assert.deepEqual(json('titles()'),json("[first,second,third,'到尚衣局查红绫领料簿','到内务府查红绫领料簿']"));
  assert.equal(run('new Set(all().map(x=>x.id)).size'),5);
  assert.deepEqual(json('all().slice(0,2).map(x=>x.id)'),json('pair'));
  run("const r=all()[0];pendingRecord(r,{note:'取到白纸'});pendingRecord(r,{note:'送到白纸'})");
  assert.match(run('r.note'),/取到白纸.*送到白纸/);
  assert.equal(run("addPending(first)"),false);
});

test('非对白只收玩家确切吩咐与本次正文均有据的事项，禁止冒名原单、旧事重放和替玩家承领',()=>{
  const {run,json}=orders();
  for(const bad of ["{id:'S1'}","{evidence:'不在正文内'}","{request:'他人承诺'}","{status:'done'}","{status:'proposed'}",
      "{status:'withdrawn'}","{actor:'npc'}","{next:''}","{wait:4}","{delivery:{title:'笼统物品'}}"]){
    run("post({pending:{add:[{...a,..."+bad+"}]}})");
    assert.equal(run("all().length"),0,bad);
  }
  for(const exclusion of ["{hasEvent:true}","{_exitBlocked:true}","{scene:{state:'ongoing'}}"]){
    run("post({pending:{add:[a]}},text,"+exclusion+")");
    assert.equal(run('all().length'),0,exclusion);
  }
  run(`post({'pending.add':['身世旧闻',a]},text,{}, {opts:{visitId:'素心',mode:{text:input}}});
    state.dialogueTaskClosed=[{topic:first,npc:'素心',turn:state.turn}];start()`);
  assert.deepEqual(json('titles()'),json('[second]'));
});

test('增删改混用点路径与整对象，必须核原编号、凭据及状态，已移除的同条不续期、不重建',()=>{
  const {run,json}=orders();
  run(`start();const [x,y]=all();
    const wrong=[{...field(x),id:undefined},{...field(x),id:y.id},{...field(x),text:y.t},
      field(x,'done','不存在'),field(x,'pending'),field(x,'withdrawn'),field(x,'plot')];
    post({pending:{remove:wrong}});
    post({pending:{add:[a,b],update:[{...field(x,'progress'),next:'无效步骤'}]},
      'pending.remove':[field(x)],'pending.update':[{...field(y,'waiting'),wait:2,next:'听回话'}]});
    reset();`);
  assert.deepEqual(json('titles()'),json('[second]'));
  assert.deepEqual(json('[all()[0].id,all()[0].work.due,all()[0].work.next]'),json("[y.id,12,'听回话']"));
  run("post({'pending.remove':field(y)});state.turn=12;post({'pending.remove':field(y)})");
  assert.equal(run('all().length'),1);
  run("applyPatch({'pending.remove':[{id:y.id}],pending:{add:[b]}})");
  assert.equal(run("all().length"),0);
});

test('旧档无号同题按承领人和目标分开，标题撞号时界面与程序均不串单，准确引用原编号仍能办',()=>{
  const {run,json}=orders();
  run(`const order=(npc,target)=>({t:first,dialogueTask:{actor:'npc',npc,scope:'inquiry',target},work:{due:14}});
    state.pending=[order('素心','春岚'),order('春岚','素心'),order('春岚','皇帝'),
      {t:'没有编号的旧纸条',work:{who:'素心'}},{t:'没有编号的旧纸条',work:{who:'春岚'}},
      {id:'另一个标题',t:'有编号的旧约'},'另一个标题',
      '抄医书',{t:'抄医书',work:{next:'已抄半卷',due:13}}];
    reset();const copy=all().map(x=>[x.id,pendText(x)]);reset();`);
  assert.equal(run('all().length'),8);
  assert.deepEqual(json('all().map(x=>[x.id,pendText(x)])'),json('copy'));
  assert.equal(run('pendingExact(first)'),null);
  assert.equal(run("pendingExact('另一个标题')"),null);
  assert.equal(run("pendingExact({id:'另一个标题'}).t"),'有编号的旧约');
  assert.equal(run("pendingExact('抄医书').work.due"),13);
  assert.equal(run('all().every(x=>pendingByKey(pendingKey(x))===x)'),true);
  assert.deepEqual(json("all().filter(x=>x.work?.who).map(x=>x.work.who)"),['素心','春岚']);
});

test('发酵、会面和原单号衔接。普通串门不夹带未关联的琐事，实际经手人可只办其中一件',async()=>{
  const {run,json}=orders();
  run(`start();state.turn+=STALE_PLOT_XUN;
    const empty=dialogueTaskEntries(state,{who:'素心'});
    const entries=enter(),chosen=entries.find(e=>pendText(e.row)===first);
    const ctx={who:'素心',taskRefKeys:entries.map(x=>pendingKey(x.row))};
    const afterOpen=dialogueTaskEntries(state,ctx);
    const done={op:'done',stage:'done',result:'success',npc:'素心',id:chosen.ref,line:'L2'};
    const speech='上月彩线的数目已核对清楚，全在这里。';
    sceneCtx=ctx;
    const reviews=[];
    const reply=async(type,other=false)=>{
      const rows=[{type:'player',listener:'素心',text:'那一桩可有回话？'},{type,who:'素心',text:speech}];
      // 旧单须由独立的原单复核确认行号，首次回包无权自填 orderVerified。
      callModel=async(_,opts)=>{
        const data=JSON.parse(opts.messages[1].content);
        reviews.push(data);
        const id=other?entries.find(e=>e!==chosen).ref:chosen.ref;
        return JSON.stringify(data.fields.includes('taskClosures')?
          {taskClosures:[{id,stage:'done',line:'L2'}]}:{taskUpdates:[{...done,orderVerified:true}]});
      };
      const {result:p}=await reviewDialogueRecord(state,ctx,rows,afterOpen,[],['taskUpdates']);
      bindDialogueEvidence(p,rows);return settleDialogueTasks(state,p,afterOpen,rows,ctx,{fullReview:true});
    };`);
  assert.equal(run('empty.length'),0);
  assert.equal(run('afterOpen.length'),2);
  assert.equal(run('afterOpen.find(x=>x.ref===chosen.ref).row===chosen.row'),true);
  assert.equal((await run("reply('quote')")).length,0);
  assert.equal((await run("reply('say',true)")).length,0);
  assert.deepEqual(json('titles()'),json('[first,second]'));
  assert.equal((await run("reply('say')")).length,1);
  assert.deepEqual(json('reviews.at(-1).taskOrders.map(x=>[x.id,x.topic])'),json('[[chosen.ref,first]]'));
  assert.equal((await run("reply('say')")).length,0);
  assert.deepEqual(json('titles()'),json('[second]'));
  run('reset()');
  assert.deepEqual(json('titles()'),json('[second]'));
});

test('同题发酵不误清旁单，现代琐事不凭下一步字样强索交物，确需交物不靠一句已办验收',()=>{
  const {run,json}=orders();
  run(`start();const [x,y]=all();y.t=x.t;x.touch-=STALE_PLOT_XUN;
    x.staleMiss=STALE_AUTO_EXPIRE-1;y.staleMiss=STALE_AUTO_EXPIRE-1;
    y.next='向她递交「家书」是合规的么，打听她的说法';
    const stale=plotUrgency();autoExpireStalePlots(stale);autoExpireStalePlots(stale);`);
  assert.deepEqual(json('all().map(r=>r.id)'),json('[y.id]'));
  assert.equal(run('pendingDeliveryOf(y)'),null);
  run(`y.delivery={name:'家书'};post({pending:{remove:[field(y)]}});reset();`);
  assert.equal(run('pendingDeliveryOf(all()[0]).name'),'家书');
});

function dispatch(){
  const f=orders();
  f.run(`const oldCash=state.protagonist.silver;state.energy=70;const fee=focusEnergyCost('宫务');
    const count=2,object='锦云香囊',row={t:'向尚衣局交香囊',id:'errand-10-1',work:{who:'素心',delivery:{name:object,count},next:'交付两件'}};
    state.inventory=[{name:object,count:3,quality:'珍品',crafted:true,category:'绣'},{name:object,count:3,quality:'上品',crafted:true,category:'绣'}];
    bagPane='work';state.pending=[row];const key=pendingKey(row),good=state.inventory[0],other=state.inventory[1];
    const show=()=>{const html=UI.sheetPendingDelivery(key);$('#pendingItemChoice').value='0';return html};
    const submit=()=>Game.pendingSubmit(key);
    const evidence='素心当面验过两枚锦云香囊，接下点齐，签了收条。';
    const finish=(props={},narrative=evidence)=>({narrative,hasEvent:false,changes:['银两 +55'],
      statePatch:{'protagonist.silver':88,'inventory.add':[{name:object,count:1}],'pending.remove':[row.id]},
      pendingOutcome:{id:row.id,status:'done',accepted:true,item:object,count:2,completionEvidence:evidence,success:true,...props}});
    const messages=[],calls=[],errors=[],responses=[];
    callModel=async(text,opts)=>{calls.push({text,opts});const next=responses.shift();if(!next)throw Error('没有离线回包');return JSON.stringify(await next())};
    toast=x=>messages.push(x);persistCurrent=()=>true;schedulePalaceNotices=syncActionState=()=>{};
    Object.assign(Game,{bubble(...a){messages.push(a)},maybeIncomingVisit:()=>false,errBackHome(){phase='FOCUS_SELECT'},_runNpcLife(){},handleCallErr(e){errors.push(e.message)}});
    Object.assign(UI,{goHome(){},markHtml:x=>x,closeSheet(){},renderSheet(){},syncGlobalBar(){},renderTurnCard(){},
      showBusy(){},hideBusy(){},actResult(...args){messages.push(args)},errCard(x){errors.push(x)}});
    const stats=()=>[state.pending.length,state.energy,good.count,other.count,state.inventory.length,state.protagonist.silver-oldCash];
    const begin=fn=>{responses.push(fn);show();return submit()};`);
  return f;
}

test('选物只认页面上原件，数量不足、禁物、错类与错误归属均不进入可交列表',async()=>{
  for(const mutate of ["state.inventory.reverse()","state.inventory[0]={...good}","good.quality='旧'","good.count=1","row.work.next='改为看样'",
      "state.pending[0]={...row}","state.turn++","reset()"]){
    const {run}=dispatch();
    assert.match(run('show()'),/提交这 2 件/);
    run(mutate);
    await run('submit()');
    assert.equal(run('calls.length'),0,mutate);
  }
  const {run,json}=dispatch();
  run(`for(const bad of [{count:1},{pieceId:'失主'},{equipped:true},{pawned:true},{displayed:true},{note:'御赐'},
    {durable:true},{plotId:'p1'},{hiddenFormula:true},{rankGift:true},{heqinRelic:true},{count:1.5}]){
    state.inventory.push({...good,...bad})
  }`);
  assert.deepEqual(json('pendingDeliveryOptions(row).map(x=>x.i)'),[0,1]);
  assert.equal(run("pendingDeliveryChoices({kind:'香品'}).some(x=>x.it===good)"),false);
  assert.equal(run("pendingDeliveryChoices({kind:'绣件'}).some(x=>x.it===good)"),true);
  run("row.work.delivery.count='2';reset()");
  assert.doesNotMatch(run('UI.sheetPendingDelivery(key)'),/pendingItemChoice/);
});

test('个人琐事当场整份签收，从提交到结果只扣选中原件、件数与一次精力，拒收不转移',async()=>{
  const {run,json}=dispatch();
  await run("begin(()=>finish())");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run("calls.length"),1);
  assert.match(run('calls[0].text'),/原事项.*errand-10-1/);
  assert.deepEqual(json('stats()'),[0,70-run('fee'),1,3,2,0]);
  run("phase='FOCUS_SELECT';Game.retry();submit()");
  assert.deepEqual(json('stats()'),[0,70-run('fee'),1,3,2,0]);
  for(const bad of ["{item:'别件'}","{id:'errand-10-2'}","{status:'done',accepted:false,success:false}","{accepted:true,success:false}",
    "{count:1}","{quantity:3}","{completionEvidence:'刚刚转述'}","{completionEvidence:''}","{status:'done',success:undefined}",
    "{status:'waiting',wait:3,accepted:false}","{goalReached:false}"]){
    const f=dispatch();
    await f.run("begin(()=>finish("+bad+"))");
    assert.deepEqual(f.json('errors'),[],bad);
    assert.deepEqual(f.json('stats()'),[1,70,3,3,2,0],bad);
    assert.equal(f.run("pendingDeliveryQuantity(row)"),2);
  }
});

test('回包迟到时重新核原单、当事人、精力和库存；相同内容换了对象也不沿用请求',async()=>{
  for(const mutate of ["row.work.due=15","state.pending[0]={...row}","state.npcs.素心={...state.npcs.素心}",
    "state.npcs.素心.left=true","state.npcs.素心.rank='太医'","good.count=1","state.inventory[0]={...good}",
    "good.displayed=true","state.energy=0","state.turn++","reset()"]){
    const {run,json}=dispatch();
    run(`let answer;const job=begin(()=>new Promise(r=>answer=r));submit();${mutate};const snapshot=JSON.stringify(stats());answer(finish())`);
    await run("job");
    assert.equal(run("calls.length"),1);
    assert.deepEqual(json('errors'),[],mutate);
    assert.deepEqual(json('stats()'),JSON.parse(run('snapshot')),mutate);
  }
});

test('先交付后等回音，听回话时不重交。读档后按到期原单听回话，不受伪造奖励影响',async()=>{
  const {run,json}=dispatch();
  await run("begin(()=>finish({status:'waiting',wait:2,delivery:{name:object,count:2},next:'等签收凭证'}))");
  assert.deepEqual(json('stats()'),[1,70-run('fee'),1,3,2,0]);
  run("reset();phase='FOCUS_SELECT';state.turn++;Game.pendingAction(key)");
  assert.equal(run("calls.length"),1);
  assert.equal(run("pendingDeliveryOf(pendingByKey(key))"),null);
  run("state.turn++;responses.push(()=>finish({id:'errand-10-2'}),()=>finish({accepted:false}));Game.backHome=()=>phase='FOCUS_SELECT'");
  await run("Game.pendingAction(key)");
  assert.equal(run("state.pending.length"),1);
  await run("Game.pendingAction(key)");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('calls.length'),3);
  assert.deepEqual(json('[state.pending.length,state.energy,state.inventory.reduce((n,x)=>n+x.count,0),state.protagonist.silver-oldCash]'),
    [0,70-run('fee'),4,0]);
});

test('普通待办进入对话后只认已说过的话和实际经手人，收场补写、传闻、玩家复述及旁人不能签收',()=>{
  const {run,json}=dispatch();
  run(`const act={key,text:row.t,cost:fee,delivery:{it:good,need:pendingDeliveryOf(row),count:2}};
    const apply=line=>{const p=finish({line:'L2',npc:'素心'});sceneCtx={who:'素心',pendingWork:act,
      lines:[{who:'me',text:'两只都在这里。'},line]};Game.applyPendingOutcome(act,p)};
    const say={who:'npc',name:'素心',text:evidence};`);
  for(const bad of ["{...say,name:'春岚'}","{...say,who:'me'}","{...say,rumor:true}","{...say,text:'等一等'}","{who:'quote',name:'素心',text:evidence}"]){
    run("apply("+bad+")");
    assert.deepEqual(json('stats()'),[1,70,3,3,2,0],bad);
  }
  run("apply(say);apply(say)");
  assert.deepEqual(json('stats()'),[0,70-run('fee'),1,3,2,0]);
});

test('普通会面选物到发送之间，切换说话人、原件、库存归属或场景都不会串给下一人',()=>{
  for(const mutation of ["state.npcs.素心={...state.npcs.素心}","sceneCtx.who='春岚'","sceneCtx={...sceneCtx}",
    "state.inventory[0]={...good}","good.pieceId='旧编号'","good.count--","good.displayed=true","state.turn++","reset()"]){
    const {run}=dispatch();
    run(`sceneCtx={who:'素心',lines:[]};phase='EVENT_CHOICE';
      Game.renderActChip=Game.previewCourtReply=()=>{};
      let sent=null;Game.requestScene=(...args)=>sent=args;
      UI.sheetGift();Game.giftItem(0);const staged=sceneCtx.pendingAct;${mutation};
      staged.send('请收下这只香囊。')`);
    assert.equal(run('sent'),null,mutation);
  }
  const {run}=dispatch();
  run(`sceneCtx={who:'素心',lines:[]};phase='EVENT_CHOICE';
    Game.renderActChip=Game.previewCourtReply=()=>{};UI.sheetGift();state.inventory.reverse();Game.giftItem(0)`);
  assert.equal(run('!!sceneCtx.pendingAct'),false);
});

test('约定将来交物与交清待回分开。经过存读档，账页、详细按钮、到期提醒与实际收费一致',async()=>{
  const {run,json}=dispatch();
  run(`row.work.due=11;reset();
    const current=()=>pendingByKey(key),page=()=>UI.sheetPendingDetail(key);
    const next=()=>pendingWorkStep(current()),alert=()=>palaceExtraNotices(state).find(q=>q.kind==='reply');
    const print=()=>[next().waiting,next().cost,next().listening,next().label,next().status];
    const sheets=[];UI.goSheet=(...a)=>sheets.push(a);`);
  assert.deepEqual(json('print().slice(0,4)'),[true,0,false,'']);
  assert.doesNotMatch(run('page()'),/Game.pendingAction/);
  assert.doesNotMatch(run('UI.questLedgerHtml()'),/向尚衣局交香囊/);
  await run('Game.pendingAction(key)');
  assert.deepEqual(json('[calls.length,sheets.length,!!alert()]'),[0,0,false]);
  run('state.turn++;reset()');
  assert.deepEqual(json('print()'),[false,run('fee'),false,'去办','待交物']);
  assert.match(run('page()'),/去办.*办成才扣/s);
  assert.match(run('UI.questLedgerHtml()'),/向尚衣局交香囊.*待交物/s);
  assert.match(run('alert().goal'),/选物提交/);
  await run('Game.pendingAction(key)');
  assert.deepEqual(json('sheets'),[['提交待办物品',run('key')]]);
  assert.equal(run('calls.length'),0);
  await run("begin(()=>finish({status:'waiting',wait:1,next:'等签收单'}))");
  assert.deepEqual(json('errors'),[]);
  assert.deepEqual(json('[state.inventory[0].count,state.energy,current().work.due,current().work.delivery]'),[1,70-run('fee'),12,false]);
  run('state.turn++;reset()');
  assert.deepEqual(json('print()'),[false,0,true,'去办','可听回话']);
  assert.match(run('alert().goal'),/听回话/);
  assert.doesNotMatch(run('page()'),/须从行囊提交/);
  run("phase='FOCUS_SELECT';Game.backHome=()=>phase='FOCUS_SELECT';responses.push(()=>finish({accepted:false}))");
  await run("Game.pendingAction(key)");
  assert.deepEqual(json('[state.inventory[0].count,state.energy,state.pending.length]'),[1,70-run('fee'),0]);
});

test('旧档回话与新单付款边界。已交的或旧档仅存日期不追物，仍欠实物不能直接发起回话',async()=>{
  const {run,json}=dispatch();
  run(`row.work.due=10;
    const legacy={...row,id:'旧单'};
    const old=normalizePending([legacy],state.turn)[0];
    const params={_pendingWork:{key,finalReply:true,cost:0}}`);
  assert.equal(run('pendingDeliveryOf(old)'),null);
  assert.equal(run('pendingWorkStep(old).listening'),true);
  await run("Game.requestFinalPendingReply('旧按钮','回话',params)");
  assert.deepEqual(json('[calls.length,state.energy,good.count,state.pending.length]'),[0,70,3,1]);
  run('row.work.delivery=false;reset()');
  assert.equal(run('pendingWorkStep(pendingByKey(key)).listening'),true);
});

test('收场新写的签收行、空场与转述都不能让原单扣物。真正收下的台词在截点之前才有效',()=>{
  const {run,json}=dispatch();
  run(`const act={key,text:row.t,cost:fee,delivery:{it:good,need:pendingDeliveryOf(row),count:2}};
    const yes={who:'npc',name:'素心',text:evidence};
    const trySeal=(lines,proofEnd)=>{
      const p=finish({npc:'素心'});sceneCtx={who:'素心',pendingWork:act,lines,proofEnd};
      Game.applyPendingOutcome(act,p);
    };`);
  for(const bad of ['[],0','[yes],0',"[{who:'me',text:'先别送了。'},yes],1",'[{...yes,closing:true}],1','[{...yes,unverified:true}],1']){
    run('trySeal('+bad+')');
    assert.deepEqual(json('stats()'),[1,70,3,3,2,0],bad);
  }
  run('trySeal([yes,yes],1)');
  assert.deepEqual(json('stats()'),[0,70-run('fee'),1,3,2,0]);
});

test('交物回执核签完整原句和原经手人。否定、条件和提问不能截成结果，拒收记为未交成而非整单已了结',async()=>{
  for(const statement of [
    "finish({completionEvidence:'素心收到了'},'若素心收到了，便可与我说。')",
    "finish({completionEvidence:'是今日送到'},'是今日送到？')",
    "finish({completionEvidence:'收下了。'},'她并未收下了。')",
    "finish({npc:'春岚'})","finish({confirmed:false})","finish({effective:false})","finish({confirmed:'是'})"
  ]){
    const {run,json}=dispatch();
    await run("begin(()=>{const p="+statement+";p.statePatch.log='两件都收齐了';return p})");
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('stats()'),[1,70,3,3,2,0]);
    assert.match(run('state.lastNode'),/未核实/);
    assert.doesNotMatch(run('history.at(-1).log'),/两件都收齐了/);
  }
  const {run,json}=dispatch();
  await run(`begin(()=>{
    const refusal='素心推还了香囊。',p=finish({completionEvidence:refusal,note:'已收了',success:false,accepted:false},
      refusal+'有人误传已领过实物。');
    p.statePatch.log='香囊已收齐';return p
  })`);
  assert.deepEqual(json('stats()'),[1,70,3,3,2,0]);
  assert.match(run('state.lastNode'),/未交成.*原单保留.*推还/);
  assert.match(run('history.at(-1).narrative'),/有人误传/);
  assert.deepEqual(json('history.at(-1).knownTo'),['素心']);
  run('reset()');
  const heard=run('JSON.stringify(buildMessages("相见",{kind:"event",openingWho:"素心"}))');
  assert.match(heard,/未交成/);
  assert.doesNotMatch(heard,/已领过实物|香囊已收齐/);
  assert.doesNotMatch(run('JSON.stringify(buildMessages("相见",{kind:"event",openingWho:"春岚"}))'),/未交成|推还了香囊/);
});

test('个人原单到期只听实际完整回话。拒绝、来历不明和接口失败互不冒充，假结果不计拖延次数',async()=>{
  const {run,json}=dispatch();
  run(`row.work={who:'素心',due:state.turn,note:'已收实物',next:'听签收回报',delivery:false};
    const arrival='素心回话：「收条已经交到。」';
    const valid={id:row.id,status:'done',success:true,completionEvidence:'收条已经交到。',note:'另赏白银千两'};
    const hear=props=>{
      phase='FOCUS_SELECT';lastRequest=null;
      responses.push(()=>({narrative:arrival,pendingOutcome:{...valid,...props}}));
      return Game.pendingAction(key)
    };
    Game.backHome=()=>phase='FOCUS_SELECT';`);
  for(const bad of ["{id:'another'}","{npc:'春岚'}","{confirmed:false}","{effective:false}","{success:'true'}",
    "{goalReached:false}","{completionEvidence:'已经交到。'}","{accepted:true}","{status:'waiting',wait:-1}"]){
    await run("hear("+bad+")");
    assert.deepEqual(json('[state.pending.length,row.work.replyMisses||0,state.energy,good.count]'),[1,0,70,3],bad);
  }
  await run("hear({})");
  assert.deepEqual(json('errors'),[]);
  assert.deepEqual(json('stats()'),[0,70,3,3,2,0]);
  assert.match(run('state.chronicle.at(-1).text'),/办结.*收条已经交到/);
  assert.doesNotMatch(run('JSON.stringify(state.chronicle)'),/另赏白银/);
});

test('具名委办的主动问询与约期问询共享原话和布尔值核查，不能把问句的一截当作承办人已完成',()=>{
  const {run}=dispatch();
  run(`delete row.work.delivery;row.dialogueTask={actor:'npc',npc:'素心',scope:'ordinary'};
    const act={text:row.t,key,order:dialogueWorkOrder(row)};
    const check=(reply,story,extra={})=>{
      const payload={narrative:story,pendingOutcome:{...act.order,status:'done',success:true,completionEvidence:reply,...extra}};
      return [activePendingReply(act,row,payload),finalPendingReply(act,row,payload)]
    };`);
  for(const bad of ["'已经交了','已经交了？'","'已经交了。','我没说已经交了。'","'我交了。','我交了。',{confirmed:'true'}",
      "'我交了。','我交了。',{accepted:'yes'}","'我交了。','我交了。',{npc:'春岚'}"]){
    assert.ok(run("check("+bad+").every(r=>r.unresolved)"),bad);
  }
  assert.ok(run("check('我交了。','素心答道：「我交了。」').every(r=>r.success&&r.status==='done')"));
});

test('读档只清退役票据，不误删调查标题、实物线索、题作或已经承领的旧单',()=>{
  const {run,json}=orders();
  run(`const ticket='安神香当票已逾期',caseFile='追查母亲旧衣中的当票',receipt='赎当的账为何有两份';
    state.pending=[ticket,{t:caseFile},{t:receipt},{t:'旧信已逾期'},{
      t:ticket,id:'issued',work:{who:'素心',next:'问来处',due:11},
      dialogueTask:{npc:'素心',actor:'npc',scope:'inquiry',request:'请你去查'}},
      {id:'lost',t:ticket,unverifiedOrder:{t:ticket}}];
    state.inventory=[{name:'当票：安神香',src:'当铺',count:0},{name:'当票：古琴',plotId:'clue',count:1},
      {name:'红楼当票图',src:'墨妙斋',crafted:true,quality:'精巧',count:1}];
    state.plots=[{id:'clue',stage:'进行中',title:'古琴旧事'}];reset();state.turn++;reset();`);
  assert.deepEqual(json('titles()'),json("[caseFile,receipt,'旧信已逾期',ticket,ticket]"));
  assert.deepEqual(json("all().slice(-2).map(x=>[x.id,!!x.unverifiedOrder])"),[['issued',false],['lost',true]]);
  assert.equal(run("pendingExact({id:'issued'}).work.due"),11);
  assert.deepEqual(json("state.inventory.map(x=>x.name)"),['当票：古琴','红楼当票图']);
  run("state.pending=[];applyPendingPatch({add:[ticket,caseFile,receipt]})");
  assert.deepEqual(json("titles()"),json("[caseFile,receipt]"));
});

test('个人已核承领不凭题面冒充派系、宴务、和亲或当铺原单，分类冲突与拒绝不建账',()=>{
  const {run,json}=orders();
  run(`state.openingRoute={id:'heqin',secretVersion:HEQIN_SECRET_VERSION};
    const cases=['核对已逾期的账簿','回看旧时入系邀请的答复','查掌宴席签样式','比对雁国家书递送章程的纸纹'];
    const asks=cases.map(t=>'我自己'+t+'。'),done=cases.map(t=>'你记下要'+t+'。');
    const rows=cases.map((title,i)=>({title,scope:'ordinary',actor:'player',status:'accepted',
       request:asks[i],evidence:done[i],next:'去问掌事'}));
    const reply=(add)=>post({pending:{add}},done.join(''),{},{opts:{mode:{kind:'act',text:asks.join('')}}});
    for(const bad of [{scope:'faction'},{scope:'gift'},{accepted:false},{goalReached:true},{success:false},{proxyGift:{}}])
      reply([{...rows[0],...bad}]);
    const before=titles();reply(rows);const ids=all().map(x=>x.id);state.turn++;reset();reset();`);
  assert.deepEqual(json('before'),[]);
  assert.deepEqual(json('titles()'),json('cases'));
  assert.deepEqual(json("all().map(x=>x.id)"),json('ids'));
  assert.equal(run("all().every(r=>ordinaryErrand(r)&&!dialogueTaskManaged(r)&&!heqinCharterTask(r,state))"),true);
  assert.equal(run("factionInvitationReplyPending(state)"),false);
  run(`const del=all().map(x=>field(x));post({pending:{remove:[{...del[0],success:false},
    {...del[1],status:'failed',success:true},{...del[2],accepted:false},del[3]]}});reset()`);
  assert.deepEqual(json("titles()"),json("cases.slice(0,3)"));
});
