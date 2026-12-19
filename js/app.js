/* ---------- 互動 ---------- */
const VIEWS={overview:vOverview,screen:vScreen,check:vCheck,holdings:vHoldings,trades:vTrades,wind:vWind};
const $=id=>document.getElementById(id);
function render(){
  gid=0;
  $('nav').innerHTML=TABS.map(t=>`<a href="#${t[0]}" class="${t[0]===state.tab?'on':''}" ${t[0]===state.tab?'aria-current="page"':''}>${t[1]}</a>`).join('');
  if(!DB)return;
  if(!series(state.code))state.code=STOCKS[0][0];
  $('app').innerHTML=VIEWS[state.tab]();
  const tw=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Taipei'})),m=tw.getHours()*60+tw.getMinutes(),d=tw.getDay();
  $('status').textContent=d&&d<6&&m>=540&&m<=810?'開盤中':'休市';
  save();
}
function go(tab){state.tab=tab;if(location.hash.slice(1)!==tab)location.hash=tab;else render();scrollTo(0,0)}
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
function copy(text){const el=$('copy-msg');navigator.clipboard.writeText(text).then(()=>{if(el)el.textContent=' 已複製'},()=>{if(el)el.textContent=' 無法複製，請改用手動選取'})}
function act(el){
  const a=el.dataset.act;
  if(a==='pick'){state.code=el.dataset.code;go('check');return}
  if(a==='method'){state.method=el.dataset.id}
  if(a==='buy'){const s=series(state.code),p=s.close[s.close.length-1],sh=+state.shares>0?+state.shares:1000;
    const type=state.ptype==='day'?'day':'week',ms=METHODS[type],method=ms.some(m=>m.id===state.method)?state.method:ms[0].id;
    state.holdings.push({code:state.code,name:s.name,shares:sh,cost:p,type,method,date:today()});
    state.trades.push({date:today(),code:state.code,name:s.name,side:'買',price:p,shares:sh,pnl:null});go('holdings');return}
  if(a==='add'){const cost=+$('h-cost').value,sh=+$('h-shares').value,code=$('h-code').value;
    if(!(cost>0)||!(sh>0)){$('h-msg').textContent='請填入大於 0 的股數和成本價';return}
    const [type,method]=$('h-method').value.split(':');
    state.holdings.push({code,name:series(code).name,shares:sh,cost,type,method,date:today()});
    state.trades.push({date:today(),code,name:series(code).name,side:'買',price:cost,shares:sh,pnl:null})}
  if(a==='sell'){const i=+el.dataset.i,h=state.holdings[i],p=+$('sell-'+i).value;if(!(p>0))return;
    state.trades.push({date:today(),code:h.code,name:h.name||h.code,side:'賣',price:p,shares:h.shares,pnl:(p-h.cost)*h.shares});state.holdings.splice(i,1)}
  if(a==='del'){state.holdings.splice(+el.dataset.i,1)}
  if(a==='csv'){const txt=$('csv').value;state.csv=txt;const rows=[];
    for(const line of txt.split(/\n/)){const m=line.trim().match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\s*[,\t ]\s*([\d.]+)(?:\s*[,\t ]\s*([\d.]+))?/);if(m)rows.push([`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`,+m[4],m[5]==null?null:+m[5]])}
    if(rows.length<180){save();$('csv-msg').textContent=`只讀到 ${rows.length} 筆有效資料，至少需要 180 筆`;return}
    rows.sort((x,y)=>x[0]<y[0]?-1:1);state.custom={name:'自訂資料',rows};delete cache.custom;state.code='custom'}
  if(a==='copy-wind'){copy('日期,收盤,風度,循環,站上\n'+windRows(state.windMarket).map(r=>`${r.date},${r.close},${WIND[r.level]},${CYC[r.cyc]},${r.cnt}/${RULES.cycleDays}`).join('\n'));return}
  if(a==='copy-trades'){copy('日期,代號,名稱,買賣,價格,股數,損益\n'+state.trades.map(t=>`${t.date},${t.code},${t.name},${t.side},${t.price},${t.shares},${t.pnl??''}`).join('\n'));return}
  render();
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el)act(el)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-act],div[data-act]')){e.preventDefault();act(e.target)}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='code'){state.code=t.value;render()}
  else if(t.id==='ptype'){state.ptype=t.value;state.method=METHODS[t.value][0].id;render()}
  else if(t.id==='shares'){state.shares=t.value;render()}
  else if(t.id==='windMarket'){state.windMarket=t.value;render()}
  else if(t.id==='onlyPass'){state.onlyPass=t.checked;render()}
  else if(t.id==='csv'){state.csv=t.value;save()}});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(VIEWS[h]){state.tab=h;render()}});
addEventListener('claude:export',e=>{if(state.tab==='wind')e.detail.setRows('#wind-table',windRows(state.windMarket).map(r=>({日期:r.date,收盤:String(r.close),風度:WIND[r.level],循環:CYC[r.cyc],站上:r.cnt+'/'+RULES.cycleDays})))});
const hot=window.claude?.hot;
async function start(d){load(d);
  try{await loadData()}catch(e){$('app').innerHTML='<section class="card"><b>讀不到資料檔</b><p class="sub">請先執行 python3 scripts/fetch.py 產生 data 資料夾，並用本機伺服器或網站網址開啟（直接雙擊 index.html 讀不到資料）。</p></section>';return}
  $('banner').textContent=`資料日期 ${DATA_DATE}，每天收盤後更新，不是即時報價。`;
  render()}
hot?.snapshot?.(()=>state);
hot?.ready?hot.ready(start):start(hot?.data??{});
