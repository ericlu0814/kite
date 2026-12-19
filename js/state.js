/* ---------- 狀態 ---------- */
const TABS=[['overview','總覽'],['screen','選股'],['check','體檢'],['holdings','庫存'],['trades','交易紀錄'],['wind','風度紀錄']];
let state={tab:'overview',code:'2330',ptype:'week',shares:'',method:'m3',windMarket:'otc',onlyPass:false,holdings:[],trades:[],custom:null,csv:''};
const KEY='kite-discipline-v1';
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
function load(d){try{Object.assign(state,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}if(d&&d.tab)Object.assign(state,d);const h=location.hash.slice(1);if(TABS.some(t=>t[0]===h))state.tab=h}
