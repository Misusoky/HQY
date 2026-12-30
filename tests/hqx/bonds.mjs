import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';

export function negotiations(dir){
  const paths={},keys=['劝和','拉拢','离间'];
  for(let seed=12;seed<60;seed++){
    const g=driver(seed,{},'Archive,meetingPlace,counselOptions,affinity,pendingCounsel,Flow');
    const {s,api:t,play,d,go,next}=g;
    const menu=()=>play(null,()=>true);
    play();
    for(let i=0;i<34;i++){
      g.income();
      const dates=t.PalaceBonds.known(s);
      const pair=dates.find(v=>s.recent['meet/'+v.a]!==s.turn&&t.meetingPlace(v.a)&&t.meetingPlace(v.b)&&t.counselOptions(v.a,v.b).some(k=>!paths[k]));
      if(!pair||s.energy<50){next();continue}
      const a=pair.a,b=pair.b,n=s.npcs[a],p=t.PalaceBonds.pair(s,a,b),options=t.counselOptions(a,b);
      const key=options.find(k=>!paths[k]);
      go('liugong');d('visit',a);menu();
      const foreign=t.consorts().find(id=>id!==a&&id!==b&&!t.PalaceBonds.known(s,a).some(v=>v.a===id||v.b===id));
      if(foreign){
        const prev=JSON.stringify(s);
        assert.throws(()=>t.perform('interact',['counsel','拉拢',foreign],s.rev));
        assert.equal(prev,JSON.stringify(t.s));
      }
      if((s.recent['counsel/'+a]??-3)>s.turn-3||s.energy<6){d('leave');next();continue}
      const when=saveText(g),prior=p.events.at(-1),money=n.silver,energy=s.energy;
      d('interact','counsel',key,b);
      const r=s.dialogueReceipts.at(-1);
      assert.equal(p.events.at(-1),prior);assert.equal(n.silver,money);assert.equal(s.energy,energy-6);
      menu();
      assert.throws(()=>t.perform('interact',['counsel',key,b],s.rev));
      d('leave');go('home');
      const promised=t.pendingCounsel(r);
      if(promised){
        assert(t.PalaceBonds.promise(s,a,b)===r);
        next();
        if(t.pendingCounsel(r))next();
        assert(!t.pendingCounsel(r)&&!t.PalaceBonds.promise(s,a,b));
        assert(s.mail.some(x=>x.from===a&&x.title===t.actorName(b)+'的事'));
      }
      const act=r.stage==='kept'?key:r.stage;
      if(r.stage==='kept'){
        const e=p.events.find(x=>x.ref===r.used);
        assert(e&&e.by===a&&e.turn>r.turn&&e.turn<=r.due&&e.talk===key);
        if(key==='离间')assert(!p.seen.some(v=>v.ref===e.ref));
        else assert(p.seen.some(v=>v.ref===e.ref&&v.source==='亲述'));
      }
      if(!paths[act]){
        paths[act]=[seed,r.turn,a,b,key,r.stage,s.turn];
        const before=saveText(g);
        assert.deepEqual(t.Archive.rebuilt(before).session.dialogueReceipts,s.dialogueReceipts);
        if(dir){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'口信-'+act+'.json'),when)}
      }
    }
    if(paths.declined&&paths.withdrawn&&keys.every(x=>paths[x]))return paths;
  }
  assert.fail(JSON.stringify(paths));
}
export function privacy(){
  const g=driver(4,{},'Archive,link,counselOptions,exitCourt,simulatePalace,possibleActions,Flow');
  const {s,api:t}=g;g.play();
  const [a,b,c]=t.consorts();
  const P=t.PalaceBonds;
  t.link(a,b,'相助','给过三两银子',false);
  const pair=P.pair(s,a,b);
  assert.equal(pair.owed[pair.ids.indexOf(b)],1);
  assert.notEqual(pair.trust[0],pair.trust[1]);
  assert(!t.counselOptions(a,b).length&&P.known(s).length===0);
  s.turn++;
  t.link(b,a,'结盟','商议互保',false);
  assert(pair.ally&&P.known(s).length===0);
  const plot=t.link(a,c,'构陷','领物簿',false);
  assert.equal(P.tie(s,c,a),0);
  assert.equal(P.known(s).length,0);
  assert(!P.reveal(s,a,c,plot.ref,'亲述'));
  t.link(b,a,'还情','替人付过脚钱',true);
  assert(pair.owed.every(n=>n===0));
  const rows=P.known(s);
  assert.equal(rows.length,1);
  assert(!rows[0].ally&&!rows[0].events.some(v=>/互保|领物簿/.test(v.text)));
  assert(!t.link(b,a,'还情','重复抵扣',true));
  const n=s.npcs[c];
  n.prevFavor=n.favor+7;
  assert(t.possibleActions(c,[a,b,c]).some(p=>p.type==='show'));
  assert.equal(n.focus,'挽回宠爱');
  t.exitCourt(b,'离宫');
  assert(!pair.ally&&pair.retired&&P.known(s).length===0);
  return true;
}
if(direct(import.meta.url))console.log(privacy(),negotiations(process.argv[2]));
