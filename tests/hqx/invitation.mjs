import {offlinePhone} from './device.mjs';
import {appointmentPath} from './dates.mjs';
import assert from 'node:assert/strict';
const routes={ink:'home',loom:'qushui',2:'garden'};

await offlinePhone('invitation',async f=>{
  const {tap,page,find,shot,act,choose,save,go,home,next,read}=f;
  const stop=q=>q.step==='menu'?'stop':0;
  const compare=async raw=>{
    const a=await page.evaluate(()=>Archive.exportText());
    assert.deepEqual(JSON.parse(a).moves.slice(-18),JSON.parse(raw).moves.slice(-18));
    assert.equal(a,raw);
  };
  const results=[];
  for(const role of [process.argv[2]||'loom',...process.argv[2]?[]:['ink',2]]){
    const place=routes[role],who=+role===2?2:role;
    const {invited,arrival,atChoice,later,seen,id,k,key,echo}=appointmentPath(who,place,1,1,true);
    const palace=async(first=false)=>{
      if(id==='皇帝'){await go('养心殿');await act('open-拜访')}
      else{
        await go('六宫');await act('open-六宫');
        await find('[data-do=see-npc]').filter({hasText:await page.evaluate(id=>actorName(id),id)}).first().tap();
      }
      await act('visit',Number(first));
    };
    if(k===1){
      await save(invited);
      await palace(true);await read(stop);await act('open-相见');await act('open-相邀');await shot('相邀-'+role);
      await choose(place==='home'?'我的住处':'曲水亭');
      await read();await home();await next();await compare(arrival);
    }else await save(arrival);
    if(place==='home'){
      // 错赴御花园不能误用住处的帖子，回到住处再从书匣赴约。
      await go('御花园');assert.equal(await find('#placeActs [data-do=keepDate]').count(),0);await home();
      await tap('[data-tab="宫务"]');await act('open-书信');await choose('邀约');
      await shot('赴约-'+role);await choose('赴约');
    }else{
      await go(place==='garden'?'御花园':'曲水亭');await shot('赴约-'+role);await act('keepDate');
    }
    await read(q=>q.step==='pick'?'stop':0);
    await shot('双选-'+role);await compare(atChoice);
    await page.reload();await tap('#btnContinue');await compare(atChoice);
    assert.equal(await find('button:visible[data-do=choose]').count(),2);
    await act('choose',1);await shot('赴约结果-'+role);await read();
    await home();await next();await compare(later);
    await palace();await compare(seen);
    assert.equal(await find('#spoken').innerText(),echo);
    await shot('重逢-'+role);
    await page.reload();await tap('#btnContinue');await compare(seen);
    await read();
    results.push({place,k,key,echo});console.log(results.at(-1));
  }
  return results;
});
