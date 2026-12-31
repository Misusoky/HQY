// 提示词审计用的离线夹具：依首页顺序装载真实脚本，在 fetch 处截取「真正要发出的」请求体。
// 不联网、不调用模型；回包一律悬置（永不返回），所以每个场景只截到第一次请求。
// 用法：import {world} from './harness.mjs'; const w=world(); const bodies=await w.capture("Game.sceneRound('…')");
import {fixture} from '../rules-audit-fixture.mjs';

export function world(seed=247){
  const f=fixture(seed);
  const {run,ctx,data}=f;
  data.set('sgd_settings',JSON.stringify({apiKey:'offline-audit',baseUrl:'https://invalid.example/v1',model:'audit',stream:false}));
  const sent=[];
  ctx.fetch=(url,opts)=>{sent.push(JSON.parse(opts.body));return new Promise(()=>{})};
  run(`Game.chatBusy=Game.bubble=UI.showBusy=UI.hideBusy=()=>{};`);
  async function capture(code){
    sent.length=0;
    try{run(code)}catch(e){return {error:String(e&&e.stack||e).slice(0,600),bodies:[]}}
    for(let i=0;i<30&&!sent.length;i++)await new Promise(r=>setImmediate(r));
    return {bodies:sent.slice()};
  }
  return {...f,capture,sent};
}

// 本档基线：新开一档后按「真实玩法里能出现的状态」补人物、交情、待办、剧情账与历史。
export const BASE_SETUP=`cleanStart();
state.turn=14;state.energy=80;state.time={year:1,month:5,xun:'中旬'};
state.inventory=[{name:'湖丝帕子',count:2},{name:'青玉簪',count:1},{name:'桂花糖',count:3}];
state.npcs.方嫔={name:'方嫔',realName:'方岚',rank:'嫔',known:true,residence:'长春宫偏殿',profile:{traits:['清高','谨慎'],biography:['出身书香，入宫三年。']},memories:[{xun:'第9旬',text:'她曾在御花园替你挡过一句闲话。'}]};
state.npcs.沈美人={name:'沈美人',realName:'沈钦',rank:'美人',known:true,profile:{traits:['活泼','嘴快']}};
state.npcs.抱琴={name:'抱琴',rank:'宫女',known:true,servant:{role:'贴身宫女'}};
state.servantIds=[...(state.servantIds||[]),'抱琴'];
state.relationships={...state.relationships,方嫔:{type:'好感',value:44},沈美人:{type:'好感',value:42}};
state.pending=[{id:'pend-1',text:'替方嫔寻一本《漱玉词》',who:'方嫔',work:{who:'方嫔',note:'已托抱琴去书库问过',next:'等书库回话',due:16}}];
state.plots=[];state.schemes=[];
history=Array.from({length:12},(_,i)=>({turn:i+2,log:'第'+(i+2)+'旬：修习与问安，平静。',narrative:'你在住处读书写字，午后去给方嫔问安，聊了几句花木。'}));
sceneCtx=null;phase='FOCUS_SELECT';`;

// 复杂长档：人物、旧账、把柄、剧情账与历史都拉满，用来量「最坏常见情形」。
export const LONG_SETUP=BASE_SETUP+`
state.turn=96;
for(let i=0;i<24;i++){state.npcs['宫人'+i]={name:'宫人'+i,rank:'宫女',known:true};}
state.npcs.方嫔.memories=Array.from({length:12},(_,i)=>({xun:'第'+(30+i*4)+'旬',text:'旧账第'+i+'条：她托你带话，你答应过回音。'}));
state.secrets=[{id:'sec1',who:'方嫔',kind:'旧事',text:'入宫前曾与表兄有过婚约，已退。',learned:true}];
state.plots=Array.from({length:6},(_,i)=>({id:'p'+i,title:'旧案'+i,stage:'进行中',who:'方嫔',next:'找人作证',note:'内务府账目对不上第'+i+'处',due:98+i}));
state.pending=Array.from({length:8},(_,i)=>({id:'pend-long-'+i,text:'在办事项'+i,who:i%2?'方嫔':'沈美人',work:{who:'抱琴',note:'办到一半，第'+i+'步',next:'等回话',due:97+i}}));
state.inventory=[...state.inventory,...Array.from({length:60},(_,i)=>({name:'手作香囊'+i,count:1,crafted:true,effect:'清心'}))];
history=Array.from({length:90},(_,i)=>({turn:i+4,log:'第'+(i+4)+'旬：与方嫔、沈美人往来，宫务若干。',narrative:'这一旬你照常请安，又去内务府对了一回账，方嫔托你的事仍在办。'.repeat(3)}));`;

export const SCENE_SETUP=(who,first='你也来赏花么？',extra='')=>`
const who='${who}';
sceneCtx={who,cast:[who],meta:{where:'御花园',when:'申时'},maid:who==='抱琴',lines:[{who:'npc',name:who,text:'${first}'}],ledger:[],round:1,brief:{kind:'social',question:'寻常见面'}};
phase='EVENT_CHOICE';${extra}`;
