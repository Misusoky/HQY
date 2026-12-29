import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function accounts(){
  const f=fixture();
  f.run(`cleanStart();state.energy=100;state.inventory=[];state.protagonist.silver=30;
    state.plots=[];state.pending=[];state.secrets=[];
    const calls=[],shown=[],failures=[],receipts=[];
    const store=(name='绒线',count=2,src='宫市',note='领用')=>itemFlags({name,count,src,note});
    const actor=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id]));
    const take='把先前领的绒线用去一份，再去领两份素绢和一份红豆。';
    const first='你用去一份绒线。',second='你领回两份素绢。',third='你也带回一份红豆。';
    const order=(name,count,evidence,action=count>0?'supply':'consume',request=take)=>({name,count,action,request,evidence,stage:'done'});
    const one=order('绒线',-1,first),two=order('素绢',2,second),three=order('红豆',1,third);
    const held=()=>[state.protagonist.silver,...state.inventory.map(it=>it.name+' '+it.count)];
    const read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    let result,release;
    callModel=async q=>{calls.push(q);return await new Promise(r=>{release=()=>r(JSON.stringify(result))})};
    Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},updateStatusbar(){},flashDeltas(){},markHtml:t=>t,
      renderTurnCard(p){shown.push(p)},actResult(t,n,changes){receipts.push(changes)}});
    Game.handleCallErr=e=>failures.push(e);
    Game.applySceneBg=Game.backHome=schedulePalaceNotices=toast=()=>{};
    const post=(stock,patch={},ext={},request=take)=>{
      phase='FOCUS_SELECT';
      result={hasEvent:false,narrative:first+second+third,focusWork:{kind:'宫务',quote:request},
        changes:['银两 +90','行囊 · 金钗 +45'],statePatch:{'inventory.add':stock,...patch},...ext};
      document.getElementById('focusText').value=request; Game.customFocus();Game.customFocus();
    };`);
  async function settle(code){
    const n=f.run('calls.length');
    f.run(code);
    assert.equal(f.run('calls.length'),n+1);
    f.run('release()');
    await new Promise(resolve=>setImmediate(resolve));
    if(f.run('failures.length'))throw f.run('failures[0]');
    assert.equal(f.run('calls.length'),n+1);
  }
  return {...f,settle};
}

test('询价、不买、回忆旧赏和假设拒付均不能用余额、旧分类、库存、日志或变化条自签',async()=>{
  for(const request of ['只是想问这东西多少钱。不买。','她说从前赏的绒线还在。','若要银子，暂别领那素绢。']){
    const {run,json,settle}=accounts();
    run('state.inventory.push(store())');
    await settle(`post([{name:'金钗',count:45},{name:'绒线',count:-2},two],
      {protagonist:{silver:120},'protagonist.silver':0,'items.systemItems':['金钗'],log:'领赏钱。'},
      {narrative:'你把册子合上，银两和东西都留在原处。'},${JSON.stringify(request)})`);
    assert.deepEqual(json('held()'),[30,'绒线 2']);
    assert.doesNotMatch(run('receipts[0].join()'),/金钗|银两 [+-]/);
    assert.match(run('receipts[0].join()'),/未记账/);
    assert.equal(run('state.energy'),80);
    assert.equal(run('shown[0].statePatch.log'),undefined);
  }
});

test('本轮按每物完整收执独立记，分项乱序、同一结果重报、点击连发和再读档只办一次',async()=>{
  const {run,json,settle}=accounts();
  run('state.inventory.push(store())');
  await settle(`post([two,one,one,three,two],
    {'items.misc':['金钗'],'pending.add':[{actor:'player',title:'领回素绢',request:take,status:'accepted',next:'领料',evidence:second}]})`);
  assert.deepEqual(json('held()'),[30,'绒线 1','素绢 2','红豆 1']);
  assert.equal(run('state.pending.length'),0);
  assert.deepEqual(json('state.inventory.slice(1).map(x=>[x.matKind,x.usable,x.src])'),[['绣',false,'领料'],['食',false,'领料']]);
  assert.deepEqual(json('receipts[0].filter(x=>x.startsWith("行囊")).sort()'),['行囊 · 绒线 −1','行囊 · 素绢 +2','行囊 · 红豆 +1'].sort());
  run('read();state.turn++');
  await settle(`post([two,one,three],{},{},"我来清点上次领用的物件。")`);
  assert.deepEqual(json('held()'),[30,'绒线 1','素绢 2','红豆 1']);
});

