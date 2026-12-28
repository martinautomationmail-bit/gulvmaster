// v3.45.0 — Projektleder på hvert projekt (server: pm.js).
// 1) Popup "Hvem er projektleder?", når et projekt er oprettet og endnu ikke har en.
// 2) Oversigt over alle kørende og kommende projekter og deres projektleder (window.PM.openList()).
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};if(o.body)h['Content-Type']='application/json';
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:o.body?JSON.stringify(o.body):undefined});var j=null;try{j=await r.json();}catch(e){}
  if(!r.ok){var er=new Error((j&&j.error)||('Fejl '+r.status));er.status=r.status;throw er;}return j;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function dk(d){if(!d)return '';var x=new Date(String(d).slice(0,10)+'T12:00:00');return isNaN(x)?'':x.toLocaleDateString('da-DK',{day:'numeric',month:'short',year:'numeric'});}
function toast(m,bad){var t=document.createElement('div');t.className='pmx-toast'+(bad?' bad':'');t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},2600);}
var CSS=''+
'.pmx-ov{position:fixed;inset:0;background:rgba(23,35,27,.45);z-index:4100;display:grid;place-items:center;padding:20px;font-family:"DM Sans",system-ui,sans-serif;color:#17231B;overflow:auto}'+
'.pmx-dlg{background:#fff;border-radius:22px;box-shadow:0 30px 80px rgba(15,25,18,.35);padding:28px;width:560px;max-width:100%}'+
'.pmx-dlg h2{margin:0 0 4px;font-size:22px;font-weight:700;letter-spacing:-.01em}.pmx-sub{color:#5E6E62;font-size:14px;margin:0 0 20px}'+
'.pmx-job{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap;background:#F6F5F0;border-radius:14px;padding:12px 14px;margin-bottom:20px;font-size:13px;color:#6B786F}.pmx-job b{font-size:15px;color:#17231B}'+
'.pmx-pill{background:#E4EFE6;color:#0E4D1E;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;margin-left:auto;white-space:nowrap}'+
'.pmx-av{border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-weight:700;flex:none;background-size:cover;background-position:center;overflow:hidden}'+
'.pmx-pick{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}'+
'.pmx-card{all:unset;box-sizing:border-box;cursor:pointer;border:1.5px solid #E3E0D7;border-radius:18px;padding:22px 16px;text-align:center;display:block}'+
'.pmx-card:hover{border-color:#9FB3A4}.pmx-card.on{border-color:#003509;background:#F3F8F4;box-shadow:0 0 0 3px rgba(0,53,9,.1)}.pmx-card:focus-visible,.pmx-btn:focus-visible,.pmx-sel:focus-visible,.pmx-chip:focus-visible{outline:2px solid #257de0;outline-offset:2px}'+
'.pmx-card b{display:block;font-size:17px;margin-top:12px}.pmx-card small{color:#6B786F;font-size:13px}.pmx-card em{display:block;font-style:normal;font-size:12.5px;color:#55635A;margin-top:10px}'+
'.pmx-fix{display:flex;align-items:center;gap:12px;border-top:1px solid #ECEAE2;margin-top:20px;padding-top:16px;font-size:13.5px;color:#55635A}.pmx-fix b{color:#17231B}'+
'.pmx-btns{display:flex;gap:10px;justify-content:flex-end;align-items:center;margin-top:22px;flex-wrap:wrap}.pmx-more{margin-right:auto;font-size:13px;color:#6B786F}'+
'.pmx-btn{all:unset;box-sizing:border-box;cursor:pointer;padding:11px 18px;border-radius:8px;font-weight:600;font-size:14px;border:1px solid #D5D3CA;background:#fff;color:#17231B}.pmx-btn:hover{border-color:#003509}'+
'.pmx-btn.p{background:#003509;color:#fff;border-color:#003509}.pmx-btn.p:hover{background:#0B4A17}.pmx-btn[disabled]{opacity:.45;cursor:default}'+
// oversigt
'.pmx-list{background:#F3F2EC;border-radius:22px;box-shadow:0 30px 80px rgba(15,25,18,.35);width:1080px;max-width:100%;max-height:calc(100vh - 40px);display:flex;flex-direction:column;overflow:hidden}'+
'.pmx-lh{display:flex;align-items:center;gap:12px;padding:22px 26px 14px}.pmx-lh h2{margin:0;font-size:24px;font-weight:700;letter-spacing:-.02em}.pmx-lh p{margin:2px 0 0;font-size:13.5px;color:#5E6E62}.pmx-x{all:unset;cursor:pointer;margin-left:auto;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:18px;background:#fff;border:1px solid #E3E0D7}'+
'.pmx-lb{overflow:auto;padding:0 26px 26px}'+
'.pmx-ppl{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-bottom:16px}'+
'.pmx-pc{background:#fff;border:1px solid #ECEAE2;border-radius:18px;padding:16px;box-shadow:0 1px 2px rgba(15,25,18,.04),0 10px 28px rgba(15,25,18,.05)}'+
'.pmx-pc .top{display:flex;gap:12px;align-items:center;margin-bottom:12px}.pmx-pc .top b{display:block;font-size:16px}.pmx-pc .top small{font-size:12.5px;color:#6B786F}.pmx-pc .n{margin-left:auto;text-align:right}.pmx-pc .n b{font-size:24px;line-height:1}.pmx-pc .n small{display:block}'+
'.pmx-pc label{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8A9A8E;margin:8px 0 4px}'+
'.pmx-pc input{width:100%;box-sizing:border-box;border:1px solid #E3E0D7;border-radius:10px;padding:8px 10px;font:500 13.5px "DM Sans",system-ui,sans-serif;color:#17231B;background:#FBFAF7}.pmx-pc input:focus{outline:2px solid #257de0;outline-offset:1px}'+
'.pmx-ak{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#fff;border:1px solid #ECEAE2;border-radius:14px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#5E6E62}.pmx-ak label{font-weight:700;color:#17231B}.pmx-ak input{width:150px;border:1px solid #E3E0D7;border-radius:10px;padding:8px 10px;font:600 13.5px "DM Sans",system-ui,sans-serif;background:#FBFAF7;color:#17231B}'+
'.pmx-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0 12px}'+
'.pmx-chip{all:unset;box-sizing:border-box;cursor:pointer;font-weight:600;font-size:13px;border-radius:999px;padding:7px 13px;background:#fff;border:1px solid #E3E0D7;color:#3D4A41}.pmx-chip span{color:#8A9A8E;margin-left:5px;font-weight:500}.pmx-chip.on{background:#003509;border-color:#003509;color:#fff}.pmx-chip.on span{color:#CFE0D3}'+
'.pmx-tb{background:#fff;border:1px solid #ECEAE2;border-radius:18px;overflow:hidden}'+
'.pmx-row{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1.1fr) minmax(0,.7fr) 220px;gap:14px;align-items:center;padding:12px 18px;border-top:1px solid #F0EFE9;font-size:13.5px}.pmx-row:first-child{border-top:0}'+
'.pmx-row.hd{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8A9A8E;background:#FBFAF7}'+
'.pmx-row b{font-size:14.5px}.pmx-row small{display:block;color:#6B786F;font-size:12.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.pmx-st{display:inline-block;max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;background:#EFEDE6;color:#4A5A4E;white-space:nowrap}'+
'.pmx-who{display:flex;align-items:center;gap:8px}.pmx-sel{flex:1;min-width:0;border:1px solid #E3E0D7;border-radius:10px;padding:8px 9px;font:600 13px "DM Sans",system-ui,sans-serif;background:#fff;color:#17231B;cursor:pointer}.pmx-sel.none{border-color:#E0B66A;background:#FFF8EA;color:#7A5300}'+
'.pmx-none{width:30px;height:30px;border-radius:50%;border:1.5px dashed #C9B48A;display:inline-grid;place-items:center;color:#A07A2A;font-size:14px;flex:none}'+
'.pmx-empty{padding:36px 20px;text-align:center;color:#6B786F}'+
'.pmx-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#003509;color:#fff;padding:10px 16px;border-radius:10px;font:14px "DM Sans",system-ui,sans-serif;opacity:0;transition:.25s;z-index:4300}.pmx-toast.on{opacity:1;transform:translate(-50%,0)}.pmx-toast.bad{background:#A32D2D}'+
'.pmx-open{position:relative}.pmx-open i{font-style:normal;background:#C8572B;color:#fff;border-radius:999px;font-size:11px;font-weight:700;padding:1px 6px;margin-left:6px}'+
// v3.47.0 — siden Projektledere under Planlægning (forslag A) + projektleder i toppen af projektet
'.pmb{font-family:"DM Sans",system-ui,sans-serif;color:#17231B;padding:22px 26px 40px;max-width:1500px}'+
'.pmb-h{display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap;margin-bottom:18px}.pmb-h h1{margin:0;font-size:26px;font-weight:700;letter-spacing:-.02em}.pmb-h p{margin:4px 0 0;color:#5E6E62;font-size:14px}.pmb-h .pmx-btn{margin-left:auto;padding:9px 14px;font-size:13.5px}'+
'.pmb-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;align-items:start}'+
'.pmb-col{background:#fff;border:1px solid #E6E2D8;border-radius:16px;padding:18px;box-shadow:0 1px 2px rgba(15,25,18,.04),0 10px 28px rgba(15,25,18,.05)}'+
'.pmb-ch{display:flex;align-items:center;gap:12px;margin-bottom:6px}.pmb-ch b{display:block;font-size:18px}.pmb-ch small{display:block;color:#6B786F;font-size:13px}.pmb-ch small a{color:inherit;text-decoration:none}.pmb-ch .n{margin-left:auto;font-size:28px;font-weight:700;color:#003509;line-height:1}'+
'.pmb-col.none .pmb-ch .n{color:#B3541E}'+
'.pmb-g{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8A9A8E;margin:16px 0 6px}'+
'.pmb-pr{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;width:100%;padding:9px 11px;border:1px solid #EEEAE0;border-radius:10px;margin-bottom:6px;background:#FCFBF8}.pmb-pr:hover{border-color:#9FB3A4;background:#F6F9F6}.pmb-pr:focus-visible{outline:2px solid #257de0;outline-offset:2px}'+
'.pmb-pr>span:first-child{min-width:0;flex:1}.pmb-pr b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pmb-pr small{display:block;color:#6B786F;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.pmb-st{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:999px;padding:3px 9px;font-size:11.5px;font-weight:600}.pmb-st.run{background:#E3ECDF;color:#1F6B33}.pmb-st.next{background:#FFF1D6;color:#8A5A00}.pmb-st.hold{background:#ECEAE4;color:#5D625E}'+
'.pmb-e{color:#8A9A8E;font-size:13px;padding:14px 2px}'+
'.pmb-pr{cursor:grab;-webkit-user-select:none;user-select:none;touch-action:pan-y}.pmb-pr.drag{opacity:.35}.pmb-dragging,.pmb-dragging *{cursor:grabbing!important;-webkit-user-select:none;user-select:none}.pmb-ghost{position:fixed;left:0;top:0;z-index:9999;pointer-events:none;margin:0;box-shadow:0 14px 34px rgba(13,31,16,.22);background:#fff;border-radius:10px}.pmb-col.drop{border-color:#003509;box-shadow:0 0 0 3px rgba(0,53,9,.12);background:#F6FAF6}'+
'.pmh{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;font-family:"DM Sans",system-ui,sans-serif}'+
'.pmh-c{display:inline-flex;align-items:center;gap:10px;border:1px solid #E6E2D8;background:#FCFBF8;border-radius:12px;padding:7px 14px 7px 8px;color:#17231B}.pmh-c b{display:block;font-size:14px;line-height:1.2}.pmh-c small{display:block;font-size:12px;color:#6B786F}'+
'.pmh-c.none{border-color:#E0B66A;background:#FFF8EA}.pmh-sk{all:unset;cursor:pointer;font-size:12.5px;font-weight:600;color:#003509;margin-left:6px}.pmh-sk:hover{text-decoration:underline}.pmh-sk:focus-visible{outline:2px solid #257de0;outline-offset:2px}.pmh-c .pmx-sel{flex:none;width:150px}'+
'@media(max-width:820px){.pmx-row{grid-template-columns:minmax(0,1fr)}.pmx-row.hd{display:none}.pmx-dlg{padding:20px}.pmb{padding:16px 12px 30px}.pmb-cols{grid-template-columns:minmax(0,1fr)}}';
function css(){if(document.getElementById('pmx-css'))return;var s=document.createElement('style');s.id='pmx-css';s.textContent=CSS;document.head.appendChild(s);}
function av(p,size){var st='width:'+size+'px;height:'+size+'px;font-size:'+Math.round(size*.36)+'px;';
  if(p&&p.avatar)return '<span class="pmx-av" style="'+st+'background-image:url(\''+esc(p.avatar)+'\')" role="img" aria-label="'+esc(p.name)+'"></span>';
  return '<span class="pmx-av" style="'+st+'background:'+esc((p&&p.color)||'#003509')+'" aria-hidden="true">'+esc((p&&p.initials)||'?')+'</span>';}

