// v3.7.0 — Planlægning › Besøg › Fejl & mangler (server: GET /api/rework-overview).
// Alle sagers fejl & mangler på én liste. "+ Fejl & mangler" genbruger den
// eksisterende formular (openReworkModal), så booking/rapport virker som før.
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};if(o.body){h['Content-Type']='application/json';}var r=await fetch(p,{method:o.method||'GET',headers:h,body:o.body?JSON.stringify(o.body):undefined});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||'Fejl');return d;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function dk(d){if(!d)return '';var x=new Date(String(d).slice(0,10)+'T12:00:00');return isNaN(x)?String(d):x.toLocaleDateString('da-DK',{day:'numeric',month:'short'});}
function toast(m,bad){var t=document.createElement('div');t.className='rw2-toast'+(bad?' bad':'');t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},2600);}
var CSS=''+
'.rw2{max-width:1180px;margin:0 auto;font-family:"DM Sans",system-ui,sans-serif;color:#13211A}'+
'.rw2-h{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:6px 0 16px}.rw2-h h1{font-size:28px;font-weight:600;margin:0;letter-spacing:-.01em}.rw2-h p{margin:4px 0 0;color:#6B7C6F;font-size:14px}'+
'.rw2-new{border:0;background:#003509;color:#fff;border-radius:10px;padding:11px 16px;font:700 14px "DM Sans";cursor:pointer}.rw2-new:hover{background:#0B4A17}'+
'.rw2-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}'+
'.rw2-chip{font:600 13px "DM Sans";border-radius:999px;padding:7px 13px;background:#fff;border:1px solid #E2E7E2;color:#33443A;cursor:pointer}.rw2-chip span{color:#8A9A8E;margin-left:4px;font-weight:500}.rw2-chip.on{background:#13211A;border-color:#13211A;color:#fff}.rw2-chip.on span{color:#B8C7BC}'+
'.rw2-q{margin-left:auto;border:1px solid #E2E7E2;border-radius:10px;padding:9px 12px;font:14px "DM Sans";min-width:260px;background:#fff}'+
'.rw2-list{background:#fff;border:1px solid #E7EAE5;border-radius:16px;overflow:hidden}'+
'.rw2-row{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1.1fr) minmax(0,1.3fr) auto;gap:16px;align-items:center;padding:14px 18px;border-top:1px solid #F0F2EF}.rw2-row:first-child{border-top:0}'+
'.rw2-t{font-weight:600;font-size:14.5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.rw2-s{font-size:12.5px;color:#6B7C6F;margin-top:3px;line-height:1.45}'+
'.rw2-p{font-size:11px;font-weight:700;border-radius:999px;padding:2px 8px;white-space:nowrap}.rw2-p.open{background:#FFF1DF;color:#8A4B00}.rw2-p.followup{background:#FCEBEB;color:#A32D2D}.rw2-p.done{background:#E3F2E8;color:#1C7A3D}'+
'.rw2-a{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}'+
'.rw2-b{font:600 12.5px "DM Sans";border-radius:999px;padding:7px 13px;border:1px solid #CFD8D1;background:#fff;color:#13211A;cursor:pointer;white-space:nowrap}.rw2-b:hover{border-color:#003509}'+
'.rw2-empty{padding:44px 20px;text-align:center;color:#6B7C6F}.rw2-empty b{display:block;font-size:17px;color:#13211A;margin-bottom:4px}'+
'.rw2-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#003509;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;opacity:0;transition:.25s;z-index:4200}.rw2-toast.bad{background:#A32D2D}.rw2-toast.on{opacity:1;transform:translate(-50%,0)}'+
'@media(max-width:900px){.rw2-row{grid-template-columns:minmax(0,1fr)}.rw2-a{justify-content:flex-start}.rw2-q{margin-left:0;min-width:0;width:100%}}';
var S={root:null,rows:[],f:'open',q:''};
var ST={open:'Åben',followup:'Kræver opfølgning',done:'Rettet'};
function filtered(){var q=S.q.toLowerCase();return S.rows.filter(function(r){
  if(S.f==='open'&&r.status==='done')return false;if(S.f==='followup'&&r.status!=='followup')return false;if(S.f==='done'&&r.status!=='done')return false;
  if(q&&(r.title+' '+r.project_name+' '+(r.job_number||'')+' '+(r.customer_address||'')+' '+(r.booked_name||'')).toLowerCase().indexOf(q)<0)return false;return true;});}
