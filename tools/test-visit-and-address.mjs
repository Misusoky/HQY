import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function fixture(){
  const el=new Map(),get=k=>{
    if(!el.has(k))el.set(k,{style:{},innerHTML:'',textContent:'',dataset:{},classList:{add(){this.on=true},remove(){this.on=false},toggle(){},contains(){return false}},appendChild(){},setAttribute(){}});
    return el.get(k);
  };
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener(){}},location:{search:''},navigator:{},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const file of ['content','rules','storage','wardrobe','model','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx);
  const run=x=>vm.runInContext(x,ctx);
  run(`
    state={turn:4, time:{year:2, month:5, xun:'上旬'},world:{},protagonist:{name:'李云卿',rank:'采女'},
      npcs:{皇贵妃:{name:'皇贵妃',rank:'正一品 皇贵妃'},周选侍:{name:'周选侍',realName:'周蘅',rank:'选侍'},春桃:{name:'春桃',rank:'宫女',servant:{role:'maid'}}},relationships:{}};
    const bubbles=[];
    Game.bubble=(side,name,text,segs)=>bubbles.push({side,name,text,segs});
    Game.scrollChatEnd=()=>{};
    Game.applySceneBg=()=>{};
    UI.markHtml=x=>x;
    const payload=(narrative,extras={})=>({hasEvent:false,options:[],narrative,...extras});
    const recover=(p,who='皇贵妃')=>{Game.recoverVisitOpening(p,who);return p};
  `);
  return {run,get};
}
test('本人已露面但模型漏标事件：拜访简报显示且点开进入谈话，不替对方编一句',()=>{
  const {run,get}=fixture();
  run(`const v=recover(payload('你到关雎宫正殿，掌事宫女进去通报，片刻出来引你入内。皇贵妃正坐在案前翻球杖册子，抬眼看你。',{visitReception:'met',scene:{where:'关雎宫正殿'}}));Game.showIncident(v)`);
  assert.equal(run('v.hasEvent'),true);
  assert.equal(run('v.scene.who'),'皇贵妃');
  assert.equal(run('v.scene.where'),'关雎宫正殿');
  assert.equal(run('v._visitNarrativeOnly'),true);
  assert.match(get('#incBody').innerHTML,/抬眼看你/);
  assert.equal(get('#incidentModal').classList.on,true);
  assert.equal(run('Game._pendingEvent===v'),true);
  run('let opened;Game.openScene=(p)=>{opened=p};Game.incidentGo()');
  assert.equal(run('opened===v'),true);
});
test('拒见、不在、在门外候着、转述和路过不会被改成会面',()=>{
  const {run}=fixture();
  for(const line of ['皇贵妃今日不见客。掌事宫女请你改日再来。','你到关雎宫正殿，掌事宫女说娘娘不在宫中。','掌事宫女让你在殿外候着。','宫女说：“皇贵妃方才抬眼看你。”','你路过关雎宫，想起皇贵妃。']){
    assert.equal(run(`recover(payload(${JSON.stringify(line)})).hasEvent`),false);
  }
  assert.equal(run("recover(payload('见了一面。',{visitReception:'met'})).hasEvent"),true);
  assert.equal(run("recover(payload('见了一面。',{visitReception:'met',_exitBlocked:true})).hasEvent"),false);
  assert.equal(run("recover(payload('',{hasEvent:true,scene:{state:'ongoing',who:'春桃',line:'请稍候。'}})).scene.who"),'春桃');
});
test('礼数由模型按场景生成，程序保留称呼、转述和动作原文',()=>{
  const {run}=fixture();
  const base=run("sceneNpcSpeech('周蘅','（小主坐下）配殿的药味重，我闻着都发闷。小主这一向可还吃得下？')");
  assert.match(base,/小主这一向可还吃得下/);
  assert.match(base,/（小主坐下）/);
  assert.equal(run("sceneNpcSpeech('春桃','小主，可还吃得下？')"),'小主，可还吃得下？');
  assert.equal(run("sceneNpcSpeech('周选侍','她说：「小主，可还吃得下？」')"),'她说：「小主，可还吃得下？」');
  assert.match(run("state.protagonist.rank='美人';state.protagonist.rankEpithet='容';sceneNpcSpeech('周选侍','小主，你坐。')"),/小主，你坐/);
});

