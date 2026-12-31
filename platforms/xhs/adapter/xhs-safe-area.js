/* Native container safe areas; all gameplay and navigation structure retained. */
var XhsSafeArea=(function(){
 var doc=document.documentElement, pending=null, lastInfo=null, timer=null;
 function number(v){return typeof v==='number'&&Number.isFinite(v)?v:null;}
 function rect(r){return r&&number(r.width)>0&&number(r.height)>0;}
 function cssInset(name){var v=parseFloat(getComputedStyle(doc).getPropertyValue(name));return Number.isFinite(v)?Math.max(v,0):0;}
 function apply(info){var portrait=innerHeight>=innerWidth;var top=cssInset('--xhs-css-top'),bottom=cssInset('--xhs-css-bottom');
   if(info){var h=number(info.windowHeight),safe=info.safeArea||{},sTop=number(safe.top),sBottom=number(safe.bottom),status=number(info.statusBarHeight),screenTop=number(info.screenTop);
     if(sTop!==null&&sTop>=0)top=Math.max(top,sTop);
     if(status!==null&&screenTop!==null)top=Math.max(top,Math.max(0,status-screenTop));
     var menu=info.menuButtons||{},buttons=rect(menu.capsule)?[menu.capsule]:[menu.back,menu.me,menu.share].filter(rect);
     buttons.forEach(function(r){var b=number(r.bottom);if(b!==null&&b>=0)top=Math.max(top,b+4);});
     if(h!==null&&sBottom!==null&&sBottom>=0&&sBottom<=h)bottom=Math.max(bottom,h-sBottom);
     if(sTop===null&&status===null&&!buttons.length&&portrait)top=Math.max(top,44);
     if((h===null||sBottom===null)&&portrait)bottom=Math.max(bottom,24);
   }else if(window.xhs&&portrait){top=Math.max(top,44);bottom=Math.max(bottom,24);}
   top=Math.min(Math.ceil(top),Math.round(innerHeight*.25));bottom=Math.min(Math.ceil(bottom),Math.round(innerHeight*.20));
   doc.style.setProperty('--sat',top+'px');doc.style.setProperty('--sab',bottom+'px');
   if(typeof UI!=='undefined'){if(typeof UI.syncGlobalBar==='function')UI.syncGlobalBar();if(typeof UI.layoutHotspots==='function')UI.layoutHotspots();}
   return {top:top,bottom:bottom};
 }
 function version(options){var raw=options&&options.miniToolEnv&&options.miniToolEnv.buildVersion;return /^[1-9]\d{6,}$/.test(String(raw))?Math.floor(Number(raw)/1000):null;}
 function snapshot(options){return options&&options.miniToolEnv&&options.miniToolEnv.windowInfo||null;}
 async function refresh(){if(pending)return pending;pending=Promise.resolve().then(async function(){try{var x=window.xhs,sdk=x&&x.miniTool,opts=x&&x.launchOptions||null,client=version(opts);if(snapshot(opts)&&!lastInfo){lastInfo=snapshot(opts);apply(lastInfo)}if(sdk&&client===null&&typeof sdk.getLaunchOptions==='function'){opts=await sdk.getLaunchOptions();client=version(opts);if(snapshot(opts)&&!lastInfo)lastInfo=snapshot(opts)}if(sdk&&client!==null&&client>=9490&&typeof sdk.getWindowInfo==='function'){var info=await sdk.getWindowInfo();if(info&&info.safeArea&&number(info.windowHeight)!==null)lastInfo=info;}return apply(lastInfo);}catch(error){return apply(lastInfo);}}).finally(function(){pending=null;});return pending;}
 function schedule(){clearTimeout(timer);timer=setTimeout(refresh,180);}
 var initial=snapshot(window.xhs&&window.xhs.launchOptions);lastInfo=initial;apply(initial);refresh();window.addEventListener('resize',schedule);window.addEventListener('orientationchange',schedule);document.addEventListener('visibilitychange',function(){if(!document.hidden)schedule();});window.addEventListener('pageshow',schedule);
 return{refresh:refresh,apply:apply,read:function(){return lastInfo}};
})();


/* Retain keyboard navigation focus; native touch/mouse and programmatic focus stay visually neutral. */
(function(){
 var root=document.documentElement;
 function pointer(){root.removeAttribute('data-xhs-keyboard');}
 function key(event){if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].indexOf(event.key)>=0)root.setAttribute('data-xhs-keyboard','');}
 document.addEventListener('keydown',key,true);
 document.addEventListener('touchstart',pointer,{capture:true,passive:true});
 document.addEventListener('pointerdown',pointer,true);
 document.addEventListener('mousedown',pointer,true);
 document.addEventListener('click',function(event){if(event.detail>0)pointer();},true);
})();