test('只核对本轮完整原文、当前结果和一致的数量，拒绝、改口、矛盾、拼引和其他物件相互独立',async()=>{
  const {run,json,settle}=accounts();
  await settle(`post([two,{...two,stage:'withdrawn'},three,one])`);
  assert.deepEqual(json('held()'),[30,'红豆 1']);
  await settle(`post([{...two,stage:'offered'},{...three,stage:'refused'}])`);
  await settle(`post([{...two,quantity:1},{...three,request:take.slice(1)}])`);
  await settle(`post([{...two,evidence:second.slice(1)},{...three,rumor:true}])`);
  await settle(`post([{...two,count:20},{...three,count:'1'}])`);
  assert.deepEqual(json('held()'),[30,'红豆 1']);
});

test('消耗只动原堆，具体来源可区别同名，回包前换成同样原料、收起、数量不足或外形更换均无权代扣',async()=>{
  for(const mutate of ['','state.inventory[0]={...a}','a.count=1','a.note="已转交"','a.displayed=true','a.count=3','a.crafted=true']){
    const {run,json,settle}=accounts();
    run(`const a=store('绒线',2,'宫市'),b=store('绒线',4,'内务府');state.inventory.push(a,b)`);
    await settle('post([one])');
    assert.deepEqual(json('held()'),[30,'绒线 2','绒线 4']);
    await settle(`post([{...one,src:'宫市',note:'领用'},two]);${mutate}`);
    assert.deepEqual(json('held()'),[30,'绒线 '+(!mutate||mutate==='a.count=1'?1:mutate==='a.count=3'?3:2),'绒线 4','素绢 2']);
  }
});

test('点名不等于可领取，不能从自拟行事自制作品、点数道具、工资、腰牌或伪造御赐',async()=>{
  const {run,json,settle}=accounts();
  run(`const bad=['出宫腰牌','玉璧','易容膏','安神香','壮骨膏','纸伞','__proto__','constructor',HEQIN_SECRET_ITEM],
    input='去领'+bad.join('、')+'和素绢。',story='你拿到'+bad.join('、')+'和两份素绢。'`);
  await settle(`post([...bad.map(name=>order(name,1,story,'supply',input)),{...order('素绢',2,story,'supply',input),
      src:'御赐',effect:'获宠',pawnable:false,matKind:'香'}],{'protagonist.silver':120},{narrative:story},input)`);
  assert.deepEqual(json('held()'),[30,'素绢 2']);
  assert.deepEqual(json('state.inventory.map(x=>[x.src,x.matKind,x.effect])'),[['领料','绣',null]]);
});

test('任务实物必须属于本场在办原单，凭展示过的完整动作或旁白，回忆、开场、台词、转述和另案均不能入囊',()=>{
  const {run,json}=accounts();
  run(`const plotA={id:'A',title:'寻回墨印',next:'带回墨印',stage:'进行中'},plotB={...plotA,id:'B'};
    state.plots=[plotA,plotB];
    const q='她把墨印放进你的手里。';
    const stock={action:'plot',stage:'done',plotId:'A',count:1,name:'墨印',evidence:q};
    const tryPlot=(change={},row={who:'narr',text:q},plotId='A',ctx={who:actor,plotId,lines:[row]})=>{
      const p={narrative:q,statePatch:{'inventory.add':[{...stock,...change},{...stock,...change}]}};
      guardDialoguePatch(p,ctx);guardDialoguePatch(p,ctx);
      applyPatch(p.statePatch);
    };
    tryPlot({},undefined,'A',null);
    tryPlot({},undefined,'B');
    tryPlot({}, {who:'narr',text:q,rumor:true});
    tryPlot({}, {who:'npc',name:actor,text:q});
    tryPlot({stage:'offered'});tryPlot({rumor:true});tryPlot({count:-1});
    tryPlot({evidence:q.slice(1)});tryPlot({plotId:'B'});
    tryPlot({}, {who:'narr',text:'你在门外等候。'});`);
  assert.deepEqual(json('held()'),[30]);
  run('tryPlot();tryPlot();read();tryPlot()');
  assert.deepEqual(json('held()'),[30,'墨印 1']);
  assert.deepEqual(json('state.inventory.map(x=>[x.plotId,x.pawnable,x.usable,x.bag])'),[['A',false,false,'story']]);
});

