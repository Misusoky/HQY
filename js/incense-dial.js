/* 手作 · 拨香盘：只重排已投入的香料，不改变用料或品质。 */
const IncenseDial=(()=>{
  function open(materials){
    const initial=materials.map(m=>m.name),order=initial.slice();
    const get=id=>document.getElementById('incense'+id);
    const modal=get('Modal'), rows=get('Rows'), note=get('Odds'), plate=get('Plate'), reset=get('Reset'), done=get('Done'), cancel=get('Cancel');
    const listeners=new AbortController(), request=new AbortController();
    let resolve,closed=false,confirmed=false,rotation=0;
    const result=new Promise(done=>{resolve=done});
    const bind=(el,k,fn)=>el.addEventListener(k,fn,{signal:listeners.signal});
    function close(abort=false){
      if(closed)return;
      closed=true;listeners.abort();
      if(modal.contains(document.activeElement))document.activeElement.blur();
      modal.classList.remove('on');modal.setAttribute('aria-hidden','true');
      if(abort){resolve(null);request.abort();}
    }
    function render(focusName=''){
      const focusables=[];
      rows.replaceChildren(...order.map((name,i)=>{
        const row=document.createElement('li'),tag=document.createElement('b'),title=document.createElement('span');
        const hint=document.createElement('small'),button=document.createElement('button');
        tag.textContent=order.length===1?'独香':i===0?'先闻':i===order.length-1?'留香':'中调';
        title.textContent=name;title.className='incense-name';hint.textContent=craftMaterialHint(name)||'无效用偏向';
        button.type='button';button.className='btn btn-line incense-up';button.textContent='↑ 上拨';
        button.setAttribute('aria-label',name+'上拨一位');
        button.disabled=confirmed||i===0;focusables[i]=button;
        bind(button,'click',()=>{
          [order[i-1],order[i]]=[order[i],order[i-1]];
          rotation+=i%2?40:-40;render(name);
        });
        row.append(tag,title,hint,button);return row;
      }));
      plate.style.setProperty('--dial-turn',rotation+'deg');
      get('Lead').textContent=order[0];
      plate.disabled=confirmed||order.length<2;
      plate.querySelector('small').textContent=order.length===1?'独香':confirmed?'主香已定':'主香 · 点盘换位';
      const weights=craftEffectWeights('香',materials,order);
      const total=weights.reduce((n,[,w])=>n+w,0);
      const quiet=Math.round(100*weights[0][1]/total),guest=Math.round(100*weights[1][1]/total);
      note.textContent=confirmed?'香序已定，正在成香……':
        '静读 '+quiet+'%　待客 '+guest+'%　无特殊效用 '+(100-quiet-guest)+'%';
      reset.disabled=confirmed||order.every((n,i)=>n===initial[i]);
      if(focusName){
        const next=focusables[order.indexOf(focusName)];
        (next&&!next.disabled?next:done).focus({preventScroll:true});
      }
    }
    bind(plate,'click',()=>{if(order.length>1&&!confirmed){order.push(order.shift());rotation+=360/order.length;render()}});
    bind(reset,'click',()=>{order.splice(0,order.length,...initial);rotation=0;render();done.focus()});
    bind(done,'click',()=>{
      if(confirmed)return;
      confirmed=true;done.disabled=true;render();cancel.focus();resolve(order.slice());
    });
    bind(cancel,'click',()=>close(true));
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
      else if(e.key==='Tab'){
        const choices=[...modal.querySelectorAll('button:not(:disabled)')];
        const i=choices.indexOf(document.activeElement),n=choices.length;
        if(n){e.preventDefault();choices[i<0?(e.shiftKey?n-1:0):(i+n+(e.shiftKey?-1:1))%n].focus();}
      }
    });
    done.disabled=false;render();
    void modal.offsetWidth;modal.setAttribute('aria-hidden','false');modal.classList.add('on');
    get('Title').focus({preventScroll:true});
    return {result,signal:request.signal,close};
  }
  return {open};
})();
