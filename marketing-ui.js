// v3.34.0 — Marketing (server: marketing.js). Fælles dashboard for alle
// virksomheder: Overblik, Kanaler & tragt, Månedsrapport og Opsætning.
// Gulv Masters leads/tilbud/vundne kommer live fra CRM'et; annoncetal og de
// andre virksomheders tal ligger i mkt_stats (Opsætning → Månedstal).
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};var body=o.body;if(body&&typeof body!=='string'){body=JSON.stringify(body);h['Content-Type']='application/json';}
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:body});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||('Fejl '+r.status));return d;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function nf(n,dec){if(n==null||isNaN(n))return '–';return Number(n).toLocaleString('da-DK',{minimumFractionDigits:dec||0,maximumFractionDigits:dec||0});}
function kr(n){return n==null||isNaN(n)?'–':nf(Math.round(n))+' kr';}
function tkr(n){if(n==null||isNaN(n))return '–';return Math.abs(n)>=10000?nf(Math.round(n/1000))+' t.kr':kr(n);}
function toast(m,bad){var t=document.createElement('div');t.className='mk-toast'+(bad?' bad':'');t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},3200);}
var MN=['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'];
function mName(m,short){var p=m.split('-'),n=MN[+p[1]-1];return short?n.slice(0,3):(n+' '+p[0]);}
function mShift(m,k){var p=m.split('-').map(Number),d=new Date(p[0],p[1]-1+k,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function nowMonth(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
// v3.37.0 — perioder: måned (som før) eller et frit datointerval (uge, sidste 30 dage, fra/til).
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function pd(s){var p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);}
function dAdd(s,n){var d=pd(s);d.setDate(d.getDate()+n);return ymd(d);}
function dDiff(a,b){return Math.round((pd(b)-pd(a))/864e5);}
function today(){return ymd(new Date());}
function monday(s){var d=pd(s),w=d.getDay()||7;d.setDate(d.getDate()-w+1);return ymd(d);}
function isoWeek(s){var d=pd(s);d.setDate(d.getDate()+4-(d.getDay()||7));var y0=new Date(d.getFullYear(),0,1);return Math.ceil(((d-y0)/864e5+1)/7);}
function mEnd(m){var p=m.split('-').map(Number);return m+'-'+String(new Date(p[0],p[1],0).getDate()).padStart(2,'0');}
function dShort(s,yr){var p=s.split('-');return (+p[2])+'. '+MN[+p[1]-1].slice(0,3)+'.'+(yr?' '+p[0]:'');}
function preset(k){var t=today(),m=monday(t);
  if(k==='this_week')return {from:m,to:t};if(k==='last_week')return {from:dAdd(m,-7),to:dAdd(m,-1)};
  if(k==='last7')return {from:dAdd(t,-6),to:t};if(k==='last30')return {from:dAdd(t,-29),to:t};if(k==='last90')return {from:dAdd(t,-89),to:t};
  if(k==='this_year')return {from:t.slice(0,4)+'-01-01',to:t};return {from:t.slice(0,8)+'01',to:t};}
var PRESETS=[['this_week','Denne uge'],['last_week','Sidste uge'],['last7','Sidste 7 dage'],['last30','Sidste 30 dage'],['last90','Sidste 90 dage'],['this_year','I år'],['custom','Vælg datoer …']];
function rng(){return !!(S.data&&S.data.period&&S.range&&(S.page==='mkt'||S.page==='mkt-tragt'||S.page==='mkt-kamp'||S.page==='mkt-rapport'));}
function CK(){return rng()?'P':S.month;}
function PK(){return rng()?'Q':mShift(S.month,-1);}
function rLabel(a,b){if(a===b)return dShort(a,1);var wk=monday(a)===a&&dAdd(a,6)===b?'uge '+isoWeek(a)+' · ':'';return wk+(a.slice(0,4)===b.slice(0,4)?dShort(a):dShort(a,1))+' – '+dShort(b,1);}
function CN(){return rng()?rLabel(S.data.period.from,S.data.period.to):mName(S.month);}
function PN(){return rng()?(S.data.period.customPrev?rLabel(S.data.period.prevFrom,S.data.period.prevTo):'perioden før'):mName(mShift(S.month,-1),1);}
function curDates(){return rng()?{from:S.data.period.from,to:S.data.period.to}:{from:S.month+'-01',to:mEnd(S.month)};}

var CSS=''+
'.mk{max-width:1320px;color:#13211A}.mk *{box-sizing:border-box}'+
'.mk-head{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 16px;margin-bottom:14px}.mk-head h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.01em}.mk-head p{margin:3px 0 0;font-size:13px;color:#6B7C6F}.mk-sp{flex:1}'+
'.mk-tabs{display:flex;gap:4px;margin-bottom:16px;border-bottom:1px solid #E7E4DB;overflow-x:auto}.mk-tabs a{padding:9px 14px;font-size:13.5px;font-weight:600;color:#5E6E62;text-decoration:none;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;cursor:pointer}.mk-tabs a.on{color:#003509;border-color:#003509}'+
'.mk-seg{display:inline-flex;background:#fff;border:1px solid #E3E0D7;border-radius:10px;padding:3px;gap:2px;max-width:100%;overflow-x:auto}.mk-seg button{all:unset;cursor:pointer;padding:7px 13px;font-size:13px;font-weight:600;color:#5E6E62;border-radius:7px;white-space:nowrap}.mk-seg button.on{background:#003509;color:#fff}.mk-seg button:focus-visible{outline:2px solid #257de0}'+
'.mk-month{display:inline-flex;align-items:center;background:#fff;border:1px solid #E3E0D7;border-radius:10px}.mk-month button{all:unset;cursor:pointer;padding:8px 11px;font-size:14px;color:#3D4A41}.mk-month button:disabled{opacity:.3;cursor:default}.mk-month select{border:0;background:transparent;font:inherit;font-size:13px;font-weight:600;padding:8px 2px;color:#13211A;cursor:pointer}'+
'.mk-sel{border:1px solid #E3E0D7;background:#fff;border-radius:10px;font:inherit;font-size:13px;font-weight:600;padding:9px 10px;color:#13211A;cursor:pointer;max-width:210px}'+
'.mk-per{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:#fff;border:1px solid #E7E4DB;border-radius:12px;padding:10px 14px;margin:-2px 0 14px;font-size:13px}.mk-per label{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#5E6E62}.mk-per input{border:1px solid #D9D6CC;border-radius:8px;padding:6px 8px;font:inherit;font-size:13px;color:#13211A}.mk-pl{color:#5E6E62}.mk-pl b{color:#13211A}'+
'.mk-kpi.clk{cursor:pointer;transition:border-color .12s,box-shadow .12s}.mk-kpi.clk:hover,.mk-kpi.clk:focus-visible{border-color:#003509;box-shadow:0 4px 16px rgba(0,53,9,.08);outline:0}.mk-kpi .go{float:right;font-size:11px;font-weight:700;color:#8A9A8E;opacity:0;transition:opacity .12s}.mk-kpi.clk:hover .go,.mk-kpi.clk:focus-visible .go{opacity:1}.mk-kpi.hero .go{color:#B9D3BF}'+
'.mk td.clk{cursor:pointer;text-decoration:underline;text-decoration-color:#C9D2CB;text-underline-offset:3px}.mk td.clk:hover{color:#003509;text-decoration-color:#003509}.mk-chart g[data-drill]{cursor:pointer}.mk-chart g[data-drill]:hover rect,.mk-chart g[data-drill]:hover path{opacity:.8}'+
'.mk-sb{position:fixed;inset:0;background:rgba(15,25,18,.35);z-index:9100;opacity:0;transition:opacity .2s}.mk-sb.on{opacity:1}.mk-side{position:fixed;top:0;right:0;bottom:0;width:min(620px,100%);background:#fff;z-index:9101;box-shadow:-12px 0 40px rgba(15,25,18,.16);display:flex;flex-direction:column;transform:translateX(100%);transition:transform .22s ease;font-family:"DM Sans",system-ui,sans-serif;color:#13211A}.mk-side.on{transform:none}'+
'.mk-side header{display:flex;align-items:flex-start;gap:12px;padding:20px 24px 14px;border-bottom:1px solid #EEF0EC}.mk-side header h3{margin:0;font-size:18px;font-weight:700}.mk-side header p{margin:3px 0 0;font-size:13px;color:#6B7C6F}.mk-side header button{all:unset;cursor:pointer;margin-left:auto;font-size:18px;color:#6B7C6F;padding:2px 8px;border-radius:8px}.mk-side header button:hover{background:#F1EFE8;color:#13211A}'+
'.mk-side .sum{display:flex;flex-wrap:wrap;gap:8px;padding:12px 24px;border-bottom:1px solid #EEF0EC}.mk-side .sum span{background:#F4F3EE;border-radius:8px;padding:6px 10px;font-size:12.5px;color:#5E6E62}.mk-side .sum b{color:#13211A;font-size:13.5px}'+
'.mk-side .bd{overflow:auto;padding:6px 24px 24px;flex:1}.mk-side table{width:100%;border-collapse:collapse;font-size:13.5px}.mk-side th{position:sticky;top:0;background:#fff;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6B7C6F;text-align:left;padding:10px 8px 8px;border-bottom:1px solid #EEF0EC;font-weight:700}.mk-side td{padding:10px 8px;border-bottom:1px solid #F1F2EF;vertical-align:top}.mk-side td small{display:block;color:#8A9A8E;font-size:12px;margin-top:2px}.mk-side .r{text-align:right;white-space:nowrap}.mk-side tr.sub td{color:#5E6E62;font-size:13px;padding-top:6px;padding-bottom:6px}.mk-side tr.sub td:first-child{padding-left:22px}.mk-side a{color:#003509;font-weight:600;cursor:pointer;text-decoration:underline;text-underline-offset:3px}'+
'.mk-thw{display:inline-flex;align-items:center;gap:2px}.mk-th{all:unset;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit;color:inherit}.mk-th:hover,.mk-th.on{color:#003509}.mk-th i{font-style:normal;margin-left:3px;font-size:11px}.mk-th:focus-visible,.mk-fi:focus-visible{outline:2px solid #003509;outline-offset:2px;border-radius:4px}'+
'.mk-fi{all:unset;cursor:pointer;display:inline-grid;place-items:center;width:18px;height:18px;border-radius:5px;color:#B4BEB6}.mk-fi:hover{background:#F1EFE8;color:#13211A}.mk-fi.on{background:#003509;color:#fff}.mk-fr.h .mk-th{font-size:11px}'+
'.mk-chips{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:0 0 10px}.mk-chip{display:inline-flex;align-items:center;gap:6px;background:#EDF4EE;color:#0B3D16;border-radius:999px;padding:4px 6px 4px 11px;font-size:12.5px}.mk-chip button{all:unset;cursor:pointer;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:10px}.mk-chip button:hover{background:#D5E6D8}.mk-chipn{font-size:12.5px;color:#6B7C6F}'+
'.mk-pop{position:fixed;z-index:9300;background:#fff;border:1px solid #E3E0D7;border-radius:12px;box-shadow:0 12px 36px rgba(15,25,18,.16);padding:14px;width:236px;font:13px/1.4 "DM Sans",system-ui,sans-serif;color:#13211A}.mk-pop>b{display:block;margin-bottom:8px;font-size:13.5px}.mk-pop label{display:block;font-size:11.5px;font-weight:600;color:#6B7C6F}.mk-pop input,.mk-pop select{display:block;width:100%;box-sizing:border-box;margin-top:4px;border:1px solid #D9D6CC;border-radius:8px;padding:8px 9px;font:inherit;color:#13211A;background:#fff}.mk-pop input:focus,.mk-pop select:focus{outline:2px solid #003509;outline-offset:1px}.mk-pop .r2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mk-pop .ft{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}'+
'.mk-pop .mk-btn{all:unset;cursor:pointer;font-size:13px;font-weight:600;padding:7px 12px;border-radius:8px;background:#003509;color:#fff}.mk-pop .mk-btn.sec{background:#fff;color:#13211A;border:1px solid #D9D6CC}'+
'.mk-side.wide{width:min(860px,100%)}.mk-pt{margin:14px 0 0}.mk-pt .gh{display:flex;align-items:center;gap:10px;padding:14px 16px;background:#F7F6F1;border:1px solid #ECEAE2;border-radius:16px;cursor:pointer;outline:0}.mk-pt .gh:hover,.mk-pt .gh:focus-visible{border-color:#C9D2CB;background:#F1EFE8}.mk-pt.op .gh{border-radius:16px 16px 0 0}.mk-pt .gh .nm{flex:1;min-width:0}.mk-pt .gh .nm small{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6B7C6F;font-weight:700}.mk-pt .gh .nm b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-pt .gh .v{text-align:right;white-space:nowrap;font-size:12px;color:#6B7C6F;min-width:74px}.mk-pt .gh .v b{display:block;font-size:14.5px;color:#13211A}.mk-pt .gh .cv{width:24px;height:24px;border-radius:50%;background:#fff;border:1px solid #E4E2DA;display:grid;place-items:center;font-size:13px;flex:none;transition:transform .15s}.mk-pt.op .gh .cv{transform:rotate(180deg)}'+
'.mk-pt .gb{border:1px solid #ECEAE2;border-top:0;border-radius:0 0 16px 16px;padding:4px 16px 14px}.mk-pt .gb h5{margin:14px 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6B7C6F}.mk-pr{display:grid;grid-template-columns:minmax(0,1fr) 150px 56px 56px 84px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #F1F2EF;font-size:13.5px}.mk-pr:last-child{border-bottom:0}.mk-pr .n b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-pr .n small{display:block;color:#8A9A8E;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-pr .b{position:relative;height:22px;background:#F4F3EE;border-radius:6px;overflow:hidden}.mk-pr .b i{position:absolute;inset:0 auto 0 0;border-radius:6px 4px 4px 6px;opacity:.85}.mk-pr .b span{position:absolute;inset:0;display:flex;align-items:center;padding:0 8px;font-size:12.5px;font-weight:700;color:#13211A}.mk-pr .r{text-align:right;white-space:nowrap}.mk-pr .r small{display:block;font-size:10.5px;color:#8A9A8E;text-transform:uppercase;letter-spacing:.04em}.mk-pr.hd{font-size:11px;color:#6B7C6F;text-transform:uppercase;letter-spacing:.05em;font-weight:700;padding:6px 0}.mk-tag{display:inline-block;font-size:11px;font-weight:700;border-radius:999px;padding:2px 8px;margin-left:6px;vertical-align:1px}.mk-tag.g{background:#E3F2E6;color:#17612D}.mk-tag.r{background:#FBE9E7;color:#A3321F}.mk-pw{background:#FFF7E6;border:1px solid #F3DFB0;border-radius:12px;padding:10px 14px;font-size:13px;color:#6A4B00;margin-top:12px}@media(max-width:640px){.mk-pr{grid-template-columns:minmax(0,1fr) 90px 44px 70px}.mk-pr .kl{display:none}.mk-pt .gh .v.kl{display:none}.mk-pt .gh{flex-wrap:wrap}.mk-pt .gh .nm{flex:1 1 100%;order:0}.mk-pt .gh .v{text-align:left;min-width:0;flex:1}.mk-pt .gh .cv{margin-left:auto}}'+
'.mk-an{background:#fff;border:1px solid #ECEAE2;border-radius:22px;padding:22px 24px;margin-bottom:22px;box-shadow:0 1px 2px rgba(15,25,18,.04),0 12px 32px rgba(15,25,18,.06)}.mk-an.ok{background:linear-gradient(180deg,#F3F8F3,#fff)}.mk-an .ah{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:4px}.mk-an .ah h3{margin:0;font-size:18px;font-weight:700}.mk-an .ah small{color:#6B7C6F;font-size:12.5px}.mk-an .ah .cnt{margin-left:auto;font-size:12.5px;font-weight:700;border-radius:999px;padding:4px 12px;background:#FBE9E7;color:#A3321F}.mk-an.ok .ah .cnt{background:#E3F2E6;color:#17612D}.mk-an p.lead{margin:6px 0 0;font-size:14px;color:#3D4A41}.mk-ai{display:grid;grid-template-columns:10px minmax(0,1fr);gap:14px;padding:14px 0;border-top:1px solid #F1F2EF}.mk-ai:first-of-type{margin-top:12px}.mk-ai>i{width:10px;height:10px;border-radius:50%;margin-top:6px;background:#D9A300}.mk-ai.high>i{background:#C8442D}.mk-ai.low>i{background:#1F7F3C}.mk-ai b.t{display:block;font-size:15px}.mk-ai .ch{font-size:11.5px;font-weight:600;color:#6B7C6F;margin-left:8px}.mk-ai p{margin:3px 0 0;font-size:13.5px;color:#4A5A4E;line-height:1.45}.mk-ai p.do{color:#13211A}.mk-ai p.do b{font-weight:700}.mk-ai a{color:#003509;font-weight:600;font-size:13px;cursor:pointer;text-decoration:underline;text-underline-offset:2px}'+
'.mk-bw{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:22px}@media(max-width:900px){.mk-bw{grid-template-columns:1fr}}.mk-bw>div{background:#fff;border:1px solid #ECEAE2;border-radius:22px;padding:20px 24px}.mk-bw h3{margin:0 0 4px;font-size:16px;font-weight:700}.mk-bw h3 em{font-style:normal;font-size:12.5px;font-weight:400;color:#6B7C6F;margin-left:8px}.mk-bi{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:12px;align-items:start;padding:12px 0;border-top:1px solid #F1F2EF;cursor:pointer}.mk-bi:first-of-type{border-top:0}.mk-bi .rk{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:13.5px;background:#E3F2E6;color:#17612D}.mk-bw .bad .rk{background:#FBE9E7;color:#A3321F}.mk-bi b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-bi small{display:block;font-size:12px;color:#6B7C6F}.mk-bi p{margin:3px 0 0;font-size:13px;color:#4A5A4E;line-height:1.4}.mk-bi .vv{text-align:right;white-space:nowrap;font-weight:700;font-size:14.5px}.mk-bi .vv small{font-weight:400}.mk-bi:hover b{text-decoration:underline}.mk-rc .why{font-size:12.5px;color:#4A5A4E;background:#F7F6F1;border-radius:10px;padding:8px 10px;margin-top:12px;line-height:1.4}.mk-rc .why.g{background:#EEF7F0;color:#17612D}.mk-rc .why.r{background:#FDF1EF;color:#8E2B1B}'+
'.mk-ga{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:16px 4px 14px;border-bottom:1px solid #DEDCD3;cursor:pointer;outline:0;border-radius:4px}.mk-ga.op{margin-bottom:18px}.mk-ga .dot{width:12px;height:12px}.mk-ga h3{margin:0;font-size:22px;font-weight:700;letter-spacing:-.015em}.mk-ga .pl{background:#EAE8E0;border-radius:999px;font-size:12.5px;font-weight:600;color:#4A5A4E;padding:4px 11px;white-space:nowrap}.mk-ga .sts{display:flex;gap:30px;align-items:center}.mk-ga .st{text-align:right}.mk-ga .st small{display:block;font-size:11.5px;font-weight:500;color:#6B7C6F}.mk-ga .st b{font-size:17px;white-space:nowrap}.mk-ga .chev{width:32px;height:32px;border-radius:50%;border:1px solid #D5D3CA;display:grid;place-items:center;font-size:17px;line-height:1;color:#3D4A41;padding-bottom:5px;flex:none;box-sizing:border-box;transition:transform .15s,background .15s}.mk-ga:hover .chev,.mk-ga:focus-visible .chev{border-color:#003509}.mk-ga:hover h3{color:#003509}.mk-ga.op .chev{transform:rotate(180deg);background:#003509;border-color:#003509;color:#fff}.mk-chs{margin-bottom:18px}.mk-rcs{align-items:stretch}.mk-rc.op{display:flex;flex-direction:column}.mk-rc.op .ac{margin-top:auto;padding-top:16px}.mk-rc.zero{opacity:.62}.mk-rc.zero:hover{opacity:1}@media(max-width:760px){.mk-ga .mk-sp{display:none}.mk-ga .chev{margin-left:auto}.mk-ga .sts{order:3;flex-basis:100%;gap:0;justify-content:space-between}.mk-ga .st{text-align:left}}'+
'.mk-t3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-bottom:26px;align-items:stretch}@media(max-width:1100px){.mk-t3{grid-template-columns:1fr}}.mk-tc{display:flex;flex-direction:column;border-radius:24px;padding:24px 26px}.mk-tc.clk{cursor:pointer;outline:0}.mk-tc.clk:hover,.mk-tc.clk:focus-visible{transform:translateY(-3px);border-color:#C9D2CB;box-shadow:0 2px 4px rgba(15,25,18,.05),0 18px 40px rgba(15,25,18,.12)}.mk-tc h4{min-height:0;margin-bottom:14px;font-size:19px;-webkit-line-clamp:2}.mk-tc .big{font-size:38px}.mk-tc .md{margin-bottom:0;align-items:center}.mk-tc .sb{display:block;font-size:12.5px;color:#6B7C6F;margin-top:8px;font-weight:500;line-height:1.35}.mk-tc .go{font-size:12px;color:#6B7C6F;font-weight:600}.mk-tc .tx{font-size:13.5px;color:#4A5A4E;line-height:1.45;margin:0}.mk-tc .dl{margin-top:10px}.mk-tc .lg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:#4A5A4E;margin-top:12px}.mk-tc .lg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}.mk-tc .tl{margin-top:18px}.mk-tc .tl small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mk-tc .do{border-radius:12px;padding:10px 12px;font-size:13px;margin-top:16px;line-height:1.4;background:#FDF1EF;color:#7A2718}.mk-tc .do.med{background:#FFF7E0;color:#6A4B00}.mk-tc .do.low{background:#EEF7F0;color:#17612D}.mk-tc .cmp{margin-top:20px}.mk-tc .fx{margin-top:auto;padding-top:14px;display:flex;justify-content:space-between;gap:12px;font-size:12.5px;color:#6B7C6F;align-items:baseline}.mk-tc .fx a{color:#003509;font-weight:600;text-decoration:underline;text-underline-offset:2px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-tc .fx span{white-space:nowrap}.trg{position:relative;width:104px;height:104px;flex:none}.trg b{position:absolute;inset:0;display:grid;place-items:center;font-size:19px;font-weight:700}.trg span{position:absolute;left:0;right:0;bottom:27px;text-align:center;font-size:9.5px;color:#6B7C6F;font-weight:600}.mk-pill.y{background:#FFF1CC;color:#6A4B00}.mk-h5{margin:20px 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6B7C6F}'+
'.mk-rcs{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:18px;margin-bottom:28px}.mk-rc{background:#fff;border-radius:22px;padding:22px 24px;border:1px solid #ECEAE2;box-shadow:0 1px 2px rgba(15,25,18,.04),0 12px 32px rgba(15,25,18,.06);min-width:0;transition:transform .14s,box-shadow .14s,border-color .14s}.mk-rc.cl,.mk-rc .hdx{cursor:pointer}.mk-rc .hdx{position:relative;outline:0}.mk-rc .hdx:focus-visible .chev{background:#003509;color:#fff}.mk-rc.cl{padding:18px 22px}.mk-rc.cl h4{min-height:0;margin-bottom:12px;-webkit-line-clamp:1}.mk-rc.cl .tp{margin-bottom:10px}.mk-rc .cr{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}.mk-rc.cl .big{font-size:26px;margin-right:auto}.mk-rc.cl .big em{font-size:14px}.mk-rc .mini{font-size:12.5px;color:#6B7C6F;white-space:nowrap}.mk-rc .mini b{color:#13211A;font-size:14px}.mk-rc .chev{align-self:center;width:26px;height:26px;border-radius:50%;background:#F1EFE8;display:grid;place-items:center;font-size:15px;line-height:1;color:#3D4A41;padding-bottom:5px}.mk-rc .chev.up{position:absolute;right:0;bottom:14px;transform:rotate(180deg);padding:5px 0 0}.mk-rc .hdx h4{padding-right:34px}.mk-rc .ac{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.mk-rc .ac:empty{display:none}.mk-rc.cl:hover,.mk-rc.cl:focus-visible{transform:translateY(-3px);border-color:#C9D2CB;box-shadow:0 2px 4px rgba(15,25,18,.05),0 18px 40px rgba(15,25,18,.12);outline:0}'+
'.mk-rc .tp{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px}.mk-rc .chp{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;color:#4A5A4E;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-rc .chp i{width:9px;height:9px;border-radius:50%;flex:none}.mk-rc .tp .mk-pill{flex:none;white-space:nowrap}'+
'.mk-rc h4{margin:0 0 16px;font-size:18px;font-weight:700;line-height:1.25;letter-spacing:-.01em;min-height:45px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.mk-rc .md{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.mk-rc .big{font-size:34px;font-weight:700;letter-spacing:-.03em;line-height:1}.mk-rc .big em{font-style:normal;font-size:17px;color:#6B7C6F;margin-left:4px;letter-spacing:0}'+
'.mk-rc .dl{display:inline-block;margin-top:9px;font-size:12px;font-weight:700;border-radius:8px;padding:3px 8px;background:#EEF0EC;color:#3D4A41}.mk-rc .rg{position:relative;width:84px;height:84px;flex:none}.mk-rc .rg b{position:absolute;inset:0;display:grid;place-items:center;font-size:17px}.mk-rc .rg span{position:absolute;left:-10px;right:-10px;bottom:-17px;text-align:center;font-size:11px;color:#6B7C6F;font-weight:600}'+
'.mk-rc .tl{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:26px}.mk-rc .tl div{background:#F6F5F0;border-radius:14px;padding:11px 13px;min-width:0}.mk-rc small{display:block;font-size:11.5px;color:#6B7C6F;font-weight:600}.mk-rc .tl b{font-size:17px;white-space:nowrap}'+
'.mk-rc .cmp{margin-top:16px}.mk-rc .tr{position:relative;height:8px;border-radius:999px;background:linear-gradient(90deg,#BFE6C8,#F2E9C4 55%,#F6C9C4)}.mk-rc .tr i{position:absolute;top:-4px;width:16px;height:16px;border-radius:50%;background:#13211A;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25);transform:translateX(-50%)}.mk-rc .lb{display:flex;justify-content:space-between;font-size:11.5px;color:#6B7C6F;margin-top:7px;font-weight:600}.mk-rc .nt{margin-top:14px;font-size:12.5px;color:#4A5A4E;background:#F6F5F0;border-radius:12px;padding:9px 12px}'+
'.mk-ct{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin-bottom:14px}.mk-chs{margin-bottom:16px}.mk-chh{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-bottom:12px}.mk-chh h3{font-size:17px}.mk .dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex:none}.mk-chh .st{text-align:right;padding-left:14px;border-left:1px solid #EEF0EC}.mk-chh .st small,.mk-cc small,.mk-col small,.mk-cr small{display:block;font-size:11px;color:#6B7C6F;font-weight:600}.mk-chh .st b{font-size:15px}'+
'.mk-shr{display:flex;gap:2px;height:8px;border-radius:999px;overflow:hidden;margin-bottom:14px;background:#F1F2EF}.mk-shr i{display:block;height:100%}'+
'.mk-ccs{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.mk-cc{border:1px solid #E7E4DB;border-radius:14px;padding:14px 16px;background:#fff;min-width:0;transition:border-color .12s,box-shadow .12s,transform .12s}.mk-cc[data-sedit],.mk-cr[data-sedit]{cursor:pointer}.mk-cc[data-sedit]:hover,.mk-cc:focus-visible{border-color:#003509;box-shadow:0 6px 20px rgba(0,53,9,.09);transform:translateY(-1px);outline:0}'+
'.mk-cc .tp{display:flex;align-items:flex-start;gap:8px;justify-content:space-between}.mk-cc .tp b{font-size:14px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.mk-cc .tp .mk-pill{flex:none;white-space:nowrap}.mk-cc .big{font-size:24px;font-weight:700;letter-spacing:-.02em;margin:10px 0 8px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.mk-cd{font-size:11.5px;font-weight:600;color:#6B7C6F;letter-spacing:0}'+
'.mk-cc .bar{height:6px;background:#F1F2EF;border-radius:999px;overflow:hidden}.mk-cc .bar i{display:block;height:100%;border-radius:999px}.mk-cc .sh{font-size:11.5px;color:#6B7C6F;margin:5px 0 12px}.mk-cc .ms{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;border-top:1px solid #F1F2EF;padding-top:10px}.mk-cc.sm .ms{grid-template-columns:repeat(3,1fr)}.mk-cc .ms b{font-size:14px}.mk-cc .nt{margin-top:10px;font-size:12px;color:#5E6E62;background:#F7F6F1;border-radius:8px;padding:7px 9px}'+
'.mk-board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(300px,1fr);gap:14px;overflow-x:auto;padding-bottom:6px;margin-bottom:16px;align-items:start}.mk-col{background:#F4F3EE;border-radius:16px;padding:10px;display:grid;gap:10px;min-width:0}.mk-col .hd{background:#fff;border:1px solid #E7E4DB;border-top:4px solid;border-radius:12px;padding:12px 14px}.mk-col h3{margin:0 0 10px;font-size:15px;display:flex;align-items:center;gap:8px}.mk-col h3 em{font-style:normal;margin-left:auto;background:#EEF0EC;border-radius:999px;font-size:12px;padding:1px 9px;color:#4A5A4E}.mk-col .tt{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}.mk-col .tt b{font-size:14px}.mk-col .mk-shr{margin:0}.mk-cc.sm .big{font-size:20px;margin:8px 0 6px}'+
'.mk-crs{border-top:1px solid #F1F2EF}.mk-cr{display:grid;grid-template-columns:26px minmax(160px,1.5fr) minmax(160px,2fr) 70px 60px 96px 118px;gap:12px;align-items:center;padding:11px 4px;border-bottom:1px solid #F1F2EF;font-size:13.5px}.mk-cr:last-child{border:0}.mk-cr[data-sedit]:hover{background:#FAF9F5}.mk-cr .rk{width:24px;height:24px;border-radius:50%;background:#F1EFE8;display:grid;place-items:center;font-size:11.5px;font-weight:700;color:#4A5A4E}.mk-cr .nm{min-width:0}.mk-cr .nm b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-cr .br{display:flex;align-items:center;gap:8px;min-width:0}.mk-cr .br i{display:block;height:10px;border-radius:0 4px 4px 0;flex:none;max-width:calc(100% - 78px)}.mk-cr .br b{white-space:nowrap}.mk-cr .n{text-align:right;font-weight:600}.mk-cr .sx{text-align:right}'+
'@media(max-width:860px){.mk-cr{grid-template-columns:26px 1fr auto;row-gap:6px}.mk-cr .br{grid-column:2/4}.mk-cr .n{text-align:left}.mk-cr .sx{grid-column:2/4;text-align:left}.mk-chh .st{border:0;padding:0;text-align:left}.mk-chh .mk-sp{flex-basis:100%;height:0}}'+
'.mk-card{background:#fff;border:1px solid #E7E4DB;border-radius:16px;padding:20px 22px;min-width:0}.mk-card h3{margin:0;font-size:15px;font-weight:700}.mk-cs{font-size:12.5px;color:#6B7C6F;margin:2px 0 14px}'+
'.mk-grid{display:grid;gap:16px;margin-bottom:16px}.mk-grid>*{min-width:0}.mk-kpis{grid-template-columns:repeat(6,1fr)}.mk-kpis.k5{grid-template-columns:repeat(5,1fr)}.mk-2{grid-template-columns:1.6fr 1fr}.mk-3{grid-template-columns:1fr 1fr 1.25fr;align-items:start}.mk-co{grid-template-columns:repeat(3,1fr)}'+
'.mk-kpi{background:#fff;border:1px solid #E7E4DB;border-radius:16px;padding:16px 18px;min-width:0}.mk-kpi .l{font-size:12px;color:#6B7C6F;font-weight:600}.mk-kpi .v{font-size:25px;font-weight:700;letter-spacing:-.02em;margin:6px 0 4px;white-space:nowrap}.mk-kpi .v small{font-size:14px;font-weight:600;color:#6B7C6F;margin-left:3px}'+
'.mk-d{font-size:12px;font-weight:600;color:#5E6E62;white-space:nowrap}.mk-d b{font-weight:700}.mk-d.good b{color:#006c10}.mk-d.bad b{color:#B3261E}'+
'.mk-kpi.hero{background:#003509;border-color:#003509;color:#fff}.mk-kpi.hero .l,.mk-kpi.hero .mk-d,.mk-kpi.hero .v small{color:#B9D3BF}.mk-kpi.hero .mk-d.good b{color:#7BE495}.mk-kpi.hero .mk-d.bad b{color:#FFB4AB}'+
'.mk-tw{overflow-x:auto}.mk table{width:100%;border-collapse:collapse;font-size:13.5px}.mk th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6B7C6F;text-align:right;padding:8px 10px;border-bottom:1px solid #EEF0EC;font-weight:700;white-space:nowrap}.mk th:first-child,.mk td:first-child{text-align:left;padding-left:0}.mk td{padding:11px 10px;border-bottom:1px solid #F1F2EF;text-align:right;white-space:nowrap}.mk tr:last-child td{border-bottom:0}.mk td:first-child{font-weight:600}.mk td.m{color:#8A9A8E}.mk tr.tot td{font-weight:700;border-top:1.5px solid #13211A;border-bottom:0}.mk td small{display:block;font-size:12px;font-weight:500;color:#6B7C6F;margin-top:2px}'+
'.mk-pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px 3px 8px}.mk-pill.g{background:#E7F5EA;color:#0B5A20}.mk-pill.y{background:#FFF4DC;color:#7A5200}.mk-pill.r{background:#FDECEC;color:#A32D2D}.mk-pill.n{background:#EEF0EC;color:#4A5A4E}'+
'.mk-lg{display:flex;gap:14px;font-size:12.5px;color:#3D4A41;font-weight:500;flex-wrap:wrap}.mk-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}'+
'.mk-todo{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #F1F2EF;align-items:flex-start}.mk-todo:last-child{border:0;padding-bottom:0}.mk-todo .ic{flex:none;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;font-size:14px;font-weight:700}.mk-todo .tx{flex:1;min-width:0}.mk-todo b{display:block;font-size:13.5px;font-weight:700}.mk-todo span{font-size:12.5px;color:#5E6E62;line-height:1.45;display:block;margin-top:2px;white-space:pre-line}.mk-todo em{font-style:normal;font-size:11.5px;font-weight:700;color:#0B5A20;white-space:nowrap;padding-top:2px}.mk-todo.done b{text-decoration:line-through;color:#8A9A8E}'+
'.mk .ic.g{background:#E7F5EA;color:#0B5A20}.mk .ic.y{background:#FFF4DC;color:#7A5200}.mk .ic.r{background:#FDECEC;color:#A32D2D}.mk .ic.n{background:#EEF0EC;color:#4A5A4E}'+
'.mk-auto{font-size:10.5px;font-weight:700;border-radius:6px;padding:1px 6px;background:#F1EFE8;color:#4A5A4E;margin-left:6px;vertical-align:1px}'+
'.mk-x{all:unset;cursor:pointer;color:#8A9A8E;font-size:13px;padding:2px 5px;border-radius:6px}.mk-x:hover{background:#F1EFE8;color:#13211A}'+
'.mk-cb{appearance:none;-webkit-appearance:none;width:18px;height:18px;border:1.5px solid #C4CEC6;border-radius:5px;flex:none;margin:2px 0 0;cursor:pointer;display:grid;place-items:center;background:#fff}.mk-cb:checked{background:#003509;border-color:#003509}.mk-cb:checked:after{content:"✓";color:#fff;font-size:12px;font-weight:700}'+
'.mk-note{font-size:12px;color:#8A9A8E;line-height:1.5}'+
'.mk-fr{display:grid;grid-template-columns:minmax(120px,1.1fr) repeat(5,1fr);gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #F1F2EF;font-size:13.5px;min-width:640px}.mk-fr:last-child{border:0}.mk-fr.h{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6B7C6F;font-weight:700;padding-top:0}.mk-fc{display:flex;align-items:center;min-width:0}.mk-fb{display:block;height:24px;border-radius:0 4px 4px 0;flex:none}.mk-fv{font-weight:700;font-size:13px;margin-left:8px;white-space:nowrap}.mk-fp{font-size:11px;color:#8A9A8E;font-weight:600;margin-left:6px}'+
'.mk-hb{display:grid;grid-template-columns:120px 1fr;gap:8px;align-items:center;margin:9px 0;font-size:13px}.mk-hb>span:first-child{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-hb i{display:block;height:16px;background:#1F7F3C;border-radius:0 4px 4px 0}.mk-hb b{margin-left:8px;font-size:12.5px;white-space:nowrap}'+
'.mk-ban{background:#003509;border-color:#003509;color:#fff;display:flex;flex-wrap:wrap;gap:20px 34px;align-items:center;padding:24px 28px}.mk-ban .t{flex:1;min-width:260px}.mk-ban .k{font-size:12px;font-weight:700;color:#B9D3BF;text-transform:uppercase;letter-spacing:.06em}.mk-ban .s{font-size:19px;font-weight:700;line-height:1.38;margin-top:8px;letter-spacing:-.01em}.mk-ban .n{display:flex;gap:26px}.mk-ban .n div div:first-child{font-size:12px;color:#B9D3BF;font-weight:600}.mk-ban .n .v{font-size:25px;font-weight:700;margin:4px 0 2px;white-space:nowrap}.mk-ban .mk-d{color:#B9D3BF}.mk-ban .mk-d.good b{color:#7BE495}.mk-ban .mk-d.bad b{color:#FFB4AB}'+
'.mk-co h4{margin:0 0 10px;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px}.mk-co h4 i{width:10px;height:10px;border-radius:3px;display:inline-block}.mk-mrow{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:5px 0;color:#3D4A41}.mk-mrow b{color:#13211A;white-space:nowrap}.mk-mrow.ln{padding:9px 0;border-bottom:1px solid #F1F2EF}.mk-mrow.ln:last-child{border:0}'+
'.mk-btn{all:unset;cursor:pointer;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;background:#003509;color:#fff;white-space:nowrap}.mk-btn.sec{background:#fff;color:#13211A;border:1px solid #E3E0D7}.mk-btn.sm{padding:5px 10px;font-size:12.5px}.mk-btn:focus-visible{outline:2px solid #257de0}.mk-btn[disabled]{opacity:.5;cursor:default}'+
'.mk-empty{padding:26px 10px;text-align:center;color:#6B7C6F;font-size:13.5px;line-height:1.5}'+
'.mk-src{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.mk-src>div{border:1px solid #E7E4DB;border-radius:12px;padding:14px 16px}.mk-src b{display:block;font-size:13.5px;margin-bottom:6px}.mk-src span.t{display:block;font-size:12.5px;color:#5E6E62;line-height:1.45;margin-top:8px}'+
'.mk-mo{position:fixed;inset:0;background:rgba(15,25,18,.45);z-index:9000;display:grid;place-items:center;padding:16px}.mk-dlg{background:#fff;border-radius:16px;width:min(560px,100%);max-height:92vh;overflow:auto;padding:22px 24px;font-family:inherit;color:#13211A}.mk-dlg h3{margin:0 0 14px;font-size:17px}.mk-f{display:grid;grid-template-columns:1fr 1fr;gap:12px}.mk-f label{display:block;font-size:12px;font-weight:600;color:#5E6E62}.mk-f label.w{grid-column:1/-1}.mk-f input,.mk-f select,.mk-f textarea{display:block;width:100%;margin-top:4px;padding:9px 10px;border:1px solid #D9D6CC;border-radius:8px;font:inherit;font-size:14px;color:#13211A;background:#fff}.mk-f textarea{min-height:120px;resize:vertical}.mk-act{display:flex;gap:8px;justify-content:flex-end;margin-top:18px}'+
'.mk-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#13211A;color:#fff;padding:10px 16px;border-radius:10px;font-size:13.5px;opacity:0;transition:.25s;z-index:9500}.mk-toast.on{opacity:1;transform:translate(-50%,0)}.mk-toast.bad{background:#A32D2D}'+
'@media(max-width:1100px){.mk-kpis,.mk-kpis.k5{grid-template-columns:repeat(3,1fr)}.mk-2,.mk-3{grid-template-columns:1fr}.mk-src{grid-template-columns:1fr 1fr}}'+
'@media(max-width:700px){.mk-kpis,.mk-kpis.k5{grid-template-columns:1fr 1fr}.mk-co,.mk-src{grid-template-columns:1fr}.mk-kpi .v{font-size:21px}.mk-f{grid-template-columns:1fr}.mk-ban .n{gap:18px}.mk-todo{flex-wrap:wrap}.mk-todo .tx{flex-basis:60%}.mk-chart{overflow-x:auto}.mk-chart svg{min-width:520px}}';
CSS+='.mk-flt{background:#fff;border:1px solid #ECEAE2;border-radius:18px;padding:14px 16px;margin-bottom:16px;box-shadow:0 1px 2px rgba(15,25,18,.04),0 8px 24px rgba(15,25,18,.05);display:flex;flex-direction:column;gap:10px}.mk-flt .rw{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.mk-flt .fl{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#8A9A8E;width:62px;flex:none}.mk-flt .sep{width:1px;height:22px;background:#ECEAE2;margin:0 4px}.mk-flt .dt{font-size:12.5px;color:#5E6E62;font-weight:600;display:inline-flex;align-items:center;gap:6px}.mk-flt .dt input{font:inherit;font-size:13px;padding:6px 8px;border:1px solid #E3E0D7;border-radius:8px;color:#13211A;background:#fff}.mk-flt .nt{font-size:12.5px;color:#6A4B00;background:#FFF4DC;border-radius:10px;padding:8px 12px;line-height:1.45}.mk-chip{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:6px 13px;border-radius:999px;border:1px solid #E3E0D7;background:#fff;font-size:13px;font-weight:600;color:#3D4A41;white-space:nowrap;transition:background .12s,border-color .12s}.mk-chip:hover{border-color:#B9C4BB}.mk-chip:focus-visible,.mk-chip button:focus-visible,.mk-lnk:focus-visible{outline:2px solid #257de0;outline-offset:2px}.mk-chip.on{background:#003509;border-color:#003509;color:#fff}.mk-chip i{width:8px;height:8px;border-radius:50%;flex:none}.mk-chip.on i{box-shadow:0 0 0 2px rgba(255,255,255,.55)}.mk-chip.sv{background:#EEF7F0;border-color:#CFE5D4;color:#0B5A20}.mk-chip.vw{padding:0;gap:0;cursor:default;background:#F7F6F1}.mk-chip.vw button{all:unset;cursor:pointer;padding:6px 4px 6px 12px;font-size:13px;font-weight:600;color:#13211A}.mk-chip.vw .x{padding:6px 11px 6px 6px;color:#8A9A8E;font-size:15px;line-height:1}.mk-chip.vw .x:hover{color:#A32D2D}.mk-lnk{all:unset;cursor:pointer;font-size:12.5px;font-weight:600;color:#5E6E62;text-decoration:underline;margin-left:6px}.mk-kpi{min-width:0}.mk-kpi .mk-d{white-space:normal;overflow-wrap:anywhere}.mk-acs{grid-template-columns:repeat(auto-fill,minmax(340px,1fr));margin-bottom:18px}.mk-ac .tl.t4{grid-template-columns:repeat(4,1fr);gap:8px}.mk-ac .tl b{white-space:nowrap}.mk-ac .big em{font-size:16px}.mk-ac .clk{cursor:pointer;border-radius:10px;transition:background .12s}.mk-ac .tl .clk:hover,.mk-ac .tl .clk:focus-visible{background:#E9F1EA;outline:0}.mk-ac .big.clk:hover,.mk-ac .big.clk:focus-visible{color:#0B5A20;outline:0}.mk-ac .dl.gd{background:#E7F5EA;color:#0B5A20}.mk-ac .dl.bd{background:#FDECEC;color:#A32D2D}.mk-ac .why{margin-top:auto}.mk-ac .tl{margin-bottom:14px}@media(max-width:720px){.mk-flt .fl{width:100%}.mk-ac .tl.t4{grid-template-columns:1fr 1fr}}';
CSS+='.mk-nh{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-bottom:16px}.mk-nh h1{margin:0 8px 0 0;font-size:26px;font-weight:700;letter-spacing:-.02em}.mk-nt{display:inline-flex;background:#fff;border:1px solid #E3E0D7;border-radius:12px;padding:4px;gap:2px}.mk-nt a{padding:8px 16px;border-radius:9px;font-size:13.5px;font-weight:600;color:#5E6E62;text-decoration:none;cursor:pointer;white-space:nowrap}.mk-nt a.on{background:#003509;color:#fff}.mk-nt a:not(.on):hover{background:#F1EFE8}.mk-ng{font-size:13px;font-weight:600;color:#5E6E62;border:1px solid #E3E0D7;background:#fff;border-radius:10px;padding:9px 12px;text-decoration:none;white-space:nowrap}.mk-ng:hover{border-color:#B9C4BB}.mk-nf{display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:#fff;border:1px solid #ECEAE2;border-radius:18px;padding:12px 14px;margin-bottom:16px;box-shadow:0 1px 2px rgba(15,25,18,.04),0 10px 28px rgba(15,25,18,.05);position:relative;z-index:6}.mk-nf .cs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}.mk-nf .fl{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#8A9A8E;margin:0 4px 0 6px}.mk-nc{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;border:1px solid #E3E0D7;font-size:13px;font-weight:600;color:#3D4A41;background:#fff;white-space:nowrap}.mk-nc:hover{border-color:#B9C4BB}.mk-nc.on{background:#003509;border-color:#003509;color:#fff}.mk-nc.sm{padding:5px 11px;font-size:12.5px}.mk b.ic{width:18px;height:18px;border-radius:6px;display:inline-grid;place-items:center;font-size:10.5px;color:#fff;font-weight:700;flex:none}.mk-nf .dw{position:relative}.mk-nd{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:10px;padding:8px 14px;border-radius:12px;border:1px solid #C9D6CC;font-size:13.5px;background:#F6FAF7;white-space:nowrap}.mk-nd.on,.mk-nd:hover{border-color:#003509}.mk-nd small{color:#5E6E62;font-size:12.5px}.mk-nd .ci{color:#003509}.mk-nd .cv{font-size:10px;color:#5E6E62}.mk-nc:focus-visible,.mk-nd:focus-visible,.mk-nt a:focus-visible,.mk-dp button:focus-visible,.mk-ng2 .m:focus-visible,.mk-ni .clk:focus-visible,.mk-np tr.clk:focus-visible{outline:2px solid #257de0;outline-offset:2px}.mk-dp{position:absolute;right:0;top:calc(100% + 10px);width:560px;max-width:calc(100vw - 40px);background:#fff;border:1px solid #ECEAE2;border-radius:18px;padding:16px;box-shadow:0 20px 60px rgba(15,25,18,.22);z-index:20}.mk-dp button{all:unset;box-sizing:border-box;cursor:pointer}.mk-dp .sg{display:flex;background:#F1EFE8;border-radius:10px;padding:3px;margin-bottom:12px}.mk-dp .sg button{flex:1;text-align:center;padding:7px;font-size:13px;font-weight:600;color:#5E6E62;border-radius:8px}.mk-dp .sg .on{background:#fff;color:#13211A;box-shadow:0 1px 3px rgba(0,0,0,.12)}.mk-dp .qk{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.mk-dp .qk button{font-size:12.5px;font-weight:600;padding:5px 11px;border-radius:999px;background:#F7F6F1;color:#3D4A41}.mk-dp .qk button:hover{background:#ECEAE2}.mk-dp .qk .on{background:#003509;color:#fff}.mk-dp .nv{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12px;color:#6B7C6F}.mk-dp .nv span{flex:1;text-align:center}.mk-dp .nv button{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;font-size:16px;color:#13211A;background:#F7F6F1}.mk-dp .nv button[disabled]{opacity:.35;cursor:default}.mk-dp .cl{display:grid;grid-template-columns:1fr 1fr;gap:18px}.mk-dp h5{margin:0 0 6px;font-size:13px;text-align:center}.mk-dp .cg{display:grid;grid-template-columns:repeat(7,1fr);gap:2px 0;font-size:12.5px;text-align:center}.mk-dp .cg i{font-style:normal;color:#8A9A8E;font-size:10.5px;padding:3px 0}.mk-dp .cg button,.mk-dp .cg span{padding:6px 0;border-radius:8px}.mk-dp .cg button:hover{background:#EEF4EF}.mk-dp .cg .r{background:#E4F0E6;border-radius:0}.mk-dp .cg .e{background:#003509;color:#fff;font-weight:700}.mk-dp .cg .x{color:#C4C9C4}.mk-dp .ft{display:flex;align-items:center;gap:10px;margin-top:12px;font-size:12.5px;color:#5E6E62}.mk-dp .ft span{flex:1}.mk-dp .ft .mk-btn{background:#003509;color:#fff;font-weight:600;padding:8px 18px;border-radius:9px;font-size:13px}.mk-ng2{padding:0;border-radius:20px;border-color:#ECEAE2;box-shadow:0 1px 2px rgba(15,25,18,.04),0 12px 32px rgba(15,25,18,.06)}.mk-ng2 .mt{display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid #ECEAE2}.mk-ng2 .m{padding:16px 14px 14px;border-right:1px solid #ECEAE2;position:relative;cursor:pointer;min-width:0}.mk-ng2 .m:last-child{border-right:0}.mk-ng2 .m:hover{background:#FBFBF8}.mk-ng2 .m .l{font-size:12.5px;font-weight:600;color:#5E6E62;display:flex;align-items:center;gap:8px}.mk-ng2 .m .l i{width:10px;height:10px;border-radius:50%;background:var(--c);flex:none}.mk-ng2 .m .go{margin-left:auto;font-size:11.5px;color:#003509;cursor:pointer;opacity:0}.mk-ng2 .m:hover .go,.mk-ng2 .m .go:focus-visible{opacity:1}.mk-ng2 .m .v{font-size:28px;font-weight:700;letter-spacing:-.03em;margin-top:6px;white-space:nowrap}.mk-ng2 .m .v small{font-size:14px;color:#6B7C6F;margin-left:4px;font-weight:600}.mk .d{font-size:12px;font-weight:600;margin-top:3px;color:#6B7C6F}.mk .d.g{color:#0B5A20}.mk .d.r{color:#A32D2D}.mk-ng2 .m.on:after{content:"";position:absolute;left:20px;right:20px;bottom:-1px;height:3px;border-radius:3px 3px 0 0;background:var(--c)}.mk-ng2 .m.off .v,.mk-ng2 .m.off .l{color:#A4AEA6}.mk-ng2 .m.off .l i{background:#fff;border:1.5px solid #C4C9C4}.mk-ng2 .ch{padding:18px 22px 16px;position:relative}.mk-ng2 .cap{font-size:11.5px;color:#6B7C6F;font-weight:600;margin:10px 0 2px 40px;display:flex;align-items:center;gap:7px}.mk-ng2 .cap i{width:9px;height:9px;border-radius:50%}.mk-lw{position:relative;margin:0 6px 0 40px}.mk-lw .ax span.a0{transform:none}.mk-lw .ax span.a1{transform:translateX(-100%)}.mk>.mk-note{margin-top:14px}.mk-lc{display:block;width:100%}.mk-lw .yl span{position:absolute;left:-42px;width:36px;text-align:right;font-size:11px;color:#9AA79D;transform:translateY(-50%)}.mk-lw .ax span{position:absolute;bottom:2px;transform:translateX(-50%);font-size:11px;color:#9AA79D;white-space:nowrap}.mk-lw .hl{position:absolute;top:12px;bottom:26px;border-left:1px dashed rgba(19,33,26,.4);display:none;pointer-events:none}.mk-lw.hv .hl{display:block}.mk-lw u{position:absolute;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid;transform:translate(-50%,-50%);display:none;pointer-events:none}.mk-lw.hv u{display:block}.mk-lw i[data-hi]{position:absolute;top:0;bottom:0}.mk-tt{position:absolute;top:22px;background:#13211A;color:#fff;border-radius:12px;padding:10px 14px;min-width:200px;pointer-events:none;z-index:3;font-size:12.5px;box-shadow:0 10px 30px rgba(0,0,0,.25)}.mk-tt small{display:block;color:#B9C4BC;font-weight:600;margin-bottom:6px;font-size:11.5px}.mk-tt div{display:flex;align-items:center;gap:8px;padding:2px 0}.mk-tt div i{width:8px;height:8px;border-radius:50%}.mk-tt div span{flex:1}.mk-tt[hidden]{display:none}.mk-n2{display:grid;grid-template-columns:1.45fr 1fr;gap:16px;margin-top:16px}.mk-n2.eq{grid-template-columns:1fr 1fr}.mk-n2.one{grid-template-columns:1fr}.mk-n2 .mk-card,.mk-rf{border-radius:20px;border-color:#ECEAE2;box-shadow:0 1px 2px rgba(15,25,18,.04),0 12px 32px rgba(15,25,18,.06)}.mk-n2 .sc{overflow-x:auto}.mk-n2 table{width:100%;border-collapse:collapse}.mk-n2 th{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#8A9A8E;text-align:right;padding:8px 8px;font-weight:700;white-space:nowrap}.mk-n2 th:first-child,.mk-n2 td:first-child{text-align:left}.mk-n2 td{padding:11px 8px;border-top:1px solid #F1F2EF;text-align:right;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}.mk-n2 tr.clk{cursor:pointer}.mk-n2 tr.clk:hover td{background:#FAFAF7}.mk-n2 .pl{display:inline-flex;align-items:center;gap:9px;font-weight:600}.mk-n2 .pl b.ic{width:22px;height:22px;border-radius:7px;font-size:12px}.mk .mu{color:#8A9A8E}.mk .rw{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid #F1F2EF;font-size:14px;min-width:0}.mk-ni .rw:first-of-type{border-top:0}.mk .rw>div:nth-child(2){min-width:0}.mk .rw .ic{width:34px;height:34px;border-radius:11px;background:#F1F2EF;display:grid;place-items:center;font-size:15px;flex:none;font-weight:700}.mk .rw .ic.g{background:#E7F5EA;color:#0B5A20}.mk .rw .ic.r{background:#FDECEC;color:#A32D2D}.mk .rw .ic.y{background:#FFF4DC;color:#7A5200}.mk .rw>b{margin-left:auto;font-size:15px;white-space:nowrap}.mk .rw small{display:block;font-size:11.5px;color:#6B7C6F;font-weight:400}.mk .rw.clk{cursor:pointer}.mk .rw.clk:hover{background:#FAFAF7}.mk-rf{margin-bottom:0}.mk-rf .fun{display:grid;margin-top:6px}.mk-rf .fs{padding:14px 18px 12px 26px;border-right:1px dashed #E3E0D7;position:relative;min-width:0}.mk-rf .fs:first-child{padding-left:4px}.mk-rf .fs:last-child{border-right:0}.mk-rf .fs span{font-size:11.5px;color:#6B7C6F;font-weight:600}.mk-rf .fs b{display:block;font-size:24px;letter-spacing:-.02em;margin:3px 0 6px}.mk-rf .bar{height:8px;border-radius:4px;background:#EEF1EC}.mk-rf .bar u{display:block;height:100%;border-radius:4px}.mk-rf .fs em{position:absolute;right:-24px;top:24px;width:48px;text-align:center;font-style:normal;font-size:11px;font-weight:700;background:#fff;border:1px solid #E3E0D7;border-radius:999px;padding:2px 0;z-index:2;color:#3D4A41}.mk-rf .dg{padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.5;margin-top:14px}.mk-rf .dg.y{background:#FFF4DC;color:#6A4B00}.mk-rf .dg.r{background:#FDECEC;color:#8A2424}.mk-rf .dg.g{background:#E7F5EA;color:#0B5A20}.mk-rf .dg.n{background:#F1F2EF;color:#4A5A4E}.mk .fac{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:6px}.mk .fc{background:#F7F6F1;border-radius:14px;padding:13px 14px;min-width:0}.mk .fc span{font-size:11.5px;color:#6B7C6F;font-weight:600}.mk .fc b{display:block;font-size:20px;margin:2px 0;white-space:nowrap}.mk .lk{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:12px;font-size:12px;color:#6B7C6F}.mk .lk a{font-weight:700;color:#003509;text-decoration:none}.mk .hd2{display:flex;align-items:flex-start;gap:10px}.mk .dv{display:flex;gap:6px}.mk-rn{margin:18px 0 14px}@media(max-width:1000px){.mk-n2,.mk-n2.eq{grid-template-columns:1fr}.mk-ng2 .mt{grid-template-columns:repeat(2,1fr)}.mk-ng2 .m{border-bottom:1px solid #ECEAE2}.mk .fac{grid-template-columns:repeat(2,1fr)}.mk-rf .fun{grid-template-columns:repeat(2,1fr)!important}.mk-rf .fs{border-right:0;padding-left:4px}.mk-rf .fs em{position:static;display:inline-block;margin-top:8px}.mk-dp .cl{grid-template-columns:1fr}.mk-nf .dw{width:100%}.mk-nd{width:100%}.mk-dp{left:0;right:auto}}';
CSS+='.mk-dp{left:0;right:auto}.mk-nf{flex-wrap:nowrap;gap:12px}.mk-nf .dw{flex:none}.mk-nf .dv{width:1px;height:26px;background:#E3E0D7;flex:none}.mk-nf .cs{position:relative;flex-wrap:wrap}.mk-nc.tg{padding:6px 12px 6px 8px;cursor:pointer}.mk-nc.tg.st{padding:7px 14px;cursor:default}.mk-nc.tg .x{font-size:11px;opacity:.8;margin-left:2px}.mk-nc.tg:hover .x{opacity:1}.mk-nc.add{border-style:dashed;color:#55635A;background:transparent}.mk-nc.add:hover{border-color:#003509;color:#003509}.mk-nf .sm{font-size:13px;color:#6B786F;white-space:nowrap}.mk-nf .sm b{color:#17231B;font-weight:600}.mk-nf .rs{all:unset;cursor:pointer;text-decoration:underline;color:#3D4A41}.mk-nf .rs:hover{color:#003509}.mk-nf .rs:focus-visible,.mk-pp .it:focus-visible{outline:2px solid #257de0;outline-offset:2px}.mk-pp{position:absolute;top:calc(100% + 10px);left:0;min-width:240px;background:#fff;border:1px solid #ECEAE2;border-radius:16px;padding:6px;box-shadow:0 20px 60px rgba(15,25,18,.22);z-index:21}.mk-pp .it{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border-radius:10px;font-size:13.5px;font-weight:600;color:#26332B;cursor:pointer}.mk-pp .it:hover{background:#F3F2EC}.mk-ctb{background:#fff;border:1px solid #ECEAE2;border-radius:18px;padding:10px 12px;box-shadow:0 1px 2px rgba(15,25,18,.04),0 10px 28px rgba(15,25,18,.05);margin:4px 0 10px}.mk-ctb .mk-sel{border-radius:12px;background:#F8F7F3;border-color:#ECEAE2}.mk-ctb .mk-seg{background:#F3F2EC;border-color:transparent;border-radius:12px}.mk-ctb .mk-btn.sec{border-radius:12px}.mk-ga .ic{width:28px;height:28px;border-radius:9px;display:inline-grid;place-items:center;color:#fff;font-size:13px;font-weight:700;flex:none}.mk-pp .ic{width:22px;height:22px;border-radius:7px;display:inline-grid;place-items:center;color:#fff;font-size:11px;font-weight:700;flex:none}.mk-ga h3{font-size:20px}@media(max-width:900px){.mk-nf{flex-wrap:wrap}.mk-nf .dv{display:none}.mk-nf .sm{white-space:normal}}';
function injectCss(){if(document.getElementById('mk-css'))return;var s=document.createElement('style');s.id='mk-css';s.textContent=CSS;document.head.appendChild(s);}

var S={root:null,page:'mkt',month:nowMonth(),company:'all',chan:'all',range:null,data:null,err:null};
var PAGES=[['mkt','Dashboard'],['mkt-rapport','Report'],['mkt-kamp','Kampagner'],['mkt-setup','Opsætning']];
var FIELDS=['spend','impressions','clicks','visits','leads','quotes','won','revenue'];
var STAT={up:['g','↑','Skru op'],hold:['n','•','Hold'],adjust:['y','!','Juster'],stop:['r','✕','Stop']};
var FUNNEL=['#86C596','#4FA567','#1F7F3C','#0B5A20','#003509'];

// ── Tal ────────────────────────────────────────────────────────────────
function zero(){var o={};FIELDS.forEach(function(f){o[f]=0;});return o;}
function add(a,b){FIELDS.forEach(function(f){a[f]+=Number(b[f])||0;});return a;}
function coList(){var D=S.data;return S.company==='all'?D.companies:D.companies.filter(function(c){return String(c.id)===String(S.company);});}
function chLabel(k){var c=S.data.channels.find(function(x){return x.key===k;});return c?c.label:k;}
// Tal for én virksomhed, én måned → {kanal: tal}
function coMonth(c,month){
  var D=S.data,out={},grp={};
  function g(k){return out[k]||(out[k]=zero());}
  D.stats.forEach(function(s){if(s.company_id!==c.id||s.month!==month)return;var x=grp[s.channel]||(grp[s.channel]={base:null,camp:[]});if(s.campaign)x.camp.push(s);else x.base=s;});
  // Pr. felt: har kampagnerækkerne tal, er det dem der tæller; ellers kanalens egen række. Så tælles intet dobbelt.
  Object.keys(grp).forEach(function(ch){var x=grp[ch],a=g(ch);(c.is_crm?['spend','impressions','clicks','visits']:FIELDS).forEach(function(f){
    if(x.camp.some(function(r){return r[f]!=null;}))x.camp.forEach(function(r){a[f]+=Number(r[f])||0;});else if(x.base)a[f]+=Number(x.base[f])||0;});});
  if(c.is_crm)D.crm.channels.forEach(function(r){if(r.month!==month)return;var a=g(r.channel);a.leads+=r.leads;a.quotes+=r.quotes;a.won+=r.won;a.revenue+=Number(r.revenue)||0;});
  if(CHX||Object.keys(DF.ch).length){var one={};Object.keys(out).forEach(function(k){if(chOn(k))one[k]=out[k];});return one;}
  return out;
}
function scope(month){ // valgte virksomheder samlet
  var chans={},tot=zero(),profit=0,profitKnown=true,anyRev=false;
  coList().forEach(function(c){var m=coMonth(c,month),ct=zero();Object.keys(m).forEach(function(k){add(chans[k]||(chans[k]=zero()),m[k]);add(ct,m[k]);
      if(c.margin_pct!=null){var ch=chans[k];ch.profit=(ch.profit||0)+m[k].revenue*c.margin_pct/100-m[k].spend;}else if(m[k].revenue>0||m[k].spend>0){chans[k].noProfit=true;}});
    add(tot,ct);if(ct.revenue>0||ct.spend>0){anyRev=true;if(c.margin_pct!=null)profit+=ct.revenue*c.margin_pct/100-ct.spend;else profitKnown=false;}});
  var list=S.data.channels.map(function(c){return chans[c.key]?Object.assign({key:c.key,label:c.label,paid:c.paid},chans[c.key]):null;}).filter(function(c){return c&&FIELDS.some(function(f){return c[f];});});
  list.forEach(function(c){if(c.noProfit)c.profit=null;else if(c.profit==null)c.profit=null;});
  return {channels:list,tot:tot,profit:anyRev&&profitKnown?profit:null};
}
function money(){return !!(S.data&&S.data.caps&&S.data.caps.money);}
function delta(cur,prev,lowerGood,suffix){
  if(cur==null||prev==null||!isFinite(cur)||!isFinite(prev)||prev===0)return '<div class="mk-d">&nbsp;</div>';
  var p=(cur-prev)/Math.abs(prev)*100,up=p>=0,good=lowerGood?!up:up;
  if(Math.abs(p)<0.5)return '<div class="mk-d">Uændret mod '+PN()+'.</div>';
  return '<div class="mk-d '+(good?'good':'bad')+'"><b>'+(up?'▲':'▼')+' '+nf(Math.abs(p))+' %</b> '+(suffix||('mod '+PN()+'.'))+'</div>';
}
function kpi(l,v,u,d,hero,drill){return '<div class="mk-kpi'+(hero?' hero':'')+(drill?' clk" data-drill="'+drill+'" role="button" tabindex="0" title="Klik for at se, hvad tallet består af':'')+'"><div class="l">'+l+(drill?'<span class="go">Se ›</span>':'')+'</div><div class="v">'+v+(u?'<small>'+u+'</small>':'')+'</div>'+d+'</div>';}
function div(a,b){return b?a/b:null;}

// ── Fælles top ─────────────────────────────────────────────────────────
function head(title,sub){
  var D=S.data,cur=nowMonth(),opts='',R=rng()?D.period:null,rp=S.page==='mkt'||S.page==='mkt-tragt'||S.page==='mkt-kamp';
  for(var i=0;i<24;i++){var m=mShift(cur,-i);opts+='<option value="'+m+'"'+(!R&&m===S.month?' selected':'')+'>'+mName(m).replace(/^./,function(c){return c.toUpperCase();})+'</option>';}
  var pre=rp?'<optgroup label="Periode">'+PRESETS.map(function(x){return '<option value="p:'+x[0]+'"'+(R&&S.range.preset===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</optgroup>':'';
  var chs='<select class="mk-sel" data-chsel aria-label="Platform"><option value="all">Alle platforme</option>'+D.channels.map(function(c){return '<option value="'+c.key+'"'+(S.chan===c.key?' selected':'')+'>'+esc(c.label)+'</option>';}).join('')+'</select>';
  var bar='';
  if(R)bar='<div class="mk-per"><label>Fra <input type="date" data-pfrom value="'+R.from+'" max="'+today()+'"></label><label>Til <input type="date" data-pto value="'+R.to+'" max="'+today()+'"></label><button class="mk-btn sm" data-papply>Vis</button>'+
    '<span class="mk-pl"><b>'+esc(rLabel(R.from,R.to))+'</b> · '+R.days+(R.days===1?' dag':' dage')+', sammenlignes med '+esc(rLabel(R.prevFrom,R.prevTo))+'</span><span class="mk-sp"></span><button class="mk-btn sec sm" data-pclear>Tilbage til måned</button></div>';
  return '<div class="mk-head"><div><h1>'+title+'</h1><p>'+sub+'</p></div><span class="mk-sp"></span>'+
    '<div class="mk-seg" role="group" aria-label="Virksomhed"><button data-co="all" class="'+(S.company==='all'?'on':'')+'">Alle</button>'+D.companies.map(function(c){return '<button data-co="'+c.id+'" class="'+(String(S.company)===String(c.id)?'on':'')+'">'+esc(c.short)+'</button>';}).join('')+'</div>'+
    '<div class="mk-month"><button data-mstep="-1" aria-label="Forrige periode">‹</button><select data-msel aria-label="Periode">'+pre+(rp?'<optgroup label="Måned">':'')+opts+(rp?'</optgroup>':'')+'</select><button data-mstep="1" aria-label="Næste periode"'+((R?R.to>=today():S.month>=cur)?' disabled':'')+'>›</button></div></div>'+bar+
    '<div class="mk-tabs">'+PAGES.map(function(p){return '<a href="#'+p[0]+'" class="'+(p[0]===S.page?'on':'')+'">'+p[1]+'</a>';}).join('')+'</div>';
}
function foot(){
  var D=S.data,crm=D.companies.find(function(c){return c.is_crm;});
  var t='Tallene følger den dag, leadet kom ind, så vundne sager og omsætning for en periode kan stige senere. ';
  if(rng()&&D.period.prorated)t+='Tal, der kun er indtastet pr. måned, er fordelt ligeligt på månedens dage. ';
  if(crm)t+=esc(crm.name)+': leads, tilbud og vundne sager kommer direkte fra programmet. ';
  t+='Annoncekroner, klik og besøg kommer fra de koblede konti eller fra Opsætning → Månedstal.';
  if(crm&&!D.crm.tracking_since)t+=' Leads gemmer endnu ikke, hvilken annonce de kom fra, så Google Ads-leads fra hjemmesiden tæller under "Hjemmeside", indtil formularerne sender annonce-id med.';
  return '<div class="mk-note">'+t+'</div>';
}

// ── Diagrammer ─────────────────────────────────────────────────────────
function niceMax(v){if(v<=4)return 4;if(v<=8)return 8;var p=Math.pow(10,Math.floor(Math.log10(v))),n=v/p;return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p;}
function stacked(){
  var D=S.data,cos=coList(),R=rng()?D.period:null,months=R?R.buckets.map(function(b){return b.key;}):D.months,vals=months.map(function(m){return cos.map(function(c){var t=0,cm=coMonth(c,m);Object.keys(cm).forEach(function(k){t+=cm[k].leads;});return t;});});
  var max=niceMax(Math.max.apply(null,vals.map(function(v){return v.reduce(function(a,b){return a+b;},0);}).concat([1])));
  var W=800,H=340,pl=38,pb=26,pt=24,ph=H-pb-pt,step=(W-pl-10)/months.length,bw=Math.max(4,Math.min(26,Math.round(step*.62))),every=Math.ceil(months.length/16),s='<svg style="width:100%;height:auto;display:block" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Leads pr. måned">';
  [0,.25,.5,.75,1].forEach(function(f){var y=pt+ph-ph*f;s+='<line x1="'+pl+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="#EEF0EC"/><text x="'+(pl-8)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="#8A9A8E">'+nf(max*f)+'</text>';});
  vals.forEach(function(d,i){var x=pl+step*i+step/2-bw/2,y=pt+ph,tot=d.reduce(function(a,b){return a+b;},0),last=-1;d.forEach(function(v,k){if(v>0)last=k;});
    var bl=R?R.buckets[i].label:mName(months[i],1),bn=R?(R.buckets[i].from===R.buckets[i].to?dShort(R.buckets[i].from,1):rLabel(R.buckets[i].from,R.buckets[i].to)):mName(months[i]);
    s+='<g data-drill="leads" data-bfrom="'+(R?R.buckets[i].from:months[i]+'-01')+'" data-bto="'+(R?R.buckets[i].to:mEnd(months[i]))+'"><rect x="'+(pl+step*i)+'" y="'+pt+'" width="'+step+'" height="'+ph+'" fill="transparent"><title>'+esc(bn)+': '+nf(tot)+' leads. Klik for at se dem.</title></rect>';
    d.forEach(function(v,k){if(!v)return;var h=ph*v/max;y-=h;var hh=Math.max(1,h-2),tip='<title>'+esc(cos[k].name)+', '+esc(bn)+': '+nf(v)+' leads. Klik for at se dem.</title>';
      if(k===last&&hh>6&&bw>=10)s+='<path d="M'+x+','+(y+hh)+' v'+(-(hh-4))+' a4,4 0 0 1 4,-4 h'+(bw-8)+' a4,4 0 0 1 4,4 v'+(hh-4)+' z" fill="'+cos[k].color+'">'+tip+'</path>';
      else s+='<rect x="'+x+'" y="'+y+'" width="'+bw+'" height="'+hh+'" fill="'+cos[k].color+'">'+tip+'</rect>';});
    s+='<text x="'+(x+bw/2)+'" y="'+(y-6)+'" text-anchor="middle" font-size="11.5" font-weight="700" fill="#13211A">'+(tot&&(every===1||bw>=14)?nf(tot):'')+'</text><text x="'+(x+bw/2)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11.5" fill="#6B7C6F"'+(months[i]===S.month?' font-weight="700"':'')+'>'+(i%every===0?esc(bl):'')+'</text></g>';});
  return s+'</svg>';
}
function spark(d,c){var W=250,H=44,mx=Math.max.apply(null,d),mn=Math.min.apply(null,d);var p=d.map(function(v,i){return [i*(W-10)/Math.max(1,d.length-1)+4,H-6-(v-mn)/((mx-mn)||1)*(H-14)];});
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;max-width:250px;height:44px;display:block" role="img" aria-label="Leads pr. måned"><polyline fill="none" stroke="'+c+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="'+p.map(function(q){return q.join(',');}).join(' ')+'"/><circle cx="'+p[p.length-1][0]+'" cy="'+p[p.length-1][1]+'" r="4.5" fill="'+c+'" stroke="#fff" stroke-width="2"/></svg>';}

// ── Handlinger (manuelle + automatiske) ────────────────────────────────
function notes(kind,month){var D=S.data;return D.notes.filter(function(n){return n.kind===kind&&n.month===month&&(S.company==='all'||n.company_id==null||String(n.company_id)===String(S.company));});}
function autoTips(sc){
  var out=[],paid=sc.channels.filter(function(c){return c.spend>0;}),totS=0,totL=0;paid.forEach(function(c){totS+=c.spend;totL+=c.leads;});var avg=div(totS,totL);
  paid.forEach(function(c){if(c.leads===0)out.push(['r','✕',c.label+': '+kr(c.spend)+' brugt uden et eneste lead','Tjek at annoncerne peger på en side med formular, og at leads bliver sporet.','']);});
  paid.forEach(function(c){var cpl=div(c.spend,c.leads);if(cpl&&avg&&paid.length>1&&cpl>avg*1.5)out.push(['y','!',c.label+' har den dyreste pris pr. lead',kr(cpl)+' pr. lead mod '+kr(avg)+' i snit for de betalte kanaler.','']);});
  if(S.month<nowMonth())paid.forEach(function(c){if(c.leads>=5&&c.won===0)out.push(['y','!',c.label+': '+nf(c.leads)+' leads, men ingen vundne sager','Se på kvaliteten af leadsene, og hvor hurtigt de bliver ringet op.','']);});
  if(money()){var best=null;paid.forEach(function(c){var r=div(c.revenue,c.spend);if(r&&c.won>0&&(!best||r>best.r))best={c:c,r:r};});
    if(best&&paid.length>1)out.push(['g','↑','Skru op for '+best.c.label,'Giver '+nf(best.r,1)+' kr i omsætning pr. annoncekrone, det bedste blandt de betalte kanaler.','']);}
  return out.slice(0,4);
}
function todoHtml(n,check){
  var tag=n.company_id!=null&&S.company==='all'?(function(){var c=S.data.companies.find(function(x){return x.id===n.company_id;});return c?' · '+esc(c.short):'';})():'';
  return '<div class="mk-todo'+(n.done?' done':'')+'">'+(check?'<input type="checkbox" class="mk-cb" data-done="'+n.id+'"'+(n.done?' checked':'')+' aria-label="Gjort">':'<div class="ic y">!</div>')+
    '<div class="tx"><b>'+esc(n.title)+'</b>'+(n.body?'<span>'+esc(n.body)+'</span>':'')+'<span style="font-size:11.5px;color:#8A9A8E">'+esc(n.by_name||'')+tag+'</span></div>'+(n.effect?'<em>'+esc(n.effect)+'</em>':'')+
    '<button class="mk-x" data-nedit="'+n.id+'" title="Ret" aria-label="Ret">✎</button><button class="mk-x" data-ndel="'+n.id+'" title="Slet" aria-label="Slet">✕</button></div>';
}
function tipHtml(t){return '<div class="mk-todo"><div class="ic '+t[0]+'">'+t[1]+'</div><div class="tx"><b>'+esc(t[2])+'<span class="mk-auto" style="display:inline">Automatisk</span></b><span>'+esc(t[3])+'</span></div></div>';}

// ── Tabeller: sortér og filtrér pr. kolonne ─────────────────────────────
// cols: {k,label,t:'t' tekst|'n' tal|'o' valg,val(r),td(r),opts}. Tilstanden ligger i TB[id] og overlever render().
var TB={},TBC={};
function tst(id){return TB[id]||(TB[id]={s:null,d:-1,f:{}});}
function tfOn(f){return !!f&&(f.q||f.min!=null||f.max!=null);}
function tfilter(id,cols,rows){var st=tst(id);return rows.filter(function(r){return cols.every(function(c){var f=st.f[c.k];if(!tfOn(f))return true;var v=c.val(r);
  if(c.t==='t')return String(v||'').toLowerCase().indexOf(f.q.toLowerCase())>-1;if(c.t==='o')return String(v||'')===f.q;
  if(v==null||isNaN(v))return false;v=Number(v);return !(f.min!=null&&v<f.min)&&!(f.max!=null&&v>f.max);});});}
function tsort(id,cols,rows){var st=tst(id),c=st.s&&cols.find(function(x){return x.k===st.s;});if(!c)return rows;
  return rows.slice().sort(function(a,b){var x=c.val(a),y=c.val(b);if(c.t!=='n')return String(x||'').localeCompare(String(y||''),'da')*st.d;
    var nx=x==null||isNaN(x),ny=y==null||isNaN(y);if(nx||ny)return nx&&ny?0:nx?1:-1;return (x-y)*st.d;});}
function tchips(id,cols,shown,total){var st=tst(id),ch=cols.filter(function(c){return tfOn(st.f[c.k]);}).map(function(c){var f=st.f[c.k],tx;
    if(c.t==='t')tx='indeholder "'+esc(f.q)+'"';else if(c.t==='o')tx=esc((c.opts.find(function(o){return o[0]===f.q;})||[0,f.q])[1]);
    else tx=f.min!=null&&f.max!=null?nf(f.min)+' til '+nf(f.max):f.min!=null?'fra '+nf(f.min):'højst '+nf(f.max);
    return '<span class="mk-chip">'+esc(c.label)+': <b>'+tx+'</b><button data-tclr="'+id+':'+c.k+'" aria-label="Fjern filter">✕</button></span>';}).join('');
  return ch?'<div class="mk-chips">'+ch+'<span class="mk-chipn">Viser '+shown+' af '+total+'</span><button class="mk-x" data-tclr="'+id+':*">Ryd filtre</button></div>':'';}
function thead(id,cols){var st=tst(id);TBC[id]=cols;return '<tr>'+cols.map(function(c){var on=st.s===c.k,fo=tfOn(st.f[c.k]);
  return '<th><span class="mk-thw"><button class="mk-th'+(on?' on':'')+'" data-tsort="'+id+':'+c.k+'" title="Sortér efter '+esc(c.label)+'">'+esc(c.label)+'<i>'+(on?(st.d>0?'↑':'↓'):'')+'</i></button>'+
    '<button class="mk-fi'+(fo?' on':'')+'" data-tfil="'+id+':'+c.k+'" aria-label="Filtrér '+esc(c.label)+'" title="Filtrér '+esc(c.label)+'"><svg width="11" height="11" viewBox="0 0 12 12"><path d="M1 2h10L7.2 6.6V10L4.8 11V6.6z" fill="currentColor"/></svg></button></span></th>';}).join('')+'</tr>';}
function tbl(id,cols,rows,totRow,empty){var f=tfilter(id,cols,rows),out=tsort(id,cols,f);
  return tchips(id,cols,f.length,rows.length)+'<div class="mk-tw"><table>'+thead(id,cols)+(out.length?out.map(function(r){return '<tr>'+cols.map(function(c){return c.td(r);}).join('')+'</tr>';}).join(''):'<tr><td colspan="'+cols.length+'" class="mk-empty" style="text-align:center">'+(empty||'Ingen rækker matcher filtrene.')+'</td></tr>')+(totRow&&f.length===rows.length?totRow:'')+'</table></div>';}
function pnum(v){v=String(v||'').replace(/\s|kr/g,'').replace(/\./g,'').replace(',','.');return v===''||isNaN(v)?null:Number(v);}
function popClose(){var p=document.querySelector('.mk-pop');if(p)p.remove();}
function filPop(btn,id,k){popClose();var c=(TBC[id]||[]).find(function(x){return x.k===k;});if(!c)return;var st=tst(id),f=st.f[k]||{},r=btn.getBoundingClientRect(),p=document.createElement('div');p.className='mk-pop';
  p.innerHTML='<b>'+esc(c.label)+'</b>'+(c.t==='t'?'<label>Indeholder<input name="q" value="'+esc(f.q||'')+'" placeholder="Skriv tekst"></label>':
    c.t==='o'?'<label>Vis kun<select name="q"><option value="">Alle</option>'+c.opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(f.q===o[0]?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select></label>':
    '<div class="r2"><label>Fra<input name="min" inputmode="decimal" value="'+(f.min!=null?f.min:'')+'" placeholder="Mindst"></label><label>Til<input name="max" inputmode="decimal" value="'+(f.max!=null?f.max:'')+'" placeholder="Højst"></label></div>')+
    '<div class="ft"><button class="mk-btn sec sm" data-pc>Ryd</button><button class="mk-btn sm" data-po>Anvend</button></div>';
  document.body.appendChild(p);var w=p.offsetWidth;p.style.top=Math.min(window.innerHeight-p.offsetHeight-8,r.bottom+6)+'px';p.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.right-w))+'px';
  var first=p.querySelector('input,select');if(first)first.focus();
  function ok(){var q=p.querySelector('[name=q]'),mi=p.querySelector('[name=min]'),ma=p.querySelector('[name=max]'),n={};if(q&&q.value.trim())n.q=q.value.trim();if(mi){n.min=pnum(mi.value);n.max=pnum(ma.value);if(n.min!=null&&n.max!=null&&n.min>n.max){var x=n.min;n.min=n.max;n.max=x;}}
    if(tfOn(n))st.f[k]=n;else delete st.f[k];popClose();render();}
  p.addEventListener('click',function(e){e.stopPropagation();if(e.target.closest('[data-po]'))ok();else if(e.target.closest('[data-pc]')){delete st.f[k];popClose();render();}});
  p.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();ok();}else if(e.key==='Escape'){e.stopPropagation();popClose();}});
}
function tclick(e){var t=e.target.closest('[data-tsort],[data-tfil],[data-tclr]');if(!t||!S.root||!S.root.contains(t)){if(!e.target.closest('.mk-pop'))popClose();return false;}
  var a=(t.dataset.tsort||t.dataset.tfil||t.dataset.tclr).split(':'),st=tst(a[0]);
  if(t.dataset.tfil){e.stopPropagation();filPop(t,a[0],a[1]);return true;}
  popClose();
  if(t.dataset.tsort){if(st.s!==a[1]){st.s=a[1];var c=(TBC[a[0]]||[]).find(function(x){return x.k===a[1];});st.d=c&&c.t==='n'?-1:1;}else if((st.d===-1)===((TBC[a[0]]||[]).some(function(x){return x.k===a[1]&&x.t==='n';})))st.d=-st.d;else st.s=null;}
  else if(a[1]==='*')st.f={};else delete st.f[a[1]];
  render();return true;}

// ── Overblik ───────────────────────────────────────────────────────────
function assess(c,avgCpl){
  if(!c.spend)return c.leads?'<span class="mk-pill n">• Gratis</span>':'';
  if(!c.leads)return '<span class="mk-pill r">✕ Ingen leads</span>';
  var cpl=c.spend/c.leads;if(avgCpl&&cpl>avgCpl*1.5)return '<span class="mk-pill y">! Dyr</span>';
  if(c.won>0)return '<span class="mk-pill g">✓ Tjener</span>';
  return '<span class="mk-pill n">• Følg</span>';
}
function assessTxt(c,avg){return assess(c,avg).replace(/<[^>]+>/g,'').replace(/^[^A-Za-zÆØÅ]+/,'');}
function chTable(sc){
  var m=money(),T=sc.tot,showP=m&&sc.channels.some(function(c){return c.profit!=null;}),paidS=0,paidL=0;sc.channels.forEach(function(c){if(c.spend>0){paidS+=c.spend;paidL+=c.leads;}});var avg=div(paidS,paidL);
  if(!sc.channels.length)return '<div class="mk-empty">Ingen tal for '+CN()+' endnu.</div>';
  function dc(f,c){return c[f]?' class="clk" data-drill="'+f+'" data-ch="'+c.key+'"':'';}
  var cols=[{k:'label',label:'Kanal',t:'t',val:function(c){return c.label;},td:function(c){return '<td>'+esc(c.label)+'</td>';}},
    {k:'visits',label:'Besøg',t:'n',val:function(c){return c.visits;},td:function(c){return '<td class="'+(c.visits?'':'m')+'">'+(c.visits?nf(c.visits):'–')+'</td>';}},
    {k:'spend',label:'Annoncekroner',t:'n',val:function(c){return c.spend;},td:function(c){return '<td class="'+(c.spend?'clk" data-drill="spend" data-ch="'+c.key:'m')+'">'+(c.spend?kr(c.spend):'–')+'</td>';}},
    {k:'leads',label:'Leads',t:'n',val:function(c){return c.leads;},td:function(c){return '<td'+dc('leads',c)+'>'+nf(c.leads)+'</td>';}},
    {k:'cpl',label:'Pris pr. lead',t:'n',val:function(c){return c.spend&&c.leads?c.spend/c.leads:null;},td:function(c){return '<td class="'+(c.spend&&c.leads?'':'m')+'">'+(c.spend&&c.leads?kr(c.spend/c.leads):'–')+'</td>';}},
    {k:'quotes',label:'Tilbud',t:'n',val:function(c){return c.quotes;},td:function(c){return '<td'+dc('quotes',c)+'>'+nf(c.quotes)+'</td>';}},
    {k:'won',label:'Vundet',t:'n',val:function(c){return c.won;},td:function(c){return '<td'+dc('won',c)+'>'+nf(c.won)+'</td>';}}];
  if(m){cols.push({k:'revenue',label:'Omsætning',t:'n',val:function(c){return c.revenue;},td:function(c){return '<td>'+kr(c.revenue)+'</td>';}});
    if(showP)cols.push({k:'profit',label:'Fortjeneste (skøn)',t:'n',val:function(c){return c.profit;},td:function(c){return '<td>'+(c.profit!=null?kr(c.profit):'–')+'</td>';}});
    cols.push({k:'roas',label:'Omsætning pr. annoncekrone',t:'n',val:function(c){return c.spend?c.revenue/c.spend:null;},td:function(c){return '<td class="'+(c.spend?'':'m')+'">'+(c.spend?nf(c.revenue/c.spend,1)+' kr':'–')+'</td>';}});}
  cols.push({k:'assess',label:'Vurdering',t:'o',opts:[['Tjener','Tjener'],['Følg','Følg'],['Dyr','Dyr'],['Ingen leads','Ingen leads'],['Gratis','Gratis']],val:function(c){return assessTxt(c,avg);},td:function(c){return '<td>'+assess(c,avg)+'</td>';}});
  var tot='<tr class="tot"><td>I alt</td><td>'+(T.visits?nf(T.visits):'–')+'</td><td>'+kr(T.spend)+'</td><td>'+nf(T.leads)+'</td><td>'+(paidL?kr(paidS/paidL):'–')+'</td><td>'+nf(T.quotes)+'</td><td>'+nf(T.won)+'</td>'+(m?'<td>'+kr(T.revenue)+'</td>'+(showP?'<td>'+(sc.profit!=null?kr(sc.profit):'–')+'</td>':'')+'<td>'+(T.spend?nf(T.revenue/T.spend,1)+' kr':'–')+'</td>':'')+'<td></td></tr>';
  return tbl('ch',cols,sc.channels,tot);
}
function paidCpl(sc){var s=0,l=0;sc.channels.forEach(function(c){if(c.spend>0){s+=c.spend;l+=c.leads;}});return div(s,l);}
function vOverview(){
  var sc=scope(CK()),pv=scope(PK()),T=sc.tot,P=pv.tot,m=money(),k='';
  if(m&&sc.profit!=null)k+=kpi('Fortjeneste fra marketing (skøn)',nf(Math.round(sc.profit)),'kr',delta(sc.profit,pv.profit),1,'revenue');
  else if(m)k+=kpi('Omsætning fra leads',nf(Math.round(T.revenue)),'kr',delta(T.revenue,P.revenue),1,'revenue');
  else k+=kpi('Leads',nf(T.leads),'',delta(T.leads,P.leads),1,'leads');
  k+=kpi('Annoncekroner',nf(Math.round(T.spend)),'kr',delta(T.spend,P.spend,false,'mod '+PN()+'.').replace(/ (good|bad)"/,'"'),0,'spend');
  if(m)k+=kpi('Leads',nf(T.leads),'',delta(T.leads,P.leads),0,'leads');
  var cpl=paidCpl(sc),pcpl=paidCpl(pv);
  k+=kpi('Pris pr. lead',cpl?nf(Math.round(cpl)):'–',cpl?'kr':'',delta(cpl,pcpl,true),0,'cpl');
  k+=kpi('Tilbud sendt',nf(T.quotes),'',delta(T.quotes,P.quotes),0,'quotes');
  k+=kpi('Vundne sager',nf(T.won),'',delta(T.won,P.won),0,'won');
  // v3.36.1 — vis på Overblik, hvilke kilder der leverer tal, så 0 kr. i annoncekroner ikke ligner en fejl.
  var L=(S.data&&S.data.linked)||{},src='';
  if(S.data&&S.data.caps&&S.data.caps.admin){
    var pill=function(ok,t){return '<span class="mk-pill '+(ok?'g':'n')+'" style="margin:0 6px 6px 0">'+(ok?'✓ ':'• ')+t+'</span>';};
    src='<div style="margin:-4px 0 12px;font-size:12.5px;color:#6B7C6F">'+pill(true,'CRM')+pill(!!L.google,'Analytics og Search Console'+(L.google?' · '+nf(T.visits)+' besøg':''))+pill(!!L.gads,'Google Ads'+(L.gads?'':' venter på Googles godkendelse'))+pill(!!L.meta,'Facebook Ads'+(L.meta?'':' mangler adgangsnøgle'))+
      (L.gads&&L.meta?'':'<a href="#mkt-setup" style="color:#003509;font-weight:600">Åbn Koblinger</a>')+'</div>';
  }
    var man=notes('todo',S.month),tips=autoTips(sc),cos=coList();
  var todo=man.map(function(n){return todoHtml(n,false);}).join('')+tips.map(tipHtml).join('');
  if(!todo)todo='<div class="mk-empty">Ingen punkter endnu. Tilføj selv et, eller læg annoncetal ind under Opsætning, så kommer der automatiske forslag.</div>';
  return head('Marketing',(S.company==='all'?'Alle virksomheder samlet':esc(cos[0].name))+' · annoncer, leads og '+(m?'omsætning':'vundne sager'))+
    src+'<div class="mk-grid mk-kpis">'+k+'</div>'+
    '<div class="mk-grid mk-2"><div class="mk-card"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start"><div><h3>'+(rng()?'Leads pr. '+(S.data.period.days<=31?'dag':S.data.period.days<=123?'uge':'måned'):'Leads pr. måned')+'</h3><div class="mk-cs">'+(rng()?esc(CN()):'Seneste 6 måneder')+' · klik på en søjle for at se leadsene'+(cos.length>1?', fordelt på virksomhed':'')+'</div></div><span class="mk-sp"></span>'+(cos.length>1?'<div class="mk-lg">'+cos.map(function(c){return '<span><i style="background:'+c.color+'"></i>'+esc(c.short)+'</span>';}).join('')+'</div>':'')+'</div><div class="mk-chart">'+stacked()+'</div></div>'+
    '<div class="mk-card"><div style="display:flex;align-items:flex-start;gap:8px"><div><h3>Skal optimeres</h3><div class="mk-cs">Det, der flytter mest i '+CN()+'</div></div><span class="mk-sp"></span><button class="mk-btn sec sm" data-nadd="todo">+ Tilføj</button></div>'+todo+'</div></div>'+
    '<div class="mk-card" style="margin-bottom:16px"><h3>Kanaler</h3><div class="mk-cs">Fra annoncekrone til '+(m?'omsætning':'vundet sag')+', '+CN()+'</div>'+chTable(sc)+'</div>'+foot();
}

// ── Kanaler & tragt ────────────────────────────────────────────────────
function campaigns(month){
  var D=S.data,ids=coList().map(function(c){return c.id;}),rows=[];
  D.stats.forEach(function(s){if(s.month!==month||!s.campaign||ids.indexOf(s.company_id)<0||!chOn(s.channel))return;var c=D.companies.find(function(x){return x.id===s.company_id;});
    var r={id:s.id,campaign:s.campaign,channel:s.channel,co:c,spend:Number(s.spend)||0,impressions:Number(s.impressions)||0,clicks:Number(s.clicks)||0,leads:Number(s.leads)||0,won:Number(s.won)||0,revenue:Number(s.revenue)||0,status:s.status,note:s.note,crm:false};
    if(c.is_crm){var hit=D.crm.campaigns.find(function(x){return x.month===month&&x.channel===s.channel&&x.campaign.toLowerCase()===s.campaign.toLowerCase();});if(hit){r.leads=hit.leads;r.won=hit.won;r.revenue=Number(hit.revenue)||0;r.crm=true;}}
    rows.push(r);});
  return rows.sort(function(a,b){return b.spend-a.spend;});
}
// ── Analyse (v3.42.0): filterbånd + ét kort pr. kanal ───────────────────
var AF={ch:{},ptype:'',lstatus:'',cmp:'prev',cfrom:'',cto:'',sort:'leads'};
var ACOL={google_ads:'#2a78d6',facebook_ads:'#6a54c8',organic:'#1F7F3C',prisberegner:'#C99A2E','3byggetilbud':'#D9704F',referral:'#3E9A91',phone_mail:'#8A6FB0',other:'#6B7C6F'};
function aCol(k){return ACOL[k]||'#4A5A4E';}
function afOn(k){return !Object.keys(AF.ch).length||!!AF.ch[k];}
function afViews(){try{var v=JSON.parse(localStorage.getItem('gm_mkt_views')||'[]');return Array.isArray(v)?v:[];}catch(e){return [];}}
function afStore(v){try{localStorage.setItem('gm_mkt_views',JSON.stringify(v.slice(0,12)));}catch(e){}}
function yBack(s){var d=pd(s);d.setFullYear(d.getFullYear()-1);return ymd(d);}
function afCmp(){if(!S.range)return null;if(AF.cmp==='year')return {from:yBack(S.range.from),to:yBack(S.range.to)};if(AF.cmp==='custom'&&AF.cfrom&&AF.cto&&AF.cfrom<=AF.cto&&AF.cto<S.range.from)return {from:AF.cfrom,to:AF.cto};return null;}
function afLeadQ(){return S.page==='mkt-tragt'?(AF.ptype?'&ptype='+encodeURIComponent(AF.ptype):'')+(AF.lstatus?'&lstatus='+AF.lstatus:''):'';}
function afQuery(){if(S.page!=='mkt-tragt')return '';var q=afLeadQ(),c=afCmp();if(c)q+='&cfrom='+c.from+'&cto='+c.to;return q;}
function afMonthRange(m){var e=mEnd(m),t=today();return {from:m+'-01',to:e>t?t:e,preset:'custom'};}
function afFix(){if(S.page==='mkt-tragt'&&AF.cmp!=='prev'&&!S.range)S.range=afMonthRange(S.month);}
function afPerKey(){var now=nowMonth(),t=today(),lm=mShift(now,-1);
  if(!S.range)return S.month===now?'this_month':S.month===lm?'last_month':null;
  var p=S.range.preset;if(p&&p!=='custom')return p;
  if(S.range.from===now+'-01'&&S.range.to===t)return 'this_month';if(S.range.from===lm+'-01'&&S.range.to===mEnd(lm))return 'last_month';return 'custom';}
function afSetPer(k){var now=nowMonth();
  if(k==='this_month'){S.range=null;S.month=now;}else if(k==='last_month'){S.range=null;S.month=mShift(now,-1);}
  else if(k==='custom'){if(!S.range)S.range=afMonthRange(S.month);else S.range.preset='custom';}
  else{var r=preset(k);S.range={from:r.from,to:r.to,preset:k};}}
function afSnap(){var k=afPerKey(),per=k&&k!=='custom'?{k:k}:S.range?{from:S.range.from,to:S.range.to}:{month:S.month};
  return {per:per,ch:Object.keys(AF.ch),ptype:AF.ptype,lstatus:AF.lstatus,cmp:AF.cmp,cfrom:AF.cfrom,cto:AF.cto,sort:AF.sort,co:S.company};}
function afApply(v){var p=v.per||{};if(p.k)afSetPer(p.k);else if(p.from)S.range={from:p.from,to:p.to,preset:'custom'};else if(p.month){S.range=null;S.month=p.month;}
  AF.ch={};(v.ch||[]).forEach(function(k){AF.ch[k]=1;});AF.ptype=v.ptype||'';AF.lstatus=v.lstatus||'';AF.cmp=v.cmp||'prev';AF.cfrom=v.cfrom||'';AF.cto=v.cto||'';AF.sort=v.sort||'leads';S.company=v.co||'all';}
function afActive(){return Object.keys(AF.ch).length||AF.ptype||AF.lstatus||AF.cmp!=='prev';}
var APER=[['last7','7 dage'],['last30','30 dage'],['this_month','Denne måned'],['last_month','Sidste måned'],['this_year','I år'],['custom','Vælg datoer']];
var AST=[['','Status: alle'],['open','Uden tilbud endnu'],['quote','Har fået tilbud'],['won','Vundet'],['lost','Tabt']];
var ASORT=[['leads','Flest leads'],['spend','Mest brugt'],['cpl','Billigste lead'],['quotes','Flest tilbud'],['won','Flest vundne']];
function aBand(chips){
  var F=(S.data.filters)||{ptypes:[]},pk=afPerKey(),views=afViews();
  var opt=function(list,sel){return list.map(function(x){return '<option value="'+esc(x[0])+'"'+(String(sel)===String(x[0])?' selected':'')+'>'+esc(x[1])+'</option>';}).join('');};
  var per=APER.map(function(x){return '<button class="mk-chip'+(pk===x[0]?' on':'')+'" data-aper="'+x[0]+'">'+x[1]+'</button>';}).join('');
  var cmp='<select class="mk-sel" data-acmp aria-label="Sammenlign med">'+opt([['prev','Mod perioden før'],['year','Mod samme periode sidste år'],['custom','Mod datoer, jeg vælger …']],AF.cmp)+'</select>';
  if(AF.cmp==='custom')cmp+='<label class="dt">Fra <input type="date" data-acf value="'+esc(AF.cfrom)+'" max="'+today()+'"></label><label class="dt">Til <input type="date" data-act value="'+esc(AF.cto)+'" max="'+today()+'"></label><button class="mk-btn sm" data-acgo>Sammenlign</button>';
  var none=!Object.keys(AF.ch).length;
  var ch='<button class="mk-chip'+(none?' on':'')+'" data-ach="">Alle</button>'+chips.map(function(c){return '<button class="mk-chip'+(!none&&AF.ch[c.key]?' on':'')+'" data-ach="'+esc(c.key)+'" aria-pressed="'+(!none&&AF.ch[c.key]?'true':'false')+'"><i style="background:'+aCol(c.key)+'"></i>'+esc(c.label)+'</button>';}).join('');
  var pts=[['','Projekttype: alle']].concat((F.ptypes||[]).map(function(x){return [x,x];})).concat([['-','Uden projekttype']]);
  var more='<select class="mk-sel" data-apt aria-label="Projekttype">'+opt(pts,AF.ptype)+'</select><select class="mk-sel" data-ast aria-label="Status på leadet">'+opt(AST,AF.lstatus)+'</select><select class="mk-sel" data-asort aria-label="Sortér kortene">'+opt(ASORT,AF.sort)+'</select>';
  var vw=views.map(function(v,i){return '<span class="mk-chip vw"><button data-aview="'+i+'" title="Hent visningen">★ '+esc(v.name)+'</button><button class="x" data-avdel="'+i+'" aria-label="Slet visningen '+esc(v.name)+'" title="Slet">×</button></span>';}).join('');
  var note=(AF.ptype||AF.lstatus)?'<div class="nt">Projekttype og status gælder leads, tilbud og salg fra CRM. Annoncekroner, klik og besøg kan ikke deles op på den måde og vises for hele kanalen.</div>':'';
  return '<div class="mk-flt"><div class="rw"><span class="fl">Periode</span>'+per+'<span class="sep"></span>'+cmp+'</div>'+
    '<div class="rw"><span class="fl">Kanal</span>'+ch+'</div>'+
    '<div class="rw"><span class="fl">Mere</span>'+more+'<span class="sep"></span>'+vw+'<button class="mk-chip sv" data-avsave title="Gem de valgte filtre, så du kan hente dem igen med ét klik">☆ Gem visning</button>'+(afActive()?'<button class="mk-lnk" data-areset>Nulstil filtre</button>':'')+'</div>'+note+'</div>';
}
function aRing(p,col){var r=36,C=2*Math.PI*r;p=Math.max(0,Math.min(100,p));return '<div class="rg"><svg width="84" height="84" aria-hidden="true"><circle cx="42" cy="42" r="'+r+'" fill="none" stroke="#EEF0EC" stroke-width="9"/>'+(p>0?'<circle cx="42" cy="42" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(C*p/100).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 42 42)"/>':'')+'</svg><b>'+nf(p)+' %</b><span>af alle leads</span></div>';}
function aVerdict(c,p,avg,nPaid){
  if(c.spend>0&&!c.leads)return p&&p.leads?['r','Tjek sporing']:['r','Ingen leads'];
  if(c.won>0)return ['g','Virker'];
  if(c.spend>0&&c.leads){var cpl=c.spend/c.leads;if(nPaid>1&&avg&&cpl>avg*1.5)return ['y','Dyre leads'];if(nPaid>1&&avg&&cpl<=avg)return ['g','Billige leads'];return ['n','Giver leads'];}
  if(c.leads>=5&&c.quotes/c.leads<0.35)return ['y','Få tilbud'];
  if(c.leads&&c.leads<5)return ['n','Få leads'];
  return c.leads?['n','Stabil']:['n','Ingen leads'];
}
function aWhy(c,p,m){var open=Math.max(0,c.leads-c.quotes);
  if(c.spend>0&&!c.leads)return ['r',p&&p.leads?'Der er brugt '+kr(c.spend)+', men ingen leads er målt. Der var '+nf(p.leads)+' i '+PN()+'. Tjek sporingen, før kanalen vurderes.':'Der er brugt '+kr(c.spend)+' uden et eneste lead.'];
  if(c.won>0)return ['g',nf(c.won)+(c.won===1?' vundet sag':' vundne sager')+(m&&c.revenue?' for '+kr(c.revenue):'')+'.'+(open>0?' '+nf(open)+(open===1?' lead har':' leads har')+' ikke fået tilbud endnu.':'')];
  if(c.leads&&open>0)return ['',nf(open)+' af '+nf(c.leads)+' leads har ikke fået tilbud endnu.'];
  if(c.leads)return ['','Alle leads har fået tilbud. Ingen vundne sager endnu.'];
  return ['',c.visits?nf(c.visits)+' besøg, men ingen leads i perioden.':'Ingen leads i perioden.'];
}
function aCard(c,p,T,avg,nPaid,m){
  var v=aVerdict(c,p,avg,nPaid),w=aWhy(c,p,m),sh=T.leads?c.leads/T.leads*100:0,cpl=c.spend>0&&c.leads?c.spend/c.leads:null,dl='';
  if(p&&p.leads&&c.leads){var d=(c.leads-p.leads)/p.leads*100;if(Math.abs(d)>=1)dl='<span class="dl '+(d>0?'gd':'bd')+'">'+(d>0?'▲':'▼')+' '+nf(Math.abs(d))+' % mod '+PN()+'</span>';else dl='<span class="dl">Som '+PN()+'</span>';}
  else if(p&&p.leads&&!c.leads)dl='<span class="dl bd">'+nf(p.leads)+' i '+PN()+'</span>';
  else if(c.leads)dl='<span class="dl">Ingen i '+PN()+'</span>';
  var tile=function(l,val,kind){var on=kind&&val!=='–'&&val!=='0';return '<div'+(on?' class="clk" data-drill="'+kind+'" data-ch="'+esc(c.key)+'" role="button" tabindex="0" title="Klik for at se, hvad tallet består af"':'')+'><small>'+l+'</small><b>'+val+'</b></div>';};
  var t=(c.spend>0?tile('Brugt',kr(c.spend),'spend'):tile('Besøg',c.visits?nf(c.visits):'–'))+
    (c.spend>0?tile('Pr. lead',cpl?kr(cpl):'–',cpl?'cpl':''):tile('Lead → tilbud',c.leads?nf(c.quotes/c.leads*100)+' %':'–'))+
    tile('Tilbud',c.leads?nf(c.quotes):'–','quotes')+
    (m&&c.revenue>0?tile('Omsætning',tkr(c.revenue),'revenue'):tile('Vundet',c.leads?nf(c.won):'–','won'));
  return '<div class="mk-rc op mk-ac"><div class="tp"><span class="chp"><i style="background:'+aCol(c.key)+'"></i>'+esc(c.label)+'</span><span class="mk-pill '+v[0]+'">'+v[1]+'</span></div>'+
    '<div class="md"><div><div class="big'+(c.leads?' clk" data-drill="leads" data-ch="'+esc(c.key)+'" role="button" tabindex="0" title="Klik for at se leadsene':'')+'">'+nf(c.leads)+'<em>'+(c.leads===1?'lead':'leads')+'</em></div>'+dl+'</div>'+aRing(sh,aCol(c.key))+'</div>'+
    '<div class="tl t4">'+t+'</div><div class="why '+w[0]+'">'+w[1]+'</div></div>';
}
function vFunnel(){
  if(S.chan!=='all'){AF.ch={};AF.ch[S.chan]=1;S.chan='all';}
  var scA=scope(CK()),pvA=scope(PK()),m=money(),prevBy={};pvA.channels.forEach(function(c){prevBy[c.key]=c;});
  var chips=S.data.channels.filter(function(c){return scA.channels.some(function(x){return x.key===c.key;})||prevBy[c.key];});
  Object.keys(AF.ch).forEach(function(k){if(!chips.some(function(c){return c.key===k;}))delete AF.ch[k];});
  var ch=scA.channels.filter(function(c){return afOn(c.key);}),T=zero(),P=zero();ch.forEach(function(c){add(T,c);});pvA.channels.forEach(function(c){if(afOn(c.key))add(P,c);});
  pvA.channels.forEach(function(c){if(afOn(c.key)&&!ch.some(function(x){return x.key===c.key;})&&c.leads)ch.push(Object.assign({},c,zero(),{key:c.key,label:c.label,paid:c.paid,profit:null}));});
  var pS=0,pL=0,nPaid=0;ch.forEach(function(c){if(c.spend>0&&c.leads){pS+=c.spend;pL+=c.leads;nPaid++;}});var avg=div(pS,pL),ppS=0,ppL=0;pvA.channels.forEach(function(c){if(afOn(c.key)&&c.spend>0&&c.leads){ppS+=c.spend;ppL+=c.leads;}});
  var k=kpi('Annoncekroner',nf(Math.round(T.spend)),'kr',delta(T.spend,P.spend,true),0,T.spend?'spend':'')+kpi('Besøg',T.visits?nf(T.visits):'–','',delta(T.visits,P.visits))+kpi('Leads',nf(T.leads),'',delta(T.leads,P.leads),0,'leads')+
    kpi('Pris pr. lead',avg?nf(Math.round(avg)):'–',avg?'kr':'',delta(avg,div(ppS,ppL),true),0,avg?'cpl':'')+kpi('Tilbud sendt',nf(T.quotes),'',delta(T.quotes,P.quotes),0,'quotes')+
    (m?kpi('Omsætning',nf(Math.round(T.revenue)),'kr',delta(T.revenue,P.revenue),1,'revenue'):kpi('Vundne sager',nf(T.won),'',delta(T.won,P.won),1,'won'));
  var val={leads:function(c){return c.leads;},spend:function(c){return c.spend;},quotes:function(c){return c.quotes;},won:function(c){return c.won*1e9+(c.revenue||0);}};
  var list=ch.slice();
  if(AF.sort==='cpl')list.sort(function(a,b){var x=a.spend>0&&a.leads?a.spend/a.leads:Infinity,y=b.spend>0&&b.leads?b.spend/b.leads:Infinity;return x-y||b.leads-a.leads;});
  else{var f=val[AF.sort]||val.leads;list.sort(function(a,b){return f(b)-f(a)||b.leads-a.leads||b.spend-a.spend;});}
  var cards=list.length?'<div class="mk-rcs mk-acs">'+list.map(function(c){return aCard(c,prevBy[c.key],T,avg,nPaid,m);}).join('')+'</div>':'<div class="mk-card" style="margin-bottom:16px"><div class="mk-empty">Ingen tal for '+CN()+' med de valgte filtre.'+(afActive()?' <button class="mk-lnk" data-areset>Nulstil filtre</button>':'')+'</div></div>';
  var camp=campaigns(CK()).filter(function(c){return afOn(c.channel);}),ct;
  if(!camp.length)ct='<div class="mk-empty">Ingen kampagner for '+CN()+' på de valgte kanaler.</div>';
  else ct=tbl('camp',campCols(m),camp);
  return head('Analyse','Vælg periode, kanaler, projekttype og status, og se hver kanal for sig')+aBand(chips)+'<div class="mk-grid mk-kpis">'+k+'</div>'+cards+
    '<div class="mk-card" style="margin-bottom:16px"><h3>Kampagner på de valgte kanaler</h3><div class="mk-cs">'+CN()+'. Klik på en overskrift for at sortere og på det lille filter-ikon for at filtrere. <a href="#mkt-kamp" style="color:#003509;font-weight:600">Se alle kampagner pr. kanal →</a></div>'+ct+'</div>'+foot();
}
function viewDlg(){
  modal('<h3>Gem visning</h3><p style="margin:0 0 12px;color:#5E6E62;font-size:13.5px">Gemmer periode, sammenligning, kanaler, projekttype, status og sortering. Visningen gemmes i denne browser.</p><label style="display:block;font-size:12.5px;font-weight:600;margin-bottom:4px">Navn</label><input name="vname" maxlength="40" placeholder="fx Facebook sidste 30 dage" style="width:100%;padding:9px 11px;border:1px solid #D9D6CC;border-radius:8px;font:inherit;box-sizing:border-box"><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="mk-btn sec" data-cancel>Annuller</button><button class="mk-btn" data-ok>Gem</button></div>',
    function(mo){var n=val(mo,'vname').trim();if(!n){toast('Skriv et navn',1);return false;}var v=afViews().filter(function(x){return x.name!==n;}),s=afSnap();s.name=n;v.push(s);afStore(v);render();toast('Visningen er gemt');});
}
function campCols(m){
  var cols=[{k:'campaign',label:'Kampagne',t:'t',val:function(c){return c.campaign+' '+chLabel(c.channel)+' '+c.co.short;},td:function(c){return '<td>'+esc(c.campaign)+'<small>'+esc(chLabel(c.channel))+' · '+esc(c.co.short)+(c.note?' · '+esc(c.note):'')+'</small></td>';}},
    {k:'spend',label:'Brugt',t:'n',val:function(c){return c.spend;},td:function(c){return '<td>'+kr(c.spend)+'</td>';}},
    {k:'clicks',label:'Klik',t:'n',val:function(c){return c.clicks;},td:function(c){return '<td>'+(c.clicks?nf(c.clicks):'–')+'</td>';}},
    {k:'leads',label:'Leads',t:'n',val:function(c){return c.leads;},td:function(c){return '<td>'+nf(c.leads)+'</td>';}},
    {k:'cpl',label:'Pris pr. lead',t:'n',val:function(c){return c.leads&&c.spend?c.spend/c.leads:null;},td:function(c){return '<td>'+(c.leads&&c.spend?kr(c.spend/c.leads):'–')+'</td>';}},
    {k:'won',label:'Vundet',t:'n',val:function(c){return c.won;},td:function(c){return '<td>'+nf(c.won)+'</td>';}}];
  if(m)cols.push({k:'revenue',label:'Omsætning',t:'n',val:function(c){return c.revenue;},td:function(c){return '<td>'+(c.revenue?kr(c.revenue):'–')+'</td>';}});
  cols.push({k:'status',label:'Vurdering',t:'o',opts:Object.keys(STAT).map(function(k){return [k,STAT[k][2]];}),val:function(c){return c.status||'';},td:function(c){var st=STAT[c.status];
    return '<td>'+(c.id?'<button class="mk-x" data-sedit="'+c.id+'" title="Ret vurdering" style="padding:0">':'')+(st?'<span class="mk-pill '+st[0]+'">'+st[1]+' '+st[2]+'</span>':(c.id?'<span class="mk-pill n">Sæt vurdering</span>':''))+(c.id?'</button>':'')+'</td>';}});
  return cols;
}
// ── Kampagner ──────────────────────────────────────────────────────────
var CHC={google_ads:'#2a78d6',facebook_ads:'#6a54c8',organic:'#1F7F3C'};
var CV={q:'',sort:'spend',only:'all',lay:'A'};try{var _l=localStorage.getItem('gm_mkt_camp_lay');if(_l==='A'||_l==='C')CV.lay=_l;}catch(e){}
function campGroups(){
  var all=campaigns(CK()),prev=campaigns(PK()),q=CV.q.toLowerCase();
  all.forEach(function(c){var o=prev.find(function(x){return x.channel===c.channel&&x.co.id===c.co.id&&x.campaign===c.campaign;});c.prev=o||null;c.cpl=c.leads&&c.spend?c.spend/c.leads:null;c.ctr=c.impressions&&c.clicks?c.clicks/c.impressions*100:null;});
  var rows=all.filter(function(c){return (!q||c.campaign.toLowerCase().indexOf(q)>-1)&&(CV.only==='all'||(CV.only==='spend'?c.spend>0:CV.only==='leads'?c.leads>0:CV.only==='noleads'?c.spend>0&&!c.leads:c.status===CV.only));});
  var cmp={spend:function(a,b){return b.spend-a.spend;},leads:function(a,b){return b.leads-a.leads||b.spend-a.spend;},clicks:function(a,b){return b.clicks-a.clicks;},cpl:function(a,b){return (a.cpl==null?1e12:a.cpl)-(b.cpl==null?1e12:b.cpl);},name:function(a,b){return a.campaign.localeCompare(b.campaign,'da');}}[CV.sort];
  rows.sort(cmp);var g={},order=[];rows.forEach(function(c){if(!g[c.channel]){g[c.channel]={key:c.channel,label:chLabel(c.channel),color:CHC[c.channel]||'#4A5A4E',rows:[],spend:0,clicks:0,leads:0,impressions:0};order.push(c.channel);}var x=g[c.channel];x.rows.push(c);x.spend+=c.spend;x.clicks+=c.clicks;x.leads+=c.leads;x.impressions+=c.impressions;});
  var list=order.map(function(k){var x=g[k];x.cpl=x.leads&&x.spend?x.spend/x.leads:null;return x;}).sort(function(a,b){return b.spend-a.spend;});
  return {all:all,rows:rows,groups:list};
}
function cStat(c,g){var st=STAT[c.status];if(st)return '<span class="mk-pill '+st[0]+'">'+st[1]+' '+st[2]+'</span>';
  if(!c.spend)return '<span class="mk-pill n">• Ingen forbrug</span>';if(!c.leads)return '<span class="mk-pill r">✕ Ingen leads</span>';
  if(g.cpl&&c.cpl>g.cpl*1.5)return '<span class="mk-pill y">! Dyr</span>';if(g.cpl&&c.cpl<g.cpl*.75)return '<span class="mk-pill g">✓ Billig</span>';return '<span class="mk-pill n">• Følg</span>';}
function cDelta(c){if(!c.prev||!c.prev.spend||!c.spend)return '';var p=(c.spend-c.prev.spend)/c.prev.spend*100;if(Math.abs(p)<1)return '';return '<span class="mk-cd">'+(p>0?'+':'−')+nf(Math.abs(p))+' % mod '+PN()+'</span>';}
function cEdit(c){return c.id?' data-sedit="'+c.id+'" role="button" tabindex="0" title="Ret vurdering og note"':'';}
function cShare(g){var t=g.spend||1;return '<div class="mk-shr" aria-hidden="true">'+g.rows.filter(function(c){return c.spend>0;}).map(function(c,i){return '<i style="width:'+Math.max(1.5,c.spend/t*100)+'%;background:'+g.color+';opacity:'+Math.max(.28,1-i*.14)+'" title="'+esc(c.campaign)+': '+kr(c.spend)+'"></i>';}).join('')+'</div>';}
function cHead(g){return '<div class="mk-chh"><span class="dot" style="background:'+g.color+'"></span><h3>'+esc(g.label)+'</h3><span class="mk-pill n" style="padding-left:10px">'+g.rows.length+(g.rows.length===1?' kampagne':' kampagner')+'</span><span class="mk-sp"></span>'+
  '<span class="st"><small>Brugt</small><b>'+kr(g.spend)+'</b></span><span class="st"><small>Klik</small><b>'+nf(g.clicks)+'</b></span><span class="st"><small>Leads</small><b>'+nf(g.leads)+'</b></span><span class="st"><small>Pris pr. lead</small><b>'+(g.cpl?kr(g.cpl):'–')+'</b></span></div>';}
function gOpen(g){return CV.q||CV.only!=='all'?CVX[g.key]!==false:(CV.allOpen?CVX[g.key]!==false:CVX[g.key]===true);}
function gHead(g,open){var st=function(l,v){return '<span class="st"><small>'+l+'</small><b>'+v+'</b></span>';},n=g.rows.length;
  return '<div class="mk-ga'+(open?' op':'')+'" data-cvx="'+esc(g.key)+'" role="button" tabindex="0" aria-expanded="'+open+'" title="'+(open?'Klap sammen':'Fold ud')+'">'+nIco(g.key)+'<h3>'+esc(g.label)+'</h3><span class="pl">'+n+(n===1?' kampagne':' kampagner')+'</span><span class="mk-sp"></span>'+
    '<div class="sts">'+st('Brugt',kr(g.spend))+st('Klik',nf(g.clicks))+st('Leads',nf(g.leads))+st('Pris pr. lead',g.cpl?kr(g.cpl):'–')+'</div><span class="chev" aria-hidden="true">⌄</span></div>';}
function cCardS(c,g,small){return '<div class="mk-cc'+(small?' sm':'')+'"'+cEdit(c)+'><div class="tp"><b title="'+esc(c.campaign)+'">'+esc(c.campaign)+'</b>'+cStat(c,g)+'</div>'+
  '<div class="big">'+kr(c.spend)+cDelta(c)+'</div><div class="bar"><i style="width:'+(g.spend?Math.max(2,c.spend/g.spend*100):0)+'%;background:'+g.color+'"></i></div><div class="sh">'+(g.spend?nf(c.spend/g.spend*100)+' % af '+esc(g.label):'')+(S.company==='all'?' · '+esc(c.co.short):'')+'</div>'+
  '<div class="ms"><span><small>Klik</small><b>'+(c.clicks?nf(c.clicks):'–')+'</b></span><span><small>Leads</small><b>'+nf(c.leads)+'</b></span><span><small>Pris pr. lead</small><b>'+(c.cpl?kr(c.cpl):'–')+'</b></span>'+(small?'':'<span><small>Klikrate</small><b>'+(c.ctr?nf(c.ctr,1)+' %':'–')+'</b></span>')+'</div>'+(c.note?'<div class="nt">'+esc(c.note)+'</div>':'')+'</div>';}
function cRing(p,col){var r=36,C=2*Math.PI*r;p=Math.max(0,Math.min(100,p));return '<div class="rg"><svg width="84" height="84" aria-hidden="true"><circle cx="42" cy="42" r="'+r+'" fill="none" stroke="#EEF0EC" stroke-width="9"/>'+(p>0?'<circle cx="42" cy="42" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(C*p/100).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 42 42)"/>':'')+'</svg><b>'+nf(p)+' %</b><span>af kanalen</span></div>';}
var CVX={};
function cKey(c){return c.co.id+'|'+c.channel+'|'+c.campaign;}
function cCard(c,g){var sh=g.spend?c.spend/g.spend*100:0,dl='',key=cKey(c),open=true;if(c.prev&&c.prev.spend&&c.spend){var p=(c.spend-c.prev.spend)/c.prev.spend*100;if(Math.abs(p)>=1)dl='<span class="dl '+(p>0?'up':'dn')+'">'+(p>0?'+':'−')+nf(Math.abs(p))+' % mod '+PN()+'</span>';}
  var mk=anMark(c);
  var top='<div class="tp"><span class="chp"><i style="background:'+g.color+'"></i>'+esc(g.label)+(S.company==='all'?' · '+esc(c.co.short):'')+'</span>'+(mk?'<span class="mk-pill '+(mk.good?'g':'r')+'" title="'+esc(mk.why)+'">'+(mk.good?'★ Blandt de bedste':'▼ Blandt de dårligste')+'</span>':cStat(c,g))+'</div><h4 title="'+esc(c.campaign)+'">'+esc(c.campaign)+'</h4>';
  if(!open)return '<div class="mk-rc cl" data-cvx="'+esc(key)+'" role="button" tabindex="0" aria-expanded="false" title="Fold ud">'+top+'<div class="cr"><div class="big">'+nf(Math.round(c.spend))+'<em>kr</em></div><span class="mini"><b>'+nf(c.leads)+'</b> leads</span><span class="mini"><b>'+(c.cpl?kr(c.cpl):'–')+'</b> pr. lead</span><span class="chev" aria-hidden="true">⌄</span></div></div>';
  var cmp;if(c.cpl&&g.cpl&&g.rows.length>1){var pos=Math.max(4,Math.min(96,c.cpl/g.cpl*50));cmp='<div class="cmp"><div class="tr" title="Kanalens snit er '+kr(g.cpl)+' pr. lead"><i style="left:'+pos+'%"></i></div><div class="lb"><span>Billigere end snittet</span><span>Dyrere</span></div></div>';}
  else cmp='<div class="cmp"><div class="lb"><span>'+(c.cpl?'Eneste kampagne på kanalen, så der er intet snit at sammenligne med':c.spend?'Ingen leads endnu, så prisen kan ikke sammenlignes':'Intet forbrug i perioden')+'</span></div></div>';
  return '<div class="mk-rc op'+(c.spend?'':' zero')+'">'+top+
    '<div class="md"><div><div class="big">'+nf(Math.round(c.spend))+'<em>kr</em></div>'+dl+'</div>'+cRing(sh,g.color)+'</div>'+
    '<div class="tl"><div><small>Klik</small><b>'+(c.clicks?nf(c.clicks):'–')+'</b></div><div><small>Leads</small><b>'+nf(c.leads)+'</b></div><div><small>Pris pr. lead</small><b>'+(c.cpl?kr(c.cpl):'–')+'</b></div></div>'+cmp+(c.note?'<div class="nt">'+esc(c.note)+'</div>':'')+
    cWhy(c)+'<div class="ac">'+(PARTS_CH[c.channel]?'<button class="mk-btn sm" data-parts="'+esc(key)+'">'+PARTS_CH[c.channel][0]+'</button>':'')+(c.id?'<button class="mk-btn sec sm" data-sedit="'+c.id+'">Vurdering og note</button>':'')+'</div></div>';}
function cRow(c,g,i,mx){return '<div class="mk-cr"'+cEdit(c)+'><span class="rk">'+(i+1)+'</span><span class="nm"><b title="'+esc(c.campaign)+'">'+esc(c.campaign)+'</b>'+(S.company==='all'?'<small>'+esc(c.co.short)+'</small>':'')+'</span>'+
  '<span class="br"><i style="width:'+(mx?Math.max(1.5,c.spend/mx*100):0)+'%;background:'+g.color+'"></i><b>'+kr(c.spend)+'</b></span><span class="n"><small>Klik</small>'+(c.clicks?nf(c.clicks):'–')+'</span><span class="n"><small>Leads</small>'+nf(c.leads)+'</span><span class="n"><small>Pris pr. lead</small>'+(c.cpl?kr(c.cpl):'–')+'</span><span class="sx">'+cStat(c,g)+'</span></div>';}
function vCamp(){
  var G=campGroups(),A=G.all,spend=0,clicks=0,leads=0,ps=0,pl=0,pc=0;A.forEach(function(c){spend+=c.spend;clicks+=c.clicks;leads+=c.leads;});campaigns(PK()).forEach(function(c){ps+=c.spend;pl+=c.leads;pc+=c.clicks;});
  var act=A.filter(function(c){return c.spend>0;}).length;
  var k=kpi('Kampagner med forbrug',nf(act),'af '+A.length,'')+kpi('Annoncekroner',nf(Math.round(spend)),'kr',delta(spend,ps,true),0,'spend')+kpi('Klik',nf(clicks),'',delta(clicks,pc))+kpi('Leads fra annoncerne',nf(leads),'',delta(leads,pl))+kpi('Pris pr. lead',leads?nf(Math.round(spend/leads)):'–',leads?'kr':'',delta(div(spend,leads),div(ps,pl),true),1);
  var tools='<div class="mk-ct mk-ctb"><input class="mk-sel" style="cursor:text;min-width:220px" type="search" data-cvq placeholder="Søg kampagne" value="'+esc(CV.q)+'">'+
    '<select class="mk-sel" data-cvonly aria-label="Vis">'+[['all','Alle kampagner'],['spend','Kun med forbrug'],['leads','Kun med leads'],['noleads','Forbrug uden leads']].concat(Object.keys(STAT).map(function(x){return [x,'Vurdering: '+STAT[x][2]];})).map(function(o){return '<option value="'+o[0]+'"'+(CV.only===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+
    '<select class="mk-sel" data-cvsort aria-label="Sortér">'+[['spend','Mest brugt først'],['leads','Flest leads først'],['cpl','Billigste lead først'],['clicks','Flest klik først'],['name','Navn A til Å']].map(function(o){return '<option value="'+o[0]+'"'+(CV.sort===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+
    '<span class="mk-sp"></span><span class="mk-chipn">'+G.rows.length+' af '+A.length+' kampagner</span>'+(CV.lay==='A'?'<button class="mk-btn sec sm" data-cvall>'+(CV.allOpen?'Klap kanalerne sammen':'Fold alle kanaler ud')+'</button>':'')+'<div class="mk-seg" role="group" aria-label="Visning">'+[['A','Kort'],['C','Liste']].map(function(o){return '<button data-cvlay="'+o[0]+'" class="'+(CV.lay===o[0]?'on':'')+'">'+o[1]+'</button>';}).join('')+'</div></div>';
  var body;
  if(!A.length)body='<div class="mk-card"><div class="mk-empty">Ingen kampagner for '+CN()+'.<br>De kommer selv fra Google Ads og Facebook, når kontiene er koblet på under Opsætning.</div></div>';
  else if(!G.rows.length)body='<div class="mk-card"><div class="mk-empty">Ingen kampagner matcher søgningen.</div></div>';
  else if(CV.lay==='B')body='<div class="mk-board">'+G.groups.map(function(g){return '<section class="mk-col"><div class="hd" style="border-top-color:'+g.color+'"><h3><span class="dot" style="background:'+g.color+'"></span>'+esc(g.label)+'<em>'+g.rows.length+'</em></h3><div class="tt"><span><small>Brugt</small><b>'+kr(g.spend)+'</b></span><span><small>Leads</small><b>'+nf(g.leads)+'</b></span><span><small>Pris pr. lead</small><b>'+(g.cpl?kr(g.cpl):'–')+'</b></span></div>'+cShare(g)+'</div>'+g.rows.map(function(c){return cCardS(c,g,1);}).join('')+'</section>';}).join('')+'</div>';
  else if(CV.lay==='C')body=G.groups.map(function(g){var mx=Math.max.apply(null,g.rows.map(function(c){return c.spend;}).concat([1]));return '<div class="mk-card mk-chs">'+cHead(g)+'<div class="mk-crs">'+g.rows.map(function(c,i){return cRow(c,g,i,mx);}).join('')+'</div></div>';}).join('');
  else body=G.groups.map(function(g){var o=gOpen(g);return '<div class="mk-chs">'+gHead(g,o)+(o?'<div class="mk-rcs">'+g.rows.map(function(c){return cCard(c,g);}).join('')+'</div>':'')+'</div>';}).join('');
  if(!AN&&!AN_LOAD)setTimeout(loadAnalysis,0);
  return nTop()+topCards()+tools+body+
    '<div class="mk-note">Leads er dem, Google Ads og Facebook selv melder for kampagnen. Vurderingen "Billig" og "Dyr" sammenligner kampagnens pris pr. lead med kanalens gennemsnit. Fold en kanal ud for at se dens kampagner, og tryk på knappen på en kampagne for at se niveauerne under den. Dagens analyse og Bedst lige nu laves én gang i døgnet efter nattens hentning og ser på de sidste 30 dage.</div>';
}
// ── Niveauerne under en kampagne + dagens analyse (v3.39.0) ────────────
var PARTS_CH={facebook_ads:['Se annoncesæt og annoncer','Annoncesæt og annoncer'],google_ads:['Se annoncer og søgeord','Annoncegrupper, annoncer og søgeord']};
var AN=null,AN_LOAD=false,PX={};
function anFor(coId){return AN&&AN.companies?AN.companies[coId]:null;}
function anMark(c){var a=anFor(c.co.id);if(!a)return null;var f=function(x){return x.channel===c.channel&&x.campaign===c.campaign;},b=(a.best||[]).filter(f)[0],w=(a.worst||[]).filter(f)[0];return b?{good:true,why:b.why}:w?{good:false,why:w.why}:null;}
function cWhy(c){var m=anMark(c);return m?'<div class="why '+(m.good?'g':'r')+'"><b>'+(m.good?'Blandt de bedste de sidste 30 dage.':'Blandt de dårligste de sidste 30 dage.')+'</b> '+esc(m.why)+'</div>':'';}
async function loadAnalysis(){if(AN_LOAD)return;AN_LOAD=true;try{AN=await api('/api/mkt/analysis');}catch(e){AN={companies:{},errors:[],fail:e.message};}if(S.page==='mkt-kamp')render();}
// ── Toppen af Kampagner: tre kort med ringe (forslag 7, v3.40.0) ───────
function tRing(segs,label,sub){var r=44,C=2*Math.PI*r,o=0,h='<div class="trg"><svg width="104" height="104" aria-hidden="true"><circle cx="52" cy="52" r="'+r+'" fill="none" stroke="#EEF0EC" stroke-width="10"/>',multi=segs.filter(function(x){return x[0]>0;}).length>1;
  segs.forEach(function(x){var L=C*Math.max(0,Math.min(100,x[0]))/100;if(L<=0)return;var gap=multi?2:0;h+='<circle cx="52" cy="52" r="'+r+'" fill="none" stroke="'+x[1]+'" stroke-width="10" stroke-linecap="'+(multi?'butt':'round')+'" stroke-dasharray="'+Math.max(.1,L-gap).toFixed(1)+' '+(C-L+gap).toFixed(1)+'" stroke-dashoffset="'+(-o).toFixed(1)+'" transform="rotate(-90 52 52)"/>';o+=L;});
  return h+'</svg><b'+(sub?' style="padding-bottom:10px;font-size:18px"':'')+'>'+label+'</b>'+(sub?'<span>'+sub+'</span>':'')+'</div>';}
function anAll(){var cos=coList(),acts=[],best=[],worst=[],total=0,f=function(x){return chOn(x.channel);};
  cos.forEach(function(co){var a=anFor(co.id);if(!a)return;total+=a.total||0;(a.actions||[]).filter(f).forEach(function(x){acts.push({a:x,co:co});});(a.best||[]).filter(f).forEach(function(x){best.push({a:x,co:co});});(a.worst||[]).filter(f).forEach(function(x){worst.push({a:x,co:co});});});
  var rk={high:0,med:1,low:2};acts.sort(function(x,y){return rk[x.a.level]-rk[y.a.level];});best.sort(function(x,y){return x.a.cpl-y.a.cpl;});
  return {acts:acts,best:best,worst:worst,total:total,multi:cos.length>1};}
function anWhen(){return AN&&AN.from&&AN.to?dShort(AN.from)+' – '+dShort(AN.to,1):'de sidste 30 dage';}
function tAnalysis(A){
  var hd=function(p){return '<div class="tp"><span class="chp">Dagens analyse</span>'+p+'</div>';};
  if(!AN)return '<div class="mk-rc mk-tc">'+hd('')+'<h4>Gennemgår kampagnerne …</h4></div>';
  if(AN.fail)return '<div class="mk-rc mk-tc">'+hd('')+'<h4>Analysen kunne ikke hentes</h4><p class="tx">'+esc(AN.fail)+'</p></div>';
  if(!A.acts.length)return '<div class="mk-rc mk-tc">'+hd('<span class="mk-pill g">✓ Alt kører</span>')+'<h4>Intet der skal gøres i dag</h4><div class="md"><div><div class="big">0<em>ting</em></div><small class="sb">'+(A.best.length?'Ingen kampagner bruger penge uden leads, og ingen er blevet markant dyrere':'Der er ikke nok leads fra annoncerne til at vurdere kampagnerne endnu')+'</small></div>'+tRing([[100,'#1F7F3C']],'✓','')+'</div><div class="fx">Ud fra '+anWhen()+', mod de 30 dage før</div></div>';
  var o=A.acts[0],x=o.a,col=x.level==='high'?'#C8442D':x.level==='med'?'#D9A300':'#1F7F3C',sh=A.total&&x.spend?Math.min(100,x.spend/A.total*100):0,big=x.big||{v:nf(x.spend),u:'kr',sub:''};
  return '<div class="mk-rc mk-tc">'+hd('<span class="mk-pill '+(x.level==='low'?'g':x.level==='med'?'y':'r')+'">'+(x.level==='low'?'Forslag':'Bør ses på')+'</span>')+'<h4 title="'+esc(x.title)+'">'+esc(x.title)+'</h4>'+
    '<div class="md"><div><div class="big">'+esc(big.v)+'<em>'+esc(big.u)+'</em></div><small class="sb">'+esc(big.sub||'')+'</small></div>'+tRing([[sh,col]],nf(sh)+' %','af forbruget')+'</div>'+
    '<div class="do '+x.level+'"><b>Forslag:</b> '+esc(x.todo)+'</div>'+
    '<div class="fx"><a data-anall="1" role="button" tabindex="0">'+(A.acts.length>1?'Se alle '+A.acts.length+' punkter':'Se forklaringen')+'</a><span>'+esc(chLabel(x.channel))+(A.multi?' · '+esc(o.co.short):'')+'</span></div></div>';
}
function tSpend(){
  var cur=campaigns(CK()),prev=campaigns(PK()),by={},order=[],spend=0,clicks=0,leads=0,ps=0;
  cur.forEach(function(c){if(!by[c.channel]){by[c.channel]={key:c.channel,spend:0,leads:0};order.push(c.channel);}by[c.channel].spend+=c.spend;by[c.channel].leads+=c.leads;spend+=c.spend;clicks+=c.clicks;leads+=c.leads;});prev.forEach(function(c){ps+=c.spend;});
  var ch=order.map(function(k){return by[k];}).filter(function(c){return c.spend>0;}).sort(function(a,b){return b.spend-a.spend;});
  var withL=ch.filter(function(c){return c.leads>=1;}),part=withL.length&&withL.length<ch.length,ls=0;withL.forEach(function(c){ls+=c.spend;});
  var cpl=leads>=1?(part?ls:spend)/leads:null,cl=part?'Pr. lead, '+(withL.length===1?esc(chLabel(withL[0].key).replace(/ Ads$/,'')):'kanaler med leads'):'Pris pr. lead';
  var lg=ch.map(function(c){return '<span><i style="background:'+(CHC[c.key]||'#4A5A4E')+'"></i>'+esc(chLabel(c.key).replace(/ Ads$/,''))+' '+nf(c.spend/spend*100)+' %</span>';}).join('');
  var d='';if(ps&&spend){var p=(spend-ps)/ps*100;if(Math.abs(p)>=1)d='<span class="dl">'+(p>0?'+':'−')+nf(Math.abs(p))+' % mod '+PN()+'</span>';}
  return '<div class="mk-rc mk-tc clk" data-drill="spend" role="button" tabindex="0" title="Klik for at se forbruget pr. kanal og kampagne"><div class="tp"><span class="chp">'+esc(CN().charAt(0).toUpperCase()+CN().slice(1))+'</span><span class="go">Se ›</span></div><h4>Annoncekroner</h4>'+
    '<div class="md"><div><div class="big">'+nf(Math.round(spend))+'<em>kr</em></div>'+(lg?'<div class="lg">'+lg+'</div>':'')+d+'</div>'+tRing(ch.map(function(c){return [c.spend/spend*100,CHC[c.key]||'#4A5A4E'];}),nf(ch.length),ch.length===1?'kanal':'kanaler')+'</div>'+
    '<div class="tl"><div><small>Klik</small><b>'+(clicks?nf(clicks):'–')+'</b></div><div><small>Leads</small><b>'+nf(leads)+'</b></div><div><small>'+cl+'</small><b>'+(cpl!=null?kr(cpl):'–')+'</b></div></div></div>';
}
function tBest(A){
  if(!AN||AN.fail)return '<div class="mk-rc mk-tc"><div class="tp"><span class="chp">Bedst lige nu</span></div><h4>'+(AN?'–':'Gennemgår kampagnerne …')+'</h4></div>';
  var w=A.worst[0],wl=w?'<div class="fx"><a data-parts="'+esc(w.co.id+'|'+w.a.channel+'|'+w.a.campaign)+'" data-an="1" role="button" tabindex="0" title="'+esc(w.a.why)+'">▼ Dårligst: '+esc(w.a.campaign)+'</a><span>'+(w.a.cpl?kr(w.a.cpl)+' pr. lead':kr(w.a.spend)+' uden leads')+'</span></div>':'';
  if(!A.best.length)return '<div class="mk-rc mk-tc"><div class="tp"><span class="chp">Sidste 30 dage</span></div><h4>Ingen bedste kampagne endnu</h4><p class="tx">Ingen kampagner har nok målte leads til at blive vurderet.</p>'+wl+'</div>';
  var o=A.best[0],x=o.a,col=CHC[x.channel]||'#4A5A4E',sh=(x.share||0)*100,pos=x.avg?Math.max(4,Math.min(96,x.cpl/x.avg*50)):null;
  return '<div class="mk-rc mk-tc clk" data-parts="'+esc(o.co.id+'|'+x.channel+'|'+x.campaign)+'" data-an="1" role="button" tabindex="0" title="Klik for at se niveauerne under kampagnen"><div class="tp"><span class="chp"><i style="background:'+col+'"></i>'+esc(chLabel(x.channel))+(A.multi?' · '+esc(o.co.short):'')+'</span><span class="mk-pill g">★ Bedst lige nu</span></div><h4 title="'+esc(x.campaign)+'">'+esc(x.campaign)+'</h4>'+
    '<div class="md"><div><div class="big">'+nf(Math.round(x.cpl))+'<em>kr pr. lead</em></div><small class="sb">'+nf(x.leads,x.leads%1?1:0)+' leads for '+kr(x.spend)+'</small></div>'+tRing([[sh,col]],nf(sh)+' %','af kanalen')+'</div>'+
    (pos!=null?'<div class="cmp"><div class="tr" title="Kanalens snit er '+kr(x.avg)+' pr. lead"><i style="left:'+pos+'%"></i></div><div class="lb"><span>Billigere end snittet</span><span>Dyrere</span></div></div>':'<div class="cmp"><div class="lb"><span>Eneste kampagne med leads på kanalen, så der er intet snit at sammenligne med</span></div></div>')+
    (wl||'<div class="fx"><span>Ud fra '+anWhen()+'</span></div>')+'</div>';
}
function topCards(){var A=anAll(),h='<div class="mk-t3">'+tAnalysis(A)+tSpend()+tBest(A)+'</div>';
  if(AN&&AN.errors&&AN.errors.length)h+='<div class="mk-pw" style="margin:-8px 0 22px">Analysen kunne ikke hente alle niveauer: '+AN.errors.map(esc).join(' · ')+'</div>';return h;}
function anPanel(){var A=anAll(),a=sideOpen('Dagens analyse','Ud fra '+anWhen()+', sammenlignet med de 30 dage før');
  var item=function(o){var x=o.a;return '<div class="mk-ai '+x.level+'"><i></i><div><b class="t">'+esc(x.title)+'<span class="ch">'+esc(chLabel(x.channel))+(A.multi?' · '+esc(o.co.short):'')+'</span></b><p>'+esc(x.why)+'</p><p class="do"><b>Forslag:</b> '+esc(x.todo)+'</p>'+(x.campaign&&PARTS_CH[x.channel]?'<p><a data-pp="'+esc(o.co.id+'|'+x.channel+'|'+x.campaign)+'">Åbn kampagnen</a></p>':'')+'</div></div>';};
  var row=function(o,i){var x=o.a;return '<tr><td>'+(i+1)+'</td><td><b>'+esc(x.campaign)+'</b><small>'+esc(chLabel(x.channel))+' · '+esc(x.why)+'</small></td><td class="r"><b>'+(x.cpl?kr(x.cpl):'–')+'</b></td></tr>';};
  var h=A.acts.length?A.acts.map(item).join(''):'<div class="mk-empty">Intet der skal gøres i dag.</div>';
  if(A.best.length)h+='<h5 class="mk-h5">Bedst lige nu</h5><table>'+A.best.slice(0,3).map(row).join('')+'</table>';
  if(A.worst.length)h+='<h5 class="mk-h5">Dårligst lige nu</h5><table>'+A.worst.slice(0,3).map(row).join('')+'</table>';
  h+='<div class="mk-note" style="margin-top:14px">Analysen laves én gang i døgnet efter nattens hentning. Den bygger på faste regler og de tal, Google Ads og Facebook selv melder.</div>';
  sideSet(a,[['Punkter',nf(A.acts.length)],['Annoncekroner, 30 dage',kr(A.total)]],h);
  a.addEventListener('click',function(e){var t=e.target.closest('[data-pp]');if(t)partsOpen(t.dataset.pp,true);});
}
function anCard(){
  if(!AN)return '<div class="mk-an"><div class="ah"><h3>Dagens analyse</h3><small>Gennemgår kampagnerne …</small></div></div>';
  var cos=coList(),acts=[],best=[],worst=[],notes=[],multi=cos.length>1;
  cos.forEach(function(co){var a=anFor(co.id);if(!a)return;(a.actions||[]).forEach(function(x){if(chOn(x.channel))acts.push({a:x,co:co});});(a.best||[]).forEach(function(x){if(chOn(x.channel))best.push({a:x,co:co});});(a.worst||[]).forEach(function(x){if(chOn(x.channel))worst.push({a:x,co:co});});(a.notes||[]).forEach(function(n){notes.push(n);});});
  var when=AN.at?'Lavet '+dShort(String(AN.at).slice(0,10))+' ud fra '+(AN.from&&AN.to?dShort(AN.from)+' – '+dShort(AN.to,1):'de sidste 30 dage')+', sammenlignet med de 30 dage før':'';
  var rk={high:0,med:1,low:2};acts.sort(function(x,y){return rk[x.a.level]-rk[y.a.level];});
  var h;
  if(AN.fail)h='<div class="mk-an"><div class="ah"><h3>Dagens analyse</h3></div><p class="lead">Analysen kunne ikke hentes: '+esc(AN.fail)+'</p></div>';
  else if(!acts.length)h='<div class="mk-an ok"><div class="ah"><h3>Dagens analyse</h3><small>'+when+'</small><span class="cnt">✓ Intet der skal gøres i dag</span></div><p class="lead">'+(best.length||worst.length?'Kampagnerne kører inden for det normale. Der er ingen, der bruger penge uden leads, og ingen, der er blevet markant dyrere.':'Der er ikke nok tal med leads fra annoncerne til at vurdere kampagnerne endnu.')+'</p></div>';
  else h='<div class="mk-an"><div class="ah"><h3>Dagens analyse</h3><small>'+when+'</small><span class="cnt">'+acts.length+(acts.length===1?' ting bør ses på':' ting bør ses på')+'</span></div>'+acts.map(function(o){var x=o.a;
      return '<div class="mk-ai '+x.level+'"><i></i><div><b class="t">'+esc(x.title)+'<span class="ch">'+esc(chLabel(x.channel))+(multi?' · '+esc(o.co.short):'')+'</span></b><p>'+esc(x.why)+'</p><p class="do"><b>Forslag:</b> '+esc(x.todo)+'</p>'+(x.campaign&&PARTS_CH[x.channel]?'<p><a data-parts="'+esc(o.co.id+'|'+x.channel+'|'+x.campaign)+'" data-an="1">Åbn kampagnen</a></p>':'')+'</div></div>';}).join('')+'</div>';
  if(AN.errors&&AN.errors.length)h+='<div class="mk-pw" style="margin:-10px 0 22px">Analysen kunne ikke hente alle niveauer: '+AN.errors.map(esc).join(' · ')+'</div>';
  var bi=function(o,i){var x=o.a;return '<div class="mk-bi" data-parts="'+esc(o.co.id+'|'+x.channel+'|'+x.campaign)+'" data-an="1" role="button" tabindex="0"><span class="rk">'+(i+1)+'</span><div><b title="'+esc(x.campaign)+'">'+esc(x.campaign)+'</b><small>'+esc(chLabel(x.channel))+(multi?' · '+esc(o.co.short):'')+'</small><p>'+esc(x.why)+'</p></div><div class="vv">'+(x.cpl?kr(x.cpl)+'<small>pr. lead</small>':kr(x.spend)+'<small>uden leads</small>')+'</div></div>';};
  if(best.length||worst.length)h+='<div class="mk-bw"><div><h3>Bedst lige nu<em>sidste 30 dage</em></h3>'+(best.length?best.slice(0,3).map(bi).join(''):'<div class="mk-empty" style="padding:14px 0">Ingen kampagner har nok leads til at blive vurderet.</div>')+'</div><div class="bad"><h3>Dårligst lige nu<em>sidste 30 dage</em></h3>'+(worst.length?worst.slice(0,3).map(bi).join(''):'<div class="mk-empty" style="padding:14px 0">Ingen kampagner skiller sig dårligt ud.</div>')+'</div></div>';
  if(notes.length)h+='<div class="mk-note" style="margin:-10px 0 22px">'+notes.map(esc).join(' ')+'</div>';
  return h;
}
function pRow(x,mx,col,bestCpl,nG){var cpl=x.leads>=1?x.spend/x.leads:null,tag='';
  if(nG>1&&cpl!=null&&bestCpl!=null&&cpl<=bestCpl*1.0001)tag='<span class="mk-tag g">Bedst</span>';else if(nG>1&&x.leads<1&&x.spend>=200&&bestCpl!=null)tag='<span class="mk-tag r">Ingen leads</span>';
  return '<div class="mk-pr"><span class="n"><b title="'+esc(x.name)+'">'+esc(x.name)+tag+'</b>'+(x.sub?'<small>'+esc(x.sub)+'</small>':'')+'</span><span class="b"><i style="width:'+(mx?Math.max(2,x.spend/mx*100):0)+'%;background:'+col+'"></i><span>'+kr(x.spend)+'</span></span><span class="r kl">'+(x.clicks?nf(x.clicks):'–')+'</span><span class="r">'+nf(x.leads,x.leads%1?1:0)+'</span><span class="r">'+(cpl!=null?kr(cpl):'–')+'</span></div>';}
function pList(title,list,col){if(!list.length)return '';list=list.slice().sort(function(a,b){return b.spend-a.spend;});var more=list.length>12?list.length-12:0,show=list.slice(0,12),mx=show[0].spend,wl=list.filter(function(x){return x.leads>=1;}),bc=wl.length?Math.min.apply(null,wl.map(function(x){return x.spend/x.leads;})):null;
  return '<h5>'+title+' ('+list.length+')</h5><div class="mk-pr hd"><span>Navn</span><span>Brugt</span><span class="r kl">Klik</span><span class="r">Leads</span><span class="r">Pr. lead</span></div>'+show.map(function(x){return pRow(x,mx,col,bc,list.length);}).join('')+(more?'<div class="mk-note" style="margin-top:6px">Viser de 12 med størst forbrug af '+list.length+'.</div>':'');}
function partsBody(a,st){
  var rows=st.rows,col=CHC[st.channel]||'#003509',G=rows.filter(function(x){return x.kind==='group';}).sort(function(x,y){return y.spend-x.spend;});
  var tS=0,tL=0,tC=0;G.forEach(function(g){tS+=g.spend;tL+=g.leads;tC+=g.clicks;});
  var h='';
  if(st.insight.length)h+=st.insight.map(function(x){return '<div class="mk-ai '+x.level+'" style="border-top:0;padding:10px 0 4px"><i></i><div><b class="t">'+esc(x.title)+'</b><p>'+esc(x.why)+'</p><p class="do"><b>Forslag:</b> '+esc(x.todo)+'</p></div></div>';}).join('');
  if(!G.length)h+='<div class="mk-empty">Kampagnen har ingen '+(st.channel==='facebook_ads'?'annoncesæt':'annoncegrupper')+' med visninger i perioden.</div>';
  var wl=G.filter(function(g){return g.leads>=1;}),bc=wl.length?Math.min.apply(null,wl.map(function(g){return g.spend/g.leads;})):null;
  G.forEach(function(g,i){var key=g.gtype+'|'+g.name,open=PX[key]!==undefined?PX[key]:(G.length===1||i===0),cpl=g.leads>=1?g.spend/g.leads:null;
    var tag=G.length>1&&cpl!=null&&cpl<=bc*1.0001?'<span class="mk-tag g">Bedst</span>':(G.length>1&&g.leads<1&&g.spend>=200&&bc!=null?'<span class="mk-tag r">Ingen leads</span>':'');
    var ads=rows.filter(function(x){return x.kind==='ad'&&x.group===g.name;}),kw=rows.filter(function(x){return x.kind==='keyword'&&x.group===g.name;});
    h+='<div class="mk-pt'+(open?' op':'')+'"><div class="gh" data-px="'+esc(key)+'" role="button" tabindex="0" aria-expanded="'+open+'"><span class="nm"><small>'+esc(g.gtype)+(tS?' · '+nf(g.spend/tS*100)+' % af kampagnen':'')+'</small><b title="'+esc(g.name)+'">'+esc(g.name)+tag+'</b></span><span class="v"><b>'+kr(g.spend)+'</b>brugt</span><span class="v kl"><b>'+(g.clicks?nf(g.clicks):'–')+'</b>klik</span><span class="v"><b>'+nf(g.leads,g.leads%1?1:0)+'</b>leads</span><span class="v"><b>'+(cpl!=null?kr(cpl):'–')+'</b>pr. lead</span><span class="cv" aria-hidden="true">⌄</span></div>'+
      (open?'<div class="gb">'+(ads.length||kw.length?pList('Annoncer',ads,col)+pList('Søgeord',kw,col):'<div class="mk-note" style="margin-top:12px">'+(g.gtype==='Aktivgruppe'?'Performance Max viser ikke enkelte annoncer eller søgeord. Google blander selv billeder og tekster i aktivgruppen.':'Ingen annoncer med visninger i perioden.')+'</div>')+'</div>':'')+'</div>';});
  if(st.warnings&&st.warnings.length)h+='<div class="mk-pw">Noget kunne ikke hentes: '+st.warnings.map(esc).join(' · ')+'</div>';
  h+='<div class="mk-note" style="margin-top:14px">Tallene hentes direkte fra '+(st.channel==='facebook_ads'?'Facebook':'Google Ads')+' for '+esc(st.label)+'. Leads er platformens egne tal. "Bedst" er den billigste pris pr. lead i gruppen.</div>';
  sideSet(a,[['Brugt',kr(tS)],['Klik',nf(tC)],['Leads',nf(tL,tL%1?1:0)],['Pris pr. lead',tL>=1?kr(tS/tL):'–'],[st.channel==='facebook_ads'?'Annoncesæt':'Grupper',nf(G.length)]],h);
}
async function partsOpen(key,fromAn){
  var p=key.split('|'),coId=p[0],ch=p[1],camp=p.slice(2).join('|'),co=S.data.companies.find(function(c){return String(c.id)===String(coId);});if(!co||!PARTS_CH[ch])return;
  var d=fromAn&&AN&&AN.from?{from:AN.from,to:AN.to}:curDates(),label=fromAn&&AN&&AN.from?'de sidste 30 dage ('+dShort(d.from)+' – '+dShort(d.to,1)+')':CN();
  var a=sideOpen(camp,chLabel(ch)+' · '+PARTS_CH[ch][1]+' · '+label);a.classList.add('wide');PX={};
  try{
    var r=await api('/api/mkt/parts?company_id='+coId+'&channel='+ch+'&from='+d.from+'&to='+d.to),rows=r.rows.filter(function(x){return x.campaign===camp;});
    var an=anFor(co.id),ins=an?(an.actions||[]).filter(function(x){return x.channel===ch&&x.campaign===camp;}):[];
    var st={rows:rows,channel:ch,label:label,warnings:r.warnings||[],insight:ins};
    a._parts=st;partsBody(a,st);
    if(!a._pxb){a._pxb=1;a.addEventListener('click',function(e){var g=e.target.closest('[data-px]');if(!g)return;var k=g.dataset.px,cur=g.getAttribute('aria-expanded')==='true';PX[k]=!cur;var sc=a.querySelector('.bd').scrollTop;partsBody(a,a._parts);a.querySelector('.bd').scrollTop=sc;});
      a.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-px]')){e.preventDefault();e.target.click();}});}
  }catch(e){sideSet(a,[],'<div class="mk-empty">'+esc(e.message)+'</div>');}
}
// ── Månedsrapport ──────────────────────────────────────────────────────
function movers(sc,pv){
  var list=[];function push(label,cur,prev,lowerGood,fmt){if(!prev||cur==null||!isFinite(cur))return;var p=(cur-prev)/prev*100;if(Math.abs(p)<3)return;list.push({label:label,val:fmt(cur),p:p,good:lowerGood?p<0:p>0});}
  var N=function(v){return nf(v);},K=function(v){return kr(v);};
  push('Leads i alt',sc.tot.leads,pv.tot.leads,false,N);push('Tilbud sendt',sc.tot.quotes,pv.tot.quotes,false,N);push('Vundne sager',sc.tot.won,pv.tot.won,false,N);
  push('Besøg på hjemmesiderne',sc.tot.visits,pv.tot.visits,false,N);push('Pris pr. lead',paidCpl(sc),paidCpl(pv),true,K);
  if(money())push('Omsætning fra leads',sc.tot.revenue,pv.tot.revenue,false,K);
  sc.channels.forEach(function(c){var o=pv.channels.find(function(x){return x.key===c.key;});if(!o)return;push('Leads fra '+c.label,c.leads,o.leads,false,N);
    if(c.spend&&o.spend&&c.leads&&o.leads)push(c.label+', pris pr. lead',c.spend/c.leads,o.spend/o.leads,true,K);});
  var srt=function(a,b){return Math.abs(b.p)-Math.abs(a.p);};
  return {good:list.filter(function(x){return x.good;}).sort(srt).slice(0,6),bad:list.filter(function(x){return !x.good;}).sort(srt).slice(0,6)};
}
function moverRow(x){return '<div class="mk-mrow ln"><span>'+esc(x.label)+'</span><span><b>'+x.val+'</b> <span class="mk-d '+(x.good?'good':'bad')+'" style="margin-left:6px;display:inline"><b>'+(x.p>0?'+ ':'− ')+nf(Math.abs(x.p))+' %</b></span></span></div>';}
function noteRow(n){return '<div class="mk-mrow ln"><span><b style="white-space:normal">'+esc(n.title)+'</b>'+(n.body?'<br><span style="font-size:12.5px;color:#5E6E62;white-space:pre-line">'+esc(n.body)+'</span>':'')+'</span><span style="white-space:nowrap"><button class="mk-x" data-nedit="'+n.id+'" aria-label="Ret">✎</button><button class="mk-x" data-ndel="'+n.id+'" aria-label="Slet">✕</button></span></div>';}
function vReportOld(){
  var D=S.data,sc=scope(S.month),pv=scope(mShift(S.month,-1)),T=sc.tot,P=pv.tot,m=money(),next=mShift(S.month,1);
  var s;if(!T.leads&&!T.spend)s='Der er ingen tal for '+mName(S.month)+' endnu.';
  else{s=(T.spend?kr(T.spend)+' i annoncer gav ':mName(S.month).replace(/^./,function(c){return c.toUpperCase();})+' gav ')+nf(T.leads)+' leads, '+nf(T.quotes)+' tilbud og '+nf(T.won)+' vundne sager'+(m&&T.revenue?' for '+kr(T.revenue)+' ekskl. moms':'')+'.';
    if(m&&T.spend&&T.revenue)s+=' Det er '+nf(T.revenue/T.spend,1)+' kr i omsætning pr. annoncekrone.';else if(paidCpl(sc))s+=' Et lead fra de betalte kanaler kostede '+kr(paidCpl(sc))+'.';}
  var sum=notes('summary',S.month)[0];
  var nums=[['Leads',nf(T.leads),delta(T.leads,P.leads)],['Vundet',nf(T.won),delta(T.won,P.won)]];if(m)nums.push(['Omsætning',tkr(T.revenue),delta(T.revenue,P.revenue)]);else nums.push(['Annoncekroner',tkr(T.spend),'']);
  var ban='<div class="mk-card mk-ban" style="margin-bottom:16px"><div class="t"><div class="k">Kort fortalt · '+mName(S.month)+'</div><div class="s">'+esc(s)+'</div>'+(sum?'<div style="font-size:14px;line-height:1.5;margin-top:10px;color:#DCEBDF;white-space:pre-line">'+esc(sum.title)+(sum.body?'\n'+esc(sum.body):'')+' <button class="mk-x" style="color:#B9D3BF" data-nedit="'+sum.id+'">✎</button></div>':'<button class="mk-btn sec sm" style="margin-top:12px;background:transparent;color:#B9D3BF;border-color:#3B6B45" data-nadd="summary">+ Skriv en kommentar til måneden</button>')+'</div>'+
    '<div class="n">'+nums.map(function(x){return '<div><div>'+x[0]+'</div><div class="v">'+x[1]+'</div>'+x[2].replace('mod '+mName(mShift(S.month,-1),1)+'.','')+'</div>';}).join('')+'</div></div>';
  var cards=coList().map(function(c){var ser=D.months.map(function(mm){var t=0,cm=coMonth(c,mm);Object.keys(cm).forEach(function(k){t+=cm[k].leads;});return t;}),cm=coMonth(c,S.month),t=zero();Object.keys(cm).forEach(function(k){add(t,cm[k]);});
    return '<div class="mk-card"><h4><i style="background:'+c.color+'"></i>'+esc(c.name)+'</h4>'+spark(ser,c.color)+'<div style="font-size:11px;color:#8A9A8E;margin:0 0 8px">Leads pr. måned, '+mName(D.months[0],1)+'. til '+mName(S.month,1)+'.</div>'+
      '<div class="mk-mrow"><span>Leads</span><b>'+nf(t.leads)+'</b></div><div class="mk-mrow"><span>Annoncekroner</span><b>'+kr(t.spend)+'</b></div><div class="mk-mrow"><span>Tilbud sendt</span><b>'+nf(t.quotes)+'</b></div><div class="mk-mrow"><span>Vundne sager</span><b>'+nf(t.won)+'</b></div>'+(m?'<div class="mk-mrow"><span>Omsætning</span><b>'+kr(t.revenue)+'</b></div>':'')+'</div>';}).join('');
  var mv=movers(sc,pv),g=notes('good',S.month),b=notes('bad',S.month);
  var good=g.map(noteRow).join('')+mv.good.map(moverRow).join('')||'<div class="mk-empty">Ingen fremgang at vise endnu.</div>';
  var bad=b.map(noteRow).join('')+mv.bad.map(moverRow).join('')||'<div class="mk-empty">Ingen tilbagegang at vise.</div>';
  var td=notes('todo',next).concat(notes('todo',S.month).filter(function(n){return !n.done;}));
  var todo=td.map(function(n){return todoHtml(n,true);}).join('')||'<div class="mk-empty">Ingen punkter endnu. Skriv, hvad der skal gøres i '+mName(next)+'.</div>';
  var hd=function(t,sub,kind,mo){return '<div style="display:flex;align-items:flex-start;gap:8px"><div><h3>'+t+'</h3><div class="mk-cs">'+sub+'</div></div><span class="mk-sp"></span><button class="mk-btn sec sm" data-nadd="'+kind+'"'+(mo?' data-nmonth="'+mo+'"':'')+'>+ Tilføj</button></div>';};
  return ban+
    '<div class="mk-grid mk-co" style="grid-template-columns:repeat('+Math.min(3,coList().length)+',1fr)">'+cards+'</div>'+
    '<div class="mk-grid mk-3"><div class="mk-card">'+hd('Det gik godt','Størst fremgang mod '+mName(mShift(S.month,-1)),'good')+good+'</div>'+
    '<div class="mk-card">'+hd('Det gik skidt','Størst tilbagegang mod '+mName(mShift(S.month,-1)),'bad')+bad+'</div>'+
    '<div class="mk-card">'+hd('Gør dette i '+mName(next),'Sæt flueben, når det er gjort','todo',next)+todo+'</div></div>'+foot();
}

// ── Opsætning ──────────────────────────────────────────────────────────
function vSetup(){
  var D=S.data,m=money(),ids=coList().map(function(c){return c.id;}),crm=D.companies.find(function(c){return c.is_crm;});
  var L=D.linked||{};
  var rows=D.stats.filter(function(s){return s.month===S.month&&ids.indexOf(s.company_id)>=0;});
  var tb=rows.length?'<div class="mk-tw"><table><tr><th>Kanal / kampagne</th><th>Annoncekroner</th><th>Visninger</th><th>Klik</th><th>Besøg</th><th>Leads</th><th>Vundet</th>'+(m?'<th>Omsætning</th>':'')+'<th></th></tr>'+rows.map(function(s){var c=D.companies.find(function(x){return x.id===s.company_id;}),lock=c.is_crm&&!s.campaign;
      return '<tr><td>'+esc(chLabel(s.channel))+(s.campaign?' · '+esc(s.campaign):'')+'<small>'+esc(c.short)+(s.origin==='import'?' · importeret':s.origin==='api'?' · hentet automatisk':'')+'</small></td><td>'+(s.spend!=null?kr(s.spend):'–')+'</td><td>'+(s.impressions!=null?nf(s.impressions):'–')+'</td><td>'+(s.clicks!=null?nf(s.clicks):'–')+'</td><td>'+(s.visits!=null?nf(s.visits):'–')+'</td><td class="'+(lock?'m':'')+'">'+(lock?'fra CRM':(s.leads!=null?nf(s.leads):'–'))+'</td><td class="'+(lock?'m':'')+'">'+(lock?'fra CRM':(s.won!=null?nf(s.won):'–'))+'</td>'+(m?'<td class="'+(c.is_crm?'m':'')+'">'+(c.is_crm?'fra CRM':(s.revenue!=null?kr(s.revenue):'–'))+'</td>':'')+
        '<td><button class="mk-x" data-sedit="'+s.id+'" aria-label="Ret">✎</button><button class="mk-x" data-sdel="'+s.id+'" aria-label="Slet">✕</button></td></tr>';}).join('')+'</table></div>'
    :'<div class="mk-empty">Ingen tal lagt ind for '+mName(S.month)+'.<br>Tilføj en række pr. kanal eller kampagne, eller importér en eksport fra Google Ads eller Facebook.</div>';
  var src='<div class="mk-src">'+
    '<div><b>Programmet (CRM)</b><span class="mk-pill g">✓ Kører</span><span class="t">'+(crm?esc(crm.name)+': leads, tilbud, vundne sager og omsætning hentes direkte, hver gang siden åbnes.':'')+'</span></div>'+
    '<div><b>Annonce-id på leads</b>'+(D.crm.tracking_since?'<span class="mk-pill g">✓ Modtaget siden '+esc(D.crm.tracking_since.split('-').reverse().join('.'))+'</span>':'<span class="mk-pill y">! Ikke modtaget endnu</span>')+'<span class="t">Når formularerne sender gclid, fbclid og utm-felter med, placeres hvert lead på den rigtige annoncekanal og kampagne. Programmet tager imod felterne nu.</span></div>'+
    '<div><b>Google Ads og Facebook Ads</b>'+((L.gads&&L.google)||L.meta?'<span class="mk-pill g">✓ '+(L.gads&&L.google&&L.meta?'Begge koblet på':L.meta?'Facebook koblet på':'Google Ads koblet på')+'</span>':'<span class="mk-pill n">• Indtastes eller importeres</span>')+'<span class="t">Forbrug, klik og leads pr. kampagne hentes hver nat, når kontoen er koblet på under Koblinger. Ellers kan tallene lægges ind eller importeres herunder.</span></div>'+
    '<div><b>Google Analytics og Search Console</b>'+(L.google?'<span class="mk-pill g">✓ Google forbundet</span>':'<span class="mk-pill n">• Ikke forbundet</span>')+'<span class="t">Besøg pr. kanal og klik fra Google-søgning hentes hver nat for de virksomheder, der har fået valgt ejendom og side under Koblinger.</span></div>'+
    '<div><b>De andre virksomheder</b><span class="mk-pill n">• Indtastes eller importeres</span><span class="t">Leads, vundne sager og omsætning lægges ind pr. måned, indtil deres egne programmer leverer tallene.</span></div>'+
    '<div><b>Adgang til bureauet</b><span class="mk-pill n">• Rolle klar</span><span class="t">Opret bureauet under Hold &amp; vendors, og vælg rollen "Bureau (kun Marketing)". De logger ind på forsiden og lander på deres egen side med kun Marketing. De kan lægge tal og handlinger ind, men ser ikke omsætning og kan ikke åbne resten af programmet.</span></div></div>';
  var mg=m?'<div class="mk-card" style="margin-bottom:16px"><h3>Dækningsgrad</h3><div class="mk-cs">Hvor mange procent af omsætningen der er tilbage efter løn og materialer. Bruges til at vise "Fortjeneste (skøn)" = omsætning × dækningsgrad − annoncekroner. Lad feltet stå tomt for kun at vise omsætning.</div>'+
    '<div style="display:flex;flex-wrap:wrap;gap:14px">'+D.companies.map(function(c){return '<label style="font-size:13px;font-weight:600">'+esc(c.name)+'<br><input type="text" inputmode="decimal" data-margin="'+c.id+'" value="'+(c.margin_pct!=null?String(c.margin_pct).replace('.',','):'')+'" placeholder="fx 35" style="width:110px;margin-top:4px;padding:8px 10px;border:1px solid #D9D6CC;border-radius:8px;font:inherit"> %</label>';}).join('')+'<button class="mk-btn sec" data-msave style="align-self:flex-end">Gem</button></div></div>':'';
  return head('Opsætning','Hvor tallene kommer fra, og månedens annoncetal')+
    '<div class="mk-card" style="margin-bottom:16px"><h3>Sådan kommer tallene ind</h3><div class="mk-cs">Status for hver kilde</div>'+src+'</div>'+
    connCard()+
    '<div class="mk-card" style="margin-bottom:16px"><div style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px"><div><h3>Månedstal for '+mName(S.month)+'</h3><div class="mk-cs">Én række pr. kanal, eller pr. kampagne hvis du vil se kampagnerne hver for sig</div></div><span class="mk-sp"></span><button class="mk-btn sec" data-imp>Importér</button><button class="mk-btn" data-sadd>+ Tilføj række</button></div>'+tb+'</div>'+mg+foot();
}

// ── Koblinger (kun administrator) ──────────────────────────────────────
function dl(id,list){return '<datalist id="'+id+'">'+(list||[]).map(function(o){return '<option value="'+esc(o.id)+'">'+esc(o.name)+'</option>';}).join('')+'</datalist>';}
function connCard(){
  if(!S.data.caps.admin)return '';
  var C=S.conn;if(!C)return '<div class="mk-card" style="margin-bottom:16px"><h3>Koblinger</h3><div class="mk-empty">Henter…</div></div>';
  var O=S.opts||{},inp='padding:8px 10px;border:1px solid #D9D6CC;border-radius:8px;font:inherit;font-size:13.5px;width:100%;min-width:130px;background:#fff;color:#13211A';
  var g=C.google.connected?'<span class="mk-pill g">✓ Forbundet som '+esc(C.google.email||'ukendt')+'</span> <button class="mk-btn sec sm" data-gconnect>Forbind igen</button> <button class="mk-x" data-gdisc>Fjern</button>'
    :(C.google.configured?'<button class="mk-btn" data-gconnect>Forbind Google</button>':'<span class="mk-pill y">! Google-login er ikke sat op på serveren</span>');
  var rows=C.companies.map(function(c){return '<tr data-crow="'+c.id+'"><td>'+esc(c.short)+'</td>'+[['ga4_property','mk-dl-p','fx 355224283'],['gsc_site','mk-dl-s','fx sc-domain:gulvmaster.dk'],['gads_customer','mk-dl-c','fx 225-780-5443'],['meta_account','mk-dl-a','fx 1234567890']].map(function(f){
      return '<td style="text-align:left"><input data-cf="'+f[0]+'" list="'+f[1]+'" value="'+esc(c[f[0]]||'')+'" placeholder="'+f[2]+'" style="'+inp+'"></td>';}).join('')+'</tr>';}).join('');
  var res=(C.last_result||[]).map(function(r){return '<div class="mk-mrow ln"><span>'+(r.ok?'<span class="mk-pill g">✓</span>':'<span class="mk-pill r">✕</span>')+' '+esc(r.company)+' · '+esc(r.source)+' · '+mName(r.month)+'</span><span style="text-align:right;white-space:normal;max-width:60%;'+(r.ok?'':'color:#A32D2D')+'">'+esc(r.ok?r.info:r.error)+'</span></div>';}).join('');
  return '<div class="mk-card" style="margin-bottom:16px"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start"><div><h3>Koblinger</h3><div class="mk-cs">Kun læseadgang. Tallene hentes hver nat kl. 04.40 og når du trykker Hent tal nu. Nøgler gemmes krypteret og vises aldrig igen.</div></div><span class="mk-sp"></span><button class="mk-btn sec" data-copts>Hent mine konti</button><button class="mk-btn sec" data-csync>Hent tal nu</button><button class="mk-btn" data-csave>Gem koblinger</button></div>'+
    '<div class="mk-f" style="margin-bottom:16px"><div class="w" style="grid-column:1/-1;font-size:13px"><b>1. Google</b> (Analytics, Search Console og Google Ads med ét login) &nbsp; '+g+'</div>'+
    '<label>2. Google Ads developer token (valgfri, Google bruger det ikke længere)<input type="password" autocomplete="off" data-ck="gads_dev_token" placeholder="'+(C.gads.dev_token?'Gemt. Skriv kun for at skifte':'Kan stå tom')+'"></label>'+
    '<label>Google Ads administratorkonto (kun hvis kontoen ligger under en MCC)<input data-ck="gads_login_customer" value="'+esc(C.gads.login_customer||'')+'" placeholder="Valgfri, fx 123-456-7890"></label>'+
    '<label class="w">3. Facebook adgangsnøgle (system-bruger i Business Manager med rettigheden ads_read)<input type="password" autocomplete="off" data-ck="meta_token" placeholder="'+(C.meta.token?'Gemt. Skriv kun for at skifte':'Indsæt nøglen her')+'"></label></div>'+
    '<div style="font-size:13px;font-weight:700;margin-bottom:6px">4. Hvilke konti hører til hvilken virksomhed</div><div class="mk-tw"><table><tr><th>Virksomhed</th><th style="text-align:left">Analytics-ejendom (id)</th><th style="text-align:left">Search Console-side</th><th style="text-align:left">Google Ads kunde-id</th><th style="text-align:left">Facebook annoncekonto-id</th></tr>'+rows+'</table></div>'+
    dl('mk-dl-p',O.properties)+dl('mk-dl-s',O.sites)+dl('mk-dl-c',O.customers)+dl('mk-dl-a',O.adaccounts)+
    (O.errors&&O.errors.length?'<div class="mk-note" style="color:#A32D2D;margin-top:10px">'+O.errors.map(esc).join('<br>')+'</div>':'')+
    (S.opts&&!(O.errors&&O.errors.length)?'<div class="mk-note" style="margin-top:10px">Kontiene er hentet. Klik i et felt for at vælge fra listen.</div>':'')+
    (res?'<div style="margin-top:16px"><div style="font-size:13px;font-weight:700">Seneste hentning'+(C.last_sync_at?' · '+new Date(C.last_sync_at).toLocaleString('da-DK',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'')+'</div>'+res+'</div>':'')+'</div>';
}
async function loadConn(){if(!S.data||!S.data.caps.admin)return;try{S.conn=await api('/api/mkt/connections');}catch(e){S.conn=null;toast(e.message,1);}render();}
function connBody(){var b={companies:[]};S.root.querySelectorAll('[data-ck]').forEach(function(i){b[i.dataset.ck]=i.value;});
  S.root.querySelectorAll('[data-crow]').forEach(function(tr){var c={id:tr.dataset.crow};tr.querySelectorAll('[data-cf]').forEach(function(i){c[i.dataset.cf]=i.value;});b.companies.push(c);});return b;}

// ── Dialoger ───────────────────────────────────────────────────────────
function modal(html,onOk){
  var mo=document.createElement('div');mo.className='mk-mo';mo.innerHTML='<div class="mk-dlg" role="dialog" aria-modal="true">'+html+'</div>';document.body.appendChild(mo);
  function close(){mo.remove();document.removeEventListener('keydown',key);}
  function key(e){if(e.key==='Escape')close();}
  document.addEventListener('keydown',key);
  mo.addEventListener('mousedown',function(e){if(e.target===mo)close();});
  mo.querySelector('[data-cancel]').onclick=close;
  var ok=mo.querySelector('[data-ok]');ok.onclick=async function(){ok.disabled=true;try{var r=await onOk(mo);if(r!==false){close();}}catch(e){toast(e.message,1);}ok.disabled=false;};
  var f=mo.querySelector('input,select,textarea');if(f)f.focus();return mo;
}
function val(mo,n){var e=mo.querySelector('[name="'+n+'"]');return e?e.value:'';}
function coOpts(sel){return S.data.companies.map(function(c){return '<option value="'+c.id+'"'+(String(sel)===String(c.id)?' selected':'')+'>'+esc(c.name)+'</option>';}).join('');}
function defCo(){return S.company==='all'?S.data.companies[0].id:S.company;}
function statDlg(s){
  s=s||{company_id:defCo(),month:S.month,channel:'google_ads',campaign:'',status:''};var m=money(),v=function(x){return x==null?'':String(x).replace('.',',');};
  modal('<h3>'+(s.id?'Ret række':'Tilføj række')+'</h3><div class="mk-f">'+
    '<label>Virksomhed<select name="company_id">'+coOpts(s.company_id)+'</select></label>'+
    '<label>Måned<input name="month" value="'+esc(s.month)+'" placeholder="ÅÅÅÅ-MM"></label>'+
    '<label>Kanal<select name="channel">'+S.data.channels.map(function(c){return '<option value="'+c.key+'"'+(c.key===s.channel?' selected':'')+'>'+esc(c.label)+'</option>';}).join('')+'</select></label>'+
    '<label>Kampagne (valgfri)<input name="campaign" value="'+esc(s.campaign||'')+'" placeholder="Tom = hele kanalen"></label>'+
    '<label>Annoncekroner<input name="spend" inputmode="decimal" value="'+v(s.spend)+'"></label><label>Visninger<input name="impressions" inputmode="numeric" value="'+v(s.impressions)+'"></label>'+
    '<label>Klik<input name="clicks" inputmode="numeric" value="'+v(s.clicks)+'"></label><label>Besøg på hjemmesiden<input name="visits" inputmode="numeric" value="'+v(s.visits)+'"></label>'+
    '<label>Leads<input name="leads" inputmode="numeric" value="'+v(s.leads)+'"></label><label>Tilbud<input name="quotes" inputmode="numeric" value="'+v(s.quotes)+'"></label>'+
    '<label>Vundne sager / ordrer<input name="won" inputmode="numeric" value="'+v(s.won)+'"></label>'+(m?'<label>Omsætning ekskl. moms<input name="revenue" inputmode="decimal" value="'+v(s.revenue)+'"></label>':'<span></span>')+
    '<label>Vurdering<select name="status"><option value="">Ingen</option>'+Object.keys(STAT).map(function(k){return '<option value="'+k+'"'+(s.status===k?' selected':'')+'>'+STAT[k][2]+'</option>';}).join('')+'</select></label>'+
    '<label>Kort note<input name="note" value="'+esc(s.note||'')+'"></label>'+
    '<div class="mk-note w" style="grid-column:1/-1">For Gulv Master tælles leads, tilbud, vundne og omsætning pr. kanal altid fra CRM\'et. Det du skriver her bruges til annoncekroner, klik, besøg og kampagnelisten.</div>'+
    '</div><div class="mk-act"><button class="mk-btn sec" data-cancel>Annuller</button><button class="mk-btn" data-ok>Gem</button></div>',
    async function(mo){var b={id:s.id};['company_id','month','channel','campaign','spend','impressions','clicks','visits','leads','quotes','won','revenue','status','note'].forEach(function(f){b[f]=val(mo,f);});
      await api('/api/mkt/stats',{method:'POST',body:b});toast('Gemt');await load();});
}
function noteDlg(n,kind,month){
  n=n||{kind:kind,month:month||S.month,company_id:S.company==='all'?null:+S.company};var T={todo:'Punkt der skal gøres',good:'Det gik godt',bad:'Det gik skidt',summary:'Kommentar til måneden'};
  modal('<h3>'+(n.id?'Ret: ':'')+T[n.kind]+'</h3><div class="mk-f">'+
    '<label class="w">Overskrift<input name="title" value="'+esc(n.title||'')+'" maxlength="300"></label>'+
    '<label class="w">Uddybning (valgfri)<textarea name="body" style="min-height:90px">'+esc(n.body||'')+'</textarea></label>'+
    '<label>Virksomhed<select name="company_id"><option value="">Alle</option>'+coOpts(n.company_id)+'</select></label>'+
    (n.kind==='todo'?'<label>Forventet effekt (valgfri)<input name="effect" value="'+esc(n.effect||'')+'" placeholder="fx + 5 leads/md"></label>':'<span></span>')+
    '</div><div class="mk-act"><button class="mk-btn sec" data-cancel>Annuller</button><button class="mk-btn" data-ok>Gem</button></div>',
    async function(mo){await api('/api/mkt/notes',{method:'POST',body:{id:n.id,kind:n.kind,month:n.month,title:val(mo,'title'),body:val(mo,'body'),effect:val(mo,'effect'),company_id:val(mo,'company_id')}});toast('Gemt');await load();});
}
function importDlg(){
  modal('<h3>Importér tal</h3><div class="mk-f">'+
    '<label>Virksomhed<select name="company_id">'+coOpts(defCo())+'</select></label><label>Måned<input name="month" value="'+esc(S.month)+'"></label>'+
    '<label class="w">Kanal, hvis den ikke står i tabellen<select name="channel">'+S.data.channels.map(function(c){return '<option value="'+c.key+'">'+esc(c.label)+'</option>';}).join('')+'</select></label>'+
    '<label class="w">Indsæt rækker fra Excel, Google Sheets eller en CSV-eksport<textarea name="text" placeholder="Kampagne&#9;Forbrug&#9;Klik&#9;Leads&#10;Gulvslibning København&#9;14.200&#9;1.830&#9;31"></textarea></label>'+
    '<div class="mk-note" style="grid-column:1/-1">Første linje skal være overskrifter. Jeg genkender bl.a. Kampagne, Forbrug/Cost/Beløb brugt, Visninger, Klik, Leads/Konverteringer/Resultater, Vundet og Omsætning. Rækker med samme kanal og kampagne i måneden bliver overskrevet. Har en kanal kampagnerækker, er det dem der tælles, ikke kanalens egen række.</div>'+
    '</div><div class="mk-act"><button class="mk-btn sec" data-cancel>Annuller</button><button class="mk-btn" data-ok>Importér</button></div>',
    async function(mo){var r=await api('/api/mkt/import',{method:'POST',body:{company_id:val(mo,'company_id'),month:val(mo,'month'),channel:val(mo,'channel'),text:val(mo,'text')}});
      toast(r.added+' rækker importeret'+(r.errors.length?', '+r.errors.length+' sprunget over':''),r.errors.length&&!r.added);if(r.errors.length)console.warn('Marketing-import:',r.errors);await load();});
}

// ── Sidepanel: hvad består tallet af ───────────────────────────────────
var QST={sent:'Sendt',accepted:'Accepteret',converted:'Vundet'};
function sideClose(){var a=document.querySelector('.mk-side'),b=document.querySelector('.mk-sb');if(a){a.classList.remove('on');setTimeout(function(){a.remove();},220);}if(b){b.classList.remove('on');setTimeout(function(){b.remove();},220);}}
function sideOpen(title,sub){
  document.querySelectorAll('.mk-side,.mk-sb').forEach(function(x){x.remove();});injectCss();
  var b=document.createElement('div');b.className='mk-sb';b.onclick=sideClose;
  var a=document.createElement('aside');a.className='mk-side';a.setAttribute('role','dialog');a.setAttribute('aria-label',title);
  a.innerHTML='<header><div><h3>'+esc(title)+'</h3><p>'+esc(sub)+'</p></div><button aria-label="Luk" data-sx>✕</button></header><div class="sum" style="display:none"></div><div class="bd"><div class="mk-empty">Henter …</div></div>';
  a.addEventListener('click',function(e){if(e.target.closest('[data-sx]'))sideClose();var q=e.target.closest('[data-q]');if(q&&window.openQuoteEditorSafe){sideClose();window.openQuoteEditorSafe(+q.dataset.q);}});
  document.body.appendChild(b);document.body.appendChild(a);setTimeout(function(){b.classList.add('on');a.classList.add('on');},10);
  return a;
}
function sideSet(a,sum,body){if(!a.isConnected)return;var su=a.querySelector('.sum');su.innerHTML=sum.map(function(x){return '<span>'+x[0]+' <b>'+x[1]+'</b></span>';}).join('');su.style.display=sum.length?'':'none';a.querySelector('.bd').innerHTML=body;}
function spendPanel(a,ch){
  var sc=scope(CK()),camp=campaigns(CK()),rows=sc.channels.filter(function(c){return c.spend>0&&(!ch||c.key===ch);}),tS=0,tL=0,star=false;
  if(!rows.length){sideSet(a,[],'<div class="mk-empty">Ingen annoncekroner i perioden.</div>');return;}
  var h='<table><tr><th>Kanal og kampagne</th><th class="r">Brugt</th><th class="r">Klik</th><th class="r">Leads</th><th class="r">Pris pr. lead</th></tr>';
  rows.forEach(function(c){tS+=c.spend;tL+=c.leads;
    h+='<tr><td><b>'+esc(c.label)+'</b></td><td class="r"><b>'+kr(c.spend)+'</b></td><td class="r">'+(c.clicks?nf(c.clicks):'–')+'</td><td class="r"><b>'+nf(c.leads)+'</b></td><td class="r"><b>'+(c.leads?kr(c.spend/c.leads):'–')+'</b></td></tr>';
    camp.filter(function(x){return x.channel===c.key&&x.spend>0;}).forEach(function(x){if(!x.crm&&x.leads)star=true;h+='<tr class="sub"><td>'+esc(x.campaign)+(coList().length>1?'<small>'+esc(x.co.short)+'</small>':'')+'</td><td class="r">'+kr(x.spend)+'</td><td class="r">'+(x.clicks?nf(x.clicks):'–')+'</td><td class="r">'+nf(x.leads,x.leads%1?1:0)+(x.crm||!x.leads?'':'*')+'</td><td class="r">'+(x.leads?kr(x.spend/x.leads):'–')+'</td></tr>';});});
  h+='</table><div class="mk-note" style="margin-top:12px">Kanalens leads er dem, der er kommet ind i programmet.'+(star?' Tal med * er annonceplatformens egne konverteringer for kampagnen, indtil leads gemmer, hvilken kampagne de kom fra.':'')+'</div>';
  sideSet(a,[['Annoncekroner',kr(tS)],['Leads fra betalte kanaler',nf(tL)],['Pris pr. lead',tL?kr(tS/tL):'–']],h);
}
async function drill(kind,ch,dates,label){
  var TT={leads:'Leads',quotes:'Tilbud sendt',won:'Vundne sager',revenue:'Omsætning fra leads',spend:'Annoncekroner',cpl:'Pris pr. lead'};
  if(kind==='tel'||kind==='mail'){clickPanel(dates,label);return;}
  if(!ch&&chOne())ch=chOne();
  var a=sideOpen(TT[kind]+(ch?' · '+chLabel(ch):''),label);
  if(kind==='spend'||kind==='cpl'){spendPanel(a,ch);return;}
  var D=S.data,crm=D.companies.find(function(c){return c.is_crm;});
  if(!crm||(S.company!=='all'&&String(S.company)!==String(crm.id))){sideSet(a,[],'<div class="mk-empty">Listen findes kun for '+(crm?esc(crm.name):'virksomheden i programmet')+', hvor leads og tilbud ligger i programmet. De andre virksomheder har kun samlede tal.</div>');return;}
  try{
    var r=await api('/api/mkt/drill?kind='+(kind==='revenue'?'won':kind)+'&from='+dates.from+'&to='+dates.to+(ch?'&channel='+encodeURIComponent(ch):'')+afLeadQ()),rows=r.rows,nQ=0,nW=0,rev=0,off=0;
    if(!ch&&Object.keys(DF.ch).length){rows=rows.filter(function(x){return chOn(x.channel);});r.total=rows.length;}
    rows.forEach(function(x){if(x.quotes>0||x.won)nQ++;if(x.won)nW++;rev+=x.revenue;off+=x.offered;});
    var sum=[['Leads',nf(r.total)],['Med tilbud',nf(nQ)],['Vundet',nf(nW)],['Tilbudt for',kr(off)],['Omsætning',kr(rev)]];
    if(rows.length&&rev)sum.push(['Omsætning pr. lead',kr(rev/rows.length)]);
    if(!rows.length){sideSet(a,[],'<div class="mk-empty">Ingen i perioden.</div>');return;}
    var h='<table><tr><th>Dato</th><th>Kunde</th><th>Tilbud</th><th class="r">Beløb</th><th>Status</th></tr>'+rows.map(function(x){
      var qs=(x.numbers||[]).map(function(q){var t=esc(q.no||('#'+q.id));return '<div>'+(window.openQuoteEditorSafe?'<a data-q="'+q.id+'" title="Åbn tilbuddet">'+t+'</a>':'<b>'+t+'</b>')+'<small>'+(QST[q.status]||esc(q.status))+' · '+kr(q.sum)+'</small></div>';}).join('')||'<span style="color:#8A9A8E">–</span>';
      return '<tr><td style="white-space:nowrap">'+dShort(x.day)+'</td><td><b>'+esc(x.name)+'</b><small>'+esc(chLabel(x.channel))+(x.source?' · '+esc(x.source):'')+(x.campaign?' · '+esc(x.campaign):'')+'</small></td><td>'+qs+'</td><td class="r">'+(x.won?kr(x.revenue):(x.offered?kr(x.offered):'–'))+'</td><td>'+(x.won?'<span class="mk-pill g">✓ Vundet</span>':esc(x.stage||''))+'</td></tr>';}).join('')+'</table>';
    if(r.total>rows.length)h+='<div class="mk-note" style="margin-top:10px">Viser de første '+nf(rows.length)+' af '+nf(r.total)+'.</div>';
    h+='<div class="mk-note" style="margin-top:12px">Beløb er ekskl. moms. Et lead tæller i den periode, det kom ind, også når tilbud og salg kommer senere.</div>';
    sideSet(a,sum,h);
  }catch(e){sideSet(a,[],'<div class="mk-empty">'+esc(e.message)+'</div>');}
}

// ── Nyt Dashboard og Report (v3.43.0) ─────────────────────────────────
var DF={ch:{},met:{leads:1,conv:1,quotes:1,won:1,cpl:1},pop:false,ppop:false,tab:'week',cal:null,a:null,b:null,rch:'',dev:'',notes:false,site:null};
try{var _dm=JSON.parse(localStorage.getItem('gm_mkt_met')||'null');if(_dm&&typeof _dm==='object')DF.met=_dm;}catch(e){}
var CHX=null; // midlertidig tilsidesættelse af platformfilteret: '*' = alle, ellers én kanal
function chOn(k){if(CHX)return CHX==='*'||CHX===k;return !Object.keys(DF.ch).length||!!DF.ch[k];}
function chOne(){var k=Object.keys(DF.ch);return k.length===1?k[0]:'';}
function withCh(x,fn){var o=CHX;CHX=x;try{return fn();}finally{CHX=o;}}
function newPage(){return S.page==='mkt'||S.page==='mkt-tragt'||S.page==='mkt-kamp'||S.page==='mkt-rapport';}
var MET=[['leads','Leads','#1f5fbf'],['conv','Konverteringer','#c8572b'],['quotes','Tilbud sendt','#0f8f78'],['won','Vundne sager','#b8860b'],['cpl','Pris pr. lead','#6a4ce2'],['tel','Telefonklik','#b0307a'],['mail','Mailklik','#6f8f1a']];
// v3.52.0 — klik på telefon og mail fra annoncer (kun Google Ads, kun virksomheden i programmet). Vises første gang i grafen.
try{if(!localStorage.getItem('gm_mkt_met_v2')){DF.met.tel=1;DF.met.mail=1;localStorage.setItem('gm_mkt_met_v2','1');localStorage.setItem('gm_mkt_met',JSON.stringify(DF.met));}}catch(e){}
var AC={key:'',rows:null,loading:false,err:''};
function acKey(){var R=S.data&&S.data.period;return R?[R.from,R.to,R.prevFrom,R.prevTo].join('|'):'';}
function acShown(){var D=S.data,crm=D.companies.find(function(c){return c.is_crm;});return !!crm&&(S.company==='all'||String(S.company)===String(crm.id))&&chOn('google_ads');}
async function loadClicks(){var k=acKey(),R=S.data.period;if(!k||AC.key===k)return;AC={key:k,rows:null,loading:true,err:''};
  try{var d=await api('/api/mkt/adclicks?from='+R.from+'&to='+R.to+'&pfrom='+R.prevFrom+'&pto='+R.prevTo);if(AC.key===k)AC={key:k,rows:d.rows||[],loading:false,err:''};}
  catch(e){if(AC.key===k)AC={key:k,rows:[],loading:false,err:e.message};}
  if(S.page==='mkt'||S.page==='mkt-tragt')render();}
function acRows(from,to,test){if(!AC.rows||AC.key!==acKey()||!acShown())return [];return AC.rows.filter(function(r){return r.day>=from&&r.day<=to&&!!r.test===!!test;});}
function acCount(from,to,type){return acRows(from,to,false).filter(function(r){return r.type===type;}).length;}
function acPage(p){return !p||p==='/'?'Forsiden':p;}
function clickPanel(dates,label){var a=sideOpen('Klik på telefon og mail fra annoncer',label);
  if(!acShown()){sideSet(a,[],'<div class="mk-empty">Klik måles kun fra Google-annoncer. Vælg platformen Google Ads for at se dem.</div>');return;}
  if(AC.err){sideSet(a,[],'<div class="mk-empty">'+esc(AC.err)+'</div>');return;}
  var rows=acRows(dates.from,dates.to,false),tst=acRows(dates.from,dates.to,true),nT=0,nM=0,pg={};
  rows.forEach(function(r){if(r.type==='phone')nT++;else nM++;var k=acPage(r.page);pg[k]=pg[k]||{t:0,m:0};pg[k][r.type==='phone'?'t':'m']++;});
  var foot='<div class="mk-note" style="margin-top:14px">Tæller besøgende, der kom fra en Google-annonce, har sagt ja til marketing og trykkede på telefonnummeret eller mailadressen på hjemmesiden. Samme besøgende tæller højst én gang om dagen pr. type. Der gemmes ikke navn eller nummer. Klikkene sendes hver dag til Google Ads.</div>';
  var tl=function(r){return '<tr><td style="white-space:nowrap">'+dShort(r.day)+' kl. '+esc(r.time)+'</td><td><b>'+(r.type==='phone'?'☎ Telefonklik':'✉ Mailklik')+'</b>'+(r.test?' <span class="mk-pill y">Test</span>':'')+'</td><td>'+esc(acPage(r.page))+(r.landing&&r.landing!==r.page?'<small>Kom ind på '+esc(acPage(r.landing))+'</small>':'')+'</td></tr>';};
  var h='';
  if(!rows.length)h+='<div class="mk-empty">Ingen klik på telefon eller mail fra annoncer i perioden.</div>';
  else{var keys=Object.keys(pg).sort(function(x,y){return (pg[y].t+pg[y].m)-(pg[x].t+pg[x].m);}),mx=pg[keys[0]].t+pg[keys[0]].m;
    h+='<h4 style="margin:0 0 8px;font-size:13px">Fordelt på side</h4>'+keys.slice(0,12).map(function(k){var p=pg[k];return '<div style="display:flex;align-items:center;gap:10px;font-size:13px;margin:6px 0"><span style="flex:0 0 42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(k)+'">'+esc(k)+'</span><span style="flex:1;display:flex;gap:2px;height:8px;border-radius:99px;background:#EEF0EC;overflow:hidden"><i style="width:'+(p.t/mx*100)+'%;background:'+MET[5][2]+'"></i><i style="width:'+(p.m/mx*100)+'%;background:'+MET[6][2]+'"></i></span><b style="flex:0 0 74px;text-align:right;font-weight:600;white-space:nowrap">'+(p.t?'☎ '+p.t:'')+(p.t&&p.m?' · ':'')+(p.m?'✉ '+p.m:'')+'</b></div>';}).join('')+
      '<h4 style="margin:18px 0 6px;font-size:13px">Hvert klik</h4><table><tr><th>Tidspunkt</th><th>Type</th><th>Side</th></tr>'+rows.slice(0,300).map(tl).join('')+'</table>'+(rows.length>300?'<div class="mk-note" style="margin-top:10px">Viser de seneste 300 af '+nf(rows.length)+'.</div>':'');}
  if(tst.length)h+='<h4 style="margin:18px 0 6px;font-size:13px">Testklik</h4><table>'+tst.slice(0,50).map(tl).join('')+'</table><div class="mk-note" style="margin-top:8px">'+nf(tst.length)+' testklik (klik-ID begynder med TEST). De tælles ikke med i tallene og sendes ikke til Google Ads.</div>';
  sideSet(a,[['☎ Telefonklik',nf(nT)],['✉ Mailklik',nf(nM)]],h+foot);}
var NCH={google_ads:['G','#2a78d6'],facebook_ads:['f','#6a54c8'],organic:['↗','#1F7F3C'],prisberegner:['kr','#C99A2E'],'3byggetilbud':['3','#D9704F'],referral:['♥','#0E7C86'],phone_mail:['☎','#7A5AA6'],other:['?','#7C8A80']};
function nIco(k){var x=NCH[k]||['•','#4A5A4E'];return '<b class="ic" style="background:'+x[1]+'">'+x[0]+'</b>';}
function chShort(k){return chLabel(k).replace(/\s*\(.*\)$/,'');}
// Periodenavne
function qRange(y,q){var m=(q-1)*3+1,a=y+'-'+String(m).padStart(2,'0')+'-01',b=mEnd(y+'-'+String(m+2).padStart(2,'0'));return {from:a,to:b};}
function pRange(k){var t=today();
  if(k.indexOf('w:')===0)return {from:k.slice(2),to:dAdd(k.slice(2),6)};
  if(k.indexOf('m:')===0)return {from:k.slice(2)+'-01',to:mEnd(k.slice(2))};
  if(k.indexOf('q:')===0){var p=k.slice(2).split('-');return qRange(+p[0],+p[1]);}
  if(k==='this_month')return {from:t.slice(0,8)+'01',to:t};
  if(k==='last_month'){var lm=mShift(nowMonth(),-1);return {from:lm+'-01',to:mEnd(lm)};}
  return preset(k);}
function pName(k){
  if(k.indexOf('w:')===0)return 'Uge '+isoWeek(k.slice(2));
  if(k.indexOf('m:')===0){var mn=mName(k.slice(2)).replace(/^./,function(c){return c.toUpperCase();});return /\d{4}/.test(mn)?mn:mn+' '+k.slice(2,6);}
  if(k.indexOf('q:')===0){var p=k.slice(2).split('-');return p[1]+'. kvartal '+p[0];}
  return ({last7:'Sidste 7 dage',this_week:'Denne uge',last_week:'Sidste uge',last30:'Sidste 30 dage',last90:'Sidste 90 dage',this_year:'I år',this_month:'Denne måned',last_month:'Sidste måned'})[k]||'';}
async function setRange(from,to,key){var t=today();if(to>t)to=t;if(from>to)from=to;if(dDiff(from,to)>730){toast('Vælg højst to år ad gangen',1);return;}
  S.range={from:from,to:to,preset:key||'custom'};DF.pop=false;DF.a=DF.b=null;DF.cal=null;await load();}
function calMonth(m,a,b){var p=m.split('-').map(Number),first=new Date(p[0],p[1]-1,1),dow=(first.getDay()||7)-1,days=new Date(p[0],p[1],0).getDate(),t=today(),h='';
  ['M','T','O','T','F','L','S'].forEach(function(d){h+='<i>'+d+'</i>';});for(var i=0;i<dow;i++)h+='<span></span>';
  for(var d=1;d<=days;d++){var s=m+'-'+String(d).padStart(2,'0'),c=s>t?'x':(s===a||s===b?'e':(a&&b&&s>a&&s<b?'r':''));h+=s>t?'<span class="x">'+d+'</span>':'<button type="button" data-dday="'+s+'" class="'+c+'">'+d+'</button>';}
  return '<div><h5>'+mName(m).replace(/^./,function(c){return c.toUpperCase();})+(/\d{4}/.test(mName(m))?'':' '+p[0])+'</h5><div class="cg">'+h+'</div></div>';}
function datePop(){var R=S.range,t=today(),now=nowMonth(),q=[],i,k;
  if(DF.tab==='week'){q=['last7','this_week','last_week'];for(i=2;i<8;i++)q.push('w:'+dAdd(monday(t),-7*i));}
  else if(DF.tab==='month'){q=['this_month','last_month'];for(i=2;i<12;i++)q.push('m:'+mShift(now,-i));}
  else if(DF.tab==='quarter'){var y=+t.slice(0,4),qq=Math.floor((+t.slice(5,7)-1)/3)+1;for(i=0;i<6;i++){q.push('q:'+y+'-'+qq);qq--;if(qq<1){qq=4;y--;}}}
  else q=['last30','last90','this_year'];
  var a=DF.a||R.from,b=DF.a?(DF.b||DF.a):R.to,cm=DF.cal||mShift(b.slice(0,7),-1);
  var n=dDiff(a,b)+1,pick=DF.a&&!DF.b;
  return '<div class="mk-dp" role="dialog" aria-label="Vælg periode"><div class="sg">'+[['week','Uge'],['month','Måned'],['quarter','Kvartal'],['range','Interval']].map(function(x){return '<button type="button" data-dtab="'+x[0]+'" class="'+(DF.tab===x[0]?'on':'')+'">'+x[1]+'</button>';}).join('')+'</div>'+
    '<div class="qk">'+q.map(function(x){return '<button type="button" data-dq="'+x+'" class="'+(!DF.a&&R.preset===x?'on':'')+'">'+pName(x)+'</button>';}).join('')+'</div>'+
    '<div class="nv"><button type="button" data-dcal="-1" aria-label="Forrige måned">‹</button><span>'+(pick?'Vælg slutdato':'Klik på en startdato og en slutdato for at vælge selv')+'</span><button type="button" data-dcal="1" aria-label="Næste måned"'+(mShift(cm,1)>=now?' disabled':'')+'>›</button></div>'+
    '<div class="cl">'+calMonth(cm,a,b)+calMonth(mShift(cm,1),a,b)+'</div>'+
    '<div class="ft"><span><b>'+esc(rLabel(a,b))+'</b> · '+n+(n===1?' dag':' dage')+', sammenlignes med de '+n+' dage før</span><button type="button" class="mk-btn" data-dgo>Vis</button></div></div>';}
function nTop(mode){var D=S.data,R=D.period||S.range,tabs=[['mkt','Dashboard'],['mkt-rapport','Report'],['mkt-kamp','Kampagner']],pg=S.page==='mkt-tragt'?'mkt':S.page;
  var co=D.companies.length>1?'<select class="mk-sel" data-cosel aria-label="Virksomhed"><option value="all">Alle virksomheder</option>'+D.companies.map(function(c){return '<option value="'+c.id+'"'+(String(S.company)===String(c.id)?' selected':'')+'>'+esc(c.short)+'</option>';}).join('')+'</select>':'';
  var all=withCh('*',function(){var o={};scope(CK()).channels.concat(scope(PK()).channels).forEach(function(c){o[c.key]=1;});return o;});
  var list=D.channels.filter(function(c){return all[c.key]||DF.ch[c.key]||(mode==='one'&&DF.rch===c.key);}),chips;
  var rest,sum;
  var tag=function(c,x){return '<button type="button" class="mk-nc on tg" '+(x?'data-dch="'+c.key+'" aria-label="Fjern '+esc(chShort(c.key))+'"':'data-padd aria-haspopup="menu"')+'>'+nIco(c.key)+esc(chShort(c.key))+(x?'<span class="x">✕</span>':'<span class="x">▾</span>')+'</button>';};
  var item=function(c,at){return '<button type="button" role="menuitem" class="it" '+at+'="'+c.key+'">'+nIco(c.key)+'<span>'+esc(chShort(c.key))+'</span></button>';};
  if(mode==='one'){var cur=list.find(function(c){return c.key===repCh();});rest=list.filter(function(c){return c.key!==repCh();});
    chips=(cur?tag(cur,false):'')+(rest.length?'<button type="button" class="mk-nc add" data-padd aria-haspopup="menu" aria-expanded="'+(DF.ppop?'true':'false')+'">Skift platform</button>':'');
    sum='Viser <b>én platform</b> ad gangen';}
  else{var sel=list.filter(function(c){return DF.ch[c.key];});rest=list.filter(function(c){return !DF.ch[c.key];});
    chips=(sel.length?sel.map(function(c){return tag(c,true);}).join(''):'<span class="mk-nc on tg st">Alle platforme</span>')+(rest.length?'<button type="button" class="mk-nc add" data-padd aria-haspopup="menu" aria-expanded="'+(DF.ppop?'true':'false')+'">＋ '+(sel.length?'Tilføj platform':'Vælg platform')+'</button>':'');
    sum=sel.length?'Viser <b>'+sel.length+' af '+list.length+' platforme</b> · <button type="button" class="rs" data-dch="">Nulstil</button>':'Viser <b>alle '+list.length+' platforme</b>';}
  var pp=DF.ppop&&rest.length?'<div class="mk-pp" role="menu">'+rest.map(function(c){return item(c,mode==='one'?'data-rch':'data-dch');}).join('')+'</div>':'';
  var nm=pName(S.range.preset||'')||'Egne datoer';
  return '<div class="mk-nh"><h1>Marketing</h1><div class="mk-nt" role="tablist">'+tabs.map(function(p){return '<a href="#'+p[0]+'" class="'+(p[0]===pg?'on':'')+'">'+p[1]+'</a>';}).join('')+'</div><span class="mk-sp"></span>'+co+'<a class="mk-ng" href="#mkt-setup">⚙ Opsætning</a></div>'+
    '<div class="mk-nf"><div class="dw"><button type="button" class="mk-nd'+(DF.pop?' on':'')+'" data-dbtn aria-haspopup="dialog" aria-expanded="'+(DF.pop?'true':'false')+'"><span class="ci">▦</span><b>'+esc(nm)+'</b><small>'+esc(rLabel(R.from,R.to))+'</small><span class="cv">▾</span></button>'+(DF.pop?datePop():'')+'</div><span class="dv"></span><div class="cs">'+chips+pp+'</div><span class="mk-sp"></span><span class="sm">'+sum+'</span></div>';}
// Tal til Dashboard
function convOf(key){var D=S.data,ids=coList().map(function(c){return c.id;}),g={},t=0;
  D.stats.forEach(function(s){if(s.month!==key||ids.indexOf(s.company_id)<0||!chOn(s.channel))return;var k=s.company_id+'|'+s.channel,x=g[k]||(g[k]={base:0,camp:0,has:false});if(s.campaign){if(s.leads!=null){x.has=true;x.camp+=Number(s.leads)||0;}}else x.base=Number(s.leads)||0;});
  Object.keys(g).forEach(function(k){t+=g[k].has?g[k].camp:g[k].base;});return t;}
function dVals(key,paid){var sc=scope(key),T=sc.tot,s=0,l=0;sc.channels.forEach(function(c){if(paid[c.key]){s+=c.spend;l+=c.leads;}});
  return {leads:T.leads,conv:convOf(key),quotes:T.quotes,won:T.won,cpl:l?s/l:null,spend:T.spend,sc:sc};}
function nDelta(cur,prev,lowerGood,word){if(cur==null||prev==null||!isFinite(cur)||!isFinite(prev))return '<div class="d">&nbsp;</div>';if(!prev)return '<div class="d">'+(cur?'Ingen i perioden før':'&nbsp;')+'</div>';
  var p=(cur-prev)/Math.abs(prev)*100;if(Math.abs(p)<0.5)return '<div class="d">Som perioden før</div>';var up=p>0,good=lowerGood?!up:up;
  return '<div class="d '+(good?'g':'r')+'">'+(up?'▲':'▼')+' '+nf(Math.abs(p))+' % '+(word||'mod perioden før')+'</div>';}
function smoothPath(p){var d='',pen=false;for(var i=0;i<p.length;i++){var a=p[i];if(!a){pen=false;continue;}if(!pen){d+='M'+a[0]+','+a[1];pen=true;}else{var b=p[i-1],mx=(a[0]+b[0])/2;d+=' C'+mx+','+b[1]+' '+mx+','+a[1]+' '+a[0]+','+a[1];}}return d;}
var DG=null;
function lineChart(id,series,labels,H,unit){var W=1240,pl=6,pr=6,pt=12,pb=26,pw=W-pl-pr,ph=H-pt-pb,n=labels.length,mx=0;
  series.forEach(function(q){q.d.forEach(function(v){if(v!=null&&v>mx)mx=v;});});mx=unit?(mx<=0?100:Math.ceil(mx/100)*100):niceMax(mx);
  var X=function(i){return n>1?pl+pw*i/(n-1):pl+pw/2;},Y=function(v){return pt+ph-ph*v/mx;},st=H<150?2:4,s='<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" class="mk-lc" style="height:'+H+'px" role="img" aria-label="'+esc(series.map(function(q){return q.n;}).join(', '))+' pr. '+(n&&labels[0].unit||'dag')+'">';
  for(var g=0;g<=st;g++){var y=Y(mx*g/st);s+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y+'" y2="'+y+'" stroke="'+(g?'#F0F1EE':'#D9DDD8')+'" vector-effect="non-scaling-stroke"/>';}
  series.forEach(function(q){var p=q.d.map(function(v,i){return v==null?null:[X(i),Y(v)];});
    s+='<path d="'+smoothPath(p)+'" fill="none" stroke="'+q.c+'" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
    if(p.filter(Boolean).length===1||n===1)p.forEach(function(a){if(a)s+='<circle cx="'+a[0]+'" cy="'+a[1]+'" r="3" fill="'+q.c+'"/>';});});
  s+='</svg>';
  var every=Math.max(1,Math.ceil(n/12)),ax='<div class="ax">',yl='<div class="yl">';
  labels.forEach(function(l,i){if(i%every===0||i===n-1&&n<13)ax+='<span class="'+(i===0?'a0':i===n-1?'a1':'')+'" style="left:'+(X(i)/W*100)+'%">'+esc(l.t)+'</span>';});
  for(var g2=0;g2<=st;g2++)yl+='<span style="top:'+Y(mx*g2/st)+'px">'+nf(Math.round(mx*g2/st))+'</span>';
  var hz='';for(var i=0;i<n;i++)hz+='<i data-hi="'+i+'" style="left:'+((X(i)-(n>1?pw/(n-1)/2:pw/2))/W*100)+'%;width:'+((n>1?pw/(n-1):pw)/W*100)+'%"></i>';
  var dots=series.map(function(q,k){return '<u data-hk="'+k+'" style="border-color:'+q.c+'"></u>';}).join('');
  return '<div class="mk-lw" data-lw="'+id+'" data-h="'+H+'" data-mx="'+mx+'" data-pt="'+pt+'" data-ph="'+ph+'" data-pl="'+(pl/W*100)+'" data-pw="'+(pw/W*100)+'" style="height:'+H+'px">'+s+yl+'</div>'+ax+'</div><div class="hl"></div>'+dots+hz+'</div>';}
function vDash(){var D=S.data,R=D.period,m=money();
  var scP=scope('P'),paid={};scP.channels.forEach(function(c){if(c.spend>0&&c.leads)paid[c.key]=1;});
  var cur=dVals('P',paid),prev=dVals('Q',paid),B=R.buckets,per=B.map(function(b){return dVals(b.key,paid);});
  // v3.52.0 — telefon- og mailklik fra annoncer hentes for sig (egen tabel) og lægges ind i de samme perioder.
  if(AC.key!==acKey())setTimeout(loadClicks,0);var acOk=!!AC.rows&&AC.key===acKey();
  [['tel','phone'],['mail','email']].forEach(function(t){cur[t[0]]=acOk?acCount(R.from,R.to,t[1]):null;prev[t[0]]=acOk?acCount(R.prevFrom,R.prevTo,t[1]):null;per.forEach(function(p,i){p[t[0]]=acOk?acCount(B[i].from,B[i].to,t[1]):0;});});
  var acV=function(k){return !acShown()?'–':(acOk?nf(cur[k]):'…');};
  var val={leads:nf(cur.leads),conv:nf(Math.round(cur.conv)),quotes:nf(cur.quotes),won:nf(cur.won),cpl:cur.cpl==null?'–':nf(Math.round(cur.cpl)),tel:acV('tel'),mail:acV('mail')},lower={cpl:1};
  var crm=D.companies.find(function(c){return c.is_crm;}),canDrill=m&&crm&&(S.company==='all'||String(S.company)===String(crm.id));
  var tiles=MET.map(function(x){var k=x[0],on=!!DF.met[k],isAc=k==='tel'||k==='mail',dr=k==='conv'?'':(k==='cpl'?'cpl':k);
    return '<div class="m'+(on?' on':' off')+'" style="--c:'+x[2]+'" data-dmet="'+k+'" role="switch" aria-checked="'+(on?'true':'false')+'" tabindex="0" title="'+(on?'Skjul i grafen':'Vis i grafen')+'"><div class="l"><i></i>'+x[1]+(dr&&(dr==='cpl'||isAc||canDrill)?'<a class="go" data-drill="'+dr+'" role="button" tabindex="0">Se ›</a>':'')+'</div><div class="v">'+val[k]+(k==='cpl'&&cur.cpl!=null?'<small>kr</small>':'')+'</div>'+(isAc&&!acShown()?'<div class="d">Kun Google Ads</div>':nDelta(cur[k],prev[k],lower[k],k==='cpl'?(cur.cpl<prev.cpl?'billigere':'dyrere'):''))+'</div>';}).join('');
  var unit=R.days<=31?'dag':R.days<=123?'uge':'måned',labels=B.map(function(b){return {t:b.label,unit:unit,full:b.from===b.to?dShort(b.from,1):rLabel(b.from,b.to)};});
  var cnt=MET.filter(function(x){return x[0]!=='cpl'&&DF.met[x[0]]&&!((x[0]==='tel'||x[0]==='mail')&&(!acShown()||!acOk));}).map(function(x){return {k:x[0],n:x[1],c:x[2],d:per.map(function(p){return Math.round(p[x[0]]*10)/10;})};});
  var cpl=DF.met.cpl?[{k:'cpl',n:'Pris pr. lead',c:MET[4][2],u:' kr',d:per.map(function(p){return p.cpl==null?null:Math.round(p.cpl);})}]:[];
  DG={labels:labels,a:cnt,b:cpl,buckets:B};
  var has=cur.leads||cur.conv||cur.spend||cur.quotes;
  var graph=!has?'<div class="mk-empty">Ingen tal for '+esc(rLabel(R.from,R.to))+' med de valgte platforme.</div>':
    (cnt.length?lineChart('a',cnt,labels,250,''):'')+(cpl.length?'<div class="cap"><i style="background:'+MET[4][2]+'"></i>Pris pr. lead i kr. Den har sin egen skala, så den ikke forvrænger antallene.</div>'+lineChart('b',cpl,labels,112,'kr'):'')+
    (!cnt.length&&!cpl.length?'<div class="mk-empty">Klik på et tal ovenfor for at vise det i grafen.</div>':'')+'<div class="mk-tt" hidden></div>';
  // Platformtabel
  var pv={};prev.sc.channels.forEach(function(c){pv[c.key]=c;});var pS=0,pL=0,nP=0;scP.channels.forEach(function(c){if(paid[c.key]){pS+=c.spend;pL+=c.leads;nP++;}});var avg=pL?pS/pL:null;
  var rows=scP.channels.slice().sort(function(a,b){return b.leads-a.leads||b.spend-a.spend;}).map(function(c){var v=aVerdict(c,pv[c.key],avg,nP),cl=c.spend>0&&c.leads?kr(c.spend/c.leads):(c.spend>0?'–':'<span class="mu">gratis</span>');
    return '<tr'+(canDrill&&c.leads?' class="clk" data-drill="leads" data-ch="'+c.key+'" tabindex="0" role="button" title="Se leads fra '+esc(chShort(c.key))+'"':'')+'><td><span class="pl">'+nIco(c.key)+esc(chShort(c.key))+'</span></td><td>'+(c.spend?kr(c.spend):'<span class="mu">–</span>')+'</td><td>'+nf(c.leads)+'</td><td>'+cl+'</td><td>'+nf(c.quotes)+'</td><td>'+nf(c.won)+'</td>'+(m?'<td>'+(c.revenue?kr(c.revenue):'<span class="mu">–</span>')+'</td>':'')+'<td><span class="mk-pill '+v[0]+'">'+v[1]+'</span></td></tr>';}).join('');
  var table='<div class="mk-card mk-np"><h3>Platforme</h3><div class="mk-cs">De valgte platforme i perioden.'+(canDrill?' Klik på en række for at se leads derfra.':'')+'</div>'+(rows?'<div class="sc"><table><tr><th>Platform</th><th>Brugt</th><th>Leads</th><th>Pris pr. lead</th><th>Tilbud</th><th>Vundet</th>'+(m?'<th>Omsætning</th>':'')+'<th></th></tr>'+rows+'</table></div>':'<div class="mk-empty">Ingen tal i perioden.</div>')+'</div>';
  // Det vigtigste lige nu
  if(!AN&&!AN_LOAD)setTimeout(loadAnalysis,0);
  var A=anAll(),it='';
  if(!AN)it+='<div class="rw"><div class="ic">…</div><div>Gennemgår kampagnerne<small>Et øjeblik</small></div></div>';
  else{if(A.acts.length){var x=A.acts[0].a;it+='<div class="rw clk" data-anall="1" role="button" tabindex="0"><div class="ic '+(x.level==='low'?'':'r')+'">!</div><div>'+esc(x.title)+'<small>'+esc(x.todo||'')+'</small></div><b>'+(A.acts.length>1?A.acts.length+' punkter':'Se ›')+'</b></div>';}
    else it+='<div class="rw"><div class="ic g">✓</div><div>Intet der skal gøres i dag<small>Ingen kampagner skiller sig dårligt ud</small></div></div>';
    if(A.best.length){var bst=A.best[0].a;it+='<div class="rw"><div class="ic g">★</div><div>Bedste kampagne<small>'+esc(bst.campaign)+' · '+esc(chShort(bst.channel))+'</small></div><b>'+kr(bst.cpl)+'</b></div>';}}
  var open=Math.max(0,cur.leads-cur.quotes);
  if(cur.leads)it+='<div class="rw'+(canDrill?' clk" data-drill="leads" role="button" tabindex="0':'')+'"><div class="ic y">⏳</div><div>Leads uden tilbud endnu<small>Af '+nf(cur.leads)+' leads i perioden</small></div><b>'+nf(open)+'</b></div>';
  var imp='<div class="mk-card mk-ni"><h3>Det vigtigste lige nu</h3><div class="mk-cs">Den daglige analyse ser på '+anWhen()+'</div>'+it+'</div>';
  return nTop()+'<div class="mk-card mk-ng2"><div class="mt">'+tiles+'</div><div class="ch">'+graph+'</div></div><div class="mk-n2">'+table+imp+'</div>'+foot();}
// Report
function repCh(){if(DF.rch)return DF.rch;var sc=withCh('*',function(){return scope('P');}),p=sc.channels.filter(function(c){return c.spend>0;}).sort(function(a,b){return b.spend-a.spend;})[0]||sc.channels[0];return p?p.key:'facebook_ads';}
function repCo(){var D=S.data;if(S.company!=='all')return +S.company;return D.crm.company_id||D.companies[0].id;}
function siteKey(){var R=S.data.period;return [repCo(),repCh(),DF.dev,R.from,R.to].join('|');}
async function loadSite(){var k=siteKey(),R=S.data.period;if(DF.site&&DF.site.key===k)return;DF.site={key:k,loading:true};
  try{var d=await api('/api/mkt/site?company_id='+repCo()+'&channel='+encodeURIComponent(repCh())+'&device='+DF.dev+'&from='+R.from+'&to='+R.to);if(DF.site&&DF.site.key===k)DF.site={key:k,data:d};}
  catch(e){if(DF.site&&DF.site.key===k)DF.site={key:k,err:e.message};}
  if(S.page==='mkt-rapport')render();}
function mmss(s){s=Math.round(s||0);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function fTile(l,v,d){return '<div class="fc"><span>'+l+'</span><b>'+v+'</b>'+(d||'<div class="d">&nbsp;</div>')+'</div>';}
function vRep(){var D=S.data,R=D.period,ch=repCh(),m=money();
  var get=function(key){return withCh(ch,function(){var sc=scope(key),c=sc.channels[0]||zero();return c;});},c=get('P'),p=get('Q');
  var steps=[['impressions','Visninger'],['clicks','Klik'],['visits','Besøg på siden'],['leads','Leads'],['quotes','Tilbud sendt'],['won','Vundne sager']].filter(function(s,i){return i>2||c[s[0]]>0;});
  var cols=['#B7C9BB','#8FB79A','#5FA070','#2F8348','#0B5A20','#003509'].slice(6-steps.length),mx=Math.max.apply(null,steps.map(function(s){return c[s[0]]||0;}).concat([1]));
  var rate=function(o,a,b){return o[a]>0?o[b]/o[a]*100:null;},worst=null;
  var fun=steps.map(function(s,i){var v=c[s[0]]||0,nx=steps[i+1],r=nx?rate(c,s[0],nx[0]):null,pr=nx?rate(p,s[0],nx[0]):null;
    if(nx&&r!=null&&pr!=null&&pr>0&&c[s[0]]>=8&&(pr-r)/pr>=0.2&&(!worst||(pr-r)/pr>worst.drop))worst={drop:(pr-r)/pr,a:s[1],b:nx[1],r:r,pr:pr};
    var w=Math.max(v?3:0,Math.sqrt(v/mx)*100);
    return '<div class="fs"><span>'+s[1]+'</span><b>'+nf(v)+'</b><div class="bar"><u style="width:'+w+'%;background:'+cols[i]+'"></u></div>'+(nx?'<em title="Så mange går videre til '+esc(nx[1].toLowerCase())+'">'+(r==null?'–':(r>999?'>999':nf(r,r>0&&r<10?1:0))+' %')+'</em>':'')+'</div>';}).join('');
  var dg,pf=function(v){return nf(v,v<10?1:0)+' %';};
  if(c.spend>0&&c.clicks>0&&!c.leads&&convOfCh(ch,'P')<1)dg=['r','<b>Der måles ingen leads.</b> Der er brugt '+kr(c.spend)+' og kommet '+nf(c.clicks)+' klik uden et lead. Få tjekket sporingen, før kanalen vurderes.'];
  else if(worst)dg=['y','<b>Størst fald:</b> fra '+worst.a.toLowerCase()+' til '+worst.b.toLowerCase()+'. '+pf(worst.r)+' går videre nu mod '+pf(worst.pr)+' i perioden før.'];
  else if(c.quotes>=3&&!c.won)dg=['y','<b>Ingen af de '+nf(c.quotes)+' tilbud er vundet endnu.</b> Leads tæller i den periode, de kom ind, så salg kan komme senere.'];
  else if(!c.leads&&!c.spend&&!c.visits)dg=['n','Der er ingen tal for '+esc(chShort(ch))+' i perioden.'];
  else dg=['g','<b>Ingen led er faldet markant</b> mod perioden før.'];
  var funnel='<div class="mk-card mk-rf"><h3>Vejen fra annonce til salg · '+esc(chShort(ch))+'</h3><div class="mk-cs">Annoncetal fra platformen, besøg fra Google Analytics, leads og salg fra programmet. Procenten viser, hvor mange der går videre til næste led.</div><div class="fun" style="grid-template-columns:repeat('+steps.length+',1fr)">'+fun+'</div><div class="dg '+dg[0]+'">'+dg[1]+'</div></div>';
  // Annoncen
  var ad='';
  if(c.spend>0||c.impressions>0){var cpc=div(c.spend,c.clicks),pcpc=div(p.spend,p.clicks),ctr=c.impressions?c.clicks/c.impressions*100:null,pctr=p.impressions?p.clicks/p.impressions*100:null,cpm=c.impressions?c.spend/c.impressions*1000:null,pcpm=p.impressions?p.spend/p.impressions*1000:null;
    var cs=withCh(ch,function(){return campaigns('P');}).filter(function(x){return x.channel===ch;}),best=cs.filter(function(x){return x.leads>=1&&x.spend>0;}).sort(function(a,b){return a.spend/a.leads-b.spend/b.leads;})[0],waste=cs.filter(function(x){return x.spend>0&&!x.leads;}).sort(function(a,b){return b.spend-a.spend;})[0];
    ad='<div class="mk-card"><h3>Annoncen</h3><div class="mk-cs">Hvad sker der, før folk lander på siden</div><div class="fac">'+fTile('Brugt',kr(c.spend),nDelta(c.spend,p.spend,true,' '))+fTile('Pris pr. klik',cpc==null?'–':kr(cpc),nDelta(cpc,pcpc,true,' '))+fTile('Klikrate',ctr==null?'–':nf(ctr,1)+' %',nDelta(ctr,pctr,false,' '))+fTile('Pris pr. 1.000 visninger',cpm==null?'–':kr(cpm),nDelta(cpm,pcpm,true,' '))+'</div>'+
      (best?'<div class="rw"><div class="ic g">★</div><div>Billigste kampagne<small>'+esc(best.campaign)+' · '+kr(best.spend/best.leads)+' pr. lead</small></div><b>'+nf(Math.round(best.leads))+' leads</b></div>':'')+
      (waste?'<div class="rw"><div class="ic r">✕</div><div>Bruger penge uden leads<small>'+esc(waste.campaign)+'</small></div><b>'+kr(waste.spend)+'</b></div>':'')+
      '<div class="lk"><a href="#mkt-kamp">Se alle kampagner ›</a><span>Leads her er dem, platformen selv måler.</span></div></div>';}
  // Hjemmesiden
  if(!DF.site||DF.site.key!==siteKey())setTimeout(loadSite,0);
  var st=DF.site&&DF.site.key===siteKey()?DF.site:{loading:true},web;
  var dev='<div class="dv" role="group" aria-label="Enhed">'+[['','Alle'],['mobile','Mobil'],['desktop','Computer']].map(function(x){return '<button type="button" class="mk-nc sm'+(DF.dev===x[0]?' on':'')+'" data-rdev="'+x[0]+'">'+x[1]+'</button>';}).join('')+'</div>';
  if(st.loading)web='<div class="mk-empty">Henter fra Google Analytics …</div>';
  else if(st.err)web='<div class="mk-empty">'+esc(st.err)+'</div>';
  else if(st.data.none)web='<div class="mk-empty">'+esc(st.data.reason)+'</div>';
  else{var g=st.data,a=g.cur,b=g.prev,er=a.sessions?a.engaged/a.sessions*100:null,per2=b.sessions?b.engaged/b.sessions*100:null,tm=a.sessions?a.seconds/a.sessions:null,ptm=b.sessions?b.seconds/b.sessions:null,v2l=!DF.dev&&a.sessions?c.leads/a.sessions*100:null,pv2l=!DF.dev&&b.sessions?p.leads/b.sessions*100:null;
    var tot=0;(g.devices||[]).forEach(function(x){tot+=x.sessions;});var mob=(g.devices||[]).filter(function(x){return x.device==='mobile';})[0];
    var pages=g.pages.slice(0,8).map(function(x){var r=x.forms!=null&&x.sessions?x.forms/x.sessions*100:null;return '<tr><td title="'+esc(x.page)+'">'+esc(x.page.length>44?x.page.slice(0,43)+'…':x.page)+'</td><td>'+nf(x.sessions)+'</td><td>'+(x.sessions?nf(x.engaged/x.sessions*100)+' %':'–')+'</td><td>'+(x.forms==null?'–':nf(x.forms))+'</td><td>'+(r==null?'':'<span class="mk-pill '+(r>=8?'g':r>=3?'n':'y')+'">'+nf(r,r>0&&r<10?1:0)+' %</span>')+'</td></tr>';}).join('');
    web='<div class="fac">'+fTile('Besøg',nf(a.sessions),nDelta(a.sessions,b.sessions,false,' '))+fTile('Bliver på siden',er==null?'–':nf(er)+' %',nDelta(er,per2,false,' '))+fTile('Tid pr. besøg',tm==null?'–':mmss(tm),nDelta(tm,ptm,false,' '))+(DF.dev?fTile('Andel af besøg',tot?nf(a.sessions/tot*100)+' %':'–',''):fTile('Besøg → lead',v2l==null?'–':nf(v2l,v2l>0&&v2l<10?1:0)+' %',nDelta(v2l,pv2l,false,' ')))+'</div>'+
      (pages?'<div class="sc"><table><tr><th>Landingsside</th><th>Besøg</th><th>Bliver</th><th>Formularer</th><th></th></tr>'+pages+'</table></div>':'<div class="mk-empty">Ingen besøg i perioden.</div>')+
      '<div class="lk"><span>'+(mob&&tot?nf(mob.sessions/tot*100)+' % af besøgene er på mobil. ':'')+'Analytics tæller kun besøgende, der har sagt ja til cookies. Formularer er dem, Analytics har målt på siden.'+((g.warn||[]).length?' '+esc(g.warn[0]):'')+'</span></div>';}
  var site='<div class="mk-card"><div class="hd2"><div><h3>Hjemmesiden</h3><div class="mk-cs">Hvad sker der, når de er landet (Google Analytics)</div></div><span class="mk-sp"></span>'+dev+'</div>'+web+'</div>';
  var mo=S.month,notes='<div class="mk-rn"><button type="button" class="mk-btn sec" data-rnotes aria-expanded="'+(DF.notes?'true':'false')+'">'+(DF.notes?'Skjul':'Vis')+' noter og handlinger for '+mName(mo)+'</button></div>'+(DF.notes?vReportOld():'');
  return nTop('one')+funnel+'<div class="mk-n2 '+(ad?'eq':'one')+'">'+ad+site+'</div>'+notes+(DF.notes?'':foot());}
function convOfCh(ch,key){return withCh(ch,function(){return convOf(key);});}
function hov(e){var z=e.target&&e.target.closest?e.target.closest('.mk-lw i[data-hi]'):null,card=S.root&&S.root.querySelector('.mk-ng2');if(!card)return;
  var tt=card.querySelector('.mk-tt');if(!tt)return;
  if(!z||!DG){if(e.type==='mouseout'||!z){card.querySelectorAll('.mk-lw').forEach(function(w){w.classList.remove('hv');});tt.hidden=true;}return;}
  var i=+z.dataset.hi,L=DG.labels[i],rows='';
  card.querySelectorAll('.mk-lw').forEach(function(w){var ser=DG[w.dataset.lw],H=+w.dataset.h,mx=+w.dataset.mx,pt=+w.dataset.pt,ph=+w.dataset.ph,n=DG.labels.length,x=(+w.dataset.pl)+(+w.dataset.pw)*(n>1?i/(n-1):0.5);
    w.classList.add('hv');w.querySelector('.hl').style.left=x+'%';
    w.querySelectorAll('u[data-hk]').forEach(function(u){var q=ser[+u.dataset.hk],v=q.d[i];if(v==null){u.style.display='none';return;}u.style.display='';u.style.left=x+'%';u.style.top=(pt+ph-ph*v/mx)+'px';});});
  DG.a.concat(DG.b).forEach(function(q){var v=q.d[i];rows+='<div><i style="background:'+q.c+'"></i><span>'+q.n+'</span><b>'+(v==null?'–':nf(v)+(q.u||''))+'</b></div>';});
  tt.innerHTML='<small>'+esc(L.full)+'</small>'+rows;tt.hidden=false;
  var cr=card.querySelector('.ch').getBoundingClientRect(),zr=z.getBoundingClientRect(),cx=zr.left+zr.width/2-cr.left,right=cx>cr.width*0.62;
  tt.style.left=right?'':(cx+16)+'px';tt.style.right=right?(cr.width-cx+16)+'px':'';}

// ── Render / hændelser ─────────────────────────────────────────────────
function render(){
  var h=S.root;if(!h)return;
  if(S.err){h.innerHTML='<div class="mk"><div class="mk-card"><div class="mk-empty">'+esc(S.err)+'</div></div></div>';return;}
  if(!S.data){h.innerHTML='<div class="mk"><div class="mk-card"><div class="mk-empty">Henter tal…</div></div></div>';return;}
  if(newPage()&&!S.data.period){h.innerHTML='<div class="mk"><div class="mk-card"><div class="mk-empty">Henter tal…</div></div></div>';return;}
  var v=S.page==='mkt-kamp'?vCamp():S.page==='mkt-rapport'?vRep():S.page==='mkt-setup'?vSetup():vDash();
  h.innerHTML='<div class="mk">'+v+'</div>';
  // Datovælgeren må aldrig stikke ud over filterbåndet (knappen kan stå både til højre og, efter linjeskift, til venstre)
  var dp=h.querySelector('.mk-dp'),bx=dp&&dp.closest('.mk-nf');
  if(dp&&bx){var r=dp.getBoundingClientRect(),b=bx.getBoundingClientRect();
    if(r.left<b.left){dp.style.right='auto';dp.style.left='0';r=dp.getBoundingClientRect();}
    if(r.right>b.right)dp.style.left=((parseFloat(dp.style.left)||0)+(b.right-r.right))+'px';}
}
async function load(){
  try{S.err=null;if(newPage()&&!S.range){var r0=preset('last7');S.range={from:r0.from,to:r0.to,preset:'last7'};}
    var d=await api('/api/mkt/data?month='+encodeURIComponent(S.range&&newPage()?S.range.to.slice(0,7):S.month)+(S.range&&newPage()?'&from='+S.range.from+'&to='+S.range.to+'&series=1':''));S.data=d;S.month=d.month;if(S.range&&!d.period)S.range=null;
    if(S.company!=='all'&&!d.companies.some(function(c){return String(c.id)===String(S.company);}))S.company='all';}
  catch(e){S.err=e.message;}
  render();
  if(S.page==='mkt-setup'&&S.data&&S.data.caps.admin&&!S.err)loadConn();
}
function ask(m){return window.gmConfirm?window.gmConfirm(m):Promise.resolve(window.confirm(m));}
function findNote(id){return S.data.notes.find(function(n){return String(n.id)===String(id);});}
function findStat(id){return S.data.stats.find(function(s){return String(s.id)===String(id);});}
async function click(e){
  if(DF.pop&&!e.target.closest('.mk-dp,[data-dbtn]')){DF.pop=false;DF.a=DF.b=null;render();return;}
  if(DF.ppop&&!e.target.closest('.mk-pp,[data-padd]')){DF.ppop=false;render();if(!e.target.closest('[data-dbtn]'))return;}
  var t=e.target.closest('[data-padd],[data-dbtn],[data-dtab],[data-dq],[data-dcal],[data-dday],[data-dgo],[data-dch],[data-dmet],[data-rch],[data-rdev],[data-rnotes],[data-aper],[data-ach],[data-acgo],[data-aview],[data-avdel],[data-avsave],[data-areset],[data-anall],[data-parts],[data-sedit],[data-cvx],[data-cvall],[data-cvlay],[data-drill],[data-papply],[data-pclear],[data-co],[data-mstep],[data-nadd],[data-nedit],[data-ndel],[data-sadd],[data-sedit],[data-sdel],[data-imp],[data-msave],[data-gconnect],[data-gdisc],[data-copts],[data-csync],[data-csave]');if(!t||!S.root.contains(t))return;
  var ds=t.dataset;
  try{
    if(ds.padd!==undefined){DF.ppop=!DF.ppop;DF.pop=false;render();return;}
    if(ds.dbtn!==undefined){DF.ppop=false;DF.pop=!DF.pop;DF.a=DF.b=null;DF.cal=null;var pk=S.range.preset||'';DF.tab=pk.indexOf('m:')===0||pk==='this_month'||pk==='last_month'?'month':pk.indexOf('q:')===0?'quarter':pk==='custom'||pk==='last30'||pk==='last90'||pk==='this_year'?'range':'week';render();return;}
    if(ds.dtab){DF.tab=ds.dtab;render();return;}
    if(ds.dq){var pr=pRange(ds.dq);await setRange(pr.from,pr.to,ds.dq);return;}
    if(ds.dcal){var cm0=DF.cal||mShift((DF.a?(DF.b||DF.a):S.range.to).slice(0,7),-1);DF.cal=mShift(cm0,+ds.dcal);render();return;}
    if(ds.dday){if(!DF.cal)DF.cal=mShift((DF.a?(DF.b||DF.a):S.range.to).slice(0,7),-1);if(!DF.a||DF.b){DF.a=ds.dday;DF.b=null;}else if(ds.dday<DF.a){DF.b=DF.a;DF.a=ds.dday;}else DF.b=ds.dday;DF.tab='range';render();return;}
    if(ds.dgo!==undefined){if(DF.a)await setRange(DF.a,DF.b||DF.a,'custom');else{DF.pop=false;render();}return;}
    if(ds.dch!==undefined){if(!ds.dch)DF.ch={};else if(DF.ch[ds.dch])delete DF.ch[ds.dch];else DF.ch[ds.dch]=1;DF.ppop=false;render();return;}
    if(ds.dmet){if(DF.met[ds.dmet])delete DF.met[ds.dmet];else DF.met[ds.dmet]=1;try{localStorage.setItem('gm_mkt_met',JSON.stringify(DF.met));}catch(x){}render();var el2=S.root.querySelector('[data-dmet="'+ds.dmet+'"]');if(el2)el2.focus({preventScroll:true});return;}
    if(ds.rch){DF.rch=ds.rch;DF.ppop=false;render();return;}
    if(ds.rdev!==undefined){DF.dev=ds.rdev;render();return;}
    if(ds.rnotes!==undefined){DF.notes=!DF.notes;render();return;}
    if(ds.aper){afSetPer(ds.aper);await load();return;}
    if(ds.ach!==undefined){if(!ds.ach)AF.ch={};else if(AF.ch[ds.ach])delete AF.ch[ds.ach];else AF.ch[ds.ach]=1;render();return;}
    if(ds.acgo!==undefined){var cf=S.root.querySelector('[data-acf]').value,cto=S.root.querySelector('[data-act]').value;if(!cf||!cto)return toast('Vælg både fra og til',1);if(cf>cto){var sw=cf;cf=cto;cto=sw;}afFix();
      if(cto>=S.range.from)return toast('Sammenligningen skal ligge før den valgte periode',1);if(dDiff(cf,cto)>730)return toast('Vælg højst to år ad gangen',1);AF.cfrom=cf;AF.cto=cto;await load();return;}
    if(ds.aview!==undefined){var vv=afViews()[+ds.aview];if(vv){afApply(vv);await load();}return;}
    if(ds.avdel!==undefined){var vl=afViews();vl.splice(+ds.avdel,1);afStore(vl);render();return;}
    if(ds.avsave!==undefined){viewDlg();return;}
    if(ds.areset!==undefined){var had=AF.ptype||AF.lstatus||AF.cmp!=='prev';AF.ch={};AF.ptype='';AF.lstatus='';AF.cmp='prev';AF.cfrom='';AF.cto='';if(had)await load();else render();return;}
    if(ds.anall){anPanel();return;}
    if(ds.parts)await partsOpen(ds.parts,!!ds.an);
    else if(ds.sedit)statDlg(findStat(ds.sedit));
    else if(ds.cvx){var was=CV.q||CV.only!=='all'?CVX[ds.cvx]!==false:(CV.allOpen?CVX[ds.cvx]!==false:CVX[ds.cvx]===true);CVX[ds.cvx]=!was;render();var el=[].filter.call(S.root.querySelectorAll('[data-cvx]'),function(x){return x.dataset.cvx===ds.cvx;})[0];if(el)el.focus({preventScroll:true});}
    else if(ds.cvall!==undefined){CV.allOpen=!CV.allOpen;CVX={};render();}
    else if(ds.cvlay){CV.lay=ds.cvlay;try{localStorage.setItem('gm_mkt_camp_lay',CV.lay);}catch(x){}render();}
    else if(ds.drill){var dd=ds.bfrom?{from:ds.bfrom,to:ds.bto}:curDates();await drill(ds.drill,ds.ch||'',dd,(S.company==='all'?'':coList()[0].short+' · ')+(ds.bfrom?(ds.bfrom===ds.bto?dShort(ds.bfrom,1):(rng()?rLabel(ds.bfrom,ds.bto):mName(ds.bfrom.slice(0,7)))):CN()));}
    else if(ds.papply!==undefined){var f=S.root.querySelector('[data-pfrom]').value,o=S.root.querySelector('[data-pto]').value;if(!f||!o)return toast('Vælg både fra og til',1);if(f>o){var x=f;f=o;o=x;}if(o>today())o=today();if(f>o)f=o;if(dDiff(f,o)>730)return toast('Vælg højst to år ad gangen',1);S.range={from:f,to:o,preset:'custom'};await load();}
    else if(ds.pclear!==undefined){S.range=null;await load();}
    else if(ds.co!==undefined){S.company=ds.co;render();}
    else if(ds.mstep){if(rng()){var n=dDiff(S.range.from,S.range.to)+1,k=+ds.mstep*n,nt=dAdd(S.range.to,k);if(nt>today())k-=dDiff(today(),nt);S.range={from:dAdd(S.range.from,k),to:dAdd(S.range.to,k),preset:'custom'};}else{S.range=null;S.month=mShift(S.month,+ds.mstep);}await load();}
    else if(ds.nadd)noteDlg(null,ds.nadd,ds.nmonth);
    else if(ds.nedit)noteDlg(findNote(ds.nedit));
    else if(ds.ndel){if(!await ask('Slet punktet?'))return;await api('/api/mkt/notes/'+ds.ndel,{method:'DELETE'});await load();}
    else if(ds.sadd!==undefined)statDlg();
    else if(ds.sdel){if(!await ask('Slet rækken?'))return;await api('/api/mkt/stats/'+ds.sdel,{method:'DELETE'});await load();}
    else if(ds.imp!==undefined)importDlg();
    else if(ds.gconnect!==undefined){await api('/api/mkt/connections',{method:'PUT',body:connBody()});var u=await api('/api/mkt/google-auth-url');location.href=u.url;}
    else if(ds.gdisc!==undefined){if(!await ask('Fjern forbindelsen til Google?'))return;await api('/api/mkt/google-disconnect',{method:'POST',body:{}});await load();}
    else if(ds.csave!==undefined){await api('/api/mkt/connections',{method:'PUT',body:connBody()});toast('Koblinger gemt');await load();}
    else if(ds.copts!==undefined){t.disabled=true;await api('/api/mkt/connections',{method:'PUT',body:connBody()});S.conn=await api('/api/mkt/connections');S.opts=await api('/api/mkt/options');render();}
    else if(ds.csync!==undefined){t.disabled=true;t.textContent='Henter…';await api('/api/mkt/connections',{method:'PUT',body:connBody()});var r=await api('/api/mkt/sync',{method:'POST',body:{month:S.month}});var bad=r.results.filter(function(x){return !x.ok;}).length;
      toast(r.results.length?(r.results.length-bad)+' af '+r.results.length+' hentninger lykkedes':'Ingen konti er valgt endnu',bad>0||!r.results.length);await load();}
    else if(ds.msave!==undefined){var ins=S.root.querySelectorAll('[data-margin]');for(var i=0;i<ins.length;i++)await api('/api/mkt/companies/'+ins[i].dataset.margin,{method:'PUT',body:{margin_pct:ins[i].value}});toast('Gemt');await load();}
  }catch(err){toast(err.message,1);if(ds.csync!==undefined||ds.copts!==undefined)load();}
}
async function change(e){
  var t=e.target;if(!S.root||!S.root.contains(t))return;
  try{
    if(t.matches('[data-msel]')){if(t.value.indexOf('p:')===0){var k=t.value.slice(2),r=preset(k);S.range={from:r.from,to:r.to,preset:k};}else{S.range=null;S.month=t.value;}await load();}
    else if(t.matches('[data-cosel]')){S.company=t.value;render();}
    else if(t.matches('[data-acmp]')){AF.cmp=t.value;if(AF.cmp==='custom'&&!afCmp()){afFix();render();}else await load();}
    else if(t.matches('[data-apt]')){AF.ptype=t.value;await load();}
    else if(t.matches('[data-ast]')){AF.lstatus=t.value;await load();}
    else if(t.matches('[data-asort]')){AF.sort=t.value;render();}
    else if(t.matches('[data-cvonly]')){CV.only=t.value;render();}
    else if(t.matches('[data-cvsort]')){CV.sort=t.value;render();}
    else if(t.matches('[data-done]')){await api('/api/mkt/notes/'+t.dataset.done+'/done',{method:'POST',body:{done:t.checked}});var n=findNote(t.dataset.done);if(n)n.done=t.checked;render();}
  }catch(err){toast(err.message,1);}
}
var bound=false;
window.MKT={_cv:CV,_render:function(){render();},open:function(root,page){injectCss();S.root=root;S.page=page||'mkt';
  if(!bound){bound=true;document.addEventListener('click',function(e){if(S.root&&!tclick(e))click(e);});document.addEventListener('input',function(e){var t=e.target;if(S.root&&t.matches&&t.matches('[data-cvq]')&&S.root.contains(t)){CV.q=t.value;clearTimeout(CV.tm);CV.tm=setTimeout(function(){var p=t.selectionStart;render();var n=S.root.querySelector('[data-cvq]');if(n){n.focus();try{n.setSelectionRange(p,p);}catch(x){}}},180);}});document.addEventListener('change',function(e){if(S.root)change(e);});document.addEventListener('mouseover',function(e){if(S.root)hov(e);});document.addEventListener('mouseout',function(e){if(S.root&&e.target&&e.target.closest&&e.target.closest('.mk-lw')&&!(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest('.mk-lw')))hov({type:'mouseout',target:document.body});});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&document.querySelector('.mk-side'))sideClose();else if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.matches&&e.target.matches('.mk-kpi.clk,.mk-cc[data-sedit],.mk-cr[data-sedit],[data-cvx],.mk-bi[data-parts],.mk-tc.clk,.mk-tc a[role=button],.mk-ac .clk,[data-dmet],.mk-ni .clk,.mk-np tr.clk,a.go[data-drill]')&&S.root&&S.root.contains(e.target)){e.preventDefault();e.target.click();}});}
  render();load();}};
})();
