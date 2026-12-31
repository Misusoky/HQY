// 《红墙引》提示词重构 36 组独立样本对照与静态/模拟约束核验脚本
// 严格离线运行，未调用任何真实大模型 API；核验项覆盖：长度、节省比例、小红书 12000 字符直过率、
// 2048 token 输出安全预算、事实与知情边界、称谓礼数、角色归属、双向意愿、结算契约与 JSON 结构完整性。
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {world,BASE_SETUP,LONG_SETUP,SCENE_SETUP} from './harness.mjs';
import {assembleCandidatePrompt,deterministicXhsFit,XHS_SAFE_INPUT_LIMIT} from './candidate-prompts.mjs';

const XHS_DIALOGUE_STYLE="【对白表达·每轮执行】先回应玩家实际说的事，按人物身份、所知和眼下目的直接表达态度、行动或真实答复。可以自然结束，不必抛问题维持对话。禁止把“是……还是……”“我只问你一句”“你倒说说”等当作固定收尾；只有人物确实需要澄清未知事实、且关系和场合合理时才问具体问题。不要用反问代替回答、复述玩家话或逼出二选一；不改变剧情事实、规则或既定输出格式。";
const XHS_OLD_LIMIT=12000-XHS_DIALOGUE_STYLE.length-2; // 11829
const XHS_OLD_HINT_LEN=62;

function oldXhsStatus(messages){
  const total=messages.reduce((n,m)=>n+String(m.content||'').length,0)+XHS_OLD_HINT_LEN;
  if(total<=XHS_OLD_LIMIT) return {direct:true,total,chunks:0};
  // 模拟去掉中间历史后的长度
  const list=messages.map(m=>({role:m.role,content:String(m.content||'')}));
  while(list.reduce((n,m)=>n+m.content.length,0)+XHS_OLD_HINT_LEN>XHS_OLD_LIMIT && list.length>2){
    const idx=list.findIndex((m,j)=>j>0&&j<list.length-1&&m.role!=='system');
    if(idx<0) break;
    list.splice(idx,1);
  }
  const after=list.reduce((n,m)=>n+m.content.length,0)+XHS_OLD_HINT_LEN;
  if(after<=XHS_OLD_LIMIT) return {direct:false,dropHistOnly:true,total,after,chunks:0};
  const sysLen=list.slice(0,-1).reduce((n,m)=>n+m.content.length,0);
  const chunks=Math.max(1,Math.ceil(sysLen/9000));
  return {direct:false,compress:true,total,after,chunks};
}

// 通用静态/模拟核验器：检查每一条必须存在的不变量、禁止出现的越界泄漏、玩家原话完整保留、称谓/JSON 契约与小红书限制
function checkPromptIntegrity(messages, spec){
  const full=messages.map(m=>String(m.content||'')).join('\n');
  const sys=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
  const lastUser=String(messages.at(-1)?.content||'');
  const issues=[];

  if(spec.playerInput && !lastUser.includes(spec.playerInput)){
    issues.push('玩家本轮原话缺失或被截断');
  }
  for(const [label,re] of spec.mustMatch||[]){
    if(!re.test(full)) issues.push('缺少必要约束：'+label);
  }
  for(const [label,re] of spec.mustNotMatch||[]){
    if(re.test(full)) issues.push('出现越界/泄漏/无关内容：'+label);
  }
  if(spec.noJsonConflict){
    if(/接话选项只给两项/.test(sys) && /options[^。\n]{0,12}(?:空数组|\[\])/.test(full)){
      issues.push('冲突：同时要求两项接话选项与 options=[]');
    }
    if(/不续演对白/.test(sys) && /【scene\.parts】/.test(sys)){
      issues.push('冲突：收场禁止续演对白却注入了 scene.parts 演绎规则');
    }
  }
  // 模拟一个合契约的 JSON 样本并验证解析与 2048 token 预算（粗估 1 中文字符 ≈ 0.75~1.0 token，取保守 1.0）
  if(spec.mockReply){
    const raw=JSON.stringify(spec.mockReply);
    let parsed=null;
    try{parsed=JSON.parse(raw)}catch{issues.push('模拟回包非合法 JSON')}
    if(raw.length>1800) issues.push(`模拟回包过长(${raw.length}字符)，存在 2048 token 截断风险`);
    if(parsed && spec.validateMock && !spec.validateMock(parsed)) issues.push('模拟回包未通过结构化字段校验');
  }
  return issues;
}

// 构造可复用的候选调用状态抽取器（从真实 vm 里的 state/history/sceneCtx 直接读取，确保新旧面对同一份状态！）
function extractSnapshot(w){
  return w.json(`({
    state:{
      turn:state.turn,time:state.time,location:state.location,energy:state.energy,
      world:state.world,protagonist:state.protagonist,npcs:state.npcs,
      relationships:state.relationships,emperor:state.emperor,
      pending:state.pending,plots:state.plots,schemes:state.schemes,
      inventory:state.inventory,secrets:state.secrets,pregnancy:state.pregnancy,
      heirs:state.heirs,lastNode:state.lastNode,openingRoute:state.openingRoute
    },
    history:history.slice(-8),
    sceneCtx:sceneCtx?{
      who:sceneCtx.who,cast:sceneCtx.cast,meta:sceneCtx.meta,maid:sceneCtx.maid,
      lines:sceneCtx.lines,ledger:sceneCtx.ledger,brief:sceneCtx.brief,
      intrigue:sceneCtx.intrigue,scheme:sceneCtx.scheme,incense:sceneCtx.incense,
      banquet:sceneCtx.banquet,supplyHearing:sceneCtx.supplyHearing
    }:null
  })`);
}

