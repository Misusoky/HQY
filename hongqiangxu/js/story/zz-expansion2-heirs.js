'use strict';
/* 深宫众生·第二批，独立事件包 */
tale("life2.heir.1","不肯喝的米糊","child","child","*{对方}把小木勺往桌上一推，嘴唇翘得老高，就是不肯碰面前那碗热米糊。|{母称}，甜的呢？",
  [["温柔哄着说先喝三口再给一颗枣泥糕","*孩子犹豫了一下，总算乖乖咽了三口。",{"energy":-2,"points":2}],["直接说没有甜的，不喝就等午饭再吃","*孩子扁扁嘴掉了两颗眼泪，最后还是自己端起碗喝了半碗。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.2","门槛有多高","child","child","*{对方}抱着一只小皮球想跨过门槛，脚尖绊了一下扑通摔在草席上，愣了片刻正要张嘴哭。",
  [["快步抱起来拍拍灰，轻声说不疼再试一次","*孩子吸吸鼻子忍住没哭，抓着你的袖子又跨了一回。",{"energy":-2,"points":2}],["先站在原地等孩子自己爬起来，再笑着鼓掌夸勇敢","*孩子憋着劲自己撑起来，拍拍裤子咧嘴笑了。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.3","问不完的为什么","child","child","*{对方}蹲在花坛边盯着一队蚂蚁搬面包渣看了半天，忽然抬头认真问：{母称}，它们不撞头吗？",
  [["蹲下来一起看，耐心讲蚂蚁靠气味辨路","*孩子听得眼睛发亮，又追着问了五个新问题。",{"energy":-3,"skill":"莳花","gain":1,"points":2}],["笑着说它们各走各的道，先回屋洗手吃饭","*孩子恋恋不舍回头看了一眼，牵着你的手走了。",{"energy":3,"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.4","撕破的绘本","child","child","*午睡起来，你发现案上那本彩绘小册子被撕掉了两页，{对方}躲在屏风后面只露出半只鞋子。",
  [["叫出来问清是不小心扯破的还是发脾气撕的","*孩子小声承认是翻太急扯破的，一起拿浆糊慢慢粘好了。",{"points":3,"skill":"书","gain":1}],["板起脸收走绘本，罚今天不能再看图画书","*孩子委屈地低下头，小声说了句知道错了。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.5","怕打雷的夜晚","child","child","*外头响起一声闷雷，{对方}光着脚哒哒跑过来钻进你的被窝，浑身微微发抖。",
  [["轻拍后背陪着数雷声间隔，讲个轻松小故事哄睡","*听着雨声稳下来，孩子没一会儿就在你身边睡熟了。",{"energy":-4,"points":3}],["温柔但坚定地把孩子送回小床，留一盏小灯陪着","*孩子紧紧攥着小被角，瞪大眼睛看了会儿灯火才闭眼。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"months":[5,6,7,8],"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.6","认错的邻居","child","child","*{对方}把一个不常来往的妃嫔错喊成了别的称呼，旁边侍女吓得脸色微变，孩子却还在咯咯笑。",
  [["立刻微笑着帮孩子更正称呼并致歉，回去再慢慢教","*那妃嫔虽略显尴尬，但也摆手说小孩子不懂事不打紧。",{"points":3}],["轻轻捂住孩子的嘴匆匆抱开，回去再仔细叮嘱礼数","*孩子茫然眨眨眼，不太明白自己说错了什么。",{"points":2}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.7","护食的小猫","child","child","*{对方}非要把自己最喜欢的桂花糕掰一半喂院里的野猫，结果猫急了伸爪子差点划到手背。",
  [["赶紧抱开并讲清小猫吃东西时不能硬凑，再洗手消惊","*孩子吓了一跳，乖乖记住以后只放碟子里远远看。",{"points":3}],["心疼地把猫赶远些，以后不准它再进院子","*孩子扁扁嘴有点难过，小声问小猫以后是不是饿肚子了。",{"points":1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.8","不肯分享的玩具","child","child","*别宫的小孩来做客，看中了{对方}新得的木头小马。{对方}死死抱在怀里转身就往内室跑，不肯松手。",
  [["不强逼共享，另拿一盒积木陪两个孩子一起玩","*没过一会儿，两小孩自己凑在一起搭起了高塔。",{"points":3}],["温和劝孩子大度一点，借客人玩一小会儿就会还","*孩子极不情愿地递过去，眼睛却一直死死盯着不放。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.9","踩水坑","child","child","*雨刚停，{对方}穿着崭新的布鞋一脚踩进石板积水坑，溅了乳母一身泥水，反倒笑得前仰后合。",
  [["换上干鞋后笑说下次先穿木屐再去踩水，顺便讲清别溅着人","*孩子高兴地点头，认真向乳母说了对不起。",{"points":3}],["严肃批评弄脏衣裳让洗衣房的人白忙一场","*孩子缩了缩脖子，安静跟在后面不敢再跑。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.10","画在墙上的太阳","child","child","*你转过身去倒杯水的工夫，{对方}拿着一截木炭在白墙根画了一个歪歪扭扭的大圆圈。|{母称}看，大太阳！",
  [["先夸画得圆，再说明墙壁不能画，递张大草纸让重新画","*孩子开心地接过纸趴在地上继续画起来。",{"skill":"画","gain":1,"points":3}],["拿湿布让孩子自己跟着把墙擦干净，记住不能乱涂","*孩子吭哧吭哧擦了半天，小脸都涨红了。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.11","学叫父亲","child","child","*乳母教{对方}背规矩称呼，孩子绕口绕糊涂了，忽而喊「父皇」忽而喊「爹爹」，急得皱起小眉头。",
  [["笑着抱在怀里耐心示范，平时私下亲切些也无妨","*孩子拍着手咯咯笑，总算记清楚了。",{"points":2}],["仔细教清御前与平日的称呼差别，免得以后闹笑话","*孩子认真跟着念了两遍，记住了场合。",{"points":3}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.12","睡前的故事","child","child","*已经过了熄灯时辰，{对方}精神头却足得很，睁着圆溜溜的眼睛缠着你再讲一个故事。",
  [["轻声编一个温暖的小动物故事，放慢语速哄睡","*讲到一半，孩子呼吸渐渐匀长睡着了。",{"energy":-3,"points":3}],["约好明晚再讲，今晚关灯躺好闭眼数羊","*孩子讨价还价要了两个拥抱，总算乖乖闭上了眼。",{"energy":2,"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.13","讨厌吃青菜","child","child","*{对方}把碗里所有绿菜叶一根根挑出来码在桌边，只肯扒拉白米饭和肉末。",
  [["把菜切碎拌进蛋饼里换个做法，先哄着吃进去","*孩子没察觉，欢欢喜喜吃完了整张饼。",{"skill":"烹饪","gain":1,"points":2}],["讲清不吃菜会没力气跑跳，约定至少吃完三根","*孩子皱着眉头憋气咽下了三根，松了一大口气。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.14","第一支毛笔","child","child","*{对方}抓着毛笔像握一根小棍子，在纸上戳出好几个黑窟窿，抬头得意洋洋给你看。",
  [["握着孩子的小手慢慢教怎么轻落笔、画直线","*墨迹虽歪，孩子却开心得不想撒手。",{"skill":"书","gain":1,"points":3}],["笑着收起毛笔，先给一盘细沙让孩子用树枝练手","*沙盘划来划去有趣多了，还不弄脏衣裳。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.15","不想吃药","child","child","*{对方}受了点风寒，太医开了微苦的汤药。一闻见药味，孩子立刻把头埋进枕头里哭闹不肯张嘴。",
  [["拿温水漱口配一颗甜山楂糕，一口气哄着喝完","*孩子泪汪汪吞下去，嚼着山楂糕慢慢不哭了。",{"energy":-3,"points":3}],["按太医教的法子用小勺慢慢喂，稳稳守在旁边陪着","*折腾了一刻钟总算喝完，孩子累得靠在你肩上睡了。",{"energy":-5,"points":2}],["请照看孩子的嬷嬷依太医嘱咐喂药，在旁陪着","*孩子哭了一会儿，见你不走，才慢慢把药喝完。",{"points":1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.16","数不清的台阶","child","child","*出门散步时，{对方}非要一步一步数石阶，结果数到七就乱了，气得跺脚要从头再数。",
  [["笑着陪孩子放慢脚步一起大声数完","*终于数清一共十二级，孩子高兴得原地跳了两下。",{"energy":3,"points":2}],["牵着孩子说今天数到七，明天再接着数八","*孩子觉得很有趣，满口答应明天再来。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.17","藏起来的糖人","child","child","*侍女收拾床底时翻出一根快化掉的糖人，原来是{对方}前几天舍不得吃藏起来的。",
  [["笑说化了粘手不能吃啦，约定下次再换个新的","*孩子有点舍不得，但还是乖乖扔掉了。",{"points":2}],["借机教孩子东西该及时用，藏久了反倒坏了","*孩子似懂非懂点头，问那饼干也要早点吃吗。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.18","学大人的样子","child","child","*{对方}把你的宽披风拖在地上假装议事，严肃地指着两只茶杯说「不许吵架」。",
  [["配合着认真行礼称是，陪孩子演了一出小戏","*孩子憋不住哈哈大笑，一头扑进你怀里。",{"energy":4,"points":3}],["笑着夸像模像样，同时提醒披风拖地上会弄脏","*孩子赶紧拎起衣角晃晃悠悠走开了。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.19","舍不得乳母","child","child","*乳母家里有事告假两天，{对方}站在门口眼巴巴望着她走远，一整天都闷闷不乐。",
  [["多抽出半日时间亲自陪孩子折纸、讲故事","*到了傍晚孩子终于恢复了笑脸，紧紧牵着你的手。",{"energy":-5,"points":4}],["温柔安慰说乳母过两天就回来，现在先让{侍女}陪着玩","*孩子虽有点想念，也懂事地点点头。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.20","带土的小野菊","child","child","*{对方}从花园跑回来，满头是汗，献宝一样递给你一朵连根带土的小野菊。",
  [["高兴地找一只小瓷杯插起来摆在案头，夸孩子有心","*孩子骄傲得挺起小胸膛，说以后天天去摘。",{"energy":5,"points":3}],["收下后轻声教孩子以后别连根拔，摘一朵花头就好","*孩子认真记下，又认认真真念了一遍。",{"skill":"莳花","gain":1,"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=3&&a<=6}});
tale("life2.heir.21","先生的戒尺","child","child","*{对方}放学回来红着眼眶把左手背在身后。一问才知道背书漏了两段，被师傅轻轻打了一记戒尺。",
  [["先看手疼不疼，再一起把漏掉的两段慢慢理顺背熟","*孩子擦干眼泪跟着念了三遍，终于记牢了。",{"energy":-4,"points":3,"skill":"书","gain":1}],["提醒孩子错在自己没用心，明早得主动向师傅认错","*孩子闷闷点头，晚上自觉多读了一刻钟书。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.22","羡慕别宫的马","child","child","*{对方}回来一路都在念叨，说别的孩子得了一匹雪白的小矮马，自己也想要一匹。",
  [["先问清是真想学骑射还是看人家威风，再定打算","*孩子想了想说真想学骑马，你便答应等再大一岁就去求。",{"points":3,"skill":"骑射","gain":1}],["直接说年纪还小太危险，不必样样跟着别人比","*孩子有点失望地踢了踢石子，闷头回屋了。",{"points":1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.23","写坏的贺寿字","child","child","*{对方}想亲手写一张贺寿帖送给长辈，结果练了十张还是把「寿」字写歪了，气得把笔往砚台上一搁。",
  [["拆解笔画陪着写了一遍，告诉孩子重在心意不怕慢","*孩子平复情绪又写了一张，这回工整多了。",{"skill":"书","gain":2,"points":3}],["笑着说实在写不好就添朵小花遮住，也不算糊弄","*孩子噗嗤一笑，拿起红笔添了几瓣梅花。",{"skill":"画","gain":1,"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.24","藏起来的零嘴","child","child","*先生告状说{对方}上课时偷偷在袖子里剥松子吃，被抓了个正着。",
  [["回家严肃谈话并没收两日点心，教清课堂规矩","*孩子低下头认了错，承诺以后课上不偷吃。",{"points":3}],["先问是不是早饭没吃饱才上课饿，再讲课堂分寸","*孩子不好意思地说早起太急只喝了半碗粥，你便叫膳房以后备厚实些。",{"points":2,"energy":-1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11&&!!h.teacher}});
tale("life2.heir.25","同学之间的拌嘴","child","child","*{对方}气呼呼回来说，在书房和同辈拌了嘴，对方嘲笑自己字写得像虫爬。",
  [["问清对方是不是先挑衅，教孩子不卑不亢用实力回应","*孩子握紧小拳头，决定下个月把字练得比对方更好。",{"points":3,"skill":"书","gain":1}],["提醒孩子在御前和书房别动气，遇事先忍一时","*孩子不太服气，嘟囔说忍着才让人觉得好欺负。",{"points":1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11&&!!h.teacher}});
tale("life2.heir.26","偷看闲书","child","child","*晚上查房时，发现{对方}把一本志怪小话本夹在经书底下借着烛光偷看。",
  [["不直接撕书，约定白天功课完成准看两页，不许熬夜","*孩子欣喜应下，主动交出了话本等明日再看。",{"points":3,"talent":1}],["立刻没收话本并罚明早多抄一页正经文章","*孩子闷闷不乐趴回被窝，小声抱怨真严厉。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.27","怕被比较","child","child","*{对方}拿着一份中上等的考评回来，神色却很低落，小声问：{母称}，我是不是比不上别人家聪明的孩子？",
  [["抱紧孩子说每个人长处不同，今天的进步比赢过别人重要","*孩子眼圈微红，慢慢把肩膀放松下来。",{"points":4}],["鼓励孩子看清自己差在哪里，下次争取再进两名","*孩子点点头，握着考评单又认真看了起来。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.28","第一次下棋","child","child","*{对方}刚跟书房伙伴学会下围棋，回家兴奋地非要拉你杀一盘，结果连输三局就急得想悔棋。",
  [["笑着只许悔一步，教孩子输棋也要看清怎么输的","*孩子认真盯着棋盘看了半晌，总算学会了沉住气。",{"skill":"棋","gain":2,"points":3}],["故意让一步给孩子赢一回提提兴趣，再慢慢加难","*孩子高兴得跳起来，喊着明天还要再战。",{"energy":3,"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11&&!!h.teacher}});
tale("life2.heir.29","帮小宫女说话","child","child","*{对方}急匆匆跑回来说看见别院管事冤枉了个扫地丫头偷苹果，自己站出来说了实话，结果反被管事冷脸敷衍了。",
  [["夸孩子有正义感，同时教孩子以后讲公道要讲究方法与证据","*孩子认真记下，眼睛里闪着清亮的光。",{"points":4}],["提醒孩子别宫的管事不好惹，以后少出头多看少说","*孩子皱起小眉头，显然不太赞同这个说法。",{"points":1}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.30","换牙的小缺口","child","child","*{对方}门牙掉了一颗，说话有点漏风，害羞得一整天都不肯咧嘴笑，生怕被同龄人嘲笑。",
  [["逗笑说换牙是要长高长大的记号，还一起把牙齿收进小盒","*孩子听完终于放下心，露出小缺口咧嘴笑了。",{"energy":4,"points":2}],["笑说漏风说话挺有趣，正好少吵两句嘴","*孩子羞得转身钻进了被子里。",{"points":1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.31","挑食与长高","child","child","*{对方}跟同岁的表兄/伙伴一比矮了半寸，回来急得问是不是自己吃得太少了。",
  [["笑着说长高有早有晚，早睡早起多跑动最管用","*孩子当真每天早早催着你熄灯睡觉了。",{"points":3}],["吩咐小厨房多添些营养汤水与豆浆，陪着一起吃","*孩子喝得开心，胃口明显好了不少。",{"energy":2,"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.32","捡到的小雀","child","child","*{对方}在廊下捡到一只翅膀擦伤的小麻雀，非要留在屋里养好，保证自己天天喂米和水。",
  [["帮着搭个透气小竹筐并请药童看一眼，教孩子养伤后再放飞","*半个月后小雀真的能飞了，孩子虽不舍还是笑着挥手送别。",{"skill":"医术","gain":1,"points":4}],["提醒屋里养鸟招灰吵人，直接交花匠照看","*孩子一步三回头地把小雀交给了花匠。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.33","问起宫外的生活","child","child","*{对方}听来送书的老人提起城南集市，好奇地问：{母称}，外头真的有卖会喷火糖画和小风车的地方吗？",
  [["绘声绘色讲自己记得的集市热闹样子，给孩子留一份向往","*孩子托着下巴听得出神，眼里全是光。",{"energy":3,"points":3}],["实话实说宫外虽自由也有辛苦处，各人有各人的日子","*孩子若有所思地点点头，没再继续追问。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.34","给父母画的小像","child","child","*{对方}神神秘秘递过来一张纸，上面画着一大一小两个人站在树下，虽然比例夸张却一眼能认出是你。",
  [["郑重装进夹页收在书案边，夸这是最珍贵的画","*孩子开心得脸都红了，说明天还要再画一张全家福。",{"energy":5,"skill":"画","gain":1,"points":3}],["笑着指出鼻子画大了点，鼓励下回再观察仔细些","*孩子立刻抢回纸去准备重改了。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.35","不服气的小组长","child","child","*{对方}负责管书房里的借书单，却因为太较真，连关系最好的伙伴忘还书也被记了一笔，结果伙伴不理人了。",
  [["肯定孩子按规矩办事没错，同时教孩子私下好好解释沟通","*孩子鼓起勇气去找伙伴聊开，第二天两人又一块儿看书了。",{"points":4}],["劝孩子下次关系好的就稍微放一放水，免得孤立","*孩子有点犹豫，小声说那规矩还有什么用呢。",{"points":1}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11&&!!h.teacher}});
tale("life2.heir.36","怕冷不肯早起","child","child","*冬天早晨窗外天还黑着，{对方}裹紧被子死活不肯起来去上早课，哼哼唧唧说脚冰凉。",
  [["先把暖好的手炉和中衣放被窝边，再轻声叫起","*孩子感受到暖意，虽然困倦还是乖乖穿衣出门了。",{"energy":-2,"points":3}],["直接掀开一角被子提醒迟到要挨罚，催着快起来","*孩子吓得打了个激灵，嘟囔着飞快套上衣裳跑了。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"months":[11,12,1,2],"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.37","学做小风筝","child","child","*{对方}借了竹篾和旧纸想自己扎一只燕子风筝，结果糊得歪歪扭扭根本飞不起来，正坐在地上生闷气。",
  [["坐下来一起调整左右竹骨的对称，重新试飞","*风筝终于晃晃悠悠飞上了屋檐高度，孩子欢呼雀跃。",{"energy":-3,"skill":"画","gain":1,"points":4}],["笑说头一回扎能这样不错了，改日请匠人送只现成的","*孩子摇摇头说自己想扎飞得起来的那一只。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"months":[3,4],"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.38","替宫人求情","child","child","*{对方}的小随侍不小心摔碎了一只茶盏，孩子主动跑到你面前说「是我撞到的」，眼神却有点躲闪。",
  [["温柔拆穿谎言，教孩子帮人担责是对的但不能撒谎","*孩子红着脸承认实情，你也顺势从轻处理了那小随侍。",{"points":4}],["假装没看出来顺着话头说算了，不拆穿孩子的小善意","*孩子松了一口气，暗暗感激你给留了面子。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.39","书房里的新朋友","child","child","*{对方}回家兴奋提起新结交了一个说话耿直的伴读，教了自己好几个算术巧法子。",
  [["鼓励孩子多与诚实踏实的人往来，改日可请来吃点心","*孩子开心极了，连说下回把巧法子也教给{母称}。",{"points":3,"skill":"棋","gain":1}],["提醒孩子在宫里交友留心分寸，别什么家事都往外讲","*孩子懂事点头，收起了几分冒失。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11}});
tale("life2.heir.40","给帝看的一份功课","child","child","*帝难得抽空来查问课业，{对方}手心全是汗，紧张得把本来背熟的段落念颠倒了。",
  [["轻声提醒先深呼吸再慢慢念，不必急着讨好","*帝见状也放缓了神色，孩子终于稳稳背完了全文。",{"points":4,"energy":-1}],["事后安慰孩子第一次在御前紧张再正常不过，下回就好了","*孩子舒了一口气，觉得心里轻松了不少。",{"points":3}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=7&&a<=11&&!!h.teacher}});
tale("life2.heir.41","自己的主意","child","child","*{对方}看着你帮挑好的衣服颜色，礼貌地摇了摇头：{母称}，我今年想穿素青那件，大红太显眼了。",
  [["尊重孩子的审美与长大的心思，不再替包办衣着","*孩子明显很高兴，觉得自己被当作大人看待了。",{"points":4,"look":1}],["劝说节庆场合穿亮色稳妥，还是听长辈的","*孩子礼貌退让，但明显兴致缺缺。",{"points":1}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.42","关于前程的困惑","child","child","*晚间对坐喝茶时，{对方}望着窗外沉默良久，忽问：{母称}，我以后是不是只能照着别人安排好的路走？",
  [["坦诚宫里确有身不由己处，但读书和见识是自己的底气","*孩子陷入沉思，随后眼神坚定了一些。",{"points":4,"talent":1}],["温柔安慰说只要现在稳稳当当，将来总有能自己做主的时候","*孩子轻轻点头，情绪平和了不少。",{"points":3}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.43","被冷落的伴读","child","child","*{对方}回来神色不太好，说书房里一位出身小吏之家的伴读被几个人排挤孤立，问自己该不该过去说话。",
  [["支持孩子按自己的良心待人，不卑不亢才真有气度","*孩子听完如释重负，第二天大方坐到了那位伴读旁边。",{"points":4}],["提醒孩子先看清里头缘由，别平白替陌生人挡箭","*孩子皱眉想了想，说会先弄清楚再决定。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16&&!!h.teacher}});
tale("life2.heir.44","第一次独自处事","child","child","*{对方}被派去协理一小段园中茶席，回来后说茶席上人站得太挤，还有一桩差使没交代妥当。",
  [["称赞能看见自己的疏漏才是真长进了，陪着一起想改进办法","*孩子听得信心大增，认认真真记下了笔记。",{"points":4}],["逐条指出更细的不足，敦促下次做到完美","*孩子沉默记下，神情绷得有点紧。",{"points":3}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.45","顶撞之后","child","child","*为了某件课业安排，{对方}忽然红着脸跟你大声顶了嘴，话出口又立刻僵住低下了头。",
  [["压住火气先听清孩子到底委屈什么，再讲清自己的考虑","*孩子安静下来诚恳赔礼，母子/母女间反而更交心。",{"points":4}],["冷脸让孩子回房面壁反省，等冷静了再谈","*孩子低头退回房去，整晚没怎么说话。",{"points":2}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.46","读史的争议","child","child","*{对方}合上一本前朝史书，兴奋地与你争辩某位大臣当年辞官到底是清醒还是逃避。",
  [["不急着下定论，引导孩子从不同身份处境去分析","*孩子眼神明亮，聊得兴致勃勃不愿停下。",{"talent":2,"skill":"书","gain":1,"points":3}],["直接给出自己的稳妥看法，劝孩子以大局为重","*孩子礼貌点头，但眼神里还留着几分自己的想法。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.47","听见闲话之后","child","child","*{对方}听见宫人嚼舌根说宫中受宠全靠运气，气得回来就要去理论，被你当场拉住了。",
  [["感谢孩子护着自己，同时讲清与其跟小人吵不如用实事回应","*孩子深吸一口气，终于压下了火气。",{"points":4}],["笑着说嘴长在别人身上，气着自己反而赔本","*孩子虽仍不甘，但也跟着缓过了神。",{"points":3}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.48","悄悄写下的吉语","child","child","*{对方}特意写了一张吉语笺，递给你看。|{母称}，这几个字我练了好久。您看看写得如何？",
  [["仔细读过，夸孩子写得端正","我留着这张，往后写得好了再给您一张！",{"energy":6,"points":4}],["指出一个没写稳的字，约着下次再练","好。这一撇是难写，我回去再练。",{"skill":"书","gain":1,"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.49","不喜欢的社交","child","child","*{对方}极度讨厌某些虚情假意的同辈聚会，皱眉问能不能以后称病不去。",
  [["告诉孩子偶尔可推辞，但该露的礼数还是得走一遍","*孩子叹口气接受了这个折中办法。",{"points":3}],["表示理解不想去就歇着，不必为了面子勉强自己","*孩子松了一大口气，笑着倒了杯茶给你。",{"points":3,"energy":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.50","学医还是习武","child","child","*{对方}最近对医书草药产生了浓厚兴趣，同时马场师傅又夸有骑射天分，一时纠结该多花心思在哪边。",
  [["鼓励孩子不必急着二选一，课余两样都可以先学着","*孩子开心点头，觉得肩上压力小了不少。",{"skill":"医术","gain":1,"points":3}],["建议选一门更稳妥的专攻，另一门当消遣即可","*孩子思索片刻，决定先打好主修底子。",{"skill":"骑射","gain":1,"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.51","第一封给帝的短札","child","child","*{对方}认真写好一封汇报近期读书心得的短札，拿给你看，担心辞藻不够华丽。",
  [["帮着删掉多余客套词，留住真话和实际体会","*孩子照着改完通读一遍，直说清爽多了。",{"skill":"书","gain":2,"points":3}],["夸已经很端正稳妥，直接封好送过去即可","*孩子忐忑却骄傲地交给了内侍。",{"points":2}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.52","关于银钱的观念","child","child","*{对方}看着月例单子发问：宫里样样不缺，为何还要那么仔细记账呢？",
  [["拿日常柴米炭火举例子，讲清手里有数心里才不慌","*孩子听得频频点头，主动问能不能试试帮记小账。",{"skill":"棋","gain":1,"points":4}],["笑说等将来自己管院子时自然就明白了","*孩子似懂非懂，收起了单子。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.53","失手打碎的旧物","child","child","*{对方}不小心磕碎了案上你常用的瓷碗，脸色发白地站着等罚。",
  [["先问有没有划伤手，再平静说旧物碎了可惜但人没事最要紧","*孩子眼眶一热，郑重承诺以后一定更加小心。",{"points":4}],["叹气说这碗跟了自己多年，叮嘱孩子以后做事别毛躁","*孩子羞愧低头，默默帮着把碎瓷收拢干净。",{"points":2}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.54","想帮院里人","child","child","*{对方}发现院里一位老宫女冬天咳嗽总不好，主动拿出自己省下的零钱去问太医院能不能买点润喉膏。",
  [["欣慰支持并补足差价，夸孩子懂得体恤身边人","*老宫女收到药膏感动得直抹眼泪。",{"silver":-2,"points":4}],["提醒孩子直接问自己或管事就好，别私下乱买药","*孩子听话点头，把事交给了你来稳妥安排。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.55","熬夜练琴","child","child","*已经二更天了，偏院还隐约传来练习曲子的轻响。原来{对方}想把一段曲子练熟不肯睡。",
  [["递杯温水劝先睡，明早头脑清醒反而弹得稳","*孩子犹豫片刻终于收琴休息，答应明日再练。",{"skill":"琴","gain":1,"points":3}],["安静在门外陪听完最后一遍再催着歇下","*孩子惊喜发现你在等，心里暖烘烘的。",{"energy":-2,"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.56","少年的沉默","child","child","*这几日{对方}话明显少了，问什么只答「还好」。你隐约觉得有心事，却不知该不该硬问。",
  [["不强逼开口，只陪着散步说随时愿意当听众","*走过半座园子，孩子终于小声讲出了课业上遇到的委屈。",{"points":4,"energy":2}],["直截了当追问到底是不是谁欺负了或者惹了祸","*孩子皱眉退了一步，说真的没事不必多问。",{"points":1}]],
  {"group":"亲情","weight":10,"cool":12,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.57","谈起旧时的你","child","child","*{对方}看见案上摆着书和笔墨，笑着问：{母称}从前刚进宫时，是不是也跟我现在一样紧张？",
  [["说起刚进宫时对宫中规矩尚不熟悉的心情","*孩子哈哈大笑，原来长辈也有过手足无措的日子。",{"points":4,"energy":3}],["笑说都过去这么久了，早记不清当初的样子","*孩子点了点头，没接着追问。",{"points":2}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.58","学会拒绝","child","child","*{对方}回来颇有些自豪：今日有位同辈想借自己辛苦整理的读书笔记拿去应付考官，{对方}委婉拒绝了，只答应帮对方讲解难点。",
  [["大力夸奖有原则又不伤和气，这才叫真聪明","*孩子笑得格外舒展。",{"points":4}],["提醒拒绝得干脆虽好，但也要防对方心里记仇","*孩子若有所思点点头，记住了这份人情分寸。",{"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.59","雨夜对弈","child","child","*雨点打在窗纸上，{对方}主动摆开棋盘邀你下一盘，说想试试不用让子能不能赢。",
  [["认真执子全力下完这一盘，无论输赢都复盘两手","*下完一盘棋，你真切感受到孩子已经长大了。",{"skill":"棋","gain":2,"points":4}],["笑着陪着慢下几步，聊聊最近的心得与打算","*棋局未分胜负，心却贴得更近了。",{"energy":4,"points":3}]],
  {"group":"亲情","weight":11,"cool":10,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
tale("life2.heir.60","站在台阶上","child","child","*暮色里，你发现{对方}已经不知不觉长得几乎和自己一般高了。孩子顺手替你理了理被风吹乱的衣领，轻声说「风凉了，进去吧」。",
  [["欣慰地拍拍孩子的肩，并肩走回亮着灯的屋里","*这一刻，所有的操劳和提心吊胆都化作了踏实。",{"energy":6,"points":4}],["笑着打趣怎么这么快就比{母称}还要操心了","*孩子温和一笑，稳稳替你掀开了门帘。",{"energy":5,"points":4}]],
  {"group":"亲情","weight":10,"cool":14,"pack":3,"when":(s,id)=>{const h=childByName(s,id),a=heirAgeOf(h,s.turn,s);return !!h&&a>=12&&a<=16}});
