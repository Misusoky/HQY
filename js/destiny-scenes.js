/* 命途：每章只认这份剧本的关目。模型写临场戏，存档记录演员、原文与已演的关目。 */
/* 绘卷续篇：须从眼下选择走到看得见的结果，旧章编号不变。 */
const DestinyExpansion=(()=>{
  const b=(role,action,cue,proof)=>({role,action,cue,proof});
  const c=(title,where,opening,goal,beats,witness,revoked)=>({title,where,opening,goal,beats,witness,revoked});
  return {
    fan:[
      c('自己人的印','内务府','新分工推行后，第一份有争议的卷宗送进来。封纸上的私印出自方才陪你领差的那一系。','让自己一系的争议差事接受平等核查，同时保护先出面的人。',[
        b('high','让当事人或接手人说明谁催着签、哪条材料仍缺，为什么她担心一交就会牵累无辜。对方是有求于你还是自愿开卷，照已有交情来。','先听经手人说，哪一张单是她签的，哪一张不是。',/印|署名|封纸|经手/),
        b('judge','听过玩家的主意，把现在确能执行的保全决定做完：封存争议卷，另留一份可按名对查，不先给任何人定罪。若玩家不护送证人，上首可自行令知情人免受追索，不代玩家承诺。写封存动作。','你可以护住来交材料的人，也可以要求中宫亲自接卷。先别在缺证时定罪。',/(?:封存|封入|收存).{0,12}(?:争议卷|卷宗|原卷|原册)|(?:争议卷|原卷|原册).{0,12}(?:封存|封入|收存)/)
      ],/(?:封条|封纸).{0,15}(?:贴上|贴牢|封住)|(?:贴上|贴好).{0,12}(?:封条|封纸)|(?:原卷|卷宗).{0,12}(?:封进|收入|放进).{0,8}(?:匣|柜)/,/(?:启开|拆开|撤了|撕掉).{0,10}(?:原封|封条|封纸)/),
      c('举亲之嫌','中宫','新荐帖上有两个名字。一人与你相熟，一人更早在案房当差；前一夜，有人往前一个名字下压了一枚旧玉扣。','让荐用有可核对的凭据，决定谁可以回避，不拿交情当过错。',[
        b('high','已有关系中的候选人说明她争的不是空名：说出她实际会做的一项事，以及愿不愿意避开牵连自己的那一项。旧玉扣的来历不能凭空断言。','听她亲口说能办什么，别让旧交替她答。',/荐帖|荐用|当差|候选/),
        b('judge','给两人相同的一次核验，审完后把有牵连的一人移出具体核查，不必撤她全部差事；也可把当事人回避写成当场成立的安排。写在案的动作，不能许诺下旬再办。','你可以袒护她合格的那一部分，也可以把这一回的裁定让出去。',/(?:回避|退出|不得经手|不再经手).{0,14}(?:本案|此案|此册|这一项|复核)|(?:本案|此案|此册|这一项|复核).{0,14}(?:回避|退出|另行经手)/)
      ],/(?:回避|更替|经手人).{0,16}(?:添进|写入|写在|补进).{0,10}(?:名册|差册|卷中)|(?:名册|差册|卷中).{0,14}(?:补上|添上|记下).{0,12}(?:回避|更替|经手人)/,/(?:回避|更替).{0,10}(?:作罢|撤销|不算)/),
      c('两把钥匙','养心殿','案上并排放着两份要紧的分工。底下人没等出结果，就各拿着一份吩咐去领同一串钥匙。','把互相碰撞的两道吩咐分开，给当差人留一份可据以办事的说明。',[
        b('opponent','现有利害关系人说明两道指令哪里冲突；若没有合适的对手，由御前如实交代自己名下两条吩咐的来源，不说虚构同谋。','先弄清哪两边同时给了令。',/钥匙|吩咐|指令|差单/),
        b('ruler','听过玩家应对，划明谁启匣、谁在关门前核对，以及旧指令哪一句已失效。写当场交付新分工凭据。用旧分工承接协办、独办或归御前的选择，不改授官。','你可以留一把钥匙给自己，但最好先听谁会为另一把担责。',/(?:此后|从今|今日|分别|各自).{0,24}(?:启匣|保管|核对|查验)|(?:启匣|管钥匙).{0,18}(?:另由|交给|交由|只归)/)
      ],/(?:新差单|新分工|分工单|名册).{0,15}(?:递给|交给|送到|盖印|用印)|(?:递给|交给|盖印|用印).{0,15}(?:新差单|新分工|分工单|名册)/,/(?:分工|新差单).{0,10}(?:另议|作罢|撤回)/),
      c('谁能驳你','中宫','值事人的复核帖退了三回。她第四回没有署名，只在封面留了两个字：不服。','让持异议的人有一个有名有据的复核入口，免得旧权换了新主人却还不能申辩。',[
        b('high','请实际相关的高位人交代，复核帖是被谁按什么理由退回的；她若只是转来公函就说明来源，不借机夹带私怨。','问清她为何一封也送不到案头。',/复核|退回|署名|异议/),
        b('judge','在场定下何人可递异议、由谁接收、原经手人不能驳掉针对自己的申诉。写第一封确实被接收的动作。选择质疑者不等于推翻玩家已立好的差事。','你可以不让她越权，却得容她把一条异议写进册里。',/(?:准|收下|受理|不准拦|不得阻).{0,14}(?:复核帖|申诉|异议)|(?:复核帖|申诉|异议).{0,14}(?:受理|收下|可递)/)
      ],/(?:复核帖|异议帖|申请).{0,15}(?:列入|收进|装进|收入|装入|夹进|附入).{0,10}(?:册|匣|卷)|(?:接过|收下).{0,12}(?:复核帖|异议帖)/,/(?:复核帖|异议).{0,10}(?:撤销|退回|不受理)/),
      c('印留在案','中宫','清晨第一轮问事，没有人先拿名册来说。几双眼只看着你手边的印，等你一句话。','把自己也约束在新的办法里，处理一案并把下一个人的申诉路留住。',[
        b('judge','当着在册当事人说清，今日这件事若用新规将会碰到什么阻力；若玩家不握全部裁定权，也说明她的意见如何记入案，而非假定都凭她一言。','先听一回，自己的方便和别人要走的路冲突在哪里。',/印|新规|复核|旧例/),
        b('ruler','当场处理一件具体争议并发布复核条目，明确这条对掌权的你也有效；宣读并把公开告示写成已张挂。对朕、你、盟友的旧实际分工照旧，不替玩家把职位交出。','可以请他们先用这条办法审一回你的决定，再把办法公开。',/(?:照此|同样|也须|一体|仍受).{0,16}(?:复核|此规|申诉|新规)|(?:复核|申诉).{0,14}(?:掌印人|执印人|掌事也|主理之人)/)
      ],/(?:告示|公示|章程).{0,16}(?:张挂|挂出|贴出|贴到|挂上)|(?:张挂|挂出|贴出|贴到|挂上).{0,12}(?:告示|公示|章程)/,/(?:告示|章程).{0,14}(?:撤下|收回|废了)/)
    ],
    tong:[
      c('赏单背面','养心殿','随赏器送来的单子还有背页。上头写的是你的事情，底下一行却留给一个从未问过你的安排。','听清赏赐背后的代价；无论收不收，回到你可以自己选择的位置。',[
        b('ruler','依本档帝设交代这一安排原想换来什么：留人、避嫌或试探；实话可以难听，但不把白首前章主动同处写成接受永远代做主。','可以直问他，为什么赏单背后还压着一件事。',/赏单|背页|赏赐|安排/),
        b('ruler','当场划去要人顺从的附带安排，不代选收赏；若玩家拒收，他可把两件事都留下，并明确以后也不拿赏赐作交换。用动作证实。','收赏和答应安排是两件事。你可以都不要，也可以只谈其中一件。',/(?:赏赐|赏单|赏器).{0,18}(?:不作交换|不必答应|任你处置|不附条件|与你无关)|(?:附带|背页|那道安排).{0,14}(?:撤了|作废|划去|收回)/)
      ],/(?:划|抹|涂).{0,10}(?:背页|背面|附条)|(?:背页|附条).{0,12}(?:划去|撕去|涂掉|撤下)/,/(?:附条|背页|安排).{0,10}(?:恢复|照批|照发)/),
      c('灯留门外','住处','夜里传来一阵脚步。门外的人有口谕，值夜的宫人却把灯提到了门槛外，没去开门。','给私下见面留下一个真能拒绝的办法。',[
        b('ruler','问问门外那道惯例现在让她为难什么。写他只有走到门外，不代玩家开门迎接；当局不相识的宫人只当环境人物。','可以隔门问他，也可以只让人传你此刻不便。',/门外|口谕|传话|门槛/),
        b('ruler','给出今后先报、未允不得揭帘的具体安排；帝本场要真在门外等、亲撤催开或退走，不能只说等你而自行进来。玩家明确邀入时只写已获本次许可，不问出永久许可。','看他肯不肯把「没回话」当成没答应。',/(?:先|只管).{0,7}(?:通报|禀报).{0,16}(?:再进|再入|候|等|许)|(?:未允|没应|不应|未答).{0,14}(?:不得进|不进|未进|不入|不可揭帘)/)
      ],/(?:帝|陛下|他).{0,12}(?:停在|站在|留在|退到).{0,6}(?:门外|帘外|阶下)|(?:催开|开门).{0,10}(?:口谕|吩咐).{0,10}(?:收回|撤下)|(?:退了|退走).{0,8}(?:没有进来|未揭帘)/,/(?:帝|陛下|他).{0,12}(?:擅入|径直进了|未等.{0,8}揭帘)/),
      c('病中那张牌','养心殿','御前药碗见了底，一张替你预备的留宿牌已经压进托盘。负责传牌的人拿在手上，没敢送出去。','把关心和履行侍奉拆开，让对方生病也不能替你定今晚。',[
        b('high','若她是受召的见证人，说明宫里如何把探病误写成伴宿；若由帝接手，说清是谁误会了他的意思，不假定玩家一定关切。','听清这张牌究竟写的是探望，还是留宿。',/留宿|伴宿|探病|探望|牌/),
        b('ruler','收回代你安排的留宿牌，并写出他自己接受照护或托太医院照看。有人愿来看望可以在实际得到玩家允许后安排，但取消留宿不讨新的承诺。', '你可以留下问病，也可以现在就走；是否愿意陪人不由御前代写。',/(?:留宿牌|伴宿牌|留宿).{0,14}(?:撤下|撤回|收回|取消|作罢)|(?:收回|撤回|撤下).{0,14}(?:留宿牌|伴宿牌|替你留宿)/)
      ],/(?:留宿牌|伴宿牌|那张牌).{0,14}(?:放回|取下|移开|收入|抽出|拿走)|(?:取下|抽出|放回).{0,14}(?:留宿牌|伴宿牌|那张牌)/,/(?:留宿牌|伴宿牌).{0,15}(?:重新送出|照发|发下)/),
      c('当众那一句','中宫','六宫都听说了御前的一项通融，却没人能说出通融的是规矩还是某个人。有人摊开问帖，只等陛下亲自开口。','不让另一个人替御前的私心受罚，也不必把你们的私话交出去。',[
        b('judge','指出公众误解可能落到实际名录中的哪位经手人，或明确是旧规的责任空档；不可凭空造谣。允许玩家保护某人，也允许什么私话都不公开。','先问哪位经手人会背下这件事，别急着解释你们的私交。',/通融|问帖|追责|经手人|私情/),
        b('ruler','明说出令的是他，撤掉落在不相干人的处分，给出一条公开可讲的因由。写明已更正问帖。不宣布玩家承认爱意，不改变她的位份和档案。','你可以只要求他把责任认下来，不需要把你们说过的话端到席上。',/(?:责任|命令|旨意|吩咐).{0,18}(?:是朕|在朕|由朕|朕担)|(?:朕).{0,14}(?:认下|担下|发的令|下的令)/)
      ],/(?:问帖|问责帖|处分单).{0,18}(?:划去|划掉|更正|添上|抽回|更改)|(?:划去|划掉|更正|添上|抽回).{0,12}(?:问帖|问责帖|处分单)/,/(?:处分|问责).{0,10}(?:照旧发|照原发|仍追究)/),
      c('明日也来问','御花园','雨住得早，廊下只摆了一只空盏。那把曾求人留给你的椅子仍在原处，旁边却没有任何传你来的名帖。','让两个人将来仍可以彼此问一声，而不靠猜、靠逼或靠欠人情。',[
        b('ruler','亲自谈一件前章确曾做过且如今想守住的小事；承认即使喜欢，也不会次次得到同一个答复。不得从旧存档编造一次曾经应允。','你可以说想怎么见他，也可以说不愿定期相见。',/旧约|这回来问|先问|当面|还愿|记得/),
        b('ruler','说清往后亲问且留可拒绝的方式，尊重眼下玩家实际的进退。作一个看得见的不命令她的动作：撤传召牌、放下名帖而不派人去，或已退到廊外给她留出抉择的位置；即便玩家要分开也不算成和好。人物作法可以不同，命途以双方被允许决定与离开收束。','不必许下永远。可以听他怎么对待你这一回的回答。',/(?:往后|下回|以后|今后|每回).{0,16}(?:来问|亲问|先问|问你|不再替你)|(?:由你|随你|不答也).{0,12}(?:定|走|答|不见|决定)/)
      ],/(?:名帖|传召牌|传话牌).{0,13}(?:放下|留在|收回|扣在|撤下|搁在)|(?:放下|留在|收回|撤下|搁下).{0,13}(?:名帖|传召牌|传话牌)|(?:帝|他).{0,12}(?:退开|退出|退到).{0,9}(?:廊外|门边|阶下)/,/(?:传召牌|名帖).{0,14}(?:又发了|照发|强传)/)
    ],
    an:[
      c('借檐一宿','住处','门外来的人没有带行李，只托熟人递进一截湿透的袖子。值守的手还停在门闩上。','让来求助的人得到一处她肯去的落脚处，又不让照看的人无辜担责。',[
        b('low','由实际低位来客或合适的传话人说明她为何借一夜的屋檐、又怕什么人来找；换角色时只讲亲知，不强编追捕。','先听她为什么不敢直接叩门。',/借宿|避夜|落脚|求助/),
        b('judge','听过玩家主意，在本宫留客或移去见证下的安全住处，必须得到求助 NPC 自己的同意，不代玩家答应承担。交一张有去处但不在旁人面前泄露隐处的安置凭据。','可以让她留下，也可以请中宫另找一处，先听她自己愿去哪里。',/(?:已安置|准借宿|准留宿|已另安|愿去|自愿留).{0,13}(?:住|一处|一夜|今晚|这里|廊|院|室)|(?:借宿|安置|住处).{0,16}(?:由她定|已定|由她选)/)
      ],/(?:安置签|借宿帖|安置帖).{0,15}(?:递给|交给|放入|收进|压下)|(?:递给|交给|收下).{0,13}(?:安置签|借宿帖|安置帖)/,/(?:借宿|安置).{0,14}(?:取消|作罢|不让去)/),
      c('放她一程','住处','门边的差事册翻到月底。有一个名字还在册上，旁边却添了道说她擅长此事、请她去别处的荐帖。','让身边能办事的人自己说愿不愿去，也照顾留下的人怎么接手。',[
        b('attendant','让玩家身边仍在岗的宫人讲她到底是想走、想留，还是怕欠情分；若名册里没有合适宫人，由高位妃嫔谈自己能否异地领差，只演临时差，不擅自放逐任何角色。','先问她真正想不想领那一份差。',/荐帖|领差|我愿|想去|想留|接手/),
        b('judge','在可执行范围内给出一次试差、暂留或有人代班，不改变游戏内正式岗位；把交接办法记成已经落字。不要让玩家的沉默替人点头，不代玩家许恩。','你可以想办法留人，也可以送她试一回；留下来的活仍得有人接。',/(?:交接|代班|试差|暂留).{0,12}(?:由|归|已定|定下)|(?:准|分清|定下).{0,13}(?:交接|代班|试差|暂留)/)
      ],/(?:差簿|交接簿|值日簿).{0,15}(?:写进|添上|补了一笔|登记|写下)|(?:写进|添上|记入).{0,13}(?:差簿|交接簿|值日簿)/,/(?:交接|试差|代班).{0,13}(?:作罢|撤销|收回)/),
      c('墙那头的水','住处','檐沟原先只在大雨时漫。今日一个小姑娘来还伞，说她每晚从墙根过去，鞋里都能倒出水。','把本宫愿不愿让路、让哪一段路说清，并让来往的人都有退路。',[
        b('low','由实际知情角色说她如何亲眼见到积水、何处会经过 本宫内院；不假定玩家迎她进门。','问清积水在哪儿，平日谁不得不走那条路。',/檐沟|积水|绕行|让路|墙根/),
        b('judge','给一项具体可实行的疏通与临时绕行办法，不征用玩家内室；若她拒绝出让院门则找外廊等替代路线。写路标摆出或引路动作，不实扣银两。','不用只在「开门」和「不管」之间选，也可以先约定只走外廊。',/(?:绕行|改走|通路).{0,15}(?:外廊|外门|墙边|另一条)|(?:外廊|墙边|外门).{0,15}(?:可走|通行|绕行)/)
      ],/(?:路标|指路牌|绕行牌).{0,13}(?:摆到|挂在|挂到|立在|放到)|(?:立起|挂出|摆出).{0,12}(?:路标|指路牌|绕行牌)/,/(?:绕行|通路|路标).{0,14}(?:取消|撤去|关闭)/),
      c('借来的清静','御花园','邻宫忽然想把借来的窗下几步路还回去。这回她没让人来传话，自己捧着一叠熟人的拜帖。','在见不到或想独处的日子，也有办法把情分留长。',[
        b('high','由在册交好者坦陈，她担心每回登门都变成答礼或出人情。若彼此旧事并无欠债，别凭空写讨账，说清哪里让她日日顾忌。','她想少来，未必就是要疏远；先听她说怎么不自在。',/拜帖|答礼|登门|请见|走动/),
        b('high','当场作一项双方都可退的往来安排，比如一方不便只回空签不留礼；如果玩家要完全少见，也可由她认可不催。实际放回或撤掉一张附人情的拜帖，不能虚构玩家答应见面。','可以提一个不用回礼的办法，也可以让今日这趟就到这里。',/(?:拜帖|登门|来往|见面).{0,18}(?:不催|先问|不必回礼|无需回礼|可不见|另约)|(?:不催|不用回礼|先问).{0,14}(?:登门|来往|回帖|拜帖)/)
      ],/(?:拜帖|回帖|邀帖).{0,14}(?:放回|收回|收进|掀过|挪开)|(?:放回|收回|收进).{0,12}(?:拜帖|邀帖|回帖)/,/(?:拜帖|邀帖).{0,14}(?:照催|强邀)/),
      c('明早照旧','住处','有人来换最后一班值守。旧钥匙已经放回原地；新来的人还不知这扇门紧要的是哪条规矩。','让住处的安稳不靠你的亲信日日守着，留给下一班人一条也能照着过的办法。',[
        b('low','请实际熟悉本宫的人找出眼下值守最仰赖熟人情分之处，承接已存的借宿、交班或借路实际安排，有什么没定都坦陈。','先问还有哪件事非得等你、或等一位老人在场才能办。',/守门|值守|交班|换班|钥匙/),
        b('judge','把一条可遵循的出入、通报或留宿原则写入值守册并挂到新班看得到处。安心不等于人人听你的，留普通申诉、拒见或请病的路，不更改正式宫权、场外资产或住处。','可以留下一个让来客等回话的办法，也给不愿见人的那天留条路。',/(?:值守|守门|交班|来客).{0,18}(?:照本宫的规矩|照册|先报|拒见|照章|等待回话)|(?:先报|可拒见|不答就等).{0,16}(?:值守|守门|来客|门外)/)
      ],/(?:值守册|交班册|门簿).{0,15}(?:挂到|挂在|放在|交到|递给|留在)|(?:挂在|交给|递给|放在).{0,15}(?:值守册|交班册|门簿)/,/(?:值守册|交班册).{0,14}(?:收回作废|撤下|取消)/)
    ]
  };
})();


