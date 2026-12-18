import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function fixture(){
  const calls=[],responses=[];
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector(){return null}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},console,setTimeout(){},clearTimeout(){},AbortController,
    fetch:async(url,opts)=>{
      calls.push(JSON.parse(opts.body));
      const content=JSON.stringify(responses.shift());
      return {ok:true,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({choices:[{message:{content},finish_reason:'stop'}]})};
    }});
  const run=source=>vm.runInContext(source,ctx);
  for(const n of ['content','rules','storage','consort-bonds','palace-life','model','ui','game'])
    vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx,{filename:n+'.js'});
  run("const B=ConsortBonds,L=PalaceLife; phase='FOCUS_SELECT';");
  run("state={turn:6,time:{era:'绍兴',year:1,month:4,xun:'下旬'},energy:40,world:{},protagonist:{name:'赵氏',rank:'贵人',skills:{书法:35}},servantIds:['晚晴'],npcs:{},relationships:{},secrets:[{who:'吴答应',text:'本月偷偷托人递出私信'}],factions:[],chronicle:[]}");
  run("const s=state,sv=servantRecord(SERVANT_LIB[1]);s.npcs.晚晴={rank:'宫女',name:'晚晴',servant:sv};sv.wish={path:'teach',due:6,started:'三月'};sv.secret='掌柜私下留有两本账';sv.job='贴身';");
  run("const a='许贵妃',b='陈美人';for(const id of [a,b])s.npcs[id]={name:id,rank:id.slice(1),known:true,profile:{traits:[id===a?'温厚':'端庄']},lifeArc:{ties:{[id===a?b:a]:-16}},hidden:{当前目标:'留下家传字帖'},skills:{书法:60}}");
  run("s.npcs.吴答应={name:'吴答应',rank:'答应',dead:true};s.npcLife={turn:6,news:[],slots:[],fixedSlots:{}};B.tick();servantWishTick();const r=s.consortBonds.current,step=r.steps[0];");
  run("const batch=L.batch(),input=JSON.parse(batch.prompt.slice(batch.prompt.indexOf('[{\"id\":\"T')));");
  return {run,calls,responses};
}
const pair={id:'T6-0',act:'把字帖朝屏风那边推了推',say:'咱们各教一边，倒省了借人手。',reply:'教完这一页，再说旁的。',plan:0};
const wish={id:'T6-1',act:'把旧帖的纸角抹平',say:'这一行晴字，您挑一个罢。'};
const packet=(...rows)=>({narrative:'',statePatch:{lifeScenes:rows}});
function accept(run,p){run('batch.accept('+JSON.stringify(p)+')')}

test('开场、心愿合批，分人取材，替代无人干预的决定；旧档及回话保存',()=>{
  const {run}=fixture();
  assert.equal(run('r.key'),'school');
  assert.equal(run('batch.count'),2);
  assert.match(run('batch.prompt'),/温厚/);
  assert.match(run('batch.prompt'),/贴身/);
  assert.doesNotMatch(run('batch.prompt'),/掌柜私下|偷偷托人|吴答应|握笔的手势|催班的梆子|truth/);
  assert.equal(run('input[0].甲对乙.交情'),-16);
  assert.equal(run('input[0].甲.长愿'),'留下家传字帖');
  assert.equal(run('batch.review('+JSON.stringify(packet(pair,wish))+')'),'');
  accept(run,packet(pair,wish));accept(run,packet(pair,wish));
  assert.equal(run('step.plan'),0);
  assert.equal(run("s.npcLife.news.filter(x=>x.text.includes('借人手')).length"),1);
  assert.match(run('UI.sheetBonds()'),/借人手/);
  assert.match(run('B.recall(a)'),/借人手/);
  assert.doesNotMatch(run('UI.sheetServantDetail("晚晴")'),/挑一个罢/);
  assert.doesNotMatch(run('servantWishContext(sv)'),/挑一个罢/);
  run("servantWishAct('晚晴','listen')");
  assert.match(run('UI.sheetServantDetail("晚晴")'),/挑一个罢/);
  assert.match(run('servantSceneBrief("晚晴").known.wish'),/挑一个罢/);
  run("state=JSON.parse(JSON.stringify(state));state.turn+=2;B.tick()");
  assert.equal(run('state.consortBonds.current.steps[0].good'),run('step.truth===0'));
  assert.ok(run('state.npcs[a].lifeArc.dealings[b].last'));
  assert.match(run('L.batch().prompt'),/自主决定/);
});

