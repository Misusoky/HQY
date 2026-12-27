// 经过随本局回退。浏览器只记已发的奖励，不把旧进度并到另一个存档。
const Achievements=(()=>{
  const key='hqy.scroll.awards.v1';
  const rows=[
    ['return','凤还巢','你在降位后重新晋升。'],
    ['friend','敌手成知己','你与昔日结怨之人结为知己。'],
    ['case','借刀成局','你集齐三证，当众查实了冒领之事。'],
    ['seal','六宫执印','你同时掌管份例核查与宫宴。','锦霞牡丹裙'],
    ['night','今夜留人','你三次递话，留住了原要去别宫的他。'],
    ['heart','一心人','你的宠爱与知心都已圆满。'],
    ['family','满庭芳','你与三个孩子的亲密度都已圆满。'],
    ['queen','红墙独立','你自低位一路走到中宫。','碧水玉兰裙'],
    ['gifts','霓裳满柜','你已收得五种晋位首饰。']
  ];
  function read(){return JSON.parse(localStorage.getItem(key)||'{}')}
  function earned(){
    try{const book=read();return rows.filter(([id])=>Object.hasOwn(book,id))}
    catch{return []}
  }
  function check(s){
    const p=s.scrollProgress??={};
    const old=new Set(p.feuds||[]);
    let reconciled=false;
    for(const id of Object.keys(s.relationships||{})){
      if(!s.npcs?.[id]||!isConsortNpc(id,s.npcs[id]))continue;
      const tier=relTier(id).key;
      if(tier==='feud')old.add(id);
      if(tier==='ally'&&old.has(id))reconciled=true;
    }
    p.feuds=[...old];
    const gifts=new Set((s.inventory||[]).filter(it=>it.count>0&&it.rankGift!=='从九品')
      .map(rankGiftOf).filter(Boolean).map(g=>g.grade));
    return {
      return:p.restored,friend:reconciled,case:p.exposed,
      seal:auditAuthority(s)&&feastHolder()===FEAST_ME,
      night:p.nights>=3,heart:mlFavor(s)>=100&&mlIntimacy(s)>=100,
      family:LifeEndings.children(s).filter(h=>Number(h.依赖)>=100).length>=3,
      queen:p.lowStart&&LifeEndings.crowned(s),gifts:gifts.size>=5
    };
  }
  // 和当前档同步写入。当前档写失败时撤回本批积分及领取标记。
  function save(write){
    const s=state;
    if(!s?.protagonist||s.tutorialOpening||s.butterflyEnd||s.heqinFinale)return write();
    let before,points,book,fresh;
    try{
      book=read();
      const met=check(s);
      fresh=rows.filter(([id])=>met[id]&&!Object.hasOwn(book,id));
      if(fresh.length){
        before=JSON.stringify(book);
        points=s.protagonist.points;
        for(const [id,,,dress] of fresh)book[id]=dress||awardQuestPoints(1);
        localStorage.setItem(key,JSON.stringify(book));
      }
    }catch{
      if(before!==undefined)s.protagonist.points=points;
      return write();
    }
    try{write()}catch(error){
      if(fresh.length){
        s.protagonist.points=points;
        localStorage.setItem(key,before);
      }
      throw error;
    }
    if(fresh.length&&typeof toast==='function')toast('你获得了成就「'+fresh.map(r=>r[1]).join('」「')+'」 · 绘卷可查',3600);
  }
  function list(){
    const book=read();
    return rows.filter(([id])=>Object.hasOwn(book,id)).map(([id,name,line,dress])=>
      ({name,line,reward:dress?'下装 · '+dress:'积分 +'+Number(book[id])}));
  }
  return {save,earned,list};
})();
