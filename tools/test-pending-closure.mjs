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
