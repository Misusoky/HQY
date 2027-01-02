import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(rank='贵人'){
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+name+'.js','utf8'),c,{filename:'js/'+name+'.js'});
  c.rank=rank;
  const run=code=>vm.runInContext(code,c);
  run(`state={world:{residence:'玉堂殿侧殿',mainPalace:'玉堂殿',mainConsort:'王贵妃',emperor:{name:'萧景'},dowager:{title:'太后'},factionLeaders:[{name:'玉堂殿一系',leader:'王贵妃'}]},
    time:{era:'承光',year:1,month:4,xun:'上旬'},turn:5,location:'玉堂殿侧殿',protagonist:{name:'邢霜',rank,attributes:{}},
    npcs:{皇帝:{name:'皇帝',rank:'天子'},王贵妃:{name:'王贵妃',rank:'贵妃'},陈皇后:{name:'陈皇后',rank:'皇后'},柳贵人:{name:'柳贵人',rank:'贵人'}},
    relationships:{},chronicle:[],recentConfirmedFacts:[],pending:[],inventory:[]};
    phase='FOCUS_SELECT';syncActionState=()=>{};UI.updateStatusbar=()=>{};Game.bubble=()=>{};
    const normalize=()=>residenceNormalize(state);normalize();
    const grant=(speaker,quote,palace,wait=0,kind='assign',target='player',stage='ordered')=>residenceDialogue(state,
      {residenceMove:{target,palace,kind,wait,speaker,source:'say',quote,line:'L1',stage}},[{type:'say',who:speaker,text:quote}]);
    `);
  return {run};
}
test('晋位与旧档补分配：空置正殿、不抢原主位、读档不重复或把外出地点当住处',()=>{
  const {run}=fixture();
  assert.equal(run('Game.homeLocation()'),'玉堂殿侧殿');
  assert.equal(run('state.npcs.王贵妃.residence'),'玉堂殿正殿');
  run("state.protagonist.rank='嫔';state.location='御花园';normalize()");
  assert.match(run('Game.homeLocation()'),/正殿$/);
  assert.notEqual(run('state.world.mainPalace'),'玉堂殿');
  assert.equal(run('state.location'),'御花园');
  assert.equal(run('state.world.mainConsort'),'');
  const n=run('state.chronicle.length'),home=run('Game.homeLocation()');
  run("state=JSON.parse(JSON.stringify(state));normalize();state.protagonist.rank='皇贵妃';normalize()");
  assert.equal(run('state.chronicle.length'),n);
  assert.equal(run('Game.homeLocation()'),home);
  run("state.npcs.陈皇后.dead=true;state.protagonist.rank='皇后';normalize()");
  assert.equal(run('Game.homeLocation()'),'椒房殿正殿');
});
test('已有高位旧存档直接迁宫，低位与宫人不可占正殿',()=>{
  const {run}=fixture('皇贵妃');
  assert.match(run('Game.homeLocation()'),/正殿$/);
  assert.equal(run('residenceOccupants(state,state.world.mainPalace).join()'),'player');
  assert.equal(run('state.npcs.柳贵人.residence.endsWith("侧殿")'),true);
});
test('真实有权者赐居和迁宫共用同一状态；禁止重记、空话、越权、占用的正殿',()=>{
  const {run}=fixture('嫔');
  run("var p=residenceOptions(state,'player').find(x=>x!==state.world.mainPalace)");
  const home=run('Game.homeLocation()');
  assert.equal(run("grant('柳贵人','我准你迁居'+p+'。',p)"),'');
  assert.equal(run("grant('皇帝','朕考虑给你安排'+p+'。',p,0,'assign','player','proposed')"),'');
  assert.equal(run("grant('皇帝','朕准你迁往玉堂殿。','玉堂殿')"),'');
  assert.equal(run('Game.homeLocation()'),home);
  assert.match(run("grant('陈皇后','本宫准你迁居'+p+'。',p)"),/迁居/);
  assert.equal(run('Game.homeLocation()'),run('p+"正殿"'));
  assert.equal(run("grant('陈皇后','本宫准你迁居'+p+'。',p)"),'');
});
test('新建宫室等到约期，为原定对象办理，刷新与重试不重复',()=>{
  const {run}=fixture('嫔');
  const home=run('Game.homeLocation()');
  assert.match(run("grant('皇帝','朕命内务府新建明华宫给你居住，两旬后搬入。','明华宫',2,'build')"),/获准迁往/);
  assert.equal(run('Game.homeLocation()'),home);
  assert.equal(run('state.world.residenceOrders[0].due'),7);
  assert.doesNotMatch(run('UI.sheetGongwu()'),/迁居明华宫/);
  run("state.turn=6;residenceTick(state)");
  assert.equal(run('Game.homeLocation()'),home);
  run("state=JSON.parse(JSON.stringify(state));normalize();state.turn=7;residenceTick(state)");
  assert.equal(run('Game.homeLocation()'),'明华宫正殿');
  const n=run('state.chronicle.length');
  run("residenceTick(state);normalize()");
  assert.equal(run('state.chronicle.length'),n);
  assert.equal(run('state.world.residenceOrders.length'),0);
});
test('受命对象是另一妃嫔时只改她的住处；转述和玩家自述不落为上谕',()=>{
  const {run}=fixture('嫔');
  const home=run('Game.homeLocation()');
  run("var palace=residenceOptions(state,'柳贵人').find(x=>x!=='玉堂殿')");
  assert.match(run("grant('皇帝','朕准柳贵人迁往'+palace+'侧殿。',palace,0,'assign','柳贵人')"),/柳贵人/);
  assert.equal(run('Game.homeLocation()'),home);
  assert.equal(run('state.npcs.柳贵人.residence'),run('palace+"侧殿"'));
  assert.equal(run(`residenceDialogue(state,{residenceMove:{target:'player',palace,kind:'assign',wait:0,speaker:'皇帝',source:'say',quote:'朕准你迁往'+palace+'。'}},[{type:'player',text:'朕准你迁往'+palace+'。'}])`),'');
});
test('初封达到主位与普通低位的新档，宫室只各占一个；和亲正殿保留',()=>{
  const {run}=fixture();
  const high=run(`buildOpeningWorld({name:'顾宁',age:18,rank:'嫔',family:'书香门第',origin:'京城',attributes:{体质:60,才华:55,外貌:60,忌惮:0},constitutionBase:60,skills:{书:25},silver:80,points:100,health:'康健',maids:[]}).state`);
  assert.match(high.world.residence,/正殿$/);
  assert.equal(high.world.mainConsort,'');
  assert.equal(Object.values(high.npcs).filter(n=>n.residence===high.world.residence).length,0);
  run('state=buildHeqinOpening();normalize()');
  assert.match(run('Game.homeLocation()'),/正殿$/);
  assert.equal(run('state.world.mainConsort'),'');
});

