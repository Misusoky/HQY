import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function room(){
  const f=fixture();
  f.run(`cleanStart();state.energy=100;state.inventory=[];state.walkCount=0;
    const next=[],shown=[],requests=[],results=[],errors=[];
    const ask='你到后院走了一圈。';
    const hp='protagonist.attributes.体质',root='protagonist.constitutionBase';
    const attrs=()=>state.protagonist.attributes;
    const read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const status=()=>[attrs().体质,state.protagonist.constitutionBase,attrs().孕率,state.energy];
    const proof=(kind,quote=ask)=>({kind,done:true,quote});
    const spend=(activity=null,patch={},extra={},options={})=>{
      phase='FOCUS_SELECT';
      next.push({hasEvent:false,narrative:ask,actionGrowth:activity,statePatch:patch,
        focusWork:{kind:'日常',quote:'去看看'},...extra});
      return Game.round1('离线普通工作','行事',20,{freeAction:true,mode:{kind:'act',text:'去看看'},allowScene:true,...options});
    };
    const walk=()=>{phase='FOCUS_SELECT';next.push({narrative:ask,hasEvent:false,statePatch:{[hp]:82,[root]:92},actionGrowth:proof('强身')});
      return Game.round1('离线散步','散步',10,{gardenWalk:true,mode:{kind:'act',text:'散步'}})};
    const medicine=()=>{phase='FOCUS_SELECT';state.inventory=[itemFlags({name:'壮骨膏',count:1,src:'商城购入'})];
      next.push({hasEvent:false,narrative:'你揭开药纸，把膏药敷妥。',statePatch:{[root]:999,[hp]:999}});
      return Game.useItem(0)};
    Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},updateStatusbar(){},flashDeltas(){},markHtml:t=>t,
      renderTurnCard(p){shown.push(p)},actResult(t,n,changes){results.push(changes)}});
    Game.handleCallErr=e=>errors.push(e);Game.escapeStuck=()=>{throw Error('结算不应中断')};
    Game.applySceneBg=Game.backHome=schedulePalaceNotices=toast=()=>{};
    callModel=async q=>{requests.push(q);return JSON.stringify(next.shift())};`);
  async function perform(command){
    const n=f.run('shown.length');
    await f.run(command);
    if(f.run('errors.length'))throw f.run('errors[0]');
    assert.equal(f.run('shown.length'),n+1,command);
  }
  return {...f,perform};
}

test('静养与首趟散步共享当旬恢复，先后互换、月中改设置、读档重入不叠加；厨房和医馆不占该次',async()=>{
  for(const fast of [false,true])for(const first of ['walk()', 'spend(proof("静养"))']){
    const {run,json,perform}=room();
    run(`state.time.fastMonth=${fast};state.fastPace=${!fast};attrs().体质=50;syncPregRate(attrs())`);
    const after=fast?52:51;
    await perform(first);
    assert.equal(run('attrs().体质'),after);
    run('read()');
    await perform(first==='walk()'?'spend(proof("静养"))':'walk()');
    assert.deepEqual(json('status()'),[after,65,26,80]);
    await perform('spend(proof("静养"))');
    assert.equal(run('attrs().体质'),after);
    run('state.turn++;state.walkCount=0;state.time.fastMonth=state.fastPace;resetXunBook()');
    await perform('spend(proof("静养"))');
    assert.deepEqual(json('status()'),[53,65,27,60]);
    assert.equal(run('requests.length'),4);
  }
});

test('满额不占恢复，耗损或根基变更必须核对当轮事实；叙述半句、不同结果和未执行不能暗扣暗补',async()=>{
  const {run,json,perform}=room();
  await perform('spend(proof("静养"),{[hp]:98,[root]:120})');
  assert.equal(run('dailyRecovery(state)'),0);
  run('attrs().体质=50');
  assert.equal(run('dailyRecovery(state)'),1);
  run(`const unused={protagonist:{constitutionBase:1000,attributes:{体质:99,外貌:100,忌惮:82},skills:{琴:900}},
    'protagonist.attributes':{体质:90},[hp]:71};
    state.protagonist.skills={琴:20};const fearBefore=attrs().忌惮;`);
  for(const evidence of ['null','proof("强身","你到后院")','{...proof("静养"),done:false}','proof("强身","你挥拳一百次。")']){
    await perform('spend('+evidence+',unused)');
    assert.deepEqual(json('status().slice(0,3)'),[50,65,25]);
    assert.equal(run('attrs().忌惮'),run('fearBefore'));
    assert.equal(run('attrs().外貌'),65);
    assert.equal(run('state.protagonist.skills.琴'),20);
  }
  await perform('spend(proof("受伤"),{[hp]:47,protagonist:{attributes:{体质:10}}})');
  assert.equal(run('attrs().体质'),47);
  await perform('spend(proof("受伤"),{[hp]:0})');
  assert.equal(run('attrs().体质'),47);
});

