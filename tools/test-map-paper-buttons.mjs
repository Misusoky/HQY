import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync('index.html','utf8'), css=readFileSync('css/game.css','utf8');
const ui=readFileSync('js/ui.js','utf8'), sw=readFileSync('sw.js','utf8');

test('同一层叠纸面用于宫人操作、场景按钮和地图地点，毛笔字仅用于住处与地图热区',()=>{
  const shared=css.slice(css.indexOf('/* 同一套层叠纸按钮'));
  assert.match(shared,/\.btn:not\(\.btn-paper\),\.minibtn,\.hospital-action/);
  assert.match(shared,/\.place-act:not\(:disabled\),\s*:is\(#hotspots>\.hs,#mapview \.map-bg>\.hs,#cityview \.map-bg>\.hs\)/);
  assert.match(shared,/\.btn-ghost,.minibtn\.on[^]*color:var\(--cinnabar\)/);
  assert.match(shared,/\.place-act:disabled\{/);
  assert.equal(css.match(/font-family:"HQY Map Brush"/g)?.length,2);
  assert.match(shared,/:is\(#hotspots>\.hs,#mapview \.map-bg>\.hs,#cityview \.map-bg>\.hs\)>span:not\(\.hs-badge\)\{[^}]*font-family:"HQY Map Brush"/);
  assert.match(ui,/Game\.maidTalk\(this\.dataset\.id\)">问话<\/button><button class="btn btn-ghost"[^>]+Game\.servantDismiss\(this\.dataset\.id\)">发落出宫/);
});

test('出门保留原交互，只下调门字；京城不显示白色头行，回宫按钮保留且只有一个',()=>{
  assert.match(html,/<button[^>]+id="hsOut"[^>]+Game\.hsGoOut\(\)[^>]*><i><\/i><span>出<b class="map-door-men">门<\/b><\/span>/);
  assert.match(css,/#hsOut \.map-door-men\{position:relative;top:1px;font:inherit\}/);
  const city=html.split('id="cityview">')[1].split('<!-- 场景页')[0];
  assert.doesNotMatch(city,/city-head|city-title|cityBack\(/);
  assert.equal(city.match(/Game\.cityGo\('回宫'\)/g)?.length,1);
  assert.match(city,/<div class="city-map-art" aria-hidden="true"><\/div>/);
  assert.match(css,/\.city-bg::before\{[^}]*93\.125%[^}]*citymap-south\.webp[^}]*pointer-events:none/);
  assert.doesNotMatch(sw,/\.\/assets\/ui\/citymap-south\.webp/); // 京城图只在打开时下载
  const font=css.match(/assets\/fonts\/map-brush-labels\.ttf\?v=\d+/)?.[0];
  assert.ok(font&&sw.includes('./'+font));
});
