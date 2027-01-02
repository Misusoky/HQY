import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const {tabs}=vm.runInNewContext(readFileSync('js/panel-guides.js','utf8')+';PanelGuides');
test('常规引导去掉多余的成年标签，保留偶遇地点、承宠选择与后果',()=>{
  const registry=tabs.宫谱.宗室宿卫.text;
  const garden=tabs['place/garden'].偶遇.text;
  const labels=Object.values(tabs.宫务).flat().filter(t=>t?.title==='想顺其自然？');
  assert.equal(labels.length,1);
  assert.doesNotMatch([registry,garden,labels[0].text].join(''),/成年/);
  assert.match(registry,/御花园、曲水亭或宫宴散席.*王爷.*侍卫/);
  assert.match(garden,/王爷.*侍卫.*宫谱/);
  assert.match(labels[0].text,/静候.*辞召.*避宠.*宠爱/);
});
test('文风仅限制无关年龄标签；保留成年与自愿校验及不满足条件的真实提示',()=>{
  const content=readFileSync('js/content.js','utf8');
  assert.match(content,/年龄仅在与情节实际相关时自然写出，不把资格核验写成台词或旁白/);
  assert.match(content,/亲近须双方成年、清醒、当下自愿/);
  assert.match(readFileSync('js/romance-model.js','utf8'),/双方均已成年/);
  assert.match(readFileSync('js/forbidden-romance.js','utf8'),/if\(!adult\(s\).*p\.age<18/);
  assert.match(readFileSync('js/rules.js','utf8'),/if\(!chamberAdults\(s\)\)return '仅在双方明确成年时开放承宠'/);
});
