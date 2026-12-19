/* ---------- 規則（依課程講義；標「自訂」的是講義沒給數字、由這個工具自己定的） ---------- */
const WIND=['無風','陣風','亂流','強風'];
const CYC={0:'無風循環',1:'循環交界',3:'強風循環'};
const RULES={
  cycleDays:15,     // 自訂：大環境看近幾天
  cycleStrong:11,   // 自訂：站上 20MA 滿幾天算強風循環
  cycleWeak:7,      // 自訂：站上 20MA 不超過幾天算無風循環
  target:.10,       // 講義：帳面 +10% 之後改用停利規則
  nearMA:.03,       // 自訂：收盤離 5 日線多近算「靠近」
};

/* 風度（講義）：站上 20MA 且日 MACD 柱（用 DI 算）比前一天長＝強風，站上但縮短＝亂流；
   20MA 之下但柱變長＝陣風，之下且縮短＝無風 */
function windAll(s){
  if(s._w)return s._w;
  const c=s.close,m20=sma(c,20),o=oscD(s),rows=[];
  for(let i=0;i<c.length;i++){
    if(m20[i]==null||i<1){rows.push(null);continue}
    const a20=c[i]>=m20[i],up=o[i]>o[i-1];
    const level=a20?(up?3:2):(up?1:0);
    let cnt=0;for(let j=Math.max(0,i-RULES.cycleDays+1);j<=i;j++)if(m20[j]!=null&&c[j]>=m20[j])cnt++;
    const cyc=cnt>=RULES.cycleStrong?3:cnt<=RULES.cycleWeak?0:1;
    rows.push({level,cnt,cyc,dev:c[i]/m20[i]-1});
  }
  return s._w=rows;
}
function windNow(s){
  const w=windAll(s),i=s.close.length-1,r=w[i];let streak=1;
  for(let j=i-1;j>=0&&w[j]&&w[j].level===r.level;j--)streak++;
  /* 指針角度（0＝最左、180＝最右），依截圖反推：無風 0–60、陣風 60–90、亂流 90–120、強風 120–180；
     區間內的位置看收盤離 20MA 多遠，每 1% 走 6 度，離 20MA 10% 就到底 */
  const base=[60,90,90,120][r.level],lo=[0,60,90,120][r.level],hi=[60,90,120,180][r.level];
  const angle=Math.min(hi,Math.max(lo,base+r.dev*600));
  const wk=weekly(s),ow=oscW(s),k=wk.length-1;
  return {...r,streak,angle,close:s.close[i],chg:s.close[i]/s.close[i-1]-1,weekUp:ow[k]>ow[k-1]};
}

