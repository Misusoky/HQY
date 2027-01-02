import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=f=>readFileSync(f,'utf8');
const scripts=['content','rules','family-origins','outside-palace','social-visits','storage','model','ui','outside-talk','forbidden-romance','romance-risk','romance-model','romance-talk','life-endings','life-ending-ui','game']
  .map(file=>new vm.Script(read('js/'+file+'.js'),{filename:file+'.js'}));
function fixture(){
  const elements=new Map(),saved=new Map();
  function get(id){
    if(!elements.has(id)){
      const classes=new Set();
      elements.set(id,{id:id.slice(1),style:{},value:'',innerHTML:'',textContent:'',dataset:{},disabled:false,
        open:false,reset(){},focus(){},contains(){return false},querySelector:q=>get(id+' '+q),querySelectorAll:()=>[],
        classList:{add:t=>classes.add(t),remove:t=>classes.delete(t),contains:t=>classes.has(t),toggle(){}}});
    }
    return elements.get(id);
  }
  const c=vm.createContext({console,window:{addEventListener(){}},navigator:{},location:{search:''},AbortController,URL,
    crypto:{randomUUID:()=> 'offline-action-'+String(saved.size)},
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[],getElementById:id=>get('#'+id)},
    localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value)},
    queueMicrotask(){},setTimeout(){},clearTimeout(){},fetch(){throw Error('离线测试禁止网络请求')}});
  for(const script of scripts)script.runInContext(c);
  const run=src=>vm.runInContext(src,c);
  const result=src=>JSON.parse(run('JSON.stringify('+src+')'));
  run("$('#screen-court').classList.add('active');crRollAll();cr.name='许静意';Game.readCourt=()=>null;Game.startWorldGen=()=>{}");
  return {run,get,result,saved};
}
function game(){
  const f=fixture();
  f.run(`
    const R=Romance,K=RomanceRisk,M=RomanceModel,T=RomanceTalk;
    {
      const old=structured(DEFAULT_SAVE);
      old.protagonist.age=19;
      state=normalizeState(old);
    }
    phase='FOCUS_SELECT';UI.flashDeltas=()=>{};
    function structured(s){return JSON.parse(JSON.stringify(s))}
    function load(){state=normalizeState(structured(state))}
    function next(){
      SocialVisits.expire(state);state.turn++;state.time=advanceTime(state.time,false);state.energy=100;
      R.tick(state);
    }
    function actor(place){return R.ids.find(id=>R.assignment(state,id,place))}
    function open(place='garden',id=actor(place),visit){
      return R.open(state,id,place,visit);
    }
    function response(c,over={}){
      return {id:c.key,who:c.id,say:'我也愿意。',act:c.face?'他朝你点头。':'',step:'talk',you:'yes',he:'yes',
        basis:c.words,reply:'我也愿意。',visit:'none',gift:'none',mail:'none',reveal:'',witness:'',...over};
    }
    function audit(r,c={words:r.basis}){
      const ref=({give:c.item?.name,return:c.back?.id,accept:c.p?.offered,decline:c.p?.offered,retract:c.p?.offered})[r.gift]||'';
      return {...r,words:c.words,ref,verdict:'confirmed',...(c.itemKey?{selection:c.itemKey}:{})};
    }
    function send(c,over){
      const r=response(c,over);
      return R.commit(c,r,audit(r,c));
    }
    function conversation(session,step,extras={},words='这件事，我是愿意的。',item=null){
      const c=R.context(state,session.id,words,'face',session,item);
      if(!c)throw Error('缺少对话现场');
      return send(c,{step,...extras});
    }
    function meetAgain(id){
      for(let n=0;n<8;n++){
        next();
        const place=['garden','qushui','gate','polo'].find(k=>R.assignment(state,id,k));
        if(place)return open(place,id);
      }
      throw Error('等不到下一班');
    }
    function loop(){return R.directory(state).map(id=>R.person(state,id).name)}
    const courier='春韶';
    function maid(){
      const sv=servantOf(courier,state);
      sv.job='贴身';setServantAffinity(courier,70,state);
    }
    function linked(){
      maid();const session=open();
      if(!conversation(session,'friend',{mail:'open'}))throw Error('未成通信');
      return session.id;
    }
    function privateMail(id,text='信中私事只告诉你'){
      const c=R.context(state,id,text,'letter');
      if(!c||!send(c,{step:'talk',say:'回信只交到你手里。',reply:'回信只交到你手里。'}))throw Error('递信未成');
      return state.familyHouse.mail.at(-1);
    }
    function tender(){
      const who=linked(),session=meetAgain(who);
      if(!conversation(session,'mutual')||!conversation(session,'secret'))throw Error('相恋未成');
      return session;
    }
    function palace(){
      state=normalizeState(buildOpeningWorld({name:'许安',age:19,silver:60,rank:'答应',family:'官员',attributes:{体质:60,忌惮:10}}).state);
      state.energy=100;
      const a=open();conversation(a,'friend');
      const b=meetAgain(a.id);conversation(b,'mutual');conversation(b,'secret');
      const queen=Object.keys(state.npcs).find(w=>rankTitleOf(state.npcs[w]?.rank)==='皇后');
      return {queen,emp:emperorRelKeyIn(state),b,id:a.id,maid:b.near[0]};
    }
    function banquet(id,queen){
      for(let n=0;n<24;n++){
        next();
        if(!festivalOf(state.time))continue;
        state.lastFestSerial=xunSerial(state.time);
        if(actor('feast')===id)return R.open(state,id,'feast',null,[queen]);
      }
      throw Error('未能赴宴');
    }
    function decide(t,action,to='',words='',say='你给我片刻想想。'){
      const c=K.context(state,t,words);
      return K.resolve(c,{receipt:c?.data.receipt,who:t.holder,action,to,say});
    }
    state.energy=100;
  `);
  return f;
}
test('旧档零相识，六人身份独立，名册、头像与未揭设定不会混入六宫',()=>{
  const {run,result}=game();
  const original=result('R.ids.map(id=>R.person(state,id).name)');
  assert.equal(new Set(original).size,6);
  assert.equal(run('R.ids.filter(id=>R.cast[id].role==="prince").length'),4);
  assert.equal(run('R.ids.every(id=>!state.npcs[id]&&!state.relationships[id])'),true);
  assert.equal(run('R.directory(state).length'),0);
  assert.ok(original.every(n=>!run('UI.sheetNpcs()').includes(n)));
  run('load();load()');
  assert.deepEqual(result('R.ids.map(id=>R.person(state,id).name)'),original);
  assert.equal(run('let f=open();R.met(state,f.id)'),true);
  assert.ok(run('UI.sheetNpcs().includes(f.p.name)'));
  assert.equal(run('UI.sheetNpcDetail(f.id).includes(R.cast[f.id].origin)'),false);
  assert.equal(run('f.p.memories.length'),0);
  assert.equal(run('conversation(f,"talk",{reveal:"origin",say:"我是在北地长大的。",reply:"我是在北地长大的。"})'),true);
  assert.ok(run('UI.sheetNpcDetail(f.id).includes("你听他说「我是在北地长大的。」")'));
  assert.equal(run('UI.sheetNpcDetail(f.id).includes(R.cast[f.id].origin)'),false);
  assert.equal(run('UI.sheetNpcDetail(f.id).includes(R.cast[f.id].goal)'),false);
  assert.equal(run('R.directory(state).length'),1);
  assert.equal(run('inviteCandidates().some(c=>R.isId(c.id))'),false);
});

test('成年闸门在入口和结算复验，旧档不改年龄，快进按历法满年',()=>{
  const {run}=game();
  assert.equal(run('Object.hasOwn(cr,"age")'),false);
  run('state.protagonist.age=17;state.turn=0;state.time={era:"元朔",year:1,month:3,xun:"上旬"};Object.assign(state.world,{era:"元朔",year:1});load()');
  assert.equal(run('state.protagonist.age'),17);
  assert.ok(run('R.age(state,{age:"18"})===18&&R.age(state,{age:"18岁"})===0&&R.age(state,{age:"1.8e1"})===0'));
  assert.equal(run('open()'),null);
  assert.equal(run('T.meeting("gate")+T.registry()'),'');
  assert.equal(run('state.turn=24;R.adult(state)'),false);
  assert.equal(run('state.time.year=2;state.time.month=2;R.adult(state)'),false);
  assert.equal(run('state.time.month=3;R.adult(state)'),true);
  assert.equal(run('state.turn=1;R.adult(state)'),false);
  assert.equal(run('state.turn=12;state.paceTrail=[{turn:1,serial:6,step:2}];R.adult(state)'),true);
  assert.equal(run('state.time.era="旧朝";R.adult(state)'),false);
  run('state.turn=0;delete state.paceTrail;state.protagonist.age=19;let se=open(),ctx=R.context(state,se.id,"同意","face",se),r=response(ctx,{step:"friend"});se.p.age=17');
  assert.equal(run('R.commit(ctx,r,audit(r))'),false);
  assert.equal(run('se.p.memories.length'),0);
  run('se.p.age=R.cast[se.id].age;delete state.protagonist.age');
  assert.equal(run('R.commit(ctx,r,audit(r))'),false);
  assert.equal(run('R.adult(state)'),false);
});

test('新档按明确成年标记相识并跨档延续，不向模型编造年龄，旧档年龄优先核验',()=>{
  const {run}=game();
  run(`
    state=normalizeState(buildOpeningWorld({name:'许安',adult:true,silver:60,rank:'答应',family:'官员',attributes:{体质:60,忌惮:10}}).state);
    state.energy=100;
    const se=open(),id=se.id,c=R.context(state,id,'你好。','face',se);
    const player=JSON.parse(M.messages(c).at(-1).content).player;
  `);
  assert.ok(run('R.adult(state)&&player.adult&&!Object.hasOwn(player,"age")'));
  assert.ok(run('send(c,{step:"friend"});load();R.person(state,id).stage==="friend"'));
  run('state.protagonist.age=16;load()');
  assert.equal(run('R.met(state,id)||R.adult(state)'),false);
  run('delete state.protagonist.age;delete state.protagonist.adult;applyPatch({"protagonist.adult":true,protagonist:{adult:true}})');
  assert.equal(run('R.adult(state)'),false);
});

test('值守、奉召、散席与护送分开校验，不许换进寝宫、冒充侍卫或越过宫门',()=>{
  const {run}=game();
  assert.ok(run('R.ids.every(id=>!open("home",id)&&!open("courtyard",id)&&!open("chamber",id)&&!open("feast",id))'));
  assert.equal(run('R.assignment(state,"fr-yun","gate")'),'');
  assert.ok(run('R.assignment(state,actor("polo"),"polo")'));
  assert.notEqual(run('actor("polo")'),run('actor("gate")'));
  assert.equal(run('open("temple","fr-jing")'),null);
  run('state.outsidePalace="paid"');
  assert.ok(run('!open("gate")&&!open("garden")&&!open("eastMarket")&&!open("westMarket")'));
  assert.ok(run('open("teahouse")'));
  run('state.outsidePalace="pass";state.inventory=state.inventory.filter(it=>it.name!=="出宫腰牌")');
  assert.ok(run('!open("eastMarket")&&!open("westMarket")'));
  run('state.inventory.push({name:"出宫腰牌",src:"御赐",count:1})');
  assert.ok(run('open("eastMarket")||open("westMarket")'));
  run('delete state.outsidePalace;next();state.time={year:5,month:1,xun:"上旬"};state.lastFestSerial=xunSerial(state.time)');
  assert.ok(run('festivalOf(state.time)&&open("feast")'));
  run('next();state.npcLife??={};state.npcLife.downfall={cold:true}');
  assert.equal(run('open("gate")'),null);
});

test('模型不能以共同经历充当初见、越级互许，通常对话只听当事人',()=>{
  const {run,result}=game();
  run('const se=open(),c=R.context(state,se.id,"若有人说愿意，我可没答应。","face",se)');
  const prompt=result('JSON.parse(M.messages(c)[1].content)');
  assert.deepEqual(prompt.past,[]);
  assert.equal(prompt.profile.name,run('se.p.name'));
  assert.equal(prompt.first.place,'garden');
  assert.doesNotMatch(JSON.stringify(prompt),/familyBackstory|npcLife|relationships|hidden|protagonist|emperor/);
  assert.equal(run('send(c,{step:"secret"})'),false);
  assert.equal(run('send(c,{step:"touch"})'),false);
  assert.equal(run('send(c,{step:"mutual"})'),false);
  assert.equal(run('send(c,{step:"friend",you:"unclear"})'),false);
  assert.equal(run('send(c,{step:"friend",basis:"捏造的引文"})'),false);
  assert.equal(run('send(c,{step:"friend",reply:"一句他没说过的话"})'),false);
  assert.equal(run('send(c,{step:"friend",who:"fr-luo"})'),false);
  assert.equal(run('send(c,{step:"friend",statePatch:{}})'),false);
  assert.equal(run('send(c,{step:"talk",you:"no",he:"unclear"})'),true);
  assert.equal(run('se.p.stage'),'known');
  assert.equal(run('conversation(se,"friend")'),true);
  assert.equal(run('conversation(se,"mutual")'),false);
  assert.equal(run('conversation(se,"him",{you:"unclear"})'),false);
  assert.equal(run('conversation(se,"you",{he:"unclear"})'),true);
  assert.equal(run('se.p.stage'),'you');
});

test('独立核收不一致、缺核收、过期或同轮重发都不写档',()=>{
  const {run}=game();
  run('let f=open(),a=R.context(state,f.id,"请慢慢讲。","face",f),r=response(a,{step:"friend"})');
  assert.equal(run('R.commit(a,r)'),false);
  assert.equal(run('R.commit(a,r,{...audit(r),you:"no"})'),false);
  assert.equal(run('R.commit(a,r,{...audit(r),verdict:"rejected"})'),false);
  assert.equal(run('R.commit(a,r,audit(r))'),true);
  assert.equal(run('R.commit(a,r,audit(r))'),false);
  assert.equal(run('f.p.memories.length'),1);
  run('a=R.context(state,f.id,"你意下如何？","face",f);r=response(a);load()');
  assert.equal(run('R.commit(a,r,audit(r))'),false);
  run('f=meetAgain(f.id);a=R.context(state,f.id,"叙话","face",f);r=response(a);next()');
  assert.equal(run('R.commit(a,r,audit(r))'),false);
});