var S={data:null,queue:[],pick:null,open:false,list:false,f:'all',busy:false,off:false};
function snoozed(){try{var o=JSON.parse(localStorage.getItem('gm_pm_later')||'{}'),n=Date.now(),out={};Object.keys(o).forEach(function(k){if(o[k]>n)out[k]=o[k];});return out;}catch(e){return {};}}
function snooze(id){var o=snoozed();o[id]=Date.now()+4*3600*1000;try{localStorage.setItem('gm_pm_later',JSON.stringify(o));}catch(e){}}

async function load(){S.data=await api('/api/pm/overview');return S.data;}
async function check(){
  if(S.off||!tok()||S.busy)return;
  mountBtn();
  try{await load();}catch(e){if(e.status===403||e.status===401)S.off=true;return;}
  badge();drawBoard();
  if(S.list){renderList();return;}
  if(S.open)return;
  var sn=snoozed();S.queue=S.data.pending.filter(function(id){return !sn[id];});
  if(S.queue.length)showPopup();
}
function badge(){var b=document.getElementById('pmx-open-btn');if(!b||!S.data)return;var n=S.data.projects.filter(function(p){return !p.pm_user_id;}).length;b.innerHTML='👤 Projektledere'+(n?'<i title="Mangler projektleder">'+n+'</i>':'');}

