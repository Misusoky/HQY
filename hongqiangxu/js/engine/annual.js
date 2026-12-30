'use strict';
// 按正月入册。一份身世只用一次，出现顺序由本局种子和在册者性情共同决定。
const Yearbooks=new Map();
const ANNUAL_RANKS={
  high:['贵人','才人','美人'],mid:['才人','美人','宝林','常在'],
  low:['宝林','常在','答应','选侍','更衣','采女']
};
const GARDEN_WINGS=['兰林殿','承香殿','临华殿','猗兰殿','露华宫','绮春阁','明光殿','明霞宫','秋水阁','宜春宫','清思殿',
  '宣明殿','流芳阁','昭德宫','兰若轩','玉华阁','临芳宫','延和殿','紫兰宫','云水轩','镜澜阁','兰雪轩','采薇宫','双桐轩','玉茗阁','凝雪轩'];
function annualBook(key,title,origin,house,traits,voice,first,second){
  requireGame(!owns(Profiles,key)&&owns(ANNUAL_RANKS,origin)&&voice.length===7&&traits[5].length===6);
  Yearbooks.set(key,{key,title,origin,house});
  Profiles[key]=traits;
  PersonalVoices[key]=voice.slice(0,4);
  GIFT_LINES[key]=voice.slice(4,6);
  LETTER_REPLY[key]=voice[6];
  const [label,branchA,branchB,rest,...choices]=second;
  // 后一回先照上次的答复承接。即使两人日后不再亲近，已经发生的那一段也不会改写。
  personalBook(key,title,[
    [first[0],first[1],first.slice(2),{weight:26}],
    [label,s=>(s.events['court.'+key+'.1'].choice===0?branchA:branchB)+'|'+rest,choices,
      {weight:24,delay:2,bond:7,trust:3}]
  ]);
}
function annualChoice(s){
  const used=new Set(s.roster.map(id=>s.npcs[id].part)),freq={};
  for(const id of consorts(s))for(const t of s.npcs[id].profile.traits)freq[t]=(freq[t]||0)+1;
  const list=[...Yearbooks.values()].filter(r=>!used.has(r.key));
  const weight=r=>Profiles[r.key].slice(0,2).reduce((v,t)=>v+(freq[t]||0),0);
  const rare=Math.min(...list.map(weight));
  return weighted(list.filter(r=>weight(r)<=rare+1),r=>(r.origin==='high'?.22:.39)/(1+weight(r)-rare));
}
function annualConsortName(s,short){
  const used=new Set([s.protagonist.name,s.world.emperor.name,...Object.keys(s.relationships),
    ...Object.values(s.npcs).flatMap(n=>[n.name,n.realName]),...s.heirs.map(h=>h.name),
    ...Romance.ids.map(id=>Romance.person(s,id)?.name)]);
  for(const surname of wlShuffle(WORLD_LIB.surnames)){
    const name=surname+short;
    if(used.has(name))continue;
    const given=wlPick(WORLD_LIB.givenNames.filter(g=>!used.has(surname+g)&&g!==short));
    if(given)return {name,realName:surname+given};
  }
  throw new RuleError('名册中已有同名者。');
}
function grantRoom(s,id,reassign=false){
  const options=residenceOptions(s,id);
  if(options.length){
    const small=options.filter(p=>p!=='椒房殿').slice(0,4);
    const palace=small.length?wlPick(small):options[0];
    return residenceWrite(s,id,palace,residenceRankHall(residenceRank(s,id)));
  }
  const extra=GARDEN_WINGS.find(x=>!residencePalaces(s).includes(x));
  const move=extra&&residenceApply(s,id,extra,{build:true,record:reassign,reason:'按位份分配宫室'});
  requireGame(move,'现有宫室都已住满。');
  return reassign?move:residenceOf(s,id);
}
function annualConsortIntake(s,book){
  const year=s.time.year;
  if(year<=s.lastConsortYear)return;
  book??=annualChoice(s);
  if(!book)return;
  const available=list=>list.filter(t=>courtVacant(s,t));
  const vacant=available(ANNUAL_RANKS[book.origin]),other=vacant.length?[]:available(['官女子',...Object.keys(WL_LOW_RANKS)]);
  const short=vacant.length?wlPick(vacant):other[0];
  if(!short)return;
  s.lastConsortYear=year;
  const {name:id,realName}=annualConsortName(s,short);
  const rank=WL_LOW_RANKS[short]||rankWithGrade(short),age=wlInt(18,19),traits=Profiles[book.key].slice(0,2);
  const time=fmtTime(),profile={traits,biography:[{time,text:'出身'+book.house,src:'名册',birthRecord:true}],recent:[],depth:'听说',impressions:{}};
  const n=s.npcs[id]={name:id,rank,realName,entered:s.turn,entryYear:year,age,trust:0,met:false,known:true,faction:'',profile,
    favor:clamp01_100(10+rankScoreOf(rank)*2+wlInt(-4,8)),avatarCat:'consort'};
  s.relationships[id]={type:'好感',value:0};
  n.avatar=giveAvatar(s,id,rank,traits,age,'consort');
  ensureNpcSkills(n,id);ensureConsortVitality(id,n,true);
  bindProfile(s,id,book.key);s.roster.push(id);
  grantRoom(s,id);
  const allies=s.factions.filter(f=>!f.defunct&&f.members.length<12&&f.leader&&
    factionMemberRank(factionLeaderKey(s,f),s)>=courtStanding(rank));
  if(allies.length&&dice()<.4){
    const f=wlPick(allies);
    n.faction=f.name;f.members.push(id);pruneFactionMembers(f,s);recalcFactionPower(s);
  }
  const message='新入宫的'+actorName(id)+'，出身'+book.house+'，住在'+n.residence+'。';
  chronicleAdd(message);brief(message,id,'名册');
  return id;
}
hooks.turn.push(s=>{
  if(s.time.year>s.lastConsortYear)annualConsortIntake(s);
});
