import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './life-scroll-fixture.mjs';

test('按证据标明同盟决裂、交还掌宴与人情旧账，不代替原始结算',()=>{
  const {s,D,peer,advance,offer,perform,me}=fixture();
  const n=peer(70);n.faction='东篱';n.fear=70;
  s.protagonist.attributes.忌惮=70;
  s.factions=[{name:'东篱',leader:s.protagonist.name,player:true,members:['赵妃'],attitude:'盟友'}];
  const split=offer('split');perform(split,1);perform(split,0);
  assert.equal(s.factions[0].members.length,0);
  assert.equal(s.relationships.赵妃.value,52);
  advance(3);
  const record={name:'中秋宴',serial:110,lead:'赵妃',host:me,credit:[me,'赵妃']};
  s.feastOffice={holder:me,last:record};
  const feast=offer('feast');perform(feast,1);perform(feast,1);
  assert.notEqual(s.feastOffice.holder,me);assert.deepEqual(record.credit,[me,'赵妃']);
  advance(3);
  s.dialogueReceipts=[{npc:'赵妃',kind:'silver',text:'收下五两',amount:5,turn:s.turn,stage:'done'}];
  const receipt=offer('receipt');perform(receipt);perform(receipt);
  assert.equal(s.protagonist.silver,21);assert.equal(s.dialogueReceipts.length,1);
  assert.equal(D.open(s,receipt),null);
});

test('绘卷沿用同一套实录核对，收款人与授权必须吻合，复核不重复扣款',()=>{
  const {s,env,offer,peer,D,perform}=fixture();peer();
  const r=offer('gate'),ctx={who:r.who,cast:[r.who],destiny:D.open(s,r)};
  const rows=[{type:'player',text:'这五两还给你。',listener:r.who},{type:'act',who:r.who,text:'点清银钱，收好荷包。'}];
  const fact={kind:'silver',payer:'player',target:r.who,basis:'L1',line:'L2',stage:'done',authorized:true,handed:true,gift:false,amount:5};
  function apply(override={}){
    const p={dialogueFacts:[{...fact,...override}]};
    env.bindDialogueEvidence(p,rows);
    return env.settleDialogueFacts(s,p,ctx,rows);
  }
  assert.equal(apply({target:'皇帝'}).length,0);
  assert.equal(apply({npc:'皇帝'}).length,0);
  assert.equal(apply({handed:false}).length,0);
  assert.equal(apply({effective:false}).length,0);
  rows[0].listener='皇帝';assert.equal(apply().length,0);
  rows[0].listener=r.who;
  assert.equal(s.protagonist.silver,21);
  assert.equal(apply().length,1);
  assert.equal(s.protagonist.silver,16);
  assert.equal(apply({fresh:true,amount:4}).length,0);
  perform(r);perform(r);
  assert.equal(s.protagonist.silver,16);
  assert.equal(s.dialogueReceipts.length,1);
  assert.ok(s.npcs.赵妃.memories.some(m=>m.text===s.dialogueReceipts[0].text));
});

test('绘卷与宫务共用委托单，续场可改期和撤回，拒收旁人复命与过期证词',()=>{
  const {s,env,D,peer,offer}=fixture();peer();
  const r=offer('gate'),ctx={who:r.who,destiny:D.open(s,r),cast:[r.who]};
  const rows=[{type:'player',listener:r.who,text:'烦你问问何日修门。'},{type:'say',who:r.who,text:'我去问，两旬后告诉你。'}];
  const commit=(c,v,lines)=>{
    const entries=env.dialogueTaskEntries(s,c);
    const p={taskUpdates:[v]};
    env.bindDialogueEvidence(p,lines);
    return env.settleDialogueTasks(s,p,entries,lines,c,{fullReview:true});
  };
  const v={op:'add',actor:'npc',basis:'L1',line:'L2',stage:'promised',effective:true,topic:'问清修门日期',wait:2,part:1};
  assert.equal(commit(ctx,v,rows).length,1);
  assert.equal(commit(ctx,v,rows).length,0);
  const item=s.pending[0];
  assert.equal(item.dialogueTask.npc,r.who);
  assert.equal(item.work.due,s.turn+2);
  const next={who:r.who,cast:[r.who]};
  const change={id:'T1',op:'update',stage:'rescheduled',wait:4,basis:'L1',line:'L2'};
  const authorization={type:'player',listener:r.who,text:'准你改到四旬以后。'};
  const confirmation={type:'say',who:r.who,text:'四旬之后再给你答复。'};
  assert.equal(commit(next,change,[authorization,{type:'say',who:'皇帝',text:'改四旬。'}]).length,0);
  assert.equal(commit(next,change,[{...authorization,listener:'皇帝'},confirmation]).length,0);
  assert.equal(commit(next,{...change,basis:null},[authorization,confirmation]).length,0);
  assert.equal(commit(next,change,[authorization,confirmation]).length,1);
  assert.equal(item.work.due,s.turn+4);
  assert.equal(commit(next,change,[authorization,confirmation]).length,0);
  const resume={who:r.who,cast:[r.who],destiny:D.open(s,r)};
  const cancel={id:'T1',op:'done',result:'failed',stage:'withdrawn',line:'L1'};
  assert.equal(commit(resume,cancel,[{type:'player',listener:'皇帝',text:'不必办了。'}]).length,0);
  assert.equal(commit(resume,cancel,[{type:'player',listener:r.who,text:'不必办了。'}]).length,1);
  assert.equal(s.pending.length,0);
  assert.equal(s.dialogueTaskClosed.at(-1).stage,'withdrawn');
  assert.equal(commit(resume,v,rows).length,0);
});

