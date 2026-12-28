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