const DestinyScenes=(()=>{
  const chapter=(title,where,opening,beats)=>({title,where,opening,beats});
  const beat=(role,action)=>({role,action});
  const scripts={
    fan:[
      chapter('留席','中宫','六宫还未入席。近门的一张座签被翻了过去，管座次的人正等上首示意。',[
        beat('low','她亲口交代自己被挪出席位，以及她为什么宁可站着也不敢先坐。她担心的是从此在六宫没了说话的位置。'),
        beat('judge','当着席上人的面，定下这张席到底怎么留。承接玩家的做法；可以承认主控为她争来的座，也可同意换成旁边一席或保留她今后的席位。结尾须有人真的按裁定动了座签、引人入座，或明确写出她依言落座；不必为了交代结果再翻一回座签。')]),
      chapter('撤荐','养心殿','一道更换六宫当值女官的荐帖已递到御前，帖子上被抹去的人今天仍在当差。',[
        beat('high','她亲口说出为何这道荐帖一准，原来敢为她或主控传话的人便都要从殿前撤走；她手上有一个可以保住旧人、却会连累自己的法子。'),
        beat('opponent','若有对手，令她当面交代所求，须是能从已有派系、职掌或恩怨讲得通的具体利益。若没有合适对手，由皇帝说清谁将承担荐用出错的责任，不能临时发明仇家。'),
        beat('ruler','皇帝听过玩家的应对，明确收回争议荐帖，把该差事留给原经手人或交御前另择，此后对手不能再借这道荐用施压。必须写成已裁定，不能说改日再议。')]),
      chapter('谁肯坐过来','中宫','引座的宫人看了一眼你的名签，没有立刻把它放下。',[
        beat('high','她说明自己肯在什么界限内与你站在一起；她需要想清楚的是旧交会如何看待她，不能只用好感高作答。'),
        beat('judge','当众认下这份由现有盟友或派系实际参与的安排。玩家若不愿盟友被点名，可改为由自己具名、盟友认领一项实差；必须明确谁今后担什么。')]),
      chapter('换了座次','中宫','御前来人时，原先摆在你面前的钥匙已收进匣里，旁边还留着一处空白待签。',[
        beat('judge','当面说明核查权为何暂停或为何尚未交定，提出一个真会改变主控权力的条件，不要拿虚构的供词作条件。已有交情或可核实的旧约，能帮助争取更宽的条件。'),
        beat('ruler','实际裁定份例核查交还或交付主控，说明是否要有另一个人共同担责，以及谁能动用钥匙。若玩家拒绝接任，照实写拒绝，不得申报本章完成。')]),
      chapter('你来定','养心殿','这次六宫等在御前，等的不是谁升了位，是往后出了事该先找谁。',[
        beat('judge','当场把长期要承担的麻烦摆到玩家面前，尤其是谁可以荐人、出了错算谁的；称呼和姿态从现在地位出发。'),
        beat('ruler','定下实际的宫务分工。由玩家的原话决定 answer 为 own（主控裁定）、share（在册盟友分担）或 court（御前裁定）。裁定须当六宫宣明；已有关系、停争与核查权照旧，不凭空改位份和家世。')])
    ],
    tong:[
      chapter('夹在折子里','养心殿','几本折子摊在御案上，案角却压着一张不该送到这里的纸。',[
        beat('low','她说明为何带主控到御前：有一句话若让宫人转述便会变味。不要替玩家在纸上写下她没有说过的话。'),
        beat('ruler','当面记下一件玩家亲自说过的小事，并在场中后段主动提起它，说明自己为什么留心。这件事不能是位份、赏赐或想侍寝。')]),
      chapter('灯下不见客','养心殿','外间的灯换过一次，来传话的人没有将它送进内室。',[
        beat('high','她亲口来通知主控，御前肯留一会儿话，却有人盯着门口；她肯把闲人调开，但不替两人传话。'),
        beat('ruler','相处时他讲清一桩自己迟迟不能处置、又不便对臣子开口的私事；对玩家的回答作具体回应。不能拿赏赐、请安、先帝遗命或虚构故人敷衍。')]),
      chapter('不替他说话','养心殿','内侍送上已经拟好的答复。皇帝压着纸角，偏没有把它交出去。',[
        beat('ruler','他把前一章私事变成一道此刻要定的决定，先说清自己原打算怎么做及其代价，给玩家真实反对的机会。'),
        beat('ruler','听到玩家确实提出异议后，他要回应那条异议：可以不全听，却须当面留下，允许她说完，并明确改动一处做法。不曾提出不同意见，就不申报此关目。')]),
      chapter('撤回朱批','养心殿','那份原拟发下去的批答，今日原封不动地送回了御案。',[
        beat('judge','指出前章的决定为什么会被宫里的人解读成偏爱；由在场掌权者说出谁会因这件事受损，以及已经有什么人要求撤回。'),
        beat('ruler','他确实破一项与本案有关的成例，并亲自留下批示或撤回原裁定，让代价落在自己身上。若玩家不接受，可以换成较小却真实的破例；不能替她答应。')]),
      chapter('经年旧纸','养心殿','人都散尽了，他从今日的折子里抽出一张早已折软的旧纸。',[
        beat('ruler','提起本档第一章或第二章实际演过的一桩细事，用它问清眼下两人之间还没有说透的事，不复述旧章。'),
        beat('ruler','当玩家确实说出希望彼此一心的意思，他给一个清楚而有分寸的回答，并说以后在真实处境里愿改哪一件事。不要求说固定台词；若玩家没许诺，两人不能稀里糊涂定终身。')])
    ],
    an:[
      chapter('一夜檐雨','住处','后窗下接了个盆，夜里起风，守门的人把内门也合上了。',[
        beat('low','她见主控住处门禁与差事没人说得清，亲口交代别宫曾有人被擅闯搜屋之后连出入都管不住；说清此时哪一处不妥。'),
        beat('low','她见证玩家安排出入或清点住处的一项具体办法，最后亲口确认怎样施行。若玩家另有更妥办法按她的来，不能替玩家指派不在本宫的宫人。')]),
      chapter('你听谁说的','御花园','约见设在临水的廊里。远远有人走过去，转弯时却往廊下看了一眼。',[
        beat('high','她告诉主控自己一直误以为主控有意撇下她，误会须从前章已演过的安排、玩家实际关系或双方未说透的分歧里生出来，不能凭空加罪。'),
        beat('high','她听过玩家的解释或退让，把自己此前对谁说过的话理清，并明确愿收回哪一句或怎样停止往外传。若玩家不肯讲和，让相处冷下来，此关可以以后再续。')]),
      chapter('留在席间','中宫','有人临时离席，宫人站在帘边，没有撤去原本为那人备下的东西。',[
        beat('judge','本该接下仪节的人不能上场，召集者原打算取消那一节；根据玩家确有的才艺问她愿不愿意以自己的办法留住这场礼。'),
        beat('judge','只认玩家确实提出或亲自做的一项合乎存档的技艺，收下其中有用的部分，宣布礼得以继续。不要写成赢了谁，也不许临场替主控发明一门才艺。')]),
      chapter('灯尽前','中宫','原本请你来的人今日没露面，帘里却另有一位等着。',[
        beat('opponent','留难者拿主控此前在宫中立下的安排或当众的行止来做文章，提出一项具体处置，如限往来或换值守。没人真有敌意就由掌权者出于避嫌发问，不虚构早有罪证。'),
        beat('judge','按玩家拿出的真实人情、存档情况或当场说理，落下一道真正能执行的折中：撤限制、收束到更窄的处置，或由出面者各担一半。若未能替自己解围，不报成功；不凭一句谢恩就推翻处置。')]),
      chapter('岁岁无惊','养心殿','封殿的口谕已经传出，登记册上却留着一行未写明的去处。',[
        beat('judge','前一场让步未能让局势安稳：宫里重新安排出入，主控可能失去熟识的人或住处的自主权。说明这次凭什么动她，不凭空翻出一件旧罪。'),
        beat('high','若前章关系仍可信，她说出自己亲眼能担保的实情；不敢担时明说边界，若她已退场不再派她回来，改由皇帝把现有证据提给玩家。'),
        beat('ruler','玩家靠自己留过的情分、亲口作出的选择或当场明说的让步，取得确定的处置：原宫照住，出入与差事恢复定例，不再留待次旬办。没有做出能让处置改变的选择时可以留此关未完。')])
    ]
  };

  const legacyTong=scripts.tong;
  const ROMANCE={
    keep:{
      premise:'他怕人离开，便惯于先替人决定，把照料当成一种占有。玩家有拒绝和离开的自由；不把控制写成甜蜜的奖赏。',
      turns:[
        '他记得她的偏好，却已露出替她作主的苗头；只能从一件小事写出来。',
        '他把一句喜欢清净听成愿意久留，吩咐人把她原来的访约推了，或替她选定以后只许在哪儿见他。写清是哪一道吩咐，让玩家能指出哪件事被他代替决定。',
        '他以为备好一切她自会来。她确实指出哪里越了界，或当面拒绝以后，他才说出原以为她不会走的那点自负。不能一开口就彻底改好。',
        '到照旧该传她的时候，他把人叫回去，自己改掉那道越过主控意愿的指令。撤的是第二章那件具体安排，不能拿口头认错替代。',
        '让她亲口决定何时见、去哪儿、原来的交往留不留；他给的答复须兑现前章实际撤回的管束。'
      ]
    },
    distance:{
      premise:'他把冷淡当成护人的办法，也怕直接说出在意。玩家可能把疏远看成厌倦。避嫌有真实代价，两人不能一见面就懂对方的心意。',
      turns:[
        '在没人盯着时他记住一个细节，人一走近便收起那点亲近，落差轻一点。',
        '两人刚私下相处得好，转到有人看得见的场合，他却撤了亲自留给她的邀约，照常客客气气地称她位份。自己避嫌的顾虑留到当事人真正追问，不插入无来由的政敌。',
        '接住玩家真实的怀疑。他须说出当初瞒下的具体顾虑，并承认未问她愿不愿被这样保护；不能把她的不快归咎于不知好歹。',
        '旁人一在，他差点又照旧遣人替她推辞。这次当面收回吩咐，把利害说清，让她自己定来不来。不能拿另一回冷落冒充克制。',
        '若第三章没说透，补清当初实际瞒下的事；以后若要避嫌，他肯先把缘由告诉她，不替她答应。'
      ]
    },
    test:{
      premise:'他想听她说在乎，却偏爱激她吃醋来试。参与的妃嫔也是一个有立场的人，不是用完就扔的道具；她不能被诬陷或替他的试探担错。',
      turns:[
        '他记住她说过的小事，却想从她脸上再讨一个反应；刚见面时别一味挑衅。',
        '他明知玩家在场，仍请在册的高位妃嫔留坐，把原先只为玩家留的那一席当作寻常客座。接下来由他亲口试探，但不能断言玩家吃醋。',
        '她若说破或拒绝被比较，他必须自己认下拿旁人试她的事。说清想确认什么，也听清这件事哪里冒犯了她。',
        '他本想故技重施，让人传一句会引她猜疑的话，话未传到时亲自叫停，改为直说自己的所求。不把另一位妃嫔写成坏人。',
        '他终于能把前面借别人试探的那句话用自己的口问出来；答不答在她，不能替她吃醋或承认爱意。'
      ]
    }
  };
  scripts.tong=[
    chapter('偷闲','御花园','廊外下过一阵雨，擦过的石凳还泛着潮气。宫人端了两盏茶来，没有照例报谁的名号。',[
      beat('low','交好的妃嫔以自己的名义邀主控到廊下看雨，在那里遇见皇帝。她同主控是各有位份的宫中旧识，见驾后自行告辞，另有去处；候命和通传由当值宫人负责。她已离场时，由皇帝自己开口。'),
      beat('ruler','换过茶或有人来回话以后，他主动记起玩家亲口说的一件寻常偏好，随手做了件小事让她察觉他记住了。只能用她确实说过的原话；不要凭空设她爱什么。')]),
    chapter('偏心','养心殿','门还开着，外头有人等一道回话。方才离你很近的那把椅子，如今让值事的人挪开了。',[
      beat('high','交好的高位妃嫔按本档关系说清她亲眼看到的一件邀请、座位或差使变动，不擅自替帝解释。若戏从试探起，她可以不高兴被利用。'),
      beat('ruler','把该性情线中先近后远的落差写成一件有形的事，由帝定下一道具体安排或当面试探，实在改变了此前两人相处的方式。关系里的误会留给玩家自己想，不替她写，也不急着和好。')]),
    chapter('当真','养心殿','案旁多放了一盏茶，谁也没有去碰。等当值的人掩了门，他才让人把茶端下去。',[
      beat('ruler','先让旧安排碰壁：他为一个不确定还会不会赴的约多留了一会儿。只在玩家已明确不赴时才能写她爽约；否则写他等不到她的答话。随后由他亲口提起第二章确实发生的那件事。'),
      beat('ruler','回应玩家确实说出口的质疑、拒绝或界限。他须承认自己当时的打算和没有问过她的地方，不能逼她就此原谅。玩家还没说破，不提交这一关。')]),
    chapter('失约','养心殿','内侍捧着刚领的口谕走到帘边。他看见帘角掀了起来，才出声把人叫住。',[
      beat('ruler','说明他方才又想用什么旧办法，以及那会碰到玩家在第三章说过的哪一道界限。若旧档没留这句界限，先听玩家此刻亲自说出，不编旧承诺。'),
      beat('ruler','让人留下或撤回还没传出去的指令，由他自己说明撤了哪一项，给玩家留实在的决定权。须已收回，不能只许诺下不为例。玩家不必因为他退了一步就接受和好。')]),
    chapter('相见','住处','来人没请当值的通报，只在门外停了停。宫灯把他的影子照到帘上，里头听得见他压低了声。',[
      beat('ruler','他不用传召，只问这一回可不可见。先让玩家自己决定，若她不见，他要守在门外或离开，不可上前揭帘。若玩家愿见，再提问她还愿不愿意继续这一段关系。'),
      beat('ruler','玩家已明白表示愿意继续这段关系，他才给一个具体而有分寸的答复，讲清往后怎样处理那件曾伤到她的事。拒绝、只许进门、含糊应付、沉默都不算应允；不要报关目，不要强吻、强留或代她发誓。')])
  ];
  function romanceChoice(s,ruler){
    const e=s.world?.emperor||{};
    const persona=String(e.persona||'').trim();
    const describe=persona.split(/[。；，、！？\n]/)
      .filter(t=>!/厌恶|反感|厌烦|讨厌|不愿|不会|从不|不许自己|反对|避免|并不/.test(t)).join('，');
    if(persona){
      if(/(?:替.{0,8}作主|代.{0,8}决定|不许.{0,8}离开|控制欲强|管束.{0,8}往来|把.+当玩物|怕.{0,8}离开.{0,8}(?:留|管))/.test(describe))return 'keep';
      if(/(?:爱|喜欢|故意|惯于|总要).{0,10}(?:逗弄|捉弄|激.{0,5}吃醋)|试探.{0,12}(?:在乎|情意|心意)|借.{0,10}(?:妃嫔|旁人).{0,6}试/.test(describe))return 'test';
      return 'distance';
    }
    const traits=new Set([e.traits,s.npcs?.[ruler]?.profile?.traits].flat().join('、').split(/[、，,\s]+/));
    if(['多疑','猜忌','暴戾','专断','阴鸷'].some(t=>traits.has(t)))return 'keep';
    if(['戏谑','顽劣','好胜','玩世不恭','爱逗弄试探','爱逗弄'].some(t=>traits.has(t)))return 'test';
    return 'distance';
  }
  function romancePrompt(s,ctx){
    if(!ctx.romance)return '';
    const r=ROMANCE[ctx.romance],e=s.world?.emperor||{};
    return '\n【白首同心·本档感情线】'+r.premise+' 本章：'+(r.turns[ctx.k-1]||'从本档已经演出的往事与界限起笔，沿用他的性情，不把旧日亲近当作今日的许可。')+
      ' 从已经发生的动作及其后果接下去，围绕当前关系和选择演。'+
      (e.persona?' 自订帝设（只作人物设定，不能直接当作本档已发生的事）：'+String(e.persona).slice(0,1000):' 本档帝的性情：'+String(e.traits||'未指定')+'。')+
      (ctx.k===5?' 让选择真实改变相见：已经明确拒见时，下一轮可写帝应下后离去，禁止安排进屋或当玩家已许终身。':'');
  }

  const enabled=s=>!!scripts[s?.mainLine?.id]&&(!s.openingRoute?.id||['normal','xiunv','heqin'].includes(s.openingRoute.id));
  const sequelEndings={
    fan:'在案头留下一条连执印者也须遵守的复核办法。',
    tong:'往后仍愿亲口相问，也肯听见对方说「不」。',
    an:'下一班人不必来请示，也知道怎样守好这扇门。'
  };
  for(const [id,chapters] of Object.entries(DestinyExpansion)){
    const line=MAIN_LINES[id],stages=line.stages;
    line.win='满足前五章的条件与关目，再演完绘卷第十章「'+chapters.at(-1).title+'」。';
    line.finale=sequelEndings[id];
    if(stages.length===5)stages.push(...chapters.map((d,i)=>({
      title:d.title,goal:d.goal,reqs:[],beat:{id:id+'-sequel-'+(i+6),text:d.goal},
      slots:{block:'本章具体的利害冲突',help:'已有交情与玩家亲自的答复',twist:'有权办事的人当面落实后果'}
    })));
  }
  const migrate=s=>{
    const ml=s.mainLine;
    if(!enabled(s)||!ml.finished||Number(ml.stage)!==5||ml.sequelMigration===1)return false;
    ml.sequelMigration=1;
    ml.legacyFinished=true;
    ml.legacyFinishedAt=ml.finishedAt??null;
    if(s.openingRoute?.id==='heqin'&&!s.openingRoute.unifiedDestiny){
      s.heqinCompletedLines=[...new Set([...(Array.isArray(s.heqinCompletedLines)?s.heqinCompletedLines:[]),ml.id])];
    }
    ml.stage=6;
    ml.finished=false;
    return true;
  };
  const threshold=30;
  const goals={
    fan:['替被撤席的人争取实际的位置。','处理荐帖，定下经手人和问责。','让一位有资格的盟友公开认领实差。','定下份例核查权由谁掌握，玩家可拒领。','当众裁定用人及问责的分工。'],
    tong:['让他亲口记住你说过的一件小事。','从一道具体安排看见他待你的分寸。','说出你的界限，听他回应当初的打算。','确认哪一条越界的安排已经撤回。','由你决定是否相见、是否继续这段关系。'],
    an:['定下一项住处出入或清点的办法。','查清具体的误传，由当事人收回。','用已会的技艺把仪节接续下去。','把遭遇的限制撤去或缩到可执行的范围。','定下住处、出入与差事的去向。']
  };
  // 玩家提示只说眼下能做什么，不展示幕后关目或后续反转。
  const cues={
    fan:[
      ['先听她说清座次出了什么事。','可以帮她说话、提个安置办法，也可以在旁听上首定夺。'],
      ['先问这份荐帖会让谁丢掉差事。','听对方说荐人的缘由。','可以说想保住谁，也可以听御前裁定。'],
      ['先问盟友肯帮你做到哪一步。','议定谁出面、谁实际担差。'],
      ['听清领这项差事要担什么责。','你可以接下，也可以拒绝，不必顺着答。'],
      ['听清今后谁荐人、出了错问谁。','说清由你裁定、请合适盟友分担，还是交回御前。']
    ],
    tong:[
      ['跟引路的人说话，看看她带你见谁。','可以提一句你自己的寻常喜好，看看他有没有听进去。'],
      ['先问目击的人，原先的安排变了什么。','可以追问他的意思，也可以听他自己把安排定下来。'],
      ['先听他提起上一次没说透的事。','如果哪件事你不愿他替你决定，可以直说。'],
      ['听清这次他差点又替你做什么决定。','看看他会不会撤掉那条吩咐。你不必就此和好。'],
      ['先决定要不要见他。','见面不等于和好。你可以另说是否还愿意继续相处。']
    ],
    an:[
      ['先问眼下住处哪里没人管、哪里不方便。','说一项你愿意实行的出入或清点办法。'],
      ['听她说清她究竟误会了哪件事。','可以解释，请她收回误传；不愿和好也可以暂离。'],
      ['先听缺的是哪一节礼。','若愿补台，说出你已经会的技艺和打算怎么用。'],
      ['先听对方具体想限制你什么。','可以拿已知实情说理，争取撤限或少受一些限制。'],
      ['先听清这次要改你的住处还是出入规矩。','听在场人能为哪件亲见的事作证。','说清你想保住什么，也可提出你能接受的安排。']
    ]
  };
  const legacyCues=[
    ['先问她为何带你来这里。','说一件自己的寻常喜好，看看他是否记住。'],
    ['听来人说清这次相见有什么顾忌。','听他讲那件不便向外人提起的私事，再按你的意思回话。'],
    ['先听清他打算怎么办，以及会牵连谁。','如果不赞同，就说明你的异议。'],
    ['听清前章的决定让谁为难。','看他肯为自己的决定承担什么，你可以不接受他的做法。'],
    ['先听他说起你们确实谈过的旧事。','愿不愿彼此一心，由你自己说。']
  ];
  function guide(s,ctx,lines=ctx.c.lines){
    if(ctx.cloud){
      const {cue,options,path}=cloudView(s,ctx);
      return {cue,options,direction:path?.direction,waiting:path?.direction?path.file:null,ready:false};
    }
    const n=review(s,ctx,lines).length;
    const table=card(s,ctx.k)===legacyTong[ctx.k-1]?legacyCues:cues[ctx.route];
    return {goal:goal(s,ctx.k),cue:(ctx.k>5?ctx.beats[n]?.cue:table?.[ctx.k-1]?.[n])||'',ready:n===ctx.beats.length&&!!mlStageCheck(s,s.mainLine)?.all,
      complete:n===ctx.beats.length};
  }
  function book(s){
    const b=s.mainLine.destinyBook??={};
    b.contacts??={};b.chapters??={};b.rival??='';
    return b;
  }
  function legacyRomance(b){
    const chapters=Object.values(b?.chapters||{});
    return chapters.some(c=>c.begun&&!c.romanceVersion)&&!chapters.some(c=>c.romanceVersion);
  }
  // 执柄之途。旧章仍用原题回看。新章只认本地执行的动作和宫务回执。
  const trust=(s,id)=>layoutRelation(s,id).value;
  const cloud=s=>fanScrollEnabled(s);
  const scroll=[
    ['空席','中宫','替被撤席的人争取座次，或另作安顿。','帘子才掀起一角便又落下。她已簪好满头珠翠，席签却压在托盘底下。再往前一步，就是能向御前递话的头一排。'],
    ['风从何处来','值房','查明改差的来由，或另保一条递话的路。','一纸改差单送到。昨夜还能代领物件、递话入内的人，今日已不在班上。'],
    ['同舟','中宫','定下谁出面保人，谁为轮值具结。','两份保结并排摊开。一份保住递话的人，一份要你替另一班当值的人担下错漏。'],
    ['翻案','值房','核对指控，交代保结的来由。','值房追问，先前过问人手，是循例陈情，还是挟私干预宫务？'],
    ['朱印','养心殿','定下份例核查由谁经手。','御案边摆着两匣朱砂。管事把交割单折起一角，露出尚未填名的核查一栏。'],
    ['最亲近的那个人','内务府','查找失踪的份例，决定谁来担责。','领讫的押记齐全，库门里却还压着一包无人来取的冬衣。'],
    ['旧敌递刀','内务府','辨明存根能证明什么，再谈交换。','封包上只剩半截纸角。要对清去处，还得核过另一半存根。'],
    ['六宫失色','中宫','先让缺衣的人领到冬衣。','节宴未开，几位宫人捧着空托盘跪在阶下。名册上都已领讫，阶下却有人只穿着单衣。'],
    ['御前两难','养心殿','交代发放经过，议定今后谁负责。','御前将领衣簿推回来。末页有两栏，一栏列经手，一栏列担责。'],
    ['翻手为云','养心殿','交代同伴与异议者的去处，定下印信归属。','朝见将散，案上还留着一张空白交割单。往后遇上错发，谁能开库复查，谁又能驳回？']
  ].map(([title,where,goal,opening])=>({title,where,goal,opening,beats:[beat('low',opening),beat('judge',goal)]}));
  function caseRows(s){
    return (s.schemes||[]).filter(x=>x?.id&&(x.supply&&(x.clueShown||x.done||x.clueAt<=xunSerial(s.time))||x.response&&['seat','duty','allotment'].includes(x.response.kind)));
  }
  function caseView(x,s){
    if(!x)return null;
    const r=x.receipt;
    // 只从本案公开结果取人名。婉拒、未查明的递状人和底稿不成为可用证人。
    const accuser=r?.accuser||(x.response?.identified?responseAccuser(x,s):'未明');
    const support=(x.response?responseAidRows(x,s):[]).map(a=>({称呼:a.name,所为:a.role,points:a.points}));
    const record=x.response?layoutRecordFacts(accuser,support):undefined;
    return {id:x.id,title:x.response?RESPONSE_CASES[x.response.kind].title:'份例旧案',level:x.severity,
      turn:x.firedTurn,done:!!(x.done||r?.summary),result:x.result,verdict:r?.summary||(x.done?((x.supply?.disposition&&x.supply.resultText)||schemeOutcomeText(x.result)):'待办'),
      evidence:r?.evidence||(x.response?leverageEvidenceRows(x.response).map(e=>e.title):
        ['ledger','witness','order'].flatMap((key,i)=>x.supply[key]?[['副册','证词','存根'][i]]:[])),
      aid:record?.援助||[],record,kind:x.response?.kind};
  }
  // 提醒与实际开章共用选案顺序。这里只读现卷，不触发开章、建案或延期。
  function existingCase(s,c){
    const rows=caseRows(s),chapters=s.mainLine?.destinyBook?.chapters||{},last=chapters[3];
    const id=c?.caseId||c?.snapshot?.id;
    if(id)return rows.find(x=>x.id===id);
    return rows.find(x=>!x.done&&x.response)||rows.find(x=>!x.done)||
      rows.findLast(x=>x.done&&(x.id===last?.facts?.caseId||x.resolvedTurn>=(chapters[1]?.beganTurn??s.turn)))||
      rows.findLast(x=>x.done&&supplyDisposition(x)==='expose');
  }
  function caseDirection(s,x){
    if(!x||x.done||x.receipt)return '';
    if(x.response&&pendingResponse(s)===x){
      if(!responseDamage(s,x))return '此案已无可追究的损失，旬末撤案后回绘卷。';
      if(x.firedTurn!==s.turn)return '到「宫务 · 行事」查看「待应对」，待旬末裁决后回绘卷。';
      return '本旬到「宫务 · 行事」的「待应对」查证，或拜访相识的人求助。歇下结案后回绘卷核收。';
    }
    if(x.supply&&courtInExile(s))return '眼下无法前往内务府，留意份例案期限，结案后回绘卷。';
    if(x.supply&&x.clueAt<=xunSerial(s.time))return '到「宫务 · 宫权」接着查份例案，结案后回绘卷。';
    return '原卷尚待处理，待裁决后回绘卷。';
  }
  function appealPath(s,c,x){
    const id=c?.caseId||c?.snapshot?.id;
    const file=caseView(x,s)||(c?.snapshot?.id===id&&c?.snapshot?.done?c.snapshot:null);
    if(file?.done)return {file,goal:'核收「'+file.title+'」原案裁决，不再另判。'};
    if(file)return {file,goal:'「'+file.title+'」尚未结案。',direction:caseDirection(s,x)};
    if(id)return {missing:true,goal:'原卷已不可查，核对卷号后注明缺卷。'};
    const chapters=s.mainLine.destinyBook?.chapters||{},a=chapters[2]?.facts||{},p=chapters[3]?.facts||{};
    const h=c?.roles?.high||p.assignment?.who;
    const supported=h&&eligibleAllies(s).includes(h)&&['作证','递保书'].includes(p.pledge)&&!chapters[6]?.facts?.split&&!chapters[9]?.facts?.split;
    const explain=!!(supported||a.register||a.regular||a.relay&&active(s,a.relay)&&trust(s,a.relay)>=threshold);
    return {explain,goal:explain?'当面说明过问轮值的缘由，或撤回干预。':'眼下无人担保，可先撤回干预。'};
  }
  function chapterNotice(s){
    const ml=s.mainLine,k=ml.stage,v=view(s,k);
    if(!v||v.completed)return null;
    const tip=v.direction||('到「住处 · 绘卷」'+(!v.available?'查看未满足的条件。':v.started?'继续本章。':'开始本章。'));
    return {title:'第 '+k+' 章 · '+v.heading,goal:v.goal,need:v.reasons.join('、'),tip};
  }
  function bindCase(s,c){
    if(!c.caseId&&c.snapshot?.id)c.caseId=c.snapshot.id;
    if(c.caseId)return;
    let x=existingCase(s,c);
    // 不抢占别案，不绕过现有主事资格、保护期、冷却与案由限制。
    const meta=schemeMetaOf(),gap=LAYOUT_RULES.opening.gap,now=xunSerial(s.time);
    if(!x&&!c.lastScene&&!c.lines?.length&&!(s.schemes||[]).some(a=>!a.done)&&!courtCrisisActive(s)&&!guardOn('敛息佩')&&
        s.turn>=(ensurePlotMeta().graceTurn||0)&&s.turn-(meta.lastResponseTurn??-99)>=gap&&now-(meta.lastSpawn??-99)>=gap){
      const host=schemeHosts(s).find(h=>h.who===c.roles.enemy&&(!h.source||h.source.kind==='duty'));
      const method=host&&chooseResponseMethod(s,{...host,source:host.source||{kind:'duty'}});
      if(method){
        x=spawnScheme(s,host.who,method);
        if(x&&openResponse(x,host)){meta.lastSpawn=now;meta.lastResponseTurn=s.turn}
        else x=null;
      }
    }
    if(x){c.caseId=x.id;c.snapshot=caseView(x,s)}
  }
  function cloudOpen(s,k,c,ruler){
    const b=book(s),prev=i=>b.chapters[i],d=scroll[k-1];
    const friend=(slot,ids)=>ids.includes(b.contacts[slot])?b.contacts[slot]:ids[0];
    const ally=prev(3)?.facts?.assignment?.who;
    c.beganTurn??=s.turn;
    c.roles??={low:k===1?c.cast?.low||friend('low',eligible(s,false)):prev(1)?.roles?.low||prev(1)?.cast?.low,
      high:k===3?eligibleAllies(s)[0]:k===2?friend('high',eligible(s,true)):ally,
      other:k===3?eligibleAllies(s)[1]:null,
      enemy:prev(1)?.roles?.enemy||b.rival||rivalCandidates(s,b,'fan')[0]||consorts(s).find(id=>trust(s,id)<0&&!mlFanOwnSet(s).has(id))};
    if(k===4){
      bindCase(s,c);
      const linked=caseRows(s).find(x=>x.id===c.caseId);
      if(linked)c.snapshot=caseView(linked,s);
    }
    if(k===7&&!Object.hasOwn(c.roles,'trader')){
      const {low,enemy}=c.roles;
      c.roles.trader=active(s,enemy)&&trust(s,enemy)<0?enemy:
        prev(1)?.facts?.seat==='未入席'&&active(s,low)?low:null;
    }
    const ctx={route:'fan',cloud:true,k,c,ruler,...d,goal:goal(s,k)};
    const v=cloudView(s,ctx),brief=cloudScene(s,ctx,v,c.lines);
    v.scene=brief.title+'　'+brief.pressure;
    // 旧档未完场只补当前局势。已经显示的台词仍留在原来的人名下。
    if(c.lines.length&&c.lastScene!==v.scene){
      c.lines.push({who:'narr',text:'眼下　'+v.scene});
    }
    c.lastScene=v.scene;
    ctx.cast=v.cast;ctx.who=Object.values(v.cast)[0]||(k===4?'':ruler);
    ctx.opening=[prev(k-1)?.memory?.result||prev(k-1)?.ending,v.scene].filter(Boolean).join('　');
    if(v.path?.direction){
      const f=v.file;
      if(f.done){ctx.opening=v.path.direction;return ctx}
      ctx.opening=['「'+f.title+'」尚待裁决。',f.record?.递状人&&'递状人：'+f.record.递状人,
        '已核凭据：'+(f.evidence.join('、')||'暂无'), '已获援助：'+(f.record?.援助.join('、')||'暂无')].filter(Boolean).join('　');
    }
    return ctx;
  }
  function chapterJudge(s,ruler,sc,archiveOnly=false){
    const queen=occupyingQueen(s);
    // 旧档只剩结案快照时无法核实中宫是否涉案，交御前核收。
    if(!archiveOnly&&queen&&consorts(s).includes(queen)&&!caseParticipant(s,sc,queen))return queen;
    if(ruler&&isEmperorInSave(s,ruler)&&mlFanActiveOf(s,ruler,s.npcs?.[ruler])&&!caseParticipant(s,sc,ruler))return ruler;
    return '';
  }
  function cloudView(s,ctx){
    const {c,k,ruler}=ctx,b=book(s),past=i=>b.chapters[i]?.facts||{};
    const {low,high:h,other,enemy}=c.roles,alive=id=>consorts(s).includes(id);
    const lowHere=alive(low),enemyHere=alive(enemy),here=alive(h);
    const ally=here&&eligibleAllies(s).includes(h),pact=past(3).pledge;
    const loyal=ally&&(pact==='作证'||pact==='递保书'&&k<=5)&&!past(6).split&&!past(9).split;
    const witness=loyal&&past(6).witness,authority=auditAuthority(s);
    const absent=h&&!here,hostile=here&&trust(s,h)<0;
    const rankOK=mlRankNow(s)>=rankScoreOf('妃')&&!fanHostileFactions(s).length;
    const cases=caseRows(s),linked=c.caseId||past(4).caseId;
    const live=cases.find(x=>x.id===linked);
    const path=k===4?appealPath(s,c,live):null;
    const file=path?path.file:caseView(live,s)||c.snapshot||past(4).file;
    const recent=cases.filter(x=>x.id!==linked&&(!x.done||x.resolvedTurn>=(b.chapters[k-1]?.beganTurn??s.turn))).map(x=>caseView(x,s));
    const proof=!!(file?.done&&file.evidence?.length||past(6).checked||past(7).verified);
    const judge=k===4?chapterJudge(s,ruler,live,!!linked&&!live):k===1?chapterJudge(s,ruler):'';
    const cast={},options=[];
    const add=(id,label,result,facts={},when=true)=>{if(when)options.push({id,label,result,facts})};
    const offer=(role,id)=>{if(alive(id))cast[role]=id};
    const prior=b.chapters[k-1],thread=path?path.goal:prior?.memory?.pending||prior?.ending;
    let scene=scroll[k-1].opening,pending=scroll[k]?.goal||'';
    const duty=enemyHere&&s.npcs[enemy].lifeArc?.office;
    const clerk=duty&&/当值|轮值|领物|份例|核查|发放/.test(duty)?duty:'';
    const knownLoss=past(4).lost||file?.result==='lose'||past(4).unresolved;
    const canHold=!courtInExile(s)&&!courtDetained(s)&&!officeUnderReview(s)&&
      !(s.schemes||[]).some(x=>!x.done&&x.supply?.penalty);
    const strength=rankOK&&canHold&&(loyal||proof||file?.result==='win'||!!authority);
    switch(k){
      case 1:{
        if(lowHere)offer('low',low);
        cast.judge=judge;
        const fit=lowHere&&!high(s,low)&&trust(s,low)>=threshold;
        if(!fit)scene='席签还在。原先候席的人如今已不宜照旧入座，只余这张空席待处置。';
        const harmed=enemyHere&&s.feastOffice?.holder===enemy?enemy:null;
        add('press','当面争回原席','上首命人翻正座签，她坐回原处。原拟补席的人没能入席。',{seat:'原席',help:low,harmed,advocate:'主控'},fit);
        add('move','请她坐我身边','你让出半席，她挨着你坐下，递话须先经过你。',{seat:'同席',help:low,advocate:'主控'},fit);
        add('judge','呈请上首裁定',fit?'上首在后排添了座，隔着两桌才看得见御前。':'上首命人收回空签。',{seat:fit?'后排':'撤席',help:fit?low:null,advocate:judge});
        add('private','帘外另作安顿','你把一份席面留在帘外，殿内并未添座。',{seat:'未入席',help:fit?low:null,advocate:'主控'});
        pending='值房要重排领物递话的班次。';break;
      }
      case 2:{
        offer('high',h);offer('low',low);
        if(lowHere)scene=name(s,low)+'拿着值房的改差单来找你。换下的是替她传话、领物的经手人。'+(here?name(s,h)+'也在场。':'');
        const old=cases.findLast(x=>x.response?.kind==='duty');
        const known=old?.response.identified&&old.response.evidence?.length;
        scene+=(lowHere&&past(1).help?'受你照拂的'+name(s,low)+'如今得自己跑一趟。':'新旧班次须重新交接。')+
          (clerk?'现任'+clerk+'要收拢经手的人。':'新班要将两处领物合在一路，是否另有用心尚不清楚。');
        add('list','对看两班名册',old?'名册牵着私换当值的案子，仍照原卷查办。':'两班同时轮换，日子合旧例，未见单独撤差的凭据。',{caseId:old?.id,regular:!old});
        add('appeal','附证申复','你将异议附回原卷，等值房照卷办理。',{caseId:old?.id},!!known&&!old.done);
        add('relay','托熟人递话','她答应代递一回，旧班没有调回。',{relay:h},here&&trust(s,h)>=threshold&&high(s,h));
        add('book','改走交接簿','另立一页签领，领物须留下手押。',{register:true});
        pending='两班都想找人出面保结。';break;
      }
      case 3:{
        if(here)scene=name(s,h)+'将两份保结放到你面前。一份保住递话的人，一份要你替另一班当值的人担下错漏。';
        offer('high',h);offer('other',other);
        if(!ally)scene+='原先约你的人如今担不起这桩差事。';
        add('join','互保两班','你为轮值具结，她许下有争议时出面作证。',{assignment:{who:h},pledge:'作证'},ally);
        add('once','只担这一次','你只核当日名单，她只答应在御前递一次保书。',{assignment:{who:h},pledge:'递保书'},ally);
        add('other','另请同系具结','另一位同系接下联署，原议作罢。',{assignment:{who:other},pledge:'作证'},eligibleAllies(s).includes(other));
        add('no','各自担责','保结分开收存，往后各自答辩。',{split:true});break;
      }
      case 4:{
        if(!judge){
          pending='眼下无人可主持核收，待有合适的人选再回绘卷。';
          if(file)path.direction=pending;
          scene=pending;
          break;
        }
        cast.judge=judge;
        scene=name(s,judge)+'当面听取陈情。'+scene;
        if(path.missing){
          scene='掌卷人按卷号查了两遍，收录里没有那一卷。';
          add('lost','注明缺卷','原卷已不可查，未作定罪。',{caseId:linked,unresolved:true});
          break;
        }
        if(file&&!file.done){pending=path.direction;break}
        if(file)add('receipt','核收原案裁决',file.verdict,{file,caseId:linked,lost:file.result==='lose'});
        else{
          add('explain','当面交清保结','轮值照旧，御前准你列席交割。',{explained:true},path.explain);
          add('yield','撤回干预','你退回保结，交割时须另具担保。',{lost:true});
        }
        break;
      }
      case 5:{
        cast.ruler=ruler;scene='皇帝召你到御案前。'+scene;
        const backed=!knownLoss||proof||loyal;
        scene+=knownLoss?'上回未能自明，若无人担保，便须逐笔呈报。':'';
        if(loyal)scene+=pact==='递保书'?name(s,h)+'应下的保书送到了。':name(s,h)+'愿为这次交割具结。';
        add('own','独领核查','御前交出核查印，旧班交还副册，今后由你复核。',{office:'自行裁定'},canHold&&backed);
        add('joint','两人联署','你与同系共领副册，撤差须两人联署。',{office:'盟友分担',support:h},canHold&&loyal&&pact==='作证');
        add('bond','具结逐笔呈报','你以逐笔上呈为条件领下副册，裁断仍归御前。',{office:'御前裁定',debt:true},canHold);
        add('pass','暂不领印','印留御前，旧班照旧当值。',{office:null});
        pending='交割单里有一笔领讫的冬衣。';break;
      }
      case 6:{
        offer('high',h);
        if(here)scene=name(s,h)+'与你在库门相对。'+scene;
        const candid=loyal&&trust(s,h)>=BOND_GATE.factionAlliance;
        scene+=authority?'你手里的核查册也有同样的押记。':'值房只送来抄件，正册仍留御前。';
        scene+=absent?'故人已退场，保结还在，同系却无人肯认这一笔。':hostile?'旧日同伴退回保结，当面拒绝担责。':candid?'她先把押记指给你看，请你连她的人一同查。':loyal?'她想先保住经手人，不肯在押记上具名。':ally&&pact==='递保书'?'当日只约定递一封保书，今日须另寻人证。':'值房将无人认领的旧单送了回来。';
        add('check',authority?'核押查库':'请值房核押','封绳未拆，押记却早了一日。能确认先签后发，尚不能认定是谁授意。',{checked:true,witness:candid});
        add('shield','先护经手人','你压下追问，代为担保，错单仍在。',{debt:true,witness:candid},loyal);
        add('wait','封存待查','冬衣另封，等有人交回存根。',{sealed:true});
        add('split','退回保结','你把责任退回原班，联署就此中止。',{split:true},!!h);break;
      }
      case 7:{
        const trader=alive(c.roles.trader)&&(c.roles.trader!==enemy||trust(s,enemy)<0)?c.roles.trader:null;
        offer('opponent',trader);
        scene+=trader?name(s,trader)+'拿着半张存根，想换一次免于追问。':'没有人来换条件，只有封包可供覆验。';
        add('deal','免问来路','收下半张存根，欠下不追问来路的承诺。',{trader,debt:true,verified:!!past(6).checked},!!trader);
        add('verify','独验纸缝',past(6).checked||past(6).sealed?'纸缝相合，确是同一包。存根只证明发放有误。':'封包已经转手，凭纸角不能断定经手人。',{verified:!!(past(6).checked||past(6).sealed)});
        add('divide','请同系分头具结','两份供述分开收存，没人再肯替递刀人担保。',{divided:true},!!trader&&!!(s.factions||[]).find(f=>!f.defunct&&f.leader===trader&&f.members?.some(id=>id!==trader&&alive(id))));
        add('no','不受私证','存根未收入，照原有凭据办。',{});break;
      }
      case 8:{
        if(witness){offer('high',h);scene+=name(s,h)+'站到了阶前。'}
        if(clerk){offer('opponent',enemy);scene+=name(s,enemy)+'也带着旧册赶到。'}
        if(past(7).trader&&active(s,past(7).trader)&&past(7).debt)scene+='交出存根的人请你守约，不要当众追问来路。';
        if(past(7).divided)scene+='两份具结各执一词，须分开核对。';
        if(past(6).debt)scene+='上回你作的保如今成了阶下人追问的凭据。';
        scene+=(witness?'联署人当众指出早签的日期。':'无人肯在阶下具结。')+(clerk?'掌差者坚持按旧册发放。':'');
        add('send','凭证重发','核过封包，缺衣者当场领回，错签另存待议。',{rescued:true},!!authority&&!!(past(6).checked||past(7).verified));
        add('help','联署领衣','证人领人核押，衣物发下，今后须会同复核。',{rescued:true,office:authority?'盟友分担':undefined,support:h},!!witness);
        add('stop','撤席清点','宴席中止，名册移交御前，原班暂失核发之权。阶下有人质疑你的安排。',{office:null,crisis:true});break;
      }
      case 9:{
        cast.ruler=ruler;scene='皇帝召你到御案前。'+scene+(loyal?'保结上还留着'+name(s,h)+'的名字。':'');
        add('pass',authority?'交权求稳':'请御前接管',authority?'你交还核查权，日后由御前派人经手。':'核查权仍留御前，原班重排。',{office:null});
        add('cut','撤去联署','联署撤下，错签交查，你独自担起核查。',{office:'自行裁定',split:true},!!(strength&&loyal&&past(6).checked));
        add('share','分担经手','御前准两人共核，往后不得独断。',{office:'盟友分担',support:h},canHold&&loyal);
        add('bear','自担错漏','御前留你经手，逐笔备查。',{office:'御前裁定',debt:true},strength);
        break;
      }
      case 10:{
        cast.ruler=ruler;scene='皇帝召你到御案前。'+scene;
        scene+=(loyal?name(s,h)+'请你留下联署的位置。':'联署一栏空着。')+(enemyHere&&trust(s,enemy)<0?name(s,enemy)+'递来免究的呈文。':'');
        add('sole','独掌复核','独掌。你收起核查印，错单须经你复核，未明之事仍不追罪。',{office:'自行裁定'},!!(authority&&strength&&past(8).rescued&&loyal&&!past(7).debt));
        add('share','分权共治','共治。两处各存一册，往后联署才可撤差。',{office:'盟友分担',support:h},!!(authority&&loyal&&canHold));
        add('return',authority?'主动归权':'确认归权',authority?'归权。交割单填上御前二字，核查印不再留在你手里。':'归权。你确认今后核查仍由御前经手。',{office:null});
        add('recover','凭联署复职','共治。新保书获准，两人重领副册，互相复核。',{office:'盟友分担',support:h},!authority&&loyal&&!!proof&&canHold&&rankOK&&c.deferred<s.turn);
        add('alone','保位止争','旧盟已散。你保留现有位份，往后的局面还可另行经营。',{fracture:true},!loyal&&rankOK);
        add('later','暂缓朝议','保留现状，待局势有变再议。',{pause:true},c.deferred!==s.turn);
      }
    }
    if(k===4&&file&&judge)scene=name(s,judge)+'面前的案上摊开的是「'+file.title+'」原卷。'+
      (file.done?file.verdict:'查核仍未完结。');
    const condition=k<4?'':absent?'旧盟友已退场':hostile?'旧盟友交恶':h&&!ally&&k>3?'旧约无人履行':loyal?'同系仍在':'';
    const cue=[path?.goal||ctx.goal,path?.direction&&'暂离本章。'+path.direction,condition,path?.file?.done&&file.verdict].filter(Boolean).join('　');
    return {scene,thread,pending,options,cast,condition,file,recent,cue,authority,loyal,path};
  }
  // 一份当前事实同时供开场、接话和收章使用。只给在场人分配台词，不把案卷的幕后人当作证人。
  function cloudScene(s,ctx,v,lines){
    const {cast,file}=v,k=ctx.k;
    const who=id=>id===ctx.ruler?'皇帝':name(s,id);
    const low=who(cast.low),high=who(cast.high),other=who(cast.opponent);
    const authority=who(cast.judge||cast.ruler);
    const seated=v.options.some(a=>a.id==='press');
    const owner=seated?low:'';
    const ally=cast.high&&v.loyal;
    const offer=v.options.find(a=>a.id==='join');
    const brief=(subject,object,handler,unknown,pressure,steps)=>({subject,object,handler,unknown,pressure,steps});
    const scene=[
      ()=>brief(owner||'待收回的空席',owner?owner+'本人的席签，原座被撤，她尚在帘外':'撤下的空签',
        '引座宫人照册挡人，'+authority+'掌席次裁定','谁让人撤签、为何撤签均无实证','入不得席，便失了向御前递话的机会。',
        owner?['引座宫人把托盘转过来，签上写的正是'+owner+'。她伸手去接，那人却把托盘往后一收。',owner+'指着帘里的空处，低声道：「那原是我的座。我才到了门口，就说不能进了。」','引座宫人被问到吩咐从何而来，只肯让人看眼下的座次，不肯指认谁改过。',authority+'望向帘外，命引座的人先把那张撤下的签捧来。']:
          ['引座人托着空签，请示要不要收回。','帘内的席面已经摆好，缺的那一席仍空着。']),
      ()=>brief(low||'原班领物人','值房给原班的改差单'+(low?'，被换的是替'+low+'领物递话的人':''),
        '值房掌班次'+(high?'，'+high+'可陈情，不能私改名册':''),'是否有人借调班报复，不能由换人推出',
        '如今谁能把话送进去？',
        ['值房把改差单推出来，旧班的名字已经划掉，新班却还不肯接手递话。','经手人指着交班那一行，只肯认换了人，不肯认有人指使。','值房问要查哪一班。若只看一页，便分不清是照例轮换还是单撤一人。']),
      ()=>brief(high||'递交保结的当值人','两张保结，一张保递话人，一张担轮值错漏','具名者只能担自己的保结','尚未应允的互保不生效',
        offer?high+'要你先保另一班，才肯为递话的人出面。':'无人能照原议担保，须另议责任。',
        [offer?high+'按住保结的一角，先问若轮值有误，谁去值房答话。':'两张保结上都还缺一个名字。','经手人把两张纸分开，问保的是这一回，还是往后的轮值也算。','案前只留了一支笔。轮到出面作证时，口头的交情抵不了具名。']),
      ()=>v.path.missing?brief('掌卷人查不到旧卷','留存的卷号',authority+'只核对缺卷记录','案情和判词均无从核实',
        '卷号还在，原件却不在。不能拿旁案抵数。',['值房核过卷号，原件不在。','原卷不在，不能补写证词。','掌卷人留下空栏，只等注明所缺。']):
        brief('你被问及干预宫务',file?file.title+'原卷':'先前过问人手的保结',file?authority+'核看，照原卷办理':authority+'只听当面陈情，本场没有案卷','未明的递状者、未验过的证据不得指认',
        file?.done?'决定已经落在原卷上，今日只核收。':'过问人手与私换当值，须分开答复。',
        [file?'值房依卷号把原卷呈上，案头并未另起一份。':'值房将先前人手的安排逐条念来，请你说明过问的缘由。',file?.evidence?.length?'经办人只念已入卷的「'+file.evidence.join('、')+'」。':'经办人将可核的记载与道听途说分开，不肯把传闻当证词。',file?.done?'掌卷人指向末页，只待核对原批。':'值房只问当日过手的名册，换班一事还须另说。']),
      ()=>brief('你与待交割的旧班','份例核查印和副册',authority+'定交割，核查不等于册封','尚未交割，不能预授职掌',
        '拿到副册，是否也能独自撤差？',['旧班捧着印匣跪下，却不肯先松手。','皇帝将副册放在印匣旁，问若查出错漏，由谁担责。','内侍把交割单展开，领册与裁断各占一栏。']),
      ()=>brief(high||'原班经手人','已押领讫却仍在库里的冬衣',v.authority?'你现掌核查，权限为'+v.authority:'值房保管正册，你只能请核','谁授意、是否故意、是否背叛均未查明',
        '查自己人，还是先护下经手的这一班？',['库门开了一线，领讫单边上却还搁着那包冬衣。',ally?high+'看了一眼保结，手指停在经手那一栏。':'值房把旧保结摊平，在场无人替原班签押。','值房催着交回单子，若要再查，这一包须先留下。']),
      ()=>brief(other||'持封包查问的你','封口残纸'+(other?'与'+other+'持有的半张存根':''),'值房覆核，递证者无权定罪','纸缝即便相合也不能指认幕后人',
        other?'要看存根，是否就得答应不问来路？':'无人递证，只能依留存的封包查验。',[other?other+'把纸角摊在掌心，听见问起出处，又合拢了手。':'封口残纸薄得透光，只有断口还辨得清。','经手人提醒，辨得出一只包，也未必辨得出哪只手。','案上腾出一块干净地方，等着覆验，或将私证退回。']),
      ()=>brief('阶下未领到冬衣的人','领讫名册与空托盘',v.authority?'你按现有核查权处置':'值房经手，你可请人作证或请御前接管','短发不等于侵吞',
        '若按旧册散席，阶下的人今日仍领不到衣裳。',['领头的人把空盘举过头顶，报了自己的名字。',high?high+'上前一步，要求把押记和交衣的日子分开念。':'掌册人照着领讫一栏往下念，阶下却没人肯应。',other?other+'仍按住旧册，要听凭什么再发一回。':'席上渐渐静下来，只听见托盘碰在石阶上。']),
      ()=>brief('你与领衣簿上的经手人','经手与担责两栏',authority+'定去留','查错不等于坐实同谋',
        '保住差事和保住同伴未必能两全。',['内侍将领衣簿呈上，皇帝却先翻到末页。','皇帝指着担责一栏问：「若下回再错，朕问谁？」','经手一栏还压在镇纸下，担责一栏先推到了你面前。']),
      ()=>brief('你与仍有利害的各方','核查印和交割单',authority+'听取最后陈情','旧怨不能代替罪证，未联署不算共治',
        '谁可以复核，谁能驳回，须当面说清。',['内侍将交割单举到御前，等着填上领印的人。',v.loyal?'联署的请求仍压在案边，皇帝问是否留出第二处签押。':'联署一栏还空着，无人能替旧日同伴落笔。','皇帝没有催促，只把最后一页翻回复核的条目。'])
    ][k-1]();
    const next=lines.filter(l=>l.who==='me').length;
    const steps=scene.steps;
    const step=steps[next]||steps.slice().reverse().find(t=>!lines.some(l=>l.text===t));
    const title=k===1&&owner?owner+'已梳妆停当，却被引座宫人拦在帘外。她本人的席签压在托盘底下，原座已撤。'+authority+'在上首听事。':v.scene;
    const present=Object.entries(cast).map(([role,id])=>({role,id,称谓:who(id),位份:id===ctx.ruler?'皇帝':s.npcs[id]?.rank,
      身份:({low:k===1?'遭撤席的本人，非替主控看签':'受调班影响者',high:({2:'可请托的熟人',3:'提出条件的同系',6:'旧约当事人',8:'在场证人'})[k],judge:'主持',ruler:'御前裁决者',other:'另一名可具结者',opponent:k===7?'持证求交易者':'坚持照旧册的掌差者'})[role],
      职掌:s.npcs[id]?.lifeArc?.office,态度:trust(s,id)<0?'交恶':role==='high'?v.condition:''}));
    return {...scene,title,present,step,owner,authority,low,high,other,docket:v.path?.file};
  }

  // 每项行动有自己的问答和可见实作。下列经过同时是断网、刷新时的完整回看底本。
  function cloudProcess(ctx,v,a,b){
    const {low,high,other,authority}=b;
    const person=low||'原班',judge=authority||'御前';
    const moves=[
      {
        press:['你叫引座人把撤下的签翻给席间人看，问原席既在，何以不让人进门。','引座人支吾着指向等候补席的人。'+judge+'听罢，命他把签送回原处。'],
        move:['你把自己的杯盏往里挪，腾出半张席。','引座人迟疑着说一签只认一席。你请他看清，既未多占席位，也未另添座次，他这才掀帘。'],
        judge:['你让引座人连盘捧到'+judge+'面前，请上首验签，问这席究竟该归谁。',
          a.facts.help?'引座人回说前排已排定。'+judge+'问：「后头可还容得下一席？」听说有空，便命人添案。'+person+'这才跟着引座人入帘。':judge+'问过眼下名册，命人把无人领用的签收回匣中。'],
        private:['你不惊动席上，先请引座人缓一缓收盘。','引座人不肯另添名目，便依你所请，分出一份菜，端到帘外的小案上。']
      },
      {
        list:['你请值房把前后两班的名册并排摊开，先找替'+person+'领物的那一行，再往上下各看一行。',
          a.facts.regular?'管事起初只肯说循例。你追问旧例在哪一页，他才翻回前一轮。两边换班的日子一一对上，旁人的名字也跟着换了。':'管事翻到争议那一行，认出原案的记载，忙取来卷号与你核对。你让他把这一页留在原卷里。'],
        appeal:['你将异议和已核过的证据一并递到值房。','掌卷人问是否另立新状。你指给他看原来的卷号，他便将异议附在旧页后。'],
        relay:['你把新旧班次的难处讲给'+high+'听，请她代递一回。',high+'先问往后是否也归她管。说清只此一回，她才接过话头，没让值房改名册。'],
        book:['你请值房在交接处添一页，先写清谁领、谁交。','管事怕日后说不清，问光写名字可作得准。你让他再留一格，交接两头都得落押。']
      },
      {
        join:['你在轮值那一张具了名，却把递话人的保结留在案上。',high+'问你可敢担错。你把签名推到她眼前，她也当面落笔，约定遇事到场作证。'],
        once:['你折起往后几班的名单，只把今日这一页摊开。',high+'重读一遍，划去长保二字，把应下的保书另折一封。'],
        other:['你将原议搁下，请另一位同系核看两份保结。','对方逐行看过，另署自己的名字，原先那张未成的约便退了回去。'],
        no:['你将两纸保结推开，各留一份。','经手人问日后出了争执可还要两边同来。你让他分开归档，谁经手，便向谁问话。']
      },
      {
        receipt:['你请掌卷人先读原案，再照卷号核对末页的裁决。',judge+'只听他读完原批，便将卷宗合上。经手人照旧批交割，不再另议赏罚。'],
        explain:['你请将当时过问轮值的缘由和凭据一道呈上。',judge+'问清递话与换人是否一事，命值房仍照现班当差。'],
        yield:['你把先前过问轮值的保结交回，问还许不许列席交割。',judge+'没有立即点头，只命人在交割单边上注明须有担保。'],
        lost:['你请掌卷人核对卷号，他翻遍收录也找不到原件。',judge+'让他注明所缺，空着裁决一栏。']
      },
      {
        own:['你指着交割单，请把复核和裁断一并交给你。','皇帝问过旧班还有何事未清，才命他们放开印匣，将副册一并移交。'],
        joint:['你请留两处押记，凡要撤差，必先两边核过。','皇帝追问一人不肯签时怎么办。听明白单签不算，才准按两处交割。'],
        bond:['你将领册和裁断分开，愿逐笔具结上呈。','皇帝扣下裁断一栏，只许你领回副册。内侍把每笔待呈的位置逐一标出。'],
        pass:['你将印匣往案心推回去，未在领印处签名。','皇帝示意旧班接回差事，内侍当面合上印匣。']
      },
      {
        check:['你请经手人先别拆封，把绳结转过来，与领讫的日子相对。','经手人急着辩说衣裳并未短少。再问为何未拆先签，他看着相差一日的押记，答不上来。'],
        shield:['你拦住追问，请暂缓传经手人。','值房要一位担得起这句话的人。你留下自己的保结，那张错单仍压在册里。'],
        wait:['你让值房暂且收起领讫单，把冬衣单独搁开。','管库人要拆封清点，你叫他先留住断口，等存根来了再对。'],
        split:['你将旧保结退回原班，要求各人认自己的押。','值房问联署还作不作数。你将两张纸分开，退去了另一处签押。']
      },
      {
        deal:['你伸出手，答应只验纸，不追问纸从何来。',other+'等你把条件说完，才松开手指。半张存根落在封包边上。'],
        verify:['你请值房取出留存的封纸，迎着光细看断口。',a.facts.verified?'两道断纹贴到一起，管库人认了封包，却说单凭这条缝认不出谁先落押。':'纸角已不在原处。经手人摇头，谁也不肯凭这点残纸认下整件事。'],
        divide:['你请递话的两边隔开各写一份，免得互相提点。','两纸收上来，谁也不肯替另一人具结。你命值房分开收好。'],
        no:['你让值房只摊出原有的凭据。',other?other+'见换不到一句免究，收回存根。':'桌边留着放存根的空处，掌卷人照旧把封包收好。']
      },
      {
        send:['你拦下散席的人，请掌册者当众对清错签和封包。','掌册者怕重发一回，直到核出那笔领讫有误，才一件件交到阶下人手中。'],
        help:['你请证人走到阶前，当众指出押记的先后。',high+'把两处日期读给掌册人听。两人逐名核过，空盘上终于叠起了冬衣。'],
        stop:['你叫人撤下席面，把空盘留在阶前逐一清点。','掌册人追问凭什么停发。你请他把旧册一并呈上，等御前重核，席间的议论已压不住了。']
      },
      {
        pass:['你把领衣簿合上，请御前另行安排经手。','皇帝问清还有谁领着副册，便让内侍收齐名目，交回御前。'],
        cut:['你呈上查过的错押，请分开追查，不再联署。','皇帝询问谁接下核查。你认下这份差事，他才命人划去联署一栏，另查错签。'],
        share:['你在经手栏旁另留一行，请共同具结。','皇帝问谁可独断。你将两处印格并排呈上，他命人注明缺一不可。'],
        bear:['你先在担责处落笔，才请继续经手。','皇帝拿笔点着那行名字，命每一笔都备下可查的底册。']
      },
      {
        sole:['你将复核一栏移到自己名下，请未查明的事仍留待核。','皇帝问日后谁来驳回错单。你当面接过印匣，内侍将复核一栏单列。'],
        share:['你请将副册分存两处，不让一处独断。','皇帝遣人对读两份交割单，直到两边条目相合，才准各留一册。'],
        return:['你将领印一栏空着，请把核查留在御前。','皇帝看了你片刻，叫内侍将印匣收回案后，不再催你签名。'],
        recover:['你把新保书呈在旧单上，请复核两处联署。','皇帝逐项问过旧日的错漏，才命重发副册，两边各存一份。'],
        alone:['你收回那份无人联署的请求，保留下已经办妥的交割。','皇帝命内侍依现状录下，案头没再添上第二个人的名字。'],
        later:['你请将交割单暂留御前，容日后再议。','皇帝搁下笔，内侍将未填的那一页夹回原册。']
      }
    ][ctx.k-1][a.id];
    return moves;
  }
  // 只认在场存档键或全档唯一的当前称谓。不同来源的署名不能互相覆盖。
  function cloudActor(s,ctx,b,value){
    if(typeof value!=='string'||!value.trim())return '';
    const token=value.trim(),ids=new Set(b.present.map(x=>x.id));
    if(token===s.protagonist.name)return '';
    if(ids.has(token))return token;
    const candidates=new Set([...Object.keys(s.npcs||{}),ctx.ruler].filter(id=>id&&
      (id===token||(id===ctx.ruler?'皇帝':name(s,id))===token||s.npcs?.[id]?.realName===token)));
    const [id]=candidates;
    return candidates.size===1&&ids.has(id)&&!storyExitAliases(s).has(token)?id:'';
  }
  function cloudAddress(b,lines){
    const question=lines.at(-1)?.who==='me'?lines.at(-1).text:'';
    const people=b.present.filter(x=>[x.id,x.称谓].some(t=>t&&question.trimStart().startsWith(t)));
    const ids=new Set(people.map(x=>x.id));
    return ids.size===1?people[0].id:null;
  }
  // 每轮重新取现称。存档键只用于署名，章内的分工不代替人物身份。
  function courtPlayer(s){
    const {rank,epithet}=protagonistRankParts(s),姓名=s.protagonist.name;
    return {姓名,身份:rankTitleOf(rank)==='皇后'?'中宫':'后宫妃嫔',位份:courtLabel(rank,'',s),现称:consortTitleOf(姓名,rank,epithet,s),宫人当面称:consortHonorific(rank)};
  }
  function courtSpeaker(s,id){
    const n=s.npcs?.[id],emperor=isEmperorInSave(s,id),servant=n?.servant;
    const a=s===state?sceneAddress(id,{currentRankOnly:true}):null;
    const relation=layoutRelation(s,id);
    const emperorTie=emperor&&s===state?empTier():null;
    const self=emperor?'朕':/太后/.test(n?.rank)?'哀家':servant&&s===state?sceneServantSelf(id):a?.对方自称;
    return {宫中身份:emperor?'皇帝':servant?'宫人':isConsortNpc(id,n)?'妃嫔':n?.rank||'在册人物',
      位份:emperor?'皇帝':courtLabel(n?.rank,id,s)||servant?.job||'宫人',
      当面称主控:a?.callMe,本人自称:self,主控称其:a?.iCall,主控对其自称:a?.mySelf,
      交情:emperorTie?[emperorTie.attitude,emperorTie.stage].join('，'):s===state?relTier(relation.key).label:relation.value,
      派系:(s.factions||[]).filter(f=>!f.defunct&&(f.leader===id||f.members?.includes(id))).map(f=>[f.name,f.attitude])};
  }
  const courtesy='按可出场表中本人的当面称呼和自称说话，交情只影响语气。人前用现称，存档键仅供署名。';
  function cloudPrompt(s,ctx,v,b,lines,locked){
    const asked=locked?null:cloudAddress(b,lines);
    const people=b.present.map(x=>({...x,...courtSpeaker(s,x.id)}));
    const archive=b.docket?.done?'本场只核收原批，主持人只问卷号、已入卷材料或核对步骤，不复述处分、授权或人员去留，不传旨、不重判。谈原案时可称「原卷」「递状人」，引用姓名及证据时沿用案卷中的可引用事实或可提及材料原词。案内人不因此到场，不替他们说话、行动或追加证词。':'';

    const speaker=locked?locked.回应人:asked||b.present.find(x=>x.称谓===b.subject)?.id||b.present[0]?.id;
    const req=speaker?{type:'say',who:speaker,text:'此人亲口说的一句话'}:{type:'narr',text:'眼前可见的动作'};
    if(locked){
      const shape=speaker?{who:speaker,say:'一句顾虑或追问'}:{narr:'经手动作'};
      return archive+'【行动已锁定】你只扮演回应人。玩家起手已发生，实际应对和确定后果由游戏稍后展示。此刻只可依据眼前物件和本人利害提出一个具体问题或顾虑，至多四十字。对主控直接用你、您或合乎位份的当面称呼。不得替人作证、宣布允否、推定原因或叙述后续结果。仅输出一个 JSON，不加解释、括号或引号内的转述。格式 '+JSON.stringify(shape)+'\n'+JSON.stringify({
        可出场:people.filter(x=>x.id===speaker),在场不发言:people.filter(x=>x.id!==speaker),章:ctx.title,当事人:b.subject,物件归属:b.object,未知:b.unknown,权限:b.handler,
        同盟:v.condition,已知案卷:v.path?.file,已定行动:locked});
    }
    const task=
      '【交涉中】开场从切身处境提出请求。已有玩家问话时先直接回答，点名谁就由谁答。只能说自己目睹的事，未知就坦言不知。不得执行玩家提议或替任何人作决定。'+
      '只返回 JSON，结构为 '+JSON.stringify({narrative:'',scene:{state:'ongoing',parts:[req]}})+
      (speaker?'。who 照抄存档 id。只写本人台词，不用引号，不加说话人的名字。可另附同一人一段 act 动作，动作只写可见举止，不含对白或内心话。台词与动作合计不超过 80 字。':'。没有回应人，只写眼前的经手过程。');
    return archive+task+'只写现场所见，退场者、台下人和幕后人不出场。谁的物件、谁受损、谁经手不可互换。未知处明确不知道。不得替玩家回答、添加证据或改变人事。\n'+JSON.stringify({
      可出场:people,分工:v.cast,本轮问话:!locked&&lines.at(-1)?.who==="me"?lines.at(-1).text:undefined,点名:asked,章:ctx.title,眼前:b.title,当事人:b.subject,物件归属:b.object,权限:b.handler,所求:v.path?.goal||ctx.goal,利害:b.pressure,未知:b.unknown,
      交涉阶段:locked?undefined:(inquiry(s,ctx).cue||"等候决定"),本轮进展:locked?undefined:b.step,已定行动:locked,旧事:Object.entries(book(s).chapters).filter(([i,c])=>i<ctx.k&&c.done).map(([章,c])=>({章,决定:c.memory?.choice,结果:c.memory?.result||c.ending})),未了:v.thread,
      已知案卷:v.file,同期:v.recent,同盟:v.condition,实际核查:v.authority,可商议:locked?undefined:v.options.map(a=>a.label),
      实录:lines.slice(-10).map(({who,name,text})=>({who,name,text}))});
  }
  // 人物、物件和裁定均与当前阵容比对。模型只能填过程，不能让第三人代答或改写承诺。
  // 只转换绘卷的展示字段。不能用日常的猜人、换角、删段逻辑修补署名。
  const kinds=new Map([
    ['say','say dialog dialogue npc speech character char 台词 对白'],
    ['act','act action gesture manner 动作 神态 举止'],
    ['narr','narr narration narrative narrator 旁白 叙述']
  ].flatMap(([type,aliases])=>aliases.split(' ').map(key=>[key,type])));
  const words=['text','content','line','dialogue','dialog','speech','words','utterance'];
  // 话里夹的括号可能是动作，也可能是人物的原话。按句和直引号拆开后仍逐段验身份。
  function cloudBeats(kind,text){
    if(kind==='narr')return [{type:kind,text}];
    const initial=kind==='say'&&Game.splitNpcAction(text)||[{type:kind,text}];
    const beats=[];
    const push=(type,value)=>{
      const t=value.trim();
      if(t&&!/^[，。！？、：；…\s]+$/.test(t))beats.push({type,text:t});
    };
    for(const beat of initial){
      if(beat.type==='say'){push('say',beat.text);continue}
      const body=beat.text.replace(/^[（(]([\s\S]*)[）)]$/,'$1');
      // 只有明确以本人身份开口的部分才归入对白。转述他人不能改换说话人。
      for(const clause of body.split(/(?<=[。！？!?；])(?=[^」”』！？!?])/)){
        const direct=clause.match(/^(.*?)(?:低声|轻声|小声|迟疑地)?(?:问道|说道|答道|回道|道|说|问)?[：:]?[「“『]([^」”』]+)[」”』][。！？]?$/);
        const self=/(?:^|[，：、,]\s*)(?=(?:我|臣妾|妾身|嫔妾|本宫|朕|奴婢|奴才|妾|(?:小主|娘娘|陛下)[，！、]))/;
        const question=t=>/[？?]$/.test(t.trim());
        if(direct&&(self.test(direct[2])||question(direct[2]))&&!/(?:听|传|转述|学着|复述|有人|旁人|人家|记得)/.test(direct[1])){
          push('act',direct[1]);push('say',direct[2]);continue;
        }
        if(question(clause)&&!/[「」『』“”"]/.test(clause)){
          // 带显式说话边界的动作留在动作栏。没有标明动作的完整问句直接作台词。
          const boundary=clause.match(/^(.+?)(?:[：:]|[，,](?=你|您|谁|何|怎|哪|可|能|是否|为何))(.+[？?])$/);
          if(boundary&&!self.test(boundary[1])){
            push('act',boundary[1]);push('say',boundary[2]);
          }else push('say',clause);
          continue;
        }
        const m=clause.match(self);
        if(!m){push('act',clause);continue}
        push('act',clause.slice(0,m.index));
        push('say',clause.slice(m.index+m[0].length));
      }
    }
    return beats;
  }
  // 只消去否定范围内的见闻动词，保留宾语、转折后的断言和所有越权检查。
  function cloudClaim(text){
    return text.split(/([，,。；;！？?!])/).map(part=>part
      .replace(/(?:不知|不清楚|没听清|未看清|不晓得)(?:究竟|到底)?是?(?:谁|何人)(?:亲口)?(?:吩咐|下令)的?$/,'不知来源')
      .replace(/(未曾|并未|从未|不曾|没有|未能|没能|不敢|没|未)(?:曾|能|得以)?(?:亲眼看见|亲耳听见|听见|看见|瞧见|证实|查明|坐实)/g,'未见')
      .replace(/(?:可曾|是否|有没有|能否|可有)(?:亲眼看见|亲耳听见|证实|查明|坐实)/g,'可知')
    ).join('');
  }
  // 规则编号只描述语义类别。越权决定、代人发言须整场退回；未证实的叙述只可按完整句剔除。
  // 署名在上游核对。此处按本章的真实行动建立可引用的事实，不把选项、玩家设想或未知项当事实。
  function reactionScope(ctx,b,locked){
    const norm=t=>t.trim().replace(/[。！？!?]+$/,'').replace(/已经|已然/g,'已');
    const known=new Set();
    for(const fact of [b.title,b.object,locked?.起手,locked?.确定后果]){
      if(!fact)continue;
      for(const part of [fact,...fact.split(/[，。；]/)]){
        if(norm(part).length>=4&&!/[「」“”！？?]/.test(part))known.add(norm(part));
      }
    }
    return {ctx,b,locked,known:t=>known.has(norm(t))};
  }
  // 先区分叙述、提出问题与否认。语气只作用于自己的分句，不跨转折或另一项行为。
  function reactionMode(part,spoken,question){
    if(!spoken||/[「」“”『』"]/.test(part))return 'assert';
    if(/(?:必定|必是|确是|果然|分明|就是|难道不是|岂非|不是.*吗)/.test(part))return 'assert';
    if(/^(?:我|妾身|臣妾|嫔妾|本宫|朕|此事|眼下|如今)?(?:并未|未曾|从未|没有|没能|不能|不敢|不曾|尚无|并无|未见|不知|无从|岂敢|何曾|怎敢|没|未)/.test(part))return 'deny';
    if(/^(?:我|妾身|臣妾|嫔妾|本宫|朕)?(?:只怕|担心|怕的是|唯恐|唯怕)(?:被|会被|受人|有人要|日后|万一|无人|没人|没有|找不到)/.test(part))return 'concern';
    if(question&&/(?:谁|何人|如何|为何|凭什么|凭何|哪里|何处|何来|怎|岂能|岂可|可否|是否|可曾|有没有|能否|可有|吗|么|呢|几时|哪一)/.test(part))return 'ask';
    return 'assert';
  }
  const reactionRules=[
    ['F01',/幕后|指使|授意|主谋|收买|下毒|栽赃|真凶|密令|奉.{0,8}之命/],
    ['F02',/新证|物证|证据|证物|证人|人证|证词|作证|亲见|目睹|亲眼见|亲眼看见了|亲耳听到了|另有.{0,5}(?:证|密信)|(?:找到了?|搜出|查获|交出|拿出|呈上).{0,8}(?:信|凭据|字据|口供|密函)/],
    ['F03',/定罪|认罪|册封|赐死|降位|晋位|褫夺|掌印|打入冷宫|(?:任命|授权|赐予|接掌|接管|掌管|执掌|准许|准予|下旨|传旨|懿旨|圣旨)|(?:由|归).{1,6}(?:掌管|核查|接手|裁决|做主)/],
    ['F04',/(?:你|您|娘娘|小主).{0,5}(?:点头|摇头|应声|答道|说道|承诺|签了|落押)/],
    ['F05',/答应|应下|同意|允了|拒绝|不允|准了|驳回|接受|许下|作保|交权|接印|联署|结盟|允诺|应了|批了|答允|应允/],
    ['F06',/作废|不准|依你|准奏|撤差|当场交|收回|退还|改判|另判|结案|判定|罚俸|扣去|改为|改由/]
  ];
  // 以整句中的分句为界核验卷内引用。只在校验副本中折叠准确事实，原句仍按原署名呈现。
  function docketClause(part,docket){
    if(!docket?.done||!docket.record)return false;
    const clean=part.trim().replace(/[。！？!?]+$/,'').replace(/^(?:原卷|卷上|卷中|案卷|原案)(?:所载|记载|载明|写着|记着|记的是|上写着)?/,'');
    if(!clean)return false;
    const facts=docket.record.可引用;
    return facts.includes(clean)||docket.verdict?.split(/[。；，]/).includes(clean)||
      facts.some(f=>clean===f+'一事'||clean===f+'在案');
  }
  function reactionReview(scope,row,unit){
    const {ctx,b,locked}=scope,spoken=row.type==='say',{who}=row;
    if(/银两|\d+两|[+-]\d|(?:好感|忌惮).{0,3}(?:升|降|加|减|增|扣|涨|跌|[0-9一二三四五六七八九十])/.test(unit))return {error:'F00'};
    if(!spoken&&/(?:答道|说道|回道|说要|命人|改口|认下|准许|应下|开口道|宣旨|裁定|拒绝)/.test(unit))return {error:'N'};
    const clauses=unit.split(/[，,；;：:]|(?:但是|不过|然而|而是|却|仍然|反倒|偏要|转而|还要|又有|随后|于是|所以|并且|但)/).map(t=>t.trim()).filter(Boolean);
    const remaining=[];
    for(const [i,part] of clauses.entries()){
      const mode=reactionMode(part,spoken,i===clauses.length-1&&/[？?]$/.test(unit));
      const affirmed=mode==='assert'||/(?:已经|已然|既然|亲口|说过|听说|听闻|明明|竟然|照样|也能|也可|仍要|另有|又|仍|还得)/.test(part);
      const claim=spoken?cloudClaim(part):part;
      const other=b.present.some(x=>x.id!==who&&part.includes(x.称谓));
      const named=other||/(?:是|由|奉)(?:她|他|你|您|皇后|陛下|太后)|(?:她|他|皇后|陛下|太后)(?:亲口|亲自|已|曾|的)/.test(part);
      // 真实结果可以照实提及。不能用一条相符的事实给后面另加的决定背书。
      if(spoken&&docketClause(part,b.docket))continue;
      if(scope.known(part)&&!/[「」“”]/.test(part))continue;
      if(spoken&&other&&/(?:吩咐|命令|承认|亲口|交代|传旨|答应|说过|承诺)/.test(part))return {error:'Q'};
      if(ctx.k===1){
        if(/(?:我|臣妾|妾身|嫔妾).{0,8}(?:没有|没被|并未|并非|不是)(?!看|听|见|亲|瞧).{0,6}(?:撤|挪|席|签)|替.{0,8}(?:看|守|拿|保管|收).{0,5}(?:签|席|座|风|着)|怕风|风.{0,4}(?:吹|掀)|(?:你|您|娘娘|小主|旁人|他人)的?(?:席签|座签|席位|座位)|(?:我|妾身|臣妾|嫔妾).{0,5}(?:早来|来早|已有座)|谁也没撤/.test(claim)||
          who!==ctx.cast.low&&/(?:我|本宫|朕)的.{0,2}(?:签|座|席)/.test(part))return {error:'S'};
        const seat=locked?.席位;
        const targets=[['原席',/原席|原位|坐回原处/],['后排',/后排|后席/],['同席',/同席|同坐/],['未入席',/留在帘外|不得入席/]];
        const positions=targets.filter(([,re])=>re.test(part));
        const placement=/添座|落座|入座|另排|换上.{0,6}[座席]签|坐到|坐回|领.{0,4}入席|换一席|改坐|(?:让|叫|把|请|令|命).{0,4}(?:她|你|人|娘娘|小主)(?:挪到|移到|改到)|(?:挪到|移到|改到).{0,5}(?:席|座|排|位|首)|另换|不许入内|准.{0,4}入席/.test(part);
        const conflicts=positions.some(([v])=>v!==seat)&&(affirmed||placement);
        if(conflicts||positions.length&&/(?:不许|不可|不得回|撤掉|另换|不能回)/.test(part)||
          placement&&(!positions.length||/另排|改坐|挪到|移到|改到|另换/.test(part)))return {error:'S'};
      }
      if(ctx.k===2&&/报复|挟怨|故意|有意撤|撤了.{0,4}(?:妃|嫔|娘娘|小主)|换回|调回|两班同时轮换/.test(part)&&affirmed)return {error:'R'};
      const risks=reactionRules.filter(([,pattern])=>pattern.test(part));
      if(risks.length){
        // 否认与开放式求证只能消解一个风险，不能替具体第三人发言或捎带另一项决定。
        const [id]=risks[0];
        // 反问里夹带既成事实、实物出示、转述或新的执行命令，不能由句末问号抵消。
        const embedded=/(?:亲自|这份|那份|这位|那位|搜出|查获|带来|取出|拿出|呈上|找到了|已[经有将把为]|了[吗么吧？?])/.test(part);
        const decision=/^(?:本宫|朕|我)?(?:不准|不允|不答应|拒绝|准了|改判|改由)|(?:就此|当场|从今|即刻)|(?:新证|证人|物证).{0,5}(?:到场|在此|就在|已到|到了)/.test(part);
        if(affirmed||named||decision||embedded||risks.length!==1||id==='F04'||mode==='concern'&&!['F01','F02'].includes(id))return {error:id};
        continue;
      }
      // 宾语是未知项的开放询问不等于目击或指认。其余内容照常送入断言核验。
      const openSubject=mode==='ask'&&!affirmed&&!named&&/^(?:请问|敢问|究竟|到底)?(?:是)?(?:谁|何人)/.test(part);
      remaining.push(openSubject?claim.replace(/吩咐的|下令的|亲眼看见|亲耳听见/,'求证'):claim);
    }
    return {claim:remaining.join('，')};
  }
  const claimRules=[
    {id:'C01',hard:true,pattern:/准予|应允|朕准|本宫准|答允|不答应|不接受|不肯答应|我愿意|我愿为|我同意|我拒绝/},
    {id:'C02',hard:true,pattern:/亲口吩咐|吩咐的|下令的|命我|让人撤|受人之托/},
    {id:'C03',pattern:/亲眼看见|亲耳听见/},
    {id:'C04',pattern:/果然是|查明|证实|坐实|确是|确系|必是|一定是/},
    {id:'C05',pattern:/已经|已然|即刻|从此|往后便/}
  ];
  // 先检查原始的所有署名和职权，再审句。只保留原句，不切逗号、不拼接引文或因果链。
  function reviewCloudClaims(rows,b,locked,ctx){
    const scope=reactionScope(ctx,b,locked);
    const facts=[b.title,b.subject,b.object,b.pressure,b.handler,locked?.起手].filter(Boolean);
    const canonical=s=>s.replace(/[，。！？、：；\s]/g,'').replace(/已经|已然/g,'已');
    const context=facts.map(canonical);
    const result=[];
    let removed='',dependent=false;
    for(const [i,row] of rows.entries()){
      const quoted=/[「」『』“”"（）()]/.test(row.text);
      const units=quoted?[row.text]:row.text.split(/(?<=[。！？!?])(?![。！？!?])/).filter(Boolean);
      const kept=[];
      for(const [j,unit] of units.entries()){
        const sentence=unit.trim();
        const {claim,error}=reactionReview(scope,row,sentence);
        if(error)return {error:error+'-'+(i+1)+'-'+(j+1)};
        const matches=claimRules.filter(rule=>rule.pattern.test(claim));
        const hard=matches.find(rule=>rule.hard);
        const code=rule=>rule.id+'.'+(i+1)+'.'+(j+1);
        if(hard)return {error:code(hard)};
        // 时间词本身不证明已经办成；仅放行与本场既有事实逐字相符的陈述。
        const grounded=matches.length===1&&matches[0].id==='C05'&&canonical(sentence).length>=4&&
          context.some(f=>f.includes(canonical(sentence)));
        if(matches.length&&!grounded){
          removed ||= code(matches[0]);
          dependent=true;
          continue;
        }
        // 被删句可能是后文的前提。只有独立提问或重新明确主语的完整话可恢复。
        if(dependent){
          const fresh=/^(?:我|臣妾|妾身|嫔妾|本宫|朕|请|敢问|劳烦|能否|可否|谁|何人)/.test(sentence)||
            /[？?]$/.test(sentence)&&/^(?:你|您|哪|怎|为何)/.test(sentence);
          if(!fresh||sentence.length<5||/^(?:我|臣妾|妾身|嫔妾|本宫|朕)?(?:因此|所以|便|就|才|也|却|只好|这才|既然|于是|为此|那就|故而)/.test(sentence))continue;
          dependent=false;
        }
        kept.push(unit);
      }
      if(kept.length)result.push({...row,text:kept.join('').trim()});
    }
    if(removed){
      // 只有可独立交付的同一人答话才可计入。动作、应声、连接残句不能替代回答。
      const speech=result.filter(r=>r.type==='say');
      const expected=locked?.回应人;
      if(!speech.some(r=>(!expected||r.who===expected)&&r.text.replace(/[^\u3400-\u9fff]/g,'').length>=4&&/[。！？!?]$/.test(r.text)))return {error:removed};
      if(new Set(rows.map(x=>x.who).filter(Boolean)).size>1)return {error:removed};
    }
    return {rows:result,removed};
  }
  function cloudPayload(raw,form,ctx){
    // 诊断码只含固定结构标记、段数与失败位置，不取任意字段名、署名或正文。
    ctx.shape='J';
    const decode=v=>{
      if(typeof v!=='string')return v;
      const t=v.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
      if(!/^[\[{"]/.test(t))return v;
      try{return JSON.parse(t)}catch{return v}
    };
    let input=decode(raw);
    if(typeof input==='string')input=parseModelObject(input).p;
    let wrapped='';
    for(let i=0;i<2&&input&&!input.scene&&!input.parts;i++){
      const values=['narrative','content','text','output','message'].map(k=>decode(input[k]))
        .filter(x=>x&&typeof x==='object'&&(x.scene||x.parts||x.content));
      if(values.length!==1)break;
      input=values[0];wrapped='W';
    }
    const obj=decode(input?.scene??input);
    const sc=Array.isArray(obj)?{parts:obj}:obj||{};
    const source=Array.isArray(obj)?'A':sc.parts!=null?(typeof sc.parts==='string'?'S':'P'):sc.line!=null?'L':input?.narrative?'D':'O';
    let list=decode(sc.parts);
    if(list==null){
      if(sc.line!=null)list=[{type:'say',text:sc.line}];
      else if(sc.type||sc.t||sc.role||sc.say||sc.act||sc.narr||sc.dialogue)list=[sc];
      else list=[];
    }else if(!Array.isArray(list))list=[list];
    const base=wrapped+source+Math.min(99,list.length);
    const bad=code=>{
      ctx.shape=base+code;
      // 不采纳半份演出，交给原来的未采纳与原句重试流程。
      return {scene:{parts:[]},_badShape:true};
    };
    if(!list.length||list.length>12)return bad('N');
    const parts=[];
    const present=val=>val!=null&&val!=='';
    const actors=row=>[row.who,row.speaker,row.name].filter(present);
    const shared=actors(sc);
    if(!shared.length&&Array.isArray(sc.speakers)&&sc.speakers.length===1)shared.push(sc.speakers[0]);
    const multi=Array.isArray(sc.speakers)&&sc.speakers.length>1;
    let marks='';
    for(const [i,item] of list.entries()){
      const row=typeof item==='string'?{type:'say',text:item}:item;
      if(!row||typeof row!=='object'||Array.isArray(row))return bad('R'+i);
      const tag=String(row.type||row.t||row.role||'').trim().toLowerCase();
      const type=kinds.get(tag);
      const short=['narr','act','say'].filter(k=>present(row[k]));
      const values=[...new Set(words.map(k=>row[k]).filter(present))];
      if(!type&&tag||(!short.length&&!type&&!row.dialogue))return bad('T'+i);
      if(values.length>1||short.length&&values.length)return bad('V'+i);
      if(short.length&&type&&short.some(k=>k!==type))return bad('C'+i);
      const lines=short.length?Object.keys(row).filter(k=>short.includes(k)).map(k=>[k,row[k]]):[[type||'say',values[0]]];
      const own=actors(row);
      for(const [kind,value] of lines){
        if(typeof value!=='string'||!value.trim()||value.length>160)return bad('B'+i);
        const labels=own.length?own:kind==='narr'||multi?[]:shared;
        const [who,speaker,name]=labels;
        const text=value.trim();
        for(const part of cloudBeats(kind,text)){
          marks+=part.type[0];
          parts.push({...part,who,speaker,name});
        }
      }
    }
    ctx.shape=base+marks.slice(0,12);
    if(parts.length>12||parts.reduce((n,p)=>n+p.text.length,0)>480)return bad('M');
    // 串接通用回包校验，计费仍以请求返回的原文匹配回执。
    return parsePayload(JSON.stringify({narrative:'',scene:{state:'ongoing',parts}}),form);
  }
  function cloudParts(s,ctx,p,b,locked){
    ctx.rejection='';
    const reject=(reason,code)=>{ctx.rejection=reason;if(code&&ctx.shape)ctx.shape+='-'+code;return []};
    const ids=new Set(b.present.map(x=>x.id)),exits=storyExitAliases(s),people=roleLookups(s);
    let parts=p.scene?.parts;
    if(typeof parts==='string')try{parts=JSON.parse(parts)}catch{return reject('分段格式')}
    if(parts?.type)parts=[parts];
    if(p._badShape)return reject('分段格式');
    if(p._exitBlocked)return reject('退场人物');
    if(!Array.isArray(parts)||!parts.length||parts.length>12)return reject('分段格式');
    const out=[];
    const offstage=Object.keys(s.npcs||{}).filter(id=>!ids.has(id)).flatMap(id=>[id,s.npcs[id]?.realName,name(s,id)]).filter(n=>n&&n.length>1);
    for(const row of parts){
      const tag=String(row?.type||row?.t||'').trim().toLowerCase();
      const type=({dialogue:'say',speech:'say',action:'act',narration:'narr'})[tag]||tag;
      const fields=[row?.text,row?.content,row?.line].filter(x=>x!=null&&x!=='');
      if(fields.length!==1||typeof fields[0]!=='string')return reject('分段格式');
      const text=fields[0].trim();
      if(!text||text.length>160)return reject('段落长度');
      if(storyExitText(text,exits))return reject('退场人物');
      const labels=[row.who,row.speaker,row.name].filter(x=>x!=null&&x!=='');
      let who;
      if(type==='narr'){
        if(labels.some(x=>x!=='旁白')||/[「」“”]/.test(text))return reject('旁白代言');
      }else{
        if(!['say','act'].includes(type))return reject('分段格式');
        if(!labels.length&&parts.length===1)labels.push(p.scene.who||p.scene.speaker);
        who=cloudActor(s,ctx,b,labels[0]);
        if(!who||labels.some(x=>cloudActor(s,ctx,b,x)!==who))return reject('人物署名');
        if(roleMismatch(s,ctx,who,type,text,people)||locked&&who!==locked.回应人)return reject('人物错位');
      }
      const docket=b.docket;
      let check=text;
      // 在场人物当面称呼主控不等于把主控当成场外发言人。只消去句首独立呼语，保留后续断言。
      if(type==='say'){
        const title=courtPlayer(s).现称;
        for(const call of [title+'娘娘',title+'小主',title]){
          if(title&&check.startsWith(call)&&/^[，,、：:\s！!]/.test(check.slice(call.length))){
            check=check.slice(call.length).replace(/^[，,、：:\s！!]+/,'');break;
          }
        }
      }
      if(docket?.done&&docket.record){
        if(type==='say'){
          check=check.split(/([，,；;。！？!?：:])/).map(part=>docketClause(part,docket)?'卷内记载':part).join('');
          for(const title of [...docket.evidence,...docket.record.可提及]){
            check=check.replaceAll('「'+title+'」','卷内材料').replaceAll('“'+title+'”','卷内材料').replaceAll(title,'卷内材料');
          }
        }
        if(layoutUnverifiedLead(text,docket.kind,docket.evidence))return reject('凭据未核','D1');
        if(layoutRecordIssue(text,docket.record))return reject('案中身份越界','D5');
        if(check.includes(s.protagonist.name))return reject('人物错位','D2');
        if(type==='say'&&/[「“『"]/.test(check))return reject('转述越界','D3');
        if(courtForeignName(check,[...ids]))return reject('场外人物','D6');
      }
      if(offstage.some(n=>check.includes(n)))return reject('场外人物','D4');
      if(who&&who!==ctx.ruler&&/朕|寡人/.test(text))return reject('事实或权限','E');
      out.push(type==='narr'?{type,text}:{type,who,text});
    }
    const checked=reviewCloudClaims(out,b,locked,ctx);
    if(checked.error)return reject('事实或权限',checked.error);
    if(checked.removed&&ctx.shape)ctx.shape+='-'+checked.removed;
    return checked.rows;
  }
  // 问答不写入证据或判词。人事、原卷或职掌变动时保留旧对白，重新核问。
  function inquiry(s,d){
    const v=cloudView(s,d),b=cloudScene(s,d,v,d.c.lines);
    const key=JSON.stringify([v.cast,v.condition,v.file,v.authority,v.loyal,v.options.map(a=>a.id),b.present]);
    const old=d.c.inquiry,first=old?.key===key?old.first:null;
    if(!v.options.length||first!=null&&old.second!=null)return {key,done:true};
    const questions=[
      b.owner?[
        ['问她在帘外听见了什么',b.owner+'攥住袖口：「来时我还认得自己的签。刚要进去，他便把签翻了个面，只说册上没我的座。」'],
        ['请引座人出示座次','引座宫人将册子横过来：「签还在，可这行已经空了。小的不敢凭一张签领人进去。」'],
        ['问她愿不愿当众争席',b.owner+'看了一眼帘内：「我想进去。若要对质，我自己说。只是……别叫人说是您逼着他们挪座。」'],
        ['问谁能准她入席','引座宫人侧身让出通往上首的路：「得请'+b.authority+'发话。若要照原签安座，席上少不得有人要问缘故。」']
      ]:null,
      [['看旧班交接','旧班指给你看划去的名字：「领物有交割，替人捎的话，可没处写。」'],['问新班肯接什么','新班只肯照单领物：「私下递来的话，出了岔子算谁的？」'],['问怎样辨明轮换','值房摊开两册：「要看是不是只撤一人，得连另一班的日子一起看。」'],['问能否另留回音','经手人翻到交接簿末尾：「若肯落字，下一班就不能推说没见过。」']],
      [['问保结保谁',b.pressure],['分看两份保结',b.steps[1]],['问出错谁到场','值房答道：「保谁的班，谁就得随经手人一道来说明白。」'],['问可否只担一回','经手人点着空处：「不肯长保，就把哪一日、哪一班写明。」']],
      [[v.file||v.path?.missing?'核对卷号':'核对保结',b.steps[0]],[v.path?.missing?'问原件去向':v.file?.done?'听原批':'听取指控',v.scene],['问哪些能作凭据',b.steps[1]],['核对处置进度',b.steps[2]]],
      [['问旧班为何不交印',b.steps[0]+'「交了印，旧账若有差池，还追不追我们？」'],['看交割单',b.steps[2]],['问核查的界限','内侍答道：「副册供核对，要撤谁的差，还得另呈。」'],['听御前的条件',b.steps[1]]],
      [['看库门内的实物',b.steps[0]],['核对保结',b.steps[1]],['问能否留下原物',b.steps[2]],['追问领讫时辰','掌库人摇头：「押字能认，几时出的库，还得另查。」']],
      [['看封口',b.steps[0]],['问证物能证明什么',b.steps[1]],['问能否单验','值房腾出案面：「先看断口，合得上再问来路。」'],['问是否必须做交易',b.other?'对方把存根攥紧了。只验手里的封纸，便不必先许下人情。':'无人出面议价，能核的仍只有留下的封纸。']],
      [['听阶下请命',b.steps[0]],['请掌册人唱名',b.steps[1]],['问谁肯担重发之责',b.steps[2]],['问若照旧册散席呢',b.pressure]],
      [['听御前问话',b.steps[1]],['分看两栏',b.steps[0]],['问具名的代价','皇帝道：「押了字，往后朕再问这笔账，你就不能只推给旧班。」'],['查谁尚能担事',v.condition||b.steps[2]]],
      [['查看交割单',b.steps[0]],['问联署',b.steps[1]],['问复核的分寸',b.steps[2]+'「两人意见不合，听谁的？」'],['问归权后怎么办','内侍答道：「若交还，此后便由接印的人核册。」']]
    ][d.k-1]||[['看空签',b.steps[0]],['看席面',b.steps[1]],['问如何处置','引座人请示：「还要留这张签么？」'],['核问来由',b.unknown]];
    if(d.k===1&&b.owner&&first===1){
      questions[2]=['请她辨认册上空行',b.owner+'隔着帘指给你看：「原是这一行。可是谁划的，我没瞧见。」引座人只把册子捧得更高了。'];
      questions[3]=['问空行能否照签补回','引座人连连摆手：「小的只管领人，哪里敢落笔？须得'+b.authority+'准了，才敢请她进去。」'];
    }
    const ids=first==null?[0,1]:first===0?[2,3]:[3,2];
    return {key,first,done:false,cue:first==null?'先问明经过':'再问清利害',items:ids.map(i=>({i,label:questions[i][0],reply:questions[i][1]}))};
  }
  function cloudPlan(s,ctx,id){
    const v=cloudView(s,ctx),a=v.options.find(x=>x.id===id);
    if(!a||!mlStageCheck(s,s.mainLine).all)return null;
    const b=cloudScene(s,ctx,v,ctx.c.lines),[start,reply]=cloudProcess(ctx,v,a,b);
    const responder=a.facts.assignment?.who||({1:['judge','press'].includes(id)?v.cast.judge:v.cast.low,
      2:id==='relay'?v.cast.high:v.cast.low,3:v.cast.high,4:v.cast.judge,5:v.cast.ruler,6:v.cast.high,
      7:v.cast.opponent,8:v.cast.high||v.cast.opponent,9:v.cast.ruler,10:v.cast.ruler})[ctx.k];
    const locked={行动:a.label,起手:start,回应人:responder||null,实际应对:reply,确定后果:a.result,席位:a.facts.seat};
    return {v,a,b,locked,msg:cloudPrompt(s,ctx,v,b,ctx.c.lines,locked),local:[{who:'narr',text:start},{who:'narr',text:reply}]};
  }
  function cloudShow(s,ctx,plan,p){
    const {b,local,locked}=plan;
    if(ctx.k===4&&locked.回应人!==cloudView(s,ctx).cast.judge)return null;
    if(b.present.some(x=>x.id!==ctx.ruler&&(!active(s,x.id)||s.npcs[x.id].rank!==x.位份)))return null;
    const parts=cloudParts(s,ctx,p,b,locked);
    if(!parts.length)return null;
    if(locked.回应人&&!parts.some(x=>x.type==='say'&&x.who===locked.回应人)){
      ctx.rejection='缺少回应';return null;
    }
    return [local[0],...parts.map(x=>x.type==='narr'?{who:'narr',text:x.text}:
      {who:'npc',name:x.who,text:x.type==='act'?'（'+x.text+'）':x.text,segments:[x.type==='act'?{act:x.text}:{text:x.text}]}),local[1]];
  }

  function decide(s,ctx,id){
    if(!ctx?.cloud||!current(s,ctx)||!mlStageCheck(s,s.mainLine).all)return false;
    const v=cloudView(s,ctx),a=v.options.find(x=>x.id===id);
    if(!a)return false;
    const {c,k}=ctx,f=a.facts;
    if(f.pause){
      delete c.inquiry;
      if(c.deferred!==s.turn){
        c.deferred=s.turn;

        chronicleAdd('绘卷「'+ctx.title+'」'+a.label+'，'+a.result);
      }
      return false;
    }
    if(f.office===null)delete s.palaceOffice;
    else if(f.office)s.palaceOffice={...s.palaceOffice,name:'份例核查',staffing:f.office,suspended:false,delegated:f.office!=='自行裁定'};
    else if((f.split||!v.loyal)&&k>=6&&auditAuthority(s)==='盟友分担'){
      Object.assign(s.palaceOffice,{staffing:'御前裁定',delegated:true});
    }
    const ties=LAYOUT_RULES.rivalry;
    if(f.help)layoutRelationChange(s,f.help,ties.gratitude);
    if(f.harmed)layoutRelationChange(s,f.harmed,-ties.slight);
    if(f.crisis)changeIntrigueFear(s,'player',-ties.slight);
    if(f.split&&active(s,c.roles.high))layoutRelationChange(s,c.roles.high,-ties.slight);
    if(f.support&&active(s,f.support))npcMemoryAdd(f.support,a.result);
    if(f.trader&&active(s,f.trader))npcMemoryAdd(f.trader,a.result);
    if(f.help)npcMemoryAdd(f.help,'宫宴受你照拂，'+a.result);
    if(f.harmed)npcMemoryAdd(f.harmed,'掌席时原先的安排被你当众改了。');
    if(f.assignment)npcMemoryAdd(f.assignment.who,a.result);
    if(f.split&&active(s,c.roles.high))npcMemoryAdd(c.roles.high,a.result);
    if(f.help||f.harmed||f.split)for(const group of s.factions||[])recalcFactionAttitude(group);
    c.facts={...f,goal:ctx.goal,action:id,choice:a.label,result:a.result,cast:v.cast,caseId:f.caseId||v.file?.id||v.recent.at(-1)?.id,
      file:v.file,events:v.recent,authority:auditAuthority(s),pending:v.pending,turn:s.turn};
    c.memory={result:a.result,choice:a.label,pending:v.pending};
    c.ending=a.label+' · '+a.result;
    c.done=true;
    if(k===10)s.mainLine.cloudEnding=a.result;
    chronicleAdd('绘卷「'+ctx.title+'」'+c.ending);
    return true;
  }

  function card(s,k){
    if(!enabled(s))return null;
    const record=s.mainLine.destinyBook?.chapters?.[k];
    if(cloud(s)&&(record?.roles||!record?.done&&k>=s.mainLine.stage))return scroll[k-1];
    if(k>5)return DestinyExpansion[s.mainLine.id][k-6]||null;
    const b=s.mainLine.destinyBook,c=b?.chapters?.[k];
    const table=s.mainLine.id==='tong'&&(c?.begun&&!c.romanceVersion||legacyRomance(b))?legacyTong:scripts[s.mainLine.id];
    return table[k-1]||null;
  }
  function goal(s,k){
    if(cloud(s)&&k===4&&s.mainLine.stage===4&&!s.mainLine.finished){
      const c=s.mainLine.destinyBook?.chapters?.[k];
      return appealPath(s,c,existingCase(s,c)).goal;
    }
    const d=card(s,k);
    return d?d.goal|| (d===legacyTong[k-1]?['让他记住你亲口提起的一件小事。','听他谈一件不便当众开口的私事。','对他的打算说出你的看法。','看他肯不肯为前一次决定承担代价。','由你决定还愿不愿彼此一心。'][k-1]:goals[s.mainLine.id][k-1]):'';
  }
  const active=(s,id)=>!!s.npcs?.[id]&&mlFanActiveOf(s,id,s.npcs[id]);
  const favour=(s,id)=>{if(cloud(s))return trust(s,id);const r=s.relationships?.[id];return (r?.type==='仇恨'?-1:1)*(Number(r?.value??r)||0)};
  const rank=(s,id)=>rankScoreOf(s.npcs?.[id]?.rank);
  const name=(s,id)=>id?npcLifeName(id,s):'';
  const consorts=s=>palaceConsortIds(s).filter(id=>active(s,id));
  const realAttendant=(s,id)=>!!s.npcs?.[id]?.servant&&['maid','matron','eunuch'].includes(s.npcs[id].servant.role)&&
    s.npcs[id].servant.status!=='已遣出'&&active(s,id);
  const archiveOffice=(s,id)=>/案房|文卷|卷宗|核查|典册|账册/.test(String(s.npcs?.[id]?.lifeArc?.office||''));
  const courtSubstitutes=new Set(['low','high','attendant','opponent']);
  const actualIdentity=(s,id,lookups)=>isEmperorInSave(s,id)?'皇帝':lookups.consorts.has(id)?'妃嫔':lookups.staff.has(id)?'宫人':'具名人物';
  const roleLookups=s=>({consorts:new Set(consorts(s)),staff:new Set((s.servantIds||[]).filter(id=>realAttendant(s,id)))});
  const high=(s,id)=>rank(s,id)>=rankScoreOf('嫔');
  const eligible=(s,wantHigh)=>consorts(s).filter(id=>high(s,id)===wantHigh&&favour(s,id)>=threshold);
  const eligibleAllies=s=>{
    const allies=new Set(mlFanOwnFactions(s).filter(f=>f.leader===s.protagonist.name||active(s,f.leader))
      .flatMap(f=>[f.leader,...(f.members||[])]));
    return consorts(s).filter(id=>allies.has(id)&&rank(s,id)>=rankScoreOf('才人')&&favour(s,id)>=BOND_GATE.destinyAlly);
  };
  function noteContacts(s){
    if(!enabled(s)||s.mainLine.finished)return;
    const b=book(s);
    for(const [slot,wantHigh] of [['low',false],['high',true]]){
      if(!b.contacts[slot])b.contacts[slot]=eligible(s,wantHigh)[0]||'';
    }
  }
  function reqOverride(s,k,reqs){
    if(!enabled(s))return reqs;
    const b=s.mainLine.destinyBook;
    if(k<=2){
      const isHigh=k===2,kind=isHigh?courtThreshold('嫔',s)+'及以上':courtThreshold('贵人',s)+'及以下';
      const ok=!!(b?.chapters?.[k]?.begun||eligible(s,isHigh).length);
      return [{label:isHigh?'高位妃嫔交好':'低位妃嫔交好',have:Number(ok),need:1,ok,dir:'high',
        text:'任一仍可出场的'+kind+'妃嫔好感达到 30'+(ok?' ✓':'')}];
    }
    const route=s.mainLine.id;
    if(cloud(s)&&[4,5].includes(k))return reqs.filter(x=>x.label!=='份例核查权');
    if(route==='fan'&&k===4)return reqs.filter(x=>x.label!=='份例核查权'||b?.chapters?.[k]?.done);
    if(route==='fan'&&k===3)return reqs.map(x=>x.label!=='从五品及以上盟友'?x:{
      ...x,have:eligibleAllies(s).length,ok:eligibleAllies(s).length>0,
      text:'有一位仍可出场的同系妃嫔（'+courtThreshold('才人',s)+'及以上，好感至少 '+BOND_GATE.destinyAlly+'）'
    });
    if(route==='an'&&k===5){
      const enemies=consorts(s).filter(id=>favour(s,id)<=-50).length;
      return reqs.map(x=>x.label==='死敌'?{...x,have:enemies,ok:enemies===0,text:'尚可出场且仇恨达到 50 的妃嫔：'+enemies+' 人／要求 0 人'}:x);
    }
    return reqs;
  }
  function view(s,k){
    const d=card(s,k);if(!d)return null;
    const ml=s.mainLine,c=ml.destinyBook?.chapters?.[k];
    const completed=ml.finished||k<ml.stage;
    const check=mlStageCheck(s,{...ml,stage:k});
    const reasons=[...(k>ml.stage&&!ml.finished?['先演完前一章。']:[]),...check.reqs.filter(r=>!r.ok).map(r=>r.text)];
    const path=cloud(s)&&k===4&&k===ml.stage&&!completed?appealPath(s,c,existingCase(s,c)):null;
    return {heading:d.title,goal:path?.goal||goal(s,k),direction:path?.direction,available:!completed&&k===ml.stage&&!reasons.length,completed,started:!!c?.begun,reasons,lines:c?.lines||[]};
  }
  function rivalCandidates(s,b,route){
    const pool=consorts(s).filter(id=>!Object.values(b.contacts).includes(id)&&!mlFanOwnSet(s).has(id));
    const leads=fanHostileFactions(s).map(f=>f.leader).filter(id=>pool.includes(id));
    // 撤荐须涉及能经手差事的人，个人厌恶本身不授予职掌。
    const personal=pool.filter(id=>favour(s,id)<0&&(route==='an'||high(s,id)&&s.npcs[id].lifeArc?.office));
    return [...new Set([...leads,...personal.sort((a,z)=>favour(s,a)-favour(s,z)||rank(s,z)-rank(s,a))])];
  }
  function opener(s,k,ruler){
    const v=view(s,k);if(!v?.available)return null;
    noteContacts(s);
    const b=book(s),d=card(s,k),route=s.mainLine.id;
    const c=b.chapters[k]??={begun:true,lines:[],proof:[],...(route==='tong'&&d!==legacyTong[k-1]?{romanceVersion:1}:{})};
    c.lines??=[];c.begun=true;
    if(cloud(s)){
      c.proof??=[];
      return cloudOpen(s,k,c,ruler);
    }
    let romance='';
    if(route==='tong'&&c.romanceVersion){
      if(!Object.hasOwn(ROMANCE,b.romance))b.romance=romanceChoice(s,ruler);
      romance=b.romance;
    }
    const linked=route==='fan'&&k===4&&(c.caseId||c.snapshot?.id);
    const original=linked&&s.schemes?.find(x=>x.id===linked);
    const judge=chapterJudge(s,ruler,original,!!linked&&!original);
    if(!judge&&d.beats.some(x=>x.role==='judge'))return null;
    const previous=c.cast||{};
    const choose=(slot,ids,fallback)=>[previous[slot],b.contacts[slot],...ids].find(id=>ids.includes(id))||fallback;
    const rivals=rivalCandidates(s,b,route);
    const needsOpponent=d.beats.some(x=>x.role==='opponent');
    if(needsOpponent)b.rival=[previous.opponent,b.rival,...rivals].find(id=>rivals.includes(id))||'';
    const roles={
      low:choose('low',eligible(s,false),ruler),
      high:choose('high',route==='fan'&&k===3?eligibleAllies(s):eligible(s,true),ruler),
      attendant:choose('attendant',(s.servantIds||[]).filter(id=>realAttendant(s,id)),choose('high',eligible(s,true),ruler)),
      judge,ruler,opponent:b.rival||(route==='an'?judge:ruler)
    };
    const cast=Object.fromEntries([...new Set(d.beats.map(x=>x.role))].map(role=>[role,roles[role]]));
    const actorChanges=[];
    for(const [role,id] of Object.entries(cast)){
      const old=previous[role]||(['low','high'].includes(role)?b.contacts[role]:'');
      if(!old||old===id)continue;
      const reason=!active(s,old)?'已退场':favour(s,old)<0?'已与主控交恶':'当前位份、交情或职掌不再适合';
      actorChanges.push({旧人:old,缘由:reason,接手:id,可当面回应:reason==='已与主控交恶'});
    }
    c.actorChanges=[...(c.actorChanges||[]).filter(x=>Object.values(cast).includes(x.接手)&&!Object.values(cast).includes(x.旧人)&&!actorChanges.some(y=>y.旧人===x.旧人)),...actorChanges]
      .map(x=>active(s,x.旧人)?x:{...x,缘由:'已退场',可当面回应:false});
    c.cast=cast;
    const ctx={route,romance,k,title:d.title,where:d.where,beats:d.beats,c,cast,ruler,priorProof:(c.proof||[]).slice()};
    // 本章第一次真正开场才收钥匙，读旧章与重复续聊不再扣权。
    if(route==='fan'&&k===4&&!c.done&&!c.lines.length&&!c.officeHeard){
      c.officeHeard=true;
      if(s.palaceOffice&&!s.palaceOffice.suspended){
        s.palaceOffice.suspended=true;
        chronicleAdd('御前重议份例分工，核查钥匙暂收。');
      }
    }
    const prepared=chapterContinuity(s,ctx,d);
    Object.assign(ctx,prepared);
    review(s,ctx,c.lines);
    return {...ctx,who:cast[d.beats[c.proof.length]?.role]||ruler};
  }
  // 再到同一件事前，亲历人可补充自己经手的部分，裁定权仍归本章职掌。
  function witnesses(s,ctx){
    const old=book(s).chapters[ctx.k-1];
    if(!old?.done||ctx.route==='tong')return [];
    return [...new Set((old.proof||[]).map(p=>p.who))].filter(id=>
      id!==ctx.ruler&&active(s,id)&&!Object.values(ctx.cast).includes(id)&&!npcStoryExit(s,id)).slice(0,2);
  }
  function availableFormer(s,ctx){
    return (ctx.c.actorChanges||[]).filter(x=>x.可当面回应&&active(s,x.旧人)&&favour(s,x.旧人)<0).map(x=>x.旧人);
  }
  function chapterFacts(ctx){
    const [first,second,third]=ctx.c.proof;
    const fact=row=>row?{who:row.who,text:row.quote,player:row.playerQuote||undefined}:null;
    switch(ctx.route+ctx.k){
      case 'fan1':return {seat:fact(second),action:second.evidence?.[0]};
      case 'fan2':return {recommendation:fact(third),interest:fact(second),opponent:ctx.cast.opponent===ctx.ruler?undefined:ctx.cast.opponent};
      case 'fan3':return {assignment:fact(first),order:fact(second)};
      case 'fan4':return {condition:fact(first),office:fact(second)};
      case 'tong1':return {preference:fact(second)};
      case 'tong2':return {arrangement:fact(second),witness:fact(first)};
      case 'tong3':return {motive:fact(second),boundary:second.playerQuote};
      case 'tong4':return {instruction:fact(first),withdrawal:fact(second)};
      case 'an1':return {house:fact(second)};
      case 'an2':return {retraction:fact(second),misunderstanding:fact(first)};
      case 'an3':return {ceremony:fact(second)};
      case 'an4':return {restriction:fact(first),resolution:fact(second),
        mode:/改为|只许|只限|各担|各管/.test(second.quote)?'narrowed':/撤|照旧|照例/.test(second.quote)?'lifted':'unclear'};
      default:{const last=ctx.c.proof.at(-1);return {result:fact(last),witness:last?.evidence?.[0]};}
    }
  }
  const dailyOutcomes={
    fan:{1:/(?:座签.{0,8}(?:翻回|放回|归位)|(?:翻回|放回).{0,10}座签)/,
      2:/(?:撤回|撤下|驳回|已撤).{0,10}(?:荐帖|荐用)|荐帖.{0,6}(?:已撤|已收回)/,
      3:/(?:一同|共同|联名|具名).{0,8}(?:办差|署名|领差|承担|核查)/,
      4:/(?:份例)?核查权.{0,8}(?:已授|在手|照旧|归你|交给你)/},
    tong:{2:/(?:撤回|撤了|撤下).{0,12}(?:邀约|请帖)|(?:邀约|请帖).{0,8}(?:撤回|取消)/,
      4:/(?:收回|撤回|撤下).{0,12}(?:替你|口谕|传召|推辞)/},
    an:{1:/(?:出入|门禁).{0,15}(?:已经|照例|定下|已定|都要登记)|(?:原宫|你的).{0,8}(?:钥匙|值守).{0,8}(?:已定|由你)/,
      2:/(?:已收回|已澄清|不再传|收回).{0,16}(?:误会|传言|谣言|撇下)/,
      3:/(?:仪节|序乐|典礼|这节礼).{0,10}(?:已经继续|如期继续|照常完毕|照此继续)/,
      4:/(?:夜禁|门禁|限制|往来).{0,8}(?:已经撤|已撤|撤销|恢复定例|改为|只限)/,
      5:/(?:原宫照住|出入.{0,3}恢复定例)/}
  };
  function rememberOutside(s,lines){
    if(!enabled(s)||s.mainLine.finished)return;
    const rows=visibleRows(lines).filter(r=>r.type==='say'&&
      (isEmperorInSave(s,r.who)||active(s,r.who)&&rank(s,r.who)>=rankScoreOf('嫔')));
    let recorded=false;
    for(const [chapter,pattern] of Object.entries(dailyOutcomes[s.mainLine.id])){
      if(Number(chapter)<s.mainLine.stage)continue;
      const result=rows.findLast(r=>utterance(r,pattern));
      if(!result)continue;
      (book(s).outside??={})[chapter]={who:result.who,text:result.text};
      recorded=true;
    }
    return recorded;
  }

  function chapterContinuity(s,ctx,d){
    const {route,k}=ctx,b=book(s);
    const previous=b.chapters[k-1]?.facts;

    const pattern=dailyOutcomes[route][k];
    const confirmed=[...(s.recentConfirmedFacts||[]),...(s.chronicle||[]).filter(x=>x?.courtStatus==='done').map(x=>x.courtNote||x.text)]
      .filter(t=>typeof t==='string'&&pattern&&utterance({text:t},pattern)).at(-1);
    const already=b.outside?.[k]||(confirmed?{text:confirmed}:null);
    let {opening}=d;
    let instructions='';
    if(route==='fan'&&k===3&&previous?.recommendation){
      opening='上一回那道荐帖已经处置。今日中宫摊开差事名册，还有一行等人具名。';
      instructions+='说清新分工与上回撤下的荐帖有什么利害关系。谁曾具名、谁肯再领差，分别交代。 ';
    }
    if(route==='an'&&k===2&&previous?.house){
      instructions+='若她未亲历第一章，只能从亲眼所见的结果、公开安排或当面询问起话。没有传言来源就先把误会留作疑问。 ';
    }
    if(route==='fan'&&k===4){
      opening=!s.palaceOffice?'殿中摆着一册待核的份例簿，案前还没有人签名。':s.palaceOffice.suspended?
        '先前所掌的核查暂停了。案上摊着旧账和一份仍待署名的差单。':
        '核查的钥匙仍在你手中。中宫送来一份待确认的署名册。';
    }

    if(route==='tong'&&k===3&&previous?.arrangement){
      opening='茶已经沏好。他留着原来那项安排的话头，等你开口。';
    }
    if(route==='tong'&&k===4&&b.chapters[2]?.facts?.arrangement){
      opening='内侍拿着上一回定下的差单，停在帘边等他确认。';
      instructions+='查第二章实际那道安排，并依第三章帝已承认的动机和玩家说出的界限作回应。若旧指令仍有效，要明确是撤它、收窄它还是另有新令。 ';
    }
    if(route==='an'&&k===5){
      opening=previous?.mode==='lifted'?'上回的限制已经撤去。今日中宫要重排各处值守，你的住处也列在新册上。':
        previous?.mode==='narrowed'?'上回缩窄的处置仍记在册上。有人呈了新的值守名单，等御前确认沿用哪一条。':
        '御前送来要核对的出入名册。你住处的差事和往来都在这一册里。';
      instructions+='前章如已撤限，今次的新变局须有自己的理由，不把已经撤掉的指令写回来。如只缩限，说明哪一条仍有效。 ';
    }
    if(already){
      opening='旧事已有明确结果。'+short(already.text)+'今日经手的人来回话，照这办法办下去，另有一处为难。';
      instructions+='同一事项已在自由对话或宫务中办定：'+JSON.stringify(already)+'。从当前后果演起，先让当事人说明原处置如今如何执行，再处理留下的责任或选择。勿重新制造原来的争议。 ';
    }
    const beats=d.beats.map(x=>({...x}));
    if(already){
      beats[0].action='由这位实际角色说明已办事项在眼下的具体后果，交代自己亲知的部分。无需重演原来的起因。';
      if(route==='fan'&&k===2){
        beats[1].action='说明旧荐帖撤下以来，原经手人如今如何当差，谁有权调整。未掌此事的人只能交代自己的利害。';
        beats[2].action='当面确认哪道荐帖已撤，依据现在的情况明确原经手人实际留任或改由谁经手。不要再撤一次。';
      }
      if(route==='an'&&k===3){
        beats[0].action='说清先前接续成功的是哪场仪节，并解释眼下需要怎样的另一段补位，或怎样把那门技艺用于下一步。不要再演上一次的缺席。';
      }
    }
    if(!already&&k===2&&route==='fan')opening='一封换人的荐帖递到了御前。值事宫人把当班名册同荐帖并排放下，上头少了几个本该当差的名字。';
    if(!already&&k===2&&route==='tong'&&ctx.romance)opening='御前请你来小坐。旁人一到，给你添的椅子却叫人抬了出去。';
    if(!already&&k===2&&route==='an')opening='今日有人约你到水廊，拿着一张没送进去的拜帖，想问自己以后还能不能登门。';
    if(!already&&k===6&&route==='fan')opening='内务府送来一卷争议账。封纸上的私印模糊，领物那一行还空着。';
    if(!already&&k===10&&route==='tong')opening='雨住得早，廊下摆着一只空盏。御前的人送来一张空帖，没写归期。';
    if(!already&&k===9&&route==='an')opening='有人约你在园里见一面，怀里抱着一叠没送出去的拜帖。';
    const lead=bridge(s,ctx);
    return {opening:lead+opening,beats,continued:!!already,continuity:instructions};
  }
  function people(s){
    const b=s.mainLine.destinyBook;
    return [...new Set([...Object.values(b?.contacts||{}),b?.rival])].filter(id=>active(s,id)).map(id=>({id,name:name(s,id)}));
  }
  // 一章只带一笔可追溯的旧事。私人原话和结果分开，换人时不继承旧人的记忆。
  const threads={
    fan:['坐回席间的人，往后还能把话递给谁？','人留下来，谁肯替她担一回差错？','有人肯具名，查账的钥匙又该交给谁？','有权翻账，是否也能决定用人？','轮到自己人出错，这分工还算数么？','查的是卷，荐人的情面又该怎么算？','避开了人，两处的吩咐若相撞，听谁的？','两边各有所司，受屈的人往哪里递话？','倘若有人要驳的是掌印的人呢？'],
    tong:['旁人也在的时候，他还会如此么？','门一关上，他肯说出自己的打算么？','他听进去了多少，要看下一道吩咐。','没了口谕，两人还怎样相见？','下一次他想留人，会拿什么开口？','御前的好意到了门前，还容人推辞么？','若他有病在身呢？','这份通融落到旁人眼里，谁来担待？','没有人传话的时候，下一回谁先开口？'],
    an:['挡得住生人，会不会也挡了旧交？','旧交有了难处，能帮到哪一步？','出了面，往后的清静还能保住么？','换一班人当值，这办法还能算数么？','若有个无处去的人来敲门呢？','照看旁人的人，自己可有去留的余地？','人手有限，旁人借道又该怎么办？','有路可走，往来会不会反成了负担？','换了生人守门，还能不能照办？']
  };
  const short=t=>String(t||'').trim().replace(/\s+/g,' ').replace(/^(.{54}).{3,}$/u,'$1…');
  function memory(c){
    if(!c)return null;
    if(c.memory)return c.memory;
    const last=c.proof?.at(-1);
    const facts=c.facts||{};
    const old=facts.seat||facts.recommendation||facts.arrangement||facts.resolution||facts.result||
      Object.values(facts).findLast(x=>x?.who&&x.text);
    if(!last&&!old)return null;
    return {by:last?.who||old?.who,result:short(last?.quote||old?.text),choice:short(last?.playerQuote||old?.player),
      action:short(last?.evidence?.[0]?.text)};
  }
  function recollect(s,ctx){
    const chapters=book(s).chapters;
    const past=[];
    for(let k=1;k<ctx.k;k++){
      const c=chapters[k],m=memory(c);
      if(m&&c.done)past.push({k,...m});
    }
    return past;
  }
  function bridge(s,ctx){
    const past=recollect(s,ctx),prev=past.at(-1);
    if(!prev||prev.k!==ctx.k-1)return '';
    const speaker=name(s,prev.by)||prev.by;
    const quoted=prev.result?'「'+prev.result+'」':'';
    if(ctx.k===2&&prev.result){
      if(ctx.route==='fan')return (prev.action||speaker+'那日吩咐过'+quoted)+'今日的当值名册下，压着那晚的座次单。';
      if(ctx.route==='tong'&&ctx.romance)return '一张素笺夹在请帖里，只有你在廊下听过的那句'+quoted;
      if(ctx.route==='an')return '那夜'+speaker+'在门边说过'+quoted;
    }
    const earlier=past.find(m=>m.k===({fan8:5,tong10:1,an10:1})[ctx.route+ctx.k]);
    if(earlier?.result){
      const tie={fan:'旧分工写得分明',tong:'旧笺上留着廊下那句话',an:'头一夜守门时，曾说过这样一句话'};
      return (prev.action||'')+tie[ctx.route]+'「'+earlier.result+'」';
    }
    return prev.action||speaker+'上回说过'+quoted;
  }
  function current(s,ctx){
    return !!ctx&&enabled(s)&&!s.mainLine.finished&&s.mainLine.id===ctx.route&&s.mainLine.stage===ctx.k&&
      s.mainLine.destinyBook?.chapters?.[ctx.k]===ctx.c&&!ctx.c.done;
  }
  function knowledge(lines){
    const known=Object.create(null);
    for(const row of visibleRows(lines)){
      if(row.who&&['say','act'].includes(row.type)){
        const person=known[row.who]??={};
        person[row.type]=short(row.text);
      }
    }
    return known;
  }
  function record(s,ctx,lines){
    if(!current(s,ctx))return false;
    ctx.c.lines=lines.filter(l=>['npc','me','narr'].includes(l.who));
    ctx.c.known=knowledge(ctx.c.lines);
    review(s,ctx,ctx.c.lines);
    return true;
  }
  function paused(ctx){
    if(ctx.cloud)return false;
    const key=ctx.route+ctx.k;
    const decision=lastDecision(visibleRows(ctx.c.lines),key);
    const lastPlayer=ctx.c.lines.findLastIndex(l=>l.who==='me');
    return decision?.mode==='refused'&&decision.index===lastPlayer;
  }
  function system(s,ctx){
    if(ctx.cloud)return courtesy+'你在《红墙引》扮演当场人物。依照本轮指定的 JSON 结构写短句，人物 id 和称谓以可出场表为准。实录只作对话背景，玩家的猜测不能作证。只写有权说的话，不复述游戏的判词、进展或未知项，不添加事实、处分和数值。'+JSON.stringify({时日:fmtTime(),地点:ctx.where,主控:courtPlayer(s),帝性情:s.world?.emperor?.traits});
    return courtesy+'你执笔《红墙引》的多人宫廷戏。用清楚、克制的古白话，一轮一至三小段。玩家只由本人扮演。'+
      '话与动作各署实际人物 id，出入先交代来处。皇帝以御前身份发话，妃嫔按位份交往，宫人按名册中的差事办事；旁白叙述主控时称「你」。有人代为说明时，交代所见、呈报或册据，以原本的身份开口。各人只用亲历或当面传到的消息，依自己的利害与权限办事。旁观、推辞和沉默也是选择，原话未应允的事留白，让经手人先做他有权做的部分。'+
      '只返回 JSON {"narrative":"","scene":{"state":"ongoing","parts":[{"type":"say","who":"人物id","text":"台词"},{"type":"act","who":"人物id","text":"动作"},{"type":"narr","text":"看得见的结果"}]}}。'+
      '【本场信息】'+JSON.stringify({时日:fmtTime(),地点:ctx.where,主控:courtPlayer(s),帝性情:s.world?.emperor?.traits});
  }
  function prompt(s,ctx,end,opening,liveLines=ctx.c.lines){
    if(ctx.cloud){
      const v=cloudView(s,ctx);
      return cloudPrompt(s,ctx,v,cloudScene(s,ctx,v,liveLines),liveLines);
    }
    const {c,beats,k,cast,title,where}=ctx;
    const proof=proofFor(s,ctx,liveLines);
    const identities=roleLookups(s);
    const ordered=beats.map((x,i)=>{
      const id=cast[x.role],backup=identityMove(s,ctx,i);
      const instruction=backup
        ?'此人以自己的身份接话，以下是他有权说明或办理的本关内容：'+backup.split('|')[0]
        :x.action;
      return {关目:i+1,由:id,身份:actualIdentity(s,id,identities),要办:instruction,已演:i<proof.length};
    });
    const next=ordered[proof.length];
    const people=[...new Set([...Object.values(cast),...availableFormer(s,ctx),...witnesses(s,ctx)])].map(id=>{
      const n=s.npcs?.[id];
      return {id,称谓:name(s,id)||id,身份:actualIdentity(s,id,identities),...courtSpeaker(s,id),职掌:n?.lifeArc?.office||n?.servant?.job,
        性情:n?.profile?.traits,交情值:favour(s,id)};
    });
    const log=liveLines.slice(-12).filter(l=>l.who!=='npc'||!roleMismatch(s,ctx,l.name,'say',l.text,identities)).map(l=>[l.who==='me'?'玩家':l.name||'旁白',l.text]);
    return '第 '+k+' 章「'+title+'」·'+where+'。'+
      JSON.stringify({可出场:people,分工:cast,可传话作证:witnesses(s,ctx),玩家位份:s.protagonist.rank,才艺:s.protagonist.skills,分担人选:ctx.route==='fan'?eligibleAllies(s):undefined,
        实际分工:s.palaceOffice?.staffing,换人:c.actorChanges,旧章:recollect(s,ctx),本场已办:proof,各自亲历:c.known,近况:log})+
      romancePrompt(s,ctx)+'\n本章按顺序：'+JSON.stringify(ordered)+ctx.continuity+
      '\n旧章的 by 只亲知自己的 result，known 按人列出亲历片段。choice 是玩家原话或动作，pending 仍是疑问。挑一项相关结果改变当下利害或可行办法；新来的人要有消息来源。'+
      (next?'\n【本轮交棒】下一项待核 '+next.关目+'，由 '+(name(s,next.由)||next.由)+'（'+next.由+'）负责：'+next.要办:'')+
      (opening?'现场已显示。先由经手人带来一件具体麻烦或机会，留下玩家能插手的空隙。':
        '接住末条玩家言行，能办的现在办。可换人、递消息、揭出代价。说定时紧跟一段独立的落实动作。真正缺玩家决定才问一次，尊重拒绝。');
  }
  function paceProgress(s,ctx,lines,p){
    const parts=p.scene?.parts||[];
    const appended=parts.map(part=>part.type==='narr'?{who:'narr',text:part.text}:
      {who:'npc',name:part.who,text:part.text,segments:[part.type==='act'?{act:part.text}:{text:part.text}]});
    return proofFor(s,ctx,[...lines,...appended]).length;
  }
  // 遇到空场、原地往复时，取本章经手人自己能做的下一件事。末项仍走实录核验。
  const moves={
    fan:[
      ['我的座签教人翻了。今日站着倒罢了，明日议事，谁还肯听我一句？','照原座次留席。把改签人的名字也留下。|值事人把座签摆回了原处，在改签那一栏画了个圈。'],
      ['荐帖一准，替我递话的人就要撤走。拿我的名帖去保她，错处也就算到我头上。','这份差事谁荐谁担责，先把两份名册并排摊开。','这道荐帖收回，原经手人照旧当差。往后两班交接，各留一份底。|案头的荐帖被朱笔勾去。'],
      ['验数算我一份。旧交若来问，我只给她看自己签过的那一页。','分工就此写定，方才应下验数的人具名，复核另派一班。|名册上多了一行小字。'],
      ['核查得有两个人署名，日后少一匹绢，两个人都要来回话。','钥匙交给你，另派一人核数同署。|内侍捧出钥匙，交割册上落了印。'],
      ['荐人出了错，先问荐她的人，还是问准她的人？','用人归御前裁定，荐者另留姓名。'],
      ['卷宗封纸上有私印，领物的那页却少了一笔。我怕先把递卷的人押了。','原卷封存，另誊一份按名对查，递卷人先回去当差。|封条贴牢，副本留在案上。'],
      ['我也在案房当差，核数可以，那枚玉扣的来历我却说不准。','两人同验一册，荐人者在此案回避。|回避一条写入差册。'],
      ['两边都凭差单来领钥匙，开匣的时辰却差了一刻。','今日照旧分工，值事启匣，复核人关门前核对。旧单上兼领一句作废。|新差单递给值事人。'],
      ['这封复核帖退了三回，每回都退到被问的人手里。','这封复核帖另派人受理，原经手人无权退件。|案边的女官收下复核帖。'],
      ['这枚印一盖就结案，她连说错了一个数的机会也没有。','那笔数重算。掌印的人也须准旁人复核。|告示挂出，错数旁补了一行朱字。']
    ],
    tong:[
      ['雨歇之前，这儿倒还清静。陛下也在廊下，我去看一眼刚开的荷花，你们且坐。','朕叫他们把茶单留下。你肯说的时候，再挑一样。|他把两只杯子倒扣，撤了催茶的人。'],
      ['门口那把椅子是才撤的。我只看见他们搬，没听见缘故。','人前照旧请安，私下的邀帖，朕自己写。|他把一张没盖印的帖子搁在茶盏旁。'],
      ['那回的安排，是朕自作主张。今日又有人来问要不要替你回话。','朕原怕失了体面，竟没先问你。|他把拟好的回话揉成一团。'],
      ['方才那道口谕，又要替你回话了。','口谕收回。这一次由你亲口说。|帘外的脚步折了回来。'],
      ['朕在门外。今夜可愿见朕？','往后有人问起，朕先问你的意思，再答旁人。'],
      ['赏单背页是朕添上的。朕想留你用饭，却写成了差事。','附带那道安排撤了。赏单你自看，饭朕自己用。|他抹去背页的字。'],
      ['那道口谕是朕差人传的。这灯一提，他们就敢替你开门么？','往后先通报，未允便不进。|他退到阶下，把灯留在门外。'],
      ['原说探病，送来的却是留宿牌。','留宿牌就此撤下。今夜太医值守。|留宿牌被取下，药方压回托盘。'],
      ['问帖只问经手人，出令的倒不用答。','发命令的是朕，责任由朕担。传话的人免罚。|问帖上的名字被划去。'],
      ['这回来问你，朕也预备好独自走回去。','往后朕自己来问。你摇一摇头，朕便知道了。|他把传召牌放下，退到廊外。']
    ],
    an:[
      ['雨声大，外头一叫门，里头就开了。方才连来人是谁都没问。','我先在门外留名，等里面回了话才进。|她退到檐下，在门簿上写了自己的名字。'],
      ['我听说门口添了规矩，误以为你连我也不愿见了。','我收回那句你有意疏远我的话。往后我自己来问。|她当着传话人的面撕了回帖。'],
      ['礼行到一半，接手的人病了。这一节空着，可有人能接？','这段合礼，仪节照此继续。|帘后响起下一声鼓。'],
      ['有人要把夜间出入一概停了，连取药也得候到天明。','夜里只限无帖的访客，取药的照旧。|守门人将药房一行从禁单上勾去。'],
      ['清点住处时，值夜的人也要换班。','值日名册可查，哪一夜谁当差都写在上头。','原宫照住，出入恢复定例，旧人照差。|换班的签子收回匣中。'],
      ['我想借宿一夜，怕有人跟来问。若能去值房隔间，我愿去那里。','安置由她选，值房隔间留一夜。|那张安置签递给来客，她点了头，把签收进袖里。'],
      ['我愿去试一回这份差，又怕这里缺人。','先留原差，试差由当值的人排定代班再去。|代班的时辰写进交接簿。'],
      ['檐沟里的积水漫到了鞋面，从内院绕又得惊动你。','先绕行外廊，今日就疏沟。|路标立在廊口，扫水的人下了石阶。'],
      ['我每回登门，你这里都得备答礼。叫我怎么好常来？','往后登门先问，不必回礼。|她把拜帖放回袖中。'],
      ['换班的人不晓得见人先通报，只认得几张熟脸。','来客先报，里面不便就回空签，急事另递值房。|值守册挂在廊下，新旧两班各读了一遍。']
    ]
  };
  const rulerReport={
    fan1:['朕方才看过名册，原来那一席的座签被人挪过。先把改签的人和缘由说清。'],
    fan2:['这份荐帖准下去，原经手的人就要撤走。朕要先听谁能担这差事，再决定名册如何改。','荐谁，出了错就问谁。朕先听两份当值名册有什么不同。'],
    fan3:['眼下验数还少一人具名。朕先把要担的责说清，看谁有资格接下。'],
    fan6:['封纸上有私印，领物那一页却少了一笔。先留原卷，免得问到递卷的人便算结案。'],
    fan7:['这份荐帖上有两人。先让他们各说自己能办的事，朕凭同一条核查办法看。'],
    fan8:['两边拿的是两份差单，却来领同一串钥匙。朕先把各自接到的吩咐核对清楚。'],
    fan9:['这份复核帖三次退回原经手人。朕要给递帖的人另留一个能说清理由的去处。'],
    tong1:['朕在廊下避了这一阵雨。既碰见了，你若不赶着回去，便坐一会儿。'],
    tong2:['门口那把椅子是照朕的吩咐撤的。旁人到了，朕又把席位挪远了些。'],
    tong8:['朕原叫他们按探病备茶，那张留宿牌却送到了案上。探望由你自己定。'],
    an1:['朕听守门人说，雨声一大，门内没问清来人就开了门。','门禁照这一条办：访客先在门外留名，由里面的人回话再开门。|值守人在门簿上补记了问名和通报的办法。'],
    an2:['那张拜帖夹了旁人的议论，送帖的人误会你有意疏远。朕拿来给你看。','就照她送来的回帖，把误传收回。以后她若登门，先由本人问过。|退回的帖子上已划去那句误传。'],
    an4:['有人拿夜间门禁来问朕，说连往药房去也想一并停了。先听清他们凭的是什么。'],
    an5:[null,'值日名册可查。朕让人把经手名字翻给你看，哪一班当差由册子作证。'],
    an6:['门外有人递了借宿的信，说她怕原住处的人追来，愿先去值房隔间避一夜。朕让值守的人先问清她的意思。'],
    an7:['这是当值处送来的试差荐帖。先问名册上的人愿不愿领差，再看原处由谁接手。'],
    an8:['还伞的人刚递了话，墙根那道檐沟积水漫过了路。朕来看看外廊可否暂借。'],
    an9:['邻宫送回一叠拜帖，附了话：每次登门都得备答礼，她过意不去。','往后登门先问，不必回礼；彼此不便时，凭空签回话。|值事宫人把附礼的拜帖收回匣中。'],
    an10:['交班的人送来了值守册。门口那一班肯认旧人的脸，换了新手，来客该怎么通报却还没写。']
  };
  function identityMove(s,ctx,n){
    const role=ctx.beats[n]?.role,id=ctx.cast[role],key=ctx.route+ctx.k;
    if(!id)return '';
    if(isEmperorInSave(s,id)&&courtSubstitutes.has(role)){
      if(ctx.title==='夹在折子里'&&n===0)return '案角这张纸不是内侍经手的。既到了御前，朕听你亲口说。';
      if(ctx.title==='灯下不见客'&&n===0)return '朕让门口值事暂且退开。有一桩私事，想当面问你。';
      return rulerReport[key]?.[n]||'';
    }
    if(key==='fan7'&&n===0&&!archiveOffice(s,id))return '这份荐帖上有我的名字。数目我愿同她对一遍，牵扯到自己的那一项，请另找人核对。';
    if(key==='an7'&&n===0&&!realAttendant(s,id))return '这份荐帖提了试差。先问在岗的人愿不愿去，两边说好了代班，再定交接。';
    return '';
  }
  function unquoted(text){
    return String(text||'').replace(/「[^」]*」|『[^』]*』|“[^”]*”|‘[^’]*’|"[^"]*"|（[^）]*）|\([^)]*\)/g,' ');
  }
  function roleMismatch(s,ctx,id,type,text,identities){
    const role=actualIdentity(s,id,identities),own=unquoted(text).trim();
    if(type==='say'){
      // A quotation can contain a servant's words without turning the current speaker into a servant.
      const self=mark=>new RegExp('(?:^|[。！？；：，、,:]\\s*)(?:'+mark+')').test(own);
      if(role==='妃嫔'&&self('奴婢|奴才|朕'))return true;
      if(role==='皇帝'&&(self('奴婢|奴才|臣妾|嫔妾|本宫')||
        /(?:我|朕).{0,7}(?:想借宿|愿借宿|来借宿|愿去试.{0,5}差|也在案房当差)|陛下也在.{0,5}廊下/.test(own)))return true;
      if(role==='宫人'&&self('朕|本宫(?!的|门|院|里|外|内|这边|此处)|臣妾|嫔妾'))return true;
      // Retelling an imperial decision is allowed; claiming to issue one is not.
      if(id!==ctx.ruler&&id!==ctx.cast.judge&&/^(?:(?:本宫|我|臣妾|嫔妾)[，、 ]*)?(?:(?:这就|当场|今日|亲自|现下|立即|当即|就)[， ]*)?(?:下旨|传本宫旨意|裁定将|下令将|着将).{0,30}(?:降位|冷宫|赐死|宫权|拘押)/.test(own))return true;
    }
    if((ctx.route==='fan'&&ctx.k===7||role==='皇帝')&&!archiveOffice(s,id)&&/(?:我|朕|本宫).{0,7}在案房.{0,4}当差/.test(own))return true;
    return false;
  }
  function intervene(s,ctx,lines,parts){
    const n=proofFor(s,ctx,lines).length;
    const beat=ctx.beats[n],safe=identityMove(s,ctx,n);
    if(!beat||((ctx.continued||card(s,ctx.k)===legacyTong[ctx.k-1])&&!safe))return parts;
    const actor=ctx.cast[beat.role],key=ctx.route+ctx.k;
    const player=lines.findLast(l=>l.who==='me');
    if(player&&(/告退|先回去|先离开|不等了/.test(player.text)||scenePaceProtected(player.text)))return parts;
    if(!actor||(!active(s,actor)&&!isEmperorInSave(s,actor)))return parts;
    const advanced=paceProgress(s,ctx,lines,{scene:{parts}})>n;
    const fresh=parts.some(x=>x.who===actor&&!lines.some(l=>l.text===x.text));
    const final=n===ctx.beats.length-1;
    const decision=lastDecision(visibleRows(lines),key);
    let move=safe||moves[ctx.route][ctx.k-1][n];
    if(final){
      if(!player)return parts;
      if(decisionRules[key]&&(!decision||['refused','unclear'].includes(decision.mode))){
        // 尚未授权的事止于眼下可撤回的一步，既不假授钥匙也不替玩家应约。
        const hold={fan4:'钥匙收回匣里，封条上只落了经手人的名。',fan5:'荐人一栏暂留空白，已有的差事仍按旧例办。',tong5:'门外的脚步退到阶下，帘子没有动。',an3:'司礼的把乐谱合上，先撤下空着的那张凳子。'}[key];
        if(hold&&(!parts.length||decision?.mode==='refused'||parts.some(p=>p.who===actor&&outcomes[ctx.route][ctx.k-1].at(-1).test(p.text)&&!/[？?]/.test(p.text)))){
          return [{type:'narr',text:hold}];
        }
        return parts;
      }
      if(key==='fan5'){
        if(decision.mode==='share'&&!eligibleAllies(s).length)return parts;
        if(decision.mode==='share')move='用人由盟友分担，各领一册，各自具名。';
        if(decision.mode==='own')move='往后用人由你裁定，出了错先问你。';
      }
      if(key==='tong1'){
        const preference=visibleRows(lines).findLast(r=>spokenDetail(r));
        if(preference)move='你说的「'+short(preference.text).replaceAll('|','')+'」，朕记得。|他把那句话写在茶单背面，折起放进袖中。';
        else if(lines.some(l=>l.text===move.split('|')[0]))return parts;
      }
    }
    if(advanced||fresh&&!ctx.c.stalls)return parts;
    if(parts.some(p=>p.type==='say'&&p.who!==actor&&witnesses(s,ctx).includes(p.who))&&!ctx.c.stalls)return parts;
    if(final&&key==='tong3'&&!visibleRows(lines).some(r=>r.type==='player'&&dissent(r)))return parts;
    if(player&&parts.length&&!ctx.c.stalls&&(/^(请|如果|若|倘)|[？?]/.test(player.text)||/心想/.test(player.text)))return parts;
    if(final&&key==='fan8'&&s.palaceOffice?.staffing)move='人手仍照「'+s.palaceOffice.staffing+'」。'+move;
    const [text,action]=move.split('|');
    const result=[{type:'say',who:actor,text}];
    if(final&&key==='an10'){
      const first=recollect(s,ctx).find(m=>m.k===1);
      // 只让当年守门的本人把旧规转交给新班。
      if(first?.by===ctx.cast.low&&first.result&&!isEmperorInSave(s,first.by)&&active(s,first.by)){
        result.unshift({type:'say',who:first.by,text:'那一晚，我说的是「'+first.result+'」今日也说给新班听。'});
      }
    }
    if(action)result.push({type:'narr',text:action});
    return result;
  }
  function limitPayload(p,ctx,s=state,liveLines=ctx.c.lines,ongoing=false){
    if(ctx.cloud){
      const v=cloudView(s,ctx),b=cloudScene(s,ctx,v,liveLines),allowed=new Set(Object.values(v.cast));
      const parts=cloudParts(s,ctx,p,b);
      const addressed=cloudAddress(b,liveLines);
      const answering=liveLines.at(-1)?.who==='me'&&b.present.length;
      if(answering&&parts.length&&!parts.some(x=>x.type==='say'&&(!addressed||x.who===addressed))){
        ctx.rejection='缺少本人回应';parts.length=0;
      }
      const accepted=parts.length>0;
      if(b.step&&!answering&&!liveLines.some(l=>l.text===b.step))parts.unshift({type:'narr',text:b.step});
      if(!parts.length&&!answering&&!liveLines.length)parts.push({type:'narr',text:b.pressure});
      for(const key of Object.keys(p))delete p[key];
      Object.assign(p,{scene:{state:'ongoing',where:ctx.where,who:Object.values(v.cast)[0]||'',speakers:[...allowed].filter(id=>parts.some(x=>x.who===id)),parts},statePatch:{},changes:[],options:[],todo:[],narrative:''});
      return accepted;
    }
    const allowed=new Set([...Object.values(ctx.cast).filter(id=>active(s,id)||isEmperorInSave(s,id)),...availableFormer(s,ctx),...witnesses(s,ctx)]);
    const sc=p.scene&&typeof p.scene==='object'?p.scene:{};
    const actor=who=>{
      if(typeof who!=='string'||!who.trim())return '';
      if(allowed.has(who))return who;
      const key=canonicalSceneWho(who);
      return allowed.has(key)?key:'';
    };
    sc.where=ctx.where;
    const identities=roleLookups(s);
    const rain=ctx.route==='tong'&&ctx.k===1&&ctx.title==='偷闲';
    const companion=rain&&ctx.cast.low!==ctx.ruler?ctx.cast.low:'';
    if(rain&&!companion&&!proofFor(s,ctx,liveLines).length){
      sc.parts=(Array.isArray(sc.parts)?sc.parts:[]).filter(part=>
        !(part?.type==='say'&&actor(part.who)===ctx.ruler&&/陛下也在|奴婢|奴才|你们且坐/.test(part.text||'')));
    }
    let wrongRole=false,badCastSpeaker=false;
    if(Array.isArray(sc.parts)){
      sc.parts=sc.parts.flatMap(part=>{
        if(!part||typeof part.text!=='string'||!part.text.trim())return [];
        const fromNarrator=text=>text.replace(/「[^」]*」|『[^』]*』|“[^”]*”|(?:两位|三位|几位|各位|别宫的|那位)小主|小主们|小主/g,m=>m==='小主'?'你':m);
        if(part.type==='narr')return [{type:'narr',text:fromNarrator(part.text)}];
        if(!['act','say'].includes(part.type))return [];
        const who=actor(part.who);
        const wrong=roleMismatch(s,ctx,who,part.type,part.text,identities);
        const serving=companion&&who===companion&&/(?:退|到|在|去).{0,10}(?:廊外|门外|帘外|廊下)?(?:候命|听候差遣)|(?:替|为)(?:您|小主|陛下).{0,6}通传/.test(unquoted(part.text));
        if(wrong||serving){
          if(who===companion)wrongRole=true;
          if(Object.values(ctx.cast).includes(who))badCastSpeaker=true;
          return [];
        }
        return who?[{type:part.type,who,text:part.type==='act'?fromNarrator(part.text):part.text}]:[];
      });
    }else sc.parts=[];
    // 只采纳实际留在气泡里的模型段落。纠偏和本地补演不产生笔墨回执。
    const generated=new Set(sc.parts);
    if(wrongRole&&!proofFor(s,ctx,liveLines).length&&active(s,companion)){
      // Repair this opening beat with her own invitation, before the emperor's valid lines.
      sc.parts=sc.parts.filter(part=>part.who!==companion);
      sc.parts.unshift({type:'say',who:companion,text:moves.tong[0][0]});
    }
    if(!ongoing&&!liveLines.some(l=>l.who==='me')&&sc.parts.length){
      // 开场只演出起因，不能在玩家读到第一句话前将整章办完。
      while(sc.parts.length&&paceProgress(s,ctx,liveLines,{scene:sc})>=ctx.beats.length)sc.parts.pop();
    }
    if(ongoing||!sc.parts.length||badCastSpeaker)sc.parts=intervene(s,ctx,liveLines,sc.parts);
    sc.who=sc.parts.findLast(x=>x.type==='say')?.who||liveLines.findLast(l=>l.who==='npc')?.name||ctx.who;
    p.narrative='';
    delete sc.line;
    delete sc.ledger;
    sc.speakers=[...new Set(sc.parts.map(x=>x.who).filter(Boolean))];
    delete sc.skillTest;
    delete sc.npcActivity;
    p.scene=sc;
    p.statePatch={};p.changes=[];p.options=[];p.todo=[];
    delete p.mainBeat;delete p.chapterBeat;delete p.dossier;
    return sc.parts.some(part=>generated.has(part));
  }
  // 用已经显示的段落核对关目。玩家改口后重新核对，以服从玩家最后明确作出的决定。
  const outcomes={
    fan:[
      [/座签|席位|座次|挪出|(?:我这|我原|这|那|原来那|原)一?席|(?:挪|移|调).{0,8}柱后/,/留座|留席|照.{0,8}(?:一席|座次)|(?:翻|放|摆|搁).{0,9}座签.{0,5}(?:回来|回去|回原处)|座签.{0,6}(?:放回|翻回)|换.{0,6}一席/],
      [/荐帖|荐用|传话|撤走|旧人/,/荐|差事|当值|担责|问责/,/(?:撤|收回|驳回).{0,10}(?:荐帖|荐用)|(?:旧人|原来.{0,6}人|原经手人|原来.{0,6}女官).{0,8}(?:留任|留下|照旧当差)/],
      [/认下|算我一份|愿担|联名|署名|具名|同办/,/(?:具名|署名|联名|认领|共同担责|分工|各领|同办)/],
      [/核查|钥匙|共同署名|共同担责/,/(?:交|还|给|领|接).{0,12}(?:钥匙|核查)|(?:钥匙|核查).{0,14}(?:交|还|给|归)/],
      [/问责|荐人|用人|出了错|担责/,/裁定|裁决|分担|定夺|领差|用人|荐人/]
    ],
    tong:[
      [/廊|候|引|御前|陛下/,/记得|记着|你说|你爱|你喜|依你/],
      [/请帖|邀|座|差|请安|门/,/撤|留坐|客座|照旧|照例|改|邀|请安/],
      [/请帖|邀|约|试探|替你|座|吩咐|避嫌/,/原想|原怕|原以为|当时|没问|未问|试探|避嫌|有意/],
      [/替你|界限|越界|旧例|吩咐|口谕|试探/,/收回|撤回|撤下|撤了|叫回|别传|不用传|已改/],
      [/可愿|肯见|愿见|门外|可否|能否|可让|求见/,/以后|往后|从今|下次|再有|愿同你|愿与你/]
    ],
    an:[
      [/门|钥匙|搜屋|出入|清点/,/出入|钥匙|值守|清点|留名|登记|门禁/],
      [/误|以为|听说|撇下|疏远/,/收回|收口|澄清|说清|不再传|不往外传/],
      [/礼|仪|补台|代奏|接这一段/,/礼.{0,8}(?:继续|照常|照此)|(?:继续|接着|照常).{0,8}(?:礼|奏)|序乐照此继续/],
      [/限制|限你|值守|避嫌|处置|出入|门禁|往来/,/撤|照旧|照例|改为|只许|只限|只守|各担|各管/],
      [/封殿|清点|出入|更换|换人|住处|去处/,/担保|作证|亲眼|名册|存证|证据|可查/,/原宫.{0,8}(?:照住|照旧)|住处.{0,8}(?:照旧|不变)|仍住|恢复定例/]
    ]
  };
  const legacyOutcomes=[
    [/御前|传话|带你/,outcomes.tong[0][1]],
    [/调开|御前|门口/,/私事|迟迟|难处|一直|顾虑/],
    [/原打算|原想|要定|代价/,/改|收回|另办|重新/],
    [/偏爱|撤回|受损|成例/,/改|批示|破例|收回|撤回/],
    [/旧纸|记得|上回|那日/,/愿|以后|往后|下一回/]
  ];
  const hedged=/^(?:要是|倘|若|如果|假如)|(?:改日|明日|来日|等.{0,12}再|待.{0,12}再)|(?:据说|听闻|传话说)|(?:只是|不过是).{0,8}(?:问|打算|商量)/;
  const tentative=/[？?]|(?:还没|尚未|并未|不曾|没有|未曾|不准|不必|不肯|不愿|不接|不收|不会|不能|拒绝|作罢|取消|待议|再议)/;
  const hardReject=/不肯|不愿|不想|不接|不要|不必|不归|不由|不掌|拒绝|作罢|取消|不(?:弹|奏|抚琴|唱|绣|跳|领|收|见|继续|相守|和好)|不再(?:往来|相见|继续|见)|就此别过|就到这里|收回.{0,8}(?:话|答应|答复)|各自安好|到此为止|以后别来|请.{0,5}回吧/;
  const conditional=/(?:若|如果|除非|前提|只要|要是|倘|否则|还要看|得看|但须|还须|要等|方肯|才愿|再议|再说|尚未决定)/;
  const decisionRules={
    fan4:[['accept',/(?:我|本宫|臣妾|嫔妾)(?:愿(?:意)?|肯|来|便|就|这就)?(?:接|领|收|掌|接手).{0,8}(?:核查|差事|钥匙)|(?:钥匙|核查).{0,6}(?:我|本宫|臣妾|嫔妾)(?:来|愿|便|就)?(?:领|接|掌)|(?:我|本宫|臣妾|嫔妾)(?:愿意|愿).{0,6}担.{0,6}核查/]],
    fan5:[
      ['court',/(?:请|交|归|由|让)(?:御前|陛下|皇上|皇帝).{0,8}(?:裁定|定夺|做主|决定|分派|掌管|安排|来定|经手)|(?:日常用人|人事).{0,7}(?:归|交|由)(?:御前|陛下|皇上|皇帝)/],
      ['share',/(?:请|交|归|由|让)(?:盟友|本系|我这一系|自己这一系).{0,8}(?:分担|各管|各领|共管|领|办)|(?:盟友|本系|我这一系).{0,5}(?:分担|共担)/],
      ['own',/(?:用人|荐人|人事|宫务).{0,8}(?:由|归)?(?:我|本宫|臣妾|嫔妾).{0,4}(?:裁|定|经手|分派|打理|做主)|(?:我|本宫|臣妾|嫔妾)(?:来|自行|亲自).{0,6}(?:裁定|定夺|掌管|分派|定|管)/]
    ],
    tong5:[['willing',/(?:我|臣妾|嫔妾)?(?:愿意|愿|想|肯|盼).{0,10}(?:继续.{0,8}(?:关系|情分|往来|走)|再续.{0,7}(?:情分|旧情|这段)|从头来过|重新开始|重新来过|重新来|重归于好|和好|相守|一心|共度|在一起|走下去|往下走|好好相处)/]],
    an3:[['perform',/(?:我|本宫|臣妾|嫔妾)(?:愿|来|便|就|这就|可|能)?(?:替.{0,8})?(?:代弹|补奏|补台|献艺|弹|奏|抚琴|歌|唱|跳|舞|写|画|绣)|愿.{0,9}(?:弹|奏|抚琴|歌|舞|补台)/]]
  };
  const decisionTopics={
    fan4:/核查|钥匙|接任|领差|接这|接手/,
    fan5:/御前|盟友|裁定|定夺|用人|分担|人事|自己来/,
    tong5:/继续|相守|和好|情分|旧情|关系|再见|见你|见陛下|别进|不见|重新|从头|往下走/,
    an3:/献艺|代弹|奏|弹|抚琴|补台|这节礼|这一节|唱|绣|跳|写|画/
  };
  const isQuoted=text=>/(?:听说|转述|你说过|我.{0,4}(?:没说|未说)|说过.{0,2}[「『“"])/.test(text);
  const sentences=text=>String(text||'').split(/(?<=[。！？!?；\n])/u).map(t=>t.trim()).filter(Boolean);
  function speaker(who){
    return canonicalSceneWho(who)||String(who||'').trim();
  }
  function visibleRows(lines){
    return lines.flatMap((line,index)=>{
      if(line.who==='me'){
        if(line.text==='（结束对话）')return [];
        const parts=Game.playerSegs(line.text)||[];
        return parts.map(p=>({type:p.act?'playerAct':'player',text:p.act||p.text,who:'me',index,full:line.text}));
      }
      if(line.who==='npc'){
        const parts=line.segments||((line.text.match(/（[^（）]*）|[^（）]+/g)||[]).map(text=>
          text.startsWith('（')?{act:text.slice(1,-1)}:{text}));
        return parts.map(p=>({type:p.act?'act':'say',text:p.act||p.text,who:speaker(line.name),index}));
      }
      return line.who==='narr'?[{type:'narr',text:line.text,who:'',index}]:[];
    });
  }
  function lastDecision(rows,key){
    const topics=decisionTopics[key],rules=decisionRules[key];
    if(!rules)return null;
    let decision=null;
    for(const row of rows.filter(r=>r.type==='player'||key==='an3'&&r.type==='playerAct'&&!/心想|想起|想要|打算|正要|作势/.test(r.text))){
      const full=row.full||row.text;
      for(const sentence of sentences(row.text)){
        const clauses=sentence.split(/[，,；。]/).filter(Boolean);
        const modes=clauses.flatMap(c=>{
          if(hardReject.test(c))return [];
          if(row.type==='playerAct'&&/抚琴|弹奏|唱起|起舞|落笔|绣起|拨.{0,5}琴弦|奏.{0,5}曲/.test(c))return ['perform'];
          return rules.filter(([,match])=>match.test(c)).map(([mode])=>mode);
        });
        const scoped=topics.test(sentence);
        const refusal=hardReject.test(sentence)||(key==='tong5'&&/只.{0,5}(?:许|准|让).{0,7}(?:进|避雨)|(?:今日|今夜)?不见|别进来/.test(sentence));
        const reverse=/收回.{0,8}(?:方才|刚才|适才|先前|答应|那话|的话)|改主意|方才.{0,8}(?:作罢|不算)/.test(sentence);
        if(!modes.length&&!scoped&&!reverse&&!(refusal&&key==='tong5'))continue;
        const positive=modes.length>0&&!conditional.test(full)&&!isQuoted(full)&&!/[？?]|(?:吗|么|可否|能否)[。！…]*$/.test(sentence);
        const vague=clauses.some(c=>/我(?:还|仍)?(?:没想好|拿不定)|先别|只是问问|等等/.test(c));
        if(positive&&!vague&&new Set(modes).size===1&&(!refusal||key==='fan5'&&!clauses.some(c=>rules.some(([,match])=>match.test(c))&&hardReject.test(c))))decision={mode:modes[0],quote:full,index:row.index};
        else if(refusal||reverse||modes.length||conditional.test(full)||vague)decision={mode:refusal||reverse?'refused':'unclear',quote:full,index:row.index};
      }
    }
    return decision;
  }
  function utterance(row,pattern,allowQuestion=false){
    // 一句话中已做的事与日后打算分开核对，不把后半句的将来时套到前半句。
    return !!pattern&&sentences(row.text).map(t=>t.split(/[，,](?=明日|改日|来日)/)[0]).some(text=>pattern.test(text)&&!hedged.test(text)&&
      (allowQuestion||!tentative.test(text)));
  }
  function seatResolution(s,ctx,rows,from,options,pattern){
    const c=ctx.cast.low,npc=s.npcs?.[c];
    const names=[...new Set([name(s,c),npc?.name,npc?.realName,c].filter(Boolean))]
      .map(n=>String(n).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
    const explicit=/座签.{0,8}(?:翻回|摆回|放回|归位|摆定)|(?:翻回|摆回|放回|摆好|换上|重新摆).{0,12}座签|(?:留|添|换).{0,8}(?:一席|座签)/;
    const finalPlace=/(?:在此席留|仍坐原席|坐回原位|此席(?:就|便|仍)?(?:留|归)|照(?:此例|原(?:位|席|次序))|(?:左手|右手|左侧|右侧|东首|西首).{0,3}第[一二三四五六七八九十两0-9]+(?:位|席))/;
    const deny=/(?:撤去|撤掉|取消|不给|不许她坐|不准她坐|不许落座|不得落座|仍(?:无席|不许入席))|(?:此席|座次|席位).{0,5}(?:作罢|另议)/;
    const notDone=/并非|不是|险些|差点|将要|正要|想要|想让|打算|本想|曾经|原已|还未|尚未|刚要|还没|等她|才好|才可|若|倘|假如|如果|听说|转述/;
    const recent=rows.filter(r=>r.index>from&&(r.type==='act'||r.type==='narr'));
    // 认两类可见结果：席签已经安置，或裁定对象实际入座。判断后者时不从玩家转述取证。
    const moved=recent.find(r=>utterance(r,explicit));
    const placed=names?recent.find(r=>{
      const target=r.type==='act'&&r.who===c?'(?:'+names+'|她)?':'(?:'+names+')';
      const sits=new RegExp('^'+target+'(?:便|遂|也|这才|已|方才|随即|应声|依言|依礼|照旨|按旨|按座次|俯身|欠身|转身|敛衽|含笑|缓缓|在[^，。；！？]{1,14}){0,6}(?:落座|入座|就座|坐下|坐定|坐回(?:原席|原位))');
      return sentences(r.text).some(t=>t.split(/[，、]/).some(clause=>sits.test(clause.trim())&&!notDone.test(clause)&&
        !hedged.test(t)&&!tentative.test(clause)&&!isQuoted(t)));
    }):null;
    const rest=options.filter(r=>utterance(r,pattern)||
      !!placed&&sentences(r.text).some(t=>finalPlace.test(t)&&!hedged.test(t)&&!tentative.test(t)&&!notDone.test(t)&&
        (new RegExp(names).test(t)||(placed.index>=r.index&&/^(?:此席|这席|原席)/.test(t)))));
    const row=rest.find(r=>!options.some(later=>later.index>r.index&&utterance(later,deny,true))&&
      (ctx.continued||!!moved||!!placed));
    return row?{row,witness:moved||placed}:null;
  }
  function sequelProof(s,ctx,rows){
    const d=card(s,ctx.k);
    const proof=[];
    let from=-1;
    const witnessed=(row,pattern)=>sentences(row.text).some(t=>pattern.test(t)&&!hedged.test(t)&&!isQuoted(t)&&
      !/[？?]|(?:不会|不能|不曾|尚未|还没|没有|并未|未必|没有|正要|试着|准备|拟将|打算|可以|想把|应该|稍候|将来|将要|(?:等|待).{0,10}再)/.test(t));
    for(const [i,beat] of ctx.beats.entries()){
      const final=i===ctx.beats.length-1,actor=ctx.cast[beat.role],saved=ctx.priorProof?.[i];
      const options=rows.filter(r=>r.index>from&&r.type==='say'&&
        (r.who===actor||saved?.who===r.who&&saved.quote===r.text));
      const turn=final?rows.findLast(r=>r.index>from&&(r.type==='player'||r.type==='playerAct')):null;
      const said=options.find(r=>!final?utterance(r,beat.proof,true):turn&&r.index>turn.index&&witnessed(r,beat.proof));
      if(!said)break;
      let evidence=[];
      if(final){
        const action=rows.find(r=>r.index>=said.index&&(r.type==='narr'||r.type==='act'&&r.who===said.who)&&witnessed(r,d.witness));
        if(!action||rows.some(r=>r.index>said.index&&(r.type==='narr'||r.who===said.who)&&witnessed(r,d.revoked)))break;
        evidence=[{type:action.type,who:action.who,text:action.text}];
      }
      proof.push({who:said.who,quote:said.text,type:said.type,playerQuote:turn?.full||'',answer:'',evidence});
      from=said.index;
    }
    return proof;
  }
  // 回答若具体沿用了玩家给出的办法，核对共同的实词，不要求双方复述同一句章程。
  function carriesChoice(rows,row){
    const choice=rows.findLast(r=>r.type==='player'&&r.index<row.index);
    if(!choice||isQuoted(choice.text)||conditional.test(choice.text)||hardReject.test(choice.text)||/[？?]/.test(choice.text))return false;
    if(!utterance(row,/先|再|就|只|照|改|从|已经|往后|以后/))return false;
    const terms=new Set();
    for(const [,word] of choice.text.matchAll(/(?=([一-龥]{2}))/g)){
      if(row.text.includes(word)&&!/我|你|她|咱|这个|那个|可以|就是|知道|怎么|这样|先把|咱们|今日|以后|往后/.test(word))terms.add(word);
    }
    return terms.size>=2;
  }
  const dissent=r=>/不该|不必|不要|不能|不肯|不愿|不想|不成|不许|不接受|(?:凭什么|何必).{0,10}替我|(?:莫|别).{0,6}替我/.test(r.text)&&!isQuoted(r.text);
  function spokenDetail(r){
    if(r.type!=='player'||isQuoted(r.text)||conditional.test(r.text)||/[？?]|不想说|不愿说/.test(r.text))return '';
    return r.text.match(/(?:不爱|喜欢|偏爱|惯喝|惯用|偏好|常喝|素来用|爱|喝不惯|吃不惯|怕|常去|惯常|每天|每晚)([^。，！？；]{2,16})/)?.[1]||'';
  }
  function proofFor(s,ctx,lines){
    const rows=visibleRows(lines);
    if(ctx.k>5)return sequelProof(s,ctx,rows);
    const key=ctx.route+ctx.k;
    const patterns=(ctx.route==='tong'&&!ctx.romance?legacyOutcomes:outcomes[ctx.route])[ctx.k-1];
    const decision=lastDecision(rows,key);
    const proof=[];
    let from=-1;
    const actionEnding=['fan2','fan4','tong4','an3'];
    for(const [i,beat] of ctx.beats.entries()){
      const final=i===ctx.beats.length-1;
      const id=ctx.cast[beat.role];
      const recorded=ctx.priorProof?.[i];
      const options=rows.filter(r=>r.index>from&&(r.who===id||recorded?.who===r.who&&recorded.quote===r.text)&&(r.type==='say'||final&&r.type==='act'&&actionEnding.includes(key))&&
        (!final||!decisionRules[key]||decision&&r.index>decision.index));
      const staffing=final&&key==='fan5'?{
        court:/(?:归|由|交给|交由|请)御前|朕(?:来|亲自).{0,8}(?:裁|定|安排)|(?:裁定|用人|决定).{0,7}(?:照旧|归御前)/,
        share:/分担|各领|共同/,
        own:/自行|由你|你来|交你|(?:用人|荐人).{0,8}(?:由|归).{1,8}裁定/
      }[decision?.mode]:null;
      const seat=final&&key==='fan1'?seatResolution(s,ctx,rows,from,options,patterns[i]):null;
      const row=final&&key==='fan1'?seat?.row:options.find(r=>(utterance(r,patterns[i],!final)||final&&key==='an1'&&carriesChoice(rows,r)||i===0&&ctx.continued&&utterance(r,dailyOutcomes[ctx.route][ctx.k]))&&(!staffing||utterance(r,staffing)));
      if(!row)break;
      let playerQuote='',answer='',evidence=[];
      if(final){
        const reversed={
          fan4:/收回|撤回|暂扣|不给|不交|另派|不许.{0,5}掌/,
          fan5:/作罢|取消|另议|待议|收回.{0,8}成命/,
          an3:/(?:这节|这一节|仪节|序乐|典礼|场礼).{0,10}(?:取消|作罢|中止)|(?:取消|中止).{0,10}(?:仪节|序乐|这节礼)/
        }[key];
        if(reversed&&options.some(r=>r.index>row.index&&utterance(r,reversed,true)))break;
      }
      if(final&&decisionRules[key]){
        if(!decision||['refused','unclear'].includes(decision.mode)||decision.index>=row.index)break;
        playerQuote=decision.quote;
        answer=decision.mode;
        if(key==='an3'){
          const arts={琴:/弹|琴/,歌:/歌|唱/,舞:/舞|跳/,书:/书|写|字|落笔/,画:/画/,女红:/绣|针线/,香道:/焚香|调香/,棋:/棋/,医术:/医|诊/,莳花:/花/};
          if(!Object.entries(arts).some(([skill,verb])=>Number(s.protagonist.skills?.[skill])>=40&&verb.test(playerQuote)))break;
        }
        if(key==='fan5'&&answer==='share'&&!eligibleAllies(s).length)break;
      }
      if(seat?.witness){
        const {type,who,text}=seat.witness;
        evidence=[{type,who,text}];
      }
      if(final&&ctx.romance&&key==='tong1'){
        const recollected=rows.findLast(r=>r.index<row.index&&spokenDetail(r)&&row.text.includes(spokenDetail(r)));
        if(!recollected)break;
        playerQuote=recollected.full;
      }
      if(final&&ctx.romance&&key==='tong3'){
        const objection=rows.findLast(r=>r.type==='player'&&r.index<row.index&&dissent(r));
        if(!objection)break;
        playerQuote=objection.full;
      }
      proof.push({who:row.who,quote:row.text,type:row.type,playerQuote,answer,evidence});
      from=row.index;
    }
    return proof;
  }
  function review(s,ctx,lines){
    if(ctx.cloud)return [];
    if(!current(s,ctx))return [];
    ctx.c.proof=proofFor(s,ctx,lines);
    return ctx.c.proof;
  }
  function finish(s,ctx,lines=ctx.c.lines){
    if(ctx.cloud)return false;
    const {c,beats,k,route,cast}=ctx,ml=s.mainLine;
    if(!current(s,ctx)||review(s,ctx,lines).length!==beats.length)return false;
    const ck=mlStageCheck(s,ml);if(!ck?.all)return false;
    if(route==='fan'&&k===2){
      const f=(s.factions||[]).find(x=>!x.player&&!x.defunct&&x.leader===cast.opponent&&!mlFanOwnFactions(s).includes(x));
      if(f)f.supplyChannelLost=true;
      (ml.fanScroll??={}).facts??={};
      if(f)ml.fanScroll.facts.removedChannel=true;
      ml.fanScroll.facts.storyPurge=true;
    }
    if(route==='fan'&&k===4&&c.proof.at(-1)?.answer!=='accept')return false;
    if(route==='fan'&&k===4)s.palaceOffice={...(s.palaceOffice||{}),name:'份例核查',suspended:false};
    if(route==='fan'&&k===5){
      if(!s.palaceOffice||s.palaceOffice.suspended)return false;
      const mode=c.proof.at(-1)?.answer;
      if(mode==='share'&&!eligibleAllies(s).length)return false;
      s.palaceOffice.staffing={own:'自行裁定',share:'盟友分担',court:'御前裁定'}[mode];
      s.palaceOffice.delegated=mode!=='own';
    }
    c.facts=chapterFacts(ctx);
    c.done=true;
    const result=c.proof.at(-1);
    const known=knowledge(lines);
    const choice=result.playerQuote||lines.findLast(l=>l.who==='me')?.text;
    const outstanding=sentences(result.quote).flatMap(t=>t.split(/[，,]/)).find(t=>/^(?:明日|来日|改日)/.test(t));
    const lastAction=lines.at(-1)?.who==='narr'?lines.at(-1).text:'';
    const priorChoices=lines.filter(l=>l.who==='me'&&l.text!==choice).slice(-2).map(l=>short(l.text));
    c.memory={by:result.who,result:short(result.quote),choice:short(choice),priorChoices,known,
      action:short(result.evidence?.[0]?.text||lastAction),pending:short(outstanding||threads[route][k-1])};
    delete c.known;
    c.ending=(c.memory.action||'「'+c.memory.result+'」')+(c.memory.pending&&!outstanding?'　'+c.memory.pending:'');
    chronicleAdd('绘卷「'+ctx.title+'」：'+(name(s,result.who)||result.who)+'道：「'+result.quote.replace(/[「」]/g,'')+'」');
    return true;
  }
  return {enabled,chapterNotice,inquiry,cloudPayload,cloudPlan,cloudShow,decide,migrate,card,goal,guide,view,people,noteContacts,reqOverride,opener,prompt,current,record,paused,system,limitPayload,review,finish,rememberOutside};
})();
