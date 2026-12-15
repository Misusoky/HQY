/* 蝶笺与梦醒：凭前端动作结算；不发送模型请求。 */
const ButterflyChronicle=(()=>{
  const interval=3,reward=4;
  const entries={
    practice:{title:'试一门旧功夫',hint:'在住处完成一次才艺修习。'},
    needle:{title:'一寸线脚',hint:'在手作完成一件绣品。'},
    incense:{title:'衣袖留香',hint:'在手作完成一件寻常合香。'},
    cook:{title:'添一道菜',hint:'在小厨房亲手做成一道菜。'},
    book:{title:'翻开一页',hint:'到藏书阁点「寻书借阅」，再「翻阅书目」一次。'},
    painting:{title:'纸上留春',hint:'在墨妙斋完成一幅画或一件字。'}
  };
  const endings={
    tong:{label:'白首同心',text:'临去，他握住你的手，像很多年前在帘后那样。你想还有一句话没告诉他，才开口，先松开的却是你自己的手。'},
    an:{label:'长乐岁安',text:'院里有人把早饭搁在窗下。你听着瓷盏碰在木案上的轻响，心想今日不必赶着去见谁，便又闭了会儿眼。'},
    fan:{label:'翻手为云',text:'各宫递来的文书齐整地搁在案上。你最后一次拿起那方印，没有落下。窗外天色尚早，你忽然想出去走走。'},
    regicide:{label:'弑君',text:'丧钟在宫墙之间回荡。你以为还会响第三声，等了很久，却只听见有人在窗外扫落花。'}
  };
  const turn=s=>Math.max(0,Math.trunc(Number(s?.turn)||0));
  function tick(s,random=Math.random){
    if(s?.butterflyKnown!==true||s.butterflyEnd||s.heqinFinale)return false;
    const now=turn(s),old=s.butterflyTask;
    const valid=old&&Object.hasOwn(entries,old.id)&&Number.isInteger(old.issued)&&old.issued>=0&&old.issued<=now;
    if(valid&&now-old.issued<interval)return false;
    const eligibleTask=id=>{
      if(id==='painting')return !!(studioSkillOf(s,'画').key||studioSkillOf(s,'字').key);
      if(id==='book'){
        const l=s.library;
        if(l?.present?.length&&Array.isArray(l.revealed)&&Array.isArray(l.classicsRevealed))return libUnseenBooks(l).length>0;
      }
      return true;
    };
    const pool=Object.keys(entries).filter(id=>id!==old?.id&&eligibleTask(id));
    const idx=Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)));
    s.butterflyTask={id:pool[idx],issued:now,seen:false,done:false};
    return true;
  }
  function complete(s,id){
    const task=s?.butterflyTask,now=turn(s);
    if(s?.butterflyKnown!==true||s.butterflyEnd||s.heqinFinale||!s.protagonist||!task||task.id!==id||
      !Object.hasOwn(entries,id)||task.done||!Number.isInteger(task.issued)||now<task.issued||now-task.issued>=interval)return false;
    task.done=true;task.completed=now;
    s.protagonist.points=(Number(s.protagonist.points)||0)+reward;
    return true;
  }
  function shownTask(s){
    const task=s?.butterflyTask,now=turn(s);
    return s?.butterflyKnown===true&&!s.butterflyEnd&&!s.heqinFinale&&task&&!task.done&&
      Object.hasOwn(entries,task.id)&&Number.isInteger(task.issued)&&task.issued>=0&&now>=task.issued&&now-task.issued<interval?task:null;
  }
  function refreshBadge(s){
    const button=document.getElementById('hsButterflyDot');
    const task=shownTask(s);
    if(button)button.hidden=!(task&&!task.seen);
  }
  function paintTask(s){
    const task=shownTask(s),row=task?entries[task.id]:null;
    const box=document.getElementById('butterflyTaskBox');
    if(!box)return;
    box.hidden=!row; if(!row)return;
    document.getElementById('butterflyTaskName').textContent=row.title;
    document.getElementById('butterflyTaskHint').textContent=row.hint;
    const left=interval-(turn(s)-task.issued);
    document.getElementById('butterflyTaskMeta').textContent=(left===1?'仅限本旬':'含本旬还剩 '+left+' 旬')+' · 完成 +'+reward+' 积分';
  }
  function onOpen(s){
    if(s?.butterflyKnown!==true)return;
    const previous=s.butterflyTask;
    const changed=tick(s);
    const task=shownTask(s);
    if(task&&!task.seen){
      task.seen=true;
      if(persistCurrent()===false){
        task.seen=false;
        if(changed){if(previous)s.butterflyTask=previous;else delete s.butterflyTask}
      }
    }
    paintTask(s);refreshBadge(s);
  }
  function eligible(s,id){
    if(!s||!Object.hasOwn(endings,id)||s.butterflyEnd)return false;
    if(id==='regicide')return s.heqinFinale?.id==='regicide';
    return !s.heqinFinale&&s.mainLine?.id===id&&(s.mainLine.finished===true||s.mainLine.legacyFinished===true);
  }
  function requestEnd(){
    if(phase!=='FOCUS_SELECT'||!eligible(state,state?.mainLine?.id))return;
    const dlg=document.getElementById('butterflyEndConfirm');
    document.getElementById('butterflyEndRoute').textContent=endings[state.mainLine.id].label;
    UI.openNativePopup(dlg);
  }
  function enterEnding(id){
    if(!eligible(state,id))return false;
    if(id==='regicide'?(phase!=='HEQIN_END'||!document.getElementById('heqinFinale').open):
       (phase!=='FOCUS_SELECT'||!document.getElementById('butterflyEndConfirm').open))return false;
    state.butterflyEnd={id,turn:turn(state),awake:id==='regicide'};
    if(persistCurrent()===false){delete state.butterflyEnd;return false}
    UI.closeNativePopup(document.getElementById(id==='regicide'?'heqinFinale':'butterflyEndConfirm'));
    if(id!=='regicide')UI.closeSheet();
    return showEnding();
  }
  function paintEnding(){
    const id=state.butterflyEnd.id,route=endings[id],awake=state.butterflyEnd.awake===true;
    const heqin=state.openingRoute?.id==='heqin';
    const $id=id=>document.getElementById(id);
    $id('butterflyEndingRoute').textContent=route.label+' · 终章';
    $id('butterflyEndingTitle').textContent=awake?'黄粱一梦':'朱蝶归来';
    $id('butterflyEndingText').textContent=route.text+' 一只朱蝶停在帘边。它还同你初见时一样。';
    $id('butterflyWakeText').textContent='朱蝶在你手背上停了一停。帘外有人唤你的旧名。你睁眼，'+
      (heqin?'案上搁着一封还未封口的信，纸上分明是母亲的字。':'案上衣裳尚未换，来接你的轿子还没到。')+
      '窗下那碗黄粱，还冒着一点热气。';
    $id('butterflyEndingText').hidden=awake;
    $id('butterflyWakeBody').hidden=!awake;
    $id('butterflyWakeNext').hidden=awake;
    $id('butterflyWakeExit').hidden=!awake;
  }
  function showEnding(){
    const id=state?.butterflyEnd?.id;
    if(!Object.hasOwn(endings,id))return false;
    phase='DREAM_END';
    paintEnding();
    UI.openNativePopup(document.getElementById('butterflyEnding'));
    return true;
  }
  function wake(){
    const end=state?.butterflyEnd;
    if(phase!=='DREAM_END'||!end||end.awake||!document.getElementById('butterflyEnding').open)return false;
    end.awake=true;
    if(persistCurrent()===false){end.awake=false;return false}
    paintEnding();
    document.getElementById('butterflyEndingTitle').focus();
    return true;
  }
  function leaveEnding(){
    if(phase!=='DREAM_END'||state?.butterflyEnd?.awake!==true)return;
    UI.closeNativePopup(document.getElementById('butterflyEnding'));
    phase='START';
    UI.show('#screen-start');
    if(typeof refreshCoverContinue==='function')refreshCoverContinue();
  }
  return {tick,complete,refreshBadge,onOpen,eligible,requestEnd,enterEnding,showEnding,wake,leaveEnding};
})();
