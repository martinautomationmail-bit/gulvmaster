// v3.6.0 — FORSIDE 2.0 (#dashboard). Top fra design C (varm baggrund, hilsen +
// dagens tal, søgefelt med skygge, filterchips) og liste + kalender fra design B.
// Søgefeltet finder kunder mens man skriver; Enter på et spørgsmål (eller
// pil-knappen) sender det til den eksisterende AI (svaret vises i den gamle
// AI-chat, som flyttes ind under søgefeltet). Data: GET /api/home (home.js).
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p){var r=await fetch(p,{headers:{'Authorization':'Bearer '+tok()}});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||'Fejl');return d;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function kr(n){return n==null?'–':Math.round(n).toLocaleString('da-DK')+' kr';}
var ICON={
  ring:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  godkend:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 9h6M9 13h4"/>',
  folgop:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 13l2 2 3-4"/>',
  leads:'<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.7-3.6 3.3-5.5 6.5-5.5"/><path d="M17 14v6M14 17h6"/>',
  penge:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>',
  sager:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  up:'<path d="M12 19V5M6 11l6-6 6 6"/>'
};
function ico(k,s){return '<svg viewBox="0 0 24 24" width="'+(s||18)+'" height="'+(s||18)+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON[k]+'</svg>';}
var CAT={ring:{l:'Ring',bg:'#FFF1DF',c:'#B45309'},godkend:{l:'Godkend',bg:'#E3F2E8',c:'#1C7A3D'},folgop:{l:'Følg op',bg:'#E6F0FA',c:'#185FA5'},leads:{l:'Leads',bg:'#EEEDFE',c:'#534AB7'},penge:{l:'Penge',bg:'#FCEBEB',c:'#A32D2D'},sager:{l:'Sager',bg:'#F1EFE8',c:'#5F5E5A'}};
var ORDER=['ring','godkend','folgop','leads','penge','sager'];

