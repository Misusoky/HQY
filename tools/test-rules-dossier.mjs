import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function archive(){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};
    const [a,b]=Object.keys(state.npcs).filter(k=>isConsortNpc(k,state.npcs[k])&&rankTitleOf(state.npcs[k].rank)!=='皇后');
    const sv=state.servantIds[0],emp=emperorKey();
    state.npcs[a].known=false;state.npcs[b].known=true;
    const q='我只在今日看见了这封书信。';
    const row=(id,text=q,extra={})=>({npc:id,firstMet:true,src:'亲见',learned:[text],quote:text,...extra});
    const seen=(id,text=q,extra={})=>({who:'npc',name:id,text,...extra});
    const block=(id,text=q)=>({scene:{state:'ongoing',who:id,parts:[{who:id,type:'say',text}]}});
    const remember=(d,lines=[seen(a)],ctx={})=>applyDossier([d],{}, {who:a,lines,...ctx});
    const bio=id=>state.npcs[id].profile.biography;
    const fixed=id=>{const x=state.npcs[id];return JSON.stringify([x.age,x.name,x.realName,x.rank,x.faction,x.hidden,x.servant])};
    const present=id=>{sceneCtx={who:id,cast:[],lines:[]};const p=block(id);Game.sceneAttendance(p,p.scene.parts)};
    const load=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  return f;
}

test('私下当场见闻逐行认人，保护原位、官职、帝设、宫人来源与真实年龄，性情不能充作经历',()=>{
  const {run,json}=archive();
  run(`state.world.emperor.persona='寡言而尊重实据';
    const doctor=Object.keys(state.npcs).find(id=>npcKind(id)==='医');
    const people=[a,emp,sv,doctor];
    const before=people.map(fixed),traits=[emp,sv].map(id=>state.npcs[id].profile.traits.slice());
    const bad={faction:'新派',age:63,realName:'换名',hidden:{目击:'密事'},rank:'皇后',traits:['谨慎','人尽皆知的旧事'],
      learned:['早已倾慕你','谨慎',q],impressions:{我:'心腹'}};
    for(const id of people)remember(row(id,q,bad),[seen(id)]);
    const after=people.map(fixed);`);
  assert.deepEqual(json('after'),json('before'));
  assert.deepEqual(json('[emp,sv].map(id=>state.npcs[id].profile.traits)'),json('traits'));
  assert.equal(run("people.every(id=>!state.npcs[id].profile.traits.includes('人尽皆知的旧事'))"),true);
  assert.equal(run("people.every(id=>bio(id).filter(r=>r.text===q).length===1&&!bio(id).some(r=>r.text==='早已倾慕你'))"),true);
  assert.equal(run('state.npcs[a].known'),true);
  assert.equal(run('state.npcMeets[a]??0'),0);
  run('state.turn++;load();remember(row(a))');
  assert.equal(run('bio(a).filter(r=>r.text===q).length'),1);
});

test('未核对的传闻、引语、收尾造证、离场者、私下对别人说和同名歧义都不能解锁亲历',()=>{
  const {run}=archive();
  for(const expr of ["[seen(b)]","[seen(a,q,{closing:true})]","[seen(a,q,{rumor:true})]",
    "[seen(a,q,{unverified:true})]","[seen(a,'若真如此，'+q)]","[seen(a)],{proofEnd:0}",
    "[seen(a,q,{evidence:[{type:'say',text:q,to:b}]})]","[{who:'quote',name:a,text:q}]"]){
    assert.equal(run('remember(row(a),'+expr+')'),undefined,expr);
  }
  run(`applyDossier([row(a)],{...block(a),_exitBlocked:true});
    state.npcs[a].left=true;remember(row(a));delete state.npcs[a].left;
    state.npcs[a].realName=state.npcs[b].realName='宁书秋';
    applyDossier([row('宁书秋',q,{role:'太医'})],block('宁书秋'));`);
  assert.equal(run("!!state.npcs.宁书秋||state.npcs[a].known||bio(a).some(r=>r.text===q)"),false);
  run(`present(a);Game.sceneAttendance(block(a),block(a).scene.parts)`);
  assert.equal(run("state.npcs[a].known&&state.npcMeets[a]===1"),true);
});

