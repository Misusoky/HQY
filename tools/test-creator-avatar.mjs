import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(readFileSync(new URL('../js/rules.js',import.meta.url),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
test('开局随机头像不借高位或太后头像，纠正年长妆造且保留其他旧档头像',()=>{
  assert.equal(run('PLAYER_AVATAR_CHOICES.length>1'),true);
  assert.equal(run("PLAYER_AVATAR_CHOICES.every(src=>AVATAR_META[+(src.match(/[0-9]+/)[0])].cat==='consort')"),true);
  assert.equal(run('selectedPlayerAvatar({avatar:AV(34)})'),'');
  assert.equal(run('selectedPlayerAvatar({avatar:AV(33)})'),'');
  assert.equal(run('selectedPlayerAvatar({avatar:AV(35)})'),'assets/avatars/35.jpg');
});
