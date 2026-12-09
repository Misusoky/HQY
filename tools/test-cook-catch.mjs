import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const env=vm.createContext({AbortController,document:{addEventListener(){},documentElement:{dataset:{}}}});
for(const name of ['content','rules','storage','cook-catch']){
  vm.runInContext(readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8'),env);
}
const run=source=>vm.runInContext(source,env);
const {names,makeDeck,makeBoard}=run('CookCatch');

test('图集与当前所有可入菜的食材完全对应',()=>{
  assert.equal(names.length,37);
  assert.deepEqual(Array.from(names).sort(),
    Array.from(run('[...Object.keys(KITCHEN_MATERIALS),...KITCHEN_SHARED]')).sort());
});
test('十六张牌恰有八对，并保证每样所选食材都有一对',()=>{
  const selected=['鸡蛋','鲜藕','蜂蜜','糯米','白面','红枣'];
  for(let seed=1;seed<60;seed++){
    let t=seed;
    const deck=makeDeck(selected,()=>((t=t*48271%2147483647)/2147483647));
    assert.equal(deck.length,16);
    assert.equal(new Set(deck).size,8);
    for(const n of new Set(deck))assert.equal(deck.filter(v=>v===n).length,2);
    for(const n of selected)assert.ok(deck.includes(n));
  }
});
test('错配只翻回那两张，未翻回前不允许揭第三张；配齐菜谱即可结束',()=>{
  const b=makeBoard(['甲','乙','乙','甲','丙','丙','丁','丁'],['甲','丁']);
  assert.equal(b.flip(0),'one');assert.equal(b.flip(0),null);
  assert.equal(b.flip(1),'miss');assert.equal(b.flip(2),null);
  b.hideMismatch();
  assert.equal(b.cells[0].face,'down');assert.equal(b.cells[1].face,'down');
  assert.equal(b.flip(2),null);b.unlock();
  assert.equal(b.flip(1),'one');assert.equal(b.flip(2),'other');b.unlock();
  assert.equal(b.cells[1].face,'matched');assert.equal(b.found.size,0);
  assert.equal(b.flip(0),'one');assert.equal(b.flip(3),'target');b.unlock();
  assert.equal(b.flip(6),'one');assert.equal(b.flip(7),'clear');
  assert.equal(b.cells[4].face,'down');assert.equal(b.flip(4),null);
});

function setup(){
  run(`var abortCtrl=null,state={
    turn:2,time:{era:'元朔',year:1,month:1,xun:'上旬'},energy:50,
    inventory:[{name:'鸡蛋',count:2,mat:true,matKind:'食'}],protagonist:{name:'段清如',skills:{烹饪:30}}
  };
  flushAcquired=()=>{};
  var requestCount=0,sendResult,finishGame;
  var callModel=()=>{requestCount++;return new Promise(r=>{sendResult=r});};
  var controller=new AbortController();
  var input={materials:[{name:'鸡蛋',count:1}],energy:20};
  var gate={signal:controller.signal,result:new Promise(r=>{finishGame=r})};
  var raw='{"name":"软滑蛋羹","category":"食","quality":"精巧","dark":false,"traits":["咸鲜"],"description":"颜色浅黄","effect":"细滑"}';
  var pending=Cook.make(input,gate);`);
}
test('模型先返回时，需通关才扣一次材料和精力',async()=>{
  setup();run('sendResult(raw)');await Promise.resolve();
  assert.equal(run('state.energy'),50);
  assert.equal(run("craftInventoryCount('鸡蛋')"),2);
  run('finishGame(true)');
  const item=await run('pending');
  assert.equal(item.name,'软滑蛋羹');
  assert.equal(run('requestCount'),1);
  assert.equal(run('state.energy'),30);
  assert.equal(run("craftInventoryCount('鸡蛋')"),1);
  assert.equal(run('state.inventory.filter(x=>x.cook).length'),1);
});
test('已通关但仍等模型时可取消；迟到结果不扣料也不入囊',async()=>{
  setup();run('finishGame(true);controller.abort()');
  await assert.rejects(run('pending'),e=>e.name==='AbortError'&&e.cookCancelled===true);
  run('sendResult(raw)');
  assert.equal(run('state.energy'),50);
  assert.equal(run('state.inventory.length'),1);
});
