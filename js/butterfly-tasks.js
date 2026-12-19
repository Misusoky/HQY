/* 蝶笺只核对已经落账的游戏行动，不额外调用模型。 */
const ButterflyTasks=(()=>{
  const reward=4;
  const entries={
    practice:['试一门旧功夫','在住处完成一次才艺修习。'],
    needle:['一寸线脚','在手作完成一件绣品。'],
    incense:['衣袖留香','在手作完成一件寻常合香。'],
    cook:['添一道菜','在小厨房亲手做成一道菜。'],
    book:['翻开一页','到藏书阁寻书借阅，翻阅一次书目。'],
    painting:['纸上留春','在墨妙斋完成一幅画或一件字。'],
    favor:['与人相熟','让任意一位妃嫔对你的好感达到 20。'],
    gift:['恰合心意','送一份合对方口味的吃食，要等本人收下才算。'],
    visit:['盛装相访','穿一件合{who}喜好的衣裳去拜访她，见到本人方算完成。']
  };
  const byTurn=(v)=>Number.isInteger(v)&&v>=0;
  function valid(t,now){return !!(t&&Object.hasOwn(entries,t.id)&&byTurn(t.issued)&&t.issued<=now)}
  const order=['favor','practice','gift','cook','visit','book','needle','incense','painting'];
  function residents(s){
    return Object.keys(s.npcs||{}).filter(id=>{
      const n=s.npcs[id];
      return n?.known&&isConsortNpc(id,n)&&!npcStoryExit(s,id,n);
    });
  }
  function giftFits(s,who,item){return npcTasteFoodMatches(item,npcTasteOf(s,who)?.values?.food);}
  function award(s,t){
    if(t.done)return false;
    t.done=true;t.completed=s.turn;
    if(t.id==='favor')s.butterflyFavorAwarded=true;
    s.protagonist.points=(Number(s.protagonist.points)||0)+reward;
    return true;
  }
  function checkFavor(s){
    const t=active(s);
    return !!(t?.id==='favor'&&!t.done&&residents(s).some(id=>{
      const r=s.relationships?.[s===state?giftRelationKey(id):id];
      return (!r?.type||r.type==='好感')&&Number(r?.value??r??0)>=20;
    })&&award(s,t));
  }
  function visitTargets(s,people){
    const owned=Wardrobe.owned(s), pool=Wardrobe.catalog.filter(g=>owned.has(g.id));
    return people.filter(id=>{
      const n=s.npcs[id],rel=s.relationships?.[s===state?giftRelationKey(id):id];
      if((n.lifeArc?.penaltyUntil||0)>s.turn||(rel?.type==='仇恨')||Number(rel?.value??rel??0)<0)return false;
      const known=knownNpcTastes(s,id).filter(p=>p.id==='color'||p.id==='style');
      const taste=Object.fromEntries(known.map(p=>[p.id,p.value]));
      return known.length>0&&(Wardrobe.visitLook(s,taste)||pool.some(g=>
        Wardrobe.visitLook({dressLayers:{[g.part]:g.id}},taste)?.part===g.part));
    });
  }
  function tick(s){
    if(!s?.butterflyKnown||!s.protagonist||s.butterflyEnd||s.heqinFinale)return false;
    const now=Number(s.turn)||0,old=s.butterflyTask;
    if(valid(old,now)){
      // 未完成的蝶笺留存；以实际完成旬为准，而不是领到它的那一旬。
      const finished=byTurn(old.completed)?Math.max(old.completed,old.issued):old.issued;
      if(!old.done||now<=finished)return false;
    }
    if(old?.id==='favor'&&old.done)s.butterflyFavorAwarded=true;
    const people=residents(s), targets=visitTargets(s,people);
    const fits=id=>{
      if(id==='favor')return !s.butterflyFavorAwarded;
      if(id==='visit')return targets.length>0;
      if(id==='book'){
        const l=s.library;
        return !l?.present?.length||!Array.isArray(l.revealed)||!Array.isArray(l.classicsRevealed)||libUnseenBooks(l).length>0;
      }
      if(id==='needle'||id==='incense')return (s.inventory||[]).some(x=>Number(x.count)>0&&craftMaterialMeta(x.name)?.kind===(id==='needle'?'绣':'香'));
      if(id==='painting')return !!(studioSkillOf(s,'画').key||studioSkillOf(s,'字').key);
      return true;
    };
    const start=(order.indexOf(old?.id)+1)%order.length;
    const id=Array.from({length:order.length},(_,i)=>order[(i+start)%order.length]).find(fits);
    const target=id==='visit'?targets[now%targets.length]:undefined;
    s.butterflyTask={id,issued:now,seen:false,done:false,...(target?{target}:{})};
    return true;
  }
  function active(s){
    const t=s?.butterflyTask;
    return s?.butterflyKnown&&!s.butterflyEnd&&!s.heqinFinale&&valid(t,Number(s.turn)||0)?t:null;
  }
  function settle(s,id,details={}){
    const t=active(s);
    if(!t||t.done||t.id!==id||id==='favor')return false;
    if(id==='gift'&&!giftFits(s,details.who,details.item))return false;
    if(id==='visit'&&t.target!==details.who)return false;
    return award(s,t);
  }
  function badge(s){
    const t=active(s),dot=document.getElementById?.('hsButterflyDot');
    if(dot)dot.hidden=!(t&&!t.done&&!t.seen);
  }
  function paint(s){
    const t=active(s),row=t&&entries[t.id],el=id=>document.getElementById(id);
    el('butterflyTaskBox').hidden=!row;
    if(!row)return;
    el('butterflyTaskName').textContent=row[0];
    const known=t.target?knownNpcTastes(s,t.target).filter(p=>p.id==='color'||p.id==='style').map(p=>p.value):[];
    el('butterflyTaskHint').textContent=row[1].replace('{who}',t.target?dispName(t.target):'')+(known.length?'（已知喜好：'+known.join('、')+'）':'');
    el('butterflyTaskMeta').textContent=t.done?'已得 '+reward+' 积分 · 下旬换新蝶笺':'未完成会留到下旬 · 完成得 '+reward+' 积分';
  }
  function onOpen(s){
    const changed=tick(s), t=active(s);
    const earned=checkFavor(s), unseen=t&&!t.seen;
    if(unseen)t.seen=true;
    if(changed||earned||unseen)persistCurrent();
    if(earned)UI.updateStatusbar();
    paint(s);badge(s);
  }
  return {tick,checkFavor,settle,badge,onOpen};
})();
