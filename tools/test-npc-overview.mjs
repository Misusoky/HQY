import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game']){
    const f='js/'+n+'.js';vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
  }
  const run=s=>vm.runInContext(s,c);
  run(`
    state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));
    state.protagonist.skills={};state.heirs=[];
    state.npcs['赵更衣']={name:'赵更衣',realName:'赵雨师',rank:'更衣',known:true,
      skills:{女红:70},profile:{traits:['清傲','热络']}};
    state.relationships['赵更衣']={type:'好感',value:19};
    avatarHtml=()=>'';UI.npcTimelineHtml=()=>'她近来有话';UI.mindSection=()=>'她对你照旧';
  `);
  const view=()=>run("UI.sheetNpcDetail('赵更衣')");
  const overview=()=>view().match(/data-fold-key="赵更衣\|overview"[\s\S]*?<\/details>/)?.[0]||'';
  return {run,view,overview};
}
test('才艺与性情同在默认展开的概况，好感到 20 显示才艺和求师',()=>{
  const x=fixture();
  let h=x.overview();
  assert.match(h,/open/);assert.match(h,/概况/);assert.match(h,/性情/);
  assert.match(h,/清傲/);assert.match(h,/才艺/);
  assert.match(h,/好感达 20 后可知晓/);assert.doesNotMatch(h,/女红 · 70|求师 ·/);
  x.run("state.relationships['赵更衣'].value=20");
  h=x.overview();
  assert.match(h, /<span class="rk">才艺<\/span><span class="rv">女红 · 70/);assert.match(h,/求师 ·/);
  assert.doesNotMatch(x.view(),/data-fold-key="赵更衣\|skills"/);
  assert.match(x.view(),/data-fold-key="赵更衣\|activity"/);
  assert.match(x.view(),/data-fold-key="赵更衣\|mind"/);
});
test('冷宫仍不显示求师，未相识、性情无资料则不揭露内情',()=>{
  const x=fixture();
  x.run("state.npcs['赵更衣'].known=false");
  assert.match(x.overview(),/尚不清楚/);assert.doesNotMatch(x.overview(),/清傲/);
  x.run("state.npcs['赵更衣'].status='冷宫';state.relationships['赵更衣'].value=70");
  assert.match(x.overview(),/冷宫/);assert.doesNotMatch(x.overview(),/求师|女红 · 70/);
});

test('NPC 概况关系只标数值（标签在行首），妃嫔忌惮与宠爱同行且各读自己的值',()=>{
  const x=fixture();
  x.run("state.relationships['赵更衣'].value=64;state.npcs['赵更衣'].fear=13;state.npcs['赵更衣'].favor=41");
  assert.match(x.overview(),/npc-detail-bond"><span class="rel-v num">64<\/span>/);assert.doesNotMatch(x.overview(),/往来密切|相熟/);
  assert.match(x.overview(),/npc-detail-stats[^]*忌惮[^]*>13<\/span><\/div>\s*<div class="rowline"><span class="rk">宠爱<\/span><span class="rv num">41/);
  x.run("state.npcs['赵更衣'].favor=0");
  assert.match(x.overview(),/宠爱<\/span><span class="rv num">0/);
  x.run("state.npcs['赵更衣'].rank='宫女'");
  assert.doesNotMatch(x.overview(),/宠爱/);
});
