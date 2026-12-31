'use strict';
// 初次打开时只说眼前能做的事。页、分栏和步骤各自记已读，指示签只定位，不执行游戏操作。
const PanelGuides=(()=>{
  const tip=(target,title,text)=>({target,title,text});
  const manualTip=(...args)=>({...tip(...args),manual:true});
  const skip=reason=>({skip:reason}),shared=reason=>({shared:reason});
  const btn=k=>'[data-do="'+k+'"]',entry='button.ink-row';
  const cmdTip=(k,...copy)=>tip(btn(k),...copy);
  const meeting=cmdTip('open-拜访','上前说话','先看此人是否得空。见了面，再选想聊的事或要送的礼。');
  const intercept=cmdTip('intercept','改递帖子','想争这一次传召，可请内侍递话。帝未必改口，被换下帖子的人也可能记恨。');
  const source=cmdTip('case-file','先看由来','传闻未必可靠。打开卷宗查书证、人证和审期，办完再回来核对。');
  const steps=[
    cmdTip('plan-file','接着办','看还缺什么，去相应的地方取证。要递交，须与起意那天隔开一旬。'),
    tip('@从人查起','找线索','去六宫或内务府，选一位妃嫔查问。若真有争执，再回住处筹划。'),
    cmdTip('open-锦囊','查看锦囊','锦囊会指出缺哪份凭据。如何查、是否插手，由你决定。')
  ];
  const inquiry=[cmdTip('investigate','先选一个人','看她的住处与近况，再决定去查问，还是请人留意她的往来。')];
  const bookShelf=[tip(entry,'翻开书册','点书名看内容。在藏书阁可以借、抄、读，也能把借来的一册提前归还。')];
  const pages={
    传膳:[cmdTip('meal','选一道菜','每旬最多传膳三次。银两和能恢复的精力都列在菜名旁。')],
    来客:[cmdTip('caller','门外有人','过了这旬来帖便撤回。不方便见客，可以请人替你回话。')],
    歇下:[
      cmdTip('allowance','先领月例','本月还没领过。收入记在顶栏，料子收进了行囊。'),
      cmdTip('feast','这一旬有宴席','入席后可以与人相见。若直接歇下，就错过了这次宴席。'),
      cmdTip('intent','今夜的打算','想求见就递帖，不方便相见时可避宠。真正见面后，仍能婉辞。'),
      intercept,
      cmdTip('rest','过到下一旬','先看有无约帖或卷宗到期。歇下后读旬报，日后可点顶栏的宫历回看。')
    ],
    夜话:[
      cmdTip('open-献艺','灯下献艺','选自己会的才艺，或从已成的功课里挑一支曲子。'),
      cmdTip('open-赠礼','取出礼物','先选行囊中带来的东西。等对方接下，才从行囊里取走。'),
      cmdTip('nightDecision','先听对方的意思','可以停一停，也能各自安寝。只要一方不愿意，今晚就不再往下问。')
    ],
    六宫:[cmdTip('see-palace','选一处宫殿','先选宫殿，再找住在这里的妃嫔。'),cmdTip('see-npc','选一位妃嫔','点名字看可谈的事。每旬只能登门拜访同一人一次。')],
    拜访:[
      cmdTip('visit','上前相见','有未尽的事，可以点题目接着谈。普通登门先问候，再选择闲聊等来意。'),
      cmdTip('teacher','请她指点','得是你还不会、她又擅长的才艺。若她愿意教，记得这份人情。')
    ],
    相见:[
      cmdTip('interact','再聊几句','先看看眼下有哪些话能说。离开后，可以在宫谱里看这人的近况。'),
      cmdTip('open-赠礼','当面相赠','选一件愿意送的东西。若被推辞，物件仍留在行囊里。'),
      cmdTip('open-相邀','另约一天','选好下次见面的地方。她答应以后，再去书匣看约期。'),
      cmdTip('open-说项','问起旁人','先得亲见或听说两人的往来，再选要谈的事。回话记在宫务和书匣。'),
      cmdTip('open-请援','请她具名','有待核的事才好开口。答应相助的人记在案卷或筹备里。'),
      cmdTip('open-御前赏银','御前的消息','先和内侍相熟。他若肯递话，入夜前可以在宫务里查看。'),
      cmdTip('open-托付','托人跑一趟','先交代要打听谁。事情办妥才付银子，回话收在书匣。')
    ],
    谈及旁人:[cmdTip('interact','选一位见过的妃嫔','对方会根据彼此交情回应。谈话不会直接产生凭据。')],
    赠礼:[cmdTip('interact','把话说在当面','这里列着能交给对方的物件。对方收下后，回行囊看余量。')],
    御前赏银:[cmdTip('interact','当面打点','每旬只能问一次。对方若推辞，银子会退回。')],
    托付:[tip('@赏','当面赏银','赏给当值的人，等对方收下才从账上扣。'),tip('.ink-actions:last-child [data-do="interact"]','托人打听','选一人打听，过旬再看回话。对方也有可能推辞或没能办成。')],
    相邀:[cmdTip('interact','选个见面处','答应之后，到了约定的旬日还得亲自去。书匣的「邀约」里可以查日子。')],
    各宫往来:[cmdTip('interact','先听她说','交情尚浅时，她可能不肯说。可先相处几旬再来，谈妥了也要等她回信。')],
    御前引荐:[cmdTip('interact','替谁说话','帝答应后，下旬还要看她能否来。见了面，才知道帝对她印象如何。')],
    表态:[cmdTip('interact','想怎样相处','交好要看彼此信任。若当面争执，对方可能把这笔旧账记下来。')],
    说项:[tip(entry,'这回谈谁','只列你知道的往来。先读两人之间的事，再选怎么开口。'),
      cmdTip('ask-witness','问一句实情','人家愿不愿讲，要看平日的交情。亲口说过的事会在宫谱里标明。'),
      cmdTip('interact','选一个请求','对方应允后，也要等到约定的日子才知道她愿不愿守约。')],
    请援:[cmdTip('interact','挑一桩事','她答应陪你复查，也可能因处境变化不再出面。到案卷里查具名的人。')],
    对弈:[cmdTip('interact','与人对弈','选好这局的下法。对弈的结果和对方的回答都会当面告诉你。')],
    献艺:[cmdTip('interact','挑一门拿手的','看清耗费再选。练成的曲目也能拿来演，熟习程度记在才艺详情里。')],
    问话:[cmdTip('interact','当面问清楚','按眼前要查的事开口。没有亲见的事，不能只凭一句话就定案。')],
    写信:[cmdTip('letter','挑一件要说的事','寄信未必有回音。有双鲤笺或传声鹤，能在下方选用。去信和来信分开收着。')],
    遇见:[cmdTip('romance','今日当值','上前后先听他的来意。相识后，宫谱的「故交」里可以看他的行踪。')],
    故交:[
      cmdTip('romance','按约相见','相见、收信物和表明心意要分开决定。选择作别之后，不能重订旧约。'),
      cmdTip('privatePost','私下书信','回住处才能寄。答复、约期和往来都记在这里，出门前先看地点。')
    ],
    两人往来:[cmdTip('tie-focus','换个人看','这页逐件记着消息的来路。点上方的人名，单看她与各宫的往来。')],
    关系网:[cmdTip('tie-edge','两人之间','点旁边的小像看往来和来处。虚线表示只看见她们碰过面，还不知道有什么交情。'),
      cmdTip('tie-rotate','翻看其他人','左右翻看有过往来的人。正中的小像能打开她的小传。'),
      cmdTip('tie-more','还有几人','换一批小像，能看到同她有往来的其他人。')],
    才艺修习:[cmdTip('open-修习','从一门才艺开始','有造诣的可以练习。尚未入门的，点开看找谁请教、去哪儿寻书。')],
    修习:[cmdTip('train','开始练习','每三次功课可得一件成作。交卷才结算，做完到才艺详情里看。'),
      cmdTip('open-才艺详情','看功课','这里能查到未完成的进度和先前做好的作品。')],
    才艺详情:skip('只有造诣和功课档案，没有新操作'),
    练习中断:[tip('@重试','接着做这道题','重试不换题。放弃就收起器具，不领成果，也不扣材料和精力。')],
    我的藏书:bookShelf,
    阅览:[cmdTip('book','决定怎么读','借的谱册只留到旬末。抄本能一直留下，每旬仍只能研读一回。')],
    墨妙斋:[tip('#studioInscription','先定纸笔','选题材、纸张和投入的精力，可以题字。收笔后去行囊的「作品」看。'),
      cmdTip('studio','落款收笔','确认造诣和用度。作品的品相在收笔之后才知道。')],
    诗会:[cmdTip('poem','看花令接诗','看清这回的令字和题目再答。接完一题，会告诉你诗句的出处。')],
    物件:[cmdTip('parkPass','挑想见的人','写上名字后去御花园走走。见到人再用掉一张。对方不便来时，可改写别人的名字。'),
      cmdTip('use','取来使用','先看物件用途。用后看余量，已经用去的那一份不能再赠人。'),
      cmdTip('open-裁衣','裁衣料','有了料子，到司衣坊挑款式。成衣到手后再去梳妆台试穿。'),
      cmdTip('pawn','拿去典卖','确认价钱后才交割。出手的物件不能再用来赴约或送礼。')],
    积分兑换:[cmdTip('redeem','用本局积分换物','所需积分写在右边，确认才扣。到行囊的「随身」查看物件。护身物可以收好，替身纸人留在最后使用。')],
    制衣:[cmdTip('fabric','先选衣料','看料子的颜色与来处。定下款式、交了工钱，下旬到梳妆台试穿。')],
    裁衣:[cmdTip('tailor','定下款式','看清衣料和用度再裁。做成后，回住处梳妆试穿。')],
    播种:[cmdTip('plant','挑一粒种子','先看适宜的时节与成熟所需的旬数。播下后，回花圃照料。')],
    内侍与宫女:[cmdTip('servant','安排当值','点名字看所擅长的差事。安排后回当值簿，核对谁在何处。'),
      cmdTip('staff','挑人到身边','先看差事所需的人手和用度。实际到任后，才可以分派。')],
    差事:[cmdTip('duty','派一份差事','同一人不能同时在两处当值。若调动，再来这里核对现在的差事。')],
    密用:[tip('button[data-ink]','先看去处','选已经安插眼线的宫室。交出去以后，替你办事的人更容易被发现。')],


    查探:[
      cmdTip('inquire','先核实','查问只依据她近来的事。打听到的线索收在「布局」里，已递状的事要翻案卷。'),
      cmdTip('spy','安排眼线','引见费交给跑腿的人，未必能请到人。若有人应承，日后可来打点或让她抽身。')
    ],
    案卷:[
      cmdTip('trace','核对凭据','原簿记着怎么定的，存根记着怎么做的。去两处核对，再到六宫问经手人。'),
      cmdTip('familyTrace','家中来信','书吏给了副册的下落。凭信核对就能省去一趟查访，线索只用一回。'),
      tip('@递帖说和','具名前说和','须知道是谁在查问。对方肯不肯收手，过旬看回音。'),
      tip('@送交书证','赶在审期前','有了存根，再加原簿或人证，就能在内务府送交书证。覆核后翻旧案看裁处。'),
      tip('@暂且旁观','留意下一旬','递状以后，当事人也能自己送来存根、请人作证或补交钱物。堂上收了什么，翻这份案卷就能看到。'),
      tip('@传人问证','当堂问证','先听双方陈述，取到原簿后再去查存根。自己涉案时须回避。'),
      tip('@依存根裁处','签批','有存根才能依据原件签批。也可以交旁人复核。批文送出后不能再改。'),
      cmdTip('open-用计','追查旧案','当时若有人改过凭据，可凭证词再查。要翻案，请把原簿与存根都取来。'),
      cmdTip('open-锦囊','查案从哪里起','眼下缺哪份凭据、去哪儿取，锦囊里都有提示。取证与递状要亲自办。')
    ],
    用计:[cmdTip('plan','选一条路','先决定想让内务府查办，还是自己去谈。选定后，回「筹谋」里查进度。')],
    筹备:[cmdTip('prepare','亲自取证','原件各有存放之处。若经手人没回来，下旬拿留条再来找他。'),
      tip('@递交呈词','核准再递交','呈词递出就不能收回。错告要担责，拿不准时还可以撤回。'),
      tip('@私下递话','等人答复','送去口信不等于谈成。等到收到回话，再看是否真的交割。'),
      cmdTip('open-案卷','并到同一卷','同一桩事只审一次。打开案卷核对已有的书证，在审结前决定要不要递交。')],
    锦囊:skip('按案卷和所缺凭据显示的分步指引，不执行任何操作'),
    经手人:[cmdTip('clerk','认清经手的人','先问清此处保管哪份原件。往后有了案卷，再找当事的经手人求证。')],
    位份:[
      tip('.sec-cap','看请晋的时机','先看下一等的空缺和可请晋的日子。四项实绩列着还差多少，符合条件再回住处请封。'),
      cmdTip('promote','呈请晋位','认准所请的位号再递折。事后看顶栏和这里的月俸，住处也可能改变。')
    ],
    查脉案:[cmdTip('health','查验脉案','查一人的脉案要付五两。看过当旬的脉案，再决定是否送药。'),
      cmdTip('careGift','送药','对方若推辞，药仍在你手里。事后看她的回话。')],
    皇嗣:[cmdTip('child','看看孩子','点名字看近况。想陪孩子、安排功课，就去庭院的皇嗣居所。')],
    茶楼:[cmdTip('explore','坐下喝茶','付过茶钱，再听听店里的见闻。在京城相识的人，可以回宫务里查。')],
    出游:[cmdTip('explore','走一走','此地有事可遇时，选一处去看看。同一件旧事，要等有了下文再来。'),
      cmdTip('open-家书','与家里人相见','到家里来，可以当面说平日在信里说的事。')],
    回看:skip('这里只列本次游玩中已经读过的对白'),
    索引:skip('供主动查阅的玩法说明'),
    藏卷:skip('本机已获的成就与绘卷，只读')
  };
  const waitCase=[source,cmdTip('plan-file','手头的事','进筹备看上次查到了什么，隔旬才能递话或具名。'),
    cmdTip('explain','有人递话','到内务府查看来由，在期限内说明。曾在当值时见过，才有记录可查。')];
  const oldCase=[cmdTip('case-file','查旧案','翻看当时的陈词和结果。若另有未追究的证词，可以继续查。'),
    cmdTip('plan-file','看批复','已经撤回或办结的事归在这里。若有案卷合并，点开可找原卷。')];
  const matter={待核:waitCase,筹谋:steps,查探:inquiry,旧案:oldCase};
  const workshop=[
    cmdTip('mat','点选材料','合用的材料可以一起选。再点一次就能拿掉。选好做法与精力后，看下方的用量。'),
    cmdTip('make','开始动手','做完才扣材料和精力。成品收到行囊，想赠人可在相见时拿出来。')
  ];
  const market=[cmdTip('purchase','看货品','先看价钱和余量。成交后银两从顶栏扣除，物品放进行囊。'),
    cmdTip('seed','买种子','种子收进庭院的种子匣。回宫后到花圃，找一处空地播种。'),
    cmdTip('shadow','黑市的货','先看价钱。若在藏书阁读过相应的夹页，可把料子带回住处做成物件。')];
  const tabs={
    设置:{
      存档:[cmdTip('save-1','留一份进度','每步都会自动存档。想从某个日子再玩一次，先留一个手动档。'),
        manualTip(btn('import'),'转移进度','换设备或换游戏包前，先导出文件。这里可以导入本作进度。')],
      音乐:[tip('@背景音乐','本机曲目','按此处开关音乐。点下方曲名可以切换，音效可以另外开关。')],
      阅读:skip('按键注明阅读快慢与动效，另有玩法索引')
    },
    宫务:{
      行事:[cmdTip('feast','入席','本旬有节宴。入席后看座次和来客，歇下后就赶不上了。'),
        cmdTip('open-暗流账','有事先查卷','待核看当下，旧案查结果。想找线索，点查探去问当值的人。'),
        cmdTip('open-书信','查看书匣','来信、约帖、委托与说项的回话都在这里。记下哪一旬要赴约。')],
      承宠:[intercept,cmdTip('intent','递帖或避宠','想求见要备精力。传召要等夜里，收到回话后仍可婉辞。')],
      装潢:[cmdTip('decor','换一间屋景','看好价钱再选。已经置办的屋景可以换回来，陈设另从行囊挑。')],
      历法:[cmdTip('pace','调整日子快慢','平日一月两旬。改用整月快进后，到了下月才生效。先留心未赴的约。')]
    },
    状态:{
      近况:[cmdTip('open-位份','查现有实绩','位份里有月俸、实绩和下次请晋的时机。平日也能点顶栏的位份查看。'),
        cmdTip('open-皇嗣','查看孩子','看孩子近况、年岁和谁在照料。功课要去庭院的皇嗣居所安排。')],
      才艺:[tip(entry,'查看造诣','点一门才艺，那里记着已经练到哪一步。要练习，回住处点才艺修习。')],
      身世:[cmdTip('open-大事记','回看入宫以后的事','从这里打开大事记。若想看本局得到的成就，也可以另翻绘卷。')]
    },
    宫谱:{
      内廷:[cmdTip('npc','先认人','点开看小传、往来与见闻。去小传里写明的地方，就可以拜访。')],
      宫人:[cmdTip('npc','查宫人','点名字看差事或当值的地方。自己宫里的人手，可从宫务的当值簿调派。')],
      故交:[tip(entry,'看旧识','先在外头相识。约期、回信和近来是否方便见面，都在个人名下。')],
      派系:[cmdTip('circleReply','回一张帖子','等她答应，再回住处定夺。若想暂缓，留意帖子上的期限。'),
        cmdTip('circle-person','看旧录','这里只记你当时见过的名册和听来的话。要问她现在跟谁办差，可再当面问。')],
      关系网:pages.关系网
    },
    人物:{
      小传:[cmdTip('open-拜访','前去拜访','相见时可闲聊、送礼，或谈上回未尽的事。'),
        cmdTip('open-写信','回信问候','见过面的人，回住处后可以致信。来信在宫务的书匣里。'),
        cmdTip('teacher','登门请教','得先结识，再看造诣与交情。承蒙指点，往后别忘了还情。'),
        cmdTip('open-查探','查她的近况','先看她住在哪里。查问要去六宫或内务府，眼线可以在住处安排。')],
      往来:[cmdTip('open-写信','说起旧事','先翻一翻上回见面的事。回到住处，能给见过面的人写封信。')],
      见闻:[tip(entry,'查看来路','点相关的人，查两人之间你亲见或听说过的事。')]
    },
    书信:{
      来信:[tip('@寄信','写封信','和人见过面后，回住处点寄信选收信人。过些日子再看这里。')],
      寄信:[tip(entry,'寄给谁','先选收信人，再挑想说的事。寄过的信收在去信里。')],
      邀约:[tip('@赴约','履约','到了约定的日子和地方才能赴约。若没见着，往来记录里会注明。')],
      去信:skip('只读的信件和递送情况')
    },
    布局:matter,暗流账:matter,
    理事:{
      领差:[cmdTip('review','核对短发','带着本月的领单核对。核实后，少领的那份补到行囊里。'),
        cmdTip('office','掌管份例','点账、贴补都算一次理事。办完回此处看进度，隔一旬再办。'),
        cmdTip('open-暗流账','查阅案卷','先核实是谁递状，是否该回避。得了核查权，才能传人问证。')],
      掌宴:[cmdTip('feastPlan','承办节宴','先看有无资格，再决定席面怎么办。安排后，本旬还要回住处入席。'),
        tip('@请来核签','核签与补位','先选熟手核签。若想请人补位，须同时备下侧席和副手。'),
        tip('@接下席册','留任掌宴','本旬之内答复。留任后，下场节宴也要到场。')],
      迁宫:[cmdTip('move','选新住处','名单写着会与谁同住。选好即搬，六旬内不能再迁。')]
    },
    藏书阁:{
      书架:[cmdTip('book','寻一册书','每旬能寻一次。点找到的书，可以借阅、抄录或研读。'),...bookShelf,
        cmdTip('pages','夹页','造诣足够，才能看懂夹页。记下所需用料，再回手作查阅。')],
      典籍:bookShelf,手边:bookShelf
    },
    备料:{针线:workshop,合香:workshop,制药:workshop,小厨房:workshop,
      夹页:[cmdTip('recipe','按夹页备料','点开前先核对材料和用途。做成后，在行囊里查验。')]},
    墨妙斋:{写字:pages.墨妙斋,作画:shared('纸张、题款和落笔按钮相同')},
    采买:{通用:market},


    种植:{
      花圃:[tip('@去取种','找第一粒种子','去取种挑一种。种子收进匣里，再回空地播下。'),
        cmdTip('open-播种','挑一处空地','点这里看手上的种子，种下以后定期回来照料。'),
        cmdTip('plant','照看花圃','成不成熟看每一畦的日子。采收后，花料和食材收进行囊。')],
      取种:[cmdTip('plant','托人捎种','每旬能取一种。市集买的种子也收在种子匣里。')],
      种子匣:skip('逐项列明余量、来处和时节，种植从花圃进入')
    },
    诊治:{
      请脉:[tip('@请太医诊脉','先看脉象','太医给出诊断后再领药。若说要复诊，记下约定的日子。'),
        tip('@领药调养','取药','先看药价。取过药，去状态看体质是否恢复。'),
        tip('@把更正条','查证脉案','先核对已有的脉案和回话。查明错处后，交院判更正。')],
      六宫脉案:[cmdTip('pulse-file','看六宫的脉案','核对来由与当事人，再决定要不要请太医调卷。')],
      旧案:skip('按日期留存的诊断及更正记录')
    },
    教养:{
      陪伴:[cmdTip('familyTime','陪孩子做件事','孩子若先开过口，看看约好的事还在不在。做完可到记事里回看。'),
        cmdTip('leaves','一起攒一本叶谱','看孩子这回想做什么。还没收齐，过旬再来看。')],
      功课:[cmdTip('upbring','选一门功课','看孩子的年岁和进度，选今天要学的。'),
        cmdTip('tutor','请先生','先看任教的年岁和束脩。聘好以后，可以在功课里查。')],
      探望:[tip(entry,'准谁来探望','先看交情。选定来客之后，还要亲自请她来坐坐。'),cmdTip('childVisitor','来往的人','选可信的人来看看孩子。若不再方便，也能收回许可。')],
      记事:skip('只读成长记录，按经历列出')
    },
    家书:{
      亲眷:[cmdTip('congratulate','回晋封贺信','家里惦念你晋位的事。先看送来的是什么，再决定留给家里还是收下。'),
        cmdTip('familyStory','说说家里的事','住处能写家书，回府时也能当面谈。说定的事收在存信里。'),
        cmdTip('contact','给亲人捎话','先挑一个想问候的人。寄出后过些日子，再来看回音。')],
      请托:[cmdTip('contact','请家里帮忙','看清托谁办、要什么，再去信。办成了才会把东西送来。')],
      存信:skip('亲人来信与既有回复，按时日留存')
    },
    宫外故交:{
      故交:[cmdTip('contactFriend','给旧识捎信','先在宫外结识，再托人带话。来信收在信笺里。')],
      信笺:skip('已收到的信件逐封列明')
    },
    绘卷:{
      今生:[tip('[data-do^="ending-"]','要在此处停笔吗','若还想继续，先留一份手动档。确认落幕后，这一局的绘卷就不会再改。'),
        tip('@归宿','看看将来','点开归宿查各条路的线索。达到条件后，回住处自行决定何时落幕。')],
      归宿:[tip(entry,'选择落幕','点已经达成的一项可以收卷。尚未决定，就收起面板继续这一局。')],
      成就:[cmdTip('open-积分兑换','换些东西','新成就在本局第一次达成时得积分。兑换的物件收进行囊。')],
      旧卷:skip('仅展示本机已经收过的绘卷')
    },
    大事记:{
      近来:[tip('@旬报','找过去的消息','大事记留重要变动。想查某一旬听过什么，点旬报看当时的说法。')],
      旬报:skip('每条附消息来路，按旬排列'),
      曾经说过的话:skip('仅收已发生的往来')
    }
  };
  const bag=[cmdTip('item','看随身物件','点名字查来处和用处。能交割的东西，可在相见时送人。')];
  tabs.行囊={通用:bag};
  const places={
    liugong:[cmdTip('open-六宫','登门拜访','先选宫殿，再找居住在此的妃嫔。相见后，可在宫谱查往来。')],
    palaceOffice:[cmdTip('review','核对领单','本月的份例有出入。核过原单以后，到行囊里看补来的料子。'),
      cmdTip('open-暗流账','调卷','选待核的事取原簿。若有人已经具名，就在审期前来此递交书证。'),
      cmdTip('open-理事','宫务和住处','看领差、办宴、迁宫的条件。主理节宴后，还要回住处入席。')],
    yangxin:[meeting],
    courtyard:[cmdTip('open-种植','从一粒种子开始','先取种，再回花圃播种。按时来浇水，等花开再采收。'),
      tip('@小厨房','下厨','食材可从月例和市集得来。进小厨房挑食材和做法，成菜收在行囊。')],
    kitchen:[cmdTip('open-备料','亲自下厨','选好要做的菜和用料。翻牌配齐食材才算成菜。'),
      cmdTip('open-暗流账','核对宴银','有人为席面闹起来时，可以在这里调小厨房的收条。')],
    nursery:[cmdTip('open-皇嗣','看看孩子','有你照料的孩子，就可以安排陪伴、功课或亲友来往。')],
    library:[cmdTip('open-藏书阁','翻检藏书','先寻书，再点找到的书名。借来的谱册可带回住处练习，到旬末归还。')],
    studio:[cmdTip('open-墨妙斋','纸笔已经铺开','写字或画画都可题款。选纸之前先看需花多少银两。')],
    hospital:[cmdTip('open-诊治','看诊','先请脉，再听太医建议要不要调养。需要复诊时，回这里查日子。')],
    garden:[cmdTip('explore','园中相遇','随意走走，路上可能碰见人。用过邂逅笺，留意按钮旁的人名。'),
      tip('@看自家花圃','照看花草','这里可以看花期。要播种、松土或采收，请回住处的庭院。')],
    polo:[cmdTip('train','练习骑射','先选怎样瞄准。射完两靶，再去状态里查骑射的进境。')],
    qushui:[cmdTip('open-诗会','曲水飞花令','逢双月上旬开席。选原诗的上句或下句，接完三轮看彩头。')],
    gate:[cmdTip('city','验牌出宫','先看是否准许出宫。有腰牌可凭牌出入，没有腰牌要看清花费。'),
      cmdTip('open-暗流账','查交班簿','牵涉夜班的事，查完值房的轮班簿，再来这里核对交班的人。')],
    eastMarket:[cmdTip('open-采买','看看东市','点摊位看本月货物。种子会直接放到庭院的种子匣。')],
    westMarket:[cmdTip('open-采买','看看西市','不同的摊位有不同的货。买好后，从行囊里查收。')],
    blackMarket:[cmdTip('open-采买','逛黑市','懂得夹页上的做法，才知道要找什么。'),
      cmdTip('open-暗流账','查筹备中的事','若在住处选了设局，这里能拿到仿制凭据。原件仍在，须想清楚。')],
    teahouse:[cmdTip('open-茶楼','歇脚听人说话','带好茶钱。相识的人，可回宫后到宫外故交里找。')],
    temple:[cmdTip('open-出游','进殿上香','看看这回能做什么。结识的人日后还能来往。')],
    family:[cmdTip('open-出游','回家看看','亲眷有话要谈，可当面说清楚。日后也能在家书里捎话。')]
  };
  const commonPlace=[
    cmdTip('keepDate','有人和你约好了','过了这一旬就误了约期。相见之后，到书匣里看往来记录。'),
    cmdTip('open-遇见','这里有人当值','点名字，先确认今日的差事和去处。若愿意，再上前说话。'),
    cmdTip('friend','结识宫外的人','相熟以后，能在宫务的「宫外故交」中找到此人。'),
    cmdTip('open-经手人','当值的人','先请教此处的规矩。日后若要证词，到六宫翻开案卷求证。'),
    cmdTip('explore','四处走走','眼下有事可遇。去看看，再决定是否要插手。')
  ];


  const outfit=[
    tip('#fitAsk','请近侍搭配','先选行囊中的妆饰来试。近侍只从已经能穿戴的衣物和发式里挑选。'),
    tip('#fitItems [data-id]','先试一试','点一件试穿，切换衣架可接着搭配。确认换装才会存下，返回仍穿原来的。')
  ];
  const look=[
    outfit[0],tip('#fitItems [data-id]','换发式或妆面','可以搭着身上的衣服来试。确认后回宫，再在人物小像里看。')
  ];
  const fittings={top:outfit,skirt:outfit,full:outfit,hair:look,makeup:look};
  const shelf={home:skip('首屏只展示横景导航，主动查阅见玩法索引'),map:skip('地图直接标地点，进地点再讲操作'),
    city:skip('市集、寺观和亲眷分别在目的地说明'),reading:skip('分句和回应由画面提示，不打断对白'),ending:skip('落幕卡按钮已写明动作')};

  let readSet=new Set(Archive.guideMarks());
  const surfaces=new Map(),limit=500;
  function write(){
    if(readSet.size>limit)readSet=new Set(Array.from(readSet).slice(-limit));
    try{Archive.guideMarks([...readSet])}catch{/* 提示记忆失败不影响正式存档 */}
  }
  function clear(){readSet.clear();write()}
  function pathOf(name,tab=''){
    const t=tabs[name];
    if(!t)return {key:name,rows:pages[name]};
    const row=t[tab]||t.通用;
    if(row?.shared)return {key:name,rows:pages[name]};
    if(t.通用&&row===t.通用&&!['种子'].includes(tab))return {key:name,rows:row};
    return {key:name+'/'+tab,rows:row};
  }
  function locate(root,row,manual){
    if(row.manual&&!manual)return;
    const test=row.target.startsWith('@'),q=test?'button':row.target;
    return Array.from(root.querySelectorAll(q)).find(el=>{
      if(test&&!el.textContent.trim().startsWith(row.target.slice(1)))return false;
      if(!el.getClientRects().length||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
      return manual||!el.matches(':disabled,[aria-disabled="true"]');
    });
  }
  function off(surface){
    const old=surfaces.get(surface);
    if(!old)return;
    if(old.frame)cancelAnimationFrame(old.frame);
    old.el?.removeAttribute('data-guide-target');
    old.light?.remove();
    old.block.hidden=true;old.open.hidden=true;
    old.block.replaceChildren();
    old.open.onclick=null;
    surfaces.delete(surface);
  }
  function render(surface,root,key,rows,manual=false,index=0){
    off(surface);
    if(surface!=='place')for(const [other,prior] of surfaces)if(other!==surface&&prior.el)off(other);
    if(!root||!Array.isArray(rows)||!state)return;
    const block=$('#'+surface+'Tips'),open=$('#'+surface+'Review');
    const all=rows.map(r=>({...r,stamp:key+'·'+r.title})).map(r=>({...r,el:locate(root,r,true)})).filter(r=>r.el);
    const active=all.filter(r=>!readSet.has(r.stamp)&&locate(root,r,false));
    const eligible=manual?all:options.guides?active:[];
    const rec={block,open,root,rows,key};
    surfaces.set(surface,rec);
    if(!all.length)return;
    const review=()=>render(surface,root,key,rows,true);
    open.hidden=false;open.onclick=review;
    const row=eligible[index];
    if(!row)return;
    const el=manual?row.el:locate(root,row,false);
    if(!el)return;
    // Do not leave a focus outline or consume layout in ordinary pages.
    for(const [other,prior] of surfaces)if(other!==surface&&prior.el)off(other);
    const mark=()=>{
      if(manual||!el.isConnected||readSet.has(row.stamp))return;
      readSet.add(row.stamp);write();
    };
    const light=document.createElement('div');light.className='hqx-guide-light';light.setAttribute('aria-hidden','true');
    const host=surface==='fit'?$('#fitting'):document.body;
    host.append(light,block);
    Object.assign(rec,{el,mark,light});
    el.setAttribute('data-guide-target','');
    const close=()=>{
      mark();off(surface);
      surfaces.set(surface,{block,open,root,rows,key});open.hidden=false;open.onclick=review;
    };
    open.onclick=close;
    const buttons=(label,className,fn,desc='')=>{
      const b=document.createElement('button');b.type='button';b.className=className;b.textContent=label;
      if(desc)b.setAttribute('aria-label',desc);
      b.onclick=fn;return b;
    };
    const locateTip=()=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const advance=()=>{
      if(index+1>=eligible.length)return close();
      mark();render(surface,root,key,rows,manual,manual?index+1:0);
    };
    const head=document.createElement('div'),copy=document.createElement('p');
    copy.textContent=row.text;
    head.append(buttons(row.title,'guide-where',locateTip,'定位到'+row.title+'的操作'));
    if(eligible.length>1)head.append(buttons('下一条','guide-pager',advance));
    head.append(buttons('知道了','guide-dismiss',close));
    block.append(head,copy);block.hidden=false;
    locateTip();
    const follow=()=>{
      if(surfaces.get(surface)!==rec)return;
      if(!el.isConnected||!root.getClientRects().length){close();return}
      const r=el.getBoundingClientRect(),view=window.visualViewport;
      const vw=view?.width||innerWidth,vh=view?.height||innerHeight;
      const x=Math.max(2,r.left-3),y=Math.max(2,r.top-3),right=Math.min(vw-2,r.right+3),bottom=Math.min(vh-2,r.bottom+3);
      if(right<=x||bottom<=y){light.hidden=true;block.hidden=true}
      else{
        light.hidden=false;block.hidden=false;
        Object.assign(light.style,{left:x+'px',top:y+'px',width:(right-x)+'px',height:(bottom-y)+'px'});
        const w=block.offsetWidth,h=block.offsetHeight,gap=12;
        const below=bottom+gap+h<=vh-6;
        const above=y-gap-h>=6;
        const top=below?bottom+gap:above?y-gap-h:Math.max(6,Math.min(vh-h-6,bottom+gap));
        const left=Math.max(7,Math.min(vw-w-7,(x+right-w)/2));
        Object.assign(block.style,{left:left+'px',top:top+'px'});
      }
      rec.frame=requestAnimationFrame(follow);
    };
    rec.frame=requestAnimationFrame(follow);
  }
  // The highlighted real control, not an imitation control, advances first-time help.
  document.addEventListener('click',e=>{
    for(const [surface,r] of surfaces)if(r.el?.contains(e.target)){
      r.mark();r.el.removeAttribute('data-guide-target');r.el=null;
      r.light?.remove();cancelAnimationFrame(r.frame);r.block.hidden=true;
      r.open.onclick=()=>render(surface,r.root,r.key,r.rows,true);
    }
  },true);
  function sheet(page){
    const root=$('#sheetBody'),tab=root.querySelector('.ink-tabs [aria-pressed=true]')?.textContent||'';
    const {key,rows}=pathOf(page.key,tab||(page.key==='备料'?'小厨房':''));
    render('sheet',root,key,rows);
  }
  function place(at){
    if(!state||state.scene||$('#sheet').classList.contains('on')||$('#fitting').open){off('place');return}
    const own=places[at];
    const list=Array.isArray(own)?[...own,...commonPlace]:own;
    render('place',$('#placeActs'),'到访/'+at,list);
  }
  function fitting(part){
    render('fit',$('#fitting'),'梳妆/'+part,fittings[part]);
  }
  return {pages,places,tabs,shelf,fittings,commonPlace,pathOf,sheet,place,off,fitting,clear};
})();
