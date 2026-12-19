/* ---------- 資料：讀 data/ 裡由 scripts/fetch.py 產生的檔案 ---------- */
const MARKETS=[
  {id:'dji',name:'道瓊',idx:'道瓊工業',last:49574.63,vol:.009,color:'var(--dji)'},
  {id:'ixic',name:'那斯達克',idx:'NASDAQ',last:24888.18,vol:.012,color:'var(--ixic)'},
  {id:'sox',name:'費半',idx:'費城半導體',last:10194.41,vol:.018,color:'var(--sox)'},
  {id:'n225',name:'日本',idx:'日經 225',last:60482.35,vol:.011},
  {id:'kospi',name:'韓國',idx:'KOSPI',last:5150.48,vol:.012},
  {id:'twii',name:'台灣',idx:'加權指數',last:31256.80,vol:.011},
  {id:'otc',name:'櫃買',idx:'櫃買指數',last:300.16,vol:.015},
];
let DATA_DATE='',STOCKS=[],DB=null;   // STOCKS：[代號, 名稱, 最新收盤]，依成交金額排序
async function loadData(){
  const get=u=>fetch(u,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.json()});
  const [m,s]=await Promise.all([get('data/markets.json'),get('data/stocks.json')]);
  DB={markets:m.markets,cal:s.cal,stocks:{},updated:s.updated};
  s.stocks.forEach(x=>DB.stocks[x.code]=x);
  STOCKS=s.stocks.map(x=>[x.code,x.name,x.c[x.c.length-1]]);
  DATA_DATE=s.date;
}
const cache={};
/* 回傳 {id,name,dates,close,amt（億）,vol（張）,rev,mkt}；找不到回傳 null */
function series(id){
  if(cache[id])return cache[id];
  let s=null;
  if(id==='custom'){if(state.custom)s={id,name:state.custom.name||'自訂資料',dates:state.custom.rows.map(r=>r[0]),close:state.custom.rows.map(r=>r[1]),amt:state.custom.rows.every(r=>r[2]!=null)?state.custom.rows.map(r=>r[2]):null}}
  else if(DB.markets[id]){const m=MARKETS.find(m=>m.id===id);s={id,name:m?m.name:id,dates:DB.markets[id].dates,close:DB.markets[id].close,high:DB.markets[id].high,low:DB.markets[id].low}}
  else if(DB.stocks[id]){const x=DB.stocks[id];s={id,name:x.name,mkt:x.mkt,dates:x.dates||DB.cal.slice(-x.n),close:x.c,high:x.h,low:x.l,amt:x.a,vol:x.v,rev:x.rev}}
  if(s)cache[id]=s;
  return s;
}
