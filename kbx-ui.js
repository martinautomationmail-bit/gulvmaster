// v3.61.0 — Videnscenter › Værktøjsregister (kb-tools) og Produktviden (kb-products).
// Server: kbx.js. Martin valgte skitserne crm/nyt-forslag-2.png og -3.png.
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};var body=o.body;if(body&&typeof body!=='string'){body=JSON.stringify(body);h['Content-Type']='application/json';}
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:body});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||('Fejl '+r.status));return d;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function kr(n){if(n==null||n==='')return '–';return Math.round(Number(n)).toLocaleString('da-DK')+' kr';}
function dDate(s){if(!s)return '–';var d=new Date(s);if(isNaN(d))return String(s);return d.toLocaleDateString('da-DK',{day:'numeric',month:'short',year:'numeric'});}
function toast(m,bad){var t=document.createElement('div');t.className='kx-toast'+(bad?' bad':'');t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},3000);}
function ini(n){return String(n||'?').trim().split(/\s+/).slice(0,2).map(function(w){return w.charAt(0).toUpperCase();}).join('');}
function readDataUrl(f){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=rej;r.readAsDataURL(f);});}
async function uploadImage(folder){return new Promise(function(res){var i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=async function(){if(!i.files.length)return res(null);
  try{toast('Uploader billede…');var d=await readDataUrl(i.files[0]);var r=await api('/api/photos/upload',{method:'POST',body:{image:d,folder:folder}});res(r.url);}catch(e){toast(e.message,true);res(null);}};i.click();});}

