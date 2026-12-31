'use strict';

tale('chainx.charcoal.1','湿了半车炭','palaceOffice','maid',
  '*内务府院子里停着一辆盖着油布的平板车，车尾滴着泥水。管事的小吏搓着手不敢签收：这半车炭淋了雨，称重比单子上重，烧起来却全是烟。|~您看咱们要管吗？',
  [['记下车号与雨湿的事实，留一张见证单据','*小吏松了口气，把日期和车号工整记在了副页上，递给你留底。',{points:4,merit:1,flag:'chainxCharcoalProof'}],
   ['劝他先把干湿分开摊晒，等天晴重称再签','*伙计们立刻搬来竹席摊炭。你没有替他担责，只留了个稳妥的法子。',{skill:'棋',gain:1,points:3,flag:'chainxCharcoalWait'}]],
  {pack:2,group:'暗流',chain:'炭账风波',stage:1,weight:14,cool:0,months:[10,11,12,1,2]});

tale('chainx.charcoal.2','谁要拿湿炭','visit','consort',
  s=>s.flags.chainxCharcoalProof?
    '*提起先前那车淋雨的炭，{对方}压低了声音。|听说是有人想把湿炭拨去偏殿凑数，好把干炭留给正殿。{您}手里有当时记下的单据，打算怎么用？':
    '*谈及最近各宫的炭火，{对方}皱了皱眉。|前几日有几车炭烧起来烟大得呛人，底下人都在嘀咕是不是内务府换了次品。{您}觉得这事要不要捅到上头去？',
  [['把实情拿给管事的宫人核对，先补足受委屈那宫的炭','{您}这法子厚道。先解决冷暖，账目慢慢算，旁人也挑不出理。',{like:4,trust:4,merit:1,flag:'chainxCharcoalFix'}],
   ['暂且不声张，等有人来问再据实作答','{您}说得也在理，没查清之前不忙告状。',{like:2,trust:3,fear:1,flag:'chainxCharcoalHold'}]],
  {pack:2,group:'暗流',chain:'炭账风波',stage:2,after:'chainx.charcoal.1',delay:1,weight:16,cool:0});

tale('chainx.charcoal.3','干炭的去处','visit','皇帝',
  s=>s.flags.chainxCharcoalFix?
    '*帝把一份内务府的回帖搁在手边。|听说上回那批湿炭的事，是你先提醒他们分开补干炭、再回头查的？那几处偏殿的人没受冻，朕心里有数。':
    '*帝拿着一份核查单，抬头看你。|前旬那车湿炭，内务府查出来是押车的人图省事没盖严油布。听说你早先留了心眼，怎么没立刻来报朕？',
  [['照实说是怕没查清就惊动御前，反而冤枉无辜','稳重。小事自己按得住，查清了再报，比逢事就嚷嚷强得多。',{favor:3,heart:3,merit:2}],
   ['顺势建言以后收炭改在干燥棚内验重签收','这规矩简单管用。明日就叫内务府照着改，省得年年冬天出这种纰漏。',{favor:2,heart:3,merit:2,points:4}]],
  {pack:2,group:'暗流',chain:'炭账风波',stage:3,after:'chainx.charcoal.2',delay:2,weight:18,cool:0});

tale('chainx.letter.1','没署名的信','visit','consort',
  '*{对方}从袖口里抽出一封折得整整齐齐的信，信封上没有落款。|这是今早夹在针线筐里送进来的。上头说家里哥哥在外头欠了债，急需二十两银子。可{我}娘家上个月才捎信来说一切安好。',
  [['提醒她先别寄钱，托可靠的人问清家里近况','{您}说得对，万一是骗子借着家里的名义讹钱呢。{我}先忍住，不急着动银子。',{like:4,trust:4,flag:'chainxLetterCheck'}],
   ['说若实在不放心，可以先凑五两试探对方回话','五两也算心意，真有事能应急，假的话也能看出破绽。多谢{您}帮{我}拿主意。',{like:3,trust:3,flag:'chainxLetterProbe'}]],
  {pack:2,group:'暗流',chain:'旧信回音',stage:1,weight:14,cool:0,bond:18});

tale('chainx.letter.2','信里的字迹','visit','consort',
  s=>s.flags.chainxLetterCheck?
    '*{对方}关紧门，神色带着几分后怕。|多亏{您}上回拦住了{我}！托人一问，家里根本没欠债，那信是外头有人仿着{我}兄长的口气骗银子的。':
    '*{对方}叹了口气，把一张回条放在桌上。|{我}按上次说的只试了五两，果然没了真话，来取钱的人一听要当面核对就跑了。',
  [['劝她把那封信留着，免得骗子再拿同样法子坑别宫','{我}已经收好了。下回要是有人再提类似的话，{我}一定先认笔迹。',{like:5,trust:5,flag:'chainxLetterSaved'}],
   ['陪她分析是谁这么熟悉她兄长的情况和宫里门路','*两人对着信纸细看，发现纸角竟沾着一点内廷常用的松烟墨味。|{我}明白了，这事得防着身边人。',{like:4,trust:6,fear:1,flag:'chainxLetterInsider'}]],
  {pack:2,group:'暗流',chain:'旧信回音',stage:2,after:'chainx.letter.1',delay:2,same:true,weight:18,cool:0});

