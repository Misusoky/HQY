import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function start(fast=false){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};checkPlotNotices=()=>{};UI.updateStatusbar=()=>{};
    state.time.fastMonth=${fast};state.time.month=2;state.time.xun='下旬';
    state.turn=7;state.rankProg={merit:0};state.protagonist.attributes.忌惮=6;
    state.relationships.皇帝={type:'宠爱',value:54};state.emperor.absence=null;
    state.pending=[];state.plots=[];state.factions=[];state.heirs=[];
    const emp=canonicalSceneWho('皇帝'),other=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id])&&!residenceIsQueen(state.npcs[id].rank));
    const merit=()=>rankProgOf(state).merit,credit=()=>state.rankProg.meritLog||[];
    const proof='你亲手按住了惊马的缰绳，车驾已经稳住。',line='今日你护驾有功，朕记下这件事。';
    const claim={speaker:emp,action:'merit',quote:line,deed:'救驾',evidence:proof};
    const meet=()=>sceneCtx={who:emp,cast:[emp,other],lines:[{who:'narr',text:proof},
      {who:'me',text:'圣躬可曾受惊？'},{who:'npc',name:emp,text:line}]};
    const sett=(p,meta={choice:'剧情应对'})=>applyPatch(settlementPatch(p,null,meta),castSetOf(p));
    const load=()=>{sceneCtx=null;state=normalizeState(JSON.parse(JSON.stringify(state)))};
    const ev=(v=claim)=>({rankEvent:v,scene:{state:'resolve'},statePatch:{}});
    const title=()=>state.protagonist.rank;`);
  return f;
}

test('旧议位场景标志、自报破格、功绩总数、整块或点路径都不能绕过册命',()=>{
  const {run,json}=start();
  run(`meet();sceneCtx.promotion=true;state.rankProg.merit=2;
    const old=title(),same=()=>title()===old;
    const p={...ev(null),_promotion:true,statePatch:{'protagonist.rank':'妃',protagonist:{rank:'皇后'},
      rankProg:{merit:9},'rankProg.merit':8,rankPush:true,rankBlock:'佯报',rankBreak:true,rankBreakNote:'佯报'}};
    sett(p);sceneCtx=null;sett(p,{focus:'闲话'});`);
  assert.deepEqual(json('[same(),merit(),!!state.rankProg.block,!!state.rankProg.break,!!state.rankProg.lastPush]'),[true,2,false,false,false]);
  assert.doesNotMatch(run('rankBrief(state)'),/本旬须给|多一项册命|写 statePatch\["rankProg.merit"\]/);
  assert.match(run('rankBrief(state)'),/rankEvent/);
});

test('诞育与宫务各记一次本事。问话未办结无功，跨月听回话不抢下个月的额度',()=>{
  const {run,json}=start(true);
  run(`newHeirName=()=>'陆钰';giveAvatar=()=>'';hospitalReview=()=>{};
    const born={};birthChild(born);birthChild(born);
    Game._place='palaceOffice';state.palaceOffice={};state.energy=90;phase='FOCUS_SELECT';
    syncActionState=()=>{};UI.renderSheet=()=>{};UI.actResult=()=>{};const key=Object.keys(OFFICE_AUDITS)[0];
    const audit=action=>Game.auditAllowance(action,key);audit('ask');audit('review');`);
  assert.deepEqual(json('[merit(),state.heirs.length,state.officeAudit.status]'),[1,1,'waiting']);
  run("state.time.month++;state.turn++;audit('review');audit('review');audit('correct');audit('correct')");
  assert.deepEqual(json('[merit(),credit().map(r=>r.d),state.officeAudit.status]'),[3,[1,1,1],'done']);
  assert.match(run('UI.rankPaneHtml()'),/功绩来历.*诞育.*核查/);
});

for(const fast of [false,true])test('功绩随本场确有实证的原案入账，逐件独立且读档后不能重报 · '+(fast?'快进':'通常'),()=>{
  const {run,json}=start(fast);
  run(`const make=id=>({id,title:'案'+id,goal:'查实'+id,tie:'当场核对',next:'听回禀',stage:'进行中'});
    const finish=id=>({id,stage:'已兑现',evidence:proof,merit:'查清旧案'});
    state.plots=['A','B','C','D','E'].map(make);const result=[finish('A'),finish('A'),finish('B'),
      {...finish('C'),stage:'已作废'},{...finish('D'),outcome:'landed'},finish('E')];
    const packet=()=>({narrative:proof,statePatch:{plots:result,'rankProg.merit':9}});
    const met={opts:{leadIds:['A','B','C','D']}};sett(packet(),met);`);
  assert.deepEqual(json('[merit(),credit().length]'),[fast?4:2,2]);
  run("load();state.turn++;sett(packet(),met)");
  assert.equal(run('merit()'),fast?4:2);
  run(`meet();sceneCtx.plotId='F';state.plots.push(make('F'));sett({...ev(),statePatch:{plots:[finish('F')]}})`);
  assert.equal(run('merit()'),fast?6:3);
});

test('亲口记功须御前原话、先前动作或亲见实证，不能仅据收尾补写、转述、冒名、对旁人说或反复回忆',()=>{
  const {run}=start();
  for(const invalid of ["sceneCtx.lines.shift()","sceneCtx.lines.reverse()","sceneCtx.lines[0].rumor=true",
    "sceneCtx.lines[2].name=other","sceneCtx.lines[2].closing=true","sceneCtx.proofEnd=2",
    "sceneCtx.lines[2].evidence=[{type:'say',text:line,to:other}]","p.rankEvent={...claim,quote:line.slice(0,-1)}",
    "p.rankEvent={...claim,deed:'诞育皇嗣'}","p.rankEvent={...claim,deed:'查清旧案'}","p._exitBlocked=true"]){
    run(`{meet();const p=ev();p.narrative=proof;${invalid};sett(p)}`);
    assert.equal(run('merit()'),0,invalid);
  }
  run('meet();sett(ev());sett(ev());load();state.turn++;meet();sett(ev())');
  assert.equal(run('merit()'),1);
  assert.equal(run('credit().length'),1);
  assert.equal(run("Object.hasOwn(compactState(state).rankProg,'recognized')"),false);
});

test('年内破格两旬有效，须皇帝本人明确说准并满足实绩。旧句、他人和条件不足均不通行',()=>{
  const {run}=start();
  run(`const exc={action:'exception',speaker:emp,quote:'这次准你破格呈报。'};
    const say=(name,quote)=>{meet();sceneCtx.lines[2]={who:'npc',name,text:quote}};
    meet();sett(ev(exc));say(other,exc.quote);sett(ev({...exc,speaker:other}));
    say(emp,exc.quote);state.relationships.皇帝.value=2;sett(ev(exc))`);
  assert.equal(run('rankLadder(state).breakOpen'),false);
  run("state.relationships.皇帝.value=55;sett(ev(exc))");
  assert.equal(run('rankLadder(state).breakOpen'),true);
  run("state.turn++;load();say(emp,exc.quote);sett(ev(exc))");
  assert.equal(run('rankLadder(state).breakOpen'),true);
  run('state.turn++');
  assert.equal(run('rankLadder(state).breakOpen'),false);
});