test('称谓按现位号、双方尊卑和亲疏给出可直接说的话',()=>{
  const {run}=fixture();
  assert.equal(run("sceneAddress('周蘅').callMe"),'李采女');
  assert.equal(run("sceneAddress('周蘅')['对方自称']"),'我');
  assert.equal(run("sceneAddress('皇贵妃').iCall"),'皇贵妃娘娘');
  assert.equal(run("sceneAddress('春桃').callMe"),'小主');
  assert.equal(run("sceneAddress('周蘅').亲称"),undefined);
  run("state.relationships.周选侍={type:'好感',value:80};state.npcMeets={周选侍:1}");
  assert.equal(run("sceneAddress('周蘅').亲称"),undefined);
  run("state.npcMeets.周选侍=6");
  assert.match(run("sceneAddress('周蘅').亲称"),/私下.*姐姐、妹妹.*人前/);
  assert.match(run("addressBrief(state,'周蘅')"),/对方称主控：李采女/);
  run("state.protagonist.rank='嫔';state.protagonist.rankEpithet='容'");
  assert.equal(run("sceneAddress('周蘅').callMe"),'容嫔娘娘');
  assert.equal(run("sceneAddress('周蘅')['对方自称']"),'嫔妾');
  assert.equal(run("sceneNpcSpeech('周蘅','小主，请坐。')"),'小主，请坐。');
  assert.equal(run("sceneAddress('春桃').callMe"),'娘娘');
  run("state.protagonist.rank='正九品 采女';state.protagonist.rankEpithet='';state.courtTable=defaultCourtTable();state.courtTable.正九品.names=['奉花','采女'];state.courtRankChoice={grade:'正九品',name:'奉花'}");
  assert.equal(run("sceneAddress('周蘅').callMe"),'李奉花');
});

test('开场与接话共用按现位份计算的自称，包括自定位号及纠正后的自然台词',()=>{
  const {run}=fixture();
  run("state.protagonist.rank='嫔';state.protagonist.rankEpithet='容';state.npcs.周选侍.rank='才人'");
  assert.match(run("addressBrief(state,'周蘅')"),/对方自称：嫔妾/);
  assert.match(run("addressBrief(state,'',true)"),/周.*＝嫔妾/);
  assert.equal(run("sceneNpcSpeech('周蘅','容嫔娘娘肯来，本宫……我受宠若惊。')"),'容嫔娘娘肯来，嫔妾受宠若惊。');
  assert.equal(run("sceneNpcSpeech('周蘅','臣妾愿听娘娘吩咐。')"),'嫔妾愿听娘娘吩咐。');
  assert.equal(run("sceneNpcSpeech('周蘅','这本宫内室的名册要留好。她说：「本宫知道了。」')"),'这本宫内室的名册要留好。她说：「本宫知道了。」');
  assert.equal(run("state.protagonist.rank='采女';sceneNpcSpeech('周蘅','本宫愿送你一枝花。')"),'我愿送你一枝花。');
  assert.equal(run("sceneNpcSpeech('皇贵妃','嫔妾愿送你一枝花。')"),'本宫愿送你一枝花。');
});

test('皇帝、太后、宫人和妃嫔的自称走同一角色规则，引文与复数不误改',()=>{
  const {run}=fixture();
  run("state.npcs.皇帝={name:'皇帝',rank:'皇帝'};state.npcs.太后={name:'太后',rank:'太后'};state.npcs.春桃.servant.role='maid'");
  assert.equal(run("sceneNpcSpeech('皇帝','上回你说那页抄法好，我照着改了两处。')"),'上回你说那页抄法好，朕照着改了两处。');
  assert.equal(run("sceneNpcSpeech('皇帝','我知道你的意思。我们明日还要一道去。她说：「我愿意。」')"),'朕知道你的意思。我们明日还要一道去。她说：「我愿意。」');
  assert.equal(run("sceneNpcSpeech('太后','我今日乏了。')"),'哀家今日乏了。');
  assert.equal(run("sceneNpcSpeech('春桃','我这就去取。')"),'奴婢这就去取。');
  assert.equal(run("sceneNpcSpeech('皇贵妃','我愿替你说一声。')"),'本宫愿替你说一声。');
});

 test('直接自称不取决于后接动词，宾语位置、连贯多句及宫室义也区分',()=>{
  const {run}=fixture();
  run("state.protagonist.rank='贵妃';state.npcs.周选侍.rank='妃'");
  assert.equal(run("sceneNpcSpeech('周蘅','娘娘原谅本宫，臣妾听人提过。是本宫说得不妥。')"),'娘娘原谅臣妾，臣妾听人提过。是臣妾说得不妥。');
  assert.equal(run("sceneNpcSpeech('周蘅','我把茶盏挪过来，我被叫去问话。本宫倒有些迟疑。')"),'臣妾把茶盏挪过来，臣妾被叫去问话。臣妾倒有些迟疑。');
  assert.equal(run("sceneNpcSpeech('周蘅','何必劳烦娘娘理奴妾，奴嫔这便告退。')"),'何必劳烦娘娘理臣妾，臣妾这便告退。');
  assert.equal(run("sceneNpcSpeech('周蘅','她说：「本宫自会处置。」先来本宫住处，我们一道商议。')"),'她说：「本宫自会处置。」先来本宫住处，我们一道商议。');
 });