var CSS=''+
'body.hm-page .app-content,body.hm-page .main{background:#FBFAF7!important}#page-dashboard.hm-on{padding:96px 12px 48px}#page-dashboard.hm-on>.page-head,#page-dashboard.hm-on>.dash-ai-shell{display:none!important}'+
'#page-dashboard.hm-on>.page-head{display:none}'+
'.hm{max-width:1120px;margin:0 auto;font-family:"DM Sans",system-ui,sans-serif;color:#13211A}'+
'.hm-top{display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;max-width:760px;margin:0 auto 22px}'+
'.hm-hi{font-size:34px;font-weight:600;letter-spacing:-.015em;line-height:1.15}.hm-date{font-size:14.5px;color:#6B7C6F;margin-top:5px}'+
'.hm-stats{display:flex;gap:0;background:#fff;border:1px solid #E7EAE5;border-radius:999px;padding:6px 8px}.hm-stats div{font-size:13px;color:#6B7C6F;padding:2px 16px;border-left:1px solid #EEF1EE;white-space:nowrap}.hm-stats div:first-child{border-left:0}.hm-stats b{font-size:15px;font-weight:700;color:#13211A;margin-right:5px}'+
'.hm-sbw{position:relative;max-width:760px;margin:0 auto 18px}'+
'.hm-sb{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #E2E7E2;border-radius:18px;padding:10px 10px 10px 18px;box-shadow:0 22px 48px -16px rgba(0,53,9,.30),0 4px 14px rgba(0,0,0,.06);transition:box-shadow .2s}'+
'.hm-sb:focus-within{box-shadow:0 26px 56px -14px rgba(0,53,9,.38),0 0 0 3px rgba(0,53,9,.10)}'+
'.hm-sb svg.sp{color:#003509;flex:none}'+
'.hm-sb input{flex:1;border:0;outline:0;font:16px "DM Sans",system-ui,sans-serif;color:#13211A;background:transparent;padding:10px 0;min-width:0}'+
'.hm-go{width:42px;height:42px;border-radius:50%;border:0;background:#003509;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}.hm-go:hover{background:#0B4A17}'+
'.hm-dd{position:absolute;left:0;right:0;top:calc(100% + 8px);background:#fff;border:1px solid #E2E7E2;border-radius:14px;box-shadow:0 18px 40px rgba(0,0,0,.12);padding:6px;z-index:50;display:none}'+
'.hm-dd.on{display:block}.hm-dd .r{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;cursor:pointer}.hm-dd .r.on,.hm-dd .r:hover{background:#EEF5F0}'+
'.hm-dd .av{width:32px;height:32px;border-radius:9px;background:#EEF5F0;color:#003509;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex:none}'+
'.hm-dd .n{font-weight:600;font-size:14px}.hm-dd .m{font-size:12px;color:#6B7C6F}.hm-dd .ch{margin-left:auto;font-size:11px;color:#3D5A44;white-space:nowrap}'+
'.hm-dd .hint{font-size:11.5px;color:#8A9A8E;padding:7px 10px 4px;border-top:1px solid #EEF2EF;margin-top:4px}'+
'.hm-sug{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin:-4px auto 20px;max-width:760px}'+
'.hm-sug button{font:500 12.5px "DM Sans";border:1px solid #E2E7E2;background:#fff;border-radius:999px;padding:6px 12px;color:#33443A;cursor:pointer}.hm-sug button:hover{border-color:#003509;color:#003509}'+
'.hm-ai{max-width:760px;margin:0 auto 24px;display:none;background:#fff;border:1px solid #E7EAE5;border-radius:16px;padding:6px 18px 12px}.hm-ai.on{display:block}'+
'.hm-aq{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px;color:#13211A;padding:12px 0 6px}.hm-aq svg{color:#003509;flex:none}'+
'.hm-aa{font-size:14.5px;line-height:1.6;color:#2B3A2F;white-space:pre-wrap;padding:0 0 12px;border-bottom:1px solid #F0F2EF}.hm-ai .hm-turn:last-of-type .hm-aa{border-bottom:0}'+
'.hm-ad{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.hm-ad span{font-size:12.5px;background:#F4F7F5;border-radius:8px;padding:5px 10px;color:#33443A}.hm-ad span b{color:#13211A}'+
'.hm-ad table{font-size:12.5px;border-collapse:collapse;background:#F9FAF8;border-radius:8px;overflow:hidden}.hm-ad td{padding:4px 10px;border-top:1px solid #EEF1EE}.hm-ad td:last-child{text-align:right;font-weight:600}'+
'.hm-dots{display:inline-flex;gap:4px;padding:6px 0 14px}.hm-dots i{width:7px;height:7px;border-radius:50%;background:#9AB0A0;animation:hmb 1s infinite}.hm-dots i:nth-child(2){animation-delay:.15s}.hm-dots i:nth-child(3){animation-delay:.3s}@keyframes hmb{0%,80%,100%{opacity:.3}40%{opacity:1}}'+
'.hm-af{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#8A9A8E;padding-top:6px}.hm-af button{border:0;background:none;color:#5E6E62;font:600 12.5px "DM Sans";cursor:pointer;padding:4px 6px}.hm-af button:hover{color:#003509}'+
'.hm-ai .hm-aih{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#6B7C6F;margin-bottom:6px}.hm-ai .hm-aih button{border:0;background:none;color:#6B7C6F;cursor:pointer;font:600 12.5px "DM Sans"}'+
'.hm-chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px}'+
'.hm-chip{font:600 13px "DM Sans";border-radius:999px;padding:7px 13px;background:#fff;border:1px solid #E2E7E2;color:#33443A;cursor:pointer;white-space:nowrap}.hm-chip span{color:#8A9A8E;margin-left:4px;font-weight:500}'+
'.hm-chip.on{background:#13211A;border-color:#13211A;color:#fff}.hm-chip.on span{color:#B8C7BC}'+
'.hm-chips{justify-content:center}.hm-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:start}'+
'.hm-card{background:#fff;border:1px solid #E7EAE5;border-radius:16px;overflow:hidden}'+
'.hm-ch{display:flex;justify-content:space-between;align-items:center;padding:14px 16px 10px;font-weight:600;font-size:15px}.hm-ch span{font-size:12.5px;color:#8A9A8E;font-weight:500}'+
'.hm-row{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 16px;border-top:1px solid #F0F2EF;cursor:pointer}.hm-row:hover{background:#FAFBF9}'+
'.hm-ic{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center}'+
'.hm-t{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hm-s{font-size:12.5px;color:#6B7C6F;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.hm-flag{display:inline-block;font-size:10.5px;font-weight:700;border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:1px;background:#FFE2BD;color:#7A3E00}'+
'.hm-b{font:600 12.5px "DM Sans";border-radius:999px;padding:7px 14px;border:1px solid #CFD8D1;background:#fff;color:#13211A;cursor:pointer;white-space:nowrap}.hm-b.p{background:#13211A;border-color:#13211A;color:#fff}'+
'.hm-empty{padding:30px 16px;text-align:center;color:#6B7C6F;font-size:14px}.hm-empty b{display:block;color:#13211A;font-size:16px;margin-bottom:3px}'+
'.hm-cal{padding:2px 16px 12px}.hm-ev{display:grid;grid-template-columns:48px minmax(0,1fr);gap:10px;padding:9px 0;border-top:1px solid #F0F2EF}.hm-ev:first-child{border-top:0}'+
'.hm-ev .tm{font-size:12.5px;color:#6B7C6F;padding-top:1px}.hm-ev .jb{font-weight:600;font-size:13.5px;display:flex;align-items:center;gap:6px}.hm-ev .jb i{width:7px;height:7px;border-radius:50%;flex:none}'+
'.hm-ev .tk{font-size:12px;color:#6B7C6F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hm-ev .wk{font-size:11.5px;color:#3D5A44;margin-top:2px}'+
'.hm-kpis{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.hm-k{background:#fff;border:1px solid #E7EAE5;border-radius:14px;padding:12px 14px}.hm-k div{font-size:12px;color:#6B7C6F}.hm-k b{font-size:19px;font-weight:600}'+
'.hm-more{font-size:12.5px;color:#003509;font-weight:600;padding:8px 16px 14px;cursor:pointer}'+
'#hm-list{overflow:visible}#hm-list .hm-row:last-child{border-radius:0 0 16px 16px}.hm-row{position:relative}.hm-fb{display:inline-flex;align-items:center;gap:5px}.hm-fb svg{transition:transform .15s}.hm-fb.open svg{transform:rotate(180deg)}'+
'.hm-fm{position:absolute;right:14px;top:calc(100% - 6px);z-index:40;background:#fff;border:1px solid #DDE3DE;border-radius:12px;box-shadow:0 18px 40px rgba(0,0,0,.14);min-width:270px;padding:5px;animation:hmIn .14s ease-out;cursor:default}'+
'@keyframes hmIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}'+
'.hm-fm button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;text-align:left;padding:9px 10px;border-radius:8px;font:500 13.5px "DM Sans";color:#13211A;cursor:pointer}.hm-fm button:hover{background:#F3F6F4}'+
'.hm-fm button i{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex:none;font-style:normal}.hm-fm button small{display:block;font-size:11.5px;color:#7A8A7E;font-weight:400}'+
'.hm-fm .dt{display:flex;gap:6px;padding:4px 10px 8px 46px}.hm-fm .dt input{flex:1;border:1px solid #DDE3DE;border-radius:8px;padding:6px 8px;font:13px "DM Sans"}.hm-fm .dt button{width:auto;background:#13211A;color:#fff;padding:6px 12px;justify-content:center}.hm-fm .dt button:hover{background:#0B4A17}'+
'.hm-fm hr{border:0;border-top:1px solid #EEF1EE;margin:4px 6px}.hm-fm .err{color:#A32D2D;font-size:12px;padding:2px 10px 6px 46px}'+
'.hm-row.done{background:#F1F8EC;cursor:default;animation:hmDone .35s ease-out}.hm-row.done .hm-t{color:#27500A}.hm-row.done .hm-s{color:#3B6D11}.hm-row.done.lost{background:#FBF1F1}.hm-row.done.lost .hm-t,.hm-row.done.lost .hm-s{color:#8A2B2B}'+
'@keyframes hmDone{0%{background:#fff}40%{background:#DCEFCF}100%{}}'+
'.hm-ck{width:38px;height:38px;border-radius:50%;background:#3B6D11;color:#fff;display:flex;align-items:center;justify-content:center;animation:hmPop .4s cubic-bezier(.2,1.6,.4,1)}.hm-row.lost .hm-ck{background:#A32D2D}'+
'@keyframes hmPop{0%{transform:scale(.3)}100%{transform:scale(1)}}'+
'.hm-prog{display:flex;align-items:center;gap:10px;padding:0 16px 12px}.hm-prog .bar{flex:1;height:6px;border-radius:9px;background:#EEF1EE;overflow:hidden}.hm-prog .bar div{height:100%;background:#3B6D11;border-radius:9px;transition:width .5s ease}.hm-prog span{font-size:12px;color:#6B7C6F;white-space:nowrap}'+
'@media(max-width:900px){#page-dashboard.hm-on{padding:24px 2px 30px}.hm-stats div{padding:2px 9px}.hm-grid{grid-template-columns:minmax(0,1fr)}.hm-hi{font-size:24px}.hm-top{align-items:flex-start}.hm-stats{gap:16px}}';

