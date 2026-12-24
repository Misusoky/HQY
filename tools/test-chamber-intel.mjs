import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function fixture(){
  const els=new Map(),saves=new Map();
  const get=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},focus(){}});return els.get(id)};
  const ctx=vm.createContext({console,AbortController,TextDecoder,clearTimeout,setTimeout(){},queueMicrotask(){},document:{addEventListener(){},querySelector:get,querySelectorAll:()=>[],documentElement:{dataset:{}}},window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:k=>saves.get(k)??null,setItem:(k,v)=>saves.set(k,v)}});
  for(const file of ['content','rules','social-visits','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file});
  const run=src=>vm.runInContext(src,ctx);
  run(`state=normalizeState(buildOpeningWorld({name:'秦云',age:19,rank:'正九品采女',family:'官宦之家',origin:'京师',attributes:{体质:60,忌惮:12,才华:60,外貌:60},skills:{},silver:60,emperorPersona:EMP_PRESETS[1].text}).state);
    phase='FOCUS_SELECT';state.turn=10;state.energy=100;delete state.tutorialOpening;state.pregnancy=null;state.postpartumUntil=0;
    var chief=chamberChief(),rival=Object.keys(state.npcs).find(id=>nightNpcEligible(id)),maid=servantRows().find(r=>r.sv.role==='maid').id;
    servantWriteJobs(servantOf(maid),['贴身']);setServantAffinity(maid,54);state.relationships[chief]={type:'好感',value:19};state.relationships[rival]={type:'好感',value:40};state.relationships[emperorRelKeyIn(state)].value=50;state.npcs[rival].favor=50;
    var prep=()=>{setServantAffinity(maid,55);relSetNum(chief,20);chamberIntelUpdate();state.chamberIntel.plan={turn:state.turn,kind:'npc',chief,target:rival,status:'pending'}};
    UI.updateStatusbar=UI.renderSheet=UI.flashDeltas=()=>{};toast=()=>{};logXunAction=()=>{};
    var pack=x=>JSON.stringify(x);
  `);
  return run;
}
test('贴身侍女55触发一次，实际总管20才得每旬消息，保留已相熟人物',()=>{
 const run=fixture();
 assert.ok(run('chief&&maid&&rival'));
 run('chamberIntelUpdate()');assert.equal(run('!!state.chamberIntel'),false);
 run('setServantAffinity(maid,55);chamberIntelUpdate();chamberIntelUpdate()');
 assert.equal(run('state.chamberIntel.told.maid===maid'),true);
 assert.equal(run('state.npcLife.news.filter(x=>x.kind==="递话/御前消息/提点").length'),1);
 assert.equal(run('!!chamberIntelCurrent()'),false);
 assert.match(run('UI.chamberIntelHtml()'),/19 \/ 20/);
 run('state.npcs[chief].profile.depth="相熟";relSetNum(chief,20);chamberIntelUpdate()');
 assert.equal(run('state.npcs[chief].profile.depth'),'相熟');
 const plan=run('pack(chamberIntelCurrent())');run('chamberIntelUpdate()');assert.equal(run('pack(chamberIntelCurrent())'),plan);
 run('state=normalizeState(JSON.parse(pack(state)));chamberIntelUpdate()');assert.equal(run('pack(chamberIntelCurrent())'),plan);
 run('state.turn++;chamberIntelUpdate()');assert.equal(run('chamberIntelCurrent().turn'),11);
});
test('宠爱差决定成算，有上下界及运气，不是单纯大小',()=>{
 const run=fixture();assert.equal(run('chamberIntelChance(rival)'),50);
 run('state.npcs[rival].favor=40');assert.equal(run('chamberIntelChance(rival)'),65);
 run('state.npcs[rival].favor=60');assert.equal(run('chamberIntelChance(rival)'),35);
 run('state.npcs[rival].favor=100');assert.equal(run('chamberIntelChance(rival)'),10);
 run('state.npcs[rival].favor=0');assert.equal(run('chamberIntelChance(rival)'),85);
});
test('玩家实际入口只消耗5精力及首次损失，刷新不重新掷点',()=>{
 const run=fixture();run('prep();Game.actChamberIntel("attempt")');
 assert.equal(run('state.energy'),95);assert.equal(run('layoutRelation(state,rival).value'),38);
 assert.equal(run('chamberIntelCurrent().status'),'attempted');
 const roll=run('chamberIntelCurrent().roll');
 run('Game.actChamberIntel("attempt");state=normalizeState(loadCurrent().state);Game.actChamberIntel("attempt")');
 assert.equal(run('chamberIntelCurrent().roll'),roll);assert.equal(run('state.energy'),95);assert.equal(run('layoutRelation(state,rival).value'),38);
});
test('成功夜账真正改召主控，失败原定人不变，均损关系，重复选取不再扣',()=>{
 for(const won of [true,false]){
  const run=fixture();run('prep();chamberIntelRoll=()=>'+(won?'0.01':'0.99')+';Game.actChamberIntel("attempt")');
  run('var report=resolveNight(state.turn)');
  assert.equal(run('report.kind'),won?'me':'npc');
  assert.equal(run('report.intercept.success'),won);
  assert.equal(run('state.bedchamber.last.who'),run(won?'state.protagonist.name':'rival'));
  assert.equal(run('layoutRelation(state,rival).value'),won?36:38);
  run('chamberIntelPick({mode:"wait"},false,{})');assert.equal(run('layoutRelation(state,rival).value'),won?36:38);
 }
});
test('不动声色保留原定对象且不掉好感，不能反复截宠',()=>{
 const run=fixture();run('prep();Game.actChamberIntel("pass");Game.actChamberIntel("attempt");var report=resolveNight(state.turn)');
 assert.equal(run('state.energy'),100);assert.equal(run('layoutRelation(state,rival).value'),40);
 assert.equal(run('report.kind'),'npc');assert.equal(run('state.bedchamber.last.who===rival'),true);
});
test('孕期、禁足、帝不进后宫、原定主控、精力不足、避宠均拦截',()=>{
 for(const change of ['state.pregnancy={startTurn:9,confirmed:true}','state.postpartumUntil=20','state.protagonist.attributes.体质=20','state.emperor.absence={reason:"朝务"}','state.chamberIntel.plan.kind="me"','state.energy=4','state.xunIntent={turn:state.turn,mode:"avoid"}','state.nightForce=state.turn']){
  const run=fixture();run('prep();'+change+';var before=state.energy;Game.actChamberIntel("attempt")');
  assert.equal(run('state.energy===before'),true,change);assert.equal(run('layoutRelation(state,rival).value'),40,change);
 }
});
test('已经托递话后帝临时不进后宫，不误判成功、不再扣；离场人不被召',()=>{
 const run=fixture();run('prep();chamberIntelRoll=()=>0.01;Game.actChamberIntel("attempt");state.emperor.absence={reason:"朝务"};var report=resolveNight(state.turn)');
 assert.equal(run('report.kind'),'none');assert.equal(run('report.intercept.interrupted'),true);assert.equal(run('layoutRelation(state,rival).value'),38);
 const r2=fixture();r2('prep();chamberIntelRoll=()=>0.01;Game.actChamberIntel("attempt");state.npcs[rival].dead=true;var report=resolveNight(state.turn)');
 assert.equal(r2('report.intercept.interrupted'),true);assert.equal(r2('state.bedchamber.last.who!==rival'),true);
});
test('看消息不重新掷点、模型不能回写私密记录，提示文案使用有效入口',()=>{
 const run=fixture();run('prep()');assert.match(run('UI.sheetFocus()'),/御前消息/);assert.match(run('UI.nightIntentHtml()'),/托内侍递话/);
 run('var before=pack(state.chamberIntel);applyPatch({"chamberIntel.plan":{kind:"me"}})');assert.equal(run('pack(state.chamberIntel)===before'),true);
 assert.equal(run('Object.hasOwn(compactState(state,"拜访"),"chamberIntel")'),false);
});
test('御前传召与回帖使用本档总管，缺人以职衔传话',()=>{
  const run=fixture();
  run('state.npcs[chief].rank="宫中内侍";state.npcs.刘总管={name:"刘总管",rank:"太监总管"}');
  assert.equal(run('imperialMessengerName()'),'刘总管');
  run('var replyNames=Array.from({length:30},()=>inviteRefusalText(emperorKey())).join("。")');
  assert.equal(run('replyNames.includes("高德全")'),false);
  run('state.npcs.刘总管.dead=true');
  assert.equal(run('imperialMessengerName()'),'御前内侍');
});
test('宫谱列出尚未相识的在册当差人员，并可发起拜访，保留本人宫人名册',()=>{
 const run=fixture();
 run('delete state.relationships[chief];state.npcs[chief].known=false;var publicStaff=Object.keys(state.npcs).filter(id=>palaceStaffInfo(state,id)?.public)');
 assert.equal(run('publicStaff.length'),3);
 assert.match(run('UI.sheetNpcs()'),/其他宫人（3）/);
 for(const id of JSON.parse(run('pack(publicStaff)')))assert.ok(run('UI.sheetNpcs()').includes(id));
 assert.equal(run('UI.relInfo(chief).num'),0);assert.equal(run('UI.relInfo(chief).tag'),'未相识');
 assert.match(run('UI.sheetNpcDetail(chief)'),/拜访 · 精力/);assert.match(run('UI.sheetNpcDetail(chief)'),/尚不清楚/);
 assert.equal(run('state.npcs[chief].known'),false);assert.equal(run('Object.hasOwn(state.relationships,chief)'),false);
 assert.equal(run('UI.gongServantHtml().includes(chief)'),false);
 assert.ok(run('UI.sheetServantDetail(maid).includes("问话")'));
 run('var called=[];Game.enterPlace=k=>called.push(k);Game.visitNpc=id=>called.push(id);Game.visitPalaceStaff(chief)');
 assert.deepEqual(JSON.parse(run('pack(called)')),['yangxin',run('chief')]);
 run('state.energy=0;Game.visitPalaceStaff(chief)');assert.equal(run('called.length'),2);
 run('state.npcs[chief].dead=true;');assert.equal(run('UI.sheetNpcs().includes(chief)'),false);
});
test('宫人威势按职权分档，旧默认值只迁移一次，既有变动保留',()=>{
 const run=fixture();
 for(const [rank,expected] of [['太监总管',60],['侍卫总领',45],['掌事姑姑',40],['太医',30],['宫女',10],['太监',10]]){
  assert.equal(run('npcFearOf({rank:'+JSON.stringify(rank)+'})'),expected);
 }
 assert.equal(run('npcFearOf(state.npcs[chief],chief)'),60);
 run('delete state.staffFearDefaultV1;state.npcs[chief].fear=legacyNpcFearDefault(state.npcs[chief],chief);state=normalizeState(state)');
 assert.equal(run('state.npcs[chief].fear'),60);
 assert.match(run('UI.sheetNpcDetail(chief)'),/<span class="rk">忌惮<\/span><span class="rv num">60<\/span>/);
 run('state.npcs[chief].fear=53;state=normalizeState(JSON.parse(pack(state)))');
 assert.equal(run('state.npcs[chief].fear'),53);
 run('delete state.staffFearDefaultV1;state.npcs[chief].fear=0;state=normalizeState(state)');
 assert.equal(run('state.npcs[chief].fear'),0);
});
test('前往宫人当值处问话按尊卑与当差规矩，妃嫔拜访仍保留接待结果',()=>{
 const run=fixture();
 run('var prompt=""; UI.closeSheet=()=>{};Game.round1=msg=>prompt=msg;Game.visitNpc(chief)');
 assert.match(run('prompt'),/前往当值处见/);
 assert.match(run('prompt'),/上前行礼、听候问话/);
 assert.doesNotMatch(run('prompt'),/求见本人|吃闭门羹/);
 run('Game.visitNpc(rival)');
 assert.match(run('prompt'),/玩家主动出门拜访/);
 assert.match(run('prompt'),/婉拒、不在宫中/);
});
