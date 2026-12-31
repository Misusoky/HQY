'use strict';
let pageAnimation=null,displayPage={key:'',parts:[],index:0,w:0,h:0};
function textPages(node,text){
  const chars=Array.from(text),parts=[];
  let start=0;
  while(start<chars.length){
    let lo=start+1,hi=chars.length,best=start+1;
    while(lo<=hi){
      const mid=(lo+hi)>>1;
      node.textContent=chars.slice(start,mid).join('');
      if(node.scrollHeight<=node.clientHeight+1){best=mid;lo=mid+1}else hi=mid-1;
    }
    if(best<chars.length){
      const minimum=start+Math.ceil((best-start)*.58);
      for(let i=best-1;i>=minimum;i--)if(/[。！？；，、：…\n]/.test(chars[i])){best=i+1;break}
    }
    parts.push(chars.slice(start,best).join(''));start=best;
  }
  return parts.length?parts:[''];
}
function pageText(q,node,line,picking){
  const key=runEpoch+'|'+state.rev+'|'+q.cursor+'|'+q.mode+'|'+q.step+'|'+line.text;
  if(displayPage.key!==key||displayPage.w!==node.clientWidth||displayPage.h!==node.clientHeight){
    const old=displayPage.key===key?displayPage.parts.slice(0,displayPage.index).join('').length:0;
    const parts=textPages(node,line.text);
    let index=0,offset=0;
    while(index+1<parts.length&&offset+parts[index].length<=old){offset+=parts[index].length;index++}
    displayPage={key,parts,index:picking?parts.length-1:index,w:node.clientWidth,h:node.clientHeight};
  }
  return displayPage.parts[displayPage.index];
}
function sayAs(who){
  if(who==='me'||who==='player')return state.protagonist.name;
  return who==='皇帝'?'帝':actorName(who);
}
// Display qualitative results; the original numerical deltas remain in the ledger.
function dialogueFeedback(deltas,s=state){
  const other=new Map();
  for(const id of Object.keys(s.relationships||{})){
    if(id==='皇帝')continue;
    const name=actorName(id,s);
    for(const key of ['好感','信任'])other.set(name+key,name+'对你的'+key+'发生了变化');
  }
  for(const id of Romance.directory(s)){
    const name=actorName(id,s);other.set(name+'信任',name+'对你的信任发生了变化');
  }
  for(const key of ['宠爱','知心'])other.set(key,'皇帝对你的'+key+'发生了变化');
  for(const h of heirMine(s))for(const key of ['学识','礼仪','体魄','依赖'])other.set(h.name+key,h.name+'的'+key+'发生了变化');
  return [...new Set((deltas||[]).flatMap(value=>{
    const m=/^(.+) [+-]\d+(?:\.\d+)?$/.exec(value);
    if(!m)return [];
    return [other.get(m[1])||'你的'+m[1]+'发生了变化'];
  }))];
}
function showLine(q){
  const line=q.lines[q.cursor]||q.lines.at(-1),node=$('#spoken');
  const who=line.who,id=who||(q.mode==='visit'||q.mode==='romance'||q.mode==='night'||q.mode==='family'?q.actor:'');
  const image=portrait(id),portraitSlot=$('#castFrame');
  const sig=id+'|'+image+'|'+runEpoch;
  if(portraitSlot.dataset.last!==sig){
    portraitSlot.dataset.last=sig;
    portraitSlot.innerHTML=!image?'':id==='me'||id==='player'?'<hqx-avatar aria-label="你"></hqx-avatar>':
      '<img src="'+htmlAttr(image)+'" alt="'+htmlAttr(sayAs(id))+'">';
    if(!options.reduce&&image)portraitSlot.animate?.([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
  }
  portraitSlot.hidden=!image;portraitSlot.classList.toggle('narration',!who);
  $('#speaker').textContent=who?sayAs(who):q.mode==='report'?'本旬见闻':q.title;
  $('#speaker').classList.toggle('narration',!who);
  const box=$('#reading'),picking=['pick','menu'].includes(q.step);
  $('#stepLabel').hidden=picking;$('#storyStep').disabled=picking;
  box.classList.toggle('choosing',picking);box.classList.toggle('plain',!image);
  
  const changes=$('#shownDelta');
  const feedback=q.step==='reply'||q.talk&&q.step==='reading'&&q.talk.count?dialogueFeedback(q.deltas).join('\n'):'';
  if(changes.textContent!==feedback)changes.textContent=feedback;
  changes.scrollTop=0;
  pageAnimation?.finish();
  const part=pageText(q,node,line,picking);
  $('#stepLabel').textContent=displayPage.index+1<displayPage.parts.length||q.cursor+1<q.lines.length?'继续':q.story&&q.step==='reading'?'回应':q.mode==='report'?'收起':'继续';
  node.textContent=part;node.scrollTop=0;
  if(options.speed==='instant'||options.reduce||picking||q.mode==='report'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const letters=[...part],start=performance.now(),rate=options.speed==='slow'?55:27;
  const next=time=>{
    if(pageAnimation!==a)return;
    const n=Math.max(1,Math.floor((time-start)/rate));
    if(n>=letters.length){a.finish();return}
    node.textContent=letters.slice(0,n).join('');requestAnimationFrame(next);
  };
  const a={finish(){if(a!==pageAnimation)return;node.textContent=part;pageAnimation=null}};
  node.textContent=letters[0];pageAnimation=a;requestAnimationFrame(next);
}
UI.logReading=function(q,command,args){
  if(!q)return;
  const r=this.readingLog;
  if(command==='page'&&q.lines[q.cursor]){
    const l=q.lines[q.cursor];
    r.push({name:sayAs(l.who)||q.title,line:l.text});
  }else if(command==='choose'&&q.story)r.push({name:state.protagonist.name,line:word(Stories.get(q.story).choices[args[0]][0],q.actor)});
  if(r.length>60)r.splice(0,r.length-60);
};
UI.read=q=>{
  $('#readPlace').textContent=moveLabel(q.at);
  $('#readTitle').textContent=q.title;
  $('.read-backdrop').style.backgroundImage='url("'+placeImage(q.at)+'")';
  $('#reading').classList.toggle('lamp',['summon','night','morning'].includes(q.mode));
  $('#reading').classList.toggle('report',q.mode==='report');
  showLine(q);
  draw('#readChoices',()=>{
    if(q.step==='pick'){
      const d=Stories.get(q.story);
      return shownOptions(q).map(o=>{
        const f=d.choices[o.i][2],p=state.protagonist,disabled=f.silver < -p.silver||f.energy < -state.energy||f.points < -p.points;
        const shortage=[f.silver < -p.silver&&'银两不足',f.energy < -state.energy&&'精力不足',f.points < -p.points&&'积分不足'].filter(Boolean).join(' · ');
        return cmd(o.text,'choose',[o.i],shortage,{cls:'reply-button',disabled});
      }).join('');
    }
    if(q.step==='menu'){
      if(q.mode==='summon')return cmd('应召相见','nightDecision',['meet'],'',{cls:'reply-button'})+
        cmd('婉辞，今夜不见','nightDecision',['declined'],'',{cls:'reply-button'});
      if(q.mode==='night')return nightChoices();
      if(q.talk){
        const opt={cls:'reply-button'},hint=q.talk.count&&state.energy<2?'精力不足':'';
        return VisitTalk.intents.map(k=>k==='讨论'?openPane('讨论某位妃嫔','谈及旁人',[],hint,opt):
          cmd(k,'interact',['talk',k],hint,opt)).join('')+
          openPane('礼物与往来','相见',[],'',opt)+cmd('告辞','leave',[],'',opt);
      }
      const feast=q.mode==='feast';
      return (!feast?openPane('与'+actorName(q.actor)+'说话','相见',[],'',{cls:'reply-button'}):canPerform(q)&&openPane('席间献艺','献艺',[],'',{cls:'reply-button'})||'')+
        cmd(feast?'散席':'告辞','leave',[],'',{cls:'reply-button'});
    }
    return '';
  });
  $('#readChoices').scrollTop=0;
};
function nightChoices(){
  const n=chamberCurrent(),action=chamberOffer(n)?.action;
  const row=(label,key)=>cmd(label,'nightDecision',[key],'',{cls:'reply-button'});
  if(!action)return row('各自歇下','separate');
  if(action!=='share')return row('应允'+CHAMBER_ACTS[action],'accept')+row('先等一等','hesitate')+row('今夜各自安寝','separate');
  return row('愿意一同安寝','shared')+
    (canShareEvening(state.scene)?openPane('再坐一会儿','夜话',[],'',{cls:'reply-button'}):'')+
    row('各自安寝','separate');
}
panes['夜话']=()=>{
  const q=state.scene;
  return cap('灯下相处')+group(canPerform(q)&&openPane('献艺','献艺',[],effort(focusEnergyCost('献艺'))),
    openPane('拿出礼物','赠礼',[],hereToday('gift/'+q.actor)?'本旬已送':''))+
    cap('先问问他的意思')+stack(touchChoices().map(k=>cmd('问他是否愿意'+CHAMBER_ACTS[k],'nightDecision',[k])),
      cmd('说想等一等','nightDecision',['hesitate']));
};
panes['回看']=()=>UI.readingLog.length?
  [...UI.readingLog].reverse().map(m=>cap(m.name)+para(m.line)).join(''):empty('还没有读过的对白。');
clicks.readLog=()=>UI.openSheet('回看');
clicks.page=()=>{
  if(pageAnimation){pageAnimation.finish();return}
  if(state.scene&&['reading','reply'].includes(state.scene.step)){
    if(displayPage.index+1<displayPage.parts.length){displayPage.index++;showLine(state.scene);return}
    UI.run('page');
  }
};
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
  if(state?.scene&&!$('#reading').hidden&&displayPage.w&&
    (displayPage.w!==$('#spoken').clientWidth||displayPage.h!==$('#spoken').clientHeight))showLine(state.scene);
}).observe($('#spoken'));
$('#readingPanel').addEventListener('click',e=>{if(!e.target.closest('button'))clicks.page()});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||UI.pane||$('dialog[open]')||!state?.scene)return;
  if(['Enter',' '].includes(e.key)&&!e.repeat&&!e.target.closest('button,input,textarea,select')){e.preventDefault();clicks.page()}
});
