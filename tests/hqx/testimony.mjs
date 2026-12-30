import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';

export function witnessTest(){
  const meetings=[];
  let statements=0,declined=0;
  for(let seed=101;seed<=136;seed++){
    const g=driver(seed,{family:seed%6},'Archive,AVATAR_META,avatarIdOf,CLERK_FACES');
    const {s,api,d,go,play}=g;play();
    const used=new Set(Object.values(s.npcs).map(n=>n.avatar));
    for(const [topic,who] of Object.entries(s.clerks)){
      const path=s.avatarMap[who.name],face=api.avatarIdOf(path);
      assert(api.CLERK_FACES[topic].includes(face)&&!used.has(path),topic+' '+path);
      assert.equal(api.AVATAR_META[face].cat,({cloth:'eunuch',rota:'maid',feast:'matron'})[topic]);
      used.add(path);
      go(api.OFFENCES[topic].place);d('clerk',topic);
      assert.equal(s.scene.actor,who.name);
      if(seed===101)saveText(g);
      play();assert.equal(who.trust,1);
      meetings.push([seed,topic,face]);
    }
    if(seed<=103)assert.throws(()=>driver(100,{name:Object.values(s.clerks)[seed-101].name}));
  }
  // 逐种检验揭名边界。对照复查的自然进度由 cases.mjs 和 walk.mjs 跑。
  const words=new Set();
  for(const topic of ['cloth','rota','feast']){
    for(const mode of ['shy','agree','refuse','warn','admit']){
      const g=driver(113),{s,api,d,go,play}=g;play();go('liugong');
      const [by,target]=api.consorts(),who=s.clerks[topic];
      const c={topic,by,target,id:'sample',step:1,clerk:who.name,truth:mode==='agree',forged:mode==='admit',
        response:['shy','admit'].includes(mode)?'agree':mode,
        view:{topic,target,id:'sample',proof:['shy','warn'].includes(mode)?[]:['book','copy'],notes:[]}};
      s.cases.push(c);
      d('trace',c.id,'witness');
      const speech=s.scene.lines.map(x=>x.text).join('');
      assert(!words.has(speech));words.add(speech);
      assert.equal(s.scene.actor,c.clerk);
      assert(!s.receipts.join('').includes(api.actorName(by)));
      assert(!/undefined|[{}]/.test(speech));
      if(mode==='shy'){
        assert.equal(c.view.by,undefined);assert(!speech.includes(api.actorName(by)));declined++;
        assert(!s.evidence.length);
      }else{
        assert.equal(c.view.by,by);assert(speech.includes(api.actorName(by)));statements++;
        assert.equal(s.evidence.length,1);
        assert.equal(c.view.notes[0].tampered,c.forged);
      }
      play();
      const before=JSON.stringify(s);
      assert.throws(()=>api.perform('trace',[c.id,'witness'],s.rev));
      assert.equal(JSON.stringify(api.s),before);
    }
  }
  return {meetings:meetings.length,statements,declined};
}
if(direct(import.meta.url))console.log(witnessTest());