var CSS=''+
'.kx{max-width:1280px;font-family:"DM Sans",system-ui,sans-serif;color:#1E2A22}'+
'.kx-card{background:#fff;border:1px solid #E6E2D8;border-radius:14px;box-shadow:0 10px 30px rgba(0,53,9,.05)}'+
'.kx-lbl{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#7A867D}'+
'.kx-note{font-size:12.5px;color:#7A867D}'+
'.kx-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #D9D5C9;background:#fff;border-radius:8px;padding:8px 13px;font:700 13px "DM Sans",system-ui,sans-serif;color:#1E2A22;cursor:pointer;white-space:nowrap}.kx-btn:hover{border-color:#003509}.kx-btn.pri{background:#003509;color:#fff;border-color:#003509}.kx-btn.sm{padding:5px 9px;font-size:12px}.kx-btn.red{color:#B42318}'+
'.kx-tag{display:inline-block;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:#EEF3EC;color:#003509;white-space:nowrap}.kx-tag.w{background:#FFF3CD;color:#7A5B00}.kx-tag.ok{background:#E2F2E4;color:#1F6B2C}.kx-tag.d{background:#F1EFE9;color:#6B6A63}'+
'.kx-h{font:900 26px/1.1 "Barlow Condensed","DM Sans",sans-serif;color:#003509;text-transform:uppercase;letter-spacing:-.01em}'+
// værktøj
'.kx-tl{display:grid;grid-template-columns:300px minmax(0,1fr);gap:20px;align-items:start}'+
'.kx-ppl{padding:12px}.kx-p{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:10px;cursor:pointer}.kx-p:hover{background:#F6F4EE}.kx-p.on{background:#EEF3EC}'+
'.kx-av{width:36px;height:36px;border-radius:50%;background:#C9D6C9;color:#1E2A22;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex:none;object-fit:cover}.kx-p.on .kx-av{background:#003509;color:#fff}'+
'.kx-p b{display:block;font-size:14px}.kx-sep{border-top:1px solid #F0EDE5;margin:8px 0}'+
'.kx-veh{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 16px;padding:12px 14px;background:#F6F4EE;border-radius:10px}.kx-veh label{display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#7A867D}.kx-veh input{border:1px solid #D9D5C9;border-radius:8px;padding:8px 10px;font:500 14px "DM Sans",system-ui,sans-serif;color:#1E2A22;background:#fff;text-transform:none;letter-spacing:0}.kx-veh input:focus{outline:2px solid #003509;outline-offset:-1px}@media(max-width:700px){.kx-veh{grid-template-columns:1fr}}'+
'.kx-main{padding:20px;min-width:0}.kx-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}'+
'.kx-tbl{width:100%;border-collapse:collapse;font-size:13.5px}.kx-tbl th{text-align:left;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#7A867D;padding:9px 10px;border-bottom:1px solid #E6E2D8;white-space:nowrap}.kx-tbl td{padding:11px 10px;border-bottom:1px solid #F0EDE5;vertical-align:middle}.kx-tbl tr.ret td{color:#9AA59D}.kx-tbl tr[data-tool]{cursor:pointer}.kx-tbl tr[data-tool]:hover td{background:#FBFAF6}'+
'.kx-scroll{overflow-x:auto}.kx-empty{padding:36px 16px;text-align:center;color:#7A867D}.kx-empty b{display:block;color:#003509;font-size:16px;margin-bottom:4px}'+
'.kx-form{background:#F6F4EE;border-radius:12px;padding:14px;margin-bottom:14px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.kx-form label{display:grid;gap:4px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#7A867D}.kx-form input,.kx-form select,.kx-form textarea{border:1px solid #D9D5C9;border-radius:8px;padding:8px 10px;font:14px "DM Sans",system-ui,sans-serif;background:#fff;color:#1E2A22;min-width:0;text-transform:none;letter-spacing:0;font-weight:400}.kx-form .w2{grid-column:span 2}.kx-form .w4{grid-column:1/-1}.kx-form .acts{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center}'+
// produkter
'.kx-pr{display:grid;grid-template-columns:minmax(0,1fr) 540px;gap:20px;align-items:start}'+
'.kx-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;align-items:center}.kx-chip{border:1px solid #D9D5C9;background:#fff;border-radius:999px;padding:6px 13px;font:13px "DM Sans",system-ui,sans-serif;cursor:pointer;color:#1E2A22}.kx-chip.on{background:#003509;color:#fff;border-color:#003509;font-weight:700}'+
'.kx-search{border:1px solid #D9D5C9;border-radius:999px;padding:6px 13px;font:13px "DM Sans",system-ui,sans-serif;width:170px;background:#fff}'+
'.kx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}'+
'.kx-pc{overflow:hidden;cursor:pointer;transition:transform .12s}.kx-pc:hover{transform:translateY(-2px)}.kx-pc.on{outline:2.5px solid #003509}.kx-pc .im{height:74px;background:#D9CDB4 center/cover}.kx-pc .tx{padding:9px 11px}.kx-pc b{font-size:13.5px;display:block}'+
'.kx-det{overflow:hidden;position:sticky;top:12px}.kx-det .hero{height:180px;background:#D9CDB4 center/cover;display:flex;align-items:flex-end;padding:12px}.kx-det .bd{padding:20px}'+
'.kx-specs{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0 14px}.kx-spec{background:#F6F4EE;border-radius:10px;padding:9px 10px}.kx-spec b{display:block;font-size:14px;margin-top:1px}'+
'.kx-det ul{margin:4px 0 12px;padding-left:18px;font-size:13.5px;line-height:1.55}.kx-det p{font-size:13.5px;margin:4px 0 12px;line-height:1.5;white-space:pre-line}'+
'.kx-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kx-two div{border-radius:10px;padding:10px;font-size:13px;line-height:1.45}.kx-two .g{background:#E2F2E4}.kx-two .r{background:#FCEBDD}'+
'.kx-ed{display:grid;gap:10px}.kx-ed label{display:grid;gap:4px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#7A867D}.kx-ed input,.kx-ed textarea,.kx-ed select{border:1px solid #D9D5C9;border-radius:8px;padding:8px 10px;font:14px/1.45 "DM Sans",system-ui,sans-serif;color:#1E2A22;text-transform:none;letter-spacing:0;font-weight:400;width:100%;box-sizing:border-box}.kx-ed textarea{min-height:70px;resize:vertical}.kx-ed .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}'+
'.kx-toast{font-family:"DM Sans",system-ui,sans-serif;position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#003509;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;opacity:0;transition:.25s;z-index:4200;max-width:90vw}.kx-toast.bad{background:#A32D2D}.kx-toast.on{opacity:1;transform:translate(-50%,0)}'+
'@media(max-width:1000px){.kx-tl,.kx-pr{grid-template-columns:1fr}.kx-det{position:static}.kx-form{grid-template-columns:1fr 1fr}}';
function injectCss(){if(document.getElementById('kx-css'))return;var s=document.createElement('style');s.id='kx-css';s.textContent=CSS;document.head.appendChild(s);}

