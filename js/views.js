/* ---------- 各分頁 ---------- */
const weekDir=w=>`週 MACD 柱${w.weekUp?'往上 ↗':'往下 ↘'}`;
function vOverview(){
  const us=MARKETS.slice(0,3).map(m=>({m,w:windNow(series(m.id))}));
  const others=MARKETS.slice(3).map(m=>({m,w:windNow(series(m.id))}));
  const alerts=state.holdings.filter(h=>holdStatus(h).hit).length;
  return `<section class="dash">
    <h2 style="text-align:center;font-size:20px">美國風度儀表板</h2>
    <p class="sub" style="text-align:center;margin:4px 0 8px">指針看當天風度，「大環境」看近 ${RULES.cycleDays} 天。</p>
    <div class="us-top">
      <div><div class="us-gauge">${gauge(us.map(x=>({angle:x.w.angle,color:x.m.color,label:x.m.name+WIND[x.w.level]})),true)}</div>
        <div class="legend">${us.map(x=>`<span style="color:${x.m.color}">▲ ${x.m.name}</span>`).join('')}</div></div>
      <div class="trio">${us.map(x=>`<div><span class="iname" style="color:${x.m.color}">${x.m.name}</span>
        <span class="ival num">${fmt(x.w.close)}</span><span class="chg num ${chgCls(x.w.chg)}">${pct(x.w.chg)}</span>
        <span>${pill(x.w.level).replace('</span>',` ${x.w.streak} 天</span>`)}</span>
        <span class="small">大環境 <b>${CYC[x.w.cyc]}</b><br>${RULES.cycleDays} 天站上 20MA ${x.w.cnt} 天<br>${weekDir(x.w)}</span></div>`).join('')}</div>
    </div>
    <p class="small" style="margin:12px 0 0">${series('dji').dates.slice(-1)[0]} 收盤</p>
  </section>
  <div class="grid g2">${others.map(x=>`<section class="dash mini">
      <div class="mg">${gauge([{angle:x.w.angle,label:x.m.name+WIND[x.w.level]}])}</div>
      <div class="row"><span class="iname">${x.m.name}</span><span class="small">${x.m.idx}</span></div>
      <div class="row"><span class="ival num">${fmt(x.w.close)}</span><span class="chg num ${chgCls(x.w.chg)}">${pct(x.w.chg)}</span></div>
      <div class="row"><span>${pill(x.w.level).replace('</span>',` ${x.w.streak} 天</span>`)}</span><span class="small">${CYC[x.w.cyc]}・${x.w.cnt}/${RULES.cycleDays}</span></div>
      <div class="small">${weekDir(x.w)}</div>
    </section>`).join('')}</div>
  <section class="card"><h2>我的庫存</h2><p class="sub" style="margin:6px 0 0">${state.holdings.length?`持有 ${state.holdings.length} 檔，${alerts?`<span class="tag alert">${alerts} 檔出現賣出訊號</span>`:'<span class="tag ok">沒有賣出訊號</span>'}`:'還沒有庫存。到「體檢」通過後可以加入。'}</p></section>
  ${rulesCard()}`;
}
function rulesCard(){return `<section class="card"><details><summary>目前使用的判定規則</summary><ul class="rules">
  <li>強風：收盤在 20MA 之上，日 MACD 柱比前一天長。亂流：在 20MA 之上，但柱比前一天短。</li>
  <li>陣風：收盤在 20MA 之下，但日 MACD 柱比前一天長。無風：在 20MA 之下，柱也比前一天短。</li>
  <li>大環境（門檻是這個工具自訂的）：近 ${RULES.cycleDays} 天站上 20MA 滿 ${RULES.cycleStrong} 天是強風循環，${RULES.cycleWeak} 天以下是無風循環，中間是循環交界。</li>
  <li>體檢三關：① 櫃買指數當天是強風或亂流（這一關的標準是自訂的）② 個股符合策略的選股條件 ③ 買點。上班族型用週趨勢風箏，打工型用強勢日風箏。</li>
  <li>上班族型的買點（「靠近」的範圍是自訂的）：當天收跌，而且收盤離 5 日線不超過 ${RULES.nearMA*100}%。</li></ul></details></section>`}

