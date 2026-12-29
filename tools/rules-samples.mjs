// 全为固定种子的合成对局。仅使用离线沙盒，不访问任何浏览器档位、图鉴或接口。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './rules-audit-fixture.mjs';

function sample(name,prepare){
  const {json,run}=fixture();
  run(`
    Date.now=()=>1800000000000;
    history=[];sceneCtx=null;phase='FOCUS_SELECT';
    function start(changes={},table=null,story=false){
      const b=buildOpeningWorld({...samplePlayer,...changes},table);
      state=normalizeState(b.state);
      state.butterflyGreetingHandled=true;
      history=[{turn:0,focus:'入宫',knownTo:[],choice:'',narrative:b.text,log:state.lastNode+'，迷糊蝶引路'}];
      if(story){
        state.tutorialOpening={phase:'story',pages:b.storyPages};
        return;
      }
      state.tutorialDone=true;
      for(const [id,d] of openingPeople(state))unlockNpc(id,d);
      startMainLine('fan');
      chronicleAdd(applyOpeningBuff('fan'),[]);
    }
    function after(turns){
      state.pending=[]; // 跳过入宫认门，避免当作这些场景的到期差事。
      for(let i=0;i<turns;i++)advanceCourtClock(state);
    }
    function alternateRanks(){
      const table=defaultCourtTable();
      table.正六品.names=['司花','采女','掌芳'];table.正九品.names=['美人'];
      return table;
    }
    function seasonalWindow(){
      after(1);
      rankProgOf(state).merit=rankLadder(state).items.find(k=>k.k==='功绩').need;
      state.fastPace=true;
    }
    ${prepare}
  `);
  const raw=json('({state,history})');
  raw.state.noticeRunId='hqy-audit-'+name.slice(0,2);
  const data=raw.state.courtTable?{format:'hqy-court-2',courtSave:raw}:
    {game:'带着系统去宫斗',saveVersion:'web-1',...raw};
  return {name:name+'.json',data};
}

export function samples(){
  // 旧档须在干净的 v513 工作树内生成，避免拿新版结构充当原版。
  if(/^const VERSION\s*=\s*'hqy-513';/m.test(readFileSync('sw.js','utf8')))return [
    sample('02-v513-和亲专档大婚夜',`state=normalizeState(buildHeqinOpening())`)
  ];
  return [
    sample('01-同品异称',`
      start({rank:'正六品美人'},alternateRanks());
      unlockNpc('郑美人','初识');
    `),
    sample('03-和亲预设未定志',`
      start({rank:'正四品贵嫔',familyBackstory:HEQIN_FAMILY_PRESET,openingFamilyRoster:[]},null,true);
    `),
    sample('04-两件差事',`
      start();after(4);
      const target='胡良妃',carrier=servantRows()[1].id,item='菖蒲香囊';
      state.inventory.push({name:item,count:4,crafted:true,category:'绣'});
      const promise='我绣了几只菖蒲香囊，回头送两只来。';
      dialogueGiftPromises(state,{who:target},[{line:'L1',effective:true,stage:'promised',direction:'give',
        asset:'item',item,count:2,npc:target}],[{type:'player',listener:target,text:promise},
        {type:'say',who:target,to:'player',text:'那我等着。'}]);
      const note=bookSilverDelivery(state,{kind:'silver',payer:'player',carrier,target,amount:3,gift:true},1);
      history.push({turn:state.turn,focus:'走动',knownTo:[target],choice:promise,narrative:'她答应等着收香囊。',log:'约好另送香囊'},
        {turn:state.turn,focus:'吩咐',knownTo:[carrier],choice:'这三两银子，烦你转交。',narrative:note,log:note});
    `),
    sample('05-未读暗流',`
      start();after(16);
      const [a,b,h]=palaceConsortIds(state).filter(courtAvailable);
      for(const id of [a,b,h]){unlockNpc(id,'初识');state.npcs[id].lifeArc??={}}
      const [A,B]=[a,b].map(k=>npcLifeName(k)),item='女学花名册';
      state.npcLife={turn:state.turn,slots:[],news:[],currents:[],deliberation:{turn:state.turn,cast:[a,b,h],roll:0,
        pairs:[{a,b,w:h,reason:'两宫正为女学讲授的人选争执。',moves:['争取','设局','结盟','要挟','试探']}]}};
      courtPlanRequest('短笺');
      npcLifeStage([],liveCourtPlan({pair:1,move:'设局',stake:'谁能举荐第一位讲授',item,why:'舍不得老师多年的心血',
        act:A+'将'+item+'里'+B+'的那一页浸在砚池里',seen:item+'送到了书房',
        sign:'第三页右下角还粘着半片荷叶',next:'亲去向御前说明原委',
        step:{stage:'出手',via:'构陷对手',itemKind:'文书',stakeKind:'推举',mark:'实痕',nextMove:'争取'},
        news:A+'要留着'+item+'的名次，'+B+'坚持另考。'}));
      npcLifeResolve();state.npcLife.finished=state.turn;
    `),
    sample('06-季末晋位与流速',`
      start();seasonalWindow();
    `),
    sample('07-子女与才艺',`
      start({skills:{琴:20,女红:20}});after(24*7);
      state.heirs=[{name:'雨桐',id:'audit-child-1',mother:state.protagonist.name,gender:'皇女',birthTurn:24,age:6,依赖:50},
        {name:'承玉',id:'audit-child-2',mother:state.protagonist.name,gender:'皇子',birthTurn:state.turn,age:0,依赖:15}];
      planHeirRites(state,state.heirs[1]);
    `),
    sample('08-绘卷与成就',`
      start();after(72);
      relSetNum(chamberFavorKey(),100);state.emperor.intimacy=100;
    `),
    sample('09-同宫三人',`
      start();unlockNpc('裴美人','初识');
    `),
    sample('10-季末自选位号',`
      const table=alternateRanks();table.从六品.cap=0;
      start({},table);seasonalWindow();
      npcLifeBook().briefingReadTurn=state.turn;
      for(const a of familyArrivals())a.record.notified=true;
    `)
  ];
}

export function validateSample({name,data}){
  const {ctx,run,json}=fixture();
  ctx.packet=structuredClone(data);
  run('const rec=readSave(packet);state=normalizeState(rec.state);history=rec.history');
  assert.equal(run('state.noticeRunId'),'hqy-audit-'+name.slice(0,2));
  return {run,json};
}
