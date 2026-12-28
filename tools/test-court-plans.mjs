import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const files=['content','rules','storage','model','ui','game'];
const scripts=files.map(f=>new vm.Script(readFileSync('js/'+f+'.js','utf8'),{filename:f+'.js'}));

function game(){
  const nodes=new Map();
  const $=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',style:{},
      classList:{contains:()=>false,add(){},remove(){}},focus(){},insertAdjacentHTML(_,html){this.innerHTML+=html}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({console:{...console},window:{addEventListener(){}},setTimeout(){},navigator:{},
    location:{search:'',hostname:'dev.hongqiangyin-preview.pages.dev'},localStorage:{getItem(){},setItem(){}},$,
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:$,querySelectorAll:()=>[],getElementById:$}});
  for(const script of scripts)script.runInContext(ctx);
  const run=js=>vm.runInContext(js,ctx);
  run(SETUP);
  return run;
}
// 合成档。下文用几组不在游戏中的回包，保持人物、数值和掷点相同，只换模型提出的手段。
const SETUP=String.raw`
  const npc=(name,rank,favor,fear,faction,traits,ties={})=>({name,rank:rankWithGrade(rank),profile:{traits},
    favor,fear,faction,known:true,lifeArc:{ties}});
  const A='祁妃',B='葛贵人',W='桑嫔';
  state={turn:1,time:{year:1,month:3,xun:'上旬'},energy:100,system:{},world:{residence:'镜湖轩'},
    protagonist:{rank:'嫔',name:'疏月',attributes:{忌惮:20,体质:60}},
    relationships:{皇帝:{type:'宠爱',value:10},桑嫔:{type:'好感',value:76}},
    npcs:{祁妃:npc(A,'妃',42,55,'西宫',['执拗'],{葛贵人:-25}),葛贵人:npc(B,'贵人',91,60,'东宫',['刚直'],{祁妃:-25}),
      桑嫔:npc(W,'嫔',18,40,'东宫',['怯懦'],{葛贵人:5})},
    schemes:[],plots:[],pending:[],factions:[],npcMeets:{桑嫔:7},
    secrets:[{id:'S1',kind:'把柄',who:A,text:'她私下留着生辰帖，北仓雪案中那份真迹从未送出',used:false,learned:false}]};
  state.npcs[A].lifeArc.office='宴仪协理';
  Math.random=()=>0.1;
  UI.markHtml=t=>t;UI.hideBusy=UI.showBusy=UI.flashDeltas=UI.updateStatusbar=()=>{};
  syncActionState=()=>{};saveActionProgress=()=>{};persistCurrent=()=>true;
  loadSettings=()=>({apiKey:'mock'});Game.seekPromotion=()=>{};
  const act=(text,listener)=>commitCourtMove(planCourtMove(text,listener));
  const read=()=>npcLifeReadNews(npcLifeReadyNews());
  const latest=()=>courtCurrents().at(-1);
  const facts=(who=B)=>Object.values(state.npcs[who].activityByXun||{}).flat().filter(x=>x.storyKey);
  function prepare(){
    const before=xunSerial(state.time);state.turn++;state.time=advanceTime(state.time);paceRememberDate(state,before);
    tickCourtRivalCase();npcLifePrepare();
  }
  const base={who:A,target:B,move:'设局',stake:'北军遗孤能否保住学籍',item:'赤缎保结',
    why:'借军中旧部之力保住宴仪协理',act:'将对方认领的孤儿名字挪到逃军一栏',
    seen:'兵部递回赤缎保结，要两宫重新报出孩子的姓名',sign:'赤缎背面有两道针孔',next:'逼她自己撤名'};
  const ally={...base,move:'结盟',stake:'新建藏史楼的掌钥权',item:'铜鱼符',
    why:'要把修史的人留在自己这一边',act:'带着铜鱼符登门，请经手人联名保举女史',
    seen:'铜鱼符被放在两宫之间，谁也没有先伸手',sign:'鱼尾刻着半个春字',next:'请同系的人一同面陈'};
  const answer={...base,who:B,target:A,move:'取证',act:'取出原件对光拓下两个针孔',seen:'当庭把赤缎保结对着日光看了一遍',
    why:'要保全那几个孩子的学籍',next:'请御前验看'};
  const appeal={...answer,move:'告发',act:'把查到的两道针孔和宫中存样一起呈告',seen:'将赤缎保结裹上素绢，送到御前'};
  const hazard={...base,move:'逼险',act:'扣下保结逼她冒雪赶到封冻的河边对质',seen:'赤缎保结挂上冰凌，随行人喊着要请太医'};
  const staged=(proposal,channel='旬首')=>{courtPlanRequest(channel);npcLifeStage([],proposal);npcLifeResolve()};
  function step(proposal,heard=true){
    prepare();staged(proposal);if(heard)read();return latest()?.trail.at(-1);
  }
  const ask=(who=W)=>courtPrivateCue(who,'那份赤缎保结呢？');
  const say=cue=>hearCourtCue(cue,[{who:'npc',name:W,text:cue.row.tip.line}]);
  function refresh(){state=normalizeState(JSON.parse(JSON.stringify(state)))}
  function live(){
    step(base);step(answer);step(hazard);
  }
`;
test('同档同人，模型写两桩全新利害、手段、经手痕迹。旧案不会按旬数触发',()=>{
  for(const [plan,item] of [['base','赤缎保结'],['ally','铜鱼符']]){
    const r=game();
    r('prepare()');
    assert.ok(!r('latest()'));
    const prompt=r('courtPlanRequest("旬首")');
    assert.match(prompt,/祁妃对葛贵人/);
    assert.match(prompt,/生辰帖/);
    assert.doesNotMatch(prompt,/北仓雪案|赤缎保结|铜鱼符|请印书|宫门钥牌/);
    assert.equal(r('courtPlanRequest("近况")'),'');
    r('npcLifeStage([], '+plan+');npcLifeStage([],{});');
    assert.ok(!r('latest()'));
    r('npcLifeResolve();npcLifeResolve()');
    assert.equal(r('latest().item'),item);
    assert.equal(r('latest().trail.length'),1);
    assert.equal(r('latest().trail[0].source'),'谋划');
    assert.equal(r('latest().trail[0].act'),r(plan+'.act'));
    assert.equal(r('latest().trail[0].tip.who'),'桑嫔');
    assert.equal(r('facts().length'),0);
    assert.match(r('UI.sheetPreviewLedger()'),/模型谋划/);
    assert.ok(!r('JSON.stringify(compactState(state)).includes('+plan+'.why)'));
    const before=r('JSON.stringify(state)');
    r('UI.showPalaceNews(npcLifeReadyNews());UI.sheetPreviewLedger()');
    assert.equal(r('JSON.stringify(state)'),before);
    assert.ok(!r('$("#palaceNewsBody").innerHTML.includes('+plan+'.sign)'));
    assert.equal(r('openCourtLead()'),undefined);
    r('read();read();refresh()');
    assert.equal(r('facts().length'),1);
    assert.equal(r('facts()[0].subject'),item);
    assert.ok(r('planCourtMove(openCourtLead().example)'));
    assert.equal(r('!!latest().ally'),plan==='ally');
  }
  const r=game();
  r('for(let i=0;i<15;i++){state.turn++;tickCourtRivalCase()}');
  assert.equal(r('courtCurrents().length'),0);
});

test('模型能根据上旬事实换人反击，只有经手人的真话入档；取证、告发与定罪分开',()=>{
  const r=game();
  r('step(base)');
  const prompt=r('courtCueBrief(ask())');
  assert.match(prompt,/赤缎保结/);
  assert.doesNotMatch(prompt,/宴仪|逃军|请印书/);
  r('var tip=ask()');
  assert.equal(r('hearCourtCue(tip,[{who:"npc",name:A,text:tip.row.tip.line}])'),false);
  assert.equal(r('say(tip)'),true);
  assert.equal(r('say(tip)'),false);
  const get='facts().filter(x=>x.storyKey.endsWith("/trace-0"))';
  assert.equal(r(get+'[0].source'),'传闻');
  r('prepare()');
  assert.match(r('courtPlanRequest("旬首")'),/逃军|孤儿/);
  r('npcLifeStage([],answer);npcLifeResolve();read()');
  assert.equal(r('latest().trail.at(-1).by'),'葛贵人');
  assert.equal(r('latest().traces[0].checked'),true);
  assert.equal(r(get+'[0].proof'),false);
  assert.match(r('courtCueBrief(ask())'),/上次本人/);
  assert.equal(r('say(ask())'),true);
  assert.equal(r(get+'.length'),1);
  assert.ok(r(get+'[0].corrected'));
  assert.match(r(get+'[0].earlier'),/听一起收件/);
  r('step(appeal)');
  assert.equal(r('facts().find(x=>x.claim).claim'),'指控待核');
  assert.equal(r('state.npcs[A].favor'),42);
  r('refresh();step(null,false)');
  assert.equal(r('latest().trail.at(-1).title'),'失势');
  assert.equal(r('facts().find(x=>x.claim).claim'),'指控待核');
  assert.equal(r('state.npcs[A].favor'),32);
  r('read();refresh();tickCourtRivalCase();npcLifeResolve()');
  assert.equal(r('facts().find(x=>x.claim).claim'),'指控已查实');
  assert.equal(r('state.npcs[A].favor'),32);
  assert.equal(r('state.npcs[A].lifeArc.office'),undefined);
  assert.equal(r('state.npcs[A].courtOfficeBar'),true);
  assert.match(r('UI.sheetNpcDetail(B)'),/逃军/);
});

test('保守、越权、复读和格式乱掉都不再追问模型；空回包也能持续行动并及时收场',()=>{
  for(const raw of ['null','[]','{...base,act:"决定再等等，先按兵不动"}','{...base,dead:true}',
    '{...base,act:"呈交证据，皇帝下旨把人打入冷宫"}','{...base,move:"告发"}',
    '{...base,target:"太后"}','{...base,who:A,target:A}','{...base,act:"派不在场的李妃传话"}',
    '{...base,act:"<b>藏起了册子</b>"}','{...base,stake:"为了今日份例"}']){
    const r=game();
    r('step('+raw+')');
    assert.equal(r('latest().trail[0].source'),'局势',raw);
    assert.ok(!r('state.npcs[B].dead||state.npcs[B].courtOfficeBar'));
    assert.doesNotMatch(r('JSON.stringify(latest())'),/打入冷宫|<b>|李妃/);
    r('var story=latest();for(let i=0;i<11&&!story.closed;i++)step(null)');
    assert.ok(r('story.closed&&story.closed<=story.started+10'));
    assert.ok(r('story.trail.every((x,i)=>!i||x.turn>story.trail[i-1].turn)'));
  }
  const r=game();
  r('step(base);step({...base,move:"争取"})');
  assert.match(r('latest().trail.at(-1).fallback'),/重复/);
});

test('未读前不可出手，否定、转述与打算不执行，能给任一方递话，已读后可封存或毁去新物件',()=>{
  for(const target of ['祁妃','葛贵人']){
    const r=game();
    r('step(base,false)');
    assert.equal(r('act("撕掉赤缎保结")'),'');
    r('read()');
    for(const text of ['别让她烧掉赤缎保结','如果我撕掉赤缎保结呢','准备封存赤缎保结','有人说她动过赤缎保结的手脚','我不想请桑嫔为赤缎保结作证','封存旧名册','给桑嫔递话，小心赤缎保结','请她来解释赤缎保结']){
      assert.equal(r('act('+JSON.stringify(text)+')'),'',text);
    }
    assert.match(r('act("给'+target+'递话，小心赤缎保结有诈")'),/收到/);
    assert.equal(r('latest().moves.warn'),target);
    assert.match(r('UI.focusCostLabel("封存赤缎保结")'),/封存凭据/);
    assert.ok(!r('latest().moves.protect'));
    const prompt=r('prepare();courtPlanRequest("旬首")');
    assert.match(prompt,/收到你对赤缎保结的警告/);
    r('npcLifeStage([],answer);npcLifeResolve();read()');
    assert.match(r('act("把赤缎保结封好，别让人烧了")'),/签押/);
    assert.ok(!r('latest().moves.destroy'));
    assert.match(r('act("掉包赤缎保结")'),/指认/);
    assert.equal(r('act("把赤缎保结动手脚")'),'');
    assert.equal(r('mlFavor(state)'),2);
    assert.equal(r('state.protagonist.attributes.忌惮'),15);
    r('step(appeal);step()');
    assert.equal(r('latest().trail.at(-1).title'),'失势');
    assert.match(r('latest().trail.at(-1).notice'),/你封存/);
  }
  const r=game();
  r('step(base);step(answer);step(appeal);var late=planCourtMove("封存赤缎保结")');
  assert.match(r('act("把赤缎保结偷换掉")'),/无法对验/);
  assert.equal(r('commitCourtMove(late)'),'');
  r('step()');
  assert.equal(r('latest().trail.at(-1).title'),'悬案');
  assert.equal(r('facts().find(e=>e.claim).claim'),'指控未坐实');
  assert.equal(r('state.npcs[A].favor'),42);
});
test('经手人私下能说实情，肯不肯站出来另算，迫她噤声和劝她作证改变裁断',()=>{
  for(const pressure of [true,false]){
    const r=game();
    r('step(base);step(answer);step(appeal);state.npcs[W].fear=15');
    const speech='请为赤缎保结出面作证';
    assert.equal(r('act("'+speech+'",A)'),'');
    r('state.relationships[W].value=28');
    assert.equal(r('act("'+speech+'",W)'),'');
    r('state.relationships[W].value=76');
    const result=pressure?r('act("威胁桑嫔，不许她为赤缎保结作证")'):r('act("'+speech+'",W)');
    assert.match(result,pressure?/不再为/:/答应/);
    r('step()');
    assert.equal(r('latest().proven'),!pressure);
  }
});

test('遇险前要有旧怨和实害。施救、无人相救和同盟救援有不同结果',()=>{
  const first=game();
  first('step(hazard)');
  assert.equal(first('latest().trail[0].source'),'局势');
  assert.ok(!first('latest().hazard'));
  const a=game();
  a('state.npcs[W].faction="";live()');
  assert.equal(a('latest().trail.at(-1).title'),'逼险');
  assert.ok(a('latest().hazard'));
  assert.match(a('openCourtLead().example'),/太医/);
  assert.match(a('act(openCourtLead().example)'),/施救/);
  a('step()');
  assert.ok(!a('state.npcs[B].dead'));
  assert.match(a('latest().trail.at(-1).notice'),/你请来/);
  const rescued=game();
  rescued('live();step()');
  assert.ok(!rescued('state.npcs[B].dead'));
  assert.match(rescued('latest().trail.at(-1).notice'),/桑嫔带人/);
});

test('模型创作的险局接到高宠身故，私访跨读档订正原传闻，封存证物改变追查',()=>{
  for(const save of [true,false]){
    const r=game();
    r('state.npcs[W].faction="";live();step()');
    assert.equal(r('latest().trail.at(-1).title'),'薨逝');
    assert.equal(r('latest().inquest.level'),2);
    assert.ok(r('state.npcs[B].dead'));
    r('step()');
    assert.match(r('latest().trail.at(-1).notice'),/皇帝过问/);
    assert.ok(r('say(ask())'));
    const rumor='facts().filter(e=>e.storyKey.endsWith("trace-2"))';
    assert.equal(r(rumor+'[0].proof'),false);
    assert.ok(!r('JSON.stringify(compactState(state)).includes("针孔")'));
    r(save?'act("封存赤缎保结")':'act("毁掉赤缎保结")');
    r('refresh();step()');
    if(save){
      assert.ok(r('say(ask())'));
      assert.equal(r(rumor+'.length'),1);
      assert.ok(r(rumor+'[0].proof&&'+rumor+'[0].corrected'));
      r('step()');
      assert.equal(r('latest().trail.at(-1).title'),'追查');
      r('step()');
      assert.equal(r('latest().guilty'),'祁妃');
      assert.equal(r('npcStoryExit(state,A)'),'冷宫');
      assert.match(r('latest().trail.at(-1).notice'),/死因仍未查明/);
    }else{
      assert.equal(r('ask()'),undefined);
      r('step()');
      assert.equal(r('latest().trail.at(-1).title'),'悬案');
      assert.equal(r(rumor+'[0].proof'),false);
      assert.ok(!r('npcStoryExit(state,A)'));
    }
  }
});

