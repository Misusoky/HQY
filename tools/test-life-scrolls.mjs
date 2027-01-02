import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function fixture(){
 const env=vm.createContext({console,state:null,history:[]});
 for(const name of ['content','rules','life-endings','life-ending-ui'])vm.runInContext(readFileSync('js/'+name+'.js','utf8'),env);
 const E=vm.runInContext('LifeEndings',env);
 env.state={turn:48,protagonist:{name:'陆青蘅',rank:'答应',attributes:{忌惮:22},skills:{}},npcs:{皇帝:{rank:'皇帝',realName:'萧琮'}},world:{emperor:{name:'萧琮'}},relationships:{皇帝:{type:'宠爱',value:60}},emperor:{intimacy:70},heirs:[],rankProg:{},inventory:[]};
 return {E,s:env.state,env};
}
for(const wish of ['tong','an','fan'])test(wish+' 心愿不限制后续结局',()=>{
 const {E,s}=fixture();s.mainLine={id:wish};assert.deepEqual([...E.available(s)],['together']);
 s.emperor.intimacy=69;assert.ok(!E.eligible(s,'together'));s.emperor.intimacy=70;s.turn=47;assert.ok(!E.eligible(s,'together'));
 s.turn=48;s.relationships.皇帝.value=59;assert.ok(!E.eligible(s,'together'));s.relationships.皇帝.value=60;assert.ok(E.eligible(s,'together'));
 s.protagonist.rank='皇后';assert.ok(E.eligible(s,'phoenix'));
 s.npcs.皇帝.alive=false;assert.ok(!E.eligible(s,'together'));assert.ok(E.eligible(s,'phoenix'));
});
test('在世子女的条件均须同一人，死亡后不误达成',()=>{
 const {E,s}=fixture();const a={name:'琬儿',mother:s.protagonist.name,age:3,依赖:60,学识:59,growth:{parentVisits:3}},b={...a,name:'昭儿',学识:70,依赖:59};
 s.heirs=[a,b];assert.ok(!E.eligible(s,'mother'));a.礼仪=60;assert.ok(E.eligible(s,'mother'));a.dead=true;assert.ok(!E.eligible(s,'mother'));
 b.依赖=60;assert.ok(E.eligible(s,'mother'));
});
test('满足多个结局、读提示不封档、条件失去后重新达到会亮红点',()=>{
 const {E,s}=fixture();s.turn=72;assert.deepEqual([...E.available(s)],['together','quiet']);
 E.sync(s);assert.ok(E.unread(s));E.read(s);assert.ok(!E.unread(s));assert.equal(s.butterflyEnd,undefined);
 s.palaceOffice={name:'份例核查'};E.sync(s);assert.ok(!E.eligible(s,'quiet'));delete s.palaceOffice;assert.ok(E.unread(s));
 s.npcLife={downfall:{cold:true}};assert.deepEqual([...E.available(s)],['cold']);
});
test('封存卡保留真实数值事实且以后不再重写；旧章节不干涉结局',()=>{
 const {E,s}=fixture();s.lifeScroll={stories:[{status:'done',kind:'gate',scenes:[{result:'故事占位'}]}],seenEndings:['together']};
 E.sync(s);assert.ok(!E.unread(s));s.butterflyEnd={id:'together'};const card=E.sealCard(s);
 assert.equal(card.name,s.protagonist.name);assert.equal(card.title,'白首同心');assert.doesNotMatch(card.biography,/故事占位|绘卷/);
 s.protagonist.name='新名字';assert.equal(E.sealCard(s),card);assert.ok(!E.eligible(s,'together'));
});

