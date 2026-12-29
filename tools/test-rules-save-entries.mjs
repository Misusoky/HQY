import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function saves(){
  const f=fixture();
  f.run(`const notes=[],readers=[];
    let confirmed=true,prompts=0,stale=0;
    confirm=()=>{prompts++;return confirmed};
    globalThis.FileReader=class {
      constructor(){readers.push(this)}
      readAsText(file){this.readyState=1;this.result=file.value;if(file.failed)throw Error('未获文件权限')}
      abort(){this.readyState=2;this.aborted=true;this.onabort?.()}
      finish(){this.readyState=2;this.onload()}
    };
    toast=t=>notes.push(t);
    schedulePalaceNotices=Game._runNpcLife=()=>{};
    UI.show=UI.goHome=UI.updateStatusbar=UI.hideBusy=UI.syncGlobalBar=()=>{};
    Game.seekPromotion=()=>{stale++};
    Game._endXunOpening=()=>false;
    const input=$('#importFile');
    function file(text,failed=false){
      $('#sheet').classList.add('on');
      input.isConnected=true;input.files=[{value:text,failed}];input.value='一份文件';
      Game.onImportFile(input);
      return readers.at(-1);
    }
    const begin=(from,payload)=>{
      Game._xunSupply=true;
      if(from==='cover'){
        localStorage.setItem(SV.cur,payload);state=null;phase='START';Game.continueGame()
      }else if(from==='import'){
        file(payload).finish();
      }else{
        const key=from==='auto'?SV.auto:SV.manual(1);localStorage.setItem(key,payload);
        Game.loadSlot(key,from==='auto');
      }
    };
    const saved=()=>loadCurrent().state;
    const stats=()=>[phase,$('#dreamTitle').textContent,state.tutorialOpening?.phase,
      state.protagonist.silver,state.protagonist.points,state.protagonist.name,stale];
    const record=s=>JSON.stringify({state:s,history:[]});
    const detached=()=>{state=null;phase='START';history=[]};`);
  return f;
}
const entries=['cover','slot','auto','import'];
test('继续、手动、自动和导入都从和亲原页接起。选志没有普通初赠，重复触发或重读不重记大婚',()=>{
  for(const from of entries){
    const {run,json}=saves();
    run(`cleanStart();const first=record(buildHeqinOpening());begin('${from}',first);`);
    assert.deepEqual(json('stats()'),['PROFILE','大婚夜 · 宁妃','heqin',80,100,'闻人令仪',0],from);
    run('Game._finishHeqin();Game._finishHeqin()');
    assert.deepEqual(json('stats()'),['PROFILE','入宫之志','heqin-destiny',80,100,'闻人令仪',0],from);
    assert.equal(run("history.filter(h=>h.focus==='大婚夜').length"),1);
    run(`const middle=localStorage.getItem(SV.cur);begin('${from}',middle);`);
    assert.deepEqual(json('stats()'),['PROFILE','入宫之志','heqin-destiny',80,100,'闻人令仪',0],from);
    run(`const wishId=MAIN_LINE_IDS[0];Game._dreamChoose(wishId);Game._dreamChoose(wishId);
      const final=localStorage.getItem(SV.cur);begin('${from}',final);`);
    assert.deepEqual(json('[phase,!!state.tutorialOpening,state.protagonist.silver,state.protagonist.points,stale]'),
      ['FOCUS_SELECT',false,80,100,0],from);
    assert.equal(run('state.mainLine.id===wishId&&state.mainLine.openingBuff===HEQIN_WISH_RECEIPT'),true);
    assert.equal(run("history.filter(h=>h.focus==='大婚夜').length"),1);
    assert.equal(run('state.openingRoute.prologueSeen'),true);
  }
});
test('普通身世的开场与旧 interface 档不跳过，已有志向不会换志重发初赠',()=>{
  for(const from of entries){
    const {run,json}=saves();
    run(`cleanStart();state.tutorialOpening={phase:'story',pages:[{title:'抵京',text:'姑母把你送到城门。'}]};
      const original=record(state);detached();begin('${from}',original);`);
    assert.equal(run("$('#dreamTitle').textContent"),'抵京',from);
    assert.equal(run('phase'),'PROFILE',from);
    run('Game._dreamNext()');
    assert.equal(run("$('#dreamTitle').textContent"),'入宫之志');
    run(`const id=MAIN_LINE_IDS[0];Game._dreamChoose(id);
      const after=[state.protagonist.silver,state.protagonist.points,state.mainLine.openingBuff];
      const old=cloneGameData(state);old.tutorialOpening={phase:'story'};detached();begin('${from}',record(old));`);
    assert.equal(run('!!state.tutorialOpening'),false,from);
    assert.deepEqual(json('[state.protagonist.silver,state.protagonist.points,state.mainLine.openingBuff]'),json('after'));
    run(`old.tutorialOpening={phase:'interface'};detached();begin('${from}',record(old));`);
    assert.deepEqual(json('[phase,!!state.tutorialOpening,state.tutorialDone,stale]'),['FOCUS_SELECT',false,true,0],from);
    assert.equal(run('saved().mainLine.id===id'),true);
    assert.deepEqual(json('[state.protagonist.silver,state.protagonist.points,state.mainLine.openingBuff]'),json('after'));
  }
});

