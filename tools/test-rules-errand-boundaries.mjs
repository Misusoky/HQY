import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function errand(){
  const f=fixture();
  f.run(`cleanStart();state.turn=8;state.energy=80;state.chronicle=[];
    state.inventory=[];state.plots=[];state.schemes=[];
    const list=[['素心','绣房造册'],['元香','核对存料']];
    for(const [id] of list){
      state.npcs[id]={name:id,rank:'宫女',known:true};state.relationships[id]={type:'好感',value:32};
    }
    const [card,other]=state.pending=list.map(([who,t],i)=>({t,id:'errand-8-'+(1+i),work:{who,next:'问清'+t+'一事'}}));
    const q='素心验过绣房花名册，逐页点清，共十二人。',key=pendingKey(card);
    const witness={id:card.id,npc:'素心',status:'done',completionEvidence:q,success:true};
    const changes=()=>[state.energy,state.protagonist.silver,state.protagonist.points,state.inventory.length,
      state.protagonist.constitutionBase,state.relationships.素心.value,state.relationships.元香.value,state.pending.map(x=>x.id)];
    const fees=focusEnergyCost('宫务');
    const reply=(props={},extras={})=>({narrative:q,hasEvent:false,changes:['入账五十两'],todo:['另一单'],
      dossier:[{name:'元香',firstMet:true}],haremNews:'别案已经办成。',
      pendingOutcome:{...witness,...props},taskUpdates:[{op:'done',id:'T1',stage:'done',result:'success',line:'L1',npc:'元香'}],
      statePatch:{protagonist:{silver:80,constitutionBase:89,attributes:{体质:80}},'rankProg.merit':56,
        relationships:{素心:30,元香:1},servantMood:{元香:'寒心'},'inventory.add':[{name:'金钗',count:8}],
        pending:{remove:[{id:other.id,text:other.t,status:'done',evidence:q}]},'emperor.hisState':'赐了你金钗。',log:'领了赏钱。'},
      ...extras});
    const reports=[],errors=[],requests=[],cards=[];
    Object.assign(UI,{hideBusy(){},showBusy(){},closeSheet(){},updateStatusbar(){},flashDeltas(){},
      renderTurnCard(p){cards.push(p)},actResult(...args){reports.push(args)}});
    const bubbles=[];
    Object.assign(Game,{bubble(...args){bubbles.push(args)},maybeIncomingVisit(){return false},_runNpcLife(){},handleCallErr(e){errors.push(e)}});
    Game.applySceneBg=Game.backHome=schedulePalaceNotices=toast=()=>{};
    const answers=[];
    callModel=async(q,o)=>{requests.push(q);const fn=answers.shift();if(!fn)throw Error('不得补发请求');return JSON.stringify(fn())};
    const submit=async (props,extras)=>{
      phase='FOCUS_SELECT';answers.push(()=>reply(props,extras));const req=Game.pendingAction(key);
      await Game.pendingAction(key);await req;
    };`);
  async function send(input){
    await f.run('submit('+input+')');
    if(f.run('errors.length'))throw f.run('errors[0]');
  }
  return {...f,send};
}
const clean=[80,30,100,0,65,32,32,['errand-8-1','errand-8-2']];

test('前往办理 · 个人原单当轮成功只扣原定精力，不能携入别单、传闻、额外赏银、档案或场外关系',async()=>{
  const {run,json,send}=errand();
  await send('{}');
  assert.equal(run('requests.length'),1);
  assert.deepEqual(json('changes()'),[80-run('fees'),30,100,0,65,32,32,['errand-8-2']]);
  assert.equal(run('state.pending[0]===other'),true);
  assert.deepEqual(json('cards.at(-1).changes'),['精力 −20']);
  assert.deepEqual(json('cards.at(-1).dossier'),[]);
  assert.doesNotMatch(run('JSON.stringify([state.lastNode,state.emperor?.hisState,history.at(-1).log])'),/别案|赏钱|金钗/);
  assert.match(run('state.lastNode'),/绣房造册.*办结.*十二人/);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)));state.turn++;phase="FOCUS_SELECT"');
  await run('Game.pendingAction(key)');
  assert.equal(run('requests.length'),1);
});

