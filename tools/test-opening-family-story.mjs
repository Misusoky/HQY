import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

function fixture(extra={}){
  const els=new Map(),visible=new Set(['#screen-start']);
  const get=id=>{
    if(!els.has(id))els.set(id,{value:'',textContent:'',checked:false,contains(){return false},focus(){},classList:{contains:()=>visible.has(id)},querySelector:()=>get(id+' button')});
    return els.get(id);
  };
  const c=vm.createContext({window:{addEventListener(){}},location:{search:''},navigator:{},console,
    document:{querySelector:get,querySelectorAll:()=>[],getElementById:id=>get('#'+id),addEventListener(){},documentElement:{dataset:{}}},
    localStorage:{getItem:()=>null},setTimeout(){},confirm:()=>true,visible,...extra});
  for(const f of ['content','family-origins','rules','storage','model','ui','game'])vm.runInContext(src('js/'+f+'.js'),c,{filename:f});
  const run=s=>vm.runInContext(s,c);
  run(`UI.show=id=>{visible.clear();visible.add(id)};syncEmpPresets=()=>{};
     toast=()=>{};Game.enterMain=Game._heqinRender=()=>{};persistCurrent=captureXunStart=()=>{};
     Game.startWorldGen=()=>{}; `);
  return {get,run};
}

