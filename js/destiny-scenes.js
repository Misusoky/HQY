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
      beat('low','交好的妃嫔带主控来这处清静地，遇到帝在廊下小坐。她识趣退到可通传的位置，由帝接过话头；若她已退场，由帝自己开口。'),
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
      ' 不另起屋里屋外的闲案。一个动作有了后果即往下演，不让两个人把同一个误会重复讲五遍。'+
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
    const n=review(s,ctx,lines).length;
    const table=card(s,ctx.k)===legacyTong[ctx.k-1]?legacyCues:cues[ctx.route];
    return {goal:goal(s,ctx.k),cue:(ctx.k>5?ctx.beats[n]?.cue:table?.[ctx.k-1]?.[n])||'',ready:n===ctx.beats.length&&!!mlStageCheck(s,s.mainLine)?.all,
      complete:n===ctx.beats.length};
  }
  const book=s=>s.mainLine.destinyBook??={contacts:{},chapters:{},rival:''};
  function legacyRomance(b){
    const chapters=Object.values(b?.chapters||{});
    return chapters.some(c=>c.begun&&!c.romanceVersion)&&!chapters.some(c=>c.romanceVersion);
  }
  function card(s,k){
    if(!enabled(s))return null;
    if(k>5)return DestinyExpansion[s.mainLine.id][k-6]||null;
    const b=s.mainLine.destinyBook,c=b?.chapters?.[k];
    const table=s.mainLine.id==='tong'&&(c?.begun&&!c.romanceVersion||legacyRomance(b))?legacyTong:scripts[s.mainLine.id];
    return table[k-1]||null;
  }
  function goal(s,k){
    const d=card(s,k);
    return d?d.goal|| (d===legacyTong[k-1]?['让他记住你亲口提起的一件小事。','听他谈一件不便当众开口的私事。','对他的打算说出你的看法。','看他肯不肯为前一次决定承担代价。','由你决定还愿不愿彼此一心。'][k-1]:goals[s.mainLine.id][k-1]):'';
  }
  const active=(s,id)=>!!s.npcs?.[id]&&mlFanActiveOf(s,id,s.npcs[id]);
  const favour=(s,id)=>{const r=s.relationships?.[id];return (r?.type==='仇恨'?-1:1)*(Number(r?.value??r)||0)};
  const rank=(s,id)=>rankScoreOf(s.npcs?.[id]?.rank);
  const name=(s,id)=>id?npcLifeName(id,s):'';
  const consorts=s=>palaceConsortIds(s).filter(id=>active(s,id));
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
    return {heading:d.title,goal:goal(s,k),available:!completed&&k===ml.stage&&!reasons.length,completed,started:!!c?.begun,reasons,lines:c?.lines||[]};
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
    let romance='';
    if(route==='tong'&&c.romanceVersion){
      if(!Object.hasOwn(ROMANCE,b.romance))b.romance=romanceChoice(s,ruler);
      romance=b.romance;
    }
    const holder=occupyingQueen(s),judge=consorts(s).includes(holder)?holder:ruler;
    const previous=c.cast||{};
    const choose=(slot,ids,fallback)=>[previous[slot],b.contacts[slot],...ids].find(id=>ids.includes(id))||fallback;
    const rivals=rivalCandidates(s,b,route);
    const needsOpponent=d.beats.some(x=>x.role==='opponent');
    if(needsOpponent)b.rival=[previous.opponent,b.rival,...rivals].find(id=>rivals.includes(id))||'';
    const roles={
      low:choose('low',eligible(s,false),ruler),
      high:choose('high',route==='fan'&&k===3?eligibleAllies(s):eligible(s,true),ruler),
      attendant:choose('attendant',(s.servantIds||[]).filter(id=>active(s,id)&&s.npcs[id]?.servant?.status!=='已遣出'),choose('high',eligible(s,true),ruler)),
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
    const current=Object.fromEntries(Object.entries(b.chapters).filter(([n,c])=>Number(n)<k&&c.facts).map(([n,c])=>[n,c.facts]));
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
      opening='廊边有人等你。她想问清上一回议定的出入章程，会不会妨碍两人平日走动。';
      instructions+='若她未亲历第一章，只能从亲眼所见的结果、公开安排或当面询问起话。没有传言来源就先把误会留作疑问。 ';
    }
    if(route==='fan'&&k===4){
      opening=!s.palaceOffice?'殿中摆着一册待核的份例簿，案前还没有人签名。':s.palaceOffice.suspended?
        '先前所掌的核查暂停了。案上摊着旧账和一份仍待署名的差单。':
        '核查的钥匙仍在你手中。中宫送来一份待确认的署名册。';
    }
    if(route==='tong'&&k===2&&previous?.preference){
      opening='御前外间候着一道回话。廊下曾说过的那件小事，这一回还有机会接上。';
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
      opening='旧事已有明确结果。有关的人在此碰面，只待说明这件事留下的后果及今后的做法。';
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
    return {opening,beats,continued:!!already,continuity:instructions+(Object.keys(current).length?'此前已落账：'+JSON.stringify(current)+'。只让本人或有明确转交、公开宣告的人引用。':'')};
  }
  function people(s){
    const b=s.mainLine.destinyBook;
    return [...new Set([...Object.values(b?.contacts||{}),b?.rival])].filter(id=>active(s,id)).map(id=>({id,name:name(s,id)}));
  }
  function prompt(s,ctx,end,opening,liveLines=ctx.c.lines){
    const {c,beats,k,cast,title,where}=ctx;
    const story=s.mainLine.destinyBook;
    const seen=Object.entries(story.chapters).filter(([n])=>Number(n)<k).flatMap(([n,row])=>(row.proof||[]).map(p=>({章:n,谁:p.who,原话:p.quote,玩家原话:p.playerQuote||undefined,安排:p.answer||undefined})));
    const playedInChapter=liveLines.slice(-18).map(l=>({谁:l.who==='me'?'玩家':l.name||'旁白',原话:l.text}));
    // 所有章节都按当前实录交棒，旧档的核收进度不用玩家重复讲一遍。
    const heard=proofFor(s,ctx,liveLines).length;
    const ordered=beats.map((x,i)=>({关目:i+1,由:cast[x.role],必须演:x.action,已演:i<heard}));
    const next=ordered[heard];
    const onPlayer=visibleRows(liveLines);
    const decision=lastDecision(onPlayer,ctx.route+ctx.k);
    const decisionNeeded=!!next&&next.关目===beats.length&&!!decisionRules[ctx.route+ctx.k];
    const awaitingDecision=decisionNeeded&&(!decision||['unclear','refused'].includes(decision.mode));
    const moveNow=!opening&&!end&&!!next&&onPlayer.some(row=>row.type==='player'||row.type==='playerAct');
    const calledActor=next?name(s,next.由)||next.由:'';
    const direction=k>5&&next?.关目===beats.length?
      '只依此刻玩家真实说过的话或做过的事回应；不得替玩家同意。拒绝也可有后果：让当事人执行守住该拒绝的安排；若没有成立的办法，停在未完成，不硬凑关目。落实后用独立动作段写清已发生的凭据，不仅许诺。':awaitingDecision?
      (decision?.mode==='refused'?'玩家已经拒绝，下一轮让负责的人说明拒绝之后会怎样，允许收场；不可给她记成同意，也不要劝问第二遍。':
        '只有确实缺少会改变结果的选择，才让负责的人问一个具体问题；同一问题问过就给可执行的后果，不要再问。'):
      '无需再问玩家怎么做。让负责的人现在开口并落实关目；若没露面，先用一句旁白交代怎么来的，再让其亲口说出可执行的决定或新事实。';

    const people=[...new Set([...Object.values(cast),...availableFormer(s,ctx)])].map(id=>({id,称谓:name(s,id)||id,好感:favour(s,id),位份:(s.courtTable?courtLabel(s.npcs?.[id]?.rank,id,s):s.npcs?.[id]?.rank)||'皇帝',性情:s.npcs?.[id]?.profile?.traits||[],曾用称谓:s.npcs?.[id]?.name||''}));
    const ties=Object.entries(story.contacts).filter(([role,id])=>cast[role]&&active(s,id)).map(([role,id])=>({role,id,当前可出演:cast[role]===id}));
    const presentPlayer={位份:s.courtTable?courtLabel(s.protagonist.rank,'',s):s.protagonist.rank,授位:s.courtTable?courtTopNote(s):undefined,宠爱:mlFavor(s),知心:mlIntimacy(s),忌惮:mlAttr(s,'忌惮'),擅长:Object.entries(s.protagonist.skills||{}).filter(([,v])=>Number(v)>=40).map(([n])=>n),掌核查:!!s.palaceOffice&&!s.palaceOffice.suspended,分担人选:ctx.route==='fan'&&ctx.k===5?eligibleAllies(s):undefined};
    const memory=(Array.isArray(s.chronicle)?s.chronicle:[]).map(x=>typeof x==='string'?x:x?.text).filter(x=>typeof x==='string'&&people.some(p=>p.称谓&&x.includes(p.称谓))).slice(-5);
    const relations=people.map(p=>({谁:p.id,所处派系:(s.factions||[]).filter(f=>!f.defunct&&(f.leader===p.id||f.members?.includes(p.id))).map(f=>({名称:f.name,立场:f.attitude,领袖:f.leader})),近来实录:(s.npcs?.[p.id]?.memories||[]).slice(-3).map(m=>String(m?.text||m||'').slice(0,120))}));
    const knownPromises=(s.pending||[]).map(row=>({原话:pendText(row),近况:String(row?.work?.note||row?.note||'')})).filter(row=>people.some(p=>p.称谓&&(row.原话+row.近况).includes(p.称谓))).slice(-5);
    return '\n【绘卷专场·优先于日常铺排】第 '+k+' 章「'+title+'」，地点 '+where+'。不要推进旬数、触发临时支线或另起事件，不改身份、位份、技能、物品、规则与存档数值。不得替玩家说话、动手、同意或拒绝。写两三处能看到的动作和切题的对白，话音随人物与地位走。禁止「只一句」「是……还是……」「不是……而是……」式训诫，不重复之前的动作或问句。\n'+
      '各角色实际身份：'+JSON.stringify(people)+'；角色分工：'+JSON.stringify(cast)+'；前两段交情：'+JSON.stringify(ties)+'；本章近况：'+JSON.stringify(playedInChapter)+'；旧章实录：'+JSON.stringify(seen)+'；可参照的旧事：'+JSON.stringify(memory)+'；目前局面：'+JSON.stringify(presentPlayer)+'；在场人实际派系与经历：'+JSON.stringify(relations)+'；可沿用的待办与约定（未兑现的仍是约定）：'+JSON.stringify(knownPromises)+
      romancePrompt(s,ctx)+'\n本章按顺序：'+JSON.stringify(ordered)+
      (ctx.continuity?'\n【本章承接】'+ctx.continuity:'')+
      (k>5?'\n续章结算要先看到第一位当事人提出利害，再看到主控实答（不要求同意），最后由有权管这件事的人说清实际结果，并写出已经做完的同一安排。不要借工作人员去做只有主控本人能做的决定。完成后不再多问。':'')+
      (c.actorChanges?.length?'\n【换人】'+JSON.stringify(c.actorChanges)+'。交恶者若出面，由她照现在立场拒绝或交代边界，只说亲历的事。接手人不能替旧人说自己没经历的事，可以说从哪份记录核实。':'')+
      '\n能认的场内事实以实际对话为准；旧章没有保存的细节，新章不能编成已经发生。仅允许上述 id 的 NPC 以标明 who 的 act／say 出现，旁人只作环境，不替任何人宣布结果。若原角色退场，按本场名单中的接手人写，不得把旧人的记忆、家人或承诺移给接手人。'+
      (end?'\n玩家主动告退。结束演绎，不许在结算轮补演关目或更改已有结果。只核查确实发生过的待办及物品，不写新数值。':
        !next?'\n本章必要场面已有凭据。自然回应玩家，允许她改变决定。':
        '\n【本轮交棒】下一项待核 '+next.关目+'，由 '+calledActor+'（'+next.由+'）负责：'+next.必须演+
        (moveNow?'。先接住玩家刚说的话，最多用一句；接着必须有新信息、动作、处分或明确的下一步。'+direction:
          '。若是开场，交代利害和对方要什么，不能假定玩家已经选好；不能还没裁定就把裁定后的状态写成既成事实。')+
        (ctx.route==='fan'&&ctx.k===1&&next.关目===2?
          ' 议题只剩这一席怎么安置。玩家选择旁听，不等于替人做决定；上首仍可依规当场定席。由上首当场定席，写明实际的安置：可以摆好座签，也可引她就座或写她依言落座。已经落座就不重复摆签。不能再让求助者反复问“该怎么留”。':'')+
        (decisionRules[ctx.route+k]?'涉及玩家的决定，保留拒绝、犹豫、只答应一部分以及事后撤回。已有明确答复就承接；只有决定仍不明确才简短确认这一件。':'')+
        ' 已显出的台词和动作由游戏核对，不用报 chapterBeat。返回 scene.state="ongoing" 和 options:[]。');
  }
  function paceTarget(s,ctx,lines){
    const proof=proofFor(s,ctx,lines);
    const beat=ctx.beats[proof.length];
    if(!beat)return null;
    const actor=ctx.cast[beat.role],key=ctx.route+ctx.k;
    const decision=lastDecision(visibleRows(lines),key);
    const needsDecision=proof.length===ctx.beats.length-1&&!!decisionRules[key]&&(!decision||['unclear','refused'].includes(decision.mode));
    return {actor,action:beat.action,step:proof.length+1,needsDecision};
  }
  function paceProgress(s,ctx,lines,p){
    const parts=p.scene?.parts||[];
    const appended=parts.map(part=>part.type==='narr'?{who:'narr',text:part.text}:
      {who:'npc',name:part.who,text:part.text,segments:[part.type==='act'?{act:part.text}:{text:part.text}]});
    return proofFor(s,ctx,[...lines,...appended]).length;
  }
  function paceIssue(s,ctx,lines,p,choice){
    if(scenePaceProtected(choice)||/告退|先回去|先离开|不要继续|不想继续|别再问|先停在这里|不参与|改日再议/.test(choice))return '';
    const next=paceTarget(s,ctx,lines);
    if(!next||next.needsDecision||!next.actor)return '';
    const parts=p.scene?.parts||[];
    if(paceProgress(s,ctx,lines,p)>=next.step)return '';
    if(parts.some(part=>part.type==='say'&&part.who===next.actor))return ''; // 当事人已接棒，不能把新的有效铺垫当废话。
    return '请让'+(name(s,next.actor)||next.actor)+'接手当前关目：'+next.action;
  }
  function waitingForSeatJudge(text){
    if(/[？?「」『』“”]|(?:听说|心想|要是|如果|倘若|假如|方肯|才愿|莫再等|不再等|不肯等|不愿等|不想等|不等|别等|不必等|不必候|不等了|告退|就此离开|我先走|嫔妾先走|要走|走吧|敢问|可否|能否|请|替.{0,8}做主|换去|改到|就坐|原位|原席|换席|让席|撤席|末席)/.test(text))return false;
    const speaker=/(?:我|嫔妾|臣妾|本宫|咱们)/.test(text);
    if(!speaker)return false;
    if(/^(?:那|好[，、 ]?)?(?:我|嫔妾|臣妾|本宫)(?:就在旁|在旁|就在这儿|在这儿|便|就|且|先)?(?:听着|等着|候着)[。！!…]*$/.test(text))return true;
    return /(?:就|且|便|只管|仍|只|先|一道|一同|一块儿|陪.{0,15})(?:[，、 ]?)(?:在此|在这儿?|在旁|留在这里|留下|站着|站在这儿?|一同|陪着){0,3}[，、 ]?(?:等|候|听)(?:着|一会儿?|回话|上头|上首|问话|裁定|发话|示下|下文)|(?:陪.{0,12}(?:站着|站在|留下)|(?:站着|留在.{0,4}|在旁)).{0,10}(?:等|候)(?:着|一会儿?|回话|上头|上首|问话|裁定|发话|示下|下文)/.test(text);
  }
  function limitPayload(p,ctx,s=state,liveLines=ctx.c.lines,ongoing=false){
    const allowed=new Set([...Object.values(ctx.cast).filter(id=>active(s,id)||isEmperorInSave(s,id)),...availableFormer(s,ctx)]);
    const sc=p.scene&&typeof p.scene==='object'?p.scene:{};
    const actor=who=>{
      if(typeof who!=='string'||!who.trim())return '';
      if(allowed.has(who))return who;
      const key=canonicalSceneWho(who);
      return allowed.has(key)?key:'';
    };
    sc.who=actor(sc.who)||ctx.who;
    sc.where=ctx.where;
    if(Array.isArray(sc.parts)){
      sc.parts=sc.parts.flatMap(part=>{
        if(!part||typeof part.text!=='string')return [];
        if(part.type==='narr')return [{type:'narr',text:part.text}];
        if(!['act','say'].includes(part.type))return [];
        const who=actor(part.who);
        return who?[{type:part.type,who,text:part.text}]:[];
      });
    }else sc.parts=[];
    if(ongoing&&ctx.route==='fan'&&ctx.k===1&&!ctx.continued&&proofFor(s,ctx,liveLines).length===1){
      // 只在滞留的“留席”中兜底：玩家明确愿留下听，而回包仍只有旧当事人绕圈。
      // 这是上首依职掌定席，不替玩家说话、担责或选边；本段照常经过可见原文核验。
      const players=visibleRows(liveLines).filter(row=>row.type==='player');
      const lastIndex=players.at(-1)?.index;
      const latest=players.filter(row=>row.index===lastIndex).map(row=>row.text).join(' ');
      const judge=ctx.cast.judge, low=ctx.cast.low;
      const settled=judge&&(active(s,judge)||isEmperorInSave(s,judge))&&judge!==low;
      const noHandoff=sc.parts.every(part=>!part.who||part.who===low);
      if(settled&&noHandoff&&waitingForSeatJudge(latest)){
        const judgeName=name(s,judge)||judge;
        const lowName=name(s,low)||low;
        sc.parts=[
          {type:'narr',text:'帘子从里掀开。'+judgeName+'出来时，内侍还端着那只没交出去的托盘。'},
          {type:'say',who:judge,text:lowName+'这边留一席，照原来的座次。签拿来我看，别叫人站在门口等。'},
          {type:'narr',text:'内侍把原座签摆回了原处，将柱后的席签收进托盘。'}
        ];
        p.narrative='';
        sc.who=judge;
      }
    }
    delete sc.line;
    delete sc.ledger;
    sc.speakers=[...new Set(sc.parts.map(x=>x.who).filter(Boolean))];
    delete sc.skillTest;
    delete sc.npcActivity;
    p.scene=sc;
    p.statePatch={};p.changes=[];p.options=[];p.todo=[];
    delete p.mainBeat;delete p.chapterBeat;delete p.dossier;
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
    return !!pattern&&sentences(row.text).some(text=>pattern.test(text)&&!hedged.test(text)&&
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
      const row=final&&key==='fan1'?seat?.row:options.find(r=>(utterance(r,patterns[i],!final)||i===0&&ctx.continued&&utterance(r,dailyOutcomes[ctx.route][ctx.k]))&&(!staffing||utterance(r,staffing)));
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
        const recollected=rows.filter(r=>r.type==='player'&&r.index<row.index).find(r=>{
          const what=r.text.match(/(?:爱|喜欢|偏爱|惯喝|惯用|偏好|常喝|素来用)([^。，！？；]{2,16})/)?.[1];
          return what&&!hardReject.test(r.text)&&!isQuoted(r.text)&&!/[？?]/.test(r.text)&&row.text.includes(what);
        });
        if(!recollected)break;
        playerQuote=recollected.full;
      }
      if(final&&ctx.romance&&key==='tong3'){
        const dissent=rows.find(r=>r.type==='player'&&r.index<row.index&&
          /不该|不必|不要|不能|不肯|不愿|不想|不成|不许|不接受|(?:凭什么|何必).{0,10}替我|(?:莫|别).{0,6}替我/.test(r.text)&&!isQuoted(r.text));
        if(!dissent)break;
        playerQuote=dissent.full;
      }
      proof.push({who:row.who,quote:row.text,type:row.type,playerQuote,answer,evidence});
      from=row.index;
    }
    return proof;
  }
  function review(s,ctx,lines){
    if(!enabled(s)||s.mainLine.id!==ctx.route||s.mainLine.stage!==ctx.k||
      s.mainLine.destinyBook?.chapters?.[ctx.k]!==ctx.c||ctx.c.done)return [];
    ctx.c.proof=proofFor(s,ctx,lines);
    return ctx.c.proof;
  }
  function finish(s,ctx,lines=ctx.c.lines){
    const {c,beats,k,route,cast}=ctx,ml=s.mainLine;
    if(review(s,ctx,lines).length!==beats.length)return false;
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
    chronicleAdd('绘卷「'+ctx.title+'」：'+(name(s,result.who)||result.who)+'道：「'+result.quote.replace(/[「」]/g,'')+'」');
    return true;
  }
  return {enabled,migrate,card,goal,guide,view,people,noteContacts,reqOverride,opener,prompt,paceTarget,paceProgress,paceIssue,limitPayload,review,finish,rememberOutside};
})();