/* 四種選股策略的條件（講義）。ok 為 null 代表沒有資料可判斷，不算未過 */
const STRATS={week:'週趨勢風箏',sweek:'強勢週風箏',day:'強勢日風箏',pull:'拉回日風箏'};
function monthly(s){const m=[];let key='';s.dates.forEach((d,i)=>{const k=d.slice(0,7);if(k!==key){m.push(s.close[i]);key=k}else m[m.length-1]=s.close[i]});return m}
function strat(s,id){
  const c=s.close,i=c.length-1,w=weekly(s),k=w.length-1;
  if(i<60||k<35)return {error:'資料不足，至少需要約 36 週（180 個交易日）'};
  const o=oscD(s),ow=oscW(s),m5=sma(c,5),m20=sma(c,20),m60=sma(c,60);
  const amt=s.amt?s.amt[i]:null,amt15=s.amt?s.amt.slice(-15).reduce((a,b)=>a+b,0)/15:null;
  const lots=s.vol?s.vol[i]:amt==null?null:amt*1e8/c[i]/1000;
  const A=(t,ok,why,next)=>({t,ok,why,next});
  const big=(v,t)=>A(t,v==null?null:v>1,`${t.replace(' > 1 億','')}要大於 1 億（目前 ${v==null?'—':v.toFixed(1)} 億）`,'換一檔成交金額夠大的');
  if(id==='week')return {conds:[
    A('本週 OSC > 0',ow[k]>0,`週線動能要在 0 軸之上（${ow[k].toFixed(2)}）`,'等「本週 OSC > 0」成立再體檢，或換一檔'),
    A('本週 OSC > 前一週 OSC',ow[k]>ow[k-1],'本週的週 MACD 柱要比上週長','等週 MACD 柱重新往上走，或換一檔'),
    A('前一週 OSC < 0',ow[k-1]<0,`週線起點已經過了（上週 OSC ${ow[k-1].toFixed(2)} 已在 0 軸之上）`,'等下一次週 OSC 由負翻正，或換一檔'),
    big(amt,'成交金額 > 1 億')]};
  if(id==='sweek')return {conds:[
    A('本週 OSC > 0',ow[k]>0,`週線動能要在 0 軸之上（${ow[k].toFixed(2)}）`,'等「本週 OSC > 0」成立再體檢，或換一檔'),
    A('本週 OSC > 前一週 OSC',ow[k]>ow[k-1],'本週的週 MACD 柱要比上週長','等週 MACD 柱重新往上走，或換一檔'),
    A('當日 OSC > 0',o[i]>0,`日線動能要在 0 軸之上（${o[i].toFixed(2)}）`,'等「當日 OSC > 0」成立再體檢，或換一檔'),
    A('當日 OSC > 前一日 OSC',o[i]>o[i-1],'今天的日 MACD 柱要比昨天長','等日 MACD 柱重新往上走'),
    A('多頭排列 5MA > 20MA > 60MA',m5[i]>m20[i]&&m20[i]>m60[i],'均線要多頭排列（5MA > 20MA > 60MA）','等均線排列好，或換一檔'),
    big(amt15,'近 15 日平均成交金額 > 1 億')]};
  if(id==='day'){
    const m=monthly(s),q=m.length-1;let vcp=q<7?null:false;
    if(q>=7)for(let n=1;n<=6;n++)if(m[q-n]>=m[q-n-1]*1.2)vcp=true;
    return {conds:[
    A('近 6 個月有單月漲 20% 以上',vcp,'過去 6 個月要有一個月的月收盤比前一個月高 20% 以上','換一檔近期有大漲過的強勢股'),
    A('日成交量 ≥ 1,000 張',lots==null?null:lots>=1000,`日成交量要滿 1,000 張（目前約 ${lots==null?'—':fmt0(lots)} 張）`,'換一檔成交量夠大的'),
    A('5MA > 20MA',m5[i]>m20[i],'5 日線要在 20 日線之上','等 5 日線站回 20 日線之上，或換一檔'),
    A('5MA > 60MA',m5[i]>m60[i],'5 日線要在 60 日線之上','等 5 日線站回 60 日線之上，或換一檔'),
    big(amt,'日成交金額 > 1 億'),
    A('當日 OSC > 前一日 OSC',o[i]>o[i-1],'今天的日 MACD 柱要比昨天長','等日 MACD 柱重新往上走，或換一檔')]};
  }
  const lastWeek=w[k-1]/w[k-2]-1;
  return {conds:[
    big(amt,'日成交金額 > 1 億'),
    A('前一週漲幅 ≥ 15%',lastWeek>=.15,`前一週漲幅要滿 15%（目前 ${pct(lastWeek)}）`,'換一檔上週大漲過的'),
    A('今天是下跌的',c[i]<c[i-1],'要等拉回下跌的日子（今天收漲）','等它拉回的那天再看')]};
}
const stratOk=r=>!r.error&&r.conds.every(x=>x.ok!==false);

