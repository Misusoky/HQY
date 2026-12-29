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

test('读心、秘密交底和还击沿同一争点，标题、人名和引文不重判事由',()=>{
  const {run,json}=game();
  run(`state.turn=13;const value='我早知她并没有去御前唱过那首曲子，仍改了当值次序。';
    const report={kind:'secret',action:'disclose',stage:'done',effective:true,target:a,npc:a,source:'say',quote:value,
      firsthand:true,disclosed:true,fresh:true,value,category:'把柄',line:'L2',topic:'当值'};
    const said={type:'say',who:a,text:value};
    const review=(answers,line=said)=>{
      const rows=[{type:'player',text:'我想听你说。',listeners:[a]},line];
      const p=parseDialogueReview(JSON.stringify({dialogueFacts:answers}),['dialogueFacts'],rows);
      return settleDialogueRoles(state,p,{who:a},rows);
    };`);
  for(const expr of ["review([report,{...report,topic:'曲乐'}])","review([report],{...said,who:b})",
    "review([report],{...said,to:b})","review([report],{...said,rumor:true})","review([report],{...said,text:'她说'+value})"]){
    assert.equal(run(expr+'.length'),0,expr);
    assert.equal(run('state.secrets.length'),0);
  }
  run(`const delivered=review([report]);restore();
    const secret=state.secrets[0],revealed=mindLeverage(state,secret);
    const actual=use(revealed);
    actual.reaction='还击';state.turn++;restore();`);
  assert.deepEqual(json('[delivered.length,secret.caseTopic,actual.caseTopic,responseSource(state,a)?.kind]'),[1,'当值','当值','duty']);
  assert.equal(run("responseSource(state,b)"),null);
});

test('自拟伪件中的引述和否定不指定问案经过或报复案由，旧卡仍能循原记录阅读',()=>{
  const {run,json}=game();
  run(`state.turn=14;addWisdom(state,50);
    const name='合奏传话次序',text='我没有扣下御前传来的召见口信，也从未写过改腔合谱。';
    const item=forgedLeverageMake(state,a,{level:1,title:name,text});
    const key=pendingKey(item);
    restore();const result=resolveLeverageLayout(state,spyLeverageByKey(key),{id:'favor'});
    const copy=layoutDrafts.get(result),old=layoutHearing('favor','她扣下了御前的口信。');`);
  assert.deepEqual(json("[result.caseTopic,copy.facts.争点===LAYOUT_ROUTES.favor.challenge,old===LAYOUT_ROUTES.favor]"),['其他',true,false]);
  assert.doesNotMatch(run('result.story'),/你请她从接到口信|哪一句算谁|谁的功劳|先后次序竟换了一回/);
  assert.equal(run('result.leverage.includes(text)'),true);
  assert.equal(run('recordedCaseKind(result,result.leverage)'),undefined);
});
test('御花园亲见沿用当时称呼，可跨旬补证，改名册目标、正文、级别和亲见底证不能续用',()=>{
  const {run,json}=game();
  run(`state.turn=9;
    const item=gardenLeverage(state,()=>0),key=pendingKey(item),owner=item.spyLeverage.npc;
    const actual=()=>spyLeverageByKey(key);
    state.turn++;state.npcs[owner].rank='嫔';restore();
    const one=collectLeverageEvidence(state,actual(),null,()=>0);restore();
    const save=JSON.stringify(actual());`);
  assert.deepEqual(json('[one.found,actual().evidence.length,state.energy]'),[true,2,92]);
  for(const expr of ["c.spyLeverage.npc=owner===a?b:a","c.spyLeverage.fact+='另一件'","c.spyLeverage.level=3",
    "c.evidence.shift()","c.evidence[0].text='替换原证'","delete c.discoveryKey","c.discoverySource='读心笺'"]){
    run("{const c=JSON.parse(save);state.spyLeverages=[c];"+expr+"}");
    assert.deepEqual(json('[!!actual(),!!use(state.spyLeverages[0]),!!collectLeverageEvidence(state,state.spyLeverages[0]),state.energy]'),
      [false,false,false,92],expr);
  }
  run("state.spyLeverages=[JSON.parse(save)];restore()");
  assert.equal(run("use(actual()).caseTopic"),'其他');
});

test('旧伪件按制作单号恢复，改对象、丢失制作记录或同号副本不能升格为真证',()=>{
  const {run,json}=game();
  run(`state.turn=13;addWisdom(state,50);
    const draft=forgedLeverageMake(state,b,'banquet-note'),title=draft.t;
    const backup=JSON.stringify(draft),energyBefore=state.energy;
    const reset=()=>{const c=JSON.parse(backup);state.spyLeverages=[c];return c};
    const can=(c)=>[!!spyLeverageByKey(pendingKey(c)),!!collectLeverageEvidence(state,c),!!use(c),
      !!bondTalkOptions(state,{who:a},a)?.plans?.some(r=>r.ref===c.id),state.energy===energyBefore];`);
  for(const edit of ["delete c.spyLeverage.forgery","c.spyLeverage.npc=a","c.spyLeverage.fact='别的凭据'",
    'c.spyLeverage.level=2','c.createdTurn++','c.spyLeverage.forgery.quality=150',
    "delete c.forgedFor;delete c.spyLeverage.forgery"]){
    assert.deepEqual(json('(()=>{const c=reset();'+edit+';return can(c)})()'),[false,false,false,false,true],edit);
  }
  run(`const broken=reset(),oldCard=JSON.parse(backup);delete oldCard.forgedFor;
    delete broken.spyLeverage.forgery;state.pending=[oldCard];restore();restore();
    const only=spyLeverageRows()[0];`);
  assert.deepEqual(json('[spyLeverageRows().length,only.t===title,only.spyLeverage.forgery.template,!!use(only),state.energy===energyBefore]'),
    [1,true,'banquet-note',true,true]);
});
