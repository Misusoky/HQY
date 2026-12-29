import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function calendar(){
  const f=fixture();
  f.run(`cleanStart();state.turn=20;
    state.time={era:'景安',year:1,month:12,xun:'下旬'};state.fastPace=false;
    const reset=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)))};
    const child=()=>state.heirs[0];
    const newborn=()=>{state.heirs=[{id:'baby',name:'宁和',mother:state.protagonist.name,
      gender:'皇女',age:0,birthTurn:state.turn}];state.pending=[];planHeirRites(state,child())};
    toast=()=>{};UI.flashDeltas=()=>{};UI.updateStatusbar=()=>{};UI.actResult=()=>{};
    const tick=()=>{advanceCourtClock(state);tickHeirRites();tickHeirRites()};`);
  return f;
}

test('跨年切换流速，后续日期、当前倍率、孕期和历史刻度按同一时点换算',()=>{
  const {run,json}=calendar();
  run(`const dates=new Map(),errors=[];
    state.time.xun='上旬';
    for(let i=0;i<240;i++){
      dates.set(state.turn,xunSerial(state.time));
      const ratio=state.time.fastMonth===true?2:1;
      const fast=[true,false,true,true,false,false,true][i%7];
      state.fastPace=fast;
      if(paceDelta(-4,state)!==-4*ratio)errors.push('切换早于日历');
      const forecast=paceSerialAtTurn(state,state.turn+1);
      const day=state.time.xun;
      advanceCourtClock(state);
      if(forecast!==xunSerial(state.time)||fastPace(state)!==(fast&&day==='下旬'))errors.push(i);
      if(i%13===0)reset();
    }
    for(const [turn,serial] of dates)if(paceSerialAtTurn(state,turn)!==serial)errors.push(turn);`);
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('dates.size'),240);
  assert.equal(run('heirAgeOf({birthTurn:20},state.turn,state)'),run('Math.floor((xunSerial(state.time)-22)/24)'));
});

test('下旬出生后切换快进，洗三与满月各行一次，设置反悔和旧档重读更新同一张卡',()=>{
  const {run,json}=calendar();
  run('newborn();captureXunStart();Game.setTimePace(true)');
  assert.deepEqual(json('[child().rites.washDue,child().rites.monthDue,state.pending.length]'),[21,21,1]);
  assert.match(run('state.pending[0].work.note'),/洗三礼：明年正月。满月礼：明年正月。/);
  run('Game.setTimePace(false);reset()');
  assert.equal(run('child().rites.monthDue'),22);
  run(`Game.setTimePace(true);delete child().rites.monthSerial;child().rites.monthDue=22;
    state.pending.push({...state.pending[0]});reset()`);
  assert.deepEqual(json('[child().rites.monthDue,state.pending.length]'),[21,1]);
  run('tick();reset();tickHeirRites()');
  assert.deepEqual(json('[child().rites.washDone,child().rites.monthDone,state.pending.length]'),[true,true,0]);
  assert.equal(run("state.chronicle.filter(x=>x.text.includes('宁和')&&x.text.includes('依例行了')).length"),2);
});

test('快进切回通常不会抢先办满月，流速调整与直接存档均保留原旬首快照',()=>{
  const {run,json}=calendar();
  run('state.time.fastMonth=state.fastPace=true;newborn();captureXunStart();state.energy=37;Game.setTimePace(false);persistCurrent()');
  assert.deepEqual(json('[fastPace(),paceDelta(1),child().rites.monthDue]'),[true,2,22]);
  assert.deepEqual(json('(()=>{const p=loadCurrent();return [p.state.energy,p.xunStart.state.energy,p.xunStart.state.fastPace]})()'),[37,100,false]);
  run('tick();reset()');
  assert.deepEqual(json('[child().rites.washDone,child().rites.monthDone,state.pending.length]'),[true,false,1]);
  run('tick()');
  assert.equal(run('child().rites.monthDone'),true);
});