// ═══ Værktøjsregister ═══════════════════════════════════════════════════════
var T={root:null,data:null,cur:null,form:null};
var ST={udleveret:['Udleveret','ok'],mangler:['Mangler','w'],afleveret:['Afleveret','d']};
function tOf(uid){return T.data.tools.filter(function(t){return (t.user_id||0)===(uid||0);});}
function tSum(list){var act=list.filter(function(t){return t.status!=='afleveret';});return {n:act.length,v:act.reduce(function(s,t){return s+(Number(t.value)||0);},0),miss:list.filter(function(t){return t.status==='mangler';}).length};}
function tPerson(p){var s=tSum(tOf(p.id));var av=p.avatar_url?'<img class="kx-av" src="'+esc(p.avatar_url)+'" alt="">':'<div class="kx-av">'+esc(p.id?ini(p.name):'🚐')+'</div>';
  return '<div class="kx-p'+(T.cur===p.id?' on':'')+'" data-person="'+p.id+'">'+av+'<div style="flex:1;min-width:0"><b>'+esc(p.name)+'</b><span class="kx-note">'+(s.n?s.n+(s.n===1?' ting':' ting')+' · '+kr(s.v):(p.id?'Intet registreret':'Værktøj uden fast person'))+(p.car?' · 🚐 '+esc(p.car):'')+(p.inactive?' · ikke aktiv':'')+'</span></div>'+(s.miss?'<span class="kx-tag w">'+s.miss+' mangler</span>':'')+'</div>';}
function tFormHtml(){var f=T.form;if(!f)return '';var v=function(k){return esc(f[k]==null?'':f[k]);};
  return '<div class="kx-form" id="kx-tform"><label class="w2">Værktøj<input data-k="name" value="'+v('name')+'" placeholder="Fx Dyksav"></label><label>Mærke / model<input data-k="model" value="'+v('model')+'" placeholder="Fx Festool TS 55"></label><label>Serienr.<input data-k="serial" value="'+v('serial')+'"></label>'+
    '<label>Udleveret<input type="date" data-k="handed_at" value="'+v('handed_at')+'"></label><label>Værdi (kr.)<input data-k="value" inputmode="decimal" value="'+(f.value==null?'':esc(String(Math.round(Number(f.value)))))+'"></label><label>Stand<input data-k="condition" value="'+v('condition')+'" placeholder="Fx God"></label>'+
    '<label>Status<select data-k="status">'+Object.keys(ST).map(function(k){return '<option value="'+k+'"'+(f.status===k?' selected':'')+'>'+ST[k][0]+'</option>';}).join('')+'</select></label>'+
    '<label class="w2">Hos<select data-k="user_id"><option value="">Lager og biler</option>'+T.data.people.map(function(p){return '<option value="'+p.id+'"'+(Number(f.user_id)===p.id?' selected':'')+'>'+esc(p.name)+'</option>';}).join('')+'</select></label><label class="w2">Note<input data-k="note" value="'+v('note')+'"></label>'+
    '<div class="acts"><button class="kx-btn pri" data-a="tsave">'+(f.id?'Gem':'Tilføj')+'</button><button class="kx-btn" data-a="tcancel">Annullér</button><button class="kx-btn" data-a="tphoto">📷 '+(f.photo_url?'Skift billede':'Tilføj billede')+'</button>'+(f.photo_url?'<a href="'+esc(f.photo_url)+'" target="_blank" rel="noopener" class="kx-note">Se billede</a>':'')+
    '<span style="flex:1"></span>'+(f.id?'<button class="kx-btn red" data-a="tdel">Slet</button>':'')+'</div></div>';}