test('违规短戏逐条隔离，缺席、越权、重复编号、泄密均不能入档；玩家选择优先',()=>{
  const {run}=fixture();
  for(const bad of [{say:'立刻册封你为妃'},{reply:'吴答应亲手写的'},{say:'掌柜私下留有两本账'},{reply:'从此再无芥蒂'},{plan:3},{act:'心想如何对付她'},{id:'T5-0'}]){
    accept(run,packet({...pair,...bad}));
    assert.equal(run('step.openingPlay'),undefined);
  }
  accept(run,packet(pair,pair,{...wish,say:'本宫命你写字'}));
  assert.equal(run('step.plan'),undefined);
  assert.equal(run('sv.wish.echo'),undefined);
  accept(run,packet(pair,{...wish,say:'本宫命你写字'}));
  assert.equal(run('step.plan'),0);
  run("step.choice=1;state.turn+=2;B.tick()");
  assert.equal(run('step.good'),run('step.truth===1'));
  assert.equal(run('sv.wish.echo'),undefined);
  assert.match(run('L.batch().prompt'),/主控提议/);
  assert.doesNotMatch(run('L.batch().prompt'),/自主决定/);
});

test('旧请求、宫人离场与翻档均不串戏，模型补丁不能覆盖交情或心愿',()=>{
  const {run}=fixture();
  run("sv.status='已遣出';state.npcs[b].dead=true");
  accept(run,packet(pair,wish));
  assert.equal(run('step.plan'),undefined);
  assert.equal(run('sv.wish.echo'),undefined);
  run("state=JSON.parse(JSON.stringify(s));state.npcs[b].dead=false;state.npcs.晚晴.servant.status='在册'");
  accept(run,packet(pair,wish));
  assert.equal(run('state.consortBonds.current.steps[0].openingPlay'),undefined);
  run("applyPatch({consortBonds:{},lifeScenes:[{fake:true}],'npcs.晚晴.servant.wish.echo':'假'},new Set())");
  assert.equal(run('state.consortBonds.current.a'),run('r.a'));
  assert.equal(run('state.npcs.晚晴.servant.wish.echo'),undefined);
  assert.equal(run('state.lifeScenes'),undefined);
});

test('暗流核验在场人与原因，外人不得读心，旧交和心绪影响后续',()=>{
  const {run}=fixture();
  const base={npc:'陈美人',fact:'陈美人为了借到一方旧砚，替许贵妃抄下两页字帖。',topic:'技艺',goal:'学会抄写旧帖',next:'去试一张新纸',effect:'交好',with:'许贵妃',others:['许贵妃']};
  for(const bad of [{fact:'陈美人命令许贵妃替自己取一方砚台。'},{observed:'她心里盘算着先对付谁。'},{others:['吴答应']},{fact:'两人和好如初，情同姐妹。'},{fact:'两人并肩坐着整整一个时辰。'}])
    assert.equal(run('npcLifeApplyStep(b,'+JSON.stringify({...base,...bad})+')'),false);
  assert.equal(run('npcLifeApplyStep(b,'+JSON.stringify(base)+')'),true);
  assert.ok(run('L.dialogue(b).心绪'));
  assert.equal(run('L.relation(b,a).交情'),-8);
  assert.ok(run('L.relation(b,a).信任>37'));
  assert.match(run('JSON.stringify(L.freeLife(b))'),/留下家传字帖/);
  assert.doesNotMatch(run('JSON.stringify(compactState(s,""))'),/truth|dealings|lifeScenes/);
});

test('真实请求管线使用模拟接口，格式和语义纠偏共享一次重试',async()=>{
  const {run,calls,responses}=fixture();
  responses.push(packet({...pair,reply:'我们和好如初'},wish),packet(pair,wish));
  run("loadSettings=()=>({apiKey:'fixture',baseUrl:'https://example.invalid',model:'fixture',stream:false});configuredApi=x=>x");
  const raw=await run("callModel('',{messages:[{role:'user',content:batch.prompt}],review:batch.review})");
  assert.equal(calls.length,2);
  assert.match(JSON.stringify(calls[1]),/人物纠偏/);
  accept(run,JSON.parse(raw));
  assert.equal(run('step.plan'),0);
});

