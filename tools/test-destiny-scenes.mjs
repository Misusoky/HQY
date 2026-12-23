import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(route){
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},
    localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','ui','fan-chapter-data','fan-story','destiny-scenes','game'])
    vm.runInContext(readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8'),env);
  const run=e=>vm.runInContext(e,env);
  run(`crRollAttrs();state=buildOpeningWorld({name:'董秋水',rank:'答应',attributes:cr.attrs,skills:{}}).state;
    state.npcs={'颜更衣':{rank:'更衣',name:'颜更衣',arc:'a'},'贺才人':{rank:'才人',name:'贺才人',arc:'a'},
      '方嫔':{rank:'嫔',name:'方嫔',arc:'a'},'罗贵妃':{rank:'贵妃',name:'罗贵妃',arc:'a'},'陈皇后':{rank:'皇后',name:'陈皇后',arc:'a'}};
    state.relationships={'皇帝':{type:'宠爱',value:100},'颜更衣':{type:'好感',value:25},'贺才人':{type:'好感',value:29},
      '方嫔':{type:'好感',value:29},'罗贵妃':{type:'仇恨',value:15}};
    state.factions=[];state.chronicle=[];startMainLine(${JSON.stringify(route)},true);
  `);
  // 旧台词核验继续覆盖保留原剧本的和亲档，新版普通档见 test-destiny-settlement。
  if(route==="fan")run("state.openingRoute={id:'heqin',unifiedDestiny:true}");
  return run;
}
test('三条各十章对话也对和亲身世开放；不卡固定人物，首个达到30的演员锁定',()=>{
  for(const route of ['fan','tong','an']){
    const run=fixture(route);
    for(let stage=1;stage<=10;stage++)
      assert.ok(run(`DestinyScenes.card(state,${stage}).beats.length>=2`));
    assert.equal(run('DestinyScenes.view(state,1).available'),false);
    run("state.relationships['颜更衣'].value=30;DestinyScenes.noteContacts(state);state.relationships['贺才人'].value=90;DestinyScenes.noteContacts(state)");
    assert.equal(run('DestinyScenes.view(state,1).available'),true);
    assert.equal(run("DestinyScenes.opener(state,1,'皇帝').cast.low"),'颜更衣');
    run("state.npcs['颜更衣'].dead=true;state=normalizeState(JSON.parse(JSON.stringify(state)));state.mainLine.stage=2");
    assert.equal(run('state.mainLine.destinyBook.contacts.low'),'颜更衣');
    assert.ok(run('DestinyScenes.view(state,2).reasons[0].includes("嫔及以上")'));
    run("state.relationships['方嫔'].value=30;DestinyScenes.noteContacts(state)");
    assert.equal(run("DestinyScenes.opener(state,2,'皇帝').cast.high"),'方嫔');
    run("state.openingRoute={id:'heqin'}");
    assert.equal(run('DestinyScenes.enabled(state)'),true);
  }
});
test('关目按玩家实际看到的顺序、人物和段落核收，收场才推进',()=>{
  const run=fixture('fan');
  run(`state.relationships.颜更衣.value=30;DestinyScenes.noteContacts(state);
    const ctx=DestinyScenes.opener(state,1,'皇帝');
    const say=(name,text)=>({who:'npc',name,text,segments:[{text}]});
    const first=say('颜更衣','这张座签昨日便被收走了。');
    const verdict=say('陈皇后','把颜氏的座签放回来，今后仍照这个座次。');
    const moved={who:'narr',text:'值事人把座签翻回原处。'};`);
  assert.equal(run('DestinyScenes.review(state,ctx,[verdict,moved,first]).length'),1);
  assert.equal(run('DestinyScenes.review(state,ctx,[{...first,who:"me"},verdict,moved]).length'),0);
  assert.equal(run('DestinyScenes.review(state,ctx,[{...first,name:"贺才人"},verdict,moved]).length'),0);
  assert.equal(run('DestinyScenes.review(state,ctx,[first,verdict]).length'),1);
  assert.equal(run('DestinyScenes.finish(state,ctx,[first,verdict])'),false);
  assert.equal(run('DestinyScenes.finish(state,ctx,[first,verdict,moved])'),true);
  assert.equal(run('DestinyScenes.finish(state,ctx,[first,verdict,moved])'),false);
  run('mainLineAfterSettle(ctx)');
  assert.equal(run('state.mainLine.stage'),2);
});
test('写死每章顺序与角色，拒绝不在场的模型台词和杜撰的状态回写',()=>{
  const run=fixture('an');
  run("state.relationships['颜更衣'].value=30;DestinyScenes.noteContacts(state);const ctx=DestinyScenes.opener(state,1,'皇帝');");
  assert.match(run("DestinyScenes.prompt(state,ctx,false,true)"),/本章按顺序.*关目.*已演/);
  const p=JSON.parse(run(`const p={scene:{who:'罗贵妃',parts:[{type:'say',who:'罗贵妃',text:'不在场'},{type:'say',who:'颜更衣',text:'本人开口'}]},
      mainBeat:'home',statePatch:{'protagonist.rank':'皇后'},options:['预设']};
      DestinyScenes.limitPayload(p,ctx);JSON.stringify(p)`));
  assert.deepEqual(p.scene.parts,[{type:'say',who:'颜更衣',text:'本人开口'}]);assert.deepEqual(p.statePatch,{});assert.deepEqual(p.options,[]);assert.equal(p.mainBeat,undefined);
});

