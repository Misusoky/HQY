import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const scope=readFileSync(new URL('../js/storage.js',import.meta.url),'utf8').split('const SV=')[1].split('// 提醒已读')[0];
function fixture(){
 const b=new Map([['sgd_slot_1','hand save'],['sgd_slot_auto','old auto']]);
 const ctx=vm.createContext({phase:'FOCUS_SELECT',state:{turn:6,protagonist:{silver:10,attributes:{}}},history:[{turn:6,log:'操作结算'}],safePoint:{state:{turn:6,protagonist:{silver:20}},history:[]},
 removeCompletedPlotItems(){},syncPregRate(){},localStorage:{setItem:(k,v)=>b.set(k,v)},toast(){}});
 vm.runInContext('const SV='+scope,ctx);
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
