import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),env);
  const run=source=>vm.runInContext(source,env);
  run(`
    const newCourt=()=>buildOpeningWorld({name:'秦云',age:19,rank:'正九品采女',family:'官宦之家',origin:'京师',attributes:{体质:60,忌惮:12},skills:{},silver:60}).state;
    for(let i=0;i<40;i++){state=newCourt();if(Object.values(state.npcs).some(n=>n.rank==='太后'))break}
    const eid=Object.keys(state.npcs).find(id=>state.npcs[id].rank==='皇帝'||id==='皇帝');
    const did=Object.keys(state.npcs).find(id=>state.npcs[id].rank==='太后');
  `);
  return run;
}
test('皇帝和太后初始忌惮均为100，人物详情显示一致；妃嫔与主控按品级起算，旧档原值不变',()=>{
  const run=fixture();
  assert.ok(run('eid&&did'));
  assert.equal(run('npcFearOf(state.npcs[eid],eid)'),100);
  assert.equal(run('npcFearOf(state.npcs[did],did)'),100);
  assert.equal(run("npcFearOf({rank:'嫔'})"),52);
  run('state=normalizeState(state)');
  const detail=/<span class="rk">忌惮<\/span><span class="rv num">100<\/span>/;
  assert.match(run('UI.sheetNpcDetail(eid)'),detail);
  assert.match(run('UI.sheetNpcDetail(did)'),detail);
  assert.equal(run("state.protagonist.attributes['忌惮']"),8);
  run('state.protagonist.attributes.忌惮=12;state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run("state.protagonist.attributes['忌惮']"),12);
});
test('旧默认值补正一次；已变动的忌惮（含零）和再次读档不会被重置',()=>{
  const run=fixture();
  run('state.npcs[eid].fear=legacyNpcFearDefault(state.npcs[eid],eid); state.npcs[did].fear=0; state=normalizeState(state)');
  assert.equal(run('state.npcs[eid].fear'),100);
  assert.equal(run('state.npcs[did].fear'),0);
  run('state.npcs[eid].fear=10;state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('state.npcs[eid].fear'),10);
  assert.equal(run('state.npcs[did].fear'),0);
});
