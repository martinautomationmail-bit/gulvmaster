// v3.45.0 — medarbejderens side: hvem er ansvarlig på sagen? (server: pm.js)
// Fylder alle <div data-pl-project="<projekt-id>"> med Ahmed (teknisk ansvarlig)
// og sagens projektleder, med billede, rolle og ring op-knap.
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
var CSS='.plx{background:#F6F5F0;border-radius:16px;padding:12px;margin:10px 0 12px;font-family:inherit;color:#17231B}'+
'.plx-t{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#7C8A80;margin:0 0 8px 2px}'+
'.plx-g{display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
'.plx-c{background:#fff;border-radius:14px;padding:12px 8px;text-align:center;display:flex;flex-direction:column;align-items:center}'+
'.plx-av{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;font-size:23px;background-size:cover;background-position:center}'+
'.plx-c b{display:block;font-size:14.5px;margin-top:8px}.plx-c small{display:block;font-size:11.5px;color:#5F6B62;line-height:1.35}.plx-c .ro{font-weight:600;color:#3D4A41}'+
'.plx-b{margin-top:auto;display:block;width:100%;box-sizing:border-box;background:#003509;color:#fff!important;border-radius:8px;font-size:13px;font-weight:600;padding:9px 6px;text-decoration:none}'+
'.plx-b.off{background:#E7E5DE;color:#7C8A80!important}.plx-sp{height:8px;flex:none}'+
'.plx-ak{margin:10px 2px 0;font-size:12.5px;color:#5F6B62}.plx-ak a{color:#003509;font-weight:700;text-decoration:none;white-space:nowrap}'+
'.plx-q{background:#fff;border:1.5px dashed #D5D3CA;color:#7C8A80}';
function css(){if(document.getElementById('plx-css'))return;var s=document.createElement('style');s.id='plx-css';s.textContent=CSS;document.head.appendChild(s);}
var cache={},tech,akut='',pend={},timer=null;
function card(p,role,what){
  if(!p)return '<div class="plx-c"><span class="plx-av plx-q" aria-hidden="true">?</span><b>'+role+'</b><small>Projektleder er ikke valgt endnu</small><span class="plx-sp"></span></div>';
  var a=p.avatar?'<span class="plx-av" style="background-image:url(\''+esc(p.avatar)+'\')" role="img" aria-label="'+esc(p.name)+'"></span>':'<span class="plx-av" style="background:'+esc(p.color||'#003509')+'" aria-hidden="true">'+esc(p.initials||'?')+'</span>';
  var tel=String(p.phone||'').replace(/[^+\d]/g,'');
  return '<div class="plx-c">'+a+'<b>'+esc(p.first||p.name)+'</b><small class="ro">'+role+'</small><small>'+what+'</small><span class="plx-sp"></span>'+(tel?'<a class="plx-b" href="tel:'+tel+'">☎ Ring</a>':'<span class="plx-b off">Intet nummer</span>')+'</div>';}
function fill(el){var id=el.getAttribute('data-pl-project'),d=cache[id];if(!d||(!tech&&!d.pm)){el.innerHTML='';el.setAttribute('data-pl-done','1');return;}
  el.innerHTML='<div class="plx"><p class="plx-t">Dine ansvarlige på sagen</p><div class="plx-g">'+(tech?card(tech,'Teknisk ansvarlig','Teknik og kvalitet'):'')+card(d.pm,'Projektleder','Aftaler med kunden')+'</div>'+(akut?'<p class="plx-ak">Akut uden for arbejdstid: <a href="tel:'+akut.replace(/[^+\d]/g,'')+'">☎ '+esc(akut)+'</a></p>':'')+'</div>';el.setAttribute('data-pl-done','1');}
async function flush(){timer=null;var ids=Object.keys(pend);pend={};if(!ids.length||!tok())return;
  try{var r=await fetch('/api/pm/people?ids='+ids.join(','),{headers:{Authorization:'Bearer '+tok()}});if(!r.ok)return;var j=await r.json();tech=j.tech||null;akut=j.emergency||'';ids.forEach(function(i){cache[i]=j.projects[i]||{pm:null};});scan();}catch(e){}}
function scan(){var els=document.querySelectorAll('[data-pl-project]:not([data-pl-done])');if(!els.length)return;css();
  els.forEach(function(el){var id=el.getAttribute('data-pl-project');if(!/^\d+$/.test(id)){el.setAttribute('data-pl-done','1');return;}if(cache[id])fill(el);else{pend[id]=1;if(!timer)timer=setTimeout(flush,60);}});}
new MutationObserver(scan).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
// Projektlederen kan skifte i løbet af dagen: glem svarene efter 5 minutter.
setInterval(function(){cache={};},300000);
})();