test('听说只记存疑。本人确认的旧事和对第三人的态度仅本人可续，不向他人开放档案',()=>{
  const {run,json}=archive();
  run(`const hearsay=dispName(a)+'冬日曾到含章殿问候。';
    applyDossier([row(a,hearsay,{src:'听说',traits:['圆滑']})],{haremNews:hearsay});
    const knows=(id,speaker)=>JSON.stringify(compactState(state,id,null,speaker).npcs[id].profile);
    const talk=id=>buildSceneSystem(id);`);
  assert.deepEqual(json("[state.npcs[a].known,state.npcs[a].profile.depth,bio(a).at(-1).doubt,state.npcMeets[a]||0]"),[true,'听说',true,0]);
  assert.doesNotMatch(run("knows(a,a)+talk(a)"),/冬日曾到含章殿/);
  run(`present(a);const comment=dispName(b)+'待抄书人一向宽厚。';
    const report=q+comment;
    remember(row(a,report,{learned:[q],impressions:{[b]:{note:comment,value:100},player:'你真好',无名:'不知'}}),[seen(a,report)]);
    load()`);
  assert.match(run("knows(a,a)"),/待抄书人一向宽厚/);
  assert.match(run("talk(a)"),/我只在今日看见/);
  assert.doesNotMatch(run("knows(a,b)+talk(b)"),/待抄书人一向宽厚|我只在今日看见|冬日曾到含章殿/);
  assert.deepEqual(json('state.npcs[a].profile.impressions[b]'),json('({note:comment,knownTo:[a]})'));
  assert.equal(run("state.npcs[a].profile.impressions.player"),undefined);
});

test('新档只认首见的非妃嫔本人。名册外高位、同名冒充、席上无名人、退场者及纯传闻不建真档',()=>{
  const {run,json}=archive();
  run(`const seenNew=(id,d={},p={})=>applyDossier([row(id,q,{role:'太医',age:37,...d})],{...block(id),...p});
    const initial=Object.keys(state.npcs);
    const invalid=[['康贵妃'],['李夫人',{rank:'贵妃'}],['席间内侍'],['太医'],['太后娘娘'],['名下宫人',{firstMet:false}],
      ['赵大夫',{role:'皇后'}],['李侯',{src:'传闻'}],['青衣官人',{}, {_fest:{name:'旧宴'}}],
      [state.protagonist.name],['候补太医',{realName:state.npcs[b].realName}]];
    for(const [id,d,p] of invalid)seenNew(id,d,p);
    const added=()=>Object.keys(state.npcs).filter(id=>!initial.includes(id));`);
  assert.deepEqual(json('added()'),[]);
  run(`seenNew('樊太医',{faction:'自拟',realName:'凌云段',hidden:{志在高位:true}});
    const was=state.secrets.length;seenNew('樊太医',{age:42});load();
    const n=state.npcs.樊太医`);
  assert.deepEqual(json('added()'),['樊太医']);
  assert.deepEqual(json("[n.known,n.age,n.rank,n.faction,npcKind('樊太医'),n.realName,!!n.hidden.志在高位]"),
    [true,37,'太医','','医','樊太医',false]);
  assert.equal(run('state.secrets.length'),run('was'));
});

test('人物旧事只从可靠的本人整行记入，宫人、同场旁人、离场者和转述不串号',()=>{
  const {run,json}=archive();
  run(`const report=(lines,patch,flags={})=>{
      sceneCtx={who:a,lines,...flags};const p={scene:{state:'resolve'},statePatch:patch};
      guardDialoguePatch(p,sceneCtx);applyPatch(settlementPatch(p,null,{choice:'剧情应对'}),castSetOf(p))};
    const maids='这几本书我已替你收好了。';
    const patch=()=>({npcMemory:{[a]:q,[b]:q},servantNote:{[sv]:maids,[a]:q}});
    const count=id=>state.npcs[id].memories?.length||0;
    const counts=()=>[count(a),count(b),count(sv)];
    for(const lines of [[],[seen(a,q,{rumor:true})],[seen(a,'不敢说，'+q)],[seen(a,q,{unverified:true})],
      [seen(a,q,{evidence:[{type:'say',text:q,to:b}]})]])report(lines,patch());
    report([seen(a)],patch(),{proofEnd:0});`);
  assert.deepEqual(json('counts()'),[0,0,0]);
  run("report([seen(a),seen(sv,maids)],patch());report([seen(a),seen(sv,maids)],patch())");
  assert.deepEqual(json('counts()'),[1,0,1]);
  assert.equal(run('state.npcs[sv].memories.at(-1).text'),run('maids'));
  assert.equal(run('state.npcs[a].memories.at(-1).text'),run('q'));
});

