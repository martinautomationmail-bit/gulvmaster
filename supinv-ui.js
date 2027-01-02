// v3.4.0 — Tilbud & Faktura › Leverandørfakturaer (server: supplierinv.js).
// Fakturaer fra debitor@gulvmaster.dk matches automatisk til en sag og godkendes
// med Ja. Uden sag → Drift + kategori. Intet bogføres uden et klik.
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};var body=o.body;if(body&&typeof body!=='string'){body=JSON.stringify(body);h['Content-Type']='application/json';}
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:body});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||('Fejl '+r.status));return d;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function kr(n){if(n==null||n==='')return '–';return Number(n).toLocaleString('da-DK',{minimumFractionDigits:2,maximumFractionDigits:2})+' kr';}
function dDate(s){if(!s)return '';var d=new Date(s);if(isNaN(d))return String(s);return d.toLocaleDateString('da-DK',{day:'numeric',month:'short',year:'numeric'});}
function toast(m,bad){var t=document.createElement('div');t.className='si-toast'+(bad?' bad':'');t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},3200);}

var CSS=''+
'.si{max-width:1180px}'+
'.si-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}'+
'.si-acc{display:inline-flex;align-items:center;gap:7px;font-size:13px;padding:6px 11px;border-radius:999px;background:#EEF5F0;color:#003509;font-weight:600}.si-acc.bad{background:#FDECEC;color:#A32D2D}.si-acc.off{background:#F1F2F1;color:#5B655E}'+
'.si-acc i{width:8px;height:8px;border-radius:50%;background:currentColor;display:inline-block}'+
'.si-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #D5DED7;background:#fff;color:#1F2A22;border-radius:8px;padding:8px 13px;font:600 13px "DM Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}'+
'.si-btn:hover{border-color:#003509}.si-btn.pri{background:#003509;border-color:#003509;color:#fff}.si-btn.pri:hover{background:#0B4A17}.si-btn.sm{padding:6px 10px;font-size:12.5px}.si-btn:disabled{opacity:.55;cursor:default}'+
'.si-tabs{display:flex;gap:4px;border-bottom:1px solid #E3E8E4;margin-bottom:14px;flex-wrap:wrap}'+
'.si-tab{border:0;background:none;padding:10px 14px;font:600 14px "DM Sans",system-ui,sans-serif;color:#5E6E62;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}.si-tab.on{color:#003509;border-color:#003509}.si-tab span{font-size:11.5px;background:#EEF2EF;border-radius:999px;padding:1px 7px;margin-left:5px}.si-tab.on span{background:#003509;color:#fff}'+
'.si-list{background:#fff;border:1px solid #E3E8E4;border-radius:14px;overflow:hidden}'+
'.si-row{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.35fr) 130px minmax(0,1.3fr);gap:14px;align-items:start;padding:14px 16px;border-top:1px solid #EEF2EF}.si-row:first-child{border-top:0}'+
'.si-row.head{background:#FAFBFA;font-size:11px;font-weight:700;color:#6B7C6F;text-transform:uppercase;letter-spacing:.05em;padding:9px 16px}'+
'.si-sup{font-weight:700;color:#13211A;font-size:14.5px}.si-sub{font-size:12px;color:#6B7C6F;margin-top:2px;line-height:1.45}.si-sub a{color:#003509;font-weight:600}'+
'.si-m{font-size:14px;font-weight:600;color:#13211A}.si-why{font-size:12px;margin-top:3px;display:flex;gap:5px;align-items:flex-start}'+
'.si-why.l3{color:#1C7A3D}.si-why.l2,.si-why.l1{color:#9A5B00}.si-none{color:#8A9A8E;font-size:13.5px}'+
'.si-amt{text-align:right;font-weight:700;font-size:14.5px;white-space:nowrap}.si-amt small{display:block;font-weight:500;color:#8A9A8E;font-size:11.5px}.si-amt input{width:110px;text-align:right;border:1px solid #D5DED7;border-radius:7px;padding:6px 8px;font:600 14px "DM Sans"}'+
'.si-act{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}'+
'.si-pick{grid-column:1/-1;background:#F6F9F7;border:1px solid #E3E8E4;border-radius:10px;padding:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}'+
'.si-pick input,.si-pick select{border:1px solid #D5DED7;border-radius:8px;padding:8px 10px;font:14px "DM Sans";min-width:240px;flex:1}'+
'.si-res{width:100%;display:grid;gap:4px;max-height:240px;overflow:auto}.si-res div{padding:8px 10px;border-radius:8px;background:#fff;border:1px solid #E8EEE9;cursor:pointer;font-size:13.5px}.si-res div:hover{border-color:#003509}.si-res div small{color:#6B7C6F;margin-left:6px}'+
'.si-empty{padding:46px 20px;text-align:center;color:#5E7D64}.si-empty b{display:block;font-size:17px;color:#003509;margin-bottom:4px}'+
'.si-setup{background:#fff;border:1px solid #E3E8E4;border-radius:14px;padding:22px;max-width:640px;margin-bottom:16px}.si-setup h3{margin:0 0 6px;color:#003509;font-size:19px}.si-setup ol{padding-left:20px;margin:10px 0 16px;color:#33443A;font-size:14px;line-height:1.6}'+
'.si-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.si-f label{font-size:12px;font-weight:700;color:#5E6E62;display:grid;gap:4px}.si-f input{border:1px solid #D5DED7;border-radius:8px;padding:10px;font:15px "DM Sans"}'+
'.si-tag{display:inline-block;font-size:11px;font-weight:700;border-radius:999px;padding:2px 8px;background:#EEF2EF;color:#3D5A44;margin-left:6px;vertical-align:1px}.si-tag.kn{background:#FFF4E5;color:#9A5B00}'+
'.si-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#003509;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;opacity:0;transition:.25s;z-index:4200;max-width:90vw}.si-toast.bad{background:#A32D2D}.si-toast.on{opacity:1;transform:translate(-50%,0)}'+
// v3.33.0 — massevalg: flueben pr. række + flydende handlingsbjælke i bunden.
'.si-row{grid-template-columns:22px minmax(0,1.25fr) minmax(0,1.35fr) 130px minmax(0,1.3fr)}.si-row.on{background:#F3F8F4;box-shadow:inset 3px 0 0 #003509}.si-pick{grid-column:2/-1}'+
'.si-cb{display:inline-flex;margin-top:1px;cursor:pointer;position:relative}.si-cb input{position:absolute;inset:-4px;width:calc(100% + 8px);height:calc(100% + 8px);opacity:0;margin:0;cursor:pointer;z-index:1}.si-cb span{width:18px;height:18px;border:1.5px solid #C4CEC6;border-radius:5px;background:#fff;display:inline-block;position:relative;transition:background .12s,border-color .12s}'+
'.si-cb:hover span{border-color:#003509}.si-cb input:focus-visible+span{outline:2px solid #003509;outline-offset:2px}.si-cb input:checked+span,.si-cb input:indeterminate+span{background:#003509;border-color:#003509}'+
'.si-cb input:checked+span:after{content:"";position:absolute;left:5px;top:1.5px;width:4px;height:9px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}.si-cb input:indeterminate+span:after{content:"";position:absolute;left:3.5px;top:6.5px;width:8px;border-bottom:2px solid #fff}'+
'.si-bulk{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:150;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:calc(100vw - 24px);animation:si-up .18s ease}@keyframes si-up{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}'+
'.si-bar{display:flex;align-items:center;gap:12px;background:#13211A;color:#fff;border-radius:14px;padding:10px 12px 10px 18px;font:14px "DM Sans",system-ui,sans-serif;box-shadow:0 14px 34px rgba(19,33,26,.28);flex-wrap:wrap;justify-content:center}'+
'.si-bar b{font-weight:700;white-space:nowrap}.si-bar .sum{color:#B9C6BC;font-size:13px;white-space:nowrap}.si-bar .lnk{background:none;border:0;padding:0;color:#fff;font:600 13px "DM Sans",system-ui,sans-serif;text-decoration:underline;text-underline-offset:2px;cursor:pointer;white-space:nowrap}'+
'.si-bar i{width:1px;height:22px;background:rgba(255,255,255,.18)}.si-bar .bb{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);color:#fff;border-radius:8px;padding:7px 12px;font:600 13px "DM Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}.si-bar .bb:hover{background:rgba(255,255,255,.2)}'+
'.si-bar .bb.pri{background:#fff;border-color:#fff;color:#13211A}.si-bar .bb.pri:hover{background:#E8EFEA}.si-bar .bb.on{background:rgba(255,255,255,.26)}.si-bar .bb:disabled{opacity:.5;cursor:default}.si-bar .x{background:none;border:0;color:#B9C6BC;padding:4px 8px;font-size:15px;cursor:pointer;border-radius:6px}.si-bar .x:hover{color:#fff;background:rgba(255,255,255,.12)}'+
'.si-pop{background:#fff;border:1px solid #E3E8E4;border-radius:14px;padding:14px;box-shadow:0 14px 34px rgba(19,33,26,.2);width:440px;max-width:calc(100vw - 24px);display:flex;flex-wrap:wrap;gap:8px;align-items:center}.si-pop h4{margin:0 0 2px;width:100%;font:700 14px "DM Sans",system-ui,sans-serif;color:#13211A}'+
'.si-pop input,.si-pop select{border:1px solid #D5DED7;border-radius:8px;padding:8px 10px;font:14px "DM Sans",system-ui,sans-serif;min-width:0;flex:1 1 200px}'+
'.si.has-sel{padding-bottom:90px}'+
// v3.60.0 — filter på type/dato/leverandør og opfølgning på kreditnotaer.
'.si-filt{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px}.si-chip{border:1px solid #D5DED7;background:#fff;border-radius:999px;padding:7px 14px;font:500 13px "DM Sans",system-ui,sans-serif;color:#1F2A22;cursor:pointer}.si-chip:hover{border-color:#003509}.si-chip.on{background:#003509;border-color:#003509;color:#fff;font-weight:700}.si-chip span{opacity:.8;margin-left:4px}'+
'.si-filt label{font-size:12px;color:#5E6E62;display:inline-flex;align-items:center;gap:6px}.si-filt input[type=date],.si-filt select{border:1px solid #D5DED7;border-radius:8px;padding:6px 9px;font:13px "DM Sans",system-ui,sans-serif;background:#fff;color:#1F2A22;max-width:190px}.si-filt .clr{background:none;border:0;color:#003509;font:600 12.5px "DM Sans",system-ui,sans-serif;text-decoration:underline;cursor:pointer}'+
'.si-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}.si-stat{background:#fff;border:1px solid #E3E8E4;border-radius:12px;padding:12px 14px}.si-stat.w{background:#FFF7E0;border-color:#F1E2B0}.si-stat.g{background:#EAF5EC;border-color:#CFE6D3}.si-stat u{display:block;text-decoration:none;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#6B7C6F}.si-stat b{display:block;font:900 26px "Barlow Condensed","DM Sans",sans-serif;color:#13211A;margin:2px 0}.si-stat small{font-size:12px;color:#6B7C6F}'+
'.si-row.kn{grid-template-columns:minmax(0,1.3fr) 110px minmax(0,1.1fr) minmax(0,.8fr) 120px minmax(0,1.5fr)}.si-rf{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.si-tag.wt{background:#FFF1C9;color:#7A5B00;margin-left:0}.si-tag.ok{background:#E2F2E4;color:#1F6B2C;margin-left:0}'+
'@media(max-width:900px){.si-stats{grid-template-columns:1fr}.si-row.kn{grid-template-columns:minmax(0,1fr) auto}.si-row.kn>.si-rf{grid-column:1/-1}}'+
'@media(max-width:900px){.si-row{grid-template-columns:22px minmax(0,1fr) auto}.si-row.head{display:none}.si-row>.si-mc{grid-column:2/-1;order:3}.si-act{grid-column:2/-1;order:4;justify-content:flex-start}.si-bar .sum,.si-bar i{display:none}.si-bulk{left:12px;right:12px;bottom:12px;transform:none;animation:none;max-width:none;align-items:stretch}.si-bar{gap:8px;padding:10px 12px;justify-content:flex-start}.si-bar .x{margin-left:auto}.si-pop{width:auto}.si.has-sel{padding-bottom:150px}}';

