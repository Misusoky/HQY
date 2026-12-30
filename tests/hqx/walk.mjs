import {direct} from './main.mjs';
import {offlinePhone} from './device.mjs';
import {caseSteps,saveText} from './fixtures.mjs';
import {judge,afterAppeal,firstPlan,collect,carry} from './schemes.mjs';
import {evening} from './night.mjs';
import assert from 'node:assert/strict';
import {dir} from './phone.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

function equalText(actual,expected){
  const a=JSON.parse(actual),b=JSON.parse(expected);
  if(a.checksum!==b.checksum){
    const first=b.moves.findIndex((x,i)=>JSON.stringify(x)!==JSON.stringify(a.moves[i]));
    throw Error('浏览器和规则回放不同 '+JSON.stringify({first,actual:a.moves[first],expected:b.moves[first],actualSummary:a.summary,expectedSummary:b.summary}));
  }
  assert.equal(actual,expected);
}
export async function investigation(f){
  const {page,go,home,next,read,close,act,choose,tap,shot,save,find}=f;
  const {early,proof,submit,ask,found}=caseSteps(),result={};
  const text=()=>find('#sheetBody').innerText();
  const look=async name=>{await act('open-暗流账');await choose(name)};
  const file=()=>look(ask.victim);
  const after=()=>page.evaluate(()=>Archive.exportText());
  await save(early);
  await tap('#hsAllowance');await go('内务府');await file();
  const rumor=await text();
  assert(!rumor.includes(ask.actor)&&rumor.includes(ask.victim));
  await shot('01-hearsay');
  await choose('调阅发放簿');await choose('核对库房存根');
  assert(!(await text()).includes(ask.actor));
  await shot('02-receipt');
  await close();await home();await next();
  await go('六宫');await file();await choose('向周顺求证');
  const who=await page.evaluate(()=>[state.scene.actor,state.scene.lines[0].text,state.avatarMap[state.scene.actor]]);
  assert.equal(who[0],'周顺');assert(who[1].includes(ask.actor)&&who[2]);
  await tap('#stepLabel');await shot('03-testimony');await read();await file();
  const testimony=await text();
  assert(testimony.includes(ask.actor)&&testimony.includes('改'));
  await shot('03-witness');
  await close();await home();await next();await tap('#hsAllowance');await next();
  equalText(await after(),proof);
  await go('内务府');
  equalText(await after(),submit);
  await file();await choose('送交书证');
  assert.equal(await find('#sheetBody button').filter({hasText:'送交书证'}).count(),0);
  await shot('04-submitted');
  await close();await home();await next();await next();
  const outcome=()=>page.evaluate(id=>currentViews().find(v=>v.id===id)?.notes.at(-1)?.text,found.id);
  result.revealed=await outcome();
  assert.equal(result.revealed,found.opposed);
  await tap('[data-tab="宫务"]');await act('open-暗流账');await choose('旧案');await choose(ask.victim);await shot('05-corrected');
  await close();
  await save(submit);await home();await next();await next();
  result.silent=await outcome();
  assert.equal(result.silent,found.unopposed);
  const appeal=afterAppeal(false,true);
  equalText(await after(),appeal.lost);
  await tap('#hsIntrigue');await choose(ask.actor);await choose('备状告发');
  await close();await go('内务府');await act('open-暗流账');await act('plan-file');
  for(const label of ['调阅发放簿','核对库房存根']){
    await choose(label);
    if((await text()).includes('下旬可凭留条')){
      await shot('05-delayed');await close();await home();await next();await go('内务府');
      await act('open-暗流账');await act('plan-file');await choose(label);
    }
  }
  await shot('06-reopen');await close();await home();
  if(await page.evaluate(()=>state.plans[0].turn===state.turn))await next();
  await go('内务府');await act('open-暗流账');await act('plan-file');
  equalText(await after(),appeal.beforeSend);
  await choose('递交呈词');await close();await home();await next();await next();
  result.reopen=await outcome();assert(result.reopen.includes('退还'));
  console.log(result);return result;
}
export async function bench(f){
  const {page,go,home,next,read,close,act,choose,tap,shot,save,find}=f;
  const result={},j=judge('verify',true),id=j.hearing.id;
  const file=async()=>{await act('open-暗流账');await choose('私换当值')};
  await save(j.summon);
  await file();
  await choose('传人问证');await shot('07-judge');
  await read();await home();await go('出宫');
  await file();await choose('核对宫门交班簿');await close();
  await home();await go('内务府');await file();
  // 经宫城图返回，回住处再启程的多余脚程不会改变判案资料。
  await shot('08-trial');
  await choose('依存根裁处');await close();await home();await next();await next();
  result.verify=await page.evaluate(()=>[state.heardTruth,!!auditAuthority()]);
  assert.deepEqual(result.verify,[true,true]);
  await save(j.beforeRule);await file();await choose('送交书证');await choose('压下呈词');
  await close();await home();await next();await next();
  result.bury=await page.evaluate(id=>currentViews().find(c=>c.id===id).notes.map(x=>x.text),id);
  assert.equal(await page.evaluate(()=>!!auditAuthority()),false);
  console.log(result);return result;
}

