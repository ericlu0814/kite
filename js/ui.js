/* ---------- 顯示工具 ---------- */
const fmt=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt0=v=>Math.round(v).toLocaleString('en-US');
const pct=v=>(v>=0?'+':'')+(v*100).toFixed(2)+'%';
const chgCls=v=>v>=0?'up':'down';
const pill=l=>`<span class="pill w${l}">${WIND[l]}</span>`;
const cycPill=l=>`<span class="pill w${l}">${CYC[l]}</span>`;
let gid=0;
function gauge(needles,big){
  const id='g'+(++gid),cx=200,cy=205,r=165,pt=(a,d)=>[cx-d*Math.cos(a*Math.PI/180),cy-d*Math.sin(a*Math.PI/180)];
  let t='';
  for(let i=0;i<=40;i++){const a=i*4.5,maj=i%5===0,[x1,y1]=pt(a,r-24),[x2,y2]=pt(a,r-(maj?42:33));
    t+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${maj?'#c9d1db':'#6f7b89'}" stroke-width="${maj?3:1.5}" stroke-linecap="round"/>`}
  const nd=needles.map((n,i)=>{const [x,y]=pt(n.angle,big?128-i*14:112);const c=n.color||'#dfe6ee';
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${c}" stroke-width="6" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#fff" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round"/>`}).join('');
  const lab=big?`<text x="150" y="112" text-anchor="middle" fill="#f3f6fa" font-size="17" font-weight="900">陣風</text><text x="250" y="112" text-anchor="middle" fill="#f3f6fa" font-size="17" font-weight="900">亂流</text><text x="35" y="250" text-anchor="middle" fill="#7fdc8f" font-size="17" font-weight="900">無風</text><text x="365" y="250" text-anchor="middle" fill="#f58a94" font-size="17" font-weight="900">強風</text>`:'';
  const label=needles.map(n=>n.label).join('、');
  return `<svg viewBox="0 0 400 ${big?262:228}" width="100%" role="img" aria-label="風度儀表：${label}"><defs><linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#58c76a"/><stop offset=".5" stop-color="#f1d451"/><stop offset=".78" stop-color="#f0874a"/><stop offset="1" stop-color="#ea4d5c"/></linearGradient></defs>
  <path d="M35 205 A165 165 0 0 1 365 205" fill="none" stroke="url(#${id})" stroke-width="26" stroke-linecap="round"/>${t}${lab}${nd}
  <circle cx="${cx}" cy="${cy}" r="16" fill="#0d151f" stroke="#8fa0b3" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="5" fill="#8ec5ea"/></svg>`;
}