test('封面早按继续、没有本机进度或当前档已损坏，不能进入样例或覆盖旧档',()=>{
  for(const text of ['','{','{"state":null}','{"state":{"protagonist":[]}}']){
    const {run}=saves();
    if(text)run(`localStorage.setItem(SV.cur,${JSON.stringify(text)})`);
    run('Game.continueGame()');
    assert.equal(run('state'),null);
    assert.equal(run('phase'),'START');
    assert.equal(run("$('#btnContinue').disabled"),true);
    assert.equal(run('localStorage.getItem(SV.cur)'),text||null);
  }
});

function imports(){
  const f=saves();
  f.run(`cleanStart();state.noticeRunId='first';state.turn=3;saveActionProgress(true);
    const old=state,firstBytes=localStorage.getItem(SV.cur),firstAuto=localStorage.getItem(SV.auto);
    const second=cloneGameData(state),third=cloneGameData(state);
    second.noticeRunId='second';third.noticeRunId='third';
    localStorage.setItem(SV.manual(1),record(third));
    const archive=()=>[state.noticeRunId,saved().noticeRunId,JSON.parse(localStorage.getItem(SV.auto)).state.noticeRunId,
      JSON.parse(localStorage.getItem(SV.manual(1))).state.noticeRunId];
    const unchanged=()=>state===old&&localStorage.getItem(SV.cur)===firstBytes&&localStorage.getItem(SV.auto)===firstAuto;`);
  return f;
}
test('两次导入先后逆转，重选、关闭、跨旬、换阶段、同页读档都不能让旧文件覆盖当前进度',()=>{
  for(const op of ['const other=file(record(third))','UI.closeSheet()','state.turn++','phase="RESOLVING"',
    'input.isConnected=false','Game.loadSlot(SV.manual(1))','cancelInFlight()','Game.continueGame()']){
    const {run,json}=imports();
    run('const first=file(record(second))');
    assert.equal(run('input.value'),'');
    run(op);
    run('first.finish();first.finish()');
    assert.equal(run('prompts'),0,op);
    if(op.includes('other=')){
      assert.equal(run('first.aborted'),true);
      run("Game.onImportFile({files:[{value:'{}'}],isConnected:false});other.finish();other.finish()");
      assert.equal(run('prompts'),1);
      assert.deepEqual(json('archive()'),['third','third','third','third']);
    }else if(op.includes('Game.loadSlot')){
      assert.deepEqual(json('archive()'),['third','third','first','third']);
    }else{
      assert.deepEqual(json('archive()'),['first','first','first','third'],op);
    }
    assert.equal(run('Game._saveImport'),null);
  }
});
test('文件损坏、拒绝覆盖、读失败和写失败均保留原档。仅副本超额时按已导入的当前档继续',()=>{
  for(const op of ['badFile','badHistory','deny','read','reject','failed','backup','ok']){
    const {run,json}=imports();
    run(`const write=localStorage.setItem;
      localStorage.setItem=(k,v)=>{
        if(k===SV.cur&&${op==='failed'}||k===SV.auto&&${op==='backup'})throw Error('空间不够');
        write(k,v)
      };
      confirmed=${op!=='deny'};`);
    if(op==='badFile')run("file('{').finish()");
    else if(op==='badHistory')run("file(JSON.stringify({state:second,history:[null]})).finish()");
    else if(op==='read')run('const reader=file(record(second));reader.onerror();reader.finish()');
    else if(op==='reject')run("file('未授权',true)");
    else run('const reader=file(record(second));reader.finish();reader.finish()');
    assert.equal(run('input.value'),'');
    assert.equal(run('Game._saveImport'),null);
    const confirmed=['failed','backup','ok','deny'].includes(op);
    assert.equal(run('prompts'),Number(confirmed),op);
    if(op==='backup'||op==='ok'){
      assert.deepEqual(json('archive()'),['second','second',op==='backup'?'first':'second','third']);
      assert.equal(run("notes.at(-1).includes('自动档未刷新')"),op==='backup');
      run('Game.continueGame()');
      assert.equal(run('state.noticeRunId'),'second');
    }else{
      assert.equal(run('unchanged()'),true,op);
      if(op!=='deny')assert.match(run('notes.at(-1)'),/导入失败/);
      run('localStorage.setItem=write;confirmed=true;file(record(second)).finish()');
      assert.deepEqual(json('archive()'),['second','second','second','third']);
    }
  }
});

