'use strict';
// 弹出小局前操作已经落档。只允许仍持有同一题号、同一局、同一修订的面板交卷。
// 旧小局在切到后台时会停止音画并返回 null。后台回调不能被当成玩家亲自点了「放弃」。
let awayFromBoard=false;
function checkBoard(){
  if(!document.hidden&&!awayFromBoard&&state?.mini&&!UI.runningMini)UI.startBoard();
}
window.addEventListener('pagehide',()=>{awayFromBoard=true},{capture:true});
window.addEventListener('pageshow',()=>{awayFromBoard=false;checkBoard()});
document.addEventListener('visibilitychange',checkBoard);
UI.startBoard=function(){
  const m=state.mini;
  if(!m||this.runningMini?.m===m)return;
  const epoch=runEpoch,rev=state.rev;
  this.runningMini?.board?.close(true);
  const live=()=>epoch===runEpoch&&state?.mini===m&&state.rev===rev;
  const token=this.runningMini={m};
  const close=()=>{
    token.board?.close();
    if(this.runningMini===token)this.runningMini=null;
  };
  const recover=e=>{
    close();if(!live())return;
    messageError(e);
    this.openSheet('练习中断');
  };
  try{
    token.board=boardFor(m,live);
    token.board.result.then(result=>{
      close();if(!live())return;
      const grade=completeGrade(m,result);
      if(grade==null&&(document.hidden||awayFromBoard))return;
      const posted=grade==null?this.run('dropMini',[m.id]):this.run('settleMini',[m.id,grade]);
      if(!posted&&live())this.openSheet('练习中断');
    }).catch(recover);
  }catch(e){recover(e)}
};
panes['练习中断']=()=>para('这次没有结算。可以重试同一道题，或收起器具。')+
  group(action('重试',()=>{UI.closeSheet();UI.startBoard()}),cmd('放弃本次','dropMini',[state.mini.id],'',{close:true}));
