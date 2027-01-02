import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

test('待办只列当前需要办理的原单，查看不改账，到期回到同一列表',()=>{
  const {run,json}=fixture();
  run(`cleanStart();state.turn=10;state.plots=[{id:'expired',title:'过期无入口的旧事',stage:'进行中',latest:xunSerial(state.time)-STALE_PLOT_XUN-2},{id:'live',title:'仍可办理的要紧事',stage:'进行中'}];state.schemes=[];state.familyHouse=null;
    state.pending=[
      {id:'new',t:'查看花房的盆数',next:'问花房'},
      {id:'work',t:'核对器具',work:{note:'已查一处',next:'再核库房'}},
      {id:'wait',t:'等待管事回话',work:{due:11}},
      {id:'gift',t:'等来礼',dialogueGift:{direction:'receive',stage:'promised'},work:{due:11}},
      {t:'按日程行礼',id:'heir-rites:demo',work:{due:11}},
      {id:'feast-duty-demo',t:'散席验收',work:{due:11}},
      {id:'auto',t:'自动来客',allyVisit:{},work:{due:11}},
      {id:'done',t:'来礼已到',dialogueGift:{direction:'receive',stage:'arrived'},work:{due:10}}
    ];state.world.residenceOrders=[{target:'player',palace:'自动迁居',due:11}];
    const before=JSON.stringify(state.pending),html=()=>UI.questLedgerHtml();`);
  assert.deepEqual(json('state.pending.filter(p=>pendingNeedsAction(p,state)).map(p=>p.id)'),['new','work','done']);
  assert.equal(run('html().match(/focus-group-title/g).length'),1);
  assert.match(run('html()'),/查看花房的盆数.*核对器具.*来礼已到/s);
  assert.match(run('html()'),/仍可办理的要紧事/);
  assert.doesNotMatch(run('html()'),/过期无入口的旧事/);
  assert.doesNotMatch(run('html()'),/等待管事回话|等来礼|按日程行礼|散席验收|自动来客|自动迁居|接下此事/);
  assert.equal(run('JSON.stringify(state.pending)===before'),true);
  assert.match(run("UI.sheetPendingDetail('new')"),/去办.*办成才扣.*移出待办/s);
  assert.match(run("UI.sheetPendingDetail('done')"),/收下.*谢绝/s);
  run('state.turn=11');
  assert.match(run('html()'),/等待管事回话/);
  assert.doesNotMatch(run('html()'),/等来礼|散席验收|自动来客/);
  assert.match(run("UI.sheetPendingDetail('wait')"),/去办/);
  assert.deepEqual(json("palaceExtraNotices(state).filter(p=>p.title==='等待管事回话').map(p=>p.kind)"),['reply']);
});

test('老档无 work 字段一按即进入真实办理，移除不产生奖励',async()=>{
  const {run,json}=fixture();
  run(`cleanStart();state.turn=10;state.energy=80;state.pending=[{id:'old',t:'查灯油',note:'旧进展',next:'查清数量'},{id:'drop',t:'查桌子'}];
    const calls=[];UI.closeSheet=UI.updateStatusbar=toast=()=>{};
    Game.round1=(msg,focus,cost,opts)=>calls.push({msg,focus,cost,act:opts._pendingWork});
    const points=state.protagonist.points;`);
  await run("Game.pendingAction('old')");
  assert.equal(run('calls.length'),1);
  assert.deepEqual(json('[calls[0].act.key,calls[0].act.note,calls[0].act.next,calls[0].act.cost,state.energy]'),
    ['old','旧进展','查清数量',20,80]);
  run("Game.dropPending('drop')");
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.protagonist.points===points&&state.energy===80'),true);
});