// ── Popup ───────────────────────────────────────────────────────────
function project(id){return S.data.projects.find(function(p){return p.id===id;});}
function showPopup(){
  css();var id=S.queue[0],p=project(id);if(!p){S.queue.shift();if(S.queue.length)showPopup();return;}
  S.open=true;S.pick=null;var ov=document.getElementById('pmx-pop');if(!ov){ov=document.createElement('div');ov.id='pmx-pop';ov.className='pmx-ov';document.body.appendChild(ov);ov.addEventListener('click',popClick);}
  drawPopup();
}
function drawPopup(){
  var ov=document.getElementById('pmx-pop'),p=project(S.queue[0]),D=S.data,more=S.queue.length-1;
  var sub=[p.project_type,p.customer_address].filter(Boolean).map(esc).join(' · ');
  ov.innerHTML='<div class="pmx-dlg" role="dialog" aria-modal="true" aria-labelledby="pmx-h"><h2 id="pmx-h">Hvem er projektleder?</h2><p class="pmx-sub">Projektet er lige oprettet. Vælg, hvem der har ansvaret over for kunden.</p>'+
    '<div class="pmx-job"><b>'+esc([p.job_number,p.name].filter(Boolean).join(' · '))+'</b>'+(sub?'<span>'+sub+'</span>':'')+'<span class="pmx-pill">Nyt projekt</span></div>'+
    '<div class="pmx-pick">'+D.managers.map(function(m){return '<button type="button" class="pmx-card'+(S.pick===m.id?' on':'')+'" data-pick="'+m.id+'" aria-pressed="'+(S.pick===m.id)+'">'+av(m,84)+'<b>'+esc(m.first)+'</b><small>'+esc(m.title||'Projektleder')+'</small><em>Leder '+m.count+(m.count===1?' projekt':' projekter')+' lige nu</em></button>';}).join('')+'</div>'+
    (D.tech?'<div class="pmx-fix">'+av(D.tech,34)+'<span><b>'+esc(D.tech.first)+'</b> er altid teknisk ansvarlig og kommer automatisk på projektet.</span></div>':'')+
    '<div class="pmx-btns">'+(more>0?'<span class="pmx-more">'+more+(more===1?' projekt mere venter':' projekter mere venter')+'</span>':'')+'<button type="button" class="pmx-btn" data-later>Vælg senere</button><button type="button" class="pmx-btn p" data-save'+(S.pick?'':' disabled')+'>Gem projektleder</button></div></div>';
  var f=ov.querySelector(S.pick?'[data-save]':'.pmx-card');if(f)f.focus({preventScroll:true});
}
function closePopup(){var ov=document.getElementById('pmx-pop');if(ov)ov.remove();S.open=false;}
function nextPopup(){S.queue.shift();if(S.queue.length){S.pick=null;drawPopup();}else closePopup();}
async function popClick(e){
  var t=e.target.closest('[data-pick],[data-later],[data-save]');if(!t)return;
  if(t.dataset.pick){S.pick=+t.dataset.pick;drawPopup();return;}
  var id=S.queue[0];
  if(t.dataset.later!==undefined){snooze(id);nextPopup();return;}
  if(t.dataset.save!==undefined&&S.pick){S.busy=true;try{await api('/api/pm/projects/'+id,{method:'PUT',body:{pm_user_id:S.pick}});
      var m=S.data.managers.find(function(x){return x.id===S.pick;});var p=project(id);if(p)p.pm_user_id=S.pick;if(m)m.count++;toast((m?m.first:'Projektleder')+' er projektleder på '+(p?p.name:'projektet'));nextPopup();badge();}
    catch(er){toast(er.message,true);}finally{S.busy=false;}}
}

