import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),get=id=>{
    if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',scrollTop:0,scrollHeight:0,focus(){},
      classList:{add(){},remove(){},toggle(){},contains(){return false}}});
    return els.get(id);
  };
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  const run=code=>vm.runInContext(code,ctx);
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  run(`
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},world:{emperor:{name:'周景明'}},emperor:{},
      protagonist:{name:'闻人令仪',rank:'妃',attributes:{忌惮:65},skills:{}},
      npcs:{闻采女:{name:'闻采女',realName:'闻人若宁',rank:'采女',known:true,favor:32,fear:16,profile:{traits:['风趣']}},
        赵更衣:{name:'赵更衣',rank:'更衣',known:true},沈美人:{name:'沈美人',rank:'美人',known:true,fear:18,faction:'披香殿一系'}, 王贵妃:{name:'王贵妃',rank:'贵妃',known:true,fear:65,faction:'披香殿一系'},皇帝:{name:'皇帝',rank:'天子'}},
      familyHouse:{sister:'闻采女'},relationships:{沈美人:{type:'好感',value:60}},
      inventory:[],npcLife:{turn:4,news:[]},factions:[{name:'含凉殿一系',player:true,leader:'闻人令仪',members:[]},{name:'披香殿一系',leader:'王贵妃',members:['沈美人']}]};
    sceneCtx={who:'赵更衣',round:1,lines:[],lastOptions:[],cast:['赵更衣'],standalone:true};
    phase='EVENT_CHOICE';
    const reqs=[],messages=[],reviews=[];
    Game.quoteBubble=()=>{};Game.chatBusy=()=>{};Game.sceneMeta=()=>{};Game.recordSceneActivity=()=>{};
    Game.recordNpcRumor=()=>false;Game.renderSceneOpts=()=>{};
    Game.bubble=(who,_,text)=>{messages.push({who,text})};
    UI.markHtml=t=>t; UI.renderTurnCard=()=>{}; UI.updateStatusbar=()=>{};syncActionState=()=>{};logXunAction=()=>{};
    settleAtXun=f=>f();Game.handleCallErr=e=>{globalThis.modelError=e.stack};
    storyInk=()=>null;
    callModel=(msg,opts)=>{
      if(opts.expect==='dialogueReview'){
        reviews.push(JSON.parse(opts.messages.at(-1).content));
        return Promise.resolve(JSON.stringify({dialogueFacts:[],dialogueGifts:[],taskUpdates:[],itemTransfers:[],payments:[]}));
      }
      reqs.push({msg,opts});return Promise.resolve(JSON.stringify(globalThis.sequence?.shift()||globalThis.reply));};
    const say=(text,name='赵更衣')=>sceneCtx.lines.push({who:'npc',name,text});
  `);
  async function waitForReply(){
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ctx.modelError,undefined);
  }
  return {run,async turn(text,reply,crossed=false){
    ctx.player=text;ctx.reply={narrative:'',...reply};
    if(crossed)ctx.reply.scene={...reply.scene,transition:{kind:'threshold',stage:'done',alone:true,
      companion:'赵更衣',basisQuote:text,quote:run("Game.sceneItemReviewRows(sceneCtx).findLast(x=>x.type==='say')?.text")}};
    run("document.querySelector('#chatInput').value=player; Game.sceneCustom()");
    await waitForReply();
  },async end(reply){
    ctx.reply={narrative:'',scene:{state:'resolve'},...reply};
    run('Game.sceneEnd()');
    await waitForReply();
  }};
}