test('绘卷列出每个结局的达成条件，特殊结局不提前出现',()=>{
 const {E,s,env}=fixture();
 const ui=vm.runInContext('LifeEndingUI',env);
 s.mainLine={id:'fan'}; s.turn=1;s.emperor.intimacy=0;
 let html=ui.directory(s);
 assert.doesNotMatch(html,/可选择结局，也可以继续游玩|失势冷宫|弑君|红颜早逝|选择此结局/);
 for(const name of ['凤仪天下','白首同心','母凭子贵','深宫自守','山水知音','灯下有约','各自珍重'])
   assert.match(html,new RegExp(name+'<\\/strong><span>未达成'));
 assert.match(html,/入宫满3年（现1旬）/);assert.match(html,/与帝的知心到70（现0）/);
 assert.equal(ui.palace(s),'');
 s.turn=72;s.emperor.intimacy=70;
 html=ui.directory(s);
 assert.match(html,/白首同心<\/strong><span>已达成/);assert.match(html,/深宫自守<\/strong><span>已达成/);
 assert.match(html,/✓ 入宫满3年/);assert.match(html,/选择此结局/);
 assert.ok(html.indexOf('白首同心')<html.indexOf('凤仪天下'),'已达成排在未达成前面');
 assert.match(ui.palace(s),/白首同心/);
 s.npcLife={downfall:{cold:true}};
 html=ui.directory(s);
 assert.match(html,/失势冷宫<\/strong><span>已达成/);assert.doesNotMatch(html,/凤仪天下|白首同心/);
});

function awardFixture(cache=new Map()){
 const {env,s}=fixture();
 env.toast=()=>{};
 env.localStorage={getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)};
 for(const name of ['achievements','wardrobe'])vm.runInContext(readFileSync('js/'+name+'.js','utf8'),env);
 const awards=vm.runInContext('Achievements',env),wardrobe=vm.runInContext('Wardrobe',env);
 s.protagonist.points=0;
 const save=()=>awards.save(()=>cache.set('current',JSON.stringify(s)));
 env.phase='FOCUS_SELECT';env.saveActionProgress=()=>{save();return true};env.SV={cur:'saved'};
 return {awards,wardrobe,s,env,save};
}
test('成就解锁和手动领奖分开，回档、删档、新档与刷新不重复发放',()=>{
 const cache=new Map(),{awards,s,save}=awardFixture(cache);
 s.relationships.皇帝.value=100;s.emperor.intimacy=99;save();
 assert.equal(awards.list().length,0);
 s.emperor.intimacy=100;
 assert.throws(()=>awards.save(()=>{throw Error('quota')}));
 assert.equal(s.protagonist.points,0);assert.equal(awards.list().length,0);
 save();save();assert.equal(JSON.parse(cache.get('current')).protagonist.points,0);
 assert.equal(awards.list()[0].pending,10);assert.equal(awards.claim('heart'),true);
 assert.equal(awards.claim('heart'),false);assert.equal(JSON.parse(cache.get('current')).protagonist.points,10);
 cache.delete('current');
 const next=awardFixture(cache);
 next.s.relationships.皇帝.value=100;next.s.emperor.intimacy=100;next.save();
 assert.equal(next.s.protagonist.points,0);assert.equal(next.awards.list()[0].name,'一心人');
});
test('成就仅展示已得，结怨认同一人，限定下装跨档且不自动换装',()=>{
 const cache=new Map(),{env,s,save,awards,wardrobe}=awardFixture(cache);
 const body={};env.document={getElementById:()=>body};
 vm.runInContext('LifeEndingUI.tab(true)',env);
 assert.doesNotMatch(body.innerHTML,/一心人|六宫执印|玉兰裙|积分/);
 s.npcs.甲={rank:'嫔'};s.npcs.乙={rank:'贵人'};s.relationships.甲=-20;save();
 s.relationships.乙=80;save();assert.equal(awards.list().length,0);
 s.relationships.甲=80;save();assert.equal(awards.list()[0].name,'敌手成知己');
 s.protagonist.rank='皇后';s.feastOffice={holder:'主控'};s.palaceOffice={suspended:true};save();
 assert.equal(wardrobe.unlocked('biShui'),false);assert.equal(wardrobe.unlocked('jinXia'),false);
 s.scrollProgress.lowStart=true;s.palaceOffice.suspended=false;save();
 const next=awardFixture(cache);
 assert.ok(next.wardrobe.unlocked('biShui')&&next.wardrobe.unlocked('jinXia'));
 assert.equal(s.dressLayers,undefined);assert.equal(s.protagonist.points,0);assert.equal(awards.list().find(x=>x.id==='friend').pending,10);
 vm.runInContext('LifeEndingUI.tab(true)',env);
 assert.match(body.innerHTML,/六宫执印/);assert.doesNotMatch(body.innerHTML,/一心人/);
});
test('晋位首饰按品去重，三名在世子女、三夜和两项结构化结果独立结算',()=>{
 const {env,s,awards,save}=awardFixture();
 s.inventory=vm.runInContext("Object.values(RANK_GIFTS).filter(g=>g.hair&&g.grade!=='从九品').slice(0,5).map(g=>rankOrnament(g,'晋位'))",env);
 const last=s.inventory.pop();s.inventory.push(s.inventory[0]);
 s.heirs=['安','宁','乐'].map(name=>({name,mother:s.protagonist.name,依赖:100}));
 s.heirs[0].dead=true;s.scrollProgress={nights:2,demoted:true};save();
 assert.equal(awards.list().length,0);
 s.inventory.push(last);s.heirs[0].dead=false;
 Object.assign(s.scrollProgress,{nights:3,restored:true,exposed:true});save();
 assert.equal(awards.list().length,5);assert.equal(s.protagonist.points,0);assert.equal(awards.list().reduce((n,x)=>n+x.pending,0),50);
});

