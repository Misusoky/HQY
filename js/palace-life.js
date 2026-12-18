/* 人物演绎。请求时只挑本轮当事人的材料；模型回来的短戏永远不能作为通用存档补丁。 */
const PalaceLife=(()=>{
  const now=()=>Number(state.turn)||0;
  const bounded=v=>Math.max(0,Math.min(100,Math.round(v)));
  const clip=(v,n=56)=>typeof v==='string'?v.trim().slice(0,n):'';
  const prior=(n,limit=2)=>(Array.isArray(n.memories)?n.memories:[]).slice(-limit).map(m=>clip(m?.text)).filter(Boolean);
  const closed=id=>(state.dialogueTaskClosed||[]).filter(x=>x?.npc===id).slice(-3).map(x=>clip(x.topic)).filter(Boolean);
  function weather(){
    if(courtCrisisActive(state))return '重案未结，公开出面容易惹人猜忌，未涉案的人不知案情';
    if(state.emperor?.absence)return '圣驾不在宫中，不得安排御前相见或当面请旨';
    if((state.npcLife?.rivalCase?.stage)==='rivalry')return '女学起争执，站队须留余地';
    return '';
  }
  function relation(a,b){
    const x=state.npcs[a],y=state.npcs[b],m=x.lifeArc?.dealings?.[b]||{};
    const ties=Number(x.lifeArc?.ties?.[b]??y.lifeArc?.ties?.[a])||0;
    const ally=x.faction&&y.faction?x.faction===y.faction?1:-1:0;
    const rankGap=rankScoreOf(y.rank)-rankScoreOf(x.rank);
    return {交情:ties,信任:bounded(45+ties+(m.trust||0)),
      忌惮:bounded((Number(y.fear)||0)*.45+Math.max(0,rankGap)*3-Math.min(0,ties)),
      妒意:bounded(Math.max(0,(Number(y.favor)||0)-(Number(x.favor)||0))*.65+(m.envy||0)),
      欠情:m.debt||0,利害相合:bounded(50+ally*20+ties/2+(m.coop||0)),
      上次交集:m.last||undefined};
  }
  // 交情复用原暗流双向账。信任和欠情按实际协作、分功分别记在各自名下。
  function remember(a,b,good,reason,creditA=false,creditB=false){
    const office=state.npcs[a].lifeArc??={};
    const map=office.dealings??={};
    const m=map[b]??={trust:0,debt:0,envy:0,coop:0};
    m.trust=Math.max(-30,Math.min(30,m.trust+(good?4:-6)));
    m.debt=bounded(m.debt+(creditA&&good?6:good?2:-1));
    m.envy=bounded(m.envy+(!creditA&&creditB?12:good?-3:0));
    m.coop=Math.max(-20,Math.min(20,m.coop+(good?4:-3)));
    m.last=clip(reason,48);
  }
  function person(id,privateLife=false){
    const n=state.npcs[id],a=n.lifeArc||{},sv=n.servant;
    const traits=normalizePersona(npcTraits(n)).slice(0,2);
    const actual=traits.length?traits:SERVANT_LIB.find(e=>e.id===sv?.poolId)?.traits||[];
    const manner=PERSONA_ACT[actual[0]];
    const mood=a.mood&&now()-a.mood.turn<=5?a.mood.text:undefined;
    return {称呼:sv?n.name||id:npcLifeName(id),身份:sv?SERVANT_ROLE_LABEL[sv.role]:courtLabel(n.rank,id),
      性情:actual,说话:sv?.voice||manner?.voice,做法:manner?.act,忌讳:sv?.fear||manner?.trigger,
      出身:clip(sv?.origin||n.profile?.biography?.find(x=>/^出身|选秀.*出身/.test(x?.text||''))?.text,36)||undefined,
      差事:sv?servantJobLabel(sv):a.office,派系:n.faction||undefined,
      长愿:clip(sv?.want||n.hidden?.当前目标||state.npcGoalCards?.[id]||a.aspiration,44)||undefined,
      眼下:privateLife?clip(a.next||a.goal||a.observed,42)||undefined:undefined,
      心绪:mood||sv?.mood||undefined,待主控:sv?'好感'+servantAffinity(id)+'，'+servantTier(servantEffectiveLoyalty(id)):
        relTier(id).label,与主控旧事:sv?prior(n):undefined};
  }
  function freeLife(id){
    const n=state.npcs[id],a=n.lifeArc||{};
    const involved=[...new Set([...(a.others||[]),...Object.keys(a.dealings||{}).reverse(),...Object.keys(a.ties||{})])];
    return {本人:person(id,true),旧交:involved.filter(b=>b!==id&&eligible(b)).slice(0,2)
      .map(b=>[b,relation(id,b)]),近来:typeof ConsortBonds!=='undefined'?ConsortBonds.recall(id):undefined};
  }
  function eligible(id){
    const n=state.npcs?.[id];
    return !!n&&npcLifeEligible(id,n)&&!npcLifeRestricted(n);
  }
  function dialogue(id){
    const n=state.npcs?.[id];
    if(!n||npcStoryExit(state,id)||(!n.servant&&!isConsortNpc(id,n)))return;
    const a=n.lifeArc||{};
    const p=person(id,true);
    return {宫中:weather()||undefined,长愿:p.长愿,眼下:p.眼下,语气:p.说话,做法:p.做法,心绪:p.心绪,
      共同经历:prior(n),已兑现:closed(id),旧交: Object.keys(a.dealings||{}).filter(eligible).slice(-2).map(b=>[npcLifeName(b),relation(id,b)]),
      分寸:'只作本人扮演依据。别人私事、玩家的打听和未公开的暗流不可当成自己知道。由性情决定说多少，不直报数值，物件和约定已交付的不重演。'};
  }
  const restricted=/晋封|降位|册封|赐死|处死|废黜|禁足|罚俸|下旨|圣旨|有孕|怀孕|小产|身亡|薨逝|驾崩|侍寝|毒杀|收买|密探|眼线|系统|好感|积分|精力|主控|扮演|AI\b|statePatch|[{}<>]/i;
  const intimacy=/旧怨一笔勾销|从此再无芥蒂|和好如初|冰释前嫌|无话不谈|情同姐妹|尽释前嫌|生死之交|毫无保留|最信任/;
  const secret=/心想|心里盘算|心中暗|心底|暗自|内心|密谋|私下交易|真实意图|悄悄得知|不为人知/;
  // 长秘密即使没逐字念完，照抄连续一段也算泄露。忽略标点和空格。
  function repeatsSecret(text,value){
    const clean=s=>String(s||'').replace(/[\p{P}\s]/gu,'');
    const clue=clean(value),said=clean(text);
    if(clue.length<6)return false;
    if(clue.length<=10)return said.includes(clue);
    for(let i=0;i<=clue.length-10;i++)if(said.includes(clue.slice(i,i+10)))return true;
    return false;
  }
  function leaked(text){
    if(!text)return false;
    if(storyExitText(text,storyExitAliases(state)))return true;
    return (state.secrets||[]).some(x=>repeatsSecret(text,x?.text))||
      servantRows().some(({sv})=>repeatsSecret(text,sv.secret));
  }
  function namedOutsider(text,allowed){
    return Object.entries(state.npcs||{}).some(([id,n])=>!allowed.includes(id)&&
      [id,n?.name,n?.realName].some(x=>typeof x==='string'&&x.length>1&&text.includes(x)));
  }
  function lifeIssue(row){
    const id=row?.npc;
    if(!eligible(id))return '当事人已不便出面';
    const others=Array.isArray(row.others)?row.others:[];
    if(others.length>2||others.some(b=>typeof b!=='string'||b===id||!eligible(b)))return '同场人必须是仍能出面的在册妃嫔';
    const shown=[row.observed,row.meeting].join(' '),text=[row.goal,row.fact,row.next,row.basis,shown].join(' ');
    if(leaked(text)||secret.test(shown))return '见闻只写看得见的行为，不泄露心思、秘密或退场者';
    if(restricted.test(text)||namedOutsider(text,[id,...others]))return '不预断处分、位份或生死，不安排名单以外的人行动';
    if(['交好','结怨'].includes(row.effect)&&!others.includes(row.with))return '须写双方实际接触，with 必须在 others 内';
    if(['交好','结怨'].includes(row.effect)){
      const b=row.with,n=state.npcs[b];
      if(![b,npcLifeName(b),n.realName,n.name].some(x=>x&&String(row.fact).includes(x)))return '交情变化须在事实中写明和谁发生了往来';
    }
    if(others.some(b=>relation(id,b).交情<=-8)&&intimacy.test(text))return '积怨未解，只能因具体利益有限让步';
    if(others.some(b=>rankScoreOf(state.npcs[b].rank)>rankScoreOf(state.npcs[id].rank)&&
        ['命令','训斥','责罚','勒令'].some(v=>String(row.fact).includes(v+b))))return '不可越级号令';
    if(row.effect==='交好'&&relation(id,row.with).交情<=-8&&
       !/为|因|借|免|保|换|欠|谢|救|歉|解围|相助|补救|作证|让步|说情|赠|护|协力|相帮/.test(row.fact))return '宿敌合作须交代具体缘故';
    if(row.effect==='交好'&&/未见|没见|未接触|未曾谋面|互不理睬|从未说过话/.test(row.fact))return '没有实际往来不可增进交情';
    return '';
  }
  function sceneIssue(id,parts){
    const n=state.npcs?.[id];
    if(!n||(!isConsortNpc(id,n)&&!n.servant))return '';
    const lines=parts.filter(x=>x.type==='say'&&(!x.who||canonicalSceneWho(x.who)===id)).map(x=>x.text||'');
    const said=lines.join(' ');
    if(!said)return '';
    if(n.servant&&/本宫命你|哀家吩咐|朕命|本宫赏你/.test(said))return '宫人僭越身份，按本人职分回话';
    for(const other of Object.keys(n.lifeArc?.ties||{})){
      if(!eligible(other)||relation(id,other).交情>-8)continue;
      if(lines.some(line=>line.includes(npcLifeName(other))&&intimacy.test(line)&&!/若|倘|怎|岂|难道|不曾|并非|[？?]/.test(line)))
        return '两人仍有积怨，不可编造和解或交心';
    }
    for(const it of state.inventory||[]){
      if(it?.src!==npcLifeName(id)+'赠'||it.note!=='应先前约定送来。'||!it.name)continue;
      if(lines.some(line=>line.includes(it.name)&&/上回|先前|前次/.test(line)&&/还没送|尚未送|还未送|还没给/.test(line)))return '先前应约的物品已送达，不再写成欠着';
    }
    for(const sec of state.secrets||[]){
      // learned 只代表主控知道，used 才表示事情已被抖出。
      if(!sec||sec.who===id||sec.used)continue;
      if(repeatsSecret(said,sec.text))return '未揭的旁人秘密不能当作此人亲历';
    }
    if(servantRows().some(x=>x.id!==id&&repeatsSecret(said,x.sv.secret)))return '不能代旁人讲出宫人私事';
    return '';
  }
  const direction='【人物行事】长愿贯穿不同小事。先想清此刻为何找此人、有什么把握和代价，再写当事人的实际行动。性情落实到措辞和手段。交情负值为有隙；忌惮、信任、妒意、欠情和共同利益可并存。不得照念内情、字段与数值。积怨者因共同利害才可暂时联手，不能突然交心。尊卑有序，低位不可号令高位。各人只知道自己亲历或确实被告知的事。人物资料仅供揣摩，不能让旁人知道其私愿或转述别场内容。';
  function cardForPair(r,kind){
    const B=ConsortBonds,s=B.story(r),d=B.act(r),step=r.steps.at(-1);
    const open=kind==='open',reunion=kind==='again';
    const entry={场合:open?'开场':reunion?'再会':'收场',题:s.title,缘起:s.aim,
      甲:person(r.a),乙:person(r.b),甲对乙:relation(r.a,r.b),乙对甲:relation(r.b,r.a),
      前情:open?r.steps.at(-2)?.text?.slice(0,80):B.scene(r).slice(0,145),
      事实:open?B.scene(r):reunion?r.reunion.text:step.text,
      原委:!open&&!reunion?B.fill(r,d.clues[step.truth]):undefined,
      办法:open?d.choices:undefined,主控提议:!open&&step.choice!=null?d.choices[step.choice]:undefined,
      自主决定:!open&&step.choice==null&&step.plan!=null?d.choices[step.plan]:undefined,
      结果:open?undefined:step.good?'这一步办成':'这一步没办成',收束:r.end};
    return entry;
  }
  function pending(){
    const jobs=[],book=state.consortBonds;
    const ids=book&&typeof ConsortBonds!=='undefined'?ConsortBonds.roster():[];
    function pair(r,kind){
      if(!r||r.interrupted||!ids.includes(r.a)||!ids.includes(r.b))return;
      const step=r.steps.at(-1),target=kind==='again'?r.reunion:step;
      const field=kind==='open'?'openingPlay':'afterPlay';
      if(!target||target[field]||kind==='open'&&(step.end||step.choice!=null))return;
      const suffix=kind==='again'?'再会/'+r.start:r.start+'/'+r.steps.length;
      const news=state.npcLife?.news?.find(x=>x.kind==='往来/'+suffix&&x.who===r.a&&x.related===r.b);
      if(!news)return;
      jobs.push({kind,r,step,news,target,field,cast:[r.a,r.b],data:cardForPair(r,kind)});
    }
    if(book){
      const r=book.current,step=r?.steps.at(-1),last=book.past.at(-1);
      if(step?.due===now()+2)pair(r,'open');
      if(step?.end&&step.due===now())pair(r,'close');
      if(last?.again===now()+6)pair(last,'close');
      if(last?.again===now()&&last.reunion)pair(last,'again');
    }
    for(const {id,n,sv} of servantRows()){
      if(jobs.length>=4)break;
      const w=sv.wish,t=servantTale(sv);
      if(!w||!t||w.closed||w.echo||w.due>now()||npcStoryExit(state,id,n))continue;
      jobs.push({kind:'wish',target:w,field:'echo',cast:[id],data:{场合:'宫人向主控回话',题:t.title,
        甲:person(id),主控选择:servantWishPath(t,w),事实:w.path==='own'?t.own:t.helped}});
    }
    return jobs;
  }
  function inspect(job,row){
    const fields=job.kind==='wish'?['act','say']:['act','say','reply'];
    if(!row||fields.some(f=>typeof row[f]!=='string'||row[f].trim().length<2||row[f].length>45))return '动作、本人原话或对方回应缺失或过长';
    if(job.kind==='open'&&![0,1].includes(row.plan))return '开场必须选一个待办的办法编号';
    const text=fields.map(f=>row[f]).join('');
    if(restricted.test(text)||leaked(text)||secret.test(text)||namedOutsider(text,job.cast)||
       /[「」“”\n]|[甲乙][道说答：:]|陛下|圣上|皇上|皇帝|太后|密信|密诏|私通|已故|死人|转世|穿越|赏银|扣银|银子|[一二三四五六七八九十\d]+两|[赠赐]给|已交付|已经归还/.test(text))return '只写当事人的动作和言辞，不增旁人、秘密、授受或裁决';
    if(job.kind==='wish'){
      if(/本宫|臣妾|朕|哀家|你给我|你必须/.test(text))return '宫人对主控须守身份';
    }else{
      const rel=job.data.甲对乙;
      if(/朕|哀家|奴婢|奴才/.test(text))return '妃嫔不能冒称帝后或宫人';
      if(rel.交情<0&&intimacy.test(text))return '有宿怨，不可突然交心';
      const [a,b]=job.cast.map(id=>rankScoreOf(state.npcs[id]?.rank));
      const low=a<b?row.say:a>b?row.reply:'';
      if(/本宫命|你必须|给我跪|命你|罚你|不许你|听我号令/.test(low))return '低位不可命令高位';
      if(job.kind==='open'&&/办成了|尘埃落定|大功告成|一功|已经选定|就这么定了/.test(text))return '开场不可预结成败';
      if(job.kind==='close'&&(!job.step.good?/办成了|大功告成|圆满|终于成了/:/办砸了|全毁了|没办成/).test(text))return '言行须符合本折已定成败';
    }
    // 至少落在这件事的一个物件或行动上，拒收任意人物通用的空话。
    const facts=[job.data.题,job.data.事实,job.data.缘起,job.data.主控选择,...(job.data.办法||[])].join('');
    const theme={school:/课|字|读|桌|书|笔|墨|教|纸|信|师|班|廊|砚|名册|屏风/,garden:/花|土|枝|根|芽|叶|盆|株|圃|木|园|苗|山茶|嫁接/,song:/弦|乐|曲|琴|声|谱|调|拍|歌|唱|听|师|鼓/,silk:/针|线|裁|缝|布|衣|袖|绣|绸|尺|值夜|交班|护腕/};
    if(job.r&&!theme[job.r.key].test(text))return '本场言行偏题，须紧扣眼前的物件与分歧';
    if(![...text].some(c=>/[\u4e00-\u9fff]/.test(c)&&!'你我他她它着了也有一那这不人的么把上下在是个到来去给说里就再还得都没过为起手'.includes(c)&&facts.includes(c)))return '至少写到一件本场特有的物件或动作';
    return '';
  }
  function render(j,x){
    const action=filterText(x.act).trim().replace(/[，。；]+$/,'');
    const say=filterText(x.say).trim();
    return (j.kind==='wish'?'':npcLifeName(j.r.a))+action+'。「'+say+'」'+
      (j.kind==='wish'?'':npcLifeName(j.r.b)+'回道：「'+filterText(x.reply).trim()+'」');
  }
  function batch(){
    const owner=state,turn=now(),jobs=pending(),kept=new Map();
    const cards=jobs.map((j,i)=>({id:'T'+turn+'-'+i,...j.data}));
    const prompt=!jobs.length?'':'\n'+direction+(weather()?'\n宫中局势：'+weather():'')+
      '\n【分场短戏】各场互不知情。只在 statePatch.lifeScenes 数组中逐场交稿，不进入主线正文、其他回写或 npcLife。按 id 原样写 {id,act,say,reply,plan}。act 为甲的一个可见动作，不写主语。say 为甲亲口一句，reply 为乙的回应，宫人单独回话省略 reply。各项 30 字内纯文本，不加引号、姓名、甲乙、旁白或内心。只用本场物件和已知事实，写出不同语气、利益和应对，不能添人、泄密、发物、许诺任务、改结果或复述题面。开场要让人听出为何肯共事，不能提前解决；仅开场填数字 plan 为无人插手时依性情最可能尝试的办法序号 0 或 1，台词里不宣布选择。收场承接实际提议与得失，宫人依亲疏、职分和主控选择回应。'+JSON.stringify(cards);
    function check(p){
      const scenes=p?.statePatch?.lifeScenes;
      const rows=Array.isArray(scenes)?scenes.slice(0,8):[];
      return jobs.map((j,i)=>{
        const found=rows.filter(x=>x?.id===cards[i].id),row=found[0];
        return {j,row,error:found.length!==1?'缺失或重复编号':inspect(j,row)};
      });
    }
    function review(p){
      if(state!==owner||turn!==now())return '';
      const first=check(p);
      for(const {j,row,error} of first)if(!error)kept.set(j,row);
      const bad=first.map(({error},i)=>error?cards[i].id+' '+error:'').filter(Boolean);
      const free=p?.statePatch?.npcLife;
      if(Array.isArray(free))for(const row of free.slice(0,2)){
        const issue=lifeIssue(row);
        if(issue)bad.push('自由暗流：'+issue);
      }
      return bad.length?'【人物纠偏】'+bad.join('；')+'。按原格式重写完整 JSON，其余有效条目保留。':'';
    }
    function accept(p){
      if(state!==owner||turn!==now())return;
      for(const {j,row:response,error} of check(p)){
        const row=error?kept.get(j):response;
        if(!row||j.target[j.field]||inspect(j,row))continue;
        if(j.kind==='wish'){
          const [id]=j.cast;
          if(servantOf(id)?.wish!==j.target||!servantWishView(id)||j.target.closed)continue;
        }else{
          if(!state.npcLife?.news?.includes(j.news)||!j.cast.every(eligible))continue;
          if(j.kind==='open'){
            if(j.step.end||j.step.choice!=null||state.consortBonds?.current!==j.r)continue;
            j.step.plan=row.plan;
          }
        }
        const line=render(j,row);
        j.target[j.field]=line;
        if(j.news)j.news.text+=' '+line;
      }
    }
    return {prompt,review,accept,count:jobs.length};
  }
  return {batch,dialogue,relation,remember,lifeIssue,sceneIssue,freeLife,direction,weather};
})();