test('短笺占用三旬一次的预算，接口失败不重发；借旬首或人物近况不占这个预算',async()=>{
  const r=game();
  r(`
    const calls=[]; let complete;
    callModel=async(text,opts)=>{
      calls.push(opts);throw new Error('offline');
    };
    Game._endXunOpening=()=>{npcLifeResolve();read();complete();return true};
    const short=()=>new Promise(done=>{complete=done;Game._runNpcLife()});
    console.warn=()=>{};
    prepare();
  `);
  await r('short()');
  assert.equal(r('calls.length'),1);
  assert.ok(r('calls[0].noRetry&&calls[0].privateLife'));
  assert.ok(r('calls[0].maxTokens<=520&&calls[0].timeoutMs<=20000'));
  assert.match(r('calls[0].messages.at(-1).content'),/左方出手，右方承受/);
  assert.match(r('calls[0].messages.at(-1).content'),/"courtPlan":\{"pair":"","stake":"","item":"","news":"","move":"","why":"","act":/);
  assert.doesNotMatch(r('calls[0].messages.at(-1).content'),/疏月|镜湖轩|北仓雪案/);
  assert.equal(r('latest().trail.length'),1);
  assert.equal(r('latest().trail[0].fallback'),'未取得回话');
  r('refresh();prepare()');
  assert.equal(r('courtPlanRequest("短笺")'),'');
  assert.match(r('courtPlanRequest("旬首")'),/已发生/);
  r('npcLifeStage([]);npcLifeResolve();read();prepare()');
  assert.equal(r('courtPlanRequest("短笺")'),'');
  assert.match(r('courtPlanRequest("近况")'),/已发生/);
  assert.equal(r('state.npcLife.lastCourtSolo'),2);
  assert.equal(r('calls.length'),1);
});
test('切档后迟到的提案不能入档，已暂存的提案读档也只执行一次',async()=>{
  const r=game();
  r(`
    let later;
    callModel=()=>new Promise(finish=>{later=finish});
    prepare();Game._runNpcLife();
    refresh();var clean=JSON.stringify(state);
    later(JSON.stringify({narrative:'',statePatch:{courtPlan:base}}));
  `);
  await new Promise(done=>setImmediate(done));
  assert.equal(r('JSON.stringify(state)'),r('clean'));
  r('npcLifeStage([],base);refresh();npcLifeResolve();refresh();npcLifeResolve()');
  assert.equal(r('latest().item'),'赤缎保结');
  assert.equal(r('latest().trail.length'),1);
  assert.ok(!r('state.npcLife.deliberation'));
});

test('无可行动的对手不开案，旧档仍能续，行动前已退场的人不得再出手',()=>{
  const r=game();
  r('state.npcs[A].dead=true;state.npcs[B].dead=true;prepare()');
  assert.ok(!r('state.npcLife.deliberation'));
  r('staged(base);read()');
  assert.equal(r('courtCurrents().length'),0);
  const a=game();
  a('prepare();courtPlanRequest("旬首");npcLifeStage([],base);state.npcs[A].dead=true;npcLifeResolve()');
  assert.ok(!a('latest()?.trail.some(t=>t.by===A)'));
  const b=game();
  b('step(base);prepare();courtPlanRequest("旬首");npcLifeStage([],answer);state.npcs[A].dead=true;npcLifeResolve()');
  assert.equal(b('latest().trail.at(-1).title'),'中止');
  assert.ok(!b('latest().guilty'));
});


test('自由出手只借现有请求预留一招。未提交、再次改局、当事人退场都不会误执行',()=>{
  for(const path of ['行事','私访','撤回','改局','退场']){
    const r=game();
    r('step(base);var move=planCourtMove("封存赤缎保结"),before=JSON.stringify(state);var draft=courtReplyDraft(move);');
    assert.equal(r('JSON.stringify(state)'),r('before'));
    assert.match(r('draft.prompt'),/原件与副本分开封存/);
    assert.ok(r('draft.d.pairs.every(p=>!p.moves.includes("毁证"))'));
    if(path==='撤回'){
      r('keepCourtReply(draft,answer)');
      assert.equal(r('latest().reply'),undefined);
      continue;
    }
    r('commitCourtMove(move)');
    if(path==='私访')r('draft=courtReplyDraft()');
    r('keepCourtReply(draft,answer)');
    assert.equal(r('latest().reply.proposal.act'),r('answer.act'));
    assert.equal(r('latest().trail.length'),2);
    assert.equal(r('courtReplyDraft()'),undefined);
    assert.ok(!r('JSON.stringify(compactState(state)).includes(answer.act)'));
    assert.ok(!r('JSON.stringify(facts()).includes(answer.act)'));
    if(path==='改局'){
      r('act("给葛贵人递话，小心赤缎保结");refresh();prepare()');
      assert.ok(!r('latest().reply'));
      assert.match(r('courtPlanRequest("旬首")'),/警告/);
    }else if(path==='退场'){
      r('state.npcs[B].dead=true;step()');
      assert.equal(r('latest().trail.at(-1).title'),'中止');
    }else{
      r('refresh();prepare()');
      assert.equal(r('courtPlanRequest("旬首")'),'');
      assert.equal(r('courtPlanRequest("短笺")'),'');
      r('npcLifeStage([],hazard);npcLifeResolve();read()');
      assert.equal(r('latest().trail.at(-1).act'),r('answer.act'));
      assert.equal(r('latest().trail.at(-1).channel'),'应变');
      assert.equal(r('latest().trail.at(-1).by'),'葛贵人');
      assert.ok(!r('latest().reply'));
    }
  }
});

test('混写回包只拿后台提案。旁白、对白、选项、记忆和待办都不能带出未公开的手脚',()=>{
  const r=game();
  r(`
    prepare();courtPlanRequest('旬首');
    const raw={narrative:'宫门已开。'+base.act+'。',hasEvent:true,
      scene:{state:'ongoing',who:W,parts:[{who:W,type:'say',text:'请坐。'},{who:W,type:'say',text:base.sign}]},
      options:['我要问问赤缎保结','告辞'],changes:[base.why],todo:[base.next],
      dossier:[{text:base.stake}],statePatch:{courtPlan:[base],npcMemory:{[W]:base.act},log:'你到了。'}};
    const mixed=parsePayload(JSON.stringify(raw));
  `);
  assert.equal(r('mixed.narrative'),'宫门已开。');
  assert.equal(r('mixed.scene.parts.length'),1);
  assert.equal(r('mixed.options[0].text'),'告辞');
  assert.equal(r('mixed.statePatch.log'),'你到了。');
  assert.doesNotMatch(r('JSON.stringify(mixed)'),/针孔|赤缎|保住学籍|军中|撤名|逃军|courtPlan/);
  r('npcLifeStage([],mixed._courtPlan);npcLifeResolve();read()');
  assert.equal(r('latest().item'),'赤缎保结');
  r('var continuation=parsePayload(JSON.stringify({narrative:"你封存了赤缎保结。",statePatch:{courtPlan:answer}}))');
  assert.equal(r('continuation.narrative'),'你封存了赤缎保结。');
});

test('精简回包能识别单对象或单元素数组。多招、越权、假动作及只有动作名的罪状拒收',()=>{
  const r=game();
  r('prepare()');
  const valid='p=>checkCourtPlan(shortCourtPlan(parsePrivateLife(JSON.stringify(p)).courtPlan),state.npcLife.deliberation)';
  r('var valid='+valid);
  for(const p of ['base','{courtPlan:base}','{statePatch:{courtPlan:[base]}}'])assert.ok(!r('valid('+p+').reject'),p);
  for(const p of ['{courtPlan:[base,base]}','{...base,effect:"失势"}','{...base,act:"送一封信问候两位"}','{...base,act:"拒绝在赤缎保结上伪造花押"}','{...base,move:"要挟",act:"拿走赤缎保结夹在书里带走"}',
    '{...base,move:"争取",act:"打算派人取回赤缎保结"}','{...base,act:"等待来年找到机会再伪造花押"}'])assert.ok(r('valid('+p+').reject'),p);
  r('staged({...base,act:"打算把名字挪到逃军一栏"});read()');
  assert.equal(r('latest().item'),'赤缎保结');
  assert.equal(r('latest().trail[0].adopted'),true);
  assert.doesNotMatch(r('latest().trail[0].act'),/逃军/);
  assert.doesNotMatch(r('JSON.stringify(latest().traces)'),/针孔/);
});

test('未核过的原件与一纸呈词不能互证，无法由告发本身定罪',()=>{
  const r=game();
  r('step(base);var t=latest().traces[0];latest().step=3');
  assert.equal(r('t.checked'),undefined);
  assert.ok(!r('courtActions(latest(),B).includes("告发")'));
  r('latest().claim={by:B,against:A,index:0};step()');
  assert.equal(r('latest().trail.at(-1).title'),'悬案');
  assert.equal(r('state.npcs[A].favor'),42);
});


test('小模型用数字行号、描述性动作名或省去回包外壳，仍只接受一组合法的人与事',()=>{
  const r=game();
  r(`prepare();
    var d=state.npcLife.deliberation;
    var index=1+d.pairs.findIndex(p=>p.a===A&&p.b===B);
    var numbered={...base,pair:index,move:A+'对'+B+'设局'};
    delete numbered.who;delete numbered.target;
    var keyed={[index]:numbered};
  `);
  assert.ok(r('index>=1'));
  assert.equal(r('checkCourtPlan(shortCourtPlan(keyed),d).move'),'设局');
  assert.ok(r('checkCourtPlan(shortCourtPlan({...numbered,move:A+"对"+W+"设局"}),d).reject'));
  assert.ok(r('checkCourtPlan(shortCourtPlan({...numbered,move:"结盟、设局"}),d).reject'));
  r('staged(keyed)');
  assert.equal(r('latest().actor'),'祁妃');assert.equal(r('latest().victim'),'葛贵人');
  assert.equal(r('latest().trail[0].source'),'谋划');
});
test('先陈情的次序写进案卷，后出手须回应已交的呈词；示警能挡住下一次进攻',()=>{
  const r=game();
  r(`
    const plead={...ally,move:'争取',act:'携来藏史楼勘样，呈请调拨修书的人手',seen:''};
    const counter={...plead,who:B,target:A,act:'将去年修史的缮本连同异议一并送入宫中'};
    step(plead);const first=latest().firstSpeaker;refresh();step(counter)
  `);
  assert.equal(r('latest().firstSpeaker'),r('first'));
  assert.match(r('latest().trail.at(-1).impact'),/异议|补呈/);
  const t=game();
  t(`step(ally);act('给葛贵人递话，当心铜鱼符被人偷换');
    step({...base,stake:ally.stake,item:ally.item,act:'仿照旧印伪造铜鱼符的交接记录',seen:''})`);
  assert.equal(t('latest().trail.at(-1).odds'),0);
  assert.equal(t('latest().trail.at(-1).success'),false);
  assert.match(t('latest().trail.at(-1).notice'),/你事先递过话/);
  assert.match(t('UI.sheetPreviewLedger()'),/警信拦下了这一步/);
});
test('经手人把引语换成自己的口吻仍能订正。推测死因、问题和转述不冒充核验',()=>{
  const r=game();
  r('step(base);var tell=text=>hearCourtCue(ask(),[{who:"npc",name:W,text}])');
  assert.ok(!r('tell("我看赤缎背面有两道针孔。")'));
  assert.ok(!r('tell("听说赤缎背面有两道针孔，是不是？")'));
  assert.ok(r('tell("听收件的女史提过，赤缎背面有两道针孔。")'));
  r('step(answer);refresh()');
  assert.ok(!r('tell("听说赤缎背面有两道针孔。")'));
  assert.ok(!r('tell("我亲眼看见赤缎背面有两道针孔，肯定是她。")'));
  assert.ok(r('tell("我亲自验过了，赤缎背面有两道针孔。")'));
  const clue='facts().filter(e=>e.storyKey.endsWith("/trace-0"))';
  assert.equal(r(clue+'.length'),1);
  assert.match(r(clue+'[0].text'),/我亲自验过了/);
  assert.match(r(clue+'[0].earlier'),/听收件的女史/);
});

test('破损存档缺了原始行为，不能靠一条指控补证或凭空令当事人身故',()=>{
  const r=game();
  r('step(base);step(answer);step(appeal);latest().traces[0].act="与原来一笔不同";refresh();step()');
  assert.ok(!r('latest().guilty||state.npcs[A].courtOfficeBar'));
  const t=game();
  t('state.npcs[W].faction="";live();latest().traces=[];refresh();step()');
  assert.ok(!t('state.npcs[B].dead'));
  assert.ok(t('latest().closed'));
});


test('文书交叉传抄也不会把私谋变成人物近况，数字键外套单元素数组仍可用',()=>{
  const r=game();
  r(`prepare();
    const line=state.npcLife.deliberation.pairs.findIndex(p=>p.a===A&&p.b===B)+1;
    const {who,target,...attempt}=base;
    const raw=JSON.stringify({narrative:'门口还有人。',statePatch:{
      courtPlan:[{[line]:attempt}],npcLife:[{npc:W,observed:base.sign},{npc:W,observed:'宫门落了锁'}]}});
    const a=parsePrivateLife(raw),b=parsePayload(raw);
  `);
  for(const str of ['a.npcLife','b.statePatch.npcLife']){
    assert.equal(r(str+'.length'),1);
    assert.equal(r(str+'[0].observed'),'宫门落了锁');
  }
  for(const str of ['a.courtPlan','b._courtPlan'])assert.equal(r('shortCourtPlan('+str+').pair'),r('line'));
  r('staged(b._courtPlan)');
  assert.equal(r('latest().trail[0].source'),'谋划');
});
test('伪造和胁迫不可藏在无害的动作名下，先前只是听说不能妨碍今日亲验',()=>{
  const r=game();
  r('prepare();var verify=plan=>checkCourtPlan(plan,state.npcLife.deliberation)');
  for(const [move,act] of [['结盟','邀请桑嫔联名伪造一份保结'],['争取','威胁桑嫔交出原件'],['争取','将涂改的册页递交御前']]){
    assert.ok(r('verify({...base,move:"'+move+'",act:"'+act+'"}).reject'));
  }
  r(`staged(base);read();say(ask());step(answer)`);
  assert.equal(r('hearCourtCue(ask(),[{who:"npc",name:W,text:"那天只是听说。如今我亲自验过了，赤缎背面有两道针孔。"}])'),true);
  assert.equal(r('facts().find(x=>x.storyKey.endsWith("/trace-0")).proof'),true);
});
test('通过经手人牵制敌手，要有她愿意出面分辩的交情。两边无招时直接交卷',()=>{
  const r=game();
  r(`const indirect={...base,act:'伪造桑嫔幼时被接到北军的记录',stake:'桑嫔母家的籍贯'};
    prepare();const d=state.npcLife.deliberation;
    state.npcs[W].faction='北宫';
  `);
  assert.match(r('checkCourtPlan(indirect,d).reject'),/牵连/);
  r('state.npcs[W].faction="东宫";staged(indirect);read()');
  assert.match(r('latest().trail[0].notice'),/桑嫔，同系的葛贵人也出面/);
  assert.ok(r('courtTie(W,B)>=10'));
  r(`const start=latest().started;
    const oldResponses=courtResponses;
    courtResponses=()=>[];
    step();courtResponses=oldResponses`);
  assert.ok(r('latest().closed===start+1||latest().claim'));
});
test('普通秀女和和亲档跨旬、跨读档，忽略保守回包仍每旬有进展。判罚须有实作和相互印证',()=>{
  const r=game();
  r(`
    let seed=0,tally={closed:0,steps:0,judged:0,visit:0};
    const paths=new Set();
    const check=(ok,why)=>{if(!ok)throw Error(why+' '+state.turn+' '+latest()?.title)};
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<10;i++){
      seed=13066+i;
      state=i%2?normalizeState(buildHeqinOpening()):normalizeState(buildOpeningWorld({
        name:'林四娘',rank:rankWithGrade('嫔'),age:20,family:'翰林之家',origin:'京畿',
        attributes:{体质:65,才华:68,外貌:62,忌惮:38},constitutionBase:65,
        skills:{书法:30,女红:25},silver:100,points:100,health:'康健',maids:[]}).state);
      state.fastPace=i%3===1;
      let last=-10;
      for(let j=0;j<26;j++){
        resolveNight(state.turn);
        const before=xunSerial(state.time);state.turn++;state.time=advanceTime(state.time,fastPace(state));paceRememberDate(state,before);
        tickHiddenFormulaEffects();tickCourtRivalCase();npcLifePregnancyTick();npcLifePrepare();
        const proposal=courtPlanRequest('短笺');
        if(proposal){
          check(state.turn-last>=3,'请求过密');
          check(!courtPlanRequest('短笺'),'重发请求');
          last=state.turn;
        }
        npcLifeStage([],{pair:1,move:'争取',stake:'女学掌教人选',item:'青玉手书',why:'要压过对方一头',act:'等待下回再递上帖子'});
        npcLifeResolve();read();
        const c=latest();
        if(!c)continue;
        check(c.kind==='free','抽中旧剧本');
        const row=c.trail.at(-1);
        if(row.by&&row.turn===state.turn){
          tally.steps++;check(row.source==='局势','观望被执行');
          check(!c.trail.some(t=>t.input),'有代行');
        }
        if(c.closed==null){
          check(row.turn===state.turn,'这旬无进展');
          check(state.turn<=c.started+10,'久拖不结');
          const clue=openCourtLead();
          if(clue?.example){tally.visit++;check(planCourtMove(clue.example),'提示无效')}
        }else if(c.closed===state.turn){
          tally.closed++;paths.add(c.trail.map(x=>x.title).join('→'));
          if(c.guilty){
            check(c.proven&&c.traces.some(t=>t.by===c.guilty&&!t.lost&&t.checked),'无证判罚');
            tally.judged++;
          }
        }
        if(j%7===4)refresh();
      }
    }
  `);
  assert.ok(r('tally.closed>=12&&tally.judged>0&&tally.visit>=10&&paths.size>=5'),r('JSON.stringify(tally)'));
});

const held=String.raw`
  state.npcs[W].faction=state.npcs[A].faction;
  step(base);step(answer);step(appeal);step(null,false);
  const fileId=latest().id;
`;
test('原案暂缺人证。封卷公报读后可凭交情劝人补署，用同一份原物和同一条指控重审',()=>{
  const r=game();
  r(held);
  assert.equal(r('latest().trail.at(-1).title'),'悬案');
  assert.ok(r('latest().held'));
  assert.ok(!r('openCourtLead()'));
  r('UI.showPalaceNews(npcLifeReadyNews())');
  assert.match(r('$("#palaceNewsBody").innerHTML'),/可补证重审/);
  r('read();refresh()');
  assert.equal(r('facts().find(e=>e.claim).claim'),'指控未坐实');
  assert.equal(r('openCourtLead().review'),true);
  assert.equal(r('planCourtMove("我不想请桑嫔为赤缎保结补证")'),undefined);
  assert.equal(r('planCourtMove("请桑嫔为另一件事补证")'),undefined);
  assert.equal(r('planCourtMove("请桑嫔为赤缎保结作证吗？")'),undefined);
  assert.match(r('UI.focusCostLabel(openCourtLead().example)'),/补证重审/);
  r('var extra=planCourtMove(openCourtLead().example)');
  assert.match(r('commitCourtMove(extra)'),/补署/);
  assert.equal(r('commitCourtMove(extra)'),'');
  assert.equal(r('facts().find(e=>e.claim).claim'),'指控重审');
  assert.equal(r('state.npcs[A].favor'),42);
  r('refresh();step();refresh()');
  assert.equal(r('latest().id'),r('fileId'));
  assert.equal(r('latest().trail.at(-1).title'),'失势');
  assert.equal(r('latest().traces.length'),1);
  assert.equal(r('facts().filter(e=>e.claim).length'),1);
  assert.equal(r('facts().find(e=>e.claim).claim'),'指控已查实');
  assert.equal(r('state.npcs[A].favor'),32);
  assert.ok(!r('courtReviewable(latest(),true)'));
});
test('原告可在经手人立场改变后自行翻案，也能选择退让。已经毁去的凭据和失效的重审意图不再受理',()=>{
  for(const move of ['翻案','退让','证人变卦']){
    const r=game();
    r(held);
    r('read();step();step();');
    assert.equal(r('courtReviewable(latest())'),undefined);
    r('state.npcs[W].faction="东宫";prepare()');
    assert.ok(r('state.npcLife.deliberation.review'));
    assert.match(r('courtPlanRequest("旬首")'),/同系，怕牵连自己人.*如今/);
    if(move==='证人变卦')r('state.npcs[W].faction="西宫"');
    r('staged({...answer,move:"'+(move==='退让'?'退让':'翻案')+'",act:"'+(move==='退让'?'撤回所呈过的两份证词':'递呈补署的原簿，请重审赤缎保结上两排针孔')+'"});read();refresh()');
    assert.equal(r('latest().id'),r('fileId'));
    const seen=r('latest().trail.at(-1)');
    if(move==='证人变卦'){
      assert.equal(seen.title,'悬案');assert.equal(r('state.npcs[A].favor'),42);continue;
    }
    assert.equal(seen.title,move);
    assert.equal(seen.source,'谋划');
    if(move==='翻案'){
      r('step();refresh()');
      assert.equal(r('latest().guilty'),'祁妃');
      assert.equal(r('state.npcs[A].favor'),32);
    }else{
      assert.equal(r('state.npcs[A].favor'),42);
      assert.ok(r('latest().closed'));
    }
    assert.ok(!r('courtReviewable(latest())'));
  }
  const r=game();
  r('step(base);step(answer);step(appeal);act("撕掉赤缎保结");step();refresh()');
  assert.equal(r('latest().trail.at(-1).title'),'悬案');
  assert.ok(!r('courtReviewable(latest(),true)||courtReviewable(latest())'));
});

test('查问中经手人有孕，可在宫中复核原件和接续私话。不能再拿她结盟或要挟',()=>{
  const r=game();
  r(`state.npcs[W].faction='';live();step();step();say(ask());
    state.npcs[W].lifeArc.pregnancy={confirmed:true,due:state.turn+16};
    refresh();step()`);
  assert.equal(r('latest().trail.at(-1).title'),'覆核');
  assert.ok(r('latest().trail.at(-1).tip.proof'));
  assert.ok(r('say(ask())'));
  assert.equal(r('courtAvailable(W)'),false);
  assert.equal(r('courtHandler(latest())'),'桑嫔');
  assert.ok(!r('courtActions(latest(),A).some(a=>["结盟","要挟","策反"].includes(a))'));
  r('state.npcs[W].dead=true');
  assert.equal(r('courtHandler(latest())'),'');
});
test('遇险前后同一传言不再让经手人重说，验过原件后才有下一句',()=>{
  const r=game();
  r('state.npcs[W].faction="";live()');
  assert.ok(r('say(ask())'));
  r('step();step()');
  assert.equal(r('latest().trail.at(-1).title'),'过问');
  assert.ok(!r('ask()'));
  r('step()');
  assert.ok(r('ask()?.row.tip.proof'));
});

test('上呈的实物和争端可见，私下联盟的价码不外传。邀对手联名不能让经手人站队',()=>{
  const r=game();
  r(`step({...base,move:'争取',act:'递呈赤缎保结，请核赦令颁行的日期',seen:'封口有两粒凸起的小疙瘩'})`);
  assert.match(r('latest().trail.at(-1).notice'),/请核赦令颁行的日期/);
  const t=game();
  t(`step({...ally,act:'私会桑嫔，许她日后同掌藏史楼',seen:''})`);
  assert.equal(t('latest().trail[0].source'),'谋划');
  assert.doesNotMatch(t('latest().trail[0].notice'),/同掌|私会/);
  assert.match(t('UI.sheetPreviewLedger()'),/同掌/);
  const u=game();
  u(`step({...ally,act:'与葛贵人登门共署联名帖'})`);
  assert.match(u('latest().trail[0].fallback'),/经手人/);
});

test('同一桩事可以说简称、点经手人。发问、举证或追查毁证者不会反扣自己的数值',()=>{
  const r=game();
  r('step(base)');
  for(const text of ['请经手人补证','把那份保结另存一份','让人替我将那份保结誊一份收起来','把伪造的赤缎保结封存','请经手人为赤缎保结补证','买通经手人不许她为赤缎保结作证','给葛贵人捎个口信，谨防那份保结有诈']){
    assert.ok(r('planCourtMove('+JSON.stringify(text)+')'),text);
    assert.match(r('UI.focusCostLabel('+JSON.stringify(text)+')'),/赤缎保结/);
  }
  r('act("另存一份赤缎保结")');
  const numbers=r('JSON.stringify([state.protagonist.attributes,state.relationships])');
  for(const text of ['派人查清是谁撕掉那份保结','我看见有人烧掉赤缎保结','告发祁妃偷换了赤缎保结','把另一份保结烧了','调查谁伪造赤缎保结','听人说要撕掉赤缎保结','有没有人伪造那份保结','不要拆掉赤缎保结']){
    assert.ok(!r('act('+JSON.stringify(text)+')'),text);
  }
  assert.equal(r('JSON.stringify([state.protagonist.attributes,state.relationships])'),numbers);
  assert.equal(r('planCourtMove("我把那份保结偷换成白纸").key'),'exposed');
});
test('当众留下的署名不会被事后灭证或关系反转悄悄抹去',()=>{
  const r=game();
  r(`state.npcs[W].faction='';live();step();step();step();
    state.npcs[W].fear=100;state.npcs[W].lifeArc.ties[A]=-30;
    step()`);
  assert.equal(r('latest().trail.at(-1).title'),'追查');
  assert.equal(r('latest().inquest.signed'),'桑嫔');
  assert.ok(!r('planCourtMove("威胁桑嫔不许她为赤缎保结作证")'));
  r('state.npcs[W].faction=state.npcs[A].faction;refresh();step()');
  assert.equal(r('latest().guilty'),'祁妃');
});

test('同一份旬首回包不能绕去帝宠、人物记忆或档案给幕后两宫先算输赢，其余在场人照常结算',()=>{
  const r=game();
  r(`prepare();courtPlanRequest('旬首');
    const x=parsePayload(JSON.stringify({narrative:'请坐。',statePatch:{
      courtPlan:base,emperorFavor:{[A]:1,[B]:0,旁人:45},npcMemory:{[A]:'早知遭遇不测',[W]:'借出一方手帕'},
      npcArc:{[B]:'被迫认输'},emperorStory:{[B]:'前尘尽弃'}},
      scene:{who:W,state:'ongoing',parts:[{who:W,type:'say',text:'喝茶吧。'}]},
      dossier:[{who:A,text:'今日失了圣心'},{who:W,text:'取来热茶'}],changes:[A+'宠爱-41','旁人宠爱+2']}));
  `);
  assert.equal(r('x.statePatch.emperorFavor.旁人'),45);
  assert.equal(r('x.statePatch.npcMemory[W]'),'借出一方手帕');
  assert.doesNotMatch(r('JSON.stringify(x)'),/遭遇不测|早知|被迫认输|失了圣心|前尘尽弃|宠爱-41|祁妃|葛贵人/);
  assert.equal(r('x.dossier[0].who'),'桑嫔');
  assert.equal(r('x._courtPlan.who'),'祁妃');
});

test('烧掉原件以后，未结的争端还能争取支持，取证与毁证不再有对象，旧痕也不可复用',()=>{
  const r=game();
  r('step(base);var x=planCourtMove("把赤缎保结烧掉"),d=courtReplyDraft(x)');
  assert.ok(r('d.d.pairs.every(p=>p.moves.every(m=>!["取证","设局","毁证","告发","逼险","要挟"].includes(m)))'));
  assert.match(r('d.prompt'),/原件已毁/);
  assert.match(r('commitCourtMove(x)'),/无法对验/);
  assert.ok(!r('courtEvidence(latest())'));
  assert.ok(!r('ask()'));
  r('refresh();step(answer)');
  assert.equal(r('latest().trail.at(-1).source'),'局势');
  assert.doesNotMatch(r('latest().trail.at(-1).act'),/赤缎保结|收条|核对/);
  r('step({...answer,move:"争取",act:"把赤缎保结递交御前，请求先陈情"})');
  assert.equal(r('latest().trail.at(-1).source'),'局势');
  r('for(let i=0;i<5&&latest().closed==null;i++)step(appeal)');
  assert.ok(r('latest().closed!=null&&!latest().guilty'));
  assert.equal(r('latest().traces.length'),1);
  assert.ok(!r('latest().traces[0].checked'));
  assert.ok(!r('latest().trail.some(b=>["取证","毁证","告发"].includes(b.title))'));
});

test('模型只给争宠空话或换个说法等人出手时，不把观望记成陈情',()=>{
  const r=game();
  r('prepare();const valid=p=>checkCourtPlan(p,npcLifeBook().deliberation)');
  for(const stake of ['宫中话语权','宠位继承权','东宫的宠幸话语权','后宫争宠之争','宫中棋局影响力','流霞阁一系话语权','谁更得宠？','谁能得到皇上的青睐？']){
    assert.ok(r('valid({...base,stake:'+JSON.stringify(stake)+'}).reject'),stake);
  }
  for(const act of ['打听对方是否递交了赤缎保结','站在宫外等待对方递上呈词','拿出赤缎保结，对着窗外沉思','写好一封请命书，始终没有递出去','捧着呈词走到御前又缩回手']){
    assert.ok(r('valid({...base,move:"争取",act:'+JSON.stringify(act)+'}).reject'),act);
  }
  assert.equal(r('valid({...base,move:"争取",act:"呈上北军的赤缎保结，为遗孤求情"}).move'),'争取');
});


test('消息来源可单独成句，二与两同数。相反的数目、否认和夹带猜凶不能升级为亲证',()=>{
  const r=game();
  r('step(base);const tell=text=>hearCourtCue(ask(),[{who:"npc",name:W,text}])');
  assert.ok(r('tell("这是一同收件的女史说的。赤缎背面有二道针孔。")'));
  r('step(answer)');
  for(const line of ['我亲手核对过，赤缎背面有两道针孔，可见是她。','我未曾核对过。赤缎背面有二道针孔。','我亲手核对过。赤缎背面有三道针孔。']){
    assert.ok(!r('tell('+JSON.stringify(line)+')'),line);
  }
  assert.ok(r('tell("我亲手核对过。赤缎背面有2道针孔。")'));
  assert.equal(r('facts().filter(e=>e.storyKey.endsWith("/trace-0")).length'),1);
  assert.match(r('facts().find(e=>e.storyKey.endsWith("/trace-0")).earlier'),/女史说的/);
});

test('公开题眼和物名可以带附注。只留完整的题眼，私注不进公报，害怕失势不会当作判罚',()=>{
  const r=game();
  r('step({...base,stake:"谁能接手北军遗孤的学籍，牵涉两宫掌管女学的资格",item:"《赤缎保结》（经手人曾经留过副本）",why:"若失势，外家的子弟就无人可托了"})');
  assert.equal(r('latest().trail[0].source'),'谋划');
  assert.equal(r('latest().item'),'赤缎保结');
  assert.equal(r('latest().stake'),'谁能接手北军遗孤的学籍');
  assert.equal(r('latest().trail[0].why'),'若失势，外家的子弟就无人可托了');
  assert.doesNotMatch(r('latest().trail[0].notice'),/掌管女学|留过副本|失势|外家/);
  assert.ok(!r('latest().moves.protect'));
});

test('病危这旬谢客停召，不能靠迟来的警信当作医治。请医后要等下旬脱险才可重新登门',()=>{
  const r=game();
  r('state.npcs[W].faction="";live();refresh()');
  assert.ok(r('courtInPeril(B)'));
  assert.ok(r('!courtInPeril(A)&&!courtInPeril(W)&&!state.npcs[B].dead'));
  assert.match(r('UI.sheetVisit("妃")'),/data-court-ill[^>]*葛贵人[^]*?病危谢客/);
  assert.ok(!r('consortVisitIds().includes(B)'));
  assert.ok(r('courtPublicEcho().includes(npcLifeName(B)+"还在病危中")'));
  r('var before=state.energy,alerted="";phase="FOCUS_SELECT";toast=t=>{alerted=t};Game.visitNpc(B)');
  assert.match(r('alerted'),/病危谢客/);
  assert.equal(r('state.energy'),r('before'));
  assert.ok(!r('act("给葛贵人递话，提防赤缎保结有诈")'));
  r('nightNpcWeight=id=>id===B?100000:1;Math.random=()=>0.45');
  assert.notEqual(r('pickNightPartner({mode:"avoid"}).id'),r('B'));
  assert.match(r('act(openCourtLead().example)'),/施救/);
  assert.ok(r('courtInPeril(B)'));
  r('step()');
  assert.ok(!r('courtInPeril(B)'));
  assert.ok(!r('state.npcs[B].dead'));
  assert.doesNotMatch(r('UI.sheetVisit("妃")'),/病危谢客/);
  assert.match(r('latest().trail.at(-1).notice'),/转危为安/);
});

test('花木器物留的是验样图。玩家可画样封存、调换或损坏原物，纸本文书仍可誊副本',()=>{
  for(const mode of ['protect','destroy','exposed']){
    const r=game();
    r(`const gift={...base,item:'白玉兰盆景',stake:'谁能将北军遗孤的兰花送到御前',act:'偷偷换掉对手报送的白玉兰花盆',sign:'盆底有一处剥漆，露出朱印',seen:''};step(gift)`);
    assert.match(r('openCourtLead().example'),/画样封存/);
    for(const text of ['先别砸坏白玉兰盆景','查一查谁把白玉兰盆景摔碎了','别画样封存白玉兰盆景','请人调查谁拔掉了白玉兰盆景']){
      assert.ok(!r('act('+JSON.stringify(text)+')'));
    }
    if(mode!=='destroy')assert.match(r('act(openCourtLead().example)'),/原物与验样图分开封存/);
    if(mode==='exposed')assert.match(r('act("把白玉兰盆景砸碎")'),/当场指认/);
    if(mode==='destroy'){
      assert.match(r('act("把白玉兰盆景摔碎")'),/无法对验/);
      assert.ok(!r('courtEvidence(latest())'));
    }else{
      r(`step({...answer,item:gift.item,act:'调出验样图仔细查验盆底的朱印',seen:''});
        step({...appeal,item:gift.item,act:'带着盆底的验样图面圣，呈告对方调包',seen:''});step()`);
      assert.match(r('latest().trail.at(-1).notice'),/验样图与原件相合/);
      assert.doesNotMatch(r('latest().trail.map(b=>b.notice).join("")'),/副本/);
    }
  }
  const r=game();
  assert.ok(r('courtNeedsDrawing({item:"一株开白花的流霞兰"})'));
  assert.ok(r('!courtNeedsDrawing({item:"朱绫保结"})&&!courtNeedsDrawing({item:"春兰图录"})'));
  r('step({...base,move:"争取",stake:"谁为遗孤向御前进言",item:"一株开白花的流霞兰",act:"将流霞兰置于窗下，附笺言愿为遗孤陈情",seen:""})');
  assert.equal(r('latest().trail[0].source'),'谋划');
});

test('不能把第三人的所作所为算在玩家头上，含人名的物证和使唤宫人仍可处理',()=>{
  const r=game();
  r('step(base);act("把赤缎保结封好")');
  for(const text of ['她撕掉了赤缎保结','有人把赤缎保结换成一张白纸','昨日，祁妃偷偷烧了赤缎保结','桑嫔把赤缎保结藏起来了','刚才宫女把赤缎保结动了手脚']){
    assert.equal(r('act('+JSON.stringify(text)+')'),'',text);
  }
  assert.equal(r('mlFavor(state)'),10);
  assert.match(r('act("命宫女将赤缎保结换成一张白纸")'),/指认/);
  const t=game();
  t('step({...base,item:"祁妃的保结"})');
  assert.match(t('act("祁妃的保结给我封好")'),/封存/);
  assert.match(t('act("葛贵人，小心祁妃的保结有诈",B)'),/警告/);
});

test('没有子女的旧档妃嫔不会凭一行心愿生出养子，名册确有抚养关系才可以拿它谋事',()=>{
  const r=game();
  r(`state.npcs[A].arc='想把养在名下的孩子往前推一步';
    state.heirs=[{name:'安庆',gender:'皇子',age:4,mother:B,raisedBy:B}];
    prepare();
    const plan={...base,stake:'祁妃能否推举自己的养子入学',why:'若失势，养子将被冷落'};
    const valid=()=>checkCourtPlan(plan,state.npcLife.deliberation)`);
  assert.doesNotMatch(r('courtPortrait(A)'),/养在名下|安庆/);
  assert.match(r('valid().reject'),/子女/);
  assert.match(r('courtPortrait(B)'),/护皇子安庆/);
  r('state.heirs[0].raisedBy=A');
  assert.match(r('courtPortrait(A)'),/抚养皇子安庆/);
  assert.equal(r('valid().move'),'设局');
  r('state.heirs[0].dead=true');
  assert.match(r('valid().reject'),/子女/);
});

test('宫谱里在册的孩子可成为牵挂，但不能替两宫出招，旁人的孩子不能平空牵入',()=>{
  const r=game();
  r(`state.npcs.赵昭宁={name:'赵昭宁',rank:'皇子'};state.npcs.赵玉兰={name:'赵玉兰',rank:'皇女'};
    state.heirs=[{name:'赵昭宁',age:2,gender:'皇子',mother:A,raisedBy:A},{name:'赵玉兰',gender:'皇女',mother:'旁人'}];
    prepare();const check=p=>checkCourtPlan(p,state.npcLife.deliberation);
    const plan={...base,stake:'谁能为皇子赵昭宁选一位启蒙师傅'}`);
  assert.equal(r('check(plan).move'),'设局');
  assert.ok(r('check({...plan,who:"赵昭宁"}).reject'));
  assert.ok(r('check({...plan,stake:"谁能为皇女赵玉兰挑一位师傅"}).reject'));
  r('state.heirs[0].dead=true');
  assert.ok(r('check(plan).reject'));
});

test('可行手段按当旬偏好排列。重复读提示不改候选或重掷；能引用刚发生的晋位，不能凭降位杜撰新晋',()=>{
  const r=game();
  r(`state.npcs[B].lifeArc.rankTurn=1;state.npcs[B].lifeArc.rankVerb='降';
    prepare();const d=npcLifeBook().deliberation,pair=d.pairs.find(p=>p.a===A&&p.b===B);
    pair.preference={设局:19,争取:1,结盟:15,要挟:10};
    const original=JSON.stringify(d);
    const plan={...base,stake:'葛贵人晋位后谁能为北军遗孤保举'};
    const check=()=>checkCourtPlan(plan,d);
    const prompt=courtPlanPrompt(d);
  `);
  assert.match(r('prompt'),/祁妃对葛贵人.*设局、结盟找桑嫔、要挟找桑嫔、争取/);
  assert.equal(r('prompt'),r('courtPlanPrompt(d)'));
  assert.equal(r('original'),r('JSON.stringify(d)'));
  assert.doesNotMatch(r('pair.reason'),/刚晋/);
  assert.ok(r('check().reject'));
  r('state.npcs[B].lifeArc.rankVerb="晋"');
  assert.equal(r('check().move'),'设局');
  assert.match(r('courtTension(A,B).reason'),/刚晋/);
  assert.ok(r('checkCourtPlan({...plan,act:"叫人伪造诏书将自己晋位为贵妃"},d).reject'));
});

test('证物名以何字开头，按提示写“请某人为……”仍会作证。真正的疑问句不会执行',()=>{
  const r=game();
  r('step({...base,item:"何家荐书",seen:"封皮上压着两枚朱印"})');
  assert.match(r('latest().trail[0].notice'),/封皮上压着两枚朱印/);
  r('act(openCourtLead().example)');
  assert.match(r('openCourtLead().example'),/为何家/);
  assert.ok(!r('act("为何要请桑嫔为何家荐书出面作证")'));
  assert.match(r('UI.focusCostLabel(openCourtLead().example)'),/劝人作证/);
  assert.match(r('act(openCourtLead().example)'),/答应/);
  const s=game();
  s('step({...base,seen:"赤缎保结的封口有两枚朱印，在场无人察觉"})');
  assert.doesNotMatch(s('latest().trail[0].notice'),/有两枚朱印/);
});

test('递的话是在说旁人动了手、或者只是没打问号的疑问时，不能算玩家亲手毁证',()=>{
  const r=game();
  r('step(base);act("把赤缎保结封好")');
  for(const line of [
    '她会撕掉赤缎保结吗','赤缎保结被烧掉了么','请问赤缎保结被谁烧了','这赤缎保结是你烧了的吧',
    '给葛贵人带句话，有人把赤缎保结烧了','转告葛贵人，赤缎保结让外人撕掉了',
    '告诉葛贵人祁妃把赤缎保结换成了假货','派人告知桑嫔：这赤缎保结早就被人换掉了',
    '赤缎保结被人动了手脚','桑嫔说赤缎保结被祁妃烧掉了','那人正打算撕掉赤缎保结',
    '你烧了赤缎保结没有','给葛贵人递话，赤缎保结有人动过手脚'
  ]){
    assert.equal(r('act('+JSON.stringify(line)+')'),'',line);
  }
  assert.equal(r('mlFavor(state)'),10);
  assert.match(r('act("给葛贵人带句话，赤缎保结有人动过手脚，小心有诈")'),/警告/);
  assert.match(r('act("去让身边的宫女把赤缎保结烧掉")'),/指认/);
  const s=game();
  s('step(base)');
  assert.match(s('act("给桑嫔传话，请她把赤缎保结封好")'),/封存/);
  assert.match(s('act("转告葛贵人，盯紧赤缎保结")'),/警告/);
  const g=game();
  g('step(base)');
  assert.match(g('act("赤缎保结，给我赶紧撕掉吧")'),/无法对验/);
});

test('动已封存的原物先预览宠爱、忌惮与两种临界后果，改字不受罚，按下后只结算一次',()=>{
  for(const [favor,fear,outcome] of [[-2,5,''],[-3,5,'冷宫'],[10,4,'终章'],[-3,4,'终章']]){
    const r=game();
    r(`state.relationships.皇帝.value=`+favor+`;state.protagonist.attributes.忌惮=`+fear+`;
      step(base);act("赤缎保结封存留底")`);
    assert.ok(r('openCourtLead().sealed'));
    const before=r('JSON.stringify(state)');
    const hint=r('UI.focusCostLabel("撕掉赤缎保结")');
    assert.ok(hint.includes('宠爱 '+favor+' → '+(favor-8)));
    assert.ok(hint.includes('忌惮 '+fear+' → '+(fear-5)));
    if(outcome)assert.ok(hint.endsWith(outcome));else assert.doesNotMatch(hint,/冷宫|终章/);
    assert.doesNotMatch(r('UI.focusCostLabel("她会撕掉赤缎保结吗")'),/露馅|忌惮|冷宫|终章/);
    assert.equal(r('JSON.stringify(state)'),before);
    assert.match(r('act("撕掉赤缎保结")'),/宠爱 −8，忌惮 −5/);
    assert.equal(r('act("撕掉赤缎保结")'),'');
    assert.equal(r('mlFavor(state)'),favor-8);
    assert.equal(r('mlAttr(state,"忌惮")'),fear-5);
    assert.equal(r('courtInExile()'),favor< -2);
    assert.equal(r('state.butterflyEnd?.id==="poison"'),outcome==='终章');
  }
});

test('对白预览只列当前人物能办的公开事项和代价。打字、改字和只摆出道具都不会写档',()=>{
  const r=game();
  r(`step(base);
    sceneCtx={courtVisit:true,who:W,lines:[]};
    const before=JSON.stringify(state);
    const draft=s=>{Game.previewCourtReply(s);return $('#courtReplyPreview').textContent}`);
  const possibilities=r('draft("赤缎保结被人撕掉了吗")');
  assert.match(possibilities,/只打听不会动手/);
  assert.equal(possibilities,r('draft("请你把赤缎保结封好")'));
  assert.match(r('draft("请你把赤缎保结封好")'),/封存凭据/);
  assert.match(r('draft("上次经手的赤缎保结，烦请你出面作证")'),/劝人作证/);
  assert.equal(r('draft("")'),'');
  assert.ok(r('$("#courtReplyPreview").hidden'));
  assert.equal(r('sceneCtx.pendingAct={};draft("请替我烧掉赤缎保结")'),'');
  assert.equal(r('delete sceneCtx.pendingAct;sceneCtx.wantWho=B;draft("请你封存赤缎保结")'),'');
  assert.match(r('delete sceneCtx.wantWho;sceneCtx.who=B;draft("这份赤缎保结上有诈，小心")'),/递话示警/);
  assert.equal(r('draft("天气真好")'),r('draft("这份赤缎保结上有诈，小心")'));
  assert.equal(r('JSON.stringify(state)'),r('before'));
  assert.match(r('act("请你把赤缎保结封好",W)'),/签押/);
  assert.match(r('sceneCtx.who=W;draft("请把赤缎保结烧掉")'),/露馅。宠爱 10 → 2，忌惮 20 → 15/);
  assert.equal(r('mlFavor(state)'),10);
});

test('单独行事只写眼前经过，同一个回包保留应变。旁白请求不携带整档，不给模型额外结算入口',()=>{
  const r=game();
  r(`step(base);
    const move=planCourtMove("把赤缎保结封好，别让人动了手脚");
    const plan=courtReplyDraft(move);
    const options={freeAction:true,allowScene:true,leadIds:[],pendTexts:[]};
    const request=(p,adj={},tasks=[],spy='')=>courtActionRequest(move,plan.prompt,{...options,...p},adj,tasks,spy);
    state.protagonist.silver=99998;
    state.history=['不会发送的旧故事'];
    const b=JSON.stringify(state),msg=request();
    const doc=msg.messages.map(x=>x.content).join('\\n')`);
  assert.equal(r('msg.messages.length'),2);
  assert.equal(r('modelLaneFor(msg)'),'story');
  assert.equal(r('msg.maxTokens'),680);
  const prompt=r('doc');
  assert.ok(prompt.length<2900,prompt.length);
  assert.match(prompt,/【文风】/);
  assert.match(prompt,/【本轮行动已判】.*分开封存/);
  assert.equal((prompt.match(/【六宫谋划·后台】/g)||[]).length,1);
  assert.doesNotMatch(prompt,/北仓雪案|不会发送|99998|当前存档（|【本轮待办】|【当面详演】/);
  r(`const p=courtActionPayload(JSON.stringify({narrative:"灯油将尽，纸上的朱泥还未干。",hasEvent:true,
    scene:{who:B,parts:[{type:"say",text:"来人"}]},todo:["翻案"],taskUpdates:[{ref:"T1",done:true}],
    statePatch:{courtPlan:answer,"protagonist.silver":5000},changes:["宠爱 +3"],pendingOutcome:"done",dossier:[{npc:A}]}),move)`);
  assert.equal(r('p._courtPlan.act'),r('answer.act'));
  assert.ok(!r('p.scene||p.hasEvent||p.pendingOutcome||p.taskUpdates||p.dossier.length||p.changes.length||p.todo.length||Object.keys(p.statePatch).length'));
  assert.equal(r('p.narrative'),'灯油将尽，纸上的朱泥还未干。');
  assert.equal(r('JSON.stringify(state)'),r('b'));
  for(const args of ['{forceScene:true}','{leadIds:["p"]}','{pendTexts:["一件事"]}','{_lifeOpening:true}','{}, {schemeClue:[{}]}','{}, {}, [{ref:"T1"}]','{}, {}, [], "眼线待报"']){
    assert.ok(!r('request('+args+')'),args);
  }
  assert.ok(!r('courtActionRequest({...move,input:"去找桑嫔当面封好赤缎保结"},plan.prompt,options)'));
  assert.ok(!r('courtActionRequest({...move,key:"testify"},plan.prompt,options)'));
  assert.ok(!r('courtActionRequest({...move,c:{kind:"seal"}},plan.prompt,options)'));
});

test('单独请医沿用原本行事请求，既不能多提一招，也不能在旁白里提前救活或报丧',()=>{
  const r=game();
  r(`step(base);step(answer);step(hazard);
    const move=planCourtMove('立刻请太医去救葛贵人');
    const req=courtActionRequest(move,courtReplyDraft(move)?.prompt,{freeAction:true});
    const take=narrative=>courtActionPayload(JSON.stringify({narrative}),move).narrative;`);
  assert.equal(r('req.maxTokens'),260);
  assert.match(r('req.messages[1].content'),/救治开始/);
  assert.doesNotMatch(r('req.messages[1].content'),/【六宫谋划·后台】|皇帝亲查/);
  assert.equal(r('take("太医放下药箱，俯身搭脉。")'),'太医放下药箱，俯身搭脉。');
  assert.equal(r('take("太医抬手，葛贵人已经转危为安。")'),'');
  assert.equal(r('take("葛贵人薨逝，皇帝亲查。")'),'');
  assert.ok(!r('latest().moves.rescue'));
});

const offer=String.raw`
  state.npcs[B].faction='';
  state.npcs[B].hidden={当前目标:'寻一位靠得住的姐姐'};
  state.npcs[A].lifeArc.ties[B]=state.npcs[B].lifeArc.ties[A]=0;
  const invitation={who:B,target:A,move:'试探',stake:'谁能保举旧部遗孤入学',item:'赤缎保结',
    why:'没有人愿意替旧部的孩子担责',act:'将赤缎保结递给祁妃，请她联名呈上',seen:'赤缎保结上已有两人联名'};
`;
test('试探要递到本人面前。先收件、下旬才由受邀者署名，不能提前写成既成同盟',()=>{
  const r=game();r(offer);
  assert.equal(r('courtTension(B,A).seeking'),true);
  const first=r('step(invitation)');
  assert.equal(first.title,'试探');
  assert.equal(first.source,'谋划');
  assert.doesNotMatch(first.notice,/已有两人联名/);
  assert.match(first.notice,/收下了呈词/);
  assert.match(r('latest().next'),/下旬/);
  assert.equal(r('latest().traces.length'),0);
  assert.equal(r('courtTie(A,B)'),4);
  r('refresh()');
  assert.equal(r('courtResponses(latest()).length'),1);
  assert.equal(r('courtResponses(latest())[0].a'),r('A'));
  assert.ok(r('courtResponses(latest())[0].moves.includes("议和")'));
  r('prepare()');
  assert.match(r('courtPlanRequest("旬首")'),/亲自署名/);
  assert.ok(r('checkCourtPlan({...base,move:"议和",act:"将呈词退回，叫她各自撤回呈词"},state.npcLife.deliberation,latest()).reject'));
  const next=r('staged({...base,move:"议和",act:"补上自己的名字，和葛贵人共同呈递赤缎保结"});latest().trail.at(-1)');
  assert.equal(next.source,'谋划');
  assert.equal(next.title,'议和');
  assert.match(next.notice,/联名陈情/);
  assert.doesNotMatch(next.notice,/各自撤回/);
  assert.equal(r('courtTie(B,A)'),22);
  assert.equal(r('latest().closed'),3);
});
test('收件后可改为自己陈情。退回呈词也留下事由，不会强制议和',()=>{
  for(const refused of [false,true]){
    const r=game();r(offer);r('prepare()');
    if(refused)r('state.npcLife.deliberation.roll=99');
    const first=r('staged(invitation);read();latest().trail[0]');
    assert.equal(first.success,!refused);
    if(refused){
      assert.equal(r('courtTie(A,B)'),-4);
      assert.match(first.notice,/退了回来/);
      assert.ok(!r('courtResponses(latest())[0].moves.includes("议和")'));
    }
    const next=r('step({...base,move:"争取",act:"将自己的呈词单独送到御前，请亲自择定学籍"})');
    assert.equal(next.source,'谋划');
    assert.equal(next.by,r('A'));
    assert.ok(!r('latest().closed'));
    assert.doesNotMatch(next.notice,/联名陈情/);
  }
});
test('无所求、已有靠山、已有旧怨均不能硬配求援，收件人不能是第三人',()=>{
  const r=game();r(offer);
  r('prepare()');
  for(const act of ['将赤缎保结递给桑嫔，请她联名呈上','想探听祁妃是否愿意联名','递给祁妃后她当即署名同呈']){
    assert.ok(r('checkCourtPlan({...invitation,act:'+JSON.stringify(act)+'},state.npcLife.deliberation).reject'));
  }
  for(const edit of ['delete state.npcs[B].hidden','state.npcs[B].faction="西宫"','changeCourtTie(A,B,-10)']){
    const t=game();t(offer);t(edit);
    assert.ok(!t('courtTension(B,A)?.seeking'));
  }
});
test('新案回避近期重复出头的两宫和用过的实物，保留原有旧怨',()=>{
  const r=game();
  r('state.turn=40; const motive={a:B,b:A}; const earlier=courtInterest(motive); const weight=()=>courtDocket().pairs.find(p=>p.a===B&&p.b===A).score');
  const before=r('weight()');
  r(`npcLifeBook().currents=[16,19,22].map((closed,i)=>({kind:'free',actor:A,victim:W,closed,
    id:'old'+i,trail:[{title:'退让'}],moves:{},item:earlier.item,stake:earlier.stake}))`);
  assert.notEqual(r('courtInterest(motive).item'),r('earlier.item'));
  assert.ok(r('weight()')<before);
  r('state.turn+=43');
  assert.equal(r('weight()'),before);
  assert.equal(r('courtTie(B,A)'),-25);
});

test('收到联名邀约后能当面或托人示警。受邀者另谋出路，回音点明警信只拦下这一回',()=>{
  for(const visit of [false,true]){
    const r=game();r(offer);r('step(invitation)');
    assert.equal(r('openCourtLead().label'),'可示警');
    const move=visit?'planCourtMove("赤缎保结上有诈，先别签",A)':'planCourtMove(openCourtLead().example)';
    assert.match(r('const draft='+move+';courtReplyDraft(draft).prompt'),/暂缓联署/);
    assert.ok(r('courtActions(latest(),A).includes("议和")'));
    assert.match(r('commitCourtMove(draft)'),/笔搁下/);
    r('refresh()');
    assert.match(r('latest().next'),/警信/);
    assert.ok(!r('courtActions(latest(),A).includes("议和")'));
    const row=r('step({...base,move:"议和",act:"署名同呈赤缎保结，请求御前亲自对验"})');
    assert.notEqual(row.title,'议和');
    assert.match(row.notice,/警信赶在落笔前送到/);
    assert.match(row.notice,/没在上面署名/);
    assert.ok(r('latest().warnUsed'));
    assert.ok(!r('latest().closed'));
  }
});

test('入宫时已经有的「攀上一门靠山」也算明白的诉求，选秀补入的妃嫔与原班人马使用同一判断',()=>{
  const r=game();r(offer);
  r('state.npcs[B].hidden.当前目标="攀上一门靠山";prepare()');
  const legal=r('state.npcLife.deliberation.pairs.find(p=>p.a===B&&p.b===A).moves');
  assert.ok(legal.includes('试探'));
  assert.ok(!legal.includes('设局')&&!legal.includes('要挟'));
});

test('内测案头按动手的旬次显示留痕与核验情况，翻账不把幕后细节写进公开消息或人物近来',()=>{
  const r=game();
  r('step(base,false);const start=JSON.stringify(state)');
  const before=r('UI.sheetPreviewLedger()');
  assert.match(before,/class="court-trace">第3旬　祁妃 · 设局　尚待复核.*留痕　赤缎背面有两道针孔/);
  assert.equal(r('JSON.stringify(state)'),r('start'));
  assert.equal(r('facts(A).length'),0);
  assert.doesNotMatch(r('UI.courtNewsLine(npcLifeReadyNews().find(x=>x.current),latest())'),/两道针孔/);
  r('read();step(answer);refresh()');
  assert.match(r('UI.sheetPreviewLedger()'),/第3旬　祁妃 · 设局　已核过原物/);
  assert.doesNotMatch(r('JSON.stringify(facts(A))'),/两道针孔/);
  r('act("撕毁赤缎保结")');
  assert.match(r('UI.sheetPreviewLedger()'),/第3旬　祁妃 · 设局　失证/);
  assert.doesNotMatch(r('JSON.stringify(facts(A))'),/两道针孔/);
});

test('合写的行动不能泄露前情，也不能在真凭据之外虚构值得追查的新痕迹',()=>{
  const r=game();r(`step(base);const move=planCourtMove('封存赤缎保结');
    const show=narrative=>courtActionPayload(JSON.stringify({narrative,hasEvent:false,statePatch:{}}),move).narrative;`);
  assert.equal(r('show("你亲手将保结封入锦匣。匣面朱漆微裂，边角有细小墨痕，似是曾被重物磕碰。她低头轻抚封口。")'),'你亲手将保结封入锦匣。她低头轻抚封口。');
  assert.equal(r('show("当值的人递上纸笔。你看见赤缎背面有两道针孔。她不久就要进冷宫。")'),'当值的人递上纸笔。');
  assert.equal(r('show("祁妃将对方认领的孤儿名字挪到逃军一栏。你请当值的女史在封口处画押。")'),'你请当值的女史在封口处画押。');
  assert.equal(r('show("赤缎背面有两道针孔。")'),'');
  assert.equal(r('facts().some(e=>e.text.includes("针孔"))'),false);
  assert.equal(r('latest().traces.length'),1);
  assert.equal(r('show("你取笔描摹，墨痕未干。")'),'你取笔描摹，墨痕未干。');
  assert.ok(!r('latest().moves.protect'));
});
test('公开题眼保留真正的争端，不能把只在动机中的第二个猜测写进公报',()=>{
  const r=game();const row=r('step({...base,stake:"谁能担保北军遗孤，是否被葛贵人查出母家之罪？"})');
  assert.equal(row.source,'谋划');
  assert.match(row.notice,/谁能担保北军遗孤/);
  assert.doesNotMatch(row.notice,/母家之罪/);
});

test('模型形容一卷未封的书，旬报按完整书名，行动认得手写的带书名号和指代简称',()=>{
  const r=game();r('step({...base,item:"一卷未封的《流霞阁花谱》"})');
  assert.equal(r('latest().item'),'流霞阁花谱');
  assert.equal(r('planCourtMove("封好《流霞阁花谱》").key'),'protect');
  assert.equal(r('planCourtMove("留底那本花谱").key'),'protect');
  assert.equal(r('courtNeedsDrawing(latest())'),false);
});

test('覆查时模型不能把未听到的原痕、据说和推论当成公报中已证实的新证',()=>{
  for(const seen of ['赤缎保结背面有两道针孔','赤缎保结上的落款似为后补','据说赤缎保结的墨色与旧本不同']){
    const r=game();r('step(base)');
    const row=r('step({...answer,seen:'+JSON.stringify(seen)+'})');
    assert.equal(row.source,'谋划');
    assert.equal(row.seen,'');
    assert.doesNotMatch(row.notice,/两道针孔|似为后补|墨色与旧本/);
    assert.doesNotMatch(r('JSON.stringify(facts(W))'),/两道针孔|似为后补|墨色与旧本/);
    assert.match(row.tip.line,/两道针孔/);
  }
});

const privateRequest=String.raw`
  const request={...base,move:'争取',act:'将赤缎保结悄悄呈给葛贵人，请其代为查核并压下父亲的名字',
    seen:'赤缎保结系着青绳',why:'怕父亲的名字也出现在旧部名册上'};
`;
test('同一招看东西真正交给了谁。私请、联署和向御前陈情不能得到相同的先机',()=>{
  for(const [act,title] of [
    ['将赤缎保结递予葛贵人，请她同署护学之名','试探'],
    ['把赤缎保结送到葛贵人案前，请其代为察验，若有假，即刻呈报中宫','私请'],
    ['将赤缎保结和葛贵人的陈述一并呈到御前，求亲自核验','争取']
  ]){
    const r=game();r(privateRequest);
    const row=r('step({...request,act:'+JSON.stringify(act)+'})');
    assert.equal(row.source,'谋划');
    assert.equal(row.title,title);
    assert.equal(!!r('latest().firstSpeaker'),title==='争取');
    if(title!=='争取'){
      assert.equal(r('courtResponses(latest()).length'),1);
      assert.equal(r('courtResponses(latest())[0].a'),r('B'));
    }
  }
  const r=game();r(privateRequest);r('prepare()');
  for(const act of ['将赤缎保结交予桑嫔，附笺言此番与众不同','将赤缎保结递予葛贵人，她当即答应我的请求']){
    assert.ok(r('checkCourtPlan({...request,act:'+JSON.stringify(act)+'},state.npcLife.deliberation).reject'));
  }
});
test('私下请托只公示收件，不泄露所请。收件人可成全、拒绝、反击，递话会改变这次决定',()=>{
  for(const side of ['退让','争取','警信']){
    const r=game();r(privateRequest);const start=r('step(request)');
    assert.equal(start.title,'私请');assert.equal(start.success,true);
    assert.doesNotMatch(start.notice,/父亲|压下/);
    assert.match(start.notice,/还没递到御前/);
    r('refresh()');
    assert.ok(r('courtActions(latest(),B).includes("退让")'));
    assert.match(r('openCourtLead().example'),/先别答应/);
    if(side==='警信'){
      assert.match(r('act(openCourtLead().example)'),/警信/);
      assert.ok(!r('courtActions(latest(),B).includes("退让")'));
    }
    const next=r(side==='退让'?'step({...answer,move:"退让",act:"交还赤缎保结，让祁妃先行陈情"})':
      'step({...answer,move:"争取",act:"抢先递上赤缎保结的副本，请求御前裁夺"})');
    assert.equal(next.source,'谋划');
    if(side==='退让'){
      assert.equal(r('latest().closed'),3);
      assert.match(next.notice,/愿意成全/);
      assert.equal(r('latest().leader'),r('A'));
    }else{
      assert.match(next.notice,/没应下祁妃的请托/);
      assert.ok(r('latest().firstSpeaker'));
      assert.equal(next.notice.includes('警信送到'),side==='警信');
    }
  }
});

test('寄去一份兆头不能替代私请，写明想如何保人才能让收件人接招',()=>{
  const r=game();r(privateRequest);r('prepare();const testRequest=act=>checkCourtPlan({...request,act},state.npcLife.deliberation)');
  assert.match(r("testRequest('将花枝递至葛贵人案前，附笺言此花开时，遗孤便能安寝无虞').reject"),/信物/);
  assert.equal(r("testRequest('将花枝递至葛贵人案前，附笺盼两宫共护遗孤').approach"),'私请');
});
test('合写行动尾句夹带成败和署名，只留下动手经过',()=>{
  const r=game();r(`step(base);
    const show=(t,a)=>courtActionPayload(JSON.stringify({narrative:t}),planCourtMove(a)).narrative;`);
  assert.equal(r('show("你将保结撕成碎片，纸页飘落，竟无一人察觉。","撕掉赤缎保结")'),'你将保结撕成碎片，纸页飘落。');
  assert.equal(r('show("你取纸照样誊写，笔锋轻落，封皮上朱押两处，落款未盖印，却已成约。","封存赤缎保结")'),'你取纸照样誊写，笔锋轻落。');
  assert.equal(r('show("你发现新的血迹，所幸无人发现。","封存赤缎保结")'),'');
});
test('有亲生孩子不能凭空写成现任养母，亲自抚养的旁人之子才可以',()=>{
  const r=game();r(`state.heirs=[{name:'安庆',gender:'皇子',age:4,mother:B,raisedBy:B}];prepare();
    const asFoster=()=>checkCourtPlan({...base,stake:'祁妃能否保住皇子安庆的养母身份'},state.npcLife.deliberation);`);
  assert.match(r('asFoster().reject'),/子女/);
  r('state.heirs[0].raisedBy=A');
  assert.equal(r('asFoster().move'),'设局');
});

test('谁先面陈，以御前收下的第一份为准。联名落空不会凭空上呈，补呈失利也不抹去原件',()=>{
  const r=game();
  r('Math.random=()=>0.99;step(ally)');
  assert.ok(!r('latest().firstSpeaker'));
  assert.match(r('latest().trail[0].impact'),/备好了自己的呈词/);
  const t=game();
  t(`Math.random=()=>0.99;
    step({...base,move:'争取',act:'捧着保结面圣，求保住孩子的学籍'});
    refresh();
    step({...answer,move:'争取',act:'追加呈递学堂的旧名册，一并向御前说明'});`);
  assert.equal(t('latest().firstSpeaker'),t('B'));
  assert.ok(t('latest().trail.at(-1).impact.includes(npcLifeName(B)+"先前的说法")'));
});

test('验过在册幼儿的年龄，替他上书与拿他自己的亲笔当证物分开处理',()=>{
  const r=game();r(`state.heirs=[{name:'安庆',gender:'皇子',age:0,mother:B,raisedBy:B}];prepare();
    const note=item=>checkCourtPlan({...base,item,stake:'谁能替安庆保住师傅的名额',act:'将对方名下的荐书换成自己的'},state.npcLife.deliberation);`);
  assert.match(r('note("安庆幼时御前亲笔书信").reject'),/子女/);
  assert.equal(r('note("安庆的荐师帖").move'),'设局');
  assert.ok(r('courtKinMismatch("祁妃能否保住安庆的婚事",A,[A,B,W])'));
  assert.ok(r('courtKinMismatch("谁能为皇子求得一品医官资格",A,[A,B,W])'));
  assert.ok(!r('courtKinMismatch("谁能为皇子求得医官照看",A,[A,B,W])'));
  assert.ok(r('courtNeedsDrawing({item:"一剂紫菀膏"})'));
  assert.equal(r('note("替安庆备的亲笔信").move'),'设局');
  r('state.heirs[0].age=18');
  assert.equal(r('note("安庆的亲笔信").move'),'设局');
});

test('请托或联署当场被退回，旬报单独说明为何下旬还有事，行事示例改成留底',()=>{
  for(const move of ['争取','试探']){
    const r=game();r(privateRequest);
    r('const how='+JSON.stringify(move));
    r(`Math.random=()=>0.99;
      prepare();
      const d=npcLifeBook().deliberation;
      d.pairs.find(p=>p.a===A&&p.b===B).moves.push('试探');
      staged({...request,stake:'谁能否为遗孤代陈',move:how,act:how==='试探'?'将赤缎保结递给葛贵人，请她联名呈交':'将赤缎保结递给葛贵人，恳请她代查旧档'});
      const news=npcLifeReadyNews().find(r=>r.current===latest().id);`);
    assert.ok(!r('latest().trail[0].success'));
    assert.equal(r('latest().stake'),'谁能为遗孤代陈');
    const report=r('UI.courtNewsLine(news,latest())');
    assert.match(report,/court-return/);
    assert.doesNotMatch(report,/court-offer|court-plea|先别答应|先别签/);
    assert.match(r('read();openCourtLead().example'),/封存/);
    assert.equal(r('courtResponses(latest())[0].a'),r('B'));
  }
});

test('模型沉默时也须按年纪和眼下的牵挂择事，来回查阅不会改题或再掷一次',()=>{
  const r=game();
  r(`delete state.npcs[A].lifeArc.office;
    state.heirs=[{name:'安庆',gender:'皇子',age:0,mother:A},{name:'安然',gender:'皇女',age:6,mother:B,alive:false}];
    state.npcs[A].hidden={当前目标:'替孩子寻一位师傅'};
    const offer={a:A,b:B,preference:{设局:2,结盟:3,争取:1}};
    const topic=()=>courtInterest(offer);
    Math.random=()=>{throw Error("多掷了一遍")};`);
  assert.doesNotMatch(r('topic().item'),/荐师帖/);
  r('state.heirs[0].age=4');
  assert.equal(r('topic().item'),'安庆的荐师帖');
  r('state.npcs[A].hidden.当前目标="替母家求一份体面"');
  assert.match(r('topic().item'),/命妇名册/);
  assert.equal(r('topic().item'),r('topic().item'));
});

test('只采用可信的牵挂，出手者不能借用敌手的母家。另附的实物和假文书在案中只留一条痕',()=>{
  const r=game();
  const first=r(`state.npcs[A].profile.biography=[{text:'出身将门霍氏，家在边地'}];
    state.npcs[B].profile.biography=[{text:'出身清河崔氏'}];
    state.npcs[A].hidden={当前目标:'守住现有位份'};
    const scheme={...base,why:'若输了，母家清河崔氏颜面尽失',item:'白玉残符',
      act:'伪造葛贵人深夜召见乳母的记录，交人送到宫门',
      seen:'一截白玉残符摆在值房窗下',sign:'玉符的断口留着几点未干的朱砂',next:'若失手便改名换姓'};
    step(scheme)`);
  assert.equal(first.source,'谋划');
  assert.ok(first.grounded);
  assert.equal(first.why,'守住现有位份');
  assert.match(first.act,/伪造.*记录.*白玉残符/);
  assert.doesNotMatch(first.notice,/霍氏|崔氏|伪造/);
  assert.equal(first.intent,'');
  r('refresh()');assert.equal(r('latest().traces.length'),1);
  const other=game();
  other('state.npcs[A].profile.biography=[{text:"出身将门霍氏"}];state.npcs[B].profile.biography=[{text:"出身清河崔氏"}]');
  const row=other('step({...base,why:"害怕葛贵人的母家清河崔氏追究此事"})');
  assert.ok(!row.grounded);assert.match(row.why,/害怕葛贵人/);
});
test('两宫最近能争的几样东西都争过，另有合适的人时先给旁人机会',()=>{
  const r=game();
  r(`for(const n of Object.values(state.npcs))delete n.faction;
    delete state.npcs[A].lifeArc.office;
    state.turn=30;
    const pair=(a,b)=>({a,b,score:30,moves:['争取'],preference:{争取:0}});
    const d={turn:state.turn,pairs:[pair(A,B),pair(W,A)]};
    d.pairs[0].score=66;
    const decide=()=>courtLocalPlan(d,undefined,'未取得回话');
    npcLifeBook().currents=[{item:A+'的请见帖'},{item:'女学保结'},{item:B+'的荐书'}].map((q,i)=>({...q,closed:17+i,trail:[{title:'设局'}]}));`);
  assert.equal(r('decide().pair.a'),r('W'));
  assert.ok(r('!courtCurrents().some(c=>c.item===decide().item)'));
});

// 同一个问题可由双方提出不同主张。合成回包只在测试里出现，游戏内没有这桩案子。
const registerPlan=String.raw`
  state.npcs[A].name='何贵人';state.npcs[B].name='唐贵妃';state.npcs[W].name='李更衣';
  for(const id of [A,B,W])state.npcs[id].lifeArc.rankTurn=1;
  const proposal={...ally,item:'旧织户名簿',stake:'何贵人的织户出身能否瞒住满宫人',
    act:'带着名簿去请李更衣为自己作保，许诺事后替她弟弟谋差',why:'家中旧债尚未还清',seen:'',
    sign:'名簿末页的细绳断了一股',next:'另找县衙讨要家书',
    news:'唐贵妃要核对何贵人入宫时填的家世，何贵人不愿让人翻出自己的出身。李更衣经手过旧织户名簿，何贵人便请她替自己担保。',
    ifSigned:'李更衣签了字，为何贵人的说法担保。日后若有出入，李更衣也得出面解释。',
    ifRefused:'李更衣怕被牵连，拒绝替何贵人担保。何贵人得另找人替她说话。'};
  const draft=(plan=proposal,roll=0,ch='旬首')=>{
    prepare();const prompt=courtPlanRequest(ch);
    state.npcLife.deliberation.roll=roll;
    npcLifeStage([],shortCourtPlan(plan));npcLifeResolve();
    return latest().trail.at(-1);
  };
  const broadcast=()=>npcLifeReadyNews().find(row=>row.current===latest().id);
`;
test('名簿一案，同一回包两种答复只取真实的一种，旬报、纪事、读档和三人近来一致',()=>{
  for(const roll of [0,99]){
    const r=game();r(registerPlan);
    const row=r('draft(proposal,'+roll+')');
    const text=r('proposal.news+proposal.'+(roll?'ifRefused':'ifSigned'));
    assert.equal(row.source,'谋划');
    assert.equal(row.report,'模型撰写');
    assert.equal(row.notice,text);
    assert.equal(r('broadcast().text'),text);
    assert.equal(r('state.chronicle.at(-1).text'),text);
    assert.equal(r('!!latest().ally'),!roll);
    assert.equal(r('courtPublicEcho()'),'');
    assert.ok(!r('JSON.stringify(state).includes(proposal.'+(roll?'ifSigned':'ifRefused')+')'));
    r('refresh();UI.showPalaceNews(npcLifeReadyNews());UI.sheetPreviewLedger()');
    const html=r('$("#palaceNewsBody").innerHTML');
    assert.match(html,/旧织户名簿/);
    assert.equal(html.includes('court-guarantee'),!roll);
    assert.equal(html.includes('李更衣签了字'),!roll);
    assert.doesNotMatch(html,/签了字。若出事|两宫请|名下押|替她弟弟|家中旧债|细绳|县衙/);
    assert.match(r('UI.sheetPreviewLedger()'),/旬报 · 模型撰写/);
    assert.equal(r('facts(A).length+facts(B).length+facts(W).length'),0);
    r('read();read();refresh()');
    for(const who of ['A','B','W']){
      assert.equal(r('facts('+who+').length'),1);
      assert.equal(r('facts('+who+')[0].text'),text);
    }
    assert.equal(r('npcLifeReadyNews().length'),0);
    assert.ok(r('courtPublicEcho()').includes(text));
    assert.equal(r('openCourtLead().w'),r('W'));
  }
});
test('稿子不能重判或公开私约，来由和结尾分别回退，模型写出相反分支也不会换动作',()=>{
  const cases=[
    {news:'何贵人与唐贵妃两宫请李更衣经手旧织户名簿，何贵人让她担保。'},
    {news:'唐贵妃要求查验旧织户名簿，何贵人请李更衣担保，许诺给她弟弟谋差。'},
    {news:'何贵人和唐贵妃想核对旧织户名簿，何贵人请李更衣担保。名簿末页的细绳断了一股。'},
    {news:'何贵人要请李更衣为旧织户名簿作保，唐贵妃出面，桑贵人代签。'},
    {news:'何贵人要瞒住出身，唐贵妃请李更衣为她担保，旧织户名簿由她收存。'},
    {ifSigned:'李更衣拒签，何贵人被打入冷宫。'},
    {ifSigned:'李更衣签了字，替唐贵妃担保，何贵人日后也得负责。'},
    {ifSigned:'李更衣签字为何贵人作保，已查实指控，唐贵妃也须解释。'},
    {ifSigned:'<div>李更衣签字为何贵人作保。</div>'},
    {news:{why:'绕过报文'},ifSigned:Array(90).fill('签字')},
  ];
  for(const extra of cases){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,...'+JSON.stringify(extra)+'})');
    assert.equal(row.title,'结盟');
    assert.equal(row.success,true);
    assert.equal(r('latest().ally'),r('A'));
    assert.notEqual(row.report,'模型撰写',JSON.stringify(extra));
    assert.match(row.notice,/李更衣签了字/);
    assert.doesNotMatch(row.notice,/两宫请|桑贵人|弟弟|唐贵妃担保|冷宫|拒签|唐贵妃请|细绳|已查实|绕过报文|div/);
  }
});
test('无稿、旧档与旧句中所谓的「双方请托」只按经手与作保说明，不补口供或重复结算',()=>{
  const r=game();r(registerPlan);
  r('draft({...proposal,news:null,ifSigned:null,ifRefused:null})');
  const fresh=r('broadcast().text');
  assert.match(fresh,/何贵人不想让人知道自己的出身。唐贵妃若想查个明白.*旧织户名簿.*李更衣.*担保.*李更衣也得出面解释/);
  assert.match(fresh,/何贵人请李更衣担保自己所报的家世属实/);
  assert.doesNotMatch(fresh,/两宫请|名下押|作证|自己的织户出身/);
  const tie=r('courtTie(A,W)');
  r(`const t=latest().trail[0];
    delete t.breakAt;delete t.report;
    t.impact='李更衣在何贵人名下押了自己的名字。若出事，两人都得回话。';
    t.fact='这是原有行动。'+t.impact;
    t.notice=broadcast().text=state.chronicle.at(-1).text='何贵人与唐贵妃争的是「'+proposal.stake+'」。两宫请李更衣经手旧织户名簿。'+t.impact;
    refresh();refresh();`);
  assert.equal(r('broadcast().text'),fresh);
  assert.equal(r('state.chronicle.at(-1).text'),fresh);
  assert.doesNotMatch(r('UI.sheetPreviewLedger()'),/两宫请|名下押/);
  assert.equal(r('facts().length'),0);
  assert.equal(r('latest().trail.length'),1);
  assert.equal(r('courtTie(A,W)'),tie);
  r('read();refresh()');
  assert.equal(r('facts()[0].text'),fresh);
});
test('拒绝作保时，物件上的旁观描述不能暗示已经签字，未选的回音也不能混入对白或其他补丁',()=>{
  const r=game();r(registerPlan);
  const row=r(`prepare();courtPlanRequest('旬首');
    const plan={...proposal,seen:'旧织户名簿上何贵人与李更衣的署名已经并列'};
    const posted=parsePayload(JSON.stringify({narrative:proposal.ifSigned+'有人叩门。',scene:{
      who:'宫女',parts:[{type:'say',who:'宫女',text:proposal.news.split('。')[0]}]},
      statePatch:{courtPlan:plan,log:proposal.ifRefused}}));
    state.npcLife.deliberation.roll=99;npcLifeStage([],posted._courtPlan);npcLifeResolve();latest().trail[0];`);
  assert.doesNotMatch(r('JSON.stringify(posted)'),/名簿|签了字|担保|家世/);
  assert.equal(r('posted.narrative'),'有人叩门。');
  assert.doesNotMatch(row.notice,/并列|签了字/);
  assert.equal(row.seen,'');
  assert.equal(row.notice,r('proposal.news+proposal.ifRefused'));
});
test('没有新请求只用原有旬首或近况撰写调查公报，草稿不会预写入卷，确认为同案才更新',()=>{
  const r=game();
  r('state.npcs[W].faction="";live();step();prepare()');
  assert.equal(r('latest().trail.at(-1).title'),'过问');
  const original=r('latest().trail.at(-1).notice');
  const prompt=r(`const oldBudget=state.npcLife.lastCourtSolo;const before=npcLifeReadyNews().at(-1);
     const noTask=courtPlanRequest('短笺');courtPlanRequest('近况')`);
  assert.equal(r('noTask'),'');
  assert.equal(r('state.npcLife.lastCourtSolo'),r('oldBudget'));
  assert.match(prompt,/同写本旬新鲜事.*courtPlan/);
  assert.ok(prompt.includes(original));
  assert.doesNotMatch(prompt,/针孔|逃军|宴仪协理|想挽回|旧部之力|同系，怕牵连/);
  assert.equal(r('courtPlanRequest("旬首")'),'');
  r(`const report=npcLifeName(B)+'猝逝，皇帝亲自过问，命人封存医案和赤缎保结。桑嫔经手过这份保结，也被传去问话。';
    const v=parsePrivateLife(JSON.stringify({statePatch:{courtPlan:{news:report}}}));
    npcLifeStage([],v.courtPlan);`);
  assert.equal(r('before.text'),original);
  r('refresh();npcLifeResolve();npcLifeResolve()');
  assert.equal(r('latest().trail.at(-1).notice'),r('report'));
  assert.equal(r('latest().trail.at(-1).report'),'模型撰写');
  assert.equal(r('latest().trail.at(-1).fact'),original);
  assert.equal(r('state.chronicle.filter(x=>x.text===report).length'),1);
  assert.equal(r('state.chronicle.filter(x=>x.text===before.text).length'),0);
  assert.equal(r('npcLifeReadyNews().at(-1).text'),r('report'));
  assert.equal(r('!!latest().trail.at(-1).heard'),false);
  assert.equal(r('state.npcLife.newsDraft'),undefined);
  r('read();read()');
  assert.equal(r('facts().filter(x=>x.text===report).length'),1);
});
test('推测死因、编造供词、偷看经手人的留痕、切换到另一案，都不能改公报',()=>{
  for(const extra of ['死因已查明。','祁妃害死了葛贵人。','赤缎背面有两道针孔。','桑嫔已经指认凶手。','她被打入冷宫。','皇帝下旨让人立刻行刑。','']){
    const r=game();r('state.npcs[W].faction="";live();step();prepare();courtPlanRequest("旬首")');
    const original=r('latest().trail.at(-1).notice');
    const text='皇帝过问'+r('npcLifeName(B)')+'的死讯，医案与赤缎保结已经封存。桑嫔被叫去问话。'+extra;
    r('npcLifeStage([],{news:'+JSON.stringify(text)+'});'+(!extra?'state.npcLife.newsDraft.current="other";':'')+'npcLifeResolve()');
    assert.equal(r('latest().trail.at(-1).notice'),original,text);
    assert.equal(r('npcLifeReadyNews().at(-1).text'),original);
    assert.equal(r('latest().inquest.step'),1);
  }
});
test('行动写反，经手人替对手签字不会被当成与出手人结盟',()=>{
  const r=game();r(registerPlan);
  const row=r('draft({...proposal,act:"请李更衣与唐贵妃联名担保"},40)');
  assert.equal(row.source,'局势');
  assert.match(row.fallback,/经手人/);
  assert.doesNotMatch(row.notice,/与唐贵妃联名/);
});
test('收件不等于联名，签名不等于定罪。两人联手、虚构答复、反向请托和出价不能抢进来由',()=>{
  for(const phrase of ['何贵人与唐贵妃请李更衣签字','何贵人与李更衣联手拒交副本','唐贵妃托人请李更衣担保','李更衣不肯签字','李更衣未允','李更衣替何贵人作保','李更衣当场签字','李更衣拒签','何贵人家中旧债尚未还清']){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,news:proposal.news+'+JSON.stringify(phrase)+'},99)');
    assert.equal(row.success,false);
    assert.equal(row.report,'模型写答复',phrase);
    assert.ok(!row.notice.includes(phrase));
    assert.ok(row.notice.endsWith(r('proposal.ifRefused')));
    assert.ok(!r('latest().ally'));
  }
  for(const act of ['请李更衣签署名簿封存之约','请李更衣签字保密，锁好名簿','请李更衣代为封存旧织户名簿副本，不许外传','请李更衣替自己作伪证','请李更衣替唐贵妃作保']){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,act:'+JSON.stringify(act)+',news:"唐贵妃要查旧织户名簿，何贵人想借李更衣的保状保住兄长的功名。"})');
    assert.equal(row.source,'局势');
    assert.equal(row.report,'据实简述');
    assert.doesNotMatch(row.notice,/功名|封存旧织户|作伪证|县衙/);
  }
});
test('涉及故意设局时只播明面上的争执。未出示的证据、经手人私话和后手留在暗账',()=>{
  const r=game();
  const row=r(`const news='祁妃要凭赤缎保结重新核对北军遗孤的名册。葛贵人不愿让刚进学的孩子再受盘问。';
    step({...base,news},false)`);
  assert.equal(row.report,'模型写来由');
  assert.ok(row.notice.startsWith(r('news')));
  assert.match(row.notice,/赤缎保结由桑嫔经手。兵部递回赤缎保结.*葛贵人的说法/);
  assert.doesNotMatch(row.notice,/宴仪协理|逃军|针孔|撤名|逼她|设局/);
  assert.equal(r('facts().length'),0);
  r('read();refresh()');
  assert.equal(r('facts()[0].text'),row.notice);
  assert.ok(r('ask()'));
  const copy=game();
  const other=copy('step({...base,news:"祁妃要查赤缎保结，葛贵人想护着北军遗孤。赤缎背面有两道针孔。"})');
  assert.doesNotMatch(other.notice,/针孔/);
  assert.deepEqual(Array.from(copy('latest().edge')),Array.from(r('latest().edge')));
  assert.equal(copy('latest().traces[0].sign'),r('latest().traces[0].sign'));
});
test('主动留底后同一次行事里带回的新稿隔旬才登，不会漏掉玩家留的副本',()=>{
  const r=game();
  r(`step(base);
    const move=planCourtMove('把赤缎保结封好，别让人动了手脚');
    const draft=courtReplyDraft(move);
    const news='葛贵人想查清赤缎保结怎么会和名册对不上，便要求核对原件。';
    const p=courtActionPayload(JSON.stringify({narrative:'值房当面贴好封条。'+news,statePatch:{courtPlan:{...answer,news}}}),move);
    commitCourtMove(move);keepCourtReply(draft,p._courtPlan);`);
  assert.equal(r('p.narrative'),'值房当面贴好封条。');
  assert.ok(!r('JSON.stringify([facts(),state.chronicle,UI.sheetPreviewLedger()]).includes(news)'));
  r('refresh();prepare()');
  assert.equal(r('courtPlanRequest("旬首")'),'');
  r('npcLifeStage(null);npcLifeResolve()');
  const row=r('latest().trail.at(-1)');
  assert.equal(row.channel,'应变');
  assert.equal(row.report,'模型写来由');
  const updated=r('news.replace(B,npcLifeName(B))');
  assert.notEqual(updated,r('news'));
  assert.ok(row.notice.startsWith(updated));
  assert.match(row.notice,/你封存的副本/);
  assert.equal(r('JSON.stringify(facts())').includes(updated),false);
  r('read()');
  assert.ok(r('JSON.stringify(facts())').includes(updated));
});
test('失势和冷宫只改写查验过程，受处分人、所为、处罚和存疑死因原样附后',()=>{
  for(const death of [false,true]){
    const r=game();
    r((death?'state.npcs[W].faction="";live();step();step();step();step();':'step(base);step(answer);step(appeal);')+
      'prepare();const current=latest().trail.at(-1),locked=current.notice.slice(current.breakAt),original=current.notice,task=courtPlanRequest("近况")');
    assert.equal(r('current.title'),death?'冷宫':'失势');
    assert.match(r('task'),/游戏会另附处置/);
    assert.ok(!r('task.includes(locked)'));
    const news=death?'桑嫔先前交出的记档与她的署名证词相合。复验赤缎保结时，赤缎背面有两道针孔。':
      '桑嫔当面指认，交出了当日的收件记录。核对赤缎保结时，赤缎背面有两道针孔。';
    r('const news='+JSON.stringify(news));
    for(const extra of ['祁妃奉旨迁入冷宫。','桑嫔因此领了赏，已被封妃。','死因已查明。','两份证据对不上。']){
      assert.equal(r('courtSettledText(latest(),current,news+'+JSON.stringify(extra)+')'),'',extra);
    }
    r('npcLifeStage([],{news});npcLifeResolve()');
    assert.equal(r('current.report'),'模型写查验经过');
    assert.equal(r('current.breakAt'),news.length);
    assert.equal(r('current.notice'),news+r('locked'));
    assert.match(r('locked'),death?/祁妃曾.*逼葛.*奉旨迁入冷宫.*死因仍未查明/:/祁妃曾.*葛.*被撤牌三旬/);
    assert.equal(r('npcLifeReadyNews().at(-1).text'),r('current.notice'));
    assert.equal(r('state.chronicle.filter(e=>e.text===current.notice).length'),1);
    assert.equal(r('latest().guilty'),r('A'));
    r('read();refresh()');
    assert.equal(r('facts(A).filter(x=>x.text===current.notice).length'),1);
  }
});
test('御前是物名里的两个字。实际递给对手求她联名，仍要过旬再答，不提前宣布御前受理',()=>{
  for(const label of ['争取','结盟']){
    const r=game();r(offer);
    const row=r(`step({...invitation,move:'${label}',item:'御前奏折草稿',act:'亲递御前奏折草稿，请祁妃联名保举旧部遗孤入学',
      news:'葛贵人想保住旧部遗孤的学籍，祁妃却不肯独自担责。葛贵人请祁妃在御前奏折草稿上联名。',
      ifSigned:'桑嫔签字替葛贵人担保，若有不实也得负责。'})`);
    assert.equal(row.title,'试探');
    assert.equal(row.source,'谋划');
    assert.equal(row.report,'模型写来由');
    assert.match(row.notice,/保住旧部遗孤的学籍.*收下了呈词.*下旬才肯给准话/);
    assert.doesNotMatch(row.notice,/先陈情|桑嫔签字|已经联名/);
    assert.ok(!r('latest().ally||latest().firstSpeaker'));
  }
});
test('答复点名由签字人负责。半句拒签不添新线索，涉及假署名的传闻不能从隔旬拜访问出来',()=>{
  const r=game();r(registerPlan);
  const row=r('draft({...proposal,ifSigned:"李更衣签字为何贵人担保。若名簿与何贵人的话不符，她也得出面解释。"})');
  assert.match(row.notice,/若名簿与何贵人的话不符，李更衣也得出面解释。/);
  const f=game();f(registerPlan);
  const denied=f('draft({...proposal,ifRefused:"李更衣怕受牵连，拒绝签字，封面却留下一道笔痕。",sign:"李更衣在名簿末尾亲自署名"},99)');
  assert.match(denied.notice,/李更衣怕受牵连，拒绝签字。唐贵妃/);
  assert.doesNotMatch(denied.notice,/笔痕|署名/);
  const h=game();h(registerPlan);
  const withClaim=h('draft({...proposal,news:"唐贵妃说必须查清何贵人的出身，何贵人不肯交出旧织户名簿。",ifRefused:"李更衣怕牵连母家，拒绝签字并称名簿已存旧档。"},99)');
  assert.match(withClaim.notice,/必须查清.*李更衣怕牵连母家，拒绝签字。唐贵妃/);
  assert.doesNotMatch(withClaim.notice,/已存旧档/);
  assert.equal(denied.tip,undefined);
  f('read();refresh()');
  assert.ok(!f('courtPrivateCue(W,"旧织户名簿后来怎么样了？")'));
  for(const text of ['李更衣签字替何贵人担保。若有差错，何贵人也得解释。','李更衣签字替何贵人担保。若有差错，唐贵妃也得负责。']){
    const g=game();g(registerPlan);
    assert.match(g('draft({...proposal,ifSigned:'+JSON.stringify(text)+'})').notice,/李更衣也得出面解释/);
  }
});
test('公报和档案必须对上死者、被问话的人与调查进度，不能互换身份或捏造查案的官署',()=>{
  const r=game();r('state.npcs[W].faction="";live();step();prepare()');
  const dead=r('npcLifeName(B)');
  for(const text of [
    '皇帝过问桑嫔的死讯，命人封存医案和赤缎保结。'+dead+'也被传去问话。',
    '皇帝过问'+dead+'的死讯，命宫册司封存医案和赤缎保结。桑嫔被传问话。',
    '皇帝没有过问'+dead+'的死讯，医案和赤缎保结已封存。桑嫔被传问话。',
    '皇帝过问'+dead+'的死讯，命人封存医案和赤缎保结。桑嫔未被传去问话。',
    '皇帝过问'+dead+'的死讯，命人封存医案和赤缎保结。桑嫔被传问话，当天已经定罪。'
  ])assert.equal(r('courtSettledText(latest(),latest().trail.at(-1),'+JSON.stringify(text)+')'),'',text);
});
test('联名邀请不能提前答应或拒绝，模型的题目和播报也不得夹带批复',()=>{
  for(const phrase of ['祁妃不肯，怕受牵连','祁妃不肯签字','祁妃一口答应','祁妃拒收','祁妃说皇后批过这份呈词']){
    const r=game();r(offer);
    const row=r('step({...invitation,news:"葛贵人要用赤缎保结保举旧部遗孤入学，'+phrase+'。"},false)');
    assert.equal(row.title,'试探');
    assert.equal(row.report,'据实简述',phrase);
    assert.equal(row.success,true);
    assert.match(row.notice,/收下了呈词.*下旬才肯给准话/);
    assert.ok(!row.notice.includes(phrase));
    assert.match(r('read();openCourtLead().example'),/给祁妃递话.*先别签/);
  }
  for(const stake of ['何贵人想保住门第，李更衣已经签字','唐贵妃要求查旧织户，皇后已批准','何贵人和唐贵妃已经联手保住名簿']){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,stake:'+JSON.stringify(stake)+'})');
    assert.notEqual(r('latest().stake'),stake);
    assert.ok(!row.notice.includes(stake));
    assert.equal(row.source,'局势');
  }
});
test('旬报里举的例子读完确实能做，困在冷宫时不再教人外出留底',()=>{
  const r=game();r(registerPlan);
  const row=r('draft()');
  const html=r('UI.courtNewsLine(broadcast(),latest())');
  const example=html.match(/data-court-example="([^"]+)"/)?.[1];
  assert.match(example,/旧织户名簿封存，留一份副本/);
  assert.ok(!row.heard);
  assert.equal(r('facts().length'),0);
  r('state.npcLife.downfall={cold:true}');
  assert.doesNotMatch(r('UI.courtNewsLine(broadcast(),latest())'),/data-court-example|行事 · 可留底/);
  r('delete state.npcLife.downfall;read()');
  assert.equal(r('planCourtMove('+JSON.stringify(example)+').key'),'protect');
});