/* 體檢三關：① 大環境（櫃買循環）② 個股條件（策略條件）③ 買進時機（買點建議） */
function checkStock(s,type){
  const c=s.close,i=c.length-1,r=strat(s,type);
  if(r.error)return r;
  const mkt=windNow(series('otc'));
  /* 自訂：櫃買當天是強風或亂流（站上 20MA）就通過；循環不是強風循環時在卡片上提醒 */
  const g1={name:'大環境',status:mkt.level>=2?'pass':'fail',
    reason:`櫃買指數今天是${WIND[mkt.level]}（在 20MA 之下），目前是${CYC[mkt.cyc]}`,
    next:'行情不好就休息，等櫃買回到強風或亂流再體檢'};
  const warn=mkt.cyc===3?'':`櫃買目前是${CYC[mkt.cyc]}（近 ${RULES.cycleDays} 天站上 20MA ${mkt.cnt} 天），${mkt.cyc===1?'循環交界最危險':'勝率偏低'}，部位要小。`;
  const bad=r.conds.find(x=>x.ok===false);
  const g2={name:'個股條件',status:bad?'fail':'pass',reason:bad&&bad.why,next:bad&&bad.next};
  let g3={name:'買進時機',status:'pass'},tip;
  if(type==='week'){
    const m5=sma(c,5)[i],gap=c[i]/m5-1;
    tip='尾盤下午 1 點以後買；不要看到大漲才追，也不要一開盤就衝進去。';
    if(c[i]>=c[i-1])g3={name:'買進時機',status:'fail',reason:'要買在尾盤下跌的那天（今天收漲）',next:'等收跌的日子，下午 1 點以後再買'};
    else if(Math.abs(gap)>RULES.nearMA)g3={name:'買進時機',status:'fail',reason:`要買在靠近 5 日線的位置（5 日線 ${fmt(m5)}，目前距離 ${pct(gap)}）`,next:'等股價回到 5 日線附近再買'};
  }else tip='上午 10 點以後找點買進，選一個自己買得下去的位置。';
  const gates=[g1,g2,g3],stop=gates.findIndex(g=>g.status==='fail');
  if(stop>=0)for(let j=stop+1;j<3;j++)gates[j]={name:gates[j].name,status:'na'};
  return {gates,stop,verdict:stop<0?'yes':stop===2?'wait':'no',price:c[i],conds:r.conds,tip,warn};
}

/* 賣法（講義）：帳面未滿 10% 擇一；滿 10% 之後改用停利規則 */
function planInfo(s){
  const c=s.close,i=c.length-1,w=weekly(s),k=w.length-1,ow=oscW(s);
  return {price:c[i],m5w:k>=4?sma(w,5)[k]:null,m5d:sma(c,5)[i],shrink:ow[k]<ow[k-1],belowPrev:w[k]<w[k-1]};
}
const daysHeld=h=>Math.floor((Date.now()-new Date(h.date+'T00:00:00+08:00'))/864e5);
const METHODS={
  week:[
    {id:'m1',t:'週五收盤，週 MACD 柱縮短',hit:(h,p)=>p.shrink},
    {id:'m2',t:'週五收盤低於上週五',hit:(h,p)=>p.belowPrev},
    {id:'m3',t:'跌破 5 週線',price:(cost,p)=>p.m5w,hit:(h,p)=>p.m5w!=null&&p.price<p.m5w},
  ],
  day:[
    {id:'d1',t:'跌破買進當天的紅 K',note:'自己看 K 線',hit:()=>null},
    {id:'d2',t:'跌 5% 就走',price:cost=>cost*.95,hit:(h,p)=>p.price<=h.cost*.95},
    {id:'d3',t:'三天沒漲超過 5% 就走',note:'看天數',hit:(h,p)=>daysHeld(h)>=3&&p.price<h.cost*1.05},
  ],
};
const KITE={
  week:['快跌回 +10% 時，一律賺錢先賣','當週價格沒有再創高','當週五尾盤比上週低','跌破自己設定的均線'],
  day:['快跌回 +10% 時，一律賺錢先賣','當週五尾盤比上週低','收盤跌破 5 日線'],
};
const TYPES={week:'上班族型｜週趨勢風箏',day:'打工型｜強勢日風箏'};
