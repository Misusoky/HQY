import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function scene(){
  const f=fixture();
  f.run(`cleanStart({skills:{琴:55,棋:46,医术:45}});state.turn=5;state.energy=85;
    const a='吴嫔',b='苏常在',u='皇帝',errors=[],jobs=[],bubbles=[];
    state.npcs={[a]:{rank:'正四品嫔',known:true},[b]:{rank:'正七品常在',known:true},[u]:{rank:u,known:true}};
    state.relationships={[a]:{type:'好感',value:40}};
    const piece={id:'s1',skill:'琴',name:'平沙',mastery:24,perfCount:0};
    const board={id:'b1',skill:'棋',name:'雪局',mastery:38,perfCount:0};
    const med={id:'m1',skill:'医术',name:'外科',mastery:27,perfCount:0};
    state.repertoire=[piece,board,med];
    const use={name:'迷魂香',count:2,usable:true};
    state.inventory=[use];
    function enter(){phase='EVENT_CHOICE';sceneCtx={who:a,cast:[a,b],where:'芳庭',lines:[{who:'npc',name:a,text:'请进。'}]}}
    enter();
    callModel=(msg,opts)=>opts.expect==='dialogueReview'?Promise.resolve(JSON.stringify({
      taskUpdates:[],dialogueFacts:[],payments:[],dialogueGifts:[],itemTransfers:[],playerItemTransfers:[]})):new Promise((resolve,reject)=>jobs.push({msg,opts,reject,answer:v=>resolve(JSON.stringify(v))}));
    const answer=(id=a,part={})=>({hasEvent:true,scene:{who:id,state:'ongoing',parts:[{type:'say',who:id,text:'我在听。',...part}]},
      statePatch:{energy:100,'protagonist.skills.琴':99,'protagonist.attributes.体质':83}});
    toast=schedulePalaceNotices=()=>{};
    Object.assign(UI,{showBusy(){},hideBusy(){},goSheet(){},updateStatusbar(){},flashDeltas(){},syncGlobalBar(){},
      renderTurnCard(){},goHome(){},markHtml:x=>x,errCard:t=>errors.push(t)});
    Object.assign(Game,{applySceneBg(){},backHome(){},setChatBg(){},renderSceneOpts(){},renderActChip(){},
      chatBusy(){},bubble(...x){bubbles.push(x)},scrollChatEnd(){}});
    const watch=()=>[state.energy,use.count,piece.perfCount,board.perfCount,med.perfCount];
    const doneNow=()=>[state.protagonist.skills.琴,!!sceneCtx.perfBusy,!!sceneCtx.incenseBusy,phase];`);
  return f;
}
test('献艺、对弈、问诊共用动作签，撤销、换人、未习及拿错作品均不应发出',()=>{
  const {run,json}=scene();
  for(const act of ["Game.scenePerform(piece)","Game.sceneChess(board.id)","Game.sceneConsult(med.id)"]){
    run(act+";{const prev=sceneCtx.pendingAct;Game.clearActChip();prev.send('')}");
    run(act+";sceneCtx.who=b;sceneCtx.pendingAct.send('');sceneCtx.who=a");
    run(act+";{const prev=sceneCtx.pendingAct;enter();prev.send('')}");
  }
  run("Game.scenePerform(med,'');Game.sceneChess(med.id,'');Game.sceneConsult(board.id,'');Game.sceneImprov('歌');Game.scenePerform({...piece},'')");
  assert.equal(run('jobs.length'),0);
  assert.deepEqual(json('watch()'),[85,2,0,0,0]);
});
test('互动以回包时的余额结一次，不接受额外的精力或才艺改写，不重复扣除',async()=>{
  const {run,json}=scene();
  for(const [i,act] of ['Game.scenePerform(piece)','Game.sceneChess(board.id)','Game.sceneConsult(med.id)'].entries()){
    run(act+";{const pa=sceneCtx.pendingAct;globalThis.ready=pa.send('请。');pa.send('');Game.retry()}");
    assert.equal(run('jobs.length'),i+1);
    run('state.energy-=2;jobs.at(-1).answer(answer())');
    await run('ready');
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('doneNow()'),[55,false,false,'EVENT_CHOICE']);
    assert.deepEqual(json('watch()'),[85-(i+1)*17,2,...[0,1,2].map(j=>Number(j<=i))]);
    run('Game.retry()');
    assert.equal(run('jobs.length'),i+1);
  }
});
test('用香只消耗所选原件，成败沿用首次判定，行动中断、慢回复、重复重试不多扣',async()=>{
  for(const ok of [true,false]){
    const {run,json}=scene();
    run(`const reserve={...use,count:3};let rolls=0;Game.rollIncense=who=>({who,ok:++rolls===1&&${ok}});
      const pending=Game.useIncenseInScene();jobs[0].reject(new Error('断线'))`);
    await run('pending');
    assert.deepEqual(json('watch()'),[85,2,0,0,0]);
    assert.equal(run('errors.length'),1);
    run('state.inventory.unshift(reserve);const second=Game.retry();Game.retry();jobs[1].answer(answer())');
    await run('second');
    assert.deepEqual(json('[...watch(),rolls,reserve.count,sceneCtx.incense?.remaining??0,jobs.length,errors.length]'),[80,1,0,0,0,1,3,ok?2:0,2,1]);
    assert.deepEqual(json('doneNow()'),[55,false,false,'EVENT_CHOICE']);
  }
});
test('回包前换档、切人、死亡、钱物不符或精力不足，不能凭旧状态记账',async()=>{
  for(const change of ['state.energy=2','state.inventory=[{...use}]','use.pawned=true','enter()','sceneCtx.who=b',
    'state=normalizeState(JSON.parse(JSON.stringify(state)))','state.npcs[a].dead=true','sceneCtx.departed=[a]','state.turn++']){
    const {run,json}=scene();
    run("const ready=Game.useIncenseInScene();"+change+";jobs[0].answer(answer())");
    await run('ready');
    assert.deepEqual(json('watch()'),[change==='state.energy=2'?2:85,2,0,0,0],change);
    assert.ok(!run('sceneCtx?.incense'),change);
  }
});
test('用香的开场和追问都需本人到场。当面说话、行事有效，名单、旁白、转述不生效',async()=>{
  for(const active of [true,false])for(const response of [
    'answer(b)',"answer(a,{type:'quote'})","answer(a,{unverified:true})",
    "({narrative:'风从窗前吹过。',hasEvent:false})","({...answer(),scene:{...answer().scene,state:'resolve'}})",
    'answer()', "answer(a,{type:'act'})"]){
    const yes=response==='answer()'||response==="answer(a,{type:'act'})";
    const {run,json}=scene();
    if(active)run("const ready=Game.useIncenseInScene()");
    else run("sceneCtx=null;phase='FOCUS_SELECT';Game.openIncensePick(0);const ready=Game.pickIncenseTarget(a)");
    assert.equal(run('jobs.length'),1,response);
    if(!active)assert.equal(!!run('jobs[0].opts.review('+response+')'),!yes,response);
    run('jobs[0].answer('+response+')');
    await run('ready');
    assert.deepEqual(json('[state.energy,use.count,errors.length]'),yes?[80,1,0]:[85,2,1],active+' '+response);
  }
});
test('御前、寝殿、已退场者不能走对话中的用香。行囊成算与程序判定同源',()=>{
  const {run}=scene();
  for(const setup of ['sceneCtx.who=u','sceneCtx.chamber=true','sceneCtx.departed=[a]','sceneCtx.heirFamily=true',
    'sceneCtx.outside=true','sceneCtx.supplyHearing={}']){
    run('enter();'+setup+';Game.useIncenseInScene()');
    assert.equal(run('jobs.length'),0,setup);
  }
  for(const id of ['a','b','u']){
    assert.ok(run('Game.rollIncense('+id+',incenseChance('+id+')-1e-8).ok'));
    assert.ok(!run('Game.rollIncense('+id+',incenseChance('+id+')).ok'));
    assert.ok(run("UI.sheetIncenseTargets().includes('成算 '+Math.round(incenseChance("+id+")*100)+'%')"));
  }
});
test('互动回包在复核前后都要验原作，曾经拥有不等于现在持有',async()=>{
  for(const when of ['before','during']){
    const {run,json}=scene();
    if(when==='during')run('const review=Game.reviewDialogue;Game.reviewDialogue=async function(...a){await review.apply(this,a);state.repertoire=[{...piece}]}');
    run("const ready=Game.scenePerform(piece,'可还入耳？')");
    if(when==='before')run('state.repertoire=[]');
    run('jobs[0].answer(answer())');
    await run('ready');
    assert.deepEqual(json('watch()'),[85,2,0,0,0]);
    assert.deepEqual(json('doneNow()'),[55,false,false,'EVENT_CHOICE']);
  }
});