test('绘卷两侧切换时只有当前页使用朱底、浅字和分类结纹',()=>{
 const {env}=awardFixture(),body={};
 env.document={getElementById:()=>body};env.UI={markHtml:x=>x};
 for(const awards of [false,true,false]){
   vm.runInContext('LifeEndingUI.tab('+awards+')',env);
   const tabs=body.innerHTML.split('</div>')[0];
   assert.match(tabs,/class="scroll-tabs"/);
   assert.doesNotMatch(tabs,/btn-paper|btn-primary/);
   assert.deepEqual([...tabs.matchAll(/aria-pressed="(true|false)"[^>]*>([^<]+)/g)].map(m=>m.slice(1)),
     [[String(!awards),'进度'],[String(awards),'成就']]);
   assert.match(body.innerHTML,awards?/你尚未获得成就/:/入宫心愿/);
 }
 const css=readFileSync('css/game.css','utf8');
 const selected='#fanScrollDialog .scroll-tabs button[aria-pressed="true"]';
 assert.match(css.split(selected+'{')[1].split('}')[0],/color:#fff8e8;background:#842f2a/);
 assert.match(css.split(selected+'::after{')[1].split('}')[0],/var\(--selected-menu-mark\)/);
 assert.match(css,/#fanScrollDialog\{--selected-menu-mark:url\('.*knot.svg'/);
});
test('异机导入不授予染色，预览、复原、穿着与订单一致，已解锁保留原装',()=>{
 for(const id of ['biShui','jinXia']){
   const {wardrobe:w,s}=awardFixture();
   s.dressLayers={top:'haitang',skirt:id,hair:'original'};
   s.wardrobeOwned=[id,'wardrobe-041'];s.wardrobeOrders=[{id,due:1}];
   assert.equal(w.layers(s).skirt,'brocade');assert.equal(w.worn(s)[1].id,'brocade');
   assert.ok(!w.owned(s).has(id));assert.equal(w.deliver(s).length,0);
   const unlocked=structuredClone(s);
   w.restore(s);assert.equal(s.dressLayers.skirt,'brocade');assert.equal(s.dressLayers.hair,'original');
   assert.deepEqual([...s.wardrobeOwned],['wardrobe-041']);
   s.dressLayers.skirt='wardrobe-041';assert.equal(w.layers(s).skirt,'wardrobe-041');
   const local=awardFixture(new Map([['hqy.scroll.awards.v1',JSON.stringify({[w.dyes[id].award]:true})]]));
   local.wardrobe.restore(unlocked);
   assert.equal(local.wardrobe.layers(unlocked).skirt,id);assert.equal(local.wardrobe.worn(unlocked)[1].id,id);
 }
});

test('新增回执覆盖各类成就，旧档记录不重放，保存失败回滚，五次落幕不改积分',()=>{
 const cache=new Map(),{s,save,awards:a}=awardFixture(cache);
 s.socialVisits=[{turn:2,who:'甲',kind:'tea',status:'attended',from:'npc'},{turn:3,who:'乙',kind:'garden',status:'attended',from:'player'}];
 s.layoutResults=[{status:'success',evidenceCount:2}];
 s.heirs=['皇子','皇女'].map(gender=>({gender,name:gender,mother:s.protagonist.name}));
 s.bedchamber={log:[1,2,3].map(turn=>({turn,kind:'me'}))};
 s.openingRoute={id:'heqin'};s.relationships.皇帝.value=110;
 save();assert.equal(a.list().length,0);
 const results={
   demotion:[true],promotion:[{steps:2,aid:true,favor:15,high:true,back:true}],
   night:[{turn:3,kind:'me',intent:'strive',paid:false,favor:0},{kind:'npc',paid:true},{kind:'alone',intent:'avoid'}],
   visit:[{from:'npc',status:'missed'},{from:'player',status:'missed'},
     {turn:3,who:'甲',kind:'home',from:'player',status:'attended',served:['一','二','三','四']}],
   birth:[{}],family:[{request:true,late:true,garden:true}],lesson:[{master:true,both:true}],
   audit:[{due:4},{due:null}],case:['peace'],attack:[{status:'success',purpose:'bond',loss:3,evidenceCount:1},{status:'exposed'}],
   defend:[{status:'success',aid:['甲']},{status:'success',aid:[],evidence:['乙']},{status:'withdrawn'}],
   spy:['leverage','unproven'],exposure:['甲'],reward:[{cost:50,left:0,bond:100}],gift:[1],rival:['甲'],
   practice:[{go:true,silk:true,solved:'画',self:true,master:true},{solved:'歌'}],
   test:[{win:true,val:30,dc:31},{win:false,val:32,dc:31}],market:[{stock:0,silver:1000}],shop:[0],
   tailor:[{gala:true,parts:new Set(['top','skirt'])}]
 };
 s.socialVisits.push(results.visit[2]);
 function replay(){for(const [kind,items] of Object.entries(results))for(const item of items)a.record(s,kind,item)}
 replay();replay();
 assert.throws(()=>a.save(()=>{throw Error('quota')}));
 assert.equal(s.protagonist.points,0);assert.equal(a.list().length,0);
 save();replay();save();
 assert.equal(a.list().length,45);assert.equal(s.protagonist.points,0);assert.equal(a.list().reduce((n,x)=>n+x.pending,0),90);
 for(const id of ['phoenix','quiet','together','mother','cold']){
   const next=awardFixture(cache);
   next.awards.record(next.s,'ending',id);next.s.butterflyEnd={id};next.save();
   assert.equal(next.s.protagonist.points,0);
 }
 assert.equal(a.list().length,50);assert.equal(a.list().filter(x=>x.reward==='落幕留念').length,5);
 const imported=awardFixture();imported.s.butterflyEnd={id:'cold'};imported.save();
 assert.equal(imported.awards.list().length,0);
});
function roomFixture(){
 const cache=new Map(),nodes=new Map();
 function get(id){
   if(!nodes.has(id))nodes.set(id,{classList:{contains:()=>false,add(){},remove(){}},focus(){},style:{}});
   return nodes.get(id);
 }
 const ctx=vm.createContext({console,window:{addEventListener(){}},navigator:{},location:{search:''},
   document:{getElementById:get,querySelector:get,querySelectorAll:()=>[],documentElement:{dataset:{}},addEventListener(){}},
   setTimeout(){},clearTimeout(){},queueMicrotask(){},localStorage:{getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)}});
 for(const file of ['content','rules','wardrobe','social-visits','storage','model','ui','life-endings','achievements','life-ending-ui','game'])
   vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file});
 const run=code=>vm.runInContext(code,ctx);
 run(`state=normalizeState(buildOpeningWorld({name:'秦云',age:19,rank:'正九品采女',family:'官宦之家',origin:'京师',attributes:{体质:60,忌惮:12,才华:60,外貌:60},skills:{},silver:50,emperorPersona:EMP_PRESETS[1].text}).state);
   phase='FOCUS_SELECT';delete state.tutorialOpening;state.turn=4;state.protagonist.silver=50;state.protagonist.points=0;
   var maid=servantRows().find(r=>r.sv.role==='maid').id;setServantAffinity(maid,72);
   UI.updateStatusbar=UI.renderSheet=UI.flashDeltas=UI.syncFestivalBadge=toast=()=>{};
   UI.openNativePopup=d=>d.open=true;UI.markHtml=x=>x;
   const original=JSON.stringify(state);
`);
 return {run,cache,body:get('fanScrollBody')};
}
test('宫人赏银 → 当前档 → 房间绘卷 → 成就，重读旧档不补发',()=>{
 const {run,cache,body}=roomFixture();
 run('Game.servantReward(maid,50);saveActionProgress();LifeEndingUI.open()');
 assert.match(body.innerHTML,/入宫心愿/);
 run('LifeEndingUI.tab(true)');
 assert.match(body.innerHTML,/手比库门宽/);assert.match(body.innerHTML,/银子暖人心/);
 assert.match(body.innerHTML,/主子比我穷/);assert.doesNotMatch(body.innerHTML,/冷月照归途|纸上有刀/);
 assert.equal(JSON.parse(cache.get('sgd_current')).state.protagonist.points,0);
 assert.match(body.innerHTML,/领取 2 积分/);
 run("LifeEndingUI.claim('fifty');LifeEndingUI.claim('last');LifeEndingUI.claim('loyal')");
 assert.equal(JSON.parse(cache.get('sgd_current')).state.protagonist.points,6);
 assert.match(body.innerHTML,/已领取/);assert.doesNotMatch(body.innerHTML,/领取 2 积分/);
 run('state=JSON.parse(original);Game.servantReward(maid,50);saveActionProgress()');
 assert.equal(run('state.protagonist.points'),0);
 // 交游的失约必须由能收帖的在册妃嫔触发。赏银仍给原来的贴身宫女。
 run(`const guest=Object.keys(state.npcs).find(id=>npcLifeEligible(id)&&rankTitleOf(state.npcs[id].rank)!=='皇后');
   unlockNpc(guest,'初识');
   state.socialVisits=[{turn:4,who:guest,kind:'home',from:'npc',status:'offered'}];
   SocialVisits.expire(state);saveActionProgress();`);
 assert.equal(run('state.protagonist.points'),0);
 run(`state.socialVisits[0].status='booked';SocialVisits.expire(state);saveActionProgress();LifeEndingUI.tab(true)`);
 assert.doesNotMatch(body.innerHTML,/空等一旬/);
 assert.equal(run('state.protagonist.points'),0);
 run("state.socialVisits[0].from='player';state.socialVisits[0].status='booked';SocialVisits.expire(state);saveActionProgress();LifeEndingUI.tab(true)");
 assert.match(body.innerHTML,/主人去哪了/);
});
test('赏银后好感79不触发，80触发，超过80不重发',()=>{
 const {run,body}=roomFixture();
 run('setServantAffinity(maid,77);Game.servantReward(maid,5);saveActionProgress();LifeEndingUI.open();LifeEndingUI.tab(true)');
 assert.equal(run('servantAffinity(maid)'),79);
 assert.doesNotMatch(body.innerHTML,/银子暖人心/);
 run('state.turn++;setServantAffinity(maid,78);Game.servantReward(maid,5);saveActionProgress();LifeEndingUI.tab(true)');
 assert.equal(run('servantAffinity(maid)'),80);
 assert.match(body.innerHTML,/银子暖人心/);
 run('state.turn++;Game.servantReward(maid,5);saveActionProgress()');
 assert.equal(run('state.protagonist.points'),0);
 run("LifeEndingUI.claim('loyal');LifeEndingUI.claim('loyal')");
 assert.equal(run('state.protagonist.points'),2);
});
test('已撤下的九项旧记录不展示、不再发分，也不扣回旧奖励',()=>{
 const removed=['quietNight','stood','tour','go','silk','brush','song','sellout','foreign'];
 const cache=new Map([['hqy.scroll.awards.v1',JSON.stringify(Object.fromEntries(removed.map(id=>[id,2])))]]);
 const {s,save,awards:a}=awardFixture(cache);
 s.protagonist.points=18;save();assert.equal(a.list().length,0);
 assert.equal(s.protagonist.points,18);
 const fresh=awardFixture();
 fresh.s.bedchamber={log:[]};fresh.s.openingRoute={id:'heqin'};fresh.s.relationships.皇帝.value=110;
 fresh.s.socialVisits=['home','tea','garden'].map((kind,turn)=>({kind,turn,status:'attended',from:'player',who:'甲'}));
 for(const [kind,r] of [['night',{kind:'alone',intent:'avoid'}],['night',{kind:'me',favor:2}],['visit',{status:'missed',from:'npc'}],
   ['visit',fresh.s.socialVisits[2]],['practice',{go:true,silk:true,solved:'画'}],['practice',{solved:'歌'}],['market',{stock:0,silver:5}]])
   fresh.awards.record(fresh.s,kind,r);
 fresh.save();assert.equal(fresh.awards.list().length,0);assert.equal(fresh.s.protagonist.points,0);
});