test('存储拒写回滚设置与孕育日程，只有月份的旧孕档不重置孕月',()=>{
  const {run,json}=calendar();
  run(`newborn();captureXunStart();const store=localStorage.setItem;
    localStorage.setItem=()=>{throw Error('mock quota')};Game.setTimePace(true);localStorage.setItem=store`);
  assert.deepEqual(json('[state.fastPace,safePoint.state.fastPace,child().rites.monthDue,state.pending.length]'),[false,false,22,1]);
  run(`state.pregnancy={month:6,confirmed:true,health:'平稳'};reset();
    const first=JSON.stringify(state.pregnancy);reset()`);
  assert.equal(run('first===JSON.stringify(state.pregnancy)'),true);
  assert.equal(run('pregnancyTimeLeft(state,state.pregnancy)'),9);
  run('state.protagonist.attributes.体质=90;advancePregnancy({})');
  assert.equal(run('state.pregnancy.month'),6);
});

test('孩子改名不转嫁旧御令，同名无确据不冒认，开局心愿与已解除的旧禁令不限制相伴',()=>{
  const {run,json}=calendar();
  run(`newborn();child().age=15;delete child().birthTurn;
    state.mainLine={id:'fan',stage:5,fanScroll:{facts:{noPrivateVisit:'baby'}}};
    reset();child().previousName=child().name;child().name='宁嘉';
    const next={id:'next',name:'宁和',age:13,mother:state.protagonist.name};state.heirs.push(next);reset();`);
  assert.deepEqual(json('state.heirs.map(h=>heirVisitRestricted(state,h))'),[true,false]);
  assert.match(run("heirFamilyAccess(child(),'talk')"),/御前/);
  assert.equal(run("compactState(state,'日常').heirs[0].探视"),'御前已令不得单独相见');
  assert.equal(run("Game.trainHeir(0,'bond');state.energy"),100);
  run('child().noPrivateVisit=false;reset()');
  assert.equal(run("heirFamilyAccess(child(),'talk')"),'');
  run(`delete state.heirOrdersMigrated;delete child().noPrivateVisit;
    state.mainLine.fanScroll.facts.noPrivateVisit='宁和';reset();`);
  assert.deepEqual(json('state.heirs.map(h=>heirVisitRestricted(state,h))'),[false,false]);
  run('state.mainLine={id:"fan",stage:6};reset()');
  assert.deepEqual(json('state.heirs.map(h=>heirVisitRestricted(state,h))'),[false,false]);
});

test('整月旧档校准旬号时保留赴宴、献艺、同席差事和心愿次数，不跨月搬动',()=>{
  const {run,json}=calendar();
  run(`state.time.fastMonth=true;state.time.xun='上旬';const prev=xunSerial(state.time);
    state.lastFestPerfSerial=state.lastFestSerial=prev;
    state.wardrobeFeastAttire={serial:prev,fest:'chuxi'};
    state.feastOffice={job:{serial:prev,host:'甲'}};
    state.pending=[{id:'feast-duty-'+prev+'-lead',t:'主持宴仪',touch:state.turn}];
    state.longBuff={xun:prev,tong:4,an:0};
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));reload();reload()`);
  const n=run('prev')+1;
  assert.deepEqual(json('[xunSerial(state.time),state.lastFestPerfSerial,state.lastFestSerial,state.wardrobeFeastAttire.serial,feastJob().serial,state.longBuff.xun,state.longBuff.tong,state.pending[0].id]'),[n,n,n,n,n,n,4,'feast-duty-'+n+'-lead']);
  run("state.time.year++;state.time.xun='上旬';reload()");
  assert.deepEqual(json('[state.lastFestPerfSerial,state.lastFestSerial,state.longBuff.xun]'),[n,n,n]);
});