const onward={scene:{who:'赵更衣',state:'ongoing',parts:[{type:'say',who:'赵更衣',text:'好。'}]}};
const waiting='（她抬手替你整了整领口，退到阶侧）去吧。我在阶下，瞧得见你的门。';
const prepare=b=>b.run(`
  say('去自然去得。妹妹进去问，我替你在外头听着。');
  sceneCtx.lines.push({who:'me',text:'就依姐姐，我进去问，姐姐在外头替我听着。'});
  say(${JSON.stringify(waiting)});
`);
test('原实录：玩家跨过门槛，走一次完整收尾，不再请求赵更衣续话',async()=>{
  const b=fixture();prepare(b);
  await b.turn('（笑了一声，跨过门槛）那姐姐可数准了，别嫌我搅得久。',{scene:{state:'resolve'},narrative:'你跨进门去，赵更衣留在阶下。'},true);
  assert.equal(b.run('reqs.length'),1);
  assert.equal(b.run('phase'),'RESOLVING');
  assert.match(b.run('reqs[0].msg'),/scene\.transition/);
  assert.equal(b.run('reviews.length'),1);
  assert.equal(b.run('reviews[0].rows.map(x=>x.text).join("")'),b.run('Game.sceneItemReviewRows(sceneCtx).map(x=>x.text).join("")'));
  assert.match(b.run('reviews[0].rows.map(x=>x.text).join("")'),/就依姐姐，我进去问.*跨过门槛/);
  assert.equal(b.run("messages.filter(m=>m.who==='me').length"),1);
  assert.equal(b.run("messages.filter(m=>m.who==='npc').length"),0);
  assert.match(b.run("document.querySelector('#chatOpts').innerHTML"),/继续/);
  assert.equal(b.run('state.pending?.length||0'),0);
});
test('明确说我进去了，也能走过已经说定的门口',async()=>{
  const b=fixture();prepare(b);
  await b.turn('（重重点头）那我进去了，姐姐瞧着时辰。',{scene:{state:'resolve'}},true);
  assert.ok(b.run('sceneCtx.endingAtThreshold'));
});
test('计划、否定、实问、有人阻拦或仍一起走，不能被词面误收尾',async()=>{
  for(const line of ['（扶着门框回头）姐姐等我，问完就出来。','（正要迈进门内）我先不进去了。','（我示意她走进门里）','等会儿我进去问。','（走进门里）姐姐，那两匹是谁领走的？']){
    const b=fixture();prepare(b);await b.turn(line,onward);
    assert.ok(!b.run('sceneCtx.endingAtThreshold'));
    assert.equal(b.run('phase'),'EVENT_CHOICE');
  }
  for(const last of ['门还锁着，先等一等。','我陪你进去。']){
    const b=fixture();prepare(b);b.run('say('+JSON.stringify(last)+')');await b.turn('（跨进门里）',onward);
    assert.equal(b.run('phase'),'EVENT_CHOICE');
  }
});
test('没有外头见证、另有在场人或处在专门玩法时不抢占转场',async()=>{
  for(const flags of ['', "sceneCtx.cast.push('沈美人')", 'sceneCtx.pendingWork={text:"已有事项"}','sceneCtx.banquet={name:"七夕"}']){
    const b=fixture();if(flags){prepare(b);b.run(flags);}
    await b.turn('（跨进门里）',onward);
    assert.equal(b.run('phase'),'EVENT_CHOICE');
    assert.ok(!b.run('sceneCtx.endingAtThreshold'));
  }
});
test('接话请求要求依据动作给结果，门内外分开另核本人上一句和玩家本轮',async()=>{
  const b=fixture();
  await b.turn('（独自进门）',onward);
  const message=b.run('reqs[0].msg');
  assert.match(message,/新处的第一件实际发生的事/);
  assert.match(message,/scene\.transition:.*threshold.*companion:.*quote:.*basisQuote:/);
});

test('正式站实录：这儿等承接玩家刚说的门外分工，不要求 NPC 复读地名',async()=>{
  for(const [previous,expected] of [
    ['我只取自己的旧绣样，不碰清点的东西。若现在能进去，姐姐就在门外等我一会儿，可好？',true],
    ['姐姐喝口茶，过会儿我们再说。',false]
  ]){
    const b=fixture();
    b.run(`sceneCtx.lines.push({who:'me',text:${JSON.stringify(previous)}});
      say('（她侧身让开半步，下巴朝门内一抬）进吧。我就在这儿等，可别让我等久了。');`);
    await b.turn('（跨进门里）',expected?{scene:{state:'resolve'}}:onward,expected);
    assert.equal(b.run('!!sceneCtx.endingAtThreshold'),expected);
    assert.equal(b.run('phase'),expected?'RESOLVING':'EVENT_CHOICE');
  }
});

test('正式站实录：廊下候着是明确留在外头，不要求用等字',async()=>{
  const b=fixture();
  b.run("say('（她退开半步让出门）沈采女既这么说，我便在廊下候着。只是管事的方才还叮嘱，清点未完，别叫人夹带。');");
  await b.turn('（向她点了下头，跨进门去）多谢姐姐通融，我取了便出来。',{scene:{state:'resolve'}},true);
  assert.ok(b.run('sceneCtx.endingAtThreshold'));
  assert.equal(b.run('phase'),'RESOLVING');
});

