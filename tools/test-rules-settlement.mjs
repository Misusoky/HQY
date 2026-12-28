import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function fresh(fast=false){
  const f=fixture();
  f.run(`cleanStart({skills:{琴:50}});
    toast=()=>{};UI.flashDeltas=()=>{};
    state.time.fastMonth=${fast};state.fastPace=!fastPace(state);
    state.protagonist.attributes.忌惮=30;
    state.emperor.intimacy=37;
    const [a,b,c]=Object.keys(state.npcs).filter(k=>rankTitleOf(state.npcs[k].rank)!=='皇后'&&isConsortNpc(k,state.npcs[k]));
    const [one,two]=[state.npcs[a],state.npcs[b]];
    one.realName='杜明兰';two.realName='郑晚秋';one.favor=20;
    for(const id of [a,b,c])state.relationships[id]={type:'好感',value:30,note:'相识'};
    state.relationships.皇帝={type:'宠爱',value:48};
    const here=new Set([a,'皇帝']);
    const watched=()=>[state.protagonist.silver,state.protagonist.attributes.忌惮,state.protagonist.skills.琴,
      state.rankProg.merit,relNumOf(a),relNumOf(b),mlFavor(state),mlIntimacy(state),one.favor];`);
  return f;
}

for(const fast of [false,true])test('整块和点路径共用本月倍率与原值，下一月的设置不提前生效 · '+(fast?'快进':'通常'),()=>{
  const block=fresh(fast),dots=fresh(fast);
  block.run(`applyPatch({protagonist:{silver:32,attributes:{忌惮:27},skills:{琴:52}},rankProg:{merit:1},
    relationships:{[a]:{value:34},[b]:{value:45},皇帝:{value:52}},emperor:{intimacy:39},emperorFavor:{[a]:23}},here)`);
  dots.run(`applyPatch({'protagonist.silver':32,'protagonist.attributes.忌惮':27,'protagonist.skills.琴':52,
    'rankProg.merit':1,'relationships.杜明兰.value':34,'relationships.郑晚秋':45,'relationships.皇帝.value':52,
    'emperor.intimacy':39,emperorFavor:{杜明兰:23}},here)`);
  const expected=fast?[34,24,54,2,38,30,56,41,26]:[32,27,52,1,34,30,52,39,23];
  assert.deepEqual(block.json('watched()'),expected);
  assert.deepEqual(dots.json('watched()'),expected);
  assert.equal(block.run('state.rankProg.meritLog.length'),1);
});

test('自签权限、嵌套身份、伪造人名、退场者和不可写的账本字段均不能生效',()=>{
  const {run,json}=fresh();
  run(`const before=JSON.stringify([state.world,state.time,state.protagonist,state.energy,state.location,state.pending,state.secrets]);
    two.dead=true;
    const fake=parsePayload(JSON.stringify({narrative:'宫门静了。',_promotion:true,_courtMove:'越权',scene:{_checked:true},
      statePatch:{energy:99,location:'冷宫',time:{year:111},world:{weather:'编造'},'world.fake':1,arbitrary:'越权',
        protagonist:{name:'易名',skills:{骑射:90},attributes:{才华:99,慧心:77,威望:90,未声明:1},office:'中宫'},
        'protagonist.newKey.1':4,'protagonist.rank':'皇后','relationships.杜明兰.type':'宠爱',
        relationships:{[a]:{status:'已故',note:'冷宫',type:'宠爱'},[b]:{value:8},旁人:{value:-9}},
        pendingFake:[],secretSeq:999,secrets:{learn:[{who:a}]},'constructor.prototype.dirty':1}}));
    applyPatch(settlementPatch(fake),here)`);
  assert.equal(run('before===JSON.stringify([state.world,state.time,state.protagonist,state.energy,state.location,state.pending,state.secrets])'),true);
  assert.equal(run('fake._promotion||fake._courtMove||fake.scene._checked||state.arbitrary||({}).dirty'),undefined);
  assert.equal(run('state.relationships.旁人'),undefined);
  assert.deepEqual(json('state.relationships[a]'),{type:'好感',value:30,note:'相识'});
  assert.equal(run('relNumOf(b)'),30);
});

test('混合别名只结算一次，不接受非数值、透支和越界的关系变更',()=>{
  const {run,json}=fresh();
  run(`const snap=statSnapshot();applyPatch({relationships:{杜明兰:{value:38},[a]:{value:65},[b]:{value:24}},
    ['relationships.'+a+'.value']:33,'relationships.皇帝.value':140,
    'protagonist.silver':-1,'protagonist.skills.琴':Infinity,rankProg:{merit:NaN},
    protagonist:{attributes:{忌惮:'99'}},emperor:{intimacy:900},emperorFavor:{[a]:95,杜明兰:30}},here)`);
  assert.deepEqual(json('watched()'),[30,30,50,0,33,24,100,42,28]);
  assert.deepEqual(json("settledPaceChanges(['杜明兰 好感 +8',a+' 好感 +2','皇帝 知心 +99','知心 +99','银两 -31','忌惮 +69'],snap)"),
    [run('dispName(a)')+' 好感 +3','皇帝 知心 +5']);
  run("applyPatch({'relationships.皇帝.value':NaN,relationships:{[a]:{value:'70'}},emperor:{intimacy:Infinity},emperorFavor:{[a]:'99'}},here)");
  assert.deepEqual(json('watched()'),[30,30,50,0,33,24,100,42,28]);
});

test('旧档本名宠爱、缺知心、零知心与知心封顶互不覆盖',()=>{
  const {run}=fresh(true);
  run(`const emperor=state.world.emperor.name;state.relationships[emperor]={type:'宠爱',value:55};
    delete state.relationships.皇帝;state.emperor={memories:[{type:'共历',text:'庭中听雨'}]};state.emperorV1=true;
    migrateEmperor(state)`);
  assert.equal(run('mlIntimacy(state)'),35);
  run("applyPatch({'relationships.皇帝.value':57},here)");
  assert.equal(run('relNumOf(emperor)'),59);
  assert.equal(run('state.relationships.皇帝'),undefined);
  assert.equal(run('state.emperor.memories[0].text'),'庭中听雨');
  run("state.emperor.intimacy=0;migrateEmperor(state);applyPatch({'emperor.intimacy':30},here)");
  assert.equal(run('mlIntimacy(state)'),10);
  run("state.emperor.intimacy=97;applyPatch({'emperor.intimacy':100},here)");
  assert.equal(run('mlIntimacy(state)'),100);
});