test('手动入口只接受三个有效编号，读取普通档不覆盖自动档。删除失败不会假报成功',()=>{
  const {run,json}=imports();
  run(`Game.overwriteSlot(SV.auto);Game.overwriteSlot('bad');Game.overwriteSlot(SV.cur);
    localStorage.setItem('wrong',record(second));Game.loadSlot('wrong');Game.deleteSlot(SV.cur)`);
  assert.equal(run('localStorage.getItem(SV.manual(3))'),null);
  assert.equal(run('prompts'),0);
  assert.equal(run('unchanged()'),true);
  run(`const remove=localStorage.removeItem,get=localStorage.getItem;
    localStorage.removeItem=()=>{throw Error('不可写')};Game.deleteSlot(SV.manual(1));
    localStorage.getItem=()=>{throw Error('不可读')};Game.deleteSlot(SV.manual(1));
    localStorage.getItem=get;localStorage.removeItem=remove;Game.loadSlot(SV.manual(1));`);
  assert.deepEqual(json('archive()'),['third','third','first','third']);
  assert.equal(run('prompts'),1);
  assert.ok(run("notes.some(s=>s.includes('删除失败'))&&notes.some(s=>s.includes('未删除'))"));
});
test('同旬回退点有坏历史或主角类型错误时只舍弃回退点，主档中的历史不受影响',()=>{
  const {run}=imports();
  for(const bad of ['bad.history=[null]','bad.history=[[1]]','bad.state.protagonist=[]','bad.state.protagonist="同名"']){
    run(`{const bad={state:cloneGameData(old),history:[]};${bad};
      file(JSON.stringify({state:old,history:[{focus:'手作'}],xunStart:bad})).finish()}`);
    assert.equal(run('loadCurrent().xunStart'),null);
    assert.equal(run("safePoint.history[0].focus==='手作'"),true);
    assert.equal(run("history[0].focus"),'手作');
  }
});

test('无精力旧档只换算一次旬号。回退点须独立换算后仍属同局同旬，封面继续不改写源文件',()=>{
  for(const from of entries)for(const matching of [true,false]){
    const {run,json}=saves();
    run(`cleanStart();state.turn=4;state.protagonist.silver=8;delete state.energy;
      const start=cloneGameData(state);start.protagonist.silver=20;
      if(${!matching})start.energy=40;
      const old=JSON.stringify({state,xunStart:{state:start,history:[]}});
      detached();begin('${from}',old);`);
    const label=from+' '+matching;
    assert.deepEqual(json('[state.turn,safePoint.state.turn,safePoint.state.protagonist.silver]'),
      [5,5,matching?20:8],label);
    if(from==='cover')assert.equal(run('localStorage.getItem(SV.cur)===old'),true);
    run('phase="FOCUS_SELECT";saveActionProgress();Game.continueGame()');
    assert.deepEqual(json('[state.turn,safePoint.state.turn,safePoint.state.protagonist.silver]'),
      [5,5,matching?20:8],label);
    run('Game.escapeStuck()');
    assert.deepEqual(json('[state.turn,state.protagonist.silver]'),[5,matching?20:8],label);
  }
});