test('对方有意、婉拒、反悔、缓和、相恋、亲近、暂别与告别独立保存',()=>{
  const {run}=game();
  run('const id=linked();let se=meetAgain(id)');
  assert.ok(run('conversation(se,"him",{you:"unclear"})'));
  assert.equal(run('se.p.stage'),'him');
  assert.ok(run('conversation(se,"refuse",{you:"no"})'));
  assert.ok(!run('conversation(se,"mutual")'));
  assert.ok(!run('conversation(se,"ease")'));
  run('load();se=meetAgain(id)');
  assert.ok(run('conversation(se,"ease")'));
  assert.ok(run('conversation(se,"mutual")'));
  assert.ok(!run('conversation(se,"touch")'));
  assert.ok(run('conversation(se,"secret")'));
  assert.ok(!run('conversation(se,"touch",{you:"no"})'));
  assert.ok(!run('conversation(se,"touch",{he:"unclear"})'));
  assert.ok(run('conversation(se,"touch")'));
  assert.ok(run('conversation(se,"withdraw",{he:"no"})'));
  assert.ok(!run('conversation(se,"touch")'));
  run('load();se=meetAgain(id)');
  assert.equal(run('se.p.stage'),'friend');
  assert.ok(run('conversation(se,"ease")&&conversation(se,"mutual")&&conversation(se,"secret")'));
  run('se=meetAgain(id)');
  assert.ok(run('conversation(se,"part",{he:"no"})'));
  assert.equal(run('se.p.stage'),'apart');
  assert.ok(run('conversation(se,"end",{you:"no"})'));
  run('load();load()');
  assert.equal(run('R.person(state,id).stage'),'ended');
  assert.equal(run('R.person(state,id).mailAllowed'),false);
  assert.equal(run('R.endings(state).farewell'),run('id'));
});

test('降职、迁居、离宫、死亡和主角变故发生于回包前，拒绝已过时的结算',()=>{
  for(const change of ['p.age=1','p.role="maid"','p.rank="庶人"','p.status="离宫"','p.residence="他城"',
    'p.dead=true','p.alive=false','p.lifeArc={dead:true}','p.status="已故"','state.protagonist.dead=true',
    'state.world.residence="新居"','state.protagonist.rank="已废"']){
    const {run}=game();
    run('const f=open(),p=f.p,c=R.context(state,p.id,"你说得有道理。","face",f);'+change);
    assert.equal(run('send(c,{step:"friend"})'),false,change);
    assert.equal(run('p.memories.length'),0,change);
  }
});

test('通用补丁、他人来访和后宫入场不会建立私情或改写年龄',()=>{
  const {run}=game();
  run('const id=linked(),age=state.protagonist.age;applyPatch({"romance.seq":888,romance:{},protagonist:{age:90},"protagonist.age":100})');
  assert.equal(run('age===state.protagonist.age'),true);
  assert.equal(run('state.romance.seq'),1);
  assert.equal(run('guardExitedStory({scene:{who:R.person(state,id).name,where:"寝宫"}},state)._exitBlocked'),true);
  assert.equal(run('guardExitedStory({scene:{who:"皇帝",parts:[{who:id,text:"闯入"}]}},state)._exitBlocked'),true);
  assert.equal(run('guardExitedStory({scene:{who:"皇帝",parts:[{who:"皇帝",text:R.person(state,id).name}]}},state)._exitBlocked'),undefined);
  run('const fake=guardExitedStory({scene:{who:"皇帝",parts:JSON.stringify([{who:id}])},narrative:"虚构来访",npcLife:[id],haremNews:[id],pendingOutcome:{},itemTransfers:[id]},state)');
  assert.ok(run('fake._exitBlocked&&!fake.narrative.includes("虚构来访")'));
  assert.equal(run('fake.haremNews||fake.pendingOutcome||fake.itemTransfers||fake.npcLife'),undefined);
});

test('私信复用宫外信路、信额和行事，未到封口，重读不多一封',()=>{
  const {run,result}=game();
  run('const id=linked(),p=R.person(state,id),m=privateMail(id)');
  assert.equal(run('m.route.maid'),run('courier'));
  assert.equal(run('m.arrived||m.reply'),undefined);
  assert.equal(run('p.memories.length'),1);
  assert.ok(run('R.mailReason(state,id)'));
  assert.equal(run('state.romance.traces.length'),1);
  const facts=result('K.knowledge(state,courier)');
  assert.match(facts.facts[0].fact,/封皮/);
  assert.doesNotMatch(JSON.stringify(facts),/信中私事|回信只交|相恋/);
  assert.equal(run('K.knowledge(state,"皇帝")'),undefined);
  assert.doesNotMatch(run('UI.questLedgerHtml()+OutsideTalk.archive(id)'),/回信只交/);
  assert.doesNotMatch(run('UI.questLedgerHtml()'),/致/);
  run('state.familyHouse.mail.push(structured(m));load();next();tickFamilyHouse();R.tick(state);load()');
  assert.equal(run('state.familyHouse.mail.filter(x=>x.romance).length'),1);
  assert.equal(run('R.person(state,id).memories.length'),2);
  assert.equal(run('state.familyHouse.mail.find(x=>x.romance).reply'),'回信只交到你手里。');
  assert.equal(run('state.familyHouse.mail.find(x=>x.romance).plan'),undefined);
  assert.match(run('UI.questLedgerHtml()'),/待拆阅/);
  assert.match(run('OutsideTalk.incoming(state.familyHouse.mail.findIndex(x=>x.romance))'),/回信只交/);
  assert.ok(run('state.familyHouse.mail.find(x=>x.romance).read=true;OutsideTalk.archive(id).includes("回信只交")'));
  assert.equal(run('JSON.stringify(compactState(state,"")).includes("回信只交")'),false);
});

test('递信人调差或离心、对方亡故、迁居或当面反悔，信中决定均不提前或重复生效',()=>{
  for(const change of ['servantOf(courier).job="膳食"','setServantAffinity(courier,0)','p.dead=true',
    'p.status="离宫"','p.residence="北地"','state.world.residence="新宫"','p.rev++','m.plan.r.who="未知"','m.route.maid="他人"','state.npcs[courier].realName="调来的人"']){
    const {run}=game();
    run('const id=linked(),p=R.person(state,id),m=privateMail(id);'+change+';next();next()');
    assert.equal(run('m.stage'),'undelivered',change);
    assert.equal(run('m.plan'),undefined);
    assert.equal(run('p.memories.length'),1);
    assert.doesNotMatch(run('m.reply'),/回信只交/);
  }
});

test('帖子实际应允才入行事，同一人同一旬只记一次，赴约与来访绝不串用',()=>{
  const {run}=game();
  run('const id=linked();while(!R.venue(state,id))next();const initial=state.energy;const c=R.context(state,id,"可愿见一面？","invite")');
  assert.ok(run('send(c,{visit:"agree",act:""})'));
  assert.equal(run('state.energy'),run('initial-INVITE_ENERGY'));
  assert.equal(run('state.inviteTurn'),run('state.turn'));
  assert.equal(run('R.context(state,id,"再约？","invite")'),undefined);
  assert.equal(run('SocialVisits.offer({id,kind:"consort",reasonKind:"friend"})'),false);
  assert.equal(run('send(c,{visit:"agree",act:""})'),false);
  run('load();const v=SocialVisits.pending(state)[0]');
  assert.ok(run('v.private&&v.status==="booked"'));
  assert.match(run('UI.questLedgerHtml()'),/本旬赴约/);
  assert.equal(run('SocialVisits.canCommit({id:v.id,food:[]})'),false);
  assert.equal(run('open("home",id,v)'),null);
  assert.ok(run('let se=open(R.placeOf(v.kind),id,v);se&&se.near.length===0'));
  assert.equal(run('v.status'),'attended');
  assert.equal(run('open(R.placeOf(v.kind),id,v)'),null);
  assert.equal(run('SocialVisits.pending(state).length'),0);
  assert.equal(run('conversation(se,"talk")'),true);
  assert.equal(run('se.p.memories.at(-1).appointment'),run('v.id'));
  assert.equal(run('state.chronicle?.some(x=>JSON.stringify(x).includes(id))||false'),false);
});

test('递帖拒绝照扣一次；收到邀约须本人答复，错过不自动扣好感或召入寝殿',()=>{
  const {run}=game();
  run('const id=linked();while(!R.venue(state,id))next();const c=R.context(state,id,"可愿来？","invite")');
  assert.equal(run('send(c,{visit:"decline",act:"",he:"no"})'),true);
  assert.equal(run('SocialVisits.pending(state).length'),0);
  assert.ok(run('state.inviteTurn===state.turn'));
  run('let se=meetAgain(id);while(!R.venue(state,id))se=meetAgain(id)');
  assert.ok(run('conversation(se,"talk",{visit:"offer",you:"unclear"})'));
  assert.equal(run('const v=SocialVisits.pending(state)[0];v.status'),'offered');
  assert.equal(run('open(R.placeOf(v.kind),id,v)'),null);
  run('UI.renderSheet=()=>{};syncActionState=()=>{}');
  assert.ok(run('SocialVisits.answer(v.id,true)'));
  assert.equal(run('SocialVisits.answer(v.id,true)'),false);
  assert.equal(run('SocialVisits.expire(state).length'),1);
  assert.equal(run('SocialVisits.expire(state).length'),0);
  assert.equal(run('state.relationships[id]'),undefined);
  assert.equal(run('SocialVisits.rebuke(state)?.id'),undefined);
});

test('拿出、拒收、赠送和归还按选中的原件核销，改数和重放无效',()=>{
  const {run}=game();
  run('let se=open(),id=se.id;const item={name:"绣梅荷包",count:2,crafted:true,usable:false};state.inventory.push(item)');
  assert.ok(run('conversation(se,"talk",{gift:"show"},"只给你看看。",item)'));
  assert.ok(run('conversation(se,"talk",{gift:"refuse",he:"no"},"想送给你。",item)'));
  assert.equal(run('item.count'),2);
  run('const old=R.context(state,id,"请收下","face",se,item);item.count=1');
  assert.equal(run('send(old,{gift:"give"})'),false);
  assert.equal(run('item.count'),1);
  run('item.count=2;const c=R.context(state,id,"请收下","face",se,item)');
  assert.ok(run('send(c,{gift:"give"})'));
  assert.equal(run('send(c,{gift:"give"})'),false);
  assert.equal(run('item.count'),1);
  assert.equal(run('item.pieceId'),undefined);
  assert.equal(run('const piece=se.p.memories.at(-1).piece;state.keepsakeBook.records.find(r=>r.id===piece).owner'),run('id'));
  assert.ok(run('conversation(se,"talk",{gift:"return"})'));
  assert.equal(run('conversation(se,"talk",{gift:"return"})'),false);
  run('load();load()');
  assert.equal(run('state.inventory.filter(i=>i.pieceId===piece).length'),1);
  assert.equal(run('state.keepsakeBook.records.find(r=>r.id===piece).events.length'),2);
});

test('他先提出，玩家后收下，跨档不克隆私赠信物，来源只给实际听者',()=>{
  const {run}=game();
  run('let se=tender(),id=se.id');
  assert.equal(run('conversation(se,"talk",{gift:"accept"})'),false);
  assert.ok(run('conversation(se,"talk",{gift:"offer",you:"unclear"})'));
  assert.equal(run('se.p.token'),undefined);
  run('load();se=meetAgain(id)');
  assert.ok(run('conversation(se,"talk",{gift:"accept"})'));
  assert.equal(run('conversation(se,"talk",{gift:"offer"})'),false);
  run('load();const token=R.person(state,id).token,it=state.inventory.find(x=>x.pieceId===token),rec=Keepsakes.lookup(state,it)');
  assert.ok(run('token&&it&&rec.origin.npc===id'));
  assert.equal(run('rec.known.length'),1);
  assert.equal(run('JSON.stringify(compactState(state,"")).includes(it.name)'),false);
  assert.equal(run('Keepsakes.learn(state,it,courier,{giver:"陌生人"})'),false);
  assert.equal(run('state.romance.traces.length'),0);
  assert.ok(run('Keepsakes.learn(state,it,courier,{giver:id,said:"是他送的。",reply:"我知道了。"})'));
  assert.equal(run('Keepsakes.learn(state,it,courier,{giver:id})'),false);
  assert.equal(run('state.romance.traces.length'),1);
  assert.match(run('JSON.stringify(K.knowledge(state,courier))'),/亲口说明/);
  assert.equal(run('K.knowledge(state,"皇帝")'),undefined);
  assert.equal(run('Keepsakes.move(state,it,"晚晴","交付",{line:2})'),true);
  assert.equal(run('state.romance.traces.length'),2);
  assert.doesNotMatch(run('JSON.stringify(K.knowledge(state,"晚晴"))'),new RegExp(run('R.label(state,id)')));
});

test('对话人只取本人确知的事，旁人靠近、普通叙话与私约都不会自行生出目击',()=>{
  const {run,result}=game();
  run('const {queen,emp,b,id,maid:w}=palace()');
  assert.equal(run('K.next(state)'),undefined);
  assert.equal(run('conversation(b,"talk",{witness:w})'),false);
  assert.equal(run('conversation(b,"touch",{witness:emp})'),false);
  assert.equal(run('conversation(b,"touch",{witness:w,act:""})'),false);
  assert.ok(run('conversation(b,"touch")'));
  assert.equal(run('K.next(state)'),undefined);
  run('let c=R.context(state,id,"可以牵手。","face",b);servantOf(w).job="膳食"');
  assert.equal(run('send(c,{step:"touch",witness:w})'),false);
  run('servantOf(w).job="贴身"');
  assert.ok(run('conversation(b,"touch",{witness:w})'));
  assert.equal(run('K.knowledge(state,emp)||K.knowledge(state,queen)'),undefined);
  assert.equal(result('K.knowledge(state,w)').facts.length,1);
  assert.doesNotMatch(run('JSON.stringify(K.knowledge(state,w))'),/恋人|相恋|秘密|相许|我也愿意/);
  assert.ok(run('T.ledger().includes("先找")'));
  assert.deepEqual(result('K.context(state,K.next(state)).data.choices').includes('report'),false);
  assert.equal(run('const t=K.next(state);decide(t,"report",emp)'),false);
  assert.equal(run('decide(t,"sanction")'),false);
  assert.equal(run('decide(t,"tell","不在场的宫人")'),false);
  assert.ok(run('decide(t,"protect","","你愿意为我保密吗？","这件事，我不再说了。")'));
  assert.equal(run('decide(t,"tell",queen)'),false);
  run('load();next();load()');
  assert.equal(run('K.next(state)'),undefined);
  assert.equal(run('state.romance.traces.length'),1);
  assert.match(run('T.ledger()'),/这件事，我不再说了/);
});