test('门槛收尾不能把尚未演出的取物变成实收，不能让门外角色继续开口',async()=>{
  const b=fixture();prepare(b);
  await b.turn('（跨进门里）',{
    narrative:'你取了绣样出来给她过目。',
    changes:['得到旧绣样'],
    scene:{state:'resolve',parts:[{type:'say',who:'赵更衣',text:'给我过目。'}]},
    statePatch:{'inventory.add':[{name:'旧绣样',qty:1}]}
  },true);
  assert.equal(b.run('phase'),'RESOLVING');
  assert.equal(b.run('state.inventory.length'),0);
  assert.equal(b.run("messages.some(m=>/取了绣样|给我过目|得到旧绣样/.test(m.text))"),false);
  assert.match(b.run("document.querySelector('#chatOpts').innerHTML"),/继续/);
});

const speech=(text,who='赵更衣')=>({type:'say',who,text});
const response=(...parts)=>({narrative:'',scene:{state:'ongoing',who:parts[0].who,parts}});
const pace=(reply,priorQuote,basisQuote)=>({...reply,dialogueCheck:'none',scene:{...reply.scene,
  pace:{kind:priorQuote?'repeat':'stall',who:'赵更衣',priorQuote,basisQuote,quote:reply.scene.parts.find(x=>x.type==='say').text}}});
test('换词重问与只许诺不动作共用一次纠正，先前的草稿不演也不记账',async()=>{
  for(const [old,choice,echo,action] of [
    ['这封信要交给何人？','交给沈美人。','要把这封信交给谁呢？','把信当面递给沈美人。'],
    ['我这就去取名册。','现在拿给我看。','我马上去取名册。','将名册摊在案上。'],
    ['你愿意替我作证吗？','不愿意。','你愿意替我作证吗？','收起状纸，退开一步。']
  ]){
    const b=fixture();
    b.run(`say(${JSON.stringify(old)});globalThis.sequence=[${JSON.stringify(pace(response(speech(echo)),old))}]`);
    await b.turn(choice,response({who:'赵更衣',type:'act',text:action}));
    assert.equal(b.run('reqs.length'),2);
    assert.equal(b.run('reqs[1].opts.noRetry'),true);
    assert.equal(b.run('sceneCtx.lines.length'),3);
    assert.ok(b.run('sceneCtx.lines.at(-1).text').includes(action.slice(0,-1)));
    assert.equal(b.run('state.pending?.length||0'),0);
    assert.doesNotMatch(b.run("reqs[0].opts.messages.map(m=>m.content).join('')"),/给两项|恰好两项|两项接话/);
  }
});
test('再次重问或擅自收场不递归，误标 resolve 的有效回答不丢失',async()=>{
  for(const [text,count] of [['先放哪一封？',2],['家书已经放好了。',1]]){
    const b=fixture();
    b.run("say('先放哪一封？')");
    const reply={scene:{state:'resolve',parts:[speech(text)]}};
    await b.turn('先放家书。',count===2?pace(reply,'先放哪一封？'):reply);
    assert.equal(b.run('reqs.length'),count);
    assert.equal(b.run('sceneCtx.lines.length'),count===2?2:3);
    if(count===2)assert.ok(b.run("messages.some(m=>m.who==='sys'&&m.text.includes('没有新答复'))"));
    assert.equal(b.run('phase'),'EVENT_CHOICE');
  }
});
test('玩家有意重聊、帝设和早先旧档原话都保留，候选不回灌',async()=>{
  const b=fixture();
  b.run(`state.world.emperor.persona='只爱闲谈花木';sceneCtx.who='皇帝';sceneCtx.cast=['皇帝'];
    sceneCtx.offered=['假候选'];
    say('你最喜欢哪种花？','皇帝');Game.recordLine('me','梅花。');
    for(let i=0;i<32;i++)Game.recordLine('narr','风过');
    say('你最喜欢哪种花？','皇帝')`);
  await b.turn('再问一遍吧，我想继续聊花。',response(speech('你最喜欢哪种花？','皇帝')));
  assert.equal(b.run('reqs.length'),1);
  const prompt=b.run("reqs[0].opts.messages.map(m=>m.content).join('')");
  assert.match(prompt,/只爱闲谈花木/);
  assert.match(prompt,/皇帝：你最喜欢哪种花？\n玩家→皇帝：梅花。/);
  assert.equal(prompt.split('风过').length-1,32);
  assert.doesNotMatch(prompt,/假候选/);
});
test('旁人单独补证不换对象，明确转向并获答才换，不呈现主控代答',async()=>{
  const b=fixture();
  b.run("sceneCtx.cast.push('沈美人')");
  await b.turn('你们看见了什么？',response(speech('我只听说过，没有见过。','沈美人'),speech('我同意。','主控')));
  assert.equal(b.run('sceneCtx.who'),'赵更衣');
  assert.equal(b.run('sceneCtx.lines.at(-1).name'),'沈美人');
  assert.doesNotMatch(b.run('JSON.stringify(sceneCtx.lines)'),/我同意/);
  const answer=response(speech('是我说的。'),speech('就是她。','沈美人'));
  answer.scene.listeners=['沈美人'];
  await b.turn('（转向沈美人）你从谁那里听说的？',answer);
  assert.equal(b.run('sceneCtx.who'),'沈美人');
  assert.equal(b.run('reqs.length'),2);
});

