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
test('宫谱沿用行囊分栏，后宫分列妃嫔和其他宫人，排除本宫宫人及未入皇嗣册者',()=>{
  const run=fixture();
  run(`state.servantIds=['晴影'];
    state.npcs.晴影={name:'晴影',realName:'晴儿',rank:'宫女',known:true,servant:{role:'maid',job:'守门',loyalty:75}};
    state.npcs.已遣者={name:'已遣者',rank:'宫女',known:true,servant:{role:'maid',status:'已遣出'}};
    state.npcs.林太医={name:'林太医',rank:'太医',known:true};
    state.npcs.唐侍卫={name:'唐侍卫',rank:'侍卫',known:true};
    state.npcs.宁安公主={name:'宁安公主',rank:'皇嗣',known:true};
    state.npcs.高全={name:'高全',rank:'太监总管',known:true};
    state.npcs.皇帝={name:'皇帝',realName:'李衍',rank:'皇帝',known:true};
    state.npcs.太后={name:'太后',rank:'太后',known:true};
    state.relationships.晴儿={value:60};state.relationships.李衍={type:'宠爱',value:25};
    state.world.emperor={name:'李衍'}; state.world.residence='含凉殿侧殿'; state.location='御花园';`);
  const people=run('UI.sheetRegistry()');
  assert.match(people,/class="sheet-split gongpu-split"[^]*class="sheet-snav bag-nav"[^]*>后宫<[^]*gongpu-home-name">含凉殿<[^]*gongpu-home-wing">侧殿<[^]*>派系<[^]*>家族<[^]*class="sheet-spane"/);
  assert.doesNotMatch(people,/晴影|晴儿|已遣者|宁安公主/);
  assert.match(people,/皇帝与太后[^]*妃嫔[^]*其他宫人[^]*高全/);
  const staff=people.match(/<summary>其他宫人[^]*?<\/details>/)[0];
  assert.doesNotMatch(people.replace(staff,''),/林太医|唐侍卫|高全/);
  assert.doesNotMatch(staff,/闻人霜|吴绫|晴影|晴儿|已遣者|宁安公主/);
  for(const name of ['林太医','唐侍卫','高全']){
    assert.equal(staff.split("UI.goSheet('NPC详情','"+name+"')").length-1,1);
  }
  assert.equal((people.match(/UI.goSheet\('NPC详情','皇帝'\)/g)||[]).length,1);
  const household=run("gongpuPane='宫人'; UI.sheetRegistry()");
  assert.match(household,/aria-pressed="true"[^>]*>[^]*gongpu-home-name">含凉殿<[^]*宫人详情[^]*晴影[^]*守门/);
  assert.doesNotMatch(household,/高全|已遣者|林太医|唐侍卫|宁安公主/);
  assert.match(run("state.world.residence='延福宫正殿'; UI.sheetRegistry()"),/gongpu-home-name">延福宫<[^]*gongpu-home-wing">正殿</);
  assert.match(run("state.world.residence='披香殿配殿'; UI.sheetRegistry()"),/gongpu-home-name">披香殿<[^]*gongpu-home-wing">配殿</);
  assert.match(run("state.world.residence='含凉殿'; UI.sheetRegistry()"),/gongpu-home-name">含凉殿<\/span><\/button>/);
  assert.match(run("gongpuPane='派系'; UI.sheetRegistry()"),/派系规则/);
  assert.match(run("gongpuPane='家族'; UI.sheetRegistry()"),/尚无家录/);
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
