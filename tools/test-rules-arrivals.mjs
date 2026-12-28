import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function opening(){
  const f=fixture();
  f.run(`cleanStart();
    for(const [id,d] of openingPeople(state))unlockNpc(id,d);
    state.mainLine={id:'an',startAt:xunSerial(state.time)};applyOpeningBuff('an');
    const w=pickWooVisitor(),guest=w.id,peer=Object.keys(state.npcs).find(k=>k!==guest&&isConsortNpc(k,state.npcs[k]));
    const n=state.npcs[guest],entry=()=>state.openingWoo.done;
    const room=state.world.residence,paid=state.energy;
    state.turn=2;state.time.xun='下旬';state.pending=[];state.plots=[];
    state.plotMeta={graceTurn:3};state.npcLife={turn:state.turn,slots:[],news:[]};state.schemeMeta={tickTurn:state.turn};
    const calls=[],results=[],errors=[],bubbles=[];
    const packet=(who=guest,where=room)=>({hasEvent:true,changes:[],statePatch:{},scene:{who,where,state:'ongoing',
      parts:[{type:'say',who,text:'今日来认门，往后住得近，遇事不妨照应一二。'}]}});
    callModel=async (msg,opts)=>{
      calls.push([msg,opts]);if(!results.length)throw Error('未安排模拟回包');
      const p=results.shift();
      return JSON.stringify(await (typeof p==='function'?p():p));
    };
    toast=schedulePalaceNotices=()=>{};persistCurrent=()=>true;syncActionState=()=>{};
    servantGateReporter=()=>null;Game._runNpcLife=()=>{};
    Object.assign(Game,{applySceneBg(){},setChatBg(){},bubble(...x){bubbles.push(x)},quoteBubble(){},scrollChatEnd(){},
      handleCallErr(e){errors.push(e.message)},errBackHome(){phase='FOCUS_SELECT'}});
    Object.assign(UI,{goHome(){},markHtml:x=>x,closeSheet(){},syncGlobalBar(){},renderSheet(){},updateStatusbar(){},renderTurnCard(){},
      showBusy(){},hideBusy(){},flashDeltas(){},actResult(){},errCard(x){errors.push(x)}});
    const outcome=()=>[entry(),n.known,npcVisitEnergy(state,guest),state.energy-paid,state.npcMeets[guest]||0];`);
  return f;
}

test('有合规人选就能兑现初赐，初次登门不向普通邀帖泄露未相识者，不扩充等级窗口',()=>{
  const {run}=fixture(390);
  const totals=run(`['正九品 采女','正七品 常在','正六品 美人','从四品 嫔','正二品 贵妃'].map(rank=>{
    let first=0,possible=0;
    for(let i=0;i<12;i++){
      cleanStart({rank});for(const [id,d] of openingPeople(state))unlockNpc(id,d);
      const suitable=Object.keys(state.npcs).filter(k=>npcLifeEligible(k)&&rankTitleOf(state.npcs[k].rank)!=='皇后'&&Math.abs(rankGapToMe(k))<4);
      const v=pickWooVisitor();
      if(!suitable.length){if(v)throw Error('越级拉拢');continue}
      possible++;
      if(!v||!suitable.includes(v.id))throw Error('漏掉在册人选 '+rank);
      if(!state.npcs[v.id].known){
        first++;if(inviteCandidates().some(p=>p.id===v.id))throw Error('提前暴露来客');
      }
    }
    return [first,possible]
  })`);
  assert.ok(totals.every(([first,n])=>n>0&&first<=n));
  assert.ok(totals[0][0]>0&&totals[1][0]>0);
});

test('自然当面相识，邀请和关注不自动变成结盟，重入和读档不重复派人',async()=>{
  const {run,json}=opening();
  assert.equal(run('n.known'),false);
  const party=run('JSON.stringify(state.factions)');
  run('results.push(packet())');
  await run("Game._xunStartPop()");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run("calls.length"),1);
  assert.match(run("calls[0][0]"),/初见先自报身份/);
  assert.doesNotMatch(run("calls[0][0]"),/一开口就有实际来意|须把结盟/);
  assert.equal(run("entry()&&n.known"),true);
  run("Game.incidentGo()");
  assert.equal(run("state.npcMeets[guest]"),1);
  assert.equal(run('JSON.stringify(state.factions)'),party);
  assert.equal(run("state.energy-paid"),0);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)));phase='FOCUS_SELECT';sceneCtx=null;Game._xunStartPop()");
  assert.equal(run("calls.length"),1);
  assert.equal(run("openingWooActive()"),false);
  assert.equal(run("applyOpeningBuff('an')"),'');
});

test('换人、换地点或只有传话都未兑现，重试成功才认第一次到访',async()=>{
  for(const bad of ["packet(peer)","packet(guest,'御花园')","{hasEvent:false,narrative:'她遣人送来一张名帖。'}"]){
    const {run,json}=opening();
    run("results.push("+bad+",packet())");
    await run("Game._xunStartPop()");
    assert.equal(run("errors.length"),1,bad);
    assert.deepEqual(json("[entry(),n.known,state.energy-paid]"),[false,false,0]);
    await run("Game.retry()");
    assert.deepEqual(json("[entry(),n.known,calls.length]"),[true,true,2]);
    await run("Game.retry()");
    assert.equal(run("calls.length"),2);
  }
});

test('门房来报可以拒见，初赐只用一次。对象离场或被另一个人物顶替时无损',()=>{
  for(const mutate of ['', "n.left=true", "state.npcs[guest]={...n,realName:'另一人'}"]){
    const {run,json}=opening();
    run("servantGateReporter=()=>'玉檀';Game._xunStartPop()");
    assert.equal(run('phase'),'VISIT_GATE');
    run(mutate+";Game.answerGateVisit(false);Game.answerGateVisit(false)");
    assert.deepEqual(json("[entry(),n.known,state.npcMeets[guest]||0,relNumOf(guest)??0,state.energy-paid,calls.length]"),
      mutate?[false,false,0,0,0,0]:[true,true,0,-1,0,0]);
  }
});

test('帝至与登门同旬仅按原有先后接一位，闲谈和初见不安排额外差事',async()=>{
  const {run,json}=opening();
  run(`state.plotMeta={graceTurn:0,visitHit:true,visitRollTurn:state.turn};
    state.relationships[emperorKey()]={type:'宠爱',value:79};state.emperor.lastContact=xunSerial(state.time)-5;
    results.push(packet())`);
  await run("Game._xunStartPop()");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('state.plotMeta.visitPending'),true);
  assert.doesNotMatch(run("calls[0][0]"),/帝主动与主控相见|帝已在本宫门外通传/);
  assert.match(run("visitorBrief({reasonKind:'friend'})"),/安静闲聊/);
  assert.doesNotMatch(run("consortVisitReason(guest).text"),/新近照过面/);
});

test('旬首慢回包不替换角色或迁居后的本人完成初赐',async()=>{
  for(const change of ["n.left=true","n.realName='顾桐'","state.world.residence='延祥宫侧殿'","state.turn++"]){
    const {run,json}=opening();
    run("let back;results.push(()=>new Promise(resolve=>back=resolve));const job=Game._xunStartPop()");
    run(change+";back(packet())");
    await run("job");
    assert.deepEqual(json("[entry(),n.known,state.energy-paid]"),[false,false,0],change);
  }
});
