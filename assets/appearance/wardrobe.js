/* 衣柜：全部衣饰的图片与属性都登记在这里，新衣按同一格式追加。
   图片放 assets/appearance/（部件 id.webp，小图 thumbs/id.webp），共用 360 × 960 画布。
   字段：id 部件编号；slot 部位（head 发饰／top 上装／bottom 下装）；name 名称；
   tags 属性标签（至多两个、互不矛盾，互斥表见 js/appearance.js 的 TAG_CONFLICTS）；
   intro 简介（20 字以内）；color 颜色（制衣配色与重复判定用）；
   lo/hi 推荐位份区间；minRank 硬门槛（缺省不设）；
   发饰另带 hairTier：1 素雅／2 华贵／3 隆重，对应品阶与价银见 HAIR_TIERS。 */
const WARDROBE_ITEMS=[];
/* 发饰三档：按华丽程度分档，档位定品阶门槛与价银；尚衣局只制衣，不出头面。 */
const HAIR_TIERS={
  1:{label:'素雅',rank:'官女子',price:20},
  2:{label:'华贵',rank:'嫔',price:60},
  3:{label:'隆重',rank:'妃',price:150}
};