function tRender(){
  var r=T.root;if(!r||!T.data)return;var d=T.data;
  var all=[{id:0,name:'Lager og biler'}];
  if(T.cur==null)T.cur=d.people.length?d.people[0].id:0;
  var p=d.people.concat(all).find(function(x){return x.id===T.cur;})||all[0];
  var list=tOf(p.id),s=tSum(list);
  r.innerHTML='<div class="kx kx-tl"><div class="kx-card kx-ppl"><div class="kx-lbl" style="padding:4px 8px 8px">Medarbejdere</div>'+d.people.map(tPerson).join('')+'<div class="kx-sep"></div>'+tPerson(all[0])+
    '<div class="kx-note" style="padding:10px 10px 4px">Alle aktive medarbejdere vises automatisk, også nye.</div></div>'+
    '<div class="kx-card kx-main"><div class="kx-top"><div class="kx-h" style="flex:1">'+esc(p.name)+'</div><span class="kx-note">'+s.n+' ting · '+kr(s.v)+'</span>'+(p.id&&list.length?'<button class="kx-btn" data-a="tprint">⬇ Udskriv kvittering</button>':'')+'<button class="kx-btn pri" data-a="tadd">+ Tilføj værktøj</button></div>'+
    (p.id?'<div class="kx-veh"><label>🚐 Bil<input data-veh="car" value="'+esc(p.car||'')+'" placeholder="Fx VW Caddy, AB 12 345"></label><label>⛽ Benzinkort<input data-veh="fuel_card" value="'+esc(p.fuel_card||'')+'" placeholder="Fx Circle K, kort nr. 4"></label></div>':'')+tFormHtml()+
    (list.length?'<div class="kx-scroll"><table class="kx-tbl"><tr><th>Værktøj</th><th>Mærke / model</th><th>Serienr.</th><th>Udleveret</th><th style="text-align:right">Værdi</th><th>Stand</th><th>Status</th></tr>'+list.map(function(t){var st=ST[t.status]||ST.udleveret;
      return '<tr data-tool="'+t.id+'"'+(t.status==='afleveret'?' class="ret"':'')+'><td><b>'+esc(t.name)+'</b>'+(t.user_id&&t.created_by===t.user_id?' <span class="kx-tag w" title="Medarbejderen har selv skrevet den ind">Tilføjet af medarbejderen</span>':'')+(t.note?'<div class="kx-note">'+esc(t.note)+'</div>':'')+'</td><td>'+esc(t.model||'–')+'</td><td>'+esc(t.serial||'–')+'</td><td>'+esc(dDate(t.handed_at))+'</td><td style="text-align:right">'+kr(t.value)+'</td><td>'+esc(t.condition||'–')+'</td><td><span class="kx-tag '+st[1]+'">'+st[0]+(t.status==='afleveret'&&t.returned_at?' '+esc(dDate(t.returned_at)):'')+'</span></td></tr>';}).join('')+'</table></div><p class="kx-note" style="margin:12px 0 0">Tryk på en linje for at rette den, flytte den til en anden eller markere den som afleveret.</p>'
      :(T.form?'':'<div class="kx-empty"><b>Intet værktøj registreret'+(p.id?' på '+esc(p.name):'')+'</b>Tryk på "+ Tilføj værktøj" for at skrive det første ind.</div>'))+'</div></div>';
  tBind();
}
async function tLoad(){try{T.data=await api('/api/kbx/tools');}catch(e){toast(e.message,true);T.data=T.data||{people:[],tools:[]};}tRender();}
function tCollect(){var f=T.form;T.root.querySelectorAll('#kx-tform [data-k]').forEach(function(i){f[i.dataset.k]=i.value;});return f;}
function tPrint(p,list){var act=list.filter(function(t){return t.status!=='afleveret';});var w=window.open('','_blank');if(!w){toast('Tillad pop op-vinduer for at udskrive',true);return;}
  w.document.write('<html><head><meta charset="utf-8"><title>Værktøj udleveret til '+esc(p.name)+'</title><style>body{font-family:Arial,sans-serif;padding:36px;color:#111}h1{font-size:22px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin:18px 0;font-size:13px}th,td{border-bottom:1px solid #ccc;text-align:left;padding:7px 6px}.s{margin-top:60px;display:flex;gap:60px}.s div{flex:1;border-top:1px solid #111;padding-top:6px;font-size:12px}</style></head><body><h1>Udleveret værktøj</h1><div>'+esc(p.name)+' · '+esc(dDate(new Date()))+' · Gulv Master Enterprise ApS</div>'+
    ((p.car||p.fuel_card)?'<p style="font-size:13px;margin:14px 0 0">'+(p.car?'<b>Bil:</b> '+esc(p.car):'')+(p.car&&p.fuel_card?' &nbsp;·&nbsp; ':'')+(p.fuel_card?'<b>Benzinkort:</b> '+esc(p.fuel_card):'')+'</p>':'')+'<table><tr><th>Værktøj</th><th>Mærke / model</th><th>Serienr.</th><th>Udleveret</th><th>Værdi</th><th>Stand</th></tr>'+act.map(function(t){return '<tr><td>'+esc(t.name)+'</td><td>'+esc(t.model||'')+'</td><td>'+esc(t.serial||'')+'</td><td>'+esc(dDate(t.handed_at))+'</td><td>'+kr(t.value)+'</td><td>'+esc(t.condition||'')+'</td></tr>';}).join('')+'</table>'+
    '<p style="font-size:13px">Jeg har modtaget ovenstående værktøj. Det tilhører Gulv Master Enterprise ApS og afleveres tilbage, når det ikke længere bruges, eller når ansættelsen ophører.</p><div class="s"><div>Dato og underskrift, medarbejder</div><div>Dato og underskrift, Gulv Master</div></div></body></html>');
  w.document.close();setTimeout(function(){w.print();},300);}
