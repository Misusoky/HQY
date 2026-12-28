import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(impression){
  const requests=[], notices=[];
  const ctx=vm.createContext({
    navigator:{}, AbortController, setTimeout(){}, window:{addEventListener(){}}, location:{search:''},
    localStorage:{getItem(){return null}}, document:{documentElement:{dataset:{}},addEventListener(){}}, console,
    callModel(_,opts){requests.push(opts);return Promise.resolve(JSON.stringify({impression}))},
    recordNotice(msg){notices.push(msg)}
  });
  const run=code=>vm.runInContext(code,ctx);
  for(const p of ['js/content.js','js/rules.js','js/storage.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  run(`state={turn:13,time:{year:1,month:5,xun:'中旬'},openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'从二品贤妃',rankEpithet:'宁'},npcs:{
    x:{name:'谢澧兰',rank:'正六品 美人',hidden:{note:'旧日尚是低位时相识'},profile:{}}},relationships:{x:2},
    inventory:[{name:'读心笺',count:2}]};
    toast=recordNotice;persistCurrent=()=>true;syncActionState=()=>{};UI.renderSheet=()=>{};addToInventory=items=>{state.inventory[0].count+=items[0].count};`);
  return {run,requests,notices};
}

test('实际读心请求带上当下册封及封号，并拦下截图中的错判、原数退笺',async()=>{
  const {run,requests,notices}=fixture('你与我同为低位，倒不必急着防。');
  run("Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(requests.length,1);
  const [sys,user]=requests[0].messages;
  const p=JSON.parse(user.content.slice(user.content.indexOf('{')));
  assert.match(sys.content,/「我」始终是被窥人物/);
  assert.equal(p.currentCourt.player.rank,'从二品贤妃');
  assert.equal(p.currentCourt.player.epithet,'宁');
  assert.equal(p.currentCourt.player.title,'宁贤妃');
  assert.equal(p.currentCourt.npc.rank,'正六品 美人');
  assert.equal(p.currentCourt.npcToPlayer,'低于主控');
  assert.equal(run('state.inventory[0].count'),2);
  assert.equal(run('impView.x'),null);
  assert.match(notices[0],/读心笺已退回/);
});

test('真实旧事不误判，当前高低不反写；同品级不是不同尊卑',()=>{
  const {run}=fixture('');
  assert.equal(run(`mindReadRankConsistent('当年你我同为低位，如今我只想保住旧情。',mindReadCourt(state,'x'))`),true);
  assert.equal(run(`mindReadRankConsistent('你我位份相当，不必客气。',mindReadCourt(state,'x'))`),false);
  assert.equal(run(`mindReadRankConsistent('你的位份比我低。',mindReadCourt(state,'x'))`),false);
  assert.equal(run(`state.npcs.x.rank='从二品良妃';mindReadCourt(state,'x').npcToPlayer`),'与主控同品级');
  assert.equal(run(`state.npcs.x.rank='正二品贵妃';mindReadCourt(state,'x').npcToPlayer`),'高于主控');
  assert.equal(run(`state.npcs.x.rank='掌事宫女';mindReadCourt(state,'x').npcToPlayer`),'不是可按妃嫔品级比较的双方');
});

test('合理印象仍可正常显示，只扣一次，剩余读心笺可主动再用',async()=>{
  const {run,requests}=fixture('你如今已是贤妃，还记得从前那桩小事，我倒想再信你一回。');
  run("Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(requests.length,1);
  assert.equal(run('state.inventory[0].count'),1);
  assert.match(run("UI.mindSection('x')"),/贤妃[\s\S]*再窥一次/);
});

test('读心笺只把明确归为把柄的隐秘入账，读档来源保留且用过不补发',async()=>{
  const {run}=fixture('她觉得你守约。');
  run(`state.secrets=[{id:'sec1',who:'x',kind:'把柄',text:'她曾冒用别人的花帖。'},
    {id:'sec2',who:'x',kind:'隐私',text:'她怕打雷。'}];state.inventory[0].count=3;
    Game.readMind('x')`);
  await new Promise(setImmediate);
  assert.equal(run("spyLeverageRows()[0].discoverySource"),'读心笺');
  assert.equal(run("spyLeverageRows()[0].spyLeverage.level"),1);
  assert.equal(run('impView.x.discovery'),'leverage');
  assert.match(run("UI.mindSection('x')"),/已收入/);
  run("state=JSON.parse(JSON.stringify(state));migrateSpyLeverages(state);Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(run("spyLeverageRows().length"),1);
  assert.equal(run('state.secrets[1].learned'),true);
  assert.match(run("UI.gongLeveragesHtml()"),/读心笺/);
  assert.equal(run("state.spyLeverages=[];mindLeverage(state,state.secrets[0])"),null);
});
test('御花园每旬只抽一次，普通走过不发，只有可往来的已识妃嫔入选',()=>{
  const {run}=fixture('');
  assert.equal(run("gardenLeverage(state,()=>0.99)"),null);
  assert.equal(run("gardenLeverage(state,()=>0)"),null);
  assert.equal(run("state.turn++;state.npcs.x.known=false;gardenLeverage(state,()=>0)"),null);
  assert.equal(run("state.turn++;state.npcs.x.known=true;gardenLeverage(state,()=>0)?.discoverySource"),'御花园偶得');
  assert.equal(run("gardenLeverage(state,()=>0);spyLeverageRows().length"),1);
  assert.equal(run("state=JSON.parse(JSON.stringify(state));migrateSpyLeverages(state);spyLeverageRows()[0].spyLeverage.level"),1);
});

test('亲查和宫人共用三次证据机会，失败也扣，回报跨存档只结算一次',()=>{
 const {run}=fixture('');
 run(`state.energy=30;state.protagonist.attributes={才华:75};
   state.npcs.云枝={name:'云枝',servant:{role:'maid',wisdom:85,status:'在册'}};
   state.npcs.南枝={name:'南枝',servant:{role:'maid',wisdom:40,status:'在册'}};
   state.servantIds=['云枝','南枝'];
   let item=gardenLeverage(state,()=>0);
   const check=(id,roll)=>collectLeverageEvidence(state,item,id,()=>roll);
 `);
 assert.equal(run("leverageEvidenceRows(item).length"),1);
 assert.ok(run("leverageEvidenceChance(servantWisdomValue(state.npcs.云枝.servant))>leverageEvidenceChance(servantWisdomValue(state.npcs.南枝.servant))"));
 assert.equal(run("check(null,0.99).found"),false);
 assert.equal(run("state.energy"),22);
 assert.equal(run("check('云枝',0).queued"),true);
 assert.equal(run("check(null,0)"),null);
 assert.equal(run("tickLeverageEvidence(state).length"),0);
 assert.equal(run("state=JSON.parse(JSON.stringify(state));migrateSpyLeverages(state); item=spyLeverageRows()[0];state.turn++;tickLeverageEvidence(state).length"),1);
 assert.equal(run("tickLeverageEvidence(state).length"),0);
 assert.equal(run("leverageEvidenceRows(item).length"),2);
 const chance=run("leveragePressureChance(item)");
 assert.equal(run("check(null,0).found"),true);
 assert.ok(run("leveragePressureChance(item)")>chance);
 assert.equal(run("leverageEvidenceAttempts(item)"),3);
 assert.equal(run("leverageEvidenceRows(item).length"),3);
 assert.equal(run("check(null,0)"),null);
});

test('旧眼线的原证词折为已有证据，收集次数不受影响',()=>{
 const {run}=fixture('');
 run(`state.spyLeverages=[{id:'verified-case1',t:'旧案',spyLeverage:{npc:'x',fact:'已有口供',level:1}}];
   state.courtIntel=[{id:'case1',closed:true,awarded:true,steps:[{id:'a',quote:'旧档原话'}],found:['a']}];
   migrateSpyLeverages(state);`);
 assert.equal(run("leverageEvidenceRows(state.spyLeverages[0])[0].text"),'旧档原话');
 assert.equal(run("leverageEvidenceAttempts(state.spyLeverages[0])"),0);
});

test('被窥者和玩家的角色分开，倒置的印象不显示且退笺',async()=>{
  const {run,requests,notices}=fixture('你当她是宫外私接入来的，出身又低。');
  run("Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(run("impView.x"),null);
  assert.equal(run("state.inventory[0].count"),2);
  assert.match(notices.at(-1),/弄反了人物/);
  const opts=requests[0];
  assert.match(opts.review({impression:'你觉得她出身低。'}),/不交换/);
  assert.equal(opts.review({impression:'我不喜你行事太张扬。'}),'');
  const data=JSON.parse(opts.messages[1].content.split('资料如下：\n')[1]);
  assert.equal(data.speaker,'谢澧兰');
  assert.equal(data.listener,'闻人令仪');
});
test('有可用隐秘时优先给把柄；无隐秘时明说只听见心思',async()=>{
  const {run}=fixture('我觉得你倒肯守诺。');
  run(`state.inventory[0].count=4;state.secrets=[
    {id:'sec1',who:'x',kind:'隐私',text:'她怕打雷。'},
    {id:'sec2',who:'x',kind:'把柄',text:'她曾冒名领了东西。',learned:true}];
    Game.readMind('x')`);
  await new Promise(setImmediate);
  assert.equal(run('impView.x.discovery'),'leverage');
  assert.equal(run("state.secrets[0].learned"),undefined);
  run("Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(run('impView.x.discovery'),'private');
  run("Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(run('impView.x.discovery'),'none');
  assert.equal(run("spyLeverageRows().length"),1);
  assert.match(run("UI.mindSection('x')"),/没有发现新的把柄/);
});

test('读心不把她的出身写给来劝慰的主控，错稿不显示、不消耗读心笺',async()=>{
  const wrong='织户出身，却偏要做这副不借门第的清淡模样。我这西配殿的花枝，她怕是还没看明白。';
  const {run,requests,notices}=fixture(wrong);
  run(`state.protagonist.family='官员：父任五品刺史';
    state.npcs.x.profile.biography=[{text:'今岁选秀入宫，出身织户出身'}];
    Game.readMind('x');`);
  await new Promise(setImmediate);
  const req=requests[0],payload=JSON.parse(req.messages[1].content.split('资料如下：\n')[1]);
  assert.deepEqual(payload.origins,{speaker:'织户',player:'官员：父任五品刺史'});
  assert.match(req.review({impression:wrong}),/不交换身世/);
  assert.match(req.review({impression:'你也是织户出身，何必来劝我。'}),/不交换身世/);
  assert.equal(req.review({impression:'我本是织户出身，她肯来宽慰我，倒有几分真心。'}),'');
  assert.equal(req.review({impression:'你劝我不必在意门第，我倒愿听这一回。'}),'');
  assert.ok(req.strictReview);
  assert.equal(run('state.inventory[0].count'),2);
  assert.equal(run('impView.x'),null);
  assert.match(notices.at(-1),/读心笺已退回/);
});

test('已有相同家世时可承接；不同档案不拿共历或转述替换原设定',()=>{
  const {run}=fixture('');
  run(`state.npcs.x.profile.biography=[{text:'出身医家出身，略通药理'}];
    state.protagonist.familyBackstory='我自幼长在医家，入宫时方与她相识。';`);
  assert.equal(run(`mindReadOriginConsistent('你我同是医家出身。',mindReadOrigins(state,'x'),mindReadCourt(state,'x'))`),true);
  assert.equal(run(`delete state.protagonist.familyBackstory;
    mindReadOriginConsistent('你我同是医家出身。',mindReadOrigins(state,'x'),mindReadCourt(state,'x'))`),false);
  assert.equal(run(`mindReadOriginConsistent('你说「我虽是医家出身也无妨」，我记下了。',mindReadOrigins(state,'x'),mindReadCourt(state,'x'))`),true);
});
