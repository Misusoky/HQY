import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function ordinary(){
  const f=fixture();
  f.run(`cleanStart();state.energy=100;
    const reports=[],results=[],shown=[],failures=[];
    const jade={name:'青玉镇纸',count:1};
    state.inventory.push(jade);
    Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},updateStatusbar(){},flashDeltas(){},
      renderTurnCard(p){shown.push(p)},actResult(title,story,changes,report){results.push({title,story,changes,report})}});
    Game.handleCallErr=e=>failures.push(e);Game.applySceneBg=Game.backHome=schedulePalaceNotices=toast=()=>{};
    let answer;
    callModel=async q=>{reports.push(q); if(!answer)throw Error('离线故障');return JSON.stringify(answer)};
    const action=(text,focusWork,scene)=>{
      if(focusWork!==false)answer={hasEvent:!!scene,narrative:'你将桌上的文书拢好。',scene,
        changes:[],focusWork,statePatch:{energy:80,'protagonist.energy':22}};
      document.getElementById('focusText').value=text;
      Game.customFocus();Game.customFocus();
    };`);
  return f;
}
async function check(run){
  await new Promise(resolve=>setImmediate(resolve));
  if(run('failures.length'))throw run('failures[0]');
}

test('吩咐 · 专门入口查同一价格表，长句中的题材不定价，未提交也不发请求',()=>{
  const {run}=ordinary();
  for(const [label,cost] of [['使用道具',5],['散步',10],['才艺修习',15],['节宴献艺',15],['问诊',15],
    ['对弈',15],['社交拜访',20],['子女教育',20],['请问诊的人先前见过谁',20],['查她使用物品的日子',20]]){
    assert.equal(run('focusEnergyCost('+JSON.stringify(label)+')'),cost);
  }
  assert.match(run("UI.focusCostLabel('')"),/用物 5.*日常 10.*才艺 15.*宫务 20/);
  assert.doesNotMatch(run("state.energy=20;UI.focusCostLabel('不要使用物品，替我查账')"),/晕倒/);
  assert.match(run("state.energy=19;UI.focusCostLabel('查她使用物品的日子')"),/超出余力会晕倒/);
  assert.equal(run('reports.length'),0);
});

for(const [text,kind,quote,price] of [
  ['不必使用物品，更不谈才艺。烦你把府中两月的账核一遍。','宫务','把府中两月的账核一遍',20],
  ['才艺课的册子先别核了，我想在水榭独自歇歇。','日常','在水榭独自歇歇',10],
  ['本想给家族写封书信，改成与人手谈一局。','才艺','与人手谈一局',15],
  ['用青玉镇纸按着那帖，免得风掀。','用物','用青玉镇纸按着那帖',5],
  ['我只动笔给家中去信。','日常','不存在的引文',20],
  ['她会用青玉镇纸吗？','constructor','青玉镇纸',20]
]){
  test('吩咐一回 · '+text,async()=>{
    const {run,json}=ordinary();
    run('action('+JSON.stringify(text)+','+JSON.stringify({kind,quote,item:'青玉镇纸',cost:-999})+')');
    await check(run);
    assert.equal(run('reports.length'),1);
    assert.match(run('reports[0]'),/focusWork/);
    assert.equal(run('state.energy'),100-price);
    assert.deepEqual(json('results[0].changes'),[(price===20?'宫务':kind)+' · 精力 -'+price]);
    assert.equal(run('jade.count'),1);
    assert.equal(run('Object.hasOwn(shown[0],"focusWork")'),false);
  });
}

