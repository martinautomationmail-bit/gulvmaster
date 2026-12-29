// v3.49.0 — Sidepanel på tilbuddet: "Send til underleverandør" (server: subreq.js).
// Vælg underleverandører, linjer (uden priser) og billeder, send standardmail med
// krav og vilkår, og se svarene samlet. Åbnes med window.SUBREQ.open(quoteId).
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};if(o.body)h['Content-Type']='application/json';
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:o.body?JSON.stringify(o.body):undefined});var j=null;try{j=await r.json();}catch(e){}
  if(!r.ok){var er=new Error((j&&j.error)||('Fejl '+r.status));er.status=r.status;throw er;}return j;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function kr(n){return (n==null||isNaN(Number(n)))?'–':Math.round(Number(n)).toLocaleString('da-DK')+' kr.';}
function dk(d){if(!d)return '';var x=new Date(String(d).slice(0,10)+'T12:00:00');return isNaN(x)?'':x.toLocaleDateString('da-DK',{day:'numeric',month:'short',year:'numeric'});}
function dkt(d){if(!d)return '';var x=new Date(d);return isNaN(x)?'':x.toLocaleString('da-DK',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}
function head(t){t=String(t||'');var i=t.indexOf('\n');return i>0?t.slice(0,i):t;}
function rest(t){t=String(t||'');var i=t.indexOf('\n');return i>0?t.slice(i+1).trim():'';}
var CSS=''+
'.sbq-bg{position:fixed;inset:0;background:rgba(23,35,27,.38);z-index:4050}'+
'.sbq{position:fixed;top:0;right:0;bottom:0;width:520px;max-width:100vw;background:#FAF9F6;z-index:4051;display:flex;flex-direction:column;box-shadow:-18px 0 50px rgba(15,25,18,.22);font-family:"DM Sans",system-ui,sans-serif;color:#17231A;font-size:13.5px;line-height:1.45}'+
'.sbq *{box-sizing:border-box}'+
'.sbq-h{display:flex;align-items:flex-start;gap:10px;padding:18px 20px 12px;background:#fff;border-bottom:1px solid #E8E6DF}.sbq-h h2{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em}.sbq-h p{margin:2px 0 0;color:#6B7A6F;font-size:12.5px}'+
'.sbq-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:8px;display:grid;place-items:center;font-size:20px;color:#55635A}.sbq-x:hover{background:#F0EEE8}'+
'.sbq-tabs{display:flex;gap:4px;padding:10px 20px 0;background:#fff;border-bottom:1px solid #E8E6DF}.sbq-tab{all:unset;cursor:pointer;padding:8px 12px;font-weight:600;color:#6B7A6F;border-bottom:2px solid transparent;margin-bottom:-1px}.sbq-tab.on{color:#003509;border-color:#003509}'+
'.sbq-b{flex:1;overflow:auto;padding:16px 20px 24px}'+
'.sbq-l{font-size:11px;font-weight:700;letter-spacing:.06em;color:#6B7A6F;text-transform:uppercase;margin:18px 0 7px;display:flex;align-items:center;gap:8px}.sbq-l:first-child{margin-top:0}.sbq-l a{margin-left:auto;text-transform:none;letter-spacing:0;font-weight:600;color:#003509;cursor:pointer;font-size:12px}'+
'.sbq-in,.sbq-ta{font:inherit;color:#17231A;width:100%;border:1px solid #D5D3CA;border-radius:8px;padding:8px 10px;background:#fff}.sbq-ta{resize:vertical;min-height:60px}.sbq-in:focus-visible,.sbq-ta:focus-visible,.sbq-btn:focus-visible,.sbq-v:focus-visible,.sbq-tab:focus-visible,.sbq-x:focus-visible,.sbq-seg button:focus-visible{outline:2px solid #257de0;outline-offset:2px}'+
'.sbq-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sbq-hint{color:#6B7A6F;font-size:12px;margin:5px 0 0}'+
'.sbq-v{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;border:1px solid #D5D3CA;border-radius:999px;padding:6px 11px;margin:0 6px 6px 0;font-weight:600;font-size:12.5px;background:#fff}.sbq-v small{font-weight:500;color:#6B7A6F}.sbq-v.on{background:#EAF3EC;border-color:#003509;color:#003509}.sbq-v.on small{color:#2F5E3A}'+
'.sbq-dd{position:relative}.sbq-ddb{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:8px;width:100%;border:1px solid #D5D3CA;border-radius:8px;padding:9px 11px;background:#fff;font-weight:600}.sbq-ddb span{color:#6B7A6F;font-weight:500}.sbq-ddb i{margin-left:auto;font-style:normal;color:#55635A}.sbq-ddb:focus-visible{outline:2px solid #257de0;outline-offset:2px}'+
'.sbq-ddl{margin-top:4px;background:#fff;border:1px solid #D5D3CA;border-radius:10px;box-shadow:0 12px 30px rgba(15,25,18,.14);max-height:300px;overflow:auto;padding:4px 0}.sbq-ddg{font-size:11px;font-weight:700;letter-spacing:.06em;color:#6B7A6F;text-transform:uppercase;padding:9px 12px 3px}'+
'.sbq-ddo{display:flex;align-items:center;gap:9px;padding:7px 12px;cursor:pointer}.sbq-ddo:hover{background:#F6F5F0}.sbq-ddo input{width:16px;height:16px;accent-color:#003509;flex:none;margin:0}.sbq-ddo b{font-weight:600}.sbq-ddo small{color:#6B7A6F;margin-left:auto;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}'+
'.sbq-chips{margin-top:8px}.sbq-chip{display:inline-flex;align-items:center;gap:6px;background:#EAF3EC;border:1px solid #BFD9C4;color:#0F4A1B;border-radius:999px;padding:4px 6px 4px 11px;margin:0 6px 6px 0;font-weight:600;font-size:12.5px}.sbq-chip button{all:unset;cursor:pointer;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:14px}.sbq-chip button:hover{background:#CFE3D3}'+
'.sbq-fb{font-size:12px;margin:4px 0 0}.sbq-fb.ok{color:#0E4D1E}.sbq-fb.bad{color:#8A1C1C}.sbq-lnk{all:unset;cursor:pointer;color:#003509;font-weight:600;font-size:12.5px;margin-top:8px;display:inline-block}.sbq-lnk:focus-visible{outline:2px solid #257de0;outline-offset:2px}'+
'.sbq-pv{position:fixed;inset:0;z-index:4120;background:rgba(23,35,27,.55);display:grid;place-items:center;padding:20px;font-family:"DM Sans",system-ui,sans-serif}.sbq-pvd{background:#fff;border-radius:16px;width:860px;max-width:100%;height:calc(100vh - 40px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px rgba(15,25,18,.35)}.sbq-pvh{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid #E8E6DF}.sbq-pvh b{font-size:15px}.sbq-pvh small{display:block;color:#6B7A6F;font-size:12.5px}.sbq-pvd iframe{flex:1;border:0;width:100%;background:#FAF9F6}'+
'.sbq-card{background:#fff;border:1px solid #E8E6DF;border-radius:12px;padding:4px 12px}'+
'.sbq-ln{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid #F0EEE8}.sbq-ln:first-child{border-top:0}.sbq-ln input[type=checkbox]{width:17px;height:17px;margin:2px 0 0;accent-color:#003509;flex:none}.sbq-ln .t{flex:1;min-width:0}.sbq-ln b{display:block;font-weight:600}.sbq-ln small{display:block;color:#6B7A6F;white-space:pre-line}.sbq-ln .q{white-space:nowrap;font-weight:600;color:#33423A}.sbq-ln.off .t,.sbq-ln.off .q{opacity:.45}.sbq-ln a{font-size:12px;color:#003509;cursor:pointer;font-weight:600}'+
'.sbq-ph{display:flex;flex-wrap:wrap;gap:8px}.sbq-ph .p{position:relative;width:76px;height:60px;border-radius:9px;background:#E9E6DD center/cover no-repeat;border:2px solid transparent}.sbq-ph .p.sel{border-color:#003509}.sbq-ph .p button{all:unset;cursor:pointer;position:absolute;top:-7px;right:-7px;width:20px;height:20px;border-radius:50%;background:#17231A;color:#fff;display:grid;place-items:center;font-size:13px}.sbq-ph .pick{cursor:pointer}'+
'.sbq-add{all:unset;cursor:pointer;width:76px;height:60px;border-radius:9px;border:1.5px dashed #B9C2BB;display:grid;place-items:center;color:#55635A;font-weight:700;font-size:12px;text-align:center;background:#fff}'+
'.sbq-seg{display:inline-flex;border:1px solid #D5D3CA;border-radius:9px;overflow:hidden;background:#fff}.sbq-seg button{all:unset;cursor:pointer;padding:7px 12px;font-weight:600;font-size:12.5px}.sbq-seg button.on{background:#003509;color:#fff}'+
'.sbq-mail{background:#fff;border:1px solid #E8E6DF;border-radius:12px;padding:11px 13px;color:#44524A;font-size:12.5px}.sbq-mail b{color:#17231A}'+
'.sbq-warn{background:#FFF6E0;border:1px solid #F0D48A;color:#6B4E00;border-radius:10px;padding:9px 12px;font-size:12.5px;margin-top:8px}'+
'.sbq-f{padding:12px 20px 16px;background:#fff;border-top:1px solid #E8E6DF}.sbq-f .s{color:#55635A;font-size:12.5px;margin-bottom:8px}'+
'.sbq-btn{all:unset;box-sizing:border-box;cursor:pointer;padding:10px 16px;border-radius:8px;font-weight:700;font-size:13.5px;border:1px solid #D5D3CA;background:#fff;color:#17231A;text-align:center}.sbq-btn.p{background:#003509;color:#fff;border-color:#003509}.sbq-btn.p:hover{background:#0B4A17}.sbq-btn[disabled]{opacity:.5;cursor:default}.sbq-btn.w{display:block;width:100%}.sbq-btn.sm{padding:6px 10px;font-size:12.5px;font-weight:600}.sbq-btn.d{color:#8A1C1C}'+
'.sbq-rq{background:#fff;border:1px solid #E8E6DF;border-radius:12px;padding:13px 14px;margin-bottom:12px}.sbq-rq h3{margin:0;font-size:15px}.sbq-rq .m{color:#6B7A6F;font-size:12.5px;margin:2px 0 8px}'+
'.sbq-rc{border-top:1px solid #F0EEE8;padding:9px 0}.sbq-rc .r1{display:flex;align-items:center;gap:8px}.sbq-rc .r1 b{font-weight:600}.sbq-rc .pr{margin-left:auto;font-weight:700;font-size:15px;white-space:nowrap}.sbq-rc .d{color:#55635A;font-size:12.5px;margin-top:3px;white-space:pre-line}'+
'.sbq-st{border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:700;background:#EEECE5;color:#55635A;white-space:nowrap}.sbq-st.ok{background:#E4EFE6;color:#0E4D1E}.sbq-st.bad{background:#FDECEC;color:#8A1C1C}.sbq-st.best{background:#003509;color:#fff}'+
'.sbq-tb{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:6px}.sbq-tb td{padding:3px 0;border-top:1px dashed #ECEAE2;vertical-align:top}.sbq-tb td:last-child{text-align:right;white-space:nowrap;font-weight:600}'+
'.sbq-empty{color:#6B7A6F;text-align:center;padding:36px 10px}'+
'.sbq-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#17231A;color:#fff;border-radius:10px;padding:10px 16px;font:600 13.5px "DM Sans",system-ui,sans-serif;z-index:4200;box-shadow:0 10px 30px rgba(0,0,0,.25)}.sbq-toast.bad{background:#8A1C1C}'+
'@media(prefers-reduced-motion:no-preference){.sbq{animation:sbqIn .18s ease-out}@keyframes sbqIn{from{transform:translateX(30px);opacity:0}to{transform:none;opacity:1}}}';
function css(){if(document.getElementById('sbq-css'))return;var s=document.createElement('style');s.id='sbq-css';s.textContent=CSS;document.head.appendChild(s);}
function toast(m,bad){var t=document.createElement('div');t.className='sbq-toast'+(bad?' bad':'');t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.remove();},bad?5200:3000);}

