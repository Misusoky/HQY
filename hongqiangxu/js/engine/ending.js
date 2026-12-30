'use strict';
const BADGES={
  confidence:['只说与你','当事人向你证实了两宫的私约'],
  seal:['亲掌宫印','受命核查六宫份例'],queen:['凤位','册为中宫'],firstChild:['初闻啼声','亲生孩子平安落地'],
  firstNight:['灯下相知','两人自愿同寝'],friend:['有人赴约','与一位盟友如约相会'],handmade:['针线匣','完成绣品'],
  tailor:['新衣到门','司衣坊如期交衣'],family:['小小约定','应孩子的邀约'],leaf:['一叶知秋','孩子完成叶谱'],
  oldDebt:['不负所托','偿清一次陪练人情'],teacher:['学有小成','入门五门才艺'],master:['百炼','任一项才艺达到一百'],
  feast:['满堂彩','在节宴上献艺获厚赏'],witness:['原单作证','当堂核清一案'],clear:['水落石出','凭书证拆穿伪造'],
  flower:['花开有期','亲自种植并采收三回'],guard:['有备无患','耳报铃替你示警'],
  quiet:['岁岁无争','在宫中生活满三年，未曾递交告状的呈词'],poem:['飞花入席','在曲水亭答对三道飞花令'],
  palace:['半生宫墙','在宫中生活满十年'],date:['两相情愿','私下相约且认真商定以后'],kitchen:['小灶','做成一道珍品以上的菜'],
  walks:['从头学起','独自练成三件功课'],skillgame:['十样工夫','完成十种不同的练习或手作小游戏']
};
const Achievements=(()=>{
  function grant(s,key){
    if(!s?.honors||!owns(BADGES,key)||owns(s.honors,key))return;
    s.honors[key]={turn:s.turn,time:fmtTime(s.time)};
    s.protagonist.points+=5;
    if(s===state)note('解开成就「'+BADGES[key][0]+'」，得五积分。');
  }
  function record(s,event,value){
    if(event==='birth')grant(s,'firstChild');
    if(event==='night'&&value.kind==='me')grant(s,'firstNight');
    if(event==='tailor')grant(s,'tailor');
    if(event==='family'&&value.request)grant(s,'family');
  }
  const earned=()=>Object.entries(state?.honors||{});
  return {record,earned,grant};
})();
hooks.action.push((s,c)=>{
  if(['page','go','leave','dropMini','train','intent'].includes(c))return;
  const give=key=>Achievements.grant(s,key);
  if(c==='settleMini'||c==='make'||c==='teacher'||c==='book'){
    const values=Object.values(s.protagonist.skills);
    if(values.length>=5)give('teacher');
    if(values.some(n=>n>=100))give('master');
    if(s.worksFinished>=3)give('walks');
    if(Object.keys(s.solved||{}).length>=10)give('skillgame');
    if(s.inventory.some(it=>it.crafted&&it.category==='绣'))give('handmade');
    if(s.inventory.some(it=>it.cook&&CRAFT_QUALITY.indexOf(it.quality)>=3))give('kitchen');
  }
  if(c==='interact'||c==='keepDate'||c==='choose'){
    if(auditAuthority(s))give('seal');
    if(consorts(s).some(id=>s.npcs[id].allied&&s.npcs[id].keptDate))give('friend');
    if(Romance.directory(s).some(id=>Romance.person(s,id).vowed))give('date');
  }
  if(c==='promote'&&LifeEndings.crowned(s))give('queen');
  if(c==='plant'&&s.harvests>=3)give('flower');
  if(c==='leaves'&&heirMine(s).some(h=>h.growth?.leaf?.done))give('leaf');
});
hooks.turn.push(s=>{
  const give=key=>Achievements.grant(s,key);
  if(s.provedForgery)give('clear');
  if(s.heardTruth)give('witness');
  const lifetime=paceElapsedSince(s,0);
  if(lifetime>=240)give('palace');
  if(lifetime>=72&&!s.complaints)give('quiet');
  const p=s.protagonist;
  s.frail=p.attributes.体质<=5?(s.frail||0)+1:0;
  if(s.frail===1)brief('你已病危。若连续三旬气血不超过五点，便再难救治。还有两旬，可请脉领药或调养。');
  if(s.frail===2)brief('病势未退。若本旬仍不能恢复气血，恐怕撑不到下旬。');
  if(s.frail>=3)s.lastPage='passed';
  if(p.age>=70&&!s.lastPage)s.lastPage='age';
  if(s.lastPage&&courtInExile(s))s.lastPage='cold';
});
function finishLife(id){
  const s=state;
  requireGame(!s.butterflyEnd&&owns(LifeEndings.routes,id)&&(LifeEndings.eligible(s,id)||s.lastPage===id),'还不能在这里落幕。');
  s.scene=null;
  s.butterflyEnd={id,turn:s.turn,time:fmtTime(),name:LifeEndings.routes[id].label};
  LifeEndings.sealCard(s);
  chronicleAdd('落幕 · '+s.butterflyEnd.name);
}
commands.ending=id=>{atPlace('home');finishLife(id)};
