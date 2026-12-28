import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

const key='hqy.scroll.awards.v1';
function room(){
  const f=fixture();
  f.run(`cleanStart({points:0});
    const get=id=>document.getElementById(id);
    UI.updateStatusbar=UI.syncFestivalBadge=Game._clearTurnNotices=()=>{};
    UI.openNativePopup=d=>d.showModal();UI.closeNativePopup=d=>d.close();
    const record=()=>Achievements.record(state,'reward',{cost:50,left:1,bond:65});
    const claim=()=>Achievements.claim('fifty');
    const items=()=>Achievements.list().map(({id,pending})=>[id,pending]);
    const points=()=>state.protagonist.points;
    const write=localStorage.setItem;
    const fail=k=>{localStorage.setItem=(id,v)=>{if(id===k)throw Error('quota');write(id,v)}};
    const bookKey='hqy.scroll.awards.v1';
    const restore=()=>{localStorage.setItem=write};
    const current=()=>JSON.parse(localStorage.getItem(SV.cur)).state;
    captureXunStart();`);
  return f;
}
test('旧档自动发放、旧衣、未领及破损记录分开，不提前展示或错发积分',()=>{
  const {run,data,json}=room();
  data.set(key,JSON.stringify({seal:true,queen:'碧水玉兰裙',return:10,heart:{points:20,claimed:false},
    endCold:0,friend:null,family:[],endMother:{points:2,claimed:false},rival:{points:10,claimed:false},
    three:{claimed:false,points:2**52},bogus:10,fall:0}));
  assert.deepEqual(json('items()'),[['return',0],['seal',0],['heart',20],['queen',0],['endCold',0]]);
  for(const id of ['seal','queen','return','endCold','friend','family','endMother','rival','three','fall','bogus','__proto__']){
    assert.equal(run("Achievements.claim('"+id+"')"),false,id);
  }
  assert.equal(run("Achievements.claim('heart')"),true);
  assert.equal(run("current().protagonist.points"),20);
  for(const invalid of ['[1]','null','false','"a"','{']){
    data.set(key,invalid);
    assert.equal(run('saveActionProgress()'),true);
    assert.equal(run('claim()'),false);
    assert.equal(data.get(key),invalid);
    assert.match(run("LifeEndingUI.tab(true);get('fanScrollBody').innerHTML"),/无法读取/);
  }
});

test('当前档写失败不能拿相同内容冒充本次成功，自动档副本失败不重发，换档不带入积分',()=>{
  const {run,json}=room();
  run(`record();saveActionProgress();saveToSlot(1,false);const copy=current();
    copy.protagonist.points=2;write(SV.cur,JSON.stringify({state:copy}));fail(SV.cur)`);
  assert.equal(run('claim()'),false);
  assert.equal(run('points()'),0);
  assert.deepEqual(json('items()'),[['fifty',2]]);
  assert.equal(run('fail(SV.auto);claim()'),true);
  assert.equal(run('current().protagonist.points'),2);
  assert.equal(run('restore();loadFromSlot(SV.manual(1))'),true);
  assert.equal(run("get('achievementNotice').classList.contains('on')"),false);
  assert.deepEqual(json('[claim(),points(),items()]'),[false,0,[['fifty',0]]]);
  assert.equal(run('record();saveActionProgress();claim()'),false);
  assert.equal(run('history.length'),0);
});
test('失败只回滚本次记录，保留并发记入的奖励及仍在当前档的真实回执',()=>{
  const {run,json}=room();
  assert.throws(()=>run(`record();Achievements.save(()=>{
    write(bookKey,JSON.stringify({...JSON.parse(localStorage.getItem(bookKey)),return:10}));
    throw Error('写入失败');
  })`),/写入失败/);
  assert.deepEqual(json('items()'),[['return',0]]);
  assert.equal(run("Achievements.save(()=>false)"),false);
  assert.equal(run('saveActionProgress()'),true);
  assert.deepEqual(json('items()'),[['return',0],['fifty',2]]);
  assert.equal(run('state.layoutReveal={};claim()'),false);
  assert.equal(run('delete state.layoutReveal;claim()'),true);
});
test('等候浏览器跨标签页锁时，关窗、切档、另一页已领均不改当前档',async()=>{
  const {run,json}=room();
  run(`record();saveActionProgress();get('fanScrollDialog').showModal();LifeEndingUI.tab(true);
    let resume;
    navigator.locks={request:(name,fn)=>new Promise(resolve=>{resume=()=>resolve(fn())})};
    const take=()=>LifeEndingUI.claim('fifty');`);
  for(const action of ["get('fanScrollDialog').close()","state=JSON.parse(JSON.stringify(state))","write(bookKey,JSON.stringify({fifty:2}))"]){
    const pending=run("get('fanScrollDialog').showModal();take()");
    run(action+';resume()');
    assert.equal(await pending,false);
    assert.equal(run('points()'),0);
  }
  assert.deepEqual(json('items()'),[['fifty',0]]);
});
test('实况失效、封卡存储失败、重试与回看，绝不提前入册或改写既成卡片',()=>{
  const {run,json}=room();
  run(`const cold=()=>{npcLifeBook(state).downfall={cold:true}};
    const request=()=>ButterflyChronicle.requestEnd('cold'),seal=()=>ButterflyChronicle.enterEnding();
    cold();request();delete state.npcLife.downfall`);
  assert.equal(run('seal()'),false);
  assert.deepEqual(json('items()'),[]);
  assert.equal(run("cold();request();record();fail(SV.cur);seal()"),false);
  assert.equal(run("!!state.butterflyEnd"),false);
  assert.deepEqual(json('items()'),[]);
  assert.equal(run("fail(bookKey);seal()"),false);
  assert.equal(run("!!state.butterflyEnd"),false);
  assert.deepEqual(json('items()'),[]);
  assert.equal(run("restore();seal()"),true);
  assert.deepEqual(json('items()'),[['fifty',2],['endCold',0]]);
  const card=json('current().butterflyEnd.card');
  assert.equal(card.title,'失势冷宫');
  assert.equal(run('seal()'),false);
  assert.equal(run('claim()'),false);
  run("state.protagonist.name='此时改名';ButterflyChronicle.showEnding()");
  assert.deepEqual(json('state.butterflyEnd.card'),card);
});