test('礼仪迁移只接无编号旧卡，不接同题的委托、交物、另案回话或同名孩子',()=>{
  const {run,json}=calendar();
  run(`newborn();const title=heirRiteTitle(child());
    const orders=[{id:'other',t:title,work:{note:'满月礼已行。',due:21},createdTurn:19},
      {id:'g',t:title,work:{due:22,delivery:{name:'绣鞋',count:2}}}];
    state.pending.push(...orders);reset();reset();
    const active=state.pending.map(x=>x.id);
    tick();reset();tick();reset();`);
  assert.deepEqual(json('active'),['heir-rites:baby','other','g']);
  assert.deepEqual(json('state.pending.map(x=>x.id)'),['other','g']);
  assert.deepEqual(json('[state.pending[1].work.delivery.name,state.pending[1].work.delivery.count]'),['绣鞋',2]);
  run(`delete child().rites;state.chronicle.push({orderId:'other',text:'「'+title+'」未成。'+HEIR_RITE_CLOSE_FALLBACK});
    reset()`);
  assert.equal(run('child().rites'),undefined);
  run(`state.heirs.push({...child(),id:'twin'});state.pending=[{t:title,touch:state.turn}];reset()`);
  assert.deepEqual(json('state.heirs.map(h=>!!h.rites)'),[false,false]);
  assert.equal(run('state.pending.length'),1);
});

test('旧礼成凭据要求完整状态栏，询问、预备、转述与互相矛盾的记录不充当已行',()=>{
  const {run,json}=calendar();
  run(`newborn();delete child().rites;
    const title=heirRiteTitle(child());
    state.pending=[{t:title,note:'请先查问洗三礼已行与否。'}];
    state.chronicle.push(...['若已行洗三礼，还要请太医吗？','她说满月礼已行。','满月礼已行，满月礼未办。','问过了，洗三礼已行？',
      '洗三礼已行，稍后再议满月。'].map(answer=>({text:'「'+title+'」进展。'+answer})));
    state.chronicle.push({text:'「'+title+'」未成。洗三礼已行。'});reset();reset()`);
  assert.deepEqual(json('[child().rites.washDone,child().rites.monthDone,state.pending.length]'),[false,false,1]);
  run("tick();tick();reset();tickHeirRites()");
  assert.deepEqual(json("['洗三','满月'].map(rite=>state.chronicle.filter(r=>r.text.includes('依例行了'+rite)).length)"),[1,1]);
});

for(const missing of ['entire','partial']){
  test('原编号日程恢复已行的洗三和未办的满月，无需再次扣费或重复记礼 '+missing,()=>{
    const {run,json}=calendar();
    run(`newborn();tick();
      const due=state.pending[0].work.due;
      const resources=[state.energy,state.protagonist.silver];
      ${missing==='entire'?'delete child().rites':'child().rites={}'};
      reset();reset();tickHeirRites();`);
    assert.deepEqual(json('[child().rites.washDone,child().rites.monthDone,child().rites.monthDue,state.pending.length,state.pending[0].id]'),
      [true,false,run('due'),1,'heir-rites:baby']);
    run('tick();reset();tickHeirRites()');
    assert.deepEqual(json("[child().rites.monthDone,state.pending.length,state.chronicle.filter(e=>e.text.includes('依例行了')).length]"),[true,0,2]);
    assert.deepEqual(json('[state.energy,state.protagonist.silver]'),json('resources'));
  });
}
test('孩子离宫后未行的礼停办，读档后不补办，也不反复通报',()=>{
  const {run,json}=calendar();
  run(`newborn();tick();child().status='已离宫';tick();reset();tick();`);
  assert.deepEqual(json('[child().rites.cancelled,child().rites.washDone,child().rites.monthDone,state.pending.length,heirMine(state).length]'),
    [true,true,false,0,0]);
  assert.equal(run("state.chronicle.filter(r=>r.text.includes('满月礼停办')).length"),1);
});
