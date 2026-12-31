import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
const expose='Yearbooks,Profiles,annualConsortIntake,residenceRankHall,residencePalaces,residenceOptions,residenceEligible,'+
  'residenceResidents,residenceOccupants,residenceRank,Archive,PERSONA_PAIR,CR_SKILLNAME,word,PersonalVoices,GIFT_LINES,LETTER_REPLY';
function verifyChoices(s,api){
  const list=['player',...api.consorts()];
  const rooms=api.residencePalaces(s);
  for(const id of list){
    const offered=api.residenceOptions(s,id);
    const old=rooms.filter(p=>api.residenceEligible(s,id,p));
    const residents=p=>api.residenceResidents(s,p).length,full=p=>Number(!!api.residenceOccupants(s,p,id).length);
    if(api.residenceRankHall(api.residenceRank(s,id))!=='正殿')old.sort((a,b)=>
      Number(a==='椒房殿')-Number(b==='椒房殿')||residents(a)-residents(b)||full(b)-full(a));
    assert.deepEqual(offered,old,'席位清点与逐户核算不符 '+id);
  }
}
export function roster(quick=false){
  const seen=new Set(),lines=new Set();
  const {api:t}=driver(331,{},expose);
  for(const [key,[a,b,k,bio,goal,weights]] of Object.entries(t.Profiles)){
    const part=[a,b].sort().join('|');
    assert(!seen.has(part),'性情组合重复 '+key+' '+part);seen.add(part);
    assert(!t.PERSONA_PAIR.has(part),'性情矛盾 '+key+' '+part);
    assert(t.CR_SKILLNAME[k]&&bio&&goal&&weights.every(n=>Number.isInteger(n)&&1<=n&&n<=5));
    const words=[...t.PersonalVoices[key],...t.GIFT_LINES[key],t.LETTER_REPLY[key]];
    assert.equal(words.length,7);
    for(const text of words){
      assert(text&&!lines.has(text),'重复相见、交割或信件 '+key+' '+text);lines.add(text);
      assert(!/[{}|]/.test(t.word(text,t.consorts()[0])));
    }
  }
  for(let i=0;i<(quick?1:6);i++){
    const g=driver(750+i,{family:i},expose),{s,api,d,play,next,go}=g;
    play();
    verifyChoices(s,api);
    const first=s.roster.length;
    if(i%2)d('pace',true);
    while(!s.butterflyEnd&&s.roster.length===first)next();
    assert.equal(s.roster.length,first+1);
    const id=s.roster.at(-1),n=s.npcs[id],book=api.Yearbooks.get(n.part);
    assert.equal(s.time.month,1);assert.equal(s.lastConsortYear,s.time.year);
    assert(n.avatar&&n.trust===0&&!n.met&&n.house===book.house&&n.age>=18&&n.residence);
    assert(api.consorts().includes(id));
    const random=s.random;
    assert(!api.annualConsortIntake(s));assert.equal(random,s.random);
    verifyChoices(s,api);saveText(g);
    go('liugong');
    const firstKey='court.'+book.key+'.1',second='court.'+book.key+'.2';
    d('visit',id,firstKey);play(()=>i%2);
    assert.equal(s.events[firstKey].choice,i%2);
    assert(!api.eligible(api.Stories.get(second),s,id));
    for(let j=0;j<10;j++){
      next();go('liugong');
      if(api.eligible(api.Stories.get(second),s,id))break;
      if(!api.s.npcs[id].poorHealth){
        d('visit',id);play(undefined,q=>!!q.talk&&!q.talk.count&&!q.story);
        if(s.scene?.step==='menu'&&s.scene.talk&&!s.scene.talk.count){d('interact','talk','示好');play()}
      }
    }
    assert(api.eligible(api.Stories.get(second),s,id));
    assert(!api.eligible(api.Stories.get(second),s,s.roster[0]));
    d('visit',id,second);play(()=>1-i%2);
    assert(n.storyFinished===second&&s.events[second].turn>=s.events[firstKey].turn+2);
    saveText(g);
  }
  return {profiles:seen.size,introductions:t.Yearbooks.size,voices:lines.size};
}
if(direct(import.meta.url))console.log(roster(process.argv.includes('--quick')));