export async function scheme(f){
  const {page,save,tap,home,act,close,next,shot}=f;
  const results=[];
  for(const [seed,route] of [[1,'bargain'],[2,'frame'],[11,'report']]){
    const g=firstPlan(seed,route);collect(g,true);carry(g,true);
    await save(g.beforeSend);
    await act('open-暗流账');await act('plan-file');await shot('09-'+route);
    await act('launch');await close();await home();await next();await next();
    const r=await page.evaluate(()=>({status:state.plans[0].status,result:state.plans[0].result,strikes:state.strikes}));
    assert.equal(r.result,g.plan.result);assert.equal(r.strikes,g.s.strikes);
    results.push(r);
  }
  console.log(results);
  return results;
}


export async function eveningPlay(f){
  const {page,read,save,hit,act,tap,choose,shot,find}=f;
  const stop=()=>read(q=>q.step==='menu'?'stop':0);
  const outcomes=[];
  for(const [seed,option] of [[3,'declined'],[4,'hesitate'],[9,'accept'],[10,'declineOffer'],[16,'separate'],[18,'imperial']]){
    const g=evening(seed,(seed-3)%10);
    await save(saveText(g));const start=g.s.turn;
    if(option==='declined')await hit('婉辞，今夜不见');
    else{
      await hit('应召相见');await stop();await shot('10-evening-'+option);
      writeFileSync(join(dir,'夜话-'+option+'.json'),await page.evaluate(()=>Archive.exportText()));
      if(option==='imperial'){
        assert.equal(await find('#readChoices button').count(),1);
        await act('nightDecision');
      }else{
        await act('open-夜话');
        if(option==='hesitate'){
          await act('open-献艺');await act('interact');await stop();
          await act('open-夜话');await act('open-赠礼');await choose('素缎帕子');await stop();
          await act('open-夜话');await choose('说想等一等');await stop();
        }else{
          await choose('问他是否愿意牵手');await stop();
          if(option==='accept'||option==='declineOffer'){
            assert.equal(await find('#readChoices button').count(),3);
            writeFileSync(join(dir,'牵手-'+option+'.json'),await page.evaluate(()=>Archive.exportText()));
          }
          if(option==='declineOffer')await hit('今夜各自安寝');
          if(option==='accept'){
            await hit('应允牵手');await stop();
            await hit('愿意一同安寝');
          }
        }
        if(!['accept','declineOffer'].includes(option)){
          assert.equal(await find('#readChoices button').count(),1);
          await hit('各自歇下');
        }
      }
    }
    await read();const last=await page.evaluate(()=>({
      kind:state.bedchamber.last.kind,turn:state.turn,n:state.bedchamber.log.filter(x=>x.turn===state.turn-1).length,pregnant:!!state.pregnancy
    }));
    assert.equal(last.n,1);assert.equal(last.turn,start+1);
    assert.equal(last.kind,option==='declined'?'declined':option==='accept'?'me':'company');
    if(last.kind!=='me')assert(!last.pregnant);
    console.log(option,last);outcomes.push({seed,option,...last});
  }
  return outcomes;
}
const suites={investigation,bench,scheme,eveningPlay};
if(direct(import.meta.url))await offlinePhone('journey',async f=>{
  const selected=process.argv.length>2?process.argv.slice(2):Object.keys(suites);
  const data={};
  for(const key of selected){console.log(key);data[key]=await suites[key](f)}
  return data;
});
