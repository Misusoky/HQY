'use strict';
// 沿用 v522 的双月上旬、三次接令和六十/八十五两档彩头。
// 玩法改为接原诗的缺句。候选皆有同一令字，靠记得上下句得分。
const PoetryMeet=(()=>{
  const prizes=[
    {name:'月白素绢一匹',color:'月白',fabric:'素绢'},
    {name:'杏粉绫一匹',color:'杏粉',fabric:'绫'},
    {name:'烟蓝缎一匹',color:'烟蓝',fabric:'缎'},
    {name:'青瓷罗一匹',color:'青瓷',fabric:'罗'},
    {name:'松绿绸一匹',color:'松绿',fabric:'绸'}
  ];
  const date=s=>xunSerial(s.time);
  const held=s=>s.time.month%2===0&&(s.time.xun==='上旬'||s.time.fastMonth===true);
  const current=s=>s.poetryMeet?.date===date(s)?s.poetryMeet:null;
  function draw(s){
    const keys=wlShuffle(Object.keys(Verses)).slice(0,3),seated=wlShuffle(consorts(s).filter(id=>meetingPlace(id,s))).slice(0,3);
    const tasks=keys.map(word=>{
      const lines=Verses[word],pool=wlShuffle(lines.map((_,i)=>i));
      const answer=pool[0],half=lines[answer][0].includes(word)?0:1;
      const matches=pool.filter(i=>lines[i][half].length===lines[answer][half].length&&lines[i][half].includes(word));
      const other=pool.filter(i=>!matches.includes(i)&&lines[i][1-half].includes(word)&&lines[i][1-half].length===lines[answer][half].length);
      const choices=wlShuffle([...matches.map(i=>[i,half]),...other.map(i=>[i,1-half])].slice(0,3));
      requireGame(choices.length===3);
      return {word,answer,half,choices};
    });
    return {date:date(s),turn:s.turn,host:seated[0]||'',guests:seated,tasks,rows:[],prize:Math.floor(date(s)/4)%prizes.length};
  }
  function awards(s,m){
    const count=m.rows.filter(r=>r.ok).length;
    const score=Math.round(count/3*100);
    const o=prizes[m.prize],fine=score>=85;
    const result=m.result={score,count};
    if(score>=60){
      const prize=fine?{name:'曲水银叶簪',kind:'首饰',count:1,note:'飞花令诗会彩头',usable:false,pawnable:true}:
        {name:o.name,kind:'布料',count:1,unit:'匹',bag:'fabric',fabricColor:o.color,fabricTexture:o.fabric,note:'飞花令诗会彩头',usable:false,pawnable:true};
      addToInventory([prize]);result.name=prize.name;note('赢得'+prize.name+'。');
      if(fine&&m.host&&meetingPlace(m.host,s)){
        changeRelation(m.host,3);
        npcMemoryAdd(m.host,'你在曲水亭连中三令，我替你簪了银叶簪。');
      }
      if(fine)Achievements.grant(s,'poem');
    }
    chronicleAdd('你在曲水亭诗会接对了'+toCN(count)+'令。'+(result.name?'得'+result.name+'。':''),m.guests);
  }
  commands.poem=(mode,dateId,round,index)=>{
    const s=state;
    atPlace('qushui');requireGame(!courtDetained(s)&&held(s)&&dateId===date(s),'双月上旬才开诗会。');
    const m=current(s);
    if(mode==='start'){requireGame(!m);s.poetryMeet=draw(s);return}
    requireGame(m&&!m.result&&round===m.rows.length,'这一令已经过去了。');
    const task=entry(m.tasks,round);requireGame(['pass','answer'].includes(mode));
    const choice=mode==='answer'?entry(task.choices,index):null;
    const ok=choice?.[0]===task.answer;
    m.rows.push({ok,choice});
    if(m.rows.length===3)awards(s,m);
  };
  return {current,date,held};
})();

