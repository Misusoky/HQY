import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function game(){
  const f=fixture();
  f.run(`cleanStart();
    const [a,b]=palaceConsortIds(state);
    for(const id of [a,b])unlockNpc(id);
    state.secrets=[];state.secretSeq=0;state.schemes=[];state.energy=100;state.layoutResults=[];
    const make=(props={})=>Object.assign(secretAdd(a,'月前私自改动花名册','把柄'),props);
    const earn=sec=>mindLeverage(state,secretLearn(sec.id,{record:false}));
    const use=item=>resolveLeverageLayout(state,item,{id:'fear'});
    const restore=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const secretView=()=>[spyLeverageRows().length,state.secrets.map(x=>!!x.used),!!secretsBrief(a)];
    const calls=[],notes=[];
    callModel=()=>new Promise(resolve=>calls.push(()=>resolve(JSON.stringify({impression:'我觉得你心细。'}))));
    toast=t=>notes.push(t);UI.renderSheet=UI.updateStatusbar=schedulePalaceNotices=()=>{};
    const card={name:'读心笺',count:2};state.inventory=[card];`);
  return f;
}
test('传闻、存疑、他人持有或重号的凭据不进读心、对白和布局，旧见闻只能作回忆',()=>{
  const {run,json}=game();
  run(`const rows=[make({holder:b}),make({source:{kind:'传闻'}}),make({doubt:true}),make({verified:false}),
    make({source:{verified:false}}),make({rumor:true}),make({id:'dup'}),make({id:'dup'})];
    const learns=rows.map(sec=>secretLearn(sec.id));
    for(const sec of rows)sec.learned=true;
    state.secrets.push({who:a,learned:true,text:'从前说过的旧事'});`);
  assert.deepEqual(json('[learns.every(x=>!x),mindSecretFor(state,a),rows.some(s=>mindLeverage(state,s)),secretsBrief(a),secretsKnownOf(a).map(x=>x.text)]'),
    [true,null,false,'',['从前说过的旧事']]);
  assert.equal(run('rows.forEach(x=>secretUse(x.id));rows.some(x=>x.used)'),false);
});
test('同一把柄先用于布局，重载后不能再经对白或读心结算，其他人物不受牵连',()=>{
  const {run,json}=game();
  run(`const sec=make(),other=make({who:b,learned:true}),item=earn(sec);
    const receipt=use(item);secretUse(sec.id);`);
  assert.deepEqual(json('[receipt.discoveryKey,sec.layoutReceipt,other.used,!!use(item),layoutResultRows(state).length]'),
    ['mind:sec1','布局-discovered-1',false,false,1]);
  assert.deepEqual(json('secretView()'),[0,[true,false],false]);
  run('restore();restore()');
  assert.deepEqual(json('[...secretView(),!!mindSecretFor(state,a),!!mindSecretFor(state,b)]'),[0,[true,false],false,false,true]);
});
test('先经对白用去原证，已经打开的查证和布局不能再花精力、等侍女或生成结案',()=>{
  const {run,json}=game();
  run(`const sec=make(),item=earn(sec),key=pendingKey(item);
    secretUse(sec.id,{record:false});const res=collectLeverageEvidence(state,item);`);
  assert.deepEqual(json('[sec.used,!!spyLeverageByKey(key),res,state.energy,!!use(item),state.layoutResults.length]'),[true,false,null,100,false,0]);
  run('restore()');
  assert.deepEqual(json('[!!spyLeverageByKey(key),!!mindSecretFor(state,a)]'),[false,false]);
});
test('读心发出后转手、改文、标记存疑、换对象、原证被用或重号，迟到的结果不显示和扣笺',async()=>{
  for(const bad of ['sec.holder=b','sec.text="另一桩事"','sec.doubt=true','sec.who=b','sec.used=true','make({id:sec.id})']){
    const {run,json}=game();
    const pending=run('const sec=make();Game.readMind(a)');
    run(bad+';calls[0]()');
    await pending;
    assert.deepEqual(json('[card.count,!!impView[a],sec.learned,spyLeverageRows().length,!!Game._mindRequest]'),[2,false,false,0,false],bad);
  }
});
test('旧档缺少卡片关联号时按既有领取记录唯一复原。重号或借用他人原证不补发、不泄漏',()=>{
  for(const [edit,count] of [['',1],['sec.holder=b',0],['sec.rumor=true',0],['make({id:sec.id})',0],['sec.used=true',0]]){
    const {run,json}=game();
    run(`const sec=make(),item=earn(sec);delete item.discoveryKey;
      state.spyLeverages.push({...item,id:'另一份'});${edit};restore();restore()`);
    assert.equal(run('spyLeverageRows().length'),count,edit);
    if(count)assert.deepEqual(json('spyLeverageRows().map(x=>x.discoveryKey)'),['mind:sec1']);
  }
});
test('结案回执与旧卡、旧副本一起读入也以结案为准。原记录遗失时不改写无关隐私',()=>{
  const {run,json}=game();
  run(`const sec=make(),item=earn(sec),receipt=use(item);sec.used=false;delete sec.layoutReceipt;
    state.spyLeverages=[item];state.pending=[item];state.leverageDiscoveries=[];
    const spare=make({learned:true,text:'另一件事'});restore();restore()`);
  assert.deepEqual(json('[spyLeverageRows().length,state.pending.some(x=>x.id===item.id),state.secrets.map(x=>!!x.used),state.leverageDiscoveries]'),
    [0,false,[true,false],['mind:sec1']]);
});
test('发现编号不重用已留结案的旧编号。查证和布局也拒绝同号不同物',()=>{
  const {run,json}=game();
  run(`const old=make(),one=earn(old);use(one);
    state.leverageDiscoveries=[];const two=earn(make({text:'查明了另一件事'}));
    state.spyLeverages.push({...two});`);
  assert.deepEqual(json('[one.id,two.id,!!spyLeverageByKey(pendingKey(two)),!!collectLeverageEvidence(state,two),!!use(two),state.energy]'),
    ['discovered-1','discovered-2',false,false,false,100]);
});
test('反向布局只认对方当下实持的真凭据，目标不对、已转手或伪造引用不开案和扣证',()=>{
  const {run,json}=game();
  run(`const hostile=make({holder:a,who:'player'}),sc={id:'d',who:a,stage:'布子',method:'frame'};
    const source=responseSource(state,a);sc.method=source.kind;state.schemes.push(sc);
    hostile.holder=b;openResponse(sc,{source});`);
  assert.deepEqual(json('[source.type,!!sc.response,hostile.used]'),['把柄',false,false]);
  run('hostile.holder=a;hostile.source={kind:"传闻"};openResponse(sc,{source})');
  assert.deepEqual(json('[!!sc.response,hostile.used]'),[false,false]);
  run('delete hostile.source;openResponse(sc,{source})');
  assert.deepEqual(json('[!!sc.response,hostile.used,sc.response?.source.id]'),[true,true,'sec1']);
});