test('六宫名册按宫殿实时列人，迁出后原宫不再保留住户',()=>{
  const {run}=fixture();
  assert.match(run("UI.sheetPalaceResidence('玉堂殿')"),/王贵妃.*正殿/);
  assert.match(run("UI.sheetPalaceResidence('玉堂殿')"),/你的住处/);
  run("var vacant=residenceOptions(state,'王贵妃').find(x=>x!=='玉堂殿');grant('皇帝','朕准王贵妃迁往'+vacant+'。',vacant,0,'assign','王贵妃')");
  assert.doesNotMatch(run("UI.sheetPalaceResidence('玉堂殿')"),/王贵妃/);
  assert.match(run("UI.sheetPalaceResidence(vacant)"),/王贵妃.*正殿/);
  assert.match(run('UI.sheetPalaceResidence()'),/玉堂殿/);
});
test('旧委办仅在复核原授权和确认办妥后迁居，不能凭回包造新令或新宫室',()=>{
  const {run}=fixture('嫔');
  run(`var item={dialogueTask:{actor:'npc',npc:'皇帝'},work:{note:'朕命内务府新建明华宫给你居住。',due:5}};
    var reply={residenceMove:{target:'player',palace:'明华宫',kind:'build',wait:2,speaker:'皇帝',source:'say',quote:item.work.note}};
    var done={status:'done',success:true};`);
  assert.equal(run('residencePendingPrompt(state,item)'),'');
  assert.equal(run('residencePendingComplete(state,item,reply,done)'),'');
  run("const palace=residenceOptions(state,'player').find(p=>p!==state.world.mainPalace);item.work.note='朕准你迁往'+palace+'。';legacyResidenceProof.set(item,{speaker:'皇帝',target:'player',palace,quote:item.work.note})");
  assert.match(run('residencePendingPrompt(state,item)'),/原单已有迁居授权/);
  assert.equal(run('residencePendingComplete(state,item,reply,{status:"done",success:false})'),'');
  assert.match(run('residencePendingComplete(state,item,reply,done)'),/迁居/);
  assert.equal(run('Game.homeLocation()'),run("palace+'正殿'"));
  assert.equal(run('state.world.residenceOrders.length'),0);
});
test('有权者撤回尚未迁居的安排，工期结束也不搬',()=>{
  const {run}=fixture('嫔');
  const before=run('Game.homeLocation()');
  run("grant('皇帝','朕命内务府新建明华宫给你居住，两旬后搬入。','明华宫',2,'build')");
  assert.match(run("grant('皇帝','朕撤销迁往明华宫的安排。','明华宫',0,'cancel')"),/已撤回/);
  run("state.turn=8;residenceTick(state)");
  assert.equal(run('Game.homeLocation()'),before);
  assert.equal(run('state.world.residenceOrders.length'),0);
});

