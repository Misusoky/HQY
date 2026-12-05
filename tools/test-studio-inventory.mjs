import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const node={textContent:'',style:{},classList:{contains:()=>false,add(){},remove(){}}};
  const ctx=vm.createContext({
    document:{querySelector:()=>node,querySelectorAll:()=>[],documentElement:{dataset:{}},addEventListener(){}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},
    setTimeout(){},clearTimeout(){},console
  });
  for(const part of ['content','rules','storage','ui','game']){
    const file='js/'+part+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`state={turn:8,time:{era:'绍兴',year:8,month:2,xun:'上旬'},energy:100,inventory:[],relationships:{},
      protagonist:{name:'闻人令仪',silver:100,skills:{书法:100},attributes:{才华:90}},npcs:{},emperor:{}};
    phase='FOCUS_SELECT';
    ensureXunBook=()=>{};logXunAction=()=>{};syncActionState=()=>{};toast=()=>{};
    UI.renderSheet=()=>{};UI.updateStatusbar=()=>{};
    studioSel.title='此心何处';Game.studioSubmit();
    const work=state.inventory[0];
  `);
  return run;
}

test('墨妙斋只入库一份完整作品，同名剧情来源和其他奖励不被误拦',()=>{
  const run=fixture();
  assert.equal(run('work.inscription'),'此心何处');
  assert.equal(run('itemKindOf(work)'),'work');
  assert.match(run('craftQuestHint()'),/已经由前端入囊/);
  run(`applyPatch({'inventory.add':[
    {name:work.name,note:'墨妙斋新成',count:1,src:'剧情'},
    {name:work.name,note:'墨妙斋新成，'+work.quality,count:1},
    {name:work.name,note:'在墨妙斋写成',count:1},
    {name:work.name,note:'从家中送来的同名册页',count:1,src:'家中所赠'},
    {name:'旧信',note:'随信带来',count:1,src:'剧情'}
  ]},{size:0});`);
  assert.equal(run('state.inventory.length'),3);
  assert.equal(run('state.inventory[0]===work && work.count===1'),true);
  assert.equal(run("state.inventory[1].src"),'家中所赠');
  assert.equal(run("state.inventory[2].name"),'旧信');
});

test('旧档只清明确的墨妙斋回声；原作已赠出时按作品账核对，不凭同名补发',()=>{
  const run=fixture();
  run(`state.inventory.push({name:work.name,note:'墨妙斋新成，'+work.quality,count:1,src:'剧情'},
    {name:work.name,note:'题名相同的旧信物',count:1,src:'剧情'});
    normalizeState(state);`);
  assert.equal(run("state.inventory.filter(x=>x.name===work.name).length"),2);
  assert.equal(run("state.inventory.find(x=>x.name===work.name&&x.crafted)?.inscription"),'此心何处');
  run(`consumeInventoryRef(work);
    state.inventory.push({name:work.name,note:'墨妙斋新成',count:1,src:'剧情'});
    normalizeState(state);`);
  assert.equal(run("state.inventory.filter(x=>x.name===work.name).length"),1);
  assert.equal(run("state.inventory.find(x=>x.name===work.name)?.note"),'题名相同的旧信物');
});

test('允许另写同名真迹，也不凭模糊名称或未知作品误删旧物',()=>{
  const run=fixture();
  run(`const second={...work,inscription:'又一题款'};
    addToInventory([second]);
    addToInventory([{name:work.name,note:'',count:1,src:'剧情'},
      {name:'不在墨妙斋账中的物件',note:'墨妙斋新成',count:1,src:'剧情'}],{fromModel:true});`);
  assert.equal(run('state.inventory.length'),4);
  assert.equal(run('state.inventory.filter(x=>x.crafted).map(x=>x.inscription).join()'),'此心何处,又一题款');
});