test('存档页区分空位、坏文件与无法访问，不会在浏览器拒绝读取时展示可覆盖的空位',()=>{
  const {run}=imports();
  run(`localStorage.setItem(SV.manual(2),'{');
    const html=UI.paneSaves();`);
  const html=run('html');
  assert.equal(html.match(/空档位/g)?.length,1);
  assert.equal(html.match(/档案无法读取/g)?.length,1);
  assert.equal(html.match(/Game\.loadSlot\(/g)?.length,2);
  assert.doesNotMatch(html,/Game\.loadSlot\('sgd_slot_2'/);
  assert.doesNotMatch(html,/Game\.overwriteSlot\('sgd_slot_auto'/);
  assert.equal(html.match(/Game\.deleteSlot\(/g)?.length,3);
  assert.equal(run("localStorage.getItem(SV.manual(2))"),'{');
  const denied=run(`localStorage.getItem=()=>{throw Error('不可读')};UI.paneSaves()`);
  assert.equal(denied.match(/无法访问本机存储/g)?.length,4);
  assert.doesNotMatch(denied,/空档位|Game\.(loadSlot|overwriteSlot|deleteSlot)\(/);
});

test('在确认覆盖的窗口里改读另一档，刚完成解析的 JSON 不能再覆盖它',()=>{
  const {run,json}=imports();
  run(`confirm=()=>{Game.loadSlot(SV.manual(1));return true};file(record(second)).finish()`);
  assert.deepEqual(json('archive()'),['third','third','first','third']);
  assert.equal(run('Game._saveImport'),null);
});

test('封面、自动、手动与文件导入的现银和积分用同一口径，缺余额不会根据月俸补钱',()=>{
  for(const entry of entries){
    const {run,json}=saves();
    run(`cleanStart();state.protagonist.salary='每月20两，月初份例领取';
      delete state.protagonist.silver;state.system.points=100;state.protagonist.points=0;
      const older=record(state);
      begin('${entry}',older);`);
    assert.deepEqual(json('[state.protagonist.silver,state.protagonist.points,state.system.points??null]'),[0,0,null],entry);
    run(`state.protagonist.silver='13.20';delete state.protagonist.points;state.system.points='37';
      const partial=record(state);begin('${entry}',partial);
      state.protagonist.silver+=0.1;state.protagonist.points+=4;
      const after=record(state);begin('${entry}',after);`);
    assert.deepEqual(json('[state.protagonist.silver,state.protagonist.points,state.system.points??null]'),[13.3,41,null],entry);
  }
});
test('无效余额拒绝覆盖当前及自动档。损坏的旬首余额也不能被带回本旬',()=>{
  const {run,json}=saves();
  run(`cleanStart();state.noticeRunId='bal';const player=state.protagonist;
    player.silver=11.25;player.points=9;const good=record(state);
    localStorage.setItem(SV.cur,good);localStorage.setItem(SV.auto,good);
    const bad=(key,value)=>{
      const data=JSON.parse(good);data.state.protagonist[key]=value;
      file(JSON.stringify(data)).finish();
      return state.protagonist===player&&localStorage.getItem(SV.cur)===good&&localStorage.getItem(SV.auto)===good;
    }`);
  for(const [key,value] of [['points',1.5],['points',-8],['points',[]],['silver',false],['silver','30两'],
    ['silver','Infinity'],['silver',{}],['silver',-1],['silver',1e30]]){
    assert.ok(run('bad('+JSON.stringify(key)+','+JSON.stringify(value)+')'));
    assert.match(run('notes.at(-1)'),/银两或积分异常/);
  }
  assert.equal(run('prompts'),0);
  run(`const savedStart=JSON.parse(good);savedStart.state.protagonist.points=-22;
    const payload=JSON.stringify({...JSON.parse(good),xunStart:savedStart});begin('import',payload)`);
  assert.deepEqual(json('[state.protagonist.points,safePoint.state.protagonist.points,state.protagonist.silver]'),[9,9,11.25]);
  run(`delete savedStart.state.protagonist.points;savedStart.state.system.points=5;delete savedStart.state.protagonist.silver;
    const legacyStart=JSON.stringify({...JSON.parse(good),xunStart:savedStart});begin('import',legacyStart)`);
  assert.deepEqual(json('[state.protagonist.points,safePoint.state.protagonist.points,safePoint.state.protagonist.silver]'),[9,5,0]);
});
