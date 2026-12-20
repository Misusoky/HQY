// node tools/check-court-progression.mjs [--sample 导出文件.json]
// 24 个普通或和亲开局，每档旁观 36 旬。只替换接口，故意让每个人都想观望。
// 不访问网络、真实账号或玩家存档。若发生追查，可留一份自然演算到结案当旬、尚未读报的存档。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
const [, , option, sampleFile]=process.argv;
if(option&&!(option==='--sample'&&sampleFile))throw Error('用法：node tools/check-court-progression.mjs [--sample 存档路径.json]');
const nodes=new Map();
function get(k){
  if(!nodes.has(k))nodes.set(k,{innerHTML:'',insertAdjacentHTML(_pos,t){this.innerHTML+=t},style:{},classList:{add(){},remove(){}}});
  return nodes.get(k);
}
// 在同一个网页上下文里切换新档。只给无头驱动补齐必要的页面对象。
const ctx=vm.createContext({console,AbortController,navigator:{},setTimeout(){},window:{addEventListener(){}},location:{search:'',protocol:'https:',hostname:'dev.hongqiangyin-preview.pages.dev'},
 document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get,querySelectorAll:()=>[],getElementById:get},localStorage:{getItem(){return null},setItem(k,v){this[k]=v}},$:get});
const run=s=>vm.runInContext(s,ctx);
for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),ctx,{filename:f});
run(`
UI.flashDeltas=UI.updateStatusbar=syncActionState=()=>{};
var seed; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function newGame(i,m){
  seed=m;
  state=i%2?normalizeState(buildHeqinOpening()):normalizeState(buildOpeningWorld({name:'裴云岫',rank:rankWithGrade('嫔'),age:20,family:'翰林之家',origin:'京畿',
    attributes:{体质:65,才华:68,外貌:62,忌惮:38},constitutionBase:65,skills:{书法:30,女红:25},silver:100,points:100,health:'康健',maids:[]}).state);
  state.fastPace=i%3===1;
}
let asks=0,sample;
loadSettings=()=>({apiKey:'local'});
callModel=async(_,opts)=>{
 asks++;
 const example=JSON.parse(opts.messages.at(-1).content.split('\\n').at(-1)).statePatch;
 const npcLife=Object.fromEntries(Object.keys(example.npcLife).map(w=>[w,{私心:'不想惹祸。',经过:w+'准备静观其变，按兵不动。'}]));
 return JSON.stringify({statePatch:{npcLife,courtPlan:example.courtPlan?{pair:1,move:'观望',act:'暂时按兵不动'}:undefined}});
};
// 同步模拟点击过旬后的夜间结算，到这里已等到模型“拒绝推进”的回包。
function tick(){
 const j=confirmNpcJournal();
 resolveNight(state.turn);
 const past=xunSerial(state.time);
 state.turn++;state.time=advanceTime(state.time,fastPace(state));paceRememberDate(state,past);
 tickHiddenFormulaEffects();tickCourtRivalCase();npcLifePregnancyTick();
 const b=npcLifePrepare(j?{draw:npcJournalDraw(j.seed),docket:j.draft.docket}:null);
 if(j)b.journalPending={turn:j.draft.turn,size:j.draft.people.length};
 npcLifeStage(null);finishNpcJournal();npcLifeResolve();b.finished=state.turn;
 const news=npcLifeReadyNews();
 if(!sample&&keep&&courtCurrents().some(c=>c.kind==='free'&&c.inquest&&c.closed===state.turn)){
   sample=JSON.stringify({game:'带着系统去宫斗',saveVersion:'web-1',state,history:[]},null,2);
 }
 npcLifeReadNews(news);b.briefingReadTurn=state.turn;
 if(j&&b.journalStat.count)throw Error('空话被采纳');
 if(courtCurrents().some(c=>c.closed==null&&c.due!=null&&c.due<=state.turn))throw Error('已有纷争逾期未处理');
 if(b.journalPending||b.resolved!==state.turn)throw Error('停在半旬');
}
function summarize(){
 return {turn:state.turn,asks,diary:state.npcLife.journals?.length,
   cases:courtCurrents().map(c=>({over:c.closed,inquest:c.inquest?.level,actions:c.trail.map(t=>t.title),outcome:c.trail.at(-1)?.title}))};
}
`);

ctx.keep=!!sampleFile;
const result=[];
for(let w=0;w<24;w++){
  run('asks=0;newGame('+w+','+(25368+w)+');npcLifePrepare({});npcLifeStage([]);npcLifeResolve();npcLifeReadNews(npcLifeReadyNews());state.npcLife.finished=0;phase="FOCUS_SELECT"');
  for(let i=0;i<36;i++){
    await run('beginNpcJournal()?.promise');
    run('tick()');
    if(run('state.butterflyEnd'))break;
  }
  const world=run('summarize()');
  assert.equal(world.asks,world.turn);
  assert.equal(world.diary,world.turn);
  assert.ok(world.cases.length,'第 '+w+' 档 36 旬未有任何交锋');
  result.push(world);
}
const cases=result.flatMap(w=>w.cases),done=cases.filter(c=>c.over!=null);
assert.ok(done.some(c=>c.actions.includes('失势')));
assert.ok(done.some(c=>c.actions.includes('悬案')));
assert.ok(done.some(c=>c.actions.includes('议和')||c.actions.includes('退让')));
const investigated=cases.filter(c=>c.inquest!=null);
assert.ok(investigated.some(c=>c.over!=null),'至少有一次完整追查，否则请核对改动后是否仍能发生');
for(const c of investigated){
  const death=c.actions.indexOf('薨逝'),inquiry=c.actions.indexOf('过问');
  if(c.over!=null)assert.ok(death>=0&&inquiry>death&&c.actions.indexOf('覆核')>inquiry,'身后追查不可省略过问或覆核');
}
const total=key=>result.reduce((s,w)=>s+w[key],0);
const outcomes={};
for(const c of done)outcomes[c.outcome]=(outcomes[c.outcome]||0)+1;
console.log({档数:result.length,总旬数:total('turn'),模拟请求:total('asks'),已起:cases.length,
  已收束:done.length,不同过程:new Set(done.map(c=>c.actions.join('/'))).size,仍在进行:cases.length-done.length,
  结果:outcomes,身后追查:investigated.map(c=>c.actions.join(' → '))});
if(sampleFile)writeFileSync(sampleFile,run('sample'),{flag:'wx'});
