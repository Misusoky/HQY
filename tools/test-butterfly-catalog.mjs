import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import test from 'node:test';
import {validateButtons} from "./sync-butterfly-buttons.mjs";
const file=p=>readFileSync(p,'utf8');

function fixture(){
  const ctx=vm.createContext({document:{querySelector(){return null},addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    location:{search:''},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const name of ['content','rules','storage','model','ui','game','courtyard-planting','butterfly-catalog'])vm.runInContext(file('js/'+name+'.js'),ctx);
  const run=code=>vm.runInContext(code,ctx);
  return run;
}

test('手册覆盖面板路由，场景按钮与价格直接从代码取',()=>{
  const run=fixture(),manual=file('docs/butterfly-manual.md');
  assert.equal(validateButtons(manual),true,"固定按钮索引需要随 UI 更新");
  const routes=file('js/ui.js').split('\n').filter(l=>/^\s*(?:else )?if\(name==='.*B.innerHTML=/.test(l))
    .flatMap(l=>[...l.matchAll(/name==='([^']+)'/g)].map(m=>m[1]));
  for(const route of new Set(routes))assert.ok(manual.includes(route),'手册缺面板：'+route);
  const data=JSON.parse(run('JSON.stringify(ButterflyCatalog.catalog())'));
  assert.equal(data.宫门打点银两,15);
  assert.ok(data.庭院种植.some(x=>x.来源==='东市'&&x.种子==='茉莉'&&x.收成==='干茉莉'&&x.用途.includes('入菜')));
  assert.ok(data.庭院种植.some(x=>x.来源==='内务府'&&x.种子==='玉簪'&&x.用途==='赠礼'));
  assert.ok(data.地图和场景行动.some(p=>p.地点==='养心殿'&&p.行动.some(a=>a.按钮==='求出宫腰牌')));
  assert.ok(data.行囊分类.includes('道具'));
  assert.ok(data.藏书夹页.some(p=>p.才艺必须严格超过===80));
  const url=file('js/butterfly.js').match(/\.\/docs\/butterfly-manual\.md\?v=\d+/)?.[0];
  assert.ok(url&&file('sw.js').includes(url),'手册请求与离线预缓存应指向同一版本');
});