test('追查时调来的出入记录不能改成证词有出入，也不能撤销已留的署名',()=>{
  const r=game();
  r('state.npcs[W].faction="";live();step();step();step();prepare()');
  const dead=r('npcLifeName(B)');
  const progress='皇帝调来了'+dead+'病发当日的出入记录。桑嫔终于肯签字作证。';
  const rewrite=text=>r('courtSettledText(latest(),latest().trail.at(-1),'+JSON.stringify(text)+')');
  assert.equal(r('latest().inquest.signed'),r('W'));
  assert.doesNotMatch(r('courtPlanRequest("近况")'),/赤缎保结/);
  assert.equal(rewrite(progress),progress);
  assert.equal(rewrite('复验赤缎保结后，'+progress),'');
  assert.equal(rewrite(progress.replace('出入记录','供词，发现有出入')),'');
  assert.equal(rewrite(progress.replace('终于肯','拒绝')),'');
});
test('愿意帮腔也能影响局面，但不会替经手人签字。读档、案卷、作证顾虑、当众裁断都用同一说法',()=>{
  for(const roll of [0,99]){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,act:"请李更衣替自己说话，私下许她同掌藏书楼"},'+roll+')');
    assert.equal(row.source,'谋划');
    assert.equal(row.spokenSupport,true);
    assert.doesNotMatch(row.notice,/同掌|藏书楼|出面解释|签了字|请她替自己担保/);
    assert.equal(r('!!latest().ally'),!roll);
    const html=r('UI.courtNewsLine(broadcast(),latest())');
    assert.doesNotMatch(html,/court-guarantee/);
    assert.equal(html.includes('court-support'),!roll);
    if(roll){assert.match(row.notice,/没肯替何贵人说话/);continue}
    assert.match(row.notice,/李更衣当众替何贵人说了话，却没有签字担保/);
    r('read();refresh()');
    assert.ok(r('latest().spokenSupport'));
    assert.equal(r('facts(W)[0].text'),row.notice);
    assert.match(r('latest().next'),/替何贵人说话/);
    assert.match(r('courtWitnessChoice(latest(),{by:A,target:B,holder:W}).why'),/说过话/);
    assert.doesNotMatch(r('UI.sheetPreviewLedger()'),/李更衣为.{0,8}作保|押了名/);
    r('settleCourtPlan(latest())');
    assert.match(r('latest().trail.at(-1).notice'),/李更衣替何贵人说了话/);
    assert.doesNotMatch(r('latest().trail.at(-1).notice'),/作保|签字/);
  }
});