test('份例联署取自当面议定的人，不能让局外人、涉案人、退系或已故者接手',()=>{
  const {s,peer,env,offer,perform}=fixture();
  const n=peer(52);n.fear=75;n.faction='东篱';
  s.protagonist.attributes.忌惮=75;
  s.factions=[{name:'东篱',leader:s.protagonist.name,player:true,members:['赵妃'],attitude:'盟友'}];
  s.palaceOffice={name:'份例核查',staffing:'自行裁定'};
  const r=offer('joint');perform(r,1);perform(r);
  assert.equal(env.officeCoSigner(s),'');perform(r);
  assert.equal(env.auditAuthority(s),'盟友分担');
  assert.equal(env.officeCoSigner(s),'赵妃');
  assert.equal(env.officeCoSigner(s,{who:'赵明珠'}),'');
  assert.equal(env.officeCoSigner(s,{insider:'赵妃'}),'');
  assert.equal(env.officeCoSigner(s,{who:'皇帝'}),'赵妃');
  n.lifeArc={penaltyUntil:s.turn+1};assert.equal(env.officeCoSigner(s),'');
  delete n.lifeArc;
  for(const change of [{realName:'赵婉'},{rank:'答应'},{dead:true},{known:false}]){
    const copy=JSON.parse(JSON.stringify(s));
    Object.assign(copy.npcs.赵妃,change);
    assert.equal(env.officeCoSigner(copy),'');
  }
  s.relationships.赵妃.value=44;assert.equal(env.officeCoSigner(s),'');
  s.relationships.赵妃.value=45;assert.equal(env.officeCoSigner(s),'赵妃');
  s.factions[0].members=[];assert.equal(env.officeCoSigner(s),'');
  s.factions[0].members=['赵妃'];
  delete s.palaceOffice.partner;
  s.mainLine={id:'fan',destinyBook:{chapters:{3:{facts:{assignment:{who:'赵妃'}}}}}};
  assert.equal(env.officeCoSigner(s),'赵妃');
});

test('未核实的对白在换旬读档后仍不能直接落账，确认一次只推进一场',()=>{
  const {s,D,peer,offer,env}=fixture();peer();
  const r=offer('gate'),d=D.open(s,r),index=1;
  d.c.lines.push({who:'me',text:'先都摘下来吧。',listener:r.who},{who:'npc',name:r.who,text:'也好。'});
  d.c.intent=index;d.c.awaitingReview=true;
  assert.equal(D.decide(s,d,index),null);
  const old=JSON.stringify(s),next=env.state=JSON.parse(old);
  next.turn++;next.time.xun='下旬';
  D.normalize(next);
  const resumed=D.open(next,D.available(next)[0]);
  assert.equal(resumed.reviewFailed,true);
  assert.equal(D.decide(next,resumed,index),null);
  assert.equal(D.decide(s,d,index),null);assert.equal(JSON.stringify(s),old);
  delete resumed.c.awaitingReview;
  assert.equal(D.decide(next,resumed,index),null);
  resumed.c.reviewed=resumed.c.lines.length;
  assert.ok(D.decide(next,resumed,index));assert.equal(D.decide(next,resumed,index),null);
  assert.equal(resumed.r.scenes.length,1);assert.equal(resumed.c.quote,'先都摘下来吧。');
  assert.equal(next.chronicle.length,1);
});
