import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const source=path=>readFileSync(new URL('../'+path,import.meta.url));
const ctx=vm.createContext({document:{getElementById:()=>null}});
vm.runInContext(source('js/rules.js').toString(),ctx);
vm.runInContext(source('js/room-pan.js').toString(),ctx);
const run=expression=>vm.runInContext(expression,ctx);
test('每款可选住处都有独立的原背景和展宽侧景，未定义项不构造地址',()=>{
  const rooms=run('DECOR_ROOMS.map(r=>[r.file,RoomPan.imageFor(r.id)])');
  assert.equal(rooms.length,6);
  assert.equal(new Set(rooms.map(r=>r[1])).size,6);
  for(const [photo,annex] of rooms){
    assert.ok(source(photo).length>0);
    assert.equal(source(annex).subarray(8,12).toString(),'WEBP');
  }
  assert.equal(run("RoomPan.imageFor('../x')"),null);
});
test('原生滚动到半屏时更新方向，隐藏的舞台不会误切',()=>{
  const page=run('RoomPan.pageFor');
  assert.equal(page(0,390),0);
  assert.equal(page(194,390),0);
  assert.equal(page(195,390),1);
  assert.equal(page(390,390),1);
  assert.equal(page(390,0),0);
});
