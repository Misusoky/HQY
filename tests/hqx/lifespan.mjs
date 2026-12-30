// 连续跨年。宫室、品级、退出、动机及此前发生的处分逐年核对。
import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import assert from 'node:assert/strict';
export const growthExtras='Archive,Yearbooks,hospitalCare,courtInExile,RESIDENCE_SIDE_CAP,residenceRankHall,residenceParts,residenceOf,residenceRank,rankScoreOf,rankTitleOf,courtCount,npcStoryExit,paceElapsedSince,heirMine';
export function checkRoster(s,t){
  const alive=t.consorts(),roster=s.roster,keys=new Set(),occupants=new Map();
  for(const id of roster){
    const n=s.npcs[id];
    assert(!keys.has(n.part));keys.add(n.part);
    assert(n.age>=18&&n.part&&n.profile.traits.length>=2&&n.avatar&&n.silver>=0&&n.ledger.length<=12,id);
    assert.equal(Boolean(n.status),!alive.includes(id));
    if(n.status){
      assert(t.npcStoryExit(s,id));
      assert(!n.allied&&!n.spy?.active&&!n.lifeArc.pregnancy&&!n.authority);
      assert(!s.cases.some(c=>!c.closed&&(c.by===id||c.target===id||c.aides.includes(id))));
      continue;
    }
  }
  for(const id of [...alive,...(!t.courtInExile(s)?['player']:[])]){
    const r=t.residenceOf(s,id),data=t.residenceParts(s,r),rank=t.residenceRank(s,id);
    assert(data,'名册缺住处 '+id);
    const {palace,hall}=data;
    const seat=occupants.get(palace)||{main:[],side:[]};
    seat[hall==='正殿'?'main':'side'].push(id);
    occupants.set(palace,seat);
    assert.equal(hall,t.residenceRankHall(rank),[id,r,rank,s.seed,s.turn].join('/'));
    assert(seat.main.length<=1&&seat.side.length<=t.RESIDENCE_SIDE_CAP,'宫室超额 '+palace+' '+JSON.stringify(seat));
  }
  for(const [grade,row] of Object.entries(s.courtTable)){
    const count=t.courtCount(s,grade);
    assert(count<=row.cap,[s.seed,s.turn,grade,count,row.cap].join('/'));
  }
  for(const p of Object.values(s.npcLife.bonds||{}))if(p.retired)assert(!p.ally&&p.owed.every(n=>!n));
  return {alive:alive.length,retired:roster.length-alive.length,roles:keys.size,rooms:occupants.size};
}
export function healthcare(g){
  const {s,api,go,d,play}=g,p=s.protagonist;
  if(!api.courtInExile(s)&&api.hospitalCare().gain>=5&&p.silver>=5&&p.attributes.体质<32){
    go('hospital');d('health','examine');play();d('health','treat');go('home');
    return true;
  }
  return false;
}
export function lifespan(seed,fast=true,keep=false){
  const g=driver(seed,{family:seed%6,emperor:seed%10},growthExtras);
  const {s,api,play,d,next,income}=g;
  play();
  if(fast)d('pace',true);
  const start=s.time.year;let year=start,visits=0,ageSave;
  let extra=0,people=0;
  checkRoster(s,api);
  while(!s.butterflyEnd){
    assert(s.turn<1300);
    income();if(healthcare(g))visits++;
    if(keep&&!ageSave&&api.LifeEndings.available(s).includes('age'))ageSave=saveText(g);
    next();
    if(s.time.year!==year||s.butterflyEnd){
      year=s.time.year;
      const row=checkRoster(s,api);
      people=Math.max(people,row.alive);
      extra=Math.max(extra,s.world.extraPalaces?.length||0);
      const expected=Math.min(year-start,api.Yearbooks.size);
      assert.equal(s.roster.length,expected+8,JSON.stringify({seed,year,now:year-start,turn:s.turn,entered:s.roster.length-8}));
    }
  }
  const elder=s.npcs.太后;
  if(elder?.age>76)assert(!!elder.dead&&s.dowagerObituary?.title===s.world.dowager.title);
  if(!elder)assert(!s.dowagerObituary);
  const summary={seed,fast,dowager:!elder?'无':elder.dead?'已故':elder.poorHealth?'停访':'在宫',turn:s.turn,years:year-start,visits,entered:s.roster.length-8,extra,people,ending:s.butterflyEnd.id,
    silver:s.protagonist.silver,children:api.heirMine(s).length,actions:g.history.length};
  if(keep)return {g,summary,ageSave,final:saveText(g)};
  return summary;
}
if(direct(import.meta.url)){
  for(const seed of process.argv.slice(2).length?process.argv.slice(2).map(Number):[57,96,108,226])console.log(lifespan(seed));
}