function render(){
  var c={open:0,followup:0,done:0};S.rows.forEach(function(r){c[r.status==='done'?'done':'open']++;if(r.status==='followup')c.followup++;});
  var list=filtered();
  var host=S.root.querySelector('.rw2-body');
  S.root.querySelector('.rw2-bar').innerHTML=[['open','Åbne',c.open],['followup','Kræver opfølgning',c.followup],['done','Rettede',c.done],['all','Alle',S.rows.length]].map(function(t){return '<button class="rw2-chip'+(S.f===t[0]?' on':'')+'" data-f="'+t[0]+'">'+t[1]+'<span>'+t[2]+'</span></button>';}).join('')+'<input class="rw2-q" placeholder="Søg sag, adresse eller medarbejder" value="'+esc(S.q)+'">';
  host.innerHTML=list.length?'<div class="rw2-list">'+list.map(function(r){
    var rep=r.reports?(r.last_ok===false||r.last_followup?'⚠ '+esc(r.last_followup||'Ikke alt er i orden'):'✓ '+esc(r.last_done||'Alt i orden'))+' <span style="color:#8A9A8E">· '+esc(r.last_report_by||'')+' '+dk(r.last_report_at)+'</span>':'<span style="color:#8A9A8E">Ingen rapport endnu</span>';
    return '<div class="rw2-row"><div style="min-width:0"><div class="rw2-t">'+esc(r.title)+'<span class="rw2-p '+esc(r.status)+'">'+(ST[r.status]||esc(r.status))+'</span></div><div class="rw2-s">'+esc([r.job_number,r.project_name].filter(Boolean).join(' · '))+(r.customer_address?'<br>'+esc(r.customer_address):'')+'</div></div>'+
      '<div><div style="font-size:13.5px;font-weight:600">'+(r.booked_name?esc(r.booked_name):'<span style="color:#A32D2D">Ikke booket</span>')+'</div><div class="rw2-s">'+(r.booked_date?esc(dk(r.booked_date))+(r.booked_time?' kl. '+esc(String(r.booked_time).slice(0,5)):''):'Ligger i opgavepoolen')+(r.extra_cost?' · '+Math.round(r.extra_cost).toLocaleString('da-DK')+' kr ekstra':'')+'</div></div>'+
      '<div class="rw2-s" style="margin:0">'+rep+'</div>'+
      '<div class="rw2-a"><button class="rw2-b" data-open="'+r.project_id+'">Åbn sag</button>'+(r.status==='done'?'<button class="rw2-b" data-st="open" data-id="'+r.id+'">Genåbn</button>':'<button class="rw2-b" data-st="done" data-id="'+r.id+'">Markér rettet</button>')+'</div></div>';}).join('')+'</div>'
   :'<div class="rw2-list"><div class="rw2-empty"><b>'+(S.f==='done'?'Ingen rettede endnu':'Ingen åbne fejl & mangler')+'</b>'+(S.q?'Prøv en anden søgning.':'Tryk "+ Fejl & mangler" for at booke et besøg på en sag.')+'</div></div>';
  S.root.querySelectorAll('[data-f]').forEach(function(b){b.onclick=function(){S.f=b.dataset.f;render();};});
  var qi=S.root.querySelector('.rw2-q');qi.oninput=function(){S.q=qi.value;var pos=qi.selectionStart;render();var n=S.root.querySelector('.rw2-q');n.focus();n.setSelectionRange(pos,pos);};
  host.querySelectorAll('[data-open]').forEach(function(b){b.onclick=function(){if(window.openProjectDetail)window.openProjectDetail(Number(b.dataset.open));};});
  host.querySelectorAll('[data-st]').forEach(function(b){b.onclick=async function(){try{await api('/api/rework/'+b.dataset.id,{method:'PUT',body:{status:b.dataset.st}});toast(b.dataset.st==='done'?'Markeret som rettet':'Genåbnet');load();}catch(e){toast(e.message,true);}};});
}
async function load(){try{S.rows=await api('/api/rework-overview');}catch(e){S.rows=[];toast(e.message,true);}render();}
function injectCss(){if(document.getElementById('rw2-css'))return;var s=document.createElement('style');s.id='rw2-css';s.textContent=CSS;document.head.appendChild(s);}
window.addEventListener('gm-rework-changed',function(){if(S.root&&document.querySelector('#page-rework.active'))load();});
window.REWORK={open:function(root){injectCss();
  if(!root.querySelector('.rw2')){root.innerHTML='<div class="rw2"><div class="rw2-h"><div><h1>Fejl &amp; mangler</h1><p>Alle rettelser på tværs af sagerne — hvem er booket, og hvad viste rapporten.</p></div><button class="rw2-new" id="rw2-new">+ Fejl &amp; mangler</button></div><div class="rw2-bar"></div><div class="rw2-body"><div class="rw2-list"><div class="rw2-empty">Henter…</div></div></div></div>';
    root.querySelector('#rw2-new').onclick=function(){if(window.openReworkModal)window.openReworkModal({});};}
  S.root=root.querySelector('.rw2');load();}};
})();
