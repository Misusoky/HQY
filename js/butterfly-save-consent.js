/* 只从玩家可见的游戏栏位取值。任何家书、剧情正文、后台字段和设置均不在候选数据中。 */
const ButterflySaveConsent=(()=>{
  const defs=[
    ['status','状态与资源','日期、位份、精力、银两、积分、气血、慧心、帝宠、出宫条件'],
    ['inventory','行囊','物品名称、件数、品质'],
    ['tasks','待办和命途','玩家看到的标题、办理状态、日期、当前命途'],
    ['skills','才艺与功课','才艺数值、已习曲目与熟练度'],
    ['people','宫谱和子女','已相识的游戏角色名、位份、好感，本宫子女的教养数值']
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
          有御赐出宫腰牌:inventory.some(x=>x?.name==='出宫腰牌'&&(x.src==='御赐'||/^御赐/.test(x.note||''))&&num(x.count)>0)};
      }else if(id==='inventory'){
        data[label]=inventory.filter(x=>x?.name&&num(x.count)>0).map(x=>({名称:text(x.name),件数:num(x.count),品质:text(x.quality,24)}));
      }else if(id==='tasks'){
        const current=num(s.turn);
        const active=list(s.pending).filter(x=>x&&!x.spyLeverage).map(x=>{
          const w=x.work||x;
          return {事项:text(pendText(x),90),状态:w.due>current?'等回音':x.dialogueTask?.actor==='npc'?'等对方':x.work?'可办理':'待办理',
            日期:Number.isInteger(w.due)?turnDateLabel(w.due,s):undefined};
        });
        const shown=list(s.plots).filter(x=>x?.stage==='进行中'&&!x.factionId&&!x.schemeId).map(x=>({事项:text(x.title,90),状态:'进行中'}));
        const line=s.mainLine,def=MAIN_LINES[line?.id],check=def&&!line.finished?mlStageCheck(s,line):null;
        data[label]={待办:active.concat(shown),命途:def?{名称:def.name,阶段:num(line.stage),已圆满:!!line.finished,
          当前关目:check?.st?.title,门槛:list(check?.reqs).map(x=>({名称:text(x.label),当前:x.have,门槛:x.need,已达成:x.ok}))}:null};
      }else if(id==='skills'){
        data[label]={才艺:Object.entries(p.skills||{}).filter(([,v])=>typeof v==='number'&&Number.isFinite(v))
          .map(([名称,数值])=>({名称:text(名称,32),数值})),
          曲目:list(s.repertoire).filter(x=>x?.name).map(x=>({名称:text(x.name),才艺:text(x.skill,20),熟练度:num(x.mastery)}))};
      }else if(id==='people'){
        const people=Object.entries(s.npcs||{}).flatMap(([key,n])=>{
          if(!n?.known||npcStoryExit(s,key,n)==='已故')return [];
          const r=s.relationships?.[key];
          return [{名称:text(n.realName||n.name||key),位份:text(s.courtTable?courtLabel(n.rank,key,s):n.rank,35),好感:r!=null?num(r?.value??r):undefined}];
        });
        data[label]={已相识人物:people,本宫子女:heirMine(s).map(h=>({名称:text(h.name),年龄:num(h.age),学识:num(h.学识),礼仪:num(h.礼仪),体魄:num(h.体魄)}))};
      }
    }
    return data;
  }
  return {defs,endpoint,selection,snapshot};
})();