test('查家世只公布双方诉求。不能替本人认底、杜撰名簿内容，结案时也不把旧案由当成核实结果',()=>{
  for(const sentence of ['何贵人说“我母家本是织户”。','旧织户名簿上无何家记录。','李更衣签字为证，证明她母家非织户。']){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,news:proposal.news+'+JSON.stringify(sentence)+'})');
    assert.equal(row.report,'模型写答复');
    assert.match(row.notice,/核对李更衣经手的旧织户名簿.*李更衣签了字/);
    assert.doesNotMatch(row.notice,/织户出身|非织户|本是织户|无何家记录|签字为证/);
    assert.match(r('latest().stake'),/织户出身/);
    r('read();settleCourtPlan(latest());read();refresh()');
    assert.doesNotMatch(r('JSON.stringify(facts(W))'),/织户出身|非织户|本是织户|无何家记录/);
  }
});

test('联名文书虽提到御前，实际相求和已经送到御前仍由收件人区分',()=>{
  for(const delivered of [false,true]){
    const r=game();r(offer);
    const line=delivered?'将赤缎保结递至御前，请先听她陈情':'亲递御前文书，求祁妃联名担保旧部遗孤入学';
    const row=r('step({...invitation,move:"争取",act:'+JSON.stringify(line)+'},false)');
    assert.equal(row.title,delivered?'争取':'试探');
    assert.equal(!!r('latest().firstSpeaker'),delivered);
    assert.match(row.notice,delivered?/先陈情/:/下旬才肯给准话/);
  }
});

