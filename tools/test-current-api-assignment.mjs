import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,existsSync} from 'node:fs';
const file=path=>new URL('../js/'+path,import.meta.url);
const read=path=>readFileSync(file(path),'utf8');
test('Current interface is an explicit live personal route in both lanes',async()=>{
 const formal=existsSync(file('formal-ink.js'));
 const host=formal?'misusoky.github.io':'dev.hongqiangyin-preview.pages.dev';
 const store=new Map([['hqy_ink_priority','1'],['hqy_dev_ink_on','1'],['hqy_formal_ink_preferred','1'],['hqy_formal_ink_token_v1','a'.repeat(64)]]);
 const ctx=vm.createContext({URL,location:{hostname:host,href:'https://'+host+'/'},
  document:{documentElement:{dataset:{}},addEventListener(){},getElementById(){return null}},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  esc:s=>s,escAttr:s=>s, $:()=>null});
 const run=code=>vm.runInContext(code,ctx);
 run(read('storage.js'));run(read(formal?'formal-ink.js':'trial.js'));
 const game=read('game.js'),ui=read('ui.js');
 run('const Game={'+game.slice(game.indexOf('  async assignApiProfile('),game.indexOf('  saveSettingsFromUI('))+'};');
 const uiStart=ui.indexOf(ui.includes('  apiRouteRows(')?'  apiRouteLabel(':'  paneApiAssignments(');
 run('const UiTest={'+ui.slice(uiStart,ui.indexOf('  paneApi(){',uiStart))+'};');
 run("saveSettings({...loadSettings(),apiKey:'one',baseUrl:'https://primary.invalid/v1',model:'first-model',otherModel:'legacy-model',storyApiProfile:'@ink-songyan',otherApiProfile:'',apiProfiles:[{id:'p',apiKey:'saved',baseUrl:'https://saved.invalid/v1',model:'saved-model'}]})");
 assert.equal(run("configuredApi(loadSettings(),'other').profileId"),'@ink-songyan');
 assert.equal(run("Trial.usesInk(loadSettings(),'other')"),true);
 await run("Game.assignApiProfile('other','@current')");
 assert.equal(run("loadSettings().otherApiProfile"),'@current');
 assert.equal(run("Trial.usesInk(loadSettings(),'other')"),false);
 assert.equal(run("configuredApi(loadSettings(),'other').model"),'first-model');
 assert.equal(run("configuredApi(loadSettings(),'other').apiKey"),'one');
 assert.equal(run("Trial.usesInk(loadSettings(),'story')"),true);
 await run("Game.assignApiProfile('story','@current')");
 assert.equal(run("Trial.usesInk(loadSettings(),'story')"),false);
 assert.equal((run('UiTest.paneApiAssignments?.(true)??UiTest.inkApiRoutingPane()').match(/value="@current" selected>当前接口/g)||[]).length,2);
 run("saveSettings({...loadSettings(),apiKey:'two',baseUrl:'https://new.invalid/v1',model:'second-model'})");
 assert.equal(run("configuredApi(loadSettings(),'story').model"),'second-model');
 assert.equal(run("configuredApi(loadSettings(),'other').baseUrl"),'https://new.invalid/v1');
 await run("Game.assignApiProfile('other','p')");
 assert.equal(run("configuredApi(loadSettings(),'other').model"),'saved-model');
 await run("Game.assignApiProfile('other','@legacy')");
 assert.equal(run("configuredApi(loadSettings(),'other').model"),'legacy-model');
 await run("Game.assignApiProfile('other','')");
 assert.equal(run("configuredApi(loadSettings(),'other').profileId"),'@current');
 assert.equal(run("Trial.usesInk(loadSettings(),'other')"),false);
 await run("Game.assignApiProfile('story','')");
 assert.equal(run("Trial.usesInk(loadSettings(),'story')"),true);
});

test('五个常用接口可保存、持久读取及分别分配；第六个无法覆盖已有入口',()=>{
 const store=new Map(),ctx=vm.createContext({localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{documentElement:{dataset:{}},addEventListener(){},getElementById(){return null}},location:{hostname:'localhost'},console});
 const run=code=>vm.runInContext(code,ctx);
 run(read('storage.js'));
 const game=read('game.js');
 run("let draft,notice;const UI={renderSheet(){}};const toast=t=>notice=t;const Game={apiFields(){return draft},"+game.slice(game.indexOf('  saveApiProfile(){'),game.indexOf('  testApi(lane='))+"};");
 for(let i=1;i<=6;i++)run("draft={baseUrl:'https://api"+i+".invalid/v1',model:'model"+i+"',apiKey:'test-key"+i+"'};Game.saveApiProfile()");
 assert.equal(run('readApiProfiles().length'),5);
 assert.equal(run('readApiProfiles().at(-1).model'),'model5');
 assert.match(run('notice'),/最多5个/);
 run("const list=readApiProfiles();saveSettings({...loadSettings(),storyApiProfile:list[4].id,otherApiProfile:list[3].id})");
 assert.equal(run("configuredApi(loadSettings(),'story').model"),'model5');
 assert.equal(run("configuredApi(loadSettings(),'other').model"),'model4');
 run("draft={baseUrl:'https://api5.invalid/v1',model:'model5',apiKey:'test-key5'};Game.saveApiProfile()");
 assert.equal(run('readApiProfiles().length'),5);
 assert.equal(run('notice'),'已更新常用接口');
});