test('自拟用物须有唯一手边原件，同案正式行动固定按宫务，未报分类不取模型费用',()=>{
  const {run}=ordinary();
  run(`const order='请用青玉镇纸压住',r={kind:'用物',quote:order,item:jade.name};
    const price=(work=r,official=false)=>customActionCharge(state,order,work,official).cost;`);
  assert.equal(run('price()'),5);
  assert.equal(run('price(r,true)'),20);
  assert.equal(run('price(null)'),20);
  assert.equal(run('price({...r,item:"帕子"})'),20);
  assert.equal(run('jade.displayed=true;price()'),20);
  assert.equal(run('jade.displayed=false;state.inventory.push({...jade});price()'),20);
  assert.equal(run('state.inventory.pop();jade.count=0;price()'),20);
});

test('吩咐认人 · 只给出各个明指的候选人，改称、同名、未识和离开者不串档',()=>{
  const {run,json}=ordinary();
  run(`const actor=(name,realName,extra={})=>({name,realName,rank:rankWithGrade('嫔'),known:true,...extra});
    state.npcs={
      李才人:actor('李嫔','李晓菡'),韩嫔:actor('韩嫔','韩云露'),王嫔:actor('王嫔','韩云露'),
      赵嫔:actor('赵嫔','赵雨',{known:false}),胡嫔:actor('胡嫔','胡梦',{dead:true}),
      秋水:{name:'秋水',known:true,servant:{role:'maid'}}};
    state.servantIds=['秋水'];`);
  assert.deepEqual(json("customActionPeople('秋水，李才人、韩云露与赵嫔、胡嫔可见过面？')"),[]);
  assert.deepEqual(json("customActionPeople('请韩嫔替我问问李嫔，王嫔可曾看过？')").sort(),['李才人','王嫔','韩嫔'].sort());
  assert.ok(json("customActionCtx('韩嫔去看过李晓菡吗？')").includes('李才人'));
});

test('当面行动简报列费用，归零仍可说话',async()=>{
  const {run,node}=ordinary();
  run(`state.energy=15;
    state.npcs.柳嫔={name:'柳嫔',rank:rankWithGrade('嫔'),known:true,lifeArc:{},profile:{traits:[]}};
    action('与柳嫔手谈',{kind:'才艺',quote:'与柳嫔手谈'},
      {state:'ongoing',who:'柳嫔',where:'水榭',parts:[{type:'say',text:'请执黑先行。',who:'柳嫔'}]});`);
  await check(run);
  assert.equal(run('state.energy'),0);
  assert.equal(run('collapsePending(state)'),false);
  assert.match(node('#incBody').innerHTML,/才艺 · 精力 -15/);
  assert.equal(run('results.length'),0);
});

test('失败、重试连点与迟到的旧请求合计只扣一笔',async()=>{
  const {run}=ordinary();
  run("action('给娘亲修书一封',false)");
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(run('failures.pop().message'),/离线故障/);
  assert.equal(run('state.energy'),100);
  run(`const prior=lastRequest;answer={hasEvent:false,narrative:'你折好信笺。',focusWork:{kind:'日常',quote:'给娘亲修书一封'}};
    prior.run();prior.run()`);
  await check(run);
  run('prior.run()');
  await check(run);
  assert.equal(run('reports.length'),2);
  assert.equal(run('reports[0]===reports[1]'),true);
  assert.equal(run('state.energy'),90);
  assert.equal(run('results.length'),1);
});

test('透支会在弹窗和读档时说明本次耗费，体质只扣一次',async()=>{
  const {run,node}=ordinary();
  run(`UI.seal=()=>'';UI.pushCard=()=>{};state.energy=8;
    action('独自去吹吹风',{kind:'日常',quote:'独自去吹吹风'})`);
  await check(run);
  assert.equal(run('collapsePending(state)'),true);
  assert.equal(run('state.protagonist.attributes.体质'),60);
  assert.equal(node('#collapseEffort').textContent,'日常 · 精力 -10');
  node('#collapseEffort').textContent='';
  run('state=normalizeState(JSON.parse(localStorage.getItem(SV.cur)).state);Game.collapse()');
  assert.equal(run('state.protagonist.attributes.体质'),60);
  assert.equal(node('#collapseEffort').textContent,'日常 · 精力 -10');
});
