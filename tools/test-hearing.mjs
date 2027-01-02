import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture() {
  const boxes=new Map();
  const get=id=>{if(!boxes.has(id))boxes.set(id,{classList:{add(){},remove(){}},innerHTML:''});return boxes.get(id)};
  const cx=vm.createContext({window:{addEventListener(){}},document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get},navigator:{},
    location:{protocol:'file:',search:''},localStorage:{getItem(){}},setTimeout(){},setInterval(){},clearTimeout(){},
    MAX_OUTPUT_TOKENS:400, $:get, configuredApi:s=>s, UI:{isEmperorId:id=>id==='皇帝',markHtml:x=>x,updateStatusbar(){},closeSheet(){}}, console, calls:[], AbortController,
  });
  for(const path of ['js/content.js','js/rules.js','js/storage.js','js/game.js'])vm.runInContext(readFileSync(path,'utf8'),cx,{filename:path});
  const run=s=>vm.runInContext(s,cx);
  const requestScene=run('Game.requestScene');
  run(`state={turn:5,time:{},inventory:[],npcs:{管事:{name:'管事'},王贵妃:{name:'王贵妃'},席间内侍:{name:'席间内侍'}},schemes:[{id:'case1',who:'管事',clueAt:4,fireAt:5,supply:{ledger:true,witness:true,order:true}}]};
    xunSerial=()=>state.turn; syncActionState=()=>{}; logXunAction=()=>{};
    Game.renderActChip=()=>{}; Game.bubble=(kind,name,text)=>calls.push(text);
    Game.requestScene=(...args)=>calls.push(args);
    finishSupplyCase=(sc,action)=>{calls.push(action);sc.done=true; if(action==='expose')state.palaceOffice={name:'份例核查'};return '结案';};
    updateSupplyPlot=()=>{};withDeltas=fn=>fn();toast=text=>calls.push(text);loadSettings=()=>({apiKey:'fixture'});
    sceneCtx={who:'管事',round:1,lines:[],supplyHearing:{id:'case1',action:'expose',goal:'查实授意',proof:'副册、签证、传令存根',standard:'逐一核对'}};`);
  run(`
    function checkedGift(p,gift){
      giftAllowed=()=>true;
      const {who,item,intentText}=gift;
      sceneCtx.lines=[{who:'me',listener:who,text:intentText},{who:'npc',name:who,text:p.scene.parts[0].text}];
      sceneCtx.itemSelections=[{...gift,basis:0}];
      const rows=Game.sceneItemReviewRows(sceneCtx),items=Game.sceneItemCandidates(sceneCtx,rows);
      p.sceneItemTransfers=['gifted','delivered'].includes(p.itemOutcome)?[{
        id:'I1',item:item.name,stage:'done',action:'handover',sender:'player',recipient:who,gift:p.itemOutcome==='gifted',
        basis:'L1',line:'L2',count:1
      }]:[];
      reviewedDialoguePayloads.add(p);
      const posted=Game.settleSceneItemReview(p,sceneCtx,items,rows);
      Game._giftResolve(p,gift,posted);
    }`);
  return { run,get,requestScene };
}

test('证据只开启对证，不能直接结案；办案入口检查证据、时机和重复尝试',()=>{
  const {run}=fixture();
  run(`Game.openSupplyHearing=(sc,action,route)=>calls.push(route.goal);phase='FOCUS_SELECT';Game.supplyCaseAction('expose','case1')`);
  assert.equal(run('state.palaceOffice'),undefined);
  assert.equal(run('state.schemes[0].done'),undefined);
  assert.match(run('calls[0]'),/当众/);
  assert.equal(run(`state.schemes[0].supply.order=false;supplyHearingRoute(state.schemes[0],'expose',5,5)`),null);
  assert.ok(run(`supplyHearingRoute(state.schemes[0],'clear',5,5)`));
  assert.equal(run(`supplyHearingRoute(state.schemes[0],'clear',4,4)`),null);
});

test('未作答、空泛回答、伪造原话和拒绝判词都不会授予核查权；有效应答才落账',()=>{
  const {run,get}=fixture();
  run(`phase='EVENT_CHOICE';
    const proof=['ledger','witness','order'].map(kind=>({kind,line:'L1',applied:true}));
    const judgment=(success,reason,evidence=[])=>Game.finishSupplyHearing({supplyVerdict:{
      caseId:'case1',action:'expose',stage:success?'done':'failed',success,effective:true,reason,evidence}});
    sceneCtx.lines=[{who:'me',text:'甲'}];judgment(true,'证据成立',proof);`);
  assert.match(run('calls.at(-1)'),/回避/);
  assert.equal(run('state.palaceOffice'),undefined);
  run("state.schemes[0].who='王贵妃';sceneCtx.supplyHearing.host='管事';sceneCtx.lines=[];phase='EVENT_CHOICE';Game.sceneEnd()");
  assert.match(run('calls.at(-1)'),/没有当面陈说/);
  assert.equal(run('state.palaceOffice'),undefined);
  run(`sceneCtx.lines=[{who:'me',text:'我没什么要说的'}];judgment(false,'本轮未引用案卷材料')`);
  assert.equal(run('state.palaceOffice'),undefined);
  assert.equal(run('state.schemes[0].supply.hearingAttemptTurn'),5);
  assert.equal(run(`supplyHearingRoute(state.schemes[0],'expose',5,5)`),null);
  assert.ok(run(`supplyHearingRoute(state.schemes[0],'expose',6,6)`));
  run(`state.turn++;sceneCtx.lines=[{who:'me',text:'请对验副册，再核经手人签证和传令存根'}];judgment(true,'证据成立',proof.map(r=>({...r,quote:'这句并不是玩家说的'})))`);
  assert.equal(run('state.palaceOffice'),undefined);
  run(`state.turn++;judgment(false,'没讲清签押和授意者的联系')`);
  assert.equal(run('state.palaceOffice'),undefined);
  run(`state.turn++;judgment(true,'把副册和签押均解释清楚',proof)`);
  assert.equal(run('state.palaceOffice.name'),'份例核查');
  assert.equal(run('state.schemes[0].done'),true);
  assert.match(get('#chatOpts').innerHTML,/继续/);
});

