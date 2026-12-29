import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function kitchen(){
  const f=fixture();
  f.run([
    "cleanStart();Game._place='kitchen';state.energy=80;state.protagonist.skills={烹饪:55,女红:70,香道:60,医术:60};",
    "state.npcs.春杏={name:'春杏',servant:{role:'maid',job:'膳食',skill:'膳食'}};state.servantIds=['春杏'];",
    "const material=(name,matKind='食',count=3)=>({name,matKind,count,mat:true});",
    "state.inventory=[material('粳米'),material('鸡蛋'),material('素绢','绣'),material('青竹香末','香'),material('素云根','药')];",
    "const calls=[],windows=[],shows=[],errors=[];",
    "const cook={materials:{粳米:1},mode:'self',energy:20},maid={...cook,mode:'maid',maidId:'春杏'},",
    "sew={materials:{素绢:1},energy:20},scent={materials:{青竹香末:1},energy:20},pill={materials:{素云根:1},energy:20};",
    "const food={name:'清粥',quality:'珍品',traits:['清甜'],dark:false,description:'浅瓷盏中盛着粥。'},",
    "made={name:'小物',form:'扇套',quality:'精巧',traits:['素净'],pawnable:true,description:'未作成荷包。'};",
    "const serve=(body=food,i=-1)=>calls.at(i).resolve(JSON.stringify(body));",
    "callModel=(msg,opt)=>new Promise((resolve,reject)=>calls.push({msg,opt,resolve,reject}));",
    "const mini={open(){const ctrl=new AbortController();let resolve;",
    "const row={signal:ctrl.signal,closed:0,result:new Promise(r=>{resolve=r}),resolve,",
    "cancel(){ctrl.abort()},close(early){this.closed++;if(early)this.cancel()}};windows.push(row);return row}};",
    "const Embroidery=mini,IncenseDial=mini,PillPress=mini,CookCatch=mini;",
    "Object.assign(UI,{updateStatusbar(){},closeSheet(){},showBusy(){shows.push('busy')},hideBusy(){shows.push('hide')},",
    "renderSheet(){},openSheet(k){shows.push(k)}});",
    "toast=t=>errors.push(t);Game.handleCallErr=e=>errors.push(e.message);Game.openCraft=()=>shows.push('选料');",
    "Game.openKitchen=()=>shows.push('灶上');syncActionState=flushAcquired=()=>{};",
    "const summary=()=>[state.energy,craftInventoryCount('粳米'),state.inventory.filter(i=>i.cook).length,state.kitchen?.history?.length||0],",
    "complete=(x=true,i=-1)=>windows.at(i).resolve(x);"
  ].join('\n'));
  return f;
}

test('本人和代做同名同品质的菜，各有厨人、耗料与回精，不混叠，存读保留',async()=>{
  const {run,json}=kitchen();
  const first=run('Game.kitRun(maid)');run('serve()');await first;
  const second=run('Game.kitRun(cook)');run('complete();serve()');await second;
  assert.deepEqual(json("summary()"),[60,1,2,2]);
  assert.deepEqual(json('state.inventory.filter(i=>i.cook).map(i=>[i.maker,i.energy,i.cookEnergy,i.count])'),
    [['春杏',0,8,1],['江洄',20,10,1]]);
  assert.equal(run('cookResult===state.inventory.at(-1)'),true);
  assert.equal(run("calls[0].msg.includes('烹饪')"),false);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.deepEqual(json("summary()"),[60,1,2,2]);
  assert.equal(run("state.kitchen.delegatedTurn===state.turn"),true);
});

test('炊具、已成菜、展示物、信物、剧情专物与衣料不能借同名进入配料，空名、错模式和小数成本不得起单',()=>{
  const {run}=kitchen();
  for(const prop of ["cook:true","durable:true","crafted:true","keepsake:'ref'","pieceId:'a'","displayed:true",
    "matKind:'衣料'","plotId:'x'","pawned:true","count:0","count:.5","equipped:true"]){
    run("state.inventory=[{...material('粳米'),"+prop+"},{...material('素绢','绣'),"+prop+"}]");
    assert.equal(run("Cook.materials().length+Craft.materials().length"),0,prop);
    assert.equal(run('Cook.validate(cook).ok||Craft.validate(sew).ok'),false,prop);
  }
  run("state.inventory=[material('粳米'),material('素绢','绣')]");
  assert.equal(run("Cook.validate({...cook,mode:'test'}).ok||Craft.validate({...sew,energy:15.6}).ok"),false);
  assert.equal(run("Craft.validate(cook).ok||Cook.validate({...cook,materials:[' ']}).ok||Craft.validate({...sew,materials:[' ']}).ok"),false);
  assert.throws(()=>run("craftConsumeMaterials(state,[{name:'素绢',count:1},{name:'檀香末',count:1}])"),/不足/);
  assert.equal(run("craftInventoryCount('素绢')"),3);
});

test('料理按明确成败字段判断，旧标签兼容。绣品只用回传实际形制，不能从否定句取名或更改典当许可',()=>{
  const {run,json}=kitchen();
  run("const parse=x=>cookParse(JSON.stringify(x),{materials:[]})");
  assert.equal(run("parse({...food,traits:['无腥气','并未焦糊']}).dark"),false);
  assert.equal(run("parse({...food,dark:true}).dark"),true);
  assert.equal(run("parse({...food,dark:undefined,traits:['焦糊']}).dark"),true);
  assert.throws(()=>run("parse({...food,dark:'false'})"),/判断/);
  assert.throws(()=>run("parse({...food,quality:'险些成为绝品'})"),/品质/);
  const item=json("craftAssignOutcome(Craft.parse(JSON.stringify({...made,description:'没有御赐荷包上的纹样。'}),Craft.validate(sew).data),state)");
  assert.match(item.name,/扇套$/);assert.equal(item.pawnable,true);
  assert.doesNotMatch(run("CRAFT_MODULE+COOKING_MODULE"),/statePatch\.plots|强制|同轮以/);
});

