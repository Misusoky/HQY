import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=process.env.HQY_FAN_SOURCE||new URL('../js/fan-story.js',import.meta.url);
function fixture(){
const g=vm.createContext({console,document:{addEventListener(){},documentElement:{dataset:{}}},location:{search:''},window:{addEventListener(){}},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
for(const f of ['content','rules','storage','ui','game']) vm.runInContext(readFileSync('js/'+f+'.js','utf8'),g);
vm.runInContext(readFileSync(source,'utf8'),g);
const t=x=>vm.runInContext(x,g);
t(`crRollAttrs();state=buildOpeningWorld({name:'段清如',rank:'嫔',attributes:cr.attrs,skills:{}}).state;
state.npcs={'晨后':{name:'晨后',rank:'皇后',known:true},'何贵妃':{rank:'贵妃',known:true},'曹贵人':{name:'曹贵人',realName:'曹绮',rank:'贵人',known:true},'秦才人':{rank:'才人',known:true},'朱嫔':{rank:'嫔',known:true},'黄美人':{rank:'美人',known:true},'孟常在':{rank:'常在',known:true}};
for(const n of Object.values(state.npcs)){n.rank=normalizeNpcRank(n.rank);n.fear=80;n.attention=80;n.arc='旧识';}\nstate.relationships={'皇帝':{type:'宠爱',value:90},'何贵妃':{type:'仇恨',value:30},'曹贵人':{type:'好感',value:24},'秦才人':{type:'好感',value:90}};
state.factions=[{name:'东阁',leader:'何贵妃',members:['孟常在'],attitude:'敌对',power:81,notes:[]},{name:'小阁',leader:'朱嫔',members:['黄美人'],attitude:'观望',power:70,notes:[]},{name:'本宫',leader:'段清如',members:['秦才人'],attitude:'盟友',power:51,player:true,notes:[]}];
state.heirs=[{id:'h1',name:'承辉',gender:'皇子',age:5,mother:'何贵妃',raisedBy:'晨后'},{id:'h2',name:'良音',gender:'皇女',age:3,mother:'曹贵人',raisedBy:'晨后'}];
startMainLine('fan',true);state.mainLine.rankBase=0;state.protagonist.attributes.忌惮=100;
const F=(k,a,id)=>FanScroll[a](state,k,id);
`);
return t}
const H=(t,n,a,c)=>t('F('+n+','+JSON.stringify(a)+','+JSON.stringify(c)+')');
function step(t,k,c){const first=H(t,k,'begin');assert.equal(first.ok,true,first.reason); const result=H(t,k,'resolve',c);assert.equal(result.ok,true,k+' '+c+' '+result.reason+' '+JSON.stringify(H(t,k,'inspect')));assert.equal(!!result.proof,true);}
test("五折可逐步办完；跨读档维持初始演员，更新称呼，宫权与皇嗣实际落账",()=>{
  const a=fixture();const unchanged=a('JSON.stringify(state)');assert.equal(H(a,1,'inspect').available,true);assert.equal(unchanged,a('JSON.stringify(state)'));
step(a,1,'support:曹贵人');assert.equal(H(a,1,'resolve','support:曹贵人').ok,false);a("state.mainLine.stage=2;state=normalizeState(JSON.parse(JSON.stringify(state)));state.npcs['曹贵人'].rank='昭仪';state.npcs['曹贵人'].lifeArc={rankChanged:true}");
step(a,2,'watch');assert.equal(a('state.factions.find(x=>x.name==="东阁").supplyChannelLost'),true);a('state.mainLine.stage=3');step(a,3,'stand:秦才人');
a('state.mainLine.stage=4;state.palaceOffice={suspended:false}');assert.equal(H(a,4,'begin').ok,true);assert.match(H(a,4,'inspect').body,/曹昭仪/);assert.doesNotMatch(H(a,4,'inspect').body,/母妃/);
assert.equal(H(a,4,'resolve','hear').ok,true);assert.match(H(a,4,'inspect').body,/母妃/);assert.equal(a("state.heirs.find(x=>x.id==='h2').raisedBy"),'曹贵人');assert.equal(a('state.palaceOffice.suspended'),true);
assert.equal(H(a,4,'resolve','concede').ok,true);assert.equal(a('state.palaceOffice.suspended'),false);
a("state.mainLine.stage=5;state.protagonist.rank='妃';state.factions.find(x=>x.name==='东阁').attitude='观望'");step(a,5,'take');assert.equal(a("state.heirs.find(x=>x.id==='h1').raisedBy"),'段清如');
});

test("原敌退场：当前经手人可入场，不篡改旧人身份和旧事",()=>{
  const b=fixture();step(b,1,'support:曹贵人');b("state.mainLine.stage=2;state.npcs['何贵妃'].dead=true");const view=H(b,2,'begin');assert.equal(view.ok,true,view.reason);assert.match(view.view.body,/朱嫔/);assert.doesNotMatch(view.view.body,/何贵妃/);assert.equal(H(b,2,'resolve','guard').ok,true);assert.equal(b('state.mainLine.fanScroll.cast.firstRival'),'何贵妃');assert.equal(b('state.mainLine.fanScroll.chapters[2].actors.opponent'),'朱嫔');
});

test("皇子在条件提出后离场：不补人、不继续记禁见，不报错",()=>{
  const d=fixture();step(d,1,'support:曹贵人');d('state.mainLine.stage=2');step(d,2,'watch');d('state.mainLine.stage=3');step(d,3,'stand:秦才人');d('state.mainLine.stage=4');assert.equal(H(d,4,'begin').ok,true);assert.equal(H(d,4,'resolve','hear').ok,true);d("state.heirs=state.heirs.filter(x=>x.id!=='h1')");assert.doesNotMatch(H(d,4,'inspect').body,/承辉/);assert.equal(H(d,4,'resolve','concede').ok,true);assert.equal(d('state.mainLine.fanScroll.facts.noPrivateVisit'),undefined);
});

test("无子女的档可走通；真盟友不强行倒戈，实际取得份例核查权",()=>{
  const e=fixture();e("state.heirs=[];state.factions.find(x=>x.name==='本宫').members.push('曹贵人')");step(e,1,'support:曹贵人');e('state.mainLine.stage=2');step(e,2,'guard');e('state.mainLine.stage=3');step(e,3,'stand:秦才人');e('state.mainLine.stage=4;delete state.palaceOffice');assert.equal(H(e,4,'begin').ok,true);assert.equal(H(e,4,'resolve','hear').ok,true);assert.doesNotMatch(H(e,4,'inspect').body,/母妃|女儿/);assert.equal(H(e,4,'resolve','appeal').ok,true);assert.equal(e('state.palaceOffice.suspended'),false);
});

test("数值不足不开卷；旧档不重播，和亲不受影响",()=>{
  const old=fixture();old("state.protagonist.attributes.忌惮=29");assert.equal(H(old,1,'begin').ok,false);old("state.protagonist.attributes.忌惮=100;state.mainLine.stage=4;state.mainLine.fanScroll={cast:{ally:'旧记'}}");assert.match(H(old,1,'inspect').body,/未留下本场实录/);assert.equal(H(old,4,'begin').ok,true);old("state.openingRoute={id:'heqin'}");assert.equal(H(old,4,'begin').ok,false);
});