test('顶层空或无效时使用有效的嵌套选项，无可靠选项也能接话',()=>{
  const {run,get}=fixture();
  assert.equal(run(`scenePayloadReplies({options:[],scene:{options:[{text:'问库房副册'}]}}).length`),1);
  assert.equal(run(`scenePayloadReplies({options:[{},null,{text:'问副册。'}],scene:{options:['问副册','请作证']}}).length`),2);
  run(`sceneCtx={who:'管事',lines:[{who:'npc',text:'库房副册收在西架上。'}]};Game.renderSceneOpts([{text:'昨夜来过的妃子早已答应了'}])`);
  const html=get('#chatOpts').innerHTML;
  assert.match(html,/placeholder="写下你想说的话，或用括号写动作"/);
  assert.doesNotMatch(html,/早已答应/);
  assert.equal((html.match(/class="chat-opt"/g)||[]).length,0);
  run(`sceneCtx.lines=[];Game.renderSceneOpts([])`);
  assert.equal((get('#chatOpts').innerHTML.match(/class="chat-opt"/g)||[]).length,0);
});


test('串门送小菜：缺建议时不把前端招呼当接话',()=>{
  const {run,get}=fixture();
  run(`sceneCtx={who:'韦选侍',lines:[
    {who:'npc',name:'韦选侍',text:'（她把食盒搁在案上，是几样新腌的酱菜。）'},
    {who:'npc',name:'韦选侍',text:'宁妃娘娘安。腌了些时令小菜，头一回来，认认门。娘娘这殿里凉快，比嫔妾那边强多了。'}
  ]};Game.renderSceneOpts([])`);
  const html=get('#chatOpts').innerHTML;
  assert.doesNotMatch(html,/class="chat-opt"|且坐一坐|我收下了/);
  assert.match(html,/chatMiaoTrigger/);
  assert.doesNotMatch(html,/强多了|说清|还要做什么/);
  assert.ok(run(`groundedSceneReply({text:'劳你走一趟。这小菜我收下了。',evidence:'腌了些时令小菜'},sceneReplyEvidence(state,sceneCtx))`));
  run(`sceneCtx.lines.push({who:'me',text:'这小菜我收下了。'},{who:'npc',text:'娘娘客气了。'});Game.renderSceneOpts([])`);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/收下/);
  run(`sceneCtx.lines=[{who:'npc',text:'听说有人腌了些小菜。',rumor:true}];Game.renderSceneOpts([])`);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/收下/);
});

test('日常开场可以没有输赢，普通接话与互动启用各自的结算指令',()=>{
  const {run,requestScene}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run(`sceneCtx={who:'管事',round:1,lines:[]};
    UI.isEmperorId=()=>false;Game.chatBusy=()=>{};state.protagonist={name:'闻人令仪',rank:'妃'};
    callModel=(msg,opts)=>{calls.push(opts.messages[0].content);return new Promise(()=>{});};`);
  requestScene.call(run('Game'),'普通接话','接话',500,true,true);
  requestScene.call(run('Game'),'赠礼','赠礼',500,true,true,false,{item:{name:'食盒'}});
  requestScene.call(run('Game'),'问诊','问诊',500,true,true,false,null,{kind:'consult'});
  const opening=run("buildStaticSystem('event')");
  assert.ok(opening.includes(run('SCENE_DRAMATIC_FOCUS')));
  assert.match(opening,/寻常寒暄可以只聊眼前/);
  assert.doesNotMatch(opening,/至少一项选择可能带来明确损失|【互动当场结算】/);
  for(const prompt of [opening,...run('calls')])assert.ok(prompt.includes(run('SCENE_KNOWLEDGE_RULE')));
  for(const prompt of run('calls'))assert.ok(prompt.includes(run('SCENE_TURN_RULE')));
  assert.match(run('calls[0]'),/【普通接话】.*statePatch=\{\}/);
  assert.doesNotMatch(run('calls[0]'),/【互动当场结算】/);
  for(const prompt of run('calls.slice(1)')){
    assert.match(prompt,/【互动当场结算】.*直接造成/);
    assert.doesNotMatch(prompt,/statePatch=\{\}|【考较】/);
  }
});

test('一条准确引文可支撑接话，不能把共同物件当作新事实的依据',()=>{
  const {run,get}=fixture();
  run(`sceneCtx={who:'韦选侍',lines:[{who:'npc',text:'我在梅林剪了几枝海棠。听说宋嬷嬷昨夜来过。'}]};
    Game.renderSceneOpts([
      {text:'你剪的海棠，是皇后命你送给陛下的那几枝吗？',evidence:'梅林剪了几枝海棠'},
      {text:'这枝海棠修得好，可愿教我？',evidence:['梅林剪了几枝海棠','不存在的引文']},
      {text:'海棠可分我一枝？'},
      {text:'宋嬷嬷昨夜来过，她来作甚？',evidence:'宋嬷嬷昨夜来过'},
      {text:'这海棠剪得好，可否分我一枝？',evidence:'剪了几枝海棠'}
    ]);`);
  assert.match(run('JSON.stringify(sceneCtx.lastOptions)'),/可否分我一枝/);
  assert.match(run('JSON.stringify(sceneCtx.lastOptions)'),/可愿教我/);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/皇后命你|宋嬷嬷昨夜/);
  assert.ok(run(`groundedSceneReply({text:'听说宋嬷嬷昨夜来过，可是真的？',evidence:'宋嬷嬷昨夜来过'},sceneReplyEvidence(state,sceneCtx))`));
});

