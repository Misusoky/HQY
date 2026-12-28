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