test('旬首没有自由暗流时，往来和心愿仍只发一批，断网可继续听回话',async()=>{
  const {run,responses,calls}=fixture();
  responses.push(packet(pair,wish));
  run("loadSettings=()=>({apiKey:'fixture',baseUrl:'https://example.invalid',model:'fixture',stream:false});configuredApi=x=>x;routedModelReady=()=>true;UI.showBusy=UI.hideBusy=()=>{}");
  await run("new Promise(done=>{Game._endXunOpening=()=>{done();return true};Game._runNpcLife()})");
  assert.equal(calls.length,1);
  assert.match(JSON.stringify(calls[0]),/灯下女学/);
  assert.ok(run("sv.wish.echo.includes('挑一个罢')"));
  assert.equal(run('step.plan'),0);
  run("delete sv.wish.echo;routedModelReady=()=>false;Game._runNpcLife();servantWishAct('晚晴','listen')");
  assert.ok(run('sv.wish.closed'));
  assert.equal(calls.length,1);
});

test('当面谈话核对宿怨、已兑现的赠礼与私事来源，只拦说话者的明确矛盾',()=>{
  const {run}=fixture();
  run("const testLine=text=>L.sceneIssue(b,[{type:'say',who:b,text}]);s.inventory=[{name:'云纹香囊',src:b+'赠',note:'应先前约定送来。'}]");
  assert.match(run("testLine('我与许贵妃早已尽释前嫌。')"),/积怨/);
  assert.equal(run("testLine('我与许贵妃，怎会尽释前嫌？')"),'');
  assert.match(run("testLine('先前那只云纹香囊还没送到。')"),/已送达/);
  assert.match(run("testLine('本月偷偷托人递出私信')"),/秘密/);
  assert.equal(run("testLine('想再绣个云纹香囊。')"),'');
});

test('收场写入本人前情，其他人物不获知，私下打听和未演的计划不进对话',()=>{
  const {run}=fixture();
  accept(run,packet(pair,wish));
  run('step.probed=true;step.choice=1;state.turn+=2;B.tick();var close=L.batch()');
  const p=packet({id:'T8-0',act:'把桌上的墨收好',say:'这字还得慢慢教。',reply:'我明白了。'});
  run('close.accept('+JSON.stringify(p)+')');
  assert.match(run('B.recall(a)'),/慢慢教/);
  assert.doesNotMatch(run('B.recall(a)'),/probed|truth|plan|打听/);
  assert.doesNotMatch(run('JSON.stringify(L.dialogue("晚晴"))'),/慢慢教/);
  assert.match(run('UI.sheetBonds()'),/慢慢教/);
});

test('没有接触的两人不涨交情，未获差事也不会以为自己上任',()=>{
  const {run}=fixture();
  const row={npc:'陈美人',fact:'陈美人为了学会写字，独自在窗边临了一页旧帖。',topic:'技艺',goal:'学抄写旧帖'};
  assert.equal(run('npcLifeApplyStep(b,'+JSON.stringify({...row,effect:'交好',with:'许贵妃',others:['许贵妃']})+')'),false);
  assert.equal(run('npcLifeApplyStep(b,'+JSON.stringify({...row,effect:'得差'})+')'),true);
  assert.equal(run('s.npcs[b].lifeArc.mood'),undefined);
  assert.equal(run('s.npcs[b].lifeArc.office'),undefined);
});

test('主控私下获悉不等于众人知晓，截取秘密中段也要核对',()=>{
  const {run}=fixture();
  run("const msg=[{type:'say',who:b,text:'听说东窗底下，埋着两只旧瓷瓶。'}];s.secrets=[{who:a,learned:true,text:'早年东窗底下埋着两只旧瓷瓶，谁都没敢去取'}]");
  assert.match(run('L.sceneIssue(b,msg)'),/秘密/);
  run("s.secrets[0].used=true");
  assert.equal(run('L.sceneIssue(b,msg)'),'');
});
