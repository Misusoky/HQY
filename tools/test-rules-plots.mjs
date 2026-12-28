import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function sample(){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};checkPlotNotices=()=>{};
    state.factions=[];state.plots=[];state.secrets=[];state.pending=[];state.protagonist.points=0;
    const friend=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id]));
    const make=(id,title)=>({id,title,stage:'进行中',next:'回禀原委',tie:'问安',goal:'查清底细',investigation:true});
    const q='库门登记的时辰与落款相合。';
    const post=(plots,narrative=q,text='')=>{const p={narrative,statePatch:{plots}};
      applyPatch(settlementPatch(p,null,{opts:{mode:{text}}}),new Set([friend]))};
    const finish=(id,extra={})=>({id,stage:'已兑现',note:'已核清',evidence:q,...extra});
    const load=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  return f;
}

test('两条原单独立核对，乱序重复和跨旬读档不会重开奖励或销错单',()=>{
  const {run,json}=sample();
  run(`state.plots.push(make('A','库门启闭'),make('B','晨昏点卯'));
    post([finish('A'),finish('A'),finish('B',{evidence:'全簿无误。'}),{id:'A',stage:'进行中'}]);`);
  assert.deepEqual(json('state.plots.map(p=>[p.id,p.stage,!!p.paid])'),[['A','已兑现',true],['B','进行中',false]]);
  assert.equal(run('state.protagonist.points'),10);
  run(`load();state.turn++;post([{id:'A',stage:'进行中'},finish('A'),finish('B')]);load();post(finish('B'))`);
  assert.equal(run('state.protagonist.points'),20);
  assert.equal(run('activePlots().length'),0);
});

test('复述历史、作废、原单改号与虚构暗流都不发放积分',()=>{
  const {run,json}=sample();
  run(`state.plots=[make('A','库门启闭'),{...make('S','另案'),schemeId:'S'}];
    post([{id:'A',stage:'已作废',evidence:q},{...make('Z','库门启闭')},
      {id:'D',stage:'进行中',schemeId:'伪造',title:'改写'},finish('S'),finish('extra')]);
    post([{id:'A',stage:'进行中'},finish('A')]);`);
  assert.deepEqual(json('state.plots.map(x=>[x.id,x.stage])'),[['A','已作废'],['S','进行中']]);
  assert.equal(run('state.protagonist.points'),0);
});

test('用原话核查查证来意，普通闲话里的词不会决定事项性质或派系输赢',()=>{
  const {run,json}=sample();
  run(`post([make('x','应承旧事'),{...make('y','随行'),request:'等我回来再问'},
      {...make('z','我想把那桩旧事看个明白'),request:'带上前日的簿子'},
      {...make('k','她说不必去查账'),investigation:false}],q,'请带上前日的簿子。');
    const row=state.plots[0];
    state.factions=[{name:'兰台',leader:friend,members:[],attitude:'压制',stepPlotId:row.id,esc:0}];
    state.npcs[friend].fear=80;
    post(finish(row.id,{outcome:'landed',note:'那桩旧事虽败露，今日仍然得手。'}));`);
  assert.deepEqual(json('state.plots.map(p=>p.id)'),['z','k']);
  assert.equal(run('state.factions[0].esc'),1);
});

test('查证线严核出处、当前原单和持有人，不按人名抽取别的秘密',()=>{
  const {run,json}=sample();
  run(`state.plots=[make('A','库门启闭')];const known=secretAdd(friend,'与此案无关的旧事','旧事');
    const proposed={who:friend,text:'登记的时辰与落款相合',kind:'旧事',plotId:'A',verified:true,quote:q,source:'document'};
    const discover=(data,ids=['A'])=>settlePlotDiscoveries({narrative:q,statePatch:{secrets:{add:[data]}}},null,ids);
    applyPatch({secrets:{learn:[{who:friend}],use:[known.id]}});`);
  for(const expr of ["{...proposed,verified:false}","{...proposed,source:'rumor'}","{...proposed,plotId:'other'}",
    "{...proposed,quote:'未见的密信'}","{...proposed,text:known.text}","{...proposed,who:'虚构人物'}","{...proposed,source:'witness'}"]){
    assert.equal(run('discover('+expr+').length'),0);
  }
  assert.equal(run("discover(proposed,[]).length"),0);
  assert.equal(run("discover(proposed).length"),1);
  run('load()');
  assert.equal(run("discover(proposed).length"),0);
  assert.deepEqual(json('state.secrets.map(s=>[s.learned,s.used,s.source?.plotId])'),[[false,false,null],[true,false,'A']]);
  assert.equal(run("state.secrets[1].source.quote"),'库门登记的时辰与落款相合。');
});