test('白首同心五章按本档帝设起心结，跨章读档不变，旧章不重演',()=>{
  const run=fixture('tong');
  run("state.world.emperor.persona='爱逗弄，故意激她吃醋';state.world.emperor.traits='暴戾';state.relationships['颜更衣'].value=32;state.relationships['方嫔'].value=45;DestinyScenes.noteContacts(state)");
  const expected=['偷闲','偏心','当真','失约','相见'];
  assert.deepEqual(JSON.parse(run("JSON.stringify(Array.from({length:5},(_,i)=>DestinyScenes.card(state,i+1).title))")),expected);
  assert.equal(run("DestinyScenes.opener(state,1,'皇帝').romance"),'test');
  run("state.world.emperor.persona='把她当玩物，控制欲强';state=normalizeState(JSON.parse(JSON.stringify(state)));state.mainLine.stage=2");
  assert.equal(run("DestinyScenes.opener(state,2,'皇帝').romance"),'test');
  assert.match(run("DestinyScenes.prompt(state,DestinyScenes.opener(state,2,'皇帝'),false,true)"),/激她吃醋来试/);
  run("delete state.mainLine.destinyBook.chapters[2].romanceVersion;");
  assert.equal(run('DestinyScenes.card(state,2).title'),'灯下不见客');
  assert.equal(run("DestinyScenes.opener(state,2,'皇帝').romance"),'');
  for(const [traits,want] of [['多疑、偏执','keep'],['冷面端方，顾礼避嫌','distance']]){
    const f=fixture('tong');
    f(`state.world.emperor.persona='';state.world.emperor.traits=${JSON.stringify(traits)};state.relationships['颜更衣'].value=32;DestinyScenes.noteContacts(state);`);
    assert.equal(f("DestinyScenes.opener(state,1,'皇帝').romance"),want);
  }
});

test('相见不能代替承诺，重新核验晚于承诺的撤回',()=>{
 const run=fixture('tong');
 run(`state.emperor={intimacy:65};state.mainLine.stage=5;const ctx=DestinyScenes.opener(state,5,'皇帝');
   const say=text=>({who:'npc',name:'皇帝',text});
   const ask=say('你若愿见，朕在外面候着。');
   const r=say('往后有所顾虑，朕先与你说明白。');
   const me=text=>({who:'me',text});`);
 assert.equal(run('DestinyScenes.review(state,ctx,[ask,me("只请进来避雨。"),r]).length'),1);
 assert.equal(run('DestinyScenes.review(state,ctx,[ask,me("我愿意和陛下从头来过。"),r,me("今日不见，请陛下回吧。")]).length'),1);
 assert.equal(run('DestinyScenes.finish(state,ctx,[ask,me("我愿意和陛下从头来过。"),r])'),true);
 run('mainLineAfterSettle(ctx)');
 assert.equal(run('state.mainLine.stage'),6);
 assert.equal(run('state.mainLine.finished'),false);
});

