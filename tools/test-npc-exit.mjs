import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  const run=code=>vm.runInContext(code,c);
  for(const file of ['content','rules','storage','model','ui','game'])run(readFileSync('js/'+file+'.js','utf8'));
  run(`
    state={turn:8,time:{year:2,month:3,xun:'上旬',era:'绍兴'},world:{},protagonist:{name:'闻人令仪',rank:'皇后'},
      npcs:{王贵妃:{name:'王贵妃',realName:'王玉',rank:'贵妃',dead:true,known:true},
        吴贵妃:{name:'吴贵妃',realName:'吴绫',rank:'贵妃',status:'冷宫幽禁',known:true},
        闻人采女:{name:'闻人采女',realName:'闻人霜',rank:'采女',known:true},
        春桃:{name:'春桃',rank:'宫女',known:true}},
      relationships:{王玉:{note:'此前相识'},吴绫:{},旧答应:{note:'已故'}},plots:[],schemes:[],inventory:[],factions:[],
      chronicle:[{time:'二月下旬',text:'王贵妃身故。'}]};
    phase='FOCUS_SELECT';
  `);
  return run;
}
test('宫谱隐藏已故和旧称，冷宫保留档案标注并排在其余人物之后；旧记录未删',()=>{
  const run=fixture();
  const html=run('UI.sheetNpcs()');
  assert.doesNotMatch(html,/王贵妃|王玉|旧答应/);
  assert.match(html,/闻人霜/);
  assert.match(html,/春桃/);
  assert.match(html,/吴绫.*?冷宫/s);
  assert.ok(html.indexOf('吴绫')>html.indexOf('春桃'));
  assert.doesNotMatch(run("UI.sheetVisit('妃')"),/王玉|吴绫|旧答应/);
  assert.equal(run("state.chronicle[0].text"),'王贵妃身故。');
  assert.equal(run("state.npcs.王贵妃.dead"),true);
});
test('实机原句：截掉已故之人派人传话，不吞仍在场的人后续真实台词和正常选项',()=>{
  const run=fixture();
  run(`const raw={hasEvent:true,narrative:'闻人采女进殿。',scene:{who:'闻人采女',parts:[
    {type:'say',who:'闻人采女',text:'娘娘，我这画想请娘娘替我递到御前。还有一句，我不瞒娘娘：我前儿在女学听差，王贵妃的人来传话，说西偏院往后不必再去。我如今只剩娘娘这一处可站。'},
    {type:'act',who:'吴绫',text:'从屏后站出来。'}
  ]},options:[{text:'请吴绫发话。'},{text:'画先留下。'}],statePatch:{'relationships.王玉.value':40}};
    const parsed=parsePayload(JSON.stringify(raw));
  `);
  assert.equal(run('parsed.hasEvent'),true);
  assert.match(run('parsed.scene.parts[0].text'),/替我递到御前.*只剩娘娘这一处/);
  assert.doesNotMatch(run('JSON.stringify(parsed)'),/王贵妃|王玉|吴绫/);
  assert.equal(run('scenePayloadReplies(parsed)[0].text'),'画先留下。');
  assert.equal(run('parsed.scene.parts.length'),1);
});
test('旧阵营、近日传闻和回合候选不再用退场人物；已排的冷宫暗流作废',()=>{
  const run=fixture();
  run(`state.factions=[{name:'吴贵妃一系',leader:'吴贵妃',members:['闻人采女']}];
    state.schemes=[{id:'cold',stage:'发难',who:'吴绫',fireAt:0}];
    state.plots=[{id:'cold',schemeId:'cold',title:'吴贵妃发难',stage:'进行中'}];
    const view=compactState(state,'同闻人采女说话');
    schemeTick();`);
  assert.equal(run("Boolean(view.npcs.吴贵妃||view.npcs.王贵妃||view.relationships.王玉)"),false);
  assert.equal(run('view.factions.length+view.schemes.length+view.plots.length'),0);
  assert.equal(run("state.plots[0].stage"),'已作废');
  assert.equal(run("spawnScheme(state,'王玉')"),null);
  assert.equal(run("cancelExitedSchemeActor({who:'闻人采女'})"),false);
});
test('主场人物是退场者时整场作废，错误补丁不结算；活着的人提起冷宫地点不等于入冷宫',()=>{
  const run=fixture();
  run(`state.npcs.闻人采女.note='曾去冷宫旁的回廊，近日照常走动';
    const p=parsePayload(JSON.stringify({hasEvent:true,narrative:'吴绫进门。',scene:{who:'吴绫',line:'我今天来找你。'},
    pendingOutcome:{status:'done'},statePatch:{'protagonist.silver':15}}));
  `);
  assert.equal(run('p.hasEvent'),false);
  assert.equal(run('p.scene'),undefined);
  assert.equal(run('p.pendingOutcome'),undefined);
  assert.equal(run('Object.keys(p.statePatch).length'),0);
  assert.equal(run("npcStoryExit(state,'闻人采女')"),'');
});
