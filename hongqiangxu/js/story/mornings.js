'use strict';
// 清晨只看当旬的公开记录或当事人亲见。未核实的传话不能直接作证。
function firstTip(s,topic){
  return currentViews(s).find(v=>v.topic===topic&&v.status==='待核'&&!v.proof.length&&!v.reminder);
}
function tip(topic,title,script,a,b){
  tale('tip.'+topic,title,'dawn','maid',s=>{
    const v=firstTip(s,topic);
    return '*'+v.notes[0].text+'|'+script;
  },[[...a,{act:'markInquiry',topic,flag:topic+'Tip',trust:1}],[...b,{act:'skipInquiry',topic,like:2}]],
  {group:'暗流',weight:26,cool:9,urgent:true,when:s=>!!firstTip(s,topic)});
}
tip('cloth','送绢的两道门',
 '~{你}，领绢时在库门上画押，出库时还得拿一张存根。如今只听见有人问花押。|~奴婢怕这两件东西对不上，又没亲眼见过。',
 ['请她把库门的位置写进待办单','~记下了。发放簿跟存根都在内务府，找周顺也得去那里。'],
 ['让她先别把这话传给旁人','~奴婢只告诉过您。再有人问，就说还没看过。']);
tip('rota','交班前一刻',
 '~这几日宫门当值的人都被问了班次。内务府管的是谁该来，至于谁真来了，还得去问门吏。|~若两边说得一样，才好放心。',
 ['记下门吏当值的地方，准备亲自去一趟','~门吏徐兰守着宫门的交班簿。内务府另有一本轮班簿，您可以两头查。'],
 ['别给守门的人添麻烦，等有准信再说','~那奴婢先把话搁在这里。若有具名的帖子，自会递到。']);
tip('feast','添菜的银两',
 '~厨房里，添一道菜要写一张收条。买菜的人最怕有人拿同一道菜来讨两次钱。|~何嫂说，先得知道席上原定花多少。',
 ['把要找的两份单子列在一起','~尚仪局用度簿在内务府，小厨房收条要去找何嫂。奴婢都记下了。'],
 ['嘱咐她别替不熟悉的人递收条','~除非您亲眼看过，奴婢不替旁人传。过后少一张，谁也说不清。']);
effects.set('markInquiry',(s,id,fx)=>{firstTip(s,fx.topic).reminder='待查';note('这桩线索已标在暗流账里。')});
effects.set('skipInquiry',(s,id,fx)=>{firstTip(s,fx.topic).reminder='搁置'});
tale('dawn.recover','上回少的一份','dawn','maid',
 s=>'~{你}，上回送东西，单子上的'+s.allowance.shortfall.name+'少了一份。奴婢又翻了一遍箱子，还是没找到。|~今天若要去内务府，得把这张单子带上。',
 [['请她在单上圈出缺的那一行','~圈好了。到内务府核对，认这一行就成。',{trust:2,flag:'shortDue'}],
  ['把单子收好，等自己有空再办','~这件事有期限，过了期就不能补领了。奴婢怕您忘了。',{like:2}]],
 {group:'人生',cool:10,when:s=>s.allowance?.shortfall?.status==='pending'&&s.allowance.turn===s.turn-1});
tale('dawn.rank','换过的名签','dawn','maid',
 '~内务府把名签送来了。您瞧，头一张写的就是「{位份}」。外头送东西来的人，还在问旧称要不要改。|~还有几封先前写好的回帖，您打算怎么办？',
 [['亲自在旧帖上添一行新称','*你把晋封的日子也写在旁边，免得收帖的人弄错先后。',{skill:'书',gain:2,points:3}],
  ['请她重写，向帮忙的人各送一份笔钱','~笔钱都交到手里了。他们托奴婢给您道喜。',{silver:-2,like:4,trust:3}]],
 {group:'人生',cool:8,weight:21,when:s=>s.lastPromotion===s.turn-1&&s.rankProg.rankChangedTurn===s.lastPromotion});
tale('dawn.expect','衣裳的腰身','dawn','maid',
 '~制衣的女工今日来量尺寸。您有了身孕，腰身要不要多放几寸？|~她说有种衣带，能穿过两排扣眼，等往后月份大了也不必拆。',
 [['先试试女工说的衣带','*衣带藏在外衫里，不细看，认不出两排扣眼。你照着女工的样子换了一次松紧。',{skill:'女红',gain:2,health:2}],
  ['取一件宽松的旧衣，余下的等以后再量','~奴婢把这件单放，省得和出门穿的混起来。您累了就先坐着，等我去取。',{energy:5,like:3,trust:2}]],
 {group:'人生',weight:18,cool:24,when:s=>pregnancyDiagnosed(s)});