test('留席实录里说的是「这席」，玩家陪候后上首接棒，旧档不用重开',()=>{
  const run=fixture('fan');
  run(`state.relationships.颜更衣.value=30;DestinyScenes.noteContacts(state);
    const ctx=DestinyScenes.opener(state,1,'皇帝');
    const say=(name,text)=>({who:'npc',name,text,segments:[{text}]});
    const saved=[{who:'narr',text:'廊下内侍捧着托盘，仍等她一句话。'},
      {who:'me',text:'颜更衣既已定了主意，嫔妾便不多嘴了。'},
      say('颜更衣','不多嘴好。我就在这儿站着，等上头来问。今日这席留不留、怎么留，我总要有个说法。')];
    const waits='（退半步）那嫔妾陪颜更衣站着，等上头问话。';
    const reply=(words,parts=[{type:'say',who:'颜更衣',text:'我进这宫门头一年，也是这么站过来的。'}])=>{
      const p={scene:{who:'颜更衣',parts},statePatch:{evil:true}};
      DestinyScenes.limitPayload(p,ctx,state,[...saved,{who:'me',text:words}],true);
      return p;
    };
    const revised=reply(waits);
    const ending=revised.scene.parts.map(x=>x.type==='narr'?{who:'narr',text:x.text}:say(x.who,x.text));
  `);
  assert.match(run("DestinyScenes.prompt(state,ctx,false,false,[...saved,{who:'me',text:waits}])"),/下一项待核 2，由 陈皇后/);
  assert.doesNotMatch(run("DestinyScenes.prompt(state,ctx,false,false,[...saved,{who:'me',text:waits}])"),/议题只剩这一席|就由上首依规当场定席/);
  assert.equal(run('revised.scene.who'),'陈皇后');
  assert.equal(run('Object.keys(revised.statePatch).length'),0);
  assert.equal(run("DestinyScenes.review(state,ctx,[...saved,{who:'me',text:waits},...ending]).length"),2);
  assert.equal(run("reply('何常在既站得直，嫔妾便不多言，只陪您候着。').scene.who"),'陈皇后');
  for(const text of ['嫔妾不等了。','嫔妾陪她等了几回，现下告退。','请把席换去东边，嫔妾也陪她候着。','如果上头要来，嫔妾就在旁候着。','（心想嫔妾陪她等）'])
    assert.equal(run(`reply(${JSON.stringify(text)}).scene.who`),'颜更衣');
  assert.equal(run("reply(waits,[{type:'say',who:'陈皇后',text:'今次换一席。'}]).scene.parts[0].text"),'今次换一席。');
});

const expansionCases={
 fan:[
 ['这方印在卷宗封纸上，她没签过。','争议卷今日封存，由中宫收。','封条贴牢，匣子放到廊下。'],
 ['另一个候选人也在案房当过差。','此案由荐她的人回避。','回避写在差册。'],
 ['两处都来领钥匙了。','今日分别保管，由尚仪核对。','新差单递给值事人。'],
 ['她的复核帖今早又退回了。','这封复核帖由本宫受理。','她接过那张复核帖。'],
 ['你手里这枚印也得守新规。','掌印的人也须准旁人复核。','告示挂出，值事人往廊下看。']
 ],
 tong:[
 ['赏单背页是朕添上的。','朕把附带那道安排撤了。','他抹去背页的字。'],
 ['那道口谕是朕差人去传的。','日后先通报再进。未允便不进。','他停在门外。'],
 ['原说探病，不曾说留宿。','留宿牌就此撤下。','留宿牌随即被取下。'],
 ['问帖错问了经手人。','发命令的是朕，责任由朕担。','问帖上的名字被划去。'],
 ['这回来问你，是因为还记得那年门外的灯。','往后朕自己来问。','他把传召牌放下。']
 ],
 an:[
 ['我想借宿一夜，明早就走。','安置由她选，东侧那间留一夜。','那张安置签递给来客。'],
 ['我愿去试一回这份差。','试差已经定下，代班由她自己去交代。','她把接替人写进交接簿。'],
 ['檐沟里的积水过不了鞋面。','今日且绕行外廊。','路标立在廊口。'],
 ['我来登门几次，你家总记着答礼。','登门先问，不必回礼。','她把拜帖放回袖中。'],
 ['换班以后，他们还不晓得见人先通报。','来客先报，不必开门请进。','值守册挂在廊下。']
 ]
};
for(const [route,cases] of Object.entries(expansionCases)){
 test(route+'：五个续章要有真实回复、对的人和动作，直到第十章才圆满',()=>{
   const run=fixture(route);
   run(`state.mainLine.stage=6;state.openingRoute={id:'heqin',unifiedDestiny:true};const cases=${JSON.stringify(cases)};`);
   for(let k=6;k<=10;k++){
     run(`globalThis.ctx=DestinyScenes.opener(state,${k},'皇帝');globalThis.sc=cases[${k-6}];
       globalThis.lines=[
         {who:'npc',name:ctx.cast[ctx.beats[0].role],text:sc[0]},
         {who:'me',text:'我不想照原来的安排。请说你能怎么做。'},
         {who:'npc',name:ctx.cast[ctx.beats[1].role],text:sc[1]},
         {who:'narr',text:sc[2]}
       ];`);
     assert.ok(run('ctx.opening&&DestinyScenes.goal(state,ctx.k)&&DestinyScenes.guide(state,ctx,[]).cue'));
     assert.equal(run('DestinyScenes.review(state,ctx,[lines[0],lines[2],lines[3]]).length'),1);
     assert.equal(run('DestinyScenes.review(state,ctx,lines.slice(0,3)).length'),1);
     assert.equal(run('DestinyScenes.review(state,ctx,[...lines.slice(0,2),{...lines[2],name:"路人"},lines[3]]).length'),1);
     assert.equal(run('DestinyScenes.review(state,ctx,[...lines.slice(0,3),{...lines[3],text:"若"+sc[2]}]).length'),1);
     assert.equal(run('DestinyScenes.finish(state,ctx,lines)'),true,route+k);
     run('mainLineAfterSettle(ctx)');
     assert.equal(run('state.mainLine.stage'),Math.min(10,k+1));
     assert.equal(run('state.mainLine.finished'),k===10);
     assert.equal(run('DestinyScenes.finish(state,ctx,lines)'),false);
     run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
     assert.equal(run('state.mainLine.stage'),Math.min(10,k+1));
     assert.equal(run('state.mainLine.finished'),k===10);
   }
 });
}
test('旧五章圆满只迁移一次，保留结局及旧对白；新和亲不开放旧弑君入口',()=>{
 const run=fixture('fan');
 run(`state.openingRoute={id:'heqin',secretVersion:1};state.mainLine.stage=5;state.mainLine.finished=true;state.mainLine.finishedAt=9;
     state.mainLine.destinyBook.chapters[5]={done:true,lines:[{who:'narr',text:'旧章实际对白'}],proof:[]};
     state=normalizeState(JSON.parse(JSON.stringify(state)));`);
 assert.equal(run('state.mainLine.stage'),6);
 assert.equal(run('state.mainLine.legacyFinished'),true);
 assert.equal(run('state.mainLine.legacyFinishedAt'),9);
 assert.equal(run('state.mainLine.destinyBook.chapters[5].lines[0].text'),'旧章实际对白');
 assert.equal(run('heqinCompletedLines(state).includes("fan")'),true);
 assert.equal(run('DestinyScenes.migrate(state)'),false);
 run('state.openingRoute.unifiedDestiny=true');
 assert.equal(run('DestinyScenes.enabled(state)'),true);
 assert.equal(run('heqinFinaleStatus(state)'),null);
 assert.equal(run('heqinContinueLine(state,"tong")'),false);
});

