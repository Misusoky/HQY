/* 只从玩家可见的游戏栏位取值。任何家书、剧情正文、后台字段和设置均不在候选数据中。 */
const ButterflySaveConsent=(()=>{
  const defs=[
    ['status','状态与资源','日期、位份、精力、银两、积分、气血与根基、慧心、忌惮、帝宠、出宫条件'],
    ['inventory','行囊','物品名称、件数、品质'],
    ['tasks','待办和命途','玩家看到的标题、办理状态、日期、当前命途'],
    ['skills','才艺与功课','才艺数值、已习曲目与熟练度'],
    ['people','宫谱和子女','已相识的角色名、位份、关系值及类别，本宫子女的教养数值']
  ];
  const text=(v,n=70)=>typeof v==='string'?v.trim().slice(0,n):undefined;
  const num=v=>Number.isFinite(Number(v))?Number(v):0;
  const list=x=>Array.isArray(x)?x:[];
  function endpoint(base){
    if(typeof base!=='string')return '';
    try{
      const url=new URL(base.trim());
      if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)return '';
      url.pathname=url.pathname.replace(/\/+$/,'')+'/chat/completions';
      return url.href;
    }catch{return ''}
  }
  function selection(ids){
    const wanted=new Set(ids);
    return defs.filter(([id])=>wanted.has(id));
  }
  function snapshot(s,ids){
    const p=s.protagonist||{}, attrs=p.attributes||{}, inventory=list(s.inventory);
    const data={};
    for(const [id,label] of selection(ids)){
      if(id==='status'){
        data[label]={日期:fmtTime(s.time),旬次:num(s.turn)+1,位份:text(s.courtTable?courtLabel(p.rank,'',s):p.rank),精力:num(s.energy),银两:num(p.silver),
          积分:num(p.points),气血:num(attrs.体质),根基:num(p.constitutionBase),慧心:wisdomOf(s),忌惮:num(attrs.忌惮),帝宠:mlFavor(s),
          禁足:!!courtDetained(s),不宜出宫:!!s.pregnancy,在宫外:cityTripActive(s),
          有御赐出宫腰牌:hasPalacePass(s)};
      }else if(id==='inventory'){
        data[label]=inventory.filter(x=>x?.name&&num(x.count)>0).map(x=>({名称:text(x.name),件数:num(x.count),品质:text(x.quality,24)}));
      }else if(id==='tasks'){
        const stale=new Set(stalePending(s));
        const active=list(s.pending).filter(x=>pendingNeedsAction(x,s)).map(x=>{
          const {title,status,date}=pendingLedgerRow(x,s,stale.has(x));
          return {事项:text(title,90),状态:status,日期:date};
        });
        // 不附暗流、派系私账或来信内容，即使面板已出现查证入口也只附常规事项。
        const shown=activePlots(s).filter(x=>!x.factionId&&!x.schemeId&&activeScenePlot(s,x.id)===x&&(!x.rivalry||rivalryMeeting(s,x,'a')))
          .map(x=>({事项:text(sceneNameNow(x.title,s),90),状态:'进行中'}));
        const def=MAIN_LINES[s.mainLine?.id];
        data[label]={待办:active.concat(shown),命途:def?{入宫志向:def.name}:null};
      }else if(id==='skills'){
        data[label]={才艺:Object.entries(p.skills||{}).filter(([,v])=>typeof v==='number'&&Number.isFinite(v))
          .map(([名称,数值])=>({名称:text(名称,32),数值})),
          曲目:list(s.repertoire).filter(x=>x?.name).map(x=>({名称:text(x.name),才艺:text(x.skill,20),熟练度:num(x.mastery)}))};
      }else if(id==='people'){
        const people=Object.entries(s.npcs||{}).flatMap(([key,n])=>{
          if(!n?.known)return [];
          const exit=npcStoryExit(s,key,n);
          if(exit&&exit!=='冷宫')return [];
          const bond=registryRelation(s,key);
          const person={名称:text(n.realName||n.name||key),位份:text(courtLabel(n.rank,key,s),35)};
          if(exit)person.处境=exit;
          else if(Number.isFinite(bond.num))person[bond.label]=bond.num;
          return [person];
        });
        data[label]={已相识人物:people,本宫子女:heirMine(s).map(h=>({名称:text(h.name),年龄:num(h.age),学识:num(h.学识),礼仪:num(h.礼仪),体魄:num(h.体魄)}))};
      }
    }
    return data;
  }
  return {defs,endpoint,selection,snapshot};
})();