test('侍女、皇后、皇帝逐人转述，未听者和玩家不会先知道，间接传闻不能坐实',()=>{
  const {run,result}=game();
  run('const {queen,emp,b,id,maid:w}=palace();conversation(b,"touch",{witness:w});let t=K.next(state)');
  assert.equal(run('t.holder'),run('w'));
  assert.ok(run('decide(t,"tell",queen)'));
  assert.equal(run('K.forRest(state)'),undefined);
  run('load()');
  assert.equal(run('K.forRest(state)'),undefined);
  assert.equal(run('K.knowledge(state,emp)'),undefined);
  assert.equal(run('T.ledger().includes(queen)'),false);
  run('load();next();t=K.next(state)');
  assert.equal(run('t.holder'),run('queen'));
  assert.ok(run('K.forRest(state)===t'));
  assert.ok(run('K.context(state,t).data.goal'));
  assert.ok(run('K.context(state,t).choices.includes("report")'));
  assert.equal(run('decide(t,"tell",emp)'),false);
  assert.ok(run('decide(t,"report",emp)'));
  assert.equal(run('T.ledger().includes("皇帝")'),false);
  run('load();next();t=K.next(state)');
  assert.equal(run('t.holder'),run('emp'));
  const facts=result('K.knowledge(state,emp)').facts;
  assert.match(facts[0].source,/转述/);
  assert.doesNotMatch(JSON.stringify(facts),/秘密恋人|我也愿意|立场|亲历/);
  assert.ok(run('decide(t,"question","","","你愿不愿意细说？")'));
  assert.match(run('T.ledger(true)'),/去办/);
  assert.equal(run('K.context(state,t,"我可以解释。").choices.includes("sanction")'),false);
  assert.equal(run('decide(t,"sanction","","我可以解释。")'),false);
  assert.ok(run('decide(t,"doubt","","我可以解释。")'));
  run('state.romance.traces.push(...structured(state.romance.traces));load()');
  assert.equal(run('state.romance.traces.length'),3);
  assert.equal(run('K.knowledge(state,emp).facts[0].explanation.asked'),'你愿不愿意细说？');
  assert.equal(run('K.knowledge(state,emp).facts[0].explanation.player'),'我可以解释。');
  assert.doesNotMatch(run('JSON.stringify(K.knowledge(state,queen))'),/我可以解释/);
  assert.match(run('T.ledger()'),/你愿不愿意细说/);
  run('state.romance.traces.shift();load()');
  assert.equal(run('state.romance.traces.length'),0);
  assert.equal(run('K.knowledge(state,emp)'),undefined);
});

test('中宫亲见且面呈才给御前说明机会，说明后一次问责，停差时约见与递信都受限',()=>{
  const {run}=game();
  run('const {queen,emp,id}=palace(),se=banquet(id,queen);conversation(se,"touch",{witness:queen});let t=K.next(state)');
  assert.equal(run('se.near[0]'),run('queen'));
  assert.equal(run('t.holder'),run('queen'));
  assert.equal(run('K.knowledge(state,emp)'),undefined);
  assert.ok(run('decide(t,"report",emp)'));
  run('load();t=K.next(state)');
  assert.equal(run('decide(t,"sanction")'),false);
  assert.ok(run('decide(t,"question")'));
  assert.equal(run('decide(t,"sanction")'),false);
  run('const c=K.context(state,t,"此事因我而起。"),r={receipt:c.data.receipt,who:emp,say:"你且回去想想。",action:"sanction",to:""},favor=mlFavor(state)');
  assert.equal(run('K.resolve(c,{...r,receipt:"过期"})'),false);
  assert.equal(run('K.resolve(c,{...r,to:queen})'),false);
  assert.ok(run('K.resolve(c,r)'));
  assert.equal(run('K.resolve(c,r)'),false);
  assert.equal(run('favor-mlFavor(state)'),3);
  run('load();next();load()');
  assert.equal(run('favor-mlFavor(state)'),3);
  assert.ok(run('R.contactReason(state,id)&&R.mailReason(state,id)&&R.visitReason(state,id)'));
  assert.match(run('T.ledger()'),/受责/);
  run('next();next()');
  assert.equal(run('R.contactReason(state,id)'),'');
});

test('知情人调离、身份替换或利益改变后，旧回包不能替她发言',()=>{
  for(const change of ['state.npcs[w].dead=true','state.npcs[w].realName="另一个人"',
    'state.npcs[w].status="离宫"','servantOf(w).job="膳食"','setServantAffinity(w,0)','state.npcs[queen].dead=true','state.npcs[queen].realName="新客"']){
    const {run}=game();
    run('const {queen,emp,b,maid:w}=palace();conversation(b,"touch",{witness:w});const t=K.next(state),c=K.context(state,t);'+change);
    assert.equal(run('K.resolve(c,{receipt:c.data.receipt,who:w,action:"tell",to:queen,say:"你先听我说。"})'),false,change);
    assert.equal(run('K.knowledge(state,queen)||K.knowledge(state,emp)'),undefined);
  }
});

test('回信可以附邀帖，跨旬实际收到、玩家应允之后才能赴约；回信原话不提前出现在近来',()=>{
  const {run}=game();
  run('const id=linked();while(!R.context(state,id,"给你","letter").visits.includes("offer"))next();const c=R.context(state,id,"明日可有空？","letter")');
  assert.ok(run('send(c,{visit:"offer",you:"unclear",say:"候你于亭下。",reply:"候你于亭下。"})'));
  assert.equal(run('SocialVisits.pending(state).length'),0);
  run('load();next();R.tick(state);state.familyHouse.mail.find(m=>m.id===c.key).read="false";load();const v=SocialVisits.pending(state)[0]');
  assert.ok(run('v.status==="offered"&&v.source===c.key'));
  assert.doesNotMatch(run('T.detail(id)+UI.questLedgerHtml()'),/候你于亭下|查看约帖|与.+之约/);
  assert.equal(run('open(R.placeOf(v.kind),id,v)'),null);
  assert.equal(run('open(R.placeOf(v.kind),id)'),null);
  run('UI.renderSheet=UI.openSheet=()=>{};syncActionState=()=>{}');
  assert.equal(run('SocialVisits.answer(v.id,true)'),false);
  assert.equal(run('R.context(state,id,"再写一封","letter")'),undefined);
  run('Game.readFamilyMail(state.familyHouse.mail.findIndex(m=>m.id===v.source))');
  assert.match(run('T.detail(id)'),/查看约帖/);
  assert.ok(run('SocialVisits.answer(v.id,true)'));
  run('load();const a=SocialVisits.pending(state)[0]');
  assert.ok(run('open(R.placeOf(a.kind),id,a)'));
  assert.equal(run('open(R.placeOf(a.kind),id,a)'),null);
});

test('旬报拆信转到同一封信的约帖，一封不能代开另一封，也不能读档再应约',()=>{
  const {run,get}=game();
  run(`
    const id=linked();
    while(!R.context(state,id,"给你","letter").visits.includes("offer"))next();
    const c=R.context(state,id,"明日可有空？","letter");
    send(c,{visit:"offer",you:"unclear",say:"候你于亭下。",reply:"候你于亭下。"});
    next();load();
    const v=SocialVisits.pending(state)[0],m=state.familyHouse.mail.find(a=>a.id===v.source);
    palaceNoticesActive=()=>true;
    Game._shownPalaceNews={owner:state,turn:state.turn,rows:[],letters:[{index:state.familyHouse.mail.indexOf(m),record:m}]};
    $("#palaceNewsModal").classList.add("on");
    UI.markHtml=s=>s;syncActionState=UI.updateStatusbar=UI.renderSheet=()=>{};
    const pages=[];UI.openSheet=(title,_,key)=>pages.push([title,key]);
    T.openPost(v.id);
  `);
  assert.doesNotMatch(run('T.mailReply({...m,id:"fr-999"})'),/查看约帖/);
  assert.equal(run('pages.length'),0);
  run('Game.openPalaceNewsLetter(0)');
  assert.match(get('#palaceNewsBody').innerHTML,/查看约帖/);
  assert.ok(run('m.read&&SocialVisits.ready(state,v)'));
  run('T.openPost(v.id)');
  assert.ok(run('pages.length===1&&pages[0][0]==="待办详情"&&pages[0][1]===v.id'));
  assert.equal(get('#palaceNewsModal').classList.contains('on'),false);
  assert.ok(run('SocialVisits.answer(v.id,true)'));
  assert.equal(run('load();SocialVisits.answer(v.id,true)'),false);
  assert.equal(run('SocialVisits.get(state,v.id).status'),'booked');
});

test('伪造同意、无现场、越权约帖、无源目击与重复信物均不能通过重读校验',()=>{
  for(const change of ['p.memories[2].you="unclear"','p.memories[2].review.he="no"','p.memories[2].basis="无此原话"',
    'p.memories[2].meeting=999','p.memories[2].place="home"','p.memories[2].appointment="假帖子"','p.meetings.pop()']){
    const {run}=game();
    run('const se=tender(),id=se.id,p=se.p;conversation(se,"touch",{witness:courier});'+change+';load();load()');
    assert.notEqual(run('R.person(state,id).stage'),'secret',change);
    assert.equal(run('state.romance.traces.length'),0,change);
  }
  const {run}=game();
  run('const se=tender(),id=se.id;conversation(se,"talk",{gift:"offer",you:"unclear"});conversation(se,"talk",{gift:"accept"});const it=state.inventory.at(-1);state.inventory.push({...it});it.count=20;state.keepsakeBook.records.push(structured(state.keepsakeBook.records.at(-1)));load();load()');
  assert.equal(run('state.inventory.filter(i=>i.pieceId===it.pieceId).length'),1);
  assert.equal(run('state.inventory.find(i=>i.pieceId===it.pieceId).count'),1);
  assert.equal(run('state.keepsakeBook.records.filter(r=>r.id===it.pieceId).length'),1);
  assert.equal(run('R.person(state,id).token'),run('it.pieceId'));
  run('while(!R.venue(state,id))next();const c=R.context(state,id,"可好？","invite");send(c,{visit:"agree"});state.socialVisits.at(-1).source="fr-998";load()');
  assert.equal(run('SocialVisits.pending(state).length'),0);
});

test('未达成的结局只列条件不算达成，知己、相守、别离均须亲历，结局卡记录本人和初见地点',()=>{
  for(const ending of ['kindred','vow','farewell']){
    const {run}=game();
    assert.match(run('LifeEndingUI.directory()'),/山水知音<\/strong><span>未达成/);
    assert.doesNotMatch(run('LifeEndingUI.directory()'),/山水知音<\/strong><span>已达成|灯下有约<\/strong><span>已达成|各自珍重<\/strong><span>已达成/);
    if(ending==='kindred'){
      run('const id=linked();let se=meetAgain(id);conversation(se,"confidant")');
      assert.deepEqual(run('Object.keys(R.endings(state)).length'),0);
      run('se=meetAgain(id);conversation(se,"talk")');
    }else{
      run('let se=tender();const id=se.id;se=meetAgain(id);conversation(se,"talk")');
      assert.equal(run('Object.keys(R.endings(state)).length'),0);
      if(ending==='farewell')run('conversation(se,"end",{he:"no"})');
      else run('while(!R.venue(state,id))next();const c=R.context(state,id,"见一面可好？","invite");send(c,{visit:"agree"});const v=SocialVisits.pending(state)[0];se=open(R.placeOf(v.kind),id,v);conversation(se,"talk")');
    }
    run('load();load()');
    assert.equal(run('R.endings(state).'+ending),run('id'));
    assert.ok(run('LifeEndings.eligible(state,"'+ending+'")'));
    const label=run('LifeEndings.routes.'+ending+'.label');
    assert.ok(run('LifeEndingUI.directory()').includes(label));
    run('state.butterflyEnd={id:"'+ending+'",turn:state.turn};LifeEndings.sealCard(state)');
    assert.ok(run('state.butterflyEnd.card.biography.includes(R.label(state,id))'));
    assert.ok(run('state.butterflyEnd.card.biography.includes("御花园")'));
  }
});

test('私账、封信、转述、私赠人都不向无关的宫人、帝王或宫宴泄露',()=>{
  const {run}=game();
  run('const {queen,emp,b,id,maid:w}=palace();conversation(b,"touch",{witness:w});const hint="有过一次亲近的举动";sceneCtx={who:w,cast:[w],lines:[]}');
  assert.ok(run('buildSceneSystem(w).includes(hint)'));
  assert.equal(run('buildSceneSystem(emp).includes(hint)||buildSceneSystem(queen).includes(hint)'),false);
  run('sceneCtx.cast.push(queen)');
  assert.equal(run('buildSceneSystem(w).includes(hint)'),false);
  run('sceneCtx.cast=[w];sceneCtx.banquet=true');
  assert.equal(run('buildSceneSystem(w).includes(hint)'),false);
  run('sceneCtx=null;const log="这条私话只交给她";state.lastNode=log;history=[{log,narrative:log,knownTo:[w]}]');
  assert.ok(run('compactState(state,"",null,w).lastNode===log'));
  assert.equal(run('compactState(state,"",null,emp).lastNode'),undefined);
  assert.equal(run('JSON.stringify(buildMessages("闲话",{openingWho:emp})).includes(log)'),false);
  run('const who=R.label(state,id);applyPatch({relationships:{[id]:{value:-9},[who]:{value:-90}},["relationships."+id+".note"]:"已故"});applyDossier([{npc:id},{npc:who},{npc:"别称",realName:who}])');
  assert.equal(run('!!(state.npcs[id]||state.npcs[who]||state.npcs["别称"]||state.relationships[id]||state.relationships[who])'),false);
  assert.equal(run('R.contactReason(state,id)'),'');
});

test('信物核收只认真实赠主及亲自应答的听者，原件交到别人手中不证明来源',()=>{
  const {run}=game();
  run('const se=tender(),id=se.id;conversation(se,"talk",{gift:"offer",you:"unclear"});conversation(se,"talk",{gift:"accept"});const it=state.inventory.at(-1),who=courier,items=[{id:"i1",pieceId:it.pieceId,giverKey:id,known:[id]}],log=[{type:"player",listener:who,text:"他送的。"}, {type:"say",who,text:"我知道了。"}],v={pieceId:it.pieceId,giver:id,listener:who,basis:"L1",line:"L2"}');
  assert.equal(run('canonicalSceneWho(id)'),"");
  assert.equal(run('reviewedKeepsakeKnowledge([v],{items},log).length'),1);
  assert.equal(run('reviewedKeepsakeKnowledge([{...v,listener:"皇帝"}],{items},log).length'),0);
  assert.equal(run('reviewedKeepsakeKnowledge([{...v,giver:"fr-shen"}],{items},log).length'),0);
  assert.equal(run('reviewedKeepsakeKnowledge([{...v,basis:"L2"}],{items},log).length'),0);
});