function parcel(){
  const f=scene();
  f.run(String.raw`const box={name:'云边香囊',src:'亲制',crafted:true,category:'绣',count:2},other={...box};
    state.inventory=[box,other];bagPane='work';
    const pickParcel=()=>UI.sheetGift().match(/onclick="([^"]*Game\.giftItem\(0\))"/)[1];
    const offer='（拿出「云边香囊」）请收下这只香囊。';
    const send=()=>Game.giftItem(0,offer);
    const accepted=(who=a)=>({...answer(who,{type:'act',to:'player',text:'收下了香囊。'}),itemOutcome:'gifted'});
    const mark=()=>[jobs.length,!!sceneCtx.pendingAct,!!sceneCtx.giftBusy,phase];`);
  return f;
}

test('已关闭、已重绘或已换听者的选物按钮不能取出新一页同格的同名物品',()=>{
  for(const update of ['UI.closeSheet()','pickParcel()','sceneCtx.who=b','sceneCtx.wantWho=b',
    'state.npcs[a]={...state.npcs[a]}','state.npcs[a].rank="正二品妃"','sceneCtx.cast.pop()',
    'state.inventory.reverse()','sceneCtx.lines.push({who:"me",text:"改天吧。"})']){
    const {run,json}=parcel();
    const old=run('pickParcel()');
    run(update);
    run(old);
    assert.deepEqual(json('mark()'),[0,false,false,'EVENT_CHOICE'],update);
  }
  const {run,json}=parcel();
  run(run('pickParcel()'));
  assert.deepEqual(json('mark()'),[0,true,false,'EVENT_CHOICE']);
  assert.equal(run('UI._itemPicker'),null);
});

