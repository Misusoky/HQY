/* 只验证本地规则和数据结构。无浏览器、模型、远端请求或游戏启动流程。 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=file=>readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8');
const scripts=['content','rules','storage','scroll-stories','destiny-scenes','life-endings'].map(file=>
  new vm.Script(file==='storage'?source(file).slice(source(file).indexOf('const SV=')):source(file),{filename:file+'.js'}));
export function fixture(){
  const env=vm.createContext({console,state:null,history:[]});
  for(const script of scripts)script.runInContext(env);
  const api=vm.runInContext(
    'const UI={flashDeltas(){},isEmperorId:id=>isEmperorInSave(state,id)};'+
    '({D:DestinyScenes,E:LifeEndings,stories:ScrollStories,palace:WORLD_LIB.palaces[0].name,top:TOP_PEER,me:FEAST_ME})',env);
  env.state={
    turn:2,time:{year:8,era:'嘉平',month:4,xun:'上旬'},
    protagonist:{name:'陆青蘅',rank:'答应',attributes:{忌惮:22},silver:21,points:47,skills:{}},
    relationships:{皇帝:{type:'宠爱',value:10}},system:{points:47},rankProg:{merit:2,meritLog:[]},
    npcs:{皇帝:{name:'皇帝',rank:'皇帝',known:true,realName:'萧琮'}},heirs:[],factions:[],schemes:[],servantIds:[],
    world:{emperor:{name:'萧琮'},residence:api.palace+'侧殿'},emperor:{intimacy:3,memories:[]},
    plots:[],inventory:[],chronicle:[],pending:[]
  };
  const s=env.state;
  function maid(){
    s.servantIds.push('秋容');
    s.npcs.秋容={name:'秋容',known:true,rank:'宫女',servant:{role:'maid',jobs:['贴身'],status:'在册'}};
  }
  function peer(value=4){
    s.npcs.赵妃={name:'赵妃',realName:'赵明珠',known:true,rank:'妃',residence:api.palace+'正殿'};
    s.relationships.赵妃={type:'好感',value};
    return s.npcs.赵妃;
  }
  function child(age=4){
    const h={name:'琬儿',id:'h1',mother:s.protagonist.name,raisedBy:s.protagonist.name,age,依赖:58,学识:40,礼仪:40,体魄:40};
    s.npcs[h.name]={name:h.name,rank:'皇嗣',known:true,age};
    s.heirs.push(h);
    return h;
  }
  function advance(n){
    s.turn+=n;
    const serial=env.xunSerial(s.time)+n;
    s.time={...s.time,year:1+Math.floor(serial/24),month:1+Math.floor(serial%24/2),xun:serial%2?'下旬':'上旬'};
  }
  function offer(kind){
    api.D.refresh(s);
    const r=api.D.available(s).at(-1);
    assert.equal(r?.kind,kind);
    return r;
  }
  function perform(r,index=0){
    const d=api.D.open(s,r);
    assert.ok(d);
    const outcome=api.D.decide(s,d,index);
    assert.ok(outcome);
    const saved=JSON.stringify(s);
    assert.equal(api.D.decide(s,d,index),null);
    assert.equal(JSON.stringify(s),saved);
    return outcome;
  }
  return {...api,s,env,maid,peer,child,advance,offer,perform};
}
