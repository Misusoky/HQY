import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function fixture(){
 const env=vm.createContext({console,state:null,history:[],document:{addEventListener(){}},window:{addEventListener(){}}});
 for(const f of ['content','rules','model'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),env);
 env.state={turn:1,npcs:{抱琴:{name:'抱琴',rank:'宫女',known:true}},servantIds:['抱琴'],protagonist:{name:'你',rank:'嫔'},relationships:{},pending:[]};
 return vm.runInContext(`(()=>{const rows=[{type:'player',listener:'抱琴',text:'请示皇后，另外问膳食份例。'},{type:'say',who:'抱琴',text:'两件都应下，三日内回话。'}];
 const proposals=[{ref:'P1',op:'add',scope:'petition',topic:'请示'},{ref:'P2',op:'add',scope:'inquiry',topic:'份例'}];
 return {rows,proposals,review:t=>reviewedTask(t,rows,proposals)};})()`,env);
}
test('同一承领行可分为两项，并正确还原候选引用；拒绝和原单不得新立',()=>{
 const {review}=fixture();
 const a={op:'add',decision:'accepted',scope:'petition',id:'P1',basis:'L1',line:'L2',topic:'请示皇后',part:1};
 const b={...a,scope:'inquiry',id:'P2',topic:'核查份例',part:2};
 for(const [i,t] of [a,b].entries()){
   const v=review(t);assert.ok(v);assert.equal(v.op,'add');assert.equal(v.effective,true);assert.equal(v.npc,'抱琴');assert.equal(v.proposal,'P'+(i+1));assert.equal(v.id,undefined);
 }
 assert.equal(review({...a,decision:'refused'}),null);assert.equal(review({...a,effective:false}),null);
 assert.equal(review({...a,id:'T1'}),null);assert.equal(review({...a,proposal:'P2'}),null);assert.equal(review({...a,line:'L1'}),null);
});
