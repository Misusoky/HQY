import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const silver=readFileSync(new URL('../js/rules.js',import.meta.url),'utf8').match(/^function roundSilver\([^\n]+/m)[0];
const scope=readFileSync(new URL('../js/storage.js',import.meta.url),'utf8');
function fixture(){
 const b=new Map([['sgd_slot_1','hand save'],['sgd_slot_auto','old auto']]);
 const ctx=vm.createContext({window:{addEventListener(){}},document:{documentElement:{dataset:{}},addEventListener(){}},phase:'FOCUS_SELECT',state:{turn:6,protagonist:{silver:10,attributes:{}}},history:[{turn:6,log:'操作结算'}],safePoint:{state:{turn:6,protagonist:{silver:20}},history:[]},
 removeCompletedPlotItems(){},syncPregRate(){},localStorage:{setItem:(k,v)=>b.set(k,v)},toast(){}});
 vm.runInContext(silver+'\n'+scope,ctx);
 return {b,run:code=>vm.runInContext(code,ctx)};
}
test('同一旬连续结算更新当前档与自动档，保留旬首回退点与手动档',async()=>{
 const f=fixture();f.run("state.protagonist.silver=8;syncActionState();state.energy=70;syncActionState()");
 await Promise.resolve();
 let s=JSON.parse(f.b.get('sgd_slot_auto'));
 assert.equal(s.state.turn,6);assert.equal(s.state.protagonist.silver,8);assert.equal(s.state.energy,70);
 f.run("state.protagonist.silver=3;syncActionState()");await Promise.resolve();
 s=JSON.parse(f.b.get('sgd_slot_auto'));assert.equal(s.state.protagonist.silver,3);
 assert.equal(s.xunStart.state.protagonist.silver,20);assert.equal(s.log,'操作结算');
 assert.equal(f.b.get('sgd_slot_1'),'hand save');assert.equal(f.b.get('sgd_slot_auto'),f.b.get('sgd_current'));
});
test('未结算、只读档和切走一份档时不覆盖；对话完成后可存',async()=>{
 const f=fixture();f.run("syncActionState(false)");await Promise.resolve();assert.equal(f.b.get('sgd_slot_auto'),'old auto');
 f.run("phase='RESOLVING';syncActionState()");await Promise.resolve();assert.equal(f.b.get('sgd_slot_auto'),'old auto');
 f.run("phase='FOCUS_SELECT';syncActionState();state={turn:2,protagonist:{silver:8}}");
 await Promise.resolve();assert.equal(f.b.get('sgd_slot_auto'),'old auto');
 assert.equal(f.run('saveActionProgress()'),true);const s=JSON.parse(f.b.get('sgd_slot_auto'));
 assert.equal(s.state.turn,2);assert.equal(s.xunStart,undefined);
});
test('结束对话和继续旧档采用各自的保存策略',()=>{
 const game=readFileSync(new URL('../js/game.js',import.meta.url),'utf8');
 assert.match(game,/syncActionState\(false\)[^\n]*\n\s*safePoint=cur/);
 assert.match(game,/sceneDone\(\)\{[\s\S]*?saveActionProgress\(\)[\s\S]*?if\(outside\)/);
});
test('终章跟随当前进度和自动档，不写旬首回退点，不覆盖手动档',async()=>{
 const f=fixture();
 f.run("phase='RESOLVING';state.butterflyEnd={id:'passed',card:{title:'红颜早逝'}};syncActionState()");
 await Promise.resolve();
 const s=JSON.parse(f.b.get('sgd_current'));
 assert.equal(s.state.butterflyEnd.card.title,'红颜早逝');
 assert.equal(s.xunStart,undefined);
 assert.equal(f.b.get('sgd_current'),f.b.get('sgd_slot_auto'));
 assert.equal(f.b.get('sgd_slot_1'),'hand save');
});
test('已封当前档遇到自动档空间不足仍保持落幕，第一份也写不进则可取消',()=>{
 const f=fixture();
 f.run("state.butterflyEnd={id:'quiet'};const write=localStorage.setItem;localStorage.setItem=(key,data)=>{if(key===SV.auto)throw Error();write(key,data)}");
 assert.equal(f.run('saveActionProgress(true)'),true);
 assert.equal(JSON.parse(f.b.get('sgd_current')).state.butterflyEnd.id,'quiet');
 assert.equal(f.b.get('sgd_slot_auto'),'old auto');
 f.run('localStorage.setItem=()=>{throw Error()}');
 assert.equal(f.run('saveActionProgress(true)'),false);
});