test('就算看见拆封念信的指令，也不由前端代写动作',()=>{
  const {run,get}=fixture();
  run(`sceneCtx={who:'王贵妃',lines:[
    {who:'npc',name:'王贵妃',text:'（她却不接，只把封套推到你手边）妹妹既信本宫立的规矩，就自己拆。拆完念给本宫听，一句一句来。'},
    {who:'me',text:'我洗耳恭听。'},
    {who:'npc',name:'王贵妃',text:'（她往椅背上靠了靠，抬手示意阶下宫女退开两步）念吧。本宫听着，一个字都不许含糊。'}
  ]};
  const detour={text:'臣妾念便是。只是娘娘方才说一个字都不许含糊——臣妾若念到与娘娘心中所记不合处，娘娘是当场驳，还是容臣妾念完再驳？',evidence:'一个字都不许含糊'};
  Game.renderSceneOpts([detour,{text:'我洗耳恭听。'},{text:'臣妾现在念？'}]);`);
  assert.ok(run('groundedSceneReply(detour,sceneReplyEvidence(state,sceneCtx))'));
  assert.deepEqual([...run('sceneCtx.lastOptions.map(o=>o.text)')],[]);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/当场驳|洗耳恭听|现在念/);
  assert.equal(run('sceneCtx.lines.length'),3);
  run(`sceneCtx.lines[1].text='（拆开封套）';Game.renderSceneOpts([detour]);`);
  assert.deepEqual([...run('sceneCtx.lastOptions.map(o=>o.text)')],[]);
  run(`sceneCtx.lines.at(-1).text='先别念，两份封套还没分清。';
    Game.renderSceneOpts([{text:'这两份封套，哪一份是娘娘要看的？',evidence:'两份封套还没分清'}]);`);
  assert.deepEqual([...run('sceneCtx.lastOptions.map(o=>o.text)')],['这两份封套，哪一份是娘娘要看的？']);
});


test('冯宝林送菱角和转述传闻：前端不生成替代台词',()=>{
  const {run}=fixture();
  const options=()=>JSON.parse(run('JSON.stringify(sceneCtx.lastOptions.map(x=>x.text))'));
  run("sceneCtx={who:'冯宝林',offered:[],lines:[{who:'npc',name:'冯宝林',text:'（她揭开盖布，把菱角送到你面前）娘娘，嫔妾带了些菱角来。'}]};Game.renderSceneOpts([{text:'（略一颔首，暂不表态）'}])");
  const first=options();
  assert.deepEqual(first,[]);
  run("sceneCtx.lines.push({who:'me',text:'（略一颔首，暂不表态）'},{who:'npc',name:'冯宝林',text:'娘娘不尝，我便当是送得不合心意了。听说谢美人这几日称病不出，各宫都在猜。娘娘这边倒清静。'});Game.renderSceneOpts([{text:'（先听完，不急着表态）'}])");
  const second=options();
  assert.deepEqual(second,[]);
  run("sceneCtx.lines.push({who:'me',text:'既是听来的话，就先别往外传。'},{who:'npc',name:'冯宝林',text:'菱角留下，嫔妾先告退了。'});Game.renderSceneOpts([{text:'（叫住她）冯宝林留步。菱角我收下，你既来了，坐下说两句。',evidence:'菱角留下'}])");
  const third=options();
  assert.equal(third.length,1);
  assert.match(third[0],/留步/);
});


test('冯宝林怀疑别有用心：解释菱角或问她听出了什么，不拿通用套话填空',()=>{
  const {run,get}=fixture();
  const options=()=>JSON.parse(run('JSON.stringify(sceneCtx.lastOptions.map(x=>x.text))'));
  run("sceneCtx={who:'冯宝林',offered:['有什么话不妨直说'],lines:[{who:'me',text:'（看一眼篮子）菱角是东边那片塘里摘的？本宫听说那里的水凉。'},{who:'npc',name:'冯宝林',text:'娘娘听得细。东塘水凉，菱角才脆，嫔妾挑过的。许是嫔妾多想，娘娘这话，像在问别的。'}]};Game.renderSceneOpts([{text:'你的话我听到了。此刻先不往下议。'},{text:'（转身与对方相对而坐）你我且把话说开。'}])");
  assert.deepEqual(options(),[]);
  run("sceneCtx.offered=[];Game.renderSceneOpts([{text:'你以为本宫在问什么？',evidence:'像在问别的'},{text:'她昨日已收下你的玉佩。',evidence:'像在问别的'}])");
  assert.deepEqual(options(),['你以为本宫在问什么？']);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/玉佩|把话说开|先不往下议/);
});


test('节宴对话把当前地点和玩家追问送给模型，不拿住处或轮数覆盖',()=>{
  const {run}=fixture();
  run(readFileSync('js/model.js','utf8'));
  run("UI.isEmperorId=()=>false;Game.homeLocation=()=> '含凉殿正殿';state.location='含凉殿正殿';state.protagonist={name:'闻人令仪',rank:'妃'};fmtTime=()=> '七月上旬';sceneCtx={who:'王贵妃',round:7,banquet:{name:'七夕乞巧宴'},meta:{when:'七月初七 酉时',where:'乞巧楼前庭'},lines:[{who:'npc',name:'席间内侍',text:'含凉殿那一笔没有签押。'},{who:'me',listener:'王贵妃',text:'把当值的人请来，当面对证。'}],ledger:['含凉殿领物簿签押空白']}");
  const prompt=run("buildSceneSystem('王贵妃')");
  assert.match(prompt,/"location":"乞巧楼前庭"/);
  assert.match(prompt,/"residence":"含凉殿正殿"/);
  assert.match(prompt,/查验选一条足以改变判断的新证据，明说它能证明到哪一步/);
  assert.match(prompt,/由经手人做出眼下可行的一步，或说明具体的障碍/);
  assert.match(run('Game.sceneContextBlock()'),/七月初七 酉时｜乞巧楼前庭[\s\S]*把当值的人请来，当面对证/);
  assert.doesNotMatch(run('Game.sceneRound.toString()'),/宴已过半|事已定局/);
  assert.match(run('SCENE_MODULE'),/冲突交代指控、依据与得失/);
  assert.match(run('buildSettleSystem()'),/不能宣布罪责成立、调查办成或无故授予权限/);
});