function workName(k){return state.skillWorks?.[CR_SKILLNAME[k]]}
function worksOf(k){
  const pieces=state.repertoire?.filter(x=>x.skill===k)||[];
  const items=state.inventory.filter(x=>x.src==='功课'&&x.category===SKILL_WORK_KIND[k]);
  return [...pieces,...items];
}
panes['才艺详情']=k=>{
  const w=workName(k),list=worksOf(k),art=CR_SKILLNAME[k];
  UI.label(art);
  return cap('造诣',skillNumber(k)?SKILL_LEVEL(skillNumber(k))+' · '+skillNumber(k):'尚未入门')+
    (w?entryRow(w.title,w.kind,null,w.progress+' / '+w.need):'')+
    (list.length?cap('已成的功课')+list.map(x=>entryRow(x.name,x.description,null,x.quality+(x.mastery!=null?'\n熟习 '+x.mastery:''))).join(''):
      empty(k==='骑射'?'马球场上习骑射。':k==='烹饪'?'在庭院的小厨房里下厨，也可以借阅食谱。':'手边暂时没有成作。'));
};
function skillTeachers(k,only=null){
  return Object.keys(state.npcs).filter(id=>(!only||id===only)&&state.npcs[id].met&&meetingPlace(id)&&npcSkillValue(id,k)>SKILL_TEACH_MIN);
}
function teacherOptions(id){
  const s=state,cost=focusEnergyCost('求师');
  if(!s.npcs[id].met||s.at!==meetingPlace(id)||s.scene)return '';
  const available=ART_SKILLS.filter(k=>!skillNumber(k)&&npcSkillValue(id,k)>SKILL_TEACH_MIN);
  return available.length?cap('登门求师')+group(available.map(k=>{
    const reason=lessonIssue(id,k);
    return cmd('请教'+CR_SKILLNAME[k],'teacher',[id,k],hereToday('teach/'+id)?'本旬已问':reason||effort(cost),
      {disabled:!!reason||hereToday('teach/'+id)});
  })): '';
}
function learningHints(k){
  const list=skillTeachers(k),noun=CR_SKILLNAME[k];
  const fromBooks=LIB_BOOKS.filter(b=>b.skill===k&&state.library.revealed.includes(b.id));
  return (fromBooks.length?cap('已见过的书')+fromBooks.map(b=>tag(b.name)).join(''):para('去藏书阁寻书，借到或抄到'+noun+'入门书，就可当场研读。'))+
    cap('登门求教','好感至少 '+SKILL_TEACH_BOND)+
    (list.length?list.map(id=>entryRow(actorName(id),moveLabel(meetingPlace(id))+' · '+personBond(id),()=>UI.openSheet('人物',id),
      '造诣 '+npcSkillValue(id,k),faceMark(id))).join(''):empty('拜访时留心对方擅长什么，再到相应的地方请教。'));
}
panes['才艺修习']=()=>{
  const learned=ART_SKILLS.filter(k=>skillNumber(k)>0),notYet=ART_SKILLS.filter(k=>!learned.includes(k));
  return cap('案头功课','才华 '+state.protagonist.attributes.才华)+
    group(learned.map(k=>{
      const w=workName(k);
      return openPane(CR_SKILLNAME[k]+' · '+skillNumber(k),'修习',[k],w?w.title+' '+w.progress+'/3':'尚未起稿');
    }))+
    cap('习艺入门')+group(notYet.map(k=>openPane(CR_SKILLNAME[k],'修习',[k])))+
    cap('实作')+group(openPane('骑射 · '+skillNumber('骑射'),'修习',['骑射'],'马球场'),
      openPane('烹饪 · '+skillNumber('烹饪'),'修习',['烹饪'],'小厨房'))+
    group(openPane('在手的书','我的藏书'));
};
panes['修习']=k=>{
  const s=state,book=libHeldBook(s,k),w=workName(k),value=skillNumber(k);
  UI.label(CR_SKILLNAME[k]+' · '+(value||'未入门'));
  if(k==='骑射')return para('须到马球场上马。每练过二十点，体质上限便可再提一点。');
  if(k==='烹饪')return para('在庭院的小厨房备料下厨。有食谱在手，入门后也可在住处读谱。')+
    group(s.at==='home'&&cmd('去庭院','go',['courtyard']),
      book&&value&&cmd('研读'+book.name,'train',[k,'book'],effort(focusEnergyCost('才艺修习')-practiceScentDiscount('book'))));
  if(!value)return learningHints(k);
  const plan=practicePlan(s,k,'solo');
  const tutors=Object.keys(s.npcs).filter(id=>s.npcs[id].met&&meetingPlace(id)).map(id=>practiceTeacherFor(k,id,s)).filter(Boolean);
  return (w?cap(w.title,'已练 '+w.progress+' / 3'):cap('新功课','每三练成一件'))+
    (plan.error?para(plan.error):stack(
      cmd('自行练习','train',[k,'solo'],effort(plan.cost)),
      book&&cmd('照着'+book.name+'练','train',[k,'book'],effort(practicePlan(s,k,'book').cost)),
      tutors.map(x=>cmd('邀'+actorName(x.id)+'陪练','train',[k,'teacher',x.id],effort(practicePlan(s,k,'teacher',x.id).cost)))))+
    para((book?'手上有'+book.name+'。':'可向藏书阁借谱册。')+(tutors.length?'请人陪练，若对方答应，便欠一份人情。若未赴约，自己照常练。':'结识更擅长这门才艺的人，有了交情就能邀请陪练。'),'note')+
    openPane('看功课','才艺详情',[k]);
};
function bookRow(b){
  const s=state,L=s.library;
  if(b.category)return entryRow('《'+b.name+'》',b.category+'部 · '+b.desc,()=>UI.openSheet('阅览',b.id),L.classicsRead.includes(b.id)?'已读':'研读');
  return entryRow(b.name,b.cat+' · '+b.desc,()=>UI.openSheet('阅览',b.id),L.borrowed===b.id?'借阅中':L.owned.includes(b.id)?'已抄录':['','入门','进阶','孤本'][b.tier]);
}
panes['阅览']=id=>{
  const s=state,L=s.library,b=libBook(id)||LIB_CLASSICS.find(x=>x.id===id),can=s.at==='library';
  UI.label(b.category?'《'+b.name+'》':b.name);
  let header=para(b.desc);
  if(!can)return header;
  if(b.category){
    const done=L.classicsRead.includes(id),issue=libraryReadingIssue(s,L);
    return header+(done?tag('已读'):cmd('研读典籍','book',['classic',id],issue||effort(LIB_CLASSIC_COST),{disabled:!!issue}));
  }
  const plan=libraryBookPlan(s,L,b);
  const btn=(label,key,cost,price=0)=>cmd(label,'book',[key,id],plan[key]||effort(cost,price),{disabled:!!plan[key]});
  return header+cap(CR_SKILLNAME[b.skill],plan.key?'造诣 '+plan.value:'未入门')+
    stack(!plan.owned&&!plan.rare&&(plan.borrowed?cmd('还书','book',['return',id]):btn('借到旬末','borrow')),
      !plan.rare&&!plan.owned&&btn('抄录一册','copy',LIB_COPY_COST,b.copy),
      btn(plan.advanced?'重读孤本':'在阁内研读','read',LIB_READ_COST));
};
function handBooks(){
  const L=state.library;
  return (L.borrowed?cap('本旬借阅')+bookRow(libBook(L.borrowed)):'')+cap('已有抄本')+
    (L.owned.map(libBook).filter(Boolean).map(bookRow).join('')||empty('还没有亲手抄过的书。'));
}
panes['我的藏书']=handBooks;
panes['藏书阁']=(tab='书架')=>{
  const s=state,L=s.library,last=L.lastSearchTurn===s.turn,left=libUnseenBooks(L),shown=L.revealed.map(libBook),classic=LIB_CLASSICS.filter(b=>L.classicsRevealed.includes(b.id));
  const head=sections('藏书阁',['书架','典籍','手边'],tab);
  const recent=s.library.justFound;
  const pages=newPages().length?cmd('细看书中的夹页','pages',[],effort(LIB_SEARCH_COST)):'';
  if(tab==='手边')return head+handBooks();
  return head+pages+(tab==='书架'?cap('翻检书目','精力 '+s.energy)+
    cmd('寻书','book',['seek'],!left.length?'已寻遍':last?'本旬已寻':effort(LIB_SEARCH_COST),{disabled:last||!left.length})+
    (recent&&last?bookRow(libBook(recent)||LIB_CLASSICS.find(b=>b.id===recent)):'')+
    cap('谱册','每旬只可研读一次')+
    ([...shown].reverse().filter(b=>!(last&&recent===b.id)).map(bookRow).join('')||(!shown.length?empty('翻一翻书目，找几册自己感兴趣的书。'):'')):
    cap('经史子集','已读 '+L.classicsRead.length+' 卷')+
    ([...classic].reverse().map(bookRow).join('')||empty('寻书时也可能找到经史典籍。')));
};
panes['墨妙斋']=(type='字',form=STUDIO_FORMS[type][0].id,paper='li',energy=10,title='')=>{
  const s=state,skill=studioSkillOf(s,type),ink=studioPaper(paper),used=s.writing?.turn===s.turn?s.writing.count:0;
  function pick(t,f,p,e){
    const v=$('#studioInscription')?.value||'';
    const y=$('#sheetBody').scrollTop;
    UI.swap('墨妙斋',t,f,p,e,v);$('#sheetBody').scrollTop=t===type?y:0;
  }
  const head=tabs([['字','写字'],['画','作画']],type,k=>pick(k,STUDIO_FORMS[k][0].id,paper,energy));
  if(!skill.key)return head+learningHints(type==='字'?'书':'画');
  return head+cap('选式','本旬余 '+(STUDIO_QUOTA-used)+' 件')+group(STUDIO_FORMS[type].map(f=>action(f.name,()=>pick(type,f.id,paper,energy),{pressed:form===f.id})))+
    cap('纸墨')+group(STUDIO_PAPERS.map(p=>action(p.name,()=>pick(type,form,p.id,energy),{pressed:paper===p.id,hint:p.cost?p.cost+' 两':'自备'})))+
    cap('用心')+group(STUDIO_ENERGIES.map(e=>action(e+' 精力',()=>pick(type,form,paper,e),{pressed:e===energy})))+
    '<label class="ink-input">题款<input id="studioInscription" type="text" placeholder="可留白，限四十字以内" maxlength="40" value="'+htmlAttr(title)+'"></label>'+
    action('落笔',()=>UI.run('studio',[type,form,paper,energy,$('#studioInscription').value.trim()],{close:true}),
      {tag:'studio',hint:effort(energy,ink.cost),disabled:used>=STUDIO_QUOTA||s.energy<energy||s.protagonist.silver<ink.cost,cls:'ink-act accent'});
};


