/* 衣柜：全部衣饰的图片与属性都登记在这里，新衣按同一格式追加。
   图片放 assets/appearance/（部件 id.webp，小图 thumbs/id.webp），共用 360 × 960 画布。
   字段：id 部件编号；slot 部位（head 发饰／top 上装／bottom 下装）；name 名称；
   tags 属性标签（至多两个、互不矛盾，互斥表见 js/appearance.js 的 TAG_CONFLICTS）；
   intro 简介（20 字以内）；color 颜色（制衣配色与重复判定用）；
   lo/hi 推荐位份区间；minRank 硬门槛（缺省不设）。 */
const WARDROBE_ITEMS=[
  {id:'silver-plum',slot:'head',name:'银梅髻',tags:['简约','清新'],intro:'疏影横斜，暗香盈鬓',color:'银白',lo:'官女子',hi:'妃'},
  {id:'gold-leaf',slot:'head',name:'金叶侧髻',tags:['华丽','典雅'],intro:'鬓边金叶，步月生辉',color:'金色',lo:'常在',hi:'皇后',minRank:'常在'},
  {id:'jade-pin',slot:'head',name:'玉簪双环髻',tags:['典雅','婉约'],intro:'玉簪绾发，双环映月',color:'玉白',lo:'采女',hi:'贵妃'},
  {id:'red-silk',slot:'head',name:'绛罗花髻',tags:['华丽','秾丽'],intro:'绛罗覆鬓，花颜相映',color:'绛红',lo:'美人',hi:'皇后'},
  {id:'blue-butterfly',slot:'head',name:'青蝶髻',tags:['灵秀','清新'],intro:'青蝶栖鬓，春风欲动',color:'青色',lo:'官女子',hi:'贵嫔'},
  {id:'pink-jacket',slot:'top',name:'藕粉绣衫',tags:['婉约','清新'],intro:'藕粉匀衫，绣痕浅映',color:'藕粉',lo:'官女子',hi:'妃'},
  {id:'mauve-jacket',slot:'top',name:'烟紫花衫',tags:['典雅','婉约'],intro:'烟紫裁衫，花影重重',color:'烟紫',lo:'答应',hi:'贵妃'},
  {id:'sage-jacket',slot:'top',name:'浅艾银杏衫',tags:['素净','简约'],intro:'浅艾染衣，银杏报秋',color:'浅艾',lo:'官女子',hi:'贵嫔'},
  {id:'red-jacket',slot:'top',name:'绛红榴花衫',tags:['华丽','秾丽'],intro:'榴花照眼，绛色燃春',color:'绛红',lo:'常在',hi:'皇后',minRank:'常在'},
  {id:'blue-jacket',slot:'top',name:'墨蓝藤纹衫',tags:['端庄','典雅'],intro:'墨蓝如夜，藤影萦衣',color:'墨蓝',lo:'才人',hi:'皇贵妃'},
  {id:'sage-skirt',slot:'bottom',name:'浅艾褶裙',tags:['素净','清新'],intro:'浅艾盈盈，褶裥生风',color:'浅艾',lo:'官女子',hi:'贵嫔'},
  {id:'teal-skirt',slot:'bottom',name:'黛青褶裙',tags:['端庄','简约'],intro:'黛色凝裙，褶间藏秋',color:'黛青',lo:'常在',hi:'皇贵妃',minRank:'常在'},
  {id:'apricot-skirt',slot:'bottom',name:'浅杏褶裙',tags:['清新','婉约'],intro:'杏色初匀，风过裙轻',color:'浅杏',lo:'官女子',hi:'妃'},
  {id:'taupe-skirt',slot:'bottom',name:'灰褐云纹裙',tags:['素净','端庄'],intro:'云纹织褐，静水无波',color:'灰褐',lo:'官女子',hi:'妃'},
  {id:'wisteria-skirt',slot:'bottom',name:'藤紫兰纹裙',tags:['典雅','灵秀'],intro:'藤紫垂垂，兰香袭裾',color:'藤紫',lo:'答应',hi:'贵妃'}
];
