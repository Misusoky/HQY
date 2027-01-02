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
    }
  };
  const fields=['home','accounts','trade','craft','study','roads'];
  const states={open:'在世',trace:'未通音信',held:'受限',lost:'下落未明',dead:'已故'};
  const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const draft=id=>Object.hasOwn(presets,id)?presets[id].text:'';
  // 整篇相等只用于确认预设没有改过。改一个字也不把原来的门路套给新人物。
  function original(story){
    if(typeof HEQIN_FAMILY_PRESET!=='undefined'&&story===HEQIN_FAMILY_PRESET)return {
      title:'和亲公主',house:'雁国遗族',yan:true,kin:[
        person('父亲','雁国国君','国破时殉国','','home','dead'),
        person('母亲','雁国王后','国破时殉国','','home','dead'),
        person('兄长','雁国王子','生死未明','','roads','lost')
      ]
    };
    return Object.values(presets).find(p=>p.text===story);
  }
  function roster(story,raw,player){
    const preset=original(story);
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
  return {draft,original,roster,instructions};
})();