test('新成就未领取跨档共享，旧版奖励不重领，失败时保留待领取',()=>{
 const cache=new Map([['hqy.scroll.awards.v1',JSON.stringify({friend:10,seal:'锦霞牡丹裙'})]]);
 const first=awardFixture(cache);first.s.relationships.皇帝.value=100;first.s.emperor.intimacy=100;first.save();
 assert.equal(first.s.protagonist.points,0);assert.equal(first.awards.list().find(x=>x.id==='heart').pending,10);
 const next=awardFixture(cache);next.env.saveActionProgress=()=>false;
 assert.equal(next.awards.claim('heart'),false);assert.equal(next.s.protagonist.points,0);
 assert.equal(next.awards.list().find(x=>x.id==='heart').pending,10);
 next.env.saveActionProgress=()=>{next.save();return true};
 assert.equal(next.awards.claim('friend'),false);assert.equal(next.awards.claim('seal'),false);
 assert.equal(next.awards.claim('heart'),true);assert.equal(next.s.protagonist.points,10);
 assert.equal(awardFixture(cache).awards.claim('heart'),false);
});
test('半透明成就提醒持续七秒，点查看直接进入成就页并停止排队',()=>{
 const {awards,s,env,save}=awardFixture();
 const nodes=new Map(),timers=new Map();let next=0;
 function el(id){
   if(!nodes.has(id)){
     const classes=new Set();
     nodes.set(id,{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)}});
   }
   return nodes.get(id);
 }
 env.document={getElementById:el,querySelector:()=>null};
 env.setTimeout=(fn,ms)=>{timers.set(++next,{fn,ms});return next};
 env.clearTimeout=id=>timers.delete(id);
 env.Game={_questOpen:false};env.UI={openNativePopup:d=>d.open=true,markHtml:x=>x,syncFestivalBadge(){}};
 el('fanScrollTitle').focus=()=>{};
 awards.record(s,'reward',{cost:50,left:0,bond:80});save();
 assert.equal(el('achievementNoticeTitle').textContent,'达成成就：手比库门宽');
 assert.equal(el('achievementNotice').classList.contains('on'),true);
 assert.equal([...timers.values()][0].ms,7000);
 awards.view();assert.equal(el('achievementNotice').classList.contains('on'),false);
 assert.equal(el('fanScrollDialog').open,true);assert.equal(timers.size,0);
 assert.match(el('fanScrollBody').innerHTML,/成就.*[\s\S]+领取 2 积分/);
});

test('宫女不收普通交游帖，旧档误列的约定不能产生失约奖或扣宫人好感',()=>{
 const {run,body}=roomFixture();
 run(`const oldBond=servantAffinity(maid);
   state.socialVisits=[{turn:4,who:maid,kind:'home',from:'player',status:'booked',food:[]}];
   SocialVisits.normalize(state);SocialVisits.expire(state);saveActionProgress();
   LifeEndingUI.open();LifeEndingUI.tab(true)`);
 assert.equal(run('inviteCandidates().some(x=>x.id===maid)'),false);
 assert.equal(run('state.socialVisits[0].status'),'cancelled');
 assert.equal(run('servantAffinity(maid)'),run('oldBond'));
 assert.doesNotMatch(body.innerHTML,/主人去哪了/);
});