test('自拟位号被用于自称时按本人实际品级校正，第三人称和转述保留',()=>{
 const {run}=fixture();
 run("state.protagonist.rank='昭容';state.npcs.周选侍.rank='正八品 选侍';state.courtTable=defaultCourtTable();state.courtTable.正八品.names=['御女']");
 assert.equal(run("npcSelfToPlayer(state,'周选侍')"),'嫔妾');
 assert.equal(run("sceneNpcSpeech('周蘅','娘娘肯来，御女这茶便没白沏。御女还没有稳妥的法子。')"),'娘娘肯来，嫔妾这茶便没白沏。嫔妾还没有稳妥的法子。');
 assert.equal(run("sceneNpcSpeech('周蘅','娘娘可认识徐御女？她说：「御女还未核对。」')"),'娘娘可认识徐御女？她说：「御女还未核对。」');
 run("state.courtTable.正八品.names=['奉仪']");
 assert.equal(run("sceneNpcSpeech('周蘅','奉仪愿意效劳。')"),'嫔妾愿意效劳。');
});
test('侍卫与其他宫人按官职自称，身份不依赖人物头像或姓名',()=>{
 const {run}=fixture();
 run("state.npcs.沈拓={name:'沈拓',rank:'侍卫总领'};state.npcs.李医官={name:'李医官',rank:'太医'};state.protagonist.rank='昭容'");
 assert.equal(run("npcSelfToPlayer(state,'沈拓')"),'卑职');
 assert.equal(run("sceneAddress('沈拓')['对方自称']"),'卑职');
 assert.equal(run("sceneNpcSpeech('沈拓','娘娘厚赐，奴婢心领。值守是奴婢分内之事，银子奴婢收下。')"),'娘娘厚赐，卑职心领。值守是卑职分内之事，银子卑职收下。');
 assert.equal(run("sceneNpcSpeech('沈拓','她说：「奴婢知道了。」')"),'她说：「奴婢知道了。」');
 assert.equal(run("sceneNpcSpeech('春桃','卑职替您传话。')"),'奴婢替您传话。');
});

test('普通拜访以实际指定对象和模型标注的人物为准，自称不改变角色',()=>{
  const {run}=fixture();
  run(`state.protagonist.rank='昭容';state.protagonist.name='秦听澜';state.npcs.宋贵妃={name:'宋贵妃',rank:'贵妃'};state.npcs.皇帝={name:'皇帝',rank:'天子'};
    sceneWhoHint='宋贵妃';sceneCtx={who:'宋贵妃',cast:['宋贵妃'],lines:[]};
    const act={type:'act',who:'宋贵妃',text:'她指尖点着榻上摊开的册子，抬眼打量你。'};
    const say={type:'say',who:'宋贵妃',text:'秦昭容？坐。朕倒是头一回见你登门，稀客。说吧，什么事。'};
    const p=payload('宋贵妃正坐在窗边，见你进来，搁册抬眼。',{hasEvent:true,scene:{who:'宋贵妃',state:'ongoing',parts:[act,say]}});
    Game.sayParts(Game.sceneParts(p.scene));`);
  assert.equal(run('sceneCtx.lines.length'),1);
  assert.equal(run('sceneCtx.lines[0].name'),'宋贵妃');
  assert.match(run('sceneCtx.lines[0].text'),/本宫倒是头一回/);
  assert.equal(run("emperorOpening('拜访宋贵妃。旧闻：她邀约皇帝。')"),false);
  assert.equal(run("Game.visitOpeningCastIssue(p,'宋贵妃')"),'');
  assert.match(run("Game.visitOpeningCastIssue({...p,scene:{...p.scene,parts:[act,{...say,who:'皇帝'}]}},'宋贵妃')"),/相见人物/);
  assert.equal(run("Game.visitOpeningCastIssue({...p,scene:{...p.scene,parts:[act,{type:'quote',who:'皇帝',text:'朕准了。'}]}},'宋贵妃')"),'');
  assert.equal(run("sceneHandoffTarget([{...say,who:''}],'宋贵妃抬眼看你。','宋贵妃')"),'');
  run("sceneWhoHint='皇帝';sceneCtx={who:'皇帝',cast:['皇帝'],lines:[]};Game.sayParts([{type:'say',who:'皇帝',text:'朕许了。'}]);");
  assert.equal(run("emperorOpening('拜访皇帝')"),true);
  assert.equal(run('sceneCtx.lines[0].name'),'皇帝');
});

