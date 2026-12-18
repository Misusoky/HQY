import test from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const document={createElement:()=>({
  getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:image=>{this.pixels=image.data}
  }}
})};
const fit=vm.runInNewContext(readFileSync('js/fit-portraits.js','utf8')+'\n'+
  readFileSync('js/fit-seams.js','utf8')+'\nFitSeams',{document});
const fake={
  calls:[],clearRect(){this.calls=[]},drawImage(...args){this.calls.push(args)},
  save(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},clip(){},restore(){}
};
const canvas={getContext:()=>fake};
test('按上下装分别收腰，裙脚和鞋的位置完全恢复',()=>{
  for(const skirt of ['032','020','shuangting-skirt','brocade']){
    for(const top of ['guiyue','014','005','001']){
      let last=0;
      for(let y=570;y<1536;y++){
        const a=fit.skirtWidth(y,skirt,top);
        assert.ok(a>=last&&a<=1);
        last=a;
      }
      assert.equal(fit.skirtWidth(1330,skirt,top),1);
    }
  }
  assert.ok(fit.skirtWidth(760,'032','guiyue')<fit.skirtWidth(760,'020','guiyue'));
  assert.ok(fit.skirtWidth(760,'032','guiyue')<fit.skirtWidth(760,'032','001'));
  assert.equal(fit.shoulderWidth('wardrobe-045',470),1);
  assert.ok(fit.shoulderWidth('wardrobe-014',753)<.85);
  assert.equal(fit.shoulderWidth('wardrobe-014',285),1);
});
test('整衣保留原头像至下颌，不把下颌线复制到衣领',()=>{
  for(const id of ['wardrobe-018','chunjian']){
    assert.ok(fit.paint(canvas,{id,full:'gown',portrait:'head'}));
    assert.deepEqual(fake.calls.at(-1),['head',0,0,1024,277,0,0,1024,277]);
    assert.ok(fake.calls.some(r=>r[0]==='gown'&&r[2]===450&&r[6]===450));
    assert.ok(!fake.calls.slice(0,-1).some(r=>r[0]==='head'),'不能再拉长旧头像下的皮肤');
    const neck=fake.calls.find(r=>r[0].pixels);
    assert.equal(neck[6],277);
    assert.equal(neck[4],neck[8]*3);
  }
});
test('杏雨桃纱衣和自带颈部的衣片共用同一段颏下肤色，颈侧保留柔和明暗',()=>{
  const sample=id=>{
    fit.paint(canvas,{id,full:'gown',portrait:'head'});
    const [skin]=fake.calls.find(r=>r[0].pixels);
    return (dx,y,channel)=>skin.pixels[4*((y-258)*3*skin.width+skin.width/2+dx*3)+channel];
  };
  const high=sample('wardrobe-026'),low=sample('feideng');
  for(let x=-28;x<=28;x++)for(let y=277;y<284;y++){
    assert.equal(high(x,y,3),255);
    for(let i=0;i<3;i++){
      assert.equal(high(x,y,i),low(x,y,i));
      assert.ok(Math.abs(high(x,y+1,i)-high(x,y,i))<5);
    }
  }
  assert.ok(high(0,278,1)<high(21,278,1)&&high(0,278,1)<high(0,296,1));
});
test('绛花交领衫单独抬腰，衣摆压裙，缺图不抹掉旧预览',()=>{
  for(const id of ['guiyue','wardrobe-005']){
    assert.ok(fit.paint(canvas,{id,top:'blouse',skirt:'skirt',skirtId:'shuangting-skirt',portrait:'head'}));
    const last=fake.calls.findLastIndex(r=>r[0]==='skirt');
    assert.deepEqual(fake.calls[last],['skirt',0,1330,1024,206,0,1330,1024,206]);
    assert.ok(fake.calls.findIndex(r=>r[0]==='blouse')>last);
    const edge=fake.calls.find(r=>r[0]==='skirt'&&r[6]===620);
    assert.equal(id==='wardrobe-005'?edge[2]>690:edge[2]===620,true);
    const old=fake.calls;
    assert.equal(fit.paint(canvas,{id,top:'blouse',portrait:'head'}),false);
    assert.equal(fake.calls,old);
  }
});
test('22 条裙与 28 件上装的收腰幅度都逐步释放，膝前不集中放量',()=>{
  const wardrobe=vm.runInNewContext(readFileSync('js/wardrobe.js','utf8')+'\nWardrobe');
  const keys=part=>wardrobe.catalog.filter(x=>x.part===part).map(x=>x.id.replace('wardrobe-',''));
  assert.equal(keys('skirt').length*keys('top').length,616);
  for(const skirt of keys('skirt'))for(const top of keys('top')){
    const scale=y=>fit.skirtWidth(y,skirt,top);
    let before=scale(615);
    for(let y=616;y<=1330;y++){
      const next=scale(y);
      assert.ok(next>=before&&next-before<.001,skirt+' / '+top+' @ '+y);
      before=next;
    }
    assert.equal(scale(1330),1);
    assert.equal(scale(1400),1);
    assert.ok(scale(820)>scale(620)||scale(620)===1);
  }
});
test('蓝缘裙只重排裙褶，换衫复用，换裙重算，保留鞋位',()=>{
  let writes=0;
  const surface={...canvas,ownerDocument:{createElement:()=>({getContext:()=>({
    drawImage(){},
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData({data},x,y){
      assert.deepEqual([x,y,data.length],[130,660,760*790*4]);
      writes++;
    }
  })})}};
  const paint=(skirtId,id)=>{
    fit.paint(surface,{id,top:'top',portrait:'head',skirtId,skirt:{src:skirtId}});
    const [layer,x,y,w,h,dx,dy,dw,dh]=fake.calls.find(r=>r[0]?.getContext&&r[2]+r[4]===1536);
    assert.deepEqual([x,w,h,dx,dy,dw,dh],[0,1024,1536-y,0,y,1024,1536-y]);
    return layer;
  };
  const layer=paint('yuelan-skirt','qiushui');
  assert.equal(paint('yuelan-skirt','wardrobe-005'),layer);
  assert.notEqual(paint('zhideng-skirt','qiushui'),layer);
  assert.equal(writes,2);
});
