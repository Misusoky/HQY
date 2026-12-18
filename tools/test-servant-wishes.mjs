import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

function fixture(){
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector(){return {}}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  const run=code=>vm.runInContext(code,c);
  for(const name of ['content','rules','storage','model','ui','game'])run(readFileSync('js/'+name+'.js','utf8'));
  run(`
    function setup(e){
      const sv=servantRecord(e); sv.wisdom=50;
      state={turn:8,time:{era:'绍兴',year:1,month:5,xun:'上旬'},energy:25,
        protagonist:{name:'云',rank:'妃',silver:15,skills:Object.fromEntries(SKILL_POOL.map(k=>[CR_SKILLNAME[k],20])),attributes:{}},
        world:{},npcs:{甲:{name:'甲',rank:'宫人',servant:sv}},servantIds:['甲'],relationships:{甲:{type:'好感',value:32}}};
      phase='FOCUS_SELECT';
    }
    var saves=0;syncActionState=()=>{saves++};toast=()=>{};UI.updateStatusbar=()=>{};UI.renderSheet=()=>{};
    setup(SERVANT_LIB[1]);
  `);
  return run;
}

test('三十人十二艺，三条办理方式过存档再收信，六十种结局不串线',()=>{
  const run=fixture(),texts=new Set();
  assert.equal(run('SERVANT_LIB.length'),30);
  assert.equal(run('new Set(Object.values(HOUSEHOLD_TALES).map(t=>t.art)).size'),12);
  for(let i=0;i<30;i++)for(const path of ['teach','hire','own']){
    const solo=path==='own';
    run('setup(SERVANT_LIB['+i+'])');
    assert.match(run('UI.gongServantHtml()'),/有心愿/);
    const tale=run('servantTale(servantOf("甲"))');
    assert.ok(run('UI.sheetServantDetail("甲")').includes(tale.opening));
    run('Game.servantWish("甲","'+path+'");Game.servantWish("甲","'+path+'")');
    assert.equal(run('state.energy'),path==='teach'?20:25);
    assert.equal(run('state.protagonist.silver'),path==='hire'?10:15);
    assert.equal(run('servantWishView("甲").status'),'等回音');
    run('state=JSON.parse(JSON.stringify(state));state.turn++;servantWishTick()');
    if(solo){
      assert.equal(run('npcLifeReadyNews().length'),0);
      run('state.turn++;servantWishTick()');
    }
    run('servantWishTick()');
    assert.equal(run('npcLifeReadyNews().length'),1);
    assert.ok(run('privateCourtNews(npcLifeReadyNews()[0].kind)'));
    assert.match(run('UI.sheetServantDetail("甲")'),/听回话/);
    assert.match(run('servantSceneBrief("甲").known.wish'),/尚未回话/);
    run('npcLifeReadNews(npcLifeReadyNews());state.turn+=20;Game.servantWish("甲","listen");Game.servantWish("甲","listen")');
    assert.equal(run('servantAffinity("甲")'),solo?37:35);
    assert.equal(run('servantOf("甲").wisdom'),solo?50:path==='teach'?56:53);
    const result=solo?tale.own:tale.helped;
    const after=run('UI.sheetServantDetail("甲")');
    assert.ok(after.includes(result));
    assert.ok(!after.includes(solo?tale.helped:tale.own));
    assert.ok(run('servantSceneBrief("甲").known.wish').includes(result));
    texts.add(result);
  }
  assert.equal(texts.size,60);
  assert.equal(run('saves'),180);
});

test('不可越过费用、阶段、在册与离场条件，旧档无编号不套用剧情',()=>{
  const run=fixture();
  run('state.energy=0;state.protagonist.silver=0');
  for(const k of ['hire','teach','mentor','listen','bad'])assert.ok(run('servantWishAct("甲","'+k+'").error'));
  run('state.energy=50;state.protagonist.skills={书法:19}');
  assert.ok(run('servantWishAct("甲","teach").error'));
  run('phase="SCENE"');
  assert.ok(run('servantWishAct("甲","own").error'));
  for(const setup of ['state.npcs.甲.dead=true','state.servantIds=[]','servantOf("甲").status="已遣出"','delete servantOf("甲").poolId']){
    run('setup(SERVANT_LIB[1]);'+setup);
    assert.equal(run('servantWishView("甲")'),null);
  }
});

test('教理事不顶替原差事，任掌事后才生效，连点不会重复消耗',()=>{
  const run=fixture();
  run('setServantAffinity("甲",20);Game.servantWish("甲","own");state.turn+=2;Game.servantWish("甲","listen");Game.servantWish("甲","mentor")');
  assert.equal(run('state.energy'),25);
  run('setServantAffinity("甲",30);Game.servantWish("甲","mentor");Game.servantWish("甲","mentor")');
  assert.equal(run('state.energy'),15);
  assert.equal(run('servantOf("甲").skill'),'账目');
  assert.equal(run('stewardLoyaltyBonus()'),0);
  run('servantWriteJobs(servantOf("甲"),["掌事"]);state=JSON.parse(JSON.stringify(state));ensureServants(state)');
  assert.equal(run('stewardLoyaltyBonus()'),10);
});
