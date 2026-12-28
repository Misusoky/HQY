import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const timers=[];
  const nodes={};
  const element=id=>nodes[id]??=(function(){
    const names=new Set();
    return {textContent:'',innerHTML:'',style:{},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},toggleAttribute(k,on){if(on)names.add(k);else names.delete(k)},querySelector(){return null},classList:{
      add:k=>names.add(k),remove:k=>names.delete(k),contains:k=>names.has(k)
    }};
  })();
  const env=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}},querySelector:element,getElementById:id=>element('#'+id),querySelectorAll:()=>[]},
    window:{addEventListener(){}},localStorage:{getItem(){return null}},location:{search:''},navigator:{},setTimeout:fn=>{timers.push(fn)},clearTimeout(){}});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),env);
  const run=code=>vm.runInContext(code,env);
  run(`state={turn:8,energy:70,time:{era:'绍兴',year:1,month:5,xun:'上旬'},world:{},protagonist:{name:'闻人令仪',rank:'答应',attributes:{}},
    npcs:{晚晴:{name:'晚晴',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:70}},素心:{name:'素心',rank:'宫女',servant:{role:'maid',job:'闲差',loyalty:50}},
      周才人:{name:'周才人',rank:'才人',known:true}},servantIds:['晚晴','素心'],relationships:{周才人:{type:'好感',value:34}}};
    phase='FOCUS_SELECT'; var notices=[],calls=[],opened=[];
    UI.updateStatusbar=()=>{}; UI.renderSheet=()=>{}; UI.openSheet=n=>opened.push(n);
    syncActionState=()=>{}; toast=t=>notices.push(t);
    Game.round1=(...a)=>calls.push(a); Game.leavePlace=()=>{};
    rankLadder=()=>({windowOpen:false}); Math.random=()=>0;
    pickIncomingVisitor=()=>({id:'周才人',kind:'consort',reason:'来还书'});`);
  return {run,timers,element};
}

test('庭院差事先淡入短叙事，再进入菜单，轻点同一岗位撤任不动其他岗位',()=>{
  const {run,timers,element}=fixture();
  run("Game._place='courtyard'; Game.renderPlaceActs()");
  assert.match(element('#placeActs').innerHTML,/>差事</);
  run("Game.placeAct(PLACES.courtyard.acts.findIndex(a=>a.label==='差事'))");
  assert.equal(element('#dutyIntro').classList.contains('on'),true);
  assert.equal(run('opened.length'),0);
  timers.pop()();
  assert.equal(run('opened[0]'),'差事安排');
  run("Game.servantAssignJob('晚晴','守门',true);Game.servantAssignJob('晚晴','膳食',true)");
  assert.equal(run("servantJobLabel(servantOf('晚晴'))"),'贴身、守门、膳食');
  assert.equal(run("servantGateReporter()"),'晚晴');
  assert.match(run("UI.sheetDutyCouncil('守门')"),/守门 · 1\/2/);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.equal(run("servantJobLabel(servantOf('晚晴'))"),'贴身、守门、膳食');
  run("Game.servantAssignJob('晚晴','守门',true)");
  assert.equal(run("servantJobLabel(servantOf('晚晴'))"),'贴身、膳食');
  assert.equal(run("servantJobCount('守门')"),0);
  assert.equal(run("servantAffinity('晚晴')"),70);
});

