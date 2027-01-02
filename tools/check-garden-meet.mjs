// node tools/check-garden-meet.mjs。固定种子，从闲逛走到两种开场入口，不发网络请求。
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

const {run,json}=fixture(549);
run(`cleanStart();
  const emp=emperorRelKeyIn(state);
  Game.round1=(msg,label,cost,opts)=>opts.meetWho;
  RomanceTalk.start=(id,place)=>{if(place!=='garden')throw Error(place);return 'guest'};
  function sample(favor,n){
    state.relationships[emp]={type:'宠爱',value:favor};
    const counts=[0,0,0,0];
    for(let i=0;i<n;i++){
      const who=Game.gardenWalk();
      if(Romance.isId(who))throw Error('误入普通对话');
      counts[!who?0:who==='guest'?2:isEmperorInSave(state,who)?1:3]++;
    }
    return counts.map(x=>x/n);
  }
  function buttons(place){
    Game._place=place;Game.renderPlaceActs();return $('#placeActs').innerHTML;
  }`);
assert.doesNotMatch(run("buttons('garden')"),/data-romance-meet/);
assert.doesNotMatch(run("buttons('qushui')"),/data-romance-meet/);
assert.match(run("buttons('polo')"),/data-romance-meet/);
assert.match(run("RomanceTalk.meeting('gate')"),/data-romance-meet/);
for(const [favor,e,g] of [[59,.30,.24],[60,.33,.26],[75,.42,.34]]){
  const rates=json(`sample(${favor},12000)`);
  console.log(favor,rates);
  const expected=[.25,.75*e,.75*g,.75*(1-e-g)];
  rates.forEach((r,i)=>assert.ok(Math.abs(r-expected[i])<.016));
  assert.ok(rates[2]<rates[1]);
}
run('state.emperor.lastGardenTurn=state.turn');
const [,same,guest]=json('sample(75,4000)');
assert.equal(same,0);
assert.ok(Math.abs(guest-.255)<.025);
run(`state.protagonist.adult=false;state.protagonist.age=16`);
assert.equal(json('sample(75,100)')[2],0);

// 跨排班实走侍卫分支，同旬已见后回落。帝离宫、上旬见过均不抬高宿卫份额。
run(`cleanStart();
  function guardOnDuty(){
    return Romance.ids.find(id=>Romance.cast[id].role==='guard'&&!Romance.meetingReason(state,id,'garden'));
  }
  for(let i=0;i<12&&!guardOnDuty();i++){state.turn++;state.time=advanceTime(state.time,false)}
  const guard=guardOnDuty();
  state.turn+=10;
  state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:59};
  Math.random=()=>.2;
  state.emperor.absence={};
`);
assert.ok(run('guard'));
assert.equal(run('Game.gardenWalk()'),'guest');
assert.notEqual(run('Math.random=()=>.25;Game.gardenWalk()'),'guest');
run('state.emperor.absence=null;state.emperor.lastGardenTurn=state.turn-1');
assert.equal(run('Math.random=()=>.14;isEmperorInSave(state,Game.gardenWalk())'),true);
assert.equal(run('Math.random=()=>.16;Game.gardenWalk()'),'guest');
assert.notEqual(run('Romance.person(state,guard).lastMeeting=state.turn;Game.gardenWalk()'),'guest');

// 专属开场只认同旬真实行动，私约不带散步核验。
const recovery=fixture();
recovery.run(`cleanStart();
  state.protagonist.attributes.体质=52;
  state.xunBook={turn:state.turn,actions:[{focus:'马球场·骑射'}]};
  const id=Romance.ids.find(id=>!Romance.meetingReason(state,id,'garden'));
  const opening=Romance.openingContext(state,id,'garden');
  storyInk=()=>null;
  let action;
  callModel=async(_,opts)=>{
    const data=JSON.parse(opts.messages[1].content);
    return JSON.stringify({...data.format,narrative:'你走到园门前。',say:'见过。',walkRecovery:{strain:true,action}});
  };
  async function checkRecovery(label){
    action=label;
    const reply=await RomanceModel.opening(opening,new AbortController().signal,[]);
    return gardenWalkRecovery(state,reply.walkRecovery);
  }`);
assert.equal(await recovery.run("checkRecovery('马球场·骑射')"),0);
assert.ok(await recovery.run("checkRecovery('未发生')")>0);
assert.equal(recovery.run("JSON.parse(RomanceModel.openingMessages({...opening,visit:{}})[1].content).walkActions"),undefined);
