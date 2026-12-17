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
  const save={turn:0,protagonist:{name:'旧身份'},inventory:[],npcs:{嫔:{known:true}},relationships:{嫔:10}};
  const c=vm.createContext({
    document,state:save,Game:{_place:'qushui'},phase:'FOCUS_SELECT',runEpoch:0,AbortController,
    callModel:async (input,opts)=>{calls.push(opts);return c.respond(opts)},
    respond:async ()=>JSON.stringify({verdict:'accepted',score:92,source:'古诗',comment:'原句无误'}),
    courtDetained:()=>false,esc:x=>String(x).replace(/</g,'&lt;'),
    dispName:id=>id,isConsortNpc:()=>true,mlFanActiveOf:()=>true,npcLifeRestricted:()=>false,
    history:[],syncActionState:()=>notices.push('saved'),withDeltas:f=>f(),
    logXunAction:()=>{},addToInventory:rows=>save.inventory.push(...rows),
    relNumOf:id=>save.relationships[id],relSetNum:(id,n)=>{save.relationships[id]=n}
  });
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
test('三次自由输入，评分落地，重进只查看结果不重复发赏',async()=>{
  const x=fixture();
  x.evalIn('PoetryMeet.open()');
  assert.equal(x.calls.length,0);
  await x.answer('明月松间照');
  await x.answer('春眠不觉晓');
  assert.equal(x.calls.length,0);
  await x.answer('海上生明月');
  x.evalIn('PoetryMeet.close();PoetryMeet.open()');
  await x.answer('床前明月光');
  await x.answer('月落乌啼霜满天');
  assert.equal(x.calls.length,3);
  assert.deepEqual(x.calls.map(c=>c.modelLane),['other','other','other']);
  assert.match(x.calls[0].messages[1].content,/海上生明月/);
  assert.doesNotMatch(JSON.stringify(x.calls[0].messages),/旧身份/);
  assert.equal(x.save.poetryMeet.result.score,92);
  assert.equal(x.save.inventory[0].name,'曲水银叶簪');
  assert.equal(x.save.relationships.嫔,13);
  assert.equal(x.notices.length,3);
  x.evalIn('PoetryMeet.close();PoetryMeet.open()');
  await x.answer('晓镜但愁云鬓改，夜吟应觉月光寒');
  assert.equal(x.calls.length,3);
  assert.equal(x.save.inventory.length,1);
});
test('评语异常或存疑可重接，放弃席面后晚到的结果不入档；中档发衣料',async()=>{
  const x=fixture();x.evalIn('PoetryMeet.open()');
  x.c.respond=async()=>'<svg>';
  await x.answer('海上生明月');
  x.c.respond=async()=>JSON.stringify({verdict:'uncertain',score:0,source:'',comment:'存疑'});
  await x.answer('海上生明月');
  assert.equal(x.save.poetryMeet.entries.length,0);
  let resolve;
  x.c.respond=()=>new Promise(r=>{resolve=r});
  const a=x.answer('海上生明月');
  x.evalIn('PoetryMeet.close()');resolve('{"verdict":"accepted","score":96,"source":"唐诗","comment":"对"}');await a;
  assert.equal(x.save.poetryMeet.entries.length,0);
  x.evalIn('PoetryMeet.open()');
  x.c.respond=async()=>JSON.stringify({verdict:'accepted',score:75,source:'唐诗',comment:'对'});
  await x.answer('海上生明月');await x.answer('床前明月光');await x.answer('月落乌啼霜满天');
  assert.equal(x.save.inventory[0].bag,'fabric');
  assert.equal(x.save.relationships.嫔,10);
  x.save.turn=1;x.evalIn('PoetryMeet.close();PoetryMeet.open()');
  assert.match(x.document.getElementById('poetryBody').innerHTML,/「花」/);
  assert.equal(x.save.poetryMeet.entries.length,0);
});