test('一次强身只按一份基础收益和当月倍率入账，气血封顶但根基能继续升高',async()=>{
  for(const fast of [false,true]){
    const {run,json,perform}=room();
    run(`state.time.fastMonth=${fast};state.fastPace=${!fast};attrs().体质=99;state.protagonist.constitutionBase=100`);
    await perform('spend(proof("强身"),{[root]:150,[hp]:100})');
    assert.deepEqual(json('status()'),[100,fast?102:101,50,90]);
    await perform('medicine()');
    assert.deepEqual(json('status()'),[100,fast?104:102,50,85]);
    assert.equal(run('state.inventory.length'),0);
    assert.ok(json('results[1]').includes('气血根基 +'+(fast?2:1)));
  }
});

test('日常只增核实的一门已习之艺，不能学新艺、代结骑射烹饪、孕中习舞或满百跳涨',async()=>{
  const {run,json,perform}=room();
  run(`const play=(skill,n)=>spend({...proof('习艺'),skill},{protagonist:{skills:{琴:22,骑射:32,烹饪:28,香道:76,舞:15,棋:20}},['protagonist.skills.'+skill]:n},
    {focusWork:{kind:'才艺',quote:'去看看'}});
    state.protagonist.skills={琴:20,骑射:26,烹饪:19,舞:12,香道:101};`);
  await perform("play('琴',23)");
  for(const [skill,n] of [['琴',200],['骑射',27],['烹饪',20],['棋',2],['香道',103],['舞',13]]){
    if(skill==='舞')run("state.pregnancy={diagnosed:true}");
    await perform('play('+JSON.stringify(skill)+','+n+')');
  }
  assert.deepEqual(json("state.protagonist.skills"),{琴:23,骑射:26,烹饪:19,舞:12,香道:101});
  run('state.energy=25');
  await perform("play('香道',102)");
  assert.equal(run('state.protagonist.skills.香道'),102);
});

test('当面开场尚未实际练成，不把回包中的愿望写成数值或强身；展示与献艺不动根基',async()=>{
  const {run,json,perform}=room();
  run(`state.npcs.常宁={known:true,name:'常宁',rank:'宫女'};state.protagonist.skills={琴:22};
    const start={hasEvent:true,scene:{state:'ongoing',who:'常宁',line:'请坐。'},focusWork:{kind:'才艺',quote:'去看看'}};`);
  await perform('spend(proof("强身"),{[hp]:75,[root]:90,"protagonist.skills.琴":99},start)');
  assert.deepEqual(json('status()'),[65,65,33,85]);
  assert.equal(run('state.protagonist.skills.琴'),22);
  assert.deepEqual(json('stripStandaloneGrowth({statePatch:{[root]:90,protagonist:{constitutionBase:99}}}).statePatch'),{protagonist:{}});
});

test('日常静养、厨房成品及诊后领药分别按原入口结账，均不接受主回包追加的恢复',async()=>{
  const {run,json,perform}=room();
  run(`state.protagonist.attributes.体质=46;
    state.npcs.医官甲={name:'杜行简',rank:'院判',known:true};state.hospital={};state.pregnancy=null;
    UI.goSheet=UI.renderSheet=()=>{};const visit=()=>{phase='FOCUS_SELECT';Game.hospitalAction('examine');Game.hospitalAction('treat')};
    const eat=()=>{
      phase='FOCUS_SELECT';state.inventory=[{name:'蒸糕',count:1,cook:true,usable:true,cookQi:true}];
      if(state.energy<ENERGY_MAX)next.push({hasEvent:false,narrative:ask,statePatch:{[root]:90,[hp]:81},actionGrowth:proof('静养')});
      return Game.useItem(0);
    };`);
  run('eat()');
  assert.deepEqual(json('[state.energy,state.inventory[0].count,requests.length]'),[100,1,0]);
  run('state.energy=55');
  await perform('eat()');
  assert.equal(run("attrs().体质"),47);
  run('visit()');
  assert.equal(run("attrs().体质"),53);
  await perform('spend(proof("静养"))');
  run('read();visit()');
  await perform('walk()');
  assert.deepEqual(json("[attrs().体质,state.protagonist.constitutionBase,state.protagonist.silver]"),[54,65,26]);
});

test('数值回执须有有效原文、完成态和本次种类。错误字段、旧总值和任务选择不会被低优先级副本救活',async()=>{
  const {run,perform}=room();
  run(`attrs().忌惮=30;const evidence={protagonist:{attributes:{忌惮:38,外貌:68}}}`);
  await perform('spend(proof("大事"),evidence,{focusWork:{kind:"日常",quote:"找不到"}})');
  assert.equal(run('attrs().忌惮'),30);
  await perform('spend(proof("大事"),{...evidence,"protagonist.attributes.忌惮":95})');
  assert.equal(run('attrs().忌惮'),30);
  await perform('spend(proof("养颜"),evidence)');
  assert.equal(run('attrs().外貌'),68);
  assert.equal(run('attrs().忌惮'),30);
  await perform('spend(proof("大事"),evidence)');
  assert.equal(run('attrs().忌惮'),38);
  await perform('spend(proof("大事"),{protagonist:{attributes:{忌惮:40}},"protagonist.attributes":false})');
  assert.equal(run('attrs().忌惮'),38);
});
