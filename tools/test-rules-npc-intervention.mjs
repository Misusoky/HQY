import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function visit(fixed=false){
  const env=fixture();
  env.run(`cleanStart();state.turn=12;
    const [id,other]=Object.keys(state.npcs).filter(k=>npcLifeEligible(k)&&rankTitleOf(state.npcs[k].rank)!=='皇后');
    const n=()=>state.npcs[id],arc=()=>n().lifeArc;
    n().known=state.npcs[other].known=true;
    state.npcLife={turn:state.turn,reviewed:state.turn,news:[]};
    const fixed=${fixed},story=npcLifeFixed('crabapple');
    const original=fixed?story.middle:'她在花房领回了一盆旧兰，老根已经发黄。';
    n().lifeArc={rev:4,steps:2,arc:1,topic:'心愿',goal:'把旧花养活',facts:[original],observed:original,observedTurn:12,
      due:14,next:'要拿主意',meeting:fixed?story.meeting:'新旧花盆各在一边。',fixed:fixed?story.id:null};
    const candidate=npcLifeMeeting(id);
    const ctx=sceneCtx={who:id,cast:[id,other],ordinaryVisit:true,round:1,lines:[],lifeCandidate:candidate};
    Game.bubble=syncActionState=UI.updateStatusbar=()=>{};
    const say=(text,name=id,to='player')=>ctx.lines.push({who:'npc',name,text,evidence:[{type:'say',text,to}]});
    const me=(text,listener=id)=>ctx.lines.push({who:'me',text,listener});
    const rec=()=>Game.sceneItemReviewRows(ctx);
    const learned=fixed?'这株海棠，枝子有些年头了。':'那株旧兰我已从花房抱回来了，根有些发黄。';
    const disclosure={kind:'activity',target:id,npc:id,line:'L2',firsthand:true,scope:'ordinary',stage:'done',disclosed:true,
      effective:true,value:learned,revision:4};
    const quote='那我就换盆，今日便动手。';
    const step={fact:'她采纳你的主意，答道：“'+quote+'”',observed:quote,next:'等兰叶转绿',wait:1};
    const work={kind:'life',npc:id,stage:'done',effective:true,basis:'L3',line:'L4',revision:4,...(fixed?{action:'graft'}:{step})};
    function review(...facts){
      const rows=rec(),p=parseDialogueReview(JSON.stringify({dialogueFacts:facts}),['dialogueFacts'],rows);
      p.statePatch={};reviewedDialoguePayloads.add(p);
      Game.dialogueTaskResult(p,[],'',ctx,{review:rows});
    }
    function begin(){
      me('昨夜下了场雨，你睡得好么？');say(learned);review(disclosure);
    }
    function help(){
      me(fixed?'若要保住旧树，就接一枝新芽吧。':'换一只透气的花盆如何？');
      say(fixed?'就依你的主意，接一枝新芽。':quote);
      review(work);
    }
    const close=()=>{recordNpcLifeChoice();recordNpcLifeChoice()};
  `);
  return env;
}
test('寻常相见先闲谈，亲口说起近况后才接原事，原行可介入且只记一次',()=>{
  const {run}=visit();
  assert.equal(run("dialogueRoleOptions(state,ctx,id,true).personal.revision"),4);
  assert.equal(run("dialogueRoleOptions(state,ctx,id,true).life"),undefined);
  assert.equal(run("dialogueRoleOptions(state,ctx,other,true).personal"),undefined);
  run('begin()');
  assert.equal(run('ctx.lifeMeeting===candidate'),true);
  assert.equal(run('dialogueRoleOptions(state,ctx,id,true).life.revision'),4);
  assert.equal(run('ctx.lifeOpenedAt'),1);
  run('help()');
  assert.equal(run('arc().rev'),4);
  assert.equal(run('ctx.lifeDecision.basis'),2);
  run('close()');
  assert.equal(run('arc().rev'),5);
  assert.equal(run('arc().facts.at(-1)'),run('step.fact'));
  assert.equal(run('arc().observed'),run('quote'));
  assert.equal(run('arc().ledger.filter(e=>e.turn===12).length'),1);
});

