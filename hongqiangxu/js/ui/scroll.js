'use strict';
const endClues={
  phoenix:'受册为中宫。中宫若肯托付宫务，可在她辞位后请晋。',
  together:'入宫满两年，帝的宠爱达到六十，知心达到七十。',
  mother:'借子嗣之助晋位，或与孩子常相见，待孩子长到三岁，能独当一面。',
  quiet:'入宫满三年，不执掌宫印和宴差，还自己一份清静。',
  cold:'失势之后，冷宫也有余生。',
  kindred:'相熟之后，听他讲自己的难处，把这段往来留在知己之间。',
  vow:'两人表明心意以后，另约时辰，亲自商定日后的打算。',
  farewell:'曾经彼此倾心，又在相见时郑重道别。',
  friends:'入宫满一年，有一起赴过约、走完一段往事的盟友，好感五十，信任十八。',
  steward:'入宫满两年，核齐六期簿册，亲手核清案卷或揭开伪证，且仍然执印。',
  artist:'入宫满一年半，学成四件功课，有两门才艺达到六十。',
  age:'年满五十，回顾这一生。'
};
function chooseEnding(id){
  const r=LifeEndings.routes[id];
  confirmBox('收卷 · '+r.label,'本局将在这里落幕。若想继续这段人生，可先在设置中另存一份。',()=>UI.run('ending',[id]),'在此落幕');
}
panes['绘卷']=(tab='今生')=>{
  const s=state,menu=sections('绘卷',['今生','归宿','成就','旧卷'],tab),all=LifeEndings.routes;
  const ready=LifeEndings.available(s),page=Archive.catalog();
  UI.seenEndings=new Set(ready);
  $('#hsScroll').removeAttribute('data-scroll-unread');
  if(tab==='归宿')return menu+
    para('达成后，可回住处自行决定何时落幕。若失了帝心，须先设法挽回。','note')+
    LifeEndings.voluntary.map(id=>entryRow(all[id].label,endClues[id],ready.includes(id)&&s.at==='home'&&!s.scene?()=>chooseEnding(id):null,
      ready.includes(id)?'可落幕':page.ends.includes(id)?'曾达成':'')).join('');
  if(tab==='旧卷')return menu+cap('曾经走过的路',page.ends.length+' 卷')+
    (page.ends.map(k=>cap(all[k].label)+para(all[k].text)).join('')||empty('尚无落幕。'));
  if(tab==='成就'){
    const today=Object.keys(s.honors),before=page.honors.filter(k=>!s.honors[k]);
    return menu+cap('今生所得',today.length+' / '+Object.keys(BADGES).length)+
      para('每局首次达成一项，便得五积分。未曾达成的成就不会显示。','note')+
      ([...today].reverse().map(k=>entryRow(BADGES[k][0],BADGES[k][1],null,s.honors[k].time)).join('')||empty('这一页还没有题字。'))+
      (before.length?cap('往日所见')+before.map(k=>entryRow(...BADGES[k],null,'旧卷')).join(''):'')+
      (s.at==='home'&&!s.scene?group(openPane('积分兑换','积分兑换')):'');
  }
  return menu+entryRow(s.protagonist.name,LifeEndings.rank(s)+' · 入宫'+LifeEndings.tenure(s),null,MAIN_LINES[s.mainLine.id].name,faceMark('me','close-face'))+
    (ready.length?cap('若在此处停笔')+(s.at==='home'&&!s.scene?group(ready.map(id=>action(all[id].label,()=>chooseEnding(id),{tag:'ending-'+id,cls:'ink-act accent'}))):
      para('回到住处即可落幕。')):para('你的一生还在继续。翻到归宿，可看见几条不同的路。','note'))+
    cap('卷中旧事')+[...s.chronicle].reverse().map(x=>entryRow(x.text,x.time,null,'')).join('');
};
UI.end=function(){
  const s=state,b=s.butterflyEnd,r=LifeEndings.routes[b.id];
  draw('#endScreen',()=>'<div class="last-page"><small>红　墙　序</small><h1>'+esc(r.label)+'</h1>'+
    para(r.text)+
    '<div id="lifeCard"><img id="lifeCardImage" hidden alt=""><p id="lifeCardText"></p><div id="lifeCardStatus" role="status"></div></div>'+
    '<div class="ink-actions"><button id="lifeSave" class="ink-act accent" data-local="saveCard">保存结局卡</button>'+
    action('回封面',()=>UI.start(),{tag:'home'})+'</div>'+
    group(openPane('存档与导出','设置'),openPane('图鉴','藏卷'))+'</div>');
  $('#endScreen').scrollTop=0;
  LifeCard.paint(s);
};
clicks.saveCard=()=>LifeCard.save();
