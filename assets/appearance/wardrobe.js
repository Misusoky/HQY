/* 衣柜：全部衣饰的图片与属性都登记在这里，新衣按同一格式追加。
   图片放 assets/appearance/（部件 id.webp，小图 thumbs/id.webp），共用 360 × 960 画布。
   字段：id 部件编号；slot 部位（head 发饰／top 上装／bottom 下装）；name 名称；
   tags 属性标签（至多两个、互不矛盾，互斥表见 js/appearance.js 的 TAG_CONFLICTS）；
   intro 简介（20 字以内）；color 颜色（制衣配色与重复判定用）；
   lo/hi 推荐位份区间；minRank 硬门槛（缺省不设）；
   发饰另带 hairTier：1 素雅／2 华贵／3 隆重，对应品阶与价银见 HAIR_TIERS。 */
const WARDROBE_ITEMS=[
  {id:'silver-plum',slot:'head',hairTier:1,name:'银梅髻',tags:['简约','清新'],intro:'疏影横斜，暗香盈鬓',color:'银白',lo:'官女子',hi:'妃'},
  {id:'gold-leaf',slot:'head',hairTier:3,name:'金叶侧髻',tags:['华丽','典雅'],intro:'鬓边金叶，步月生辉',color:'金色',lo:'常在',hi:'皇后',minRank:'常在'},
  {id:'jade-pin',slot:'head',hairTier:1,name:'玉簪双环髻',tags:['典雅','婉约'],intro:'玉簪绾发，双环映月',color:'玉白',lo:'采女',hi:'贵妃'},
  {id:'red-silk',slot:'head',hairTier:3,name:'绛罗花髻',tags:['华丽','秾丽'],intro:'绛罗覆鬓，花颜相映',color:'绛红',lo:'美人',hi:'皇后'},
  {id:'blue-butterfly',slot:'head',hairTier:1,name:'青蝶髻',tags:['灵秀','清新'],intro:'青蝶栖鬓，春风欲动',color:'青色',lo:'官女子',hi:'贵嫔'},
  {id:'pink-jacket',slot:'top',name:'藕粉绣衫',tags:['婉约','清新'],intro:'藕粉匀衫，绣痕浅映',color:'藕粉',lo:'官女子',hi:'妃'},
  {id:'mauve-jacket',slot:'top',name:'烟紫花衫',tags:['典雅','婉约'],intro:'烟紫裁衫，花影重重',color:'烟紫',lo:'答应',hi:'贵妃'},
  {id:'sage-jacket',slot:'top',name:'浅艾银杏衫',tags:['素净','简约'],intro:'浅艾染衣，银杏报秋',color:'浅艾',lo:'官女子',hi:'贵嫔'},
  {id:'red-jacket',slot:'top',name:'绛红榴花衫',tags:['华丽','秾丽'],intro:'榴花照眼，绛色燃春',color:'绛红',lo:'常在',hi:'皇后',minRank:'常在'},
  {id:'blue-jacket',slot:'top',name:'墨蓝藤纹衫',tags:['端庄','典雅'],intro:'墨蓝如夜，藤影萦衣',color:'墨蓝',lo:'才人',hi:'皇贵妃'},
  {id:'sage-skirt',slot:'bottom',name:'浅艾褶裙',tags:['素净','清新'],intro:'浅艾盈盈，褶裥生风',color:'浅艾',lo:'官女子',hi:'贵嫔'},
  {id:'teal-skirt',slot:'bottom',name:'黛青褶裙',tags:['端庄','简约'],intro:'黛色凝裙，褶间藏秋',color:'黛青',lo:'常在',hi:'皇贵妃',minRank:'常在'},
  {id:'apricot-skirt',slot:'bottom',name:'浅杏褶裙',tags:['清新','婉约'],intro:'杏色初匀，风过裙轻',color:'浅杏',lo:'官女子',hi:'妃'},
  {id:'taupe-skirt',slot:'bottom',name:'灰褐云纹裙',tags:['素净','端庄'],intro:'云纹织褐，静水无波',color:'灰褐',lo:'官女子',hi:'妃'},
  {id:'wisteria-skirt',slot:'bottom',name:'藤紫兰纹裙',tags:['典雅','灵秀'],intro:'藤紫垂垂，兰香袭裾',color:'藤紫',lo:'答应',hi:'贵妃'},
  {id:'moon-pearl',slot:'head',hairTier:2,name:'月白珠枝双环髻',tags:['清新','典雅'],intro:'珠枝半倚，月缎绕鬓',color:'月白',lo:'采女',hi:'妃'},
  {id:'madder-knot',slot:'head',hairTier:2,name:'茜罗铜梳侧髻',tags:['灵秀','英气'],intro:'茜罗绾侧髻，铜梳压鬓',color:'茜色',lo:'答应',hi:'贵妃'},
  {id:'yellow-blossom',slot:'head',hairTier:1,name:'鹅黄杏蕊髻',tags:['清新','婉约'],intro:'杏蕊零星，黄绢束发',color:'鹅黄',lo:'官女子',hi:'贵嫔'},
  {id:'bean-jade',slot:'head',hairTier:1,name:'豆绿玉梳髻',tags:['简约','典雅'],intro:'浅玉为梳，青绢绕髻',color:'豆绿',lo:'官女子',hi:'妃'},
  {id:'sandal-plum',slot:'head',hairTier:3,name:'紫檀金梅高髻',tags:['华丽','端庄'],intro:'金梅压鬓，一珠垂额',color:'紫檀',lo:'美人',hi:'皇后'},
  {id:'ivory-cross',slot:'top',name:'素白交领衫',tags:['简约','素净'],intro:'素绢裁衣，细缉领边',color:'素白',lo:'官女子',hi:'贵嫔'},
  {id:'apricot-peony',slot:'top',name:'杏红牡丹衫',tags:['华丽','婉约'],intro:'杏红宽袖，侧结束襟',color:'杏红',lo:'常在',hi:'皇贵妃'},
  {id:'vermilion-twill',slot:'top',name:'朱红回纹衫',tags:['端庄','英气'],intro:'朱红圆领，青绲压边',color:'朱红',lo:'常在',hi:'皇贵妃'},
  {id:'sapphire-cloud',slot:'top',name:'宝蓝云纹衫',tags:['典雅','华丽'],intro:'云纹半臂，叠烟蓝长袖',color:'宝蓝',lo:'才人',hi:'皇后'},
  {id:'grass-reed',slot:'top',name:'草绿芦纹衫',tags:['清新','灵秀'],intro:'草绿对襟，灰蓝衬袖',color:'草绿',lo:'官女子',hi:'贵嫔'},
  {id:'pink-peach',slot:'top',name:'粉绢桃花衫',tags:['婉约','灵秀'],intro:'桃粉对襟，绢里映花',color:'粉',lo:'官女子',hi:'妃'},
  {id:'ink-geometric',slot:'top',name:'玄色折纹衫',tags:['简约','英气'],intro:'墨色交领，石灰细绲',color:'玄色',lo:'答应',hi:'贵妃'},
  {id:'jade-egret',slot:'top',name:'碧色鹭汀衫',tags:['端庄','清新'],intro:'碧襦衬浅绢，一鹭临汀',color:'碧色',lo:'常在',hi:'贵妃'},
  {id:'apricot-silk',slot:'top',name:'浅杏细纹衫',tags:['简约','清新'],intro:'浅杏宽纱袖，内束细绢',color:'浅杏',lo:'官女子',hi:'贵嫔'},
  {id:'peach-chrysanthemum',slot:'top',name:'妃色野菊衫',tags:['婉约','典雅'],intro:'野菊沿襟，花枝错落',color:'妃色',lo:'答应',hi:'贵妃'},
  {id:'gold-peony',slot:'bottom',name:'金地牡丹锦裙',tags:['华丽','秾丽'],intro:'浅金细褶，两侧垂锦',color:'金色',lo:'贵人',hi:'皇后'},
  {id:'silver-cloud',slot:'bottom',name:'银白流云裙',tags:['素净','典雅'],intro:'银绢垂灰纱，淡云入褶',color:'银白',lo:'答应',hi:'贵妃'},
  {id:'indigo-thunder',slot:'bottom',name:'靛蓝雷纹裙',tags:['简约','端庄'],intro:'靛蓝直裙，斜裁叠裙片',color:'靛蓝',lo:'答应',hi:'贵妃'},
  {id:'red-crabapple',slot:'bottom',name:'红地海棠裙',tags:['秾丽','典雅'],intro:'海棠贴裙脚，绣枝层叠',color:'红',lo:'美人',hi:'皇贵妃'},
  {id:'ash-reed',slot:'bottom',name:'灰色芦纹裙',tags:['素净','端庄'],intro:'灰麻压浅纱，芦纹入边',color:'灰',lo:'官女子',hi:'贵嫔'},
  {id:'purple-magnolia',slot:'bottom',name:'紫地玉兰裙',tags:['秾丽','婉约'],intro:'紫绸斜叠，浅罗露褶',color:'紫',lo:'常在',hi:'贵妃'},
  {id:'blue-maple',slot:'bottom',name:'蓝地银枫裙',tags:['端庄','婉约'],intro:'银枫落水纹，缀在裙边',color:'蓝',lo:'答应',hi:'贵妃'},
  {id:'scarlet-hibiscus',slot:'bottom',name:'绯红蝶戏芙蓉裙',tags:['华丽','灵秀'],intro:'绯红斜幅，花蝶沿裙',color:'绯红',lo:'美人',hi:'皇后'},
  {id:'lotus-orchid',slot:'bottom',name:'藕粉纱兰裙',tags:['素净','婉约'],intro:'藕粉薄纱垂覆，疏兰贴裙',color:'藕粉',lo:'官女子',hi:'妃'},
  {id:'moon-wave',slot:'bottom',name:'月白卷浪裙',tags:['简约','灵秀'],intro:'月白衬青纱，裙脚起微澜',color:'月白',lo:'官女子',hi:'妃'}
];
/* 发饰三档：按华丽程度分档，档位定品阶门槛与价银；尚衣局只制衣，不出头面。 */
const HAIR_TIERS={
  1:{label:'素雅',rank:'官女子',price:20},
  2:{label:'华贵',rank:'嫔',price:60},
  3:{label:'隆重',rank:'妃',price:150}
};
