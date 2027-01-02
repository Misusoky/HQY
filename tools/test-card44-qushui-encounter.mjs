import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function court(){
  const f=fixture(549);
  f.run(`cleanStart();state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=12;state.protagonist.silver=52;state.protagonist.points=240;Game._place='qushui';
    const emp=emperorRelKeyIn(state),prince='fr-yun';
    const result=(msg,focus,cost,opts)=>({msg,focus,cost,...opts});
    Game.round1=result;RomanceTalk.start=(id,place)=>({id,place});
    const choose=(roll)=>{Math.random=()=>roll;return Game.poetryStroll()};
    const favor=n=>state.relationships[emp]={type:'宠爱',value:n};favor(59);
    const ready=()=>Romance.ids.filter(id=>!Romance.meetingReason(state,id,'qushui'));
    const buttons=place=>{Game._place=place;Game.renderPlaceActs();return $('#placeActs').innerHTML};
  `);
  return f;
}
test('建武三年四月下旬确有宁郡王候见，但曲水亭仅留闲逛、返回；马球场等独立入口保持',()=>{
  const {run,json}=court();
  assert.deepEqual(json('ready()'),['fr-yun']);
  const html=run("buttons('qushui')");
  assert.match(html,/闲逛.*精力 10.*返回/);
  assert.doesNotMatch(html,/data-romance-meet|见礼|宁郡王/);
  assert.match(run("buttons('polo')"),/data-romance-meet/);
  assert.doesNotMatch(run("buttons('garden')"),/data-romance-meet/);
});
test('同一套偶遇份额、相同外层75%：帝、宗亲、其他、无人都有对应路径',()=>{
  const {run,json}=court();
  assert.equal(run('choose(.1).meetWho'),run('emp'));
  assert.deepEqual(json('choose(.4)'),{id:'fr-yun',place:'qushui'});
  assert.equal(run('choose(.9).meetWho'),null);
  assert.ok(run('choose(.65).meetWho')&&!run('Romance.isId(choose(.65).meetWho)'));
  const {run:r,json:j}=court();
  r(`function sample(f,n){
    favor(f);const counts=[0,0,0,0];
    for(let i=0;i<n;i++){
      const out=Game.poetryStroll();
      counts[out.id?2:!out.meetWho?0:isEmperorInSave(state,out.meetWho)?1:3]++;
    }
    return counts.map(x=>x/n);
  }`);
  for(const [f,e,g] of [[59,.30,.24],[60,.33,.26],[75,.42,.34]]){
    const observed=j(`sample(${f},12000)`),expected=[.25,.75*e,.75*g,.75*(1-e-g)];
    observed.forEach((x,i)=>assert.ok(Math.abs(x-expected[i])<.018,JSON.stringify({f,observed,expected})));
    assert.ok(observed[2]<observed[1]);
    console.log(f,observed);
  }
});
test('邂逅笺不挪去曲水亭；皇帝同旬已见、王爷离宫/已见、精力不足和不合年龄条件不绕开',()=>{
  const {run}=court();
  run("state.gardenMeetWhom=Object.keys(state.npcs).find(id=>ordinaryVisitorAvailable(state,id,true));");
  assert.equal(run('choose(.4).id'),'fr-yun');
  assert.ok(run('state.gardenMeetWhom'));
  assert.equal(run("Game._gardenMeetPick()"),run('state.gardenMeetWhom'));
  run('state.emperor.lastGardenTurn=state.turn');
  assert.equal(run('choose(.1).id'),'fr-yun');
  run("Romance.person(state,prince).lastMeeting=state.turn");
  assert.equal(run('choose(.1).id'),undefined);
  run("delete Romance.person(state,prince).lastMeeting;Romance.person(state,prince).away=true");
  assert.equal(run('choose(.1).id'),undefined);
  run("Romance.person(state,prince).away=false;state.protagonist.adult=false;state.protagonist.age=16");
  assert.equal(run('choose(.1).id'),undefined);
  run('state.energy=9');
  assert.equal(run('Game.poetryStroll()'),undefined);
});
test('真实普通开场：错地点不消费，正确地点接受一次，邂逅笺不被清除，曲水亭不加御花园恢复',async()=>{
  const {run,json}=fixture();
  run(`cleanStart();state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=12;state.protagonist.attributes.体质=52;state.walkCount=0;Game._place='qushui';
    state.plots=[];state.pending=[];state.schemes=[];
    state.npcs['唐贵嫔']={name:'唐贵嫔',rank:'正四品贵嫔',known:true,lifeArc:{}};
    state.relationships['唐贵嫔']={type:'好感',value:22};state.gardenMeetWhom='唐贵嫔';
    Game._gardenMeetPick=()=> '唐贵嫔';Math.random=()=>.1;
    const reports=[],errors=[];let venue='御花园';
    Object.assign(UI,{showBusy(){},hideBusy(){},updateStatusbar(){},renderTurnCard(){},flashDeltas(){},markHtml:t=>t,syncGlobalBar(){},errCard:t=>errors.push(t)});
    Object.assign(Game,{applySceneBg(){},backHome(){},handleCallErr(e){errors.push(e.message)}});
    schedulePalaceNotices=toast=()=>{};
    callModel=async()=>JSON.stringify({hasEvent:true,narrative:'你来到曲水亭。',statePatch:{},scene:{who:'唐贵嫔',state:'ongoing',where:venue,parts:[{type:'say',who:'唐贵嫔',text:'江才人，许久不见。'}]}});
    const view=()=>[state.energy,state.protagonist.attributes.体质,state.walkCount,state.gardenMeetWhom];
  `);
  await run('Game.poetryStroll()');
  assert.equal(run('errors.length'),1);
  assert.deepEqual(json('view()'),[12,52,0,'唐贵嫔']);
  await run("venue='曲水亭';phase='FOCUS_SELECT';Game.poetryStroll()");
  assert.equal(run("$('#incidentModal').classList.contains('on')"),true);
  assert.deepEqual(json('view()'),[2,52,0,'唐贵嫔']);
});
