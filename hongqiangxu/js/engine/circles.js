'use strict';
// 各宫的正式归属沿用原本的席位、忌惮与位份账。私下互保另记在 PalaceBonds 和 n.allied。
// 宫谱只读本人说过的话、写给玩家的帖子和自己这边的名册。改换门庭须再次当面询问。
const CIRCLE_RULE={ask:5,offer:5,turns:3,cooldown:4,repeat:12,seats:12,foundFear:50,seekFear:65,
  friendly:10,guarded:3,trust:8,imperialWait:3,answerWait:2};
const CourtCircles=(()=>{
  const R=CIRCLE_RULE;
  const own=s=>protagonistFactionOf(s);
  const group=(s,id)=>(s.factions||[]).find(f=>!f.defunct&&factionHasNpc(s,f,id));
  const head=(s,f)=>factionLeaderKey(s,f);
  const seats=(s,f)=>factionSeats(s,f);
  const grade=(s,id)=>factionMemberRank(id,s);
  const active=(s,id)=>inCourt(id,s)&&!npcLifeRestricted(s.npcs[id],s)&&!courtInPeril(id,s);
  const free=(s,id)=>inCourt(id,s)&&s.npcs[id].known&&!residenceIsQueen(s.npcs[id].rank)&&!group(s,id);
  const rule=s=>s.circles;
  const describe=(s,id)=>rule(s).heard[id];
  const first=s=>rule(s).pending||rule(s).invitation;
  const ready=(s,id)=>!courtDetained(s)&&active(s,id);
  function record(s,text,id=''){
    const entries=rule(s).log;
    entries.unshift({text,turn:s.turn,time:fmtTime(s.time),id});
    entries.splice(24);
  }
  function letter(s,id,title,text){
    s.mail.unshift({from:id,time:fmtTime(s.time),title,text});
    s.mail.splice(60);brief(actorName(id,s)+'回了信。'+title+'。',id,'书信');
    npcMemoryAdd(id,'为各宫往来的事回了一封信。');
    record(s,text,id);
  }
  function remember(s,id,source='本人亲述'){
    const f=group(s,id),leader=head(s,f);
    return rule(s).heard[id]={id,source,turn:s.turn,time:fmtTime(s.time),circle:f?.name||'',leader,
      leaderTitle:leader?actorName(leader,s):''};
  }
  function regard(s,f){
    if(!f||f.defunct)return null;
    const lead=head(s,f),list=seats(s,f).filter(id=>id!=='player'&&s.npcs[id]?.met);
    const members=list.filter(id=>id!==lead).map(id=>affinity(id,s));
    const lv=list.includes(lead)?affinity(lead,s):null;
    const avg=members.length?members.reduce((a,b)=>a+b,0)/members.length:null;
    if(lv==null&&avg==null)return null;
    const base=lv==null?avg:avg==null?lv:lv*.6+avg*.4;
    // 只扣除已经查明来人的实际争执。无名传闻不能反推幕后人物。
    const seen=new Set();let loss=0;
    for(const v of [...s.caseArchive,...s.cases.map(c=>c.view)]){
      if(!v?.by||v.target!=='player'||!list.includes(v.by)||seen.has(v.id))continue;
      seen.add(v.id);
      const turn=v.notes?.at(-1)?.turn??v.opened;
      if(Number.isInteger(turn))loss+=s.turn-turn<4?18:s.turn-turn<12?4:0;
    }
    return within(Math.round(base-loss),-100);
  }
  function uniqueName(s){
    const taken=new Set(s.factions.map(f=>f.name));
    const home=residenceParts(s,residenceOf(s,'player'))?.palace;
    const surname=[...s.protagonist.name][0]+'氏一系';
    for(const name of [home&&home+'一系',home&&home+'主位',surname])if(name&&!taken.has(name))return name;
    for(let i=2;;i++)if(!taken.has(surname+i))return surname+i;
  }
  function stand(s,id){
    const lead=grade(s,'player')>=grade(s,id)?'player':id;
    return rankScoreOf((lead==='player'?s.protagonist:s.npcs[id]).rank)>=rankScoreOf('嫔')?lead:'';
  }
  function entry(s,id){
    const h=describe(s,id),me=own(s);
    if(!h)return null;
    if(!me){
      if(h.leader===id)return {key:'join',label:'请她引你加入'+h.circle};
      if(!h.circle&&!residenceIsQueen(s.npcs[id].rank))return {key:'found',label:'提议两人自立一系'};
    }else if(me.player&&h.leader!==id&&h.circle!==me.name&&!residenceIsQueen(s.npcs[id].rank))
      return {key:'bring',label:h.circle?'请她离开'+h.circle+'，改与你共事':'邀她加入'+me.name};
    return null;
  }
  // 玩家看得见的门槛与本人给的说法，可用于界面。席位变化、对方决定留到结算时核查。
  function issue(s,id,k){
    const me=own(s),who=s.npcs[id],old=first(s);
    if(!ready(s,id))return '眼下不宜商量这件事。';
    if(k==='ask')return (s.recent['askCircle/'+id]??-100)>=s.turn?'本旬已问过。':'';
    if(old)return '先等上一封帖子的事有了着落。';
    if(entry(s,id)?.key!==k)return '先当面问清她的意思。';
    if((s.recent['pitchCircle/'+id]??-100)+R.cooldown>s.turn)return '刚谈过，过几旬再提。';
    if(k==='join'&&(residenceIsQueen(s.protagonist.rank)||grade(s,'player')>grade(s,id)))return '位份不可高过领头的人。';
    if(k==='found'){
      if(mlAttr(s,'忌惮')<=R.foundFear)return '你的忌惮须超过五十。';
      if(!stand(s,id))return '至少有一人位至嫔。';
    }
    if(k==='bring'&&(me.members.length>=R.seats||grade(s,'player')<grade(s,id)))return '须有空席，且位份不能低于对方。';
    if(affinity(id,s)<0||who.trust<0)return '彼此有芥蒂，先谈谈旧事吧。';
    return '';
  }
  function current(s,r){
    const id=r.id,f=group(s,id),me=own(s);
    if(!ready(s,id))return false;
    const n=s.npcs[id],mine=grade(s,'player'),his=grade(s,id);
    if(r.key==='join')return !me&&!!f&&f.name===r.from&&head(s,f)===id&&!residenceIsQueen(s.protagonist.rank)&&
      mine<=his&&f.members.length<R.seats;
    if(residenceIsQueen(n.rank))return false;
    if(r.key==='found')return !me&&free(s,id)&&mlAttr(s,'忌惮')>R.foundFear&&stand(s,id)===r.lead;
    if(!me?.player||me.name!==r.into||me.members.length>=R.seats||mine<his)return false;
    if(r.key==='seek')return mine-his>=2&&free(s,id)&&affinity(id,s)>=0;
    return r.key==='bring'&&head(s,f)!==id&&(f?.name||'')===r.from&&me!==f;
  }
  function willing(s,r){
    const {id,key}=r,n=s.npcs[id],f=group(s,id),close=affinity(id,s);
    if(n.trust<0||close<0||n.brokeWord==='player'&&n.trust<R.trust)return false;
    if(key==='seek')return true;
    if(key==='join')return regard(s,f)>=BOND_GATE.factionJoin&&n.trust>=R.trust;
    if(close<BOND_GATE.factionFound||n.trust<R.trust)return false;
    if(key==='bring'&&f){
      const lead=head(s,f),loyal=PalaceBonds.pair(s,id,lead)?.ally||n.motive.honor>=4;
      if(loyal&&(close<BOND_GATE.factionAlliance||n.trust<18))return false;
    }
    return true;
  }
  function request(q,k){
    const s=state,id=q.actor,n=s.npcs[id],b=rule(s);
    requireGame(inCourt(id,s)&&['ask','join','bring','found'].includes(k));
    const why=issue(s,id,k);requireGame(!why,why);
    if(k==='ask'){
      once('askCircle/'+id);spend(R.ask);
      if(affinity(id,s)<R.friendly||n.trust<(n.motive.caution>=4?R.guarded:1))
        return sayBack(q,circleWords(id,'refuse'));
      const h=remember(s,id),kind=h.leader===id?'head':h.circle?'member':'free';
      const answer=circleWords(id,kind,h);
      npcMemoryAdd(id,'你问起她平日常同哪一宫来往。');
      return sayBack(q,answer);
    }
    once('pitchCircle/'+id,R.cooldown);spend(R.offer);
    const h=describe(s,id);
    const r={no:++b.seq,id,key:k,from:h.circle,into:own(s)?.name||'',lead:k==='found'?stand(s,id):id,
      turn:s.turn,due:s.turn+R.answerWait};
    // 说「容我想想」时，旧名册、同系权力和双方的交情均不变。
    b.pending=r;
    npcMemoryAdd(id,'约好过两旬，答复你关于'+circleSubject(r)+'的提议。');
    sayBack(q,'*你提起'+circleSubject(r)+'的事。|'+circleWords(id,'wait')+'|*她约好两旬后回信。');
  }
  function detach(s,f,id){
    f.members=f.members.filter(x=>factionMemberKey(s,x)!==id);
    if(id!=='player')s.npcs[id].faction='';
  }
  function change(s,r){
    const {id,key}=r;
    let f;
    if(key==='found'){
      const me=r.lead==='player';
      f={name:uniqueName(s),leader:r.lead,player:me,members:[me?id:'player'],power:0,
        stance:me?'主和':'观望',goal:'各宫有事彼此照应',attitude:me?'盟友':'拉拢',
        step:'',stepLine:'支线',stepGoal:'',stepNext:'',lastMove:xunSerial(s.time),lastMoveKind:'',notes:[],defunct:false};
      s.factions.push(f);
    }else if(key==='join'){
      f=group(s,id);f.members.push('player');
    }else{
      const before=group(s,id);
      if(before){
        const old=head(s,before);
        detach(s,before,id);
        if(inCourt(old,s)){
          link(id,old,'辞差','改去别宫做事，交还了原来的差事',false);
          npcMemoryAdd(old,actorName(id)+'辞了原先的差事。');
        }
      }
      f=own(s);f.members.push(id);
    }
    s.npcs[id].faction=f.name;
    pruneFactionMembers(f,s);recalcFactionPower(s);
    requireGame(own(s)===f&&factionHasNpc(s,f,id),'名册已经更换，这件事无法办妥。');
    const text=key==='found'?'你与'+actorName(id)+'自立'+f.name+'，由'+(f.player?'你':actorName(id))+'领头。':
      key==='join'?'你加入了'+f.name+'。':actorName(id)+'加入了'+f.name+'。';
    const b=rule(s);b.name=f.name;b.head=head(s,f);
    for(const v of seats(s,f))if(v!=='player')remember(s,v,'同系名册');
    record(s,text,id);chronicleAdd(text,[id]);npcMemoryAdd(id,text);
    note(text);
  }
  function accept(k,no){
    const s=state,b=rule(s),r=b.invitation;
    atPlace('home');
    requireGame(r&&r.no===no&&r.until>=s.turn&&['accept','decline'].includes(k),'这封帖子已经答复或过期了。');
    if(k==='accept'){
      requireGame(current(s,r)&&willing(s,r),'如今双方已不便一起办事了，可以婉拒这封帖子。');
      change(s,r);
    }else{
      const text='你婉辞了'+actorName(r.id)+'的邀约，仍各自办事。';
      record(s,text,r.id);note(text);
    }
    b.pause=s.turn+R.repeat;
    delete b.invitation;
  }
  function resign(name){
    const s=state,f=own(s),b=rule(s);
    atPlace('home');
    requireGame(f&&f.name===name,'这份名册已换过。');
    const text=f.player?'你交还了名册，'+f.name+'散了。':'你辞了'+f.name+'的差事。';
    if(f.player)retireFaction(s,f);
    else detach(s,f,'player');
    b.name='';b.head='';b.pause=s.turn+R.repeat;
    delete b.pending;delete b.invitation;
    recalcFactionPower(s);
    record(s,text);chronicleAdd(text);note(text);sync(s);
  }
  function eligible(s,id){
    const n=s.npcs[id];
    return !!(n?.known&&active(s,id)&&!residenceIsQueen(n.rank)&&
      (s.familyHouse?.sister===id||factionHasNpc(s,own(s),id)));
  }
  function names(s){return consorts(s).filter(id=>eligible(s,id))}
  function presentPeer(q,id){
    const s=state,b=rule(s);
    requireGame(q.actor==='皇帝'&&eligible(s,id)&&!s.emperor?.absence&&!courtDetained(s),'这次不便引荐。');
    requireGame(!b.audience&&s.turn>=b.nextIntro,'御前才提过此事，过几旬再议。');
    once('allyVisit',R.imperialWait);b.nextIntro=s.turn+R.imperialWait;
    const n=s.npcs[id],warm=mlFavor(s)+Math.floor(mlIntimacy(s)/2);
    const granted=warm>=30||warm>=15&&n.favor>=25;
    const name=actorName(id),lines=INTRODUCTION[s.emperorType];
    if(granted)b.audience={id,turn:s.turn,due:s.turn+1};
    const text=granted?'帝应下你的引荐，约下旬见'+name+'。':'帝没有答应召见'+name+'。';
    record(s,text,id);
    sayBack(q,'*你向帝提起'+name+'，请他得空时见一见她。|'+lines[granted?0:1]+(granted?'|*御前约她下旬来见。':''));
  }
  function hearPeer(s,b){
    const r=b.audience;if(!r)return;
    const {id}=r,n=s.npcs[id],name=actorName(id,s);
    const cancelled=!eligible(s,id)||s.emperor?.absence||!activeEmperor(s)||courtDetained(s);
    if(!cancelled&&s.turn<r.due)return;
    delete b.audience;
    const decline=n.trust<0||affinity(id,s)<0;
    let text;
    if(cancelled)text='此前为'+name+'约下的御前相见未能成行。';
    else if(decline)text=name+'辞了这次引荐，没有去养心殿。';
    else{
      const traits=n.profile.traits;
      const guarded=traits.some(k=>['怯懦','清傲','冷淡','淡泊','孤傲'].includes(k));
      const warm=traits.some(k=>['风趣','爽直','机敏','圆滑','温厚','大气'].includes(k));
      const before=n.favor,fear=n.fear;
      const promise=warm&&!guarded||before>=45;
      const again=promise&&before>=30&&!guarded;
      n.favor=within(before+(guarded&&before<45?0:promise?4:2));
      if(again)n.fear=within(fear+2);
      const result=again?'临走时，帝当着随驾宫人的面约她再来。':
        promise?'两人谈得投契，帝多留了她一会儿。':
          guarded&&before<45?'帝只照例问了两句话，她便告退了。':'帝问起她近日在忙些什么。';
      text='帝如约见了'+name+'。'+result;
      const marks=[before===n.favor?'宠爱未变':'宠爱 +'+(n.favor-before)];
      if(fear!==n.fear)marks.push('忌惮 +'+(n.fear-fear));
      text+='（'+marks.join('，')+'）';
      ledger(id,'引荐','player',text);
      npcMemoryAdd(id,'你曾替她在御前引荐。');
      recalcFactionPower(s);
    }
    brief(text,cancelled?'':id,'引荐');record(s,text,id);
  }
  function sync(s){
    const b=rule(s);if(!b)return;
    const f=own(s);
    if(b.name&&(!f||f.name!==b.name||courtInExile(s))){
      if(f&&courtInExile(s)){
        if(f.player)retireFaction(s,f);else detach(s,f,'player');
        recalcFactionPower(s);
      }
      const text='各宫名册已改，你不再留在'+b.name+'。';
      record(s,text);chronicleAdd(text);b.name='';b.head='';
    }
    if(!b.pending&&!b.invitation&&!b.audience)return;
    const r=first(s);
    if(r&&(!current(s,r)||b.invitation&&!willing(s,r))){
      const name=actorName(r.id,s);
      const text=!inCourt(r.id,s)?name+'已不在宫中，原先的约定作罢。':
        npcLifeRestricted(s.npcs[r.id],s)?name+'眼下不方便出面，等她恢复见客再议吧。':
          b.invitation?name+'收回了原先的帖子。':'你和'+name+'商量的事，如今办不成了。';
      delete b.pending;delete b.invitation;
      record(s,text,r.id);brief(text,'','各宫往来');
    }
    if(b.audience&&!eligible(s,b.audience.id))hearPeer(s,b);
  }
  function offer(s,r,fromLetter){
    const b=rule(s),name=actorName(r.id,s);
    b.invitation={...r,until:s.turn+R.turns};
    const text=fromLetter?circleReply(s,r,true):r.key==='seek'?name+'来问，能否到你这一系办事。':
      name+'递来一张帖子，请你加入'+r.from+'。';
    if(fromLetter)letter(s,r.id,'愿意一起办事',text);
    else{record(s,text,r.id);brief(text,r.id,'各宫往来')}
    unlockNpc(r.id,'听说');remember(s,r.id,'来帖');
    s.npcs[r.id].lastFactionOffer=s.turn;b.lastOffered=s.turn;
  }
  function answer(s,b,r){
    delete b.pending;
    if(!willing(s,r)){
      letter(s,r.id,'婉辞了你的提议',circleReply(s,r,false));
      b.pause=s.turn+R.cooldown;return;
    }
    offer(s,r,true);
  }
  function approach(s,b){
    if(b.pause>s.turn||s.turn-b.lastOffered<R.cooldown||courtDetained(s))return;
    const f=own(s),mine=grade(s,'player');
    const can=id=>active(s,id)&&(s.npcs[id].lastFactionOffer??-100)+R.repeat<=s.turn;
    if(f){
      if(!f.player||f.members.length>=R.seats||mlAttr(s,'忌惮')<R.seekFear)return;
      const list=consorts(s).filter(id=>can(id)&&free(s,id)&&mine-grade(s,id)>=2&&affinity(id,s)>=0&&s.npcs[id].trust>=0);
      list.sort((a,b)=>affinity(b,s)-affinity(a,s));
      const id=list[0];
      if(id)offer(s,{key:'seek',id,into:f.name,from:'',no:++b.seq,turn:s.turn},false);
      return;
    }
    for(const item of s.factions){
      const id=head(s,item);
      if(item.defunct||id==='player'||!s.npcs[id]?.met||!can(id))continue;
      const r={id,key:'join',from:item.name,turn:s.turn};
      if(current(s,r)&&willing(s,r)){
        offer(s,{...r,no:++b.seq},false);return;
      }
    }
  }
  function turn(s){
    const b=rule(s);
    sync(s);
    if(b.audience)hearPeer(s,b);
    const r=first(s);
    if(r){
      if(b.pending&&s.turn>=r.due)answer(s,b,r);
      else if(b.invitation&&s.turn>r.until){
        delete b.invitation;
        const text='没等到你的答复，'+actorName(r.id,s)+'已把帖子收了回去。';
        record(s,text,r.id);brief(text,r.id,'各宫往来');
        b.pause=s.turn+R.repeat;
      }
    }else approach(s,b);
  }
  return {request,presentPeer,accept,resign,turn,sync,regard,describe,entry,issue,names,own,group,head,seats};
})();
hooks.init.push(s=>{
  s.circles={heard:{},log:[],seq:0,pause:0,lastOffered:-100,nextIntro:0,name:'',head:''};
});
commands.circleReply=(k,no)=>CourtCircles.accept(k,no);
commands.leaveCircle=name=>CourtCircles.resign(name);
hooks.action.push((s,k)=>{
  if(k==='promote'||k==='move'||k==='office'||k==='circleReply'||(s.circles.invitation||s.circles.audience)&&
    (k==='interact'||k==='choose'||k==='hearing'))CourtCircles.sync(s);
});