test('偷闲引路的是在册妃嫔，串成宫女时更换该段而不是冒充通传',()=>{
 const run=fixture('tong');
 const result=JSON.parse(run(`state.relationships.颜更衣.value=32;DestinyScenes.noteContacts(state);
   const rain=DestinyScenes.opener(state,1,'皇帝');
   const p={scene:{parts:[
     {type:'say',who:'颜更衣',text:'（颜更衣福了一福）董答应，奴婢带您来赏雨。奴婢先退到廊外候着。'},
     {type:'act',who:'皇帝',text:'目光在小主身上停了一停'},
     {type:'say',who:'皇帝',text:'来得正好。坐。'}
   ]}};
   DestinyScenes.limitPayload(p,rain,state);
   JSON.stringify({parts:p.scene.parts,prompt:DestinyScenes.prompt(state,rain,false,true)})`));
 assert.match(result.prompt,/以自己的名义邀主控/);
 assert.deepEqual(result.parts.map(p=>p.who),['颜更衣','皇帝','皇帝']);
 assert.match(result.parts[0].text,/陛下也在廊下/);
 assert.equal(result.parts[1].text,'目光在你身上停了一停');
 assert.equal(result.parts[2].text,'来得正好。坐。');
});

test('偷闲旧档一时没有交好的妃嫔，皇帝以自己的话接场',()=>{
  const run=fixture('tong');
  const result=JSON.parse(run(`state.mainLine.destinyBook={chapters:{1:{begun:true,romanceVersion:1,lines:[],proof:[]}}};
    const ctx=DestinyScenes.opener(state,1,'皇帝');
    const p={scene:{parts:[{type:'say',who:'皇帝',text:'陛下也在廊下，我去看花，你们且坐。'}]}};
    DestinyScenes.limitPayload(p,ctx,state);
    JSON.stringify({low:ctx.cast.low,parts:p.scene.parts})`));
  assert.equal(result.low,'皇帝');
  assert.equal(result.parts[0].who,'皇帝');
  assert.match(result.parts[0].text,/朕在廊下/);
  assert.doesNotMatch(result.parts[0].text,/陛下也在|你们且坐/);
});

