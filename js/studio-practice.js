/* 宫中六艺短局：只返回练习结果，由原入口扣精力和记档。 */
const StudioPractice=(()=>{
  const names={画:'拼回山水',舞:'踏拍舞袖',莳花:'移花成景',歌:'听腔接唱',医术:'净筛拣石',骑射:'马场试靶'};
  const rules={
    画:'点两块画片就能交换。把六块画片拼回完整画卷；拿不准可以看小样。',
    舞:'看见「现在踏步」就点一下。六拍踩中四拍即过，点早了还能等下一次亮起。',
    莳花:'点一盆花，再点它旁边的空格。把三盆花移到各自的花印上；不能斜移或越过石头。',
    歌:'先听示范，留意最后三声的高低。选一段尾音接上去。没开声音也可以看光点。',
    医术:'把竹筛里有棱角的碎石点掉，圆珠和叶片留下。共四块，点错不扣分。',
    骑射:'准星扫到靶心时点「击靶」，两靶皆中即过。也可逐格瞄准。'
  };
  // 各卷使用独立构图，不靠色相、镜像冒充另一幅画；保持同一纸纹与六格裁切尺寸。
  const layouts=[
    ['雁渡秋汀',`
      <circle cx="260" cy="47" r="17" fill="#b7765e" opacity=".54"/>
      <path fill="#a9aca1" d="M0 126Q35 91 56 60Q70 52 83 73L101 102Q131 77 154 47Q168 29 182 49L226 98Q256 114 276 100Q298 70 325 77L360 112V157H0Z"/>
      <path fill="#718179" d="M0 132Q16 119 32 105L62 98Q87 119 99 111Q116 86 137 74Q152 64 168 87L206 124Q239 128 267 110Q315 93 360 137V158Q306 166 262 158Q185 144 137 155Q62 173 0 157Z"/>
      <path fill="#b9b9a5" opacity=".48" d="M0 165Q90 151 142 162T265 169T360 157V228H0Z"/>
      <path fill="#485e54" d="M0 185Q36 154 78 163Q109 165 147 186Q179 195 213 188L230 196Q164 198 126 193Q60 181 0 213ZM280 205Q317 176 360 179V228H257Z"/>
      <g fill="none" stroke="#f2e7cd" stroke-width="1.6" opacity=".7"><path d="M24 142Q88 135 133 140M177 151Q233 150 277 145M160 176H201M74 207H143M236 215H265"/></g>
      <g fill="none" stroke="#4f5141" stroke-linecap="round"><path d="M286 96q7-6 13 0q5-6 12-5m-6 10q6-6 12-1q6-6 12-5M25 170q6-43 18-50m-16 43q15-24 30-25m-37 39q-7-32-16-39m323 55q7-32 19-41m-23 45q-4-24-12-35"/><path d="M213 179l28-1-6 5-17 1zM225 177q2-10 8-10m-1 1 11 12" stroke-width="2"/></g>
    `],
    ['山寺晚钟',`
      <circle cx="67" cy="44" r="23" fill="#bd8f68" opacity=".55"/>
      <path d="M0 150L31 88 73 106 118 31 157 94 194 116 223 87 268 112 306 50 360 100V173H0Z" fill="#c1b4a5"/>
      <path d="M0 171L36 135 65 141 97 109 131 120 180 182 219 143 257 152 285 102 318 70 360 116V228H0Z" fill="#8e9485"/>
      <path d="M0 228V139L30 124 49 148 73 152 102 179 138 228ZM360 228V140L327 124 287 158 257 183 220 228Z" fill="#56665a"/>
      <path d="M8 228Q110 186 162 197Q204 202 239 228" fill="#d1c3a4"/>
      <g transform="translate(211 114)"><path d="M-8 29Q15 24 25 6Q34 22 66 29L58 35H0Z" fill="#61584d"/><path d="M4 35H54V67H4Z" fill="#c9a37a"/><path d="M22 67V44H36V67M8 40H16V54H8M43 40H51V54H43" fill="#66584c"/><path d="M1 69H58" stroke="#887a65" stroke-width="4"/></g>
      <g fill="#425848"><path d="M38 167V91L20 120H32L9 142H28L6 160H32V167Z"/><path d="M339 182V101L321 126H332L307 146H330L304 170H332V182Z"/><path d="M291 186V137L278 154H286L271 172H286L267 185Z"/></g>
      <path d="M147 205q22-17 49-15l18-8M85 218q34-13 69-11M172 113l-17 11m-4 5-12 7" fill="none" stroke="#eddfc4" stroke-width="2"/>
    `],
    ['春江烟雨',`
      <path d="M0 116Q40 97 81 82T173 84Q220 80 272 29Q299 49 319 82L360 92V159H0Z" fill="#aab8b3" opacity=".55"/>
      <path d="M0 140Q35 119 65 135T136 130Q176 100 223 119L277 132 360 103V178H0Z" fill="#91a39b"/>
      <path d="M0 159Q76 151 144 169T281 162L360 152V228H0Z" fill="#c5c9ad"/>
      <path d="M0 179L56 168 95 177 143 222 116 228H0ZM360 149Q316 161 297 177L268 228H360Z" fill="#677e66"/>
      <path d="M105 171Q177 95 249 171L239 182Q179 120 115 184Z" fill="#b39e82" stroke="#716f5e" stroke-width="2"/>
      <path d="M112 155Q177 88 244 155M122 150v15m26-41v17m28-26v19m27-10v17m31 4v17" fill="none" stroke="#716f5e" stroke-width="3"/>
      <g stroke="#4f6c54" fill="none" stroke-linecap="round"><path d="M27 176Q32 71 2 61M29 109Q63 47 110 61M34 87Q79 36 133 43M56 64q-9 31-21 60m37-70q9 35-10 62m38-70q10 37-6 60m28-63q8 26-3 53" stroke-width="3"/><path d="M333 158Q324 84 360 54M336 99q-31-43-61-33m19-2q-12 22-8 56m43-23q19 17 12 50" stroke-width="2.5"/></g>
      <path d="M158 193h35M200 208h55M89 214h32M279 188h26" fill="none" stroke="#f4ead3" stroke-width="2"/>
      <path d="M235 193l35 3-12 5-17-2z" fill="#5d6b59"/><path d="M252 193q4-12 11-12l2 14" fill="#b9866f"/>
      <g stroke="#a0a89a" opacity=".6"><path d="M90 20l-12 29m68-22-14 32m62-26-12 25m46-21-14 28m59-38-14 27"/></g>
    `],
    ['雪江独钓',`
      <circle cx="292" cy="44" r="15" fill="#af7666" opacity=".6"/>
      <path d="M0 137L19 103 47 33 81 62 101 113 139 91 176 20 203 51 235 106 274 82 321 48 360 92V153H0Z" fill="#9ca7aa"/>
      <path d="M0 137L19 103 47 33 59 62 78 77 80 96 100 113 139 91 176 20 203 51 235 106 198 83 185 59 167 83 155 106 120 137Z" fill="#eee9dc"/>
      <path d="M0 161Q92 155 160 164T360 158V228H0Z" fill="#b8c5c2"/>
      <path d="M0 220L44 192 72 195 111 208 134 202 149 218 128 228H0ZM360 174L326 178 303 202 279 228H360Z" fill="#e9e4d5"/>
      <path d="M4 207L32 198 69 202 93 213 113 214M292 219l33-29 35-5" stroke="#7b8585" fill="none" stroke-width="2"/>
      <g fill="none" stroke="#535d60" stroke-linecap="round"><path d="M34 200L40 112M38 151L12 130M37 157L71 126M30 139L22 121M57 140L67 119M321 191L318 124M318 160l-23-21m24 13l26-23" stroke-width="3"/><path d="M40 112l-12-14m12 14 18-17M318 124l-9-14M318 124l20-21" stroke-width="1.5"/></g>
      <path d="M152 172Q182 179 219 172L209 183H165Z" fill="#536466"/>
      <path d="M176 173l2-19 9-8 10 8 3 18M178 150h19l-9-6Z" fill="#92795f"/>
      <path d="M194 158l41-18 21 36" fill="none" stroke="#5f6560" stroke-width="1.5"/>
      <path d="M120 186h33m53 15h26m-84 10h39m68-18h29" stroke="#e9ede2" stroke-width="2"/>
    `],
    ['松崖听泉',`
      <path d="M0 0H115L141 34 99 84 112 135 74 182 53 228H0Z" fill="#8a9586"/>
      <path d="M0 0H65L95 41 54 67 74 108 36 150 51 203 24 228H0Z" fill="#52685a"/>
      <path d="M180 0H360V228H276L263 183 232 154 248 105 191 79 213 31Z" fill="#a6ab91"/>
      <path d="M268 0H360V228H308L289 189 304 131 258 91 283 44Z" fill="#647c6a"/>
      <path d="M150 0L181 20 171 53 186 75 164 123 176 153 151 184 180 209 211 228H92L134 191 135 156 146 122 142 82 155 51Z" fill="#e9ede0"/>
      <path d="M166 17L160 49 171 74 156 122M166 137L154 174 172 198M144 210Q173 218 207 216" fill="none" stroke="#b7c1b1" stroke-width="2"/>
      <path d="M41 189Q54 104 29 50M45 144L104 83M46 115L6 79M77 111L120 113M47 94L79 64" stroke="#55483b" stroke-width="6" stroke-linecap="round" fill="none"/>
      <g fill="#405943"><path d="M3 73Q15 51 54 61L72 70 41 79 12 79Z"/><path d="M44 50Q65 29 100 39L121 54H78Z"/><path d="M73 80Q101 59 132 71L149 83 113 92 79 90Z"/><path d="M94 105Q118 92 139 103L151 115H100Z"/></g>
      <g fill="none" stroke="#506c5d" stroke-width="3"><path d="M315 214q-20-40-13-79m2 33 29-40m-29 25-21-20M337 228l9-44m-8 24-13-12"/></g>
      <path d="M111 222q36-16 61-10t61 5" stroke="#719184" stroke-width="3" fill="none"/>
    `],
    ['荷塘晚照',`
      <circle cx="286" cy="48" r="24" fill="#c58c70" opacity=".65"/>
      <path d="M0 105Q54 80 91 91T187 100Q237 60 287 80T360 93V154H0Z" fill="#b7bba5"/>
      <path d="M0 138Q72 127 114 142T236 130T360 138V228H0Z" fill="#abbba8"/>
      <path d="M0 168Q60 156 139 171T279 161T360 174M8 197q60-10 116 0m53 12q70-12 134-4" fill="none" stroke="#e1dfc7" stroke-width="3"/>
      <g fill="#597c65" stroke="#466755" stroke-width="1.5">
        <path d="M32 158Q20 108 47 80M53 164Q72 103 105 98M84 189Q107 133 131 132M252 184Q227 106 216 87M302 190Q308 113 342 91" fill="none" stroke-width="3"/>
        <path d="M6 132q38-34 83-14l-35 15 40 5q-40 34-88-6Z"/><path d="M60 167q47-22 83 9l-43 2 29 12q-41 25-69-23Z"/><path d="M202 152q49-30 100-4l-47 12 32 20q-53 17-85-28Z"/><path d="M281 187q33-29 77-6l-37 12 29 8q-40 25-69-14Z"/>
      </g>
      <g fill="#c98b91" stroke="#a16e74" stroke-width="1.2">
        <path d="M48 80Q22 57 35 43Q50 53 50 78Q40 42 54 35Q67 54 54 80Q74 45 82 57Q79 75 55 87Z"/>
        <path d="M132 132Q104 109 118 99Q130 101 133 130Q125 98 140 88Q154 104 140 133Q164 107 171 114Q160 137 137 140Z"/>
        <path d="M217 87Q190 62 203 50Q216 57 218 84Q215 54 230 45Q240 67 225 90Q248 63 255 72Q250 87 225 95Z"/>
        <path d="M342 91Q320 70 333 57Q345 62 343 91Q343 58 357 53Q366 77 348 97Z"/>
      </g>
      <path d="M164 168l25-2 4 6-21 4z" fill="#65776c"/><path d="M184 165l7-19 13 16" stroke="#4e665d" fill="none" stroke-width="2"/>
    `],
    ['桃岸归帆',`
      <circle cx="164" cy="32" r="16" fill="#c49a72" opacity=".4"/>
      <path d="M0 103Q45 44 96 70Q140 102 181 62Q213 37 238 80T360 49V159H0Z" fill="#b8b4a1"/>
      <path d="M0 133Q43 109 81 118T146 145Q180 116 219 105T360 117V160H0Z" fill="#7f9385"/>
      <path d="M0 153Q91 166 165 147T360 154V228H0Z" fill="#c4c9b3"/>
      <path d="M0 179Q54 151 105 180L163 228H0Z" fill="#788e68"/>
      <path d="M360 155Q326 154 292 173L270 228H360Z" fill="#74846c"/>
      <g stroke="#67564b" stroke-width="4" stroke-linecap="round" fill="none"><path d="M42 177L38 74M39 124L5 104M39 108L81 64M17 113L7 72M61 88L97 101M48 100L57 49"/><path d="M334 175L326 67M328 110L289 81M329 115L352 84M326 90L309 43"/></g>
      <g fill="#d79d9a" opacity=".95"><circle cx="18" cy="79" r="15"/><circle cx="36" cy="59" r="16"/><circle cx="56" cy="55" r="15"/><circle cx="78" cy="75" r="17"/><circle cx="91" cy="102" r="12"/><circle cx="291" cy="77" r="16"/><circle cx="308" cy="47" r="15"/><circle cx="333" cy="62" r="17"/><circle cx="355" cy="83" r="15"/></g>
      <g fill="#f0cbba"><circle cx="12" cy="68" r="5"/><circle cx="51" cy="47" r="5"/><circle cx="83" cy="77" r="5"/><circle cx="297" cy="64" r="5"/><circle cx="341" cy="51" r="5"/><circle cx="348" cy="84" r="4"/></g>
      <path d="M142 183q40-9 84-4l-15 10h-52Z" fill="#526c5e"/><path d="M184 177V111M181 117l-34 56h34ZM188 112l37 55-37 8Z" stroke="#8d7960" fill="#e7dfc7" stroke-width="1.6"/>
      <path d="M100 199h34m76 10h60m-20-64h34M79 214h35" stroke="#f2e5cc" stroke-width="2"/>
    `],
    ['月下竹影',`
      <rect width="360" height="228" fill="#d8d9ce"/>
      <circle cx="188" cy="55" r="28" fill="#f4e9ca"/>
      <path d="M0 132Q47 116 98 130L145 109Q170 84 198 108Q244 139 270 118L360 103V178H0Z" fill="#a3b2aa"/>
      <path d="M0 175Q101 155 169 176T360 169V228H0Z" fill="#b6bdad"/>
      <path d="M0 193Q58 172 119 199L135 228H0ZM360 176Q322 181 280 215L267 228H360Z" fill="#647d6b"/>
      <g fill="none" stroke="#496354" stroke-width="7" stroke-linecap="round">
        <path d="M19 210L39 1M53 202L17 0M84 209L100 12M309 198L291 0M337 196L351 6"/>
      </g>
      <g stroke="#b2b99b" stroke-width="2"><path d="M26 146l10 1m-2-59 9 1m-22-35 10-2m8 107 11-2m-2-58 10 1m35-36 9 1m-17 67 10 1m204-67 10-1m-4 61 10-1m38-54 10 1m-4 55 9 1"/></g>
      <g fill="#4d6857" opacity=".85"><path d="M37 42q-34-4-35-14 23 0 35 14m1 8q30-28 52-22-17 16-52 22m-5 37Q6 79 0 68 21 70 33 87m38 7q-30-15-34-32 20 3 34 32m20 20q18-33 43-35-12 23-43 35m-7 40q-29-18-29-36 23 3 29 36m217-94q-42-3-52-14 27-5 52 14m-1 12q20-33 44-34-9 20-44 34m9 37q-33-12-43-28 29 0 43 28m32 20q-28-12-32-30 24 4 32 30m-3 24q26-32 54-29-22 21-54 29"/></g>
      <path d="M174 183q13-3 29 0m-40 17h61m-81 13h65" fill="none" stroke="#e6e7d5" stroke-width="2"/>
      <path d="M161 179l25-2-7 6h-14z" fill="#665f57"/>
    `]
  ];
  function scrollArt([,art]){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 228"><rect width="360" height="228" fill="#eee1c5"/>'+art+
      '<rect x="335" y="20" width="10" height="13" rx="1" fill="#a76552" opacity=".8"/></svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  }
  let scrollBag=[], lastScroll=-1;
  function nextScroll(){
    if(!scrollBag.length){
      scrollBag=layouts.map((_,i)=>i);
      for(let i=scrollBag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[scrollBag[i],scrollBag[j]]=[scrollBag[j],scrollBag[i]]}
      if(scrollBag[0]===lastScroll)[scrollBag[0],scrollBag[1]]=[scrollBag[1],scrollBag[0]];
    }
    lastScroll=scrollBag.shift();return layouts[lastScroll];
  }
  const swap=(arr,a,b)=>{const next=arr.slice();[next[a],next[b]]=[next[b],next[a]];return next};
  const solvedScroll=arr=>arr.length===6&&arr.every((v,i)=>v===i);
  function shuffleScroll(){
    const arr=[0,1,2,3,4,5];
    for(let i=5;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
    return arr.filter((v,i)=>v!==i).length>=4?arr:[4,2,5,0,3,1];
  }
  // 每拍先收袖再亮拍。留足触屏点按时间，间隔长短模拟换步和转身。
  const dancePatterns=[
    [920,720,640,870,620,820],
    [920,630,850,650,740,910],
    [920,775,660,660,900,730]
  ];
  const danceMoves=['起袖','移步','转身','展袖','回身','收势'];
  const danceWins=hits=>hits>=4;
  const flowerNames=['梅','兰','菊'];
  const flowerBeds=[
    {stone:4,start:[5,8,6],goal:[0,2,8]},
    {stone:4,start:[7,6,0],goal:[2,8,6]},
    {stone:4,start:[1,5,6],goal:[8,6,0]}
  ];
  // 竹筛里的石、叶、珠仅是游戏图形，不对应真实的药材或加工。
  const siftLayouts=[
    '珠石叶珠叶珠石叶石珠叶石',
    '叶珠石叶石叶珠石珠石叶珠',
    '石叶珠石珠石叶珠叶珠石叶',
    '珠叶石叶石珠叶石叶石珠珠'
  ];
  const siftGoal=4;
  const adjacent=(a,b)=>Math.abs(Math.floor(a/3)-Math.floor(b/3))+Math.abs(a%3-b%3)===1;
  const sameLayout=(a,b)=>a.every((v,i)=>v===b[i]);
  function moveFlower(positions,from,to,stone){
    if(to<0||to>8||to===stone||!positions.includes(from)||positions.includes(to)||!adjacent(from,to))return null;
    return positions.map(v=>v===from?to:v);
  }
  function firstMove(start,size,done,advance){
    const queue=[{values:start,first:null}],seen=new Set([start.join(',')]);
    for(let i=0;i<queue.length;i++){
      const {values,first}=queue[i];
      if(done(values))return first;
      for(let from=0;from<size;from++)for(let to=0;to<size;to++){
        const next=advance(values,from,to);
        if(!next)continue;
        const key=next.join(',');
        if(!seen.has(key)){seen.add(key);queue.push({values:next,first:first||[from,to]})}
      }
    }
    return null;
  }
  const songs=[
    [[0,1,2,1,0],[1,0,1,2,1]],
    [[1,2,0,1,0],[0,1,2,2,1]],
    [[2,1,0,1,2],[1,2,1,0,1]],
    [[1,0,1,1,0],[2,1,0,0,1]],
    [[0,2,1,2,0],[2,0,1,0,2]]
  ];
  const pitchNames=['低','中','高'];
  const pitchHz=[293.66,369.99,440];
  function tails(phrase,weight){
    const tail=phrase.slice(-3);
    const choices=[tail,tail.map((v,i)=>i===1?(v+1)%3:v),tail.map((v,i)=>i===2?(v+2)%3:v)];
    return choices.slice(weight).concat(choices.slice(0,weight));
  }
  const sameTune=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  const bonus=(kind,score,pace=1)=>score?.arts===kind&&score.solved===true&&Object.hasOwn(names,kind)?pace:0;
  const recent={};
  function draw(kind,list){
    const options=list.map((_,i)=>i).filter(i=>i!==recent[kind]);
    const i=options[Math.floor(Math.random()*options.length)];
    recent[kind]=i;return list[i];
  }
  function open(kind,{isCurrent=()=>true}={}){
    const $id=id=>document.getElementById(id),modal=$id('artsPractice'),board=$id('artsBoard'),title=$id('artsTitle');
    const play=$id('artsPlay'),retry=$id('artsRetry'),skip=$id('artsSkip'),cancel=$id('artsCancel'),status=$id('artsStatus');
    const choices=$id('artsChoices'),learn=$id('artsLearn'),order=$id('artsOrder');
    const original=document.activeElement, abort=new AbortController();
    let resolve,timer=0,winTimer=0,winning=false,settled=false,closed=false,missed=false,hand=false,playing=false,frame=0,round=0,step=0,cursor=0,goal=0,choiceMade=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    hand=reduced;
    const sample=kind==='画'?nextScroll():kind==='舞'?draw(kind,dancePatterns):kind==='莳花'?draw(kind,flowerBeds):kind==='歌'?draw(kind,songs):kind==='医术'?draw(kind,siftLayouts):null;
    const shuffled=kind==='画'?shuffleScroll():null;
    let tiles=shuffled?.slice(),picked=-1,showSample=false,listen=false,audio=null,previewTimer=0;
    const tones=new Set();
    let danceTimer=0;
    const offsets=kind==='歌'?[0,1].map(()=>Math.floor(Math.random()*3)):null;
    const boardPuzzle=kind==='莳花';
    const initial=boardPuzzle?sample.start:null;
    const sifted=new Set();
    let puzzleValues=initial?.slice(), puzzleSelected=-1, puzzleTip=null, puzzleFocus=-1;
    const puzzleUndo=[];
    const advance=(v,from,to)=>moveFlower(v,from,to,sample.stone);
    const puzzleDone=v=>sameLayout(v,sample.goal);
    function puzzleClick(cell){
      puzzleFocus=cell;
      if(puzzleSelected===cell){puzzleSelected=-1;status.textContent='已取消选择。';render();return}
      if(puzzleSelected>=0){
        const next=advance(puzzleValues,puzzleSelected,cell);
        if(next){
          puzzleUndo.push(puzzleValues);puzzleValues=next;puzzleSelected=-1;puzzleTip=null;
          render();
          if(puzzleDone(next)){
            win('三盆花都归到自己的花位了。');
          }else status.textContent='花盆已移。';
          return;
        }
      }
      const canSelect=puzzleValues.includes(cell);
      if(canSelect){
        puzzleSelected=cell;status.textContent='再点相邻的空格。';
      }else status.textContent='先选花盆，只能移到紧挨着的空格。';
      render();
    }
    function puzzleTools(){
      const tools=grid('studio-puzzle-tools');
      const undo=btn('撤一步',()=>{
        puzzleValues=puzzleUndo.pop();puzzleSelected=-1;puzzleTip=null;
        status.textContent='已撤回一步。';render();
      },{'data-puzzle-control':'undo'});
      undo.disabled=!puzzleUndo.length;
      const hint=btn('提示',()=>{
        puzzleTip=firstMove(puzzleValues,9,puzzleDone,advance);
        if(puzzleTip){
          const [from]=puzzleTip;
          puzzleSelected=from;
          status.textContent='把高亮的'+flowerNames[puzzleValues.indexOf(from)]+'花盆移到标了「下一步」的格子。';
        }
        render();
      },{'data-puzzle-control':'hint'});
      tools.append(undo,hint);
    }
    function stopTune(){
      clearTimeout(previewTimer);previewTimer=0;listen=false;
      for(const voice of tones)try{voice.stop()}catch{}
      tones.clear();
    }
    function hum(pitch){
      if(!audio||audio.state!=='running')return;
      try{
        const t=audio.currentTime,voice=audio.createOscillator(),vol=audio.createGain();
        voice.type='sine';
        voice.frequency.setValueAtTime(pitchHz[pitch]*.99,t);
        voice.frequency.linearRampToValueAtTime(pitchHz[pitch],t+.06);
        vol.gain.setValueAtTime(.001,t);vol.gain.linearRampToValueAtTime(.13,t+.055);
        vol.gain.exponentialRampToValueAtTime(.001,t+.32);
        voice.connect(vol);vol.connect(audio.destination);tones.add(voice);
        voice.onended=()=>{tones.delete(voice);voice.disconnect();vol.disconnect()};
        voice.start(t);voice.stop(t+.34);
      }catch{}
    }
    function unlockSong(){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      try{audio ||=new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
    }
    const goals=[2,3,4,5,6];const n=Math.floor(Math.random()*goals.length);
    const targets=[goals[n],goals[(n+1+Math.floor(Math.random()*(goals.length-1)))%goals.length]];
    const result=new Promise(r=>{resolve=r});
    const bind=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal});
    const active=()=>isCurrent()&&!settled&&!closed&&!winning;
    function clear(){clearInterval(timer);timer=0;clearTimeout(danceTimer);danceTimer=0;}
    function finish(value){if(settled||closed)return;settled=true;clear();stopTune();if(audio)try{audio.close().catch(()=>{})}catch{};clearTimeout(winTimer);resolve(value);}
    function close(){
      if(closed)return;
      finish(null);closed=true;abort.abort();
      modal.classList.remove('on');modal.inert=true;modal.setAttribute('aria-hidden','true');
      if(original?.isConnected&&original.getClientRects().length)original.focus({preventScroll:true});
    }
    function btn(label,fn,attrs={}){
      const el=document.createElement('button');el.type='button';el.textContent=label;
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      bind(el,'click',()=>{if(!isCurrent()){finish(null);return}if(active()&&!missed)fn()});
      return el;
    }
    function label(str,cls='studio-prompt'){const el=document.createElement(cls==='studio-name'||cls==='studio-guide'?'span':'p');el.className=cls;el.textContent=str;return el}
    function miss(str){
      clear();missed=true;status.textContent=str;retry.hidden=false;play.hidden=true;
      board.querySelectorAll('button').forEach(b=>b.disabled=true);retry.focus({preventScroll:true});
    }
    function win(str){
      clear();winning=true;status.textContent=str;
      board.querySelectorAll('button').forEach(b=>b.disabled=true);skip.disabled=true;cancel.disabled=true;
      winTimer=setTimeout(()=>finish(isCurrent()?{solved:true,arts:kind}:null),reduced?15:330);
    }
    function grid(cls){const el=document.createElement('div');el.className=cls;board.append(el);return el}
    function render(){
      const refocus=board.contains(document.activeElement);
      const oldControl=boardPuzzle&&refocus?document.activeElement.getAttribute?.('data-puzzle-control'):null;
      board.replaceChildren();board.className='studio-board';play.hidden=true;retry.hidden=!missed;
      switch(kind){
        case '画':{
          const ink=scrollArt(sample);
          board.append(label('《'+sample[0]+'》'));
          const g=grid('studio-paint');
          tiles.forEach((part,i)=>{
            const b=btn('',()=>{
              if(picked===i){picked=-1;status.textContent='已取消这块。'}
              else if(picked<0){picked=i;status.textContent='再点另一块，交换位置。'}
              else{tiles=swap(tiles,picked,i);picked=-1;status.textContent='已交换。'}
              render();
              if(solvedScroll(tiles))win('六块画片归位了，画卷拼好了。');
            },{'aria-label':'第 '+(i+1)+' 格画片','aria-pressed':String(picked===i),'data-studio-cell':i});
            b.style.backgroundImage=ink;
            b.style.backgroundPosition=(part%3)*50+'% '+Math.floor(part/3)*100+'%';
            g.append(b);
          });
          board.append(btn(showSample?'收起小样':'看原画小样',()=>{showSample=!showSample;render();},{'aria-expanded':String(showSample),class:'studio-action'}));
          if(showSample){
            const thumb=grid('studio-paint-sample');
            thumb.style.backgroundImage=ink;
            thumb.setAttribute('role','img');thumb.setAttribute('aria-label','完整画卷《'+sample[0]+'》');
          }
          break;
        }
        case '舞':{
          const stage=grid('studio-dance-stage');
          const progress=label('踩中 0／6 拍');
          const dots=grid('studio-dance-count');
          dots.setAttribute('aria-hidden','true');
          for(let i=0;i<danceMoves.length;i++)dots.append(document.createElement('span'));
          const action=label('起袖','studio-guide');
          const feedback=label('点「开始」后，看踏步按钮上的字。','studio-dance-feedback');
          feedback.setAttribute('role','status');
          let beat=0,hits=0,lit=false,running=false,between=false;
          const hit=btn('等拍子',()=>{
            if(!running||between)return;
            if(!lit){feedback.textContent='还没亮，等「现在踏步」。';return}
            settleBeat(true);
          },{class:'studio-dance-hit'});
          hit.disabled=true;
          stage.append(action,hit,progress,feedback);
          function after(fn,ms){
            danceTimer=setTimeout(()=>{danceTimer=0;if(active())fn();else if(!isCurrent())finish(null)},ms);
          }
          function prepare(){
            if(beat===danceMoves.length){
              running=false;
              const result='踩中 '+hits+'／6 拍。';
              if(danceWins(hits))win(result+' 这段舞跳完了。');
              else miss(result+' 踩中四拍就能过，再来一次？');
              return;
            }
            between=false;action.textContent=(beat+1)+'／6 · '+danceMoves[beat];
            hit.textContent='等拍子';hit.classList.remove('is-landed');
            after(()=>{
              lit=true;hit.textContent='现在踏步';hit.classList.add('is-lit');
              after(()=>settleBeat(false),560);
            },sample[beat]);
          }
          function settleBeat(ok){
            clearTimeout(danceTimer);danceTimer=0;lit=false;between=true;
            if(ok)hits++;
            dots.children[beat].classList.add(ok?'is-hit':'is-miss');
            hit.classList.remove('is-lit');hit.classList.toggle('is-landed',ok);
            hit.textContent=ok?'踩中了':'这一拍错过了';
            feedback.textContent=ok?'好，等下一拍。':'漏一拍没关系，接着跳。';
            progress.textContent='踩中 '+hits+'／6 拍';
            beat++;after(prepare,350);
          }
          const start=btn('开始',()=>{
            if(running)return;
            running=true;start.disabled=true;hit.disabled=false;
            start.hidden=true;feedback.textContent='看按钮，亮了再点。';hit.focus({preventScroll:true});prepare();
          },{class:'studio-action'});
          board.append(start);
          break;
        }
        case '莳花':{
          const g=grid('studio-flower-bed');
          g.setAttribute('role','group');g.setAttribute('aria-label','三行三列花圃');
          for(let i=0;i<9;i++){
            const planted=puzzleValues.indexOf(i),mark=sample.goal.indexOf(i);
            const where='第 '+(Math.floor(i/3)+1)+' 行第 '+(i%3+1)+' 格';
            const flower=planted<0?'空格':flowerNames[planted]+'花盆';
            const target=mark<0?'':'，'+flowerNames[mark]+'花位';
            const cell=btn('',()=>puzzleClick(i),{'aria-label':where+'：'+(i===sample.stone?'石头':flower+target),
              'aria-pressed':String(puzzleSelected===i),'data-puzzle-cell':i});
            if(i===sample.stone){cell.classList.add('is-stone');cell.textContent='石';cell.disabled=true}
            if(mark>=0){
              const stamp=label(flowerNames[mark]+'位','studio-guide');
              stamp.classList.add('bed-mark');cell.append(stamp);
            }
            if(planted>=0){
              const plant=label(flowerNames[planted],'studio-name');plant.classList.add('bed-flower');plant.dataset.bloom=planted;cell.append(plant);
            }
            if(planted>=0&&planted===mark)cell.classList.add('is-home');
            if(puzzleTip?.[1]===i){
              cell.classList.add('is-next');cell.append(label('下一步','studio-guide'));
            }
            g.append(cell);
          }
          const placed=puzzleValues.filter((v,i)=>v===sample.goal[i]).length;
          board.append(label('已归位 '+placed+'／3 盆','studio-guide'));puzzleTools();break;
        }
        case '歌':{
          const phrase=sample[round], options=tails(phrase,offsets[round]);
          board.append(label('第 '+(round+1)+'／2 句 · 听最后三声'));
          const track=grid('studio-song-track');
          track.setAttribute('aria-hidden','true');
          for(let i=0;i<phrase.length;i++)track.append(document.createElement('span'));
          const cue=label('准备听示范','studio-guide');
          cue.setAttribute('aria-live','polite');board.append(cue);
          const controls=grid('studio-song-choices');
          const optionsBtns=[];
          function playTune(notes,isDemo){
            if(listen)return;
            listen=true;unlockSong();
            demo.setAttribute('aria-disabled','true');
            optionsBtns.forEach(b=>{b.disabled=true});
            let i=0;
            function next(){
              if(!active()||!listen)return;
              for(const x of track.children){x.textContent='';x.className='';}
              if(i===notes.length){
                listen=false;
                demo.removeAttribute('aria-disabled');
                optionsBtns.forEach(b=>{b.disabled=false});
                cue.textContent=isDemo?'从下面选出刚才的最后三声。':'可以再听示范，或确认接唱。';
                return;
              }
              const pitch=notes[i], dot=track.children[isDemo?i:i+2];
              dot.textContent='●';dot.dataset.pitch=pitch;dot.className='is-sounding';
              cue.textContent=(isDemo&&i>=2?'尾音 ':'')+pitchNames[pitch]+'音';
              hum(pitch);i++;previewTimer=setTimeout(next,i===notes.length?460:375);
            }
            next();
          }
          const demo=btn('听示范',()=>{demo.textContent='再听一遍';playTune(phrase,true)},{class:'studio-action'});
          board.insertBefore(demo,controls);
          options.forEach((arr,i)=>{
            const b=btn(arr.map(v=>pitchNames[v]).join(' · '),()=>{
              if(listen)return;
              choiceMade=i;
              optionsBtns.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
              confirm.disabled=false;playTune(arr,false);
            },{'aria-pressed':'false','data-song-choice':i});
            b.disabled=true;optionsBtns.push(b);controls.append(b);
          });
          const confirm=btn('确认接唱',()=>{
            if(listen||choiceMade===false)return;
            if(!sameTune(phrase.slice(-3),options[choiceMade])){
              const right=phrase.slice(-3).map(v=>pitchNames[v]).join('、');
              return miss('这句的尾音是'+right+'。再听听最后三声。');
            }
            if(round===1)return win('两句的尾音都接上了。');
            round++;choiceMade=false;
            status.textContent='第一句接上了，再听下一句。';render();
          },{class:'studio-action'});
          confirm.disabled=true;board.append(confirm);
          break;
        }
        case '医术':{
          const count=label('已拣 0／'+siftGoal+' 块');
          count.setAttribute('aria-live','polite');
          board.append(count);
          const tray=grid('studio-sieve');
          const tokenNames={石:'碎石',珠:'圆珠',叶:'叶片'};
          for(const [i,token] of [...sample].entries()){
            const cell=btn('',()=>{
              if(token!=='石'){status.textContent='这片是'+tokenNames[token]+'，要留在筛里。';return}
              if(sifted.has(i))return;
              sifted.add(i);cell.classList.add('is-cleared');cell.disabled=true;
              cell.setAttribute('aria-label','第 '+(i+1)+' 格，碎石已拣走');
              count.textContent='已拣 '+sifted.size+'／'+siftGoal+' 块';
              status.textContent='拣走一块碎石。';
              if(sifted.size===siftGoal)win('四块碎石都拣出了。');
              else if(document.activeElement===cell){
                tray.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
              }
            },{'aria-label':'第 '+(i+1)+' 格，'+tokenNames[token],'data-sift-token':token});
            const mark=document.createElement('span');mark.className='sieve-token';
            mark.style.transform='rotate('+([-17,12,28,-30][i%4])+'deg)';
            mark.setAttribute('aria-hidden','true');cell.append(mark);tray.append(cell);
          }
          break;
        }
        case '骑射':{
          board.append(label('第 '+(round+1)+'／2 靶'));
          const track=grid('studio-track');
          goal=targets[round];
          for(let i=0;i<9;i++){
            const cell=document.createElement('span');
            cell.textContent=i===goal?'靶':'·';cell.classList.toggle('aim',i===goal);
            cell.setAttribute('aria-hidden','true');track.append(cell);
          }
          const move=()=>{cursor=(cursor+1)%9;updateAim()};
          function updateAim(){[...track.children].forEach((v,i)=>v.classList.toggle('is-current',playing&&cursor===i));}
          const controls=grid('studio-ride-controls');
          const mode=btn(hand?'用连续瞄准':'用逐格瞄准',()=>{
            clear();hand=!hand;playing=false;frame=0;cursor=0;render();
          });
          const hit=btn('击靶',()=>{
            if(!playing)return;
            if(cursor!==goal)return miss('这一靶没中。准星到靶字上再点。');
            clear();playing=false;frame=0;cursor=0;
            if(round++)return win('两靶皆中。');
            status.textContent='第一靶已中。';render();
          });
          const moveButton=btn(hand?(playing?'移一格':'开始瞄准'):'开始瞄准',()=>{
            if(playing&&hand){move();status.textContent='准星第 '+(cursor+1)+' 格，靶心第 '+(goal+1)+' 格。';return}
            if(playing)return;
            playing=true;cursor=0;updateAim();hit.disabled=false;mode.disabled=true;
            moveButton.disabled=!hand;
            if(hand){moveButton.textContent='移一格';status.textContent='准星第 1 格，靶心第 '+(goal+1)+' 格。';}
            else timer=setInterval(()=>{
              if(!active()){finish(null);return}
              if(++frame>=27){miss('准星已经扫过三趟。可再试一次，或改用逐格瞄准。');return}
              move();
            },315);
          });
          hit.disabled=!playing;controls.append(moveButton,hit,mode);
          break;
        }
      }
      if(refocus){
        const selector=oldControl?'[data-puzzle-control="'+oldControl+'"]':boardPuzzle&&puzzleFocus>=0?'[data-puzzle-cell="'+puzzleFocus+'"]':'';
        const keep=selector?board.querySelector(selector+':not(:disabled)'):null;
        (keep||board.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
      }
    }
    function reset(){
      if(!active())return;
      clear();step=round=frame=cursor=0;playing=false;missed=false;stopTune();choiceMade=false;if(shuffled){tiles=shuffled.slice();picked=-1;showSample=false;}
      status.textContent='从头再来。';render();board.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    }
    choices.hidden=true;choices.replaceChildren();learn.hidden=true;order.hidden=true;order.replaceChildren();skip.disabled=false;cancel.disabled=false;
    title.textContent=names[kind];$id('artsKind').textContent=kind==='骑射'?'马球场 · 骑射':'才艺修习 · '+kind;
    $id('artsRules').textContent=rules[kind];status.textContent='';
    bind(retry,'click',reset);
    bind(skip,'click',()=>finish(isCurrent()?{solved:false,arts:kind}:null));
    bind(cancel,'click',()=>finish(null));bind(window,'pagehide',()=>finish(null));
    bind(document,'visibilitychange',()=>{if(document.hidden)finish(null)});
    bind(modal,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(null);}
      if(e.key!=='Tab')return;
      const focusable=[...modal.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
      e.preventDefault();if(!focusable.length)return;
      const i=focusable.indexOf(document.activeElement),next=i<0?(e.shiftKey?focusable.length-1:0):(i+focusable.length+(e.shiftKey?-1:1))%focusable.length;
      focusable[next].focus();
    });
    // If a save is swapped with the panel still open, cancel the old session.
    const ownerTimer=setInterval(()=>{if(!isCurrent())finish(null)},220);
    result.then(()=>clearInterval(ownerTimer));
    render();modal.inert=false;modal.setAttribute('aria-hidden','false');modal.classList.add('on');title.focus({preventScroll:true});
    return {result,close};
  }
  return {open,has:k=>Object.hasOwn(names,k),bonus,danceWins,sameTune,tails,swap,shuffleScroll,solvedScroll,moveFlower,firstMove,flowerBeds,siftLayouts,scrollArt,nextScroll,layouts};
})();
