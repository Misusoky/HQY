import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function seat(){
  const f=fixture();
  f.run(`cleanStart();state.turn=5;state.time={era:'景安',year:1,month:2,xun:'上旬'};
    const [host,away]=palaceConsortIds(state);
    for(const who of palaceConsortIds(state))state.npcs[who].known=who===host;
    state.relationships[host]={type:'好感',value:10};state.inventory=[];state.mainLine={id:'fan'};
    const historyStart=history.length,notes=[],requests=[],screen=id=>document.getElementById(id);
    Game._place='qushui';Game.renderPlaceActs=schedulePalaceNotices=UI.flashDeltas=()=>{};
    toast=text=>notes.push(text);
    callModel=(_,opts)=>new Promise((resolve,reject)=>requests.push({opts,resolve,reject}));
    const start=()=>PoetryMeet.open(),session=()=>state.poetryMeet;
    const answer=v=>{screen('poetryAnswer').value=v;return PoetryMeet.submit()};
    const score=(n=91)=>requests.at(-1).resolve(JSON.stringify({source:'离线题库',score:n,verdict:n?'accepted':'rejected'}));
    const records=()=>[state.relationships[host].value,state.inventory.map(it=>[it.name,it.count]),
      history.length-historyStart,session().used,requests.length];
    const restore=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  return f;
}
const lines=['海上生明月','春江花朝秋月夜','东风夜放花千树'];
async function complete(run,score=91,beforeFinal=''){
  for(const [i,text] of lines.entries()){
    const req=run(`answer(${JSON.stringify(text)})`);
    if(i===2&&beforeFinal)run(beforeFinal);
    run(`score(${score})`);
    await req;
  }
}
test('诗会高分按当月流速、心愿余次和上限核对实际好感。彩头和历史只发一次，未赴会者没有共同经历',async()=>{
  for(const [active,next,value,wish,after] of [[false,true,10,'fan',13],[true,false,10,'fan',16],
    [false,false,10,'an',14],[true,true,98,'an',100],[true,true,100,'an',100]]){
    const {run,json}=seat();
    run(`state.fastPace=${next};state.time.fastMonth=${active};state.relationships[host].value=${value};state.mainLine.id='${wish}';start()`);
    assert.equal(run('session().host===host'),true);
    await complete(run);
    assert.deepEqual(json('records()'),[after,[['曲水银叶簪',1]],1,3,3]);
    assert.deepEqual(json('[storyRecordKnown(state,history.at(-1),host),storyRecordKnown(state,history.at(-1),away)]'),[true,false]);
    assert.equal(run('session().result.notes.find(x=>x.includes("好感"))||""'),
      value===after?'':run('dispName(host)')+' 好感 +'+(after-value));
    run('PoetryMeet.pass();PoetryMeet.close();restore();start()');
    assert.equal(run('PoetryMeet.canEnter(state)'),false);
    assert.deepEqual(json('records()'),[after,[['曲水银叶簪',1]],1,3,3]);
  }
});
test('旧档仇恨正负两种记法都只缓和，不转记好感或提前扣心愿次数',async()=>{
  for(const [before,after] of [[10,7],[-10,-7],[1,0],[-1,0]]){
    const {run,json}=seat();
    run(`state.mainLine.id='an';state.relationships[host]={type:'仇恨',value:${before}};start()`);
    await complete(run);
    assert.deepEqual(json('[state.relationships[host],state.longBuff?.an||0]'),[{type:'仇恨',value:after},0]);
    assert.equal(run('session().result.notes.at(-1)'),run('dispName(host)')+' 仇恨 '+(Math.abs(after)-Math.abs(before)));
  }
});
test('中等彩头发整匹衣料，低分不加关系。入库异常不会显示获得彩头',async()=>{
  const {run,json}=seat();run('start()');
  await complete(run,84);
  assert.deepEqual(json('records()'),[10,[['月白素绢一匹',1]],1,3,3]);
  assert.equal(run('state.inventory[0].bag'),'fabric');
  const low=seat();low.run('start()');
  for(const [i,text] of ['海上生明月','举头望明月','春江花朝秋月夜'].entries()){
    const q=low.run(`answer(${JSON.stringify(text)})`);
    low.run(i===0?'score(0)':'score(60)');await q;
  }
  assert.deepEqual(low.json('records()'),[10,[],1,3,3]);
  const another=seat();
  another.run('addToInventory=()=>{};start()');
  await complete(another.run,60);
  assert.deepEqual(another.json('session().result.notes'),['彩头未能放入行囊']);
});
test('评诗时改口重发、接口无把握、回包越界、接口失败都不多占出声次数',async()=>{
  const {run,json}=seat();
  run('start()');
  await run("answer('明月松间照')");
  assert.equal(run('requests.length'),0);
  for(const result of ['requests.at(-1).reject(Error("offline"))',
      'requests.at(-1).resolve(JSON.stringify({verdict:"uncertain",score:0,source:""}))','score(101)']){
    const req=run("answer('海上生明月')");
    run("answer('秦时明月汉时关');PoetryMeet.pass();"+result);
    await req;
    assert.deepEqual(json('[session().used,session().rows.length,screen("poetrySubmit").disabled]'),[0,1,false]);
  }
  assert.equal(run('requests.length'),3);
  const req=run("answer('海上生明月')");
  run('score(0)');await req;
  assert.equal(run('session().used'),1);
  await run("answer('海上，生明月')");
  assert.equal(run('requests.length'),4);
});
test('席上人中途身故或被换成同名新人物，不能继续接句或领好感',async()=>{
  for(const change of ['state.npcs[host].dead=true','state.npcs[host]={...state.npcs[host]}','state.npcs[host].lifeArc={penaltyUntil:state.turn+1}']){
    const {run,json}=seat();
    run('start()');
    const first=run("answer('海上生明月')");
    run(change+';score()');
    await first;
    for(const text of lines.slice(1)){
      const q=run(`answer(${JSON.stringify(text)})`);run('score()');await q;
    }
    assert.deepEqual(json('records()'),[10,[['曲水银叶簪',1]],1,3,3]);
    assert.equal(run('session().rows.slice(1).some(r=>r.npcId===host)'),false);
  }
});
test('离席、换旬、换档、替换原场与禁足时旧回包不能结算，关闭也不改写新场',async()=>{
  for(const change of ['PoetryMeet.close()','state.turn++','state.time.month++','state.poetryMeet={...session()}',
    'restore()','state.npcLife={downfall:{cold:true}}','state.protagonist={...state.protagonist}']){
    const {run,json}=seat();
    run('start()');
    const req=run('answer("海上生明月")');
    run(change+';score()');
    await req;
    run('PoetryMeet.close()');
    assert.deepEqual(json('records()'),[10,[],0,0,1],change);
    assert.equal(run('session().left'),change==='PoetryMeet.close()',change);
  }
});