var S={root:null,data:null,f:'all',dd:[],ddi:-1,q:'',showAll:false,menu:null,menuErr:'',menuDate:false};
function greet(){var h=new Date().getHours();return h<5?'Godnat':h<10?'Godmorgen':h<12?'God formiddag':h<18?'God eftermiddag':'God aften';}
function dateLine(){var d=new Date();var s=d.toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long'});
  var t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));var dn=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-dn);var y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));var wk=Math.ceil(((t-y0)/86400000+1)/7);
  return s.charAt(0).toUpperCase()+s.slice(1)+' · uge '+wk;}
function first(n){return String(n||'').trim().split(/\s+/)[0]||'';}

function shell(){
  S.root.innerHTML='<div class="hm"><div class="hm-top"><div><div class="hm-hi" id="hm-hi"></div><div class="hm-date">'+esc(dateLine())+'</div></div><div class="hm-stats" id="hm-stats"></div></div>'+
   '<div class="hm-sbw"><div class="hm-sb">'+ico('spark',22).replace('<svg','<svg class="sp"')+'<input id="hm-q" autocomplete="off" placeholder="Søg en kunde, eller spørg AI om Gulv Master…"><button class="hm-go" id="hm-go" title="Spørg AI" aria-label="Spørg AI">'+ico('up',20)+'</button></div><div class="hm-dd" id="hm-dd"></div></div>'+
   '<div class="hm-sug"><button>Hvor mange leads fik vi i '+esc(new Date(new Date().getFullYear(),new Date().getMonth()-1,1).toLocaleDateString('da-DK',{month:'long'}))+', og hvor mange konverterede?</button><button>Fordel leads på kilde de sidste 3 måneder</button><button>Hvad har vi vundet i år pr. projekttype?</button></div>'+
   '<div class="hm-ai" id="hm-ai"></div>'+
   '<div class="hm-chips" id="hm-chips"></div><div class="hm-grid"><div class="hm-card" id="hm-list"></div><div><div class="hm-card" id="hm-cal"></div><div class="hm-kpis" id="hm-kpis"></div></div></div></div>';
  // flyt den eksisterende AI-chat ind under søgefeltet
  bindSearch();
  S.root.querySelectorAll('.hm-sug button').forEach(function(b){b.onclick=function(){ask(b.textContent);};});
}
function render(){
  var d=S.data;if(!d)return;
  document.getElementById('hm-hi').textContent=greet()+', '+first(d.name);
  document.getElementById('hm-stats').innerHTML='<div><b>'+d.stats.waiting+'</b>venter på dig</div><div><b>'+d.stats.visits+'</b>besøg i dag</div><div><b>'+d.stats.jobs_today+'</b>'+(d.stats.jobs_today===1?'sag':'sager')+' i dag</div>';
  var counts={};d.items.forEach(function(x){counts[x.cat]=(counts[x.cat]||0)+1;});
  if(S.f!=='all'&&!counts[S.f])S.f='all';
  document.getElementById('hm-chips').innerHTML='<button class="hm-chip'+(S.f==='all'?' on':'')+'" data-f="all">Alle<span>'+d.items.length+'</span></button>'+
    ORDER.filter(function(k){return counts[k];}).map(function(k){return '<button class="hm-chip'+(S.f===k?' on':'')+'" data-f="'+k+'">'+CAT[k].l+'<span>'+counts[k]+'</span></button>';}).join('');
  var list=d.items.filter(function(x){return S.f==='all'||x.cat===S.f;});
  var LIM=8,shown=S.showAll?list:list.slice(0,LIM);
  document.getElementById('hm-list').innerHTML='<div class="hm-ch">Venter på dig<span>'+list.length+'</span></div>'+
    progHtml(d)+
    (list.length?shown.map(function(x,i){var c=CAT[x.cat],ix=d.items.indexOf(x);
      if(x._done){var dn=x._done;return '<div class="hm-row done'+(dn.kind==='lost'?' lost':'')+'" data-i="'+ix+'"><span class="hm-ck">'+(dn.kind==='lost'?'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>':'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>')+'</span><div style="min-width:0"><div class="hm-t">'+esc(x.title)+' · '+esc(dn.label.toLowerCase())+'</div><div class="hm-s">'+esc(dn.until?'Vises igen '+dkd(dn.until)+', hvis kunden stadig ikke har svaret':'Tilbuddet er sat som afvist')+(dn.activity_id?' · logget på handlen':'')+'</div></div><button class="hm-b" data-undo="'+ix+'">Fortryd</button></div>';}
      var btn=x.followup?'<button class="hm-b p hm-fb'+(S.menu===ix?' open':'')+'" data-fu="'+ix+'">Følg op<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button>'
        :'<button class="hm-b'+(x.cat==='ring'&&i===0?' p':'')+'">'+esc(x.button||'Åbn')+'</button>';
      return '<div class="hm-row" data-i="'+ix+'"><span class="hm-ic" style="background:'+c.bg+';color:'+c.c+'">'+ico(x.cat)+'</span><div style="min-width:0"><div class="hm-t">'+esc(x.title)+(x.flag?'<span class="hm-flag">'+esc(x.flag)+'</span>':'')+'</div><div class="hm-s">'+esc(x.sub||'')+'</div></div>'+btn+(S.menu===ix?menuHtml(ix):'')+'</div>';}).join('')
      +(list.length>LIM?'<div class="hm-more" id="hm-more">'+(S.showAll?'Vis færre':'Vis alle '+list.length)+'</div>':'')
     :'<div class="hm-empty"><b>Alt er klaret</b>Der er ikke noget, der venter på dig lige nu.</div>');
  var cal=d.today_list||[];
  document.getElementById('hm-cal').innerHTML='<div class="hm-ch">I dag<span>'+(cal.length?cal.length+(cal.length===1?' sag':' sager'):'')+'</span></div><div class="hm-cal">'+
    (cal.length?cal.map(function(e){return '<div class="hm-ev"><div class="tm">'+(e.time?esc(e.time.slice(0,5)):'Hele dagen')+'</div><div style="min-width:0"><div class="jb"><i style="background:'+(e.visit?'#378ADD':'#003509')+'"></i>'+esc(e.job)+'</div><div class="tk">'+esc(e.visit?'Kundebesøg':e.task)+'</div>'+(e.workers.length?'<div class="wk">'+esc(e.workers.join(', '))+'</div>':'')+'</div></div>';}).join('')+(d.today_more?'<div class="hm-ev"><div></div><div class="tk">+ '+d.today_more+' mere i dagsplanen</div></div>':'')
     :'<div class="hm-empty" style="padding:18px 0">Intet planlagt i dag.</div>')+'</div><div class="hm-more" id="hm-plan">Åbn dagsplanen →</div>';
  var mon=new Date().toLocaleDateString('da-DK',{month:'long'});
  document.getElementById('hm-kpis').innerHTML=(d.kpi.won_month!=null?'<div class="hm-k"><div>Vundet i '+esc(mon)+'</div><b>'+kr(d.kpi.won_month)+'</b></div>':'')+(d.kpi.owed!=null?'<div class="hm-k"><div>Udestående</div><b>'+kr(d.kpi.owed)+'</b></div>':'');
  S.root.querySelectorAll('[data-f]').forEach(function(b){b.onclick=function(){S.f=b.dataset.f;S.showAll=false;render();};});
  S.root.querySelectorAll('.hm-row').forEach(function(r){r.onclick=function(e){if(r.classList.contains('done')||e.target.closest('.hm-fm'))return;if(S.menu!=null){S.menu=null;render();return;}go(d.items[Number(r.dataset.i)].action);};});
  S.root.querySelectorAll('[data-fu]').forEach(function(b){b.onclick=function(e){e.stopPropagation();var ix=Number(b.dataset.fu);S.menu=S.menu===ix?null:ix;S.menuErr='';S.menuDate=false;render();};});
  S.root.querySelectorAll('[data-undo]').forEach(function(b){b.onclick=function(e){e.stopPropagation();undoFu(Number(b.dataset.undo));};});
  S.root.querySelectorAll('[data-k]').forEach(function(b){b.onclick=function(e){e.stopPropagation();var k=b.dataset.k;if(k==='later'&&!S.menuDate){S.menuDate=true;render();var di=document.getElementById('hm-fdate');if(di)di.focus();return;}if(k==='later'){var v=(document.getElementById('hm-fdate')||{}).value;if(!v){S.menuErr='Vælg en dato';render();return;}doFu(S.menu,k,v);}else doFu(S.menu,k);};});
  var mo=document.getElementById('hm-more');if(mo)mo.onclick=function(){S.showAll=!S.showAll;render();};
  document.getElementById('hm-plan').onclick=function(){go({type:'page',page:'plan'});};
}
function dkd(iso){var p=String(iso).slice(0,10).split('-');var m=['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'];return Number(p[2])+'. '+m[Number(p[1])-1];}
function inDays(n){var t=new Date();t.setDate(t.getDate()+n);return t.toLocaleDateString('sv-SE');}
function menuHtml(ix){
  var o=function(k,ic,bg,c,t,sm){return '<button data-k="'+k+'"><i style="background:'+bg+';color:'+c+'">'+ic+'</i><span>'+t+'<small>'+sm+'</small></span></button>';};
  var ph='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';
  var ml='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
  var cl='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  var xx='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  return '<div class="hm-fm">'+o('ring',ph,'#E6F0FA','#185FA5','Ringet','Vis igen om 5 dage')+o('mail',ml,'#E6F0FA','#185FA5','Mailet','Vis igen om 5 dage')+
    o('later',cl,'#FFF1DF','#B45309','Kunden vender tilbage','Vælg hvornår den skal vises igen')+
    (S.menuDate?'<div class="dt"><input type="date" id="hm-fdate" min="'+inDays(1)+'" value="'+inDays(14)+'"><button data-k="later">Gem</button></div>':'')+
    (S.menuErr?'<div class="err">'+esc(S.menuErr)+'</div>':'')+
    '<hr>'+o('lost',xx,'#FCEBEB','#A32D2D','Ikke interesseret','Sætter tilbuddet som afvist')+'</div>';
}
function progHtml(d){
  var open=d.items.filter(function(x){return x.followup&&!x._done;}).length;var done=d.followup_done_today||0;
  if(!(S.f==='folgop'||S.f==='all')||(open+done)===0||(S.f==='all'&&!d.items.some(function(x){return x.followup;})&&!done))return '';
  var pct=Math.round(done/(open+done)*100);
  return '<div class="hm-prog"><div class="bar"><div style="width:'+pct+'%"></div></div><span>'+(open===0?'Alle tilbud er fulgt op i dag':done+' af '+(open+done)+' tilbud fulgt op i dag')+'</span></div>';
}
async function doFu(ix,kind,date){
  var x=S.data.items[ix];if(!x)return;
  try{var r=await fetch('/api/home/followup/'+x.followup,{method:'POST',headers:{'Authorization':'Bearer '+tok(),'Content-Type':'application/json'},body:JSON.stringify({kind:kind,date:date||null})});
    var j=null;try{j=await r.json();}catch(e){}if(!r.ok)throw new Error((j&&j.error)||'Kunne ikke gemme');
    x._done=j;S.menu=null;S.data.followup_done_today=(S.data.followup_done_today||0)+1;render();
  }catch(e){S.menuErr=e.message;render();}
}
async function undoFu(ix){
  var x=S.data.items[ix];if(!x||!x._done)return;
  try{var r=await fetch('/api/home/followup/'+x.followup+'/undo',{method:'POST',headers:{'Authorization':'Bearer '+tok(),'Content-Type':'application/json'},body:JSON.stringify({activity_id:x._done.activity_id||null})});
    if(!r.ok){var j=null;try{j=await r.json();}catch(e){}throw new Error((j&&j.error)||'Kunne ikke fortryde');}
    delete x._done;S.data.followup_done_today=Math.max(0,(S.data.followup_done_today||0)-1);render();
  }catch(e){alert(e.message);}
}
document.addEventListener('click',function(e){if(S.menu!=null&&!e.target.closest('.hm-fm')&&!e.target.closest('[data-fu]')){S.menu=null;if(S.data)render();}});
function go(a){if(!a)return;
  if(a.type==='crmp'&&window.openCrmpDetail)window.openCrmpDetail(a.entity,Number(a.id));
  else if(a.type==='quote'&&window.openQuoteEditorSafe)window.openQuoteEditorSafe(Number(a.id));
  else if(a.type==='project'&&window.openProjectDetail)window.openProjectDetail(Number(a.id));
  else if(a.type==='customer'&&window.openCustomerDetail)window.openCustomerDetail(Number(a.id));
  else if(a.type==='page'){var l=document.querySelector('#app-sidebar a[href="#'+a.page+'"]');if(l)l.click();else location.hash='#'+a.page;}
}
var AI={msgs:[],busy:false,err:null};
function aiRender(){
  var box=document.getElementById('hm-ai');if(!box)return;
  if(!AI.msgs.length&&!AI.err){box.classList.remove('on');box.innerHTML='';return;}
  box.classList.add('on');
  var html='',turns=[];
  for(var i=0;i<AI.msgs.length;i++){var m=AI.msgs[i];if(m.role==='user')turns.push({q:m.content,a:null,data:null});else if(turns.length){turns[turns.length-1].a=m.content;turns[turns.length-1].data=m.data;}}
  html=turns.map(function(t,i){
    var data='';
    if(t.data&&t.data.length)data='<div class="hm-ad">'+t.data.map(function(d){
      if(d.result===null||typeof d.result!=='object')return '<span>'+esc(d.label)+': <b>'+esc(String(d.result))+'</b></span>';
      return '<table><tr><td colspan="2"><b>'+esc(d.label)+'</b></td></tr>'+Object.keys(d.result).slice(0,12).map(function(k){return '<tr><td>'+esc(k)+'</td><td>'+esc(String(d.result[k]))+'</td></tr>';}).join('')+'</table>';}).join('')+'</div>';
    var last=i===turns.length-1;
    return '<div class="hm-turn"><div class="hm-aq">'+ico('spark',16)+esc(t.q)+'</div>'+(t.a!=null?'<div class="hm-aa">'+esc(t.a)+'</div>'+data:(last&&AI.busy?'<div class="hm-dots"><i></i><i></i><i></i></div>':''))+'</div>';
  }).join('');
  if(AI.err)html+='<div class="hm-aa" style="color:#A32D2D">'+esc(AI.err)+'</div>';
  html+='<div class="hm-af"><span>Svar fra AI · bygger på jeres tal. Skriv et nyt spørgsmål i feltet ovenfor for at spørge videre.</span><span><button id="hm-aiclr">Ryd</button><button id="hm-aiclose">Skjul</button></span></div>';
  box.innerHTML=html;
  document.getElementById('hm-aiclr').onclick=function(){AI.msgs=[];AI.err=null;aiRender();};
  document.getElementById('hm-aiclose').onclick=function(){box.classList.remove('on');};
}
async function ask(text){text=String(text||'').trim();if(!text||AI.busy)return;
  closeDd();var q=document.getElementById('hm-q');q.value='';S.q='';
  AI.err=null;AI.msgs.push({role:'user',content:text});AI.busy=true;aiRender();
  try{
    var r=await fetch('/api/dashboard/ai-chat',{method:'POST',headers:{'Authorization':'Bearer '+tok(),'Content-Type':'application/json'},body:JSON.stringify({messages:AI.msgs.map(function(m){return {role:m.role,content:m.content};})})});
    var d=null;try{d=await r.json();}catch(e){}
    if(!r.ok||!d||d.error)throw new Error((d&&d.error)||'AI svarede ikke — prøv igen.');
    AI.msgs.push({role:'assistant',content:d.reply||'',data:d.data||null});
  }catch(e){AI.msgs.pop();AI.err=e.message;}
  AI.busy=false;aiRender();
  var box=document.getElementById('hm-ai');if(box&&box.getBoundingClientRect().bottom>window.innerHeight)box.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function closeDd(){var dd=document.getElementById('hm-dd');if(dd)dd.classList.remove('on');S.dd=[];S.ddi=-1;}
function looksLikeQuestion(t){return /\?\s*$/.test(t)||t.split(/\s+/).length>=4||/^(hvor|hvad|hvem|hvilke|hvilken|hvornår|hvorfor|vis|giv|sammenlign|fordel)\b/i.test(t);}
function bindSearch(){
  var inp=document.getElementById('hm-q'),dd=document.getElementById('hm-dd'),tm,seq=0;
  function paint(){
    if(!S.dd.length){dd.innerHTML=S.q.length>=2?'<div class="hint">Ingen kunder matcher. Tryk Enter for at spørge AI.</div>':'';dd.classList.toggle('on',S.q.length>=2);return;}
    dd.innerHTML=S.dd.map(function(c,i){var k=c.counts||{};var ch=[k.opportunities?k.opportunities+' handel'+(k.opportunities>1?'er':''):'',k.projects?k.projects+' projekt'+(k.projects>1?'er':''):'',k.quotes?k.quotes+' tilbud':''].filter(Boolean).join(' · ');
      return '<div class="r'+(i===S.ddi?' on':'')+'" data-c="'+i+'"><span class="av">'+esc(String(c.name||'?').split(/\s+/).map(function(w){return w[0];}).slice(0,2).join('').toUpperCase())+'</span><div style="min-width:0"><div class="n">'+esc(c.name)+'</div><div class="m">'+esc([c.phone,c.address].filter(Boolean).join(' · ')||c.email||'')+'</div></div><span class="ch">'+esc(ch)+'</span></div>';}).join('')+
      '<div class="hint">↑↓ vælg · Enter åbner kunden · pil-knappen spørger AI</div>';
    dd.classList.add('on');
    dd.querySelectorAll('[data-c]').forEach(function(r){r.onmousedown=function(e){e.preventDefault();var c=S.dd[Number(r.dataset.c)];closeDd();inp.value='';go({type:'customer',id:c.id});};});
  }
  inp.oninput=function(){S.q=inp.value.trim();clearTimeout(tm);if(S.q.length<2){S.dd=[];paint();return;}
    tm=setTimeout(async function(){var my=++seq;try{var r=await api('/api/search/customers?limit=6&q='+encodeURIComponent(S.q));if(my!==seq)return;S.dd=r.customers||[];S.ddi=looksLikeQuestion(S.q)?-1:(S.dd.length?0:-1);paint();}catch(e){}},180);};
  inp.onkeydown=function(e){
    if(e.key==='ArrowDown'&&S.dd.length){e.preventDefault();S.ddi=(S.ddi+1)%S.dd.length;paint();}
    else if(e.key==='ArrowUp'&&S.dd.length){e.preventDefault();S.ddi=(S.ddi-1+S.dd.length)%S.dd.length;paint();}
    else if(e.key==='Escape'){closeDd();}
    else if(e.key==='Enter'){e.preventDefault();if(S.ddi>=0&&S.dd[S.ddi]){var c=S.dd[S.ddi];closeDd();inp.value='';go({type:'customer',id:c.id});}else ask(inp.value);}
  };
  inp.onblur=function(){setTimeout(closeDd,150);};
  document.getElementById('hm-go').onclick=function(){ask(inp.value);};
}
async function load(){try{S.data=await api('/api/home');render();}catch(e){var l=document.getElementById('hm-list');if(l)l.innerHTML='<div class="hm-empty">Kunne ikke hente forsiden: '+esc(e.message)+'</div>';}}
function injectCss(){if(document.getElementById('hm-css'))return;var s=document.createElement('style');s.id='hm-css';s.textContent=CSS;document.head.appendChild(s);}
function pageFlag(){document.body.classList.toggle('hm-page',/^#?(dashboard)?$/.test(location.hash||'')&&!!document.querySelector('#page-dashboard.active'));}
window.addEventListener('hashchange',function(){setTimeout(pageFlag,30);});
window.HOME={open:function(){var sec=document.getElementById('page-dashboard');if(!sec)return;injectCss();sec.classList.add('hm-on');setTimeout(pageFlag,30);
  var host=sec.querySelector('.hm-host');if(!host){host=document.createElement('div');host.className='hm-host';sec.insertBefore(host,sec.firstChild);S.root=host;shell();}
  S.root=host;load();}};
})();
