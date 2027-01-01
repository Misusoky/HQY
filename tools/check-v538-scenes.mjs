import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkMobile} from './rules-browser-fixture.mjs';
const save=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')).state:null;
await checkMobile(async({page,width,tap})=>{
  const name=await page.evaluate(save=>{
    for(const key of ['screen-main','chatview','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/言行'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(save?structuredClone(save):buildHeqinOpening());history=[];sceneCtx=null;phase='FOCUS_SELECT';UI.show('#screen-main');
    state.time={era:'熙宁',year:7,month:5,xun:'下旬'};state.energy=100;
    const who=Object.keys(state.npcs).find(id=>id==='裴更衣')||palaceConsortIds(state)[0];
    if(!who)throw Error('无妃嫔测试对象');
    const name=npcLifeName(who,state);
    window.qaName=name;
    routedModelReady=()=>true; configuredApi=()=>({apiKey:'offline',baseUrl:'https://local-rules.test',model:'offline',stream:false});
    Game.handleCallErr=e=>{throw e};
    callModel=async(msg,opts)=>{
      if(opts.expect==='dialogueReview')return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],sceneItemTransfers:[],residenceMove:null});
      if(opts.storyAction==='close')return JSON.stringify({scene:{state:'resolve',who},narrative:name+'敛衽退至门边，你转身出院。',statePatch:{},changes:[]});
      return JSON.stringify({narrative:'',dialogueCheck:'none',scene:{state:'ongoing',who,parts:[{type:'act',who,to:'player',text:'敛衽一礼，退至门边'},{type:'say',who,to:'player',text:'贵人既有事，嫔妾不多搅扰。'}]},changes:[],statePatch:{}});
    };
    const p={hasEvent:true,eventSource:who,narrative:'五月中旬，'+name+'独至门前，先向你见礼。',
      scene:{state:'ongoing',who,speakers:[who],where:state.world.residence,when:'五月中旬·午后',parts:[{type:'say',who,to:'player',text:'贵人安好。'}]},changes:[],options:[],statePatch:{}};
    Game.showIncident(p);
    return name;
  },save);
  assert.match(await page.locator('#incBody').innerText(),/五月下旬/);
  assert.doesNotMatch(await page.locator('#incBody').innerText(),/五月中旬/);
  await tap('#incidentModal.on button:has-text("前往应对")');
  assert.doesNotMatch(await page.locator('#chatBody').innerText(),/五月中旬/);
  assert.match(await page.locator('#chatBody').innerText(),/独至门前/);
  await page.locator('#chatInput').fill('近日还好，今日有些忙，便不多留你了。');
  await tap('#chatDraft .go');
  await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!lastRequest?.busy);
  assert.match(await page.locator('#chatBody').innerText(),/敛衽一礼，退至门边/);
  await tap('#chatEnd');await tap('#chatEnd');await page.locator('#chatOpts button:text-is("继续")').waitFor();
  const body=await page.locator('#chatBody').innerText();
  assert.match(body,/你转身出院/);
  assert.equal((body.match(/退至门边/g)||[]).length,1);
  assert.ok(!body.includes(name+'敛衽退至门边'));
  console.log(width,'当前旬次题头与聊天一致，离场动作只出现一次，新离场动作保留');
});