test('经手人不能自己威胁自己，也不能凭一次索要原件编出作保的帖子',()=>{
  const r=game();r(registerPlan);
  const bad=r('draft({...proposal,move:"要挟",act:"李更衣当众写信，逼李更衣交出旧织户名簿副本"})');
  assert.match(bad.fallback,/出手人不符/);
  assert.doesNotMatch(bad.fact,/逼李更衣交出/);
  for(const roll of [0,99]){
    const g=game();g(registerPlan);
    const good=g('draft({...proposal,move:"要挟",act:"写信逼李更衣交出旧织户名簿副本",news:"何贵人想拿回旧织户名簿，唐贵妃要求留着核对。"},'+roll+')');
    assert.equal(good.title,'要挟');
    assert.equal(good.source,'谋划');
    assert.doesNotMatch(good.notice,/担保|作保|签字|写信逼/);
    assert.match(good.notice,roll?/收件记录交给了唐贵妃.*复验/:/李更衣不肯再替唐贵妃说明.*来历/);
  }
});

test('请她共署仍是邀约，未获答复不能登出已经会签的备稿',()=>{
  const r=game();r(offer);
  const row=r('step({...invitation,act:"将赤缎保结递至祁妃案前，轻声请她共署",seen:"赤缎保结上两人已经共署",news:"葛贵人想请祁妃用赤缎保结替遗孤担保，双方已经会签。"},false)');
  assert.equal(row.source,'谋划');
  assert.equal(row.title,'试探');
  assert.doesNotMatch(row.notice,/已.*[共会][署签]/);
  assert.match(row.notice,/下旬才肯给准话/);
});