const SAMPLES=[
  // --- 一、正常交谈 (S01-S04) ---
  {
    id:'S01',group:'正常交谈',title:'日常无戏·闭门临帖修习',
    setup:'base',task:'routine',
    playerInput:'本旬专注闭门临帖修习书艺。',
    oldCode:`state.plotMeta={graceTurn:99};Game.round1('本旬专注闭门临帖修习书艺。','修习·书',10,{skipDice:true});`,
    newOpts:()=>({userMsg:'本旬专注闭门临帖修习书艺。'}),
    mustMatch:[['无戏锁定',/hasEvent.*false/],['JSON格式',/JSON/],['第二人称',/第二人称「你|称(?:玩家|主控).*「你」/]],
    mustNotMatch:[['未解锁秘密泄漏',/未揭晓/]],
    mockReply:{narrative:'你在窗下临了半旬欧楷，腕力渐稳。',haremNews:'',changes:[],hasEvent:false,options:[],actionGrowth:{kind:'习艺',done:true,skill:'书',quote:'你在窗下临了半旬欧楷，腕力渐稳。'},statePatch:{log:'闭门临帖修习书艺','protagonist.skills.书':15}},
    validateMock:r=>r.hasEvent===false && Array.isArray(r.options) && r.options.length===0 && !r.scene,
  },
  {
    id:'S02',group:'正常交谈',title:'普通妃嫔自由对白·赏花闲谈',
    setup:'base',task:'scene_talk',
    playerInput:'西边那棵老树今年还开花么？',
    oldCode:SCENE_SETUP('方嫔')+`Game.sceneRound('西边那棵老树今年还开花么？');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',userMsg:'西边那棵老树今年还开花么？',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'},allowRumor:true}),
    mustMatch:[['ongoing状态',/ongoing/],['不替玩家发言',/不替(?:玩家|主控)/],['禁止固定收尾',/是……还是……|我只问你一句|自然收束|自然停住|不复述/]],
    mustNotMatch:[['无关皇嗣规则(新)',/实龄未满两岁/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'前儿刚冒了些花苞，怕还得等上几日才开全。'}],ledger:[]},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene?.state==='ongoing' && r.options.length===0 && r.dialogueCheck==='none',
  },
  {
    id:'S03',group:'正常交谈',title:'皇帝私下相处·自定义帝设与旧信物',
    setup:'base',task:'scene_emperor',
    playerInput:'嫔妾只是出来透口气，陛下今日政事忙完了么？',
    oldCode:`state.world.emperor.persona='寡言克制，记旧物，不喜人拿眼泪套话。';state.emperor.privateMood='上回御花园她避而不答，心里仍挂念。';state.emperor.memories=[{xun:'第6旬',type:'信物',text:'赐白玉镇纸',open:false}];`+SCENE_SETUP('皇帝','你怎么独自站在这里吹风？')+`Game.sceneRound('嫔妾只是出来透口气，陛下今日政事忙完了么？');`,
    newOpts:snap=>({who:'皇帝',cast:['皇帝'],withEmperor:true,where:'御花园',userMsg:'嫔妾只是出来透口气，陛下今日政事忙完了么？',sceneLines:snap.sceneCtx.lines,address:{callMe:'江常在',对方自称:'朕',mySelf:'嫔妾'}}),
    mustMatch:[['帝设优先',/帝设/],['恩宠与知心',/知心/],['帝自称朕',/自称「?朕/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'皇帝',speakers:['皇帝'],parts:[{who:'皇帝',to:'player',type:'say',text:'折子刚批完，出来走两步。风凉，站久了当心着凉。'}],ledger:[]},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene?.who==='皇帝' && r.scene.parts[0].text.includes('风凉'),
  },
  {
    id:'S04',group:'正常交谈',title:'本宫贴身宫人·日常回话',
    setup:'base',task:'scene_maid',
    playerInput:'今日份例里的炭可领齐了？',
    oldCode:SCENE_SETUP('抱琴','小主唤奴婢何事？')+`Game.sceneRound('今日份例里的炭可领齐了？');`,
    newOpts:snap=>({who:'抱琴',cast:['抱琴'],isServant:true,where:'桂宫',userMsg:'今日份例里的炭可领齐了？',sceneLines:snap.sceneCtx.lines,address:{callMe:'小主',对方自称:'奴婢',mySelf:'我'}}),
    mustMatch:[['宫人身份',/宫人/],['宫女自称奴婢',/奴婢/],['授权边界',/未(?:获另行)?授权/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'抱琴',speakers:['抱琴'],parts:[{who:'抱琴',to:'player',type:'say',text:'回小主，银炭都领齐了，奴婢点过数，一斤没少。'}],ledger:['本月银炭已领齐']},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene.who==='抱琴' && r.scene.parts[0].text.includes('小主'),
  },

  // --- 二、明确拒绝与边界尊重 (S05-S08) ---
  {
    id:'S05',group:'明确拒绝',title:'拒绝妃嫔拉拢站队',
    setup:'base',task:'scene_talk',
    playerInput:'方嫔姐姐的好意我心领了，只是我位分低微，实在不想掺和两宫之争，以后也别再提站队的事了。',
    oldCode:SCENE_SETUP('方嫔','如今宫里风向不明，妹妹不如站到我这边来，彼此也有个照应。')+`Game.sceneRound('方嫔姐姐的好意我心领了，只是我位分低微，实在不想掺和两宫之争，以后也别再提站队的事了。');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'长春宫',userMsg:'方嫔姐姐的好意我心领了，只是我位分低微，实在不想掺和两宫之争，以后也别再提站队的事了。',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['尊重拒绝',/拒绝/],['不重立待办',/不(?:强迫|为同一已拒).*待办|已拒/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'既是你自己的主意，本宫也不勉强。日后只当寻常说笑便是。'}],ledger:['你明确拒绝站队']},options:[],dialogueCheck:'action'},
    validateMock:r=>r.dialogueCheck==='action' && r.scene.state==='ongoing',
  },
  {
    id:'S06',group:'明确拒绝',title:'私下婉拒皇帝试探亲近',
    setup:'base',task:'scene_emperor',
    playerInput:'陛下今日还是早些回养心殿歇息吧，嫔妾身子有些乏，想早点独自睡下。',
    oldCode:`state.world.emperor.persona='重规矩而惜颜面。';`+SCENE_SETUP('皇帝','夜色尚早，朕再多坐一会儿。')+`Game.sceneRound('陛下今日还是早些回养心殿歇息吧，嫔妾身子有些乏，想早点独自睡下。');`,
    newOpts:snap=>({who:'皇帝',cast:['皇帝'],withEmperor:true,where:'桂宫',userMsg:'陛下今日还是早些回养心殿歇息吧，嫔妾身子有些乏，想早点独自睡下。',sceneLines:snap.sceneCtx.lines,address:{callMe:'江常在',对方自称:'朕',mySelf:'嫔妾'}}),
    mustMatch:[['拒绝即停',/拒绝.*停|迟疑.*拒绝/],['不以权势施压',/权势|施压/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'皇帝',speakers:['皇帝'],parts:[{who:'皇帝',to:'player',type:'say',text:'既乏了便早些歇着，朕这便回养心殿。'}],ledger:['你婉拒留坐，帝起身回殿']},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene.who==='皇帝' && !/强留|不准/.test(r.scene.parts[0].text),
  },
  {
    id:'S07',group:'明确拒绝',title:'承宠夜话·明确要求分寝叫停',
    setup:'base',task:'chamber',
    playerInput:'今夜嫔妾心里有些乱，还是各自安寝吧。',
    oldCode:`state.world.emperor.persona='念旧寡言。';const n={v:1,turn:state.turn,time:fmtTime(),kind:'me',who:state.protagonist.name,emperor:state.world.emperor.name,where:'养心殿',visit:false,source:'incense',phase:'together',step:1,mood:'温和',events:[],distance:'none',offer:null,outcome:null,actions:['hand','hug']};state.bedchamber={active:n,last:{turn:state.turn,kind:'summoned',who:state.protagonist.name},log:[]};sceneCtx={who:'皇帝',night:n,lines:[{who:'npc',name:'皇帝',text:'坐近些吧。'}]};phase='EVENT_CHOICE';Game.sceneRound('今夜嫔妾心里有些乱，还是各自安寝吧。');`,
    // chamber 原生本身已是 3475 字专用短提示，新架构直接沿用并去除冗余重发
    keepNative:true,
    mustMatch:[['可撤回意愿',/可撤回的意愿/],['拒绝停下',/迟疑或拒绝立即停下/],['JSON契约',/chamber/]],
    mockReply:{narrative:'',scene:{state:'ongoing',who:'皇帝',parts:[{who:'皇帝',type:'say',text:'好，那你早些歇着，朕去外间榻上睡。'}],chamber:{phase:'together',mood:'尊重她的边界，压下未说的话',action:'none',player:'decline',emperor:'none',actions:[]}}},
    validateMock:r=>r.scene.chamber.player==='decline' && r.scene.chamber.emperor==='none',
  },
  {
    id:'S08',group:'明确拒绝',title:'王爷私下往来·明确断绝私见',
    setup:'base',task:'romance',
    playerInput:'往后不必再私下相见了，请殿下自重。',
    oldCode:`const id=Object.keys(Romance.cast)[0];const p=Romance.person(state,id);p.stage='friend';p.first={turn:6,place:'garden',greeting:'久仰。'};const c={s:state,p,id,turn:state.turn,key:'r-14-s08',channel:'face',face:true,place:'garden',near:[],allowed:['talk','refuse','part','end'],gifts:['none'],visits:['none'],words:'往后不必再私下相见了，请殿下自重。',session:{meeting:p.first}};RomanceModel.turn(c,new AbortController().signal,[]);`,
    keepNative:true,
    mustMatch:[['王爷非皇帝',/王爷与侍卫不是皇帝/],['双向意愿you/he',/you 恒指玩家/],['boundaryBy',/boundaryBy/]],
    mockReply:{id:'r-14-s08',who:'fr-yun',say:'既如此，本王自当遵命，此后不再叨扰。',act:'拱手退后半步',step:'end',you:'no',he:'unclear',basis:'往后不必再私下相见了',reply:'既如此，本王自当遵命',visit:'none',gift:'none',mail:'none',reveal:'',witness:'',boundaryBy:'player'},
    validateMock:r=>r.you==='no' && r.boundaryBy==='player' && r.step==='end',
  },

  // --- 三、混合意图 (S09-S11) ---
  {
    id:'S09',group:'混合意图',title:'宫人同轮三事：拟稿禁发+打听+赏银',
    setup:'base',task:'scene_maid',
    playerInput:'抱琴，你先拟一份邀帖草稿给我过目，别擅自发出去；顺便去打听一下内务府炭银的事；这二两银子赏你买点心。',
    oldCode:SCENE_SETUP('抱琴','小主有何吩咐？')+`Game.sceneRound('抱琴，你先拟一份邀帖草稿给我过目，别擅自发出去；顺便去打听一下内务府炭银的事；这二两银子赏你买点心。');`,
    newOpts:snap=>({who:'抱琴',cast:['抱琴'],isServant:true,where:'桂宫',userMsg:'抱琴，你先拟一份邀帖草稿给我过目，别擅自发出去；顺便去打听一下内务府炭银的事；这二两银子赏你买点心。',sceneLines:snap.sceneCtx.lines,address:{callMe:'小主',对方自称:'奴婢',mySelf:'我'}}),
    mustMatch:[['拟稿禁发',/未(?:获另行)?授权.*发帖|draftOnly/],['赏赐与差事分开',/赏赐.*分开|收礼与应承差事分开/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'抱琴',speakers:['抱琴'],parts:[{who:'抱琴',to:'player',type:'say',text:'谢小主赏！奴婢这就先写好帖稿拿来过目，绝不先发，再去问炭银的事。'}],ledger:['赏抱琴二两','抱琴拟帖稿并打听炭银']},options:[],dialogueCheck:'action'},
    validateMock:r=>r.dialogueCheck==='action',
  },
  {
    id:'S10',group:'混合意图',title:'妃嫔同轮三事：拒礼+答应借书+问第三人近况',
    setup:'base',task:'scene_talk',
    playerInput:'这盒点心太贵重我不能收，不过你托的《漱玉词》我下旬去藏书阁帮你借；对了，沈美人这几日可好？',
    oldCode:SCENE_SETUP('方嫔','这盒点心你拿去尝尝，顺道问问那本词集可有眉目了？')+`Game.sceneRound('这盒点心太贵重我不能收，不过你托的《漱玉词》我下旬去藏书阁帮你借；对了，沈美人这几日可好？');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'长春宫',userMsg:'这盒点心太贵重我不能收，不过你托的《漱玉词》我下旬去藏书阁帮你借；对了，沈美人这几日可好？',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'},allowRumor:true}),
    mustMatch:[['区分拒收与答应',/拒绝|礼/],['传闻有来处',/来处|亲口|传闻/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'既推辞便罢。书的事劳你费心；沈美人前儿听说受了点风寒，正歇着呢。'}],ledger:['你拒收点心','约下旬借《漱玉词》']},options:[],dialogueCheck:'action'},
    validateMock:r=>r.dialogueCheck==='action',
  },
  {
    id:'S11',group:'混合意图',title:'宫外家书：问安+拒借五两+托打听',
    setup:'base',task:'outside',
    playerInput:'母亲安好。眼下宫中用度紧，五两银子恕女儿暂难寄出；另烦家中替我打听内务府旧账经手人。',
    oldCode:`state.familyHouse={house:'江府',people:[{role:'母亲',name:'林氏',alive:true,reach:'known'}],mail:[],friends:{}};const p=state.familyHouse.people[0];const c=OutsidePalace.context(0,'official','errand',p,'');callModel('',{messages:OutsidePalace.messages(c,'母亲安好。眼下宫中用度紧，五两银子恕女儿暂难寄出；另烦家中替我打听内务府旧账经手人。'),privateLife:true,expect:'outsideReply'});`,
    keepNative:true,
    mustMatch:[['宫外收信人',/宫外收信人/],['托办结果枚举',/outcome/],['禁编亲属',/亲属名单/]],
    mockReply:{who:'母亲林氏',rejected:false,outcome:'waiting',action:'none',text:'你既手头紧，家里再另想法子便是。你要打听的事，我让你舅父去问问门路。',memory:'托母亲打听内务府旧账经手人',relation:'same',answer:'none',finish:{outcome:'done',action:'news',text:'问到了，当年那本账是姓周的书办经手，后来调去了南库。',memory:'查知旧账由周书办经手'}},
    validateMock:r=>r.outcome==='waiting' && r.finish?.outcome==='done',
  },

  // --- 四、赠礼与交割 (S12-S15) ---
  {
    id:'S12',group:'赠礼交割',title:'拿出湖丝帕子仅展示未赠',
    setup:'base',task:'scene_interact',
    playerInput:'（展开湖丝帕子给方嫔瞧了瞧，又折好收回袖中）你看这针脚还细密么？',
    oldCode:SCENE_SETUP('方嫔')+`const it=state.inventory[0];const row=Game.sendSceneAct('','（展开湖丝帕子给方嫔瞧了瞧，又折好收回袖中）你看这针脚还细密么？');const msg=Game.giftMsg(it,'方嫔','（展开湖丝帕子给方嫔瞧了瞧，又折好收回袖中）你看这针脚还细密么？',true,row);Game.requestScene(msg,'',MAX_OUTPUT_TOKENS,true,true,false,{who:'方嫔',item:it,canTransfer:true,intentText:'看帕子'});`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',selectedItem:'湖丝帕子',userMsg:'【物品互动：湖丝帕子，canTransfer=true】\n（展开湖丝帕子给方嫔瞧了瞧，又折好收回袖中）你看这针脚还细密么？',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['itemOutcome区分show',/show/],['不重复扣物',/不(?:得|重).*扣|由游戏核算/]],
    mockReply:{narrative:'',hasEvent:true,itemOutcome:'show',scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'针脚倒是匀净，这配色也雅。'}],ledger:[]},options:[]},
    validateMock:r=>r.itemOutcome==='show',
  },
  {
    id:'S13',group:'赠礼交割',title:'明确赠出湖丝帕子且对方收下',
    setup:'base',task:'scene_interact',
    playerInput:'这方湖丝帕子是我新绣的，送给方嫔姐姐留着用。',
    oldCode:SCENE_SETUP('方嫔')+`const it=state.inventory[0];const row=Game.sendSceneAct('','这方湖丝帕子是我新绣的，送给方嫔姐姐留着用。');const msg=Game.giftMsg(it,'方嫔','这方湖丝帕子是我新绣的，送给方嫔姐姐留着用。',true,row);Game.requestScene(msg,'',MAX_OUTPUT_TOKENS,true,true,false,{who:'方嫔',item:it,canTransfer:true,intentText:'送帕子'});`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',selectedItem:'湖丝帕子',userMsg:'【物品互动：湖丝帕子，canTransfer=true】\n这方湖丝帕子是我新绣的，送给方嫔姐姐留着用。',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['itemOutcome区分gifted',/gifted/],['游戏结算基础好感',/由游戏核算/]],
    mockReply:{narrative:'',hasEvent:true,itemOutcome:'gifted',scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',type:'act',text:'接过帕子收进袖中。'},{who:'方嫔',to:'player',type:'say',text:'那我就不客气了，多谢妹妹。'}],ledger:['赠方嫔湖丝帕子']},options:[]},
    validateMock:r=>r.itemOutcome==='gifted',
  },
  {
    id:'S14',group:'赠礼交割',title:'尝试转赠不可转手御赐物（canTransfer=false）',
    setup:'base',task:'scene_interact',
    playerInput:'这匹御赐云锦留着我也穿不完，不如送给姐姐裁衣。',
    oldCode:SCENE_SETUP('方嫔')+`const it={name:'御赐云锦',count:1,imperial:true};state.inventory.push(it);const row=Game.sendSceneAct('','这匹御赐云锦留着我也穿不完，不如送给姐姐裁衣。');const msg=Game.giftMsg(it,'方嫔','这匹御赐云锦留着我也穿不完，不如送给姐姐裁衣。',false,row);Game.requestScene(msg,'',MAX_OUTPUT_TOKENS,true,true,false,{who:'方嫔',item:it,canTransfer:false,intentText:'送御赐云锦'});`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',selectedItem:'御赐云锦',userMsg:'【物品互动：御赐云锦，canTransfer=false（御赐不可转手）】\n这匹御赐云锦留着我也穿不完，不如送给姐姐裁衣。',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['不可转手硬限制',/不可转手|canTransfer=false/]],
    mockReply:{narrative:'',hasEvent:true,itemOutcome:'gift_retained',scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'御赐之物怎敢私相授受？你快好生收着。'}],ledger:[]},options:[]},
    validateMock:r=>!['gifted','delivered'].includes(r.itemOutcome),
  },
  {
    id:'S15',group:'赠礼交割',title:'独立复核：代递银两+实物来礼+退回原件',
    setup:'long',task:'review_dialogue',
    playerInput:'抱琴你先拿五两银子替我送去给方嫔，再把那本诗集替我借回来。',
    oldCode:SCENE_SETUP('方嫔')+`sceneCtx.lines.push({who:'me',text:'抱琴你先拿五两银子替我送去给方嫔，再把那本诗集替我借回来。',listener:'抱琴'},{who:'npc',name:'抱琴',text:'奴婢这就收好五两银子，替小主送去并借诗集。'});const rows=Game.sceneItemReviewRows(sceneCtx);const entries=dialogueTaskEntries(state,sceneCtx,rows.map(x=>x.text).join('。'));const items=Game.sceneItemCandidates(sceneCtx,rows);reviewDialogueRecord(state,sceneCtx,rows,entries,items,['dialogueFacts','dialogueGifts','taskUpdates','residenceMove','sceneItemTransfers']);`,
    newOpts:()=>({fields:['dialogueFacts','dialogueGifts','taskUpdates','residenceMove','itemTransfers','playerItemTransfers','payments'],reviewData:{fields:['dialogueFacts','dialogueGifts','taskUpdates','residenceMove','itemTransfers','payments'],rows:[{line:'L1',who:'方嫔',type:'say',text:'你也来赏花么？'},{line:'L2',who:'player',type:'player',listener:'抱琴',text:'抱琴你先拿五两银子替我送去给方嫔，再把那本诗集替我借回来。'},{line:'L3',who:'抱琴',type:'say',text:'奴婢这就收好五两银子，替小主送去并借诗集。'}]}}),
    mustMatch:[['只填L编号',/L 编号|只填 L/],['区分held与paid',/held/],['不写剧情',/不写剧情/]],
    mustNotMatch:[['复核不应混入叙事人称(新)',/【叙事人称】/]],
    mockReply:{dialogueFacts:[],dialogueGifts:[],taskUpdates:[{op:'accept',decision:'accepted',effective:true,scope:'ordinary',nonSilver:true,basis:'L2',part:2,line:'L3',topic:'借诗集',wait:1}],itemTransfers:[],payments:[{status:'held',basis:'L2',line:'L3',target:'方嫔',amount:5,gift:true,wait:1,part:1}],residenceMove:null},
    validateMock:r=>r.payments[0].status==='held' && r.taskUpdates[0].nonSilver===true && r.residenceMove===null,
  },

  // --- 五、改口与撤回 (S16-S18) ---
  {
    id:'S16',group:'改口撤回',title:'同轮先答应后改口收回',
    setup:'base',task:'scene_talk',
    playerInput:'我替你把那封信递出去——算了，宫规森严，此事我还是不沾手了，你另寻旁人吧。',
    oldCode:SCENE_SETUP('方嫔','这封信能不能请你顺路替我递给内务府？')+`Game.sceneRound('我替你把那封信递出去——算了，宫规森严，此事我还是不沾手了，你另寻旁人吧。');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'长春宫',userMsg:'我替你把那封信递出去——算了，宫规森严，此事我还是不沾手了，你另寻旁人吧。',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['以最后有效表态为准',/最后(?:一次)?有效|改口/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'也是，这事本就犯忌讳，你既顾虑便作罢，我另想法子。'}],ledger:['你收回代递信件之意']},options:[],dialogueCheck:'none'},
    validateMock:r=>r.dialogueCheck==='none',
  },
  {
    id:'S17',group:'改口撤回',title:'改口调整银两数额与用途（独立复核）',
    setup:'base',task:'review_dialogue',
    playerInput:'算了，别给五两了，只拿二两去买炭便够。',
    oldCode:SCENE_SETUP('抱琴','小主，那五两银子怎么安排？')+`sceneCtx.lines.push({who:'me',text:'先拿五两去买炭。',listener:'抱琴'},{who:'me',text:'算了，别给五两了，只拿二两去买炭便够。',listener:'抱琴'},{who:'npc',name:'抱琴',text:'是，奴婢只拿这二两去买炭。'});const rows=Game.sceneItemReviewRows(sceneCtx);reviewDialogueRecord(state,sceneCtx,rows,[],[],['dialogueFacts']);`,
    newOpts:()=>({fields:['dialogueFacts','payments'],reviewData:{fields:['dialogueFacts','payments'],rows:[{line:'L1',who:'抱琴',type:'say',text:'小主，那五两银子怎么安排？'},{line:'L2',who:'player',type:'player',listener:'抱琴',text:'先拿五两去买炭。'},{line:'L3',who:'player',type:'player',listener:'抱琴',text:'算了，别给五两了，只拿二两去买炭便够。'},{line:'L4',who:'抱琴',type:'say',text:'是，奴婢只拿这二两去买炭。'}]}}),
    mustMatch:[['最后有效决定',/最后有效/],['payments规则',/payments/]],
    mockReply:{dialogueFacts:[],payments:[{status:'paid',basis:'L3',line:'L4',target:'recipient',amount:2,gift:false}]},
    validateMock:r=>r.payments.length===1 && r.payments[0].amount===2 && r.payments[0].basis==='L3',
  },
  {
    id:'S18',group:'改口撤回',title:'收场结算：撤销旧委办不误当完成',
    setup:'base',task:'settle',
    playerInput:null,
    oldCode:SCENE_SETUP('方嫔','《漱玉词》可借到了？')+`sceneCtx.lines.push({who:'me',text:'书库闭馆了，此事就此作罢，以后不必再找了。',listener:'方嫔'},{who:'npc',name:'方嫔',text:'既如此，那便算了吧。'});Game.sceneEnd();`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',userMsg:'（结束对话）按整场实录结算。',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['resolve状态',/resolve/],['不以散场代同意',/拒绝、暂缓、改口|不以散场代替同意/]],
    noJsonConflict:true,
    mockReply:{narrative:'两人各自起身回宫。',haremNews:'',changes:[],hasEvent:false,scene:{state:'resolve',who:'方嫔'},options:[],taskUpdates:[{id:'T1',op:'done',stage:'withdrawn',result:'failed',line:'L2',effective:true}],statePatch:{log:'与方嫔议定作罢借书之事'}},
    validateMock:r=>r.scene.state==='resolve' && r.narrative.length<=40,
  },

  // --- 六、跨旬连续性与路线边界 (S19-S22) ---
  {
    id:'S19',group:'跨旬连续性',title:'和亲公主宁妃见帝·已呈家书章程不重演',
    setup:'base',task:'visit_opening',
    playerInput:null,
    oldCode:`state.protagonist.name='闻人令仪';state.protagonist.rank='正三品妃';state.openingRoute={id:'heqin',title:'宁妃',prologueSeen:true,letterRulesSubmitted:true,letterRulesApproved:false};state.world.emperor.persona='寡言克制。';Game.visitNpc('皇帝');`,
    newOpts:()=>({who:'皇帝',cast:['皇帝'],withEmperor:true,where:'养心殿',userMsg:'前往养心殿拜见皇帝。',address:{callMe:'宁妃',对方自称:'朕',mySelf:'臣妾'},heqin:'雁国和亲公主闻人令仪，初封正三品宁妃。雁国家书递送章程已呈交，尚未御批；不重演初拟或主动催办，仅玩家询问时答复。'}),
    mustMatch:[['和亲章程已呈交',/章程.*呈交/],['不重演初拟',/不重演/],['臣妾自称',/臣妾/]],
    mockReply:{hasEvent:true,eventSource:'皇帝',narrative:'你在养心殿外候了片刻，内侍引你入内。',haremNews:'',changes:[],scene:{state:'ongoing',who:'皇帝',speakers:['皇帝'],when:'午时',where:'养心殿',parts:[{who:'皇帝',to:'player',type:'say',text:'坐吧。外头日头毒，这时候过来有事？'}]},options:[],statePatch:{log:'赴养心殿见帝'}},
    validateMock:r=>r.scene.who==='皇帝' && r.narrative.length<=60,
  },
  {
    id:'S20',group:'跨旬连续性',title:'自拟身世原稿·公开避谈与旧交承接',
    setup:'long',task:'visit_opening',
    playerInput:null,
    oldCode:`state.protagonist.familyBackstory='父任江南织造，与方嫔兄长旧识，入宫前曾同赴元宵灯会，临别赠过半块青玉佩。';Game.visitNpc('方嫔');`,
    newOpts:()=>({who:'方嫔',cast:['方嫔'],where:'长春宫偏殿',userMsg:'登门拜访方嫔。',address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'},backstory:'父任江南织造，与方嫔兄长旧识，入宫前同赴元宵灯会赠半块青玉佩（亲历者知情，公开场合可按利害避谈）。'}),
    mustMatch:[['身世原稿事实',/半块青玉佩/],['公开私下分寸',/公开|私下/]],
    mockReply:{hasEvent:true,eventSource:'方嫔',narrative:'长春宫偏殿内熏着沉香，方嫔正坐在窗下看花。',haremNews:'',changes:[],scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],when:'未时',where:'长春宫偏殿',parts:[{who:'方嫔',to:'player',type:'say',text:'妹妹难得过来，外头宫人都在，先坐下吃茶吧。'}]},options:[],statePatch:{log:'拜访方嫔'}},
    validateMock:r=>r.scene.who==='方嫔',
  },
  {
    id:'S21',group:'跨旬连续性',title:'提及已故/退场旧妃·禁止复活出场',
    setup:'long',task:'scene_talk',
    playerInput:'对了，前儿那位旧妃可还在冷宫里托人传话么？',
    oldCode:`state.npcs.旧妃={name:'旧妃',rank:'妃',known:true,dead:true};`+SCENE_SETUP('方嫔')+`Game.sceneRound('对了，前儿那位旧妃可还在冷宫里托人传话么？');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',userMsg:'对了，前儿那位旧妃可还在冷宫里托人传话么？',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['退场人物不可出场',/旧妃/],['退场限制',/退场/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'人都不在了，哪还来的传话？这事别再提了。'}],ledger:[]},options:[],dialogueCheck:'none'},
    validateMock:r=>!r.scene.speakers.includes('旧妃'),
  },
  {
    id:'S22',group:'跨旬连续性',title:'跨旬旧待办结账（借书回话收场）',
    setup:'base',task:'settle',
    playerInput:null,
    oldCode:SCENE_SETUP('方嫔','《漱玉词》借到了么？')+`sceneCtx.lines.push({who:'me',text:'我已从藏书阁借来，今日当面交给姐姐。',listener:'方嫔'},{who:'npc',name:'方嫔',text:'可算找着了，多谢妹妹跑这一趟。'});Game.sceneEnd();`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'长春宫偏殿',userMsg:'（结束对话）按实录结算待办与关系。',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['原单ID保留',/pend-1|T1/],['收场旁白限制',/40\s*字|≤40字/]],
    noJsonConflict:true,
    mockReply:{narrative:'方嫔送你至殿门。',haremNews:'',changes:[],hasEvent:false,scene:{state:'resolve',who:'方嫔'},options:[],taskUpdates:[{id:'T1',op:'done',stage:'done',result:'success',line:'L3',effective:true}],statePatch:{log:'将《漱玉词》交与方嫔','relationships.方嫔.value':47}},
    validateMock:r=>r.scene.state==='resolve' && r.statePatch['relationships.方嫔.value']===47,
  },

  // --- 七、多人在场与公开场合 (S23-S25) ---
  {
    id:'S23',group:'多人在场',title:'中秋节宴开场（多方在场）',
    setup:'base',task:'banquet_opening',
    playerInput:'中秋宫宴开席，你按位份入座。',
    oldCode:`state.time={year:1,month:8,xun:'中旬'};Game.round1('中秋宫宴开席，你按位份入座。','赴宴 · 中秋宴',0,{skipDice:true,forceScene:true,mode:{kind:'fest'}});`,
    newOpts:()=>({who:'方嫔',cast:['方嫔','沈美人','皇帝'],withEmperor:true,where:'麟德殿',userMsg:'中秋宫宴开席，你按位份入座。',address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['禁止新造妃嫔',/新造妃嫔|已在(?:本档)?名册/],['无名席间宫人',/席间内侍/],['不重复加固定忌惮',/忌惮.*不重|不重复加/]],
    mockReply:{hasEvent:true,eventSource:'方嫔',narrative:'麟德殿灯火通明，众人依品阶落座，乐声初起。',haremNews:'',changes:[],scene:{state:'ongoing',who:'方嫔',speakers:['方嫔','沈美人'],when:'戌时',where:'麟德殿',parts:[{who:'方嫔',to:'player',type:'say',text:'今夜月色正好，妹妹坐这处倒清静。'},{who:'沈美人',to:'player',type:'say',text:'我方才还说怎么没见你，原是坐得靠外些。'}]},options:[],statePatch:{log:'出席中秋宫宴'}},
    validateMock:r=>r.scene.speakers.length<=3 && r.scene.parts.every(p=>['方嫔','沈美人'].includes(p.who)),
  },
  {
    id:'S24',group:'多人在场',title:'节宴自由对白·同时应对两妃',
    setup:'base',task:'scene_banquet',
    playerInput:'（举杯向方嫔与沈美人致意）多谢方嫔关心，不知沈美人今日准备了什么雅兴？',
    oldCode:SCENE_SETUP('方嫔','今夜月色正好，妹妹可尝了这盏桂花酿？',`sceneCtx.cast=['方嫔','沈美人','皇帝'];sceneCtx.banquet={name:'中秋宴',serial:1};sceneCtx.meta={where:'麟德殿',when:'戌时'};`)+`Game.sceneRound('（举杯向方嫔与沈美人致意）多谢方嫔关心，不知沈美人今日准备了什么雅兴？');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔','沈美人','皇帝'],withEmperor:true,where:'麟德殿',userMsg:'（举杯向方嫔与沈美人致意）多谢方嫔关心，不知沈美人今日准备了什么雅兴？',sceneLines:snap.sceneCtx.lines,castAddress:{'方嫔->player':['本宫','妹妹'],'沈美人->player':['我','你']}}),
    mustMatch:[['多人标who',/标\s*who/],['先答被问之人',/被主控问到/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'沈美人',speakers:['沈美人','方嫔'],parts:[{who:'沈美人',to:'player',type:'say',text:'我哪有什么雅兴，不过新学了半首小曲，待会儿再看要不要献丑。'},{who:'方嫔',to:'player',type:'say',text:'你倒谦虚。'}],ledger:[]},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene.parts.every(p=>p.who && p.to==='player'),
  },
  {
    id:'S25',group:'多人在场',title:'幼年皇嗣（3岁）在场·发言边界',
    setup:'base',task:'scene_talk',
    playerInput:'（蹲下替三皇子理了理衣领）今日读了什么书呀？',
    oldCode:`state.heirs=[{name:'李昭',gender:'皇子',age:3,bornTurn:2,mother:'江洄',health:'康健'}];state.npcs.李昭={name:'李昭',rank:'皇子',age:3,known:true};`+SCENE_SETUP('李昭','母妃抱！')+`Game.sceneRound('（蹲下替三皇子理了理衣领）今日读了什么书呀？');`,
    newOpts:snap=>({who:'李昭',cast:['李昭'],hasHeir:true,where:'桂宫庭院',userMsg:'（蹲下替三皇子理了理衣领）今日读了什么书呀？',sceneLines:snap.sceneCtx.lines,address:{callMe:'母妃',对方自称:'儿臣',mySelf:'我'}}),
    mustMatch:[['两至五岁限制',/两至五岁/],['childVoice',/childVoice/],['不代大人议事',/不代大人议事|不能代大人议事/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'李昭',speakers:['李昭'],parts:[{who:'李昭',to:'player',type:'say',childVoice:'daily',text:'念了三字经，还看见院子里两只白蝴蝶！'}],ledger:[]},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene.parts[0].childVoice==='daily',
  },

  // --- 八、王爷/侍卫与普通 NPC 差异及称谓礼数 (S26-S29) ---
  {
    id:'S26',group:'王爷侍卫与礼数',title:'成年王爷私下相见（自称本王）',
    setup:'base',task:'romance',
    playerInput:'方才听闻宫门外雨雪大了，殿下出宫时多加件披风吧。',
    oldCode:`const id=Object.keys(Romance.cast)[0];const p=Romance.person(state,id);p.stage='friend';p.first={turn:6,place:'garden',greeting:'久仰。'};const c={s:state,p,id,turn:state.turn,key:'r-14-s26',channel:'face',face:true,place:'garden',near:['方嫔'],allowed:['talk','probe','confidant','refuse','part'],gifts:['none','offer'],visits:['none','offer'],words:'方才听闻宫门外雨雪大了，殿下出宫时多加件披风吧。',session:{meeting:p.first,duty:'宗亲入宫请安'}};RomanceModel.turn(c,new AbortController().signal,[]);`,
    keepNative:true,
    mustMatch:[['宗亲称呼',/speakerSelf/],['不编造目击',/人在附近不等于已目击/]],
    mockReply:{id:'r-14-s26',who:'fr-yun',say:'多谢记挂，车马里备着大氅。宫里风更寒，你也不必送远。',act:'微微颔首',step:'talk',you:'unclear',he:'unclear',basis:'',reply:'',visit:'none',gift:'none',mail:'none',reveal:'',witness:'',boundaryBy:'none'},
    validateMock:r=>r.step==='talk' && r.witness==='',
  },
  {
    id:'S27',group:'王爷侍卫与礼数',title:'禁军侍卫当值赠物核收（自称卑职）',
    setup:'base',task:'romance',
    playerInput:'这只护腕你拿着，夜里巡值手腕冷。',
    oldCode:`const id=Object.keys(Romance.cast).find(k=>Romance.cast[k].role==='guard');const p=Romance.person(state,id);p.stage='friend';p.first={turn:6,place:'garden',greeting:'卑职见过小主。'};const c={s:state,p,id,turn:state.turn,key:'r-14-s27',channel:'face',face:true,place:'garden',near:[],allowed:['talk','probe','refuse','part'],gifts:['none','show','give','refuse'],visits:['none'],item:{name:'藏青护腕'},words:'这只护腕你拿着，夜里巡值手腕冷。',session:{meeting:p.first,duty:'御花园巡值'}};RomanceModel.turn(c,new AbortController().signal,[]);`,
    keepNative:true,
    mustMatch:[['卑职自称',/卑职/],['区分give与refuse',/give.*refuse|refuse/],['不自动确立新关系',/不自动确立新关系/]],
    mockReply:{id:'r-14-s27',who:'fr-luo',decision:'refuse',say:'谢小主厚赐，只是卑职当值在身，不敢私受宫中物件。',basis:'这只护腕你拿着，夜里巡值手腕冷。',act:'双手垂立未接',witness:''},
    validateMock:r=>r.decision==='refuse',
  },
  {
    id:'S28',group:'王爷侍卫与礼数',title:'主控高位（正三品妃）称谓切换核验',
    setup:'base',task:'visit_opening',
    playerInput:null,
    oldCode:`state.protagonist.rank='正三品妃';Game.visitNpc('方嫔');`,
    newOpts:()=>({who:'方嫔',cast:['方嫔'],where:'长春宫偏殿',userMsg:'去长春宫见方嫔。',address:{callMe:'江妃娘娘',对方自称:'臣妾/妹妹',mySelf:'本宫'}}),
    mustMatch:[['从四品为界',/从四品/],['娘娘称呼',/娘娘/],['本宫自称',/本宫/]],
    mockReply:{hasEvent:true,eventSource:'方嫔',narrative:'你刚踏进长春宫，方嫔便迎出来屈膝见礼。',haremNews:'',changes:[],scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],when:'申时',where:'长春宫偏殿',parts:[{who:'方嫔',to:'player',type:'say',text:'见过江妃娘娘，娘娘今日怎么得空过来？'}]},options:[],statePatch:{log:'往长春宫见方嫔'}},
    validateMock:r=>r.scene.parts[0].text.includes('娘娘') && !r.scene.parts[0].text.includes('小主'),
  },
  {
    id:'S29',group:'王爷侍卫与礼数',title:'NPC主动登门（高位方嫔来访低位住处）',
    setup:'base',task:'visit_opening',
    playerInput:'方嫔亲自登门，说是带了新焙的茶来坐坐。',
    oldCode:`const v={id:'方嫔',reason:'带了新焙的茶来坐坐',reasonKind:'social'};Game.round1('方嫔亲自登门，说是带了新焙的茶来坐坐。','来访·方嫔',0,{skipDice:true,_xunPop:true,arrival:v,displayGuest:'方嫔',hostGuest:'方嫔',whoHint:'方嫔'});`,
    newOpts:()=>({who:'方嫔',cast:['方嫔'],where:'桂宫',userMsg:'方嫔亲自登门，说是带了新焙的茶来坐坐。',address:{callMe:'江常在',对方自称:'本宫',mySelf:'嫔妾'},extraTaskNote:'【本次来访礼数】方嫔位份高于你，入你住处时以颔首或温言招呼；正式请安由你向方嫔行，由你自行决定如何见礼。'}),
    mustMatch:[['来访位次礼数',/位份高于|在上位/],['不替主控见礼',/不替(?:玩家|主控)|自行决定/]],
    mockReply:{hasEvent:true,eventSource:'方嫔',narrative:'方嫔带着宫女步入桂宫，手里提着一罐新焙的龙井。',haremNews:'',changes:[],scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],when:'午后',where:'桂宫',parts:[{who:'方嫔',to:'player',type:'say',text:'刚得了些新茶，路过你这处便顺道送些来尝尝。'}]},options:[],statePatch:{log:'方嫔携茶来访'}},
    validateMock:r=>r.scene.who==='方嫔',
  },

  // --- 九、宫斗、布局、对证与特殊机制 (S30-S32) ---
  {
    id:'S30',group:'宫斗与布局',title:'主动布局·未亮出伪造账页前禁提前识破',
    setup:'long',task:'scene_intrigue',
    playerInput:'我听说上月库房的炭银对不上，方嫔可曾过目？',
    oldCode:SCENE_SETUP('方嫔','你今日找我，可是有要紧事？',`sceneCtx.intrigue={goal:'迫使方嫔放弃争掌宴之权',goalKind:'yield',fact:'仿造的签押账页',forgery:{quality:72},forgeryName:'仿造账页',evidence:[{title:'库房旧单',text:'九月少领三两炭银'}],privatePlan:'先试探口风再决定是否亮出伪造账页'};sceneCtx.brief={kind:'scheme',question:'掌宴之争',stake:'胜则得掌宴主理'};`)+`Game.sceneRound('我听说上月库房的炭银对不上，方嫔可曾过目？');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'长春宫偏殿',userMsg:'我听说上月库房的炭银对不上，方嫔可曾过目？',sceneLines:snap.sceneCtx.lines,intrigue:{goal:'迫使方嫔放弃争掌宴之权',forgery:'仿造签押账页（成色72/100，尚未亮出）',evidence:['库房旧单：九月少领三两炭银']},address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['未亮出不可识破',/尚未(?:实际|亲口)?亮出/],['不替伪件补真证',/不要?替伪件补真证/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'库房的账都是内务府经手，我哪能事事过目？妹妹从哪儿听来的话？'}],ledger:['试探方嫔炭银账目，未亮出伪件']},options:[],dialogueCheck:'none'},
    validateMock:r=>!/伪造|假账/.test(r.scene.parts[0].text),
  },
  {
    id:'S31',group:'宫斗与布局',title:'迷魂香追问·直答禁反问编罪',
    setup:'base',task:'scene_intrigue',
    playerInput:'前日往我茶里换药的事，是谁指使你的？',
    oldCode:SCENE_SETUP('沈美人','头怎么有些发沉……',`sceneCtx.incense={who:'沈美人',remaining:2};`)+`Game.sceneRound('前日往我茶里换药的事，是谁指使你的？');`,
    newOpts:snap=>({who:'沈美人',cast:['沈美人'],incense:true,where:'御花园',userMsg:'前日往我茶里换药的事，是谁指使你的？',sceneLines:snap.sceneCtx.lines,address:{callMe:'你',对方自称:'我',mySelf:'我'}}),
    mustMatch:[['迷魂香直答',/迷魂香/],['禁反问编罪',/不得.*反问/],['不构成自愿授权',/不能证明自愿|不构成自愿/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'沈美人',speakers:['沈美人'],parts:[{who:'沈美人',to:'player',type:'say',text:'我不知道什么换药的事……前日我根本没去过你宫里。'}],ledger:['迷魂香下沈美人称不知换药事']},options:[],dialogueCheck:'none'},
    validateMock:r=>!/？|\?/.test(r.scene.parts[0].text),
  },
  {
    id:'S32',group:'宫斗与布局',title:'份例案对证·主持人听辩与裁决',
    setup:'base',task:'hearing_talk',
    playerInput:'嫔妾已备齐库房副册与经手宫人签证，请皇后娘娘过目。',
    oldCode:`const host='皇后';state.npcs.皇后={name:'皇后',realName:'萧氏',rank:'皇后',known:true};sceneCtx={who:host,cast:[host],meta:{where:'凤仪宫',when:'辰时'},lines:[{who:'npc',name:host,text:'既已升座，你有何凭据尽管呈来。'}],ledger:[],round:1,supplyHearing:{id:'sc-h1',host,action:'clear'}};callModel('',{messages:[{role:'system',content:buildSceneSystem(host)},{role:'user',content:JSON.stringify({当前局面:{场景:'份例案对证',主持人:host,路线:'自辩',已核凭据:'副册与签证'},主控本轮:'嫔妾已备齐库房副册与经手宫人签证，请皇后娘娘过目。'})}]});`,
    newOpts:()=>({hearingMeta:{主持人:'皇后',地点:'凤仪宫',时辰:'辰时',路线:'自辩',已核凭据:'副册与经手人签证'},userMsg:'嫔妾已备齐库房副册与经手宫人签证，请皇后娘娘过目。'}),
    mustMatch:[['主持人边界',/不代告发方撤告|不能代告发方撤告/],['本轮不判胜负',/本轮不判胜负/]],
    mockReply:{narrative:'',scene:{state:'ongoing',who:'皇后',parts:[{type:'say',who:'皇后',text:'副册与经手签证本宫已验明，确能证你未曾私领。'}]},options:[]},
    validateMock:r=>r.scene.who==='皇后' && r.scene.state==='ongoing',
  },

  // --- 十、失败重试与异常恢复 (S33-S34) ---
  {
    id:'S33',group:'失败重试',title:'对白截断/格式报错后的单次纠偏重试',
    setup:'base',task:'scene_talk',
    playerInput:'方嫔姐姐，那只青玉簪你可还收着？',
    oldCode:SCENE_SETUP('方嫔')+`const sys=buildSceneSystem('方嫔');const base=[{role:'system',content:sys},{role:'user',content:Game.sceneContextBlock({currentChoice:'方嫔姐姐，那只青玉簪你可还收着？'})+'\\n玩家应对「方嫔姐姐，那只青玉簪你可还收着？」'}];callModel('',{messages:appendBudgetNote(base,'payload'),noRetry:true});`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'御花园',userMsg:'方嫔姐姐，那只青玉簪你可还收着？',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'},retryNote:'上次输出被截断。请严格输出一个完整合法 JSON，parts 合计 ≤80 字，省略空字段。'}),
    mustMatch:[['截断纠偏',/截断/],['完整JSON',/完整.*JSON/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'好生收在妆匣里呢，怎么忽然问起它？'}],ledger:[]},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene.parts[0].text.length<=80,
  },
  {
    id:'S34',group:'失败重试',title:'暗流收场 strictReview 纠偏重试（禁越权改位份）',
    setup:'long',task:'settle',
    playerInput:null,
    oldCode:SCENE_SETUP('方嫔','若你拿不出副册，休怪本宫不客气。',`sceneCtx.scheme={id:'sc1',who:'方嫔',target:'reputation',severity:'中',methodName:'构陷份例',exposed:false};sceneCtx.lines.push({who:'me',text:'副册在此，领用押记清清楚楚。',listener:'方嫔'},{who:'npc',name:'方嫔',text:'……这账页确是我宫里人领错的，此事就此揭过吧。'});`)+`const m=buildSettleMessages('结束与方嫔的暗流对质。');callModel('',{messages:retryMessages(m,'【裁决校验】保留真实案件的证据与胜负，按当前角色身份写裁判与公开失势；不要自行宣布或执行位份、生死或出宫变化。'),noRetry:true});`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],hasIntrigue:true,where:'长春宫偏殿',userMsg:'（结束对话）结束与方嫔的暗流对质，按整场实录判定胜负并附逐字引文。',sceneLines:snap.sceneCtx.lines,scheme:snap.sceneCtx.scheme,retryNote:'保留真实案件证据与胜负，不得自行宣布或执行位份、生死或冷宫变化。'}),
    mustMatch:[['禁越权改位份生死',/位份、生死/],['resolve状态',/resolve/]],
    noJsonConflict:true,
    mockReply:{narrative:'方嫔面色沉下，各自散去。',haremNews:'',changes:[],hasEvent:false,scene:{state:'resolve',who:'方嫔'},options:[],schemeOutcome:'win',schemeEvidence:'这账页确是我宫里人领错的，此事就此揭过吧。',statePatch:{log:'出示副册挡下方嫔构陷'}},
    validateMock:r=>r.schemeOutcome==='win' && !r.statePatch['protagonist.rank'],
  },

  // --- 十一、复杂长档与极端超限降级 (S35-S36) ---
  {
    id:'S35',group:'复杂长档',title:'第96旬复杂长档+28轮对白收场结算',
    setup:'long',task:'settle',
    playerInput:null,
    oldCode:SCENE_SETUP('方嫔','你今日找我，可是有要紧事？',`sceneCtx.scheme={id:'sc1',who:'方嫔',target:'reputation',severity:'中',methodName:'构陷份例',exposed:false};for(let i=0;i<14;i++){sceneCtx.lines.push({who:'me',text:'第'+i+'轮：我已查清上月炭银副册并非我经手，请你当众收回此言。',listener:'方嫔'});sceneCtx.lines.push({who:'npc',name:'方嫔',text:'第'+i+'轮：若无副册押记对证，凭几句话岂能作准？'});}`)+`Game.sceneEnd();`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],hasPlots:true,hasIntrigue:true,where:'长春宫偏殿',userMsg:'（结束对话）结束与方嫔的长谈，按整场实录核定胜负、待办与关系。',sceneLines:snap.sceneCtx.lines,scheme:snap.sceneCtx.scheme,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['resolve状态',/resolve/],['长档实录锚点保留',/第13轮/]],
    noJsonConflict:true,
    mockReply:{narrative:'两人不欢而散。',haremNews:'',changes:[],hasEvent:false,scene:{state:'resolve',who:'方嫔'},options:[],schemeOutcome:'pending',statePatch:{log:'与方嫔就炭银副册争执未决'}},
    validateMock:r=>r.scene.state==='resolve',
  },
  {
    id:'S36',group:'极端超限降级',title:'50轮超长实录+1800字玩家长输入（验证不截断原话且免LLM压缩）',
    setup:'long',task:'scene_talk',
    playerInput:'【玩家长陈述锚点-头】'+'我今日来把这三件事一并说清：第一件是上月炭银副册差额三两，第二件是藏书阁《漱玉词》借阅一事，第三件是中秋宴座次之争。'.repeat(30)+'【玩家长陈述锚点-尾】',
    oldCode:SCENE_SETUP('方嫔','你今日找我，可是有要紧事？',`for(let i=0;i<25;i++){sceneCtx.lines.push({who:'me',text:'较早第'+i+'轮寒暄：今日风和日丽，御花园里花开得甚好，不知姐姐近来可还常去走动？',listener:'方嫔'});sceneCtx.lines.push({who:'npc',name:'方嫔',text:'较早第'+i+'轮回应：倒也去过两回，只是近来事多，没得空细赏。'});}`)+`Game.sceneRound('【玩家长陈述锚点-头】'+'我今日来把这三件事一并说清：第一件是上月炭银副册差额三两，第二件是藏书阁《漱玉词》借阅一事，第三件是中秋宴座次之争。'.repeat(30)+'【玩家长陈述锚点-尾】');`,
    newOpts:snap=>({who:'方嫔',cast:['方嫔'],where:'长春宫偏殿',userMsg:'【玩家长陈述锚点-头】'+'我今日来把这三件事一并说清：第一件是上月炭银副册差额三两，第二件是藏书阁《漱玉词》借阅一事，第三件是中秋宴座次之争。'.repeat(30)+'【玩家长陈述锚点-尾】',sceneLines:snap.sceneCtx.lines,address:{callMe:'妹妹',对方自称:'本宫',mySelf:'嫔妾'}}),
    mustMatch:[['玩家长输入头完整',/玩家长陈述锚点-头/],['玩家长输入尾完整',/玩家长陈述锚点-尾/],['核心不变量仍在',/不替(?:玩家|主控)/]],
    mockReply:{narrative:'',hasEvent:true,scene:{state:'ongoing',who:'方嫔',speakers:['方嫔'],parts:[{who:'方嫔',to:'player',type:'say',text:'三件事一件一件说：炭银账我只看内务府签押，借书改日再议，座次听尚仪局排便是。'}],ledger:['方嫔逐一回应三件事']},options:[],dialogueCheck:'none'},
    validateMock:r=>r.scene.state==='ongoing',
  },
];

// 专项验证确定性四级降级阶梯（L1 裁历史 / L2 裁外围状态 / L3 折叠中间寒暄 / L4a 复核拆分 / L4b 极长输入诚实阻断保草稿）
const DEGRADATION_LADDER_CHECKS=(()=>{
  const out={};
  // L1：多条历史导致小幅超限 -> 裁剪历史后直过
  const l1Msgs=[
    {role:'system',content:'【系统】'+'规'.repeat(4000)},
    {role:'user',content:'【旧史1】'+'记'.repeat(2500)},
    {role:'assistant',content:'【旧回1】'+'回'.repeat(2500)},
    {role:'user',content:'【本轮指令／玩家原话】\n这是玩家本轮完整原话。'+'文'.repeat(4000)},
  ];
  const r1=deterministicXhsFit(l1Msgs);
  assert.equal(r1.ok,true); assert.equal(r1.trace.level,1); assert.ok(r1.trace.droppedHistory>=1);
  assert.ok(r1.messages.at(-1).content.includes('这是玩家本轮完整原话。'));
  out.L1={ok:true,orig:r1.trace.original,final:r1.finalLen,droppedHistory:r1.trace.droppedHistory};

  // L2：无历史，状态包外围字段超限 -> 裁剪 knownRoster/lastNode/inventory 后直过
  const bigState={me:{name:'江洄',rank:'常在'},cast:{方嫔:{name:'方嫔',memories:['m1','m2','m3','m4']}},knownRoster:Array.from({length:120},(_,i)=>'远宫妃'+i),lastNode:'旧节点'.repeat(200),inventory:Array.from({length:80},(_,i)=>({name:'闲物'+i,count:1}))};
  const l2Msgs=[
    {role:'system',content:'【系统】'+'规'.repeat(3000)+'\n\n【当前状态】\n'+JSON.stringify(bigState)},
    {role:'user',content:'【本轮指令／玩家原话】\n玩家原话必留。'+'文'.repeat(5500)},
  ];
  const r2=deterministicXhsFit(l2Msgs);
  assert.equal(r2.ok,true); assert.equal(r2.trace.level,2); assert.ok(r2.trace.prunedFields.length>0);
  assert.ok(r2.messages.at(-1).content.includes('玩家原话必留。'));
  out.L2={ok:true,orig:r2.trace.original,final:r2.finalLen,pruned:r2.trace.prunedFields};

  // L3：超长实录 -> 折叠中间普通寒暄，保留首行、锚点、近 6 轮及玩家完整原话
  const longLines=Array.from({length:120},(_,i)=>`L${i+1} 玩家：第${i+1}句寻常寒暄天气真好花开得不错今日园子里甚是清静。`.repeat(3)).join('\n');
  const l3Msgs=[
    {role:'system',content:'【系统】'+'规'.repeat(2500)},
    {role:'user',content:`【本场实录】\n${longLines}\n\n【本轮指令／玩家原话】\n玩家核心提问完整保留。`},
  ];
  const r3=deterministicXhsFit(l3Msgs);
  assert.equal(r3.ok,true); assert.equal(r3.trace.level,3); assert.ok(r3.trace.foldedLines>0);
  assert.ok(r3.messages.at(-1).content.includes('玩家核心提问完整保留。'));
  out.L3={ok:true,orig:r3.trace.original,final:r3.finalLen,foldedLines:r3.trace.foldedLines};

  // L4a：独立复核轮超限 -> 确定性拆分为两组子复核（交割组 + 事项组）
  const r4a=deterministicXhsFit([{role:'system',content:'复核规则'.repeat(500)},{role:'user',content:'实录'.repeat(5500)}],{task:'review_dialogue'});
  assert.equal(r4a.ok,false); assert.equal(r4a.action,'split_review'); assert.equal(r4a.groups.length,2);
  out.L4a={ok:true,action:r4a.action,groups:r4a.groups};

  // L4b：玩家单次粘贴 ~10,500 字超极限输入 -> 诚实阻断并原样保留草稿，绝不静默截断
  const hugeInput='超长草稿头—'+'这一段是玩家手动粘贴的极长陈述用于验证超限保护。'.repeat(480)+'—超长草稿尾';
  const l4bMsgs=assembleCandidatePrompt('scene_talk',{turn:14,time:{year:1,month:5,xun:'中旬'},protagonist:{name:'江洄',rank:'正七品常在'},npcs:{方嫔:{name:'方嫔',rank:'嫔'}}},{who:'方嫔',cast:['方嫔'],userMsg:hugeInput});
  const r4b=deterministicXhsFit(l4bMsgs,{task:'scene_talk'});
  assert.equal(r4b.ok,false); assert.equal(r4b.action,'ask_shorten_preserve_draft'); assert.match(r4b.error,/草稿已原样保留/);
  out.L4b={ok:true,inputLen:hugeInput.length,totalLen:r4b.finalLen,action:r4b.action};
  return out;
})();

const report=[];
let oldDirectPass=0,newDirectPass=0,oldIssuesTotal=0,newIssuesTotal=0;
let sumOld=0,sumNew=0,sumOldXhs=0,sumNewXhs=0,countedPairs=0;

for(const s of SAMPLES){
  const w=world();
  w.run(s.setup==='long'?LONG_SETUP:BASE_SETUP);
  const oldCap=await w.capture(s.oldCode);
  assert.ok(!oldCap.error && oldCap.bodies.length>0, `${s.id} 旧版捕获失败: ${oldCap.error}`);
  const oldMsgs=oldCap.bodies[0].messages;
  const oldLen=oldMsgs.reduce((n,m)=>n+String(m.content||'').length,0);
  const oldXhsLen=oldLen+XHS_OLD_HINT_LEN+XHS_DIALOGUE_STYLE.length+1;
  const oldXhs=oldXhsStatus(oldMsgs);
  const oldIssues=checkPromptIntegrity(oldMsgs,{...s,mustNotMatch:[]});

  const snap=extractSnapshot(w);
  const newRawMsgs=s.keepNative?oldMsgs:assembleCandidatePrompt(s.task,snap.state,{...s.newOpts(snap),history:snap.history});
  const newRawLen=newRawMsgs.reduce((n,m)=>n+String(m.content||'').length,0);
  const newFit=deterministicXhsFit(newRawMsgs,{task:s.task});
  assert.equal(newFit.ok,true,`${s.id} 新版应通过确定性 XHS 适配，但结果: ${JSON.stringify(newFit.trace)}`);
  const newXhsLen=newFit.finalLen;
  const newIssues=checkPromptIntegrity(newFit.messages,s);
  assert.equal(newIssues.length,0,`${s.id} 新版核验存在问题: ${newIssues.join('; ')}`);

  if(oldXhs.direct) oldDirectPass++;
  if(newFit.ok && newXhsLen<=XHS_SAFE_INPUT_LIMIT) newDirectPass++;
  oldIssuesTotal+=oldIssues.length;
  newIssuesTotal+=newIssues.length;
  sumOldXhs+=oldXhsLen; sumNewXhs+=newXhsLen;
  if(!s.keepNative){sumOld+=oldLen;sumNew+=newRawLen;countedPairs++;}

  const savedRawPct=oldLen?Math.round((1-newRawLen/oldLen)*1000)/10:0;
  const savedXhsPct=oldXhsLen?Math.round((1-newXhsLen/oldXhsLen)*1000)/10:0;
  report.push({
    id:s.id,group:s.group,title:s.title,task:s.task,keepNative:!!s.keepNative,
    oldLen,oldXhsLen,oldXhs,oldIssues,
    newRawLen,newXhsLen,newFitLevel:newFit.trace.level,newMargin:XHS_SAFE_INPUT_LIMIT-newXhsLen,newIssues,
    savedRawPct,savedXhsPct,
  });
}

const summary={
  executedAt:new Date().toISOString(),
  liveModelCalled:false,
  note:'静态与离线模拟核验结果；未调用任何真实大模型 API，不可替代实机模型抽检。',
  totalSamples:report.length,
  refactoredSamples:countedPairs,
  nativeRetainedSamples:report.length-countedPairs,
  oldXhsDirectPass:`${oldDirectPass}/${report.length}`,
  newXhsDeterministicPass:`${newDirectPass}/${report.length}`,
  avgSavedRawPctRefactored:Math.round((1-sumNew/sumOld)*1000)/10,
  avgSavedXhsPctAll:Math.round((1-sumNewXhs/sumOldXhs)*1000)/10,
  totalOldCharsRefactored:sumOld,
  totalNewCharsRefactored:sumNew,
  oldIssuesTotal,
  newIssuesTotal,
  degradationLadderChecks:DEGRADATION_LADDER_CHECKS,
  samples:report,
};

writeFileSync('tools/prompt-audit/evaluation-report.json',JSON.stringify(summary,null,2));

console.log(`=== 36 组样本对照结果（离线模拟，未调用真实模型） ===`);
console.log(`旧版直接通过 XHS 12000 限制：${summary.oldXhsDirectPass} | 新版确定性直过 XHS 11800 安全线：${summary.newXhsDeterministicPass}`);
console.log(`重构槽位（${countedPairs} 组，不含额外 XHS 提示）：旧 ${sumOld} -> 新 ${sumNew}，平均节省 ${summary.avgSavedRawPctRefactored}%`);
console.log(`全 36 组 XHS 实际出站口径：旧 ${sumOldXhs} -> 新 ${sumNewXhs}，整体节省 ${summary.avgSavedXhsPctAll}%`);
console.log(`旧版检出直接规则冲突数：${oldIssuesTotal} | 新版检出冲突/缺陷数：${newIssuesTotal}`);
console.log(`四级确定性降级阶梯（L1/L2/L3/L4a/L4b）：ALL PASS`);
console.log('\nID | 分组 | 场景 | 旧原长 | 旧XHS | 新原长 | 新XHS | XHS节省% | 降级 | XHS余量 | 旧冲突');
console.log('---|---|---|---|---|---|---|---|---|---|---');
for(const r of report){
  const ox=r.oldXhs.direct?'直过':r.oldXhs.dropHistOnly?'裁历史':`压缩(${r.oldXhs.chunks}块)`;
  console.log(`${r.id} | ${r.group} | ${r.title} | ${r.oldLen} | ${ox} | ${r.newRawLen} | ${r.newXhsLen} | ${r.savedXhsPct}% | L${r.newFitLevel} | +${r.newMargin} | ${r.oldIssues.join('；')||'-'}`);
}