function tBind(){var r=T.root;
  r.querySelectorAll('[data-person]').forEach(function(el){el.onclick=function(){T.cur=Number(el.dataset.person);T.form=null;tRender();};});
  r.querySelectorAll('[data-tool]').forEach(function(el){el.onclick=function(){var t=T.data.tools.find(function(x){return x.id===Number(el.dataset.tool);});T.form=Object.assign({},t);tRender();var f=r.querySelector('#kx-tform');if(f)f.scrollIntoView({block:'nearest'});};});
  var A={
    tadd:function(){T.form={user_id:T.cur||'',status:'udleveret',handed_at:new Date().toISOString().slice(0,10)};tRender();var i=r.querySelector('#kx-tform [data-k=name]');if(i)i.focus();},
    tcancel:function(){T.form=null;tRender();},
    tphoto:async function(){tCollect();var u=await uploadImage('vaerktoej');if(u){T.form.photo_url=u;tRender();}},
    tsave:async function(){var f=tCollect();try{if(f.id)await api('/api/kbx/tools/'+f.id,{method:'PUT',body:f});else await api('/api/kbx/tools',{method:'POST',body:f});T.cur=f.user_id?Number(f.user_id):0;T.form=null;toast('Gemt');await tLoad();}catch(e){toast(e.message,true);}},
    tdel:async function(){if(!confirm('Slet værktøjet fra registret?'))return;try{await api('/api/kbx/tools/'+T.form.id,{method:'DELETE'});T.form=null;toast('Slettet');await tLoad();}catch(e){toast(e.message,true);}},
    tprint:function(){var p=T.data.people.find(function(x){return x.id===T.cur;});if(p)tPrint(p,tOf(p.id));}
  };
  r.querySelectorAll('[data-a]').forEach(function(b){b.onclick=function(){A[b.dataset.a]();};});
  r.querySelectorAll('[data-veh]').forEach(function(i){i.onchange=async function(){var p=T.data.people.find(function(x){return x.id===T.cur;});if(!p)return;var b={};b[i.dataset.veh]=i.value;
    try{var d=await api('/api/kbx/people/'+p.id,{method:'PUT',body:b});p.car=d.car;p.fuel_card=d.fuel_card;toast('Gemt');}catch(e){toast(e.message,true);}};
    i.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();i.blur();}};});
  var fm=r.querySelector('#kx-tform');if(fm)fm.onkeydown=function(e){if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();A.tsave();}};
}

