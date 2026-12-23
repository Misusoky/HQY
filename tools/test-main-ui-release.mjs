import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('菜单资源、长景与小游戏入口齐备；浏览器和 PWA 使用同一版资源',()=>{
  const html=read('index.html'),css=read('css/game.css'),worker=read('sw.js');
  for(const file of ['css/game.css','js/room-pan.js','js/embroidery.js','js/incense-dial.js','js/pill-press.js','js/go-puzzle.js']){
    const link=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(x=>x[1]).find(x=>x.split('?')[0]===file);
    assert.ok(link,file);assert.ok(worker.includes(link),link);assert.ok(existsSync(file));
  }
  for(const id of ['suju','qingling','bisha','xuanlu','zhuwei','zixiao'])assert.ok(existsSync('assets/rooms/panorama/'+id+'-meal-table.webp'));
  for(const art of ['home-courtyard-v344.webp','haitang-folded-sprig.webp'])assert.ok(css.includes(art)&&worker.includes(art)&&existsSync('assets/ui/'+art));
});
