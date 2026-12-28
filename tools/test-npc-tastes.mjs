import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const el=()=>({children:[],appendChild(n){this.children.push(n)},insertAdjacentHTML(){},style:{},classList:{add(){},remove(){},contains(){return false}}});
  const nodes=new Map();
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},createElement:el,addEventListener(){},querySelector(id){
    if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);
  }},window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{data:new Map(),getItem(k){return this.data.get(k)||null},setItem(k,v){this.data.set(k,v)}},setTimeout(){},clearTimeout(){}});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx);
  const run=s=>vm.runInContext(s,ctx);
  run(`UI.markNode=s=>({text:s});avatarHtml=()=>'';
     state=normalizeState(buildHeqinOpening());
     const servantId=state.servantIds[0];const pref=npcTasteOf(state,servantId);
     const npcId=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id]));
     const npcPref=npcTasteOf(state,npcId);
     sceneCtx={who:servantId,lines:[]};
     // 每例显式提供复核决定。只用已呈现的发言及行号作证，不根据样例措辞推断身份或喜好。
     const reveal=(npc,topic,value,target=npc,offset=-1)=>{
       const rows=Game.sceneItemReviewRows(sceneCtx);
       const ref=rows.map((r,i)=>({r,i})).filter(x=>x.r.type==='say'&&canonicalSceneWho(x.r.who)===npc).at(offset);
       if(!ref)throw Error('缺少可见台词');
       const line='L'+(ref.i+1);
       const fact={kind:'taste',stage:'done',effective:true,disclosed:true,npc,target,topic,value,line};
       if(target!==npc)Object.assign(fact,{firsthand:true,basis:'L'+ref.i});
       const p={dialogueFacts:[fact]};
       bindDialogueEvidence(p,rows);
       for(const event of settleDialogueRoles(state,p,sceneCtx,rows)){
         Game.showLearnedTaste(event.pref);persistCurrent();
       }
     };
     const spoke=(name,text,topic,value)=>{
       Game.sayParts([{type:'say',who:name,text}]);reveal(name,topic,value);
     };
     const sys=()=>$('#chatBody').children.filter(x=>x.className==='msg sys').map(x=>x.children[0].children[0].text);
  `);
  return run;
}
test('从开局给所有在册人物生成盖住的三项偏好，旧档补生且不传给通用模型或匹配错名字',()=>{
  const run=fixture();
  assert.ok(run("Object.keys(state.npcs).every(id=>Object.keys(npcTasteOf(state,id).values).length===3&&knownNpcTastes(state,id).length===0)"));
  assert.equal(run("Object.hasOwn(compactState(state),'npcTastes')"),false);
  assert.equal(run("npcTasteOf(state,'假名字')"),null);
  assert.equal(run("npcTasteOf(state,'陛下')===npcTasteOf(state,state.world.emperor.name)"),true);
  assert.match(run("UI.sheetNpcDetail(npcId)"),/喜好[^]*尚未得知。/);
  assert.match(run("UI.sheetServantDetail(servantId)"),/喜好[^]*尚未得知。/);
  run(`const oldSave=JSON.parse(JSON.stringify(state));delete oldSave.npcTastes;
       const before=JSON.stringify(normalizeState(oldSave).npcTastes);delete oldSave.npcTastes;
       const after=JSON.stringify(normalizeState(oldSave).npcTastes);`);
  assert.equal(run('before===after'),true);
});
test('真实本人台词才解锁，并紧跟气泡提示；独立喜好栏只显示已学项，读档不丢',()=>{
  const run=fixture();
  run(`const food=pref.values.food;
    Game.bubble('me','','我最喜欢'+food+'。');
    Game.bubble('quote',servantId,'我最喜欢'+food+'。');
    Game.bubble('narr','','她最喜欢'+food+'。');
    Game.bubble('npc',servantId,'',[{act:'奴婢最喜欢'+food+'。'}]);
    for(const t of ['她最喜欢'+food+'。','奴婢不喜欢'+food+'。','奴婢看您喜欢'+food+'。','奴婢听说她喜欢'+food+'。','奴婢最喜欢'+food+'？','她曾说「我最喜欢'+food+'」。','这碗尝着不错。','奴婢偏说「我喜欢'+food+'」哄她。']){
      Game.bubble('npc',servantId,t);
    }`);
  assert.equal(run('sys().length'),0);
  assert.equal(run('knownNpcTastes(state,servantId).length'),0);
  run(`spoke(servantId,'娘娘，奴婢一向偏爱「'+food+'」。','food',food);
    spoke(servantId,'奴婢喜欢'+food+'。','food',food);`);
  assert.equal(run('sys().length'),1);
  assert.match(run('sys()[0]'),/^已得知.+喜欢/);
  assert.equal(run("sys()[0].endsWith(food+'（口味）')"),true);
  assert.equal(run("UI.npcTastesHtml(servantId).includes(pref.values.food)"),true);
  assert.equal(run("UI.npcTastesHtml(servantId).includes(pref.values.color)"),false);
  assert.equal(run("UI.npcTastesHtml(servantId).includes(pref.values.style)"),false);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(JSON.stringify(state))),servantId)[0].value===food"),true);
  assert.equal(run("knownNpcTastes(state,npcId).length"),0);
});
test('不同问法只带同一人的主持资料，不预判语义。礼物相合时区别已知与碰巧',()=>{
  const run=fixture();
  const cue=run("npcTasteSceneCue(state,npcId,'那封家书已经送了吗？')");
  assert.equal(cue,run("npcTasteSceneCue(state,npcId,'姐姐平日喜欢什么颜色？')"));
  assert.equal(cue,run("npcTasteSceneCue(state,npcId,'您喜欢什么样的画风？')"));
  assert.ok(cue.includes(run("JSON.stringify(npcPref.values)")));
  assert.ok(!cue.includes(run('servantId')));
  run("const dish={name:'梨花小点',cook:true,tasteTags:[npcPref.values.food]};");
  assert.match(run("npcTasteSceneCue(state,npcId,'（递出点心）',dish)"),/正合口味.+尚不知情/);
  assert.equal(run('knownNpcTastes(state,npcId).length'),0);
  run("spoke(npcId,'本宫喜欢'+npcPref.values.food+'。','food',npcPref.values.food)");
  assert.match(run("npcTasteSceneCue(state,npcId,'（将点心赠她）',dish)"),/正合口味.+主控知道/);
});