test('三类手作和亲自下厨，同一请求只开一次。两方先后任意，等待时取消、迟到结果与重试均不扣料',async()=>{
  for(const op of ['craftRun(sew)','craftRun(scent)','craftRun(pill)','kitRun(cook)']){
    for(const mode of ['model','game','cancel']){
      const {run,json}=kitchen();
      const pending=run("Game."+op);
      await run("Game."+op);run("Game.retry()");
      const meal=op.startsWith('kit'),finish=op.includes('sew')?'{penalty:0}':op.includes('scent')?'[]':'true';
      if(mode==='model')run("serve("+(meal?'food':'made')+")");
      else run("complete("+finish+")");
      await Promise.resolve();
      assert.deepEqual(json('[state.energy,calls.length,windows.length,phase]'),[80,1,1,'RESOLVING']);
      if(mode==='cancel')run("windows[0].cancel()");
      else if(mode==='model')run("complete("+finish+")");
      else run("serve("+(meal?'food':'made')+")");
      await pending;
      run("serve();Game.retry()");
      const ok=mode!=='cancel';
      assert.deepEqual(json("[state.energy,calls.length,windows[0].closed,phase,lastRequest,state.inventory.filter(i=>i.cook||i.crafted).length]"),
        [ok?60:80,1,1,'FOCUS_SELECT',null,+ok],op+mode);
      assert.deepEqual(json('errors'),[]);
    }
  }
});

test('等待期间换旬、换人、换同名材料、调岗、变价和精力不足全部保全库存，不占代做',async()=>{
  for(const [action,change] of [
    ['kitRun(maid)','state.turn++'],['kitRun(maid)','state.npcs.春杏={...state.npcs.春杏}'],
    ['kitRun(maid)','state.servantIds=[]'],['kitRun(maid)',"state.npcs.春杏.servant.job='针线'"],
    ['kitRun(maid)','state.inventory[0]=material("粳米")'],['kitRun(cook)','state.energy=19'],
    ['craftRun(sew)','needleworkDutyDiscount=()=>3'],['craftRun(sew)','state.inventory[2].matTier=4']
  ]){
    const {run,json}=kitchen();
    const pending=run('Game.'+action);
    run(change+";if(windows.length)complete("+(action.startsWith('kit')?'true':'{penalty:0}')+");serve()");
    await pending;
    run("Game.retry()");
    assert.deepEqual(json("summary()"),[change==='state.energy=19'?19:80,3,0,0],change);
    assert.deepEqual(json("[craftInventoryCount('素绢'),calls.length,Cook.delegatedThisTurn(),errors.length,lastRequest]"),[3,1,false,1,null],change);
  }
});

test('接口坏包允许对原单重试一次，换料后旧按钮不再请求。成功后清空重试和等待状态',async()=>{
  for(const stale of [true,false]){
    const {run,json}=kitchen();
    const first=run("Game.kitRun(maid)");run("calls[0].resolve('坏包')");await first;
    assert.equal(run('errors.length'),1);
    assert.deepEqual(json('summary()'),[80,3,0,0]);
    if(stale)run("state.inventory[0]=material('粳米')");
    const retry=run('Game.retry()');
    run("Game.retry();serve()");await retry;
    run("Game.retry()");
    assert.deepEqual(json("summary()"),stale?[80,3,0,0]:[80,2,1,1]);
    assert.deepEqual(json("[lastRequest,Game._workshopJob,calls.length]"),[null,null,stale?1:2]);
  }
});

test('读档放弃旧制作，不关新档小游戏或遮罩，不留重试。代做和模型先到的绣作都可撤回',async()=>{
  for(const old of ['kitRun(maid)','kitRun(cook)','craftRun(sew)']){
    const {run,json}=kitchen();
    const pending=run('Game.'+old);
    if(old==='craftRun(sew)'){run('serve(made)');await Promise.resolve()}
    const latest=run("cancelInFlight();state=JSON.parse(JSON.stringify(state));phase='FOCUS_SELECT';Game.kitRun(cook)");
    run("serve(food,0)");await pending;
    assert.deepEqual(json("[phase,windows.at(-1).closed,calls.length,shows.at(-1)==='小厨房结果']"),['RESOLVING',0,2,false]);
    run("complete();serve()");await latest;
    assert.deepEqual(json("summary()"),[60,2,1,1]);
    assert.deepEqual(json("[phase,errors.length,lastRequest]"),['FOCUS_SELECT',0,null]);
  }
});

test('手作与厨房只由现物决定使用与典卖，回包不另授功效和价格',()=>{
  const {run,json}=kitchen();
  run(`const foreign={usable:true,pawnable:false,effect:'一用便得宠',craftValue:8888,hiddenFormula:'medicine'};
    const data=Craft.validate(sew).data;
    const parsed=craftAssignOutcome(Craft.parse(JSON.stringify({...made,...foreign}),data),state,()=>0,()=>0,data.materials);
    const now=craftCommit(data,parsed,state);
    const dish=cookParse(JSON.stringify({...food,...foreign,usable:false}),{materials:[]})`);
  assert.doesNotMatch(run("CRAFT_SYSTEM+COOK_SYSTEM"),/pawnable|usable/);
  assert.deepEqual(json('[now.usable,now.pawnable,!!now.hiddenFormula,now.craftValue===8888,dish.usable,dish.pawnable]'),[false,true,false,false,true,true]);
  assert.doesNotMatch(run('now.effect'),/一用便得宠/);
});