test('当前档写入失败回滚原件、记忆和目击，重试一次；仅自动档副本失败不重复扣物',()=>{
  const {run}=game();
  run('maid();const se=open(),id=se.id,item={name:"花笺",count:2,crafted:true,usable:false};state.inventory.push(item);const x={owner:state,turn:state.turn,epoch:runEpoch,session:se,item};sceneCtx={romance:x};phase="RESOLVING";const write=localStorage.setItem;const give=()=>T.persist(()=>send(R.context(state,id,"我把花笺送你。","face",se,x.item),{gift:"give",witness:x.session.near[0]||""}));localStorage.setItem=()=>{throw Error("无空间")}');
  assert.equal(run('give()'),false);
  assert.equal(run('x.item.count'),2);
  assert.equal(run('state.inventory.includes(x.item)'),true);
  assert.equal(run('se.p.memories.length||state.romance.seq||state.romance.traces.length||state.keepsakeBook?.records.length||0'),0);
  assert.ok(run('R.ongoing(state,se)'));
  run('localStorage.setItem=(key,val)=>{if(key===SV.auto)throw Error("副本写满");write(key,val)}');
  assert.equal(run('give()'),true);
  assert.equal(run('x.item.count'),1);
  assert.equal(run('se.p.memories.length'),1);
  assert.equal(run('JSON.parse(localStorage.getItem(SV.cur)).state.romance.seq'),1);
  run('localStorage.setItem=write;restoreSave(loadCurrent())');
  assert.equal(run('state.inventory.find(i=>i.name==="花笺").count'),1);
  assert.equal(run('state.keepsakeBook.records.length'),1);
  assert.equal(run('R.person(state,id).memories.length'),1);
  assert.equal(run('state.romance.traces.length'),1);
  assert.equal(run('K.next(state).holder'),run('courier'));
});

test('一次草稿的并发发送只请求一次；独立复核未通过不推进且不结算笔墨',async()=>{
  const {run}=game();
  run('const se=open(),id=se.id,x={owner:state,turn:state.turn,epoch:runEpoch,session:se};sceneCtx={romance:x,who:id,lines:[]};phase="EVENT_CHOICE";Game.chatBusy=()=>{};Game.scrollChatEnd=()=>{};Game.renderSceneOpts=()=>{phase="EVENT_CHOICE"};const visible=[];document.createElement=()=>({textContent:"",setAttribute(){},remove(){this.removed=true}});Game.bubble=(who,name,text)=>{const row={who,text,querySelector(){return {appendChild(v){row.status=v}}},remove(){row.removed=true}};visible.push(row);return row};UI.updateStatusbar=()=>{};let calls=0,settled=0,accept=false,release;storyInk=()=>({});settleTrialInk=()=>{settled++};callModel=async(_,opts)=>{calls++;const msg=JSON.parse(opts.messages.at(-1).content);if(!opts.privateLife||!opts.noRetry)throw Error("渠道错误");if(msg.proposal)return JSON.stringify(accept?{...msg.format,verdict:"confirmed"}:{verdict:"rejected"});await new Promise(r=>release=r);return JSON.stringify({...msg.format,say:"我愿意与你往来。",step:"friend",you:"yes",he:"yes",basis:msg.words,reply:"我愿意"})}');
  const first=run('T.say("可愿相识？")');
  assert.equal(run('visible.filter(v=>v.who==="me").length'),1);
  assert.equal(run('visible[0].status.textContent'),'等待回复…');
  assert.equal(run('sceneCtx.lines.length'),0);
  await run('T.say("可愿相识？")');
  assert.equal(run('calls'),1);
  run('release()');await first;
  assert.equal(run('calls'),2);assert.equal(run('settled'),0);
  assert.equal(run('se.p.stage'),'known');assert.equal(run('x.words'),'可愿相识？');
  assert.equal(run('visible[0].status.textContent'),'未得到回复，可重试');
  assert.equal(run('sceneCtx.lines.length'),0);
  const second=run('accept=true;T.say(x.words)');
  assert.equal(run('visible.filter(v=>v.who==="me").length'),1);
  run('release()');await second;
  assert.equal(run('visible[0].status.removed'),true);
  assert.equal(run('sceneCtx.lines.filter(v=>v.who==="me").length'),1);
  assert.equal(run('calls'),4);assert.equal(run('settled'),2);
  assert.equal(run('se.p.stage'),'friend');
  assert.equal(run('JSON.parse(localStorage.getItem(SV.auto)).state.romance.seq'),1);
  assert.equal(run('x.words'),'');
});

