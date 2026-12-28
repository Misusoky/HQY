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

test('仇恨两种旧键值同读。加深、缓解、场外、读档都不改符号或清零',()=>{
  for(const sign of [1,-1]){
    const {run,json}=fresh();
    run('const sign='+sign+';state.relationships[a]={type:"仇恨",value:sign*60};state.mainLine={id:"an"};const snap=statSnapshot()');
    assert.deepEqual(json('UI.relInfo(a)'),{tag:'积怨已深',cls:'p-bad',num:60,label:'仇恨'});
    run('applyPatch({relationships:{[a]:{value:sign*62}}},here)');
    assert.equal(run("relNumOf(a)"),sign*62);
    assert.match(run("statDeltaList(snap).join('')"),/仇恨 \+2/);
    run("state=normalizeState(JSON.parse(JSON.stringify(state)));const next=statSnapshot();applyPatch({relationships:{[a]:{value:sign*58}}},new Set())");
    assert.equal(run("relNumOf(a)"),sign*62);
    run('applyPatch({relationships:{[a]:{value:sign*58}}},here)');
    assert.match(run("statDeltaList(next).join('')"),/仇恨 −4/);
    assert.equal(run('relNumOf(a)'),sign*58);
    run("UI.updateStatusbar=()=>{};phase='VISIT_GATE';Game._visitGate={save:state,turn:state.turn,who:a,name:a,next(){}};Game.answerGateVisit(false)");
    assert.equal(run("relNumOf(a)"),sign*59);
    assert.equal(run("state.longBuff?.an??0"),0);
    assert.equal(run("bondValue(state,a)"),null);
  }
});
test('同心长赐只进帝的原键。封顶不虚耗；本名、称谓、旧数值读法一致',()=>{
  for(const cap of [100,120]){
    const {run,json}=fresh();
    run(`const k=state.world.emperor.name,cap=${cap};state.mainLine={id:'tong'};
      if(cap===120)state.openingRoute={id:'heqin',secretVersion:HEQIN_SECRET_VERSION};
      state.relationships[k]=cap-1;delete state.relationships.皇帝;const snap=statSnapshot();
      relAdjust('皇帝',1);longBuffAfterGains(snap.rels)`);
    assert.deepEqual(json("[mlFavor(state),relNumOf('皇帝'),relNumOf(k),state.longBuff?.tong??0]"),[cap,cap,cap,0]);
    assert.equal(run('giftRelationKey("皇帝")'),run('k'));
    run('relAdjust(k,-20);for(let i=0;i<7;i++){const b=relSnapshotNum();relAdjust("皇帝",1);longBuffAfterGains(b)}');
    assert.deepEqual(json('[state.longBuff.tong,mlFavor(state),Object.hasOwn(state.relationships,"皇帝")]'),[5,cap-8,false]);
    run("state.time.month++;const next=relSnapshotNum();relAdjust(k,1);longBuffAfterGains(next)");
    assert.deepEqual(json('[state.longBuff.tong,mlFavor(state)]'),[1,cap-6]);
  }
});
test('节宴已封顶和临界值按实际回执。连点、读档、点错曲目不重复献艺',()=>{
  for(const fast of [true,false]){
    const {run,json}=fresh(fast);
    run(`state.time.month=12;state.time.xun=fastPace()?'上旬':'下旬';
      phase='EVENT_CHOICE';sceneCtx={who:'皇帝',lines:[],banquet:true};
      state.protagonist.attributes.忌惮=100;state.protagonist.skills.琴=130;
      state.mainLine={id:'tong'};state.energy=55;state.relationships.皇帝.value=99;
      state.repertoire=[{id:'bad',skill:'舞',name:'红袖'}];
      const alerts=[];Object.assign(Game,{sayNarrative(){},renderSceneOpts(){},renderActChip(){},bubble(k,n,x){if(k==='sys')alerts.push(x)}});
      UI.updateStatusbar=()=>{};Game.festPerform('琴','bad','')`);
    assert.equal(run('state.energy'),55);
    run("Game.festPerform('琴',null,'');Game.festPerform('琴',null,'');state=normalizeState(JSON.parse(JSON.stringify(state)));Game.festPerform('琴',null,'')");
    assert.deepEqual(json('[state.energy,mlFavor(state),state.longBuff?.tong??0,alerts.length]'),[40,100,0,1]);
    assert.match(run('alerts[0]'),/宠爱 \+1/);
    assert.doesNotMatch(run('alerts[0]'),/忌惮/);
    assert.ok(run('alerts[0]').includes('银两 +'+(fast?40:20)));
  }
});

