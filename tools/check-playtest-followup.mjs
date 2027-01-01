import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkMobile} from './rules-browser-fixture.mjs';
const source=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')).state:null;
await checkMobile(async({page,width})=>{
  const result=await page.evaluate(save=>{
    for(const key of ['screen-main','chatview','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/言行'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(save?structuredClone(save):buildHeqinOpening());history=[];sceneCtx=null;phase='FOCUS_SELECT';UI.show('#screen-main');
    const from=Object.keys(state.npcs).find(id=>rankTitleOf(state.npcs[id].rank)==='皇后');
    if(!from)throw Error('测试存档缺皇后');
    const p={eventSource:from,narrative:'方姑姑话音刚落，殿外采薇掀帘进来，低声道：“小主，椒房殿来了位嬷嬷，说是奉皇后娘娘的意思，来问一句。”那嬷嬷入殿福身，眉眼不抬。',
      scene:{state:'ongoing',who:from,speakers:[from],where:state.world.residence,parts:[{type:'say',who:from,to:'player',text:'唐贵人安好。皇后娘娘听说近来在议红参炖鸡的事，叫老奴来问一句：这鸡，是打算自己备，还是借正殿的手？'}]},
      hasEvent:true,changes:[],statePatch:{},options:[]};
    Game.openScene(p);
    return {from,who:sceneCtx.who,cast:sceneCtx.cast,envoy:sceneCtx.envoy};
  },source);
  assert.equal(result.who,'椒房殿嬷嬷');
  assert.deepEqual(result.envoy,{from:result.from,who:'椒房殿嬷嬷'});
  assert.ok(!result.cast.includes(result.from));
  assert.equal(await page.locator('#chatAva').getAttribute('aria-label'),'当前发言：椒房殿嬷嬷');
  assert.match(await page.locator('#chatBody').innerText(),/椒房殿嬷嬷/);
  console.log(width,'真实回包形态复现：现场传话人、气泡、标题、实际在场名单一致');
});
