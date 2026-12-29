// 独立复核在用发难规则，保留 check-layout-balance.mjs 的旧口径和执行结果。
// 使用 node tools/check-rules-response-balance.mjs [局数]。逐旬走发难与份例原案，份例逾期不申辩。只统计普通发难，止于实际终局。
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

const samples=Number(process.argv[2]||120);
assert.ok(Number.isSafeInteger(samples)&&samples>0);
const {ctx,json,run}=fixture();
Object.assign(ctx,{assert,samples});

function checkSession(){
  toast=()=>{};UI.flashDeltas=()=>{};UI.updateStatusbar=()=>{};schedulePalaceNotices=()=>{};
  const rules=LAYOUT_RULES,limits=rules.opening;
  const actors=['王贵妃','赵妃','李嫔','陈贵人'],friend='周嫔';
  function prepare(i,config){
    let seed=1220+i;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    sceneCtx=null;phase='FOCUS_SELECT';
    const npcs={[friend]:{name:friend,known:true,fear:48,rank:'嫔',profile:{traits:[]}}};
    const relationships={皇帝:{type:'宠爱',value:38},[friend]:{type:'好感',value:55}};
    for(const [j,id] of actors.entries()){
      npcs[id]={name:id,known:true,rank:['贵妃','妃','嫔','贵人'][j],fear:70-j*8,
        favor:config.competition?[60,45,25,15][j]:0,profile:{traits:['谨慎'],depth:'相熟'}};
      relationships[id]=!j&&config.feud?{type:'仇恨',value:-36}:{type:'好感',value:4*j};
    }
    state={noticeRunId:'局'+i,turn:0,time:{era:'景和',year:1,month:1,xun:'上旬'},energy:100,
      protagonist:{name:'沈月华',rank:'正六品 美人',silver:200,attributes:{体质:65,才华:70,忌惮:25}},
      npcs,relationships,heirs:[{mother:'李嫔',name:'康宁'}],world:{emperor:{name:'周景明'}},
      schemes:[],npcLife:{news:[]},secrets:[],plotMeta:{graceTurn:3},factions:[],
      inventory:[],pending:[],plots:[],chronicle:[],courtCrisis:{},xunBook:null};
  }
  // 与普通会面收场同一条通路。不同角色逐次确认，分类由模拟回包给出。
  function dispute(t){
    const j=Math.floor(t/4),id=actors[j%actors.length];
    const topic=['份银','书信','御前召见','宫物','两宫来往'][j%5];
    const cause='第'+t+'旬这桩事，我决不肯让。',quote='这次你要同我争，我便记下了。';
    sceneCtx={who:id,lines:[{who:'me',text:cause,listener:id,listeners:[id]},{who:'npc',name:id,text:quote}]};
    const p={scene:{state:'resolve'},statePatch:{npcMemory:{[id]:{quote,grievance:{target:'player',cause,topic}}}}};
    guardDialoguePatch(p,sceneCtx);
    const patch=settlementPatch(p,null,{choice:'剧情应对'});
    applyPatch(patch,castSetOf(p));
    sceneCtx=null;
    const note=state.npcs[id].memories.at(-1);
    assert.equal(note.turn,t);
    assert.equal(witnessedConflict(state,id,note)?.kind,COURT_CONFLICT_TOPICS[topic]);
  }
  function scenario(config,active){
    const {pregnant,provoked,turns}=config;
    let count=0,won=0,predicted=0,totalFear=0,lossPoints=0,most=0,both=0,afterYear=0,ends=0,played=0;
    const sources={},spread={},kinds={};
    for(let i=0;i<samples;i++){
      prepare(i,config);
      const people=new Map(),families=new Map(),refs=new Set(),interests=new Set(),why=[];
      let last=-100;
      for(let t=0;t<turns;t++){
        if(t)state.time=advanceTime(state.time);
        state.turn=t;state.energy=100;
        if(t===2&&pregnant)state.pregnancy={month:1,confirmed:true,confirmTurn:t,envy:actors.slice(1)};
        if(t===20)state.pregnancy=null;
        if(provoked&&t%4===1)dispute(t);
        schemeTick();
        played++;
        if(state.butterflyEnd){ends++;break}
        const sc=pendingResponse(),length=state.schemes.length;
        assert.equal(schemeTick().length,0);
        assert.equal(pendingResponse(),sc);
        assert.equal(state.schemes.length,length);
        if(!sc)continue;
        const {kind,source,interest}=sc.response,family=responseFamily(kind);
        assert.equal(sc.firedTurn,t);
        const gap=['rumor','frame'].includes(kind)?limits.seriousGap:limits.kindGap;
        assert.ok(t-last>=limits.gap);
        assert.ok(t-(people.get(sc.who)??-100)>=limits.actorGap);
        assert.ok(t-(families.get(family)??-100)>=gap);
        people.set(sc.who,t);families.set(family,t);last=t;
        const reason=source?.type||(interest.startsWith('pregnant:')?'喜讯':'交恶');
        why.push(reason);sources[reason]=(sources[reason]||0)+1;kinds[kind]=(kinds[kind]||0)+1;
        if(source){
          assert.ok(source.ref&&!refs.has(source.ref),source.ref);
          refs.add(source.ref);
          if(source.type==='旧怨'){
            assert.ok(provoked);
            assert.ok(state.npcs[sc.who].memories.some(m=>witnessedConflict(state,sc.who,m)?.ref===source.ref));
          }
          if(source.type==='争宠')assert.ok(config.competition);
        }else{
          const key=reason==='喜讯'?interest:sc.who+interest;
          assert.ok(!interests.has(key),key);interests.add(key);
          if(reason==='喜讯')assert.ok(state.pregnancy?.confirmed);
          else assert.ok(config.feud&&sc.who===actors[0]);
        }
        if(active){
          const before=responseOdds(sc);
          assert.ok(collectLayoutEvidence(state,sc,0)?.found);
          assert.equal(collectLayoutEvidence(state,sc,0),null);
          assert.equal(state.energy,100-rules.searchCost);
          assert.ok(askResponseAid(state,sc,friend)?.points);
          assert.equal(askResponseAid(state,sc,friend),null);
          assert.ok(responseOdds(sc).counter>=before.counter);
        }
        const prior=state.protagonist.attributes.忌惮,loss=responseDamage(state,sc);
        const odds=responseOdds(sc),rolled=layoutRoll(state,sc.id,t,odds.chance,sc.response.seed);
        assert.equal(odds.counter+odds.chance,100);
        assert.ok(odds.counter>=rules.min&&odds.counter<=100-rules.min);
        const receipt=resolveResponse(sc);
        assert.equal(receipt.chance,odds.counter);
        assert.equal(receipt.roll,99-rolled.roll);
        assert.equal(receipt.status,rolled.won?'failure':'success');
        assert.equal(receipt.roll<receipt.chance,!rolled.won);
        assert.equal(receipt.evidence.length,active?1:0);
        assert.equal(receipt.aid.length,active?1:0);
        assert.equal(resolveResponse(sc),null);
        assert.equal(pendingResponse(),undefined);
        assert.equal(schemeTick().length,0);
        assert.equal(state.schemes.length,length);
        assert.equal(state.energy,active?100-rules.searchCost:100);
        count++;predicted+=receipt.chance/100;
        if(t>=24)afterYear++;
        if(receipt.status==='success')won++;else{
          assert.ok(loss.loss>0);lossPoints+=layoutTier(sc.severity).gain;
        }
        totalFear+=state.protagonist.attributes.忌惮-prior;
        if(state.butterflyEnd){ends++;break}
      }
      const n=why.length;
      if(why.includes('交恶')&&why.includes('争宠'))both++;
      if(!provoked&&!pregnant){
        assert.ok(n<=Number(config.feud)+Number(config.competition));
        assert.equal(new Set(why).size,n);
      }
      most=Math.max(n,most);spread[n]=(spread[n]||0)+1;
    }
    const fmt=n=>Number(n.toFixed(4));
    return {name:config.name,active,turns,samples,played,ends,count,most,spread,sources,both,afterYear,kinds,
      expected:count?fmt(predicted/count):null,won:count?fmt(won/count):null,
      netFear:fmt(totalFear/samples),loss:fmt(lossPoints/samples)};
  }
  return scenario;
}
run('const auditScenario=('+checkSession.toString()+')()');
for(const [name,feud,competition,pregnant,provoked,turns] of [
  ['无冲突',false,false,false,false,20],['仅交恶',true,false,false,false,20],
  ['交恶与争宠',true,true,false,false,20],['另有喜讯',true,true,true,false,20],
  ['持续冲突',true,true,true,true,20],['四年无新冲突',true,true,true,false,96],
  ['四年持续冲突',true,true,true,true,96]
]){
  const config={name,feud,competition,pregnant,provoked,turns};
  const [passive,active]=[false,true].map(on=>{
    const result=json('auditScenario('+JSON.stringify(config)+','+on+')');
    console.log(JSON.stringify(result));
    if(!feud)assert.equal(result.count,0);
    if(samples>=100&&feud){
      assert.ok(result.count>0);
      assert.ok(Math.abs(result.expected-result.won)<Math.max(.03,2.5/Math.sqrt(result.count)));
      assert.ok(result.most<=Math.ceil(turns/3));
      if(!pregnant&&competition)assert.ok(result.both>0);
      if(provoked)assert.ok(result.sources.旧怨>0);
      if(provoked&&turns>24)assert.ok(result.afterYear>0);
    }
    return result;
  });
  if(samples>=100&&feud){
    assert.ok(active.won-passive.won>.10);
    assert.ok(active.netFear>passive.netFear);
    assert.ok(active.loss<passive.loss);
  }
}
