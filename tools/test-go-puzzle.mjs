import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const files=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const c=vm.createContext({});
vm.runInContext(files('js/go-puzzle.js'),c);
const go=vm.runInContext('GoPuzzle',c);

test('十道五路吃子题的白棋均相连，且每题唯一正确落点确实是白棋最后一口气',()=>{
  assert.equal(go.count,10);
  const signatures=new Set();
  for(let i=0;i<go.count;i++){
    const p=go.pick(i);
    signatures.add(JSON.stringify(p));
    const connected=new Set([p.white[0]]);
    for(const j of connected)for(const k of go.neighbors(j))if(p.white.includes(k))connected.add(k);
    assert.equal(connected.size,p.white.length);
    const liberties=[...new Set(p.white.flatMap(go.neighbors))].filter(j=>!p.black.includes(j)&&!p.white.includes(j));
    assert.deepEqual(liberties,[p.answer]);
    for(let j=0;j<25;j++)assert.equal(go.move(p,j),j===p.answer?'capture':p.black.includes(j)||p.white.includes(j)?'occupied':'miss');
    assert.equal(go.move(p,-1),'occupied');
  }
  assert.equal(signatures.size,10);
});

test('一手解局脚本先于游戏载入，并进入离线缓存',()=>{
  const html=files('index.html'),sw=files('sw.js');
  const src=html.match(/<script src="(js\/go-puzzle\.js\?v=\d+)"/)[1];
  assert.ok(html.indexOf(src)<html.indexOf('js/game.js?'));
  assert.ok(sw.includes('./'+src));
});
