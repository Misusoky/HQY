import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const files=f=>readFileSync(f,'utf8');

function fixture(){
  const elems=new Map(),calls=[],notices=[];
  const document={addEventListener(){},getElementById(id){
    if(!elems.has(id)){const classes=new Set();
      elems.set(id,{id,value:'',textContent:'',focus(){},classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)}})}
    return elems.get(id)
  }};
  const save={turn:2,time:{year:1,month:2,xun:"上旬"},protagonist:{name:'旧身份'},inventory:[],npcs:{嫔:{known:true}},relationships:{嫔:10}};
  const c=vm.createContext({
    document,state:save,Game:{_place:'qushui',renderPlaceActs(){}},xunSerial:t=>((t.year-1)*24+(t.month-1)*2+(t.xun==='下旬'?1:0)),phase:'FOCUS_SELECT',runEpoch:0,AbortController,
    callModel:async (input,opts)=>{calls.push(opts);return c.respond(opts)},
    respond:async ()=>JSON.stringify({verdict:'accepted',score:92,source:'古诗',comment:'绝不能显示这句评语'}),
    courtDetained:()=>false,esc:x=>String(x).replace(/</g,'&lt;'),
    dispName:id=>id,avatarHtml:(id,cls)=>'<span class="'+cls+'" data-avatar="'+id+'"></span>',isConsortNpc:()=>true,mlFanActiveOf:()=>true,npcLifeRestricted:()=>false,
    history:[],syncActionState:()=>notices.push('saved'),withDeltas:f=>f(),
    logXunAction:()=>{},addToInventory:(rows,{added})=>{save.inventory.push(...rows);added.push(...rows)},
    relNumOf:id=>save.relationships[id],relSetNum:(id,n)=>{save.relationships[id]=n}
  });
  // 席面仍使用轻量 DOM，关系、流速和心愿采用与游戏相同的函数。
  const fixtureData={...c};
  for(const path of ['js/content.js','js/rules.js'])vm.runInContext(files(path),c);
  Object.assign(c,fixtureData);
  vm.runInContext(files('js/poetry-meet.js'),c);
  const evalIn=(s)=>vm.runInContext(s,c);
  const answer=(v)=>{document.getElementById('poetryAnswer').value=v;return evalIn('PoetryMeet.submit()')};
  return {c,save,answer,evalIn,calls,notices,document};
}
test('地图位置仅改马球场，曲水亭沿用旧坐标',()=>{
  const html=files('index.html');
  assert.match(html,/left:21%;top:17%" onclick="Game.mapGo\('马球场'\)"/);
  assert.match(html,/left:70%;top:70%" onclick="Game.mapGo\('曲水亭'\)"/);
  assert.match(files('js/rules.js'),/qushui:\{name:'曲水亭'.*qushui\.webp/);
});

test('双数月上旬才开席；闲逛常驻',()=>{
  const x=fixture();
  for(let month=1;month<=12;month++){
    x.save.time.month=month;
    for(const xun of ['上旬','中旬','下旬']){
      x.save.time.xun=xun;
      assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),month%2===0&&xun==='上旬');
    }
  }
  assert.match(files('js/rules.js'),/label:'闲逛',go:'poetryStroll'/);
  assert.match(files('sw.js'),/map-brush-labels.ttf\?v=4/);
});
test('NPC 先接，玩家不开口不会扣次数；三句换字、三次出声自动发赏',async()=>{
  const x=fixture();x.evalIn('PoetryMeet.open()');
  assert.equal(x.save.poetryMeet.rows[0].me,undefined);
  assert.equal(x.save.poetryMeet.rows[0].line,'明月松间照');
  x.evalIn('PoetryMeet.pass()');
  assert.equal(x.save.poetryMeet.used,0);
  assert.equal(x.calls.length,0);
  await x.answer('海上生明月');
  assert.equal(x.save.poetryMeet.word,1);
  assert.equal(x.save.poetryMeet.rows.filter(r=>r.word===0&&r.counts).length,3);
  await x.answer('忽如一夜春风来，千树万树梨花开');
  await x.answer('东风夜放花千树');
  assert.equal(x.calls.length,3);
  assert.equal(x.save.poetryMeet.result.score,92);
  assert.equal(x.save.poetryMeet.rows.filter(r=>r.word===1&&r.counts).length,3);
  assert.equal(x.save.inventory[0].name,'曲水银叶簪');
  assert.equal(x.save.relationships.嫔,13);
  assert.doesNotMatch(x.document.getElementById('poetryBody').innerHTML,/绝不能显示这句评语/);
  assert.match(x.document.getElementById('poetryBody').innerHTML,/92 分 · 古诗/);
  x.evalIn('PoetryMeet.close();PoetryMeet.open()');
  assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),false);
  assert.equal(x.save.inventory.length,1);
});
test('提前离席撤回待判，不可同一席重入，下一双月再开放',async()=>{
  const x=fixture();x.evalIn('PoetryMeet.open()');
  let resolve;
  x.c.respond=()=>new Promise(r=>{resolve=r});
  const a=x.answer('海上生明月');
  x.evalIn('PoetryMeet.close()');
  assert.equal(x.calls[0].signal.aborted,true);
  resolve('{"verdict":"accepted","score":96,"source":"唐诗"}');await a;
  assert.equal(x.save.poetryMeet.used,0);
  assert.equal(x.save.poetryMeet.left,true);
  x.evalIn('PoetryMeet.open()');
  assert.equal(x.document.getElementById('poetryMeet').classList.contains('on'),false);
  x.save.time.month=4;
  assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),true);
});

