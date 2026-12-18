import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function fixture(){
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector(){return null}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},console,setTimeout(){},clearTimeout(){}});
  const run=source=>vm.runInContext(source,ctx);
  for(const n of ['content','rules','storage','consort-bonds','model','ui','game'])
    vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx,{filename:n+'.js'});
  run(`
    const B=ConsortBonds,cur=()=>state.consortBonds.current,step=()=>cur().steps.at(-1);
    function setup(){
      state={turn:1,time:{era:'景明',year:1,month:3,xun:'上旬'},energy:100,relationships:{},chronicle:[],
        world:{},protagonist:{name:'温柔',rank:'嫔'},npcs:{},factions:[]};
      for(const id of ['韩贵妃','郑才人','彭贵人','傅昭仪'])
        state.npcs[id]={name:id,rank:id.slice(1),known:true,profile:{traits:['清傲','谨慎']}};
      phase='FOCUS_SELECT'; B.tick();
    }
    let saves=0;
    function next(n=1){for(let i=0;i<n;i++){state.turn++;state.time=advanceTime(state.time,true); B.tick()}}
    function move(key){B.actOn(cur().start+'-'+cur().steps.length,String(key))}
    syncActionState=()=>saves++;toast=()=>{};UI.updateStatusbar=()=>{};UI.renderSheet=()=>{};
    setup();
  `);
  return run;
}

test('四篇三折，全部结局、交情与双方功绩，快进和读档不挪动回合',()=>{
  const run=fixture();
  for(const k of run('Object.keys(CONSORT_STORIES)')){
    for(let wins=0;wins<=3;wins++){
      run('setup();cur().key="'+k+'"');
      const {a,b}=run('cur()');
      for(let i=0;i<3;i++){
        const truth=run('step().truth'),hint=run('B.fill(cur(),B.act(cur()).clues[step().truth])');
        assert.ok(!run('UI.sheetBonds()').includes(hint));
        run('move("probe");move("probe")');
        assert.ok(run('UI.sheetBonds()').includes(hint));
        assert.ok(!run('B.recall(cur().a)').includes(hint));
        run('move('+(i<wins?truth:1-truth)+');move(1);next()');
        assert.equal(run('step().end'),undefined);
        const save=run('JSON.stringify(state)');
        run('state=JSON.parse(JSON.stringify(state));B.tick()');
        assert.equal(run('JSON.stringify(state)'),save);
        run('next()');
        if(i<2)run('next()');
      }
      const book=run('state.consortBonds'),r=book.past[0];
      assert.equal(book.current,undefined);
      assert.equal(r.award,Math.max(0,wins-1));
      assert.equal(run('state.energy'),76);
      assert.equal(run('state.npcLife.news.length'),6);
      assert.doesNotMatch(run('UI.sheetBonds()'),/[甲乙]|undefined/);
      assert.equal(Object.keys(run('state.relationships')).length,0);
      for(const [id,other] of [[a,b],[b,a]]){
        const arc=run('state.npcs["'+id+'"].lifeArc');
        assert.equal(arc.ties[other],8*(2*wins-3));
        assert.equal(arc.credits?.length||0,Number(id===a?wins>=2:wins===3));
      }
    }
  }
});

test('眼线只免打听费用，未知交情不提前揭露；同回合反查与重复提议都不扣费',()=>{
  const run=fixture();
  run(`
    const {a,b}=cur();
    state.npcs[a].lifeArc={ties:{[b]:-31}};
    state.npcs[a].spy={active:true,since:0};
  `);
  assert.doesNotMatch(run('UI.sheetBonds()'),/结怨/);
  run('B.inquire(a,b);B.inquire(b,a);move("probe");move("probe")');
  assert.equal(run('state.energy'),100);
  assert.equal(run('saves'),2);
  assert.match(run('UI.sheetBonds()'),/结怨/);
  run('state.npcs[a].lifeArc.ties[b]=32;state.npcs[a].spy.active=false;move(0);move(1)');
  assert.equal(run('state.energy'),95);
  assert.match(run('UI.bondContacts(a)'),/结怨/);
  run('next();B.inquire(b,a);B.inquire(a,b)');
  assert.equal(run('state.energy'),92);
  assert.match(run('UI.bondContacts(a)'),/知交/);
  assert.equal(run('state.consortBonds.seen.length'),1);
});

test('不插手也可走完，退场停演，重逢按最新交情而非旧结局',()=>{
  const run=fixture();
  run('const {a,b}=cur(); next(8);const old=state.consortBonds.past[0];');
  assert.equal(run('old.steps.every(x=>x.end&&x.choice==null)'),true);
  assert.equal(run('state.energy'),100);
  run('next(5);state.npcs[a].lifeArc.ties[b]=-30;next();B.tick()');
  assert.ok(run('old.reunion.text===B.fill(old,B.story(old).later[0])'));
  assert.equal(run("state.npcLife.news.filter(x=>x.kind.startsWith('往来/再会')).length"),1);
  run('setup();state.npcs[cur().a].dead=true;move("probe");next(2)');
  assert.ok(run('state.consortBonds.past[0].interrupted'));
  assert.equal(run('state.consortBonds.seen.length'),0);
  assert.equal(run('state.energy'),100);
  assert.equal(run('state.npcs[cur().a].dead'),undefined);
});

test('无精力、非空闲、禁足、宫外、错误回合和冒名操作均被拦下',()=>{
  const run=fixture();
  run(`
    const {a,b}=cur();
    function tryBoth(){move("probe");move(1);B.inquire(a,b)}
    state.energy=2;tryBoth();state.energy=88;
    phase='SCENE';tryBoth();phase='FOCUS_SELECT';
    state.courtCrisis={effect:{kind:'charge',until:3}};tryBoth();delete state.courtCrisis;
    state.outsidePalace='paid';tryBoth();delete state.outsidePalace;
    B.inquire('宫外人',a);B.inquire(a,a);B.actOn('19-2','0');move('fake');
  `);
  assert.equal(run('saves'),0);
  assert.equal(run('state.energy'),88);
  assert.equal(run('step().choice'),undefined);
});