var S=null,root=null,bg=null;
function close(){if(root){root.remove();root=null;}if(bg){bg.remove();bg=null;}document.removeEventListener('keydown',onKey);S=null;}
function onKey(e){if(e.key==='Escape'&&root&&!e.defaultPrevented)close();}

async function open(quoteId){
  if(!quoteId)return;css();close();
  bg=document.createElement('div');bg.className='sbq-bg';bg.addEventListener('click',close);document.body.appendChild(bg);
  root=document.createElement('aside');root.className='sbq';root.setAttribute('role','dialog');root.setAttribute('aria-label','Send til underleverandør');
  root.innerHTML='<div class="sbq-h"><div><h2>Send til underleverandør</h2><p>Henter…</p></div><button class="sbq-x" aria-label="Luk">×</button></div><div class="sbq-b"></div>';
  document.body.appendChild(root);root.querySelector('.sbq-x').addEventListener('click',close);document.addEventListener('keydown',onKey);
  var d;try{d=await api('/api/quotes/'+quoteId+'/subreq/prepare');}catch(e){root.querySelector('.sbq-b').innerHTML='<div class="sbq-empty">'+esc(e.message)+'</div>';return;}
  if(!root)return;
  var dl=new Date(Date.now()+5*864e5).toISOString().slice(0,10);
  S={id:quoteId,d:d,tab:'new',title:'',place:d.quote.place||'',deadline:dl,mode:'any',note:'',
    vend:{},extra:[],lines:d.lines.map(function(l){return{id:l.id,on:false,description:l.description,unit:l.unit,quantity:l.quantity,edit:false};}),
    photos:[],showCust:false,tpl:{subject:d.templates.subject,intro:d.templates.intro,requirements:d.templates.requirements,terms:d.templates.terms},editTpl:false,confirm:false,busy:false};
  if(d.requests.length&&!d.lines.length)S.tab='ans';
  render();
}