test('沈怀朔的妙言话题和态度只取实际话头，生成稿、重试和重绘均不触发对白结算',async()=>{
  const {run,get}=game();
  get('#actChip').remove=()=>{};
  run(`let se;
    for(let i=0;i<12&&!se;i++){
      if(R.assignment(state,'fr-shen','polo'))se=open('polo','fr-shen');
      else next();
    }
    if(!se)throw Error('未遇沈侍卫');
    const id=se.id,x={owner:state,turn:state.turn,epoch:runEpoch,session:se};
    const greeting='换值还有一刻。若是问路，我能指个方向。';
    sceneCtx={romance:x,who:id,lines:[{who:'npc',name:id,text:greeting}],meta:{where:'马球场'}};
    se.p.memories.push({key:'sealed-mail',place:'letter',say:'未读来信中的秘密'});
    state.familyHouse.mail.push({id:'sealed-mail',contact:id,read:false});
    state.protagonist.familyBackstory='性情：爽快、好问，凡事讲究来龙去脉。';
    state.recentConfirmedFacts=['别宫人物的秘密'];
    let calls=[],sent=0;
    Game.previewCourtReply=()=>{throw Error('私下拟稿不调用朝堂预告')};
    Game.bubble=()=>{throw Error('拟稿不应发进对白')};
    Game.sceneRound=()=>{sent++};
    toast=()=>{};
    callModel=async(msg,opts)=>{calls.push({msg,opts});return JSON.stringify({reply:calls.length===1?'沈侍卫，换值以后还须去何处？':'沈侍卫，球场今日可还有人练马？'})};
    Game.renderSceneOpts([]);
    const beforeMiao=JSON.stringify(state);
  `);
  const markup=get('#chatOpts').innerHTML;
  assert.match(markup,/妙言/);
  assert.match(markup,/内容[\s\S]*谈及某人/);
  assert.equal([...markup.matchAll(/data-miao-style="([^"]+)"/g)].length,5);
  assert.equal([...markup.matchAll(/data-miao-topic="([^"]+)"/g)].length,8);
  assert.doesNotMatch(markup,/未读来信中的秘密|别宫人物的秘密/);
  run("Game.pickMiaoyanTopic('近况');Game.pickMiaoyanStyle('冷淡')");
  assert.equal(run('calls.length'),0);
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(get('#chatInput').value,'沈侍卫，换值以后还须去何处？');
  assert.equal(run('calls.length'),1);
  assert.equal(run('calls[0].opts.privateLife'),true);
  assert.match(run('calls[0].msg'),/沈怀朔/);
  assert.match(run('calls[0].msg'),/性情：爽快、好问/);
  assert.match(run('calls[0].msg'),/换值还有一刻/);
  assert.equal(run('JSON.parse(calls[0].msg).内容'),'近况');
  assert.equal(run('JSON.parse(calls[0].msg).态度'),'冷淡');
  assert.doesNotMatch(run('calls[0].msg'),/未读来信中的秘密|别宫人物的秘密|右肩留着一次落马的伤/);
  run('Game.renderSceneOpts([])');
  assert.equal(get('#chatInput').value,'沈侍卫，换值以后还须去何处？');
  await run('Game.makeMiaoyan()');
  assert.equal(get('#chatInput').value,'沈侍卫，球场今日可还有人练马？');
  assert.equal(run('calls[0].msg===calls[1].msg'),true);
  run('T.captureDraft("我亲自写的话");Game.renderSceneOpts([])');
  assert.equal(get('#chatInput').value,'我亲自写的话');
  assert.equal(run('JSON.stringify(state)===beforeMiao&&sceneCtx.lines.length===1&&sent===0'),true);
});

test('对话或知情回包在读档后到达，取消旧请求，不能换档结算、扣费或推动下一旬',async()=>{
  for(const risk of [false,true]){
    const {run}=game();
    run('saveActionProgress(true);const se=tender(),id=se.id;conversation(se,"touch",{witness:courier});const t=K.next(state);let release,calls=0,advanced=0,paid=0,signal;Game.chatBusy=()=>{};Game.bubble=()=>{};Game.scrollChatEnd=()=>{};storyInk=()=>({});settleTrialInk=()=>paid++;routedModelReady=()=>true;callModel=async(_,opts)=>{calls++;signal=opts.signal;const data=JSON.parse(opts.messages.at(-1).content);await new Promise(r=>release=r);return JSON.stringify(data.format?{...data.format,say:"这就过去。"}:{receipt:data.receipt,action:"warn",who:data.who,to:"",say:"你要小心。"})}');
    const action=risk?run('T.beforeRest(t,()=>advanced++)'):run('sceneCtx={who:id,lines:[],romance:{owner:state,turn:state.turn,epoch:runEpoch,session:se}};phase="EVENT_CHOICE";T.say("你来了。")');
    if(risk)await run('T.beforeRest(t,()=>advanced++)');
    assert.equal(run('calls'),1);
    run('restoreSave(loadCurrent());release()');await action;
    assert.equal(run('signal.aborted'),true);
    assert.equal(run('paid+advanced'),0);
    assert.equal(run('R.directory(state).length+state.romance.seq+state.romance.traces.length'),0);
  }
});

test('侍卫换班后可在园门私约，值守时拒约，不能在无人的私约补一名目击者',()=>{
  const {run}=game();
  run('maid();const se=open("gate"),id=se.id');
  assert.equal(run('se.p.role'),'guard');
  assert.ok(run('conversation(se,"friend",{mail:"open"})'));
  assert.equal(run('R.context(state,id,"你能来吗？","invite")'),undefined);
  run('let f=meetAgain(id)');
  assert.ok(run('conversation(f,"mutual")&&conversation(f,"secret")'));
  run('while(!R.venue(state,id))f=meetAgain(id);const c=R.context(state,id,"可愿来园门？","invite")');
  assert.equal(run('c.venue'),'garden');
  assert.ok(run('send(c,{visit:"agree"})'));
  run('load();const v=SocialVisits.pending(state)[0]');
  assert.equal(run('open("home",id,v)'),null);
  assert.equal(run('open("qushui",id,v)'),null);
  run('const last=open("garden",id,v)');
  assert.equal(run('last.near.length'),0);
  assert.equal(run('conversation(last,"touch",{witness:courier})'),false);
  assert.ok(run('conversation(last,"touch")'));
  run('load();load();const p=R.person(state,id)');
  assert.equal(run('state.romance.traces.length'),0);
  assert.equal(run('p.stage'),'secret');
  assert.equal(run('p.memories.filter(m=>m.appointment===v.id).length'),1);
  assert.equal(run('p.meetings.at(-1).duty'),'如约相见');
});

test('只有见闻持有人自己的现存盟约可用于传话，复核期间毁盟立即失去该渠道',()=>{
  const {run}=game();
  run('const {queen,id,emp}=palace(),peer=Object.keys(state.npcs).find(w=>w!==queen&&PalaceBonds.active(state,w));PalaceBonds.record(state,queen,peer,"相助","past",{open:true});next();PalaceBonds.record(state,peer,queen,"结盟","today",{open:true});const se=banquet(id,queen)');
  assert.ok(run('conversation(se,"touch",{witness:queen})'));
  run('const t=K.next(state),c=K.context(state,t)');
  assert.equal(run('c.targets[peer]'),'亲自约定相助的盟友');
  assert.equal(run('K.knowledge(state,peer)'),undefined);
  run('PalaceBonds.record(state,peer,queen,"背弃","break",{open:true})');
  assert.equal(run('K.context(state,t).targets[peer]'),undefined);
  assert.equal(run('K.resolve(c,{receipt:c.data.receipt,who:queen,action:"tell",to:peer,say:"你来听听。"})'),false);
  assert.equal(run('K.knowledge(state,peer)||K.knowledge(state,emp)'),undefined);
  assert.equal(run('t.status'),'pending');
});

test('贴身侍女换人不能继承信封和见闻，递信人与目击人在请求前后均须复核',()=>{
  const {run}=game();
  run('const se=tender(),id=se.id,c=R.context(state,id,"可愿牵手？","face",se),d=R.context(state,id,"这封信只交给你","letter");const old=state.npcs[courier].realName;state.npcs[courier].realName="换人"');
  assert.equal(run('send(c,{step:"touch",witness:courier})||send(d,{})'),false);
  assert.equal(run('state.romance.traces.length'),0);
  run('state.npcs[courier].realName=old;privateMail(id);state.npcs[courier].realName="另一个人";load();next();load()');
  assert.equal(run('state.familyHouse.mail.find(m=>m.romance).stage'),'undelivered');
  assert.equal(run('K.knowledge(state,courier)||K.next(state)'),undefined);
  assert.equal(run('T.ledger().includes("说明原委")'),false);
});

test('读档按初见当日复核年龄，跨年和快进不把未成年往来改写为已成年',()=>{
  const {run}=game();
  run('state.turn=23;state.time={era:"元朔",year:2,month:2,xun:"下旬"};Object.assign(state.world,{era:"元朔",year:1});state.protagonist.age=18;const se=open("gate"),id=se.id;conversation(se,"friend");next();state.protagonist.age=17;load()');
  assert.equal(run('R.adult(state)'),true);
  assert.equal(run('R.met(state,id)'),false);
  assert.equal(run('state.romance.seq'),1);
  run('const a=open("gate"),previous=xunSerial(state.time);conversation(a,"friend");state.turn++;state.time=advanceTime(state.time,true);paceRememberDate(state,previous);load();load()');
  assert.equal(run('R.person(state,a.id).stage'),'friend');
  assert.equal(run('R.person(state,a.id).memories[0].key'),'fr-2');
  assert.equal(run('R.adult(state)'),true);
});

test('在途私信改字、换路或挪期后不采纳原答复，夹带的普通亲眷请托不会进入宫务',()=>{
  for(const change of ['m.text="改写过的信"','m.route.identity="其他人"','m.sent--;m.due--','m.plan.r.say="改写回信"','m.plan.r.step="probe"']){
    const {run}=game();
    run('const id=linked();next();const m=privateMail(id);m.ask={kind:"funds",title:"夹带求助",status:"open"};m.notes=["附记"];'+change+';load();next();load();const mail=state.familyHouse.mail.find(x=>x.romance)');
    assert.equal(run('mail.stage'),'undelivered',change);
    assert.equal(run('mail.ask||mail.notes||mail.plan'),undefined);
    assert.equal(run('R.person(state,id).memories.length'),1);
    assert.doesNotMatch(run('T.detail(id)+UI.questLedgerHtml()'),/夹带求助|附记|回信只交到你手里/);
  }
});

test('破损原证不能支撑后续转述，历史见闻不挪给新住客，不凭一枚信物认出赠主',()=>{
  const {run}=game();
  run('const {queen,id,b,emp,maid:w}=palace();conversation(b,"talk",{gift:"offer",you:"unclear"});conversation(b,"talk",{gift:"accept",witness:w});const it=state.inventory.at(-1),rec=Keepsakes.lookup(state,it),t=K.next(state)');
  assert.ok(run('K.knowsOrigin(state,rec,w)'));
  assert.equal(run('K.knowsOrigin(state,rec,queen)'),false);
  assert.ok(run('decide(t,"tell",queen)'));
  assert.ok(run('decide(K.next(state),"report",emp)'));
  assert.ok(run('K.knowledge(state,emp)'));
  run('load();load()');
  assert.equal(run('state.romance.traces.length'),3);
  run('const saved=structured(state);state.romance.traces[1].authority="无权面呈";load()');
  assert.equal(run('K.knowledge(state,emp)'),undefined);
  run('state=saved;R.person(state,id).memories.at(-1).witness=""');
  assert.equal(run('K.knowledge(state,emp)'),undefined);
  run('load();load()');
  assert.equal(run('state.romance.traces.length'),0);
  assert.equal(run('K.knowsOrigin(state,rec,w)'),false);
});

test('改动信物交割凭据或抹去原件编号，不能保留目击和赠还记录',()=>{
  for(const edit of ['row.piece=undefined','rec.events[0].proof.player="并未说过"','rec.events[0].kind="退回"']){
    const {run}=game();
    run(`
      const se=tender(),id=se.id,item={name:'花笺',count:1,crafted:true,usable:false};
      state.inventory.push(item);
      conversation(se,'talk',{gift:'give',witness:courier},'这张花笺送给你。',item);
      const row=se.p.memories.at(-1),rec=state.keepsakeBook.records.at(-1);
    `);
    assert.equal(run('state.romance.traces.length'),1);
    run(edit+';load();load()');
    assert.equal(run('R.person(state,id).memories.some(m=>m.gift==="give")'),false,edit);
    assert.equal(run('state.romance.traces.length'),0,edit);
    assert.equal(run('R.person(state,id).stage'),'secret');
  }
});

test('读档时剔除损坏的私赠证明和异常数组，普通信物保留原有内容',()=>{
  const {run}=game();
  run('const se=tender(),id=se.id;conversation(se,"talk",{gift:"offer",you:"unclear"});conversation(se,"talk",{gift:"accept"});const r=state.keepsakeBook.records.at(-1);const old={id:"legacy",origin:{npc:"晚晴"},item:{name:"旧簪"},events:[],known:["晚晴"],owner:"player"};state.keepsakeBook.records.push(old);r.events.push(null);r.reports={};load();load()');
  assert.equal(run('JSON.stringify(state.keepsakeBook.records.find(it=>it.id==="legacy"))===JSON.stringify(old)'),true);
  assert.equal(run('R.person(state,id).token'),run('r.id'));
  run('state.keepsakeBook.records={};load();load()');
  assert.equal(run('R.person(state,id).token'),undefined);
  assert.equal(run('R.person(state,id).memories.some(m=>m.gift==="accept")'),false);
  assert.equal(run('R.person(state,id).stage'),'secret');
});

test('旬末见闻保存失败停在原旬，重试不漏过问话也不重复收费',async()=>{
  const {run}=game();
  run('const se=tender();conversation(se,"touch",{witness:courier});let advanced=0,paid=0;const put=localStorage.setItem;localStorage.setItem=()=>{throw Error("已满")};storyInk=()=>({});settleTrialInk=()=>paid++;routedModelReady=()=>true;callModel=async(_,opts)=>{const data=JSON.parse(opts.messages.at(-1).content);return JSON.stringify({receipt:data.receipt,who:data.who,action:"question",say:"你想过这件事吗？",to:""})}');
  assert.match(run('T.restNotice()'),/每旬至多另问一人/);
  await run('T.beforeRest(K.next(state),()=>advanced++)');
  assert.equal(run('advanced+paid'),0);
  assert.equal(run('phase'),'FOCUS_SELECT');
  assert.equal(run('K.next(state).status'),'pending');
  await run('localStorage.setItem=put;T.beforeRest(K.next(state),()=>advanced++)');
  assert.equal(run('advanced'),1);
  assert.equal(run('paid'),1);
  assert.equal(run('K.next(state)'),undefined);
  run('restoreSave(loadCurrent())');
  assert.equal(run('state.romance.traces[0].status'),'question');
});

test('原帖出簿三十余旬后仍可回看赴约，后来出现同名皇嗣不会改写初见与身份',()=>{
  const {run}=game();
  run('const id=linked(),name=R.label(state,id);while(!R.venue(state,id))next();const c=R.context(state,id,"有空见一面吗？","invite");send(c,{visit:"agree"});const v=SocialVisits.pending(state)[0],se=open(R.placeOf(v.kind),id,v);conversation(se,"talk")');
  run('for(let i=0;i<33;i++)next();state.heirs??=[];state.heirs.push({name,age:0,gender:"男",mother:"旁人"});const p=R.person(state,id);p.lastAppointment={turn:state.turn,status:"missed"};load();load()');
  assert.equal(run('SocialVisits.get(state,v.id)'),undefined);
  assert.equal(run('R.label(state,id)'),run('name'));
  assert.equal(run('R.person(state,id).lastAppointment.turn'),run('v.turn'));
  assert.equal(run('R.person(state,id).lastAppointment.status'),'attended');
  assert.equal(run('R.person(state,id).memories.at(-1).appointment'),run('v.id'));
  assert.match(run('T.detail(id)'),/你们如约见面了/);
  assert.doesNotMatch(run('T.detail(id)'),/你未能赴约/);
});

test('普通来访不能代替他发帖，伪造应约、撤约后还原帖子均不得重新赴约',()=>{
  const {run}=game();
  run('const id=linked();let se=meetAgain(id);while(!R.venue(state,id))se=meetAgain(id);Math.random=()=>0');
  assert.equal(run('SocialVisits.offer({kind:"consort",reasonKind:"friend",id})'),false);
  assert.equal(run('SocialVisits.dialogueOptions(id)'),null);
  assert.equal(run('SocialVisits.pending(state).length'),0);
  assert.ok(run('conversation(se,"talk",{visit:"offer",you:"unclear"})'));
  run('const v=SocialVisits.pending(state)[0];v.accepted=true;v.status="booked"');
  assert.equal(run('SocialVisits.ready(state,v)'),false);
  run('v.status="offered";delete v.accepted;UI.renderSheet=()=>{}');
  assert.ok(run('SocialVisits.answer(v.id,true)'));
  run('T.cancel(v.id);v.status="booked";load();load()');
  assert.equal(run('SocialVisits.pending(state).length'),0);
  assert.equal(run('R.person(state,id).lastAppointment.status'),'cancelled');
});

test('两种流速逐月演练，一年内六人都能在御花园相识，四位王爷有不同的当值和席次',()=>{
  for(const fast of [false,true]){
    const {run,result}=game();
    run('state.protagonist.age=18;state.turn=0;state.time={year:1,month:1,xun:"上旬"};state.fastPace='+fast+';state.paceTrail=[];const garden=new Set(),feasts=new Set(),shifts=new Set(),guards=new Set(),venues=new Set()');
    run('for(let i=0;i<25&&state.time.year===1;i++){state.energy=100;const rid=actor("garden"),g=actor("gate");garden.add(rid);shifts.add(actor("qushui"));guards.add(g);if(!rid||g===actor("polo"))throw Error("排班冲突");if(actor("feast"))throw Error("未开席");if(festivalOf(state.time)){state.lastFestSerial=xunSerial(state.time);const id=actor("feast");if(!open("feast",id))throw Error("没有轮到宗亲席");feasts.add(id)}for(const id of R.ids)if(R.venue(state,id))venues.add(id);open("garden",rid);const old=xunSerial(state.time);state.turn++;state.time=advanceTime(state.time,state.fastPace);paceRememberDate(state,old)}');
    assert.equal(run('garden.size'),6);
    assert.equal(run('guards.size'),2);
    assert.equal(run('venues.size'),6);
    assert.equal(run('feasts.size'),4);
    assert.equal(run('shifts.size'),4);
    assert.ok(run('[...feasts,...shifts].every(id=>R.cast[id].role==="prince")'));
    assert.equal(run('new Set(R.ids.map(id=>R.cast[id].duty)).size'),6);
    assert.equal(run('new Set(R.ids.map(id=>R.cast[id].keepsake)).size'),6);
    const before=result('R.ids.map(id=>R.person(state,id).visits)');
    run('load();load()');
    assert.deepEqual(result('R.ids.map(id=>R.person(state,id).visits)'),before);
    assert.equal(run('R.ids.reduce((sum,id)=>sum+R.person(state,id).meetings.filter(m=>m.place==="feast").length,0)'),5);
  }
});

test('帝王夜话和次晨只见传到御前的事实，召见期间私约、递信与旧对白不能结算',()=>{
  const {run}=game();
  run('const {queen,id,b,emp,maid:w}=palace();conversation(b,"touch",{witness:w});const c=R.context(state,id,"我想再谈谈。","face",b);const n={v:1,kind:"me",turn:state.turn,phase:"summons",who:state.protagonist.name,emperor:state.world.emperor.name,source:"summon",where:"养心殿",step:0,events:[]};const bch=state.bedchamber={active:n,last:{kind:"summoned",turn:state.turn,who:n.who},log:[]}');
  assert.doesNotMatch(run('chamberSystem(n)+chamberSystem(n,true)'),/有过一次亲近的举动|秘密恋人/);
  assert.equal(run('K.context(state,K.next(state))'),undefined);
  assert.equal(run('R.context(state,id,"我想谈谈","letter")||R.context(state,id,"可好？","invite")'),undefined);
  assert.equal(run('send(c,{})'),false);
  assert.equal(run('T.meeting("garden")+T.meeting("gate")'),'');
  run('delete bch.active;decide(K.next(state),"tell",queen,"只有你知道我的苦衷。");decide(K.next(state),"report",emp);bch.active=n');
  const text=run('chamberSystem(n,true)');
  assert.match(text,/有过一次亲近的举动/);
  assert.match(text,/转述/);
  assert.doesNotMatch(text,/只有你知道我的苦衷|秘密恋人|我也愿意/);
  assert.match(run('JSON.stringify(K.knowledge(state,w))'),/只有你知道我的苦衷/);
  assert.doesNotMatch(run('JSON.stringify(K.knowledge(state,queen))'),/只有你知道我的苦衷/);
});

test('六张专属像按个人键登记，缺图用本人姓氏，常规发像、错绑和旧档映射都不能更换面孔',()=>{
  const {run,result}=game();
  const expected={'fr-luo':69,'fr-shen':70,'fr-jing':71,'fr-yun':72,'fr-su':73,'fr-ke':74};
  assert.deepEqual(result('Object.fromEntries(R.ids.map(id=>[id,R.cast[id].portrait]))'),expected);
  for(const [actor,id] of Object.entries(expected)){
    run('globalThis.who="'+actor+'";globalThis.meta=AVATAR_META['+id+'];state.avatarMap??={};state.avatarMap[who]=AV(1)');
    assert.equal(run('meta.exclusive'),actor);
    assert.equal(Boolean(run('meta.pending')),false,'六张正式专属头像均应可用');
    assert.equal(run('meta.sex'),'m');
    assert.equal(run('meta.cat'),id<71?'guard':'royalMan');
    assert.ok(run('meta.age[0]>=18&&meta.age[0]<=R.cast[who].age&&meta.age[1]>=R.cast[who].age'));
    assert.equal(run('Object.values(AVATAR_POOLS).some(ids=>ids.includes(R.cast[who].portrait))'),false);
    if(run('meta.pending')){
      assert.equal(run('avatarOf(who)'),'');
      assert.ok(run('avatarHtml(who).includes("av-fb")&&avatarHtml(who).includes(R.label(state,who)[0])'));
    }
    else {
      const jpeg=readFileSync('assets/avatars/'+id+'.jpg');
      assert.ok(jpeg.length>1024&&jpeg[0]===0xff&&jpeg[1]===0xd8);
      assert.equal(run('avatarOf(who)'),'assets/avatars/'+id+'.jpg');
    }
    // 仅在隔离的 VM 放开登记位，验证同一笔绑定的显示路径，不写任何图片。
    run('meta.pending=false;load();load()');
    assert.equal(run('avatarOf(who)'),'assets/avatars/'+id+'.jpg');
    assert.ok(run('avatarHtml(who,"nd-av").includes(avatarOf(who))&&avatarHtml(who,"chat-av").includes(avatarOf(who))'));
    run('meta.exclusive="别的人"');
    assert.equal(run('avatarOf(who)'),'');
    run('meta.exclusive=who;meta.cat="emperor"');
    assert.equal(run('avatarOf(who)'),'');
  }
});

test('普通试探无需捏造行动凭据，拒绝者由模型明确报告并独立核对',async()=>{
  const {run}=game();
  run('const se=open(),id=se.id;const c=R.context(state,id,"不愿再有私下往来。","face",se);storyInk=()=>null;let mode="probe",calls=0;callModel=async(_,opts)=>{calls++;const d=JSON.parse(opts.messages.at(-1).content);if(d.proposal)return JSON.stringify({...d.format,verdict:"confirmed"});return JSON.stringify({...d.format,say:"我记下了。",step:mode,basis:mode==="refuse"?d.words:"",reply:mode==="refuse"?"我记下了。":"",boundaryBy:mode==="refuse"?"player":"none",you:"yes",he:"yes",reveal:"none",witness:"none"})}');
  assert.equal(await run('M.turn(c,new AbortController().signal,[]).then(x=>R.confirmed(c,x.r,x.audit))'),true);
  assert.equal(run('calls'),1);
  assert.equal(await run('mode="refuse";M.turn(c,new AbortController().signal,[]).then(x=>R.commit(c,x.r,x.audit))'),true);
  assert.equal(run('se.p.boundary.by'),'you');
  assert.equal(run('calls'),3);
});

test('宗室与宿卫在宫谱妃嫔及皇嗣之后、其他宫人之前',()=>{
  const {run}=game();
  run('open()');
  const html=run('UI.sheetNpcs()');
  assert.doesNotMatch(html,/相识后可在此看近况、递信或相约/);
  assert.match(html,/data-romance-id/);
  assert.ok(html.indexOf('皇嗣（')>=0);
  assert.ok(html.indexOf('皇嗣（')<html.indexOf('宗室与宿卫（'));
  assert.ok(html.indexOf('其他宫人（')<0||html.indexOf('宗室与宿卫（')<html.indexOf('其他宫人（'));
});

test('真实赠物动作与关系阶段分别分类；坏格式可低温纠错，仍需独立核对再交割',async()=>{
  const {run}=game();
  run('const se=open(),id=se.id;state.inventory.push({name:"绣梅荷包",kind:"礼物",count:2,crafted:true});const it=state.inventory.at(-1);const c=R.context(state,id,"这枚绣梅荷包是我送给你的，请收下。","face",se,it);storyInk=()=>null;let calls=0;callModel=async(_,opts)=>{calls++;const msg=JSON.parse(opts.messages.at(-1).content);if(calls===1)return "回包不完整";if(msg.proposal)return JSON.stringify({...msg.format,verdict:"confirmed"});if(opts.expect!=="dialogueReview"||!msg.choices.includes("give"))throw Error("没有纠错选项");return JSON.stringify({...msg.format,decision:"give",say:"我收下了。",act:"他伸手接过荷包。",basis:msg.words})}');
  assert.equal(await run('M.turn(c,new AbortController().signal,[]).then(x=>R.commit(c,x.r,x.audit))'),true);
  assert.equal(run('calls'),3);
  assert.equal(run('state.inventory.find(i=>i.name==="绣梅荷包").count'),1);
  assert.equal(run('se.p.stage'),'known');
});

test('选物赠礼独立核收按赠物意愿，不把玩家拒绝另约写成拒赠；真实交割一次，普通拒收和过目不扣物',async()=>{
  const {run}=game();
  run(`const se=open(),id=se.id;conversation(se,'friend');state.inventory.push({name:'绣梅荷包',count:3,crafted:true,kind:'礼物'});
    const it=state.inventory.at(-1),x={owner:state,turn:state.turn,epoch:runEpoch,session:se};sceneCtx={romance:x,who:id,lines:[]};phase='EVENT_CHOICE';
    Game.chatBusy=()=>{};Game.scrollChatEnd=()=>{};Game.renderSceneOpts=()=>{phase='EVENT_CHOICE'};const bubbles=[];Game.bubble=(who,name,text)=>bubbles.push({who,text});UI.updateStatusbar=()=>{};
    let calls=[],settled=0,proposed={},verdict='confirmed';storyInk=()=>({});settleTrialInk=()=>{settled++};
    callModel=async(_,opts)=>{const d=JSON.parse(opts.messages.at(-1).content);calls.push({d,system:opts.messages[0].content});
      if(d.proposal)return JSON.stringify({...d.format,verdict});
      return JSON.stringify({...d.format,...proposed,basis:d.words.slice(0,120)});
    };
    const sent=()=>T.say(words,it);
  `);
  const view='王爷请看，这只绣梅荷包是我近来做的。只是让您看看针脚，并非相赠，我还要把它收回去。至于私下往来，今日也不必另约。';
  const gift='先前是只让王爷看看，现在我改了主意。这一只荷包就当是寻常礼物，愿意赠给您，我把它递给王爷，请您亲手收下。可我不想借此另约私会。';
  run('globalThis.words='+JSON.stringify(view)+';proposed={decision:"show",say:"针脚细致，既是给我看，我便不收。",act:"他看了看。"}');
  await run('sent()');
  assert.equal(run('it.count'),3);
  assert.equal(run('se.p.stage'),'friend');
  run('globalThis.words='+JSON.stringify(gift)+';proposed={decision:"refuse",say:"多谢美意，恕我不收。",act:"他没有接过。"}');
  await run('sent()');
  assert.equal(run('it.count'),3);
  assert.equal(run('se.p.boundary'),undefined);
  run('proposed={decision:"give",say:"多谢，心意领了，不必另约。",act:"他从你手里接过这只荷包。"}');
  await run('sent()');
  assert.equal(run('it.count'),2);
  assert.equal(run('se.p.stage'),'friend');
  assert.equal(run('se.p.boundary'),undefined);
  assert.equal(run('se.p.memories.at(-1).gift'),'give');
  assert.equal(run('se.p.memories.at(-1).reply'),'他从你手里接过这只荷包。');
  assert.equal(run('state.socialVisits?.length||0'),0);
  assert.equal(run('calls.length'),6);
  assert.equal(run('settled'),6);
  assert.match(run('calls.at(-1).system'),/愿意送这件礼物，同时明确不愿另约/);
  assert.match(run('calls.at(-1).system'),/不得改写台词或以 talk 掩盖实际交割/);
});
test('选物复核只可降为经独立确认的无交割原文；明确否决、错人及实交错误不得上屏或改账',async()=>{
  for(const kind of ['safe','rejected','wrong-id','extra']){
    const {run}=game();
    run(`const se=open(),id=se.id;state.inventory.push({name:'绣梅荷包',count:3,crafted:true,kind:'礼物'});const it=state.inventory.at(-1);
      const x={owner:state,turn:state.turn,epoch:runEpoch,session:se};sceneCtx={romance:x,who:id,lines:[]};phase='EVENT_CHOICE';
      Game.chatBusy=()=>{};Game.scrollChatEnd=()=>{};Game.renderSceneOpts=()=>{phase='EVENT_CHOICE'};const bubbles=[];Game.bubble=(who,name,text)=>bubbles.push({who,text});UI.updateStatusbar=()=>{};
      const mode=${JSON.stringify(kind)};let calls=0,settled=0;storyInk=()=>({});settleTrialInk=()=>{settled++};
      const words='我改了主意，这只荷包今日就赠给王爷。我把它递给您，若您愿意，请收下。';
      callModel=async(_,opts)=>{const d=JSON.parse(opts.messages.at(-1).content);calls++;
        if(d.proposal)return JSON.stringify({...d.format,verdict:mode==='rejected'?'rejected':'talk',...(mode==='wrong-id'?{id:'错号'}:mode==='extra'?{other:'不合约定'}:{})});
        return JSON.stringify({...d.format,decision:'give',basis:words,say:mode==='safe'?'多谢美意，今日不便收。':'我已收下。',act:mode==='safe'?'他没有伸手。':'他从你手中接过荷包。'});
      };
    `);
    await run('T.say(words,it)');
    assert.equal(run('it.count'),3,kind);
    assert.equal(run('se.p.stage'),'known',kind);
    assert.equal(run('state.keepsakeBook?.records.length||0'),0,kind);
    assert.equal(run('state.romance.traces.length'),0,kind);
    assert.equal(run('calls'),2,kind);
    if(kind==='safe'){
      assert.equal(run('se.p.memories.length'),1);
      assert.equal(run('se.p.memories[0].gift'),'none');
      assert.equal(run('se.p.memories[0].act'),'他没有伸手。');
      assert.equal(run('se.p.memories[0].say'),'多谢美意，今日不便收。');
      assert.equal(run('x.words'),'');
      assert.equal(run('settled'),2);
      assert.match(run('bubbles.at(-1).text'),/物件仍在行囊/);
    }else{
      assert.equal(run('se.p.memories.length'),0,kind);
      assert.equal(run('sceneCtx.lines.length'),0,kind);
      assert.equal(run('settled'),0,kind);
      assert.equal(run('x.words'),run('words'),kind);
    }
  }
});
test('递信宫女本人亲历与玩家身份明确，封中原文不进入知情核对',()=>{
  const {run}=game();
  run('const id=linked();next();const m=privateMail(id,"未公开的信文");const t=K.next(state);const c=K.context(state,t);');
  assert.match(run('c.data.issueParticipant'),/本人奉.*之命亲手递封好的信/);
  assert.equal(run('c.data.speakerSelf'),'奴婢');
  assert.match(run('c.data.playerIdentity.address'),/小主|娘娘/);
  assert.doesNotMatch(run('JSON.stringify(c.data)'),/未公开的信文/);
});

test('正式邀帖只由模型回帖决定应允或婉拒，独立核对后每旬只计一帖',async()=>{
  for(const decision of ['agree','decline']){
    const {run}=game();
    run('const id=linked();while(!R.venue(state,id))next();const c=R.context(state,id,"本旬得空，愿相见吗？","invite");const before=state.energy;storyInk=()=>null;let calls=0;callModel=async(_,opts)=>{calls++;const d=JSON.parse(opts.messages.at(-1).content);if(d.proposal)return JSON.stringify({...d.format,verdict:"confirmed"});return JSON.stringify({...d.format,decision:"'+decision+'",say:"'+(decision==='agree'?'可以，届时相见。':'这次不便赴约。')+'",basis:d.words})}');
    assert.equal(await run('M.turn(c,new AbortController().signal,[]).then(x=>R.commit(c,x.r,x.audit))'),true);
    assert.equal(run('calls'),2);
    assert.equal(run('before-state.energy'),5);
    assert.equal(run('R.visitReason(state,id)'), '你们本旬已有过约帖。');
    assert.equal(run('SocialVisits.pending(state).length'),decision==='agree'?1:0);
  }
});

test('相见先由真实剧情接口写照面与第一句话；回包前不扣精力、不入册，失败可重试',async()=>{
  const {run,get}=game();
  run(`maid();const id=actor('garden');Game._place='garden';
    $('#placeview').classList.add('on');
    const before=JSON.stringify(state),energy=state.energy;
    Game.bubble=(...args)=>bubbles.push(args);Game.setChatBg=Game.setChatSpeaker=Game.sceneMeta=()=>{};
    UI.showBusy=UI.hideBusy=UI.closeSheet=UI.syncGlobalBar=UI.updateStatusbar=()=>{};
    Game.renderSceneOpts=()=>phase='EVENT_CHOICE';toast=()=>{};
    let calls=0,paid=0,release,seen,bubbles=[],ok=false;
    storyInk=()=>({});settleTrialInk=()=>{paid++};
    callModel=async(_,opts)=>{calls++;seen=JSON.parse(opts.messages.at(-1).content);
      if(opts.modelLane!=='story'||!opts.privateLife||!opts.noRetry)throw Error('渠道错误');
      await new Promise(r=>release=r);
      return JSON.stringify(ok?{...seen.format,narrative:'你循着园径走来，他在亭前站定。'+(seen.near.length?'随行宫女立在近旁。':''),say:'见过娘娘。今日春光正好，倒难得片刻清闲。'}:{...seen.format,say:'',narrative:''})};
  `);
  const first=run("T.start(id,'garden')");
  await run("T.start(id,'garden')");
  assert.equal(run('calls'),1);
  assert.equal(run('JSON.stringify(state)'),run('before'));
  assert.equal(run('seen.firstMeeting'),true);
  assert.equal(run('seen.scene.duty'),run("R.person(state,id).role==='guard'?'侍卫本人在此值守':'宗亲本人在此停留'"));
  assert.equal(run('seen.scene.dutyBelongsTo'),run('R.person(state,id).name'));
  assert.match(run('seen.scene.playerReason'),/玩家自行到此/);
  assert.equal(run('seen.player.name'),undefined);assert.equal(run('seen.profile.goal'),undefined);
  assert.equal(run('seen.near[0].id'),run('courier'));
  run('release()');await first;
  assert.equal(run('JSON.stringify(state)'),run('before'));assert.equal(run('paid'),0);
  assert.equal(run('phase'),'FOCUS_SELECT');assert.equal(run('R.met(state,id)'),false);
  const second=run("ok=true;T.start(id,'garden')");
  run('release()');await second;
  assert.equal(run('calls'),2);assert.equal(run('paid'),1);
  assert.equal(run('state.energy'),run("energy-R.cost('garden')"));
  assert.equal(run('R.person(state,id).stage'),'known');
  assert.equal(run('R.person(state,id).memories.length'),0);
  assert.equal(run('R.person(state,id).first.greeting'),'见过娘娘。今日春光正好，倒难得片刻清闲。');
  assert.equal(run('bubbles[0][2]'),run('R.person(state,id).first.narrative'));
  assert.equal(run('sceneCtx.lines[0].text'),run('R.person(state,id).first.greeting'));
  assert.equal(run('sceneCtx.lines.length'),1);assert.equal(run('phase'),'EVENT_CHOICE');
  assert.match(run("JSON.stringify(JSON.parse(M.messages(R.context(state,id,'今日春光甚好。','face',sceneCtx.romance.session))[1].content).opening)"),/今日春光正好/);
  run('load()');assert.equal(run('R.person(state,id).first.greeting'),'见过娘娘。今日春光正好，倒难得片刻清闲。');
});

test('赴约开场同走模型，核实旧交和原帖，回包前仍是已约、回包后才赴约',async()=>{
  const {run}=game();
  run(`const id=linked();while(!R.venue(state,id))next();
    const c=R.context(state,id,'本旬可愿见一面？','invite');
    if(!send(c,{visit:'agree'}))throw Error('邀约未成');
    const visit=SocialVisits.pending(state)[0],place=R.placeOf(visit.kind),energy=state.energy,stage=R.person(state,id).stage;
    phase='FOCUS_SELECT';Game.bubble=Game.setChatBg=Game.setChatSpeaker=Game.sceneMeta=()=>{};
    UI.showBusy=UI.hideBusy=UI.closeSheet=UI.syncGlobalBar=UI.updateStatusbar=()=>{};
    Game.renderSceneOpts=()=>phase='EVENT_CHOICE';toast=()=>{};
    let calls=0,paid=0,release,seen;storyInk=()=>({});settleTrialInk=()=>paid++;
    callModel=async(_,opts)=>{calls++;seen=JSON.parse(opts.messages.at(-1).content);await new Promise(r=>release=r);
      return JSON.stringify({...seen.format,narrative:'你依着约定来到园亭，他起身相迎。',say:'你来了。今儿正得空，坐下慢慢聊。'})};
  `);
  const job=run('T.start(id,place,visit.id)');
  assert.equal(run('visit.status'),'booked');assert.equal(run('seen.firstMeeting'),false);
  assert.equal(run('seen.scene.duty'),'如约相见');assert.equal(run('seen.appointment.words'),'本旬可愿见一面？');
  assert.equal(run('seen.near.length'),0);
  run('release()');await job;
  assert.equal(run('visit.status'),'attended');assert.equal(run('calls+paid'),2);
  assert.equal(run('state.energy'),run('energy'));assert.equal(run('R.person(state,id).stage'),run('stage'));
  assert.equal(run('sceneCtx.lines[0].text'),'你来了。今儿正得空，坐下慢慢聊。');
});

test('待开场时取消或读档，旧回包不入册、不扣费、不重放',async()=>{
  const {run}=game();
  run(`saveActionProgress(true);const id=actor('garden');Game._place='garden';$('#placeview').classList.add('on');
    UI.showBusy=UI.hideBusy=()=>{};toast=()=>{};let paid=0,release,signal;
    storyInk=()=>({});settleTrialInk=()=>paid++;
    callModel=async(_,opts)=>{signal=opts.signal;const data=JSON.parse(opts.messages.at(-1).content);await new Promise(r=>release=r);
      return JSON.stringify({...data.format,narrative:'你在园中与他照面。',say:'见过娘娘。'})};
  `);
  const job=run("T.start(id,'garden')");
  run('restoreSave(loadCurrent());release()');await job;
  assert.equal(run('signal.aborted'),true);assert.equal(run('paid'),0);
  assert.equal(run('R.met(state,id)'),false);
});

test('写进邀帖的假设、改口和转述可保持未递状态，不强求接受或拒绝，原稿不消耗本旬邀约',async()=>{
  for(const words of ['我说的是她从前下过的帖子。','若有空再想想这件事。','原要约你，现下作罢。']){
    const {run}=game();
    run('const id=linked();while(!R.venue(state,id))next();const c=R.context(state,id,'+JSON.stringify(words)+',"invite");const before=state.energy;storyInk=()=>null;let calls=0;callModel=async(_,opts)=>{calls++;const d=JSON.parse(opts.messages.at(-1).content);if(!d.choices.includes("none")||!d.context.visits.includes("none"))throw Error("缺少未邀约分支");return JSON.stringify({...d.format,decision:"none",basis:d.words})}');
    assert.equal(await run('M.turn(c,new AbortController().signal,[]).then(x=>x.unposted)'),true);
    assert.equal(run('calls'),1);
    assert.equal(run('state.energy'),run('before'));
    assert.equal(run('R.visitReason(state,id)'),'');
    assert.equal(run('SocialVisits.pending(state).length'),0);
  }
});

test('短句也必须核实模型引用，错引、拼接或缺证不能按整句替换后交割',async()=>{
  for(const value of ['他愿意收下','把给你','',null]){
    const {run}=game();
    run('const se=open(),id=se.id;state.inventory.push({name:"月白荷包",kind:"礼物",count:1,crafted:true});const it=state.inventory.at(-1),c=R.context(state,id,"我把这枚荷包给你。","face",se,it);storyInk=()=>null;let calls=0;callModel=async(_,opts)=>{calls++;const d=JSON.parse(opts.messages.at(-1).content);if(d.proposal)return JSON.stringify({...d.format,verdict:"confirmed"});return JSON.stringify({...d.format,decision:"give",act:"他接过荷包。",say:"我收下了。",basis:'+JSON.stringify(value)+'})}');
    assert.equal(await run('M.turn(c,new AbortController().signal,[])'),false);
    assert.equal(run('state.inventory.includes(it)&&it.count===1'),true);
    assert.equal(run('calls'),2);
    assert.equal(run('se.p.stage'),'known');
  }
});

test('双方都明确说不时照实记下并在读档后保留，不能抹去另一人的拒绝',async()=>{
  const {run}=game();
  run('const se=open(),id=se.id,c=R.context(state,id,"我们暂且都退一步。","face",se);storyInk=()=>null;callModel=async(_,opts)=>{const d=JSON.parse(opts.messages.at(-1).content);return JSON.stringify(d.proposal?{...d.format,verdict:"confirmed"}:{...d.format,step:"refuse",you:"no",he:"no",boundaryBy:"player",say:"我也不愿再进一步。",reply:"我也不愿再进一步。",basis:d.words})}');
  assert.equal(await run('M.turn(c,new AbortController().signal,[]).then(x=>R.commit(c,x.r,x.audit))'),true);
  assert.equal(run('se.p.boundary.by'),'both');
  run('load()');
  assert.equal(run('R.person(state,id).boundary.by'),'both');
  assert.match(run('T.detail(id)'),/你们都已表明界限/);
});

// 走生成、独立复核、验收及读档的完整链路。每种意愿由离线回包明确给出。
for(const place of ['qushui','gate']){
  test((place==='gate'?'侍卫':'王爷')+' 从相熟到互许，再分轮提赠、实收、赠出与退还。每笔交割仅一件，不借旧情代答',async()=>{
    const {run,result}=game();
    run(`let se=open('`+place+`'),id=se.id;
      const calls=[],reviewed=[];
      storyInk=()=>null;
      let action;
      callModel=async(_,opts)=>{
        const input=JSON.parse(opts.messages.at(-1).content);
        calls.push(input);
        if(input.proposal){reviewed.push(input);return JSON.stringify({...input.format,verdict:'confirmed'})}
        const {words,format}=input;
        if(input.choices)return JSON.stringify({...format,basis:words,...action});
        return JSON.stringify({...format,basis:words,reply:action.say,...action});
      };
      const sendTurn=async(words,over,item)=>{
        action=over;
        const c=R.context(state,id,words,'face',se,item);
        const reply=await M.turn(c,new AbortController().signal,[]);
        if(!reply)return false;
        const {r,audit}=reply;
        return R.commit(c,r,audit)&&!R.commit(c,r,audit);
      };
      const reload=()=>{load();load();se=meetAgain(id)};
      const both={you:'yes',he:'yes'};
      const count=state.inventory.length;
      const token=R.cast[id].keepsake;
      const held=()=>state.inventory.filter(it=>it.name===token);`);
    assert.equal(run('se.p.role'),place==='gate'?'guard':'prince');
    assert.ok(await run("sendTurn('愿以后与你以朋友相待。',{...both,step:'friend',say:'我也愿与你做朋友。'})"));
    assert.equal(run('se.p.stage'),'friend');
    run('reload()');
    assert.ok(await run("sendTurn('我对你有意，你不必现在答我。',{step:'you',you:'yes',he:'unclear',say:'容我认真想一想。'})"));
    assert.equal(run('se.p.stage'),'you');
    assert.ok(await run("sendTurn('我仍愿与你相知。',{...both,step:'mutual',say:'我也心悦你。'})"));
    assert.ok(await run("sendTurn('只在彼此面前以恋人相待，你愿意吗？',{...both,step:'secret',say:'我愿守着这份私情。'})"));
    assert.equal(run('se.p.stage'),'secret');
    assert.ok(await run("sendTurn('可愿谈谈手中那一件？',{gift:'offer',he:'yes',say:'想将这件'+token+'赠给你，你可愿收？'})"));
    assert.equal(run('held().length'),0);
    run(`const offered=se.p.offered;
      for(let n=0;n<12;n++)conversation(se,'talk',{say:'我记下了。',reply:'我记下了。',act:''},'这一回闲谈第'+n+'句。');
      reload()`);
    assert.equal(run('se.p.offered'),run('offered'));
    const prompt=result("JSON.parse(M.messages(R.context(state,id,'你说的是何物？','face',se))[1].content)");
    assert.equal(prompt.pendingGift.source,run('offered'));
    assert.equal(prompt.pendingGift.name,run('token'));
    assert.ok(prompt.past.some(x=>x.key===prompt.pendingGift.source&&x.gift==='offer'&&x.say.includes(prompt.pendingGift.name)));
    assert.ok(await run("sendTurn('我愿意收，先放在你那里。',{...both,say:'先由我收好。'})"));
    assert.equal(run('se.p.offered'),run('offered'));
    assert.equal(run('held().length'),0);
    assert.ok(await run("sendTurn('现在请交给我吧，我收下了。',{...both,gift:'accept',say:'交给你了。',act:'他将'+token+'交到你手中。'})"));
    assert.equal(run('held().length'),1);
    assert.equal(run('se.p.offered'),undefined);
    assert.equal(run('held()[0].pieceId'),run('se.p.token'));
    assert.equal(run("reviewed.at(-1).context.pendingGift.source"),run('offered'));
    run(`const bag={name:'梅花香囊',kind:'礼物',crafted:true,count:2};state.inventory.push(bag);`);
    assert.ok(await run("sendTurn('原想送你，现在先给你瞧瞧。',{decision:'show',say:'我看清针脚了。',act:'他低头看了看。'},bag)"));
    assert.equal(run('bag.count'),2);
    assert.ok(await run("sendTurn('这只香囊给你。',{decision:'refuse',say:'这次恕我不能收。'},bag)"));
    assert.equal(run('bag.count'),2);
    assert.equal(run('se.p.boundary'),undefined);
    assert.ok(await run("sendTurn('我再问一次，你愿收吗？',{decision:'give',say:'这回我愿意收下。',act:'他从你手里接过香囊。'},bag)"));
    assert.equal(run('bag.count'),1);
    run("const piece=se.p.memories.at(-1).piece;reload()");
    assert.ok(await run("sendTurn('请把我送的梅花香囊还给我。',{...both,gift:'return',say:'物归原主。',act:'他把那只香囊递还给你。'})"));
    assert.equal(run('se.p.stage'),'secret');
    assert.equal(run("reviewed.at(-1).context.returning"),'梅花香囊');
    assert.equal(run("calls.filter(d=>d.choices).every(d=>!Object.hasOwn(d.context,'words'))"),true);
    run('load();load()');
    assert.deepEqual(result('R.person(state,id).memories.filter(m=>m.gift!=="none").map(m=>m.gift)'),['offer','accept','show','refuse','give','return']);
    assert.deepEqual(result('state.keepsakeBook.records.find(x=>x.id===piece).events.map(x=>x.kind)'),['交付','退回']);
    assert.equal(run('state.inventory.filter(it=>it.pieceId===piece).length'),1);
    assert.equal(run('held().length'),1);
    assert.equal(run('reviewed.length'),10);
    assert.equal(run('calls.length'),21);
  });
}

test('婉拒与赠主改口只结束这一笔提议，未交割不能凭旧答复收物或撤销情意',()=>{
  for(const [gift,you,he] of [['decline','no','unclear'],['retract','unclear','no']]){
    const {run}=game();
    run("let se=tender(),id=se.id;const count=state.inventory.length;conversation(se,'talk',{gift:'offer',you:'unclear'})");
    assert.equal(run("conversation(se,'talk',"+JSON.stringify({gift,you,he})+")"),true,gift);
    assert.equal(run('se.p.offered'),undefined);
    assert.equal(run('se.p.boundary'),undefined);
    assert.equal(run('se.p.stage'),'secret');
    run('load();load();se=meetAgain(id)');
    assert.equal(run('se.p.memories.at(-1).gift'),gift);
    assert.equal(run('conversation(se,"talk",{gift:"accept"})'),false);
    assert.equal(run('state.inventory.length'),run('count'));
  }
});

test('慢回包不认换过的提议、已经更名的退回原件、伪造交付凭证或冒领同名物',()=>{
  for(const edit of ['se.p.offered="fr-900"','se.p.memories.at(-1).say="我不想送了。"','se.p.memories.pop()']){
    const {run}=game();
    run(`const se=tender(),id=se.id,cnt=state.inventory.length;
      conversation(se,'talk',{gift:'offer',you:'unclear'});
      const c=R.context(state,id,'我收下了。','face',se);`+edit);
    assert.equal(run('send(c,{gift:"accept"})'),false,edit);
    assert.equal(run('state.inventory.length'),run('cnt'));
  }
  for(const edit of ['rec.item.name="别的东西"','rec.events[0].proof.receipt="fr-9999"','rec.item={...rec.item,src:"替代品"}',
    'rec.item.pieceId="仿件"','se.p.memories.at(-1).piece=""']){
    const {run}=game();
    run(`const se=tender(),id=se.id,it={name:'旧香囊',kind:'礼物',count:1,crafted:true};
      state.inventory.push(it);
      conversation(se,'talk',{gift:'give'},'这个送给你。',it);
      const rec=state.keepsakeBook.records.at(-1),c=R.context(state,id,'请把它还给我。','face',se);
      `+edit);
    assert.equal(run('send(c,{gift:"return"})'),false,edit);
    assert.equal(run('state.inventory.some(x=>x.pieceId===rec.id)'),false,edit);
    assert.equal(run('rec.owner'),run('id'));
  }
});

test('独立核对后不能换原话、交接动作或引句，旧版有效凭据重读仍可承接',async()=>{
  const {run}=game();
  run(`const se=open(),id=se.id,it={name:'兰囊',kind:'礼物',count:2,crafted:true};
    state.inventory.push(it);
    const c=R.context(state,id,'这件兰囊请收下。','face',se,it);
    storyInk=()=>null;
    callModel=async(_,opts)=>{
      const msg=JSON.parse(opts.messages.at(-1).content);
      return JSON.stringify(msg.proposal?{...msg.format,verdict:"confirmed"}:{...msg.format,decision:'give',say:'我愿收下。',act:'他接过兰囊。',basis:'请收下。'});
    };let approved;`);
  await run('M.turn(c,new AbortController().signal,[]).then(x=>approved=x)');
  for(const edit of ['act:"他没有接。"','say:"原来如此。我愿收下。"','basis:"这件兰囊"','reply:"愿收下"']){
    assert.equal(run('R.commit(c,{...approved.r,'+edit+'},approved.audit)'),false,edit);
  }
  assert.equal(run('R.commit({...c,words:"我没说请收下。"},approved.r,approved.audit)'),false);
  assert.equal(run('it.count'),2);
  assert.ok(run('R.commit(c,approved.r,approved.audit)'));
  run(`const last=se.p.memories.at(-1);
    const ok=structured(state);
    last.act='他推还给你。';load()`);
  assert.equal(run("R.person(state,id).memories.some(x=>x.gift==='give')"),false);
  run(`state=ok;
    const row=R.person(state,id).memories.at(-1);
    row.review=Object.fromEntries(['id','who','step','you','he','visit','gift','mail','reveal','witness','verdict'].map(k=>[k,row.review[k]]));
    load();load()`);
  assert.equal(run("R.person(state,id).memories.at(-1).gift"),'give');
});

test('旧档原账遗失的两件物品各有持有人，新收与新赠不能占用原件编号',()=>{
  for(const gift of ['give','accept']){
    const {run,result}=game();
    run(`const se=open(),id=se.id;
      state.keepsakeBook={records:[]};
      state.inventory.push({name:'旧件一',pieceId:'K1',count:1});
      state.npcs[courier].inventory=[{name:'旧件二',pieceId:'K2',count:1}];
      const item={name:'手缝针囊',kind:'礼物',count:2,crafted:true};
      state.inventory.push(item);`);
    if(gift==='accept'){
      assert.ok(run('conversation(se,"talk",{gift:"offer",you:"unclear"})'));
      assert.ok(run('conversation(se,"talk",{gift:"accept"})'));
    }else{
      assert.ok(run('conversation(se,"talk",{gift:"give"},"我把这件送给你。",item)'));
      assert.equal(run('item.count'),1);
      assert.ok(run('conversation(se,"talk",{gift:"return"})'));
    }
    assert.equal(run('se.p.memories.at(-1).piece'),'K3');
    assert.equal(run("state.keepsakeBook.records.length"),1);
    run('load();load()');
    assert.deepEqual(result('state.inventory.filter(x=>x.pieceId).map(x=>x.pieceId)'),['K1','K3']);
    assert.equal(run('state.npcs[courier].inventory[0].pieceId'),'K2');
    assert.equal(run('state.inventory.find(x=>x.pieceId==="K1").name'),'旧件一');
  }
});

test('重读归还必须有前一笔实交和同一原件，不可把断链的行事写成亲历',()=>{
  for(const edit of ['se.p.memories.shift()','rec.events.shift()','rec.item.pieceId="K999"','se.p.memories[0].review.verdict="rejected"']){
    const {run}=game();
    run(`const se=open(),id=se.id,it={name:'素绢扇',kind:'礼物',count:1,crafted:true};
      state.inventory.push(it);
      conversation(se,'talk',{gift:'give'},'是我送你的。',it);
      const rec=state.keepsakeBook.records.at(-1);
      conversation(se,'talk',{gift:'return'},'请还我原物。');`);
    assert.equal(run('se.p.memories.length'),2);
    run(edit+';load();load()');
    assert.equal(run('R.person(state,id).memories.some(m=>m.gift==="return")'),false,edit);
    assert.equal(run('state.inventory.filter(x=>x.pieceId===rec.id).length'),1,edit);
  }
});

test('核收方照抄空模板没有表态，不能替双方同意。换人或撤议后不再发起纠正',async()=>{
  for(const late of [false,true]){
    const {run}=game();
    run(`const se=open(),id=se.id,c=R.context(state,id,'我们做朋友吧。','face',se);let calls=0;
      storyInk=()=>null;callModel=async(_,opts)=>{
        calls++;const d=JSON.parse(opts.messages.at(-1).content);
        if(d.proposal)return JSON.stringify(d.format);
        if(`+late+`){se.p.away=true;return JSON.stringify({...d.format,who:'别的人'});}
        return JSON.stringify({...d.format,step:'friend',say:'我愿意。',you:'yes',he:'yes',basis:d.words,reply:'我愿意。'});
      };`);
    assert.equal(await run('M.turn(c,new AbortController().signal,[])'),false);
    assert.equal(run('calls'),late?1:2);
    assert.equal(run('se.p.stage'),'known');
    assert.equal(run('state.romance.seq'),0);
  }
});

test('重逢只带真实赠还状态。提议跨过闲谈窗口仍未交付，收回后不再带入',()=>{
  const {run,result}=game();
  run(`let se=open();const id=se.id;
    conversation(se,'talk',{gift:'offer',you:'unclear',say:'你愿意收这件么？',reply:'你愿意收这件么？'});
    const source=se.p.offered;
    const again=()=>{
      for(let i=0;i<12;i++)conversation(se,'talk');
      load();let place='';
      do{next();place=['garden','qushui','gate','polo'].find(k=>R.assignment(state,id,k))}while(!place);
      const prompt=JSON.parse(M.openingMessages(R.openingContext(state,id,place))[1].content);
      se=open(place,id);
      return prompt;
    };
    const first=again()`);
  assert.deepEqual(result('first.pendingGift'),{source:run('source'),name:run('R.cast[id].keepsake')});
  assert.equal(run("first.past.find(m=>m.key===source).gift"),'offer');
  assert.equal(run("first.past.find(m=>m.key===source).say"),'你愿意收这件么？');
  assert.equal(run('se.p.token'),undefined);
  assert.ok(run('conversation(se,"talk",{gift:"retract",he:"no",you:"unclear"})'));
  assert.equal(run('again().pendingGift'),undefined);
});

test('原件转手早于最近十轮，他仍知道哪一笔是实收，后来的展示和拒收均不挤掉交割原话',()=>{
  const {run,result}=game();
  run(`let se=open(),id=se.id;
    const it={name:'旧香囊',kind:'礼物',count:2,crafted:true};
    state.inventory.push(it);
    conversation(se,'talk',{gift:'give',act:'他接过旧香囊。'},'这一只赠你。',it);
    const source=se.p.memories.at(-1).key;
    for(let n=0;n<7;n++)conversation(se,'talk',n%2?{gift:'show',act:'他看了一眼。'}:
      {gift:'refuse',he:'no',say:'不敢再收。',reply:'不敢再收。'},n%2?'另一只先给你看。':'这一只也送给你。',it);
    for(let n=0;n<12;n++)conversation(se,'talk');
    load();se=meetAgain(id);
    const c=R.context(state,id,'先前给你的那只可还在？','face',se);
    const msg=JSON.parse(M.messages(c)[1].content);
    const review=JSON.parse(M.review(c,response(c,{gift:'return'}))[1].content).context`);
  for(const name of ['msg','review']){
    const value=result(name);
    assert.equal(value.returning,'旧香囊');
    assert.equal(value.returnSource,run('source'));
    const original=value.past.filter(m=>m.key===value.returnSource);
    assert.equal(original.length,1);
    assert.equal(original[0].words,'这一只赠你。');
    assert.equal(original[0].act,'他接过旧香囊。');
    assert.equal(original[0].gift,'give');
    assert.deepEqual(value.past.slice(-10).map(m=>m.step),Array(10).fill('talk'));
  }
});

test('核过的赠礼不能拿同一复核换成闲谈，换成同名另一件也须重问',async()=>{
  const {run}=game();
  run(`const se=open(),id=se.id,a={name:'梅囊',kind:'礼物',count:2,crafted:true,note:'亲手所制'},b={...a,note:'宫市购入'};
    state.inventory.push(a,b);
    const select=it=>R.context(state,id,'这一只给你。','face',se,it);
    const c=select(a);let ok;
    storyInk=()=>null;
    callModel=async(_,opts)=>{
      const msg=JSON.parse(opts.messages.at(-1).content);
      return JSON.stringify(msg.proposal?{...msg.format,verdict:'confirmed'}:{...msg.format,decision:'give',say:'我收下了。',act:'他接过梅囊。',basis:msg.words});
    }`);
  await run('M.turn(c,new AbortController().signal,[]).then(v=>ok=v)');
  assert.equal(run("R.commit(c,{...ok.r,gift:'none'},ok.audit)"),false);
  assert.equal(run("R.commit(select(b),ok.r,ok.audit)"),false);
  assert.equal(run('a.count===2&&b.count===2&&!se.p.memories.length'),true);
  assert.equal(run('R.commit(c,ok.r,ok.audit)'),true);
  assert.equal(run('a.count===1&&b.count===2'),true);
  assert.equal(run("Object.hasOwn(se.p.memories.at(-1).review,'selection')"),false);
  assert.equal(run("load();R.person(state,id).memories.at(-1).gift"),'give');
});


test('宗亲面前妙言使用实际听者礼数，王爷自然接话，不把玩家自称当成位号',async()=>{
  const {run,get}=game();
  get('#actChip').remove=()=>{};
  run(`state.protagonist.rank='官女子';state.protagonist.name='岑清妍';
    const se=open(),id=se.id;
    const x={owner:state,turn:state.turn,epoch:runEpoch,session:se};
    sceneCtx={romance:x,who:id,lines:[{who:'npc',name:id,text:'这里倒清静。'},{who:'me',text:'嫔妾也这么觉得。'}],meta:{where:'御花园'}};
    phase='EVENT_CHOICE';
    let got;toast=()=>{};callModel=async(msg,opts)=>{got={data:JSON.parse(msg),system:opts.messages[0].content};return JSON.stringify({reply:'王爷，我也喜欢这里。'})};
    Game.renderSceneOpts([]);`);
  assert.equal(run('se.p.role'),'prince');
  assert.equal(run('sceneAddress(id).mySelf'),'我');
  assert.equal(run('miaoyanAddress(id,se.p).我自称'),'我');
  assert.match(run('miaoyanAddress(id,se.p).当面礼数'),/不沿用对皇帝的嫔妾、臣妾/);
  await run("Game.makeMiaoyan('拟一句')");
  assert.equal(get('#chatInput').value,'王爷，我也喜欢这里。');
  assert.equal(run('got.data.称谓.我自称'),'我');
  assert.match(run('got.system'),/历史台词.*不得覆盖本轮礼数/);
  const m=run('M.messages(R.context(state,id,"我也这么觉得。","face",se))');
  const data=JSON.parse(m[1].content);
  assert.equal(data.player.playerSelf,'我');
  assert.equal(data.player.speakerSelf,'本王');
  assert.match(m[0].content,/不把玩家自称理解成自报位号/);
  assert.match(m[0].content,/继续自然接话/);
});

test('发送失败后修改草稿，旧未确认气泡可替换而不入实录',()=>{
  const {run}=game();
  run(`const holder={},rows=[];Game.scrollChatEnd=()=>{};
    document.createElement=()=>({textContent:'',setAttribute(){},remove(){this.removed=true}});
    Game.bubble=(who,name,text)=>{const row={who,text,querySelector(){return {appendChild(v){row.status=v}}},remove(){row.removed=true}};rows.push(row);return row;};
    const first=Game.beginPlayerDelivery(holder,'前一句');Game.finishPlayerDelivery(holder,first,false);
    const second=Game.beginPlayerDelivery(holder,'改过的话');`);
  assert.equal(run('rows.length'),2);assert.equal(run('rows[0].removed'),true);
  assert.equal(run('rows[1].status.textContent'),'等待回复…');
  run('Game.finishPlayerDelivery(holder,second,true)');
  assert.equal(run('rows[1].status.removed'),true);
  assert.equal(run('holder.pendingPlayerBubble'),undefined);
});

test('普通调侃被误判成互许或审核拒绝后仍自然接话，不擅自确立关系、结算礼物或通书',async()=>{
  for(const mode of ['invalid','rejected','talk']){
    const {run}=game();
    run(`const se=open(),id=se.id,words='王爷这话，是说我们有缘吗？';
      const c=R.context(state,id,words,'face',se),before=se.p.stage,bag=JSON.stringify(state.inventory),seq=state.romance.seq;
      const responses=[];let calls=0;
      storyInk=()=>({id:++calls});
      callModel=async(_,opts)=>{
        const d=JSON.parse(opts.messages.at(-1).content);responses.push(d);
        if(d.proposal)return JSON.stringify({...d.format,verdict:${JSON.stringify(mode)}==='talk'?'talk':'rejected'});
        if(Object.keys(d.format||{}).length===3)return JSON.stringify({...d.format,say:'你倒很会说笑。'});
        if(d.previous)return JSON.stringify({who:id,id:c.key,step:'互许'});
        return JSON.stringify({...d.format,step:${JSON.stringify(mode)}==='invalid'?'mutual':'friend',you:'yes',he:'yes',basis:words,
          say:'你倒很会说笑。',reply:'你倒很会说笑。'});
      };
      const rec=[];`);
    assert.ok(await run('M.turn(c,new AbortController().signal,rec).then(v=>v&&v.r.step==="talk"&&v.r.say==="你倒很会说笑。"&&R.commit(c,v.r,v.audit))'),mode);
    assert.equal(run('se.p.stage'),run('before'));
    assert.equal(run('JSON.stringify(state.inventory)'),run('bag'));
    assert.equal(run('state.romance.seq'),run('seq')+1);
    assert.equal(run('se.p.memories.at(-1).review'),undefined);
    assert.equal(run('se.p.memories.at(-1).gift'),'none');
    assert.equal(run('se.p.memories.at(-1).visit'),'none');
    assert.equal(run('se.p.memories.at(-1).mail'),'none');
    assert.equal(run('rec.length'),mode==='talk'?2:1);
  }
});
test('宗亲档案用与皇帝一致的四栏、折叠键与逐旬记录，保留私约接口和知情边界',()=>{
  const {run}=game();
  assert.ok(run('const se=open(),id=se.id;conversation(se,"talk",{say:"天色倒好，今儿不妨多走一会。",reply:"天色倒好，今儿不妨多走一会。"},"这里真清静。");'));
  const html=run('UI.sheetNpcDetail(id)');
  for(const section of ['overview','tastes','activity','mind'])assert.match(html,new RegExp('data-section="'+section+'"'));
  assert.match(html,/npc-detail-bond/);assert.match(html,/npc-timeline/);assert.match(html,/查看完整记录/);assert.match(html,/他近来/);assert.match(html,/他对你/);
  assert.match(html,/data-private="letter"/);assert.match(run('UI.sheetNpcFullActivity(id)'),/今儿不妨多走一会/);
  run('UI.npcDetailOpen.set(id+"|activity",true)');
  assert.match(run('UI.sheetNpcDetail(id)'),/data-section="activity"[^>]*open/);
});

test('王爷侍卫收尾采用共通结算与继续按钮，已入账往来不重复结算',()=>{
  const {run,get}=game();
  run(`const se=open(),id=se.id;
    conversation(se,"talk",{},"只是来走走。");
    sceneCtx={romance:{owner:state,turn:state.turn,epoch:runEpoch,session:se},who:id,lines:[]};
    phase='EVENT_CHOICE';const before=JSON.stringify(state),bubbles=[];
    Game.bubble=(who,name,text)=>bubbles.push({who,text});Game.scrollChatEnd=()=>{};
    syncActionState=()=>{};saveActionProgress=()=>true;Game.showCourtEnding=()=>false;
    Game.leavePlace=()=>{};Game.backHome=()=>{};UI.goHome=()=>{};UI.syncGlobalBar=()=>{};
    Game.sceneEnd();`);
  assert.equal(run('bubbles.length'),1);
  assert.equal(run('bubbles[0].who'),'sys');
  assert.match(run('bubbles[0].text'),/本次对话已记入宫谱.*当前关系：初识/);
  assert.equal(get('#chatOpts').innerHTML,run('Game.dialogueContinue()'));
  assert.equal(run('JSON.stringify(state)'),run('before'));
  run('RomanceTalk.render()');
  assert.equal(get('#chatOpts').innerHTML,run('Game.dialogueContinue()'));
  run('Game.sceneDone()');
  assert.equal(run('sceneCtx'),null);assert.equal(run('phase'),'FOCUS_SELECT');
  assert.equal(run('JSON.stringify(state)'),run('before'));
});

test('王爷侍卫收尾按当次会面汇总赠物/通书/邀约，说明原委结束也走结算继续',()=>{
  const {run,get}=game();
  run(`const se=open(),id=se.id;
    conversation(se,"friend",{mail:"open",say:"往后可托人递信。",reply:"往后可托人递信。"},"往后可否通书？");
    sceneCtx={romance:{owner:state,turn:state.turn,epoch:runEpoch,session:se},who:id,lines:[]};
    phase='EVENT_CHOICE';const bubbles=[];
    Game.bubble=(who,name,text)=>bubbles.push({who,text});Game.scrollChatEnd=()=>{};
    syncActionState=()=>{};saveActionProgress=()=>true;Game.showCourtEnding=()=>false;
    Game.leavePlace=()=>{};Game.backHome=()=>{};UI.goHome=()=>{};UI.syncGlobalBar=()=>{};
    Game.sceneEnd();`);
  assert.match(run('bubbles[0].text'),/本次对话已记入宫谱.*当前关系：初识 → 相熟.*已约好通书/);
  assert.equal(get('#chatOpts').innerHTML,run('Game.dialogueContinue()'));
  run(`sceneCtx={romance:{owner:state,turn:state.turn,epoch:runEpoch,trace:{},done:true},who:'皇帝',lines:[]};
    phase='EVENT_CHOICE';bubbles.length=0;Game.sceneEnd();`);
  assert.match(run('bubbles[0].text'),/本次说明已记入「布局 · 暗流账」/);
  assert.equal(get('#chatOpts').innerHTML,run('Game.dialogueContinue()'));
  run('Game.sceneDone()');
  assert.equal(run('sceneCtx'),null);assert.equal(run('phase'),'FOCUS_SELECT');
});