test('差事名册只显示擅长和全部现任差事，空岗不虚填；满员仍可查看人选',()=>{
  const {run}=fixture();
  run(`state.npcs.晚晴.servant.dowry=true;
    state.npcs.晚晴.servant.skill='膳食';
    Game.servantAssignJob('晚晴','膳食',true);
    state.npcs.素心.servant.role='matron';state.npcs.素心.rank='掌事姑姑';
    state.npcs.素心.servant.job='掌事';
    state.npcs.素心.servant.skill='照管门户';`);
  const html=run("UI.sheetDutyCouncil('膳食')");
  const open=html.slice(html.indexOf('膳食 · 1/2'),html.indexOf('守门 · 0/2'));
  assert.match(open,/duty-roster[^]*av (?:av-fb )?duty-avatar[^]*晚晴[^]*擅膳食 · 现任贴身、膳食[^]*当值[^]*擅长[^]*>卸任</);
  assert.match(open,/素心[^]*擅照管门户 · 现任掌事/);
  const info=[...open.matchAll(/class="duty-person-detail">([^<]*)/g)].map(m=>m[1]);
  assert.equal(info.length,2);
  assert.ok(info.every(s=>!/宫女|太监|嬷嬷|陪嫁|另任/.test(s)));
  run("state.npcs.素心.servant.job='闲差';delete state.npcs.素心.servant.skill");
  assert.match(run("UI.sheetDutyCouncil('守门')"),/素心[^]*class="duty-person-detail">暂无差事</);
  const head=html.slice(html.indexOf('掌事 · 1/1'),html.indexOf('>膳食 · 1/2'));
  assert.match(head,/data-id="晚晴"[^>]*data-duty-action="已满"/);
  assert.match(head,/data-id="素心"[^>]*data-duty-action="卸任"/);
});