test('帝宠只对当下当事人按本月倍率核一次，禁止拿旧引文、风闻、空数值或另外的档案代签',()=>{
  for(const fast of [true,false]){
    const {run,json}=archive();
    run(`state.time.fastMonth=${fast};state.npcs[a].known=true;state.npcs[a].favor=30;state.npcs[b].favor=20;
      const event='皇帝见'+dispName(a)+'亲手收好了留给太后的药方，当场称许。';
      const entry={value:33,quote:event,effective:true};
      const record=(raw=entry,body={narrative:event})=>{
        const packet={...body,statePatch:{emperorFavor:{[a]:raw,[b]:raw},npcArc:{[b]:'改写旁人经历'}}};
        const patch=settlementPatch(packet,null,{opts:{mode:{kind:'act'}}});
        applyPatch(patch,new Set);applyPatch(patch,new Set);
      };
      const values=()=>[state.npcs[a].favor,state.npcs[b].favor];
      record(80);record({...entry,value:110});record({...entry,effective:false});record({...entry,quote:'当场称许。'});
      record(entry,{haremNews:event});record(entry,{narrative:event,_exitBlocked:true});
      record(entry,{narrative:event,hasEvent:true});`);
    assert.deepEqual(json('values()'),[30,20]);
    run("record()");
    assert.deepEqual(json('values()'),[fast?36:33,20]);
    run("load();state.turn++;record({...entry,value:39})");
    assert.deepEqual(json('values()'),[fast?36:33,20]);
    assert.equal(run("JSON.stringify(compactState(state,a,null,a)).includes('favorBasis')"),false);
  }
});

test('普通回包不能挪用派系名册，已确证帝与妃嫔的事只能写给本人，离宫与缺席亦核验',()=>{
  const {run,json}=archive();
  run(`const event='皇帝问了'+dispName(a)+'的药方，又命人送还。';
    const f={name:'兰台',leader:b,members:[],attitude:'观望'};state.factions=[f];state.npcs[b].fear=90;
    state.npcs[a].emperorStory='正月赠衣';state.npcs[b].emperorStory='秋夜观灯';
    const report=()=>{const p={narrative:event,statePatch:{emperorStory:{[a]:event,[b]:event},
      factions:{兰台:{members:[a],attitude:'盟友'}}}};applyPatch(settlementPatch(p),new Set())};
    state.emperor.absence={reason:'出巡'};report();delete state.emperor.absence;state.npcs[a].left=true;report();delete state.npcs[a].left`);
  assert.equal(run('state.npcs[a].emperorStory'),'正月赠衣');
  run('report()');
  assert.deepEqual(json('[state.npcs[a].emperorStory,state.npcs[b].emperorStory,f.members,f.attitude]'),
    [run('event'),'秋夜观灯',[],'观望']);
});

function disagreement(){
  const f=archive();
  f.run(`state.turn=15;state.npcs[a].known=true;state.schemes=[];state.plots=[];state.layoutResults=[];state.secrets=[];
    const cause='这封信既在我手里，便由我交到内廷。',reply='今日之事，日后我自会同你算。';
    const ask=(id=a,extra={})=>({who:'me',text:cause,listener:id,listeners:[id],...extra});
    const lines=()=>[ask(),seen(a,reply)];
    const note=(changes={})=>({quote:reply,grievance:{target:'player',cause,topic:'书信',...changes}});
    const review=(rows=lines(),entry=note(),extra={},closing=true)=>{
      sceneCtx={who:a,lines:rows,...extra};const p={scene:{state:'resolve'},statePatch:{npcMemory:{[a]:entry}}};
      guardDialoguePatch(p,sceneCtx);return settlementPatch(p,null,closing?{choice:'剧情应对'}:null)};
    const record=(...args)=>applyPatch(review(...args),new Set([a,b]));
    const clear=()=>{for(const id of [a,b])state.npcs[id].memories=[]};
    const mem=()=>state.npcs[a].memories;
    const reason=(id=a)=>responseSource(state,id);
    clear();`);
  return f;
}

test('当面结怨只用本轮的本人言行，两端均须相符。跨旬读档、改题与重收场不重复供案',()=>{
  const {run,json}=disagreement();
  run(`record(lines(),reply,{},false);`);
  assert.equal(run('reason()'),null);
  run(`record();record();const initial=reason(),words=mem()[0]?.grievance;`);
  assert.equal(run('mem().length'),1);
  assert.deepEqual(json('[initial?.type,initial?.kind,words?.who===a,words?.cause===cause,words?.reply===reply]'),
    ['旧怨','rumor',true,true,true]);
  assert.equal(run('reason(b)'),null);
  assert.equal(run('initial.context.includes(reply)||initial.context.includes(cause)'),false);
  assert.equal(run("buildSettleMessages('据实收场')[0].content.includes('grievance')"),true);
  assert.equal(run("memoryConflictPrompt({...sceneCtx,lines:[seen(a,reply)]})"),'');
  assert.equal(run("JSON.stringify(compactState(state,'',null,b)).includes(reply)"),false);
  assert.equal(run("JSON.stringify(compactState(state,'',null,a)).includes(words.ref)"),false);
  run('state.turn++;load()');
  assert.deepEqual(json('reason()'),json('initial'));
  run(`const caseFile={id:'sc-respond',who:a,stage:'布子',method:initial.kind,severity:1,clues:[]};
    state.schemes.push(caseFile);openResponse(caseFile);resolveResponse(caseFile);`);
  assert.equal(run('caseFile.response?.source?.ref===initial.ref&&caseFile.done'),true);
  run('state.turn++;load();npcMemoryAdd(a,reply);');
  assert.equal(run('state.schemes.at(-1).receipt.id'), 'sc-respond');
  assert.equal(run('reason()'),null);
});

