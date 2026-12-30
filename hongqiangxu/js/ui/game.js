'use strict';
let packageStatus='';
function packageNotice(text){
  packageStatus=text;
  const spot=document.getElementById('packageState');
  if(spot)spot.textContent=text;
}
async function prepareOffline(){
  if(typeof embeddedFile==='function')return packageNotice('单文件版 · 资源已内嵌');
  if(location.protocol==='file:')return packageNotice('目录版 · 使用解压后的本地资源');
  const base=new URL('./',location.href);
  if(!base.pathname.endsWith('/hongqiangxu/')||!window.isSecureContext||!('serviceWorker' in navigator))
    return packageNotice('当前目录未启用离线缓存，可使用下载的本地版。');
  packageNotice('正在准备离线资源，请暂时保留本页。');
  try{
    const link=document.createElement('link');
    link.rel='manifest';link.href=new URL('manifest.webmanifest',base);document.head.append(link);
    const sw=navigator.serviceWorker;
    const reg=await sw.register(new URL('sw.js',base),{scope:base.href,updateViaCache:'none'});
    if(reg.scope!==base.href)throw Error();
    const installing=reg.installing;
    if(installing&&!reg.active){
      await new Promise((ok,no)=>{
        const inspect=()=>{
          if(installing.state==='activated')ok();
          if(installing.state==='redundant')no();
        };
        installing.addEventListener('statechange',inspect);inspect();
      });
    }
    if(!reg.active||reg.active.scriptURL!==new URL('sw.js',base).href)throw Error();
    const {port1,port2}=new MessageChannel();
    port1.onmessage=e=>{
      port1.close();
      packageNotice(e.data.complete?'本作离线资源已就绪 · '+e.data.count+' 项':'资源尚未齐备，请保留本地游戏包。');
    };
    reg.active.postMessage({type:'precache'},[port2]);
  }catch{packageNotice('离线缓存尚未完成。可直接使用解压后的本地版。')}
}
initUI();
window.addEventListener('load',prepareOffline,{once:true});
