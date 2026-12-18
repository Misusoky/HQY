import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',style:{},focus(){},
      classList:{add(){},remove(){},toggle(){},contains(){return false}}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({AbortController,console,setTimeout(){},clearTimeout(){},
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null}});
  for(const file of ['content','rules','storage','model','ui','game'])
    vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file});
  const run=code=>vm.runInContext(code,ctx);
  run(`
    const fact='她昨巡衣库，已把值夜宫人短少的冬衣补齐。';
    const recent={observed:fact, observedTurn:3,rev:2,next:'',facts:['私下给了管库嬷嬷一封密信']};
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},energy:100,
      protagonist:{name:'闻人令仪',rank:'妃',attributes:{},skills:{}},
      world:{emperor:{name:'周景明'}},emperor:{},
      npcs:{闻采女:{name:'闻采女',realName:'闻人若宁',rank:'采女',known:true,lifeArc:{...recent}},
        沈美人:{name:'沈美人',rank:'美人',known:true},皇帝:{name:'皇帝',rank:'天子'}},
      relationships:{闻采女:{type:'好感',value:52}},npcMeets:{闻采女:6},
      inventory:[],npcLife:{turn:4,news:[]},factions:[],pending:[],plots:[]};
    const payload=(reception='met')=>({_visitContinuity:Game.visitContinuity('闻采女'),visitReception:reception,scene:{}});
    const meet=(who='闻采女',speaker=who)=>{sceneCtx={who,lines:[{who:'npc',name:speaker,text:'你来了。'}],round:2,cast:[who]}};
  `);
  return run;
}

test('有近况的本人才带自己的已发生事实，不把暗账真相交给模型',()=>{
  const run=fixture();
  assert.match(run("Game.visitContinuityOpening(Game.visitContinuity('闻人若宁'))"),/冬衣补齐/);
  assert.doesNotMatch(run("Game.visitContinuityOpening(Game.visitContinuity('闻采女'))"),/密信/);
  assert.equal(run("Game.visitContinuity('沈美人')"),null);
  assert.equal(run("Game.visitContinuity('皇帝')"),null);
  assert.equal(run("state.turn=6;Game.visitContinuity('闻采女')"),null);
});

test('熟人可主动聊，初识只用可见反应；已公开给玩家的旧事不再当新消息',()=>{
  const run=fixture();
  assert.equal(run("Game.visitContinuity('闻采女').close"),true);
  assert.equal(run("state.npcMeets.闻采女=1;Game.visitContinuity('闻采女').close"),false);
  assert.match(run("Game.visitContinuityOpening(Game.visitContinuity('闻采女'))"),/来由由她自己保留/);
  assert.equal(run("state.npcs.闻采女.lastLifeDisclosure={text:fact};Game.visitContinuity('闻采女')"),null);
});

test('实际接见才消费一次，宫人代答、尚在通传和拒见都不消费',()=>{
  const run=fixture();
  assert.equal(run("meet('闻采女','沈美人');Game.visitContinuityOnMeet(payload())"),false);
  assert.equal(run("meet();Game.visitContinuityOnMeet(payload('waiting'))"),false);
  assert.equal(run("Game.visitContinuityOnMeet(payload('refused'))"),false);
  assert.equal(run("Game.visitContinuityOnMeet(payload())"),true);
  assert.equal(run("state=JSON.parse(JSON.stringify(state));state.turn++;Game.visitContinuity('闻采女')"),null);
  assert.notEqual(run("state.npcs.闻采女.lifeArc.observedTurn=5;Game.visitContinuity('闻采女')"),null);
});

test('只在本人被问起时带一次，转问旁人、闲聊和已提过则不再带',()=>{
  const run=fixture();
  run("meet();Game.visitContinuityOnMeet(payload())");
  assert.equal(run("Game.visitContinuityReply(sceneCtx,'今日茶真好。','闻采女')"),'');
  assert.equal(run("Game.visitContinuityReply(sceneCtx,'近来可还好？','沈美人')"),'');
  assert.match(run("Game.visitContinuityReply(sceneCtx,'近来可还好？')"),/冬衣补齐/);
  assert.equal(run("Game.visitContinuityReply(sceneCtx,'怎么了？')"),'');
  assert.equal(run("state.npcs.闻采女.lastVisitContinuity=null;meet();const p=payload();p.scene.npcActivity={who:'闻采女',quote:'我已补齐冬衣'};Game.visitContinuityOnMeet(p);Game.visitContinuityReply(sceneCtx,'近来可还好？')"),'');
});

test('正常拜访入口复用开场请求，只送这一人的一条近况',()=>{
  const run=fixture();
  run(`
    phase='FOCUS_SELECT'; UI.closeSheet=UI.showBusy=()=>{};
    const requests=[];
    callModel=(msg,opts)=>{requests.push({msg,kind:opts.kind});return new Promise(()=>{})};
    schemeTick=()=>[]; matchLeads=matchPending=()=>[];
    adjudicatePlots=()=>({due:[],overdue:[],stale:[],pendStale:[],schemeFire:[]});
    Game.visitNpc('闻采女');
  `);
  assert.equal(run('requests.length'),1);
  assert.equal(run('requests[0].kind'),'event');
  assert.match(run('requests[0].msg'),/【接见时的近况】.*冬衣补齐/);
  assert.doesNotMatch(run('requests[0].msg'),/管库嬷嬷一封密信/);
});

test('已有明确待办或暗流的拜访不叠加另一条日常近况',()=>{
  for(const reason of ['pending','meeting']){
    const run=fixture();
    run(`
      phase='FOCUS_SELECT'; UI.closeSheet=UI.showBusy=()=>{};
      const requests=[];
      callModel=(msg,opts)=>{requests.push(msg);return new Promise(()=>{})};
      schemeTick=()=>[]; matchLeads=()=>[];
      matchPending=()=>${reason==='pending'?"[{text:'有待办'}]":"[]"};
      adjudicatePlots=()=>({due:[],overdue:[],stale:[],pendStale:[],schemeFire:[]});
      if(${reason==='meeting'})Object.assign(state.npcs.闻采女.lifeArc,{meeting:'她正在回话',due:5});
      Game.visitNpc('闻采女');
    `);
    assert.equal(run('requests.length'),1);
    assert.doesNotMatch(run('requests[0]'),/【接见时的近况】/);
  }
});