test('新动作要紧，整理衣袖不算推进；相同询问只重答一次',async()=>{
  const b=fixture();
  b.run("say('这封信要交给何人？')");
  b.run(`globalThis.sequence=[${JSON.stringify(pace(response({type:'act',who:'赵更衣',text:'她把袖口拢住。'},speech('要把这封信交给谁呢？')),'这封信要交给何人？'))}]`);
  await b.turn('收信的是方美人。',response(speech('我昨夜在西廊见她拿着那封信。')));
  assert.equal(b.run('reqs.length'),2);
  assert.match(b.run('sceneCtx.lines.at(-1).text'),/西廊/);
  assert.doesNotMatch(b.run('sceneCtx.lines.at(-1).text'),/袖口/);
});

test('有明确当场请求时纠正连拖，但新阻碍、真结论与主动闲聊照常',async()=>{
  const b=fixture();
  b.run(`globalThis.sequence=[${JSON.stringify(pace(response(speech('日后再说。')),null,'请你现在把名簿拿来。'))}]`);
  await b.turn('请你现在把名簿拿来。',response(speech('内柜锁着，钥匙在值房，我打不开。')));
  assert.equal(b.run('reqs.length'),2);
  assert.match(b.run('sceneCtx.lines.at(-1).text'),/内柜锁着/);
  const quiet=fixture();
  quiet.run("say('我喜欢院里的桂花。')");
  await quiet.turn('我们就接着聊桂花吧。',response(speech('我喜欢院里的桂花。')));
  assert.equal(quiet.run('reqs.length'),1);
  const action=fixture();
  action.run("say('我这就去取名册。')");
  await action.turn('烦你拿给我看看。',response({type:'act',who:'赵更衣',text:'把名册放到你手边。'},speech('我这就去取名册。')));
  assert.equal(action.run('reqs.length'),1);
  assert.match(action.run('sceneCtx.lines.at(-1).text'),/名册放到/);
});

test('同场连续两轮空转，各用当轮仅有的一次纠偏。拒绝与最新指令不被旧问句盖过',async()=>{
  const b=fixture();
  b.run("say('你愿意带我同去吗？')");
  for(const [ask,echo,answer] of [
    ['此行我不去，你自己看着办。','你愿意带我同去吗？','那我自己去，回来告诉你见闻。'],
    ['请先告诉我你打算到哪里去。','请先告诉我你打算到哪里去。','我去曲水亭看新开的荷花。']
  ]){
    const bad=pace(response(speech(echo)),null,ask);
    if(echo===ask)bad.scene.pace.kind='echo';
    b.run('globalThis.sequence=['+JSON.stringify(bad)+']');
    await b.turn(ask,response(speech(answer)));
    assert.equal(b.run('sceneCtx.lines.at(-1).text'),answer);
    assert.equal(b.run('reqs.at(-1).opts.noRetry'),true);
    assert.equal(b.run("sceneCtx.lines.filter(x=>x.who==='me'&&x.text===player).length"),1);
  }
  assert.equal(b.run('reqs.length'),4);
  assert.equal(b.run('reviews.length'),0);
  assert.equal(b.run('sceneCtx.lines.length'),5);
});

