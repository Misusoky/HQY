'use strict';
/* 剧情表只保存素材与条件。场上保存已经确定的条目、人物、原话与阅读位置。
   显示名在开场时取得，结果不提前写入。cool=0 是单次，after 至少隔一旬。 */
const Stories=new Map(),byPlace=new Map();
const effects=new Map();
function tale(id,title,place,cast,script,choices,options={}){
  requireGame(!Stories.has(id),'事件重号 '+id);
  const def={id,title,place,cast,script,choices,weight:10,cool:0,delay:1,from:0,group:'日常',...options};
  Stories.set(id,def);
  if(!byPlace.has(place))byPlace.set(place,[]);
  byPlace.get(place).push(def);
  return def;
}
function chapter(prefix,title,place,cast,rows,group){
  rows.forEach(([name,script,choices,options],i)=>{
    tale(prefix+'.'+(i+1),name,place,cast,script,choices,{group,chain:title,stage:i+1,
      ...(i?{after:prefix+'.'+i}:{}),...options});
  });
}
function matchesRole(s,id,role){
  const n=s.npcs[id];
  return role==='any'||id===role||n?.part===role||role==='maid'&&id===s.maid||
    role==='child'&&heirMine(s).some(h=>h.name===id)||role==='consort'&&inCourt(id,s);
}
function eligible(def,s,actor){
  const n=s.npcs[actor],t=s.turn,p=s.protagonist,last=s.events[def.id];
  if(def.pack===2&&s.rev<(s.storyPackAt??0)||def.pack===3&&s.rev<(s.storyPack3At??0))return false;
  if(!matchesRole(s,actor,def.cast)||t<def.from||def.until!=null&&t>def.until||
    last&&(!def.cool||t-last.turn<def.cool))return false;
  if(def.senior&&(s.world?.dowager?.title!==def.senior||!meetingPlace('太后',s)))return false;
  if(def.place==='stroll'&&(s.at!=='garden'||courtDetained(s)||!meetingPlace(actor,s)))return false;
  if(def.place==='date'&&(!s.appointments.some(a=>a.actor===actor&&a.due===t&&a.place===s.at&&a.status==='kept')||
      def.venue&&s.at!==def.venue))return false;
  if(def.after){
    const a=s.events[def.after];
    if(!a||t-a.turn<def.delay||def.follow!=null&&a.choice!==def.follow||
      def.same&&a.actor!==actor)return false;
  }
  if(def.months&&!def.months.includes(s.time.month)||def.xun&&def.xun!==s.time.xun)return false;
  if(def.persona!=null&&s.emperorType!==def.persona||def.family!=null&&s.familyId!==def.family)return false;
  if(def.bond!=null&&affinity(actor,s)<def.bond||def.below!=null&&affinity(actor,s)>=def.below||
    def.trust!=null&&(n?.trust||0)<def.trust||def.heart!=null&&mlIntimacy(s)<def.heart)return false;
  if(def.temper&&!(n?.motive?.[def.temper[0]]>=def.temper[1]))return false;
  if(def.minRank&&rankScoreOf(p.rank)<rankScoreOf(def.minRank))return false;
  if(def.flag&&!s.flags[def.flag]||def.unless&&s.flags[def.unless])return false;
  return !def.when||def.when(s,actor);
}
function candidates(place,actor,s=state){
  return (byPlace.get(place)||[]).filter(d=>eligible(d,s,actor));
}
function selectTale(place,actor,requested){
  const pool=candidates(place,actor);
  if(requested){
    const event=pool.find(d=>d.id===requested);
    requireGame(event&&event.chain,'眼下没有这件事可接着谈。');return event;
  }
  // 旧事续篇优先，但不以数组次序轮播。
  const urgent=place==='visit'?pool.filter(d=>d.urgent):[];
  const fresh=(urgent.length?urgent:pool).filter(d=>!state.events[d.id]);
  const missed=pool.filter(d=>d.id!==sLastEpisode(place,actor));
  return weighted(fresh.length?fresh:missed.length?missed:pool,d=>d.weight*(d.after?4:1));
}
function sLastEpisode(place,actor){
  return state.lastEpisode?.[place+'/'+actor];
}
function word(text,actor='',s=state){
  if(typeof text==='function')text=text(s,actor);
  const p=s.protagonist,n=s.npcs[actor];
  const substitutions={
    你:consortHonorific(p.rank),母称:heirMotherAddress(),对称:consortHonorific(n?.rank),
    您:n&&courtStanding(n.rank)<courtStanding(p.rank)?'您':'你',
    我:n&&courtStanding(n.rank)<courtStanding(p.rank)?(addressIsHighRank(n.rank)?'臣妾':'嫔妾'):(addressIsHighRank(n?.rank)?'本宫':'我'),自称:addressIsHighRank(p.rank)?'臣妾':'嫔妾',
    我称:n&&courtStanding(n.rank)>courtStanding(p.rank)?(addressIsHighRank(p.rank)?'臣妾':'嫔妾'):addressIsHighRank(p.rank)?'本宫':'我',
    姓名:p.name,住处:s.world.residence,位份:courtLabel(p.rank,'',s),对方:actorName(actor,s),本名:n?.realName||actorName(actor,s),
    侍女:s.maid,主位:actorName(s.world.mainConsort,s),朝代:s.world.dynasty,帝名:s.world.emperor.name,
    身世:CR_FAMILIES[s.familyId].d,志向:MAIN_LINES[s.mainLine.id].wish,节名:festivalOf(s.time)?.name,
    get 争物(){return OFFENCES[latestChallenge(s,actor)?.topic]?.resource},
    旧物:s.lastGift?.[actor]?.name,孩子:heirMine(s)[0]?.name,皇姓:s.world.surname
  };
  return text.replace(/\{([^}]+)\}/g,(_,k)=>{
    requireGame(substitutions[k]!=null&&substitutions[k]!=='','缺少剧情依据 '+k);
    return substitutions[k];
  });
}
function linesOf(script,actor){
  if(typeof script==='function')script=script(state,actor);
  return (Array.isArray(script)?script:script.split('|')).filter(Boolean).map(v=>{
    if(typeof v==='object')return {who:v.who,text:word(v.text,v.who)};
    const who={'*':'','>':'me','~':state.maid,'^':'皇帝'}[v[0]];
    return {who:who??actor,text:word(who==null?v:v.slice(1),actor)};
  });
}
function setScene(mode,title,actor,script,fields={}){
  const lines=linesOf(script,actor);
  requireGame(lines.length>0);
  state.scene={mode,title,actor,at:state.at,turn:state.turn,lines,cursor:0,step:'reading',...fields};
}
function present(def,mode,actor,ctx={}){
  requireGame(def&&eligible(def,state,actor));
  setScene(mode,def.title,actor,def.script,{story:def.id,...ctx});
}
function sayBack(q,script){
  q.lines=linesOf(script,q.actor);q.cursor=0;q.step='reply';q.deltas=[];
}
function shownOptions(q=state.scene){
  if(!q||q.step!=='pick')return [];
  const d=Stories.get(q.story);
  return (d?.choices||[]).map(([text,,fx={},test],i)=>{
    if(test&&!test(state,q.actor))return null;
    const costs=[['energy','精力'],['silver','银两'],['points','积分']].flatMap(([k,name])=>fx[k]<0?[name+' '+(-fx[k])]:[]);
    return {i,text:word(text,q.actor),costs};
  }).filter(Boolean);
}
function basicEffect(fx,id,d){
  const s=state,p=s.protagonist,a=p.attributes;
  spend(Math.max(0,-(fx.energy||0)),Math.max(0,-(fx.silver||0)),Math.max(0,-(fx.points||0)));
  if(fx.energy>0)s.energy=within(s.energy+fx.energy);
  if(fx.silver>0)p.silver+=fx.silver;
  if(fx.points>0)p.points+=fx.points;
  if(fx.health)healthChange(fx.health);
  if(fx.base){p.constitutionBase+=fx.base;healthChange(fx.base)}
  if(fx.talent)a.才华+=fx.talent;
  if(fx.look)a.外貌=within(a.外貌+fx.look);
  if(fx.fear)a.忌惮=within(a.忌惮+paceDelta(fx.fear));
  if(fx.favor)changeRelation('皇帝',fx.favor);
  if(fx.heart)applyEmperorPatch('intimacy',mlIntimacy(s)+fx.heart);
  if(fx.like||fx.trust)changeRelation(id,fx.like||0,fx.trust||0);
  if(fx.merit)awardMerit(d.title,fx.merit);
  if(fx.flag)s.flags[fx.flag]=true;
  if(fx.skill){
    const k=fx.skill;
    growSkill(k,fx.gain||2);
  }
  if(fx.token){
    const origin=fx.origin||(d.place==='parents'?'家中':id);
    addToInventory([{name:fx.token,token:origin,kind:'佩饰',count:1,src:actorName(origin),note:d.title,usable:false,pawnable:false}],
      {receipt:{npc:origin,category:'佩饰',proof:d.id,reason:d.title}});
    note('收到'+fx.token+'。');
  }
  if(fx.act){
    requireGame(effects.has(fx.act),'未登记的剧情行动。');
    effects.get(fx.act)(s,id,fx,d);
  }
}
commands.choose=i=>{
  const s=state,q=s.scene,d=Stories.get(q.story);
  // The entry conditions were checked by present() when this scene opened.
  // A real greeting or attire bonus may legitimately change a relationship
  // before the same scene reaches its choices. Preserve the committed scene;
  // validate the current actor/turn and the option's own conditions and costs.
  requireGame(d&&q.step==='pick'&&q.turn===s.turn&&matchesRole(s,q.actor,d.cast)&&shownOptions(q).some(r=>r.i===i));
  const [text,reply,fx={}]=entry(d.choices,i);
  const action=word(text,q.actor),lines=linesOf(reply,q.actor);
  const before=s.events[d.id];
  (s.lastEpisode??={})[d.place+'/'+q.actor]=d.id;
  s.events[d.id]={turn:s.turn,actor:q.actor,choice:i,count:(before?.count||0)+1};
  q.choice=i;q.step='reply';q.cursor=0;q.lines=lines;q.deltas=[];
  basicEffect(fx,q.actor,d);
  if(d.finish&&inCourt(q.actor)){
    const n=s.npcs[q.actor];n.storyFinished=d.id;n.goal=fx.goal||'照料本宫的日常';
    n.repute=within(n.repute+(fx.repute||0));n.hidden.当前目标=n.goal;
  }
  const summary=d.title+' · '+action;
  if(d.chain||!d.cool||d.place==='night'||d.place==='morning')chronicleAdd(summary,[q.actor]);
  if(s.npcs[q.actor])npcMemoryAdd(q.actor,summary);
  if(d.place==='stroll'&&d.echoes&&s.npcs[q.actor])s.npcs[q.actor].parkReply=d.id;
  if(q.mode==='family')recordFamilyChoice(q,action,lines);
  if(q.mode==='night')recordNightTalk(q,action,lines,fx);
  if(q.mode==='romance')recordPrivateChoice(q,action,lines,fx);
};
commands.page=()=>{
  const q=state.scene;
  requireGame(q.step==='reading'||q.step==='reply');
  if(q.cursor+1<q.lines.length){q.cursor++;return}
  if(q.step==='reading'&&q.story){q.step='pick';requireGame(shownOptions(q).length);return}
  if(q.mode==='summon'||q.mode==='night'||q.mode==='visit'||q.mode==='feast'){q.step='menu';return}
  if(q.mode==='morning'){finishXun();return}
  state.scene=null;
  if(q.mode==='report')afterReport();
};
commands.leave=()=>{
  const q=state.scene;
  requireGame(q.step==='menu'&&['visit','feast'].includes(q.mode));
  if(q.mode==='feast'&&Wardrobe.settleFeastLook(state,xunSerial(state.time)))note('散席时，有人称赞你衣着得宜。');
  state.scene=null;
};
commands.explore=()=>{
  const s=state;
  atPlace('garden','polo','qushui','library','hospital','palaceOffice','courtyard','studio','liugong','kitchen','temple','teahouse','eastMarket','westMarket','family','blackMarket','home');
  if(s.at==='garden'&&meetInGarden(s))return;
  const actor=s.maid,d=selectTale(s.at,actor);
  requireGame(d,'眼下没有新鲜事。');
  if(s.at==='teahouse'){
    requireGame(s.lastTeahouseMonth!==marketKey(),'本月已听过一回书。');
    spend(TEAHOUSE_ENERGY,TEAHOUSE_FEE);s.lastTeahouseMonth=marketKey();addWisdom(s,1);
  }else spend(exploreCost(s.at));
  present(d,'event',actor);
};
function exploreCost(key){return OUTINGS[key]?.cost??10}