var S={root:null,tab:'pending',data:null,open:{},busy:false,sel:{},pop:'',last:null,type:'',from:'',to:'',supplier:''};
function cb(id){return '<label class="si-cb" title="Vælg"><input type="checkbox" data-sel="'+id+'"'+(S.sel[id]?' checked':'')+'><span></span></label>';}

function accPill(a){
  if(!a||!a.has_password)return '<span class="si-acc off"><i></i>debitor@ er ikke forbundet</span>';
  if(a.last_error)return '<span class="si-acc bad" title="'+esc(a.last_error)+'"><i></i>Fejl ved hentning — se Opsætning</span>';
  return '<span class="si-acc"><i></i>'+esc(a.email)+' · hentet '+(a.last_sync_at?new Date(a.last_sync_at).toLocaleTimeString('da-DK',{hour:'2-digit',minute:'2-digit'}):'–')+'</span>';
}
function setupHtml(a){
  var G='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"/></svg>';
  var alias=esc((a&&a.email)||'debitor@gulvmaster.dk');
  if(a&&a.google){
    return '<div class="si-setup"><h3>Forbundet med Google</h3>'+
     '<div style="font-size:14px;color:#33443A">Logget ind som <b>'+esc(a.google)+'</b>. Programmet henter kun mails sendt til adressen herunder — det sender, sletter og flytter ingen mails.</div>'+
     '<div class="si-f"><label>Hent kun mails sendt til<input id="si-alias" value="'+alias+'"></label></div>'+
     (a.last_error?'<div style="color:#A32D2D;font-size:13px;margin-top:10px">Sidste fejl: '+esc(a.last_error)+'</div>':'')+
     '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="si-btn pri" data-a="savealias">Gem</button><button class="si-btn" data-a="google">'+G+' Skift Google-konto</button><button class="si-btn" data-a="gdisconnect">Afbryd</button><button class="si-btn" data-a="closesetup">Luk</button></div></div>';
  }
  return '<div class="si-setup"><h3>Forbind debitor@gulvmaster.dk</h3>'+
   '<div style="font-size:14px;color:#33443A">debitor@ er en ekstra adresse på din Google-konto. Log ind med den konto — programmet får kun læseadgang og henter <b>kun</b> mails sendt til debitor@. Det sender, sletter og flytter ingen mails.</div>'+
   '<div style="margin-top:16px"><button class="si-btn pri" data-a="google" style="display:inline-flex;align-items:center;gap:10px;padding:12px 18px;font-size:15px;background:#fff;color:#1f1f1f;border:1px solid #dadce0">'+G+'Log ind med Google</button></div>'+
   (a&&a.last_error?'<div style="color:#A32D2D;font-size:13px;margin-top:10px">Sidste fejl: '+esc(a.last_error)+'</div>':'')+
   '<details style="margin-top:16px;font-size:13px;color:#5d584f"><summary style="cursor:pointer">Eller brug app-adgangskode i stedet</summary>'+
   '<div class="si-f" style="margin-top:8px"><label>Din Google-konto (login)<input id="si-user" placeholder="fx martin@gulvmaster.dk" value="'+esc((a&&a.username&&a.username!==a.email)?a.username:'')+'"></label><label>App-adgangskode (16 tegn)<input id="si-pw" type="password" autocomplete="new-password" placeholder="'+(a&&a.has_password?'Gemt — skriv kun hvis den skal skiftes':'xxxx xxxx xxxx xxxx')+'"></label>'+
   '<label>Hent kun mails sendt til<input id="si-email" value="'+alias+'"></label><label>IMAP-server<input id="si-host" value="'+esc((a&&a.imap_host)||'imap.gmail.com')+'"></label><label>Port<input id="si-port" value="'+esc((a&&a.imap_port)||993)+'"></label></div>'+
   '<div style="margin-top:10px"><button class="si-btn" data-a="connect">Forbind med app-adgangskode</button></div></details>'+
   (a&&a.has_password?'<div style="margin-top:14px"><button class="si-btn" data-a="closesetup">Luk</button></div>':'')+'</div>';
}
function rowPending(x){
  var lvl=x.match_level||0,has=!!x.match_project_id;
  var why=has?'<div class="si-why l'+lvl+'">'+(lvl===3?'✓':'?')+' '+esc(x.match_reason||'')+'</div>':'';
  var open=S.open[x.id]||'';
  var pick='';
  if(open==='case')pick='<div class="si-pick"><input data-q="'+x.id+'" placeholder="Søg sag — navn, sagsnr. eller adresse" autofocus><div class="si-res" data-res="'+x.id+'"></div></div>';
  if(open==='drift')pick='<div class="si-pick"><select data-cat="'+x.id+'"><option value="">Vælg kategori…</option>'+(S.data.categories||[]).map(function(c){return '<option>'+esc(c)+'</option>';}).join('')+'<option value="__new">+ Ny kategori…</option></select><input data-newcat="'+x.id+'" placeholder="Navn på ny kategori" style="display:none"><button class="si-btn pri sm" data-a="driftok" data-id="'+x.id+'">Bogfør som drift</button></div>';
  return '<div class="si-row'+(S.sel[x.id]?' on':'')+'" data-row="'+x.id+'">'+cb(x.id)+'<div><div class="si-sup">'+esc(x.supplier||x.from_name||'Ukendt leverandør')+(x.doc_type==='kreditnota'?'<span class="si-tag kn">Kreditnota</span>':'')+(x.kind==='sub'?'<span class="si-tag">Underleverandør</span>':'')+'</div>'+
    '<div class="si-sub">'+[x.invoice_number?'Nr. '+esc(x.invoice_number):'',x.invoice_date?esc(dDate(x.invoice_date)):'',x.file_url?'<a href="'+esc(x.file_url)+'" target="_blank" rel="noopener">'+(x.file_id?'Se PDF':'Se billede')+'</a>':'',x.uploaded_by_name?'Uploadet af '+esc(x.uploaded_by_name):''].filter(Boolean).join(' · ')+'</div>'+
    (x.reference?'<div class="si-sub">Ref: "'+esc(x.reference)+'"</div>':'')+(x.ai_error?'<div class="si-sub" style="color:#A32D2D">AI kunne ikke læse den: '+esc(x.ai_error)+'</div>':'')+'</div>'+
   '<div class="si-mc">'+(has?'<div class="si-m">'+esc(x.match_job_number||'')+(x.match_job_number?' · ':'')+esc(x.match_project_name||'')+'</div>'+why:'<div class="si-none">Ingen sag fundet</div>'+(x.delivery_address?'<div class="si-sub">Levering: '+esc(x.delivery_address)+'</div>':''))+'</div>'+
   '<div class="si-amt">'+(x.amount_ex==null||Number(x.amount_ex)===0?'<input data-amt="'+x.id+'" placeholder="Beløb ekskl.">':kr(x.amount_ex)+'<small>'+(x.amount_incl!=null?kr(x.amount_incl)+' inkl. moms':'ekskl. moms')+'</small>')+'</div>'+
   '<div class="si-act">'+(has?'<button class="si-btn pri sm" data-a="yes" data-id="'+x.id+'">Ja</button>':'')+'<button class="si-btn sm" data-a="case" data-id="'+x.id+'">'+(has?'Anden sag':'Vælg sag')+'</button><button class="si-btn sm" data-a="drift" data-id="'+x.id+'">Drift</button><button class="si-btn sm" data-a="ignore" data-id="'+x.id+'">Ikke relevant</button><button class="si-btn sm" data-a="'+(x.doc_type==='kreditnota'?'tofak':'tokn')+'" data-id="'+x.id+'" title="Ret typen, hvis den er forkert">'+(x.doc_type==='kreditnota'?'Er en faktura':'Er en kreditnota')+'</button></div>'+pick+'</div>';
}
function rowDone(x){
  var where=S.tab==='approved'?esc((x.project_job_number?x.project_job_number+' · ':'')+(x.project_name||'')):S.tab==='drift'?'Drift · '+esc(x.category||''):esc(x.note||'Ikke relevant');
  return '<div class="si-row'+(S.sel[x.id]?' on':'')+'" data-row="'+x.id+'">'+cb(x.id)+'<div><div class="si-sup">'+esc(x.supplier||x.from_name||'Ukendt')+(x.doc_type==='kreditnota'?'<span class="si-tag kn">Kreditnota</span>':'')+'</div><div class="si-sub">'+[x.invoice_number?'Nr. '+esc(x.invoice_number):'',x.invoice_date?esc(dDate(x.invoice_date)):'',x.file_url?'<a href="'+esc(x.file_url)+'" target="_blank" rel="noopener">Se PDF</a>':''].filter(Boolean).join(' · ')+'</div></div>'+
   '<div class="si-mc"><div class="si-m">'+where+'</div><div class="si-sub">'+(x.decided_by_name?esc(x.decided_by_name)+' · ':'')+esc(dDate(x.decided_at||x.received_at))+'</div></div>'+
   '<div class="si-amt">'+kr(x.amount_ex)+'<small>ekskl. moms</small></div><div class="si-act"><button class="si-btn sm" data-a="undo" data-id="'+x.id+'">'+(S.tab==='ignored'?'Tilbage til venter':'Fortryd')+'</button></div></div>';
}
function knAmt(x){var v=x.amount_ex!=null?Number(x.amount_ex):null;return v==null?'–':'−'+kr(Math.abs(v));}
function dayDiff(s){var d=new Date(s);if(isNaN(d))return null;return Math.max(0,Math.floor((Date.now()-d.getTime())/86400000));}
function rowCredit(x){
  var where=x.status==='drift'?'Drift · '+esc(x.category||''):x.status==='approved'?esc((x.project_job_number?x.project_job_number+' · ':'')+(x.project_name||'')):esc((x.match_job_number?x.match_job_number+' · ':'')+(x.match_project_name||''))||'<span class="si-none">Ingen sag</span>';
  var dt=x.invoice_date||x.received_at,days=dayDiff(dt);
  var rf=x.refund_received_at?'<span class="si-tag ok">✓ Modtaget '+esc(dDate(x.refund_received_at))+'</span><button class="si-btn sm" data-a="refundoff" data-id="'+x.id+'">Fortryd</button>'
    :'<span class="si-tag wt">Afventer'+(days!=null?' · '+days+(days===1?' dag':' dage'):'')+'</span><button class="si-btn sm" data-a="refundon" data-id="'+x.id+'">Markér modtaget</button>';
  return '<div class="si-row kn" data-row="'+x.id+'"><div><div class="si-sup">'+esc(x.supplier||x.from_name||'Ukendt')+'<span class="si-tag kn">Kreditnota</span></div><div class="si-sub">'+[x.invoice_number?'Nr. '+esc(x.invoice_number):'',x.file_url?'<a href="'+esc(x.file_url)+'" target="_blank" rel="noopener">'+(x.file_id?'Se PDF':'Se billede')+'</a>':'',x.status==='pending'?'Venter på godkendelse':''].filter(Boolean).join(' · ')+'</div></div>'+
   '<div class="si-sub" style="margin-top:0;font-size:13.5px;color:#13211A">'+esc(dDate(dt))+'</div><div class="si-mc"><div class="si-m">'+where+'</div></div><div class="si-sub" style="margin-top:0;font-size:13.5px">'+esc(x.uploaded_by_name||'Mail')+'</div>'+
   '<div class="si-amt">'+knAmt(x)+'<small>ekskl. moms</small></div><div class="si-rf">'+rf+'</div></div>';
}
function filtHtml(d){
  var kn=S.type==='kreditnota',has=S.from||S.to||S.supplier||S.type;
  return '<div class="si-filt">'+[['','Alle'],['faktura','Fakturaer'],['kreditnota','Kreditnotaer']].map(function(t){return '<button class="si-chip'+(S.type===t[0]?' on':'')+'" data-type="'+t[0]+'">'+t[1]+(t[0]==='kreditnota'&&d.credit_open?'<span>'+d.credit_open+'</span>':'')+'</button>';}).join('')+
    '<span style="flex:1"></span><label>Fra <input type="date" data-f="from" value="'+esc(S.from)+'"></label><label>Til <input type="date" data-f="to" value="'+esc(S.to)+'"></label>'+
    '<select data-f="supplier"><option value="">Alle leverandører</option>'+(d.suppliers||[]).map(function(s){return '<option'+(S.supplier.toLowerCase()===String(s).toLowerCase()?' selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select>'+
    (has?'<button class="clr" data-a="clearfilt">Nulstil</button>':'')+'</div>';
}
function creditStats(items){
  var sum=function(a){return a.reduce(function(s,x){return s+Math.abs(Number(x.amount_ex)||0);},0);};
  var open=items.filter(function(x){return !x.refund_received_at;}),got=items.filter(function(x){return x.refund_received_at;});
  var oldest=open.reduce(function(m,x){var n=dayDiff(x.invoice_date||x.received_at);return n!=null&&n>m?n:m;},0);
  return '<div class="si-stats"><div class="si-stat"><u>Kreditnotaer'+(S.from||S.to?' i perioden':'')+'</u><b>'+kr(sum(items))+'</b><small>'+items.length+' stk. · ekskl. moms</small></div>'+
    '<div class="si-stat w"><u>Mangler at få retur</u><b>'+kr(sum(open))+'</b><small>'+open.length+' stk.'+(open.length?' · ældste '+oldest+(oldest===1?' dag':' dage'):'')+'</small></div>'+
    '<div class="si-stat g"><u>Modtaget retur</u><b>'+kr(sum(got))+'</b><small>'+got.length+' stk.</small></div></div>';
}
function render(){
  var r=S.root;if(!r||!S.data)return;
  var d=S.data,a=d.account,c=d.counts||{};
  var withMatch=S.tab==='pending'?d.items.filter(function(x){return x.match_project_id&&x.amount_ex!=null&&Number(x.amount_ex)!==0;}).length:0;
  var showSetup=S.setup||!a||!a.has_password;
  r.innerHTML='<div class="si"><div class="si-top">'+accPill(a)+'<span style="flex:1"></span>'+
    (a&&a.has_password?'<button class="si-btn" data-a="sync">↻ Hent nu</button>':'')+'<button class="si-btn" data-a="upload">⬆ Upload PDF</button><button class="si-btn" data-a="setup">⚙ Opsætning</button>'+
    (withMatch?'<button class="si-btn pri" data-a="all">Godkend alle med sag ('+withMatch+')</button>':'')+'</div>'+
    (showSetup?setupHtml(a):'')+
    filtHtml(d)+(S.type==='kreditnota'?creditStats(d.items)+
      (d.items.length?'<div class="si-list"><div class="si-row kn head"><div>Leverandør</div><div>Dato</div><div>Sag</div><div>Uploadet af</div><div style="text-align:right">Beløb</div><div>Penge retur</div></div>'+d.items.map(rowCredit).join('')+'</div>'
       :'<div class="si-list"><div class="si-empty"><b>Ingen kreditnotaer'+(S.from||S.to||S.supplier?' med det filter':' endnu')+'</b>Kreditnotaer på mail genkendes automatisk. Medarbejderne kan også uploade dem under Materialer på sagen.</div></div>')+'<div class="si-bulk" style="display:none"></div></div>':
    '<div class="si-tabs">'+[['pending','Venter'],['approved','Godkendt på sag'],['drift','Drift'],['ignored','Ikke relevant']].map(function(t){return '<button class="si-tab'+(S.tab===t[0]?' on':'')+'" data-tab="'+t[0]+'">'+t[1]+'<span>'+(c[t[0]]||0)+'</span></button>';}).join('')+'</div>'+
    (d.items.length?'<div class="si-list"><div class="si-row head"><label class="si-cb" title="Vælg alle"><input type="checkbox" data-selall><span></span></label><div>Faktura</div><div>Sag</div><div style="text-align:right">Beløb</div><div></div></div>'+d.items.map(S.tab==='pending'?rowPending:rowDone).join('')+'</div>'
     :'<div class="si-list"><div class="si-empty"><b>'+(S.tab==='pending'?'Ingen fakturaer venter':'Ingen her endnu')+'</b>'+(S.tab==='pending'?(a&&a.has_password?'Nye fakturaer til debitor@ hentes automatisk hvert 10. minut.':'Forbind debitor@gulvmaster.dk ovenfor, så hentes fakturaerne automatisk.'):'')+'</div></div>')+
   '<div class="si-bulk" style="display:none"></div></div>');
  bind();renderBulk();
}
// ── Massevalg ──────────────────────────────────────────────────────────────
function selIds(){return (S.data?S.data.items:[]).filter(function(x){return S.sel[x.id];}).map(function(x){return x.id;});}
function clearSel(){S.sel={};S.pop='';S.last=null;}
function renderBulk(){
  var r=S.root;if(!r)return;var box=r.querySelector('.si-bulk');if(!box)return;
  var items=S.data.items,ids=selIds(),n=ids.length;
  r.querySelectorAll('[data-row]').forEach(function(el){var on=!!S.sel[el.dataset.row];el.classList.toggle('on',on);var c=el.querySelector('[data-sel]');if(c)c.checked=on;});
  var all=r.querySelector('[data-selall]');if(all){all.checked=n>0&&n===items.length;all.indeterminate=n>0&&n<items.length;}
  r.querySelector('.si').classList.toggle('has-sel',n>0);
  if(!n){box.style.display='none';box.innerHTML='';S.pop='';return;}
  var sum=0,withMatch=0;items.forEach(function(x){if(!S.sel[x.id])return;sum+=Number(x.amount_ex)||0;if(x.match_project_id&&x.amount_ex!=null&&Number(x.amount_ex)!==0)withMatch++;});
  var pop='';
  if(S.pop==='drift')pop='<div class="si-pop"><h4>Bogfør '+n+' som drift</h4><select data-bcat><option value="">Vælg kategori…</option>'+(S.data.categories||[]).map(function(c){return '<option>'+esc(c)+'</option>';}).join('')+'<option value="__new">+ Ny kategori…</option></select><input data-bnewcat placeholder="Navn på ny kategori" style="display:none"><button class="si-btn pri sm" data-b="driftok">Bogfør</button></div>';
  if(S.pop==='case')pop='<div class="si-pop"><h4>Bogfør '+n+' på samme sag</h4><input data-bq placeholder="Søg sag — navn, sagsnr. eller adresse"><div class="si-res" data-bres></div></div>';
  var btns=S.tab==='pending'
    ?(withMatch?'<button class="bb" data-b="yes" title="Godkend de valgte, der har en foreslået sag">Ja til foreslået sag ('+withMatch+')</button>':'')+'<button class="bb pri" data-b="ignore">Ikke relevant</button><button class="bb'+(S.pop==='drift'?' on':'')+'" data-b="drift">Drift…</button><button class="bb'+(S.pop==='case'?' on':'')+'" data-b="case">Vælg sag…</button>'
    :'<button class="bb pri" data-b="undo">'+(S.tab==='ignored'?'Tilbage til venter':'Fortryd')+'</button>';
  box.innerHTML=pop+'<div class="si-bar"><b>'+n+' valgt</b><span class="sum">'+kr(sum)+'</span>'+(n<items.length?'<button class="lnk" data-b="all">Vælg alle '+items.length+'</button>':'')+'<i></i>'+btns+'<i></i><button class="x" data-b="clear" title="Ryd valg (Esc)" aria-label="Ryd valg">✕</button></div>';
  box.style.display='';
  box.querySelectorAll('[data-b]').forEach(function(b){b.onclick=function(){B[b.dataset.b]();};});
  var sel=box.querySelector('[data-bcat]');if(sel)sel.onchange=function(){var nn=box.querySelector('[data-bnewcat]');nn.style.display=sel.value==='__new'?'':'none';if(sel.value==='__new')nn.focus();};
  var q=box.querySelector('[data-bq]');if(q){var t;var run=async function(){try{var list=await api('/api/supinv/projects?q='+encodeURIComponent(q.value.trim()));var res=box.querySelector('[data-bres]');if(!res)return;
      res.innerHTML=list.map(function(p){return '<div data-p="'+p.id+'">'+esc((p.job_number?p.job_number+' · ':'')+p.name)+'<small>'+esc(p.customer_address||'')+'</small></div>';}).join('')||'<div style="cursor:default;color:#6B7C6F">Ingen sager fundet</div>';
      res.querySelectorAll('[data-p]').forEach(function(el){el.onclick=function(){bulk('approve',{project_id:Number(el.dataset.p)},'bogført på sagen');};});}catch(e){}};
    q.oninput=function(){clearTimeout(t);t=setTimeout(run,220);};run();q.focus();}
}
function bulk(action,extra,word){
  var ids=selIds();if(!ids.length)return;var body={ids:ids,action:action};for(var k in (extra||{}))body[k]=extra[k];
  act(async function(){var r=await api('/api/supinv/bulk',{method:'POST',body:body});clearSel();return r;},function(r){var miss=(r.errors?r.errors.length:0)+(r.skipped||0);return r.ok+(r.ok===1?' faktura ':' fakturaer ')+word+(miss?' · '+miss+' kunne ikke behandles'+(r.errors&&r.errors[0]?' ('+r.errors[0].error+')':''):'');});
}
var B={
  all:function(){S.data.items.forEach(function(x){S.sel[x.id]=true;});renderBulk();},
  clear:function(){clearSel();renderBulk();},
  ignore:function(){bulk('ignore',null,'markeret som ikke relevant');},
  undo:function(){bulk('undo',null,S.tab==='ignored'?'flyttet tilbage til venter':'fortrudt — venter igen');},
  yes:function(){var ids=S.data.items.filter(function(x){return S.sel[x.id]&&x.match_project_id&&x.amount_ex!=null&&Number(x.amount_ex)!==0;}).map(function(x){return x.id;});
    act(async function(){var r=await api('/api/supinv/bulk',{method:'POST',body:{ids:ids,action:'approve'}});clearSel();return r;},function(r){return r.ok+(r.ok===1?' faktura':' fakturaer')+' bogført på sagen'+(r.errors&&r.errors.length?' · '+r.errors.length+' mangler noget':'');});},
  drift:function(){S.pop=S.pop==='drift'?'':'drift';renderBulk();},
  case:function(){S.pop=S.pop==='case'?'':'case';renderBulk();},
  driftok:function(){var box=S.root.querySelector('.si-bulk'),sel=box.querySelector('[data-bcat]');var cat=sel.value==='__new'?box.querySelector('[data-bnewcat]').value.trim():sel.value;
    if(!cat){toast('Vælg en kategori',true);return;}bulk('drift',{category:cat},'bogført som drift · '+cat);}
};
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||e.defaultPrevented||!S.root||!S.root.offsetParent||!selIds().length)return;if(document.querySelector('.mo.open'))return;e.preventDefault();if(S.pop){S.pop='';}else clearSel();renderBulk();});
function qs(){var q='status='+S.tab;if(S.type)q+='&type='+S.type;if(S.from)q+='&from='+S.from;if(S.to)q+='&to='+S.to;if(S.supplier)q+='&supplier='+encodeURIComponent(S.supplier);return q;}
async function load(){try{S.data=await api('/api/supinv?'+qs());}catch(e){toast(e.message,true);S.data=S.data||{items:[],counts:{},categories:[]};}
  var keep={};S.data.items.forEach(function(x){if(S.sel[x.id])keep[x.id]=true;});S.sel=keep;render();}