test('待发动作必须仍在本轮，不能沿用上一轮的接见人、所在宫室、差事中断前的草稿',()=>{
  for(const update of ['state.npcs[a].rank="正二品妃"','sceneCtx.wantWho=b','sceneCtx.departed=[a]',
    'state.location="养心殿"','sceneCtx.lines.push({who:"npc",name:b,text:"才刚到。"})']){
    const {run,json}=parcel();
    run(run('pickParcel()'));
    run(update+';sceneCtx.pendingAct.send(offer)');
    assert.deepEqual(json('mark()'),[0,false,false,'EVENT_CHOICE'],update);
    assert.equal(run('box.count'),2);
  }
});

test('旧回包与失败重试一并核对人物、物权、授权行，重排背包仍能凭原件成功重试',async()=>{
  for(const update of ['box.pawned=true','box.src="路边拾得"','box.count--','state.inventory.shift()',
    'sceneCtx.who=b','state.npcs[a]={...state.npcs[a]}','sceneCtx.lines.at(-1).text="旧事重提"']){
    for(const fail of [false,true]){
      const {run,json}=parcel();
      run('const ready=send()');
      if(!fail)run(update);
      run(fail?'jobs[0].reject(new Error("断线"))':'jobs[0].answer(accepted())');
      await run('ready');
      if(fail)run(update);
      run('Game.retry()');
      assert.deepEqual(json('mark()'),[1,false,false,'EVENT_CHOICE'],update);
      assert.equal(run('!!sceneCtx.itemSelections?.length'),false,update);
      assert.equal(run('state.relationships[a].value'),40,update);
    }
  }
  const {run,json}=parcel();
  run('const ready=send();jobs[0].reject(new Error("断线"))');
  await run('ready');
  run('state.inventory.reverse();const again=Game.retry();Game.retry();jobs[1].answer(accepted())');
  await run('again');
  assert.deepEqual(json('mark()'),[2,false,false,'EVENT_CHOICE']);
  assert.equal(run('sceneCtx.itemSelections[0].item===box'),true);
});