test('旧存档保留已解锁喜好，新风格和手作标签共用二字词',()=>{
  const run=fixture();
  run(`state.npcTastes[npcId]={values:{food:'桂花糕',color:'月白',style:'清雅简素'},discovered:['food','style']};
    npcTasteOf(state,npcId)`);
  assert.equal(run("knownNpcTastes(state,npcId).map(x=>x.value).join('/')"),'甜口/素净');
  assert.equal(run("NPC_TASTE_POOLS.style.every(s=>s.length===2&&CRAFT_SYSTEM.includes(s))"),true);
});

test('自然说法也会当场解锁：口味同义、倒装与当前问题的省主语答复',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    Game.bubble('npc',servantId,'她一向喜欢素净。');
    Game.bubble('npc',servantId,'奴婢听说主子爱吃清淡些。');
    Game.bubble('npc',servantId,'这碗清淡，尝着不错。');
    Game.bubble('npc',servantId,'最爱素净的。');`);
  assert.equal(run('sys().length'),0);
  run(`spoke(servantId,'奴婢平日吃得淡些。','food','清淡');
    spoke(servantId,'月白，奴婢穿着更顺眼。','color','月白');
    sceneCtx.lines.push({who:'me',text:'你喜欢什么风格？'});
    spoke(servantId,'偏爱素净些的。','style','素净');
    spoke(servantId,'奴婢喜欢素净。','style','素净');`);
  assert.equal(run("knownNpcTastes(state,servantId).map(x=>x.value).join('/')"),'清淡/月白/素净');
  assert.equal(run('sys().length'),3,run('JSON.stringify([sys(),sceneCtx.lines])'));
  assert.match(run('UI.npcTastesHtml(servantId)'),/清淡[\s\S]*月白[\s\S]*素净/);
});

test('实际回包解开后按可见话语确认，单段、别名、动作隔句、收场和重复回答共用档案',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    const emit=(parts,closing=false)=>Game.sayParts(Game.sceneParts(parsePayload(JSON.stringify({
      narrative:'',scene:{who:servantId,parts},tasteReveal:{who:npcId,value:'素净'}
    })).scene),undefined,closing);
    emit({type:'speech',speaker:servantId,content:'奴婢呀，口味一向偏清淡。'});reveal(servantId,'food','清淡');
    sceneCtx.lines.push({who:'me',text:'你最喜欢什么颜色？'});
    emit(JSON.stringify([{role:'dialogue',speaker:servantId,dialogue:'月白色。'}]));reveal(servantId,'color','月白');
    emit([{type:'say',text:'奴婢最喜欢'},{type:'act',text:'抬起手'},{type:'say',text:'素净的花样。'}]);reveal(servantId,'style','素净');
    emit([{type:'say',text:'奴婢偏爱月白。'}]);`);
  assert.equal(run('sys().length'),3,run('JSON.stringify([sys(),sceneCtx.lines])'));
  assert.equal(run("knownNpcTastes(state,servantId).map(x=>x.value).join('/')"),'清淡/月白/素净');
  assert.equal(run("knownNpcTastes(state,npcId).length"),0);
});
test('旧格式本人自述可见即记，冒名、旁白、主控、字段和传闻不能代人解锁',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    sceneCtx.lines.push({who:'me',text:'你猜她喜欢什么颜色？'});
    Game.sayParts(Game.sceneParts({parts:[
      {type:'narr',text:'奴婢喜欢月白。'},
      {type:'say',who:'主控',text:'我喜欢月白。'},
      {type:'say',who:servantId,speaker:npcId,text:'我喜欢月白。'}
    ]}));
    Game.saySceneLine({who:'未入册的人',line:'我一向喜欢月白。'});
    Game.saySceneLine({who:servantId,line:'她说「我喜欢月白。」'});
    Game.sayNarrative('「我喜欢月白。」',false);
    for(const t of ['月白色。','兴许奴婢喜欢月白吧。','若是我喜欢月白呢？','她最喜欢月白。','我不爱月白。','我喜欢的可不是月白。','月白不错。','奴婢只听说她喜欢月白。','这碗清淡。','我爱穿清淡的衣裳。'])Game.bubble('npc',servantId,t);`);
  assert.equal(run('sys().length'),0);
  run("Game.saySceneLine({who:servantId,line:'奴婢素来最爱穿月白色的衣裳。'});reveal(servantId,'color','月白')");
  assert.equal(run("sys().length"),1);
  assert.equal(run("knownNpcTastes(state,servantId)[0].value"),'月白');
});
test('打听旁人只认点名、第一手见闻和对应项；同场另一人用 speaker 别名仍独立',()=>{
  const run=fixture();
  run(`pref.values={food:'酸甜',color:'月白',style:'素净'};
    npcPref.values={food:'酸甜',color:'月白',style:'素净'};
    const target=npcLifeName(npcId,state);
    state.npcs[npcId].known=true;
    const report=t=>{sceneCtx.lines.push({who:'me',listener:servantId,text:target+'喜欢什么口味？'});
      Game.sayParts([{type:'say',who:servantId,text:t}])};
    report('听说'+target+'最爱吃酸甜的。');report('酸甜。');
    report('奴婢日日伺候'+target+'用膳，她似乎最爱吃酸甜的。');
    report('奴婢日日伺候'+target+'用膳，她最爱穿月白。');`);
  assert.equal(run('sys().length'),0);
  run(`report('奴婢日日伺候'+target+'用膳，她最爱吃酸甜的。');reveal(servantId,'food','酸甜',npcId);
    Game.sayParts(Game.sceneParts({parts:[{type:'say',who:servantId,text:'娘娘请看。'},{type:'dialogue',speaker:npcId,content:'我最爱月白。'}]}));reveal(npcId,'color','月白');`);
  assert.equal(run("knownNpcTastes(state,npcId).map(x=>x.value).join('/')"),'酸甜/月白');
  assert.equal(run('knownNpcTastes(state,servantId).length'),0);
  assert.equal(run('sys().length'),2);
});

test('短答只承接刚才的问题，不能借上一次提问、主控猜测或转述解锁',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    sceneCtx.lines=[{who:'me',text:'你喜欢什么颜色？'},{who:'npc',name:servantId,text:'今儿先不说。'}];
    Game.bubble('npc',servantId,'月白色。');
    Game.sayParts(Game.sceneParts({parts:[{type:'say',name:npcId,text:'我喜欢月白。'},{type:'say',who:servantId,text:'我喜欢清淡的人。'}]}));
    sceneCtx.lines.push({who:'me',text:'我猜，你是不是喜欢月白？'});
    Game.bubble('npc',servantId,'月白。');`);
  assert.equal(run('knownNpcTastes(state,servantId).length'),0);
  run("spoke(servantId,'我喜欢清淡，不爱油腻。','food','清淡')");
  assert.equal(run("knownNpcTastes(state,servantId).map(x=>x.value).join('/')"),'清淡');
});