test('本旬关系结算按稳定人物键算差值，晋降位后展示当前称谓，回退按目标存档称谓',()=>{
 const {run}=fixture();
 run(`state.npcs.王贵妃={name:'王贵妃',realName:'王小棠',rank:'贵妃'};
 state.npcs.皇帝={name:'皇帝',rank:'天子'};state.relationships={王贵妃:{type:'好感',value:22},皇帝:{type:'宠爱',value:95}};
 state.protagonist.attributes={};state.protagonist.skills={};state.protagonist.silver=1500;state.inventory=[];state.energy=50;
 resetXunBook();const before=JSON.parse(JSON.stringify(state));state.npcs.王贵妃.rank='嫔';state.npcs.王贵妃.lifeArc={rankChanged:true};state.relationships.王贵妃.value=26;state.relationships.皇帝.value=98;`);
 const sum=run('buildXunSummary().diffs.join(" ")');
 assert.match(sum,/关系·王嫔.*22 → 26（\+4）/);
 assert.match(sum,/关系·皇帝.*95 → 98（\+3）/);
 assert.doesNotMatch(sum,/关系·王贵妃/);
 assert.match(run('refundSummary(state,before).join(" ")'),/关系·王贵妃 -4/);
 assert.equal(run("Object.keys(state.relationships).includes('王贵妃')"),true);
});


test('从四品高贵人与官女子，按真实品阶双向称谓；宫人仍称小主',()=>{
  const {run}=fixture();
  run(`state.protagonist={name:'岑清妍',rank:'从九品官女子'};
    state.courtTable=defaultCourtTable();[state.courtTable.从四品.names,state.courtTable.正五品.names]=[state.courtTable.正五品.names,state.courtTable.从四品.names];
    state.npcs.高嫔={name:'高嫔',realName:'高玉宁',rank:'从四品嫔',known:true};`);
  assert.equal(run("sceneAddress('高嫔').callMe"),'岑官女子');
  assert.equal(run("sceneAddress('高嫔').iCall"),'高贵人娘娘');
  assert.equal(run("sceneAddress('高嫔')['对方自称']"),'本宫');
  assert.equal(run("sceneAddress('高嫔').mySelf"),'嫔妾');
  assert.equal(run("sceneAddress('高嫔').双方品级.对方位次"),'高于玩家');
  assert.equal(run("sceneAddress('春桃').callMe"),'小主');
  assert.match(run("addressBrief(state,'高嫔',true)"),/对方称主控：岑官女子.*主控称对方：高贵人娘娘/);
  assert.match(run("sceneRules(false)"),/妃嫔相互称呼不使用「小主」/);
  assert.equal(run("addressGrade('从四品贵人')"),'从四品');
  assert.equal(run("consortSelfPeer('从四品贵人')"),'本宫');
  assert.equal(run("consortHonorific('正五品嫔')"),'小主');
  run("state.protagonist.rank='从四品嫔';state.npcs.周选侍.rank='从四品嫔'");
  assert.equal(run("sceneAddress('周选侍').双方品级.对方位次"),'同品');
  assert.equal(run("sceneAddress('周选侍')['对方自称']"),'本宫');
  assert.equal(run("sceneAddress('春桃').callMe"),'娘娘');
});
