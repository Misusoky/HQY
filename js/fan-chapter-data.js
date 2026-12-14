/* 绘卷·翻手为云：开局排角色，台词预写；数值结算仍由 FanScroll 管。 */
const FanChapterData=(()=>{
  const OPENINGS=Object.freeze(['立威','剪羽','立系','清宫','独掌']);
  const npc=(s,id)=>id&&Object.hasOwn(s?.npcs||{},id)?s.npcs[id]:null;
  const aliases=(s,id)=>[id,npc(s,id)?.name,npc(s,id)?.realName].filter(Boolean);
  const ids=s=>Object.keys(s?.npcs||{});
  const byName=(s,name)=>name&&ids(s).find(id=>aliases(s,id).includes(name));
  const score=(s,id)=>rankScoreOf(npc(s,id)?.rank||'');
  const active=(s,id)=>!!npc(s,id)&&mlFanActiveOf(s,id,npc(s,id),aliases(s,id));
  const title=(s,id)=>active(s,id)?((typeof npcLifeName==='function'?npcLifeName(id,s):'')||npc(s,id)?.name||id):'';
  const me=s=>String(s?.protagonist?.name||'');
  const known=(s,id)=>npc(s,id)?.known?1:0;
  const civ=(s,id)=>[npc(s,id)?.profile?.traits,npc(s,id)?.traits,npc(s,id)?.hidden?.真实性情].flat(2).filter(x=>typeof x==='string').join(' ');
  const has=(s,id,re)=>re.test(civ(s,id))?1:0;
  const pref=(s,id,re1,re2)=>has(s,id,re1)-has(s,id,re2);
  const bias=(s,id)=>{const r=s?.relationships?.[id];const v=Number(r?.value??r)||0;return r?.type==='仇恨'?-Math.abs(v):v;};
  const own=s=>new Set([...mlFanOwnSet(s)].map(name=>byName(s,name)).filter(Boolean));
  const pick=(xs,f)=>xs.slice().sort((a,b)=>f(b)-f(a)||(a<b?-1:a>b?1:0))[0]||'';
  function cast(s){
    // 存档的键才是演员 ID；称号和显示名仅供排戏后落字。
    const cai=rankScoreOf('才人'), fei=rankScoreOf('妃'), pin=rankScoreOf('嫔');
    const consorts=palaceConsortIds(s).filter(id=>active(s,id)&&!aliases(s,id).includes(me(s)));
    const holder=occupyingQueen(s),queen=consorts.includes(holder)?holder:'';
    const allies=own(s);
    const mine=rankScoreOf(s?.protagonist?.rank);
    const weak=consorts.filter(id=>id!==queen&&score(s,id)>0&&score(s,id)<=Math.min(cai,Math.max(mine+2,rankScoreOf('更衣'))));
    const beneficiary=pick(weak,id=>9*pref(s,id,/温婉|温厚|柔婉|温和|谨慎|怯|细腻|和善/,/蛮横|骄矜|跋扈|狠厉/)+known(s,id)*3+Math.sign(bias(s,id))*2-Math.abs(score(s,id)-Math.min(mine,cai)));
    const recorded=Array.isArray(s?.factions)&&s.factions.length?s.factions:
      (s?.world?.factionLeaders||[]).map(f=>({...f,members:consorts.filter(id=>npc(s,id)?.faction===f.name)}));
    const factions=recorded.filter(f=>!f.defunct&&!f.player&&!f.supplyChannelLost);
    const people=consorts.filter(id=>id!==queen&&id!==beneficiary&&!allies.has(id)&&score(s,id)>=pin);
    const lead=id=>factions.find(f=>byName(s,f.leader)===id);
    const assistants=id=>(lead(id)?.members||[]).some(n=>{
      const other=byName(s,n);return other&&other!==id&&active(s,other);
    });
    const senior=people.filter(id=>lead(id));
    const firstRival=pick(senior,id=>{
      const f=lead(id);
      // 实际管人是硬门槛；性情只在符合条件的人之间破同档。
      return (assistants(id)?30:0)+(f.attitude==='敌对'?22:f.attitude==='压制'?12:0)
        +10*pref(s,id,/好胜|争强|强势|骄矜|果决|傲|凌厉|锋利/,/淡泊|回避|避世/)
        +score(s,id)*1.5+Math.min(12,(Number(f.power)||0)/10)-(bias(s,id)>=60?8:0);
    });
    const witnesses=consorts.filter(id=>id!==queen&&id!==firstRival&&id!==beneficiary&&score(s,id)>=cai);
    const witness=pick(witnesses,id=>12*pref(s,id,/仗义|爽直|端方|坦率|直爽|谨慎|重情|知礼/,/反复|乐祸|爱告密/)+
      (allies.has(id)?20:0)+(score(s,id)<fei?18:0)+known(s,id)*3+Math.max(-12,Math.min(12,bias(s,id)/5))-Math.abs(score(s,id)-cai));
    return {queen,firstRival,beneficiary,witness};
  }
  const self=s=>typeof consortSelfUp==='function'?consortSelfUp(s?.protagonist?.rank):rankScoreOf(s?.protagonist?.rank)>=rankScoreOf('嫔')?'臣妾':'嫔妾';
  const lower=(s,id)=>active(s,id)&&score(s,id)>=rankScoreOf('嫔')?'本宫':'我';
  const say=(label,speaker,reply,outcome)=>({label,speaker,reply,outcome});
  function line(s,stage,choice,book=s?.mainLine?.fanScroll){
    const c=book?.cast||{},facts=book?.facts||{},page=book?.chapters?.[stage]||{};
    const raw=String(choice||''),[id,who]=raw.split(/:(.+)/);
    const a=title(s,who||c.beneficiary)||'她';
    const witness=title(s,who||facts.stoodWith||c.witness)||'盟友';
    const queen=c.queen&&c.queen===occupyingQueen(s)?title(s,c.queen):'';
    const royal=queen?courtLabel('皇后',c.queen,s):'皇上';
    const prince=(s?.heirs||[]).find(h=>String(h?.id||h?.name||'')===String(c.prince||'')&&h?.name&&h.alive!==false&&!h.dead&&
      (typeof npcStoryExit!=='function'||!npcStoryExit(s,h.name,s.npcs?.[h.name]||h)));
    const child=prince?.name||'皇子';
    const watch=!!prince&&!!facts.watchPrince&&heirAgeOf(prince,s.turn,s)<=8;
    if(stage===1&&who==='vacant'&&id==='support')return say('那把椅子留着。今日席未散，谁也不必替没来的人做主。','值事宫人','是，奴婢把座签搁回去。','席位未撤。');
    if(stage===1&&who==='vacant'&&id==='private')return say('先别搬。替我把空着的那一席也添上茶。','值事宫人','奴婢知道了，茶送来便退下。','宫人没有再撤席。');
    if(stage===1&&id==='support')return say('这把椅子我坐惯了，今日借你坐一坐。茶别撤。',a,'那我就坐一会儿。若还要撤，等我把这盏茶喝了。','她当着众人的面坐下，撤掉的茶重新端了回来。');
    if(stage===1&&id==='private')return say('外头的风大。过来挨我坐，好歹先把袖子烘干。',a,'我只坐这一角，不碍旁人的事。你下次来我屋里，我记得把炭添早些。','她在你身旁留下，没有当众逼上首改口。');
    if(stage===2&&id==='guard')return say('人还是从前那几个。今后谁要换，先请他当面说个缘故。','皇上','把新送来的荐帖撤了。旧人今日就回去当差，不必到处拜谢。','旧人留任，荐帖撤下。');
    if(stage===2&&id==='watch')return say(self(s)+'来照看'+child+'几日。他夜里认得的人，还请留下。','皇上','人可以留下。哪天他住不惯，你来告诉朕，别等旁人先说。','旧人留任，你另外接下了照看皇子的事。');
    if(stage===2&&id==='bond')return say('这批人留下。日后领差误了事，先到'+(self(s)==='臣妾'?'臣妾':'嫔妾')+'这里问。','皇上','那就把你的名字写在前头。到了问责的时候，也照这个次序来。','旧人留任，你把自己的名字署在名册前头。');
    if(stage===3&&id==='stand')return say(witness+'，你要说的事今日尽可以说。我还在这儿坐着。',witness,lower(s,who||c.witness)+'来迟了。前日说好的那几件差事，往后这殿里问起来，算我一份。','她当众坐到你身边，认下与你一道办差。');
    if(stage===3&&id==='soft')return say('旁人都在听。你把愿担的差事写下来，散了我陪你递进去。',witness,'好。别替我多写，我手上接得住几件，今儿就写几件。','她没有在殿上改座，散席后与你一同递了联名帖。');
    if(stage===4&&id==='hear')return say('钥匙可以暂留在这里。'+self(s)+'想先听听，余下的人该怎么办。',royal,'叫她们先在外头候着。今日把话说明白了，再请人进来。','御前的条件当面说开了。');
    if(stage===4&&id==='challenge')return say('领差那天，'+self(s)+'是当着六宫接的钥匙。今日要收，也该当着她们说一声。',royal,queen?'也好。让跟你来的人都进来，这几句话原不用瞒着她们。':'叫人在廊下等，朕把今天的意思一道传出去。','你开口争过，当面听取御前的条件。');
    if(stage===4&&id==='concede')return say(watch?'我应了。往后传话，只劳你替我问他夜里还咳不咳。':'这几个人照你们原先的安排。我领核查的钥匙。',royal,watch?'好。我叫人留意他的咳嗽。钥匙你带走。':'且交给你收着。今日听见的人都在，往后照这话行事。','你掌了核查的差事，也接受了方才说定的条件。');
    if(stage===4&&id==='appeal')return say('请叫'+witness+'进来。这项差事若还须人作保，就请她当面签字。',witness,'纸拿过来吧。只写她一个人的名字，这些日子倒像是我没经手一样。','你与盟友一同署名，核查权归你。');
    if(stage===5&&id==='rules')return say(watch?child+'还住原处。看他的人照旧，哪一日进出，今天就定下来。':'往后各宫谁领差，照这一页办。谁要换人，也到我面前说清楚。','皇上','给各宫各抄一份。朕这里也留一份，往后免得说谁没听见。','六宫照你议定的办法用人，份例核查仍由你掌。');
    if(stage===5&&id==='take')return say(self(s)+'愿把日常用人的差交还。'+child+'若愿意来，许他搬来和'+self(s)+'住。','皇上','去问孩子。他若肯搬，明日就把他的书送过去。','你交出一部分日常用人权，皇子归你抚养。');
    if(stage===5&&id==='share')return say('我手里留核查。这几样日常差事，请肯当众领的人过来，各接一件。','皇上','行。散了席各去办自己的事，往后别都把话递给一个人。','你保留核查，由自己这一系分担日常。');
    if(stage===5&&id==='imperial')return say('日常用人请御前来定。核查的钥匙我收着，哪宫欠了什么，我去问。','皇上','你把核查的本子留好。朕日后要问，直接找你。','日常用人归御前，份例核查仍由你经手。');
    return null;
  }
  return Object.freeze({OPENINGS,cast,line});
})();