function recipients(){var out=[];S.d.vendors.forEach(function(v){if(S.vend[v.id])out.push({user_id:v.id,name:v.name,email:v.email});});
  S.extra.forEach(function(x){var m=mails(x.email);m.forEach(function(e){out.push({name:m.length===1?(x.name||'').trim():'',email:e});});});
  var seen={};return out.filter(function(r){var k=r.email.toLowerCase();if(seen[k])return false;seen[k]=1;return true;});}
// Finder alle mailadresser i feltet, så et ekstra mellemrum eller bogstav ikke spærrer, og flere kan skrives med komma.
function mails(t){return (String(t||'').match(/[^\s@<>,;()"']+@[^\s@<>,;()"']+\.[A-Za-z]{2,}/g)||[]).map(function(e){return e.replace(/[.]+$/,'');});}
function exFb(x){var raw=String(x.email||'').trim();if(!raw)return '';var m=mails(raw);if(!m.length)return '<p class="sbq-fb bad">Mailadressen kan ikke læses endnu.</p>';return '<p class="sbq-fb ok">Sendes til '+esc(m.join(', '))+'</p>';}
function needsTerm(){return /\[xx\]/i.test(S.tpl.terms||'');}

function render(){
  if(!root||!S)return;var d=S.d,nAns=0;d.requests.forEach(function(r){r.recipients.forEach(function(x){if(x.status==='responded')nAns++;});});
  var keep=root.querySelector('.sbq-b');var sc=keep?keep.scrollTop:0;
  var h='<div class="sbq-h"><div><h2>Send til underleverandør</h2><p>'+esc(d.quote.number||'')+' · uden priser og uden kundens navn og telefon</p></div><button class="sbq-x" aria-label="Luk">×</button></div>'+
    '<div class="sbq-tabs" role="tablist"><button class="sbq-tab'+(S.tab==='new'?' on':'')+'" role="tab" aria-selected="'+(S.tab==='new')+'" data-tab="new">Ny forespørgsel</button><button class="sbq-tab'+(S.tab==='ans'?' on':'')+'" role="tab" aria-selected="'+(S.tab==='ans')+'" data-tab="ans">Sendte og svar'+(d.requests.length?' ('+nAns+')':'')+'</button></div>';
  h+='<div class="sbq-b">'+(S.tab==='new'?viewNew():viewAns())+'</div>';
  if(S.tab==='new')h+=footer();
  root.innerHTML=h;root.querySelector('.sbq-b').scrollTop=sc;
}

function viewNew(){
  var d=S.d,h='';
  if(!d.mail_ok)h+='<div class="sbq-warn">E-mail er ikke sat op på serveren, så der kan ikke sendes herfra.</div>';
  h+='<div class="sbq-l">Opgaven</div><div class="sbq-g2"><div><input class="sbq-in" data-f="title" placeholder="Overskrift, fx Gulvslibning 90 m²" value="'+esc(S.title)+'" aria-label="Overskrift"></div><div><input class="sbq-in" data-f="place" placeholder="Sted, fx 1799 København V" value="'+esc(S.place)+'" aria-label="Sted"></div></div>'+
    '<p class="sbq-hint">Underleverandøren ser overskrift og sted. Skriv opgaven i overskriften og ikke kundens navn. Skriv selv mere i Sted, hvis de skal kende adressen.</p>';
  var nV=d.vendors.filter(function(v){return S.vend[v.id];}).length;
  h+='<div class="sbq-l">Hvem skal give pris?</div>';
  if(!d.vendors.length)h+='<p class="sbq-hint">Der er ingen aktive underleverandører med e-mail under Hold & vendors.</p>';
  else{h+='<div class="sbq-dd"><button class="sbq-ddb" data-act="dd" aria-expanded="'+!!S.ddOpen+'" aria-haspopup="listbox">'+(nV?nV+' valgt':'<span>Vælg underleverandører</span>')+'<i>'+(S.ddOpen?'▴':'▾')+'</i></button>';
    if(S.ddOpen){h+='<div class="sbq-ddl" role="listbox" aria-multiselectable="true">';var g=null;d.vendors.forEach(function(v){var tr=v.trade||'Andet';if(tr!==g){g=tr;h+='<div class="sbq-ddg">'+esc(tr)+'</div>';}
      h+='<label class="sbq-ddo"><input type="checkbox" data-vc="'+v.id+'"'+(S.vend[v.id]?' checked':'')+'><b>'+esc(v.name)+'</b><small>'+esc(v.email)+'</small></label>';});h+='</div>';}
    h+='</div>';
    if(nV){h+='<div class="sbq-chips">';d.vendors.forEach(function(v){if(S.vend[v.id])h+='<span class="sbq-chip">'+esc(v.name)+'<button data-vend="'+v.id+'" aria-label="Fjern '+esc(v.name)+'">×</button></span>';});h+='</div>';}}
  S.extra.forEach(function(x,i){h+='<div class="sbq-g2" style="margin-top:8px"><input class="sbq-in" data-ex="'+i+'" data-k="name" placeholder="Navn" value="'+esc(x.name||'')+'" aria-label="Navn"><input class="sbq-in" data-ex="'+i+'" data-k="email" placeholder="E-mail, flere med komma" value="'+esc(x.email||'')+'" aria-label="E-mail" autocomplete="off" spellcheck="false"></div><div data-fb="'+i+'">'+exFb(x)+'</div>';});
  h+='<button class="sbq-lnk" data-act="extra">'+(S.extra.length?'+ Tilføj en mail mere':'+ Anden mail, som ikke står på listen')+'</button>';
  var nOn=S.lines.filter(function(l){return l.on;}).length;
  h+='<div class="sbq-l">Hvad skal de se? (uden priser)<a data-act="all">'+(nOn===S.lines.length&&nOn?'Fravælg alle':'Vælg alle')+'</a></div>';
  if(!S.lines.length)h+='<p class="sbq-hint">Tilbuddet har ingen linjer endnu.</p>';
  else{h+='<div class="sbq-card">';S.lines.forEach(function(l,i){
    h+='<div class="sbq-ln'+(l.on?'':' off')+'"><input type="checkbox" data-ln="'+i+'"'+(l.on?' checked':'')+' aria-label="'+esc(head(l.description))+'"><div class="t">'+
      (l.edit?'<textarea class="sbq-ta" data-lt="'+i+'" rows="4" aria-label="Tekst til underleverandøren">'+esc(l.description)+'</textarea>'
        :'<b>'+esc(head(l.description))+'</b>'+(rest(l.description)?'<small>'+esc(rest(l.description))+'</small>':''))+
      (l.on?'<a data-le="'+i+'">'+(l.edit?'Færdig':'Ret tekst')+'</a>':'')+'</div><span class="q">'+esc(Number(l.quantity).toLocaleString('da-DK')+' '+(l.unit||''))+'</span></div>';});h+='</div>';}
  h+='<div class="sbq-l">Billeder</div><div class="sbq-ph">';
  S.photos.forEach(function(p,i){h+='<div class="p" style="background-image:url(&quot;'+esc(p.url)+'&quot;)" role="img" aria-label="'+esc(p.name||'Billede')+'"><button data-pdel="'+i+'" aria-label="Fjern billede">×</button></div>';});
  h+='<button class="sbq-add" data-act="upload">'+(S.uploading?'Henter…':'+ Billede')+'</button>';
  if(d.photos.length)h+='<button class="sbq-add" data-act="cust">'+(S.showCust?'Skjul':'Fra kundens filer')+'</button>';
  h+='</div><input type="file" id="sbq-file" accept="image/*" multiple hidden>';
  if(S.showCust){h+='<p class="sbq-hint">Tryk på de billeder, der skal med.</p><div class="sbq-ph">';d.photos.forEach(function(p,i){var sel=S.photos.some(function(x){return x.url===p.url;});
    h+='<div class="p pick'+(sel?' sel':'')+'" data-cp="'+i+'" tabindex="0" role="button" aria-pressed="'+sel+'" aria-label="'+esc(p.name)+'" style="background-image:url(&quot;'+esc(p.url)+'&quot;)"></div>';});h+='</div>';}
  h+='<div class="sbq-l">Deres pris</div><div class="sbq-seg" role="group" aria-label="Deres pris">'+[['any','Vælg selv'],['total','Samlet pris'],['lines','Pris pr. del']].map(function(m){return '<button data-mode="'+m[0]+'" class="'+(S.mode===m[0]?'on':'')+'" aria-pressed="'+(S.mode===m[0])+'">'+m[1]+'</button>';}).join('')+'</div>';
  h+='<div class="sbq-g2"><div><div class="sbq-l">Svar senest</div><input class="sbq-in" type="date" data-f="deadline" value="'+esc(S.deadline)+'" aria-label="Svar senest"></div><div></div></div>';
  h+='<div class="sbq-l">Besked til dem (valgfri)</div><textarea class="sbq-ta" data-f="note" rows="2" placeholder="Fx opstart uge 3, nøgle hentes hos os">'+esc(S.note)+'</textarea>';
  h+='<div class="sbq-l">Mail og vilkår<a data-act="tpl">'+(S.editTpl?'Luk':'Ret mail og vilkår')+'</a></div>';
  if(S.editTpl){
    h+='<div class="sbq-mail"><div class="sbq-l">Emne</div><input class="sbq-in" data-t="subject" value="'+esc(S.tpl.subject)+'" aria-label="Emne"><div class="sbq-l">Indledning</div><textarea class="sbq-ta" data-t="intro" rows="3" aria-label="Indledning">'+esc(S.tpl.intro)+'</textarea>'+
      '<p class="sbq-hint">[opgave], [sted], [navn] og [frist] udfyldes automatisk.</p><div class="sbq-l">Krav til opgaven (ét pr. linje)</div><textarea class="sbq-ta" data-t="requirements" rows="7" aria-label="Krav til opgaven">'+esc(S.tpl.requirements)+'</textarea>'+
      '<div class="sbq-l">Vilkår (accepteres ved afgivelse af pris)</div><textarea class="sbq-ta" data-t="terms" rows="12" aria-label="Vilkår">'+esc(S.tpl.terms)+'</textarea>'+
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="sbq-btn sm p" data-act="tplsave">Gem som standard</button><button class="sbq-btn sm" data-act="tplreset">Hent original tekst</button></div></div>';
  }else{
    var reqN=String(S.tpl.requirements||'').split('\n').filter(function(x){return x.trim();}).length;
    h+='<div class="sbq-mail"><b>Emne:</b> '+esc(fill(S.tpl.subject))+'<br>'+esc(fill(S.tpl.intro))+'<br><b>Krav til opgaven:</b> '+reqN+' punkter om afdækning, oprydning, affald og billeder.<br><b>Vilkår:</b> hele teksten står nederst i mailen og på deres side. De accepterer ved at afgive pris, uden underskrift.</div>';
  }
  if(needsTerm())h+='<div class="sbq-warn">Vilkårene mangler betalingsfristen. Tryk "Ret mail og vilkår", erstat [xx] i punkt 10 med antal dage, og gem. Der kan ikke sendes før.</div>';
  return h;
}
function fill(t){return String(t||'').replace(/\[opgave\]/gi,S.title||'[opgave]').replace(/\[sted\]/gi,S.place||'[sted]').replace(/\[navn\]/gi,'[navn]').replace(/\[frist\]/gi,dk(S.deadline)||'[frist]');}
function problems(){var p=[];if(!S.title.trim())p.push('skriv en overskrift');if(!recipients().length)p.push('vælg en underleverandør');if(!S.lines.some(function(l){return l.on;}))p.push('vælg mindst én linje');if(needsTerm())p.push('udfyld betalingsfristen i vilkårene');if(!S.d.mail_ok)p.push('e-mail er ikke sat op');return p;}
function footer(){var r=recipients(),p=problems(),n=r.length;
  var s=p.length?('Mangler: '+p.join(', ')+'.'):(S.confirm?('Sendes nu til: '+r.map(function(x){return x.name||x.email;}).join(', ')+'. Tryk igen for at sende.'):(function(nl,np){return nl+(nl===1?' linje':' linjer')+' og '+np+(np===1?' billede':' billeder')+' sendes uden priser.';})(S.lines.filter(function(l){return l.on;}).length,S.photos.length));
  return '<div class="sbq-f"><div class="s" aria-live="polite">'+esc(s)+'</div><button class="sbq-btn p w" data-act="send"'+(p.length||S.busy?' disabled':'')+'>'+(S.busy?'Sender…':S.confirm?'Ja, send nu':'Send til '+n+' underleverandør'+(n===1?'':'er'))+'</button></div>';}

function stLabel(x){return x.status==='responded'?['Svaret','ok']:x.status==='opened'?['Åbnet','']:x.status==='failed'?['Mail fejlede','bad']:['Sendt',''];}
function viewAns(){var d=S.d;if(!d.requests.length)return '<div class="sbq-empty">Der er ikke sendt nogen forespørgsler på dette tilbud endnu.</div>';
  return d.requests.map(function(r){
    var best=null;r.recipients.forEach(function(x){if(x.total!=null&&(best===null||x.total<best))best=x.total;});
    var nResp=r.recipients.filter(function(x){return x.total!=null;}).length;
    var h='<div class="sbq-rq"><h3>'+esc(r.title)+(r.place?', '+esc(r.place):'')+'</h3><div class="m">Sendt '+esc(dkt(r.created_at))+(r.created_by_name?' af '+esc(r.created_by_name):'')+' · '+r.lines.length+' linjer'+(r.deadline?' · svar senest '+esc(dk(r.deadline)):'')+'<br>Jeres salgspris for de samme linjer: <b>'+kr(r.own_sell)+'</b>'+(r.own_cost?' · kostpris '+kr(r.own_cost):'')+'</div>';
    r.recipients.forEach(function(x){var st=stLabel(x),rs=x.response||{};
      h+='<div class="sbq-rc"><div class="r1"><b>'+esc(x.name||x.email)+'</b><span class="sbq-st '+st[1]+'">'+st[0]+'</span>'+(x.total!=null&&x.total===best&&nResp>1?'<span class="sbq-st best">Billigst</span>':'')+'<span class="pr">'+(x.total!=null?kr(x.total):'')+'</span></div>';
      if(x.status==='failed')h+='<div class="d">'+esc(x.mail_error||'Mailen kunne ikke sendes.')+'</div>';
      if(x.status==='responded'){
        h+='<div class="d">Svaret '+esc(dkt(x.responded_at))+(rs.name?' af '+esc(rs.name):'')+' · kan starte '+esc(dk(rs.start_date)||'ikke oplyst')+' · '+esc(rs.days?rs.days+' arbejdsdage':'arbejdsdage ikke oplyst')+(rs.message?'\n'+esc(rs.message):'')+'</div>';
        if((rs.lines||[]).length){var by={};rs.lines.forEach(function(l){by[l.line_id]=l.price;});
          h+='<table class="sbq-tb">'+r.lines.map(function(l){return '<tr><td>'+esc(head(l.description))+'</td><td>'+(by[l.id]!=null?kr(by[l.id]):'–')+'</td></tr>';}).join('')+(rs.total!=null?'<tr><td>Samlet pris oplyst</td><td>'+kr(rs.total)+'</td></tr>':'')+'</table>';}
      }
      h+='<div style="margin-top:6px;display:flex;gap:6px"><button class="sbq-btn sm" data-act="pv" data-what="mail" data-rid="'+x.id+'">Se mailen</button><button class="sbq-btn sm" data-act="pv" data-what="page" data-rid="'+x.id+'">Se deres side</button></div>';
      h+='</div>';});
    h+='<div style="margin-top:8px;text-align:right"><button class="sbq-btn sm d" data-del="'+r.id+'">'+(S.delId===r.id?'Ja, slet forespørgslen og svarene':'Slet')+'</button></div></div>';
    return h;}).join('');
}

function shrink(file){return new Promise(function(res,rej){var fr=new FileReader();fr.onerror=function(){rej(new Error('Filen kunne ikke læses'));};
  fr.onload=function(){var img=new Image();img.onerror=function(){rej(new Error('Filen er ikke et billede'));};img.onload=function(){var m=1600,w=img.width,hh=img.height,k=Math.min(1,m/Math.max(w,hh));
    var c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(hh*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.85));};img.src=fr.result;};fr.readAsDataURL(file);});}
async function upload(files){S.uploading=true;render();var fail=0;
  for(var i=0;i<files.length&&S.photos.length<20;i++){try{var data=await shrink(files[i]);var r=await api('/api/photos/upload',{method:'POST',body:{image:data,folder:'gulvmaster/underleverandoer'}});if(S&&r&&r.url)S.photos.push({url:r.url,name:files[i].name});}catch(e){fail++;}}
  if(!S)return;S.uploading=false;render();if(fail)toast(fail+' billede'+(fail===1?'':'r')+' kunne ikke hentes ind',true);}

async function preview(rid,what){
  var d;try{d=await api('/api/subreq/recipients/'+rid+'/preview');}catch(e){return toast(e.message,true);}
  var o=document.createElement('div');o.className='sbq-pv';o.setAttribute('role','dialog');o.setAttribute('aria-label','Forhåndsvisning');
  o.innerHTML='<div class="sbq-pvd"><div class="sbq-pvh"><div><b>'+(what==='mail'?'Mailen til ':'Siden, som ses af ')+esc(d.name||d.to)+'</b><small>'+(what==='mail'?'Emne: '+esc(d.subject)+' · til '+esc(d.to)+' · linket i mailen virker kun for modtageren':'Det er præcis, hvad modtageren ser, når linket åbnes. Ingen priser fra tilbuddet.')+'</small></div><div class="sbq-seg" style="margin-left:auto"><button data-w="mail" class="'+(what==='mail'?'on':'')+'">Mail</button><button data-w="page" class="'+(what==='page'?'on':'')+'">Deres side</button></div><button class="sbq-x" style="margin-left:6px" aria-label="Luk">×</button></div><iframe sandbox="" title="Forhåndsvisning"></iframe></div>';
  o.querySelector('iframe').srcdoc=what==='mail'?'<!doctype html><meta charset="utf-8"><body style="margin:0;padding:22px;background:#fff">'+d.mail_html:d.page_html;
  function shut(){o.remove();document.removeEventListener('keydown',k,true);}
  function k(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();shut();}}
  o.addEventListener('click',function(e){if(e.target===o||e.target.closest('.sbq-x'))return shut();var w=e.target.closest('[data-w]');if(w){shut();preview(rid,w.dataset.w);}});
  document.addEventListener('keydown',k,true);document.body.appendChild(o);o.querySelector('.sbq-x').focus();
}

async function send(){
  if(problems().length||S.busy)return;if(!S.confirm){S.confirm=true;render();return;}
  S.busy=true;render();
  try{var r=await api('/api/quotes/'+S.id+'/subreq',{method:'POST',body:{title:S.title.trim(),place:S.place.trim(),deadline:S.deadline,price_mode:S.mode,note:S.note.trim(),recipients:recipients(),
      lines:S.lines.filter(function(l){return l.on;}).map(function(l){return{quote_line_id:l.id,description:l.description,unit:l.unit,quantity:l.quantity};}),photos:S.photos,
      subject:S.tpl.subject,intro:S.tpl.intro,requirements:S.tpl.requirements,terms:S.tpl.terms}});
    if(!S)return;S.busy=false;S.confirm=false;S.d.requests=r.requests||S.d.requests;S.tab='ans';S.vend={};S.extra=[];render();
    if(r.failed&&r.failed.length)toast('Sendt til '+r.sent.length+'. '+r.failed.length+' mail fejlede, se listen.',true);else toast('Sendt til '+r.sent.length+' underleverandør'+(r.sent.length===1?'':'er'));
  }catch(e){if(!S)return;S.busy=false;S.confirm=false;render();toast(e.message,true);}
}

document.addEventListener('click',async function(e){
  if(!root||!S||!root.contains(e.target))return;var t=e.target.closest('[data-tab],[data-vend],[data-act],[data-le],[data-pdel],[data-cp],[data-mode],[data-del],.sbq-x');if(!t)return;
  if(t.classList.contains('sbq-x'))return close();
  if(t.dataset.tab){S.tab=t.dataset.tab;S.confirm=false;S.delId=null;return render();}
  if(t.dataset.vend){S.vend[t.dataset.vend]=!S.vend[t.dataset.vend];S.confirm=false;return render();}
  if(t.dataset.le){var l=S.lines[+t.dataset.le];l.edit=!l.edit;return render();}
  if(t.dataset.pdel){S.photos.splice(+t.dataset.pdel,1);return render();}
  if(t.dataset.cp){var p=S.d.photos[+t.dataset.cp],ix=-1;S.photos.forEach(function(x,i){if(x.url===p.url)ix=i;});if(ix>=0)S.photos.splice(ix,1);else if(S.photos.length<20)S.photos.push({url:p.url,name:p.name});return render();}
  if(t.dataset.mode){S.mode=t.dataset.mode;return render();}
  if(t.dataset.del){var id=+t.dataset.del;if(S.delId!==id){S.delId=id;return render();}
    try{await api('/api/subreq/'+id,{method:'DELETE'});S.d.requests=S.d.requests.filter(function(r){return r.id!==id;});S.delId=null;render();toast('Forespørgslen er slettet');}catch(er){toast(er.message,true);}return;}
  var a=t.dataset.act;
  if(a==='dd'){S.ddOpen=!S.ddOpen;return render();}
  if(a==='extra'){S.extra.push({name:'',email:''});render();var ins=root.querySelectorAll('[data-k=name]');if(ins.length)ins[ins.length-1].focus();return;}
  if(a==='pv'){return preview(+t.dataset.rid,t.dataset.what);}
  if(a==='all'){var all=S.lines.every(function(l){return l.on;});S.lines.forEach(function(l){l.on=!all;});S.confirm=false;return render();}
  if(a==='upload'){var f=root.querySelector('#sbq-file');if(f)f.click();return;}
  if(a==='cust'){S.showCust=!S.showCust;return render();}
  if(a==='tpl'){S.editTpl=!S.editTpl;return render();}
  if(a==='tplreset'){S.tpl=JSON.parse(JSON.stringify(S.d.defaults));return render();}
  if(a==='tplsave'){try{var r=await api('/api/subreq/templates',{method:'PUT',body:S.tpl});S.d.templates=r.templates;S.editTpl=false;render();toast('Gemt som standard');}catch(er){toast(er.message,true);}return;}
  if(a==='send')return send();
});
document.addEventListener('keydown',function(e){if(!root||!S)return;var t=e.target;if((e.key==='Enter'||e.key===' ')&&t&&t.dataset&&t.dataset.cp){e.preventDefault();t.click();}});
document.addEventListener('change',function(e){
  if(!root||!S||!root.contains(e.target))return;var t=e.target;
  if(t.id==='sbq-file'){var fs=[].slice.call(t.files||[]);t.value='';if(fs.length)upload(fs);return;}
  if(t.dataset.vc!==undefined){S.vend[t.dataset.vc]=t.checked;S.confirm=false;return render();}
  if(t.dataset.ln!==undefined){S.lines[+t.dataset.ln].on=t.checked;if(!t.checked)S.lines[+t.dataset.ln].edit=false;S.confirm=false;return render();}
});
// Tekstfelter gemmes i tilstanden, mens der skrives, uden at tegne om (så markøren bliver stående).
document.addEventListener('input',function(e){
  if(!root||!S||!root.contains(e.target))return;var t=e.target,ds=t.dataset;
  if(ds.f){S[ds.f]=t.value;foot();}
  else if(ds.ex!==undefined){S.extra[+ds.ex][ds.k]=t.value;var fb=root.querySelector('[data-fb="'+ds.ex+'"]');if(fb)fb.innerHTML=exFb(S.extra[+ds.ex]);foot();}
  else if(ds.lt!==undefined){S.lines[+ds.lt].description=t.value;}
  else if(ds.t){S.tpl[ds.t]=t.value;foot();}
});
function foot(){S.confirm=false;var f=root.querySelector('.sbq-f');if(f)f.outerHTML=footer();}

window.SUBREQ={open:open,close:close};
})();
