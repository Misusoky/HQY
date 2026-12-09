import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const source=path=>readFileSync(new URL('../'+path,import.meta.url));
const ctx=vm.createContext({document:{getElementById:()=>null}});
vm.runInContext(source('js/rules.js').toString(),ctx);
vm.runInContext(source('js/room-pan.js').toString(),ctx);
const run=expression=>vm.runInContext(expression,ctx);
test('每款可选住处都使用自己的单幅长景，未定义项不构造地址',()=>{
  const rooms=run('DECOR_ROOMS.map(r=>[r.file,RoomPan.imageFor(r.id)])');
  assert.equal(rooms.length,6);
  assert.equal(new Set(rooms.map(r=>r[1])).size,6);
  for(const [photo,annex] of rooms){
    assert.ok(source(photo).length>0);
    assert.equal(source(annex).subarray(8,12).toString(),'WEBP');
  }
  assert.equal(run("RoomPan.imageFor('../x')"),null);
});
test('移动保留中间停留位置，箭头仅在长景边界截断',()=>{
  const offset=run('RoomPan.panOffset');
  assert.equal(offset(0,160,410),160);
  assert.equal(offset(110,90,410),200);
  assert.equal(offset(100,-150,410),0);
  assert.equal(offset(395,180,410),410);
  assert.equal(offset(0,180,0),0);
});