test('在第三人面前说给别人听、转述、错修订、猜测或过时的人物都不能开出介入条件',()=>{
  for(const patch of [
    "say(learned,id,other);review(disclosure)","say(learned,other);review({...disclosure,kind:'rumor',npc:other})",
    "say(learned);review({...disclosure,revision:2})","say(learned);review({...disclosure,firsthand:false})",
    "say(learned);review({...disclosure,disclosed:false})","say(learned);review({...disclosure,value:'旧事新说'})",
    "say(learned);state.turn++;review(disclosure)","say(learned);ctx.courtMove={};review(disclosure)"
  ]){
    const {run}=visit();run("me('今日可还好？');"+patch);
    assert.equal(run('ctx.lifeMeeting'),undefined,patch);
    assert.equal(run('arc().rev'),4);
  }
});
test('当事人改口、玩家的话在交底以前、回复行被换人或收尾新写，原故事照旧',()=>{
  for(const change of [
    "me('还是不必了。');say('那就作罢吧。');review({...work,basis:'L5',line:'L6',stage:'withdrawn'})",
    "ctx.lines[2].listener=other","ctx.lines[3].name=other","ctx.lines[3].evidence[0].to=other",
    "ctx.lines[3].evidence[0].text='她没有应允。'","ctx.lines[3].closing=true","ctx.proofEnd=3",
    "state.npcs[id]=JSON.parse(JSON.stringify(n()))","n().rank=rankWithGrade('皇后')",
    "ctx.lifeDecision=undefined;review({...work,basis:'L1'})"
  ]){
    const {run}=visit();run('begin();help();'+change+';close()');
    assert.equal(run('arc().rev'),4,change);
    assert.equal(run('arc().facts.length'),1,change);
  }
});

test('同一轮相反决定不能按数组顺序挑一个，未亲见的补叙不作玩家档案或眼线材料',()=>{
  for(const reverse of [false,true]){
    const {run}=visit();
    run(`begin();me('换盆吧。');say(quote);
      const different={...work,step:{fact:'她扔了那盆旧兰，改种了一盆梅花。'}};
      review(...(${reverse}?[work,different]:[different,work]));close();`);
    assert.equal(run('arc().rev'),4);
  }
  const {run}=visit();
  run(`begin();me('换盆吧。');say(quote);
    const hidden='她惦着从前见过的那盆白兰。';
    review({...work,step:{...step,fact:step.fact+hidden,observed:hidden}});close();`);
  assert.equal(run('arc().rev'),5);
  assert.equal(run('arc().observed'),'');
  assert.doesNotMatch(run('JSON.stringify(n().activityByXun)'),/惦着|白兰/);
});

test('固定暗流在逐轮谈起后继承原选择，换人后不把她的处境交给下个说话人',()=>{
  const {run}=visit(true);
  run('begin()');
  assert.equal(run('dialogueRoleOptions(state,ctx,id,true).life.choices.graft'),run('story.choices.graft'));
  assert.equal(run("buildSceneSystem(other,false,'你呢？').includes(story.meeting)"),false);
  run('help();close()');
  assert.equal(run('state.npcLife.fixedResults.length'),1);
  assert.equal(run('state.npcLife.fixedResults[0].ending'),'graft');
});

test('仅有谈到近况标记也在原有逐轮复核中核对实录，安静闲聊不添请求，不凭标记认定已披露',async()=>{
  for(const [flag,confirm] of [[false,false],[true,true],[true,false]]){
    const {run,ctx}=visit();
    const calls=[];
    run(`loadSettings=()=>({apiKey:'offline',model:'test',baseUrl:'https://offline.invalid/v1',stream:false});
      me('那花可还好？');say(learned);
      const p={dialogueCheck:'none',scene:{npcLifeMeeting:${flag}},statePatch:{}};
      const rows=rec();`);
    ctx.fetch=async(url,{body})=>{
      calls.push(JSON.parse(body));
      const payload={dialogueFacts:confirm?[JSON.parse(run("JSON.stringify(disclosure)"))]:[],dialogueGifts:[],taskUpdates:[],
        itemTransfers:[],payments:[],residenceMove:null};
      return Response.json({choices:[{message:{content:JSON.stringify(payload)},finish_reason:'stop'}]});
    };
    await run('Game.reviewDialogue(p,ctx,rows,[],[])');
    run("Game.dialogueTaskResult(p,[],'',ctx,{review:rows})");
    assert.equal(calls.length,Number(flag));
    if(flag)assert.match(JSON.stringify(calls),/personal.*revision.*根已经发黄/);
    assert.equal(run('!!ctx.lifeMeeting'),confirm);
  }
});
