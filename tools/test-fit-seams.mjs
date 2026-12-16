import test from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const fit=vm.runInNewContext(readFileSync('js/fit-seams.js','utf8')+'\nFitSeams');
const fake={
  calls:[],clearRect(){this.calls=[]},drawImage(...args){this.calls.push(args)},
  save(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},clip(){},restore(){}
};
const canvas={getContext:()=>fake};
test('裙腰渐收，越往下越放开，在裙脚和鞋的位置完全恢复',()=>{
  let last=0;
  for(let y=0;y<1536;y++){const a=fit.skirtWidth(y);assert.ok(a>=last&&a<=1);last=a}
  assert.equal(fit.skirtWidth(760),.85);
  assert.equal(fit.skirtWidth(1330),1);
  assert.equal(fit.shoulderWidth('wardrobe-045',470),1);
  assert.equal(fit.shoulderWidth('wardrobe-014',753)>.99,true);
});
test('整衣只补指定领口，先衣再接缝，最后叠原头像',()=>{
  assert.equal(fit.paint(canvas,{id:'wardrobe-018',full:'gown',portrait:'head'}),true);
  assert.deepEqual(fake.calls.map(r=>r[0]),['gown','head','head']);
  assert.deepEqual(fake.calls.at(-1),['head',0,0,1024,1536]);
  assert.equal(fit.paint(canvas,{id:'chunjian',full:'gown',portrait:'head'}),true);
  assert.deepEqual(fake.calls.map(r=>r[0]),['gown','head']);
});
test('混搭裙脚不偏移，衣摆始终在裙子前面，缺图不抹掉旧预览',()=>{
  assert.equal(fit.paint(canvas,{id:'guiyue',top:'blouse',skirt:'skirt',portrait:'head'}),true);
  assert.deepEqual(fake.calls.at(-3),['skirt',0,1330,1024,206,0,1330,1024,206]);
  assert.deepEqual(fake.calls.at(-2),['blouse',0,0,1024,1536]);
  const old=fake.calls;
  assert.equal(fit.paint(canvas,{id:'guiyue',top:'blouse',portrait:'head'}),false);
  assert.equal(fake.calls,old);
});
