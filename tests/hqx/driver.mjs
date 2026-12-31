import {example,sandbox} from './harness.mjs';
export const EXPOSE='rankLadder,promotionResult,courtPromotionOptions,chamberOffer,chamberCurrent,LifeEndings,shownOptions,allowanceDue,PalaceBonds,OFFENCES,currentViews,eligible,candidates,Stories,consortHonorific,mlIntimacy,mlFavor,auditAuthority';
export function driver(seed,profile={},extra='',options={}){
  const api=sandbox(EXPOSE+(extra?','+extra:''),options.globals);
  // Fixed-seed pre-expansion fixtures retain their original random event pool.
  api.beginRun(seed,{...example,...profile},options.storyPackAt??(process.env.HQX_LEGACY_FIXTURE?Number.MAX_SAFE_INTEGER:0),options.storyPack3At);
  if(process.env.HQX_LEGACY_FIXTURE||process.env.HQX_LEGACY_NUMERIC)api.s.numericAt=Number.MAX_SAFE_INTEGER;
  return drive(api,options);
}
export function drive(api,options={}){
  const history=[];
  function doIt(command,...args){
    try{
      if(options.transaction)api.perform(command,args,api.s.rev);
      else api.dispatch(command,args);
      history.push([command,...args]);
      options.after?.(api.s,command);
    }catch(e){
      const s=api.s;
      e.message+=' [seed='+s.seed+' turn='+s.turn+' location='+s.at+' scene='+(s.scene?.story||s.scene?.mode)+' step='+s.scene?.step+' cmd='+JSON.stringify([command,...args])+']';
      throw e;
    }
  }
  function play(pick=options.pick,menu=options.menu){
    let n=0;
    while(api.s.scene){
      const s=api.s,q=s.scene;
      if(++n>200)throw Error('未能退出场景 '+JSON.stringify(q));
      if(q.step==='pick'){
        const out=pick?.(q,api);
        const fx=api.Stories.get(q.story).choices;
        const target=out??api.shownOptions().find(v=>{
          const e=fx[v.i][2]||{};
          return (e.silver||0)>=-s.protagonist.silver&&(e.energy||0)>=-s.energy&&(e.points||0)>=-s.protagonist.points;
        })?.i;
        doIt('choose',target);
      }else if(q.step==='menu'){
        if(menu?.(q,api,doIt))return;
        if(q.mode==='night'||q.mode==='summon'){
          const offer=api.chamberOffer(api.chamberCurrent());
          doIt('nightDecision',q.mode==='summon'?'meet':offer?'shared':'separate');
        }else doIt('leave');
      }else doIt('page');
    }
  }
  function go(to){
    const routes={home:['map','courtyard'],courtyard:['home','kitchen','nursery'],map:['home','liugong','yangxin','library','studio','garden','palaceOffice','hospital','polo','qushui','gate'],
      city:['eastMarket','westMarket','temple','teahouse','family','blackMarket','map']};
    const parent=k=>['kitchen','nursery'].includes(k)?'courtyard':k==='courtyard'?'home':routes.city.includes(k)&&k!=='map'?'city':'map';
    let limit=0;
    while(api.s.at!==to){
      if(++limit>8)throw Error('去不了 '+to);
      const k=api.s.at;
      if(routes[k]?.includes(to))doIt('go',to);
      else if(k==='gate'&&(to==='city'||parent(to)==='city'))doIt('city');
      else if(k==='map')doIt('go',parent(to)==='city'||to==='city'?'gate':'home');
      else if(k==='home')doIt('go',parent(to)==='courtyard'?'courtyard':'map');
      else doIt('go',parent(k));
    }
  }
  function next(){
    go('home');
    doIt('rest');
    play();
  }
  function income(){
    go('home');if(api.allowanceDue())doIt('allowance');
  }
  function rank(){
    const L=api.rankLadder(api.s);
    if(!L.canPush)return;
    go('home');
    doIt('promote',api.courtPromotionOptions(api.s,api.promotionResult(L))[0]);
  }
  return {get s(){return api.s},api,d:doIt,go,play,next,income,rank,history};
}