test('收场从已展示的本人证词取证，转述、拟写的收场台词和非本案都不授予证据',()=>{
  const {run}=sample();
  run(`state.plots.push(make('A','库门启闭'));
    sceneCtx={who:friend,plotId:'A',cast:[friend],lines:[
      {who:'me',text:'是你亲历的么？',listener:friend},
      {who:'npc',name:friend,text:q,rumor:true,evidence:[{type:'say',text:q,to:'player'}]}]};
    const close=()=>{const p={scene:{state:'resolve',who:friend,parts:[{who:friend,type:'say',text:q}]},
      statePatch:{secrets:{add:[{who:friend,witness:friend,source:'witness',text:'登记的时辰与落款相合',
        verified:true,kind:'旧事',quote:q,plotId:'A'}]}}};guardDialoguePatch(p,sceneCtx);
      return settlePlotDiscoveries(p,sceneCtx)};
  `);
  assert.equal(run('close().length'),0);
  run("delete sceneCtx.lines[1].rumor;sceneCtx.plotId='B'");
  assert.equal(run('close().length'),0);
  run("sceneCtx.plotId='A'");
  assert.equal(run('close().length'),1);
  assert.equal(run('state.secrets[0].source.witness===friend'),true);
  assert.equal(run('close().length'),0);
});

function deadline(){
  const f=sample();
  f.run(`state.turn=40;state.time={era:'景安',year:3,month:4,xun:'上旬'};
    const now=xunSerial(state.time),due={...make('A','库门启闭'),latest:now,dueText:'本旬',touch:now-2};
    const late={...make('B','晨昏点卯'),touch:now-9};
    const miss={t:'白瓷砚',touch:state.turn-9};
    state.pending=[miss];state.plots=[due,late];
    const adj={due:[due],overdue:[],before:{A:'本旬'},stale:[late],pendStale:[miss]};
    UI.renderTurnCard=()=>{};UI.updateStatusbar=()=>{};
    const open=()=>finalize({hasEvent:true,scene:{state:'ongoing',who:friend},narrative:q,changes:[],
      statePatch:{plots:[finish('A'),finish('B')]}},{focus:'旬首',adj,opts:{_lifeOpening:true}});
    const respond=()=>sceneCtx={who:friend,plotId:'A',cast:[friend],round:1,ledger:[],lines:[
      {who:'me',text:'请把簿子给我看看。'},{who:'npc',name:friend,text:q}]};
    const close=(plots=[],again='')=>{const p={hasEvent:false,scene:{state:'resolve'},narrative:again,changes:[],
      statePatch:{plots}};guardDialoguePatch(p,sceneCtx);finalize(p,{focus:'旬首',choice:'剧情应对',adj})};
    const status=()=>[...state.plots.map(p=>p.stage),state.protagonist.points];`);
  return f;
}

test('到期事项等玩家接话后结算。开场不能抢兑或销账，收场同一原单只发一次',()=>{
  const {run,json}=deadline();
  run('open()');
  assert.deepEqual(json('status()'),['进行中','进行中',0]);
  assert.deepEqual(json('[late.staleMiss||0,miss.staleMiss||0]'),[0,0]);
  run("respond();close([finish('A')]);close([finish('A')])");
  assert.deepEqual(json('status()'),['已兑现','进行中',10]);
  assert.deepEqual(json('[late.staleMiss,miss.staleMiss]'),[1,1]);
});

test('拖延改期必须有可换算的未来期限，未处理的到期条目按原规则错过，旧话不能改判',()=>{
  for(const [dueText,stage] of [['下旬','进行中'],['换个日子','已作废'],['本旬','已作废']]){
    const {run}=deadline();
    run("open();respond();close([{id:'A',note:'管事请延后核验。',evidence:q,dueText:'"+dueText+"'}])");
    assert.equal(run('due.stage'),stage,dueText);
    assert.equal(run('state.protagonist.points'),0);
  }
  const {run}=deadline();
  run("open();respond();sceneCtx.proofEnd=1;close([finish('A')],q)");
  assert.equal(run('due.stage'),'已作废');
});

test('未应对的旧派系步骤只在收场落地一次，陈年事项每旬只累积一次未理会，读档不重计',()=>{
  const {run,json}=deadline();
  run(`due.factionId='兰台';
    state.factions=[{name:'兰台',leader:friend,members:[],step:'按下报呈',stepPlotId:'A',attitude:'压制',esc:0}];
    open()`);
  assert.equal(run('state.factions[0].esc'),0);
  run('respond();close();close()');
  assert.deepEqual(json('[state.factions[0].esc,state.factions[0].stepPlotId,due.stage,state.protagonist.points]'),[1,'','已兑现',0]);
  run('load();autoExpireStalePlots(adj)');
  assert.equal(run("state.plots.find(p=>p.id==='B').staleMiss"),1);
  run('for(let i=0;i<2;i++){state.turn++;autoExpireStalePlots(adj);autoExpireStalePlots(adj)}');
  assert.equal(run("state.plots.find(p=>p.id==='B').stage"),'已作废');
});
