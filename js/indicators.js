/* ---------- 指標 ---------- */
function sma(a,n){const o=[];let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];o.push(i>=n-1?s/n:null)}return o}
function ema(a,n){const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i?a[i]*k+e*(1-k):a[0];o.push(e)}return o}
function osc(a){const f=ema(a,12),s=ema(a,26),dif=f.map((v,i)=>v-s[i]),dea=ema(dif,9);return dif.map((v,i)=>v-dea[i])}
function weekly(s){const w=[];let key=null;s.dates.forEach((d,i)=>{const t=new Date(d+'T00:00:00Z');const k=t-((t.getUTCDay()+6)%7)*864e5;if(k!==key){w.push(s.close[i]);key=k}else w[w.length-1]=s.close[i]});return w}
