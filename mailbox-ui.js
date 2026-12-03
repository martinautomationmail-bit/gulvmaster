/* Samtaler – fælles indbakke (nov. 2026). Hentes af admin.html og kaldes fra switchPage: window.MAILBOX.open(root).
   Alle mails til og fra kunden samlet i tråde; holdet kan tildele, lukke og skrive interne noter. Server: mailbox.js */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s);}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
var H=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
function tok(){return localStorage.getItem('gm_token')||'';}
function me(){try{return JSON.parse(localStorage.getItem('gm_user')||'null')||{};}catch(e){return {};}}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};var body=o.body;if(body&&typeof body!=='string'){body=JSON.stringify(body);h['Content-Type']='application/json';}
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:body});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||('Fejl '+r.status));return d;}
function toast(m){var t=document.createElement('div');t.className='mb-toast';t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},2600);}
var MON=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
function when(ms){var d=new Date(Number(ms)),n=new Date();if(d.toDateString()===n.toDateString())return d.toLocaleTimeString('da-DK',{hour:'2-digit',minute:'2-digit'});var y=new Date(n);y.setDate(n.getDate()-1);if(d.toDateString()===y.toDateString())return 'I går';if((n-d)<6*864e5)return ['søn','man','tir','ons','tor','fre','lør'][d.getDay()]+'.';return d.getDate()+'. '+MON[d.getMonth()]+(d.getFullYear()!==n.getFullYear()?' '+d.getFullYear():'');}
function full(ms){return new Date(Number(ms)).toLocaleString('da-DK',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});}
function ini(s){s=String(s||'?').replace(/[<>"]/g,'').trim();var p=s.split(/[\s@._-]+/).filter(Boolean);return ((p[0]||'?')[0]+((p[1]||'')[0]||'')).toUpperCase();}
var COLS=['#B2552A','#2C6A5C','#3B5BA5','#7A4E8C','#9A6B1F','#5B7F3A','#2E7DA6','#8A6D5A'];
function col(s){var h=0;s=String(s||'');for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return COLS[h%COLS.length];}

var CSS=''+
'.mb{display:flex;flex-direction:column;height:calc(100vh - 120px);min-height:560px;color:#241F1A;font-size:14px}'+
'.mb-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:0 0 12px}'+
'.mb-top h1{font-size:24px;margin:0 8px 0 0;letter-spacing:-.01em}'+
'.mb-q{flex:1 1 220px;max-width:380px;border:1px solid #E7E1D8;border-radius:999px;padding:9px 14px;font:inherit;background:#fff}'+
'.mb-seg{display:inline-flex;background:#F1EDE7;border-radius:999px;padding:3px;flex-wrap:wrap}.mb-seg button{border:0;background:none;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;color:#6B6259}.mb-seg button.on{background:#fff;color:#241F1A;font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.08)}.mb-seg i{font-style:normal;color:#8A8178;font-size:12px;margin-left:3px}'+
'.mb-btn{border:1px solid #241F1A;background:#241F1A;color:#fff;border-radius:999px;padding:8px 15px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;min-height:38px;display:inline-flex;align-items:center;gap:6px}'+
'.mb-btn.ghost{background:#fff;color:#241F1A;border-color:#E7E1D8}.mb-btn.ghost:hover{border-color:#241F1A}.mb-btn.sm{min-height:32px;padding:5px 11px;font-size:12.5px}.mb-btn:disabled{opacity:.5}'+
'.mb-sync{font-size:12px;color:#8A8178;margin-left:auto}'+
'.mb-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(280px,360px) minmax(0,1fr) 280px;background:#fff;border:1px solid #E7E1D8;border-radius:16px;overflow:hidden}'+
'.mb-list{border-right:1px solid #F1EDE7;overflow:auto}'+
'.mb-it{display:flex;gap:10px;padding:12px 14px;border-bottom:1px solid #F4F0EB;cursor:pointer;position:relative}.mb-it:hover{background:#FBFAF8}.mb-it.on{background:#F6EFE8}'+
'.mb-av{width:36px;height:36px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex:none}'+
'.mb-it .m{flex:1;min-width:0}.mb-it .r1{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.mb-it .nm{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mb-it .tm{font-size:12px;color:#8A8178;white-space:nowrap}'+
'.mb-it .sj{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13.5px}.mb-it .sn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;color:#8A8178}'+
'.mb-it.un .nm,.mb-it.un .sj{font-weight:700}.mb-it.un:before{content:"";position:absolute;left:5px;top:26px;width:7px;height:7px;border-radius:50%;background:#B2552A}'+
'.mb-tags{display:flex;gap:5px;margin-top:4px;flex-wrap:wrap}.mb-tag{font-size:11px;border-radius:999px;padding:1px 7px;background:#F1ECE6;color:#6B6259}.mb-tag.cu{background:#E7F2E8;color:#2F6B3A}.mb-tag.as{background:#E8EEF8;color:#2F4C86}.mb-tag.cl{background:#eee;color:#777}'+
'.mb-th{display:flex;flex-direction:column;min-width:0;min-height:0}'+
'.mb-thh{padding:14px 18px;border-bottom:1px solid #F1EDE7;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.mb-thh h2{font-size:18px;margin:0;flex:1 1 260px;min-width:0}'+
'.mb-thh select{border:1px solid #E7E1D8;border-radius:999px;padding:6px 10px;font:inherit;font-size:13px;background:#fff}'+
'.mb-msgs{flex:1;overflow:auto;padding:16px 18px;background:#FBFAF8;display:flex;flex-direction:column;gap:12px}'+
'.mb-ai{border-color:#C9B6F0!important;color:#5B3FA8!important}.mb-sum{background:#F7F3FF;border:1px solid #DDD0F7;border-radius:14px;padding:12px 16px;max-width:880px;width:100%}.mb-sum-h{display:flex;align-items:center;gap:8px}.mb-sum-h b{color:#4A2F94}.mb-sum-mood{font-size:12px;padding:2px 8px;border-radius:999px;background:#EDE5FF;color:#4A2F94}.mb-sum-x{margin-left:auto;border:0;background:none;cursor:pointer;color:#8A8178;font-size:14px}.mb-sum p{margin:8px 0}.mb-sum-g{display:grid;grid-template-columns:1fr 1fr;gap:12px}.mb-sum h4{margin:4px 0;font-size:12.5px;color:#6B6259}.mb-sum ul{margin:0;padding-left:18px;font-size:13.5px}.mb-sum-none{font-size:13px;color:#8A8178}'+
'.mb-ai-load{padding:12px 0;color:#6B6259}.mb-ai-ans p{font-size:15px;margin:6px 0 10px}.mb-ai-ans blockquote{margin:0 0 12px;padding:8px 12px;border-left:3px solid #C9B6F0;background:#F7F3FF;border-radius:0 8px 8px 0;font-size:13.5px;color:#3B2F25}.mb-ai-rel{margin-top:14px;display:flex;flex-direction:column;gap:6px}.mb-ai-ref{display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:1px solid #E7E1D8;background:#fff;border-radius:10px;padding:8px 10px;cursor:pointer;font:inherit}.mb-ai-ref span{font-size:12px;color:#8A8178}.mb-msg.mb-hit{box-shadow:0 0 0 3px #C9B6F0;transition:box-shadow .3s}'+
'.mb-msg{background:#fff;border:1px solid #E7E1D8;border-radius:14px;max-width:880px;width:100%}.mb-msg.out{align-self:flex-end;border-color:#E9D3C4;background:#FFFCF9}'+
'.mb-mh{display:flex;gap:10px;align-items:center;padding:11px 14px;cursor:pointer}.mb-mh .w{flex:1;min-width:0}.mb-mh b{font-size:14px}.mb-mh .e{font-size:12px;color:#8A8178;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mb-mh .t{font-size:12px;color:#8A8178;white-space:nowrap}'+
'.mb-mb{padding:0 14px 12px}.mb-mb iframe{width:100%;border:0;display:block;height:40px}.mb-msg.col .mb-mb{display:none}.mb-msg.col .mb-pre{display:block}.mb-pre{display:none;padding:0 14px 12px;color:#8A8178;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.mb-by{font-size:11.5px;color:#B2552A;font-weight:600}'+
'.mb-att{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 12px}.mb-att a{font-size:12.5px;border:1px solid #E7E1D8;border-radius:8px;padding:5px 9px;color:#241F1A;text-decoration:none;background:#fff}.mb-att a:hover{border-color:#241F1A}'+
'.mb-note{align-self:center;max-width:620px;width:100%;background:#FFF7DB;border:1px solid #F1E1A6;border-radius:12px;padding:10px 14px;font-size:13.5px}.mb-note .h{font-size:12px;color:#7A6420;margin-bottom:3px;font-weight:600}'+
'.mb-more{align-self:center;border:1px dashed #D9CFC4;background:#fff;border-radius:999px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer;color:#6B6259}'+
'.mb-cmp{border-top:1px solid #F1EDE7;padding:10px 14px 12px;background:#fff}.mb-cmp .tabs{display:flex;gap:4px;margin-bottom:8px}.mb-cmp .tabs button{border:0;background:none;padding:6px 10px;border-radius:8px;font:inherit;font-size:13px;cursor:pointer;color:#6B6259}.mb-cmp .tabs button.on{background:#F1EDE7;color:#241F1A;font-weight:600}'+
'.mb-cmp .tabs button.note.on{background:#FFF0B8}'+
'.mb-ed{min-height:90px;max-height:260px;overflow:auto;border:1px solid #E7E1D8;border-radius:12px;padding:10px 12px;outline:none;line-height:1.5}.mb-ed:focus{border-color:#241F1A}.mb-ed.note{background:#FFFBEA}'+
'.mb-ed:empty:before{content:attr(data-ph);color:#B9AEA2}'+
'.mb-tb{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px}.mb-tb .ic{border:0;background:none;border-radius:6px;padding:5px 7px;cursor:pointer;font:inherit;font-size:13px;color:#6B6259}.mb-tb .ic:hover{background:#F1EDE7}.mb-tb select{border:1px solid #E7E1D8;border-radius:8px;padding:5px 8px;font:inherit;font-size:12.5px}'+
'.mb-fl{display:flex;gap:8px;align-items:center;margin-bottom:6px;font-size:13px;color:#6B6259}.mb-fl input{flex:1;border:1px solid #E7E1D8;border-radius:8px;padding:6px 9px;font:inherit;font-size:13px}'+
'.mb-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.mb-chips span{font-size:12px;background:#F1EDE7;border-radius:999px;padding:3px 9px}'+
'.mb-side{border-left:1px solid #F1EDE7;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:14px;font-size:13.5px}.mb-side h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8A8178;margin:0}'+
'.mb-side .who{display:flex;gap:10px;align-items:center}.mb-side a{color:#B2552A}.mb-side .oth{display:flex;flex-direction:column;gap:6px}.mb-side .oth button{text-align:left;border:1px solid #F1EDE7;background:#fff;border-radius:10px;padding:8px 10px;cursor:pointer;font:inherit;font-size:13px}.mb-side .oth button:hover{border-color:#D9CFC4}'+
'.mb-empty{padding:40px 24px;text-align:center;color:#8A8178}'+
'.mb-setup{max-width:620px;margin:40px auto;background:#fff;border:1px solid #E7E1D8;border-radius:16px;padding:28px;display:flex;flex-direction:column;gap:12px}.mb-setup h2{margin:0;font-size:22px}.mb-setup p{margin:0;color:#6B6259;line-height:1.55}'+
'.mb-ov{position:fixed;inset:0;background:rgba(36,31,26,.42);z-index:3000;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:40px 14px}'+
'.mb-dlg{background:#fff;border-radius:16px;width:min(640px,100%);padding:22px;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.25)}.mb-dlg h2{margin:0;font-size:20px}'+
'.mb-f label{display:block;font-size:12.5px;font-weight:600;color:#6B6259;margin-bottom:4px}.mb-f input,.mb-f select{width:100%;border:1px solid #E7E1D8;border-radius:9px;padding:9px 10px;font:inherit;font-size:14px;box-sizing:border-box}'+
'.mb-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.mb-note2{font-size:12.5px;color:#8A8178;line-height:1.45}.mb-err{color:#B3261E;font-size:13px}.mb-ok{color:#2F6B3A;font-size:13px}'+
'.mb-acc{border:1px solid #E7E1D8;border-radius:12px;padding:12px;display:flex;gap:10px;align-items:center}.mb-acc .w{flex:1;min-width:0}.mb-acc .w span{display:block;font-size:12.5px;color:#8A8178}'+
'.mb-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#241F1A;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;opacity:0;transition:.25s;z-index:4000}.mb-toast.on{opacity:1;transform:translate(-50%,0)}'+
'.mb-back{display:none}'+
'@media (max-width:1250px){.mb-body{grid-template-columns:minmax(260px,330px) minmax(0,1fr)}.mb-side{display:none}}'+
'@media (max-width:820px){.mb{height:auto}.mb-body{grid-template-columns:1fr;min-height:70vh}.mb-body.thread .mb-list{display:none}.mb-body:not(.thread) .mb-th{display:none}.mb-back{display:inline-flex}.mb-msgs{max-height:none}}';
function css(){if(document.getElementById('mb-css'))return;var s=document.createElement('style');s.id='mb-css';s.textContent=CSS;document.head.appendChild(s);}
function modal(html,onOpen){var ov=document.createElement('div');ov.className='mb-ov';ov.innerHTML='<div class="mb-dlg" role="dialog" aria-modal="true">'+html+'</div>';document.body.appendChild(ov);
  var close=function(){ov.remove();document.removeEventListener('keydown',k);};var k=function(e){if(e.key==='Escape')close();};document.addEventListener('keydown',k);
  ov.addEventListener('mousedown',function(e){if(e.target===ov)close();});$$('[data-x]',ov).forEach(function(b){b.onclick=close;});if(onOpen)onOpen(ov,close);return {ov:ov,close:close};}

var S={root:null,filter:'open',q:'',threads:[],counts:{},cur:null,thread:null,accounts:[],users:[],sigs:[],mode:'reply',timer:null,showAll:false,attach:[]};
async function open(root){css();S.root=root;
  try{S.accounts=await api('/api/mailbox/accounts');}catch(e){root.innerHTML='<div class="mb-empty">'+H(e.message)+'</div>';return;}
  if(!S.accounts.length){setup();return;}
  if(!S.users.length){try{S.users=await api('/api/mailbox/users');}catch(e){}}
  try{S.sigs=await api('/api/mail/signatures');}catch(e){S.sigs=[];}
  shell();await loadList();
  clearInterval(S.timer);S.timer=setInterval(function(){if(!document.body.contains(S.root)||S.root.offsetParent===null)return;loadList(true);},30000);
}
function setup(){var adm=me().role==='admin';
  S.root.innerHTML='<div class="mb-setup"><h2>Forbind jeres mailkonto</h2><p>Når info@gulvmaster.dk er forbundet, hentes alle mails ind her – både dem I modtager, og dem I sender fra telefon eller webmail. De samles i tråde pr. kunde, så hele holdet kan følge med, svare, tildele og skrive interne noter.</p>'+
  (adm?'<div><button class="mb-btn" id="mb-add">Forbind mailkonto</button></div><p class="mb-note2">Du skal bruge mailadressen og dens adgangskode (den samme som i webmail). Adgangskoden gemmes krypteret.</p>':'<p class="mb-note2">Bed en administrator om at forbinde mailkontoen.</p>')+'</div>';
  if(adm)$('#mb-add',S.root).onclick=function(){accDlg(null);};}
function shell(){var adm=me().role==='admin';
  S.root.innerHTML='<div class="mb"><div class="mb-top"><h1>Samtaler</h1><input class="mb-q" id="mb-q" placeholder="Søg i mails, navne og emner" value="'+H(S.q)+'"><div class="mb-seg" id="mb-seg"></div>'+
    '<button class="mb-btn ghost sm mb-ai" id="mb-ask" title="Spørg AI om jeres mails">✨ Spørg mails</button><span class="mb-sync" id="mb-sync"></span><button class="mb-btn ghost sm" id="mb-ref" title="Hent nye mails nu">↻</button>'+(adm?'<button class="mb-btn ghost sm" id="mb-acc">Mailkonti</button>':'')+'<button class="mb-btn" id="mb-new">✎ Ny mail</button></div>'+
    '<div class="mb-body" id="mb-body"><div class="mb-list" id="mb-list"><div class="mb-empty">Henter…</div></div><div class="mb-th" id="mb-th"><div class="mb-empty">Vælg en samtale</div></div><aside class="mb-side" id="mb-side"></aside></div></div>';
  var q=$('#mb-q',S.root),tq;q.oninput=function(){clearTimeout(tq);tq=setTimeout(function(){S.q=q.value;loadList();},300);};
  $('#mb-new',S.root).onclick=compose;
  $('#mb-ask',S.root).onclick=askDlg;
  if(adm)$('#mb-acc',S.root).onclick=accountsDlg;
  $('#mb-ref',S.root).onclick=async function(){var b=this;b.disabled=true;try{for(var i=0;i<S.accounts.length;i++)await api('/api/mailbox/accounts/'+S.accounts[i].id+'/sync',{method:'POST'});S.accounts=await api('/api/mailbox/accounts');await loadList();toast('Mails er hentet');}catch(e){toast(e.message);}b.disabled=false;};
}
function syncLabel(){var a=S.accounts[0];if(!a)return '';if(a.last_error)return '<span style="color:#B3261E" title="'+H(a.last_error)+'">⚠ Synk-fejl</span>';if(!a.last_sync_at)return 'Henter mails…';var m=Math.round((Date.now()-new Date(a.last_sync_at))/60000);return 'Opdateret '+(m<1?'lige nu':'for '+m+' min siden');}
async function loadList(silent){
  try{var d=await api('/api/mailbox/threads?filter='+S.filter+'&q='+encodeURIComponent(S.q));S.threads=d.threads;S.counts=d.counts;}catch(e){if(!silent)$('#mb-list',S.root).innerHTML='<div class="mb-empty">'+H(e.message)+'</div>';return;}
  if(silent){try{S.accounts=await api('/api/mailbox/accounts');}catch(e){}}
  var F=[['open','Åbne',S.counts.open],['unread','Ulæste',S.counts.unread],['mine','Mine',S.counts.mine],['customers','Kunder',S.counts.customers],['other','Øvrige'],['closed','Lukkede'],['all','Alle']];
  $('#mb-seg',S.root).innerHTML=F.map(function(f){return '<button data-f="'+f[0]+'" class="'+(S.filter===f[0]?'on':'')+'">'+f[1]+(f[2]!=null?'<i>'+f[2]+'</i>':'')+'</button>';}).join('');
  $$('#mb-seg [data-f]',S.root).forEach(function(b){b.onclick=function(){S.filter=b.dataset.f;loadList();};});
  $('#mb-sync',S.root).innerHTML=syncLabel();
  var L=$('#mb-list',S.root);
  L.innerHTML=S.threads.length?S.threads.map(item).join(''):'<div class="mb-empty">'+(S.q?'Intet fundet.':S.accounts[0]&&!S.accounts[0].last_sync_at?'Mails hentes for første gang – det kan tage et par minutter.':'Ingen samtaler her.')+'</div>';
  $$('[data-k]',L).forEach(function(r){r.onclick=function(){openThread(r.dataset.k);};});
  if(S.cur&&silent){var t=S.threads.find(function(x){return x.thread_key===S.cur;});if(t&&S.thread&&t.n!==S.thread.messages.length)openThread(S.cur,true);}
}
function nameOf(t){return t.customer_name||t.lead_name||t.their_name||t.counterpart||'(ukendt)';}
function item(t){var nm=nameOf(t);
  return '<div class="mb-it '+(t.unread?'un ':'')+(S.cur===t.thread_key?'on':'')+'" data-k="'+H(t.thread_key)+'"><div class="mb-av" style="background:'+col(t.counterpart)+'">'+H(ini(nm))+'</div><div class="m"><div class="r1"><span class="nm">'+H(nm)+(t.n>1?' <span style="color:#8A8178;font-weight:400">'+t.n+'</span>':'')+'</span><span class="tm">'+when(t.last_at)+'</span></div>'+
    '<div class="sj">'+H(t.subject||'(intet emne)')+'</div><div class="sn">'+(t.last_dir==='out'?'Du: ':'')+H(t.snippet||'')+'</div>'+
    '<div class="mb-tags">'+(t.customer_name||t.lead_name||t.opportunity_id?'<span class="mb-tag cu">Kunde</span>':'')+(t.assigned_name?'<span class="mb-tag as">'+H(t.assigned_name.split(' ')[0])+'</span>':'')+(t.status==='closed'?'<span class="mb-tag cl">Lukket</span>':'')+(t.att?'<span class="mb-tag">📎</span>':'')+(t.notes?'<span class="mb-tag" style="background:#FFF0B8">📝 '+t.notes+'</span>':'')+'</div></div></div>';}
async function openThread(k,keep){S.cur=k;if(!keep){S.showAll=false;S.attach=[];}
  $$('.mb-it',S.root).forEach(function(r){r.classList.toggle('on',r.dataset.k===k);});
  $('#mb-body',S.root).classList.add('thread');
  var th=$('#mb-th',S.root);if(!keep)th.innerHTML='<div class="mb-empty">Henter…</div>';
  try{S.thread=await api('/api/mailbox/threads/'+encodeURIComponent(k));}catch(e){th.innerHTML='<div class="mb-empty">'+H(e.message)+'</div>';return;}
  renderThread(keep);
  var t=S.threads.find(function(x){return x.thread_key===k;});
  if(t&&t.unread){api('/api/mailbox/threads/'+encodeURIComponent(k)+'/read',{method:'POST'}).then(function(){t.unread=0;var el=$('.mb-it[data-k="'+k+'"]',S.root);if(el)el.classList.remove('un');});}
}
function renderThread(keepDraft){var T=S.thread,th=$('#mb-th',S.root),draft=keepDraft&&$('#mb-ed',th)?$('#mb-ed',th).innerHTML:'';
  var items=T.messages.map(function(m){return {t:Number(m.internal_date),m:m};}).concat(T.notes.map(function(n){return {t:new Date(n.created_at).getTime(),n:n};})).sort(function(a,b){return a.t-b.t;});
  var hidden=0;if(!S.showAll&&items.length>6){hidden=items.length-4;items=items.slice(-4);}
  var lastId=T.messages[T.messages.length-1].id;
  th.innerHTML='<div class="mb-thh"><button class="mb-btn ghost sm mb-back" id="mb-bk">‹ Tilbage</button><h2>'+H(T.subject||'(intet emne)')+'</h2>'+
    '<select id="mb-as" aria-label="Tildel til"><option value="">Ikke tildelt</option>'+S.users.map(function(u){return '<option value="'+u.id+'" '+(u.id===T.assigned_to?'selected':'')+'>'+H(u.name)+'</option>';}).join('')+'</select>'+
    '<button class="mb-btn ghost sm mb-ai" id="mb-sum">✨ Opsummér</button><button class="mb-btn ghost sm" id="mb-un">Markér ulæst</button><button class="mb-btn sm '+(T.status==='closed'?'':'ghost')+'" id="mb-st">'+(T.status==='closed'?'↺ Genåbn':'✓ Luk samtale')+'</button></div>'+
    '<div class="mb-msgs" id="mb-msgs">'+(hidden?'<button class="mb-more" id="mb-more">Vis '+hidden+' tidligere</button>':'')+items.map(function(x){return x.n?noteHtml(x.n):msgHtml(x.m,x.m.id!==lastId&&items.length>2);}).join('')+'</div>'+
    '<div class="mb-cmp"><div class="tabs"><button data-mode="reply" class="'+(S.mode==='reply'?'on':'')+'">Svar</button><button data-mode="note" class="note '+(S.mode==='note'?'on':'')+'">📝 Intern note</button></div>'+
    (S.mode==='reply'?'<div class="mb-fl"><span>Til</span><input id="mb-to" value="'+H(replyTo(T))+'"><span>Cc</span><input id="mb-cc" placeholder="valgfri"></div>':'')+
    '<div class="mb-ed '+(S.mode==='note'?'note':'')+'" id="mb-ed" contenteditable="true" data-ph="'+(S.mode==='note'?'Skriv en intern note – kun holdet kan se den':'Skriv dit svar…')+'">'+draft+'</div>'+
    (S.mode==='reply'?'<div class="mb-chips" id="mb-chips">'+S.attach.map(function(a){return '<span>📎 '+H(a.filename)+'</span>';}).join('')+'</div>':'')+
    '<div class="mb-tb">'+(S.mode==='reply'?'<button class="ic" data-cmd="bold" title="Fed"><b>B</b></button><button class="ic" data-cmd="italic" title="Kursiv"><i>I</i></button><button class="ic" data-cmd="insertUnorderedList" title="Punktliste">• Liste</button><button class="ic" data-cmd="link" title="Link">🔗</button><label class="ic" style="cursor:pointer">📎 Vedhæft<input type="file" id="mb-file" multiple hidden></label>'+
      '<select id="mb-sig" aria-label="Signatur"><option value="">Ingen signatur</option>'+S.sigs.map(function(s){return '<option value="'+s.id+'" '+(s.is_default?'selected':'')+'>'+H(s.name)+'</option>';}).join('')+'</select>':'')+
    '<span style="flex:1"></span><button class="mb-btn" id="mb-send">'+(S.mode==='note'?'Gem note':'Send')+'</button></div></div>';
  // iframes
  $$('iframe[data-mid]',th).forEach(fitFrame);
  $$('.mb-mh',th).forEach(function(h){h.onclick=function(){var m=h.parentNode;m.classList.toggle('col');var f=$('iframe',m);if(f)fitFrame(f);};});
  var more=$('#mb-more',th);if(more)more.onclick=function(){S.showAll=true;renderThread(true);};
  $('#mb-bk',th).onclick=function(){$('#mb-body',S.root).classList.remove('thread');};
  $('#mb-as',th).onchange=async function(){await api('/api/mailbox/threads/'+encodeURIComponent(T.key),{method:'PUT',body:{assigned_to:this.value||null}});T.assigned_to=Number(this.value)||null;toast(this.value?'Tildelt':'Ikke tildelt');loadList(true);};
  $('#mb-st',th).onclick=async function(){var st=T.status==='closed'?'open':'closed';await api('/api/mailbox/threads/'+encodeURIComponent(T.key),{method:'PUT',body:{status:st}});T.status=st;toast(st==='closed'?'Samtalen er lukket':'Samtalen er genåbnet');renderThread(true);loadList(true);};
  $('#mb-sum',th).onclick=summarize;
  $('#mb-un',th).onclick=async function(){await api('/api/mailbox/threads/'+encodeURIComponent(T.key)+'/unread',{method:'POST'});toast('Markeret som ulæst');loadList(true);};
  $$('[data-mode]',th).forEach(function(b){b.onclick=function(){S.mode=b.dataset.mode;renderThread(true);};});
  $$('[data-cmd]',th).forEach(function(b){b.onmousedown=function(e){e.preventDefault();var c=b.dataset.cmd;if(c==='link'){var u=prompt('Link (https://…)');if(u)document.execCommand('createLink',false,u);}else document.execCommand(c);};});
  var fi=$('#mb-file',th);if(fi)fi.onchange=function(){upload(fi.files,function(){var ch=$('#mb-chips',th);if(ch)ch.innerHTML=S.attach.map(function(a){return '<span>📎 '+H(a.filename)+'</span>';}).join('');});};
  $('#mb-send',th).onclick=send;
  var ms=$('#mb-msgs',th);ms.scrollTop=ms.scrollHeight;
  if(S.sumFor===T.key&&S.sum)showSummary(S.sum);
  renderSide();
  if(S.jump&&S.jump.key===T.key){var J=S.jump;S.jump=null;jumpTo(J);}
}
// v3.27.0 — AI: opsummering af samtalen
async function summarize(){var T=S.thread,b=$('#mb-sum',S.root);if(!T)return;b.disabled=true;b.textContent='✨ Opsummerer…';
  try{var r=await api('/api/mailbox/threads/'+encodeURIComponent(T.key)+'/summary',{method:'POST'});S.sum=r;S.sumFor=T.key;showSummary(r);}catch(e){toast(e.message);}
  b.disabled=false;b.textContent='✨ Opsummér';}
function showSummary(r){var ms=$('#mb-msgs',S.root);if(!ms)return;var old=$('#mb-sumbox',S.root);if(old)old.remove();
  var li=function(a){return a&&a.length?'<ul>'+a.map(function(x){return '<li>'+H(x)+'</li>';}).join('')+'</ul>':'<div class="mb-sum-none">Intet</div>';};
  var box=document.createElement('div');box.className='mb-sum';box.id='mb-sumbox';
  box.innerHTML='<div class="mb-sum-h"><b>✨ Opsummering</b>'+(r.stemning?'<span class="mb-sum-mood">'+H(r.stemning)+'</span>':'')+'<button class="mb-sum-x" aria-label="Luk">✕</button></div><p>'+H(r.resume)+'</p><div class="mb-sum-g"><div><h4>Aftaler</h4>'+li(r.aftaler)+'</div><div><h4>Mangler / næste skridt</h4>'+li(r.mangler)+'</div></div>';
  ms.insertBefore(box,ms.firstChild);ms.scrollTop=0;
  $('.mb-sum-x',box).onclick=function(){box.remove();S.sum=null;S.sumFor=null;};}
// v3.27.0 — AI: spørg mails → svar + kør op til mailen
function askDlg(){var m=modal('<h2>✨ Spørg jeres mails</h2><p class="mb-note2" style="margin-top:-6px">Fx "Hvornår kommer Ahmed til Sofie Hausted?" eller "Hvad var prisen vi gav på Arresøgade?"</p><div class="mb-f"><input id="ai_q" placeholder="Skriv dit spørgsmål…" autocomplete="off"></div><div id="ai_r"></div><div style="display:flex;justify-content:flex-end;gap:8px"><button class="mb-btn ghost" data-x>Luk</button><button class="mb-btn" id="ai_go">Spørg</button></div>',function(ov,close){
  var q=$('#ai_q',ov),out=$('#ai_r',ov),go=$('#ai_go',ov);setTimeout(function(){q.focus();},30);
  q.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();go.click();}};
  go.onclick=async function(){var v=q.value.trim();if(!v){out.innerHTML='<div class="mb-err">Skriv et spørgsmål først</div>';return;}
    go.disabled=true;out.innerHTML='<div class="mb-ai-load">Leder i mails…</div>';
    try{var r=await api('/api/mailbox/ask',{method:'POST',body:{question:v}});
      var src=r.source,ref=function(x){return '<button class="mb-ai-ref" data-k="'+H(x.thread_key)+'" data-id="'+x.id+'"><b>'+H(x.subject||'(intet emne)')+'</b><span>'+H(x.from||'')+' · '+full(x.date)+'</span></button>';};
      out.innerHTML='<div class="mb-ai-ans"><p>'+H(r.answer)+'</p>'+(r.quote&&src?'<blockquote>“'+H(r.quote)+'”</blockquote>':'')+(src?'<button class="mb-btn" id="ai_jump">Gå til mailen ↓</button>':'')+
        (r.related&&r.related.length?'<div class="mb-ai-rel"><div class="mb-note2">Andre relevante mails</div>'+r.related.map(ref).join('')+'</div>':'')+'</div>';
      var j=$('#ai_jump',ov);if(j)j.onclick=function(){close();goTo({key:src.thread_key,id:src.id,quote:r.quote});};
      $$('.mb-ai-ref',ov).forEach(function(b){b.onclick=function(){close();goTo({key:b.dataset.k,id:Number(b.dataset.id)});};});
    }catch(e){out.innerHTML='<div class="mb-err">'+H(e.message)+'</div>';}
    go.disabled=false;};});}
function goTo(J){S.jump=J;S.showAll=true;openThread(J.key,false).then(function(){if(S.jump)jumpTo(S.jump);S.jump=null;});}
function jumpTo(J){var th=$('#mb-th',S.root);if(!S.showAll){S.showAll=true;S.jump=J;renderThread(true);return;}
  var f=$('iframe[data-mid="'+J.id+'"]',th);if(!f)return;var box=f.closest('.mb-msg');box.classList.remove('col');fitFrame(f);
  box.classList.add('mb-hit');setTimeout(function(){box.classList.remove('mb-hit');},4000);
  var doScroll=function(){var ms=$('#mb-msgs',th);ms.scrollTop=box.offsetTop-ms.offsetTop-12;
    if(J.quote){try{var doc=f.contentDocument;markQuote(doc,J.quote,function(el){var y=el.getBoundingClientRect().top;ms.scrollTop=box.offsetTop-ms.offsetTop+y-80;});}catch(e){}}};
  setTimeout(doScroll,350);setTimeout(doScroll,1200);}
function markQuote(doc,quote,cb){if(!doc||!doc.body||doc.querySelector('mark.mb-q-hit'))return;var needle=quote.replace(/\s+/g,' ').trim().toLowerCase().slice(0,60);if(needle.length<6)return;
  var w=doc.createTreeWalker(doc.body,4),n;while((n=w.nextNode())){var t=n.nodeValue.replace(/\s+/g,' ').toLowerCase(),i=t.indexOf(needle.slice(0,30));
    if(i>-1){var r=doc.createRange();try{r.setStart(n,Math.min(i,n.nodeValue.length));r.setEnd(n,Math.min(i+needle.length,n.nodeValue.length));var mk=doc.createElement('mark');mk.className='mb-q-hit';mk.style.cssText='background:#FFE58F;border-radius:3px;padding:0 2px';r.surroundContents(mk);cb(mk);}catch(e){}return;}}}
function replyTo(T){for(var i=T.messages.length-1;i>=0;i--){var m=T.messages[i];if(m.direction==='in')return m.from_email;}return (T.who&&T.who.email)||'';}
function msgHtml(m,collapse){var out=m.direction==='out';var nm=out?(m.from_name||'Os'):(m.from_name||m.from_email);
  return '<div class="mb-msg '+(out?'out ':'')+(collapse?'col':'')+'"><div class="mb-mh"><div class="mb-av" style="width:30px;height:30px;font-size:11px;background:'+(out?'#241F1A':col(m.from_email))+'">'+H(ini(nm))+'</div><div class="w"><b>'+H(nm)+'</b>'+(m.created_by_name?' <span class="mb-by">· sendt af '+H(m.created_by_name)+'</span>':'')+'<div class="e">'+H(out?'Til '+(m.to_emails||''):m.from_email)+(m.cc_emails?' · Cc '+H(m.cc_emails):'')+'</div></div><span class="t">'+full(m.internal_date)+'</span></div>'+
    '<div class="mb-pre">'+H((m.body||'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,160))+'</div>'+
    '<div class="mb-mb"><iframe data-mid="'+m.id+'" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" title="Mail fra '+H(nm)+'"></iframe></div>'+
    (m.attachments&&m.attachments.length?'<div class="mb-att">'+m.attachments.map(function(a){return '<a href="'+H(a.url)+'" target="_blank" rel="noopener">📎 '+H(a.filename)+' <span style="color:#8A8178">'+Math.max(1,Math.round((a.size_bytes||0)/1024))+' KB</span></a>';}).join('')+'</div>':'')+'</div>';}
function noteHtml(n){return '<div class="mb-note"><div class="h">📝 Intern note · '+H(n.name||'')+' · '+full(new Date(n.created_at).getTime())+'</div><div style="white-space:pre-wrap">'+H(n.body)+'</div></div>';}
function fitFrame(f){var m=S.thread.messages.find(function(x){return String(x.id)===f.dataset.mid;});if(!m||f.dataset.done)return;f.dataset.done='1';
  var doc='<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#241F1A;word-wrap:break-word;overflow-wrap:anywhere}img{max-width:100%;height:auto}blockquote{margin:6px 0;padding-left:10px;border-left:3px solid #E7E1D8;color:#6B6259}table{max-width:100%}pre{white-space:pre-wrap}</style></head><body>'+(m.body||'')+'</body></html>';
  f.srcdoc=doc;var fit=function(){try{var bd=f.contentDocument.body;var h=Math.ceil(Math.max(bd.scrollHeight,bd.getBoundingClientRect().height))+8;f.style.height=Math.min(Math.max(h,40),4000)+'px';}catch(e){f.style.height='400px';}};
  f.onload=function(){fit();setTimeout(fit,400);setTimeout(fit,1500);};}
function renderSide(){var T=S.thread,w=T.who||{},side=$('#mb-side',S.root);if(!side)return;
  var nm=(w.customer&&w.customer.name)||(w.lead&&w.lead.name)||(T.messages.slice().reverse().find(function(m){return m.direction==='in'&&m.from_name;})||{}).from_name||w.email;
  var crm=w.opportunity_id?'#crmp-detail/opportunity/'+w.opportunity_id:w.lead?'#crmp-detail/lead/'+w.lead.id:w.customer?'#customer-detail/'+w.customer.id:'';
  var ph=(w.customer&&w.customer.phone)||(w.lead&&w.lead.phone);
  side.innerHTML='<h3>Kontakt</h3><div class="who"><div class="mb-av" style="background:'+col(w.email)+'">'+H(ini(nm))+'</div><div><b>'+H(nm||'')+'</b><div style="color:#8A8178;font-size:12.5px;word-break:break-all">'+H(w.email||'')+'</div></div></div>'+
    (ph?'<div>📞 <a href="tel:'+H(ph)+'">'+H(ph)+'</a></div>':'')+
    (crm?'<a href="'+crm+'" class="mb-btn ghost sm" style="text-decoration:none;align-self:flex-start">Åbn i CRM</a>':'<div class="mb-note2">Ikke koblet til en kunde i CRM endnu. Mails kobles automatisk, når adressen findes på en kunde, et lead eller et salg.</div>')+
    (T.others&&T.others.length?'<h3>Andre samtaler</h3><div class="oth">'+T.others.map(function(o){return '<button data-ok="'+H(o.thread_key)+'"><b>'+H(o.subject||'(intet emne)')+'</b><br><span style="color:#8A8178;font-size:12px">'+when(o.last_at)+' · '+o.n+' mail'+(o.n>1?'s':'')+'</span></button>';}).join('')+'</div>':'');
  $$('[data-ok]',side).forEach(function(b){b.onclick=function(){openThread(b.dataset.ok);};});}
function upload(files,done){var list=Array.prototype.slice.call(files||[]);var n=list.length;if(!n)return;
  list.forEach(function(f){if(f.size>20*1024*1024){toast(f.name+' er over 20 MB');if(!--n)done();return;}var r=new FileReader();r.onload=async function(){try{var d=await api('/api/mail/upload-attachment',{method:'POST',body:{data_uri:r.result,filename:f.name,content_type:f.type}});S.attach.push({url:d.url,filename:d.filename});}catch(e){toast(e.message);}if(!--n)done();};r.readAsDataURL(f);});}
function sigHtml(id){var s=S.sigs.find(function(x){return String(x.id)===String(id);});return s?'<br><div data-mail-sig="1">'+(s.body_html||'')+'</div>':'';}
async function send(){var T=S.thread,th=$('#mb-th',S.root),ed=$('#mb-ed',th),b=$('#mb-send',th);var html=ed.innerHTML.trim(),plain=ed.innerText.trim();
  if(!plain){toast(S.mode==='note'?'Skriv en note':'Skriv en besked');return;}
  b.disabled=true;b.textContent=S.mode==='note'?'Gemmer…':'Sender…';
  try{if(S.mode==='note'){await api('/api/mailbox/threads/'+encodeURIComponent(T.key)+'/notes',{method:'POST',body:{body:plain}});toast('Note gemt');}
    else{var sig=$('#mb-sig',th);var quote=lastQuote(T);
      await api('/api/mailbox/threads/'+encodeURIComponent(T.key)+'/reply',{method:'POST',body:{to:$('#mb-to',th).value,cc:$('#mb-cc',th).value,html:'<div>'+html+'</div>'+(sig?sigHtml(sig.value):'')+quote,attachments:S.attach}});
      toast('Sendt ✓');S.attach=[];}
    ed.innerHTML='';await openThread(T.key,true);loadList(true);}
  catch(e){toast(e.message);}b.disabled=false;b.textContent=S.mode==='note'?'Gem note':'Send';}
function lastQuote(T){var m=T.messages.slice().reverse().find(function(x){return x.direction==='in';});if(!m)return '';
  var body=(m.body||'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<head[\s\S]*?<\/head>/gi,'');
  return '<br><div style="color:#6B6259;font-size:13px">Den '+full(m.internal_date)+' skrev '+H(m.from_name||m.from_email)+':</div><blockquote style="margin:6px 0 0;padding-left:10px;border-left:3px solid #E7E1D8">'+body+'</blockquote>';}
function compose(){modal('<h2>Ny mail</h2>'+(S.accounts.length>1?'<div class="mb-f"><label for="c_a">Fra</label><select id="c_a">'+S.accounts.map(function(a){return '<option value="'+a.id+'">'+H(a.from_name+' <'+a.email+'>')+'</option>';}).join('')+'</select></div>':'')+
  '<div class="mb-g2"><div class="mb-f"><label for="c_to">Til</label><input id="c_to" type="email" placeholder="kunde@eksempel.dk"></div><div class="mb-f"><label for="c_cc">Cc</label><input id="c_cc" placeholder="valgfri"></div></div>'+
  '<div class="mb-f"><label for="c_s">Emne</label><input id="c_s"></div><div class="mb-ed" id="c_b" contenteditable="true" data-ph="Skriv din mail…" style="min-height:160px"></div>'+
  '<div class="mb-tb"><select id="c_sig"><option value="">Ingen signatur</option>'+S.sigs.map(function(s){return '<option value="'+s.id+'" '+(s.is_default?'selected':'')+'>'+H(s.name)+'</option>';}).join('')+'</select><span style="flex:1"></span><button class="mb-btn ghost" data-x>Annullér</button><button class="mb-btn" id="c_go">Send</button></div><div class="mb-err" id="c_e"></div>',
  function(ov,close){setTimeout(function(){$('#c_to',ov).focus();},30);$('#c_go',ov).onclick=async function(){var b=this;b.disabled=true;
    try{var r=await api('/api/mailbox/compose',{method:'POST',body:{account_id:$('#c_a',ov)?$('#c_a',ov).value:null,to:$('#c_to',ov).value,cc:$('#c_cc',ov).value,subject:$('#c_s',ov).value,html:'<div>'+$('#c_b',ov).innerHTML+'</div>'+sigHtml($('#c_sig',ov).value)}});
      close();toast('Sendt ✓');await loadList();if(r.thread_key)openThread(r.thread_key);}catch(e){$('#c_e',ov).textContent=e.message;b.disabled=false;}};});}
// ── mailkonti ──
function accountsDlg(){var m=modal('<h2>Mailkonti</h2><p class="mb-note2" style="margin:-4px 0 4px">Mails hos Google (Gmail/Workspace): tryk <b>Log ind med Google</b> og vælg fx info@gulvmaster.dk. Så kan programmet både hente og sende/svare — ingen adgangskode skal skrives.</p><div id="a_l" style="display:flex;flex-direction:column;gap:8px"></div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="mb-btn" id="a_g" style="display:inline-flex;align-items:center;gap:8px;background:#fff;color:#1f1f1f;border:1px solid #dadce0"><svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"/></svg>Log ind med Google</button><button class="mb-btn ghost" id="a_new">+ Anden mailkonto</button></div><button class="mb-btn" data-x>Luk</button></div>',function(ov){
  $('#a_l',ov).innerHTML=S.accounts.map(function(a){return '<div class="mb-acc"><div class="w"><b>'+H(a.email)+'</b><span>'+H(a.imap_host)+' · '+(a.last_error?'<span style="color:#B3261E">'+H(a.last_error)+'</span>':a.last_sync_at?'synkroniseret '+new Date(a.last_sync_at).toLocaleString('da-DK'):'ikke synkroniseret endnu')+'</span></div><button class="mb-btn ghost sm" data-ae="'+a.id+'">Ret</button></div>';}).join('');
  $$('[data-ae]',ov).forEach(function(b){b.onclick=function(){m.close();accDlg(S.accounts.find(function(a){return a.id===Number(b.dataset.ae);}));};});
  $('#a_new',ov).onclick=function(){m.close();accDlg(null);};
  $('#a_g',ov).onclick=async function(){try{var r=await api('/api/mailbox/google-auth-url?hint='+encodeURIComponent((S.accounts[0]&&S.accounts[0].email)||'info@gulvmaster.dk'));location.href=r.url;}catch(e){toast(e.message);}};});}
function accDlg(a){var x=a||{email:'info@gulvmaster.dk',from_name:'Gulv Master',imap_host:'',imap_port:993,smtp_host:'',smtp_port:465,username:'',allow_bad_cert:false,sync_days:90};
  modal('<h2>'+(a?'Ret mailkonto':'Forbind mailkonto')+'</h2>'+
    '<div class="mb-g2"><div class="mb-f"><label for="m_e">Mailadresse</label><input id="m_e" type="email" value="'+H(x.email)+'"></div><div class="mb-f"><label for="m_p">Adgangskode'+(a&&a.has_password?' (lad stå tom for at beholde)':'')+'</label><input id="m_p" type="password" autocomplete="new-password"></div></div>'+
    '<div class="mb-g2"><div class="mb-f"><label for="m_n">Afsendernavn</label><input id="m_n" value="'+H(x.from_name)+'"></div><div class="mb-f"><label for="m_d">Hent mails fra de seneste</label><select id="m_d">'+[30,90,180,365,730].map(function(d){return '<option value="'+d+'" '+(d===x.sync_days?'selected':'')+'>'+d+' dage</option>';}).join('')+'</select></div></div>'+
    '<details '+(a?'open':'')+'><summary style="cursor:pointer;font-size:13.5px;font-weight:600">Server (avanceret)</summary><div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">'+
    '<div class="mb-g2"><div class="mb-f"><label for="m_ih">IMAP-server</label><input id="m_ih" value="'+H(x.imap_host)+'" placeholder="fx imap.gmail.com eller mail.gulvmaster.dk"></div><div class="mb-f"><label for="m_ip">IMAP-port</label><input id="m_ip" type="number" value="'+H(x.imap_port)+'"></div></div>'+
    '<div class="mb-g2"><div class="mb-f"><label for="m_sh">SMTP-server</label><input id="m_sh" value="'+H(x.smtp_host)+'" placeholder="samme som IMAP"></div><div class="mb-f"><label for="m_sp">SMTP-port</label><input id="m_sp" type="number" value="'+H(x.smtp_port)+'"></div></div>'+
    '<div class="mb-f"><label for="m_u">Brugernavn (normalt mailadressen)</label><input id="m_u" value="'+H(x.username)+'"></div>'+
    '<label style="display:flex;gap:8px;font-size:13.5px"><input type="checkbox" id="m_c" '+(x.allow_bad_cert?'checked':'')+'> Tillad servercertifikat, der ikke matcher navnet (ofte nødvendigt hos A2 Hosting, hvis man bruger mail.domæne)</label>'+
    '<p class="mb-note2">Google Workspace/Gmail: IMAP imap.gmail.com (993) og SMTP smtp.gmail.com (465) – brug en app-adgangskode. Webhotel (fx one.com/A2 Hosting): IMAP 993 og SMTP 465 med SSL, server står hos udbyderen.</p></div></details>'+
    '<div id="m_r" class="mb-note2"></div><div class="mb-err" id="m_err"></div>'+
    '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div>'+(a?'<button class="mb-btn ghost sm" id="m_del" style="color:#B3261E">Fjern</button>':'')+'</div><div style="display:flex;gap:8px;flex-wrap:wrap">'+(a?'<button class="mb-btn ghost" id="m_t">Test forbindelse</button>':'')+'<button class="mb-btn ghost" data-x>Annullér</button><button class="mb-btn" id="m_s">'+(a?'Gem':'Forbind og hent mails')+'</button></div></div>',
  function(ov,close){var g=function(i){return $('#'+i,ov).value;};
    $('#m_s',ov).onclick=async function(){var b=this,er=$('#m_err',ov),rs=$('#m_r',ov);er.textContent='';b.disabled=true;
      var body={email:g('m_e'),password:g('m_p'),from_name:g('m_n'),sync_days:g('m_d'),imap_host:g('m_ih'),imap_port:g('m_ip'),smtp_host:g('m_sh'),smtp_port:g('m_sp'),username:g('m_u'),allow_bad_cert:$('#m_c',ov).checked};
      try{var r=await api('/api/mailbox/accounts'+(a?'/'+a.id:''),{method:a?'PUT':'POST',body:body});rs.innerHTML='Gemt. Tester forbindelsen…';
        var t=await api('/api/mailbox/accounts/'+r.id+'/test',{method:'POST'});
        if(t.imap&&t.imap.ok){rs.innerHTML='<span class="mb-ok">✓ Forbundet – '+t.imap.messages+' mails i indbakken'+(t.smtp&&t.smtp.ok?', afsendelse virker':'')+'.</span>'+(t.smtp&&!t.smtp.ok?'<br><span class="mb-err">Afsendelse (SMTP) fejlede: '+H(t.smtp.error)+'</span>':'')+'<br>Henter mails – det kan tage et par minutter første gang.';
          S.accounts=await api('/api/mailbox/accounts');api('/api/mailbox/accounts/'+r.id+'/sync',{method:'POST'}).then(function(){toast('Mails er hentet');open(S.root);}).catch(function(e){toast(e.message);});
          setTimeout(function(){close();open(S.root);},1800);}
        else{er.textContent='Kunne ikke forbinde: '+((t.imap&&t.imap.error)||'ukendt fejl')+'. Tjek adgangskode og server under "Server (avanceret)".';a=a||r;b.disabled=false;}
      }catch(e){er.textContent=e.message;b.disabled=false;}};
    var te=$('#m_t',ov);if(te)te.onclick=async function(){var rs=$('#m_r',ov);rs.textContent='Tester…';try{var t=await api('/api/mailbox/accounts/'+a.id+'/test',{method:'POST'});rs.innerHTML='IMAP: '+(t.imap.ok?'<span class="mb-ok">✓ OK ('+t.imap.messages+' mails)</span>':'<span class="mb-err">'+H(t.imap.error)+'</span>')+'<br>SMTP: '+(t.smtp.ok?'<span class="mb-ok">✓ OK</span>':'<span class="mb-err">'+H(t.smtp.error)+'</span>');}catch(e){rs.textContent=e.message;}};
    var de=$('#m_del',ov);if(de)de.onclick=async function(){if(!confirm('Fjern forbindelsen til '+a.email+'? Allerede hentede mails bliver liggende.'))return;await api('/api/mailbox/accounts/'+a.id,{method:'DELETE'});close();open(S.root);};
  });}
window.MAILBOX={open:open};
})();