test('帝名下只有可辨认的妃嫔池错发项会换发。亲历资料、别人的旧账、已掌握项均保持原样',()=>{
  const {run,json}=game();
  run(`const key=Object.keys(state.npcs).find(k=>isEmperorInSave(state,k));
    const text=SECRET_POOL[0].text.replaceAll('{w}',key);
    const wrong=make({who:key,text}),heard=make({who:key,text,learned:true});
    const other=make({who:key,text,holder:a}),own=make({who:key,text:'幼年常到太学听讲'});
    const proven=make({who:key,text,source:{kind:'object'}});
    restore();const count=state.secrets.length;restore();`);
  assert.equal(run('!!key'),true);
  assert.deepEqual(json('[[wrong,heard,other,own,proven].map(y=>!!secretById(state,y.id)),state.secrets.length===count,count>=5]'),
    [[false,true,true,true,true],true,true]);
});

test('无编号的本人旧见闻只供后台提纲取题，别人的记录和传言不作心事，也不进读心候选',()=>{
  const {run}=game();
  run(`state.secrets=[
      {who:a,text:'生辰帖曾搁在茶壶下。'},
      {who:a,text:'宫外有人往来。',holder:b},
      {who:a,text:'她有一封私信。',source:{kind:'传闻'}},
      {who:a,text:'她曾请过太医。',doubt:true}];
    const portrait=courtPortrait(a,false,true);`);
  assert.match(run('portrait'),/牵挂 生辰帖/);
  assert.doesNotMatch(run('portrait'),/茶壶|宫外|私信|太医/);
  assert.equal(run('mindSecretFor(state,a)'),null);
  assert.equal(run('secretLearn(a)'),null);
});