test('玩家接对后旁人自动补第三句，再换令字；不用点不开口催下一句',async()=>{
  const x=fixture();x.evalIn('PoetryMeet.open()');
  await x.answer('海上生明月');
  const rows=x.save.poetryMeet.rows;
  assert.deepEqual(Array.from(rows,r=>r.word),[0,0,0]);
  assert.equal(x.save.poetryMeet.word,1);
  assert.equal(rows[1].me,true);
  assert.equal(rows[2].me,undefined);
  assert.equal(rows[2].counts,true);
  assert.equal(x.save.poetryMeet.used,1);
  assert.equal(x.calls.length,1);
  assert.equal(x.document.getElementById('poetryAnswer').placeholder,'写一句带「花」的古诗词');
});
test('连续不开口每次只轮一人，换令也不抢下一句；NPC 气泡显示对应头像',async()=>{
  const x=fixture();
  x.save.npcs={甲:{known:true},乙:{known:true},丙:{known:true}};
  x.evalIn('PoetryMeet.open()');
  assert.equal(x.save.poetryMeet.rows.length,1);
  for(let i=0;i<3;i++){
    const m=x.save.poetryMeet,n=m.rows.length;
    x.evalIn('PoetryMeet.pass()');
    assert.equal(m.rows.length,n+1);
    assert.notEqual(m.rows.at(-1).npcId,m.rows.at(-2).npcId);
    assert.equal(m.used,0);
    assert.equal(x.document.getElementById('poetryForm').hidden,false);
  }
  assert.deepEqual(Array.from(x.save.poetryMeet.rows,r=>r.word),[0,0,0,1]);
  const html=x.document.getElementById('poetryBody').innerHTML;
  for(const who of ['甲','乙','丙'])assert.ok(html.includes('data-avatar="'+who+'"'));
  await x.answer('春江花朝秋月夜');
  assert.equal(x.save.poetryMeet.used,1);
  assert.equal(x.save.poetryMeet.rows.at(-1).me,undefined);
  assert.equal(x.save.poetryMeet.word,2);
});

test('沿真实流速跨月，通常与快进都在双数月开席，同月换流速不能二次赴会',()=>{
  const x=fixture();
  const game=files('js/game.js');
  const start=game.indexOf('function advanceTime(');
  x.evalIn(game.slice(start,game.indexOf('function sameNpcName',start)));
  for(const fast of [false,true]){
    x.save.time={year:1,month:1,xun:'下旬'};
    delete x.save.poetryMeet;
    x.evalIn('state.time=advanceTime(state.time,'+fast+')');
    assert.equal(x.save.time.month,2);
    assert.equal(x.save.time.xun,fast?'下旬':'上旬');
    assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),true);
    x.evalIn('PoetryMeet.open();PoetryMeet.close()');
    x.save.time.xun=fast?'上旬':'下旬';
    if(!fast)x.save.time.fastMonth=true;
    else delete x.save.time.fastMonth;
    assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),false);
    x.save.time={year:1,month:3,xun:'下旬',fastMonth:fast};
    assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),false);
    x.evalIn('state.time=advanceTime(state.time,'+fast+')');
    assert.equal(x.evalIn('PoetryMeet.canEnter(state)'),true);
  }
});
