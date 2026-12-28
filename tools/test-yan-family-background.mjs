import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=n=>readFileSync('js/'+n+'.js','utf8');
const rules=read('rules'),opening=read('game'),ui=read('ui');
const fn=(src,name,next)=>src.slice(src.indexOf('function '+name+'('),src.indexOf(next,src.indexOf('function '+name+'(')+1));
const preset=vm.runInNewContext(opening.match(/const HEQIN_FAMILY_PRESET=\[[\s\S]*?\]\.join\('\\n'\);/)[0]+' HEQIN_FAMILY_PRESET');
function setup(s){
  const ctx=vm.createContext({state:s,esc:s=>String(s).replace(/</g,'&lt;'),
    heqinSecret:s=>s?.openingRoute?.id==='heqin',prepareHeqinFamily:s=>s.legacyRouteUntouched=true,
    courtDetained:()=>false,cityTripActive:()=>false,
    prepareFamilyPeople:s=>s.checked=true,CR_ORIGINS:['被未婚夫退婚的女子'],
    CR_FAMILIES:[{k:'平民'}],FAMILY_STORIES:[{kin:['母亲','舅父','旧日婚家的媒人']}],FAMILY_OLD_STORY:{kin:['家中长辈']},
    FAMILY_FOLLOWUPS:[],familyMailBlockedFallback:null});
  const from=ui.indexOf('  sheetFamily(visit=false,letterKey){');
  vm.runInContext([fn(rules,'normalizeFamilyBackstory','\nfunction buildOpeningWorld'),
    fn(rules,'isYanPrincessBackground','\nconst FAMILY_MAIL_REQUESTS'),
    fn(rules,'familyInquiryCourier','\nconst FAMILY_SISTER_DRIVES'),
    fn(rules,'familyArrivals','\nfunction prepareFamilyFollowup'),
    fn(rules,'noteFamilyPromotion','\nfunction familyPromotionLetter'),
    fn(rules,'familyLetters','\nfunction familyLetter('),
    fn(rules,'tickFamilyHouse','\n}').concat('\n}'),
    'const UI={'+ui.slice(from,ui.indexOf('\n  familyIncomingHtml(',from))+'};'].join('\n'),ctx);
  return code=>vm.runInContext(code,ctx);
}
const make=()=>({turn:4,protagonist:{family:'平民：市井人家，父为匠户',origin:'被未婚夫退婚的女子',
  name:'李云卿',rank:'正四品贵嫔',familyBackstory:preset},mainLine:{id:'白首同心',chapter:2}});

test('标准和亲预设只留玩家写的身世，不按随机平民来发家书、生成亲眷或开旧主线',()=>{
  const s=make(),run=setup(s);
  run('initFamilyHouse(state)');
  const html=run('UI.sheetFamily()');
  assert.match(html,/雁国遗族[\s\S]*兄长生死未明/);
  assert.doesNotMatch(html,/平民|舅父|媒人|sendFamily|回府当面办理/);
  assert.equal(run('familyLetters().length'),0);assert.equal(run('familyArrivals().length'),0);
  assert.equal(run('tickFamilyHouse()'),'');assert.equal(run('familyResidenceAvailable(state)'),false);
  assert.match(run('familyMailBlocked("official","letter")'),/没有能递家书/);
  assert.equal(s.openingRoute,undefined);
  assert.equal(s.protagonist.rank,'正四品贵嫔');assert.equal(s.mainLine.chapter,2);
  assert.equal(s.protagonist.name,'李云卿');assert.equal(s.protagonist.familyBackstory,preset);
});
test('读旧档修正串进来的家族，但保留原记录且重复读档不反复迁移',()=>{
  const s=make();
  const old={house:'平民',people:[{role:'母亲',name:'沈静宜'}],mail:[{reply:'已经收过的信'}],resolved:{text:'旧事'}};
  s.familyHouse=old;
  const run=setup(s);run('initFamilyHouse(state); initFamilyHouse(state); noteFamilyPromotion("妃")');
  assert.equal(s.familyHouse.archive,old);assert.equal(s.familyHouse.people.length,3);
  assert.equal(s.familyHouse.people.map(x=>x.status).join('、'),'已故、已故、下落未明');
  assert.equal(s.familyHouse.mail.length,0);assert.equal(s.familyHouse.promotion,undefined);
});
test('普通存档与旧版专线仍走原处理，不凭家书里提到他人就切换',()=>{
  const s=make();delete s.protagonist.familyBackstory;const run=setup(s);
  run('initFamilyHouse(state)');
  assert.equal(s.familyHouse.house,'平民');
  assert.equal(run('familyResidenceAvailable(state)'),true);
  const unrelated=make();unrelated.protagonist.familyBackstory='家中传说，雁国公主将来和亲。';setup(unrelated)('initFamilyHouse(state)');
  assert.equal(unrelated.familyHouse.house,'自拟家世');
  const legacy=make();legacy.openingRoute={id:'heqin'};setup(legacy)('initFamilyHouse(state)');
  assert.equal(legacy.legacyRouteUntouched,true);
});