// ── Oversigt ────────────────────────────────────────────────────────
var GROUPS=[['run','Kørende'],['next','Kommende'],['hold','På hold']];
function grp(p){var s=p.status||'';if(s==='on_hold')return 'hold';if(/^naeste|^kommende|^planlagt|^ny/.test(s))return 'next';return 'run';}
function stLabel(k){var s=(S.data.stages||[]).find(function(x){return x.key===k;});return s?s.label:String(k||'').replace(/_/g,' ');}
async function openList(){css();S.list=true;var ov=document.getElementById('pmx-lst');if(!ov){ov=document.createElement('div');ov.id='pmx-lst';ov.className='pmx-ov';document.body.appendChild(ov);ov.addEventListener('click',listClick);ov.addEventListener('change',listChange);}
  ov.innerHTML='<div class="pmx-list"><div class="pmx-empty">Henter projekter…</div></div>';
  try{await load();renderList();}catch(e){ov.innerHTML='<div class="pmx-list"><div class="pmx-lh"><h2>Projektledere</h2><button class="pmx-x" data-close aria-label="Luk">✕</button></div><div class="pmx-empty">'+esc(e.message)+'</div></div>';}}
function closeList(){var ov=document.getElementById('pmx-lst');if(ov)ov.remove();S.list=false;badge();drawBoard();redrawHead();}
function renderList(){
  var ov=document.getElementById('pmx-lst');if(!ov)return;var D=S.data,all=D.projects,miss=all.filter(function(p){return !p.pm_user_id;}).length;
  var keep=ov.querySelector('.pmx-lb'),sc=keep?keep.scrollTop:0;
  var rows=all.filter(function(p){return S.f==='all'||(S.f==='none'?!p.pm_user_id:String(p.pm_user_id)===S.f);});
  var chips=[['all','Alle',all.length],['none','Mangler projektleder',miss]].concat(D.managers.map(function(m){return [String(m.id),m.first,m.count];}));
  var ppl=D.managers.concat(D.tech?[D.tech]:[]).map(function(m){var tech=m.kind==='tech';
    return '<div class="pmx-pc"><div class="top">'+av(m,52)+'<div><b>'+esc(m.name)+'</b><small>'+(tech?'Altid med på alle projekter':'Kan vælges som projektleder')+'</small></div>'+(tech?'':'<div class="n"><b>'+m.count+'</b><small>projekter</small></div>')+'</div>'+
      '<label for="pmx-t'+m.id+'">Titel</label><input id="pmx-t'+m.id+'" data-pf="title" data-uid="'+m.id+'" value="'+esc(m.title)+'" placeholder="fx Projektleder">'+
      '<label for="pmx-p'+m.id+'">Telefon</label><input id="pmx-p'+m.id+'" data-pf="phone" data-uid="'+m.id+'" value="'+esc(m.phone)+'" placeholder="Vises for medarbejdere og kunder" inputmode="tel">'+
      (tech?'':'<label for="pmx-h'+m.id+'">Arbejdstider</label><input id="pmx-h'+m.id+'" data-pf="hours" data-uid="'+m.id+'" value="'+esc(m.hours)+'" placeholder="fx man.–fre. kl. 8–16">')+'</div>';}).join('');
  var body=GROUPS.map(function(g){var rs=rows.filter(function(p){return grp(p)===g[0];});if(!rs.length)return '';
    return '<div class="pmx-row hd"><span>'+g[1]+' ('+rs.length+')</span><span>Status</span><span>Start</span><span>Projektleder</span></div>'+rs.map(function(p){var m=D.managers.find(function(x){return x.id===p.pm_user_id;});
      return '<div class="pmx-row"><div><b>'+esc(p.name)+'</b><small>'+esc([p.job_number,p.project_type,p.customer_address].filter(Boolean).join(' · '))+'</small></div><div><span class="pmx-st" title="'+esc(stLabel(p.status))+'">'+esc(stLabel(p.status))+'</span></div><div>'+(dk(p.start_date)||'<span style="color:#9AA79E">Ikke sat</span>')+'</div>'+
        '<div class="pmx-who">'+(m?av(m,30):'<span class="pmx-none" aria-hidden="true">?</span>')+'<select class="pmx-sel'+(m?'':' none')+'" data-pm="'+p.id+'" aria-label="Projektleder for '+esc(p.name)+'"><option value="">Vælg projektleder</option>'+D.managers.map(function(x){return '<option value="'+x.id+'"'+(x.id===p.pm_user_id?' selected':'')+'>'+esc(x.first)+'</option>';}).join('')+'</select></div></div>';}).join('');}).join('');
  ov.innerHTML='<div class="pmx-list" role="dialog" aria-modal="true" aria-labelledby="pmx-lh"><div class="pmx-lh"><div><h2 id="pmx-lh">Projektledere</h2><p>Alle kørende og kommende projekter. '+(miss?miss+(miss===1?' projekt mangler':' projekter mangler')+' en projektleder.':'Alle projekter har en projektleder.')+'</p></div><button type="button" class="pmx-x" data-close aria-label="Luk">✕</button></div>'+
    '<div class="pmx-lb"><div class="pmx-ppl">'+ppl+'</div><div class="pmx-ak"><label for="pmx-ak">Akutnummer uden for arbejdstid</label><input id="pmx-ak" data-ak value="'+esc(D.emergency||'')+'" inputmode="tel" placeholder="fx 20 11 91 10"><span>Vises for medarbejdere og kunder under de ansvarlige.</span></div><div class="pmx-bar">'+chips.map(function(c){return '<button type="button" class="pmx-chip'+(S.f===c[0]?' on':'')+'" data-f="'+c[0]+'">'+esc(c[1])+'<span>'+c[2]+'</span></button>';}).join('')+'</div>'+
    '<div class="pmx-tb">'+(body||'<div class="pmx-empty">Ingen projekter her.</div>')+'</div></div></div>';
  var nb=ov.querySelector('.pmx-lb');if(nb)nb.scrollTop=sc;
}
function listClick(e){if(e.target.id==='pmx-lst'||e.target.closest('[data-close]')){closeList();return;}var c=e.target.closest('[data-f]');if(c){S.f=c.dataset.f;renderList();}}
async function listChange(e){var t=e.target;
  if(t.dataset.pm){var id=+t.dataset.pm,v=t.value?+t.value:null;try{await api('/api/pm/projects/'+id,{method:'PUT',body:{pm_user_id:v}});await load();renderList();drawBoard();redrawHead();toast(v?'Projektleder gemt':'Projektleder fjernet');}catch(er){toast(er.message,true);}return;}
  if(t.dataset.ak!==undefined){try{await api('/api/pm/emergency',{method:'PUT',body:{phone:t.value}});S.data.emergency=t.value;toast('Akutnummer gemt');}catch(er){toast(er.message,true);}return;}
  if(t.dataset.pf){var uid=+t.dataset.uid,card=t.closest('.pmx-pc'),g=function(k){var el=card.querySelector('[data-pf="'+k+'"]');return el?el.value:undefined;};var b={title:g('title'),hours:g('hours')||'',phone:g('phone')};
    try{await api('/api/pm/people/'+uid,{method:'PUT',body:b});var m=S.data.managers.concat(S.data.tech?[S.data.tech]:[]).find(function(x){return x.id===uid;});if(m){m.title=b.title;m.hours=b.hours;m.phone=b.phone;}toast('Gemt');}catch(er){toast(er.message,true);}}}

