import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {sandbox} from './harness.mjs';
import {fixture} from './events.mjs';

// 用同一个 NPC 试两种主控位份。只断言在场妃嫔对主控说的话，旁白和第三人的话保持原状。
export function titleTest(){
  const t=sandbox('Stories,Profiles,Yearbooks,annualConsortIntake,word,linesOf,Romance,courtStanding,addressIsHighRank,PersonalVoices,LETTER_REPLY,GIFT_LINES,TIE_SPEECH,SECOND_MEETING,ON_AN_OUTING,greeting,meetingWords,SECOND_SKILL,circleWords,circleReply');
  const addresses=new Set();
  let samples=0,entries=0;
  for(const d of t.Stories.values()){
    if(!t.Profiles[d.cast]&&d.cast!=='consort')continue;
    const {s,id}=fixture(t,d,0),p=s.protagonist,n=s.npcs[id];
    s.lastGift={[id]:{name:'银扣',turn:0}};
    for(const rank of ['官女子','贵妃']){
      p.rank=rank;
      const up=t.courtStanding(n.rank)<t.courtStanding(rank);
      const high=t.addressIsHighRank(n.rank);
      const self=up?(high?'臣妾':'嫔妾'):high?'本宫':'我';
      const pronoun=up?'您':'你';
      assert.equal(t.word('{我}请{您}收下。',id),self+'请'+pronoun+'收下。');
      const texts=[d.script,...d.choices.map(x=>x[1]),...(d.echoes||[])];
      if(!addresses.has(n.part+rank)){
        addresses.add(n.part+rank);
        const random=s.random;
        s.visits[id]={count:1};
        const first=t.meetingWords(id,'home'),next=t.meetingWords(id,'home');
        assert(first&&next&&first!==next&&first===t.ON_AN_OUTING[n.part]);
        const voice=t.greeting(id),other=t.greeting(id);
        assert(voice&&other&&voice!==other,n.part);
        assert.equal(s.random,random);
        const roster={leader:'player',circle:'承明殿一系'};
        const replies=['head','member','free','refuse','wait'].map(key=>t.circleWords(id,key,roster));
        for(const key of ['join','bring','found'])for(const yes of [true,false]){
          replies.push(t.circleReply(s,{id,key,lead:'player',from:roster.circle},yes));
        }
        texts.push(...replies,first,next,voice,other,t.SECOND_SKILL[t.Profiles[n.part][2]],...t.PersonalVoices[n.part],...t.GIFT_LINES[n.part],t.LETTER_REPLY[n.part],
          ...(t.TIE_SPEECH[n.part]||[]),...(t.SECOND_MEETING[n.part]||[]));
      }
      for(const {text,who} of texts.flatMap(x=>t.linesOf(x,id))){
        if(who!==id)continue;
        const why=d.id+' · '+rank+'听'+n.rank+'说「'+text+'」';
        assert(!/[{}]|undefined|本宫们|嫔妾们|臣妾们/.test(text),why);
        if(up)assert(!/我(?!们|国)|你|本宫/.test(text),why);
        if(high)assert(!/嫔妾/.test(text),why);
        if(!high)assert(!/本宫|臣妾/.test(text),why);
        samples++;
      }
    }
    entries++;
  }
  assert.equal(addresses.size,Object.keys(t.Profiles).length*2);
  return {entries,casts:addresses.size/2,samples};
}
if(direct(import.meta.url))console.log(titleTest());
