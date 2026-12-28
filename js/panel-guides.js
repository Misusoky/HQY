// 键只取打开的页面（不是入口、人物或存档）。新增玩法在这里写「为什么来 → 怎么做 → 结果」，
// 无新内容的静态页用 skip 写明理由，同一操作的筛选项用 shared 沿用父页。同步扩展 test-intrigue-tutorial.mjs。
const PanelGuides=(()=>{
  const skip=reason=>({skip:reason});
  const shared=reason=>({...skip(reason),shared:true});
  // 一步只介绍一个控件。@ 后面是按钮或折叠栏的可见开头，也可用局限在当前面板内的选择器。
  const tip=(target,title,text)=>({target,title,text});
  const manualTip=(...args)=>({...tip(...args),manualOnly:true});
  const grade=title=>typeof courtThreshold==='function'?courtThreshold(title):title;
  const pages={
    'screen-main':[
      tip('#hsAllowance','先领这个月的份例','点绛红色的「领取份例」，就能领月俸、手作材料和食材。每月能领一次，不花精力，领完这枚签就会收起来。'),
      tip('[data-tab="宫务"]','这一旬先做什么？','每旬能办多少事，要看顶栏还剩多少精力。没想好从哪儿开始，就来「宫务」看看谁在等你回话。'),
      tip('#hsOut','出门结识宫里的人','点门边竖着的「出门」签去看宫城图。比如去「六宫」登门，聊熟了可以打听对方的喜好，也有机会拜她为师。'),
      tip('#hsScroll','查看绘卷','左右滑动屋子找到「绘卷」，查看入宫心愿。达成结局时，住处和宫务会亮红点。'),
      tip('#hsRest','办完事再歇下','通常每月分上、下两旬。确认歇下才会进入下一旬，醒来能恢复精力，有期限的事也少了一旬。')
    ],
    mapview:[
      tip('@六宫','想认识妃嫔，从这里去','宫里的人和事分散在各处，点地名就能过去。想结交妃嫔，先点「六宫」，再点宫殿名，查看住户。'),
      tip('@御花园','想随便走走','去「御花园」点「闲逛」会花 10 点精力，有机会碰见皇帝或熟人，也可能谁都没遇上。'),
      tip('@藏书阁','想学一门才艺','到「藏书阁」点「寻书借阅」，可以找一本谱册来学。逛完按「返回」换地方，在图上再按一次就回住处。')
    ],
    cityview:[
      tip('@东市','这趟出宫能逛几处？','可以多逛几处。比如先去「东市」点「逛铺子」，买完按「返回宫外地图」还能去西市，途中不用再交钱。'),
      tip('@回宫','想办的事都办完了吗？','点「回宫」就结束这一趟，没拿到腰牌的话，下次出来还得再花银两。')
    ],
    六宫:visitHelp,
    拜访太医:visitHelp,
    宫务:tip('.sheet-snav button.on','宫里的事从哪儿办起？','你和别人约好的事可在「行事」查看。想改期就当面说定新期限，想撤回差事就告诉承办人，再来核对原单。想请人来做客就选「邀请」，想管宴席或查账就看「宫权」。'),
    待办详情:[
      follow('@立为正在办理','先接下这件事','点「立为正在办理」，这件事就会移到「正在办」。接着看「下一步」写了什么，才知道接下来该找谁。'),
      tip(['@前往办理','@选物提交','@听回话','@主动问问','@等回音','.nd-nm'],'接下来轮到谁？','轮到你就点「前往办理」，要交东西就点「选物提交」。若要等别人办，到了约定的日子再来听回话，写明会在「本旬新鲜事」回报的就等消息。')
    ],
    提交待办物品:tip(['#pendingItemChoice', '.sheet-snav button.on'],'交什么才算办妥？','先看要交几件，再从左栏选数量够的一格。核对名称和件数后点「提交」。等对方收下整份，才扣物品和相应精力。'),
    剧情详情:tip(['@去办', '.sheet-note'],'怎样才算办成？','先看期限和「下一步」，再看怎样才算办成。比如要找人作证，点「去办」后得问出她亲眼见了什么。只打过招呼就回来，事情可能还在账上，过了期限也可能吃亏。'),
    暗流重案:tip(['@请太医稳住病势', '.sheet-note'],'先治病还是先追查？','先看最迟哪一旬要处置。已经发病时可以先「请太医稳住病势」，免得气血再掉。想追究是谁做的，还得趁期限没到按案里的线索逐项取证，稳住病势不会补回已损的气血。'),
    内务府案卷:tip(['@份例账上的栽赃', '.sheet-note'],'查的是哪件事？','这里查的是有人冒用你名义领东西的案子。点「份例账上的栽赃」就能看证据和对证日期。若只是自己少领了一份材料，回内务府点「查本月份例」去补领。'),
    份例簿:tip(['@领取本月份例', '@核对短发', '.sec-cap'],'这月的份例领齐了吗？','每月的银两和材料只领一回，没领过就点「领取本月份例」。领完发现少发，赶在截止日前花 5 点精力「核对短发」，能补回少的那一份，禁足时只能查，过期就领不到了。'),
    核查宫务:tip('@绢料发放','这月查哪一笔？','每月只能复核一笔账，办结得 1 点功绩，可以用来晋位。比如点「绢料发放」看看两匹绢发到了哪儿，点开看不花精力。'),
    位份:tip(['@争取晋位', '.sec-cap'],'怎样才有资格晋位？','「晋级条件」满足一项即可呈报；品级越高，威势要求越高，晋位后需再积攒威势。有空位、窗口开了再点「争取晋位」。册命时御赐的赏银直接入账，首饰和衣料收进行囊。'),
    位份表:skip('按品级列出位份及名额，无操作'),
    状态:tip('.sheet-snav [data-pane="属性"].on','想查自己会什么？','想知道这一旬为什么没恢复满精力，可以来查自己的气血。想知道会哪些本事，就看「才艺」，要练习得回住处点「才艺修习」。'),
    大事记:skip('按时间列出已发生的事，日期和内容可直接阅读'),
    命途:tip('.fan-scroll-progress','当年所愿','心愿提供开局与长期增益，人生结局取决于你实际取得的数值。'),
    fanScrollDialog:tip('.fan-scroll-progress','绘卷','达成条件后可选择结局，或继续游玩。'),
    chatview:chatHelp,
    物品:tip(['.sheet-spane button', '.sheet-snav button.on'],'怎么把东西递出去？','先点选要拿的那件，再写清给谁、给几件，是过目、转交还是相赠。点「发送」后看对方有没有接手。只给她看或当场推辞，东西还在行囊。'),
    献艺:tip(['.npcrow', '.sheet-note'],'送上一曲','选一首练过的曲子或舞段，也可以用已入门的才艺即席表演。回到对话点「发送」才会献艺，花 15 点精力。选错了就点输入框里的动作撤掉。'),
    对弈:tip(['@空手对弈', '.npcrow', '.sheet-note'],'怎样选棋谱？','学过棋才能邀人对弈。比较胜算，点一份棋谱或「空手对弈」，回到对话点「发送」应局，花 15 点精力。熟练的棋谱能帮你提高胜算，仍有可能输。'),
    问诊:tip(['@凭所学搭脉', '.npcrow', '.sheet-note'],'谁替谁诊脉？','这里是你替对方诊脉。医术入门后，点一份医案，或选「凭所学搭脉」，回到对话点「发送」就会花 15 点精力诊看。自己不舒服要去太医院。'),
    节宴献艺:tip(['.itemrow', '.sheet-note'],'选哪一门上场？','还在席上时，点一门已经入门的才艺或练好的曲目就会上场，花 15 点精力，一场宴只能献一次。挑拿手的更稳，表现好能得赏，失手也会惹来议论。'),
    宫谱:tip('.sheet-snav button.on','想了解一个人？','想了解一个人再去见她，可以先在这里翻她的档案。找自己身边当差的人，点左边写着你住处名字的那一栏。'),
    NPC详情:root=>{
      if(root.querySelector('.npcbody[data-exit]:not([data-exit=""])'))return [];
      const bond=typeof SKILL_INTEL_BOND==='number'?SKILL_INTEL_BOND:20;
      const overview=tip('[data-section="overview"]>summary','对方擅长什么？','在「概况」里看你们的交情。相识后，好感到 '+bond+' 就能看对方的才艺。点「求师」会花精力。若对方先出题，答完听她是否准许入门。学成后到「状态」查才艺。');
      const recent=root.querySelector('[data-section="activity"]>summary');
      if(!recent)return overview;
      return [overview,tip('[data-section="activity"]>summary','怎么找个话头？','展开「'+recent.textContent.trim()+'」，看看对方最近遇到了什么事。想往前翻，可以点「查看完整记录」。')];
    },
    宫人详情:tip(['@差事', '.npc-section summary'],'哪些人可以托付？','好感是她对你亲不亲，忠诚才关系到她会不会离心。打算把事交给她，可以先看所长和忠诚，再展开「差事」选岗位。'),
    完整记录:skip('人物逐旬见闻，来源和时间已有标记'),
    差事安排:tip(['.duty-section summary', 'summary'],'怎么派差？','把合适的宫人派到岗位上，她就能替你做事。比如想让人代做菜，展开膳食的差事，点一位宫人看清分工，再点同一人确认。名额满了，要先卸下原来的人。'),
    亲眷详情:tip(['@当面说话','@回信','@写家书','@托人打听','.sec-cap'],'你能怎么联系这位亲眷？','看对方的近况和牵挂。能通书的可以写信、托事或回信。若能托人打听，下一旬来看回话。回府时还可以点「当面说话」。'),
    宫外故交:tip(['@托人递信','@回信','.sec-cap'],'怎样再见故交？','你在京城结识的故交可到原处再见。家里引见的旧识只能通书。对方首肯后，你可托忠诚至少 40 的贴身侍女递信。'),
    家中来信:tip(['@回信','.family-letter-text'],'看过信就算答应了吗？','你可回信答复、再问清楚或婉拒。还没答的事留在「宫务 · 行事」。'),
    宫外来信:tip(['@回信','.family-letter-text'],'怎么回话？','你可回信答复或婉拒。听来的消息要另行核实。'),
    当面所托:tip(['@回信','.family-letter-text'],'还想再商量？','你可回宫后写信，也可下次相见再当面回答。'),
    递信回报:tip('.family-letter-text','查收回报','信没递到时，你可以先确认门路。附银退回后，仍可答复原信。'),
    回府家事:tip(['button.itemrow', '.sec-cap'],'有事当面商量','回府时可以当面过问家事。先看家里有没有等你答复的事，再点对应的人或事，已经办过的可以在下面翻看。'),
    familyCompose:tip('textarea','信里能托什么事？','你可以写问候或答复。要托事，在「信中所托」选一项，再写明来意。若对方求你接济，只有选「随信寄五两」才会扣银。递出后到「宫务 · 行事」看进度。'),
    布局:tip('.sheet-snav button.on','怎样抓住把柄？','想弄清谁在背后动了手脚，可以安插眼线探听消息。收到风声后去「情报」追查，拿到能让对方松口的证据，再到「把柄」里选你要她做什么。'),
    情报详情:tip(['@去查', '.sheet-note'],'传闻怎么查实？','点「去查」核实消息。眼线的情报会直接给出调查结果，查到的把柄可在「布局 → 把柄」查看。其他案件可按线索找证人。'),
    spyInvestigationDialog:skip('查证结果及所得把柄已直接列出'),
    把柄详情:tip('[data-leverage-goals]','这场想办成什么？','先选目的，看得手的效果和被反制的代价。请托或自定义时要写清具体的事。亲查或等宫人带回旁证，可提高施压成算。点「布局」立即结案，成败都消耗把柄。'),
    intriguePlanDialog:skip('旧档构思窗口已有目的、示例与确认说明'),
    layoutResultDialog:skip('完整结案回执只读，等候时可直接查看结果或打开设置'),
    伪造把柄:tip(['select', '@伪造', '.sec button'],'伪造有什么风险？','选好对象，挑一份慧心够用的样式，再点「伪造」。每旬只能做一件，扣掉所列精力后收进「把柄」。成色高也可能被识破，真正拿给对方看时才有败露的风险。'),
    才艺修习:tip(['@琴', '.skillcell'],'练才艺有什么用？','会一门才艺，平日能拿来交朋友，赴宴时也能献艺。比如点「琴」，已经入门就能选练法，写着「求艺」就先去找谱或拜师。骑射和烹饪要分别去马球场和小厨房练。'),
    才艺详情:skip('只列修为、功课与作品，练习入口已在状态和修习页说明'),
    修习练法:[
      tip('@独自苦练','没有谱，也没人教？','点「独自苦练」就能练一次，通常花 15 点精力。同一门练三次能做完一份功课，比如练琴会得到可以献艺的曲目。'),
      tip('@临帖／读谱','想练得快一点','有这门的谱册可以选「临帖／读谱」。也可以请交情够、技艺又比你高的人陪练，她婉拒就按独练算。')
    ],
    求艺:[
      tip('@往藏书阁寻书','先找本书自己学','点这里找这门才艺的书，借到后花 10 点精力「研读」入门。'),
      tip(['.npcrow','.sec:last-child .sec-cap'],'想请人教你？','等好感到 20、她的这门才艺高于 50，去「宫谱」点开她的档案，花 20 点精力「求师」。她可能会先考你，答应教才有机会学会。')
    ],
    藏书阁:[
      tip('[onclick="Game.libSearch()"]','每旬找一次新书','花 5 点精力「翻阅书目」，看看这次找到了什么书。'),
      tip('details summary','展开想学的才艺','挑一本点「借阅」，一次只能借一册，旬末归还。常用的书可以花银两和精力抄下来，孤本只能留在阁里研读。'),
      tip(['@研读','@借阅','details summary'],'借回去怎么用？','没入门就花 10 点精力「研读」，每旬只能读一本。已经会了，就趁这旬还没过，回住处点「才艺修习」，选同一门再点「临帖／读谱」。')
    ],
    墨妙斋:tip(['.studio-tab', '.workbench-tabs button'],'字画做好了能放哪儿？','这里做的字画会收进「行囊」的「作品」里，可以送人，也能摆在住处。学过书法或画艺，就能选相应的一项动笔。'),
    传膳:tip(['.mealrow', '.sec button'],'精力不够了怎么办？','这旬还有事没办完，精力却快用完了，可以花银两传膳。对照菜名旁的花费和能补回的精力，点菜就会付钱吃下。每旬最多三次，精力满了就吃不下了。'),
    手作:[
      tip('.workbench-tabs button.on','材料能做什么？','领过月份例后，就能把材料做成礼物或自己用的东西。先选上面的一类，比如「绣作」。'),
      tip('.workbench-material','放多少料？','同一类的料最多选四种，每种用一份。选好以后，往下挑这次想花多少精力。'),
      tip('#craftGo','怎样开做？','灵感可以留空。材料、精力都够了再点「开做」，做成后才扣料和精力。')
    ],
    手作结果:skip('成品页已写明品质、用途与入囊结果'),
    小厨房:tip(['.sheet-snav button.on', '.workbench-tabs button.on', '.craftchip'],'先备好食材','做好的菜会放进「行囊」的「食品」里，可以自己吃，也能送人。食材从每月的份例里领，不够可以点顶栏「银两」采买。'),
    小厨房结果:skip('成菜页直接展示品质、效果和入囊结果'),
    行囊:tip('.sheet-snav button.on','领到的东西放在哪？','领回来的材料、做好的东西和别人送的礼都收在这里。按左边的分类找，点物品看用途。想当面送人，要在对话里点「互动」，再选「物品」。'),
    物品详情:tip(['@吃用', '.sec button', '.sec-cap'],'手里的东西怎么用？','往下滑能看到这件东西现在能做什么。比如吃食可以在精力没满时吃，补多少看「吃用」一栏。想把摆在住处的作品拿去典当，要先把陈设收起来。'),
    陈设住处:tip(['@陈设','button.itemrow','@收起'],'给住处添点摆设','点一种陈设，再点标着「陈设」的作品就能摆上，想换下来就点「收起」。来客要是谈起这件作品，顺着话题聊一聊，有机会多得一次好感，每旬最多一次。'),
    择人:tip(['.npcrow', '.sec button'],'想在御花园遇见谁？','点名字用掉邂逅笺，下次去「御花园」闲逛就能遇到这个人。已经选过人又改选，上次的约定会作废。'),
    迷香:tip(['.npcrow', '.sec button'],'先看成算','点你想接近的人之前，先看她的位份和成功的机会。位份越高越难得手，用了迷魂香还有可能被发觉。'),
    密用:tip(['.npcrow', '.sec button'],'先看清适用的人','看清这件东西能用在谁身上，再点人名。每件秘方制品的效用和限制都不同，拿不准时先回行囊读它的用法。'),
    赠结:skip('已在选人前写明同心结的即时效果与消耗'),
    商城:tip(['button.itemrow', '.sec button'],'积分能买什么？','做任务攒下的积分可以在这里买道具。点商品先读用法，有的随身带着就有效，有的要去指定的地方才能用。'),
    商品详情:tip(['@购买', '.sec button'],'购买后怎么用？','点「购买」会扣掉标出的积分，把道具收进行囊。想马上用的，买完看有没有「现在就用」，这类即效道具每旬只能用一件。'),
    采买:tip(['button.itemrow', '.sec button'],'缺了材料去哪儿买？','不用出宫也能托人添置东西。左栏选手作原料、梳妆用品或吃食杂物；比如想做菜却少了食材，就在吃食杂物里找，点名字看价钱和余量，买下后会收进行囊。'),
    采买详情:skip('价格、库存及购入按钮已列明，缺钱和售罄各有提示'),
    出宫:tip(['@打点出宫', '.sec button', '.sheet-note'],'没有腰牌能出去吗？','没腰牌也能出宫，点「打点出宫」花 15 两就能在京城逛一趟。皇帝对你的宠爱超过 50 后，可以去养心殿「求出宫腰牌」，求到后凭腰牌进出就不用花钱了。禁足或有孕时不能出宫。'),
    东市:tip('.city-stall-entry','先选一家铺子','想买糕饼就进糕饼铺，若是打算回宫种木芙蓉，可以去种子铺买种。逛完一家，返回东市还能再选别家。'),
    西市:tip('.city-stall-entry','先选一家铺子','想买吃食就进茶饮与酥点铺，想把荸荠带回庭院种，就去种子铺。逛完一家，返回西市还能再选别家。'),
    铺子:tip('.market-row','选好货品再确认','点货品先看品名和价钱，确认购买才扣银两，不耗精力。想逛别家，按上方的返回就能回到铺子列表。'),
    黑市:tip(['button.itemrow', '.sec button'],'隐藏方的料去哪里找？','手作里发现了隐藏方却缺特别的材料，可以对着方子来这里找。看清每份的价钱再点，买完回住处，在「手作」里展开「隐藏方」制作。'),
    种植:tip(['@传话领种', '@选种', '@照料', '@采收'],'怎么种活第一畦？','「传话领种」每旬可领一份，下旬送到。空畦点「选种」，品种多时按花卉、香药、果蔬挑选。种下当旬起，每旬花 10 精力照料一次。长成后点「采收」得两份。'),
    太医院:tip(['@请脉看诊', '.hospital-action'],'怎样养回气血？','气血不足，下一旬醒来能用的精力也会变少。先免费「请脉看诊」，需要调养就照着药钱点「领药调养」，每旬只能领一次。有复诊的，记得在约好的日子回来。'),
    翻阅妃嫔脉案:skip('已付费后的气血清单，不能在此问诊'),
    个人脉案:skip('往次诊疗记录，无办理操作'),
    药房错旬簿:tip(['@交回更正条', '.sec button', '.sheet-note'],'怎么查明错在何处？','从下面选一种你付得起精力的查法，看清是当旬还是下旬有回音。等凭据到了，再来点「交回更正条」，院判收下后给你 6 两赏银。'),
    司衣坊:tip(['@制衣', '.workbench-tabs button', '.craftchip'],'怎样做出新衣？','选一匹衣料，按想做的衣服挑风格，再点「制衣」。颜色和风格都对得上新衣式，才会用掉这匹料和 20 两银子，下旬在「本旬新鲜事」里收衣服。'),
    马球场:tip(['@下场学骑射', '@场边观赛'],'骑射怎么练？','气血至少有 20、没有身孕时，花 20 点精力「下场学骑射」。每练满 20 点骑射，气血根基就多 1 点。只想听场边闲话就选「场边观赛」。'),
    子女:skip('相伴和教养由当前可操作的项目分别说明'),
    子女详情:skip('相伴和教养由当前可操作的项目分别说明'),
    择师:tip(['button.itemrow', '.sec button', '.sheet-note'],'怎么选师傅？','选一位教得了孩子这门课的师傅，付一次束脩，往后上对应的课就有额外进益。比如想让三岁的孩子多长学识，可以请老翰林，再回去点「启蒙读书」。'),
    设置:tip('.sheet-snav button.on','在哪儿存档、配接口？','要保存这局就选「存档」，想改声音、配色或时间流速就选「通用」。自配模型去「API设置」。看到「笔墨」时，也可以先看内测余额。'),
    编辑数值:tip('@保存修改','改的是哪一档？','这里改的是当前这一档。搜到要改的人或数值，填好后点「保存修改」才会生效。修改前会留下备份，趁还没继续游戏，可以在这次打开的页面里撤销上一次修改。'),
    查看暗流账:tip('.court-caption','这本账有剧透','这里能读到她没说出口的心思。翻账不会改变结果。想看主角真正知道的事，去「宫谱」点人名，展开「近来」。'),
    palaceNewsModal:skip('普通旬报沿用原提示，六宫进展、死讯和失势各在首次有消息时说明'),
    actModal:skip('普通行动结果已有文字，首次出手另讲回音'),
    butterflyEnding:skip('终章与结局卡'),
    fitting:tip(['@确认换装', '.fit-rack nav button'],'试穿后怎样保存？','想看还有哪些样式，可以左右滑动下面的列表。搭配满意后点「确认换装」一起保存，点「返回」会放弃这次没确认的改动。'),
    butterflyDialog:tip(['@查玩家手册', '#butterflyManual summary'],'想知道按钮在哪儿？','不知道一个按钮在哪儿，可以展开「查玩家手册」按主题找，查手册不用积分，也不用配接口。'),
    restModal:tip(['@休息，进入下一旬', '.btn-primary'],'歇下会发生什么？','点「休息，进入下一旬」会结算这一旬，醒来按气血恢复精力。若有今天到期的事还没办，点「再撑一撑」回去，在「宫务」的「行事」里找它。'),
    shiftModal:tip(['textarea', '.rm-ops button'],'怎么用这道符？','挑一个预设或写下希望皇帝今后怎样待人，确认用符后，新设定会影响往后的相处。还没想好可以点「收符」先退出。'),
    poetryMeet:tip(['textarea', 'input', '@接令'],'轮到你怎么接？','找出这一轮的令字，在下面写一句带这个字的古诗，点「接令」。想先听别人接，可以点「不开口」。一场有三次出声机会，离席后这场就不能再进了。')
  };
  function visitHelp(root){
    const available=[...root.querySelectorAll('.npcrow[onclick^="Game.visitNpc("]:enabled')];
    const person=courtContact(root);
    if(person?.row.disabled)return [];
    const row=person?.row||available.find(b=>/品/.test(b.querySelector('.nr-role')?.textContent))||available[0];
    if(!row)return tip(['.npcrow','.sheet-note'],'现在没有能登门的人','此宫没有可拜访的妃嫔。同一个人一旬只能拜访一次。若已经去过，就等下一旬再来。');
    const name=row.querySelector('.nr-name').textContent;
    const cost=Number(row.dataset.visitCost)||focusEnergyCost('社交拜访');
    const setup=!routedModelReady('story');
    return [
      setup&&tip('.sheet-close','先配好对话用的接口','拜访需要模型回应。先点「收起」，在顶栏「设置」里选「API设置」，填好接口再回来。'),
      tip(row,'点人名就会登门','点「'+name+'」就会花 '+cost+' 点精力去拜访。'+(row.classList.contains('palace-resident')?'同宫正殿主位可传召侧殿，侧殿也可向本宫主位请安或求庇护。':'')+'禁足时不能去，每人每旬限一次，没见成也算去过。见到本人再点「前往应对」说话。')
    ];
  }
  function authorityHelp(root){
    const steps=[];
    const link=root.querySelector('[data-guide-audit] [data-id]');
    const book=root.querySelector('[onclick="Game.goOfficeAudit()"]');
    if(link)steps.push(tip(link,'这笔绸缎是谁领的？','你可以从这里或「行事」打开同一份案卷。最迟在开始对证那一旬调取存根，下一旬查验后再当众对证。'));
    if(auditAuthority()){
      steps.push(tip(book||'[data-guide-audit]','掌权后怎样查账？','你每月可复核一笔账，自己纠正或先问经手人。若请人回话，下旬再来听。办结记 1 点功绩，点顶栏「位份」可查。'));
    }else if(!link){
      steps.push(tip('[data-guide-audit]','怎样取得查账权？','无论入宫志向如何，都有机会掌权。旬首若有冒领的消息，回这里查案。只洗清嫌疑不能接手查账，你要当众查实谁在背后授意。'));
    }
    steps.push(tip(['[data-guide-feast] button','[data-guide-feast] h2'],'节宴由谁安排？',
      feastHolder()===FEAST_ME?'你可以挑主事、设副手，也可以交还尚仪局。':
      '节宴有排席委托时，你就能接。办妥后，若你已到'+grade('妃')+'位或更高，记得在散席当旬决定是否留任。'));
    return steps;
  }
  function chatHelp(){
    const input=tip('#chatInput','这一场由你接话','括号里是动作。你可以写一句话，也可以写一个动作。想请人帮忙，就说清要帮谁、怎么办。');
    if(sceneCtx?.supplyHearing||sceneCtx?.investigation)return input;
    const court=sceneCtx?.intrigue||sceneCtx?.scheme||courtVisitCase();
    return [input,
      tip('#chatDraft .go','写好再发',court?'点「发送」才会开口。先听她如何回应，再接着问。若只是打听，写明想问的事就行。':'拜访时可以问一句“平日爱吃什么点心？”再点「发送」。对方若亲口说了喜欢的口味，往后就能在「宫谱」里查到，送礼时也好挑。'),
      tip('#chatEnd','说完了怎么回去？','说定的差事和交到手的东西当场记下。点「结束对话」再点「确定结束」，会按整场补核。看完点「继续」返回。')
    ];
  }
  function hearingHelp(){
    const route=sceneCtx.supplyHearing.action;
    const example=route==='expose'?'比如先指出副册押记对不上，再说经手人已经签字，最后照案卷说出传令存根指向谁，请管事查办。':
      route==='peace'?'说清副册上的押记哪里不对、经手人能证明什么，再提出撤告的条件。':'对照副册和领用簿，说清两边的押记哪里不同，说明你没有领这份绸缎。';
    return [
      tip('#chatInput','怎么开口对证？',example+'说完点「发送」，只说“我没领”还不够。'),
      tip('#chatEnd','让管事裁定','点「结束对话」再点「确定结束」，管事会根据你实际说过的话和手上的证据裁定。看完结果再点「继续」。')
    ];
  }
  function follow(target,title,text){return {...tip(target,title,text),follow:true}}
  const caseHelp=[
    tip('@前往内务府','先到内务府查账','有人冒你的名领了绸缎。先点「前往内务府」，备好 30 点精力，就够把三份凭据都查一遍。'),
    follow('@查库房副册','先核对两本账','花 10 点精力查副册，看看押记和领用簿对不对得上。想一路查到授意人，记得再留 20 点精力取证。'),
    follow(['@取库房副册','@凭核查权调'],'先取副册','已经有了线索或核查权，点这里就能取副册，看看押记和领用簿对不对得上。'),
    follow(['@传本案经手人','@请经手人作证'],'接着找经手人','请经手人核对副册、签字作证。拿到证词后可以私下谈撤告，想接手查账还要调取传令存根。'),
    tip('@调取传令存根','别等到最后才调存根','花 10 点精力调取，下一旬才送到。最迟要在开始对证那一旬调取，送到后还得回来点「查验传令存根」。'),
    follow('@查验传令存根','存根送到了','点这里核实签押指向谁。对证时要说清是哪几份证据证明她在背后授意。'),
    tip('@当众对证','怎样才能接手查账？','拿到副册、经手人证词和传令存根并查验后，到了对证日期才能点这里。亲口说明三份凭据怎么指向授意人，当众查实才能接手。'),
    tip('@提交副册','只想洗清嫌疑呢？','有副册就可以在对证时自辩，拿到证词还可以私下谈撤告。这样也能结案，只是拿不到核查权。')
  ];
  const feastHelp=[
    follow(['@接下排席差事','@安排本场排席'],'想试着管一场宴？','入席前先接差事，再挑人排席。第一次可以选「请原掌席女史（熟手）主事」，她能分清两张同姓的席签。'),
    tip('@请原掌席女史','先找人核对席签','让原掌席女史主事最稳。想让新手试试，记得「另备侧席」，再请一人作副手。漏引时有人补位就由副手领功，否则你和主事都要担责。'),
    tip('@另备侧席','留个补救的机会','留好侧席后，再选一位愿意帮忙的人当副手，万一主事漏引了客人，副手才能补位。'),
    tip('@赴宴','只想入席做客？','不接差事也能赴宴，禁足时不能去。入席后可以在「互动」里献艺，一场只能献一次，表现好还有赏。'),
    tip('@留任掌宴','往后的宴还要不要管？','本旬点「留任掌宴」，下一场就能继续安排排席。若交还尚仪局或过了这一旬还没决定，差事就交回去了。')
  ];
  function pregnancyHelp(root){
    const pane='.sheet-pane.on[data-pane="孕事"] ';
    const child=root.querySelector(pane+'button.itemrow');
    const steps=[];
    // 查阅时只在点「本页说明」后讲解，不提前用掉孩子出现后的首次引导。
    const p=state.pregnancy;
    if(p?.confirmed){
      steps.push(manualTip(pane+'.itemrow','离临盆还有多久？','「孕期」显示现在怀到了第几个月。看「胎象」这一行，除了太医的诊断，末尾还写着预计再过几旬临盆。'));
    }else if(p){
      steps.push(manualTip(pane+'.sheet-note','什么时候能知道结果？','月信迟了，还得等太医请脉才能知道缘由。下一旬太医会来，不用自己去太医院。'));
    }else if(!child){
      steps.push(manualTip(pane+'.sheet-note','什么时候会有记录？','太医请脉确认有孕后，这里会写明孕月、胎象和预计临盆的时间。你生下或抚养的孩子也会列在下方。'));
    }
    if(child)steps.push(tip(child,'怎么去看孩子？','点孩子的名字或「庭院 · 子女」，就能看到每个孩子的功课。想和孩子亲近些，找到孩子的名字，选择「相伴」中的行动。'));
    return steps;
  }
  const filterOnly=shared('同一份物品清单按类筛选，交付或赠送方法由所在页面说明');
  const items={work:filterOnly,gift:filterOnly,story:filterOnly,prop:filterOnly,food:filterOnly,embroidery:filterOnly,
    fabric:filterOnly,incense:filterOnly,medicine:filterOnly,flower:filterOnly,ingredient:filterOnly};
  const art=tip('@落笔','落笔前还要准备什么？','挑好式样和纸张，再选这次愿意花多少精力。题款可以自己写，也能点「帮我写一句」。最后点「落笔」，用到另收费的纸还要付银两。');
  const historyOnly=skip('只读记录，行内已有时间、结果或来源');
  const tabs={
    待办详情:{
      在途:tip('[data-dialogue-account="在途"]','现在在谁手里？','这里能查到经手人和交付的物款。等复命再看收件人是否收妥。想收回就找经手人，退到手上再核对行囊或银两。'),
      拟稿:tip('[data-dialogue-account="拟稿"]','先看草稿','这件事办妥，只说明草稿备好了。想发出去，再当面交代给谁、用多少。'),
      备齐:tip('[data-dialogue-quantity]','这一份要交几件？','先按这里的件数备在同一格。点「选物提交」核对原物，整份收下才会扣。'),
      邀帖:tip('@应约','收到邀帖','应了就在本旬约定相见；婉辞不会留下约定。'),
      赴约:[tip('@赴约','本旬须赴约','本旬歇下前可随时来赴约；答应却未赴约，对方会不悦，甚至前来询问。'),tip(['@梳妆','.nd-rk'],'赴约前理妆','可以换好衣裳再从宫务回来赴约。若请人到住处小聚，还可从行囊选最多四样吃食；真正相见才用掉。')]
    },
    'screen-main':{
      冷宫:()=>tip(document.querySelector('#tbRank')?.closest('button'),'为什么出不了宫门？','宠爱低于 −10，你已被打入冷宫，不能外出、承宠或晋位。可在住处继续过旬。点「状态」留意忌惮，低于 0 就会终局。')
    },
    palaceNewsModal:{
      当众:tip('.journal-public','当众发生了什么？','这里只写旁人看得见的经过。点「记下了」，当事人的「近来」会记下这一旬。想知道她为什么这样做，可以去六宫找她聊聊。'),
      布局回音:tip('.layout-echo','她打算怎么收场？','受损后她可能来修好、避让，也可能先忍着。接连得罪她，或碰上争宠、争差事，旧怨可能再起。到「布局 → 暗流账」回看。若有发难，本旬去宫务查证，拜访时可求助。'),
      言行下文:tip('.court-echo','上旬的话管用了吗？','先看她当时听了几分，再看后来做了什么。肯私下说情，未必肯签字。没听进去也会告诉你。点「记下了」，去当事人的「近来」回看。'),
      自主暗流:tip('.court-tidings','后宫又起了纷争','这是其他妃嫔之间的事。你可以插手，也可以照常过旬，看看后来发生什么。'),
      旬报因果:root=>{
        const active=root.querySelector('.court-account[data-court-example]');
        const row=active||root.querySelector('.court-account');
        const example=row?.dataset?.courtExample;
        const card=row?.closest?.('.court-free');
        const target=active?'.court-account[data-court-example]':'.court-account';
        if(example){
          const urgent=card?.querySelector('.court-rescue');
          return tip(target,urgent?'想救她？':'想插手这件事？',
            '点「记下了」，到「宫务 → 行事」下方的「自己安排一件」，输入「'+example+'」，再点「安排下去」。'+
            (urgent?'要在本旬歇下前去办。':'不想插手，照常歇下即可。'));
        }
        const support=row?.classList?.contains('court-support')?'她愿意帮对方说话，但还没有作证。':
          row?.classList?.contains('court-guarantee')?'她已替对方作保。':'这是其他妃嫔之间的事，不用急着处理。';
        return tip(target,'这件事可以先记下',support+'点「记下了」，以后到宫谱找当事人，查看「近来」。');
      },
      声援:tip('.court-support','她愿意帮忙说话','这只是帮腔，还没有作证。你可以去六宫拜访她，问清她知道什么。'),
      作保:tip('.court-guarantee','她已签字作保','她愿意替对方的说法负责。想查明真假，还需要核对证据。'),
      施救:tip('.court-rescue','想救她？','本旬歇下前，到「宫务 → 行事」写「请太医去救」和她的名字，再点「安排下去」。'),
      补证:tip('.court-review','想让旧案重审？','到「宫务 → 行事」写清请谁、为哪件事补证，再点「安排下去」。'),
      私请:tip('.court-plea','她还没答应','若想劝收件人别答应，到「宫务 → 行事」写清给谁递话、说什么。'),
      试探:tip('.court-offer','收下不等于答应','若想劝她别签字，到「宫务 → 行事」写清给谁递话、说什么。'),
      退回:tip('.court-return','对方没有答应','你可以等下一旬看后续；若想保住证据，到「宫务 → 行事」安排留底。'),
      可出手:tip('.court-route','想插手，从哪儿开始？','点「记下了」，到「宫务 → 行事」写下你想做什么，再点「安排下去」。也可以直接歇下。'),
      六宫:tip('.court-bulletin','后宫有了新消息','点「记下了」，以后到宫谱找当事人看「近来」。不必每件事都插手。'),
      死讯:tip('.court-obituary','这位妃嫔已经离世','到「宫谱 → 后宫 → 故人」查看她的档案；想了解死因，可以去六宫拜访知情人。'),
      败局:tip('.court-defeat','这一局输了什么？','看这次实际扣了多少。宠爱低于 −10 会进冷宫，忌惮低于 0 会终局。回住处可在「状态」核对。')
    },
    actModal:{递话:tip('.court-discussion','她肯听你的吗？','看这一行，先分清话送到了没有，再看她肯听几分。就算她肯听，也不能替她定输赢。歇下一旬，在「本旬新鲜事」看回音。'),
      出手:tip('.court-receipt','这一步办成了吗？','框内是已经发生的结果。点「好」后，去相关人物的「近来」核对这一步，过旬再看「本旬新鲜事」里谁改了主意。')},
    butterflyEnding:{结局卡:tip('#lifeCard','留住这一生','可以保存结局卡。设备支持时也可直接分享。回到标题后，点「回看终章」还能再看。'),失势:tip('#butterflyWakeNext','这一夜怎么往下读？','忌惮已经低于 0，本档走到了终章。点「入夜」看完最后一幕，再回标题。手动另存的旧档还可以读取。')},
    restModal:{
      六宫合写:root=>tip('.journal-rest','这时就开始续写了？','点「歇下一旬」时，模型就开始合写这旬的近况。选「再撑一撑」不会入档，同旬再点会沿用这份草稿。'+
        (root.querySelector('.journal-rest')?.textContent.includes('自配')?'自配接口可能已经计费。':'确认过旬且采用后才扣笔墨。'))
    },
    查看暗流账:{
      分量:tip('.journal-counsel>summary','这句话有多少分量？','点开看当时的好感、忌惮和实际变化。她后来捎回的话也会列在这里。劝住一人，另一人仍有自己的打算。去「你的处境」能对照自己说过的话。'),
      选人:tip('.journal-picker','先挑一个人','点名字从六宫里选人，或点两边的箭头换人。选「你的处境」能回看自己哪次失手、付了什么代价。'),
      逐旬:tip('.journal-day .tl-time','从哪一旬读起？','最近的事在最上面。往下翻找前因。标「模型续写」的段落，写的是她那一旬的打算、行动和得失。'),
      同旬交情:tip('.journal-jump','她们怎么碰到一起的？','点人名跳到对方的同一旬，再点回来。「交好」「结怨」只标在交情有变化的两人之间。想插手，去「六宫」拜访或在「宫务 → 行事」写下行动。'),
      核对:tip('.journal-more:not(.journal-counsel)>summary','想看得更细？','点开这一行，看看她当时的打算。若有公报、证物或能打听的私话，也会列在对应的旬次下面。「预计」的事还有变数。'),
      逐人核对:tip('.journal-usage[open] .journal-gap','怎么少了几个人？','每人分开核对。没写完、重复或说不通的先留空。「与待判的行动重合」是说事情还没定，譬如请人作保，要等她真的签了才算。递话和证据仍算数，下旬接着写。'),
      续写中:tip('.journal-writing','上旬还没写完','可以先去做别的。写完后这里会显示合写的人数和用量。'),
      用量:tip('.journal-usage>summary','合写花了多少？','前一个数是写进账的人数，后一个是请模型写的人数。点开看用量、耗时和少写的原因。私下捎来的回话单独核对，收到了会另记人数。缺的先留空，不会再发一遍。'),
      旬报来源:tip('.journal-more[open] .court-news-source','这段旬报是谁写的？','出招和写旬报分开记。「模型撰写」指整段。只写了来由、答复或查验经过，会单独标明。「据实简述」由游戏按实情补齐。翻账不算听说。'),
      谋划:tip('.journal-more[open] .court-step-source','这一步是谁想的？','「模型谋划」是本档想出的招，「模型起意」只取争端。「应变」接你的行动。「依局势行动」会写缘由。看「结果」知得失，「打算」仍会变。'),
      留痕:tip('.journal-more[open] .court-trace','她留下了什么破绽？','一行看谁在哪旬动手，下一行看原物上的痕迹。还要看能否复核、谁肯作证。想让主角知道，去「六宫」私访经手人。'),
      裁断:tip('.journal-more[open] .court-judgment','这一案凭什么定的？','看谁肯作证，凭据能否对上，再看处分和数值变化。悬案补到新证才可重审。只查实手脚，死因仍可能不明。下方公报才是宫里知道的部分。'),
      私话:tip('.journal-more[open] .court-private','谁知道这句话？','看人名旁的来由。「未听」还没入档，标着「可私访」就能去「六宫」问她。听过以后，这里会记下是哪一旬。'),
      失手:tip('.court-fall','从哪一步开始失势？','「你的处境」里最新一笔在最上方。对照败因和箭头两边的数值，就能看出哪次失手折了多少宠爱和忌惮。')
    },
    六宫:{
      病危:tip('[data-court-ill]','她为什么谢客？','病危时不能登门或邀她出门。要请医，赶在歇下前到「宫务 → 行事」写清请太医去救谁。已经请过就等下一旬的消息。'),
      打听:courtVisitHelp
    },
    完整记录:{案情:tip('.court-record .tag','怎样往回查？','记录按知道消息的日期倒排。后来查实的传闻在原来的日期下订正，同时保留先前听到的话。')},
    宫务:{
      六宫纷争:tip('.layout-case [data-side]','这一回替谁说话？','声援一方花 8 精力，能帮她争个先，也会得罪另一方。每桩只能选一次。对方日后未必肯帮忙，也可能寻机还击。想旁观就不点。'),
      待应对:tip('.layout-case .case-head','这一旬怎么应对？','先看这次争什么、失手会怎样。往下查证或拜访求助，拿到凭据和援助再看成算。查清递状人后可对照旧事。歇下结案，到「暗流账」回看。'),
      捎话:tip('#focusCost[data-counsel]','不登门也能劝她','写「给某人递话」，换成她的称谓，再写你想说的话。可以劝和、相助、激将或示警，也能请她替旁人说情。看清这行认出的人和意思，再点「安排下去」。'),
      验样:tip('#focusText[data-court-sketch]','原物怎么留底？','写明要给哪件实物画样留底。看下方的行动和精力，确认后再点「安排下去」。办成后，验样图会与原物分开封存。'),
      封条:tip('#focusText[data-court-sealed]','动手前先看封条','这件原物已经封存。毁证会露馅，先看下方提示的宠爱和忌惮损失。只想问清经过，可以去找当事人问话。'),
      补证:tip('#focusText[data-court-review]','怎样让旧案重审？','写清请谁、为哪件东西补证。下方出现「补证重审」再安排，过旬看裁断。原件已毁的案子不能这样办。'),
      自由出手:[
        tip('#focusText','在这里写你想做的事','可以按输入框里的例子写，也可以自己想。写清人名、物件和要做的事。'),
        tip('#focusCost','确认后再安排','这里会显示精力和游戏认出的行动。若没认出来，就补全人名或物件名。点「安排下去」才会执行。')
      ],
      介入:courtActionHelp,
      行事:[
        tip('.scroll-notice button','可达成结局','点进来查看达成的结局。要不要落幕，由你自己决定。'),
        tip(['.layout-case .case-head','.focus-section-title'],'先看看谁在等你','有「待应对」时，本旬内可查证，拜访或找当值宫人问话时可求助。歇下就结案，记录在「布局」的「暗流账」。其他待办在「要紧事」里。'),
        tip('#focusText','想办的事找不到按钮？','比如想多了解主位娘娘，可以在这里写“请侍女去打听主位娘娘喜欢什么点心”。写清找谁、要做什么就行。'),
        tip('@安排下去','写好了怎么交代？','看一眼输入框下方要花的精力，再点「安排下去」。有的事当场有结果，有的得等人回来答复。')
      ],
      宫权:authorityHelp,宫权入门:authorityHelp,宫权办案:authorityHelp,宫权查账:authorityHelp,
      宴席:feastHelp,
      承宠:[
        tip('@争取','想多些机会见到皇帝？','点「争取」花 10 点精力递牌子，银两够时还会花 10 两打点，改主意也不退。歇下才知道结果，禁足、有孕或产后调养时不能承宠。'),
        tip('@静候','想顺其自然？','选「静候」就不用打点，今晚也有机会见到皇帝。若是暂时不想见他，可以选「避宠」，日子久了可能失宠。'),
        tip('.chamber-intel','御前消息','贴身侍女好感达到55会提点你。御前总管好感达到20便提前告知翻牌；若原定他人，可费5精力托递话，成算随双方宠爱差变化，尝试会损及对方好感。')
      ],
      邀请:tip(['.sheet-spane .npcrow', '@邀请'],'怎样递帖相邀？','选好活动、看成算，再点人名递帖。当面正式相邀也算本旬这一次，递出就花 5 点精力。约好了，歇下前到「宫务 · 行事」赴约。'),
      交游邀约:[tip('.social-kinds','挑一处相聚','赏花去御花园，品茶去曲水亭，小聚在住处。每旬可递一帖，花 5 点精力。'),tip('.sheet-spane .npcrow','应了帖就有约','看成算后点人名递帖。若对方应了，到宫务的「行事 · 待办」查看约定，本旬内赴约。')],
      装潢:tip(['.sheet-spane button', '@装潢'],'怎么换住处的样子？','点房间图就能换住处的样子，内测的六间都可以免费换。想摆上自己写的字、画的画，往下滑到「陈设住处」挑一件。'),
      已结份例案:historyOnly
    },
    剧情详情:{
      已结案:historyOnly,
      份例案:caseHelp
    },
    位份:{冷宫:tip('.sec-cap','为什么没有晋位窗口？','这里只记入冷宫前的位份。牌子已撤，原先攒下的晋位机会也暂停了。回住处点「状态 → 属性」可查眼下的宠爱和忌惮。')},
    核查宫务:{
      冷宫:tip('.sheet-note','为何不能再核账？','入冷宫后，核查权也跟着停了。即便过了下次复核的日子，也不能凭这份旧差事出门。'),
      未掌核查:skip('仅显示缺少核查权或暂扣原因，不能办理'),本月已核查:historyOnly,
      等回话:skip('明确写明回话日期与听取按钮，复核时已教过两种做法'),
      复核:[
        tip('@照册纠正','想当场办结？','拿「绢料发放」来说，签收单写西库，账上却记成东库。点「照册纠正」花 10 点精力把库名改对，当场就能记 1 点功绩。'),
        tip('@先问经手人','只剩 5 点精力也能办','点「先问经手人」花 5 点精力，下旬再来点「听经手人回话」，听完才记 1 点功绩。两种办法都占这一个月的名额。')
      ]
    },
    状态:{
      失势:tip('.court-standing','两项数值怎么看？','宠爱低于 −10 就会被打入冷宫。还要看上方的「忌惮」，到 0 仍能继续，跌到负数就是终章。'),
      属性:()=>courtInExile()?[]:tip(['.sheet-spane .meter', '@属性'],'为什么精力没恢复满？','气血越接近上限，醒来能用的精力越多。掉了气血，可以从「出门」去「太医院」，点「问医求药」请脉。'),
      才艺:tip(['.sheet-pane.on .sklink', '@才艺'],'怎么练熟一首曲子？','点一门才艺看手头的功课和已经做好的作品。想把曲子练熟，回住处从「才艺修习」进同一门，找到曲目点「温习」。'),
      孕事:pregnancyHelp},
    宫谱:{故人:tip('.court-departed>summary','身后事记在哪里？','点「故人」展开，再点她的名字看「近来」。人虽不能再拜访，你后来听到的查问和证词还会记到她名下。'),
      后宫:tip(['.sheet-spane .npcrow', '.gongpu-body .npcrow', '@后宫'],'宫谱上的人都能见吗？','点名字看交情和近况。宫谱上有名字，未必就已经相识，能直接登门的要看「六宫」里的拜访名单。'),
      关系网:root=>root.querySelector('.bond-pair')?[
        tip('.bond-pair>summary','她们为什么亲近或生隙？','点两人的名字，展开看事情发生的日子和消息来源。只记你核实过的事，旁人的猜测和私下的盟约不会列在这里。'),
        tip('.bond-note','想插手她们的事？','去六宫拜访，直接开口拉拢、劝和、离间或试探。手里有真把柄，还能商量一起布局。她可能拒绝或反悔，三旬内看她如何做，再来核对结果。')
      ]:manualTip('.bond-empty','从哪里听到消息？','看旬报，或去六宫问问当事人。等有了确切消息，再来这里看两人的交情。'),
      宫人:tip(['.sheet-spane .npcrow', '.gongpu-body .npcrow', '.sheet-snav button.on'],'怎么派差添人？','点宫人名字可以派差或赏罚。位份升了若还有空缺，点「请内务府添人」补上，再按各人的本事分派。'),
      派系:tip(['.sheet-spane .npcrow', '@派系'],'谁和谁站在一边？','想看谁和谁站在一边，先找领袖，再看你认识的成员。你和她们的交情会影响这一派对你的态度，想走近某一派，可以从拜访她们的领袖开始。'),
      家族:tip(['.sheet-spane .npcrow', '.sheet-spane button', '@家族'],'想给谁写信？','你可以点亲眷看近况和来信。出宫结识的故交也在这里，先当面问过对方是否愿意通书。')},
    NPC详情:{
      同一桩事:tip('[data-section="activity"][open] .court-thread','这一条接的是哪件事？','物件名和旬报里的一样。只听了一面之词会标「传闻」或「指控待核」，后来证实了会在原处更新。'),
      六宫见闻:tip('[data-section="activity"]>summary','这件事听谁说的？','在「近来」看消息从哪里来。「传闻」和「指控待核」都还没坐实。想查更早的事，展开后点「查看完整记录」。'),
      订正:tip('.npc-correction','上回那句话有下文了','新证据会在原来那一笔下面标出日期。对照上面的新说法和下面的原传闻，就知道哪一步已经证实，哪一步还存疑。'),
      overview:shared('概况默认展开，档案入口已说明关系与求师'),activity:historyOnly,
      tastes:skip('仅列已知喜好，获得方式在拜访时说明'),
      mind:tip(['[data-fold-key$="|mind"] button', '[data-fold-key$="|mind"] summary'],'读心能看到什么？','有「读心笺」时，点这一栏的读心按钮会用掉一张，看到对方此刻的想法。偶尔还能发现私事，能拿来交涉的才会记到「布局」的「把柄」里。')},
    宫人详情:{overview:shared('概况默认展开，沿用宫人档案说明'),tastes:historyOnly,lore:historyOnly,old:historyOnly,
      job:tip(['[data-fold-key$="|job"] button', '[data-fold-key$="|job"] summary'],'这份差事交给她？','对照她的本事和当下空缺，点想让她领的差事。一个人可以兼差，换人时先点原来那个人的「卸任」，空出名额后再派新人。'),
      loyalty:tip(['@查底', '[data-fold-key$="|loyalty"] summary'],'想知道她忠不忠心？','想笼络她，可以按手里的银两选一份赏。怀疑她替别人办事，点「查底」要花 10 点精力和 10 两银子，未必一次就查得出。'),
      movement:tip(['@查真实动向', '@重看上次报告'],'打听她的去向','点「查真实动向」前先看价钱。打听要花银两，还会降低她的忠诚，只想翻旧消息就点「重看上次报告」。')},
    种植:Object.fromEntries(['花卉','香药','果蔬'].map(k=>[k,shared('领种与播种共用分类筛选，沿用种植页说明')])),
    差事安排:{分配:shared('各岗位展开后共用上方的二次点选说明')},
    布局:{败局:tip('@把柄','出手前先看代价','被反制时，你失去同级忌惮，对方立威。成败都消耗把柄，对方对你的好感减 1。有人向你发难时，到「宫务」查看这一旬可能损失哪一项。'),
      眼线:tip(['@安插眼线', '@眼线'],'安插眼线值不值？','看好人名旁的价钱和成算再点「安插眼线」，付了钱也可能失败。安插成功后，每三旬有一次回报。风险高了可以花钱「打点」，也可以「撤回眼线」，一旦败露还会掉好感。'),
      情报:tip(['.sheet-spane button.itemrow', '@情报'],'消息从哪儿来？','点一条消息，先分清是谁听说的、谁亲眼见过。有路可查就进详情去问，拿到能证实这件事的凭据，才有机会变成把柄。'),
      暗流账:tip(['.case-record summary','@暗流账'],'查一查这桩旧案','点开记录，回看把柄、指控、交锋与后果。记录里会注明模型演绎或本地补叙。没查出是谁递的状子，账上仍记未明。'),
      把柄:tip(['.sheet-spane button.itemrow', '@把柄'],'有了证据怎么办？','点一条已有的把柄，决定想让对方答应什么。还没有把柄，可以先去「情报」追查线索，慧心够高也能试着伪造，不过有被识破的风险。'),已归档:historyOnly},
    把柄详情:{联合布局:tip('[data-bond-partner]','答应过就会出力吗？','三旬内用说好的这份把柄布局。眼前成算暂计她的援手，若她临阵抽身，实际成算会变。结案后去暗流账看她是否出力。'),
      派宫人查证:tip(['.sheet-spane button', 'details[open] button', '@派宫人查证'],'让谁去查？','点一位可信的宫女或姑姑出面，等下旬在「本旬新鲜事」里看回报。每条把柄只有三次查证机会，自己去查和派人去查都算，先看看谁的成算高。')},
    物品详情:{信物来历:tip('.piece-origin','这件东西是谁送的？','这里记着收下它的日子和赠者。可梳妆的首饰，从这件点进梳妆，选好发式并确认换装，拜访时对方或许会认出来。'),御赐试梳:tip('.rank-gift button','御赐首饰怎么戴？','点「梳妆」直接试梳这件首饰的专属发式，妆容不变。点「确认换装」后，在换装的「发型」里可再选。首饰一直留在行囊里。')},
    行囊:{...items,
      food:tip(['.sheet-spane button', '.sheet-snav button.on'],'想吃点东西补精力？','想补精力，点成品看「吃用」能补多少，精力没满时再用。还没下锅的原料在「食材」一栏，得先去小厨房做成菜。'),
      gift:tip(['.sheet-spane button', '.sheet-snav button.on'],'饰物怎么戴？','点开带「可梳妆」的用品，发饰用来换发型，妆品用来试妆。请贴身侍女按用品挑一款，确认换装后物品仍在行囊里。品阶专属首饰有固定搭配。'),
      fabric:tip(['.sheet-spane button', '.sheet-snav button.on'],'有了衣料去哪儿做衣裳？','记住这匹料的颜色，从住处「出门」去内务府的「司衣坊」，选料和风格配成新衣。')},
    物品:items,提交待办物品:items,
    手作:{绣:tip('.workbench-tabs .on','绣线该怎么走？','绣作时顺着虚线走针，偏得太多可以重画，满意再收针。'),香:tip('.workbench-tabs .on','怎么合香？','合香时转动三层圆盘，让断开的图案连在一起，再看制成的香适合什么时候用。'),
      药:tip('.workbench-tabs .on','看准时机合模','做丸散时看好金色区域，力道落在里面时合模，成品的用法可以在行囊里查。'),杂:shared('杂件与手作共用选料步骤，无单独操作'),
      配方:tip(['.craft-formulas button', '.craft-formulas summary'],'怎样按方制作？','按方子往下找成品，带齐这一味特殊材料、才艺和精力也够时，点成品就能做。材料不够可以出宫去黑市找。')},
    小厨房:{self:tip(['.workbench-material','#kitGo'],'先做一道家常菜','选最多六种食材，每种一份，再选要花的精力。比如选鸡脯和姜，写「想做一碗姜丝鸡汤」再点「下厨」。翻牌时找出相同的食材，菜做成才扣料，亲自做还能练烹饪。'),
      maid:tip(['[data-kitchen-maid]','.workbench-tabs .on'],'能让宫女帮忙吗？','先在庭院的「差事」里派宫女管膳食，再回来点她的名字，选好食材点「请宫女代做」。每旬只能请一次，做成会用掉食材，不花你的精力。')},
    墨妙斋:{字:art,画:art,新作:skip('作品已入囊，结果自带品质和去处')},
    藏书阁:{经史子集:tip(['details[open] button', '@经史子集'],'读书也能长慧心','挑一本还没读过的书在阁里研读，可以长慧心。它和才艺书共用每旬一次的研读机会，想学新才艺的话记得把这次机会留下。'),藏书夹页:skip('仅列已经发现的配方和原料，制作另在手作')},
    才艺详情:{作品:historyOnly},修习练法:{作品:tip(['@温习', '.piecegroup summary'],'想练熟一件作品？','挑一件点「温习」，花精力提高这一件的熟练度。想做一件新的就回上面选练法，温习不会另起功课。')},
    子女详情:{相伴:tip('.heir-family-action:not(:disabled)','与孩子相伴','孩子会随年纪解锁抱哄、陪玩、聊天和同游御花园。每种相伴每旬一次，聊天按实际模型用量计笔墨，亲密度和来往留在成长记录里。'),
      教养:tip('.heir-detail .npcrow:not([class*="heir-family-action"]):not(:disabled)','孩子几岁能上课？','三岁启蒙、四岁习礼、五岁健体。择师后对应功课有额外进益。'),
      '听孩子说':tip(['@听孩子说', 'details[open] button'],'孩子想跟谁做叶谱？','听听孩子想跟谁做叶谱，再选同意或拒绝。商量好以后，下一旬回孩子的详情点「续做叶谱」，看看这次和谁一起做。'),
      安排常来照看:tip(['@安排常来照看', 'details[open] button'],'以后谁陪孩子？','选一位相识、能走动的妃嫔当常客，确认人选后还要点「请来探望」才会见面。每个孩子每旬能见一次，托她来照看不会改变抚养归属。'),成长记录与属性:historyOnly},
    设置:{按人翻账:tip('.court-ledger-link','想看六宫背后发生了什么？','点「查看暗流账」，挑一个人，逐旬读她的经历。这里会提前看见内情，想自己查就先别打开。'),
      笔墨:shared('沿用设置页入口说明。按余额、领取和模型分工提示。'),
      笔墨余额:tip('button[aria-controls="devInkInfo"]','笔墨是怎么扣的？','点「刷新笔墨」查余额。采用的回复按用量扣，合写的近况、谋划和旬报一同计入。失败不扣，重试不重复扣，每天补至 1000。'),
      选墨:tip('#devInkUse:enabled','怎么领笔墨？','点这里领取并使用笔墨。想让剧情对话和其他用途走不同接口，在下方「模型分工」分别选。自配接口先到「API设置」存为常用。'),
      续写接口:tip('#routeOtherApi','谁来续写六宫？','「其他用途」也管歇下时的六宫近况。选「跟随剧情对话」就和上面用同一条线路。也能单选一种墨，或用自己存好的接口。'),
      存档:tip(['@存入当前进度','@覆盖','@存档'],'想留住这一步？','想留住眼下这一步，找个空的手动档点「存入当前进度」。自动档会随行动和对话收场更新，想重来这一旬则找旬首记录。读别的档之前，先把现在的进度存好。'),
      通用:skip('各项有即时开关或单独入口'),返回主界面:skip('已有确认返回按钮'),
      常用接口:tip('.api-profile-head input','怎么认出常用接口？','给接口加上备注，分配用途时就能按备注选择。'),
      接口分工:tip('#routeStoryApi','剧情用哪个接口？','选好即生效。其他用途可以跟随剧情对话，也可以单独选。'),
      本地数据:skip('版本与清空操作已直接标明'),
      API设置:[
        tip('#setKey','先填好三项','填服务商给你的 API Key、接口地址和模型名，地址也可以从预设里选。'),
        tip('#btnTestDraftApi','先试一下能不能连上','点「测试」检查填写的接口，连得上再保存。'),
        tip('@保存当前','保存接口','「保存当前」会更新当前接口。「存为常用」还能留一份方便切换，最多留三个。'),
        tip('#apiRouteStatus','不同用途怎么选接口？','在「接口分工」里可以为剧情对话和其他用途分别指定常用接口。已指定的接口优先于当前填写的配置。')
      ]},
    编辑数值:Object.fromEntries(['all','basic','people','skills','other'].map(k=>[k,shared('同一数值表的分类筛选，保存和撤销共用')])),
    fitting:{top:tip('.fit-rack nav [aria-pressed=true]','上装怎么试？','点一次上装看样式和短评，再点同一件试穿。'),skirt:tip('.fit-rack nav [aria-pressed=true]','试试这身搭配','点两次想试的下装，看看它和上衣配不配。'),full:tip('.fit-rack nav [aria-pressed=true]','怎样试穿整套？','点同一套衣服两次就能试穿整套，改穿上装或下装会回到分开搭配。'),
      hair:tip('.fit-rack nav [aria-pressed=true]','想换个发式？','点图试梳。普通发式可自由选，御赐发式随专属首饰解锁。想只换回头发就选「原发式」，妆容会保留。'),makeup:tip('.fit-rack nav [aria-pressed=true]','试妆会换掉发式吗？','点一张图就能试妆，选「原妆」可以只把妆容换回去。')},
    fanScrollDialog:{
      进度:[tip('.scroll-tabs','你的绘卷','你可以在进度中查看入宫心愿与已达成的结局，在成就中查看你获得的奖励。'),
        tip('.scroll-endings','何时落幕？','你可以选择已达成的结局，也可以继续游玩。落幕会封存本档，你可以先手动另存。')],
      成就:tip('.scroll-tabs','你的成就','你获得的成就在本浏览器各档共享。积分可在此领取一次，发到领取时的存档；限定裙装可在下装中试穿。'),
      绘卷:tip('.scroll-endings','这一生何时落幕？','达成条件后可选择此结局，也可继续游玩。落幕会封存本档，想保留此刻可以先手动另存。')},
    chatview:{对证:hearingHelp,宫外交谈:tip('#chatInput','想和对方谈什么？','你可问近况、托事或答复上回的请托。第一次收到回话才扣精力。想日后通书，可先征求对方同意。说完点「结束对话」，你仍在宫外。'),
      子女聊天:tip('#chatInput','跟孩子说什么？','直接写想说的话，孩子会按自己的年龄、性情和亲密度回应。第一次成功回话才消耗这次相伴的精力。'),
      交割:tip('#chatInterTrigger','说了几件事，怎么核对？','可以直接写，也能点「互动」选物。说清每件托谁、给谁、交多少。等对方接手再看行囊和银两，约好的差事到「宫务 · 行事」逐件查。'),
      求师:tip('#chatInput','师傅答应了吗？','先回应师傅的要求。等她明确准许入门，再到「状态」查看这门才艺。这场求师只计一次精力。'),
      言行:tip('#chatDraft[data-counsel]','你说的话也算数','直接劝和、相助或挑拨。提到好几个人时，把称谓写清。她肯听几分，要看好感、性情和你的忌惮。看当场反应，过旬再读「本旬新鲜事」。'),
      求助:tip('#caseAsk','请她为这件事说句话','点「求助」听答复。她肯不肯帮、帮得上多少，要看与你的交情、立场和这件事是否相关。每人每案只能问一次。'),
      问证:courtChatHelp,
      私访:courtChatHelp,
      布局:tip('#chatInput','这一局由你先开口','说出手里的凭据和要求。被反制时会失去同级忌惮，没定论时仍保留把柄。'),
      发难:tip('#chatInput','怎么替自己辩白？','说清指控哪里不对，拿手里的证物或证人反驳。寻常发难可在宫务查证，歇下时再定胜负。'),
      锦囊:tip('#chatStrategyTrigger','想换个问法？','点「锦囊」先看计策。选中一计才会拟一句话，和「妙言」用同一套笔墨或接口。'),
      chatStrategyMenu:tip('#chatStrategyMenu .chat-tool','这句话由你拿主意','上下滑动看各计的用意。选一计，草稿会填进输入框。可以改、删或另选，点「发送」才开口。'),
      chatInter:tip(['@物品','@献艺','.chat-menu-empty'],'怎么把东西递出去？','想送点心，点「物品」选一份，回到输入框补一句要送给谁，再点「发送」。发出前点输入框里的动作就能撤掉。宴席上选献艺会直接上场。'),
      chatMiaoMenu:tip('@寒暄','想不出怎么接话？','可以点「寒暄」拟一句，已经写了几句就选「润色」。出来的是草稿，还能改，满意再点「发送」。')},
    butterflyDialog:{初遇:skip('初遇故事已有回应选项'),问答:tip(['@问一问', 'textarea'],'单独问一件事','想单独问一件事，写下问题再点「问一问」。要先配好接口，得到有效答复才扣 2 积分。'),手册:skip('按主题阅读的完整手册'),
      附档:tip(['@问一问', 'input'],'要不要随问题附上存档？','只勾选这次愿意给模型看的资料，再点「问一问」预览。勾选还没有发出资料，每次提问都要重新确认。'),预览:skip('已列接收地址、实际内容和单次确认按钮')}
  };
  tabs.子女=tabs.子女详情;
  const places={
    yangxin:tip('#placeActs button','在这里能做什么？','想和皇帝当面说话，留出 20 点精力点「求见」，他有空才会见你。若是想请他赐封号，要另点「请赐封号」。'),
    liugong:tip('#placeActs .palace-act[data-visitable="yes"]','这一宫住着谁？','点宫殿名可查看住户和所在的殿室。再点妃嫔才能实际拜访；查看名册不花精力。'),
    library:tip('#placeActs button','在这里能做什么？','想学一门新才艺，或是独练得太慢，点「寻书借阅」找本对应的谱册。还没入门可以依书研读，已经会了就借回住处练。'),
    studio:tip('#placeActs button','在这里能做什么？','想把练过的书画做成一件能送人的作品，点「写字作画」。若两门都还没学过，可以先去藏书阁找书入门。'),
    hospital:tip('#placeActs button','在这里能做什么？','气血低了，歇一旬也可能恢复不满精力。点「问医求药」可以免费请脉，想找太医说话也从这里进。'),
    palaceOffice:[
      tip('@查本月份例','这月的份例领够了吗？','点「查本月份例」能领自己的月俸，少发的材料也从这里补领。'),
      tip('@查办份例案','有人冒你的名领了东西？','点「查办份例案」去找证据。找齐副册、证词、传令存根，当众查实是谁授意，就有机会接管份例。'),
      tip('@核查宫务','掌权后每月能查一笔账','接管份例后点「核查宫务」，从里面挑一笔复核，办结可以得 1 点功绩。')
    ],
    garden:tip('#placeActs button','在这里能做什么？','花 10 点精力「闲逛」，有机会遇到皇帝或熟人，也可能谁都没碰上。要找指定的妃嫔说话，可以返回宫城图，去「六宫」登门。'),
    qushui:tip('#placeActs button','在这里能做什么？','双数月上旬才有「赴飞花令诗会」，接得好能得赏。平日可以花 10 点精力「闲逛」，想接诗得等开席再来。'),
    polo:[tip('@下场学骑射','骑射怎么练？','气血至少有 20、没有身孕时，花 20 点精力下场。每练满 20 点骑射，气血根基就多 1 点。'),tip('@场边观赛','不下场也能看球','花 10 点精力在场边看看，有机会听到旁人闲谈。')],
    eastMarket:tip('#placeActs button','在这里能做什么？','想买东西就点「逛铺子」，想听宫外的消息就花 10 点精力「听市井闲话」。你也能找绣坊掌柜说话，问问用料和针脚。'),
    westMarket:tip('#placeActs button','在这里能做什么？','点「逛铺子」可以买吃食、材料和种子。你可以花 10 点精力听市井闲话，也可以找香铺少东家谈谈货路。'),
    market:tip('#placeActs button','在这里能做什么？','点「逛市」要花 10 点精力，街上能听到什么、遇到谁，得看这一趟的际遇。'),
    teahouse:tip('#placeActs button','在这里能做什么？','每月可听一次书，花 15 点精力和 5 两银子，听完加 1 点慧心。你也可以单独找说书人聊天。'),
    temple:tip('#placeActs button','在这里能做什么？','你可以花 10 点精力上香，也可与知客尼说话，听听沿途见闻。'),
    family:tip('#placeActs button','在这里能做什么？','你可点「回府探亲」处理家事，也可点「找亲眷说话」选人面谈。办一件家事或与一人交谈各花 20 点精力。'),
    blackMarket:tip('#placeActs button','在这里能做什么？','有些隐藏方要用的料在宫里买不到。点「看货」对一对方子上写的名字和价钱，看货不用付钱。'),
    courtyard:tip('@小厨房','想自己做饭还是请人做？','庭院里能安排家里的事。想自己做菜，点「小厨房」再点「下厨」。想交给宫女做，先点「差事」派人管膳食。缺食材还可以试着自己「种植」。'),
    nursery:tip('#placeActs button','在这里能做什么？','自己生的或由你抚养的孩子会列在这里。点名字去陪伴、上课或请人探望，孩子长大后能选的功课也会变多。'),
    kitchen:tip('#placeActs button','在这里能做什么？','有食材就可以点「下厨」，亲手做菜还能练烹饪。没领过本月份例的话，先回住处领一份，里面就有食材。')
  };
  const except={
    cityPurchaseConfirm:'确认交易的品名与价钱，弹窗内已有确认及取消按钮',rulesDialog:'规则原文',familyNotice:'来信通知',heqinFinale:'结局',butterflyEndConfirm:'结局确认',
    dawnModal:'晨报',pregModal:'孕事通知',questModal:'任务通知',dreamModal:'开局剧情与命途说明',promoteModal:'册命通知',dutyIntro:'差事系统说明',visitGateModal:'拜访说明',incidentModal:'剧情事件',collapseModal:'强制休息',busyModal:'等待',errModal:'报错',embroideryWarning:'收针确认',
    embroideryModal:'已有绣线操作提示 embroideryHint',incenseModal:'已有合香步骤 incenseStatus',artsPractice:'按才艺自带操作指示 artsStatus',goPuzzle:'棋题自带目标 goStatus',pillModal:'自带制药步骤 pillStatus',cookCatch:'限时操作自带提示 catchStatus'
  };
  const aliases={绘卷:'fanScrollDialog',结局:'fanScrollDialog',人物:'宫谱',人物详情:'NPC详情',局面:'大事记',吩咐:'宫谱'};
  const inlineExceptions={
    '题名、后宫设定、故事、入梦':'新档必经流程保留原说明，不插入引导',
    '规则折叠、人物名单分组、已办家事、暗流账条目':'原文说明或同类记录展示，不产生独立操作',
    '种植·种子明细':'只展开查看已有种子数量，领种和选种沿用种植页说明',
    '采买锚点、材料与风格选择、换页':'同页定位或填写选项，不切换玩法'
  };
  const registry={pages,tabs,places,except,aliases,inlineExceptions,courtTopics};
  // data-guide-page 标的是同一标题下互斥的页面。打开案卷不等于看过普通剧情，
  // 未掌权时的空状态也不能提前消耗真正的核查说明。
  const seen=new Set();
  function unread(key){
    if(seen.has(key))return false;
    try{return !localStorage.getItem('hqy.guide.'+key)}catch{return true}
  }
  function mark(key){
    seen.add(key);
    try{localStorage.setItem('hqy.guide.'+key,'1')}catch{}
  }
  function entries(key,sub,standalone){
    const page=key.startsWith('place/')?places[key.slice(6)]:pages[key];
    const child=tabs[key]?.[sub];
    // 已明确免提示的子页不挂父页的「本页说明」，也不能消耗父页已读。
    if(child?.skip&&!child.shared)return [];
    const result=[];
    if(!standalone&&page&&!page.skip)result.push([key,page]);
    if(child&&!child.skip)result.push([key+'/'+sub,child]);
    return result;
  }
  if(typeof document==='undefined')return registry;
  const find=s=>document.querySelector(s);
  let fold;
  function child(root,key){
    const one=s=>root.querySelector(s);
    if(key==='fanScrollDialog')return one('#fanScrollTitle').textContent;
    if(key==='butterflyDialog')return !one('#butterflyMeet').hidden?'初遇':!one('#butterflyReview').hidden?'预览':!one('#butterflySaveOptions').hidden?'附档':one('#butterflyManual').open?'手册':'问答';
    if(key==='chatview'){
      const menu=one('.miao-panel:not([hidden])');
      if(menu)return menu.id;
      if(sceneCtx?.supplyHearing)return '对证';
      return;
    }
    if(fold?.open&&root.contains(fold)&&fold.getClientRects().length){
      if(fold.dataset.foldKey)return fold.dataset.foldKey.split('|').pop();
      if(fold.matches('.craft-formulas'))return '配方';
      if(key==='设置'&&fold.matches('.api-fold'))return fold.querySelector('summary').firstChild.textContent;
      if(fold.matches('.duty-section'))return '分配';
      if(fold.matches('.piecegroup'))return '作品';
      const label=fold.querySelector('summary')?.textContent.split(' · ')[0].trim();
      if(Object.hasOwn(tabs[key]||{},label))return label;
      if(key==='藏书阁')return fold.querySelector('.lg-name')?.textContent;
    }
    if(key==='种植')return one('.plant-filters [aria-pressed=true]')?.dataset.group;
    if(key==='墨妙斋'&&one('.craftresult'))return '新作';
    const button=one('.dev-number-categories [aria-pressed=true],.sheet-snav button.on,.workbench-tabs button.on,.studio-tab[aria-pressed=true],.fit-rack nav [aria-pressed=true]');
    if(button)return button.dataset.pane||button.getAttribute('onclick')?.match(/\('([^']+)'/)?.[1]||button.firstChild.textContent.trim();
  }
  // 新动作另记已读，不清空旧版教学。只根据眼前能看到的内容选步骤，不拿尚未公开的当事人作提示。
  function knownCases(openOnly=false){
    if(typeof courtCurrents!=='function')return [];
    return courtCurrents().filter(c=>(c.closed==null||!openOnly&&state.turn-c.closed<=1)&&
      c.trail.some(r=>r.notice&&r.heard!=null)).reverse();
  }
  // 只能指向旬报已经点过名的经手人。名单上显示本名，旬报说的是位号，两者一起讲。
  function courtContact(root){
    const cases=knownCases();
    if(!cases.length||disguiseActive(state))return;
    const rows=[...root.querySelectorAll('[onclick^="Game.visitNpc("]')];
    for(const c of cases){
      const id=c.witness;
      if(!id||c.moves?.silence||!c.trail.some(r=>r.notice&&r.heard!=null&&r.about.includes(id)))continue;
      const row=rows.find(b=>b.getAttribute('onclick')==="Game.visitNpc('"+id+"')");
      if(row)return {id,row};
    }
  }
  function courtVisitHelp(root){
    const person=courtContact(root);
    if(person){
      const {id,row}=person;
      const label=npcLifeName(id),name=row.querySelector('.nr-name')?.textContent;
      const who=name&&name!==label?label+'（'+name+'）':label;
      const how=row.disabled?'本旬已经去过了，等下一旬再去。':'点她的名字，见到本人再问。';
      return tip(row,'打听内情该找谁？','旬报提过'+who+'经手此事。'+how+'好感到 50、见过四回，私下才可能交底。');
    }
    return tip(['.sec-cap','.sheet-note'],'打听内情该找谁？','留心旬报里作过见证、经手过证物的人。找到她的名字，点一下登门。好感到 50、见过四回，私下才可能交底。');
  }
  function courtVisitCase(){
    if(!sceneCtx?.courtVisit||disguiseActive(state))return;
    return knownCases().find(c=>c.trail.some(r=>r.notice&&r.heard!=null&&r.about.includes(sceneCtx.who)));
  }
  function courtChatHelp(){
    const c=courtVisitCase();
    const last=c?.trail.findLast(r=>r.notice&&r.heard!=null);
    // 例句只引已读的公报或本人说过的话，不暗示证人还没交代的时辰、手令和结论。
    const asked=c?.trail.some(r=>r.tip?.who===sceneCtx.who&&r.tip.heard!=null&&r.tip.key==='summons');
    if(c?.kind==='free'){
      const question=c.witness===sceneCtx.who?'「你经手的'+c.item+'，有哪处不对？」':'「听说两宫为'+c.item+'起了争执，后来呢？」';
      const next=c.closed==null?'框下会列可办的事和风险。要出手，写清对谁做什么，发送后再看是否办到。':'结束后去宫谱看相关人物的「近来」，原传闻可能已有订正。';
      return tip('#chatInput','问的是这一桩吗？','可以问'+question+'本人说出口的线索才进「近来」。'+next);
    }
    const line=asked?'「上回的急召，后来查到什么？」':
      last?.title==='争印'&&sceneCtx.who===c.victim?'「姐姐，别在请印书上落花押。」':
      c?.kind==='seal'?'「那封请印书，后来如何了？」':
      last?.title==='封门'?'「那夜为什么不让太医进门？」':
      last?.notice.includes('急召')||last?.notice.includes('请医')||last?.title==='过问'?'「那晚的急召，太医何时到的？」':'「上回那件事，后来如何了？」';
    return tip('#chatInput','接着上回的事问','例如说'+line+'点「发送」后，留意她的回话和「近来」提示。可去宫谱核对，隔旬还能追问。');
  }
  function courtActionHelp(){
    return tip('#focusText','想帮谁？','写清你要帮的人和想做的事，例如提醒她留心某件证物。点「安排下去」才会执行。不想管也可以直接过旬。');
  }
  function courtTopics(root,key,sub){
    const one=s=>root.querySelector(s);
    switch(key){
      case '设置':return [sub==='通用'&&one('.court-ledger-link')&&'按人翻账',
        sub==='笔墨'&&one('#trialQuotaText')&&'笔墨余额',sub==='笔墨'&&one('#devInkUse:enabled')&&'选墨',
        sub==='笔墨'&&one('#routeOtherApi')&&one('#trialQuotaText')&&'续写接口'];
      case 'restModal':return [one('.journal-rest')&&'六宫合写'];
      case '查看暗流账':return [one('.journal-picker')&&'选人',one('.journal-writing')&&'续写中',one('.journal-usage>summary')&&'用量',one('.journal-usage[open] .journal-gap')&&'逐人核对',
        one('.journal-day .tl-time')&&'逐旬',one('.journal-jump')&&'同旬交情',one('.journal-more:not(.journal-counsel)>summary')&&'核对',one('.journal-counsel>summary')&&'分量',
        one('.journal-more[open] .court-step-source')&&'谋划',one('.journal-more[open] .court-news-source')&&'旬报来源',
        one('.journal-more[open] .court-trace')&&'留痕',one('.journal-more[open] .court-private')&&'私话',
        one('.journal-more[open] .court-judgment')&&'裁断',one('.court-fall')&&'失手'];
      case 'palaceNewsModal':{
        const account=one('.court-account');
        return [one('.layout-echo')&&'布局回音',one('.court-echo')&&'言行下文',one('.journal-public')&&'当众',
          one('.court-obituary')?'死讯':!account&&(one('.court-tidings')?'自主暗流':one('.court-bulletin')&&'六宫'),
          account?'旬报因果':(one('.court-support')&&'声援'),!account&&one('.court-guarantee')&&'作保',
          !account&&(one('.court-rescue')?'施救':one('.court-review')?'补证':one('.court-offer')?'试探':one('.court-plea')?'私请':one('.court-return')?'退回':one('.court-route')&&'可出手'),
          one('.court-defeat')&&'败局'];
      }
      case '子女':case '子女详情':return [one('.heir-family-action:not(:disabled)')&&'相伴',one('.heir-detail .npcrow:not(.heir-family-action):not(:disabled)')&&'教养'];
      case 'actModal':return [one('.court-discussion')?'递话':one('.court-receipt')&&'出手'];
      case '宫务':return [sub==='行事'&&one('.layout-case .case-head')&&'待应对',sub==='行事'&&one('.layout-case [data-side]')&&'六宫纷争',sub==='行事'&&one('#focusText[data-court-review]')?'补证':
        sub==='行事'&&one('#focusText[data-court-sealed]')?'封条':sub==='行事'&&one('#focusText[data-court-sketch]')?'验样':
        sub==='行事'&&one('#focusText[data-court-action]')?'自由出手':sub==='行事'&&knownCases(true).length>0&&!courtDetained()&&!disguiseActive(state)&&'介入',sub==='行事'&&one('#focusCost[data-counsel]')&&'捎话'];
      case '六宫':return [one('[data-court-ill]')&&'病危',knownCases().length>0&&!disguiseActive(state)&&'打听'];
      case '状态':return [sub==='属性'&&one('.court-standing')&&'失势'];
      case '布局':return [sub==='把柄'&&'败局'];
      case '把柄详情':return [one('[data-bond-partner]')&&'联合布局'];
      case '待办详情':return [one('[data-dialogue-account="在途"]')&&'在途',
        one('[data-dialogue-account="拟稿"]')&&'拟稿',one('[data-dialogue-quantity]')&&'备齐'];
      case 'chatview':{
        if(sub==='chatInter'&&one('#chatStrategyTrigger'))return ['锦囊'];
        if(!sceneCtx||sub&&sub!=='对证')return [];
        const speak=one('#chatDraft[data-counsel]')&&'言行';
        if(sub||sceneCtx.banquet||sceneCtx.investigation)return [speak];
        if(sceneCtx.intrigue||sceneCtx.scheme)return [sceneCtx.intrigue?'布局':'发难',speak];
        const ready=!sub&&!sceneCtx.promotion&&!sceneCtx.heirFamily&&!sceneCtx.supplyHearing&&one('#chatInput:not(:disabled)');
        const lesson=ready&&sceneCtx.lesson&&currentDialogueLesson(state,sceneCtx,sceneCtx.lesson.npc);
        return [one('#caseAsk')&&'求助',courtVisitCase()?.kind==='free'?'问证':courtVisitCase()&&'私访',speak,
          lesson&&'求师',ready&&one('#chatInterTrigger')&&'交割'];
      }
      case '宫谱':return [sub==='后宫'&&one('.court-departed')&&'故人'];
      case 'NPC详情':return [one('.court-record')&&'六宫见闻',one('[data-section="activity"][open] .court-thread')&&'同一桩事',one('[data-section="activity"][open] .npc-correction')&&'订正'];
      case '完整记录':return [one('.court-record')&&'案情'];
      case 'screen-main':return [typeof courtInExile==='function'&&courtInExile()&&'冷宫'];
      case 'butterflyEnding':return [state?.butterflyEnd?.id==='poison'&&!state.butterflyEnd.awake&&'失势',state?.butterflyEnd?.awake&&'结局卡'];
      default:return [];
    }
  }
  function current(){
    if(document.hidden)return;
    // 被提示、剧情或另一个面板盖住时，下面的页面尚未真正打开。
    const root=[...document.querySelectorAll('dialog[open]')].pop()||find('.restmodal.on[id]')||
      find('#sheet.on')||find('#chatview.on')||find('#placeview.on')||find('.mapview.on')||find('#screen-main.active');
    if(!root||root.closest('[inert],[hidden],.popup-leaving')||!root.getClientRects().length)return;
    if(root.id==='screen-main'&&phase!=='FOCUS_SELECT')return;
    const name=root.id==='sheet'?find('#sheetTitle').textContent:root.id;
    const key=root.id==='placeview'?'place/'+Game._place:aliases[name]||name;
    if(root.id==='placeview' ? !places[Game._place] : !pages[key])return;
    if(key==='chatview'&&!root.querySelector('#chatInput,#chatEnd'))return;
    const variant=root.querySelector('[data-guide-page]')?.dataset.guidePage;
    const sub=variant||child(root,key);
    const parts=entries(key,sub,!!variant);
    const base=parts.at(-1)?.[0];
    const topics=courtTopics(root,key,sub).filter(Boolean);
    for(const name of topics)parts.push(...entries(key,name,true));
    if(!parts.length)return;
    // 默认展开的只读折叠栏稍后也会派发 toggle，别因此打断刚开始的同一组说明。
    return {root,key,base,parts,id:[base||key,...topics].join('|')};
  }

  // 只找本页实际显示的按钮。未领的份例、当旬委托等条件不成立时，省去对应步骤。
  function locate(root,target){
    for(const sel of [].concat(target)){
      if(typeof sel!=='string'){if(sel?.isConnected&&sel.getClientRects().length)return sel;continue}
      const label=sel.startsWith('@')&&sel.slice(1);
      const nodes=root.querySelectorAll(label?'button,summary':sel);
      for(const el of nodes){
        if(el.classList.contains('guide-open')||el.closest('.panel-guide,[hidden],[inert]'))continue;
        if(label&&!el.textContent.trim().startsWith(label))continue;
        if(el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden')return el;
      }
    }
  }
  function stepsFor({root},parts){
    const all=parts.flatMap(([key,entry])=>{
      const steps=typeof entry==='function'?entry(root):entry;
      return [].concat(steps).filter(Boolean).map(s=>({...s,key,node:locate(root,s.target)})).filter(s=>s.node);
    });
    // 在同一输入框原来的位置讲具体案情，保留后续发送、收场步骤。避免新玩家先被请去闲聊。
    const contextual=all.find(s=>['宫务/补证','宫务/验样','宫务/封条','宫务/自由出手','宫务/介入','chatview/问证','chatview/私访','chatview/布局','chatview/发难','chatview/求师'].includes(s.key));
    if(!contextual||!all.some(s=>s!==contextual&&s.node===contextual.node))return all;
    const ordered=all.filter(s=>s!==contextual).map(s=>s.node===contextual.node?contextual:s);
    const step=ordered.find(s=>s.key===contextual.key&&s.node!==contextual.node);
    if(step){ordered.splice(ordered.indexOf(step),1);ordered.splice(ordered.indexOf(contextual)+1,0,step)}
    return ordered;
  }
  let active,frame;
  const el=(type,cls,text)=>{
    const node=document.createElement(type);
    node.className=cls;
    if(text)node.textContent=text;
    if(type==='button')node.type='button';
    return node;
  };
  function closeGuide(view,focus=false){
    if(!view?.layer)return;
    view.layer.remove();view.layer=null;
    view.open.hidden=false;
    if(focus)view.open.focus({preventScroll:true});
  }
  // 金框只描边，不截获点按。提示尽量放在目标下方，屏幕下半部的目标则优先向上放。
  function position(view){
    const {layer,spot,card,steps,index}=view;
    const target=steps[index].node;
    if(!target.isConnected){closeGuide(view);return}
    const r=target.getBoundingClientRect(), frame=layer.getBoundingClientRect();
    // 顶层 dialog 与普通面板共用说明时，先统一到说明层自己的坐标。
    // 手机地址栏、底栏与键盘只缩小可视区，不一定改变布局视口。
    const vv=window.visualViewport;
    const vl=vv?.offsetLeft??0, vt=vv?.offsetTop??0;
    const l=Math.max(0,vl-frame.left), t=Math.max(0,vt-frame.top);
    const w=Math.min(frame.width,vl+(vv?.width??innerWidth)-frame.left);
    const h=Math.min(frame.height,vt+(vv?.height??innerHeight)-frame.top);
    if(!r.width||!r.height||r.bottom<=frame.top+t||r.right<=frame.left+l||
      r.top>=frame.top+h||r.left>=frame.left+w){
      closeGuide(view);return;
    }
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const x=Math.max(l+3,r.left-frame.left-4), y=Math.max(t+3,r.top-frame.top-4);
    const end=Math.min(w-3,r.right-frame.left+4), bottom=Math.min(h-3,r.bottom-frame.top+4);
    Object.assign(spot.style,{left:x+'px',top:y+'px',width:Math.max(0,end-x)+'px',height:Math.max(0,bottom-y)+'px'});
    const gap=13, margin=10, pad=12;
    const up=y-t-gap-margin, down=h-bottom-gap-margin;
    card.style.maxWidth=Math.max(0,w-l-2*pad)+'px';
    card.style.maxHeight='none';
    const natural=card.offsetHeight;
    const above=up>=natural&&(down<natural||view.root.id==='sheet'&&y-t>natural+40)
      ||down<natural&&up>down;
    const available=above?up:down;
    const detached=available<100;
    card.style.maxHeight=Math.max(0,detached?h-t-2*margin:available)+'px';
    const left=clamp((x+end-card.offsetWidth)/2,l+pad,w-card.offsetWidth-pad);
    let top=detached?t+(h-t-card.offsetHeight)/2:above?y-card.offsetHeight-gap:bottom+gap;
    // 竖屏的分类栏和衣样在确认键上方，提示放到立绘上，金框仍指向原按钮。
    if(view.key==='fitting'&&above&&!detached&&target.closest('#fitClothes')){
      const rack=view.root.querySelector('.fit-rack nav').getBoundingClientRect();
      const clear=rack.top-frame.top-card.offsetHeight-gap;
      if(clear>=t+margin)top=Math.min(top,clear);
    }
    card.style.left=left+'px';card.style.top=clamp(top,t+margin,h-card.offsetHeight-margin)+'px';
    card.dataset.side=detached?'floating':above?'above':'below';
    card.style.setProperty('--point',clamp((x+end)/2-left,20,card.offsetWidth-20)+'px');
    layer.style.visibility='visible';
    // 只在高亮确实落到前台时记已读。同屏首次打开的父页与默认子页各记一笔。
    if(!view.recorded){
      new Set(steps.filter(s=>!s.manualOnly).map(s=>s.key)).forEach(mark);
      view.recorded=true;
    }
  }
  function showStep(view,index,focus=false){
    const {steps,card,layer}=view;
    const {title,text,node}=steps[index];
    view.index=index;
    layer.style.visibility='hidden';
    const header=el('div','guide-head');
    const close=el('button','guide-close','×');
    close.setAttribute('aria-label','关闭说明');
    close.onclick=()=>closeGuide(view,true);
    header.append(el('strong','',title),close);
    const body=el('p','guide-copy');
    for(const chunk of text.split(/(「[^」]+」)/)){
      body.append(chunk.startsWith('「')?el('b','',chunk):chunk);
    }
    const nav=el('div','guide-nav');
    if(steps.length>1){
      nav.append(el('span','guide-count',index+1+' / '+steps.length));
      if(index){
        const prev=el('button','guide-prev','上一步');
        prev.onclick=()=>showStep(view,index-1,true);
        nav.append(prev);
      }
    }
    const more=index+1<steps.length;
    const next=el('button','guide-advance',more?'下一步':'知道了');
    next.onclick=()=>more?showStep(view,index+1,true):closeGuide(view,true);
    nav.append(next);
    card.replaceChildren(header,body,nav);
    node.scrollIntoView({behavior:'instant',block:'nearest',inline:view.key==='screen-main'?'center':'nearest'});
    // 同一帧里的重定向不点亮背景页，等菜单滑入结束再读坐标。
    function reveal(){
      if(active!==view||view.layer!==layer||view.index!==index||current()?.id!==view.id)return;
      if(view.root.getAnimations().some(a=>a.playState==='running'&&a.effect.getTiming().iterations!==Infinity)){
        requestAnimationFrame(reveal);return;
      }
      position(view);
      if(focus)next.focus({preventScroll:true});
    }
    requestAnimationFrame(reveal);
  }
  function start(view,parts,manual=false){
    const steps=stepsFor(view,parts).filter(s=>manual||!s.manualOnly);
    if(!steps.length)return;
    const layer=el('div','guide-layer');
    const spot=el('div','guide-ring');
    spot.setAttribute('aria-hidden','true');
    const card=el('aside','panel-guide');
    card.id='panelGuide';
    card.setAttribute('aria-label','玩法说明');
    card.setAttribute('aria-live','polite');
    layer.append(spot,card);
    // 原生对话框在顶层，其余面板有 transform，统一按视口坐标摆放。
    (view.root.matches('dialog')?view.root:document.body).append(layer);
    Object.assign(view,{layer,spot,card,steps,recorded:false});
    view.open.hidden=true;
    showStep(view,0,manual);
  }
  const introPages=new Set(['宫务/行事','宫谱/后宫','状态/属性','布局/眼线','设置/存档','fanScrollDialog/绘卷','小厨房/self','墨妙斋/字','手作/绣','fitting/top','butterflyDialog/问答']);
  function mount(view){
    const {root,key,parts}=view;
    const head=root.querySelector('.sheet-head,.chat-head,.rm-title,.poetry-mast,#fitting header');
    const open=view.open=el('button','guide-open',key==='screen-main'?'住处说明':key==='chatview'?'说明':'本页说明');
    open.setAttribute('aria-label',key==='screen-main'?'住处说明':'重看本页说明');
    // 在入口的默认页也能重看整块玩法，切到别的子页时只重看这一页。
    const childOnly=view.base&&view.base!==key&&!introPages.has(view.base);
    open.onclick=()=>start(view,childOnly?parts.filter(([k])=>k!==key):parts,true);
    if(head)head.insertBefore(open,head.querySelector('.sheet-close,.poetry-mast-side'));
    else root.prepend(open);
    // 普通住处说明只供回看。第一次失势另记，回家时只提示变化。
    open.hidden=true;
    const fresh=parts.filter(([k])=>k!=='screen-main'&&unread(k));
    // 手机触摸切页时，容器可能先于内部控件可见。过渡结束前检查实际目标，
    // 遇到暂时被遮挡的页立即放弃，不把空白帧当作读过。
    const until=Date.now()+750;
    function ready(){
      if(active!==view||current()?.id!==view.id)return;
      const steps=stepsFor(view,parts);
      if(!steps.length){
        if(Date.now()<until)requestAnimationFrame(ready);
        return;
      }
      open.hidden=false;
      if(fresh.length)start(view,fresh);
    }
    requestAnimationFrame(ready);
  }
  function update(){
    if(fold&&!fold.isConnected)fold=null;
    const view=current();
    if(view&&view.root===active?.root&&view.id===active.id&&active.open.isConnected){
      if(active.layer){
        const step=active.steps[active.index];
        if(!step.node.isConnected){
          const replacement=locate(view.root,step.target);
          if(!replacement){closeGuide(active);return}
          step.node=replacement;
        }
        if(active.layer.style.visibility==='visible')position(active);
      }
      return;
    }
    closeGuide(active);active?.open.remove();
    active=view;
    if(view)mount(view);
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;update()});
  }
  document.addEventListener('toggle',e=>{
    if(e.target.matches('#sheetBody details')){
      if(e.target.open)fold=e.target;
      schedule();
    }
  },true);
  document.addEventListener('click',e=>{
    const view=active;
    if(!view?.layer||view.layer.contains(e.target)||!e.target.closest('button,summary,input,select,textarea,[role="button"]'))return;
    const step=view.steps[view.index];
    closeGuide(view);
    // 副册、证词等按钮是逐项出现的。只有玩家亲自办完上一步、仍在原页时才续讲。
    if(step.follow&&step.node.contains(e.target))requestAnimationFrame(()=>{
      if(active!==view||current()?.id!==view.id||locate(view.root,step.target))return;
      start(view,view.parts.slice(-1));
    });
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active?.layer){
      e.preventDefault();e.stopPropagation();closeGuide(active,true);
    }
  },true);
  document.addEventListener('scroll',()=>{if(active?.layer)schedule()},true);
  window.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('scroll',schedule);
  document.addEventListener('visibilitychange',schedule);
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-pressed','inert','open']});
  schedule();
  return registry;
})();