test('自然插话走真正的回包渲染：本人明说后立即弹提示、入档并自动存档',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    const emit=(parts)=>Game.sayParts(Game.sceneParts(parsePayload(JSON.stringify({
      narrative:'',scene:{who:servantId,parts}
    })).scene));
    sceneCtx.lines.push({who:'me',text:'你挑衣裳时喜欢何色？'});
    emit([{type:'quote',who:npcId,text:'我喜欢黛青。'},
      {type:'say',who:servantId,text:'要说颜色，还是月白的。'}]);reveal(servantId,'color','月白');
    emit([{type:'say',who:servantId,text:'不瞒小主，奴婢最吃得惯清淡一点的，省得腻。'}]);reveal(servantId,'food','清淡');
    emit([{type:'say',who:servantId,text:'奴婢最看重的是素净，倒不是说绣花就不好。'}]);reveal(servantId,'style','素净');
    emit([{type:'say',who:servantId,text:'奴婢还是喜欢月白。'}]);reveal(servantId,'color','月白');`);
  assert.equal(run('sys().length'),3,run('JSON.stringify([sys(),sceneCtx.lines])'));
  assert.match(run('sys()[0]'),/已得知.+喜欢月白/);
  assert.match(run('UI.sheetServantDetail(servantId)'),/清淡[\s\S]*月白[\s\S]*素净/);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(localStorage.getItem(SV.cur)).state),servantId).length"),3);
});

test('语气放宽后仍不把转述、缺少本人或否定记入档案',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    for(const t of ['不瞒您，她喜欢月白。','不瞒你，我不是喜欢月白。','我猜我往后会更喜欢月白。','不瞒您，奴婢说「我喜欢月白」是为了哄她。'])Game.bubble('npc',servantId,t);`);
  assert.equal(run('sys().length'),0);
});