test('普通记忆、回忆中的冲突字样、未听到的原话、他人复述及收场新话不能立怨',()=>{
  const {run}=disagreement();
  for(const expr of [
    'record(lines(),reply)', 'record(lines(),note({target:b}))','record(lines(),note({cause:cause.slice(0,8)}))',
    "record(lines(),note({topic:'__proto__'}))","record(lines(),note({topic:['书信']}))",
    'record([ask(b),seen(a,reply)])',"record([{who:'me',text:cause},seen(a,reply)])",
    'record([seen(a,reply),ask()])','record([ask(),ask(b),seen(a,reply)])',
    "record([ask(),ask(a,{text:'算了。',unverified:true}),seen(a,reply)])",
    'record([ask(),seen(b,reply)])','record([ask(),seen(a,reply,{rumor:true})])',
    "record([ask(),seen(a,reply,{evidence:[{type:'say',to:b,text:reply}]})])",
    'record([ask(),seen(a,reply,{closing:true})])','record(lines(),note(),{proofEnd:1})',
    'record([...lines(),...lines()])','record(lines(),note(),{},false)',
    ...['heirFamily','scheme','intrigue','rivalry','investigation','chamber','pendingWork','supplyHearing'].map(k=>'record(lines(),note(),{'+k+':true})'),
    "npcMemoryAdd(a,'主控驳斥了她对份例账目的说法。')",
    "mem().push({turn:15,xun:fmtTime(),text:'主控驳斥了她对份例账目的说法。'})",
    "mem().push({turn:15,text:'不曾为难她，也不必翻脸。'})",
    "mem().push({turn:15,text:'主控曾得罪了她。',rumor:true})",
    "mem().push({turn:15,text:'听说他受辱，怪不得两人争执。'})"
  ]){
    run('clear();'+expr);
    assert.equal(run('reason()'),null,expr);
  }
});

test('核过的记忆不跨人物和档案转签，残缺凭据及过期记录不能继续当动机',()=>{
  const {run}=disagreement();
  for(const action of ['state.turn++','load()','state.npcs[a]={...state.npcs[a]}',"ticket.npcMemory[a]='他人说法。'"]){
    run('{clear();const ticket=review();'+action+';applyPatch(ticket,new Set([a]))}');
    assert.equal(run('mem().length'),0,action);
  }
  run('record();const original=JSON.stringify(mem()[0]);state.npcs[b].memories=JSON.parse(JSON.stringify(mem()))');
  assert.equal(run('reason(b)'),null);
  for(const action of ["m.text='别的话'","m.grievance.ref='新单'","m.grievance.cause='别的话'",
    "m.grievance.target=b","m.grievance.topic={toString:2}",'m.turn++','delete m.grievance']){
    run('{const m=mem()[0]=JSON.parse(original);'+action+'}');
    assert.equal(run('reason()'),null,action);
  }
  run('mem()[0]=JSON.parse(original);state.turn+=LAYOUT_RULES.historyTurns+1');
  assert.equal(run('reason()'),null);
});

test('敌对原单认实际责任人，题中人、传闻、专账、过期、已结与同一原单改写都不引出第二案',()=>{
  const {run}=disagreement();
  run(`const plot={id:'p-open',line:'敌对',stage:'进行中',title:a+'曾问起那封信'};
    const link=(info={})=>{state.plots=[{...plot,...info}];return reason()};`);
  for(const expr of ['{}','{actor:b,who:a}','{who:b}','{who:a,rumor:true}','{actor:a,paid:true}',
    '{actor:a,schemeId:"SC"}','{actor:a,factionId:"F"}','{actor:a,rivalry:{}}','{actor:a,stage:"已作废"}',
    '{actor:a,latest:xunSerial(state.time)-STALE_PLOT_XUN-1}',"{actor:a,id:''}"]){
    assert.equal(run('link('+expr+')'),null,expr);
  }
  run("const firstPlot=link({actor:a})");
  assert.equal(run("firstPlot?.type"),'争端');
  assert.equal(run("link({who:a})?.ref"),run("firstPlot.ref"));
  run("state.schemes.push({who:a,done:true,firedTurn:15,response:{source:{...firstPlot,ref:'plot:p-open:旧字'}}})");
  assert.equal(run("link({actor:a,note:'同一事改写',next:'明日再来'})"),null);
});
