'use strict';
// 沿用黑市两种架空材料、夹页所列四种虚构成品与 v522 的旬效。
// 使用原因留在本人记录。其他宫室只能看见确已发生的病情、退出或证人。
const HIDDEN_FORMULA_ENERGY=20,HIDDEN_FORMULA_USE_COST=5;
const BLACK_MARKET_GOODS=[
  ...HIDDEN_FORMULAS.map(f=>({id:f.id,name:f.material,price:f.price,material:true,kind:f.skill})),
  {id:'mist',name:'迷魂香',price:65}
];
function knownFormulas(s=state){return HIDDEN_FORMULAS.filter(f=>s.library.hiddenFormulas?.includes(f.id))}
function newPages(s=state){
  return HIDDEN_FORMULAS.filter(f=>!s.library.hiddenFormulas?.includes(f.id)&&craftSkillValue(f.skill)>f.threshold);
}
commands.pages=()=>{
  atPlace('library');
  const found=newPages();
  requireGame(found.length);
  spend(LIB_SEARCH_COST);
  (state.library.hiddenFormulas??=[]).push(...found.map(f=>f.id));
  note('找到'+found.map(f=>f.title).join('、')+'，已抄录在手作的夹页中。');
};
commands.shadow=id=>{
  atPlace('blackMarket');
  const b=BLACK_MARKET_GOODS.find(x=>x.id===id);requireGame(b);
  spend(0,b.price);
  addToInventory([{name:b.name,src:'黑市',note:'黑市禁物',count:1,pawnable:false,usable:!b.material,
    ...(b.material?{mat:true,matKind:b.kind,matTier:4,matTags:['禁物']}:{})}]);
  note('你收好'+b.name+'，付清了银子。');
};
function secretProduct(id){
  const f=knownFormulas().find(f=>f.products.some(v=>v.id===id));
  return f&&{f,p:f.products.find(p=>p.id===id)};
}
commands.recipe=id=>{
  atPlace('home');
  const e=secretProduct(id);requireGame(e);
  const {f,p}=e;
  requireGame(craftSkillValue(f.skill)>f.threshold&&craftInventoryCount(f.material)>0&&state.energy>=HIDDEN_FORMULA_ENERGY);
  const it=craftCommit({materials:[{name:f.material,count:1,kind:f.skill,tier:4}],energy:HIDDEN_FORMULA_ENERGY,inspiration:''},
    {name:p.name,category:f.skill,quality:'珍品',traits:['禁物'],description:'按藏书阁残方亲制，收在一只素匣里。',effect:p.effect,usable:true,
      pawnable:false,hiddenFormula:id},state);
  requireGame(it);note('你把'+p.name+'收进匣子。');
};
function spyAvailable(id){
  const n=state.npcs[id];return inCourt(id)&&n.known&&n.spy?.active&&!n.spy.exposed;
}
commands.secret=(uid,id)=>{
  atPlace('home');
  const it=goods(uid),n=state.npcs[id],p=secretProduct(it?.hiddenFormula)?.p;
  requireGame(p&&p.name===it.name&&!it.displayed&&it.usable&&!it.pieceId&&!it.plotId&&spyAvailable(id)&&!courtDetained(),'需有仍在对方宫中当差的眼线。');
  const fx=n.secretFormulaEffects??={};
  requireGame(!fx[p.kind]&&!fx.death&&!(p.kind==='fertility'&&n.lifeArc?.pregnancy),'眼线没有接下这趟差事。');
  spend(HIDDEN_FORMULA_USE_COST);requireGame(consumeInventoryRef(it));
  if(p.kind==='weak')fx.weak={next:state.turn+1,left:3,loss:p.loss};
  if(p.kind==='fertility')fx.fertility={start:state.turn+1,end:state.turn+7};
  if(p.kind==='death')fx.death={due:state.turn+1};
  n.spy.poisonAssisted=true;
  chronicleAdd('你把'+p.name+'交给安插在'+actorName(id)+'身边的眼线。');note('眼线已取走匣子。');
};
hooks.turn.unshift(s=>{
  for(const id of consorts(s)){
    const n=s.npcs[id],effects=n.secretFormulaEffects;
    if(!effects)continue;
    const weak=effects.weak;
    if(weak&&s.turn>=weak.next){
      n.formulaVitality=hiddenFormulaVitality(n,id)-weak.loss;
      weak.next=s.turn+1;if(--weak.left===0)delete effects.weak;
      if(n.formulaVitality>=0){
        n.convalescing={until:s.turn+3,prior:n.convalescing?.prior||n.health||'康健'};n.health='病中';
        if(spyAvailable(id))brief(actorName(id)+'身边的眼线说，今日又去请了太医。',id,'眼线');
      }
    }
    if(n.formulaVitality<0||effects.death?.due<=s.turn){
      delete n.secretFormulaEffects;exitCourt(id,'已故');continue;
    }
    if(effects.fertility&&s.turn>=effects.fertility.end)delete effects.fertility;
    if(!Object.keys(effects).length)delete n.secretFormulaEffects;
  }
});
// 香只引出本人知道的事情。不可用来窥读玩家未接触过的案卷，亦不可在夜间或感情线使用。
function mistQuestion(q,uid,topic){
  const s=state,id=q.actor,n=s.npcs[id];
  requireGame(inCourt(id)&&q.mode==='visit'&&['visit','writing','taste'].includes(topic));
  if(!q.mist){
    const it=goods(uid);
    requireGame(it?.name==='迷魂香'&&['黑市','商城购入'].includes(it.src)&&!it.displayed&&!it.mat&&!it.pieceId&&it.usable);
    once('mist/'+id);spend(focusEnergyCost('使用道具'));requireGame(consumeInventoryRef(it));
    const gap=courtStanding(n.rank)-courtStanding(s.protagonist.rank);
    if(dice()>=(gap>=5?.25:gap>=3?.50:.80)){
      changeRelation(id,-4,-2);return sayBack(q,'这味香{我}不认得。请把窗子打开，今日少坐一会儿吧。');
    }
    q.mist=[];
  }
  requireGame(q.mist.length<3&&!q.mist.includes(topic));
  q.mist.push(topic);
  if(topic==='taste'){
    const t=npcTasteOf(s,id),k=firstVisibleTaste(s,id,t);
    if(k){
      const r=revealMatchedNpcTaste(s,id,{id:k,value:t.values[k]});
      return sayBack(q,'*'+TASTE_TALK[k].replace('某人',actorName(id)).replace('某物',r.value));
    }
    return sayBack(q,'喜欢什么，{您}不是早就知道了吗？');
  }
  if(topic==='writing'){
    const c=s.cases.find(x=>x.view&&!x.closed&&x.knows.includes(id)&&(x.by===id||x.target===id));
    if(c){
      const text=c.by===id?actorName(id)+'承认去查过'+actorName(c.target)+'的'+OFFENCES[c.topic].book+'。':
        actorName(id)+'提到有人来核对'+OFFENCES[c.topic].book+'。';
      learn(c,'私下问话',text,c.by===id,'',false);return sayBack(q,'*'+text);
    }
    return sayBack(q,'要打听哪宫的用度？{您}问到{我}这里，{我}也说不出什么。');
  }
  const pair=Object.values(s.npcLife.bonds||{}).find(p=>p.ids.includes(id)&&p.events.some(e=>e.by===id&&PalaceBonds.canTell(e,id)&&!p.seen.some(x=>x.ref===e.ref)));
  if(!pair)return sayBack(q,'{我}这里的门常关着，若有帖子，门上总会留下来。');
  const e=pair.events.findLast(e=>e.by===id&&PalaceBonds.canTell(e,id)&&!pair.seen.some(r=>r.ref===e.ref));
  if(!PalaceBonds.reveal(s,id,pair.ids.find(k=>k!==id),e.ref,'亲述'))return sayBack(q,'这些事情，{我}已经说过了。');
  return sayBack(q,'*'+actorName(id)+'说起一件旧事。'+PalaceBonds.describe(s,pair,e)+'。');
}
