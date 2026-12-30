// node tools/check-layout-balance.mjs [重复局数]。不访问玩家存档或模型。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const samples=Number(process.argv[2]||120);
const ctx=vm.createContext({console,assert,location:{search:'',protocol:'file:'},document:{documentElement:{dataset:{}},
  addEventListener(){}},window:{addEventListener(){}},navigator:{},setTimeout(){},localStorage:{getItem(){return null}},samples});
for(const n of ['content','rules','storage','model','ui','game'])
  vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx,{filename:n});
const run=s=>vm.runInContext(s,ctx);
run(`
let rng=23;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
toast=()=>{};UI.flashDeltas=()=>{};UI.updateStatusbar=()=>{};schedulePalaceNotices=()=>{};
function draws(){
  const count=100000, buckets=Array(100).fill(0),early=Array(3).fill(0);
  let triples=0;
  for(let i=0;i<count;i++){
    const t=i*2+4,s={noticeRunId:'局'+i,protagonist:{name:'沈月华'+i},world:{emperor:{name:'周景明'}}};
    const one=(turn,index)=>99-layoutRoll(s,'sc-'+turn+'-'+index,turn,50).roll;
    buckets[one(t,i)]++;
    let all=true;
    for(let j=0;j<3;j++)if(one(4+j*2,j)<37+j)early[j]++;else all=false;
    if(all)triples++;
  }
  return {count,min:Math.min(...buckets),max:Math.max(...buckets),odds:early.map(n=>n/count),triples:triples/count};
}
function game(i,pregnant,competition){
  rng=1220+i;const actors=['王贵妃','赵妃','李嫔','陈贵人'];
  state={noticeRunId:'局'+i,turn:0,time:{year:1,month:1,xun:'上旬'},energy:100,protagonist:{name:'沈月华',
    rank:'正六品 美人',silver:200,attributes:{体质:65,才华:70,忌惮:25}},world:{emperor:{name:'周景明'}},
    relationships:{皇帝:{type:'宠爱',value:38},周嫔:{type:'好感',value:55}},
    npcs:{周嫔:{name:'周嫔',known:true,fear:48,rank:'嫔',profile:{traits:[]}}},schemes:[],npcLife:{news:[]},secrets:[],
    plotMeta:{graceTurn:3},factions:[],inventory:[],pending:[],plots:[],chronicle:[],courtCrisis:{},xunBook:null};
  for(const [j,id] of actors.entries()){
    state.npcs[id]={name:id,known:true,rank:['贵妃','妃','嫔','贵人'][j],fear:70-j*8,favor:competition?[60,45,25,15][j]:0,
      profile:{traits:['谨慎'],depth:'相熟'}};
    state.relationships[id]=j===0?{type:'仇恨',value:-36}:{type:'好感',value:4*j};
  }
  state.heirs=[{mother:'李嫔',name:'康宁'}];
  if(pregnant)state.pregnancy={month:1,confirmed:true,confirmTurn:2,envy:actors.slice(1)};
  return actors;
}
function play(pregnant,active,provoked,turns,competition){
  let count=0,won=0,predicted=0,fear=0,cost=0,most=0,least=Infinity,shortestIntervals=0,afterFirstYear=0;
  const types={},damage={};
  const spread={},sources={};
  for(let i=0;i<samples;i++){
    const actors=game(i,pregnant,competition),reasons=new Set(),refs=new Set();let last=-100,n=0;
    const people={},kinds={};
    for(let t=0;t<turns;t++){
      state.turn=t;state.time={era:'景和',year:1+Math.floor(t/24),month:1+Math.floor(t%24/2),xun:t%2?'下旬':'上旬'};
      state.energy=100;if(t===20)state.pregnancy=null;
      if(provoked&&t%4===1){
        const id=actors[Math.floor(t/4)%actors.length];
        state.npcs[id].memories=[{turn:t,text:'主控在第'+t+'旬驳斥了她对'+['交割簿','书信','侍寝','宫物印记','盟友'][Math.floor(t/4)%5]+'的说法。'}];
      }
      schemeTick();const sc=pendingResponse();
      if(!sc)continue;
      const {kind,source,interest}=sc.response;
      const reason=source?.type||(interest.startsWith('pregnant:')?'喜讯':'交恶');
      sources[reason]=(sources[reason]||0)+1;
      if(reason==='交恶')assert.equal(sc.who,actors[0]);
      else if(reason==='喜讯')assert.ok(pregnant&&state.pregnancy?.confirmed);
      else if(reason==='争宠')assert.ok(competition);
      else assert.ok(provoked&&reason==='旧怨',reason);
      if(source){
        assert.ok(source.ref&&!refs.has(source.ref),source.ref);
        refs.add(source.ref);
      }
      // 原局的交恶、同一胎喜讯及同一场争宠均不得重复开案。另有新争端按来源逐条核对。
      if(reason!=='旧怨')assert.ok(!reasons.has(reason),reason);
      reasons.add(reason);
      const c=LAYOUT_RULES.opening;
      const gap=['rumor','frame'].includes(kind)?c.seriousGap:c.kindGap;
      if(t-last<c.gap||t-people[sc.who]<c.actorGap||t-kinds[responseFamily(kind)]<gap)throw Error('冷却被穿透');
      if(t-last===c.gap)shortestIntervals++;
      if(t>=24)afterFirstYear++;
      types[kind]=(types[kind]||0)+1;
      people[sc.who]=kinds[responseFamily(kind)]=last=t;
      if(active){collectLayoutEvidence(state,sc,0);askResponseAid(state,sc,'周嫔')}
      const before=state.protagonist.attributes.忌惮,loss=responseDamage(state,sc);
      const r=resolveResponse(sc);n++;count++;predicted+=r.chance/100;
      if(r.status==='success')won++;else{
        if(!loss.loss)throw Error('无代价案件');
        cost+=layoutTier(sc.severity).gain;
        damage[r.purpose]=(damage[r.purpose]||0)+loss.loss;
      }
      fear+=state.protagonist.attributes.忌惮-before;
    }
    most=Math.max(n,most);least=Math.min(n,least);spread[n]=(spread[n]||0)+1;
  }
  const fmt=n=>Number(n.toFixed(3));
  return {pregnant,active,provoked,turns,competition,sources,samples,count,perGame:fmt(count/samples),least,most,spread,
    expected:fmt(predicted/count),won:fmt(won/count),netFear:fmt(fear/samples),lossInTierPoints:fmt(cost/samples),types,damage,afterFirstYear,shortestIntervals};
}`);
const dist=run('draws()');
console.log(JSON.stringify(dist));
assert.ok(dist.min>800&&dist.max<1200);
for(const [j,p] of dist.odds.entries())assert.ok(Math.abs(p-(37+j)/100)<.006);
assert.ok(Math.abs(dist.triples-.37*.38*.39)<.004);
for(const args of [[false,false,20,false],[false,false,20],[true,false,20],[true,true,20],[true,false,96],[true,true,96]]){
  const [pregnant,provoked,turns,competition=true]=args;
  const pair=[false,true].map(active=>run('play('+[pregnant,active,provoked,turns,competition].join(',')+')'));
  for(const a of pair)console.log(JSON.stringify(a));
  if(!provoked){
    // 仅交恶的旧上限仍为 1，混合样本还须逐项验证额外来源确实存在，单胎只算一次。
    for(const p of pair){
      assert.ok(p.most<=1+Number(competition)+Number(pregnant));
      if(samples>=100){
        assert.ok(p.sources.交恶>0);
        if(competition)assert.ok(p.sources.争宠>0);
        if(pregnant)assert.ok(p.sources.喜讯>0);
      }
    }
  }
  for(const entry of pair)assert.ok(Math.abs(entry.expected-entry.won)<Math.max(.03,2.5/Math.sqrt(entry.count)));
  if(samples>=100){
    assert.ok(pair[0].most<=Math.ceil(turns/3));
    assert.ok(pair[1].won-pair[0].won>.10);
    assert.ok(pair[1].lossInTierPoints<pair[0].lossInTierPoints);
    assert.ok(pair[0].netFear<pair[1].netFear);
  }
}