test('模型标出复述仍须核完整答话、对象和引文，已接住本轮的新话不能被丢弃',async()=>{
  const question='今日去看花好么？',follow='午后雨停，我在曲水亭等你。';
  const b=fixture();
  const packet=pace(response(speech(question),speech(follow)),null,question);
  packet.scene.pace.kind='echo';
  await b.turn(question,packet);
  assert.equal(b.run('reqs.length'),1);
  assert.match(b.run('sceneCtx.lines.at(-1).text'),/午后雨停/);
  const check=(part,pace)=>b.run("scenePaceIssue(sceneCtx,"+JSON.stringify({scene:{who:'赵更衣',pace},dialogueCheck:'none'})+','+JSON.stringify([part])+','+JSON.stringify(question)+')');
  assert.ok(check(speech(question),packet.scene.pace));
  assert.equal(check({...speech(question),to:'沈美人'},packet.scene.pace),'');
  assert.equal(check({...speech(question),rumor:true},packet.scene.pace),'');
  assert.equal(check(speech(question),{...packet.scene.pace,basisQuote:'上一轮'}),'');
});

test('玩家前轮末尾的改口保留完整，本轮实话只传一次，旁人的转述不当作本人答复',async()=>{
  const b=fixture(),last='先前的安排都作罢，今夜不必送去。';
  b.run("Game.recordLine('me','这是先前商量的计划。'.repeat(24)+"+JSON.stringify(last)+");say('好，我记下了。')");
  await b.turn('如今你准备怎么办？',response(speech('我先把匣子收起来。')));
  const prompt=b.run('reqs[0].msg');
  assert.ok(prompt.includes(last));
  assert.equal(prompt.split('如今你准备怎么办？').length,2);
  assert.match(prompt,/回应.*本轮|本轮.*回应/);
});

test('旧格式单行答话也按本人和完整引句处理复述，疑似标记与冲突署名不能抹去有效新话',async()=>{
  const ask='你打算怎样安排这些种子呢？',answer='我想先留一小包，余下的交给花房。';
  const repeated={narrative:'',dialogueCheck:'none',scene:{who:'赵更衣',line:ask,state:'ongoing',
    pace:{kind:'echo',who:'赵更衣',quote:ask,basisQuote:ask}}};
  const b=fixture();
  b.run('globalThis.sequence=['+JSON.stringify(repeated)+']');
  await b.turn(ask,response(speech(answer)));
  assert.equal(b.run('reqs.length'),2);
  assert.equal(b.run('sceneCtx.lines.at(-1).text'),answer);
  const c=fixture(),p=pace(response(speech(answer)),null,ask);
  p.scene.pace.verified=false;
  await c.turn(ask,p);
  assert.equal(c.run('reqs.length'),1);
  assert.equal(c.run('sceneCtx.lines.at(-1).text'),answer);
  const conflict=fixture();
  repeated.scene.speaker='沈美人';
  await conflict.turn(ask,repeated);
  assert.equal(conflict.run('reqs.length'),1);
});

test('未报节奏的逐字照抄被过滤后若整轮空白，沿用一次纠偏。另有正文、转引或行动时保留',async()=>{
  const choice='这趟先不去了，明日再商议吧。',answer='那就明日再来找你。';
  const copy={...response(speech(choice)),dialogueCheck:'none'};
  const b=fixture();
  b.run('globalThis.sequence=['+JSON.stringify(copy)+']');
  await b.turn(choice,response(speech(answer)));
  assert.equal(b.run('reqs.length'),2);
  assert.equal(b.run('reqs[1].opts.noRetry'),true);
  assert.equal(b.run('sceneCtx.lines.at(-1).text'),answer);
  assert.equal(b.run('reviews.length'),0);
  const c=fixture();
  await c.turn(choice,copy);
  assert.equal(c.run('reqs.length'),2);
  assert.deepEqual(Array.from(c.run('sceneCtx.lines.map(r=>r.who)')),['me']);
  assert.ok(c.run("messages.some(m=>m.who==='sys'&&m.text.includes('没有新答复'))"));
  for(const extra of [
    {scene:{...copy.scene,line:answer}},{narrative:'她收过行囊，放回原处。'},
    response(speech(choice),{type:'quote',who:'沈美人',text:choice}),
    response(speech(choice),{type:'act',who:'赵更衣',text:'她把折扇放回桌上。'}),
    {dialogueCheck:'action'}, {dialogueCheck:'uncertain'}
  ]){
    const d=fixture();
    await d.turn(choice,{...copy,...extra});
    assert.equal(d.run('reqs.length'),1,JSON.stringify(extra));
  }
});
