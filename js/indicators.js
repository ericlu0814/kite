/* ---------- 指標 ---------- */
function sma(a,n){const o=[];let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];o.push(i>=n-1?s/n:null)}return o}
function ema(a,n){const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[0];o.push(e)}return o}
function osc(a){const f=ema(a,12),s=ema(a,26),dif=f.map((v,i)=>v-s[i]),dea=ema(dif,9);return dif.map((v,i)=>v-dea[i])}
function weekly(s){const w=[];let key=null;s.dates.forEach((d,i)=>{const t=new Date(d+'T00:00:00Z');const k=t-((t.getUTCDay()+6)%7)*864e5;if(k!==key){w.push(s.close[i]);key=k}else w[w.length-1]=s.close[i]});return w}
/* MACD 柱（OSC）用台灣看盤軟體慣用的需求指數 DI＝（最高＋最低＋收盤×2）÷4 來算，不是只用收盤價。
   沒有最高最低價的資料（例如自己貼上的 CSV）才退回用收盤價 */
function oscD(s){
  if(s._od)return s._od;
  const src=s.high&&s.low?s.close.map((c,i)=>s.high[i]!=null&&s.low[i]!=null?(s.high[i]+s.low[i]+2*c)/4:c):s.close;
  return s._od=osc(src);
}
function oscW(s){
  if(s._ow)return s._ow;
  const hl=s.high&&s.low,w=[];let key=null;
  s.dates.forEach((d,i)=>{const t=new Date(d+'T00:00:00Z'),k=t-((t.getUTCDay()+6)%7)*864e5,c=s.close[i],h=hl&&s.high[i]!=null?s.high[i]:c,l=hl&&s.low[i]!=null?s.low[i]:c;
    if(k!==key){w.push({h,l,c});key=k}else{const b=w[w.length-1];b.h=Math.max(b.h,h);b.l=Math.min(b.l,l);b.c=c}});
  return s._ow=osc(w.map(b=>(b.h+b.l+2*b.c)/4));
}
