import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function home(){
  const f=fixture();
  f.run(`cleanStart();delete state.tutorialOpening;
    state.energy=100;state.turn=5;state.pending=[];state.plots=[];
    const staff=servantRows().at(-1),{id,sv,n}=staff,bubbles=[],errors=[],requests=[];
    Game.setChatBg=Game.scrollChatEnd=syncActionState=toast=schedulePalaceNotices=()=>{};
    Game.bubble=(...args)=>bubbles.push(args);
    Game.handleCallErr=e=>errors.push(e.message);
    callModel=async(q,o)=>{requests.push([q,o]);throw Error('本地寒暄不应请求')};
    Object.assign(UI,{flashDeltas(){},renderSheet(){},closeSheet(){},updateStatusbar(){},markHtml:t=>t,
      showBusy(){},hideBusy(){},syncGlobalBar(){},renderTurnCard(){},actResult(){}});
    const speak=()=>{Game.maidTalk(id);Game.maidTalk(id)};
    const bye=()=>{Game.sceneEnd();Game.sceneEnd()};
    const replies=()=>sceneCtx.lines.filter(x=>x.who==='npc');`);
  return f;
}

for(const [role,self] of [['maid','奴婢'],['matron','老奴'],['eunuch','奴才']]){
  for(const [rank,honor] of [['正七品常在','小主'],['从四品嫔','娘娘']]){
    test(role+' · '+rank+' · 只问候就退出，进退共用礼数，不预设时辰、差事或性别，只扣一次',()=>{
      const {run,json}=home();
      run(`sv.role='${role}';n.name='小柳';sv.dowry=false;sv.origin='宫中拨属';
        state.protagonist.rank='${rank}';speak();bye()`);
      const [first,end]=json('replies()');
      assert.equal(run('replies().length'),2);
      assert.equal(first.name,end.name);
      assert.match(first.text,new RegExp(honor+'安，'+self));
      assert.match(end.text,new RegExp(self+'告退，'+honor));
      assert.doesNotMatch(end.text,/安置|早些|[她他]身|省得/);
      assert.equal(end.closing,true);
      assert.deepEqual(end.evidence,[]);
      assert.equal(run('Game.sceneItemReviewRows(sceneCtx).some(x=>x.text.includes("告退"))'),false);
      assert.deepEqual(json('[phase,state.energy,state.pending.length,requests.length,errors]'),['RESOLVING',95,0,0,[]]);
    });
  }
}

test('对话关闭前易主、调走或换人，不冒充先前宫人答话',()=>{
  for(const change of ["state.servantIds=[]","n.left=true","sceneCtx.who=servantRows()[0].id"]){
    const {run,json}=home();
    run('speak();'+change+';bye()');
    assert.deepEqual(json('[phase,replies().length,state.energy,requests.length]'),['RESOLVING',1,95,0],change);
  }
});

test('旧近况只核对原说话人对玩家的亲口整句，不改写来信、引话、转述以及承接旧事的新答复',()=>{
  const {run,json}=home();
  run(`const [a,b]=Object.keys(state.npcs).filter(x=>isConsortNpc(x,state.npcs[x]));
    const quote='我在小佛堂住了半月，今晨才搬回来。',last={text:quote,quote};
    state.npcs[a].lastActivityTell=last;
    const say={type:'say',who:a,to:'player',text:quote};
    const packet=(part=say,ext={})=>({hasEvent:true,options:[],scene:{state:'ongoing',who:a,
      parts:[{...part}],...ext}});
    const check=(p,who=a,opts={visitKind:'visit'})=>Game.visitOpeningClaimIssue(p,who,opts);
    const original=packet(),copy=JSON.stringify(original)`);
  assert.match(run('check(original)'),/旧话/);
  assert.equal(run('JSON.stringify(original)'),run('copy'));
  for(const part of ["{type:'quote'}","{type:'act'}","{to:b}","{who:b}","{text:quote+'今日又来一封信。'}",
    "{rumor:true}","{unverified:true}"]){
    assert.equal(run("check(packet({...say,..."+part+"}))"),'',part);
  }
  assert.equal(run("check(packet(say,{parts:[say,{...say,text:'你是哪一日离的宫？'}]}))"),'');
  assert.equal(run('check(original,a,{freeAction:true})'),'');
  assert.deepEqual(json('original.options'),[]);
  assert.match(run("check(packet(say,{npcActivity:{who:a,quote},parts:[say,{...say,text:'我想歇歇了。'}]}))"),/旧话/);
  assert.deepEqual(json('state.npcs[a].lastActivityTell'),json('last'));
});

test('普通拜访复用同一次校验。重试仍照抄旧近况，不补固定邀坐、不代选、不扣费，重试换成新话才进场',async()=>{
  const {run,json}=home();
  run(`for(const [key,d] of openingPeople(state))unlockNpc(key,d);
    const a=Object.keys(state.npcs).find(k=>npcLifeEligible(k)&&!npcStoryExit(state,k));
    const guest=state.npcs[a];guest.known=true;state.npcMeets[a]=3;
    const old='这旬屋里换了素绢，我看着倒清静。',fresh='今儿风轻，正好在廊下坐坐。';
    guest.lastActivityTell={quote:old,text:old};recordNpcActivity(a,old,'亲见');
    const seen=[],plan=npcVisitPlan(state,a,'visit');
    const packet=text=>({hasEvent:true,narrative:'你走到廊下。',visitReception:'met',
      scene:{state:'ongoing',where:plan.room,who:a,parts:[{who:a,to:'player',type:'say',text}]}});
    Game.applySceneBg=Game.backHome=()=>{};
    callModel=async(q,o)=>{requests.push(q);const p=packet(requests.length===1?old:fresh);
      seen.push([o.strictReview,o.review(p),p.scene.parts[0].text,p.options]);return JSON.stringify(p)};
    const go=()=>Game.round1('登门闲叙。','拜访',20,{whoHint:a,visitId:a,allowScene:true,visitKind:'visit'})`);
  await run("go()");
  assert.match(run('seen[0][1]'),/旧话/);
  assert.deepEqual(json('[seen[0][0],seen[0][2]===old,!!seen[0][3],requests.length,errors.length,bubbles.length,state.energy]'),
    [true,true,false,1,1,0,100]);
  assert.match(run('requests[0]'),/已听过的近况/);
  await run("lastRequest.run()");
  assert.deepEqual(json('[requests.length,errors.length,state.energy]'),[2,1,80]);
  assert.equal(run("seen[1][1]||''"),'');
  run("Game.incidentGo();Game.incidentGo()");
  assert.match(run("JSON.stringify(sceneCtx.lines)"),/今儿风轻/);
  assert.doesNotMatch(run("JSON.stringify(sceneCtx.lines)"),/今儿难得碰见你|好，且坐一会儿/);
});
