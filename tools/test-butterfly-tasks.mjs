import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import test from 'node:test';

const source=readFileSync('js/butterfly-tasks.js','utf8');
function fixture(){
  const state={turn:1,protagonist:{points:10},butterflyKnown:true,
    npcs:{甲:{known:true,rank:'才人'},乙:{known:true,rank:'宫女'}},
    relationships:{甲:{value:19,type:'好感'},乙:{value:90,type:'好感'}}};
  const context=vm.createContext({
    state, document:{getElementById:()=>null},isConsortNpc:(_,n)=>n.rank==='才人',
    npcStoryExit:()=>false,giftRelationKey:id=>id,studioSkillOf:()=>({key:null}),
    knownNpcTastes:()=>[],Wardrobe:{owned:()=>new Set(),catalog:[]},
    npcTasteFoodMatches:(item,value)=>item.tags.includes(value),npcTasteOf:()=>({values:{food:'甜口'}})
  });
  const tasks=vm.runInContext(source+'\nButterflyTasks',context);
  return {state,tasks};
}
test('未完成跨旬原样保留，完成后到下一旬才换笺',()=>{
  const {state:s,tasks:t}=fixture();
  assert(t.tick(s));
  assert.equal(s.butterflyTask.id,'favor');
  assert.equal(t.checkFavor(s),false);
  s.turn+=3;
  assert.equal(t.tick(s),false);
  assert.equal(s.butterflyTask.issued,1);
  s.relationships.甲.value=20;
  assert(t.checkFavor(s));
  assert.equal(s.protagonist.points,14);
  assert.equal(t.checkFavor(s),false);
  assert.equal(t.tick(s),false);
  s.turn++;
  assert(t.tick(s));
  assert.equal(s.butterflyTask.id,'practice');
  assert.equal(t.tick(s),false);
});
test('礼物和拜访跨旬仍可办，奖励只给一次',()=>{
  const {state:s,tasks:t}=fixture();
  s.butterflyTask={id:'gift',issued:s.turn-1};
  assert.equal(t.tick(s),false);
  assert.equal(t.settle(s,'gift',{who:'甲',item:{tags:['咸鲜']}}),false);
  assert(t.settle(s,'gift',{who:'甲',item:{tags:['甜口']}}));
  assert.equal(t.settle(s,'gift',{who:'甲',item:{tags:['甜口']}}),false);
  s.turn++;
  s.butterflyTask={id:'visit',issued:s.turn,target:'甲'};
  assert.equal(t.settle(s,'visit',{who:'乙'}),false);
  assert(t.settle(s,'visit',{who:'甲'}));
  assert.equal(s.protagonist.points,18);
});

test('兼容老档已完成和未完成的蝶笺，未完成不能被重抽',()=>{
  const {state:s,tasks:t}=fixture();
  s.turn=9;
  s.butterflyTask={id:'practice',issued:5,seen:true,done:false};
  assert.equal(t.tick(s),false);
  assert(t.settle(s,'practice'));
  assert.equal(t.tick(s),false);
  s.turn++;
  assert(t.tick(s));
  s.butterflyTask={id:'cook',issued:4,done:true};
  assert(t.tick(s));
});
