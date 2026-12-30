'use strict';
// 只在当面询问时出场。拒答的人不会在台词里说出来客姓名或透露文书真假。
const WITNESS_WORDS={
  cloth:{
    shy:'您问奴才哪一班当差，倒还记得。要问哪一匹绢给了谁，得看过两本账才敢说。',
    admit:'银子是奴才拿的。来人叫在花押旁边添一笔。您把存根摆在跟前，奴才便不敢再认这张单子了。',
    refuse:'领了几匹，发放簿上就记几匹。她来打听领绢的人，奴才没肯给她看账。',
    agree:'发放簿是奴才亲手递过去的。她想查哪一行，就叫人给她指哪一行。',
    warn:'有人要查领绢的数，奴才怕库里头一次说不清，先叫人报了个信。',
    asked:'领绢的花押，问过奴才的有'
  },
  rota:{
    shy:'今日是我值班。光凭一张条子就要我认出哪天是谁换的班，恕我不能作答。',
    admit:'换班签条上的时辰是我改的。我收了钱，怕再有人核对，没敢动宫门的簿子。',
    refuse:'值房让换人，得先有签条。她要调簿子，我没给。',
    agree:'我把交班簿给她看过。她问实到的人是谁，我照着点名的次序报了。',
    warn:'那一晚的名字我记得清楚。有人打听，我就先给当事人捎了口信。',
    asked:'要查这一班的是'
  },
  feast:{
    shy:'席上吃了几道菜，我能答。谁拿着收条去支过银子，得把那头的账拿来一块儿看。',
    admit:'她给了我银子，要我给这顿饭再写一张收条。灶上只收过一回钱。那两张都是我写的。',
    refuse:'银子交到手里的时候我就写过一张收条。她来借底单，我怕弄丢了，没借。',
    agree:'收条我拿给她看了。添什么菜、添了几样，都写在钱数旁边。',
    warn:'问的人走了，我就托人带了句话。这事要是传歪了，叫人平白赔上一笔，多冤哪。',
    asked:'到厨房来问席面钱的，是'
  }
};
function witnessScene(c,ready){
  const w=WITNESS_WORDS[c.topic];
  if(!ready){
    setScene('event','询问经手人',c.clerk,w.shy+'|*经手人没有提到谁来查过。可把两份书证带齐，或持核查印信再问。');
    return;
  }
  const line=c.forged?w.admit:w[c.response];
  const end=c.view?.filed?'呈词已经送到内务府。你若想请人对证，得赶在结案之前。':'若有人正式递状，你可以去内务府请人当堂对证。';
  setScene('event','六宫问话',c.clerk,w.asked+actorName(c.by)+'。|'+line+'|*你收好这份证词。'+end);
}
function planWitnessScene(p){
  const k=state.clerks[p.topic],row=OFFENCES[p.topic],name=actorName(p.target);
  setScene('event','问过经手人',k.name,({
    cloth:'您要问领绢的事？我这儿有存根，照着念给您听。',
    rota:'门房点过名的人，我都记在交班簿上。您听仔细了。',
    feast:'银子进了厨房，收条就得送回去。您要查的这一席，我找着了。'
  })[p.topic]+'|'+name+row[p.truth?'harm':'innocent']+'。');
}