panes['诗会']=()=>{
  const s=state,d=PoetryMeet.date(s),m=PoetryMeet.current(s),title=cap('曲水飞花令',fmtTime());
  if(!PoetryMeet.held(s))return title+para('逢双月上旬开席。每席接三令，按原诗接上句或下句。');
  if(!m)return title+para('同席的人各念半联诗。每道令给出三句，句句都有令字，要挑出原诗中相连的那一句。')+
    para('本旬可入席一次，共接三令。','note')+cmd('入席','poem',['start',d],'',{cls:'ink-act accent'});
  const done=m.rows.length;
  const past=m.rows.map((r,i)=>{
    const a=m.tasks[i],lines=Verses[a.word][a.answer];
    return entryRow(lines[0]+'，'+lines[1]+'。',lines[2],null,r.ok?'答对':r.choice?'未中':'让过');
  }).reverse().join('');
  if(m.result)return title+para('诗会已散。你接对了 '+m.result.count+' 令。'+(m.result.name?'彩头是'+m.result.name+'。':''))+past;
  const task=m.tasks[done],word=task.word,id=m.guests[done],half=task.half;
  const show=Verses[word][task.answer][1-half];
  return title+entryRow(id?actorName(id):'掌令女史',half?'请接下句。':'请接上句。',null,'第 '+(done+1)+' 令',faceMark(id))+
    '<div class="verse-prompt"><b>'+word+'</b><span>'+esc(show)+'</span></div>'+
    stack(task.choices.map(([i,k],j)=>cmd(Verses[word][i][k],'poem',['answer',d,done,j])),
      cmd('让过这一令','poem',['pass',d,done]))+
    (past?cap('方才的令')+past:'');
};