test('跨日和擅自换地不会串进下一轮，同日同行可更新，夜话地点固定',()=>{
  const {run}=fixture();
  run(`UI.isEmperorId=()=>false;Game.setChatBg=where=>calls.push(where);
    sceneCtx={who:'冯宝林',meta:{},lines:[]};
    Game.sceneMeta({when:'腊月廿三 申时',where:'御花园梅林'},null,true);
    Game.sceneMeta({when:'次日清晨',where:'本宫住处'});
    Game.sceneMeta({when:'酉时',where:'本宫住处'},[{type:'narr',text:'你吩咐内侍去本宫住处取物。'}]);
    Game.sceneMeta({when:'十二月二十四 戌时',where:'梅林外廊'},[{type:'narr',text:'你步入梅林外廊。'}]);`);
  assert.match(run('Game.sceneContextBlock()'),/酉时｜御花园梅林/);
  assert.doesNotMatch(run('JSON.stringify(calls)'),/次日清晨|本宫住处|梅林外廊/);
  run(`Game.sceneMeta({when:'十二月二十三 戌时',where:'梅林外廊',
    move:{actor:'player',where:'梅林外廊',quote:'你随她走到梅林外廊。'}},[{type:'narr',text:'你随她走到梅林外廊。'}]);`);
  assert.match(run('Game.sceneContextBlock()'),/戌时｜梅林外廊/);
  run(`sceneCtx.chamber=true;sceneCtx.chamberWhere='养心殿';sceneCtx.meta={when:'今夜',where:'养心殿'};
    Game.sceneMeta({when:'三更',where:'本宫住处'},[{type:'narr',text:'你走到本宫住处。'}]);`);
  assert.match(run('Game.sceneContextBlock()'),/三更｜养心殿/);
});

test('帝改期与遣退是两种不同走向；面圣预设不出现上对下招呼',()=>{
  const {run}=fixture();
  const rows=()=>JSON.parse(run('JSON.stringify(sceneCtx.lastOptions.map(x=>x.text))'));
  run("state.protagonist={rank:'正三品宁妃'};sceneCtx={who:'帝',round:1,lines:[{who:'npc',name:'帝',text:'朕前日应了你的事，今日总得有个说法。雁国那趟，眼下走不开。等明年开春，朕若腾出手，带你走一趟。'}]};Game.renderSceneOpts([])");
  assert.deepEqual(rows(),[]);
  run("Game.renderSceneOpts(sceneCtx.lastOptions)");
  assert.deepEqual(rows(),[]);
  run("sceneCtx.round++;sceneCtx.lines.push({who:'me',text:'雁国的莲要等入夏才开。'},{who:'npc',name:'帝',text:'入夏便入夏。章程到了，朕看过再议。你先回去。'});Game.renderSceneOpts([{text:'这章程等会儿再说，不必拘礼，且坐一坐。'},{text:'陛下，等章程看过了，臣妾再来听示下。',evidence:'章程到了'}])");
  assert.equal(rows().length,1);
  assert.match(rows()[0],/再来听示下/);
  assert.ok(rows().every(t=>!/不必拘礼|且坐/.test(t)));
  assert.equal(run("sceneReplyFitsAudience('不必拘礼，且坐一坐。',state,'冯宝林')"),true);
});

test('选项兼容嵌套的证据与 reply 字段；标点按台词分段补齐，动作及已有标点保持',()=>{
  const {run}=fixture();
  assert.equal(run("scenePayloadReplies({options:['这章程何时来'],scene:{options:[{reply:'这章程何时来',evidence:'章程到了再议'}]}})[0].evidence[0]"),'章程到了再议');
  run("UI.isEmperorId=x=>x==='帝'||x==='皇帝';sceneCtx={who:'帝',lines:[]};Game.sayParts(Game.sceneParts({parts:[{type:'act',who:'帝',text:'他搁下朱笔'},{type:'say',who:'帝',text:'朕今日总得给你个说法'},{type:'say',who:'帝',text:'雁国那趟，眼下走不开。'},{type:'say',who:'帝',text:'到时候再议可好'}]}),'帝')");
  assert.equal(run("sceneCtx.lines[0].text"),'（他搁下朱笔）朕今日总得给你个说法。雁国那趟，眼下走不开。到时候再议可好？');
  assert.equal(run("completeNpcSpeech('原话是「明日再议。」')"),'原话是「明日再议。」');
});

test('气泡删去空起手式与同义追问，保留实质内容和原文引语',()=>{
  const {run}=fixture();
  run(`sceneCtx={who:'王贵妃',lines:[]};Game.sayParts(Game.sceneParts({parts:[
    {type:'say',text:'我只问一句。'},
    {type:'say',text:'我来问一句：东边的钥匙还在你手里吗？'},
    {type:'say',text:'是先不答，还是压下来？'},
    {type:'say',text:'我只问一句：那张单子上写的「明早交割」是谁的笔迹？'}
  ]}),'王贵妃');`);
  assert.equal(run('sceneCtx.lines[0].text'),'东边的钥匙还在你手里吗？那张单子上写的「明早交割」是谁的笔迹？');
  assert.equal(run(`trimNpcSpeech('信上写着「我来问一句」。')`),'信上写着「我来问一句」。');
  assert.equal(run(`trimNpcSpeech('我只问一句便走。')`),'我只问一句便走。');
});

test('建议接话删去凑数的问句，已知收件人就做事，真有去向未定则保留问法',()=>{
  const {run}=fixture();
  const options=()=>[...run('sceneCtx.lastOptions.map(o=>o.text)')];
  run(`sceneCtx={who:'王贵妃',round:1,lines:[{who:'npc',text:'这封信，交给宋嬷嬷了。信封须留在案上。'}]};
    Game.renderSceneOpts([
      {text:'这封信，是递给谁？',evidence:'这封信，交给宋嬷嬷了'},
      {text:'是先不答，还是压下来？',evidence:'信封须留在案上'},
      {text:'我来问一句。',evidence:'信封须留在案上'},
      {text:'（把信封留在案上）',evidence:'信封须留在案上'}
    ]);`);
  assert.deepEqual(options(),['（把信封留在案上）']);
  run(`sceneCtx.lines.push({who:'me',text:'（把信封留在案上）'},
    {who:'npc',text:'这封信明日要送出去，收信的人还没定。'});
    Game.renderSceneOpts([
      {text:'我只问一句：这封信要递给谁？',evidence:'这封信明日要送出去'},
      {text:'这个，是递给谁？',evidence:'这封信明日要送出去'}
    ]);`);
  assert.deepEqual(options(),['我只问一句：这封信要递给谁？']);
});

