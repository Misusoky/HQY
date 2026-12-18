/* 六宫往来。lifeArc.ties 是真实交情，见闻只保存打听或目睹时的印象。
   每折在两个可操作的回合后结算，再隔一回合续篇。闲置、读档均不另掷。 */
const ConsortBonds=(()=>{
  const turn=()=>Number(state.turn)||0;
  const helpCost=8;
  const name=id=>npcLifeName(id);
  const label=v=>v>=24?'知交':v>=8?'亲近':v<=-24?'结怨':v<=-8?'疏远':'泛泛';
  const tie=(a,b)=>Number(state.npcs[a]?.lifeArc?.ties?.[b]??state.npcs[b]?.lifeArc?.ties?.[a])||0;
  const available=id=>{
    const n=state.npcs?.[id];
    return !!n&&!n.servant&&npcLifeEligible(id,n)&&!npcLifeRestricted(n);
  };
  function roster(){
    // 重案中的嫌疑双方不能在本篇里另结同盟。
    const rival=state.npcLife?.rivalCase;
    return palaceConsortIds(state).filter(id=>available(id)&&id!==rival?.victim&&id!==rival?.suspect);
  }
  const samePair=(row,a,b)=>(row.a===a&&row.b===b)||(row.a===b&&row.b===a);
  function observe(book,a,b,source){
    const entry={a,b,date:fmtTime(),stamp:turn(),label:label(tie(a,b)),source};
    book.seen=[entry,...book.seen.filter(r=>!samePair(r,a,b))].slice(0,48);
    return entry;
  }
  function story(r){return CONSORT_STORIES[r.key]}
  function act(r){return story(r).acts[r.steps.length-1]}
  function fill(r,text){
    return text.replace(/[甲乙]/g,c=>name(c==='甲'?r.a:r.b));
  }
  function announce(r,text){
    npcLifeIssue(r.a,'往来/'+r.start+'/'+r.steps.length,'「'+story(r).title+'」'+text,r.b);
  }
  function begin(book,ids){
    // 先轮到还没领过篇的人；每人各篇只领一次，前四篇尽量不重样。
    const past=book.past.filter(r=>!r.interrupted);
    const count=(id)=>past.filter(r=>r.a===id).length;
    const recent=book.past.slice(-2);
    const order=id=>count(id)*20+recent.filter(r=>r.a===id||r.b===id).length*3+(state.npcs[id].known===false?1:0);
    const leads=ids.filter(id=>count(id)<Object.keys(CONSORT_STORIES).length);
    const salt=String(state.protagonist?.name||'')+turn();
    leads.sort((x,y)=>order(x)-order(y)||hashStr(salt+x)-hashStr(salt+y));
    const a=leads[0];
    if(!a)return;
    const all=Object.keys(CONSORT_STORIES).filter(k=>!past.some(r=>r.a===a&&r.key===k));
    const score=k=>{
      const s=CONSORT_STORIES[k];
      return (s.traits.test(npcTraits(state.npcs[a]).join(''))?3:0)+Math.min(2,npcSkillValue(a,s.art)/30)
        -past.filter(r=>r.key===k).length*6-(recent.some(r=>r.key===k)?8:0);
    };
    const key=all.sort((x,y)=>score(y)-score(x)||hashStr(salt+x)-hashStr(salt+y))[0];
    // 亲友优先。旧敌有专长或同系才更可能被邀，不再把深仇当成深交。
    const weight=id=>tie(a,id)/2+Math.min(12,npcSkillValue(id,CONSORT_STORIES[key].art)/5)+
      (state.npcs[id].faction&&state.npcs[id].faction===state.npcs[a].faction?6:0)+(state.npcs[id].known===false?0:5)
      -book.past.filter(r=>samePair(r,a,id)).length*45-(recent.some(r=>r.b===id)?9:0);
    const b=ids.filter(id=>id!==a).sort((x,y)=>weight(y)-weight(x)||hashStr(a+x+salt)-hashStr(a+y+salt))[0];
    book.current={a,b,key,start:turn(),steps:[]};
  }
  function scene(r,i=r.steps.length-1){
    const step=r.steps[i],d=story(r).acts[i];
    return (step.bridge||'')+fill(r,d.scene)+(step.openingPlay||'');
  }
  function result(step){return step.text+(step.afterPlay||'')}
  function decision(r,i=r.steps.length-1){
    const step=r.steps[i],d=story(r).acts[i];
    if(step.visit)return '你帮'+name(step.visit.id)+'试了「'+d.choices[step.choice]+'」';
    if(step.choice!=null)return '你提议「'+d.choices[step.choice]+'」';
    if(!step.end)return '';
    return step.plan==null?'她们自己拿的主意':'她们自己选了「'+d.choices[step.plan]+'」';
  }
  function open(r){
    const index=r.steps.length,shape=hashStr([r.a,r.b,r.start,r.key,index].join('/'));
    r.steps.push({date:fmtTime(),truth:(shape>>>16)%2,due:turn()+2});
    const step=r.steps.at(-1);
    if(tie(r.a,r.b)<=-8){
      step.bridge=index===0?'两人素有嫌隙，偏偏这桩事要借两边的人手。':'上回没能解开心结，这回为把事情办完，只得再碰一次面。';
    }
    announce(r,scene(r)+'（宫谱 · 往来）');
  }
  function settle(book,r,step){
    const {a,b}=r;
    const inclines=id=>npcTraits(state.npcs[id]).reduce((v,t)=>v+(/温厚|圆滑|大气|细腻/.test(t)?5:/清傲|多疑|孤傲|刻薄/.test(t)?-5:0),0);
    const together=state.npcs[a].faction&&state.npcs[a].faction===state.npcs[b].faction;
    const rel=typeof PalaceLife!=='undefined'?PalaceLife.relation(b,a):null;
    const history=rel?Math.round((rel.信任-45+rel.利害相合-50+rel.欠情-rel.妒意)/5):0;
    const chance=Math.min(90,Math.max(10,52+inclines(a)+inclines(b)+tie(a,b)+history+(together?10:0)));
    const roll=hashStr([r.start,a,b,r.key,step.due,'自主'].join('/'))%100;
    const chosen=step.choice??step.plan;
    step.good=chosen==null?roll<chance:chosen===step.truth;
    step.end=fmtTime();
    const value=Math.max(-40,Math.min(40,tie(a,b)+(step.good?8:-8)));
    for(const [id,other] of [[a,b],[b,a]]){
      const arc=state.npcs[id].lifeArc??={};
      (arc.ties??={})[other]=value;
    }
    const s=story(r),d=act(r);
    step.text=fill(r,step.good?d.good:d.bad);
    step.label=observe(book,a,b,'亲见 · '+s.title).label;
    let text=name(a)+'与'+name(b)+'：'+(step.choice==null&&step.plan!=null?decision(r)+'。':'')+step.text;
    if(r.steps.length===s.acts.length){
      const wins=r.steps.filter(x=>x.good).length;
      r.award=Math.max(0,wins-1);
      r.end=fill(r,s.endings[r.award]);
      for(const id of [a,b].slice(0,r.award)){
        npcLifeCredit(state.npcs[id].lifeArc,s.title+' · '+s.aim,'往来/'+r.start);
      }
      text+=r.end;
      r.again=turn()+6;
      book.past.push(r);delete book.current;
    }
    if(typeof PalaceLife!=='undefined'){
      for(const [id,other] of [[a,b],[b,a]]){
        const credit=who=>r.award===2||r.award===1&&who===a;
        PalaceLife.remember(id,other,step.good,s.title+' · '+d.name+'，'+(step.good?'合力办成':'未能办成'),credit(id),credit(other));
        state.npcs[id].lifeArc.mood={turn:turn(),text:step.good?'刚与同伴办成一事，略微释然':'合办受阻，仍有顾虑'};
      }
    }
    announce(r,text);
    book.next=turn()+1;
  }
  // 六回合后看当下的交情。其他暗流造成的交好、结怨也会改变这场重逢。
  function reunion(book,ids){
    const r=book.past.find(x=>x.again===turn());
    if(!r||!ids.includes(r.a)||!ids.includes(r.b))return;
    const v=tie(r.a,r.b),scene=story(r).later[v<=-8?0:v>=8?2:1];
    r.reunion={date:fmtTime(),text:fill(r,scene)};
    observe(book,r.a,r.b,'再会 · '+story(r).title);
    npcLifeIssue(r.a,'往来/再会/'+r.start,'「'+story(r).title+' · 再会」'+r.reunion.text,r.b);
  }
  function tick(){
    if(!state?.npcs||!state.time)return;
    const book=state.consortBonds??={seen:[],past:[]};
    if(book.tick===turn())return;
    book.tick=turn();
    const ids=roster();
    reunion(book,ids);
    if(book.next>turn())return;
    const r=book.current;
    if(r&&(!ids.includes(r.a)||!ids.includes(r.b))){
      r.interrupted=fmtTime();book.past.push(r);delete book.current;
      book.next=turn()+1;
      return;
    }
    if(!r){
      if(ids.length<2)return;
      begin(book,ids);
      if(book.current)open(book.current);
      return;
    }
    const step=r.steps.at(-1);
    if(step.end)open(r);
    else if(step.due<=turn())settle(book,r,step);
  }
  function blocked(cost){
    if(phase!=='FOCUS_SELECT')return '请先结束当前旬务';
    if(courtDetained())return '禁足期间不便插手';
    if(cityTripActive(state))return '请先回宫';
    return Number(state.energy||0)<cost?'精力不足':'';
  }
  const hasSpy=id=>state.npcs[id]?.spy?.active&&state.npcs[id].spy.since<turn();
  function pairCost(a,b){return hasSpy(a)||hasSpy(b)?0:3}
  function progress(r){
    const wins=r.steps.filter(x=>x.visit?.ok).length;
    const earned=r.steps.some(x=>x.visit?.merit);
    const claimed=state.consortBonds.past.some(other=>other!==r&&other.key===r.key&&other.steps.some(x=>x.visit?.merit));
    return {wins,earned,claimed};
  }
  function visitGain(id){
    if(relIsHatred(id))return 0;
    const extra=state.mainLine?.id==='an'&&(state.longBuff?.xun!==xunSerial(state.time)||(state.longBuff.an||0)<3);
    return Math.max(0,Math.min(100-(relNumOf(id)??0),paceDelta(3)+Number(extra)));
  }
  // 在场先看试办成效。公事的结局与两位妃嫔的功过仍按原日期入账。
  function visit(r,step){
    const i=step.choice,id=i===0?r.a:r.b,d=act(r),title=story(r).title;
    const {wins,earned,claimed}=progress(r);
    const ok=i===step.truth;
    const meets=ensureNpcMeets(state);
    state.relationships??={};
    if(state.npcs[id].known===false)unlockNpc(id,'初识');
    const v=step.visit={id,ok,gain:0};
    const result=ok?BOND_VISITS[r.key][r.steps.length-1][i+1]:fill(r,d.clues[step.truth]);
    v.text=result;
    if(ok){
      const before=relNumOf(id)??0;
      if(visitGain(id)>0){
        relSetNum(id,Math.min(100,before+paceDelta(3)));
        if(relNumOf(id)<100)longBuffOneGain(id);
        v.gain=relNumOf(id)-before;
      }
      if(!earned&&!claimed&&wins===1){
        const prog=rankProgOf(state);
        prog.merit=(Number(prog.merit)||0)+1;
        prog.meritLog=[...(prog.meritLog||[]),{xun:xunSerial(state.time),d:1,source:title}].slice(-6);
        v.merit=true;
        chronicleAdd('亲自促成「'+title+'」两折，晋位功绩 +1。');
      }
    }
    const memo='「'+title+'」中，主控与你一起试了「'+d.choices[i]+'」。'+result;
    npcMemoryAdd(id,memo);
    state.npcs[id].known=true;
    meets[id]=(Number(meets[id])||0)+1;
    if(typeof logXunAction==='function')logXunAction('往来 · '+d.name);
  }
  function actOn(token,key){
    const r=state.consortBonds?.current,step=r?.steps.at(-1);
    if(!step||token!==r.start+'-'+r.steps.length||step.end||step.due<=turn()||step.choice!=null||
       !roster().includes(r.a)||!roster().includes(r.b)||!['probe','0','1','help0','help1'].includes(key))return;
    const probe=key==='probe';
    if(probe&&step.probed)return;
    const personal=key.startsWith('help');
    const cost=probe?pairCost(r.a,r.b):personal?helpCost:5;
    const reason=blocked(cost);
    if(reason)return toast(reason);
    if(personal&&typeof ensureXunBook==='function')ensureXunBook();
    state.energy-=cost;
    if(probe)step.probed=true;
    else{
      step.choice=Number(key.at(-1));
      if(personal)withDeltas(()=>visit(r,step));
    }
    refresh(true);
  }
  function inquire(a,b){
    const book=state.consortBonds,ids=roster();
    if(!book||a===b||!ids.includes(a)||!ids.includes(b))return;
    const cost=pairCost(a,b),reason=blocked(cost);
    if(reason)return toast(reason);
    if(book.seen.some(x=>samePair(x,a,b)&&x.stamp===turn()))return toast('本回合已有这两人的消息。');
    state.energy-=cost;
    observe(book,a,b,cost?'托人打听':'眼线回报');
    refresh();
  }
  function refresh(reset=false){
    const pane=$('.gongpu-split .sheet-spane'),top=pane?.scrollTop||0;
    syncActionState();UI.updateStatusbar();UI.renderSheet('宫谱',null,true);
    const fresh=$('.gongpu-split .sheet-spane');
    if(fresh)fresh.scrollTop=reset?0:top;
    if(reset&&$('#sheetBody'))$('#sheetBody').scrollTop=0;
  }
  // 只提供已发生的往事，线索、后台关系值与未上演的结局不送入场景。
  function recall(id){
    const book=state?.consortBonds;
    if(!book||!available(id))return;
    const r=[book.current,...book.past.slice().reverse()].find(x=>x&&!x.interrupted&&(x.a===id||x.b===id)&&available(x.a)&&available(x.b));
    if(!r)return;
    const step=r.steps.at(-1),d=act(r);
    return name(r.a)+'与'+name(r.b)+'的「'+story(r).title+'」：'+(step.end?result(step):scene(r))+
      (step.visit?' 主控亲自帮'+name(step.visit.id)+'试了「'+d.choices[step.choice]+'」，'+(step.visit.ok?'当场奏效。':'未能奏效。'):step.choice==null?'':' 主控曾提议「'+d.choices[step.choice]+'」。')+(r.end||'')+(r.reunion?.text||'')+(r.reunion?.afterPlay||'');
  }
  return {tick,actOn,inquire,roster,recall,story,act,fill,blocked,pairCost,scene,result,decision,progress,visitGain,helpCost};
})();