// ── Siden Projektledere (Planlægning) ───────────────────────────────
var BR=null;
function goProject(id){location.hash='#project-detail/'+id;}
function prRow(p){var g=grp(p),sub=[p.job_number,p.start_date&&g!=='run'?'start '+dk(p.start_date):p.customer_address].filter(Boolean).join(' · ');
  return '<div role="button" tabindex="0" class="pmb-pr" data-go="'+p.id+'" title="Klik for at åbne. Træk til en anden projektleder for at flytte."><span><b>'+esc(p.name)+'</b><small>'+esc(sub)+'</small></span><span class="pmb-st '+g+'" title="'+esc(stLabel(p.status))+'">'+esc(stLabel(p.status))+'</span></div>';}
function colHtml(head,rows,cls,uid){
  var body=GROUPS.map(function(g){var rs=rows.filter(function(p){return grp(p)===g[0];});if(!rs.length)return '';
    return '<div class="pmb-g">'+g[1]+' · '+rs.length+'</div>'+rs.map(prRow).join('');}).join('');
  return '<section class="pmb-col'+(cls?' '+cls:'')+'" data-col="'+(uid||'')+'">'+head+(body||'<div class="pmb-e">Ingen projekter lige nu.</div>')+'</section>';}
function drawBoard(){
  if(!BR||!document.body.contains(BR)||!S.data)return;var D=S.data,all=D.projects;
  var none=all.filter(function(p){return !p.pm_user_id||!D.managers.some(function(m){return m.id===p.pm_user_id;});});
  var cols=D.managers.map(function(m){var rows=all.filter(function(p){return p.pm_user_id===m.id;});
    return colHtml('<div class="pmb-ch">'+av(m,48)+'<div><b>'+esc(m.first)+'</b><small>'+esc(m.title||'Projektleder')+(m.phone?' · <a href="tel:'+esc(String(m.phone).replace(/[^+\d]/g,''))+'">'+esc(m.phone)+'</a>':'')+'</small></div><div class="n" aria-label="'+rows.length+' projekter">'+rows.length+'</div></div>',rows,'',m.id);}).join('');
  if(none.length)cols+=colHtml('<div class="pmb-ch"><span class="pmx-none" style="width:48px;height:48px;font-size:20px" aria-hidden="true">?</span><div><b>Uden projektleder</b><small>Vælg under "Ret fordeling"</small></div><div class="n">'+none.length+'</div></div>',none,'none');
  var sc=window.scrollY;
  BR.innerHTML='<div class="pmb"><div class="pmb-h"><div><h1>Projektledere</h1><p>Hvem har hvilke projekter. Træk et projekt over til en anden projektleder for at flytte det. '+all.length+' kørende og kommende projekter'+(D.tech?', og '+esc(D.tech.first)+' er teknisk ansvarlig på dem alle':'')+'.</p></div><button type="button" class="pmx-btn" data-edit>Ret fordeling</button></div><div class="pmb-cols">'+cols+'</div></div>';
  window.scrollTo(0,sc);
}
async function board(root){css();BR=root;
  if(!root.dataset.pmb){root.dataset.pmb='1';root.addEventListener('click',function(e){if(Date.now()-(+root.dataset.pmbDragged||0)<400)return;var g=e.target.closest('[data-go]');if(g){goProject(g.dataset.go);return;}if(e.target.closest('[data-edit]'))openList();});
    root.addEventListener('keydown',function(e){if(e.key!=='Enter'&&e.key!==' ')return;var g=e.target.closest('.pmb-pr');if(g){e.preventDefault();goProject(g.dataset.go);}});
    var DG=null,clr=function(){root.querySelectorAll('.pmb-col.drop').forEach(function(c){c.classList.remove('drop');});};
    var colAt=function(x,y){var el=document.elementFromPoint(x,y);return el&&el.closest?el.closest('.pmb-col'):null;};
    var endDrag=function(){if(DG&&DG.ghost)DG.ghost.remove();if(DG&&DG.row)DG.row.classList.remove('drag');document.body.classList.remove('pmb-dragging');DG=null;clr();};
    var moveTo=async function(id,uid){var p=project(id);if(!p||(p.pm_user_id||null)===uid)return;var old=p.pm_user_id;p.pm_user_id=uid;drawBoard();
      try{await api('/api/pm/projects/'+id,{method:'PUT',body:{pm_user_id:uid}});var m=S.data.managers.find(function(x){return x.id===uid;});toast(m?m.first+' er nu projektleder på '+p.name:p.name+' har ingen projektleder nu');await load();drawBoard();badge();}
      catch(er){p.pm_user_id=old;drawBoard();toast(er.message,true);}};
    root.addEventListener('dragstart',function(e){e.preventDefault();});
    root.addEventListener('pointerdown',function(e){if(e.button)return;var r=e.target.closest('.pmb-pr');if(!r)return;DG={id:+r.dataset.go,row:r,x:e.clientX,y:e.clientY,on:false,pid:e.pointerId};});
    document.addEventListener('pointermove',function(e){if(!DG||e.pointerId!==DG.pid)return;
      if(!DG.on){if(Math.abs(e.clientX-DG.x)+Math.abs(e.clientY-DG.y)<8)return;DG.on=true;var bx=DG.row.getBoundingClientRect();DG.dx=DG.x-bx.left;DG.dy=DG.y-bx.top;var g=DG.row.cloneNode(true);g.classList.add('pmb-ghost');g.style.width=bx.width+'px';document.body.appendChild(g);DG.ghost=g;DG.row.classList.add('drag');document.body.classList.add('pmb-dragging');}
      e.preventDefault();DG.ghost.style.transform='translate('+(e.clientX-DG.dx)+'px,'+(e.clientY-DG.dy)+'px) rotate(1.5deg)';var c=colAt(e.clientX,e.clientY);if(!c||!c.classList.contains('drop')){clr();if(c)c.classList.add('drop');}});
    document.addEventListener('pointerup',function(e){if(!DG||e.pointerId!==DG.pid)return;if(!DG.on){DG=null;return;}var id=DG.id,c=colAt(e.clientX,e.clientY);endDrag();root.dataset.pmbDragged=String(Date.now());if(c&&root.contains(c))moveTo(id,c.dataset.col?+c.dataset.col:null);});
    document.addEventListener('pointercancel',function(){if(DG)endDrag();});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&DG&&DG.on)endDrag();});}
  if(!S.data)root.innerHTML='<div class="pmb"><div class="pmb-e">Henter projekter…</div></div>';else drawBoard();
  try{await load();drawBoard();}catch(e){root.innerHTML='<div class="pmb"><div class="pmb-h"><div><h1>Projektledere</h1></div></div><div class="pmb-e">'+esc(e.status===403?'Du har ikke adgang til denne side.':e.message)+'</div></div>';}}

