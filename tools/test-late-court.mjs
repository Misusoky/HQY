import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map();
  const get=k=>{
    if(!nodes.has(k)){
      const el={innerHTML:'',textContent:'',focus(){},classList:{on:false,contains(){return this.on},add(){this.on=true},remove(){this.on=false}}};
      nodes.set(k,el);
    }
    return nodes.get(k);
  };
  const ctx=vm.createContext({document:{addEventListener(){},querySelector:get,querySelectorAll(){return []},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx);
  const run=c=>vm.runInContext(c,ctx);
  run(`state={turn:8,time:{era:'绍兴',year:1,month:5,xun:'上旬'},protagonist:{rank:'妃',silver:100},
    pending:[],npcs:{王贵妃:{rank:'贵妃',name:'王贵妃',realName:'王玉',spy:{since:6,active:true,risk:6}}},
    relationships:{王玉:{type:'好感',value:3}},npcLife:{news:[]}};
    syncActionState=()=>{};UI.markHtml=s=>s;UI.updateStatusbar=()=>{};flushQuestQueue=()=>false;Game.seekPromotion=()=>{};
    function ready(turn){state.turn=turn;state.npcLife={turn,staged:turn,resolved:turn,news:state.npcLife.news};phase='FOCUS_SELECT';}
  `);
  return {get,run};
}

test('高位高威势挡住无筹码的低位发难；有强敌派作靠山不绝对禁止',()=>{
  const {run}=fixture();
  run(`state.protagonist={name:'闻人令仪',rank:'皇贵妃',attributes:{忌惮:85}};
    state.npcs.陆美人={rank:'美人',known:true};state.relationships.陆美人={type:'好感',value:7};`);
  assert.equal(run("schemeHostReluctant(state,'陆美人')"),true);
  run("state.factions=[{name:'敌系',leader:'王贵妃',members:['陆美人'],attitude:'敌对',power:74}]");
  assert.equal(run("schemeHostReluctant(state,'陆美人')"),false);
});

test('高威势时未入系妃嫔私下来投，接纳才入系，已站队的不会被挖走',()=>{
  const {run,get}=fixture();
  run(`ready(36);state.protagonist={name:'闻人令仪',rank:'皇贵妃',attributes:{忌惮:86}};
    state.npcs.陆美人={rank:'美人',known:true};state.npcs.林嫔={rank:'嫔',known:true,faction:'别系'};
    state.relationships.陆美人={type:'好感',value:18};state.relationships.林嫔={type:'好感',value:46};
    state.factions=[{name:'闻人一系',leader:'闻人令仪',player:true,members:[]},{name:'别系',leader:'王贵妃',members:['林嫔']}];
    tickFactionApproach();`);
  assert.equal(run('currentFactionApproach().npc'),'陆美人');
  assert.equal(run('state.factions[0].members.length'),0);
  assert.match(run("UI.sheetPendingDetail('faction-approach')"),/接纳入系/);
  assert.doesNotMatch(run('npcMoveBrief()'),/来投靠/);
  run('resolveFactionApproach(true);tickFactionApproach()');
  assert.equal(run("state.factions[0].members.includes('陆美人')"),true);
  assert.equal(run('state.npcs.陆美人.faction'),'闻人一系');
  assert.equal(run('currentFactionApproach()'),null);
});

test('猝逝会进入旬报，挂起当旬派系出手并结束死者暗流，不自动坐实谁所为',()=>{
  const {run}=fixture();
  run(`ready(9);state.npcs.王贵妃.secretFormulaEffects={death:{due:9}};
    state.schemes=[{id:'sc-a',who:'王贵妃',stage:'发难',firedTurn:8}];
    state.plots=[{id:'sc-a',stage:'进行中'}];tickHiddenFormulaEffects();`);
  assert.match(run("npcLifeReadyNews().find(x=>x.kind==='身故').text"),/太医奉命复核.*死因未定/);
  assert.match(run('courtAftermathBrief(state)'),/不能.*认定主控是凶手/);
  assert.equal(run('schemeTick().length'),0);
  assert.equal(run('state.plots[0].stage'),'已作废');
  assert.equal(run('courtAftermathActive(state).until'),10);
});

test('晚期 50 宠爱缩短主动会面间隔，久未翻牌时提高权重但避宠、身孕仍禁止',()=>{
  const {run}=fixture();
  run(`state.turn=80;state.protagonist={rank:'皇贵妃',attributes:{体质:85,忌惮:88}};
    state.npcs.皇帝={name:'皇帝'};state.relationships.皇帝={type:'宠爱',value:53};
    state.emperor={intimacy:40,lastContact:xunSerial(state.time)-3};
    state.bedchamber={log:[{kind:'me',turn:74}]};`);
  assert.equal(run('emperorVisitInterval(state)'),3);
  assert.equal(run('adjudicateEmperor(xunSerial(state.time)).due'),true);
  const overdue=run("nightMeWeight({mode:'wait'})");
  run('state.bedchamber.log[0].turn=79');
  assert.ok(overdue>run("nightMeWeight({mode:'wait'})"));
  run('Math.random=()=>0');
  assert.equal(run("pickNightPartner({mode:'avoid'}).kind==='me'"),false);
  run('state.pregnancy={month:1}');
  assert.equal(run("pickNightPartner({mode:'strive'}).kind==='me'"),false);
});
