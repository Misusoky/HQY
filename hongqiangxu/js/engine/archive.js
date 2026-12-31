'use strict';
// 档案只接纳本作的开局参数和有顺序的操作。导入不合并任意游戏状态，不执行档中代码。
// checksum 仅用于识别文件损坏。动作权限、库存、银两、事件阶段由同一组本地规则逐条重算。
const Archive=(()=>{
  const prefix='hqx.offline.1.',format='hongqiangxu/1',slots=6,maxSize=2*1024*1024,maxMoves=64000;
  const transient=new Map();
  let fallback=false,log=[],currentText='',expectedAuto='',running=false;
  const db=()=>{
    try{return globalThis.localStorage}catch{return null}
  };
  if(!db())fallback=true;
  function read(key){
    if(fallback)return transient.get(key)||'';
    try{return db().getItem(prefix+key)||''}catch{
      throw new RuleError('浏览器未允许读取本机存档。');
    }
  }
  function write(key,text){
    if(fallback){transient.set(key,text);return}
    try{db().setItem(prefix+key,text)}catch{
      throw new RuleError('本机空间不足或浏览器禁止存储。这次改动未保存，原进度还在。请先导出存档。');
    }
  }
  function parseItem(key,otherwise={}){
    try{
      const item=JSON.parse(read(key));
      return item&&typeof item==='object'&&!Array.isArray(item)?item:otherwise;
    }catch{return otherwise}
  }
  function settings(value){
    const v=value??parseItem('settings');
    const result={sfx:v.sfx!==false,music:v.music===true,track:BGM_TRACKS.some(t=>t.id===v.track)?v.track:1,
      guides:v.guides!==false,speed:['slow','normal','instant'].includes(v.speed)?v.speed:'normal',large:!!v.large,reduce:!!v.reduce};
    if(value)write('settings',JSON.stringify(result));
    return result;
  }
  function guideMarks(value){
    if(value)write('guides',JSON.stringify({steps:value}));
    const rows=parseItem('guides').steps;
    return Array.isArray(rows)?rows.filter(x=>typeof x==='string'&&x.length<=100).slice(-500):[];
  }
  function catalog(){
    const rows=parseItem('gallery');
    const honors=Object.keys(BADGES).filter(key=>rows.honors?.[key]===true);
    const ends=Object.keys(LifeEndings.routes).filter(k=>rows.ends?.[k]===true);
    return {honors,ends};
  }
  function awards(s){
    const {honors,ends}=catalog();
    const earn=[...new Set([...honors,...Object.keys(s.honors)])],done=[...new Set([...ends,...(s.butterflyEnd?[s.butterflyEnd.id]:[])])];
    if(earn.length===honors.length&&done.length===ends.length)return;
    const flags=keys=>Object.fromEntries(keys.map(k=>[k,true]));
    try{write('gallery',JSON.stringify({honors:flags(earn),ends:flags(done)}))}
    catch{note('本局的成就已存入存档，跨局图鉴暂未写入。')}
  }
  function validArgs(args){
    const atom=x=>typeof x==='boolean'||Number.isSafeInteger(x)&&Math.abs(x)<4294967296||
      typeof x==='string'&&x.length<=120&&!['__proto__','prototype','constructor'].includes(x);
    requireGame(Array.isArray(args)&&args.length<=7&&args.every(x=>atom(x)||Array.isArray(x)&&x.length<=12&&x.every(atom)),'存档操作格式不符。');
  }
  function profileOf(src){
    requireGame(src&&typeof src==='object'&&!Array.isArray(src)&&src.skills&&!Array.isArray(src.skills)&&
      typeof src.skills==='object'&&Object.keys(src).every(k=>['name','family','face','aim','emperor','attributes','skills'].includes(k)),'开局资料不完整。');
    const {name,family,face,aim,emperor,attributes,skills}=src;
    return structuredClone({name,family,face,aim,emperor,attributes,skills});
  }
  function summary(s){
    return {name:s.protagonist.name,rank:LifeEndings.rank(s),time:fmtTime(s.time),rev:s.rev,turn:s.turn,random:s.random,
      at:s.at,story:s.scene?.story||'',cursor:s.scene?.cursor??-1,step:s.scene?.step||'',board:s.mini?.id||0,end:s.butterflyEnd?.id||''};
  }
  function encode(s,moves){
    requireGame(s.game==='红墙序'&&moves.length===s.rev&&moves.length<=maxMoves,'本局操作记录和进度不一致。');
    const body={game:'红墙序',format,seed:s.seed,profile:s.profile,moves,summary:summary(s),storyPackAt:Math.min(s.storyPackAt??0,moves.length),storyPack3At:Math.min(s.storyPack3At??s.storyPackAt??0,moves.length)};
    if(s.numericAt<moves.length)body.numericAt=s.numericAt;
    const data=JSON.stringify({...body,checksum:marketHash(JSON.stringify(body))});
    requireGame(data.length<=maxSize,'本局存档超过本地存储上限。');
    return data;
  }
  function parse(text){
    requireGame(typeof text==='string'&&text.length>0&&text.length<=maxSize,'请选择有效的《红墙序》存档。');
    let body;try{body=JSON.parse(text)}catch{throw new RuleError('存档文件不完整，无法读取。')}
    requireGame(body?.game==='红墙序'&&body.format===format,'这不是当前版本的《红墙序》存档。');
    const {checksum,...fields}=body;
    requireGame(marketHash(JSON.stringify(fields))===checksum,'文件校验未通过，原进度未改动。');
    requireGame(Array.isArray(body.moves)&&body.moves.length<=maxMoves&&body.summary?.rev===body.moves.length&&
      typeof body.summary?.name==='string'&&typeof body.summary?.time==='string'&&typeof body.summary?.rank==='string','存档缺少必要记录。');
    requireGame(fields.storyPackAt==null||Number.isSafeInteger(fields.storyPackAt)&&fields.storyPackAt>=0&&fields.storyPackAt<=fields.moves.length,'剧情版本记录不完整。');
    requireGame(fields.storyPack3At==null||Number.isSafeInteger(fields.storyPack3At)&&fields.storyPack3At>=(fields.storyPackAt??fields.moves.length)&&fields.storyPack3At<=fields.moves.length,'第二批剧情版本记录不完整。');
    return fields;
  }
  function rebuilt(text){
    const old=state,last=phase;
    try{
      const fields=parse(text),moves=fields.moves;
      // Preserve the original event pool for every action recorded before the expansion.
      beginRun(fields.seed,profileOf(fields.profile),fields.storyPackAt??moves.length,fields.storyPack3At??moves.length);
      state.numericAt=owns(fields,"numericAt")?fields.numericAt:moves.length;
      requireGame(Number.isInteger(state.numericAt)&&state.numericAt>=0&&state.numericAt<=moves.length,"数值规则的启用记录有误。");
      for(let i=0;i<moves.length;i++){
        const a=moves[i];
        requireGame(Array.isArray(a)&&a.length>0&&typeof a[0]==='string'&&owns(commands,a[0]),'存档含未知操作。');
        const args=a.slice(1);validArgs(args);
        const before=i>=moves.length-32?seeStats():null;
        dispatch(a[0],args,i);
        if(before&&state.scene){
          const deltas=statChanges(before);
          if(deltas.length)state.scene.deltas=deltas;
        }
      }
      invariant();
      requireGame(JSON.stringify(fields.summary)===JSON.stringify(summary(state)),'这份进度与本版规则不相符，原档已保留。');
      return {session:state,moves};
    }catch(e){
      if(e instanceof RuleError)throw e;
      throw new RuleError('这份进度无法还原，原档已保留。');
    }finally{state=old;phase=last}
  }
  function replace(s,moves,sourceText){
    const data=sourceText??encode(s,moves);
    write('auto',data);
    log=moves;currentText=expectedAuto=data;state=s;phase=s.butterflyEnd?'DREAM_END':'FOCUS_SELECT';runEpoch++;
    awards(s);
    return s;
  }
  function start(seed,profile){
    const old=state,last=phase;
    try{
      beginRun(seed,profileOf(profile));
      invariant();
      return replace(state,[]);
    }catch(e){state=old;phase=last;throw e}
  }
  function resume(data){
    const {session,moves}=rebuilt(data);
    return replace(session,moves,data);
  }
  function play(command,args=[],rev=state?.rev,epoch=runEpoch){
    requireGame(!running&&epoch===runEpoch&&state&&rev===log.length,'这次操作已过期。');
    requireGame(read('auto')===expectedAuto,'另一页已经更新了自动档。请先导出本页进度，再重新读档。');
    validArgs(args);running=true;
    const prev=state,entry=structuredClone([command,...args]);
    try{
      const deltas=perform(command,args,rev,s=>{
        log.push(entry);
        try{
          const data=encode(s,log);
          write('auto',data);currentText=expectedAuto=data;
        }catch(e){log.pop();throw e}
      });
      if(prev.butterflyEnd!==state.butterflyEnd||Object.keys(prev.honors).length!==Object.keys(state.honors).length)awards(state);
      if(state.butterflyEnd)phase='DREAM_END';
      return deltas;
    }finally{running=false}
  }
  const key=n=>n===0?'auto':'slot.'+(bounded(n-1,slots)+1);
  function slot(n){
    const data=read(key(n));if(!data)return null;
    try{return parse(data).summary}catch{return {damaged:true}}
  }
  function save(n){
    requireGame(n>0&&state&&currentText,'请先开局。');
    write(key(n),currentText);
  }
  function load(n){const data=read(key(n));requireGame(data,'此处没有存档。');return resume(data)}
  function exportText(n){
    const data=n==null?currentText:read(key(n));
    requireGame(data,'尚无存档。');parse(data);return data;
  }
  function home(){
    state=null;log=[];currentText='';expectedAuto='';phase='START';runEpoch++;
  }
  return {start,resume,play,home,slot,save,load,exportText,rebuilt,parse,encode,settings,catalog,guideMarks,slots,format,prefix,maxSize,get temporary(){return fallback}};
})();
function loadSettings(){return Archive.settings()}
function saveSettings(s){return Archive.settings(s)}
