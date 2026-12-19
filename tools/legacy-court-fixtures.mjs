// 内测 286 留档的开案条件。只在旧存档回归中重建初始记录，运行时不加载。
export const legacyOpenings=String.raw`function courtMatch(kind){
  const pool=courtContenders();
  if(pool.length<2)return;
  let best;
  for(const victim of pool)for(const actor of pool){
    if(actor===victim)continue;
    const a=state.npcs[actor],v=state.npcs[victim],favor=Number(v.favor)||0;
    const ties=[courtTie(actor,victim),courtTie(victim,actor)];
    const grudge=Math.max(0,-Math.min(...ties));
    const traits=npcTraits(a).join(''),bold=/好胜|多疑|骄矜|执拗|狠|强势/.test(traits);
    const opposed=a.faction&&v.faction&&a.faction!==v.faction;
    if(!grudge&&(Math.max(...ties)>0||a.faction&&a.faction===v.faction))continue;
    // 协理印牵涉人事任免，无根基、无旧怨的两宫不会平白赌上前程。
    if(kind==='seal'&&!grudge&&!a.lifeArc?.office&&rankScoreOf(a.rank)<rankScoreOf('嫔')&&!bold)continue;
    if(kind==='gate'&&(favor<45||(!grudge&&!opposed&&!(bold&&a.lifeArc?.office))))continue;
    const score=grudge*4+(opposed?24:0)+(bold?18:/温厚|怯懦|淡泊/.test(traits)?-20:0)+
      rankScoreOf(a.rank)+npcFearOf(a,actor)/3+(a.lifeArc?.office?10:0)+favor*(kind==='gate'?3:0.6);
    if(!best||score>best.score)best={actor,victim,score,grudge,opposed};
  }
  if(!best)return;
  const witness=courtConfidant(best.victim,best.actor);
  // 人手少的旧档由掌印女史留档，没有可供私下拜访的经手人。
  return {...best,witness};
}
function openCourtContest(kind,roles){
  const {actor,victim,witness,grudge,opposed}=roles;
  const a=npcLifeName(actor),v=npcLifeName(victim),w=npcLifeName(witness)||'掌印女史';
  const c=courtNewStory(kind,kind==='seal'?'半幅请印书':'三更才开的门',{actor,victim,witness});
  const office=state.npcs[actor].lifeArc?.office;
  const motive=grudge>0?'两人已有旧怨（交情 −'+grudge+'）。':opposed?
    a+'属'+state.npcs[actor].faction+'，'+v+'属'+state.npcs[victim].faction+'。':
    office?a+'正领着'+office+'的差事。':kind==='gate'?v+'屡得召见，能直达御前。':'两宫都想把持六宫的人事任免。';
  changeCourtTie(actor,victim,-10);
  if(kind==='seal'){
    courtBeat(c,'争印',motive+a+'怕宫门和库房的掌事都换成对方的人，便试探'+v+'肯不肯联名请印，想先拿到她的花押。','索取花押',
      '御前要择一宫执协理印。往后从库房到宫门，掌事的去留都凭这一印。'+a+'与'+v+'争了半日，散时却同坐一轿，说好联名请印，请'+w+'作见证。',[actor,victim,witness]);
  }else{
    // 上案当事人平反后才会继续追问疏从何来。若早已示警、失证或换人，不借用未发生的前情。
    const prior=courtCurrents().find(other=>other.kind==='seal'&&other.victim===victim&&other.trail.at(-1)?.title==='失势');
    if(prior)c.origin=prior.id;
    const discovery=prior?v+'洗清了干政罪，却不肯就此罢手。她追查议储疏是怎么送进来的。出入册上，同一面钥牌，竟在同一刻开过东西两道门。':
      '宫门换值，一对出入册，竟有两把钥匙挂着同号的牌子。';
    courtBeat(c,'夺钥',motive+a+'私配副钥，夜传宫中密议给外臣。'+v+'查到重号钥牌，拒绝替她遮掩。若钥牌送到御前，就能顺藤摸出当夜接信的人。','封门夺证',
      discovery+v+'在风口守了半宿，取回钥牌，要带守卫面圣。'+a+'却先告有人夜递密信，请旨封门彻查。',[victim,actor]);
  }
}
// 兼容「旧席无人」的原信、证人和把柄。新起这条旧线须实有女学讲授和争权者。
function openSchoolRivalry(){
  const pool=courtContenders().filter(id=>state.npcs[id].known!==false)
    .sort((a,b)=>rankScoreOf(state.npcs[b].rank)-rankScoreOf(state.npcs[a].rank));
  if(pool.length<4)return false;
  const victim=pool.find(id=>state.npcs[id].lifeArc?.office==='女学讲授'&&!state.npcs[id].child);
  if(!victim)return false;
  const suspect=pool.find(id=>id!==victim&&courtTie(id,victim)<=0&&rankScoreOf(state.npcs[id].rank)>=rankScoreOf('妃'));
  if(!suspect)return false;
  const witnesses=pool.filter(id=>id!==victim&&id!==suspect).slice(0,2);
  const c=courtNewStory('school','旧席无人',{actor:suspect,victim,witness:witnesses[0]});
  const v=npcLifeName(victim),a=npcLifeName(suspect);
  npcLifeBook().rivalCase={stage:'rivalry',victim,suspect,witnesses,due:state.turn+2,story:c.id};
  changeCourtTie(victim,suspect,-12);
  courtBeat(c,'决裂',a+'想把私议储君的信混在女学讲义里送出宫。'+v+'认出笔迹，扣下了信。'+a+'逼她单独赴约。','追索私信',
    v+'在女学讲授时，截下了一封议储的私信。'+a+'追问收信人，两人各自带人离席。'+v+'把原信托给了'+npcLifeName(c.witness)+'。',[victim,suspect,c.witness]);
  c.due=state.turn+2;
  return true;
}

const tickSavedCase=tickCourtRivalCase;
tickCourtRivalCase=()=>{
  const book=npcLifeBook(),turn=state.turn||0;
  if(book.currentTick===turn)return;
  tickSavedCase();
  const list=courtCurrents();
  if(turn<2||courtAftermathActive()||book.rivalCase?.stage==='rivalry'||list.some(c=>c.closed==null||turn-c.closed<2))return;
  if(!list.length&&!book.rivalCase&&turn>=12&&openSchoolRivalry())return;
  const kind=!list.some(c=>c.kind==='seal')?'seal':turn>=9&&!list.some(c=>c.kind==='gate')?'gate':'';
  if(!kind)return;
  const pair=courtMatch(kind);
  if(pair)openCourtContest(kind,pair);
};`;
