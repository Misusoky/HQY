import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(impression){
  const requests=[], notices=[];
  const ctx=vm.createContext({
    navigator:{}, setTimeout(){}, window:{addEventListener(){}}, location:{search:''},
    localStorage:{getItem(){return null}}, document:{addEventListener(){}}, console,
    callModel(_,opts){requests.push(opts);return Promise.resolve(JSON.stringify({impression}))},
    recordNotice(msg){notices.push(msg)}
  });
  const run=code=>vm.runInContext(code,ctx);
  for(const p of ['js/content.js','js/rules.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  run(`state={turn:13,openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'从二品贤妃',rankEpithet:'宁'},npcs:{
    x:{name:'谢澧兰',rank:'正六品 美人',hidden:{note:'旧日尚是低位时相识'},profile:{}}},relationships:{x:2},
    inventory:[{name:'读心笺',count:2}]};
    toast=recordNotice;syncActionState=()=>{};UI.renderSheet=()=>{};addToInventory=items=>{state.inventory[0].count+=items[0].count};`);
  return {run,requests,notices};
}

test('实际读心请求带上当下册封及封号，并拦下截图中的错判、原数退笺',async()=>{
  const {run,requests,notices}=fixture('你与我同为低位，倒不必急着防。');
  run("Game.readMind('x')");
  await new Promise(setImmediate);
  assert.equal(requests.length,1);
  const [sys,user]=requests[0].messages;
  const p=JSON.parse(user.content.slice(user.content.indexOf('{')));
  assert.match(sys.content,/优先于 hidden/);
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
  assert.match(run("UI.mindSection('x')"),/贤妃.*再窥一次/);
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