test('纪事卡只按真实差额出回执。旧称重复、捏造事项、失效数值与臆测的晋位不进变化条或大事记',()=>{
  for(const fast of [false,true]){
    const {run,json}=fresh(fast);
    run(`state.pending=[];state.plots=[];state.chronicle=[];state.protagonist.attributes.忌惮=98;
      state.inventory=[{name:'朱砂纸',count:2,note:'陈年纸'},{name:'朱砂纸',count:1,note:'内侍送来'}];
      const cards=[];Object.assign(UI,{renderTurnCard(p){cards.push({d:p.changes,t:p.todo})},updateStatusbar(){}});
      const receipt=(patch,extra={})=>finalize({narrative:'你把信收了起来。',hasEvent:false,
        changes:['晋位 皇后','王妃宠爱 +9','忌惮 +80','杜明兰 好感 +8','铜簪 +1 份','功绩增加十点','银两 −200'],
        todo:['假待办'],statePatch:patch,...extra},{focus:'整理',opts:{mode:{kind:'act',text:'收信'}}});
      const item={name:'铜簪',count:2};
      const patch={'protagonist.rank':'皇后','protagonist.attributes.忌惮':101,'protagonist.silver':28,
        'protagonist.skills.琴':51,relationships:{[a]:{value:35}},'inventory.add':[item,item,{name:'朱砂纸',count:-1}]};
      const first=receipt(patch);
      const empty=receipt({'protagonist.rank':'皇后','rankProg.merit':27,log:'既无晋位也未有身孕。'});`);
    assert.deepEqual(json('cards[0].d.sort()'),['忌惮 +2','银两 −'+(fast?4:2),'琴 +'+(fast?2:1),'行囊 · 铜簪 +2'].sort());
    assert.deepEqual(json('[cards[0].t,cards[1],first.major,empty.major,state.chronicle.length]'),[[],{d:[],t:[]},false,false,0]);
  }
});

test('结算卡的新增待办、已作废及跨旬再提均来自实际原单，局部回执只展示一次',()=>{
  const {run,json}=fresh();
  run(`state.pending=[];state.plots=[{id:'A',title:'看花帖',stage:'进行中',latest:1}];
    const q='你接下了写帖之事。',line='荐书已送到。',input='我来写帖';
    const task={title:'写花帖',actor:'player',request:input,evidence:q,status:'accepted',next:'取笺纸'};
    const cards=[];Object.assign(UI,{renderTurnCard(p){cards.push({d:p.changes,t:p.todo})},updateStatusbar(){}});
    const p={narrative:q,todo:['看花帖'],changes:['功绩 +20'],statePatch:{pending:{add:[task]}}};
    recordCardNote(p,line);recordCardNote(p,line);
    const submit=()=>finalize(p,{focus:'接帖',adj:{overdue:state.plots},opts:{mode:{text:input}}});
    submit();submit()`);
  assert.deepEqual(json('cards[0].t'),['写花帖']);
  assert.deepEqual(json('cards[0].d.sort()'),['「看花帖」已作废','荐书已送到。'].sort());
  assert.deepEqual(json('cards[1]'),{d:[],t:[]});
});

test('纪事卡把数字与完整名称分栏，保留半两和减号，纯文本回执与带横线的名称不被截成假数字',()=>{
  const {run}=fresh();
  const html=run("UI.deltaHtml(['银两 −0.5','心-意 +1','人已离席','失而复得','<问> －3'])");
  assert.equal((html.match(/class="delta down"/g)||[]).length,2);
  assert.match(html,/银两<\/span><span class="dv">−0\.5/);
  assert.match(html,/心-意<\/span><span class="dv">\+1/);
  assert.match(html,/&lt;问&gt;/);
  assert.equal((html.match(/class="dv"/g)||[]).length,3);
});