function audience(){
  const f=parcel();
  f.run(`state.relationships[b]={type:'好感',value:20};
    const inspect=[],main=callModel;
    let reports=[];
    callModel=async(msg,opts)=>{
      if(opts.expect!=='dialogueReview')return main(msg,opts);
      inspect.push(JSON.parse(opts.messages.at(-1).content));
      return JSON.stringify({taskUpdates:[],dialogueFacts:[],dialogueGifts:[],payments:[],itemTransfers:[],playerItemTransfers:reports});
    };
    const receive=(who,line,n=1,status='accepted',extra={})=>({recipient:who,id:'I1',item:box.name,
      status,line:'L2',answerLine:'L'+line,count:1,part:n,gift:true,...extra});
    const part=(who,extra={})=>({type:'say',who,to:'player',text:'正好压在枕下，我收着了。',...extra});
    const reply=(listeners,parts,extra={})=>jobs.at(-1).answer({narrative:'',itemOutcome:'gifted',dialogueCheck:'action',
      scene:{state:'ongoing',who:a,listeners,parts,...extra}});
    const result=()=>[sceneCtx.who,box.count,other.count,state.relationships[a].value,state.relationships[b].value,
      sceneCtx.gifts?.length||0,errors.length];
    const offerTwo='（给吴嫔、苏常在各递一只云边香囊）一人一只。';`);
  return f;
}

test('选物后当面转向第二人只给第二人。换头像不把旁人的代答、存疑发言和传闻当签收',async()=>{
  for(const [extra,ok] of [['{}',true],['{to:a}',false],['{rumor:true}',false],['{type:"quote"}',false],['{unverified:true}',false]]){
    const {run,json}=audience();
    run(`reports=[receive(b,3)];const ready=Game.giftItem(0,'（转向苏常在）这个香囊给你。');
      reply([b],[part(b,${extra})])`);
    await run('ready');
    assert.deepEqual(json('result()'),ok?['苏常在',1,2,40,21,1,0]:['吴嫔',2,2,40,20,0,0],extra);
    assert.deepEqual(json('sceneCtx.lines[1].listeners'),ok?['苏常在']:[],extra);
    assert.match(run('jobs[0].msg'),/scene\.listeners/);
    if(ok)assert.deepEqual(json('inspect[0].selections'),[{line:'L2',who:'苏常在',id:'I1'}]);
  }
});

test('选中同一格当场分赠，两人各按本人那一份的原话、拒收和回执，换序、重报不重扣',async()=>{
  for(const reverse of [false,true])for(const refusal of [false,true]){
    const {run,json}=audience();
    run(`reports=[receive(a,3,1,'${refusal?'refused':'accepted'}'),receive(b,4,2),receive(b,4,2)];
      if(${reverse})reports.reverse();
      const ready=Game.giftItem(0,offerTwo);
      reply([a,b,b],[part(a,{text:'${refusal?'我无处放它，还是留着吧。':'那我先挑一只。'}'}),part(b)])`);
    await run('ready');
    assert.deepEqual(json('result()'),['吴嫔',Number(refusal),2,refusal?40:41,21,refusal?1:2,0]);
    assert.deepEqual(json('sceneCtx.lines[1].listeners'),['吴嫔','苏常在']);
    assert.equal(run('!!sceneCtx.itemSelections.find(r=>r.who===a).closed'),refusal);
    assert.equal(run('inspect.length'),1);
  }
});

test('入场旁白放在正文或分段均可接话，真实重返解除离场，缺旁白不出手',async()=>{
  for(const where of ['body','parts','none']){
    const {run,json}=audience();
    run(`sceneCtx.cast=[a];sceneCtx.departed=[b];reports=[receive(b,4)];
      const incoming='苏常在刚踏进门。';
      const ready=Game.giftItem(0,'（朝门口递出香囊）苏常在，请收下。');
      const narrative=${where==='body'}?incoming:'';
      jobs[0].answer({narrative:'',itemOutcome:'gifted',dialogueCheck:'action',narrative,
        scene:{state:'ongoing',who:b,entered:b,entryQuote:incoming,listeners:[b],
          parts:[...(${where==='parts'}?[{type:'narr',text:incoming}]:[]),part(b)]}})`);
    await run('ready');
    const entered=where!=='none';
    assert.deepEqual(json('result()'),entered?['苏常在',1,2,40,21,1,0]:['吴嫔',2,2,40,20,0,0],where);
    assert.equal(run('sceneCtx.lines.filter(t=>t.text===incoming).length'),Number(entered));
    assert.equal(run('sceneCtx.departed.includes(b)'),!entered);
  }
});