test('旧档缺人时，三条绘卷改由实际角色转述或主事，并仍按实录推进',()=>{
 const cases=[
   ['fan',1,'low',/座签/,/我的座签/],['fan',2,'high',/荐帖/,/替我递话/],
   ['fan',6,'high',/封纸/,/我怕先把/],['fan',7,'high',/荐帖/,/我也在案房/],
   ['fan',8,'opponent',/钥匙/,/我管钥匙/],['fan',9,'high',/复核帖/,/我退回/],
   ['tong',1,'low',/御前/,/陛下也在|你们且坐/],['tong',2,'high',/门口/,/我只看见/],
   ['tong',8,'high',/留宿牌/,/我在替陛下/],['an',1,'low',/门/,/我才来/],
   ['an',2,'high',/误会/,/我误会你/],['an',6,'low',/借宿/,/我想借宿|我愿去那里/],
   ['an',7,'attendant',/荐帖/,/我愿去试/],['an',8,'low',/积水/,/漫到了鞋面/],
   ['an',9,'high',/拜帖/,/我每回登门/],['an',10,'low',/值守册/,/我一直守门/]
 ];
 for(const [route,k,role,correct,wrong] of cases){
   const run=fixture(route);
   const data=JSON.parse(run(`state.mainLine.stage=${k};
     state.servantIds=['颜更衣']; // stale list: consort is not a servant
     state.mainLine.destinyBook={chapters:{${k}:{begun:true,lines:[],proof:[]}}};
     const ctx=DestinyScenes.opener(state,${k},'皇帝');
     const p={scene:{parts:[]}};
     DestinyScenes.limitPayload(p,ctx,state);
     const rows=p.scene.parts.map(x=>({who:'npc',name:x.who,text:x.text}));
     JSON.stringify({quote:p.scene.parts[0]?.text,speaker:ctx.cast.${role},proof:DestinyScenes.review(state,ctx,rows).length})`));
   assert.equal(data.speaker,'皇帝',route+k);
   assert.match(data.quote,correct,route+k);
   assert.doesNotMatch(data.quote,wrong,route+k);
   assert.equal(data.proof,1,route+k+' 应认实际开口的起因');
 }
});

test('同伴可以转述宫人原话，直接冒用身份或当场夺权才拦下',()=>{
 const run=fixture('tong');
 const data=JSON.parse(run(`state.mainLine.stage=2;state.relationships.方嫔.value=36;DestinyScenes.noteContacts(state);
   const ctx=DestinyScenes.opener(state,2,'皇帝');
   const p={scene:{parts:[
     {type:'say',who:'方嫔',text:'奴婢亲眼看见椅子撤了，奴婢去廊下候命。'},
     {type:'say',who:'方嫔',text:'本宫这就下旨把她打入冷宫。'},
     {type:'say',who:'方嫔',text:'值事说：「奴婢把小主的椅子挪开了。」我在门口碰见她。'},
     {type:'act',who:'方嫔',text:'她望向小主，又看一眼坐着的两位小主'}
   ]}};
   DestinyScenes.limitPayload(p,ctx,state);
   JSON.stringify({parts:p.scene.parts,prompt:DestinyScenes.prompt(state,ctx,false,true)})`));
 const lines=data.parts.map(x=>x.text).join('\n');
 assert.doesNotMatch(lines,/亲眼看见椅子撤了|打入冷宫/);
 assert.match(lines,/「奴婢把小主的椅子挪开了。」/);
 assert.match(lines,/望向你.*两位小主/);
 assert.match(data.prompt,/"身份":"妃嫔"/);
});

test('举亲之嫌的候选妃嫔不需要凭空在案房当差，放她一程认真实宫人',()=>{
 const fan=fixture('fan');
 const result=JSON.parse(fan(`state.mainLine.stage=7;state.relationships.方嫔.value=38;
   const ctx=DestinyScenes.opener(state,7,'皇帝');
   const p={scene:{parts:[{type:'say',who:'方嫔',text:'我也在案房当差，玉扣当场查过。'}]}};
   DestinyScenes.limitPayload(p,ctx,state);
   JSON.stringify({parts:p.scene.parts,prompt:DestinyScenes.prompt(state,ctx,false,true)})`));
 assert.equal(result.parts[0].who,'方嫔');
 assert.match(result.parts[0].text,/荐帖/);
 assert.doesNotMatch(result.parts[0].text,/案房当差/);
 assert.match(result.prompt,/牵扯到自己的那一项/);
 const an=fixture('an');
 assert.equal(an(`state.mainLine.stage=7;state.servantIds=['颜更衣','丁香'];
   state.npcs.丁香={name:'丁香',rank:'宫女',servant:{role:'maid',status:'在岗'}};
   DestinyScenes.opener(state,7,'皇帝').cast.attendant`),'丁香');
});
