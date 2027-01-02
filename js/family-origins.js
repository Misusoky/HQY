/* 特殊身世仍是一份可改写的原稿。只有整篇未改的稿件才有预设家谱。
   自拟稿由初封同一轮给出人物和通书身份；不要从角色台词或称谓猜生死、门路。 */
const FamilyOrigins=(()=>{
  const person=(role,identity,situation,goal,field='home',route='open')=>({role,identity,situation,goal,field,route});
  const presets={
    surrender:{
      title:'献城之女',house:'归义伯府',
      text:'门第：归义伯府\n身世：献城之女\n身份：你是敌国降将之女。父亲开城救下十万人，受封归义伯，故国骂他叛臣，新朝也未尽信他。\n家中：父亲盼你保全旧部。母亲的娘家死于清算，至今不肯同父亲说话。\n性情：你要强多思，听不得旁人骂父亲叛臣，却也会疑心他献城另有私心。在母亲跟前，你最容易心软。\n入宫：朝廷为示招抚，命归义伯送女入宫。\n处境：这道恩典也有留质之意。旧部的生计、遗民的怨言和母亲的旧痛缠在一处。',
      kin:[
        person('父亲','归义伯，原为守将','献城后受封，旧部仍受猜疑','想替旧部保住生计，又怕新朝疑他结党','roads'),
        person('母亲','归义伯夫人','娘家遇难，与夫君不相往来','想给亡亲留下姓名，不愿替旧部说情','home')
      ]
    },
    convict:{
      title:'掖庭罪女',house:'原户部郎中之家',
      text:'门第：原户部郎中之家\n身世：掖庭罪女\n身份：你原是官家女，抄家后没入掖庭。\n家中：父亲因军饷贪墨案下狱，案情未明。幼弟流放，旧日来往的叔伯纷纷改口。\n性情：你隐忍记仇，嘴上认了命，心里未必肯服。越是亲近的人，越怕自己信错。\n入宫：你在御前一次问话后被记名册封。\n处境：罪籍之名未除。问起旧案可能要牵出别家，旧日相识未必肯作证。',
      kin:[
        person('父亲','原户部郎中','因军饷案在押，案情未明','不愿家人再卷进案中','accounts','held'),
        person('弟弟','被流放的幼弟','远在流所，音书难通','先在流所安顿，不愿再受牵连','roads','trace')
      ]
    },
    borrowed:{
      title:'借名入宫',house:'知府之家',
      text:'门第：知府之家\n身世：借名入宫\n身份：名册上你是知府嫡女，实为外室所出的妹妹。\n家中：嫡姐在入宫前失踪，嫡母扣着你的生母，父亲只求瞒住顶替一事。\n性情：你机警善学，旁人待嫡女的礼数，你看一遍就能学个像。偶尔听见姐姐的名字，竟会先回头。\n入宫：嫡姐已经列名，家中逼你顶替应选。\n处境：旧仆、笔迹和儿时旧事都可能露出破绽。嫡姐下落未明，知情人的消息也有真假。',
      kin:[
        person('父亲','知府','嫡女失踪，送你顶替应选','想让府内外说辞一致，免遭问罪','accounts'),
        person('嫡母','知府夫人','掌着内宅，扣着你的生母','要保住嫡女名分，掌握家书去向'),
        person('生母','府外所居的生母','受嫡母看管，不能自行递信','只盼母女平安','home','held'),
        person('嫡姐','名册上的知府嫡女','应选前失踪','','home','lost')
      ]
    },
    minister:{
      title:'权相明珠',house:'首辅府',
      text:'门第：首辅府\n身世：权相明珠\n身份：你是当朝首辅的独女。\n家中：父亲疼你，也惯于替你做主。母族盼你诞育皇嗣，兄长行事张扬，屡受弹劾。\n性情：你骄矜聪慧，习惯了旁人相让。每逢有人示好，你总要掂量几分是看了父亲的面子。\n入宫：父亲奏请送女入宫，皇帝顺势应下。\n处境：有人奉承相府，也有人提防。父亲想探听圣意，你身边也有人向府里递话。',
      kin:[
        person('父亲','当朝首辅','备受朝野瞩目，也常替你安排','想探明朝廷风向，保住相府声势','accounts'),
        person('兄长','首辅之子','交游甚广，屡遭弹劾','想留住旧交，也盼家中替他周旋','trade')
      ]
    },
    star:{
      title:'应星之女',house:'受赐田的农家',
      text:'门第：清贫农家\n身世：应星之女\n身份：钦天监称你命应祥星。\n家中：父母得了赏田，欢喜又惶恐。兄长已借贵人家眷之名收礼。\n性情：你朴直敏感，喜欢吃穿无忧的日子，受不了旁人把你当成泥塑的神像供着。\n入宫：宫中久无喜讯，太后依星象召你入宫。\n处境：逢喜有人争功，逢灾有人问罪。钦天监的说辞、乡里的收成和家中收的礼，都可能招来议论。',
      kin:[
        person('父亲','受赐田的农户','刚得赏田，怕差役来查','盼守好田契，留下明年的种子','accounts'),
        person('母亲','务农妇人','乡里往来骤多，心里没底','想过安生日子，少欠人情'),
        person('兄长','乡中农家子','已借你的名义收了礼','想给家里多置些产业，怕人翻出礼账','trade')
      ]
    },
    orphan:{
      title:'忠烈遗孤',house:'忠勇伯府',
      text:'门第：忠勇伯府\n身世：忠烈遗孤\n身份：你是守将遗女，父亲战殁后追封忠勇伯。\n家中：母亲病弱，叔父代掌门户与抚恤，父亲旧部仍待你如自家孩子。\n性情：你端正倔强，珍惜父亲身后的名声。人人都夸你懂事，听久了，偶尔也会觉得累。\n入宫：朝廷抚恤忠良，太后接你入宫照看，后奉旨册封。\n处境：叔父有意求官。旧部对当年援军迟迟未至各有说法，缘故尚待查证。',
      kin:[
        person('父亲','追封忠勇伯的守将','守城战殁','','home','dead'),
        person('母亲','守将遗孀','身体病弱，抚恤由叔父经手','盼家用有着落，保全亡夫身后清名'),
        person('叔父','代掌门户的叔父','代管伯府抚恤','想借门第谋差，也想把账留在自己手里','accounts')
      ]
    },
    pact:{
      title:'会盟之女',house:'南境土司之家',
      text:'门第：南境土司之家\n身世：会盟之女\n身份：你是南境土司之女。\n家中：母亲主持部中事务，舅父主张自立，弟弟是继承人，尚难服众。\n性情：你坦率精明，护短，爱自在，不肯平白低头。初见异乡的风物，常会忍不住多问几句。\n入宫：朝廷与部族重订盟约，以联姻为信。\n处境：朝廷有借道用兵之意，部族盼减贡开市。两地礼俗不同，家书也可能被当作军情审看。',
      kin:[
        person('母亲','主事的土司家眷','南境部中事务由她主持','盼减贡开市，在盟约下保全部众','trade'),
        person('舅父','南境部族长辈','反对仰赖朝廷','主张部中自决，不愿朝廷借道','roads','trace'),
        person('弟弟','土司继承人','年少难服众','想靠自己办成一桩族中公事','roads')
      ]
    },
    witness:{
      title:'封口恩宠',house:'浣衣局旧人之家',
      text:'门第：寻常小户\n身世：封口恩宠\n身份：你原是浣衣局宫女。\n家中：寡母和妹妹靠你的月钱过活。同屋的宫女知道你那晚迟归。\n性情：你胆小却清醒，遇事看得分明，面上惯会装糊涂。\n入宫：你深夜撞见贵人焚毁文书，次日忽得懿旨册封。\n处境：你已不能像寻常宫女那样到岁出宫。新身份也让你更惹眼，焚书人和失主的利害并不相同。旁人知道多少，尚无定论。',
      kin:[
        person('母亲','守寡的母亲','家用靠你捎回的月钱','想让小女儿学一门手艺，少向你伸手'),
        person('妹妹','小户幼女','与母亲相依为命','想靠接些针线活分担家计','craft')
      ]
    },
    salt:{
      title:'盐商巨贾',house:'盐商巨贾之家',randomPool:true,
      text:'门第：盐商巨贾之家\n身世：铜臭里的真金\n身份：江南最大盐商家的独生嫡女，靠父亲捐献巨额军饷破格得来参选资格。\n家中：父亲被清流讥笑半生，砸锅卖铁送女入宫只求换个清贵体面；母亲是没落官家女，担忧她被贵女排挤；堂兄不争气，惦记吞并家产暗中使绊。\n性情：<player>在算盘声中长大精明透顶，信钱能解决九成麻烦。想护住家业令轻视她家的人低头，怕被当作任人宰割的羔羊，也怕俗气丢人。毛病是算计太重显市侩，可爱在极讲信用护短，谁待她好一分她还十分。受委屈冷脸记账寻机讨回；动心反笨拙，偷塞私房钱嘴上硬说顺手帮衬。\n入宫：未婚，按例参选。带满箱银票与父亲厚望入宫，她觉宠爱不如实权银子靠谱。',
      kin:[
        person('父亲','江南最大盐商','捐献巨额军饷送女参选','盼借女儿换来清贵门面','trade'),
        person('母亲','没落官家女','担忧女儿在宫中被排挤','盼女儿在宫里平安站稳','home'),
        person('堂兄','盐商旁支堂兄','惦记日后吞并家产，暗中使绊','想趁叔父不在夺下家业账册','accounts')
      ]
    },
    fake:{
      title:'假千金',house:'假千金之家',randomPool:true,
      text:'门第：假千金之家\n身世：鸠占鹊巢之谜\n身份：京中四品太常寺少卿家嫡女，及笄前夜方知自己是被稳婆抱错的农家女。\n家中：养父母早有察觉却舍不得她，咬牙捂住秘密；亲母贪财嘴碎，常去后门勒索封口费；真千金以乡下表妹身份住偏院，满眼不甘怨毒。\n性情：<player>心思通透带点小心讨好却不懦弱。想攥住现有的一切，怕秘密败露众叛亲离无处落脚。毛病是防备太重总觉人眼带刺，可爱在观察入微懂得顺人心思。受委屈先强撑体面笑，转身躲角落掐掌心；动心忍不住害怕，总想推开对方说你不知真实的我多不堪。\n入宫：未婚，按例参选。家里重金打点送她入宫坐稳身份，她只想逃离随时会败露的家。',
      kin:[
        person('养父','太常寺少卿','察觉抱错却咬牙瞒住秘密','盼保住家声与现有体面','accounts'),
        person('养母','少卿夫人','舍不得养女，尽力周旋遮掩','盼女儿封妃坐稳身份','home'),
        person('生母','贪财的农家妇人','常去后门勒索封口银钱','只想靠旧事多讨银子','trade'),
        person('表妹','寄居偏院的真千金','被当作乡下表妹安置在偏院','不甘心被顶替，想拿回原有身份','home')
      ]
    },
    astrologer:{
      title:'钦天监女',house:'钦天监官之家',randomPool:true,
      text:'门第：钦天监官之家\n身世：观星人的谎言\n身份：钦天监正幼女，因父亲曾一语道破前朝灾异而被满朝敬畏。\n家中：父亲早知天象多靠观察揣测，凭一张沉稳面孔唬人混饭吃；母亲胆小虔诚，天天烧香怕编瞎话遭报应；兄长想承父业却无悟性，指望妹妹在御前递话保住乌纱。\n性情：<player>聪明绝顶擅察言观色借势唬人。想掌握自己命运不再编天命谎言，怕不信鬼神只看实证的硬茬。毛病是爱装神秘心里慌脸上高深，可爱在底子务实私下爱吃爱笑。受委屈借题发挥，一句昨夜观星气色不佳吓退对方；动心会抖落小把戏说我骗了天下唯独不想骗你。\n入宫：未婚，按例参选。家里盼她借观星名头保兄长乌纱，她只想寻个不用演戏的靠山。',
      kin:[
        person('父亲','钦天监正','凭揣测观察撑起观星名头','盼保住一家体面与前程','study'),
        person('母亲','监正夫人','胆小虔诚，常烧香求平安','怕编造天象招来报应','home'),
        person('兄长','钦天监后辈','想承父业却无悟性','指望妹妹在御前替他递话保官','accounts')
      ]
    },
    troupe:{
      title:'落魄戏班',house:'落魄戏班之家',randomPool:true,
      text:'门第：落魄戏班之家\n身世：梨园外的假面\n身份：前朝名角之女，被远房伯父记在名下，顶着芝麻小官庶女的身份混进宫。\n家中：伯父嗜酒贪财，收了神秘贵人好处塞她进宫作棋子；生父隐姓埋名乡间教戏，叮嘱台上作戏台下莫当真；竹马师兄在京城茶楼替她探消息。\n性情：<player>生就一副好嗓身段与七窍玲珑心。想挣脱他人安排的戏本为自己而活，怕入戏太深动真情落得父母那般下场。毛病是习惯用笑面伪装自己，可爱在极重情义肯为自己人挡刀。受委屈反笑得更甜暗记破绽；动心时连熟记的词都背不出，乱了方寸。\n入宫：未婚，按例参选。顶着假户籍入宫，伯父盼银子，幕后盼搅局，她只求脱身。',
      kin:[
        person('伯父','收养记名的远房伯父','嗜酒贪财，收贵人好处塞她入宫','想从她身上不断套取银钱','trade'),
        person('生父','乡间教戏的前朝名角','隐姓埋名避世教戏','盼女儿演完戏安全脱身，莫动真情','craft','trace')
      ]
    },
    mausoleum:{
      title:'守陵勋贵',house:'守陵勋贵之家',randomPool:true,
      text:'门第：守陵勋贵之家\n身世：枯井里的故人\n身份：世代看守先帝皇陵的没落伯府独女，自幼在冷清阴森的皇陵脚下长大。\n家中：父亲死板重规矩，把宅院管得像冷宫；祖母礼佛成魔，生怕家族断了香火；族中穷亲戚常阴阳怪气惦记瓜分微薄田产。\n性情：<player>沉静胆大，旁人避之不及的鬼神之事她毫不在意。想离开死气沉沉的皇陵去看鲜活世界，怕重回石碑白雪的寂静里。毛病是性子偏冷说话太直，可爱在纯粹直接认准了便拼命护短。受委屈不吵不闹，只安静盯得人心虚发凉；动心时笨拙学世俗小情趣讨对方开心。\n入宫：未婚，按例参选。靠太妃牵线才入名单，父亲盼重振门楣，她绝不回头守墓。',
      kin:[
        person('父亲','没落守陵伯','严守旧规矩，把宅院管得冷清','盼女儿入宫重振伯府门楣','accounts'),
        person('祖母','礼佛的伯府老夫人','闭门礼佛，忧心家族香火','盼家宅安宁、伯府不断香火','home')
      ]
    },
    posthouse:{
      title:'边关驿站',house:'边关驿站之家',randomPool:true,
      text:'门第：边关驿站之家\n身世：驿路上的秘密\n身份：西北边关大驿站驿丞之女，自幼看着商队、信使与军报南来北往长大。\n家中：父亲看似懦弱怕事，箱底却藏着一封牵连边关旧案的密信；母亲爽利泼辣，唯独愁女儿找不到好归宿；兄长在军中任小校尉，鲁莽直爽全不知家中藏着大祸。\n性情：<player>爽朗利落反应极快，骨子里带边关风沙磨出的野劲。想查清旧案真相护住家人，怕朝堂弯绕阴谋沦为替罪羊。毛病是脾气急耐性差，见做作之人忍不住翻白眼；可爱在坦荡乐观，吃顿饱饭便缓过来。受委屈当场讨公道；动心时藏不住，眼神直勾勾亮得让人招架不住。\n入宫：未婚，按例参选。家里避风声送她寻靠山，她盘算借京城权贵挖出旧案真相。',
      kin:[
        person('父亲','西北边关驿丞','表面懦弱，箱底藏着旧案密信','想瞒住密信风声，保全一家','roads'),
        person('母亲','驿丞夫人','爽利泼辣，操心女儿前程','盼女儿在京中找到好归宿','home'),
        person('兄长','军中小校尉','鲁莽直爽，不知家中隐患','想在军中立功护住家人','roads')
      ]
    }
  };
  // 全部十五份特殊身世的本地数值包：整篇未改时直接套用，不耗模型调用。
  const packages=Object.freeze({
    heqin:     Object.freeze({grade:'正四品',silver:120,attrs:{体质:58,才华:66,外貌:66},skills:{琴:25,舞:15}}),
    surrender: Object.freeze({grade:'从六品',silver:85, attrs:{体质:64,才华:64,外貌:62},skills:{棋:25,书:15}}),
    convict:   Object.freeze({grade:'从九品',silver:20, attrs:{体质:56,才华:68,外貌:62},skills:{书:25,女红:15}}),
    borrowed:  Object.freeze({grade:'从七品',silver:60, attrs:{体质:60,才华:66,外貌:64},skills:{书:20,香道:20}}),
    minister:  Object.freeze({grade:'正五品',silver:160,attrs:{体质:60,才华:67,外貌:65},skills:{琴:20,棋:20}}),
    star:      Object.freeze({grade:'从八品',silver:25, attrs:{体质:66,才华:58,外貌:64},skills:{女红:20,莳花:20}}),
    orphan:    Object.freeze({grade:'正七品',silver:75, attrs:{体质:65,才华:63,外貌:62},skills:{书:25,医术:15}}),
    pact:      Object.freeze({grade:'正六品',silver:95, attrs:{体质:68,才华:60,外貌:64},skills:{歌:20,香道:20}}),
    witness:   Object.freeze({grade:'正九品',silver:30, attrs:{体质:62,才华:64,外貌:60},skills:{女红:25,医术:15}}),
    salt:      Object.freeze({grade:'正九品',silver:150,attrs:{体质:60,才华:68,外貌:62},skills:{书:20,香道:20}}),
    fake:      Object.freeze({grade:'从七品',silver:70, attrs:{体质:58,才华:66,外貌:66},skills:{琴:20,女红:20}}),
    astrologer:Object.freeze({grade:'正七品',silver:65, attrs:{体质:58,才华:70,外貌:62},skills:{棋:20,书:20}}),
    troupe:    Object.freeze({grade:'从八品',silver:30, attrs:{体质:60,才华:62,外貌:68},skills:{歌:20,舞:20}}),
    mausoleum: Object.freeze({grade:'正七品',silver:45, attrs:{体质:66,才华:62,外貌:60},skills:{莳花:25,画:15}}),
    posthouse: Object.freeze({grade:'正九品',silver:40, attrs:{体质:70,才华:60,外貌:60},skills:{医术:20,书:20}})
  });
  const fields=['home','accounts','trade','craft','study','roads'];
  const states={open:'在世',trace:'未通音信',held:'受限',lost:'下落未明',dead:'已故'};
  const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const draft=id=>Object.hasOwn(presets,id)?presets[id].text:'';
  const presetPack=id=>Object.hasOwn(packages,id)?{...packages[id],attrs:{...packages[id].attrs},skills:{...packages[id].skills}}:null;
  const extraRandomDrafts=()=>Object.values(presets).filter(p=>p.randomPool).map(p=>p.text);
  function matchesText(template,story,player){
    if(story===template)return true;
    if(!template.includes('<player>'))return false;
    const name=typeof player==='string'?player.trim():'';
    return !!(name&&story===template.split('<player>').join(name));
  }
  // 整篇相等只用于确认预设没有改过。改一个字也不把原来的门路套给新人物。
  function original(story,player){
    if(typeof HEQIN_FAMILY_PRESET!=='undefined'&&story===HEQIN_FAMILY_PRESET)return {
      id:'heqin',title:'和亲公主',house:'雁国遗族',yan:true,pack:presetPack('heqin'),kin:[
        person('父亲','雁国国君','国破时殉国','','home','dead'),
        person('母亲','雁国王后','国破时殉国','','home','dead'),
        person('兄长','雁国王子','生死未明','','roads','lost')
      ]
    };
    const hit=Object.entries(presets).find(([,p])=>matchesText(p.text,story,player));
    return hit?{...hit[1],id:hit[0],pack:presetPack(hit[0])}:undefined;
  }
  function roster(story,raw,player){
    const preset=original(story,player);
    const names=new Set([player]),roles=new Set();
    const rows=(Array.isArray(raw)?raw:[]).filter(r=>r&&typeof r.quote==='string'&&r.quote.trim()&&
      r.quote.length<=90&&story.includes(r.quote)).slice(0,24);
    const knownRoles=new Set([...ORIGIN_KIN.map(([role])=>role),'嫡母','嫡姐','嫡兄','庶妹','长嫂','嫂嫂','姑父','姨父']);
    function assignName(row){
      const name=text(row?.name,6);
      if(!/^\p{Script=Han}{2,5}$/u.test(name)||names.has(name)||knownRoles.has(name))return '';
      names.add(name);
      return name;
    }
    const build=(data,row)=>({
      role:data.role,name:assignName(row),status:states[data.route],route:data.route,
      identity:data.identity,situation:data.situation,goal:data.goal,field:data.field,
      evidence:preset?'':row.quote
    });
    if(preset)return preset.kin.map(p=>build(p,rows.find(row=>row.role===p.role)));
    // 旧档没有初封回包，保留原有家谱迁移。新稿只采用有原文凭据的结构化人物。
    if(!Array.isArray(raw))return null;
    const kin=[];
    for(const row of rows){
      if(!knownRoles.has(row.role)||roles.has(row.role)||!Object.hasOwn(states,row.route))continue;
      roles.add(row.role);
      const data=person(row.role,text(row.identity,30)||row.role,text(row.situation,50)||row.quote,
        ['dead','lost'].includes(row.route)?'':text(row.goal,42),fields.includes(row.field)?row.field:'home',row.route);
      kin.push(build(data,row));
      if(kin.length===12)break;
    }
    return kin;
  }
  const instructions=' 同一轮按全文给每位亲眷补 route（open 在世且有寻常通书地址，trace 尚须打听门路，held 在押或被看管不能通书，lost 失踪或生死不明，dead 已故）、identity（身份）、situation（已有处境）、goal（本人的现实牵挂，不能借此预设玩家心意或制造剧情），field 仅取 home 家常、accounts 簿册、trade 营生、craft 手艺、study 学问、roads 乡里往来。identity、situation、goal 各二十字内，只按原稿中本人能知道的事实写，不能凭门第授予权力或确认疑案。已故和失踪者不代拟心愿。不要将原稿里明确无人知晓的事写进亲眷资料。生母、嫡母、嫡姐各照本称，旧仆和同屋宫女不列作亲眷。';
  return {draft,presetPack,extraRandomDrafts,original,roster,instructions};
})();