tale('chainx.letter.3','换掉的传话人','visit','consort',
  s=>s.flags.chainxLetterInsider?
    '*{对方}今日神色轻松了不少，亲自给你斟了杯热茶。|查清楚了，是院里一个手脚不干净的小丫头，把家书底子泄露给了宫外远亲。{我}已经打发去别处当差了，多亏{您}当初那一句话。':
    '*{对方}给你倒了杯桂花茶。|{我}这回算是学乖了，宫外来的信一律先对过暗记才信。今日特意请{您}喝杯茶。',
  [['道谢，说往后遇事仍可以互相通个气','有{您}这句话，{我}在这宫里也不算孤零零一个人了。',{like:6,trust:6}],
   ['提醒她换人之后也别苛待剩下的宫人，恩威并施才稳','{您}想得周全，{我}昨日还赏了那个忠心的老嬷嬷一匹布呢。',{like:5,trust:5,merit:1}]],
  {pack:2,group:'暗流',chain:'旧信回音',stage:3,after:'chainx.letter.2',delay:2,same:true,weight:18,cool:0});

tale('chainx.jade.1','遗失的玉蝉','liugong','maid',
  '*东边廊下乱糟糟的，两宫的宫女吵成一团。一方说自家主子丢了件旧玉蝉，另一方偏说刚瞧见有人在假山边捡了东西往怀里塞。|~咱们要不要上前听一句？',
  [['先记下丢玉蝉的宫名和捡东西那人的衣着特征','*你冷静听了几句，发现两边描述的玉蝉颜色根本不一样。一个说是青玉，一个说是白玉。',{talent:1,points:3,flag:'chainxJadeClue'}],
   ['劝两边先别当众吵，各自回去查清再找管事评理','*众人听着有理，暂时散开了，至少没把事情闹到御前。',{points:3,merit:1,flag:'chainxJadeCalm'}]],
  {pack:2,group:'暗流',chain:'失窃的玉蝉',stage:1,weight:14,cool:0});

tale('chainx.jade.2','不是同一件东西','visit','consort',
  s=>s.flags.chainxJadeClue?
    '*{对方}听你提起上回假山边的争执，愣了一下。|青玉和白玉？难怪怎么吵都对不上！原来有人丢的是白玉，旁人捡的却是青玉……怕是闹了误会。':
    '*{对方}脸色还有点余怒。|上次廊下那一闹，虽说暂时散了，可院里人人都在背后嚼舌根，连不相干的人也被议论。{您}说该怎么止住闲话？',
  [['把两件玉蝉的特征当众说开，顺便找出青玉真正的失主','真要能说清，不仅洗了白，还省得两宫再记仇。{我}这就去让人问问。',{like:4,trust:4,points:3,flag:'chainxJadeClear'}],
   ['劝她让自家宫人少跟别宫拌嘴，等风头过了自会明白','嘴上说得容易，憋屈着总归不好受。不过{您}劝得在理，{我}先管住自己院里的人。',{like:2,trust:3,flag:'chainxJadeQuiet'}]],
  {pack:2,group:'暗流',chain:'失窃的玉蝉',stage:2,after:'chainx.jade.1',delay:1,weight:16,cool:0});

tale('chainx.jade.3','找到的主子','garden','maid',
  s=>s.flags.chainxJadeClear?
    '*你在御花园又碰见上回那位拾到东西的小宫女，她正笑吟吟地给另一位妃嫔行礼。|~奴婢问过了，原来青玉是她自家攒钱买的小玩意儿，先前掉在草里了！白玉那件后来也从主子妆奁夹层里翻出来了。':
    '*御花园里，两位先前闹过不愉快的宫女各自低头快步错开，谁也没搭理谁。|~看来这桩误会还是留了个疙瘩，日后碰面怕是还要别扭。',
  [['暗暗记下这件事，提醒自己遇事先核实物证再开口','*你回到院里，把这番体会记在了心里。',{points:4,talent:1}],
   ['顺口叮嘱侍女，以后自家贵重物件都要立个清单','~奴婢这就回去把首饰盒和妆奁都重新点一遍，免得自己也闹笑话。',{trust:3,like:3}]],
  {pack:2,group:'暗流',chain:'失窃的玉蝉',stage:3,after:'chainx.jade.2',delay:2,weight:16,cool:0});

tale('chainx.score.1','藏书阁的半卷谱','library','maid',
  '*你在角落旧书堆里翻到半卷手抄琴谱，页边用朱笔批着一行小字：「此曲须两人合奏，独弹失其意」。落款日期竟是先帝朝末年。|~咱们要抄一份带走吗？',
  [['请管书人允许，工整抄录一份留着慢慢研究','*你抄得极为专注，末了发现后半段缺了几行指法，像是被人特意撕走了。',{energy:-4,skill:'琴',gain:3,flag:'chainxScoreCopy'}],
   ['先不动原件，记下书架编号和缺页位置','*管书人点头记下你的发现，说回头会翻一翻内库有没有配套的下半卷。',{points:4,talent:1,flag:'chainxScoreNote'}]],
  {pack:2,group:'见闻',chain:'琴谱旧账',stage:1,weight:13,cool:0});