function vScreen(){
  const ids=Object.keys(STRATS);
  const rows=STOCKS.map(k=>{const s=series(k[0]),i=s.close.length-1,r={};ids.forEach(id=>r[id]=strat(s,id));return {k,s,p:s.close[i],chg:s.close[i]/s.close[i-1]-1,r}})
    .filter(x=>!state.onlyPass||ids.some(id=>stratOk(x.r[id])));
  const v=r=>r.error?'<span class="sub">—</span>':stratOk(r)?'<span class="tag ok">符合</span>':`<span class="sub">差 ${r.conds.filter(c=>c.ok===false).length} 項</span>`;
  return `<section class="card"><h2>選股</h2><p class="sub" style="margin:4px 0 12px">成交金額前 ${STOCKS.length} 檔，依四種策略的選股條件篩選。點一列進入體檢。</p>
    <label style="flex-direction:row;align-items:center;gap:8px;color:var(--ink)"><input type="checkbox" id="onlyPass" ${state.onlyPass?'checked':''}> 只看至少符合一種策略的</label></section>
  <section class="card scroll"><table id="screen-table"><thead><tr><th>代號</th><th>名稱</th><th>收盤</th><th>漲跌</th><th>成交金額</th><th>營收 YoY</th>${ids.map(id=>`<th>${STRATS[id]}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(x=>`<tr class="click" data-act="pick" data-code="${x.k[0]}" tabindex="0"><td class="num">${x.k[0]}</td><td>${x.k[1]}</td><td class="num">${fmt(x.p)}</td><td class="num chg ${chgCls(x.chg)}">${pct(x.chg)}</td><td class="num">${x.s.amt[x.s.amt.length-1].toFixed(1)} 億</td><td class="num chg ${x.s.rev?chgCls(x.s.rev[x.s.rev.length-1].yoy):''}">${x.s.rev?pct(x.s.rev[x.s.rev.length-1].yoy):'—'}</td>${ids.map(id=>`<td>${v(x.r[id])}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${6+ids.length}" class="empty">今天沒有符合任何策略的個股</td></tr>`}
  </tbody></table></section>`;
}

const WORD={yes:'可以買',no:'不要買',wait:'再等等'};
function verdictCard(r,title){
  if(r.error)return `<section class="card"><b>${title}</b><p class="err">${r.error}</p></section>`;
  const g=r.gates[r.stop],mark={pass:'✓ 通過',fail:'✕ 未過',na:'• 未判定'};
  return `<section class="verdict ${r.verdict}"><h1>${WORD[r.verdict]}</h1><div>${title}</div>
    <div class="gates">${r.gates.map((x,i)=>`<div class="gate ${x.status}"><b>${mark[x.status]}</b>${'①②③'[i]} ${x.name}</div>`).join('')}</div>
    ${g?`<b>卡在第 ${'①②③'[r.stop]} 關・${g.name}</b><div>${g.reason}</div><div class="next"><b>下一步</b>：${g.next}</div>`:`<b>三關都通過</b><div class="next"><b>買點</b>：${r.tip}</div>`}
    ${r.warn&&r.gates[0].status==='pass'?`<div class="next"><b>提醒</b>：${r.warn}</div>`:''}
    <details class="conds"><summary>個股條件明細</summary><ul>${r.conds.map(c=>`<li class="${c.ok===null?'na':c.ok?'pass':'fail'}">${c.ok===null?'–':c.ok?'✓':'✕'} ${c.t}${c.ok===null?'（沒有資料，略過）':''}</li>`).join('')}</ul></details></section>`;
}
function vCheck(){
  const s=series(state.code),type=state.ptype==='day'?'day':'week',other=type==='week'?'day':'week';
  const main=checkStock(s,type),alt=checkStock(s,other);
  const p=planInfo(s),price=p.price,sh=+state.shares>0?+state.shares:1000;
  const ms=METHODS[type],mid=ms.some(m=>m.id===state.method)?state.method:ms[0].id;
  const plan=`<section class="card stack"><div class="sub" style="font-weight:700">買後計畫・${TYPES[type]}</div>
    <div>買 <b class="num">${fmt(price)}</b> × ${fmt0(sh)} 股${+state.shares>0?'':'（沒填股數，先用 1 張估算）'}，共 <b class="num">${fmt0(price*sh)}</b> 元</div>
    <b>未滿 10%：選一種賣法</b>
    ${ms.map(m=>{const v=m.price&&m.price(price,p);return `<div class="opt ${mid===m.id?'on':''}" data-act="method" data-id="${m.id}" role="radio" aria-checked="${mid===m.id}" tabindex="0"><span>${mid===m.id?'●':'○'}</span><span>${m.t}<small>${v?'收盤跌破就賣':m.note||'無固定價位'}</small></span>${v?`<span class="p num">${fmt(v)}</span>`:''}</div>`}).join('')}
    <b>滿 10% 之後（漲到 ${fmt(price*(1+RULES.target))}）：開始放風箏，停利擇一</b>
    <ul class="rules" style="margin:0">${KITE[type].map(t=>`<li>${t}</li>`).join('')}</ul>
    <div><button class="btn" data-act="buy">依這個計畫加入庫存</button></div></section>`;
  return `<section class="card"><h2>體檢</h2><div class="form" style="margin-top:10px">
      <label>股票<select id="code">${STOCKS.map(k=>`<option value="${k[0]}" ${state.code===k[0]?'selected':''}>${k[0]} ${k[1]}</option>`).join('')}${state.custom?`<option value="custom" ${state.code==='custom'?'selected':''}>自訂資料（${state.custom.rows.length} 天）</option>`:''}</select></label>
      <label>我的類型<select id="ptype"><option value="week" ${type==='week'?'selected':''}>上班族型（不看盤，做幾週到幾個月）</option><option value="day" ${type==='day'?'selected':''}>打工型（可看盤，做幾天到幾週）</option></select></label>
      <label>股數（選填）<input id="shares" type="number" min="1" step="1" inputmode="numeric" placeholder="1000" value="${state.shares}"></label>
    </div><p class="sub" style="margin:10px 0 0">${s.name}・收盤 <b class="num">${fmt(price)}</b>・${s.dates[s.dates.length-1]}${s.rev?'・月營收 YoY '+s.rev.map(r=>r.month.slice(5)+' 月 '+pct(r.yoy)).join('、'):''}</p></section>
  ${verdictCard(main,TYPES[type])}
  <section class="card"><details><summary>${TYPES[other].split('｜')[0]}：${alt.error?'資料不足':WORD[alt.verdict]}</summary><div style="margin-top:12px">${verdictCard(alt,TYPES[other])}</div></details></section>
  ${plan}
  <section class="card"><details ${state.csv?'open':''}><summary>用自己的真實資料體檢</summary>
    <p class="sub">每行貼一筆「日期,收盤價,成交金額（億）」，日期由舊到新，例如 2026-12-18,2125,350。成交金額可以不填，相關條件會略過。至少 180 個交易日。</p>
    <textarea id="csv" rows="5" style="width:100%" placeholder="2026-03-02,1890,280&#10;2026-03-03,1905,310">${state.csv.replace(/</g,'&lt;')}</textarea>
    <div style="display:flex;gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap"><button class="btn ghost" data-act="csv">套用這份資料</button><span class="err" id="csv-msg"></span></div></details></section>`;
}

function holdStatus(h){
  const s=series(h.code);
  if(!s)return {missing:true,price:h.cost,gain:0,hit:false,rule:'',name:h.name||'',type:h.type==='day'?'day':'week'};
  const p=planInfo(s),price=p.price,gain=price/h.cost-1,type=h.type==='day'?'day':'week';
  const m=METHODS[type].find(m=>m.id===h.method)||METHODS[type][0];
  if(gain>=RULES.target)h.kite=true;
  let hit,rule;
  if(h.kite){rule=`放風箏中：快跌回 +10%（${fmt(h.cost*(1+RULES.target))}）就賣`;hit=gain<=RULES.target+.01}
  else{rule=m.t;hit=m.hit(h,p)}
  return {price,gain,hit,rule,name:s.name,type};
}
function vHoldings(){
  const list=state.holdings.map((h,i)=>({h,i,st:holdStatus(h)}));
  const cost=list.reduce((a,x)=>a+x.h.cost*x.h.shares,0),val=list.reduce((a,x)=>a+x.st.price*x.h.shares,0);
  const tag=st=>st.missing?'<span class="tag info">這檔不在今天的資料範圍，請把代號加進 scripts/watchlist.txt</span>':st.hit===null?'<span class="tag info">請自己看 K 線</span>':st.hit?'<span class="tag alert">賣出訊號</span>':'<span class="tag ok">續抱</span>';
  return `<section class="card"><h2>庫存</h2>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin-top:12px"><div class="tile"><b class="num">${list.length}</b>持有檔數</div><div class="tile"><b class="num" style="font-size:20px;line-height:39px">${fmt0(val)}</b>市值</div><div class="tile"><b class="num chg ${chgCls(val-cost)}" style="font-size:20px;line-height:39px">${cost?pct(val/cost-1):'—'}</b>未實現</div></div></section>
  ${list.map(({h,i,st})=>`<section class="card hold"><div><b>${h.code} ${st.name}</b> <span class="sub">${h.date} 買進・${TYPES[st.type].split('｜')[0]}</span><br>
      <span class="num">${fmt0(h.shares)} 股・成本 ${fmt(h.cost)}・現價 ${fmt(st.price)}</span> <b class="num chg ${chgCls(st.gain)}">${pct(st.gain)}</b><br>
      <span class="sub">賣法：${st.rule}</span> ${tag(st)}</div>
    <div class="acts"><input id="sell-${i}" type="number" step="0.01" value="${st.price}" aria-label="賣出價"><button class="btn sm" data-act="sell" data-i="${i}">賣出</button><button class="btn sm ghost" data-act="del" data-i="${i}">移除</button></div></section>`).join('')||'<section class="card empty">還沒有庫存。可以從「體檢」加入，或用下面的表單補登。</section>'}
  <section class="card"><b>補登庫存</b><div class="form" style="margin-top:10px">
    <label>股票<select id="h-code">${STOCKS.map(k=>`<option value="${k[0]}">${k[0]} ${k[1]}</option>`).join('')}</select></label>
    <label>股數<input id="h-shares" type="number" min="1" value="1000"></label>
    <label>成本價<input id="h-cost" type="number" step="0.01" placeholder="買進價"></label>
    <label>賣法<select id="h-method">${Object.keys(METHODS).map(t=>`<optgroup label="${TYPES[t].split('｜')[0]}">${METHODS[t].map(m=>`<option value="${t}:${m.id}">${m.t}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <button class="btn" data-act="add">加入</button></div><p class="err" id="h-msg"></p></section>`;
}
function vTrades(){
  const sells=state.trades.filter(t=>t.side==='賣'),pnl=sells.reduce((a,t)=>a+t.pnl,0),win=sells.filter(t=>t.pnl>0).length;
  return `<section class="card"><h2>交易紀錄</h2>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin:12px 0"><div class="tile"><b class="num">${state.trades.length}</b>筆數</div><div class="tile"><b class="num chg ${chgCls(pnl)}" style="font-size:20px;line-height:39px">${fmt0(pnl)}</b>已實現損益</div><div class="tile"><b class="num">${sells.length?Math.round(win/sells.length*100)+'%':'—'}</b>勝率</div></div>
    <button class="btn ghost" data-act="copy-trades">複製 CSV</button> <span class="sub" id="copy-msg"></span></section>
  <section class="card scroll"><table id="trade-table"><thead><tr><th>日期</th><th>股票</th><th>買賣</th><th>價格</th><th>股數</th><th>損益</th></tr></thead><tbody>
  ${state.trades.slice().reverse().map(t=>`<tr><td class="num">${t.date}</td><td>${t.code} ${t.name}</td><td>${t.side}</td><td class="num">${fmt(t.price)}</td><td class="num">${fmt0(t.shares)}</td><td class="num chg ${t.pnl==null?'':chgCls(t.pnl)}">${t.pnl==null?'':fmt0(t.pnl)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">還沒有交易。買進與賣出會自動記在這裡。</td></tr>'}
  </tbody></table></section>`;
}
function windRows(id){const s=series(id),w=windAll(s),o=[];for(let i=s.close.length-1;i>=0&&w[i];i--)o.push({date:s.dates[i],close:s.close[i],...w[i]});return o}
function vWind(){
  const all=windRows(state.windMarket),rows=all.slice(0,60),cnt=[0,0,0,0];rows.forEach(r=>cnt[r.level]++);
  return `<section class="card"><h2>風度紀錄</h2>
    <label style="margin:10px 0">市場<select id="windMarket">${MARKETS.map(m=>`<option value="${m.id}" ${m.id===state.windMarket?'selected':''}>${m.name}${m.idx===m.name?'':'｜'+m.idx}</option>`).join('')}</select></label>
    <p class="sub" style="margin:0 0 8px">最近 60 個交易日的風度分布</p>
    <div class="tiles">${[3,2,1,0].map(l=>`<div class="tile"><b class="num">${cnt[l]}</b>${WIND[l]}</div>`).join('')}</div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap"><span class="sub">共存 ${all.length} 天（只存收盤定案值）<span id="copy-msg"></span></span><button class="btn ghost" data-act="copy-wind">複製 CSV</button></div></section>
  <section class="card scroll"><table id="wind-table"><thead><tr><th>日期</th><th>收盤</th><th>風度</th><th>循環</th><th>站上</th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td class="num">${r.date.slice(2)}</td><td class="num">${fmt(r.close)}</td><td>${pill(r.level)}</td><td>${cycPill(r.cyc)}</td><td class="num">${r.cnt}/${RULES.cycleDays}</td></tr>`).join('')}
  </tbody></table></section>`;
}