// ── Projektleder i toppen af projektsiden ───────────────────────────
var HD={el:null,id:null,edit:false};
function redrawHead(){if(!HD.el||!document.body.contains(HD.el)||!S.data)return;var D=S.data,p=project(HD.id);if(!p){HD.el.innerHTML='';return;}
  var m=D.managers.find(function(x){return x.id===p.pm_user_id;});
  var sel='<select class="pmx-sel'+(m?'':' none')+'" data-hpm aria-label="Projektleder"><option value="">Vælg projektleder</option>'+D.managers.map(function(x){return '<option value="'+x.id+'"'+(x.id===p.pm_user_id?' selected':'')+'>'+esc(x.first)+'</option>';}).join('')+'</select>';
  var pl=m&&!HD.edit?'<span class="pmh-c">'+av(m,36)+'<span><b>'+esc(m.first)+'</b><small>'+esc(m.title||'Projektleder')+'</small></span><button type="button" class="pmh-sk" data-hsk>Skift</button></span>'
    :'<span class="pmh-c'+(m?'':' none')+'">'+(m?av(m,36):'<span class="pmx-none" style="width:36px;height:36px" aria-hidden="true">?</span>')+'<span><small>Projektleder</small>'+sel+'</span></span>';
  HD.el.innerHTML='<div class="pmh">'+pl+(D.tech?'<span class="pmh-c">'+av(D.tech,36)+'<span><b>'+esc(D.tech.first)+'</b><small>'+esc(D.tech.title||'Teknisk ansvarlig')+'</small></span></span>':'')+'</div>';}