test('普通模型回写不能跳过宫室分配机制直接换住处',()=>{
  const {run}=fixture();
  run(`state=normalizeState(buildHeqinOpening());UI.updateStatusbar=()=>{};UI.flashDeltas=()=>{};toast=()=>{};
    var before=state.world.residence;
    applyPatch({'world.residence':'长信宫正殿','world.mainPalace':'长信宫',world:{residence:'椒房殿正殿',mainConsort:'假的',residenceOrders:[]}});
  `);
  assert.equal(run('state.world.residence'),run('before'));
  assert.notEqual(run('state.world.mainConsort'),'假的');
});

test('相邻请求与有权者准许共同证明迁宫，核准前不按台词执行',()=>{
  const {run}=fixture('美人');
  run(`var target='桂宫', old=state.world.residence, before=state.chronicle.length;
    var words=[{type:'player',listener:'皇帝',text:'嫔妾在'+state.world.mainPalace+'住得拥挤，想请旨搬去'+target+'侧殿静养，可否恩准？'},
      {type:'say',who:'皇帝',text:target+'侧殿？朕记得那处空着。'},
      {type:'narr',text:'他略顿了顿。'},
      {type:'say',who:'皇帝',text:'只是搬去了，就更要好生守分寸。朕准了。'}];`);
  assert.equal(run('residenceDialogue(state,{},words)'),'');
  run("const p={residenceMove:{target:'player',palace:target,kind:'assign',stage:'ordered',wait:0,line:'L4',basis:'L1'}};bindDialogueEvidence(p,words)");
  assert.match(run('residenceDialogue(state,p,words)'),/桂宫侧殿/);
  assert.equal(run('state.world.residence'),'桂宫侧殿');
  assert.equal(run('state.chronicle.length'),run('before+1'));
  assert.equal(run('residenceDialogue(state,p,words)'),'');
  assert.equal(run('state.chronicle.length'),run('before+1'));
});

test('未明确授权、条件未满足、他人转述与玩家自行请求均不迁宫',()=>{
  const {run}=fixture('美人');
  run(`var old=state.world.residence;
    var request={type:'player',text:'嫔妾想迁往桂宫侧殿。'};
    var claim=text=>residenceDialogue(state,{},[request,{type:'say',who:'皇帝',text}]);`);
  for(const t of ['朕考虑考虑。','朕命内务府去看看桂宫。','等你把事办完，朕再准。','不准。','听说太后准了。','朕准了？','你若有功，便准你搬去桂宫。']){
    assert.equal(run('claim('+JSON.stringify(t)+')'),'');
    assert.equal(run('state.world.residence'),run('old'));
  }
  assert.equal(run("residenceDialogue(state,{},[request,{type:'quote',who:'皇帝',text:'朕准了。'}])"),'');
  assert.equal(run("residenceDialogue(state,{},[request,{type:'say',who:'柳贵人',text:'本宫准了。'}])"),'');
});

test('迁居指令归一到现场审核，普通补丁和旧档不能留下一条待执行指令',()=>{
  const {run}=fixture('美人');
  run(`var quote='朕准你搬去桂宫侧殿。',draft={target:'player',palace:'桂宫侧殿',kind:'assign',wait:0,source:'say',speaker:'皇帝',quote};
    var response=parsePayload(JSON.stringify({narrative:'',statePatch:{residenceMove:draft}}));`);
  assert.equal(run('response.statePatch.residenceMove'),undefined);
  assert.equal(run('response.residenceMove.palace'),'桂宫侧殿');
  assert.equal(run("residenceDialogue(state,response,[{type:'say',who:'皇帝',text:quote}])"),'');
  assert.match(run("residenceDialogue(state,{residenceMove:{...draft,stage:'ordered',line:'L1'}},[{type:'say',who:'皇帝',text:quote}])"),/桂宫侧殿/);
  run("applyPatch({residenceMove:draft});state.residenceMove=draft;normalize()");
  assert.equal(run('state.residenceMove'),undefined);
  assert.equal(run('state.world.residence'),'桂宫侧殿');
});