test('献艺结算给原听众，退场与按名接话合并到下一轮。曾在场的人退出后不能代答',async()=>{
  const {run,json}=scene();
  run(`const exitLine='吴嫔携宫女往外头去了。';
    const ready=Game.scenePerform(piece,'苏常在，你听着如何？');
    state.energy-=2; // 等候时独立的精力变化，献艺本身仍扣十五。
    jobs[0].answer({scene:{state:'ongoing',who:b,focus:b,listeners:[b],
      departures:[{who:a,quote:exitLine}],
      parts:[{type:'narr',text:exitLine},{type:'say',who:b,to:'player',text:'我爱听这末一句。'}]}});`);
  await run('ready');
  assert.equal(run("focusEnergyCost('献艺')"),15);
  assert.deepEqual(json('watch()'),[68,2,1,0,0]);
  assert.deepEqual(json('[sceneCtx.lines[1].listeners,sceneCtx.who,sceneCtx.cast,sceneCtx.departed]'),
    [['苏常在'],'苏常在',['苏常在'],['吴嫔']]);
  assert.deepEqual(json('errors'),[]);
});

test('取消物品用可编辑的取物动作，删空后点发送只撤选物，不外发空句',()=>{
  const {run,json}=parcel();
  run(run('pickParcel()'));
  run("$('#chatInput').value=' ';Game.sceneCustom()");
  assert.deepEqual(json('mark()'),[0,false,false,'EVENT_CHOICE']);
  assert.equal(run('sceneCtx.lines.length'),1);
  assert.equal(run('box.count'),2);
});

test('同格两人待收跨轮独立，先接、先拒或撤回都不抹掉另一份，也不会向新听者提示别人的未决物',async()=>{
  for(const first of ['accepted','refused','withdrawn']){
    const {run,json}=audience();
    run(`const sendRequest=Game.requestScene.bind(Game);
      let cycle;Game.requestScene=(...args)=>cycle=sendRequest(...args);
      const current=()=>sceneWaitingGoods(sceneCtx).map(r=>[r.who,r.part,r.count,r.item===box]);
      reports=[receive(a,3,1,'handed'),receive(b,4,2,'offered')];
      Game.giftItem(0,offerTwo);
      reply([a,b],[part(a,{text:'这是哪来的绣线？'}),part(b,{text:'似是好东西。'})]);`);
    await run('cycle');
    assert.deepEqual(json('current()'),[['吴嫔',1,1,true],['苏常在',2,1,true]]);
    run(`reports=[receive(a,${first==='withdrawn'?5:6},1,'${first}')];
      Game.sceneRound('${first==='withdrawn'?'（对吴嫔说）这一只我先收起来。':'吴嫔，您可愿意留着？'}');
      reply([a],[part(a,{text:'${first==='accepted'?'我收了。':'这个先留给旁人吧。'}'})]);`);
    await run('cycle');
    assert.deepEqual(json('current()'),[['苏常在',2,1,true]],first);
    assert.deepEqual(json('inspect.at(-1).awaiting.map(g=>[g.recipient,g.line,g.part])'),[['吴嫔','L2',1],['苏常在','L2',2]]);
    assert.equal(run('waitingGoodsFor(sceneCtx,a).length'),0);
    run(`reports=[receive(b,8,2)];
      Game.sceneRound('苏常在，你那一只可要留下？');reply([b],[part(b)]);`);
    await run('cycle');
    assert.doesNotMatch(run("jobs.at(-1).msg"),/【待收赠礼】/);
    assert.deepEqual(json('result()'),['苏常在',Number(first!=='accepted'),2,first==='accepted'?41:40,21,first==='accepted'?2:1,0]);
    assert.equal(run('sceneCtx.pendingGift'),null);
    assert.deepEqual(json('current()'),[]);
  }
});

test('有待收份数时旧原话不能放大交割数量，迟到的答复也不能领取已调换的原件',async()=>{
  for(const change of ['count','stock']){
    const {run,json}=audience();
    run(`reports=[receive(a,3,1,'offered')];const ready=send();reply([a],[part(a,{text:'我瞧瞧。'})]);`);
    await run('ready');
    run(`let done;const startTalk=Game.requestScene.bind(Game);Game.requestScene=(...args)=>done=startTalk(...args);
      reports=[receive(a,5,1,'accepted',{count:${change==='count'?2:1}})];
      const inner=callModel;callModel=async(msg,opts)=>{
        const answer=await inner(msg,opts);
        if(${change==='stock'}&&opts.expect==='dialogueReview')box.src='换来之物';
        return answer;
      };
      Game.sceneRound('你既喜欢，那只就留给你。');reply([a],[part(a)]);`);
    await run('done');
    assert.deepEqual(json('result()'),['吴嫔',2,2,40,20,0,0],change);
    assert.equal(run('phase'),'EVENT_CHOICE',change);
  }
});
