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
  let requested=null;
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
    const box=document.getElementById('butterflyTaskBox');
    if(box&&typeof UI!=='undefined'&&UI.chanceRow){
      document.getElementById('butterflyChance')?.remove();
      const html=UI.chanceRow(true);
      if(html)box.insertAdjacentHTML('afterend','<section class="butterfly-task" id="butterflyChance">'+UI.markHtml(html)+'</section>');
    }
  }
  function eligible(s,id){return LifeEndings.eligible(s,id)}
  function requestEnd(id){
    if(phase!=='FOCUS_SELECT'||state?.layoutReveal||!LifeEndings.voluntary.includes(id)||!eligible(state,id))return;
    const dlg=document.getElementById('butterflyEndConfirm');
    if(dlg.open)return;
    requested={owner:state,id};
    document.getElementById('butterflyEndRoute').textContent=LifeEndings.routes[id].label;
    UI.openNativePopup(dlg);
  }
  function enterEnding(id=requested?.id){
    const special=id==='regicide';
    const dlg=document.getElementById(special?'heqinFinale':'butterflyEndConfirm');
    if(!dlg.open||dlg.inert||(special?phase!=='HEQIN_END':
       phase!=='FOCUS_SELECT'||state?.layoutReveal||requested?.owner!==state||id!==requested.id))return false;
    checkCourtStanding(state);
    if(!eligible(state,id)){
      UI.closeNativePopup(dlg);
      if(state.butterflyEnd)return Game.showCourtEnding();
      toast('境遇已有变化，请重新查看可落幕的结局。');return false;
    }
    if(typeof Achievements!=='undefined'&&!special)Achievements.record(state,'ending',id);
    state.butterflyEnd={id,turn:turn(state),awake:special};
    LifeEndings.sealCard(state);
    if(!saveActionProgress(true)){delete state.butterflyEnd;return false}
    requested=null;
    UI.closeNativePopup(dlg);
    if(!special&&document.getElementById('fanScrollDialog').open)LifeEndingUI.close();
    if(document.getElementById('sheet').classList.contains('on'))UI.closeSheet();
    return showEnding();
  }
  function paintEnding(){
    const id=state.butterflyEnd.id,route=LifeEndings.routes[id],awake=state.butterflyEnd.awake===true;
    const heqin=state.openingRoute?.id==='heqin';
    const $id=id=>document.getElementById(id);
    $id('butterflyEndingRoute').textContent=route.label+' · 终章';
    const poison=id==='poison';
    const dlg=$id('butterflyEnding');dlg.classList.toggle('card-view',awake);
    if(!awake)LifeCard.reset();
    $id('butterflyWakeNext').textContent=poison?'入夜':'循蝶而去';
    $id('butterflyWakeBody').hidden=true;
    $id('butterflyEndingText').hidden=awake;
    $id('butterflyWakeNext').hidden=awake;
    $id('butterflyWakeExit').hidden=!awake;
    if(poison){
      const loss=state.npcLife?.downfall?.log?.at(-1);
      $id('butterflyEndingTitle').textContent=awake?'最后一碗汤':'无人应门';
      $id('butterflyEndingText').textContent=awake?route.text:
        (loss?loss.reason+'。'+loss.warning:'御前退回了你的折子。')+
        '你把最后一封求见的信递到阶前。往常争着来接的人，今日一个也没伸手。宫门在你身后落了锁。';
      if(awake)LifeCard.paint(state,route.text);
      return;
    }
    $id('butterflyEndingTitle').textContent=awake?'黄粱一梦':'朱蝶归来';
    $id('butterflyEndingText').textContent=(id==='fan'&&state.mainLine?.cloudEnding||route.text)+' 一只朱蝶停在帘边。它还同你初见时一样。';
    $id('butterflyWakeText').textContent='朱蝶在你手背上停了一停。帘外有人唤你的旧名。你睁眼，'+
      (heqin?'案上搁着一封还未封口的信，纸上分明是母亲的字。':'案上衣裳尚未换，来接你的轿子还没到。')+
      '窗下那碗黄粱，还冒着一点热气。';
    if(awake)LifeCard.paint(state,$id('butterflyWakeText').textContent+'你抬手推窗。袖口上没有宫里的沉香味，只沾了一星朱色的蝶粉。');

  }
  function showEnding(){
    const id=state?.butterflyEnd?.id;
    if(!id||!Object.hasOwn(LifeEndings.routes,id))return false;
    if(!state.butterflyEnd.card){LifeEndings.sealCard(state);saveActionProgress(true)}
    phase='DREAM_END';
    if(typeof Game!=='undefined')Game._clearTurnNotices();
    paintEnding();
    UI.openNativePopup(document.getElementById('butterflyEnding'));
    return true;
  }
  function wake(){
    const end=state?.butterflyEnd;
    if(phase!=='DREAM_END'||!end||end.awake||!document.getElementById('butterflyEnding').open)return false;
    end.awake=true;
    const saved=saveActionProgress(true);
    if(saved===false){end.awake=false;return false}
    paintEnding();
    document.getElementById('butterflyEndingTitle').focus();
    return true;
  }
  function leaveEnding(){
    if(phase!=='DREAM_END'||state?.butterflyEnd?.awake!==true)return;
    phase='START';
    if(typeof Game!=='undefined')Game._clearTurnNotices();
    UI.closeNativePopup(document.getElementById('butterflyEnding'));
    LifeCard.reset();
    UI.show('#screen-start');
    if(typeof refreshCoverContinue==='function')refreshCoverContinue();
  }
  return {tick,complete,refreshBadge,onOpen,eligible,requestEnd,enterEnding,showEnding,wake,leaveEnding};
})();
