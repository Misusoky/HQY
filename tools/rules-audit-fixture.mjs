// 依照首页装载顺序，用本地存储和显式模拟的界面运行跨入口规则。不开放网络。
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const entry=readFileSync('index.html','utf8');
const scripts=[...entry.matchAll(/<script src="js\/([\w-]+)\.js\?/g)].map(m=>m[1]);
const logic=new Set(['content','rules','family-origins','outside-palace','wardrobe','social-visits','storage','model',
  'ui','poetry-meet','courtyard-planting','outside-talk','forbidden-romance','romance-risk','romance-model','romance-talk','life-endings',
  'butterfly-chronicle','life-ending-ui','life-card','achievements','game']);
const code=scripts.filter(n=>logic.has(n)).map(n=>new vm.Script(readFileSync('js/'+n+'.js','utf8'),{filename:'js/'+n+'.js'}));

export function fixture(seed=247){
  const nodes=new Map(),data=new Map(),timers=[];
  function node(id){
    if(!nodes.has(id)){
      const classes=new Set();
      nodes.set(id,{id,value:'',style:{},dataset:{},innerHTML:'',textContent:'',hidden:false,
        ...(id==='template'?{content:{firstChild:null}}:{}),
        classList:{add:(...xs)=>xs.forEach(x=>classes.add(x)),remove:(...xs)=>xs.forEach(x=>classes.delete(x)),
          toggle(x,on=!classes.has(x)){if(on)classes.add(x);else classes.delete(x);return on},contains:x=>classes.has(x)},
        querySelector:selector=>node(id+' '+selector),querySelectorAll:()=>[],addEventListener(){},setAttribute(){},
        remove(){nodes.delete(id)},removeAttribute(){},toggleAttribute(){},focus(){},scrollTo(){},appendChild(){},
        insertAdjacentHTML(where,html){if(where!=='beforeend')throw Error('缺少插入位置 '+where);this.innerHTML+=html},
        open:false,showModal(){this.open=true},close(){this.open=false}});
    }
    return nodes.get(id);
  }
  const doc={querySelector:node,querySelectorAll:()=>[],getElementById:id=>node('#'+id),createElement:node,
    addEventListener(){},documentElement:node('html'),body:node('body')};
  const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
  const ctx=vm.createContext({console,document:doc,localStorage:store,window:{addEventListener(){}},
    location:{search:''},navigator:{},URL,queueMicrotask,AbortController,TextDecoder,TextEncoder,
    setTimeout(fn,delay){timers.push({fn,delay});return timers.length},clearTimeout(i){if(timers[i-1])timers[i-1].cancelled=true},
    fetch(){throw Error('离线回归禁止联网')},confirm:()=>true,crypto:{randomUUID:()=>String(seed)},
    random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}});
  const run=src=>vm.runInContext(src,ctx);
  const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
  run('Math.random=random');
  for(const script of code)script.runInContext(ctx);
  run(`const samplePlayer={name:'江洄',adult:true,rank:'正七品常在',family:'平民：市井人家',origin:'京师',
    points:100,silver:30,attributes:{体质:65,才华:60,外貌:65},constitutionBase:65,skills:{}};
    function cleanStart(changes={},table=null){history=[];sceneCtx=null;phase='FOCUS_SELECT';
      state=normalizeState(buildOpeningWorld({...samplePlayer,...changes},table).state);return state}`);
  return {run,json,node,ctx,data,timers};
}