// ═══ Produktviden ═══════════════════════════════════════════════════════════
var P={root:null,list:[],cur:null,cat:'',q:'',edit:null};
var TINTS=['#B8945F','#C9A877','#A9824F','#D3B98E','#E2C98F','#E8D3A5','#A98A5C','#BFA070','#8F8A80','#A09A8D','#7F8F86','#B7AC8A','#9C7B52','#C7B08A','#D9D2C2','#B9B4A6'];
function tint(p){return TINTS[(p.id||0)%TINTS.length];}
function bg(p){return p.image_url?'background-image:url(\''+String(p.image_url).replace(/['()\\]/g,'')+'\')':'background:'+tint(p);}
function pCats(){var s=[];P.list.forEach(function(p){if(p.category&&s.indexOf(p.category)<0)s.push(p.category);});return s;}
function pShown(){var q=P.q.toLowerCase();return P.list.filter(function(p){return (!P.cat||p.category===P.cat)&&(!q||(p.name+' '+(p.category||'')+' '+(p.supplier||'')+' '+(p.points||[]).join(' ')+' '+(p.mounting||'')).toLowerCase().indexOf(q)>=0);});}
function pDetail(p){
  if(!p)return '<div class="kx-card kx-det"><div class="kx-empty"><b>Vælg et produkt</b>Tryk på et kort for at se, hvad du skal vide ude hos kunden.</div></div>';
  var sec=function(t,v){return v?'<div class="kx-lbl">'+t+'</div><p>'+esc(v)+'</p>':'';};
  return '<div class="kx-card kx-det"><div class="hero" style="'+bg(p)+'">'+(p.image_url?'':'<span class="kx-tag" style="background:#fff">Intet billede endnu</span>')+'</div><div class="bd">'+
    '<div class="kx-lbl">'+esc([p.category,p.supplier].filter(Boolean).join(' · '))+'</div><div class="kx-h" style="font-size:30px;margin-top:2px">'+esc(p.name)+(p.draft?' <span class="kx-tag w" style="vertical-align:6px;font-family:\'DM Sans\',sans-serif;text-transform:none;letter-spacing:0">Udkast, ikke gennemgået</span>':'')+'</div>'+
    ((p.specs||[]).length?'<div class="kx-specs">'+p.specs.map(function(s){return '<div class="kx-spec"><span class="kx-lbl">'+esc(s.label)+'</span><b>'+esc(s.value)+'</b></div>';}).join('')+'</div>':'<div style="height:12px"></div>')+
    ((p.points||[]).length?'<div class="kx-lbl">Det skal du sige til kunden</div><ul>'+p.points.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'')+
    sec('Alternativ',p.alternative)+sec('Montering',p.mounting)+
    (p.good_for||p.watch_out?'<div class="kx-two">'+(p.good_for?'<div class="g"><b>Godt til</b><br>'+esc(p.good_for)+'</div>':'<div></div>')+(p.watch_out?'<div class="r"><b>Pas på</b><br>'+esc(p.watch_out)+'</div>':'')+'</div>':'')+
    '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="kx-btn" data-a="pedit">✏️ Ret</button><button class="kx-btn" data-a="pimg">🖼️ '+(p.image_url?'Skift billede':'Vælg billede')+'</button>'+(p.draft?'<button class="kx-btn" data-a="pok">✓ Godkend teksten</button>':'')+'</div></div></div>';
}
function pEdit(){var e=P.edit,v=function(k){return esc(e[k]==null?'':e[k]);};
  return '<div class="kx-card kx-det"><div class="bd"><div class="kx-h" style="margin-bottom:12px">'+(e.id?'Ret produkt':'Nyt produkt')+'</div><div class="kx-ed" id="kx-pform">'+
    '<label>Navn<input data-k="name" value="'+v('name')+'"></label><div class="row2"><label>Kategori<input data-k="category" list="kx-cats" value="'+v('category')+'"><datalist id="kx-cats">'+pCats().map(function(c){return '<option value="'+esc(c)+'">';}).join('')+'</datalist></label><label>Leverandør<input data-k="supplier" value="'+v('supplier')+'"></label></div>'+
    '<label>Fakta, én pr. linje som "Tykkelse: 14 mm"<textarea data-k="specs_txt">'+esc((e.specs||[]).map(function(s){return s.label+': '+s.value;}).join('\n'))+'</textarea></label>'+
    '<label>Det skal du sige til kunden, ét punkt pr. linje<textarea data-k="points_txt" style="min-height:110px">'+esc((e.points||[]).join('\n'))+'</textarea></label>'+
    '<label>Alternativ<textarea data-k="alternative">'+v('alternative')+'</textarea></label><label>Montering<textarea data-k="mounting">'+v('mounting')+'</textarea></label>'+
    '<div class="row2"><label>Godt til<textarea data-k="good_for">'+v('good_for')+'</textarea></label><label>Pas på<textarea data-k="watch_out">'+v('watch_out')+'</textarea></label></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="kx-btn pri" data-a="psave">Gem</button><button class="kx-btn" data-a="pcancel">Annullér</button><span style="flex:1"></span>'+(e.id?'<button class="kx-btn red" data-a="pdel">Slet</button>':'')+'</div></div></div></div>';}
function pRender(){
  var r=P.root;if(!r)return;var shown=pShown();
  var cur=P.list.find(function(p){return p.id===P.cur;})||null;
  var q=r.querySelector('.kx-search'),hadFocus=q&&document.activeElement===q;
  r.innerHTML='<div class="kx kx-pr"><div><div class="kx-chips"><button class="kx-chip'+(P.cat?'':' on')+'" data-cat="">Alle</button>'+pCats().map(function(c){return '<button class="kx-chip'+(P.cat===c?' on':'')+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>';}).join('')+
    '<input class="kx-search" placeholder="🔍 Søg" value="'+esc(P.q)+'"><span style="flex:1"></span><button class="kx-btn pri" data-a="pnew">+ Nyt produkt</button></div>'+
    (shown.length?'<div class="kx-grid">'+shown.map(function(p){return '<div class="kx-card kx-pc'+(p.id===P.cur?' on':'')+'" data-prod="'+p.id+'"><div class="im" style="'+bg(p)+'"></div><div class="tx"><b>'+esc(p.name)+'</b><span class="kx-note">'+esc(p.draft?'Udkast':(p.specs&&p.specs[0]?p.specs.slice(0,2).map(function(s){return s.value;}).join(' · '):(p.category||'')))+'</span></div></div>';}).join('')+'</div>'
      :'<div class="kx-card kx-empty"><b>Ingen produkter fundet</b>Prøv en anden søgning eller kategori.</div>')+
    '</div>'+(P.edit?pEdit():pDetail(cur))+'</div>';
  pBind();if(hadFocus){var n=r.querySelector('.kx-search');n.focus();n.setSelectionRange(n.value.length,n.value.length);}
}
async function pLoad(){try{P.list=(await api('/api/kbx/products')).products;}catch(e){toast(e.message,true);}if(P.cur==null&&P.list.length)P.cur=P.list[0].id;pRender();}
function pCollect(){var e=P.edit;P.root.querySelectorAll('#kx-pform [data-k]').forEach(function(i){e[i.dataset.k]=i.value;});
  e.specs=String(e.specs_txt||'').split('\n').map(function(l){var i=l.indexOf(':');return i>0?{label:l.slice(0,i).trim(),value:l.slice(i+1).trim()}:null;}).filter(Boolean);
  e.points=String(e.points_txt||'').split('\n').map(function(l){return l.replace(/^[-•*]\s*/,'').trim();}).filter(Boolean);return e;}
async function pPut(id,body,msg){try{var u=await api('/api/kbx/products/'+id,{method:'PUT',body:body});var i=P.list.findIndex(function(p){return p.id===id;});if(i>=0)P.list[i]=u;if(msg)toast(msg);pRender();}catch(e){toast(e.message,true);}}
function pBind(){var r=P.root;
  r.querySelectorAll('[data-cat]').forEach(function(b){b.onclick=function(){P.cat=b.dataset.cat;pRender();};});
  r.querySelectorAll('[data-prod]').forEach(function(el){el.onclick=function(){P.cur=Number(el.dataset.prod);P.edit=null;pRender();};});
  var q=r.querySelector('.kx-search');if(q)q.oninput=function(){P.q=q.value;pRender();};
  var A={
    pnew:function(){P.edit={specs:[],points:[],category:P.cat||''};pRender();},
    pedit:function(){var p=P.list.find(function(x){return x.id===P.cur;});P.edit=JSON.parse(JSON.stringify(p));pRender();},
    pcancel:function(){P.edit=null;pRender();},
    psave:async function(){var e=pCollect();e.draft=0;try{if(e.id){var u=await api('/api/kbx/products/'+e.id,{method:'PUT',body:e});P.list[P.list.findIndex(function(p){return p.id===e.id;})]=u;}else{var n=await api('/api/kbx/products',{method:'POST',body:e});P.list.push(n);P.cur=n.id;}P.edit=null;toast('Gemt');pRender();}catch(x){toast(x.message,true);}},
    pdel:async function(){if(!confirm('Slet produktet fra Produktviden?'))return;try{await api('/api/kbx/products/'+P.edit.id,{method:'DELETE'});P.list=P.list.filter(function(p){return p.id!==P.edit.id;});P.edit=null;P.cur=P.list.length?P.list[0].id:null;toast('Slettet');pRender();}catch(x){toast(x.message,true);}},
    pimg:async function(){var u=await uploadImage('produktviden');if(u)pPut(P.cur,{image_url:u},'Billede gemt');},
    pok:function(){pPut(P.cur,{draft:0},'Teksten er godkendt');}
  };
  r.querySelectorAll('[data-a]').forEach(function(b){b.onclick=function(){A[b.dataset.a]();};});
}

window.KBX={open:function(root,page){injectCss();
  if(page==='kb-tools'){if(!root.querySelector('.kx-host'))root.innerHTML='<div class="page-head"><div><div class="page-title">🧰 Værktøjsregister</div><div class="page-sub">Hvad hver medarbejder har fået udleveret, så I ved, hvad der skal afleveres igen.</div></div></div><div class="kx-host"></div>';T.root=root.querySelector('.kx-host');tLoad();}
  else{if(!root.querySelector('.kx-host'))root.innerHTML='<div class="page-head"><div><div class="page-title">🪵 Produktviden</div><div class="page-sub">Det, du skal vide om vores produkter, når du er ude hos kunden.</div></div></div><div class="kx-host"></div>';P.root=root.querySelector('.kx-host');pLoad();}
}};
})();
