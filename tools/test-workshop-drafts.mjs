import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map();
  const get=id=>{
    const key=id.replace(/^#/,'');
    if(!nodes.has(key))nodes.set(key,{value:'',textContent:'',classList:{contains:()=>true}});
    return nodes.get(key);
  };
  const c=vm.createContext({console,setTimeout(){},clearTimeout(){},localStorage:{getItem(){return null}},navigator:{},location:{search:''},
    document:{addEventListener(){},querySelector:get,documentElement:{dataset:{}}},window:{addEventListener(){}}});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
  const run=s=>vm.runInContext(s,c);
  run(`state={energy:100,turn:8,time:{year:1,month:4,xun:'上旬'},inventory:[{name:'素绢',count:3,mat:true,matKind:'绣'},{name:'粳米',count:2,mat:true,matKind:'食'}],npcs:{},relationships:{},protagonist:{skills:{女红:30,书法:30,烹饪:30},silver:100}};
    phase='FOCUS_SELECT';craftSel={kind:'绣',mats:{素绢:1},energy:20,inspiration:''};kitSel={mats:{粳米:1},energy:20,inspiration:'',mode:'self'};
    var pending=[],shows=[];toast=x=>shows.push(x);
    callModel=(msg,opts)=>new Promise((resolve,reject)=>pending.push({msg,opts,resolve,reject}));`);
  return {run,get};
}
test('手作和小厨房写入可编辑的灵感，并可点同款循环键换一句',async()=>{
  for(const [kind,field,pane,sel,material] of [['craft','craftInsp','手作','craftSel','素绢'],['kitchen','kitInsp','小厨房','kitSel','粳米']]){
    const {run,get}=fixture();get('sheetTitle').textContent=pane;
    const render=kind==='craft'?'sheetCraft':'sheetKitchen';
    assert.match(run(`UI.${render}()`),/帮我写一句/);
    assert.match(run(`UI.${render}()`),/class="miao-retry"[^>]+ hidden/);
    const req=run(`Game.suggestWorkshopDraft('${kind}')`);
    run(`Game.suggestWorkshopDraft('${kind}')`);
    assert.equal(run('pending.length'),1);assert.equal(run('pending[0].opts.noRetry'),true);
    assert.equal(JSON.parse(run('pending[0].msg')).已选材料[0],material);
    assert.equal(get(field+'Suggest').disabled,true);
    run(`pending[0].resolve('{"reply":"想做一件应时的小物，好送给故人。"}')`);
    await req;
    assert.equal(get(field).value,'想做一件应时的小物，好送给故人。');
    assert.equal(run(sel+'.inspiration'),get(field).value);
    assert.equal(get(field+'Retry').hidden,false);
    assert.equal(get(field+'Retry').disabled,false);
    const next=run(`Game.suggestWorkshopDraft('${kind}')`);
    assert.equal(JSON.parse(run('pending[1].msg')).上一条供避重复,get(field).value);
    run(`pending[1].resolve('{"reply":"想做一样小巧清雅的东西，留到重阳。"}')`);
    await next;
    assert.match(get(field).value,/重阳/);
    assert.equal(run('state.energy'),100);
    assert.equal(run('state.inventory[0].count'),3);
  }
});
test('等待回包时玩家手写或离开，不覆盖草稿；失败保留重试入口',async()=>{
  const {run,get}=fixture();get('sheetTitle').textContent='手作';
  const req=run("Game.suggestWorkshopDraft('craft')");
  get('craftInsp').value='自己的灵感';
  run(`Game.craftInsp('自己的灵感');pending[0].resolve('{"reply":"想做点清雅的小东西，留给自己。"}')`);
  await req;assert.equal(get('craftInsp').value,'自己的灵感');
  const later=run("Game.suggestWorkshopDraft('craft')");
  run("pending[1].reject(new Error('failed'))");await later;
  assert.equal(get('craftInsp').value,'自己的灵感');assert.equal(get('craftInspRetry').disabled,false);
  assert.match(run('shows.at(-1)'),/再试/);
  const gone=run("Game.suggestWorkshopDraft('craft')");
  get('sheetTitle').textContent='宫务';
  run(`pending[2].resolve('{"reply":"想做一样小巧清雅的东西，留到重阳。"}')`);
  await gone;assert.equal(run('craftSel.inspiration'),'自己的灵感');
});
test('墨妙斋只抽已有诗词，连点不复抽当前句，不走模型也不动铺排诗词状态',()=>{
  const {run,get}=fixture();
  assert.match(run('UI.sheetStudio()'),/Game.pickStudioPoem\(\)[^]*帮我写一句/);
  run('Math.random=()=>0;Game.pickStudioPoem()');
  const first=get('studioTitle').value;
  assert.ok(first);assert.equal(run('BUSY_POEMS.some(([s])=>s===studioSel.title)'),true);
  assert.equal(run('_lastBusyPoem'),-1);
  run('Game.pickStudioPoem()');
  assert.notEqual(get('studioTitle').value,first);
  assert.equal(run('studioSel.title'),get('studioTitle').value);
  assert.equal(run('pending.length'),0);
});

test('手作完成或失败时已读别档，不改新档的对话、遮罩或结果',async()=>{
  for(const outcome of ['resolve','reject']){
    const {run}=fixture();
    run(`ensureXunBook=UI.closeSheet=UI.showBusy=()=>{};
      UI.hideBusy=Game.handleCallErr=UI.openSheet=UI.updateStatusbar=()=>shows.push('覆盖了新档');
      Craft.validate=()=>({ok:true,data:{materials:[{kind:'杂'}]}});
      Craft.make=()=>new Promise((resolve,reject)=>pending.push({resolve,reject}));
      var work=Game.craftRun({});state={energy:31};phase='EVENT_CHOICE';
      pending[0].${outcome}(new Error('旧请求'))`);
    await run('work');
    assert.equal(run('phase'),'EVENT_CHOICE');
    assert.equal(run('state.energy'),31);
    assert.equal(run('shows.length'),0);
  }
});