tale('chainx.score.2','认得这笔字的人','visit','opera',
  s=>'*你偶然提起藏书阁那半卷旧琴谱，{对方}手里的茶杯微微一顿。|「此曲须两人合奏」……这行字{我}听教坊的老琴师说过，当年下半卷其实是被人借走一直没还，才成了残谱。',
  [['问她愿不愿意凭记忆补写几句大致旋律','{我}只能记得个调子，未必全对。不过若{您}有兴趣，改日咱们可以试试。',{like:5,trust:4,skill:'琴',gain:2,flag:'chainxScorePlay'}],
   ['请她替自己打听当年是谁借走了下半卷','打听倒不难，只怕牵扯到前朝老人，未必有人肯说实话。{我}替{您}留个心吧。',{like:3,trust:4,flag:'chainxScoreAsk'}]],
  {pack:2,group:'见闻',chain:'琴谱旧账',stage:2,after:'chainx.score.1',delay:2,weight:16,cool:0});

tale('chainx.score.3','御前的合奏','visit','皇帝',
  '*帝听闻你与人找齐了半卷旧谱的线索，难得露出一丝兴致。|那首曲子朕小时候听先皇妃弹过几句，只记得很好听，后来再也没人弹全过。你倒是有心。',
  [['把残谱的来处告诉他，请他准许原卷妥善收存','能留住这半卷已经不易。朕让人好好收着。等哪日你练熟了，弹给朕听。',{favor:3,heart:4,skill:'琴',gain:2}],
   ['坦白说残谱缺了结尾，不妨当作未完的念想留着','不全也挺好，至少听的人还能自己往下想。你这性子，倒合朕的胃口。',{favor:2,heart:4,talent:1}]],
  {pack:2,group:'见闻',chain:'琴谱旧账',stage:3,after:'chainx.score.2',delay:2,weight:18,cool:0});

tale('chainx.ally.1','共同的对头','visit','consort',
  '*{对方}压低声音，指尖轻轻点着桌沿。|近来内务府老是借故克扣咱们这两处偏殿的时令鲜果，反倒全紧着前头那几位送。单打独斗谁也讨不着好，{您}愿不愿意联手递个话？',
  [['答应联名去问，但先说好只谈按例补足，不扯私人恩怨','{您}分寸拿捏得准。只讲规矩，上头挑不出毛病，内务府也赖不掉。',{like:4,trust:4,flag:'chainxAllyJoin'}],
   ['婉拒联名，说自己可以先私下探探内务府的口风','也好，小心些总没错。等{您}探出什么信儿，再告诉{我}一声。',{like:2,trust:3,flag:'chainxAllyWait'}]],
  {pack:2,group:'暗流',chain:'同舟一程',stage:1,weight:14,cool:0,bond:22});

tale('chainx.ally.2','内务府的回话','visit','consort',
  s=>s.flags.chainxAllyJoin?
    '*{对方}脸上带着笑意。|咱们俩一起去问了一趟，内务府果然不敢再敷衍，今日一早把上月少发的那一筐果子全补送来了！':
    '*{对方}叹了口气。|{我}自个儿去问了两回，他们只说今年收成不好。看来单靠一个人，还是不大顶用。',
  [['劝她以后先问清份例，两边互相通消息','{您}够意思！往后谁那儿缺了什么，咱们都互相照应着点。',{like:5,trust:5,flag:'chainxAllyClose'}],
   ['提醒她不管事情办没办成，都别轻易树敌','嗯，见好就收，{我}记住了。多一个能说实话的人，确实踏实。',{like:4,trust:4,flag:'chainxAllySteady'}]],
  {pack:2,group:'暗流',chain:'同舟一程',stage:2,after:'chainx.ally.1',delay:2,same:true,weight:18,cool:0});

tale('chainx.ally.3','雨后送伞','visit','consort',
  s=>s.flags.chainxAllyClose?
    '*{对方}派人提前送来一把干净油纸伞，自己站在廊下等你。|听说今日雨大，{我}想着{您}或许忘带伞了。先前一起扛过一回，往后这种小事，就别跟{我}客气了。':
    '*{对方}点头致意，态度比往常热络了些。|前几日宫里风言风语多，多亏咱们各自沉得住气。今日正好有空，想请{您}去坐坐。',
  [['道谢，说宫里有这样一个朋友确实难得','*她笑着拍了拍你的手背。|走吧，趁雨小些，去{我}屋里坐坐。',{like:6,trust:6,energy:4}],
   ['请她改日来喝杯茶，常来常往','正合{我}意。有来有往，这情分才走得长远。',{like:5,trust:5,merit:1}]],
  {pack:2,group:'暗流',chain:'同舟一程',stage:3,after:'chainx.ally.2',delay:2,same:true,weight:18,cool:0});
