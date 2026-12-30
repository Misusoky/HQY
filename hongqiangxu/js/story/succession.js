'use strict';
// 中宫自请退居。是否接印仍由原晋位门槛、空缺与位号决定。
chapter('court.departure','空出的一席','visit','queen',[
 ['轮班簿的末页',
 s=>(s.flags.queenCopy?'当年给你副本的时候，本宫还怕有一天，你也要在这上头做手脚。':'当年照你的主意，轮班簿放在值房，倒真少了好些求情的。')+
 '|有一件事，本宫想过好几年了。各宫轮换，只有掌印的人不能换。若有一日本宫也想歇下呢？',
 [['先问她想去哪里','从前走过一回城南的园子。里头有座旧书楼，本宫想把散落的旧簿都收到一起，自己去编。',{like:4,trust:4,flag:'queenGarden'}],
  ['问她若离了中宫，还有谁能替她作主','本宫要的倒是往后只给自己作主。可要真能办到，得把交出的和留下的先写清。',{like:3,trust:3,flag:'queenTerms'}]],
 {same:true,from:36,bond:35,trust:15,weight:30,after:'court.queen.5',when:(s,id)=>paceElapsedSince(s,0)>=Flow.retirement&&occupyingQueen(s)===id}],
 ['交印的单子',
 s=>(s.flags.queenGarden?'书楼已经让人打扫过了。眼下得把本宫想带的旧簿子先挑出来。':'本宫想留下一份自己编的值簿，印和钥匙都交回去。')+
 '|有人来讨本宫的荐书，盼着能接手六宫。|本宫若写了，旁人还以为她替本宫办成了什么事。你说呢？',
 [['请她只留办差的条目，别写人名','那就把本宫也添在办过的差事后头。总该有人知道，头几年的错处是谁经的手。',{like:4,trust:4,merit:1,flag:'queenList'}],
  ['请她把各宫办过的事都照实写明','好。出钱的、出人的、替人值班的，全都写进去。要论功劳，得翻过许多页才到讨这封信的人。',{like:6,trust:2,flag:'queenNames'}]],
 {same:true,trust:15,bond:28,delay:2}],
 ['辞位之前',
 s=>(s.flags.queenList?'办差的条目已交给内务府，谁再来问，本宫都叫她照着条目一项项看。':'写到最后，那封荐书倒成了一本功过簿。')+
 '|陛下许本宫辞位退居别苑。宫里若有没办完的公事，还得等交割清楚。|你今日来，本宫想听你说一句，往后这本簿子还用不用？',
 [['答应留着，往后每年都让当值的人看一遍','那就把这一枚旧书签留给你。只记得抄条目的人，未必肯听当值的人把话说完。',{token:'素竹值簿签',like:5,trust:4,act:'abdicate',flag:'keptRoster'}],
  ['告诉她，等需要改的时候，自己也会动笔改','好。本宫收回藏着的这支朱笔，等你自己来写。若要翻旧案，原件都在值房。',{points:8,like:3,trust:5,act:'abdicate',flag:'changeRoster'}]],
 {same:true,delay:2,bond:25,trust:12,when:(s,id)=>!s.npcs[id].lifeArc?.pregnancy}]
],'人生');
effects.set('abdicate',(s,id)=>{
  s.npcs[id].retireAt=s.turn+2;
  s.npcs[id].goal='交回宫印，退居别苑';
  note('中宫将于两旬后交印。若有未决案件或身孕，便等到事毕。');
});
// 沿用本作六宫高龄退场的年龄和停访期，太后不参与妃嫔的位份与宫室递补。
const COURT_OLD_AGE={years:75,quiet:6};
function elderCare(s){
  const n=s.npcs.太后,w=s.world.dowager;
  if(!n||!w||npcStoryExit(s,'太后',n)||n.age<COURT_OLD_AGE.years)return;
  if(!n.poorHealth){
    n.poorHealth=s.turn;w.health='卧病';
    const msg='太后近日卧病，宫中停了请安和走动。';
    brief(msg,'太后');chronicleAdd(msg);return;
  }
  if(s.turn-n.poorHealth<COURT_OLD_AGE.quiet)return;
  n.status='已故';n.dead=true;w.health='已故';s.dowagerObituary={since:s.turn,title:w.title};
  tidyCourt(s);
  const msg=w.title+'病逝，享年'+n.age+'岁。';
  brief(msg,'太后');chronicleAdd(msg);
}
hooks.turn.push(s=>{
  elderCare(s);
  for(const id of consorts(s)){
    const n=s.npcs[id];
    if(n.lifeArc.pregnancy||s.cases.some(c=>c.target===id||c.by===id))continue;
    if(n.retireAt&&n.retireAt<=s.turn){
      exitCourt(id,'离宫');brief('中宫辞位，后位现已空出。');
    }else if(n.part==='queen'&&n.penalties>=3&&n.repute<=20){
      exitCourt(id,'废后');
    }else if(n.age>=COURT_OLD_AGE.years&&!n.poorHealth){
      n.poorHealth=s.turn;brief(actorName(id)+'年事已高，近日卧病，停了各宫的往来。',id);
    }else if(n.poorHealth&&s.turn-n.poorHealth>=COURT_OLD_AGE.quiet)exitCourt(id,'已故');
  }
  npcLifeRankReview(s);
});