test('直接说迁某宫、搬至某殿或移居某宫与简短准旨同样落实，参观并非赐居',()=>{
  for(const form of ['迁','迁往','搬去','移居']){
    const {run}=fixture('嫔');
    run(`var p=residenceOptions(state,'player').find(x=>x!==state.world.mainPalace);
      var request={type:'player',listener:'皇帝',text:'请陛下准臣妾'+${JSON.stringify(form)}+p+'正殿。'};
      var grantText='朕准了。内务府那边朕会交代，'+p+'正殿按嫔位规制备妥。';`);
    assert.match(run("const rows=[request,{type:'say',who:'皇帝',text:grantText}],decision={residenceMove:{line:'L2',basis:'L1',stage:'ordered',kind:'assign',target:'player',palace:p,wait:0}};bindDialogueEvidence(decision,rows);residenceDialogue(state,decision,rows)"),/迁居/);
    assert.equal(run('Game.homeLocation()'),run('p+"正殿"'));
  }
  const {run}=fixture('嫔');
  assert.equal(run("residenceDialogue(state,{},[{type:'player',text:'请陛下准臣妾去桂宫看花。'},{type:'say',who:'皇帝',text:'朕准了。'}])"),'');
});

test('收场通过行号复核迁居，授权者记住安排和到期实际结果',()=>{
  const {run}=fixture('嫔');
  run(`var chosen=residenceOptions(state,'player').find(x=>x!==state.world.mainPalace);
    var lines=[{who:'me',listener:'陈皇后',text:'臣妾恭听。'},
      {who:'npc',name:'陈皇后',text:'本宫准你下旬搬入'+chosen+'。'}];
    sceneCtx={who:'陈皇后',lines};
    var close=()=>{const p={narrative:'',residenceMove:{
       kind:'assign',stage:'ordered',speaker:'陈皇后',line:'L2',basis:'L1',palace:chosen,target:'player',wait:1}};
      reviewedDialoguePayloads.add(p);
      Game.dialogueTaskResult(p,[],'',sceneCtx,{review:Game.sceneItemReviewRows(sceneCtx)})};
    close();close();`);
  assert.equal(run('state.world.residenceOrders.length'),1);
  assert.match(run('state.npcs.陈皇后.memories[0].text'),/获准迁往/);
  run('state=JSON.parse(JSON.stringify(state));state.turn++;residenceTick(state);residenceTick(state)');
  assert.equal(run('Game.homeLocation()'),run('chosen+"正殿"'));
  assert.match(run('state.npcs.陈皇后.memories.at(-1).text'),/迁居/);
  assert.equal(run('state.npcs.陈皇后.memories.length'),2);
});

test('同宫侧殿仅保留普通拜访，正殿仍可传召，精力开销不变',()=>{
  const {run}=fixture();
  const side=run("UI.sheetPalaceResidence('玉堂殿')");
  assert.match(side,/data-visit-cost="5"[^>]*onclick="Game\.visitNpc\('王贵妃'\)"/);
  assert.doesNotMatch(side,/请安|求庇护|,'respect'|,'shelter'/);
  assert.equal(run("npcVisitEnergy(state,'王贵妃')"),5);
  run("state.protagonist.rank='嫔';normalize();residenceApply(state,'柳贵人',state.world.mainPalace)");
  const main=run('UI.sheetPalaceResidence(state.world.mainPalace)');
  assert.match(main,/Game\.visitNpc\(this\.dataset\.id,'summon'\).*传召 · 5精力/);
  assert.doesNotMatch(main,/请安|求庇护|,'respect'|,'shelter'/);
  assert.equal(run("npcVisitEnergy(state,'柳贵人')"),5);
});

test('六宫拜访名册右侧显示当前关系值，不改拜访资格或精力',()=>{
  const {run}=fixture();
  const view=()=>run("UI.sheetPalaceResidence('玉堂殿')");
  run("state.relationships.王贵妃={type:'好感',value:0}");
  assert.match(view(),/data-visit-cost="5"[^>]*onclick="Game\.visitNpc\('王贵妃'\)"[^]*?palace-affinity"><span class="rel-v num">好感 0<\/span><\/span><span>正殿 · 拜访 5精力 ›/);
  run("state.relationships.王贵妃.value=72");
  assert.match(view(),/palace-affinity"><span class="rel-v num">好感 72/);
  run("state.relationships.王贵妃.value=-8");
  assert.match(view(),/palace-affinity"><span class="rel-v num">好感 -8/);
  for(const value of [26,-26]){
    run("state.relationships.王贵妃={type:'仇恨',value:"+value+"}");
    assert.match(view(),/palace-affinity"><span class="rel-v num">仇恨 26/);
  }
  run("delete state.relationships.王贵妃");
  assert.match(view(),/palace-affinity">好感 —/);
  const before=run('JSON.stringify(state)');
  view();
  assert.equal(run('JSON.stringify(state)'),before);
  run("state.relationships.王贵妃=34;state.xunBook={turn:state.turn,visits:['王贵妃']}");
  assert.match(view(),/data-visit-cost="5" disabled[^>]*onclick="Game\.visitNpc\('王贵妃'\)"[^]*?palace-affinity"><span class="rel-v num">好感 34<\/span><\/span><span>正殿 · 本旬已拜访/);
});
