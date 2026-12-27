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

test('绘卷只展示当前实际达成的结局，不提前泄露名称、条件及专属结局',()=>{
 const {E,s,env}=fixture();
 const ui=vm.runInContext('LifeEndingUI',env);
 s.mainLine={id:'fan'}; s.turn=1;s.emperor.intimacy=0;
 let html=ui.directory(s);
 assert.match(html,/尚未达成结局/);
 assert.doesNotMatch(html,/凤仪天下|白首同心|母凭子贵|深宫自守|失势冷宫|弑君|选择此结局|未达成<\//);
 assert.equal(ui.palace(s),'');
 s.turn=48;s.emperor.intimacy=70;
 html=ui.directory(s);
 assert.match(html,/白首同心/);assert.match(html,/选择此结局/);
 assert.doesNotMatch(html,/凤仪天下|母凭子贵|深宫自守|失势冷宫|弑君/);
 assert.match(ui.palace(s),/白首同心/);
});

function awardFixture(cache=new Map()){
 const {env,s}=fixture();
 env.toast=()=>{};
 env.localStorage={getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)};
 for(const name of ['achievements','wardrobe'])vm.runInContext(readFileSync('js/'+name+'.js','utf8'),env);
 const awards=vm.runInContext('Achievements',env),wardrobe=vm.runInContext('Wardrobe',env);
 s.protagonist.points=0;
 return {awards,wardrobe,s,env,save:()=>awards.save(()=>cache.set('current',JSON.stringify(s)))};
}
test('成就只在首次写入时发分，回档、删档、新档与刷新不重复发放',()=>{
 const cache=new Map(),{awards,s,save}=awardFixture(cache);
 s.relationships.皇帝.value=100;s.emperor.intimacy=99;save();
 assert.equal(awards.list().length,0);
 s.emperor.intimacy=100;
 assert.throws(()=>awards.save(()=>{throw Error('quota')}));
 assert.equal(s.protagonist.points,0);assert.equal(awards.list().length,0);
 save();save();assert.equal(JSON.parse(cache.get('current')).protagonist.points,10);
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
 assert.equal(s.dressLayers,undefined);assert.equal(s.protagonist.points,10);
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
 assert.equal(awards.list().length,5);assert.equal(s.protagonist.points,50);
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
