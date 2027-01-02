// 铺排窗诗句区固定高度：预留两行诗+两行出处，换句时窗/按钮/等候时间不跳。
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync(new URL('../css/game.css',import.meta.url),'utf8');
assert.match(css,/#busyPoemText\{height:calc\(15px\*1\.95\*2 \+ 8px \+ 11\.5px\*1\.6\*2\)/);
console.log('check-busy-poem-fixed ok');