test('原单、提交凭据、转述不合则不扣不续期，明确未成只办结本单',async()=>{
  const {run,json,send}=errand();
  for(const args of ["{rumor:true}","{verified:false}","{unverified:true}","{wait:0}","{npc:'元香'}","{id:other.id}",
      "{completionEvidence:'共十二人。'}","{},{rumor:true}","{},{verified:false}"]){
    await send(args);
    assert.deepEqual(json('changes()'),clean,args);
    assert.equal(run('card.work.due??null'),null);
    assert.deepEqual(json('cards.at(-1).changes'),[]);
  }
  const fail='绣房不便借出册子，素心空手而回。';
  await send(`{success:false,completionEvidence:'${fail}'},{narrative:'${fail}'}`);
  assert.deepEqual(json('changes()'),[...clean.slice(0,-1),['errand-8-2']]);
  assert.match(run('state.lastNode'),/未成.*空手而回/);
});

test('当面办成可另记亲自回答者的交谈变化，旁人、身份与物品不能一并改写',()=>{
  const {run,json}=errand();
  run(`const act={key,text:card.t,cost:fees};bindPendingWork(act,card);
    sceneCtx={who:'素心',pendingWork:act,lines:[{who:'me',text:'绣房一共几人？',listener:'素心'},{who:'npc',name:'素心',text:q}]};
    const p=reply({line:'L2'},{scene:{state:'resolve',who:'素心'}});
    const raw=reply({line:'L2'},{scene:{state:'resolve',who:'素心'}});
    const unverified=settlementPatch(raw,act,{choice:'剧情应对'});
    reviewedDialoguePayloads.add(p);
    const patch=settlementPatch(p,act,{choice:'剧情应对'});
    applyPatch(patch,castSetOf(p));Game.settlePendingWork(p);Game.settlePendingWork(p);`);
  assert.deepEqual(json('changes()'),[80-run('fees'),30,100,0,65,30,32,['errand-8-2']]);
  assert.equal(run('unverified.relationships'),undefined);
  assert.deepEqual(json('patch.relationships'),{素心:30});
  assert.equal(run('bubbles.filter(x=>x[2]?.includes("精力")).length'),1);
  assert.equal(run('p.haremNews'),undefined);
  assert.equal(run("Object.hasOwn(patch,'inventory.add')"),false);
});

test('普通个人琐事新增、改期、撤销及办结均不准截掉同句条件，或拿听说当交割事实',()=>{
  const {run,json}=errand();
  run(`const title='问清绣房造册',request='我去问绣房',text='你已记下造册一事。';
    const add={title,actor:'player',status:'accepted',next:'问值房',request,evidence:text};
    const submitStory=(delta,narrative=text,props={})=>{
      const p={statePatch:{pending:delta},narrative,...props};
      const patch=settlementPatch(p,null,{opts:{mode:{text:request}}});applyPatch(patch);
    };
    submitStory({add},'若'+text);
    submitStory({add:{...add,unverified:true}});
    submitStory({add},text,{rumor:true});`);
  assert.deepEqual(json('changes()'),clean);
  run(`submitStory({add});const row=state.pending.at(-1),ref={...pendingReference(row),request,evidence:text};
    submitStory({update:{...ref,next:'等回话',wait:2,status:'waiting'}},'倘若'+text);
    submitStory({remove:{...ref,status:'withdrawn'}},'并非'+text);
    submitStory({remove:{...ref,status:'done',rumor:true}})`);
  assert.equal(run('row.t'),run('title'));
  assert.equal(run('state.pending.includes(row)&&!row.work'),true);
  run("submitStory({remove:{...ref,status:'withdrawn'}})");
  assert.deepEqual(json('changes()'),clean);
});