test('来由已交代亲手把联名文书送给谁，答复只接收退结果，不像又送了第二份',()=>{
  for(const roll of [0,99]){
    const r=game();r(offer);
    const news='葛贵人把赤缎保结送给祁妃，请她联名保举旧部遗孤入学。';
    const row=r('prepare();state.npcLife.deliberation.roll='+roll+';staged({...invitation,news:'+JSON.stringify(news)+'});latest().trail[0]');
    assert.ok(row.notice.startsWith(news));
    assert.doesNotMatch(row.notice,/把联名的呈词递给/);
    assert.match(row.notice,roll?/退了回来/:/收下了呈词.*下旬才肯给准话/);
    assert.match(row.impact,/把联名的呈词递给/);
  }
});

test('公开题目里已经点名谁在求援，缺稿时不会让她也去争着给自己说情',()=>{
  const r=game();
  const row=r('step({...base,stake:"谁能在御前替葛贵人说情",news:"祁妃伪造了赤缎保结，想要栽赃葛贵人。"},false)');
  assert.match(row.notice,/葛贵人想找人在御前替自己说情。祁妃却想拦下这件事/);
  assert.doesNotMatch(row.notice,/争下这个机会|伪造|栽赃/);
});

test('公报要对上是哪一方在瞒家世、哪一方在查，不能把猜想写成身世或亲属关系',()=>{
  for(const news of [
    '何贵人要追查唐贵妃的出身，唐贵妃想瞒住自己的家世。何贵人请李更衣担保。',
    '唐贵妃生怕自己的家世被人知晓，何贵人想核对旧织户名簿。',
    '何贵人想瞒住出身，唐贵妃要查旧织户名簿。唐贵妃希望李更衣替何贵人作保。',
    '何贵人想请唐贵妃共谋，一起隐瞒家世。旧织户名簿由李更衣经手。',
    '何贵人想瞒住出身，唐贵妃要查旧织户名簿。李更衣是何贵人的亲妹妹。',
    '何贵人想要瞒住自己是织户之女一事，唐贵妃则要翻出旧织户名簿。',
    '何贵人本是织户出身，她想瞒住家世。唐贵妃执意要查旧织户名簿。',
    '唐贵妃要查何贵人母家是织户，何贵人不愿公开出身，坚持由李更衣经手名簿不外泄。',
    '唐贵妃要查何贵人母家织户出身，何贵人不愿公开出身，只让李更衣经手名簿。',
    '何贵人说要查旧账，怕泄露出身。唐贵妃说要核实旧织户名簿，确认何贵人来历不明。',
    '唐贵妃想对照旧织户名簿，何贵人却想瞒住自己是商户之女。'
  ]){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,news:'+JSON.stringify(news)+'})');
    assert.equal(row.report,'模型写答复',news);
    assert.match(row.notice,/何贵人不想让人知道自己的出身。唐贵妃若想查个明白.*何贵人请李更衣担保/);
    assert.ok(row.notice.endsWith(r('proposal.ifSigned')));
    r('read();refresh()');
    assert.ok(!r('JSON.stringify(facts(A))').includes(news));
    assert.equal(r('latest().ally'),r('A'));
  }
});