test('短邀约可以自然回答，但模型缺项时前端也不补台词',()=>{
  const {run}=fixture();
  run(`sceneCtx={who:'韦选侍',lines:[{who:'npc',text:'同去？'}]};`);
  assert.ok(run(`groundedSceneReply({text:'我愿意。',evidence:'同去？'},sceneReplyEvidence(state,sceneCtx))`));
  assert.ok(!run(`groundedSceneReply({text:'今夜去祠堂查账。',evidence:'同去？'},sceneReplyEvidence(state,sceneCtx))`));
  run('Game.renderSceneOpts([])');
  assert.deepEqual([...run('sceneCtx.lastOptions.map(o=>o.text)')],[]);
});

test('只有当轮原话支持时才重提没选过的建议，玩家已经说过的不会重现',()=>{
  const {run}=fixture();
  run(`const invitation={text:'我愿意。',evidence:'可愿陪我走一趟'};
    sceneCtx={who:'韦选侍',offered:['我愿意。'],lines:[
      {who:'npc',text:'可愿陪我走一趟？'},
      {who:'me',text:'（放下茶盏）'},
      {who:'npc',text:'可愿陪我走一趟？今夜风和。'}
    ]};Game.renderSceneOpts([invitation]);`);
  assert.equal(run('sceneCtx.lastOptions[0]?.text'),'我愿意。');
  run(`sceneCtx.lines.push({who:'me',text:'（起身）'},{who:'npc',text:'我改日再来。'});Game.renderSceneOpts([invitation]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),0);
  run(`sceneCtx.lines.push({who:'me',text:'我愿意。'},{who:'npc',text:'可愿陪我走一趟？今夜风和。'});Game.renderSceneOpts([invitation]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),0);
});

test('兼容旧选项字段的 JSON 字符串',()=>{
  const {run}=fixture();
  run(readFileSync('js/model.js','utf8'));
  assert.equal(run(`parseSceneReplies(JSON.stringify({options:JSON.stringify({text:'拿来吧。',evidence:'此物'})}))[0].text`),'拿来吧。');
});

test('眼线优先获得一个既有近况名额；没见闻或安插前的事不造回报',()=>{
  const {run}=fixture();
  run("UI.isEmperorId=()=>false;state.turn=12;state.time={year:7,month:8,xun:'上旬'};state.protagonist={rank:'妃'};state.npcs={'冯贤妃':{rank:'贤妃'},'王贵妃':{rank:'贵妃',spy:{active:true,since:11,risk:6},lifeArc:{observed:'安插前发生的事。',observedTurn:11}},'陆嫔':{rank:'嫔',lifeArc:{next:'有话要说'}}};npcLifePrepare()");
  assert.equal(run('state.npcLife.slots[0]'),'王贵妃');
  assert.ok(run('state.npcLife.slots.length<=2'));
  run("recordNpcLifeSpies(true)");
  assert.equal(run("npcSpyStatus(state,state.npcs['王贵妃'].spy)"),'本旬暂无新见闻');
  assert.equal(run("state.npcs['王贵妃'].spy.lastText"),undefined);
  run("state.npcs['王贵妃'].lifeArc={observed:'王贵妃已着人把借来的绣样还了。',observedTurn:12};recordNpcActivity('王贵妃','王贵妃已着人把借来的绣样还了。','亲见');recordNpcLifeSpies();recordNpcLifeSpies();");
  assert.equal(run("npcSpyStatus(state,state.npcs['王贵妃'].spy)"),'本旬已回报');
  assert.equal(run("Object.values(state.npcs['王贵妃'].activityByXun)[0].length"),1);
  assert.match(run("Object.values(state.npcs['王贵妃'].activityByXun)[0][0].sources.join()"),/亲见.*眼线/);
  assert.equal(run("npcLifeReadyNews().filter(x=>x.kind==='眼线/见闻').length"),1);
});

test('晚晴收下薄荷凉糕：赠礼好感和融洽偶遇分开，同场陈旧绝对值不覆盖赠礼',()=>{
  const {run}=fixture();
  run("UI.isEmperorId=()=>false;UI.updateStatusbar=()=>{};state.npcs={晚晴:{name:'晚晴',rank:'宫女'}};state.relationships={晚晴:{type:'好感',value:10}};state.inventory=[{name:'薄荷凉糕',count:1}];consumeInventoryRef=it=>{state.inventory=[];return true};flushAcquired=()=>{};applyDossier=()=>{};applyPatch=patch=>{let v=patch['relationships.晚晴.value'];if(v!=null)relSetNum('晚晴',v)};const item=state.inventory[0];sceneCtx={who:'晚晴',round:2,brief:{kind:'encounter',opponent:'晚晴'},lines:[{who:'me',text:'辛苦了，吃点东西吧。'}]};checkedGift({narrative:'',itemOutcome:'gifted',scene:{parts:[{who:'晚晴',type:'say',text:'娘娘费心。这凉糕奴婢收着。'}]}},{item,who:'晚晴',intentText:'辛苦了，吃点东西吧。',canTransfer:true});");
  assert.equal(run("relNumOf('晚晴')"),11);
  assert.equal(run('sceneCtx.gifts[0].delta'),1);
  assert.equal(run("calls.find(x=>typeof x==='string'&&x.includes('赠礼'))"),'赠礼 · 晚晴收下「薄荷凉糕」×1｜好感 +1');
  run("sceneCtx.lines.push({who:'me',listener:'晚晴',text:'趁凉快聊聊天吧。'},{who:'npc',name:'晚晴',text:'今日倒有些趣事。'});const ending={dialogueFacts:[{kind:'rapport',action:'garden',result:'cordial',independent:true,stage:'done',effective:true,basis:'L3',line:'L4'}],statePatch:{'relationships.晚晴.value':11}};bindDialogueEvidence(ending,Game.sceneItemReviewRows(sceneCtx));reviewedDialoguePayloads.add(ending);settleGardenRapport(ending,sceneCtx);applyPatch(ending.statePatch)");
  assert.equal(run("relNumOf('晚晴')"),12);
  run("const rude={gardenRapport:'strained',statePatch:{'relationships.晚晴.value':10}};settleGardenRapport(rude,sceneCtx);applyPatch(rude.statePatch)");
  assert.equal(run("relNumOf('晚晴')"),10);
});