async function head(el,id){if(!el||S.off)return;css();HD.el=el;HD.id=+id;HD.edit=false;
  if(!el.dataset.pmh){el.dataset.pmh='1';
    el.addEventListener('click',function(e){if(e.target.closest('[data-hsk]')){HD.edit=true;redrawHead();var s=HD.el.querySelector('[data-hpm]');if(s)s.focus();}});
    el.addEventListener('change',async function(e){var t=e.target;if(t.dataset.hpm===undefined)return;var v=t.value?+t.value:null;
      try{await api('/api/pm/projects/'+HD.id,{method:'PUT',body:{pm_user_id:v}});await load();HD.edit=false;redrawHead();drawBoard();badge();toast(v?'Projektleder gemt':'Projektleder fjernet');}catch(er){toast(er.message,true);}});}
  if(S.data&&project(HD.id))redrawHead();
  try{await load();redrawHead();}catch(e){if(e.status===403||e.status===401)el.innerHTML='';}}

document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(S.list)closeList();else if(S.open){snooze(S.queue[0]);nextPopup();}});

// Knap på Projekter-siden + tjek efter oprettelse af et projekt.
function mountBtn(){var nb=document.getElementById('proj-new-btn');if(!nb||document.getElementById('pmx-open-btn'))return;css();
  var b=document.createElement('button');b.type='button';b.id='pmx-open-btn';b.className='bly-btn pmx-open';b.style.cssText='background:#fff;color:#17231B;border:1px solid #D5D3CA';b.innerHTML='👤 Projektledere';b.addEventListener('click',openList);nb.parentNode.insertBefore(b,nb);badge();}
var of=window.fetch;
window.fetch=function(input,init){var p=of.apply(this,arguments);try{var url=typeof input==='string'?input:(input&&input.url)||'',m=((init&&init.method)||'GET').toUpperCase();
  if(m==='POST'&&/\/api\/projects\/?$/.test(url.split('?')[0]))p.then(function(r){if(r&&r.ok)setTimeout(check,400);}).catch(function(){});}catch(e){}return p;};
function start(){mountBtn();check();setInterval(function(){if(!document.hidden)check();},60000);document.addEventListener('visibilitychange',function(){if(!document.hidden)check();});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.PM={openList:openList,check:check,board:board,head:head};
})();