test('问名簿能查明什么、谁怀疑谁，仍可以原样报道。交换两人立场只看本案的题目',()=>{
  for(const news of [
    '何贵人要李更衣当众为自己作保，唐贵妃却说旧织户名簿能查明何贵人的出身。',
    '唐贵妃要查何贵人的出身，何贵人便请李更衣替她担保。旧织户名簿由李更衣经手。',
    '唐贵妃想知道名簿上的织户是不是何贵人的父亲。何贵人不愿公开家世，便请经手旧织户名簿的李更衣作保。'
  ]){
    const r=game();r(registerPlan);
    const row=r('draft({...proposal,news:'+JSON.stringify(news)+'})');
    assert.equal(row.notice,news+r('proposal.ifSigned'),news);
  }
  const r=game();r(registerPlan);
  const row=r("draft({...proposal,stake:'唐贵妃的家世能否保密',news:'唐贵妃要查何贵人的出身，何贵人便请李更衣替她担保。旧织户名簿由李更衣经手。'})");
  assert.match(row.notice,/唐贵妃不想让人知道自己的家世。何贵人若想查个明白/);
});

test('出手人过问另一方的门第，无稿时不会请经手人担保她自己的家世',()=>{
  const r=game();r(registerPlan);
  const row=r("draft({...proposal,stake:'何贵人能否查出唐贵妃的家世',news:''})");
  assert.match(row.notice,/何贵人请李更衣替自己的说法作保/);
  assert.doesNotMatch(row.notice,/所报的家世属实/);
});

