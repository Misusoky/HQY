/* 种子和成长由本地存档结算，以可玩旬为单位。 */
const CourtyardPlanting=(()=>{
  const crops=Object.freeze({
    // 内务府。旧种子和地块直接按原 id 读档。
    yuchan:{name:'玉簪',item:'玉簪花',kind:'花',turns:2},
    wisteria:{name:'紫藤',item:'紫藤穗',kind:'花',turns:2},
    chrysanthemum:{name:'白菊',item:'白菊',kind:'花',turns:2},
    lotus:{name:'荷花',item:'荷花瓣',kind:'花',turns:2},
    osmanthus:{name:'桂花',item:'干桂花',kind:'花',turns:3},
    plum:{name:'白梅',item:'白梅香屑',kind:'香',turns:3},
    huangqi:{name:'黄芪',item:'黄芪',kind:'药',turns:2},
    baishao:{name:'白芍',item:'白芍',kind:'药',turns:3},
    licorice:{name:'甘草',item:'甘草',kind:'药',turns:2},
    bean:{name:'红豆',item:'红豆',kind:'食',turns:2},
    gourd:{name:'丝瓜',item:'丝瓜',kind:'食',turns:2},
    greens:{name:'青菜',item:'青菜',kind:'食',turns:2},
    // 东市
    hibiscus:{name:'木芙蓉',item:'木芙蓉枝',kind:'花',turns:3,shop:'eastMarket',price:5},
    crabapple:{name:'海棠',item:'海棠枝',kind:'花',turns:3,shop:'eastMarket',price:6},
    peony:{name:'芍药',item:'重瓣芍药',kind:'花',turns:2,shop:'eastMarket',price:5},
    jasmine:{name:'茉莉',item:'干茉莉',kind:'花',turns:3,shop:'eastMarket',price:6},
    danggui:{name:'当归',item:'当归',kind:'药',turns:2,shop:'eastMarket',price:4},
    pomegranate:{name:'石榴',item:'石榴',kind:'食',turns:3,shop:'eastMarket',price:5},
    // 西市
    snowOrchid:{name:'雪兰',item:'雪兰苗',kind:'花',turns:3,shop:'westMarket',price:6},
    redPlum:{name:'红梅',item:'红梅',kind:'花',turns:3,shop:'westMarket',price:6},
    honeysuckle:{name:'忍冬',item:'忍冬',kind:'花',turns:2,shop:'westMarket',price:4},
    snowTea:{name:'雪茶',item:'雪茶香芯',kind:'香',turns:3,shop:'westMarket',price:6},
    chestnut:{name:'荸荠',item:'荸荠',kind:'食',turns:2,shop:'westMarket',price:4},
    taro:{name:'芋头',item:'芋头',kind:'食',turns:2,shop:'westMarket',price:4}
  });
  const varieties=Object.entries(crops);
  const groups={花卉:'花',香药:'香药',果蔬:'食'};
  function useOf(c){
    if(c.kind==='花'&&kitchenMetaOf(c.item))return '赠礼或入菜';
    return {花:'赠礼',香:'合香',药:'制药',食:'下厨'}[c.kind];
  }
  function catalog(){
    return varieties.map(([,c])=>({种子:c.name,来源:c.shop==='eastMarket'?'东市':c.shop==='westMarket'?'西市':'内务府',
      银两:c.price,照料次数:c.turns,收成:c.item,用途:useOf(c)}));
  }
  const beds=['东畦','中畦','西畦'],cost=10,good=id=>Object.hasOwn(crops,id)?crops[id]:null;
  const turn=s=>Number.isSafeInteger(s?.turn)&&s.turn>=0?s.turn:0;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<beds.length;
  const count=(g,id)=>Object.hasOwn(g.seeds,id)&&Number.isSafeInteger(g.seeds[id])?Math.max(0,g.seeds[id]):0;
  let selected=-1,requestOpen=false,purchase=null;
  function garden(s,now=turn(s)){
    const old=s.courtyardPlanting||{};
    const plots=beds.map((_,i)=>{
      const p=old.plots?.[i],c=good(p?.crop);
      if(!c)return null;
      if(old.v===2&&Number.isInteger(p.progress)&&p.progress>=0){
        return {crop:p.crop,progress:Math.min(c.turns,p.progress),lastCare:Number.isSafeInteger(p.lastCare)?Math.min(now,p.lastCare):-1};
      }
      if(!Number.isSafeInteger(p.sown)||p.sown<0||p.sown>now)return null;
      // 留下旧版已长成的作物，更新后下一旬才开始按新规衰退。
      return {crop:p.crop,progress:Math.min(c.turns,now-p.sown),lastCare:now};
    });
    const checked=Number.isSafeInteger(old.checked)&&old.checked<=turn(s)?old.checked:-1;
    const req=old.request,c=good(req?.id);
    const request=c&&!c.shop&&Number.isSafeInteger(req.arrival)&&req.arrival>0&&req.arrival>checked&&
      req.arrival<=turn(s)+1?{id:req.id,arrival:req.arrival}:null;
    return {v:2,plots,seeds:{...old.seeds},request,market:old.market||null,checked,
      lastRequest:Number.isSafeInteger(old.lastRequest)&&old.lastRequest<=turn(s)?old.lastRequest:request?request.arrival-1:-1};
  }
  const fail=message=>({ok:false,message});
  const done=(s,g,message)=>{s.courtyardPlanting=g;return {ok:true,message}};
  function request(s,id){
    const c=good(id),g=garden(s),now=turn(s);
    if(!c||c.shop)return fail('内务府没有这个品种。');
    if(g.request||g.lastRequest===now)return fail('这一旬已传过话了。');
    if(!Number.isSafeInteger(count(g,id)+1))return fail('请先整理种子。');
    g.request={id,arrival:now+1};g.lastRequest=now;
    return done(s,g,'已托人传话，下旬送来'+c.name+'种子。');
  }
  const shopRows=key=>varieties.filter(([,c])=>c.shop&&c.shop===key);
  function marketLeft(g,id,ym){
    const sold=g.market?.ym===ym?Number(g.market.sold?.[id]??0):0;
    return Number.isSafeInteger(sold)&&sold>=0?Math.max(0,2-sold):0;
  }
  function buy(s,key,id,ym){
    const c=good(id),g=garden(s);
    if(!c?.shop||c.shop!==key)return fail('这间铺子没卖这种种子。');
    if(ym!==marketKey(s))return fail('已经换月，请重看货架。');
    if(!marketLeft(g,id,ym))return fail('本月的种子已卖完。');
    const silver=Number(s.protagonist?.silver);
    if(!silverAmountValid(silver)||silver<c.price)return fail('银两不够。');
    if(!Number.isSafeInteger(count(g,id)+1))return fail('请先整理种子。');
    const sold=g.market?.ym===ym?{...g.market.sold}:{};
    sold[id]=(Number(sold[id])||0)+1;g.market={ym,sold};
    g.seeds[id]=count(g,id)+1;
    s.protagonist.silver=roundSilver(silver-c.price);
    return done(s,g,'已买下'+c.name+'种子，支银 '+c.price+' 两。');
  }
  function change(s,action,i,id){
    if(!s?.protagonist||!valid(i))return fail('这畦地找不到了。');
    const g=garden(s),p=g.plots[i],now=turn(s);
    if(action==='sow'){
      const c=good(id);
      if(p||!c||!count(g,id))return fail('请选空畦和已有的种子。');
      g.seeds[id]=count(g,id)-1;
      g.plots[i]={crop:id,progress:0,lastCare:-1};
      return done(s,g,'已种下'+c.name+'，这旬记得照料。');
    }
    if(!p)return fail('这畦还没种东西。');
    const c=good(p.crop),ripe=p.progress>=c.turns;
    if(action==='tend'){
      if(ripe||p.lastCare===now)return fail('这畦本旬无需再照料。');
      if(!Number.isFinite(Number(s.energy))||Number(s.energy)<cost)return fail('精力不够。');
      s.energy=Number(s.energy)-cost;
      p.progress++;p.lastCare=now;
      return done(s,g,p.progress===c.turns?c.name+'已经长成，可以采收了。':c.name+'的长势进了一格。');
    }
    if(action!=='harvest'||!ripe)return fail('还没到采收的时候。');
    const meta=c.kind==='食'?kitchenMetaOf(c.item):CRAFT_MATERIALS[c.item];
    if(!craftPushItemTo(s,{name:c.item,count:2,note:'庭院收成',src:'庭院种植',
      mat:true,matKind:c.kind,matTier:meta?.tier||1,matTags:meta?.tags||[],usable:false,pawnable:true}))
      return fail('行囊未能收下，稍后再来采收。');
    g.plots[i]=null;
    return done(s,g,'收得「'+c.item+'」×2，已收入行囊。');
  }
  function tick(s,previousTurn){
    if(!s.courtyardPlanting)return [];
    const now=turn(s),g=garden(s,previousTurn),news=[];
    if(now<=previousTurn||g.checked>=now)return news;
    g.checked=now;
    const order=g.request;
    if(order&&order.arrival<=now&&Number.isSafeInteger(count(g,order.id)+1)){
      g.seeds[order.id]=count(g,order.id)+1;g.request=null;
      news.push({id:'seed',text:'内务府送来'+good(order.id).name+'种子一份，可到庭院播种。'});
    }
    g.plots.forEach((p,i)=>{
      if(!p||p.progress>=good(p.crop).turns||p.lastCare===previousTurn)return;
      if(--p.progress<0){
        g.plots[i]=null;
        news.push({id:'wilt-'+i,text:'庭院'+beds[i]+'的'+good(p.crop).name+'上旬无人照料，已经枯萎。'});
      }
    });
    s.courtyardPlanting=g;
    return news;
  }
  return {garden,request,buy,change,tick,catalog,crops,beds,cost,marketLeft};
})();
