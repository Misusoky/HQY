import test from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
// 窄领会先在透明衣片上裁剪，再把该层合成到主画布。记录两层实际的原图采样参数。
const paths={save(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},clip(){},restore(){}};
const document={createElement:()=>({
  getContext(){return {
    ...paths,drawImage(...args){fake.calls.push(args)},clearRect(){},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:image=>{this.pixels=image.data}
  }}
})};
const fit=vm.runInNewContext(readFileSync('js/fit-portraits.js','utf8')+'\n'+
  readFileSync('js/fit-seams.js','utf8')+'\nFitSeams',{document});
const fake={
  calls:[],clearRect(x,y,w,h){if(w===1024&&h===1536)this.calls=[]},drawImage(...args){this.calls.push(args)},
  ...paths
};
const canvas={getContext:()=>fake};
test('原稿手位差异不再改变臂长，保留领口和长短衣摆的区别',()=>{
  // 从衣片上取左右手交叠处的行及衣身下缘，不含垂下的外袖。
  const heights=[];
  for(const [id,hand,hem] of [
    ['wardrobe-028',735,901],['wardrobe-001',822,710],
    ['wardrobe-005',693,626],['wardrobe-031',842,968]
  ]){
    assert.ok(fit.paint(canvas,{id,top:'top',portrait:'head',skirtId:'wardrobe-015',skirt:'skirt'}));
    const rows=fake.calls.filter(r=>r[0]==='top');
    const collar=rows.find(r=>r[6]===285);
    assert.equal(collar[2],285);
    assert.equal(collar[7],1024);
    const [,,sy,,sh,,dy,,dh]=rows.find(r=>r[2]<=hand&&r[2]+r[4]>hand);
    const y=v=>dy+(v-sy)*dh/sh;
    assert.ok(Math.abs(y(hand)-700)<12,id+' 手位 '+y(hand));
    heights.push(y(hem));
  }
  assert.ok(Math.min(heights[0],heights[3])>Math.max(heights[1],heights[2])+120);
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
test('混搭始终衣摆压裙，缺图不抹掉旧预览',()=>{
  for(const id of ['guiyue','wardrobe-005']){
    assert.ok(fit.paint(canvas,{id,top:'blouse',skirt:'skirt',skirtId:'shuangting-skirt',portrait:'head'}));
    const last=fake.calls.findLastIndex(r=>r[0]==='skirt');
    assert.ok(last>=0&&fake.calls.findIndex(r=>r[0]==='blouse')>last);
    const old=fake.calls;
    assert.equal(fit.paint(canvas,{id,top:'blouse',portrait:'head'}),false);
    assert.equal(fake.calls,old);
  }
});
test('616 种混搭共用每条裙自己的腰线与褶量，换上装不再缩裙或移动鞋位',()=>{
  const wardrobe=vm.runInNewContext(readFileSync('js/wardrobe.js','utf8')+'\nWardrobe');
  const keys=part=>wardrobe.catalog.filter(x=>x.part===part).map(x=>x.id);
  const tops=keys('top'),skirts=keys('skirt');
  assert.equal(tops.length*skirts.length,616);
  let writes=0;
  const surface={...canvas,ownerDocument:{createElement:()=>({getContext:()=>({
    drawImage(){},
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){writes++}
  })})}};
  let previous;
  for(const skirtId of skirts){
    let layer;
    for(const id of tops){
      assert.ok(fit.paint(surface,{id,top:'top',portrait:'head',skirtId,skirt:{src:skirtId}}));
      const [piece,x,y,w,h,dx,dy,dw,dh]=fake.calls.find(r=>r[0]?.getContext);
      assert.ok(y>=608&&y<616);
      assert.deepEqual([x,w,h,dx,dy,dw,dh],[0,1024,1536-y,0,y,1024,1536-y]);
      layer??=piece;
      assert.equal(piece,layer);
    }
    assert.notEqual(layer,previous);
    previous=layer;
  }
  assert.equal(writes,skirts.length);
});
test('窄、宽两种直褶原稿都从同一腰宽向下自然展开，恢复各自的原裙摆',()=>{
  for(const endWidth of [486,570]){
    let widths=[];
    const surface={...canvas,ownerDocument:{createElement:()=>({getContext:()=>({
      drawImage(){},
      getImageData(x,y,w,h){
        const data=new Uint8ClampedArray(w*h*4);
        for(let row=0;row<h;row++){
          const radius=Math.round((endWidth-300+300*row/(h-1))/2);
          const mid=row*w+512-x;
          data.fill(255,(mid-radius)*4,(mid+radius)*4);
        }
        return {data,width:w,height:h};
      },
      putImageData({data,width:w,height:h}){
        for(let row=0;row<h;row++){
          let size=0;
          for(let i=0;i<w;i++)if(data[4*(row*w+i)+3]>=128)size++;
          widths.push(size);
        }
      }
    })})}};
    fit.paint(surface,{id:'wardrobe-001',top:'top',portrait:'head',skirtId:'wardrobe-015',skirt:{src:String(endWidth)}});
    assert.ok(Math.abs(widths[0]-182)<=2);
    assert.equal(widths.at(-1),endWidth);
    for(let i=10;i<widths.length;i+=10){
      const change=widths[i]-widths[i-10];
      assert.ok(change>=1&&change<=9,'裙摆突变 @ '+i);
    }
  }
});