test('要人替她说话，求助者和收件人不会颠倒。能独立成立的请求可保留，收件人心中的顾虑不随公报发出',()=>{
  for(const topic of ['谁能在御前替她说话','谁能在御前为葛贵人说情']){
    const r=game();r(offer);
    const row=r('step({...invitation,stake:'+JSON.stringify(topic)+'},false)');
    assert.match(row.notice,/葛贵人想找人在御前[为替]自己说[话情]，便去请祁妃帮忙/);
  }
  const lead='葛贵人想请祁妃联名递上赤缎保结，保举遗孤入学';
  for(const concern of ['；祁妃忌被问起母家，怕牵连，不愿出面。','，却恐祁妃趁机排挤，暗中提防。']){
    const r=game();r(offer);
    const row=r('step({...invitation,news:'+JSON.stringify(lead+concern)+'},false)');
    assert.ok(row.notice.startsWith(lead+'。'));
    assert.equal(row.report,'模型写来由');
    assert.match(row.notice,/祁妃收下了呈词/);
    assert.doesNotMatch(row.notice,/母家|不愿出面|排挤|提防/);
    const bad=game();bad(offer);
    const wrong=bad('step({...invitation,news:'+JSON.stringify(lead+'，祁妃一口答应'+concern)+'},false)');
    assert.equal(wrong.report,'据实简述');
  }
});

test('先点名争执，再写暗招。同一件东西可用简称，不放过借此另谋的私心',()=>{
  const r=game();r(offer);
  const prompt=r('prepare();courtPlanRequest("旬首")');
  assert.match(prompt,/"pair":""[^}]*"news":"","move":""/);
  assert.match(prompt,/公开的分歧.*顾虑[\s\S]*只交游戏.*move只填/);
  const act='将联名短笺送至祁妃殿前，实请其联名签署';
  const news='祁妃想用联名短笺替母家求一件事；葛贵人欲借此笺登门求靠山';
  const step=(copy)=>{const play=game();play(offer);
    return play('step({...invitation,item:"联名短笺",act:'+JSON.stringify(act)+',news:'+JSON.stringify(copy)+'},false)')};
  const trimmed=step(news+'，却恐祁妃借机排挤，暗中忌惮。');
  assert.ok(trimmed.notice.startsWith(news+'。'));
  assert.doesNotMatch(trimmed.notice,/忌惮|排挤/);
  assert.equal(step(news.replace('借此笺','借此')).report,'据实简述');
  assert.equal(step(news+'，暗中另找人动手。').report,'据实简述');
});

// 新提案由实际的出手人、对手和经手人组成一份公报，背景不重复编写请托和答复。
test('新公报按实际角色串起争端与作保结果，换边时角色不串线',()=>{
  const r=game();r(registerPlan);
  const row=r('draft({...proposal,stake:"名簿损坏由谁负责",news:"唐贵妃想请何贵人担保，李更衣不愿签字。",ifSigned:null,ifRefused:null},99)');
  assert.equal(row.title,'结盟');
  assert.equal(row.success,false);
  assert.match(row.notice,/何贵人与唐贵妃的争议是「名簿损坏由谁负责」/);
  assert.match(row.notice,/何贵人请经手旧织户名簿的李更衣为自己的说法担保/);
  assert.match(row.notice,/李更衣怕被牵连，拒绝替何贵人担保/);
  assert.doesNotMatch(row.notice,/唐贵妃想请何贵人担保|李更衣签了字/);
  assert.equal(row.report,'据实简述');
  const reverse=r(`const c=latest();const p={pair:{a:B,b:A},news:"何贵人请唐贵妃作保，唐贵妃拒绝。"};
    courtMoveDispatch(c,p,'结盟',true,courtBondResult(npcLifeName(B),npcLifeName(A),npcLifeName(W),'结盟',true,false,false),'',false)`);
  assert.match(reverse.notice,/唐贵妃请经手旧织户名簿的李更衣为自己的说法担保/);
  assert.match(reverse.notice,/李更衣签了字，愿意为唐贵妃的说法作保/);
  assert.doesNotMatch(reverse.notice,/何贵人请唐贵妃|拒绝/);
  r('read();refresh()');
  assert.equal(r('facts(W)[0].text'),row.notice);
  const html=r('UI.layoutLedgerHtml()');
  assert.match(html,/第 \d+ 旬/);
  assert.match(html,/名簿损坏由谁负责/);
});

test('作保和回绝照结算结果分别入账，打开暗账不等于读了旬报，读档和再读均不加第二次',()=>{
  for(const roll of [0,99]){
    const r=game();r(registerPlan);r('draft(proposal,'+roll+')');
    const kind=roll?'回绝':'作保',tag=roll?'有隙':'盟友';
    assert.equal(r('PalaceBonds.pair(state,A,W).events[0].by'),r('W'));
    assert.equal(r('PalaceBonds.pair(state,A,W).events[0].kind'),kind);
    const before=r('courtTie(W,A)');
    assert.equal(r('UI.sheetPreviewLedger();PalaceBonds.known(state).length'),0);
    r('read();read();refresh();read()');
    assert.equal(r('courtTie(W,A)'),before);
    assert.equal(r('PalaceBonds.known(state).length'),1);
    assert.equal(r('PalaceBonds.known(state)[0].tag'),tag);
    assert.equal(r('PalaceBonds.known(state)[0].events.length'),1);
    assert.match(r('UI.sheetPalaceBonds()'),/李更衣.*何贵人.*旧织户名簿/s);
    assert.doesNotMatch(r('UI.sheetPalaceBonds()'),/家中旧债|她弟弟谋差|私心/);
    assert.equal(r('layoutAllies(state,A,"player").includes(W)'),!roll);
  }
});
test('构陷只有出手人记得，受害人和经手人不靠后台账猜出主谋，出手时的分歧有真实依据',()=>{
  const r=game();
  r('step(base);const saved=latest().trail[0]');
  assert.equal(r('saved.title'),'设局');
  assert.equal(r('PalaceBonds.view(state,A,B).event.kind'),'构陷');
  assert.equal(r('PalaceBonds.view(state,B,A)'),undefined);
  assert.equal(r('courtTie(B,A)'),-25);
  assert.doesNotMatch(r('PalaceBonds.brief(state,B,[A],true)+PalaceBonds.brief(state,W,[A],true)'),/下手|逃军|赤缎|设局/);
  assert.equal(r('PalaceBonds.known(state).length'),0);
  assert.equal(r('courtTension(B,A,latest()).origin'),undefined);
  assert.equal(r('courtTension(A,B,latest()).origin'),r('latest().id'));
});

test('设局到复验逐旬留痕。告发和未核口供不能列为事实，裁决读过才出现在宫谱，并能在后续利害中引回本案',()=>{
  const r=game();
  r(`step(base);const original=latest().id,unknown=ask();say(unknown);`);
  assert.equal(r('PalaceBonds.known(state).length'),0);
  assert.equal(r('PalaceBonds.view(state,B,A)'),undefined);
  r('step(answer);step(appeal)');
  assert.equal(r('PalaceBonds.known(state).length'),0);
  assert.doesNotMatch(r('UI.sheetPalaceBonds()'),/赤缎|祁妃|查实/);
  r('refresh();step(null,false)');
  assert.equal(r('latest().proven'),true);
  assert.equal(r('PalaceBonds.view(state,B,A).event.kind'),'查实');
  assert.equal(r('PalaceBonds.known(state).length'),0);
  r('read();refresh();read()');
  assert.match(r('UI.sheetPalaceBonds()'),/查实.*赤缎保结/s);
  assert.doesNotMatch(r('UI.sheetPalaceBonds()'),/逃军|私下留着|旧部之力/);
  assert.equal(r("PalaceBonds.pair(state,A,B).seen.filter(e=>e.kind==='查实').length"),1);
  assert.equal(r('courtTension(B,A,latest()).origin'),r('original'));
  assert.match(r('courtTension(B,A,latest()).reason'),/查实.*赤缎保结/);
  r("state.turn+=13");
  assert.equal(r('courtTension(B,A,latest())?.origin'),undefined);
  assert.doesNotMatch(r("courtTension(B,A,latest())?.reason||''"),/查实|赤缎保结|旧怨/);
});
test('经手人受压后真正交出记录才算相助，拒绝作证不会虚构既有盟约或透露施压者',()=>{
  for(const roll of [0,99]){
    const r=game();
    r(registerPlan);
    r('draft({...proposal,move:"要挟",act:"写信逼李更衣交出旧织户名簿副本",news:"何贵人想拿回旧织户名簿，唐贵妃要求留着核对。"},'+roll+');read()');
    assert.equal(r('PalaceBonds.pair(state,W,B)?.events.at(-1).kind'),roll?'相助':undefined);
    assert.equal(r('PalaceBonds.known(state).length'),roll?1:0);
    assert.doesNotMatch(r('UI.sheetPalaceBonds()'),/作保|盟友|施压|何贵人/);
  }
});

// 吩咐在同一次剧情回包中核对实作。旧版文本预览和后台计划都不能提交案件。
test('吩咐依同一次回执核实原文和公开案卷，不凭行动字眼、暗账或已过期的计划出手',()=>{
  const r=game();
  r(`step(base,false);const c=latest(),text='赤缎保结请分别保管，稍后再看要不要追问。';
    const sheet=()=>courtOrderBook(state,text),before=sheet();
    const received=(book,action,patch={},proof='正副两份已各有签押。')=>({
      narrative:proof,courtOrders:[{ref:book.entries.find(x=>x.opt.action===action).view.ref,
        quote:'赤缎保结请分别保管',receipt:proof,stage:'done',...patch}]});
    read();const proposal=sheet();`);
  assert.equal(r('before'),null);
  assert.doesNotMatch(r('courtOrderPrompt(proposal)'),/北仓雪案|针孔|旧部|迫她撤名/);
  assert.equal(r('courtOrderReceipt(proposal,{narrative:"赤缎保结已经封存。" }).length'),0);
  for(const bad of ["{stage:'withdrawn'}","{ref:'C99999'}","{receipt:'暗中另押一份'}","{quote:'把原件丢进火里'}"]){
    assert.equal(r(`{const page=sheet();courtOrderReceipt(page,received(page,'protect',${bad})).length}`),0);
  }
  assert.ok(!r('c.moves.protect'));
  r(`const old=sheet(),done=received(old,'protect');c.trail.push({title:'新证',fact:'经手人已经更换。'});`);
  assert.equal(r('courtOrderReceipt(old,done).length'),0);
  assert.ok(!r('c.moves.protect'));
  r(`c.trail.pop();const accepted=sheet(),payload=received(accepted,'protect');`);
  assert.match(r('courtOrderReceipt(accepted,payload)[0].report'),/封存凭据/);
  assert.equal(r('courtOrderReceipt(accepted,payload).length'),0);
  assert.equal(r("c.trail.filter(t=>t.move==='protect').length"),1);
  assert.equal(r("sheet().entries.some(x=>x.opt.action==='protect')"),false);
});

test('封条处分只接已执行的原单，询问、最后撤回、读档换人和旧单重放均不罚',()=>{
  const r=game();
  r(`step(base);act('把赤缎保结封好');
    const orderBook=()=>courtOrderBook(state,'把赤缎保结投井。');
    const request=order=>({narrative:'绳结断了，当差的撞见了。',courtOrders:[{
      ref:order.entries.find(x=>x.opt.sealed).view.ref,quote:order.input,receipt:'绳结断了',stage:'done'}]});
    const change=orderBook(),reply=request(change);reply.courtOrders.push({...reply.courtOrders[0],stage:'withdrawn'});
    const waiting=orderBook(),waitingResult=request(waiting);`);
  assert.equal(r('courtOrderReceipt(change,reply).length'),0);
  assert.equal(r('courtOrderReceipt(orderBook(),{narrative:"她问要不要投井",courtOrders:[]}).length'),0);
  assert.equal(r('mlFavor(state)'),10);
  r('refresh()');
  assert.equal(r('courtOrderReceipt(waiting,waitingResult).length'),0);
  r('const take=orderBook(),result=request(take)');
  assert.match(r('courtOrderReceipt(take,result)[0].report'),/宠爱 −8，忌惮 −5/);
  assert.equal(r('courtOrderReceipt(take,result).length'),0);
  assert.equal(r('mlFavor(state)'),2);
  assert.equal(r("mlAttr(state,'忌惮')"),15);
});

test('递话未达、劝说受阻及多位当事人分开核实，出现会面只等亲口回应',()=>{
  const r=game();
  r(`state.npcLife={currents:[],news:[]};const note='告诉桑嫔我愿出面，另请祁妃消气。';
    const draft=()=>courtOrderBook(state,note);
    const row=(page,id,action,stage,receipt)=>({ref:page.entries.find(x=>x.opt.target===id&&x.kind===action&&!x.rival).view.ref,
      quote:note,stage,receipt});
    const first=draft(),missed=row(first,W,'相助','missed','信尚未送到桑嫔手上');
    const denied=row(first,A,'劝和','refused','祁妃不肯罢休');
    const p={narrative:'信尚未送到桑嫔手上。祁妃不肯罢休。',courtOrders:[missed,denied]};`);
  assert.equal(r('courtOrderReceipt(first,{...p,hasEvent:true}).length'),0);
  assert.equal(r('courtOrderReceipt(draft(),p).length'),2);
  assert.ok(r('state.npcLife.counsels.find(x=>x.who===W).failed'));
  assert.equal(r('state.npcLife.counsels.find(x=>x.who===A).level'),0);
  assert.equal(r("courtOrderReceipt(draft(),{...p,courtOrders:[{...denied,stage:'done'}]}).length"),0);
});