test('一次选中可查看宫谱档案，再点同一个人才能真正安排；换人不误派',()=>{
  const {run,element}=fixture();
  element('#sheetTitle').textContent='差事安排';
  const buttons=['晚晴','素心'].map(id=>{
    const view={hidden:true},action={};
    const card={classList:{toggle(){}},querySelector:sel=>sel==='.duty-person-view'?view:btn};
    view.closest=()=>card;
    const btn={dataset:{id,job:'守门',dutyAction:'领差'},closest:()=>card,setAttribute(){},querySelector:()=>action};
    return {btn,view,action};
  });
  element('#sheetBody').querySelectorAll=()=>buttons.map(row=>row.btn);
  run(`const dutyBtn=(id,job='守门',action='领差')=>({dataset:{id,job,dutyAction:action}});`);
  const env=run('globalThis');
  env.picked=buttons[0];
  run('UI.chooseDutyPerson(picked.btn)');
  assert.equal(run("servantHasJob(servantOf('晚晴'),'守门')"),false);
  assert.equal(buttons[0].view.hidden,false);
  assert.equal(buttons[1].view.hidden,true);
  assert.equal(buttons[0].action.textContent,'确认领差');
  const html=run('UI.sheetDutyCouncil()');
  assert.doesNotMatch(html,/dutySelected/);
  assert.match(html,/<ul class="duty-roster"><li class="duty-card[^]*data-id="晚晴"[^]*查看详情<\/button><\/li>/);
  assert.match(readFileSync('css/game.css','utf8'),/\.duty-roster\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  run(`let details;UI.goSheet=(...args)=>{details=args}; UI.openDutyPerson(picked.view)`);
  assert.equal(run('details.join("/")'),'宫人详情/晚晴');
  assert.equal(run("servantJobCount('守门')"),0);
  assert.match(run("UI.sheetStack=['差事安排'];UI.sheetServantDetail('晚晴')"),/返回差事安排/);
  assert.match(run('UI.sheetDutyCouncil()'),/确认领差/);
  run(`UI.chooseDutyPerson(dutyBtn('素心'));`);
  assert.equal(run("servantJobCount('守门')"),0);
  run(`UI.chooseDutyPerson(dutyBtn('素心'));`);
  assert.equal(run("servantHasJob(servantOf('素心'),'守门')"),true);
  assert.equal(run('UI._dutySelection'),null);
  run(`UI.chooseDutyPerson(dutyBtn('素心','守门','卸任'));UI.chooseDutyPerson(dutyBtn('素心','守门','卸任'))`);
  assert.equal(run("servantHasJob(servantOf('素心'),'守门')"),false);
});

test('旬中守门通报只读姓名，点见才进入原铺排且只开一次',()=>{
  const {run,element}=fixture();
  run("Game.servantAssignJob('晚晴','守门',true);Game.maybeIncomingVisit()");
  assert.equal(element('#visitGateBody').textContent,'晚晴来报：周才人来访。');
  assert.equal(run('calls.length'),0);
  run('Game.answerGateVisit(true);Game.answerGateVisit(true)');
  assert.equal(run('calls.length'),1);
  assert.equal(run('calls[0][3].whoHint'),'周才人');
  assert.equal(run("relNumOf('周才人')"),34);
});

test('不见使好感掉一点，不生成剧情、不扣精力，同旬不二次扣；空岗维持旧流程',()=>{
  const {run}=fixture();
  run("Game.servantAssignJob('晚晴','守门',true);Game.maybeIncomingVisit();Game.answerGateVisit(false);Game.answerGateVisit(false);");
  assert.equal(run("relNumOf('周才人')"),33);
  assert.equal(run('state.energy'),70);
  assert.equal(run('calls.length'),0);
  assert.equal(run('Game.maybeIncomingVisit()'),false);
  run("state.turn++;Game.servantAssignJob('晚晴','守门',true);Game.maybeIncomingVisit()");
  assert.equal(run('calls.length'),1);
});

function dawn(run){
  run(`state.npcLife={turn:state.turn};Game._runNpcLife=()=>opened.push('暗账续办');
    schemeTick=()=>[];adjudicatePlots=()=>({stale:[],pendStale:[],schemeFire:[]});openingWooActive=()=>false;
    pickConsortVisitor=()=>({id:'周才人',reason:'来还书'});Game.servantAssignJob('晚晴','守门',true);Game._xunStartPop();`);
}
test('旬首访客也先通报，不见后仍继续旬首其他处理',()=>{
  const {run,element}=fixture();
  dawn(run);
  assert.equal(element('#visitGateModal').classList.contains('on'),true);
  assert.equal(run('calls.length'),0);
  run('Game.answerGateVisit(false)');
  assert.equal(run("relNumOf('周才人')"),33);
  assert.equal(run('calls.length'),0);
  assert.equal(run('opened.at(-1)'),'暗账续办');
});
test('皇帝登门只通报皇上来访，不用求见称谓',()=>{
  const {run,element}=fixture();
  run("Game.servantAssignJob('晚晴','守门',true);Game.offerGateVisit(emperorKey(),yes=>calls.push(yes))");
  assert.equal(element('#visitGateBody').textContent,'晚晴来报：皇上来访。');
  assert.equal(run('calls.length'),0);
  run('Game.answerGateVisit(true)');
  assert.equal(run('calls[0]'),true);
});
test('旬首准见才把来客交给原铺排',()=>{
  const {run}=fixture();
  dawn(run);
  run('Game.answerGateVisit(true)');
  assert.equal(run('calls.length'),1);
  assert.match(run('calls[0][0]'),/周才人主动登门/);
});

test('针线差事减实扣精力，不降投入档、不影响合香，卸任或不擅长无加成',async()=>{
  const {run}=fixture();
  run(`state.inventory=[{name:'素绢',count:3},{name:'檀香末',count:2}];
    state.protagonist.skills={女红:30,香道:30};
    state.energy=7; state.npcs.晚晴.servant.skill='针线';
    const sew={materials:[{name:'素绢',count:1}],energy:10};
    const incense={materials:[{name:'檀香末',count:1}],energy:10};
    craftSel={kind:'绣',mats:{素绢:1},energy:10,inspiration:''};
    let intended;
    callModel=async (text)=>{intended=JSON.parse(text.split('输入：')[1]);return '{"name":"秋色绣帕","category":"绣","quality":"精巧","traits":["素净"]}'};`);
  assert.equal(run('Craft.validate(sew).ok'),false);
  run("Game.servantAssignJob('晚晴','针线',true)");
  assert.equal(run('Craft.validate(sew).data.energyCost'),7);
  assert.equal(run('Craft.validate(sew).ok'),true);
  assert.equal(run('Craft.validate(incense).ok'),false);
  assert.match(run('UI.sheetCraft()'),/<span>开做<\/span><small>精力 −7<\/small>/);
  assert.equal(run('minCraftEnergy()'),7);
  const made=await run('Craft.make(sew)');
  assert.equal(made.energy,7);
  assert.equal(made.needleworkSaved,3);
  assert.equal(run('intended.energy'),10);
  assert.equal(run('state.energy'),0);
  assert.equal(run("craftInventoryCount('素绢')"),2);
  run("state.energy=7;Game.servantAssignJob('晚晴','针线',true);Game.servantAssignJob('素心','针线',true)");
  assert.equal(run('Craft.validate(sew).ok'),false);
  run("state.npcs.素心.servant.skill='针线';state.npcs.素心.servant.role='matron'");
  assert.equal(run('Craft.validate(sew).ok'),false);
});

test('取消独立传话差事，已在途的门路不丢，贴身接手；旧兼职本人和其他岗位不动',()=>{
  const {run}=fixture();
  run(`state.npcs.晚晴.servant.extraJobs=['传话','守门'];state.npcs.晚晴.servant.skill='传话';
    state.npcs.素心.servant.job='传话';
    state=normalizeState(JSON.parse(JSON.stringify(state)));
    setServantAffinity('晚晴',40);state.familyHouse={};`);
  assert.equal(run("Object.hasOwn(SERVANT_JOBS,'传话')"),false);
  assert.equal(run("servantJobLabel(servantOf('晚晴'))"),'贴身、守门');
  assert.equal(run("servantJobLabel(servantOf('素心'))"),'闲差');
  assert.equal(run("servantOf('晚晴').skill"),'');
  assert.equal(run("SERVANT_LIB.some(x=>x.skill==='传话')"),false);
  assert.doesNotMatch(run("UI.sheetServantDetail('晚晴')"),/擅传话|本事[^]*传话/);
  assert.equal(run('familySecretRoute()'),'晚晴');
  run("state.familyHouse.courier='已约定的家人';Game.servantAssignJob('晚晴','贴身',true)");
  assert.equal(run('familySecretRoute()'),'已约定的家人');
  assert.doesNotMatch(run('UI.sheetDutyCouncil()'),/分配传话/);
});
test('差事卡展示无人、有人、有合适人三种状态，不更改差事实际结算',()=>{
  const {run}=fixture();
  assert.match(run('UI.sheetDutyCouncil()'),/针线 · 0\/1[^]*?无人当值/);
  run("Game.servantAssignJob('素心','针线',true);state.npcs.素心.servant.skill='文墨'");
  assert.match(run('UI.sheetDutyCouncil()'),/针线 · 1\/1[^]*?有人当值/);
  run("state.npcs.素心.servant.skill='针线'");
  assert.match(run('UI.sheetDutyCouncil()'),/针线 · 1\/1[^]*?合适的人当值/);
  assert.equal(run("needleworkDutyDiscount('绣')"),3);
});

test('内库随掌事，不再单独派岗；老档只去掉旧岗，不动宫人、库存、银两和兼差',()=>{
  const {run}=fixture();
  run(`state.npcs.晚晴.servant.extraJobs=['内库','守门'];
    state.npcs.素心.servant.job='内库';state.npcs.素心.servant.skill='账目';
    state.protagonist.silver=57;state.inventory=[{name:'素绢',count:4}];
    state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  assert.equal(run("Object.hasOwn(SERVANT_JOBS,'内库')"),false);
  assert.equal(run("servantJobLabel(servantOf('晚晴'))"),'贴身、守门');
  assert.equal(run("servantJobLabel(servantOf('素心'))"),'闲差');
  assert.equal(run("servantOf('素心').skill"),'账目');
  assert.equal(run("craftInventoryCount('素绢')"),4);
  assert.equal(run('state.protagonist.silver'),57);
  assert.doesNotMatch(run('UI.sheetDutyCouncil()'),/分配内库/);
  assert.match(run('UI.sheetDutyCouncil()'),/照看本宫库房/);
});

test('掌事全宫忠诚加 5 或 10 不叠加，不改好感；卸任后立即失效',()=>{
  const {run}=fixture();
  run("setServantAffinity('晚晴',29);setServantAffinity('素心',4);");
  assert.equal(run("stewardLoyaltyBonus()"),0);
  assert.equal(run("servantEffectiveLoyalty('素心')"),4);
  run("Game.servantAssignJob('晚晴','掌事',true)");
  assert.equal(run("stewardLoyaltyBonus()"),5);
  assert.equal(run("servantEffectiveLoyalty('素心')"),9);
  assert.match(run("UI.sheetDutyCouncil()"),/掌事 · 1\/1[^]*?有人当值/);
  run("setServantAffinity('晚晴',90)");
  assert.equal(run("stewardLoyaltyBonus()"),5);
  run("setServantAffinity('晚晴',20);servantOf('晚晴').skill='掌事';");
  assert.equal(run("stewardLoyaltyBonus()"),10);
  assert.equal(run("servantEffectiveLoyalty('晚晴')"),30);
  assert.equal(run("servantEffectiveLoyalty('素心')"),14);
  assert.match(run("UI.sheetServantDetail('素心')"),/实际忠诚 14（\+10）/);
  assert.equal(run("servantAffinity('素心')"),4);
  run("Math.random=()=>.99;servantTick();servantTick();");
  assert.equal(run("servantAffinity('素心')"),4);
  assert.equal(run("servantEffectiveLoyalty('素心')"),14);
  run("Game.servantAssignJob('晚晴','掌事',true)");
  assert.equal(run("servantEffectiveLoyalty('素心')"),4);
});
test('有掌事经历的旧档宫人恢复专长，不把账目或好感当掌事专长',()=>{
  const {run}=fixture();
  run("Object.assign(servantOf('晚晴'),{poolId:'sv-26',skill:'账目'});Object.assign(servantOf('素心'),{poolId:'sv-27',skill:'针线'});state=normalizeState(JSON.parse(JSON.stringify(state)));");
  assert.equal(run("servantOf('晚晴').skill"),'掌事');
  assert.equal(run("servantOf('素心').skill"),'针线');
  assert.equal(run("servantJobFit(servantOf('素心'),'掌事')"),true);
  assert.equal(run("servantJobFit({skill:'账目'},'掌事')"),false);
});
test('守门没有专长档，旧守门本事替换但当差不变',()=>{
  const {run}=fixture();
  run("state.npcs.晚晴.servant.skill='守门';Game.servantAssignJob('晚晴','守门',true);state=normalizeState(JSON.parse(JSON.stringify(state)));");
  assert.equal(run("servantOf('晚晴').skill"),'照应');
  assert.equal(run("servantGateReporter()"),'晚晴');
  const html=run("UI.sheetDutyCouncil()");
  const guard=html.slice(html.indexOf('>守门 ·'),html.indexOf('>针线 ·'));
  assert.match(guard,/有人当值/);
  assert.doesNotMatch(guard,/合适的人当值|擅守门|<small>擅长<\/small>/);
});

test('离场者不占掌事名额，详情改差后返回不沿用上次确认',()=>{
  const {run}=fixture();
  run("state.npcs.素心.dead=true;servantOf('素心').job='掌事';UI._dutySelection={id:'晚晴',job:'掌事'}");
  assert.equal(run("servantJobCount('掌事')"),0);
  run("Game.servantAssignJob('晚晴','掌事')");
  assert.equal(run('UI._dutySelection'),null);
  assert.equal(run('stewardLoyaltyBonus()'),5);
  assert.doesNotMatch(run('UI.sheetDutyCouncil()'),/确认卸任/);
  run("servantOf('晚晴').skill='掌事'");
  assert.match(run('UI.sheetDutyCouncil()'),/本宫忠诚 \+10/);
});
