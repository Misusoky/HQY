'use strict';
// 同一履历随本名走。宫室、座次、子女、门第和朝代以本局名册为准。
const Profiles={
  queen:['持重','谨慎','书','中宫收着一本轮值簿，谁连着当过两回夜差，她都要亲自问一遍。','让各宫照次序分担差事',[3,2,5,2,5,3]],
  ferry:['好胜','机敏','棋','外祖家有处渡口。她幼时常替外祖父记船钱，算起账来极快。','替渡口争一处修船的地方',[5,4,3,3,2,1]],
  opera:['骄矜','多疑','歌','跟过一位失明的女先生学唱，能凭脚步声认出教坊里好几位乐工。','让女先生留下的唱本进教坊',[4,5,3,4,2,1]],
  herbs:['温厚','执拗','医术','她的妹妹在外祖母家学医。家里几次催妹妹回去议亲，她都没替家里劝过。','替妹妹争取学医的日子',[1,1,3,1,5,5]],
  loom:['谨慎','隐忍','女红','家中有位擅织花绫的乳娘。她会认织工的暗记，从来不许人剪掉布边。','替乳娘讨回织样的署名',[3,2,5,1,4,3]],
  rider:['直率','好胜','舞','她在边地学会骑马，入京后才学舞，教她的师傅总嫌她脚步太响。','挣到一次上场击球的机会',[4,3,1,2,4,2]],
  ink:['清傲','淡泊','画','小时候跟着舅父去写生，至今还记得几处已被改作宅院的旧园子。','画一册旧京园图',[1,1,4,2,3,4]],
  plum:['圆滑','薄情','香道','跟长姐学过合香，香方一直由长姐保管。她手里的香从来只送半盒。','让各宫争相来求她的香',[5,4,2,5,1,1]],
};
const PersonalVoices={
  queen:['今日各宫的名册还没核完，若有急事就先说。','{您}来了正好，替{我}看看，值夜的和跑腿的，哪一班更该先歇？','有些话{我}当着众人说不得。{您}今日能来坐一坐，{我}就少些顾虑。','今日只按规矩问安吧。旁的话，不必在这里讲。'],
  ferry:['在这里，拿到银子先掂一掂分量。','若换作{您}，有了余钱，肯拿去修一座人人都能走的桥吗？','{我}若有一天要押上全部身家，先来听听{您}劝不劝{我}。','账{我}自己算。有{您}在，容易算错。'],
  opera:['隔壁要听曲子的人还没来，{您}先坐。','{我}想把这段唱低些，{您}坐到门边，听听还清不清楚。','嗓子歇一歇。今儿就咱们两个，谁也别请{我}唱。','要听唱去教坊，别到{我}这儿来。'],
  herbs:['窗下晒着药，怕苦味的话，往里面坐。','哪天睡不好，可以来找{我}。药不能乱给，听{您}说话总行。','{您}在这里，{我}才敢把药书摆出来，省得旁人又来讨方子。','若是身体不适，还是去找太医吧。'],
  loom:['这把剪子刚磨过，针线都在这边，仔细别碰着。','{我}裁衣裳常留两指宽的边。人总有长胖的时候，{您}说呢？','要不要试试{我}的顶针？戴着它，粗布也好缝。','{我}这里没什么新花样，怕{您}白跑。'],
  rider:['{我}站着说话惯了，{您}不必跟着站。','要是院子再长一丈，{我}倒想在这里架个球门。','{您}帮{我}听着门口的动静，{我}要脱了这双硬底鞋。','有话直说。{我}可不想再猜{您}的意思。'],
  ink:['画没干，请从这边过。','这一处窗子画歪了，{您}看，要不要索性改作园门？','{您}居然不催{我}添个人。看画的人里，数{您}最知道{我}的脾气。','画上不缺题字，今日不留客。'],
  plum:['喜欢什么香，先别告诉{我}。让{我}猜一猜。','{我}可不给{您}配那种满屋子都闻得到的香。离得近才闻得见，多好。','这匣子{您}自己挑。{我}偏想看看，{您}挑的跟{我}猜的差多远。','香都封好了。{您}从别处问问看。']
};
const initialRoles=Object.keys(Profiles).filter(k=>k!=='queen');
function bindProfile(s,id,key){
  const n=s.npcs[id];
  n.part=key;
  const [a,b,skill,life,goal,weights]=Profiles[key];
  const [ambition,envy,caution,cold,honor,mercy]=weights;
  n.motive={ambition,envy,caution,cold,honor,mercy};
  n.profile.traits=[a,b];n.bio=life;n.goal=goal;
  n.hidden={当前目标:goal};
  n.house=n.profile.biography[0]?.text.replace(/^出身/,'')||'门第未详';
  n.skills={...n.skills,[CR_SKILLNAME[skill]]:wlInt(45,86)};
  n.fear=npcFearOf(n,id);
  n.silver=monthlySalaryFor(n.rank)+wlInt(0,14);
  n.repute=40+Math.floor(n.fear/4);
  n.authority=residenceIsQueen(n.rank)?3:addressIsHighRank(n.rank)?1:0;
  n.lifeArc??={};n.ledger=[];n.notes=[];n.children=s.heirs.filter(h=>h.mother===id).map(h=>h.id);
  n.known=true;n.prevFavor=n.favor;
  npcTasteOf(s,id);
}
hooks.init.push(s=>{
  s.lastConsortYear=s.time.year;
  const pool=wlShuffle(initialRoles);
  s.maid=s.protagonist.maids.find(id=>s.npcs[id]?.servant)||s.servantIds[0];
  s.chief=chamberChief(s);
  for(const id of consorts(s)){
    bindProfile(s,id,residenceIsQueen(s.npcs[id].rank)?'queen':pool.pop());
  }
  unlockNpc(s.maid);
  const intro=Stories.get('arrival');
  present(intro,'intro',s.maid);
});
tale('arrival','入宫','opening','maid',
  s=>'*大{朝代}，{帝名}在位。'+s.arrival.closing+'你出身{身世}，初封{位份}，住进了{住处}。'+s.arrival.maidFlavor+'|~{你}，门外就有人来问，咱们先收拾屋子，还是先往主位那里走一趟？',
  [['请她先递一张问安的帖子','~奴婢这就送去。您若要去请安，从宫门出去，顺着宫道进六宫。',{flag:'calling'}],
   ['一起把箱笼里的东西清点清楚','~这一匣宫花和两条素缎帕子都在。玉佩您自己收好。',{like:4,trust:3}],
   ['先问清份例在哪里领','~每月头一回送到门口的就是。料子和食材另有单子，您一并核对。',{flag:'stock'}]],{group:'人生'});
