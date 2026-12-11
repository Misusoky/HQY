import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const ctx=vm.createContext({AbortController,document:{addEventListener(){},documentElement:{dataset:{}}}});
const run=s=>vm.runInContext(s,ctx);
for(const f of ['content','rules','storage','incense-dial'])run(readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8'));
const plain=x=>JSON.parse(JSON.stringify(x));
test('首尾影响对应效用，先闻更强，单味、无效香序与非香不变',()=>{
  const m="['雪茶香芯','松脂香饼','素香泥']";
  const q=plain(run(`craftEffectWeights('香',${m},['雪茶香芯','素香泥','松脂香饼'])`));
  const g=plain(run(`craftEffectWeights('香',${m},['松脂香饼','素香泥','雪茶香芯'])`));
  assert.deepEqual(q,[['quiet',4],['guest',3],['',1]]);
  assert.deepEqual(g,[['quiet',3],['guest',4],['',1]]);
  assert.equal(run(`rollCraftEffect('香',${m},()=>.45,['雪茶香芯','素香泥','松脂香饼'])`),'quiet');
  assert.equal(run(`rollCraftEffect('香',${m},()=>.45,['松脂香饼','素香泥','雪茶香芯'])`),'guest');
  assert.deepEqual(plain(run("craftEffectWeights('香',['雪茶香芯'],['雪茶香芯'])")),
    plain(run("craftEffectWeights('香',['雪茶香芯'])")));
  assert.deepEqual(plain(run(`craftEffectWeights('香',${m},['雪茶香芯','松脂香饼','赝品'])`)),
    plain(run(`craftEffectWeights('香',${m})`)));
  assert.deepEqual(plain(run("craftEffectWeights('药',['素云根'])")),[['recovery',2],['',1]]);
});
function setup(){
  run(`var state={turn:2,time:{era:'元朔',year:1,month:1,xun:'上旬'},energy:50,
    protagonist:{name:'段清如',skills:{香道:40}},inventory:[{name:'雪茶香芯',mat:true,matKind:'香',count:2},{name:'松脂香饼',mat:true,matKind:'香',count:2}]};
    var abortCtrl=null,choice,respond;
    var control=new AbortController();
    var gate={signal:control.signal,result:new Promise(r=>choice=r)};
    var callModel=()=>new Promise(r=>respond=r);
    flushAcquired=()=>{};
    var raw='{"name":"春水","category":"香","quality":"精巧","traits":["清雅"],"description":"一枚浅色香饼。"}';
    var attempt=Craft.make({kind:'香',energy:20,materials:[{name:'雪茶香芯',count:1},{name:'松脂香饼',count:1}]},null,gate);
  `);
}
test('拼纹完成后才结算，成品的随机品质和效用不靠纹样决定',async()=>{
  setup();run('respond(raw)');await Promise.resolve();
  assert.equal(run("state.energy"),50);
  assert.equal(run("craftInventoryCount('松脂香饼')"),2);
  run("choice([])");
  const it=await run('attempt');
  assert.equal(it.scentOrder,undefined);
  assert.equal(it.quality,'精巧');
  assert.equal(run("state.energy"),30);
  assert.equal(run("craftInventoryCount('松脂香饼')"),1);
});
test('拼纹以后也可以取消等待，迟到回复无结算',async()=>{
  setup();run("choice([]);control.abort()");
  await assert.rejects(run('attempt'),e=>e.craftCancelled===true);
  run('respond(raw)');
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run('state.energy'),50);
});

test('三层须相对对齐，转到同一个新角度也能拼合；练习和手作的格数不同',()=>{
  const {solved,scramble,angleDelta}=run('IncenseDial');
  assert.equal(solved([0,6,-6],6),true);
  assert.equal(solved([3,15,-9],12),true);
  assert.equal(solved([0,1,0],6),false);
  for(const practice of [false,true]){
    const {steps,turns}=scramble(practice,()=>.1);
    assert.equal(steps,practice?6:12);
    assert.equal(solved(turns,steps),false);
    assert.equal(new Set(turns).size,3);
  }
  assert.equal(angleDelta(178,-178),4);
  assert.equal(angleDelta(-178,178),-4);
});