async function act(fn,okMsg){if(S.busy)return;S.busy=true;try{var r=await fn();if(okMsg)toast(typeof okMsg==='function'?okMsg(r):okMsg);}catch(e){toast(e.message,true);}S.busy=false;await load();}
function bind(){
  var r=S.root;
  r.querySelectorAll('[data-type]').forEach(function(b){b.onclick=function(){S.type=b.dataset.type;S.open={};clearSel();load();};});
  r.querySelectorAll('[data-f]').forEach(function(i){i.onchange=function(){S[i.dataset.f]=i.value;clearSel();load();};});
  r.querySelectorAll('[data-tab]').forEach(function(b){b.onclick=function(){S.tab=b.dataset.tab;S.open={};clearSel();load();};});
  // Flueben: klik vælger én; Shift+klik vælger hele stykket fra den sidst klikkede.
  r.querySelectorAll('[data-sel]').forEach(function(c){c.onclick=function(e){var id=Number(c.dataset.sel),ids=S.data.items.map(function(x){return x.id;});
      if(e.shiftKey&&S.last!=null&&ids.indexOf(S.last)>=0){var a=ids.indexOf(S.last),z=ids.indexOf(id);for(var i=Math.min(a,z);i<=Math.max(a,z);i++){if(c.checked)S.sel[ids[i]]=true;else delete S.sel[ids[i]];}}
      else if(c.checked)S.sel[id]=true;else delete S.sel[id];
      S.last=id;renderBulk();};});
  var all=r.querySelector('[data-selall]');if(all)all.onclick=function(){if(all.checked)S.data.items.forEach(function(x){S.sel[x.id]=true;});else S.sel={};renderBulk();};
  r.querySelectorAll('[data-a]').forEach(function(b){b.onclick=function(){var id=Number(b.dataset.id);A[b.dataset.a](id,b);};});
  r.querySelectorAll('[data-amt]').forEach(function(inp){inp.onchange=function(){var id=Number(inp.dataset.amt);act(function(){return api('/api/supinv/'+id,{method:'PUT',body:{amount_ex:inp.value}});},'Beløb gemt');};});
  r.querySelectorAll('[data-q]').forEach(function(inp){var id=Number(inp.dataset.q),t;var run=async function(){try{var list=await api('/api/supinv/projects?q='+encodeURIComponent(inp.value.trim()));var box=r.querySelector('[data-res="'+id+'"]');
      box.innerHTML=list.map(function(p){return '<div data-p="'+p.id+'">'+esc((p.job_number?p.job_number+' · ':'')+p.name)+'<small>'+esc(p.customer_address||'')+'</small></div>';}).join('')||'<div style="cursor:default;color:#6B7C6F">Ingen sager fundet</div>';
      box.querySelectorAll('[data-p]').forEach(function(el){el.onclick=function(){act(async function(){await api('/api/supinv/'+id,{method:'PUT',body:{project_id:Number(el.dataset.p)}});return api('/api/supinv/'+id+'/approve',{method:'POST',body:{project_id:Number(el.dataset.p)}});},'Bogført på sagen');};});}catch(e){}};
    inp.oninput=function(){clearTimeout(t);t=setTimeout(run,220);};run();inp.focus();});
  r.querySelectorAll('[data-cat]').forEach(function(sel){sel.onchange=function(){var n=r.querySelector('[data-newcat="'+sel.dataset.cat+'"]');n.style.display=sel.value==='__new'?'':'none';if(sel.value==='__new')n.focus();};});
}
var A={
  sync:function(){act(function(){return api('/api/supinv/sync',{method:'POST'});},function(r){return r&&r.skipped?'Hentning kører allerede':((r&&r.added)||0)+' nye fakturaer hentet';});toast('Henter fra debitor@…');},
  setup:function(){S.setup=!S.setup;render();},closesetup:function(){S.setup=false;render();},
  google:function(){act(async function(){var r=await api('/api/supinv/google-auth-url');location.href=r.url;});},
  savealias:function(){var v=document.getElementById('si-alias').value;act(async function(){await api('/api/supinv/alias',{method:'PUT',body:{email:v}});S.setup=false;},'Gemt — henter fakturaer');},
  gdisconnect:function(){if(!confirm('Afbryd forbindelsen til Google?'))return;act(async function(){await api('/api/supinv/google-disconnect',{method:'POST',body:{}});},'Afbrudt');},
  connect:function(){var body={email:document.getElementById('si-email').value,username:(document.getElementById('si-user')||{}).value||'',password:document.getElementById('si-pw').value,imap_host:document.getElementById('si-host').value,imap_port:document.getElementById('si-port').value};
    act(async function(){var r=await api('/api/supinv/account',{method:'PUT',body:body});S.setup=false;return r;},'Forbundet — fakturaerne hentes nu i baggrunden');},
  upload:function(){var i=document.createElement('input');i.type='file';i.accept='application/pdf';i.multiple=true;i.onchange=async function(){var fs=[].slice.call(i.files);toast('Læser '+fs.length+' PDF…');
    for(var k=0;k<fs.length;k++){await new Promise(function(res){var fr=new FileReader();fr.onload=async function(){try{await api('/api/supinv/upload',{method:'POST',body:{data_uri:fr.result,filename:fs[k].name}});}catch(e){toast(e.message,true);}res();};fr.readAsDataURL(fs[k]);});}
    S.tab='pending';load();};i.click();},
  yes:function(id){act(function(){return api('/api/supinv/'+id+'/approve',{method:'POST',body:{}});},'Bogført på sagen');},
  all:function(){act(function(){return api('/api/supinv/approve-all',{method:'POST',body:{}});},function(r){return r.ok+' fakturaer bogført'+(r.errors&&r.errors.length?' · '+r.errors.length+' mangler noget':'');});},
  case:function(id){S.open[id]=S.open[id]==='case'?'':'case';render();},
  drift:function(id){S.open[id]=S.open[id]==='drift'?'':'drift';render();},
  driftok:function(id){var sel=S.root.querySelector('[data-cat="'+id+'"]');var cat=sel.value==='__new'?S.root.querySelector('[data-newcat="'+id+'"]').value.trim():sel.value;
    if(!cat){toast('Vælg en kategori',true);return;}act(function(){return api('/api/supinv/'+id+'/drift',{method:'POST',body:{category:cat}});},'Bogført som drift · '+cat);},
  ignore:function(id){act(function(){return api('/api/supinv/'+id+'/ignore',{method:'POST',body:{}});},'Markeret som ikke relevant');},
  refundon:function(id){act(function(){return api('/api/supinv/'+id+'/refund',{method:'POST',body:{received:true}});},'Markeret som modtaget');},
  refundoff:function(id){act(function(){return api('/api/supinv/'+id+'/refund',{method:'POST',body:{received:false}});},'Står som afventer igen');},
  clearfilt:function(){S.type='';S.from='';S.to='';S.supplier='';clearSel();load();},
  tokn:function(id){act(function(){return api('/api/supinv/'+id+'/doctype',{method:'POST',body:{doc_type:'kreditnota'}});},'Ændret til kreditnota');},
  tofak:function(id){act(function(){return api('/api/supinv/'+id+'/doctype',{method:'POST',body:{doc_type:'faktura'}});},'Ændret til faktura');},
  undo:function(id){act(function(){return api('/api/supinv/'+id+'/undo',{method:'POST'});},'Fortrudt — fakturaen venter igen');}
};
function injectCss(){if(document.getElementById('si-css'))return;var s=document.createElement('style');s.id='si-css';s.textContent=CSS;document.head.appendChild(s);}
window.SUPINV={open:function(root){injectCss();
  if(!root.querySelector('.si-host'))root.innerHTML='<div class="page-head"><div><div class="page-title">📥 Leverandørfakturaer</div><div class="page-sub">Hentes automatisk fra debitor@gulvmaster.dk. Programmet foreslår sagen — du godkender med Ja.</div></div></div><div class="si-host"></div>';
  S.root=root.querySelector('.si-host');load();}};
})();