test('开新档直接题名，和亲只填自拟身世，返回保留已改文字、帝设和位份表',async()=>{
  const {run,get}=fixture();
  assert.match(src('index.html'),/Game\.askNewGame\(\)">开新档/);
  assert.doesNotMatch(src('index.html'),/id="screen-path"|id="startSpecialActions"|name="originPreset"/);
  assert.match(src('index.html'),/预设特殊身世[\s\S]{0,240}和亲公主/);
  await run('Game.askNewGame()');
  assert.equal(run("visible.has('#screen-create')"),true);
  run("cr.name='沈知芷';Game.applyFamilyStoryPreset('heqin')");
  assert.match(get('#courtFamilyStory').value,/雁国公主/);
  assert.equal(get('#courtOriginPresets').open,false);
  run(`Game.openCourt();
     $('#crEmpPersona').value='不喜华辞。';Game.crSetEmpPersona($('#crEmpPersona').value);
     $('#courtCustom').checked=true;$('#courtRows').innerHTML='自拟表';
     Game.backFromCourt();
     $('#courtFamilyStory').value+='临别时，我未赴兄长的约。';Game.updateFamilyStoryCount();
     Game._openingRank={story:normalizeFamilyBackstory($('#courtFamilyStory').value),player:cr.name,grade:'正四品',rank:'正四品贵嫔',family:[],silver:120,attrs:{体质:58,才华:66,外貌:66},skills:{琴:25,舞:15}};
     Game.openCourt();`);
  assert.match(get('#courtFamilyStory').value,/未赴兄长的约/);
  assert.equal(get('#crEmpPersona').value,'不喜华辞。');
  assert.equal(get('#courtRows').innerHTML,'自拟表');
  assert.equal(run('cr.name'),'沈知芷');
});

test('选帝设和特殊身世直接替换草稿，不确认；两张列表收起',()=>{
  const {get,run}=fixture({confirm(){throw Error('不应弹出确认框')}});
  run(`Game.openCreator();Game.openCourt();
     $('#crEmpPersona').value='我写的帝设';
     $('#courtFamilyStory').value='我写的身世';
     $('#courtPresets').open=true;$('#courtOriginPresets').open=true;
     Game.applyEmpPreset(0,'crEmpPersona');Game.applyFamilyStoryPreset('heqin');`);
  assert.equal(get('#crEmpPersona').value,run('EMP_PRESETS[0].text'));
  assert.equal(get('#courtFamilyStory').value,run('HEQIN_FAMILY_PRESET'));
  assert.equal(get('#courtPresets').open,false);
  assert.equal(get('#courtOriginPresets').open,false);
});

test('和亲预设只填身世并立即套用本地数值包，不耗AI；不创建独立路线，旧档照常加载',async()=>{
  const {run,get}=fixture();
  run(`Game.openCreator();cr.name='沈知芷';
    const checking=[];Game.readCourt=rank=>{checking.push(rank);return null};
    let aiCalls=0;callModel=async()=>{aiCalls++;return JSON.stringify({grade:'正四品',family:[]})};
    Game.applyFamilyStoryPreset('heqin');`);
  assert.equal(run('aiCalls'),0);
  assert.equal(await run('Game.generateOpeningRank()'),true);
  assert.equal(run('aiCalls'),0);
  assert.match(get('#courtRankResult').textContent,/贵嫔（正四品）/);
  run(`Game.openCourt();Game.confirmCreate();
    const fresh=normalizeState(buildOpeningWorld(Game._createdProtagonist).state);
    const old=normalizeState(JSON.parse(JSON.stringify(buildHeqinOpening())));`);
  assert.equal(run('checking.at(-1)'), '正四品贵嫔');
  assert.equal(run('fresh.protagonist.rank'), '正四品贵嫔');
  assert.equal(run('fresh.protagonist.silver'),120);
  assert.equal(run('fresh.protagonist.name'),'沈知芷');
  assert.match(run('fresh.protagonist.familyBackstory'),/雁国公主/);
  assert.notEqual(run('fresh.openingRoute?.id'),'heqin');
  assert.notEqual(run('fresh.tutorialOpening?.phase'),'heqin');
  assert.equal(run('old.openingRoute.id'),'heqin');
  assert.equal(run('old.protagonist.name'),'闻人令仪');
  assert.equal(run('old.tutorialOpening.phase'),'heqin');
  assert.equal(run("old.familyHouse.people.map(x=>x.role).join('、')"),'兄长');
  run("Game.readCourt=()=>{throw Error('初封无席')};Game.confirmCreate()");
  assert.equal(get('#courtError').textContent,'初封无席');
});

test('自拟文字进入开场与存档，不套随机家族或接收模型改写',()=>{
  const {run}=fixture();
  run(`crRollAttrs();const origin=CR_ORIGINS[0],family=CR_FAMILIES[0];
        const player={name:'沈知芷',rank:family.rank,attributes:cr.attrs,skills:{},origin,family:family.k+'：'+family.d};
        const blank=buildOpeningWorld(player);
        const built=buildOpeningWorld({...player,familyBackstory:'  一家常在渡口义诊。  '});
        state=normalizeState(JSON.parse(JSON.stringify(built.state)));
        sceneCtx=null;`);
  assert.match(run('blank.storyPages[1].text'),/经选秀入宫/);
  assert.doesNotMatch(run('built.storyPages[1].text'),/经选秀入宫/);
  assert.match(run('built.storyPages[1].text'),/一家常在渡口义诊/);
  assert.equal(run('state.protagonist.familyBackstory'),'一家常在渡口义诊。');
  assert.equal(run('state.familyHouse.customFamilyV'),1);
  assert.equal(run('state.protagonist.family'),'自拟家世');
  assert.equal(run("normalizeFamilyBackstory('字'.repeat(310)).length"),300);
  assert.match(src('js/game.js'),/\(\?:family\|origin\|familyBackstory\)/);
  assert.match(src('js/ui.js'),/esc\(state.protagonist.familyBackstory\)/);
});

test('开场、日常、对话及直发消息经同一入口时只追加一份身世；非叙事请求不附送',async()=>{
  const calls=[];
  const {run}=fixture({AbortController,clearTimeout,fetch:async(url,options)=>{
    calls.push({url,...JSON.parse(options.body)});
    throw Error('本地截获请求，无真实 API 调用');
  }});
  run(`loadSettings=()=>({apiKey:'mock',baseUrl:'https://example.invalid/v1',stream:false});
     crRollAttrs();state=buildOpeningWorld({name:'沈知芷',rank:'答应',attributes:cr.attrs,skills:{},familyBackstory:'灯旁长大的孤女。'}).state;
     sceneCtx=null;const direct=[{role:'system',content:'系统'},{role:'user',content:'独立；写正文'}];`);
  for(const expr of ["callModel('开场',{kind:'full',noRetry:true})","callModel('日常',{kind:'routine',noRetry:true})","callModel('对话',{messages:[{role:'system',content:buildSceneSystem('皇帝')},direct[1]],noRetry:true})","callModel('',{messages:direct,expect:'courtIntel',noRetry:true})","callModel('',{messages:direct,expect:'butterflyGuide',noRetry:true})","callModel('',{messages:direct,expect:'craft',noRetry:true})","callModel('',{messages:direct,expect:'market',noRetry:true})"]){
    await assert.rejects(run(expr),/本地截获请求/);
  }
  assert.equal(calls.length,7);
  for(const [i,req] of calls.entries()){
    const all=JSON.stringify(req.messages);
    const personal=![4,6].includes(i); // 攻略问答、宫市上新均不附玩家原稿
    assert.equal(all.split('灯旁长大的孤女').length-1,personal?1:0);
    if(personal){
      const {messages}=req;
      assert.equal(messages.at(-1).role,'user');
      assert.match(messages.at(-1).content,/灯旁长大的孤女/);
      const rules=messages.find(m=>m.role==='system'&&m.content.includes('【身世承接】'))?.content||'';
      assert.match(rules,/亲历者.*记得/);
      assert.match(rules,/在场者的知情范围/);
      assert.match(rules,/旧台词.*人物当时的说法/);
      assert.match(rules,/入宫后的数值/);
      assert.doesNotMatch(rules,/灯旁长大的孤女/);
    }
  }
  assert.equal(run('direct[1].content'),'独立；写正文');
});

test('题名页不再显示家世与出身，仍保留角色配置和开局基础数值',()=>{
  const {run,get}=fixture();
  run('Game.openCreator()');
  const first=get('#createBody').innerHTML;
  assert.doesNotMatch(first,/>(家世|出身)<|pickFamily|pickOrigin/);
  for(const label of ['姓名','头像','属性','才艺'])assert.ok(first.includes('>'+label+'<'));
  run('Game.openCourt();Game.confirmCreate()');
  assert.equal(run('Game._createdProtagonist.rank'),run('CR_FAMILIES[cr.family].rank'));
  assert.equal(run('Game._createdProtagonist.silver'),run('CR_FAMILIES[cr.family].silver'));
  assert.equal(run("Game._createdProtagonist.attributes['忌惮']"),run('CR_FAMILIES[cr.family].fear'));
});

test('初封请求只带新身世和可用品级；过高、满额和过期回包均不入档',async()=>{
  const {run,get}=fixture();
  run(`Game.openCreator();Game._courtReady=true;
    const table=defaultCourtTable();
    table.正四品.cap=0;
    table.正九品.names=['奉花','采女'];
    Game.readCourt=rank=>{if(rank)openingSeats(table,rank);return table};
    $('#courtFamilyStory').value='父兄多年守边。';Game.updateFamilyStoryCount();
    let input,answer='正三品';
    callModel=async(msg,options)=>{input=JSON.parse(msg);return JSON.stringify({grade:answer,family:[]})};`);
  assert.equal(await run('Game.generateOpeningRank()'),false);
  assert.equal(run('input.background'),'父兄多年守边。');
  assert.equal(run("input.choices.some(x=>['正四品','正三品','皇后'].includes(x.grade))"),false);
  assert.equal(run('Game._openingRank'),null);
  assert.equal(await run("answer='正四品';Game.generateOpeningRank()"),false);
  assert.equal(await run("answer='正九品';Game.generateOpeningRank()"),true);
  assert.match(get('#courtRankResult').textContent,/奉花（正九品）/);
  run(`let late;callModel=()=>new Promise(r=>{late=r});`);
  const pending=run('Game.generateOpeningRank()');
  run(`$('#courtFamilyStory').value='父亲在市集修伞。';Game.updateFamilyStoryCount();
       late(JSON.stringify({grade:'正九品',family:[]}));`);
  assert.equal(await pending,false);
  assert.equal(run('Game._openingRank'),null);
  assert.equal(run("familyBackstoryContext([], {protagonist:{familyBackstory:'旧档不得带入初封'}}, 'openingRank').length"),0);
});


test('自拟家谱随初封一次生成，只替身世中有依据的人命名，旧档读回后不重抽',async()=>{
  const {run,get}=fixture();
  const story='门第：清河沈氏\n家中：父亲名沈怀远，现任礼部主事。母亲早逝，兄长下落未明，没有妹妹。';
  run(`Game.openCreator();cr.name='沈知芷';let familyCalls=0;
       callModel=async()=>{familyCalls++;return JSON.stringify({grade:'正九品',family:[
        {role:'父亲',name:'沈怀远',quote:'父亲名沈怀远',route:'open'},
        {role:'母亲',name:'韩静如',quote:'母亲早逝',route:'dead'},
        {role:'兄长',name:'沈承安',quote:'兄长下落未明',route:'lost'},
        {role:'舅父',name:'张三丰',quote:'舅父健在',route:'open'}]})};`);
  get('#courtFamilyStory').value=story;
  assert.equal(await run('Game.generateOpeningRank()'),true);
  run(`Game.openCourt();Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state);
       state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  assert.equal(run('familyCalls'),1);
  assert.equal(run('state.protagonist.family'),'清河沈氏');
  assert.equal(run('state.protagonist.familyBackstory'),story);
  assert.equal(run("state.familyHouse.people.map(p=>[p.role,p.name,p.status].join('/')).join('|')"),'父亲/沈怀远/在世|母亲/韩静如/已故|兄长/沈承安/下落未明');
  assert.doesNotMatch(run('UI.sheetFamily()'),/沈无关|沈明月|张三丰|回府当面办理/);
  assert.match(run('UI.sheetFamilyPerson(1)'),/韩静如[\s\S]*已故/);
  assert.match(run('familyMailBlocked("official","letter")'),/没有能递家书/);
  assert.equal(run('state.protagonist.openingFamilyRoster'),undefined);
  assert.equal(run(`customFamilyRoster(${JSON.stringify(story)},null).map(p=>p.role+'/'+p.name+'/'+p.status).join('|')`),'父亲/沈怀远/在世|母亲//已故|兄长//下落未明');
});

test('改了身世后，旧家谱和初封同时作废；过去的普通存档不改家谱',async()=>{
  const {run,get}=fixture();
  run("Game.openCreator(); let respond; callModel=()=>new Promise(f=>respond=f);");
  get('#courtFamilyStory').value='父亲在京，母亲健在。';
  const first=run('Game.generateOpeningRank()');
  get('#courtFamilyStory').value='叔父养我长大。';
  run("Game.updateFamilyStoryCount();respond(JSON.stringify({grade:'正九品',family:[{role:'母亲',name:'韩静如',quote:'母亲健在',route:'open'}]}));");
  assert.equal(await first,false);
  assert.equal(run('Game._openingRank'),null);
  run(`callModel=async()=>JSON.stringify({grade:'正九品',family:[{role:'叔父',name:'沈怀谦',quote:'叔父养我长大',route:'open'}]});
    crRollAttrs();const p={name:'沈知芷',rank:'从九品官女子',attributes:cr.attrs,skills:{},family:'平民：市井人家',origin:CR_ORIGINS[0]};
    const normal=normalizeState(buildOpeningWorld(p).state);`);
  assert.equal(await run('Game.generateOpeningRank()'),true);
  run('Game.openCourt();Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state)');
  assert.equal(run("state.familyHouse.people.map(x=>x.name).join()"),'沈怀谦');
  assert.equal(run('normal.familyHouse.story'),0);
  assert.match(run('normal.protagonist.family'),/市井人家/);
});

test('内置十六份随机身世所述亲眷均可落谱，短称“父有”“父由”也识别',()=>{
  const {run}=fixture();
  assert.equal(run('FAMILY_ORIGIN_PRESETS.length'),16);
  assert.equal(run('FAMILY_ORIGIN_PRESETS.every(text=>customFamilyRoster(text,null).length>0)'),true);
  assert.equal(run(`customFamilyRoster('家中：父由科举入仕，现任知县；母亲理家。',null).find(x=>x.role==='父亲')?.status`),'在世');
});

test('原例：父母幼时死于战乱，开局与家谱都注明已故，不开放家书或打听',async()=>{
  const {run,get}=fixture();
  run(`Game.openCreator();cr.name='阮云卿';
    Game.readCourt=()=>null;
    callModel=async()=>JSON.stringify({grade:'从九品',family:[
      {role:'父亲',name:'阮其安',quote:'父母幼时死于战乱',route:'dead'},
      {role:'母亲',name:'柳宜春',quote:'父母幼时死于战乱',route:'dead'}]});`);
  get('#courtFamilyStory').value='门第：普通平民，青楼花魁，与帝在青楼一见钟情，由帝私带回\n家中：孤儿，父母幼时死于战乱。\n性情与所长：擅琴，习惯独处；旁人有难会帮，不爱说自己帮了什么。\n入宫：未婚，按例参选。';
  assert.equal(await run('Game.generateOpeningRank()'),true);
  assert.match(get('#courtRankResult').textContent,/2 位已故/);
  assert.match(get('#courtRankResult').textContent,/无可通书亲眷/);
  run('Game.openCourt();Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state)');
  assert.equal(run("state.familyHouse.people.map(p=>p.role+'/'+p.status+'/'+p.contactChannel).join('|')"),'父亲/已故/dead|母亲/已故/dead');
  assert.doesNotMatch(run('UI.sheetFamilyPerson(0)'),/写家书|托人打听/);
  run(`const h=state.familyHouse;
    delete h.typedRoster;h.people[0].status='未记明';delete h.people[0].route;h.people[0].contactFound=true;h.people[0].contactInquiry={due:0};
    initFamilyHouse(state);`);
  assert.equal(run("h.people[0].name+'/'+h.people[0].status+'/'+h.people[0].contactChannel"),'阮其安/已故/dead');
  assert.equal(run("h.people[0].contactInquiry"),undefined);
});

test('AI拟定数值钳制、缺项回退、预设改名不丢编辑、改字作废、清空恢复随机',async()=>{
  const {run,get}=fixture();
  run(`Game.openCreator();cr.name='沈知芷';
    Game.applyFamilyStoryPreset('salt');`);
  assert.equal(run('cr.silver'),150);
  assert.equal(run('Game._openingRank.grade'),'正九品');
  assert.equal(run('cr.skills.书'),20);
  assert.equal(run('cr.skills.香道'),20);
  run("Game.crSilverStep(30);Game.crSetName('林疏影')");
  assert.equal(run('cr.silver'),180);
  assert.match(get('#courtFamilyStory').value,/林疏影在算盘声中/);
  assert.equal(run('Game._openingRank.player'),'林疏影');
  run("$('#courtFamilyStory').value+='多了一句。';Game.updateFamilyStoryCount()");
  assert.equal(run('Game._openingRank'),null);
  assert.equal(get('#courtRankResult').textContent,'待拟定');
  run(`callModel=async()=>JSON.stringify({
    grade:'正八品',silver:999,
    attrs:{体质:88,才华:78,外貌:76},
    skills:{琴艺:28,舞:22,棋:10},
    reason:'家资丰厚，性情爽利。',
    family:[]
  });`);
  assert.equal(await run('Game.generateOpeningRank()'),true);
  assert.equal(run('cr.silver'),200);
  assert.equal(run("cr.attrs.体质<=75&&cr.attrs.才华<=75&&cr.attrs.外貌<=75"),true);
  assert.equal(run("cr.attrs.体质+cr.attrs.才华+cr.attrs.外貌<=195"),true);
  assert.equal(run("cr.attrs.孕率===Math.round(cr.attrs.体质/2)"),true);
  assert.equal(run("crSkillCount()<=2&&crSkillSpent()<=40&&Object.values(cr.skills).every(v=>v%5===0)"),true);
  assert.match(get('#courtRankResult').textContent,/家资丰厚/);
  run(`callModel=async()=>JSON.stringify({grade:'正九品',silver:-10,attrs:{体质:20},skills:{不存在:30},family:[]});`);
  assert.equal(await run('Game.generateOpeningRank()'),true);
  assert.equal(run('cr.silver'),0);
  assert.equal(run('cr.attrs.体质'),50);
  assert.equal(run('cr.attrs.才华'),60);
  assert.deepEqual(run('Object.keys(cr.skills).length'),0);
  run("$('#courtFamilyStory').value='';Game.updateFamilyStoryCount()");
  assert.equal(run('cr.storyMode'),false);
  assert.equal(run('cr.silver'),run('CR_FAMILIES[cr.family].silver'));
  assert.equal(run('cr.attrs.体质'),60);
});

test('双亲明确共亡才同时标已故，不把兄长的死讯套给父母或把父亲的死讯套给母亲',()=>{
  const {run}=fixture();
  const status=story=>run(`customFamilyRoster(${JSON.stringify(story)},null).map(p=>p.role+'/'+p.status).join('|')`);
  assert.equal(status('双亲在战乱中丧生，兄长下落未明。'),'父亲/已故|母亲/已故|兄长/下落未明');
  assert.equal(status('父母健在，兄长死于战乱。'),'父亲/在世|母亲/在世|兄长/已故');
  assert.equal(status('父亲死于战乱，母亲健在。'),'父亲/已故|母亲/在世');
  assert.equal(status('父母生死不明，兄长健在。'),'父亲/下落未明|母亲/下落未明|兄长/在世');
});


test('按已定身世承接旧识，零宠爱只描述当下，不替帝断言没见过主控',()=>{
  const {run}=fixture();
  run("state={protagonist:{name:'梅菊英',familyBackstory:'入宫前与皇帝相识，由他接入宫。'},world:{emperor:{name:'章显'}},relationships:{},npcs:{李宫女:{name:'李宫女'}},npcMeets:{}};");
  assert.doesNotMatch(run('empTier().attitude'),/不知道|不认识|未曾见/);
  assert.match(run("relCue('李宫女')"),/入宫后.*会面/);
  const messages=JSON.parse(run(`JSON.stringify(familyBackstoryContext([
    {role:'system',content:'按当前关系写话'},
    {role:'assistant',content:'朕不记得有这回事。'},
    {role:'user',content:'陛下可记得是谁带我入宫？'}
  ],state,'payload'))`));
  assert.match(messages[0].content,/默认开场.*覆盖|优先于默认开场/);
  assert.match(messages[0].content,/私下认得，公开仍可避谈/);
  assert.equal(messages[1].content,'朕不记得有这回事。');
  assert.match(messages[2].content,/入宫前与皇帝相识，由他接入宫/);
  assert.equal(messages.filter(m=>m.content.includes('入宫前与皇帝相识')).length,1);
});