test('物品只预填拿出，发送时用玩家编辑后的原文',()=>{
  const {run,get}=fixture();
  run(`phase='EVENT_CHOICE';sceneCtx={who:'晚晴',lines:[]};
    state.inventory=[{name:'薄荷凉糕',count:1}];npcSexOf=()=> 'f';giftAllowed=()=>true;UI.isEmperorId=()=>false;
    Game.giftItem(0);`);
  assert.equal(get('#chatInput').value,'（拿出「薄荷凉糕」）');
  assert.equal(run('calls.length'),0);
  get('#chatInput').value='（拿出「薄荷凉糕」给她看看）这是新学的做法。';
  run('Game.sceneCustom()');
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('calls[0]'),'（拿出「薄荷凉糕」给她看看）这是新学的做法。');
  assert.equal(run('calls[1][6].intentText'),run('calls[0]'));
  assert.match(run('calls[1][0]'),/不得替她加上递出、献礼/);
});

test('行囊按模型的最终判定扣一件，展示、拒收与未提交成功时保留',()=>{
  for(const [outcome,intentText,expected] of [
    ['show','拿来给你瞧瞧。',2],
    ['gift_retained','这是送给陛下的。',2],
    ['gifted','闲时写的，留在陛下案头吧。',1],
    ['delivered','有劳替我送去入库。',1],
    ['delivery_retained','有劳替我送去入库。',2],
    ['none','今日天气好。',2],
  ]){
    const {run}=fixture();
    run(`state.inventory=[{name:'薄荷凉糕',count:2}];
      state.npcs={晚晴:{name:'晚晴',rank:'宫女'}};state.relationships={晚晴:{type:'好感',value:10}};
      sceneCtx={who:'晚晴',lines:[]};UI.isEmperorId=()=>false;flushAcquired=()=>{};applyDossier=()=>{};
      consumeInventoryRef=it=>{it.count--;return true};applyPatch=patch=>{calls.push(patch)};
      checkedGift({giftReception:'warm',itemOutcome:${JSON.stringify(outcome)},
        scene:{parts:[{type:'say',who:'晚晴',text:'奴婢知道了。'}]},
        statePatch:{'inventory.add':[{name:'薄荷凉糕',count:-1}],'inventory.0.count':0}},
        {item:state.inventory[0],who:'晚晴',intentText:${JSON.stringify(intentText)},canTransfer:true});`);
    assert.equal(run('state.inventory[0].count'),expected);
    assert.equal(run("relNumOf('晚晴')"),outcome==='gifted'?11:10);
    assert.ok(run("!calls.some(x=>x&&typeof x==='object'&&(Object.hasOwn(x,'inventory.0.count')||x['inventory.add']?.length))"));
  }
});
test('冯贤妃拿披香殿递话设条件，不再从关键词生成接话',()=>{
  const {run,get}=fixture();
  run(`state.protagonist={name:'闻人令仪',rank:'从二品贤妃',attributes:{忌惮:65}};
    state.npcs={'冯贤妃':{name:'冯贤妃',rank:'从二品贤妃'}};
    UI.isEmperorId=()=>false;
    sceneCtx={who:'冯贤妃',lines:[
      {who:'me',text:'娘娘如今位份不比我高，何谈替我截下。'},
      {who:'npc',name:'冯贤妃',text:'位份是不比你高。可披香殿那边肯听我一句话，不肯听你的。我拿这句话出去，是替你担着。你把门路说清，我今晚就去。说不清，这我就走，明日披香殿问到你头上，别怨没人替你递过话。'}]};
    Game.renderSceneOpts([]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),0);
  assert.match(get('#chatOpts').innerHTML,/chatMiaoTrigger/);
  assert.equal(run('calls.length'),0);
});

test('同阶熟人且畏惧主控时，已埋但未发动的普通暗流自行收手',()=>{
  const {run}=fixture();
  run(`state.turn=12;state.protagonist={rank:'从二品贤妃',attributes:{忌惮:58}};
    state.npcs={'冯贤妃':{name:'冯贤妃',rank:'从二品贤妃'}};
    state.relationships={'冯贤妃':{type:'好感',value:30}};
    state.plots=[{id:'old',title:'旧信',note:'原指控已处理',stage:'已兑现'},{id:'hold',stage:'进行中'}];
    state.schemes=[{id:'hold',who:'冯贤妃',stage:'布子',clueAt:10,fireAt:12,method:'rumor'}];
    guardOn=()=>false;`);
  assert.match(run("sceneConflictContinuity(state,'冯贤妃')"),/没有足够理由当面.*旧信：原指控已处理/s);
  assert.equal(run('adjudicateSchemes(12).fire.length'),0);
  assert.equal(run('state.schemes[0].result'),'stood-down');
  assert.equal(run('state.plots[1].stage'),'已作废');
  assert.equal(run("state.relationships['冯贤妃'].value"),30);
  run("state.schemes=[{id:'true',who:'冯贤妃',mainLine:true,stage:'布子',clueAt:10,fireAt:12,method:'rumor',clues:['已有实证']}];");
  assert.equal(run('adjudicateSchemes(12).fire.length'),1);
});

test('普通暗流不会换人复用进行中或近四旬用过的同一手段',()=>{
  const {run}=fixture();
  run(`state.turn=12;state.protagonist={rank:'从二品贤妃'};guardOn=()=>false;
    state.schemes=[{who:'王贵妃',method:'frame',stage:'布子'},
      {who:'陆嫔',method:'rumor',done:true,resolvedTurn:9},
      {who:'郑昭仪',method:'steal',done:true,resolvedTurn:11}];`);
  assert.equal(run('schemeMethodFor(state).id'),'divide');
  run("state.schemes.push({who:'另一人',method:'divide',stage:'发难'})");
  assert.equal(run('schemeMethodFor(state)'),null);
});
test('墨妙斋题款独立保存；原文带引号和换行也不被截成通用形貌',()=>{
  const {run}=fixture();
  const title='折梅问春：「可归？」\n雪深，且待来日。';
  run(`state.protagonist={name:'沈明月',skills:{书法:80},attributes:{才华:60}};
    sceneCtx={who:'帝',lines:[]};UI.isEmperorId=()=>true;
    var work=studioMake(state,{type:'字',form:'xiaokai',paper:'jia',energy:30,title:${JSON.stringify(title)}}).item;
    var oldWork={...work};delete oldWork.inscription;`);
  assert.equal(run('work.inscription'),title);
  assert.equal(run('studioInscriptionOf(oldWork)'),title);
  assert.equal(run("studioInscriptionOf({name:'食盒',description:'题款：「未授权」。用的是木。'})"),'');
  for(const which of ['work','oldWork']){
    const prompt=run(`Game.giftMsg(${which},'帝','方才写了小诗，是……送给陛下的。',true)`);
    assert.ok(prompt.includes(`【作品题款·玩家亲笔原文】${JSON.stringify(title)}`));
    assert.equal(prompt.split(JSON.stringify(title)).length,2);
    assert.match(prompt,/纸墨：佳纸良墨/);
    assert.match(prompt,/先辨主控意图，再演对方回应/);
    assert.match(prompt,/不能因对方没收下就改判为展示/);
    assert.match(prompt,/只端详或暂未答应都填 gift_retained/);
    assert.match(prompt,/若对方读到它、且内容是玩家此举的重点/);
    assert.match(prompt,/是……送给陛下的/);
  }
});

test('普通物品不添题款，展示和托人转送明确不当赠礼，禁物不能收下',()=>{
  const {run}=fixture();
  const prompt=run(`UI.isEmperorId=()=>false;Game.giftMsg({name:'绣样'},'晚晴','拿来给你看看。',false)`);
  assert.doesNotMatch(prompt,/作品题款/);
  assert.match(prompt,/明言不送，只是展示/);
  assert.match(prompt,/托人转送、归还、作为凭物或交差是交付/);
  assert.match(prompt,/不得填 gifted \/ delivered/);
  assert.match(prompt,/不因为碰过物品就加关系/);
});

test('襁褓皇嗣不替大人说份例，保留动作及已经在场的乳母原话',()=>{
  const {run}=fixture();
  run(`const baby='陆令姜';
    state.turn=60;state.heirs=[{name:baby,birthTurn:55,age:9}];
    state.npcs[baby]={name:baby,rank:'皇嗣',age:9,known:true};
    state.npcs.宋嬷嬷={name:'宋嬷嬷',rank:'乳母',known:true};
    sceneCtx={who:baby,lines:[]};
    var bad='娘娘，尚服局这回的料子分得不匀，母妃那处短了一截。';
    Game.sayParts(Game.sceneParts({who:baby,parts:[
      {type:'act',who:baby,text:'被乳母抱着挨到席边，小手攥着一角料子'},
      {type:'say',who:baby,text:bad},
      {type:'say',text:bad},
      {type:'say',who:'宋嬷嬷',text:'这孩子攥着料角不肯松手。'}
    ]}),baby);`);
  assert.equal(run("sceneCtx.lines.filter(l=>l.name===baby).map(l=>l.text).join('')"),
    '（被乳母抱着挨到席边，小手攥着一角料子）');
  assert.match(run("sceneCtx.lines.find(l=>l.name==='宋嬷嬷').text"),/不肯松手/);
  assert.doesNotMatch(run('JSON.stringify(sceneCtx.lines)'),/尚服局|短了一截/);
  run(`sceneCtx.lines=[];Game.sayLine('（攥住乳母袖口）「'+bad+'」',baby);`);
  assert.equal(run('sceneCtx.lines[0].text'),'（攥住乳母袖口）');
  assert.doesNotMatch(run('JSON.stringify(sceneCtx.lines)'),/尚服局/);
  assert.equal(run("heirMaySay(state,'宋嬷嬷',bad)"),true);
  run('state.turn=130;');
  assert.equal(run("heirMaySay(state,baby,'我想捉蝴蝶。')"),true);
  assert.equal(run('heirMaySay(state,baby,bad)'),false);
  run('state.turn=205;');
  assert.equal(run('heirMaySay(state,baby,bad)'),true);
});

test('七夕席间献艺：带引号的宴名保持为完整旁白，不冒作太后台词',()=>{
  const {run}=fixture();
  const rows=run(`(()=>{
    phase='EVENT_CHOICE';
    sceneCtx={who:'太后',banquet:{name:'七夕乞巧宴'},lines:[],lastOptions:[]};
    state.time={m:7,x:'上旬'};
    state.energy=100;
    state.protagonist={name:'段清如',skills:{歌:100},attributes:{}};
    UI.isEmperorId=()=>false;
    festivalOf=()=>({name:'七夕乞巧宴',scale:'常宴'});
    Game.sendSceneAct=()=>{};
    Game.renderSceneOpts=()=>{};
    ensureXunBook=()=>({});
    chronicleAdd=()=>{};
    longBuffAfterGains=()=>{};
    const bubbles=[];
    Game.bubble=(kind,name,text)=>bubbles.push({kind,name,text});
    Math.random=()=>0;
    Game.festPerform('歌',null,'');
    return JSON.stringify({bubbles,lines:sceneCtx.lines});
  })()`);
  const {bubbles,lines}=JSON.parse(rows);
  const expected='你在「七夕乞巧宴」上起身唱了一支。起势时席间还有低语，到一半便静了；收势后上首先有人击节，随后满席附和。这一回，你露了脸。';
  assert.deepEqual(bubbles.map(row=>row.kind),['narr','sys']);
  assert.equal(bubbles[0].text,expected);
  assert.match(bubbles[1].text,/席间献艺.*大放异彩/);
  assert.deepEqual(lines,[{who:'narr',text:expected}]);
});

test('没有具名管事的旧档，职名主持也要回避原告，可改呈御前，有效判词只结一次',()=>{
  const {run}=fixture();
  run(`let opening;
    Game.openScene=(p,opts)=>{opening=p;sceneCtx={who:p.scene.who,supplyHearing:opts.supplyHearing,lines:[]}};
    const sc=state.schemes[0];sc.who='内务府管事';
    Game.openSupplyHearing(sc,'clear',SUPPLY_HEARING_ROUTES.clear);`);
  assert.equal(run('sceneCtx.who'),'皇帝');
  run("sc.who='王贵妃';Game.openSupplyHearing(sc,'clear',SUPPLY_HEARING_ROUTES.clear)");
  assert.equal(run('sceneCtx.who'),'内务府管事');
  assert.equal(run('strategyScene(state,sceneCtx)?.主持人'),'内务府管事');
  run(`sceneCtx.lines=[{who:'me',text:'副册押记不同，请撤掉指控。'}];
    const verdict={supplyVerdict:{caseId:'case1',action:'clear',stage:'done',success:true,effective:true,
      reason:'两册押记不合',evidence:[{kind:'ledger',line:'L1',applied:true}]}};
    Game.finishSupplyHearing(verdict);Game.finishSupplyHearing(verdict)`);
  assert.equal(run('calls.filter(x=>x==="clear").length'),1);
  assert.equal(run('state.palaceOffice'),undefined);
});

test('对证按真实取证进度分层，旧值、提前到件和无签证的存根都不能指认幕后人',()=>{
  const {run}=fixture();
  run(`const sc=state.schemes[0];sc.who='王贵妃';const c=sc.supply;
    const can=action=>supplyHearingRoute(sc,action,5,5);
    const info=()=>strategyScene(state,{who:'管事',supplyHearing:{id:sc.id,action:'clear',host:'管事'}})`);
  assert.equal(run("c.ledger='否';can('clear')"),null);
  assert.equal(run("c.ledger=true;c.witness='待签';can('peace')"),null);
  assert.doesNotMatch(run('info().已核凭据'),/王贵妃|签字作证/);
  assert.equal(run("c.witness=true;c.orderDue=6;can('expose')"),null);
  assert.doesNotMatch(run('info().已核凭据'),/王贵妃/);
  assert.equal(run("c.orderDue=5;c.order='未验';can('expose')"),null);
  assert.ok(run("c.order=true;can('expose')"));
  assert.match(run('info().已核凭据'),/王贵妃/);
});

test('职名有两个候选时不猜人。已经开场不能改成另一条路线，亦不能中途换主持人',()=>{
  const {run}=fixture();
  run(`Game.openScene=(p,o)=>sceneCtx={who:p.scene.who,supplyHearing:o.supplyHearing,lines:[]};
    const sc=state.schemes[0];sc.who='王贵妃';
    state.npcs.甲={name:'内务府管事'};state.npcs.乙={name:'内务府管事'};
    Game.openSupplyHearing(sc,'clear',SUPPLY_HEARING_ROUTES.clear)`);
  assert.equal(run('sceneCtx.who'),'皇帝');
  assert.equal(run("sceneCtx.supplyHearing.action='peace';strategyScene(state,sceneCtx)"),null);
  assert.equal(run("sceneCtx.supplyHearing.action='clear';sceneCtx.who=sceneCtx.supplyHearing.host='甲';strategyScene(state,sceneCtx)"),null);
});

test('已交割赠礼不再叠加回包关系分，且同场已交之物不再重复立下送礼约定',()=>{
  const {run}=fixture();
  run(`state.relationships={王贵妃:{type:'好感',value:20},皇帝键:{type:'宠爱',value:30}};
    state.npcs.皇帝={name:'皇帝',realName:'周景明'};
    state.world={emperor:{name:'周景明'}};
    state.pending=[];
    state.inventory=[{name:'桂花糕',count:1,kind:'食物'}];
    const item=state.inventory[0];
    let deltaCalls=0;
    const origWithDeltas=withDeltas;
    withDeltas=fn=>{deltaCalls++;return origWithDeltas(fn)};
    const p={itemOutcome:'show',scene:{who:'王贵妃',parts:[{type:'say',who:'王贵妃',text:'多谢。'}]},
      statePatch:{relationships:{王贵妃:50}}};
    // 模拟正常对话场景：回包虽标 itemOutcome:'show'，但独立复核已实际完成赠礼交割，不得再叠加回包关系分
    sceneCtx={who:'王贵妃',round:1,lines:[{who:'me',listener:'王贵妃',text:'送给王贵妃'},{who:'npc',name:'王贵妃',text:'多谢。'}]};
    state.npcMeets={王贵妃:5};
    sceneCtx.itemSelections=[{who:'王贵妃',item,intentText:'送给王贵妃',basis:0,canTransfer:true}];
    const rows=Game.sceneItemReviewRows(sceneCtx),items=Game.sceneItemCandidates(sceneCtx,rows);
    p.sceneItemTransfers=[{id:'I1',item:item.name,stage:'done',action:'handover',sender:'player',recipient:'王贵妃',gift:true,basis:'L1',line:'L2',count:1}];
    reviewedDialoguePayloads.add(p);
    const posted=Game.settleSceneItemReview(p,sceneCtx,items,rows);
    if(posted.length!==1)throw new Error('expected gift transfer to post');
    Game._giftResolve(p,{who:'王贵妃',item,intentText:'送给王贵妃'},posted);
    const afterGift=state.relationships.王贵妃.value;
    // 同场已经给过（即使 g.who 存的是关系键而非原 key），不再立送礼约定
    sceneCtx.gifts=[{removed:true,who:'皇帝键',recipient:'皇帝',name:'桂花糕'}];
    const dup=dialogueGiftPromises(state,sceneCtx,[{stage:'promised',effective:true,asset:'item',direction:'give',npc:'皇帝',item:'桂花糕',line:'L1',quote:'日后送桂花糕'}],
      [{type:'player',listener:'皇帝',text:'日后送桂花糕'},{type:'say',who:'皇帝',text:'好。'}]);
    const prevDelta=deltaCalls;
    state.npcTastes={王贵妃:{values:{food:'甜口',color:'月白',style:'素净'},discovered:[]}};
    const tasteBefore=state.relationships.王贵妃.value;
    const tasteGain=grantNpcTasteGift('王贵妃',{name:'桂花糕',kind:'食物',tasteTags:['甜口']});`);
  assert.equal(run('afterGift'),21);
  assert.equal(run('dup.length'),0);
  assert.equal(run('deltaCalls>prevDelta'),true);
  assert.equal(run('tasteGain'),1);
  assert.equal(run('state.relationships.王贵妃.value'),run('tasteBefore+1'));
});
