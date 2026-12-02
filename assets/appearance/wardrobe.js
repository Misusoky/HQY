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
  {id:'apricot-skirt',slot:'bottom',name:'浅杏褶裙',tags:['清新','婉约'],intro:'杏色初匀，风过裙轻',color:'浅杏',lo:'官女子',hi:'妃'},
  {id:'rose-magpie-bufu',slot:'top',name:'淡粉双鹊补服',tags:['华丽','典雅'],intro:'双鹊隔襟，牡丹映袖',color:'粉',lo:'贵人',hi:'皇后'},
  {id:'rose-brocade-mamian',slot:'bottom',name:'淡粉织金马面裙',tags:['华丽','秾丽'],intro:'牡丹覆裙门，织金收裙脚',color:'粉',lo:'贵人',hi:'皇后'},
  {id:'moon-pearl',slot:'head',hairTier:2,name:'月白珠枝双环髻',tags:['清新','典雅'],intro:'珠枝半倚，月缎绕鬓',color:'月白',lo:'采女',hi:'妃'},
  {id:'madder-knot',slot:'head',hairTier:2,name:'茜罗铜梳侧髻',tags:['灵秀','英气'],intro:'茜罗绾侧髻，铜梳压鬓',color:'茜色',lo:'答应',hi:'贵妃'},
  {id:'yellow-blossom',slot:'head',hairTier:1,name:'鹅黄杏蕊髻',tags:['清新','婉约'],intro:'杏蕊零星，黄绢束发',color:'鹅黄',lo:'官女子',hi:'贵嫔'},
  {id:'bean-jade',slot:'head',hairTier:1,name:'豆绿玉梳髻',tags:['简约','典雅'],intro:'浅玉为梳，青绢绕髻',color:'豆绿',lo:'官女子',hi:'妃'},
  {id:'sandal-plum',slot:'head',hairTier:3,name:'紫檀金梅高髻',tags:['华丽','端庄'],intro:'金梅压鬓，一珠垂额',color:'紫檀',lo:'美人',hi:'皇后'}
];
/* 发饰三档：按华丽程度分档，档位定品阶门槛与价银；尚衣局只制衣，不出头面。 */
const HAIR_TIERS={
  1:{label:'素雅',rank:'官女子',price:20},
  2:{label:'华贵',rank:'嫔',price:60},
  3:{label:'隆重',rank:'妃',price:150}
};
