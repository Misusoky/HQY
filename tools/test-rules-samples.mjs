import test from 'node:test';
import assert from 'node:assert/strict';
import {samples,validateSample} from './rules-samples.mjs';

const rows=samples();
const prepared=i=>validateSample(rows.find(row=>Number(row.name.slice(0,2))===i));
test('验收档可以直接导入，同品异称贯穿初封、实录、现名与档位',()=>{
  const {run,json}=prepared(1);
  assert.deepEqual(json("[courtLabel(state.protagonist.rank),npcLifeName('郑美人'),rankGapToMe('郑美人'),state.npcs['郑美人'].known]"),
    ['正六品司花','郑采女',0,true]);
  assert.match(run('state.chronicle[0].text'),/初封正六品司花/);
  assert.ok(run('history[0].narrative.includes("司花")'));
  assert.equal(rows.find(row=>row.name.startsWith('01')).data.format,'hqy-court-2');
});
test('和亲预设样本未定志、无专档标志，家录与宫人来源吻合',()=>{
  const {json}=prepared(3);
  assert.deepEqual(json('[state.tutorialOpening.phase,!!state.mainLine,!!state.openingRoute,state.servantMeta.originMode,state.familyHouse.people.map(k=>k.route)]'),
    ['story',false,false,'yan',['dead','dead','lost']]);
});
test('同一受赠者的两件委托分开，读档后在途银退回一次，原物仍须选交两件',()=>{
  const {run,json}=prepared(4);
  run(`$('#tbEpithetStat').parentElement=$('#globalbar');
    const task=state.pending.find(o=>o.dialogueGift),row=state.pending.find(o=>o.proxyGift);
    const balance=()=>[state.protagonist.silver,state.inventory.find(it=>it.name==='菖蒲香囊').count,pendingDeliveryQuantity(task)];
    const finish=()=>Game.finishProxyGift(row,{id:row.id,status:'returned',amount:3,carrier:'含烟',target:'胡良妃',
      narrative:'含烟退回原封三两。',quote:'含烟退回原封三两。'},{quiet:true});`);
  assert.deepEqual(json('[row.work.due-state.turn,row.proxyGift.target,task.dialogueGift.npc,...balance()]'),[1,'胡良妃','胡良妃',27,4,2]);
  run('advanceCourtClock(state)');
  assert.deepEqual(json('[finish(),finish(),...balance(),state.pending.length]'),[true,false,30,4,2,1]);
});
test('暗流验收档已结未读，重进旬首不重做',()=>{
  const {run,json}=prepared(5);
  run('npcLifeResolve();const file=courtCurrents().at(-1),r=file.trail[0]');
  assert.deepEqual(json('[state.npcLife.news.length,file.trail.length,!!r.heard,r.step.via,r.source,file.traces.length]'),
    [1,1,false,'构陷对手','谋划',1]);
});
test('季末晋位验收档本旬可呈报，翌月才切换流速',()=>{
  const {run,json}=prepared(6);
  assert.deepEqual(json('[rankLadder(state).canPush,rankLadder(state).met,requestedFastPace(),fastPace()]'),[true,1,true,false]);
  run('advanceCourtClock(state)');
  assert.deepEqual(json('[state.time.month,fastPace(),paceDelta(3)]'),[4,true,6]);
});
test('子女、绘卷、同宫各有独立起点，新档没有上一档的事',()=>{
  assert.deepEqual(prepared(7).json('[heirMine(state).map(h=>heirAgeOf(h)),state.protagonist.skills,state.pending.length]'),[[6,0],{琴:20,女红:20},1]);
  assert.deepEqual(prepared(8).json('[LifeEndings.available(state),mlFavor(state),mlIntimacy(state)]'),[['together','quiet'],100,100]);
  assert.deepEqual(prepared(9).json(`[residenceResidents(state,'长信宫').length,residenceOccupants(state,'长信宫'),
    palaceConsortIds(state).filter(k=>samePalacePeer(state,k)),LifeEndings.available(state)]`),[3,['胡良妃'],['胡良妃','裴美人'],[]]);
});
test('自选档的名额与现称分开核算，呈报授位只入账一次',()=>{
  const {run,json}=prepared(10);
  run('const ladder=rankLadder(state),target=promotionResult(ladder),grant={}');
  assert.deepEqual(json('[state.protagonist.rank,ladder.met,ladder.canPush,target,courtPromotionOptions(state,target)]'),
    ['正七品常在',1,true,'美人',['司花','采女','掌芳']]);
  run('applyPatch({"protagonist.rank":target,rankPush:true},null,"掌芳",grant)');
  assert.deepEqual(json('[courtLabel(state.protagonist.rank),grant.gifts.silver,state.protagonist.silver,rankLadder(state).canPush]'),
    ['正六品掌芳',28,58,false]);
  run('applyPatch({"protagonist.rank":target,rankPush:true},null,"掌芳",{})');
  assert.deepEqual(json('[courtLabel(state.protagonist.rank),state.protagonist.silver]'),['正六品掌芳',58]);
});
