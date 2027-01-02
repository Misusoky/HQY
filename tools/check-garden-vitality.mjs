import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkMobile} from './rules-browser-fixture.mjs';
await checkMobile(async({page,width,tap,inside})=>{
  await page.evaluate(()=>{
    for(const key of ['screen-main','mapview','placeview','chatview','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/言行'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildOpeningWorld({name:'江洄',adult:true,rank:'从五品才人',silver:186,points:240,
      family:'平民：市井人家',origin:'京师',attributes:{体质:68,才华:60,外貌:65},constitutionBase:65,skills:{}}).state);
    state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=72;state.walkCount=0;state.protagonist.attributes.体质=68;
    state.protagonist.constitutionBase=65;
    state.protagonist.silver=186;state.protagonist.points=240;
    syncPregRate(state.protagonist.attributes);
    state.npcs['唐贵嫔']={name:'唐贵嫔',known:true,rank:'正四品贵嫔',lifeArc:{}};
    state.relationships['唐贵嫔']={type:'好感',value:22};state.gardenMeetWhom='唐贵嫔';
    state.plots=[];state.pending=[];state.schemes=[];
    phase='FOCUS_SELECT';history=[];sceneCtx=null;
    routedModelReady=()=>true;configuredApi=()=>({apiKey:'offline',baseUrl:'https://local-rules.test',model:'offline',stream:false});
    callModel=async()=>JSON.stringify({hasEvent:true,narrative:'御花园西边芍药圃旁，唐贵嫔带着两个宫女缓步看花，见你过来，先停了脚。',
      changes:[],statePatch:{},scene:{who:'唐贵嫔',state:'ongoing',where:'御花园芍药圃',when:'午后',
      parts:[{type:'act',who:'唐贵嫔',text:'扶着宫女的手转过身来，朝你微微颔首。'},
        {type:'say',who:'唐贵嫔',text:'江才人也来赏花了？这几日风大，仔细着凉。'}]}});
    UI.show('#screen-main');UI.updateStatusbar();Game.enterPlace('garden');
  });
  await tap('#placeActs button:has-text("闲逛")');
  await page.locator('#incidentModal.on').waitFor();
  assert.match(await page.locator('#incBody').innerText(),/仔细着凉/);
  assert.deepEqual(await page.evaluate(()=>[state.energy,state.walkCount,state.protagonist.attributes.体质,state.protagonist.constitutionBase]),[62,1,68,65]);
  assert.doesNotMatch(await page.locator('#deltas').innerText(),/体质\s*[−-]/);
  await inside('#incidentModal .rm-card');
  await inside('#incidentModal .rm-ops button');
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-incident.png')});
  await tap('#incidentModal.on button:has-text("前往应对")');
  await page.locator('#chatview.on').waitFor();
  assert.deepEqual(await page.evaluate(()=>[state.energy,state.walkCount,state.protagonist.attributes.体质]),[62,1,68]);
  if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-dialogue.png')});
  console.log(width,'闲逛→事件简报→前往应对：只耗10精力，体质不扣，布局未越界');
});