test('厨房料的品级和标签来自目录。同句还承诺另一件事只开另一单，不接受数量冲突的原料',async()=>{
  const {run,json,settle}=accounts();
  run(`state.inventory.push(store());
    const q='你取了乳鸽，还答应替阿娘缝补一件外衣。',request='领乳鸽，替阿娘补外衣，耗一份绒线。';
    const add={actor:'player',title:'补外衣',request:'替阿娘补外衣',status:'accepted',next:'裁剪',evidence:q}`);
  await settle(`post([order('乳鸽',1,q,'supply',request),{...one,request},{...one,count:-2,src:'宫市',request}],
    {'pending.add':[add]},{narrative:q+first},request)`);
  assert.deepEqual(json('held()'),[30,'绒线 2','乳鸽 1']);
  assert.deepEqual(json('state.inventory.at(-1).matTags'),['食','荤','滋补']);
  assert.equal(run('state.inventory.at(-1).matTier'),3);
  assert.equal(run('kitchenMaterialsInBag().find(x=>x.name==="乳鸽").tier'),3);
  assert.deepEqual(json('state.pending.map(pendText)'),['补外衣']);
});

test('城外原单实物和普通行事共用亲收凭据，不能空口消费物品、扣银或与已办原单再发一次',()=>{
  const {run,json}=accounts();
  run(`const a={id:'a',title:'取回朱砂铜牌',stage:'进行中',next:'持朱砂铜牌复命'};
    state.plots=[a];const text='你接过朱砂铜牌。';
    const stock={action:'plot',stage:'done',name:'朱砂铜牌',count:1,plotId:'a',evidence:text};
    const apply=(opts={cityOuting:{kind:'temple'}},v={})=>{
      const p={narrative:text,statePatch:{'inventory.add':[{...stock,...v}],'protagonist.silver':0}},plan={refs:[a]};
      guardActionCosts(p,opts,plan);guardActionStock(p,opts,plan);
      applyPatch(p.statePatch);
    };
    apply({cityOuting:{kind:'eastMarket'}});apply({}, {stage:'asked'});apply({}, {count:-1});`);
  assert.deepEqual(json('held()'),[30]);
  run('apply();apply();apply({})');
  assert.deepEqual(json('held()'),[30,'朱砂铜牌 1']);
  run("a.stage='已兑现';removeCompletedPlotItems(state);apply();apply({})");
  assert.deepEqual(json('held()'),[30]);
});

test('自拟行事和市集沿用材料原有标记，点名也不能自领御赐、禁物或毒物，其他获准原料仍入囊',async()=>{
  const {run,json,settle}=accounts();
  run(`const materials=['云锦','附子','乌头','牵机药','忍冬','青竹香末'];
    const names=materials.join('、'),input='去领一份'+names+'。',story='你取到了'+names+'各一份。'`);
  await settle(`post(materials.map(name=>({...order(name,1,story,'supply',input),matTags:['普通'],src:'领料'})),
    {},{narrative:story},input)`);
  assert.deepEqual(json('held()'),[30,'忍冬 1','青竹香末 1']);
  assert.match(run("receipts[0].join()"),/未记账/);
  assert.equal(run("state.inventory.every(x=>x.src==='领料'&&giftAllowed(x)&&craftIsMaterialItem(x))"),true);
  assert.equal(run("Array.from({length:12},(_,i)=>marketMaterials('2-'+(i+1))).flat().every(x=>!materials.slice(0,4).includes(x.name))"),true);
});