test('南枝原句：自称后的停顿不吞口味，首次明确透露与未公开底稿不同也按所说入档',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'竹青',style:'华贵'};
    sceneCtx.lines.push({who:'me',text:'我且问你，你可有什么喜欢的口味'});
    Game.sayParts(Game.sceneParts({who:servantId,parts:[
      {type:'act',who:servantId,text:'南枝愣了一下，手指绞住衣角'},
      {type:'say',who:servantId,text:'奴婢……爱吃甜的。许是小时候没得吃，如今也改不了罢了。'}
    ]}));
    reveal(servantId,'food','甜口');
    spoke(servantId,'奴婢平日爱吃清淡的。','food','清淡');`);
  assert.equal(run("sys().length"),1);
  assert.match(run("sys()[0]"),/已得知.+喜欢甜口/);
  assert.equal(run("npcTasteFoodMatches({name:'甜糕',cook:true,tasteTags:['甜口']},pref.values.food)"),true);
  assert.match(run("UI.sheetServantDetail(servantId)"),/甜口/);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(localStorage.getItem(SV.cur)).state),servantId)[0].value"),'甜口');
});

test('NPC 不等玩家问，闲聊里本人主动说口味、颜色和风格都记录，不套到同场其他人',()=>{
  const run=fixture();
  run(`pref.values={food:'酸甜',color:'胭脂红',style:'华贵'};
    npcPref.values={food:'清淡',color:'竹青',style:'古朴'};
    sceneCtx.lines.push({who:'me',text:'天色还早，你坐吧。'});
    const parts=[
      {type:'say',who:servantId,text:'奴婢……爱吃甜的。'},
      {type:'say',who:npcId,text:'本宫一向喜欢月白色的衣裳。'},
      {type:'say',who:servantId,text:'至于绣样，奴婢向来喜欢素雅的。'},
      {type:'say',who:servantId,text:'奴婢也爱穿竹青。'}
    ];
    Game.sayParts(Game.sceneParts({who:servantId,speakers:[servantId,npcId],parts}));
    reveal(servantId,'food','甜口',servantId,-3);reveal(npcId,'color','月白');
    reveal(servantId,'style','素净',servantId,-2);reveal(servantId,'color','竹青');`);
  assert.equal(run("sys().length"),4);
  assert.equal(run("knownNpcTastes(state,servantId).map(t=>t.value).join('/')"),'甜口/竹青/素净');
  assert.equal(run("knownNpcTastes(state,npcId).map(t=>t.value).join('/')"),'月白');
});

test('闻人采女实测：玩家只评价配色，本人说「石榴红是我自小偏爱的颜色」当场入档',()=>{
  const run=fixture();
  run(`npcPref.values={food:'清淡',color:'竹青',style:'古朴'};
    sceneCtx.who=npcId;
    sceneCtx.lines.push({who:'me',text:'石榴红配这廊下的秋光，倒比艾绿更衬。'});
    const emit=()=>Game.sayParts(Game.sceneParts(parsePayload(JSON.stringify({narrative:'',scene:{who:npcId,parts:[
      {type:'act',who:npcId,text:'她低头一笑，指尖捻了捻绷子上的线头'},
      {type:'say',who:npcId,text:'娘娘这么说，我倒不好意思再推了。石榴红是我自小偏爱的颜色，只是不敢声张罢了。'}
    ]}})).scene));
    emit();reveal(npcId,'color','石榴红');emit();reveal(npcId,'color','石榴红');`);
  assert.equal(run('sys().length'),1);
  assert.match(run('sys()[0]'),/已得知.+喜欢石榴红（颜色）/);
  assert.match(run('UI.sheetNpcDetail(npcId)'),/喜好[\s\S]*石榴红/);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(localStorage.getItem(SV.cur)).state),npcId)[0].value"),'石榴红');
  assert.equal(run('knownNpcTastes(state,servantId).length'),0);
});

test('名目先说的主动自述也覆盖口味和风格，谨防附条件、转述、旧好和改口',()=>{
  const run=fixture();
  run(`sceneCtx.lines.push({who:'me',text:'这两日可还顺心？'});
    for(const t of ['如果石榴红是我自小偏爱的颜色，你打算如何？','她说，石榴红是我自幼偏爱的颜色。','石榴红是我从前喜欢的颜色，如今不爱了。','石榴红是我从小偏爱的颜色，只是如今已经不喜欢了。','石榴红是我自幼偏爱的颜色？','石榴红不是我自小偏爱的颜色。','“石榴红是我自小偏爱的颜色”，她便是这么说的。'])Game.bubble('npc',servantId,t);`);
  assert.equal(run('sys().length'),0);
  run(`spoke(servantId,'酸甜是奴婢打小爱吃的口味。','food','酸甜');
    spoke(servantId,'说起来，素净是奴婢自幼喜欢的式样，只是平日不怎么提。','style','素净');`);
  assert.equal(run("knownNpcTastes(state,servantId).map(x=>x.value).join('/')"),'酸甜/素净');
  assert.equal(run('sys().length'),2);
});

test('旧回包同一行写动作与自述，喜好从说出来的句子学，不从动作或代述学',()=>{
  const run=fixture();
  run(`sceneCtx.who=npcId;
    const send=t=>Game.saySceneLine({who:npcId,line:t});
    send('（她想：石榴红是我自小偏爱的颜色。）');
    send('（她转述）石榴红是我自小偏爱的颜色，只是不敢声张罢了。');`);
  assert.equal(run('sys().length'),0);
  run(`send('（她低头一笑，指尖捻了捻绷子上的线头）娘娘这么说，我倒不好意思再推了。石榴红是我自小偏爱的颜色，只是不敢声张罢了。');reveal(npcId,'color','石榴红');`);
  assert.equal(run('sys().length'),1);
  assert.equal(run("knownNpcTastes(state,npcId)[0].value"),'石榴红');
});

test('素心：拒绝太甜的栗子后，带铺垫的本人回答只记酸甜，不把拒绝当作喜欢',()=>{
  const run=fixture();
  run(`pref.values={food:'甜口',color:'月白',style:'素净'};
    Game.saySceneLine({who:servantId,line:'（素心垂眸看着那碟栗子）奴婢谢小主赏。只是这栗子甜腻，奴婢平日里倒不大爱吃这个味儿，恐辜负了小主的心意。'});
    sceneCtx.lines.push({who:'me',text:'那你喜欢吃什么味儿的？'});
    const line='（素心垂下眼睫，顺势将那碟糖霜栗子往案角轻轻推了推）奴婢打小嘴刁，平素倒更偏爱些酸甜口儿的蜜饯果子，嫌这甜栗子腻嗓子，让小主见笑了。';
    Game.saySceneLine({who:servantId,line});
    Game.sayParts(Game.sceneParts({who:servantId,parts:[{type:'say',text:line}]}));reveal(servantId,'food','酸甜');`);
  assert.equal(run('sys().length'),1);
  assert.match(run('sys()[0]'),/已得知.+喜欢酸甜（口味）/);
  assert.match(run('UI.sheetServantDetail(servantId)'),/酸甜/);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(localStorage.getItem(SV.cur)).state),servantId)[0].value"),'酸甜');
});

test('接着第一人称铺垫说日常喜好也能主动入档，但不认转述、他人、否定和猜测',()=>{
  const run=fixture();
  run(`for(const line of ['奴婢常替小主传话，平素偏爱些酸甜口的蜜饯。','奴婢记得姐姐早些年，平素最爱酸甜口。','奴婢读了她的信，平素偏爱酸甜口。','奴婢打小嘴刁，平素其实并不偏爱酸甜。','奴婢从小挑嘴，兴许平日更爱酸甜吧。','奴婢打小挑嘴，向来更爱吃酸甜的，是吗？'])Game.bubble('npc',servantId,line);`);
  assert.equal(run('sys().length'),0);
  run("spoke(servantId,'奴婢从小舌头挑，往常更钟意一些咸鲜的小菜。','food','咸鲜')");
  assert.equal(run("knownNpcTastes(state,servantId).map(x=>x.value).join('/')"),'咸鲜');
});

test('素心实机：否认甜口后说酸酸甜甜最对胃口，当场只记酸甜，读档保留',()=>{
  const run=fixture();
  run(`pref.values={food:'甜口',color:'月白',style:'素净'};
    sceneCtx.lines.push({who:'me',text:'（笑）所以你就是喜欢吃甜的啦？'});
    const line='小主这是在逗奴婢呢。（眼角眉梢都松了松）奴婢哪儿是喜欢吃甜的——说起来，酸酸甜甜的东西，才最对奴婢的胃口。';
    Game.saySceneLine({who:servantId,line});
    Game.sayParts(Game.sceneParts({who:servantId,parts:[{type:'say',text:line}]}));reveal(servantId,'food','酸甜');`);
  assert.equal(run('sys().length'),1);
  assert.match(run('sys()[0]'),/喜欢酸甜（口味）$/);
  assert.match(run('UI.sheetServantDetail(servantId)'),/喜好[\s\S]*酸甜/);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(localStorage.getItem(SV.cur)).state),servantId)[0].value"),'酸甜');
});
test('胃口说法不将转述、玩笑、猜测、反问或纯否定当作本人喜好',()=>{
  const run=fixture();
  run(`for(const line of [
    '奴婢哪儿是喜欢吃甜的。',
    '她说，酸酸甜甜的东西，才最对奴婢的胃口。',
    '酸酸甜甜的东西，才最对小主的胃口。',
    '酸酸甜甜的东西，才最对奴婢的胃口吗？',
    '那要是酸酸甜甜的东西才最对奴婢的胃口呢？',
    '奴婢哪儿是喜欢吃甜的——说起来，酸甜的东西也许才对奴婢的胃口。'
  ])Game.bubble('npc',servantId,line);`);
  assert.equal(run('sys().length'),0);
  assert.equal(run('knownNpcTastes(state,servantId).length'),0);
});

test('何贵人截图：只给两段动作加单层括号，两句台词照常显示',()=>{
  const run=fixture();
  const mixed='（（指尖依然沾着花泥，眼神在你脸上停留了一瞬，似乎在衡量什么。））说得不错。宫里花事不少，可留意的人却寥寥。（（转身去了花架，取过一个白瓷花瓶，里头已倒了清水。）这个拿去用，省得你再费事）';
  for(const path of ['say','act','legacy']){
    run(`sceneCtx={who:npcId,lines:[]};$('#chatBody').children=[];
      const entry=${JSON.stringify({type:path,who:'',text:mixed})};
      if(entry.type==='legacy')Game.sayLine(entry.text,npcId);
      else Game.sayParts(Game.sceneParts({who:npcId,parts:[entry]}));`.replace('const entry','var entry'));
    const chunks=JSON.parse(run(`JSON.stringify($('#chatBody').children[0].children[0].children[1].children.map(
      el=>({act:el.className==='b-act',text:el.textContent??el.text})))`));
    assert.deepEqual(chunks.map(c=>c.act),[true,false,true,false],path);
    assert.match(chunks[0].text,/^（指尖.*什么）$/);
    assert.match(chunks[1].text,/^说得不错。.*寥寥。$/);
    assert.match(chunks[2].text,/^（转身.*清水）$/);
    assert.match(chunks[3].text,/^这个拿去用，省得你再费事。$/);
  }
});

test('转述中的括号原样保留，动作或从错误动作字段猜出的台词不自动认作本人喜好',()=>{
  const run=fixture();
  assert.equal(run(`Game.sceneParts({who:servantId,parts:[{type:'say',who:servantId,text:'纸上写着「把（甲）交来」。'}]})[0].text`),'纸上写着「把（甲）交来」。');
  run(`const word=pref.values.food;
    Game.sayParts(Game.sceneParts({who:servantId,parts:[{type:'act',who:servantId,text:'（（她想了想。）奴婢打小最喜欢'+word+'。）'}]}));
    Game.sayLine('（（她想，奴婢最喜欢'+word+'。））',servantId);`);
  assert.equal(run('sys().length'),0);
});
