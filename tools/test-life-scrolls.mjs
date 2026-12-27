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
