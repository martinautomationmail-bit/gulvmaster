// v3.1.0 — Videnscenter › Referencebilleder (design B). Mappeliste til venstre,
// billedgitter til højre, popup med pile/swipe/miniaturer, download af ét billede,
// valgte billeder eller hele mapper (.zip). Server: refimages.js.
(function(){
'use strict';
function tok(){return localStorage.getItem('gm_token')||'';}
async function api(p,o){o=o||{};var h={'Authorization':'Bearer '+tok()};var body=o.body;if(body&&typeof body!=='string'){body=JSON.stringify(body);h['Content-Type']='application/json';}
  var r=await fetch(p,{method:o.method||'GET',headers:h,body:body});var d=null;try{d=await r.json();}catch(e){}if(!r.ok)throw new Error((d&&d.error)||('Fejl '+r.status));return d;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function toast(m){var t=document.createElement('div');t.className='ri-toast';t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.classList.add('on');},10);setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove();},300);},2600);}
function fmtSize(b){if(!b)return'';return b>1048576?(b/1048576).toFixed(1).replace('.',',')+' MB':Math.round(b/1024)+' KB';}

var CSS=''+
'.ri{display:grid;grid-template-columns:250px minmax(0,1fr);background:#fff;border:1px solid #E3E8E4;border-radius:14px;min-height:calc(100vh - 210px);overflow:hidden}'+
'.ri-side{border-right:1px solid #E3E8E4;padding:14px 10px;background:#FBFCFB;overflow:auto}'+
'.ri-side-h{display:flex;justify-content:space-between;align-items:center;padding:0 6px 10px;font-size:12px;font-weight:700;color:#5E7D64;text-transform:uppercase;letter-spacing:.04em}'+
'.ri-add{border:0;background:none;color:#003509;font-weight:700;font-size:13px;cursor:pointer;padding:4px 6px;border-radius:6px}.ri-add:hover{background:#EEF5F0}'+
'.ri-f{display:flex;align-items:center;gap:6px;padding:7px 8px;border-radius:8px;cursor:pointer;font-size:14px;color:#2B3A2F;user-select:none}'+
'.ri-f:hover{background:#F1F5F2}.ri-f.on{background:#EEF5F0;color:#003509;font-weight:700}.ri-f.drop{background:#003509;color:#fff}'+
'.ri-f .ri-car{width:16px;text-align:center;color:#8A9A8E;font-size:11px;flex:none}.ri-f .ri-nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
'.ri-f .ri-n{font-size:12px;color:#8A9A8E;font-weight:500}.ri-f.on .ri-n{color:#003509}.ri-f.drop .ri-n{color:#fff}'+
'.ri-sep{height:1px;background:#E3E8E4;margin:8px 6px}'+
'.ri-main{padding:16px 18px;position:relative;min-width:0}'+
'.ri-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}'+
'.ri-crumb{font-size:13px;color:#6B7C6F}.ri-crumb a{color:#6B7C6F;cursor:pointer;text-decoration:none}.ri-crumb a:hover{color:#003509;text-decoration:underline}'+
'.ri-title{font:800 26px/1.1 "Barlow Condensed",sans-serif;color:#003509;margin-top:2px}'+
'.ri-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}'+
'.ri-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #D5DED7;background:#fff;color:#1F2A22;border-radius:8px;padding:8px 12px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}'+
'.ri-btn:hover{border-color:#003509}.ri-btn.pri{background:#003509;border-color:#003509;color:#fff}.ri-btn.pri:hover{background:#0B4A17}.ri-btn.red{color:#B42318}.ri-btn.red:hover{border-color:#B42318}'+
'.ri-search{border:1px solid #D5DED7;border-radius:8px;padding:8px 10px;font-size:13px;width:180px}'+
'.ri-sub{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}'+
'.ri-subf{display:flex;align-items:center;gap:8px;border:1px solid #E3E8E4;border-radius:10px;padding:8px 12px;cursor:pointer;font-size:14px;font-weight:600;background:#fff}.ri-subf:hover{border-color:#003509}.ri-subf.drop{background:#003509;color:#fff}.ri-subf span{font-size:12px;color:#8A9A8E;font-weight:500}'+
'.ri-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}'+
'.ri-t{position:relative;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:#EEF2EF;cursor:zoom-in}'+
'.ri-t img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s}.ri-t:hover img{transform:scale(1.03)}'+
'.ri-t .ri-cap{position:absolute;left:0;right:0;bottom:0;padding:18px 8px 6px;font-size:12px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.6));opacity:0;transition:.2s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.ri-t:hover .ri-cap{opacity:1}'+
'.ri-ck{position:absolute;top:7px;left:7px;width:24px;height:24px;border-radius:6px;border:2px solid #fff;background:rgba(0,0,0,.25);opacity:0;transition:.15s;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:700}'+
'.ri-t:hover .ri-ck,.ri.selmode .ri-ck{opacity:1}.ri-t.sel .ri-ck{background:#003509;border-color:#003509;opacity:1}.ri-t.sel{outline:3px solid #003509;outline-offset:-3px}'+
'.ri-selbar{position:sticky;top:0;z-index:3;display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#003509;color:#fff;border-radius:10px;padding:8px 10px 8px 14px;margin-bottom:12px;font-size:14px;font-weight:600}'+
'.ri-selbar .ri-btn{background:transparent;color:#fff;border-color:rgba(255,255,255,.35)}.ri-selbar .ri-btn:hover{border-color:#fff}'+
'.ri-empty{border:2px dashed #CFDCD2;border-radius:14px;padding:46px 20px;text-align:center;color:#5E7D64}.ri-empty b{display:block;font-size:17px;color:#003509;margin-bottom:4px}'+
'.ri-dropov{position:absolute;inset:8px;border:3px dashed #003509;border-radius:14px;background:rgba(238,245,240,.92);display:none;align-items:center;justify-content:center;font-size:18px;font-weight:700;color:#003509;z-index:5;pointer-events:none}.ri-main.dragover .ri-dropov{display:flex}'+
'.ri-prog{position:fixed;right:22px;bottom:22px;width:290px;background:#fff;border:1px solid #E3E8E4;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.14);padding:12px 14px;z-index:3500;font-size:13px}'+
'.ri-prog .bar{height:6px;border-radius:3px;background:#EEF5F0;margin-top:8px;overflow:hidden}.ri-prog .bar i{display:block;height:100%;background:#003509;transition:width .2s}'+
'.ri-lb{position:fixed;inset:0;background:#0c160f;z-index:4000;display:flex;flex-direction:column;color:#E6EFE8}'+
'.ri-lb-top{display:flex;align-items:center;gap:10px;padding:12px 16px;flex-wrap:wrap}.ri-lb-top .t{flex:1;min-width:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ri-lb-top .t span{color:#93A99A}'+
'.ri-lb .ri-btn{background:transparent;color:#fff;border-color:#36493B}.ri-lb .ri-btn:hover{border-color:#fff}'+
'.ri-lb-mid{flex:1;position:relative;display:flex;align-items:center;justify-content:center;min-height:0;padding:0 64px}'+
'.ri-lb-mid img{max-width:100%;max-height:100%;object-fit:contain;user-select:none;-webkit-user-drag:none}'+
'.ri-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:48px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:26px;cursor:pointer}.ri-nav:hover{background:rgba(255,255,255,.22)}.ri-nav.l{left:10px}.ri-nav.r{right:10px}'+
'.ri-strip{display:flex;gap:6px;overflow-x:auto;padding:10px 16px 14px;scrollbar-width:thin}'+
'.ri-strip img{width:64px;height:48px;object-fit:cover;border-radius:5px;opacity:.5;cursor:pointer;flex:none;border:2px solid transparent}.ri-strip img.on{opacity:1;border-color:#fff}.ri-strip img:hover{opacity:.85}'+
'.ri-mo{position:fixed;inset:0;background:rgba(10,20,12,.45);z-index:4100;display:flex;align-items:center;justify-content:center;padding:16px}'+
'.ri-mo-b{background:#fff;border-radius:14px;padding:20px;width:100%;max-width:400px;box-shadow:0 20px 50px rgba(0,0,0,.25)}'+
'.ri-mo-b h3{margin:0 0 12px;font-size:18px;color:#003509}.ri-mo-b p{margin:0 0 12px;color:#4A5A4E;font-size:14px}'+
'.ri-mo-b input,.ri-mo-b select{width:100%;border:1px solid #D5DED7;border-radius:8px;padding:10px;font-size:15px;box-sizing:border-box}'+
'.ri-mo-f{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}'+
'.ri-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#003509;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;opacity:0;transition:.25s;z-index:4200}.ri-toast.on{opacity:1;transform:translate(-50%,0)}'+
'.ri-mobtog{display:none}'+
'@media(max-width:760px){.ri{grid-template-columns:minmax(0,1fr)}.ri-side{border-right:0;border-bottom:1px solid #E3E8E4;max-height:none;display:none}.ri.sideopen .ri-side{display:block}.ri-mobtog{display:inline-flex}.ri-main{padding:12px}.ri-grid{grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px}.ri-lb-mid{padding:0}.ri-nav{display:none}.ri-search{width:100%}.ri-title{font-size:22px}}';

var S={root:null,folders:[],byId:{},total:0,unsorted:0,cur:'all',images:[],sel:new Set(),q:'',open:{},lastSel:null};

function kids(pid){return S.folders.filter(function(f){return (f.parent_id||null)===pid;});}
function deepCount(id){var n=(S.byId[id]||{}).count||0;kids(id).forEach(function(k){n+=deepCount(k.id);});return n;}
function pathOf(id){var p=[];var c=S.byId[id];while(c){p.unshift(c);c=S.byId[c.parent_id];}return p;}
function curName(){if(S.cur==='all')return'Alle billeder';if(S.cur==='none')return'Uden mappe';return(S.byId[S.cur]||{}).name||'';}

async function loadFolders(){var d=await api('/api/ref/folders');S.folders=d.folders;S.total=d.total;S.unsorted=d.unsorted;S.byId={};S.folders.forEach(function(f){S.byId[f.id]=f;});
  if(S.cur!=='all'&&S.cur!=='none'&&!S.byId[S.cur])S.cur='all';}
async function loadImages(){var p='/api/ref/images?';if(S.cur==='none')p+='folder_id=none';else if(S.cur!=='all')p+='folder_id='+S.cur;if(S.q)p+='&q='+encodeURIComponent(S.q);
  S.images=await api(p);S.sel=new Set([...S.sel].filter(function(id){return S.images.some(function(i){return i.id===id;});}));}

function treeHtml(pid,depth){return kids(pid).map(function(f){var ch=kids(f.id).length,op=!!S.open[f.id];
  return '<div class="ri-f'+(S.cur===f.id?' on':'')+'" data-f="'+f.id+'" style="padding-left:'+(8+depth*16)+'px"><span class="ri-car" data-tog="'+f.id+'">'+(ch?(op?'▾':'▸'):'')+'</span>📁<span class="ri-nm">'+esc(f.name)+'</span><span class="ri-n">'+deepCount(f.id)+'</span></div>'+(ch&&op?treeHtml(f.id,depth+1):'');}).join('');}

function render(){
  var r=S.root;if(!r)return;
  var isF=S.cur!=='all'&&S.cur!=='none';
  var crumb='<a data-go="all">Referencebilleder</a>'+(isF?pathOf(S.cur).slice(0,-1).map(function(f){return ' › <a data-go="'+f.id+'">'+esc(f.name)+'</a>';}).join(''):'');
  var subs=isF?kids(S.cur):(S.cur==='all'&&!S.q?kids(null):[]);
  var sel=S.sel.size;
  r.innerHTML='<div class="ri'+(sel?' selmode':'')+(S.sideOpen?' sideopen':'')+'">'+
   '<aside class="ri-side"><div class="ri-side-h">Mapper<button class="ri-add" data-act="newroot">+ Ny mappe</button></div>'+
    '<div class="ri-f'+(S.cur==='all'?' on':'')+'" data-f="all"><span class="ri-car"></span>🖼️<span class="ri-nm">Alle billeder</span><span class="ri-n">'+S.total+'</span></div>'+
    (S.unsorted?'<div class="ri-f'+(S.cur==='none'?' on':'')+'" data-f="none"><span class="ri-car"></span>📥<span class="ri-nm">Uden mappe</span><span class="ri-n">'+S.unsorted+'</span></div>':'')+
    '<div class="ri-sep"></div>'+(S.folders.length?treeHtml(null,0):'<div style="padding:6px 10px;font-size:13px;color:#8A9A8E">Ingen mapper endnu.</div>')+
   '</aside>'+
   '<section class="ri-main"><div class="ri-dropov">Slip for at uploade til '+esc(curName())+'</div>'+
    '<div class="ri-top"><div><div class="ri-crumb">'+crumb+'</div><div class="ri-title">'+esc(curName())+'</div></div>'+
     '<div class="ri-acts"><button class="ri-btn ri-mobtog" data-act="side">📁 Mapper</button><input class="ri-search" placeholder="Søg på filnavn" value="'+esc(S.q)+'">'+
      (isF?'<button class="ri-btn" data-act="newsub">+ Undermappe</button><button class="ri-btn" data-act="rename">Omdøb</button><button class="ri-btn red" data-act="delf">Slet mappe</button>':'')+
      (S.images.length||(isF&&deepCount(S.cur))?'<button class="ri-btn" data-act="zip">⬇ Download '+(isF?'mappe':'alle')+'</button>':'')+
      '<button class="ri-btn pri" data-act="upload">⬆ Upload</button></div></div>'+
    (sel?'<div class="ri-selbar">'+sel+' valgt<span style="flex:1"></span><button class="ri-btn" data-act="selall">Vælg alle</button><button class="ri-btn" data-act="seldl">⬇ Download</button><button class="ri-btn" data-act="selmove">Flyt til…</button><button class="ri-btn" data-act="seldel">Slet</button><button class="ri-btn" data-act="selnone">Fravælg</button></div>':'')+
    (subs.length?'<div class="ri-sub">'+subs.map(function(f){return '<div class="ri-subf" data-f="'+f.id+'">📁 '+esc(f.name)+' <span>'+deepCount(f.id)+'</span></div>';}).join('')+'</div>':'')+
    (S.images.length?'<div class="ri-grid">'+S.images.map(function(im,i){return '<div class="ri-t'+(S.sel.has(im.id)?' sel':'')+'" data-i="'+i+'" draggable="true"><img loading="lazy" src="'+esc(im.thumb)+'" alt="'+esc(im.filename)+'"><span class="ri-ck" data-ck="'+i+'">'+(S.sel.has(im.id)?'✓':'')+'</span><div class="ri-cap">'+esc(im.filename)+'</div></div>';}).join('')+'</div>'
     :'<div class="ri-empty"><b>'+(S.q?'Ingen billeder matcher søgningen':(isF?'Mappen er tom':'Upload jeres første referencebilleder'))+'</b>'+(S.q?'':'Træk billeder herind, eller tryk på Upload. Du kan vælge mange på én gang.')+'</div>')+
   '</section></div>';
  bind();
}

function bind(){
  var r=S.root;
  r.querySelectorAll('[data-f]').forEach(function(el){
    el.onclick=function(e){var t=e.target.closest('[data-tog]');if(t&&t.textContent){S.open[t.dataset.tog]=!S.open[t.dataset.tog];render();return;}
      var v=el.dataset.f;go(v==='all'||v==='none'?v:Number(v));};
    if(el.dataset.f!=='all'){
      el.ondragover=function(e){if(!S.dragIds)return;e.preventDefault();el.classList.add('drop');};
      el.ondragleave=function(){el.classList.remove('drop');};
      el.ondrop=function(e){if(!S.dragIds)return;e.preventDefault();e.stopPropagation();el.classList.remove('drop');var v=el.dataset.f;moveTo(S.dragIds,v==='none'?null:Number(v));};
    }
  });
  r.querySelectorAll('[data-go]').forEach(function(a){a.onclick=function(){var v=a.dataset.go;go(v==='all'?'all':Number(v));};});
  r.querySelectorAll('[data-act]').forEach(function(b){b.onclick=function(){ACT[b.dataset.act]();};});
  var sInp=r.querySelector('.ri-search');var tm;sInp.oninput=function(){clearTimeout(tm);tm=setTimeout(async function(){S.q=sInp.value.trim();await loadImages();render();var n=S.root.querySelector('.ri-search');n.focus();n.setSelectionRange(n.value.length,n.value.length);},300);};
  r.querySelectorAll('.ri-t').forEach(function(t){var i=Number(t.dataset.i);
    t.onclick=function(e){if(e.target.closest('[data-ck]')||S.sel.size||e.shiftKey||e.metaKey||e.ctrlKey){toggleSel(i,e.shiftKey);return;}openLb(i);};
    t.ondragstart=function(e){var id=S.images[i].id;S.dragIds=S.sel.has(id)?[...S.sel]:[id];e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','ri');};
    t.ondragend=function(){setTimeout(function(){S.dragIds=null;},50);};
  });
  var main=r.querySelector('.ri-main');
  main.ondragover=function(e){if(S.dragIds||!e.dataTransfer||[...e.dataTransfer.types].indexOf('Files')<0)return;e.preventDefault();main.classList.add('dragover');};
  main.ondragleave=function(e){if(!main.contains(e.relatedTarget))main.classList.remove('dragover');};
  main.ondrop=function(e){if(S.dragIds)return;e.preventDefault();main.classList.remove('dragover');var fs=[...(e.dataTransfer.files||[])];if(fs.length)upload(fs);};
}

function toggleSel(i,range){var id=S.images[i].id;
  if(range&&S.lastSel!=null){var a=Math.min(S.lastSel,i),b=Math.max(S.lastSel,i);for(var k=a;k<=b;k++)S.sel.add(S.images[k].id);}
  else if(S.sel.has(id))S.sel.delete(id);else S.sel.add(id);
  S.lastSel=i;render();}

async function go(v){S.cur=v;S.sel.clear();S.lastSel=null;S.sideOpen=false;
  if(typeof v==='number'){pathOf(v).forEach(function(f){S.open[f.id]=true;});}
  try{await loadImages();}catch(e){toast(e.message);}render();}
async function refresh(){try{await loadFolders();await loadImages();}catch(e){toast(e.message);}render();}

function zipUrl(q){return '/api/ref/zip?'+q+'&token='+encodeURIComponent(tok());}
async function dlImg(im){try{var r=await fetch(im.url);if(!r.ok)throw new Error('Kunne ikke hente billedet');var bl=await r.blob();var u=URL.createObjectURL(bl);dl(u,im.filename);setTimeout(function(){URL.revokeObjectURL(u);},5000);}catch(e){toast(e.message);}}
function dl(url,name){var a=document.createElement('a');a.href=url;if(name)a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();},1500);}

// små dialoger (ingen browser-prompt/confirm)
function dialog(o){return new Promise(function(res){var m=document.createElement('div');m.className='ri-mo';
  m.innerHTML='<div class="ri-mo-b" role="dialog" aria-modal="true"><h3>'+esc(o.title)+'</h3>'+(o.text?'<p>'+esc(o.text)+'</p>':'')+(o.input!=null?'<input value="'+esc(o.input)+'" maxlength="120">':'')+(o.select?'<select>'+o.select+'</select>':'')+
   '<div class="ri-mo-f"><button class="ri-btn" data-x>Annullér</button><button class="ri-btn '+(o.danger?'red':'pri')+'" data-ok>'+esc(o.ok||'OK')+'</button></div></div>';
  document.body.appendChild(m);var inp=m.querySelector('input,select');if(inp){inp.focus();if(inp.select&&inp.tagName==='INPUT')inp.select();}
  function close(v){m.remove();document.removeEventListener('keydown',k,true);res(v);}
  function ok(){var v=inp?inp.value:true;if(o.input!=null&&!String(v).trim()){inp.style.borderColor='#B42318';return;}close(v);}
  function k(e){if(e.key==='Escape'){e.stopPropagation();close(null);}if(e.key==='Enter'){e.preventDefault();ok();}}
  document.addEventListener('keydown',k,true);m.querySelector('[data-x]').onclick=function(){close(null);};m.querySelector('[data-ok]').onclick=ok;m.onclick=function(e){if(e.target===m)close(null);};});}
function folderOptions(sel,excl){var out='<option value="">📥 Uden mappe</option>';(function walk(pid,d){kids(pid).forEach(function(f){if(excl&&f.id===excl)return;out+='<option value="'+f.id+'"'+(f.id===sel?' selected':'')+'>'+'  '.repeat(d)+'📁 '+esc(f.name)+'</option>';walk(f.id,d+1);});})(null,0);return out;}

async function newFolder(parent){var n=await dialog({title:parent?'Ny undermappe i '+(S.byId[parent]||{}).name:'Ny mappe',input:'',ok:'Opret'});if(!n)return;
  try{var f=await api('/api/ref/folders',{method:'POST',body:{name:n,parent_id:parent||null}});if(parent)S.open[parent]=true;await loadFolders();go(f.id);}catch(e){toast(e.message);}}
async function moveTo(ids,folder){try{await api('/api/ref/images/move',{method:'POST',body:{ids:ids,folder_id:folder}});S.sel.clear();toast(ids.length+(ids.length===1?' billede flyttet':' billeder flyttet'));await refresh();}catch(e){toast(e.message);}}

var ACT={
  side:function(){S.sideOpen=!S.sideOpen;render();},
  newroot:function(){newFolder(null);},
  newsub:function(){newFolder(S.cur);},
  rename:async function(){var f=S.byId[S.cur];var n=await dialog({title:'Omdøb mappe',input:f.name,ok:'Gem'});if(!n)return;try{await api('/api/ref/folders/'+f.id,{method:'PUT',body:{name:n}});await refresh();}catch(e){toast(e.message);}},
  delf:async function(){var f=S.byId[S.cur];var n=deepCount(f.id),sub=kids(f.id).length;
    var ok=await dialog({title:'Slet mappen "'+f.name+'"?',text:(n||sub)?'Mappen'+(sub?', dens undermapper':'')+' og '+n+(n===1?' billede':' billeder')+' slettes permanent. Det kan ikke fortrydes.':'Mappen er tom og slettes.',ok:'Slet',danger:true});if(!ok)return;
    try{await api('/api/ref/folders/'+f.id,{method:'DELETE'});S.cur=f.parent_id||'all';toast('Mappen er slettet');await refresh();}catch(e){toast(e.message);}},
  zip:function(){if(S.cur==='all'||S.cur==='none'){if(S.cur==='none'){dl(zipUrl('ids='+S.images.map(function(i){return i.id;}).join(',')));return;}dl(zipUrl('all=1'));}else dl(zipUrl('folder_id='+S.cur));toast('Zip-filen hentes…');},
  upload:function(){var i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.onchange=function(){if(i.files.length)upload([...i.files]);};i.click();},
  selall:function(){S.images.forEach(function(im){S.sel.add(im.id);});render();},
  selnone:function(){S.sel.clear();render();},
  seldl:function(){var ids=[...S.sel];if(ids.length===1){dlImg(S.images.find(function(x){return x.id===ids[0];}));}else{dl(zipUrl('ids='+ids.join(',')));toast('Zip-filen hentes…');}},
  selmove:async function(){var v=await dialog({title:'Flyt '+S.sel.size+(S.sel.size===1?' billede':' billeder'),select:folderOptions(typeof S.cur==='number'?S.cur:null),ok:'Flyt'});if(v===null)return;moveTo([...S.sel],v?Number(v):null);},
  seldel:async function(){var n=S.sel.size;var ok=await dialog({title:'Slet '+n+(n===1?' billede':' billeder')+'?',text:'De slettes permanent fra programmet. Det kan ikke fortrydes.',ok:'Slet',danger:true});if(!ok)return;
    try{await api('/api/ref/images/delete',{method:'POST',body:{ids:[...S.sel]}});S.sel.clear();toast(n+(n===1?' billede slettet':' billeder slettet'));await refresh();}catch(e){toast(e.message);}}
};

// ── upload ──
function readDataUrl(f){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=rej;r.readAsDataURL(f);});}
async function makeThumb(f){try{var bmp=await createImageBitmap(f);var s=Math.min(1,520/Math.max(bmp.width,bmp.height));var c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return {thumb:c.toDataURL('image/jpeg',0.8),w:bmp.width,h:bmp.height};}catch(e){return {thumb:null};}}
async function upload(files){
  files=files.filter(function(f){return /^image\//.test(f.type)||/\.(heic|heif)$/i.test(f.name);});
  if(!files.length){toast('Kun billedfiler kan uploades');return;}
  var big=files.filter(function(f){return f.size>25*1024*1024;});if(big.length){toast(big.length+' billede(r) er over 25 MB og springes over');files=files.filter(function(f){return f.size<=25*1024*1024;});}
  var folder=typeof S.cur==='number'?S.cur:null;
  var box=document.createElement('div');box.className='ri-prog';document.body.appendChild(box);
  var done=0,fail=0,i=0;
  function upd(){box.innerHTML='<b>Uploader til '+esc(folder?S.byId[folder].name:'Uden mappe')+'</b> · '+done+' af '+files.length+(fail?' · <span style="color:#B42318">'+fail+' fejlede</span>':'')+'<div class="bar"><i style="width:'+Math.round(done/files.length*100)+'%"></i></div>';}
  upd();
  async function worker(){while(i<files.length){var f=files[i++];try{var d=await readDataUrl(f);var t=await makeThumb(f);var mime=f.type||(/\.heif$/i.test(f.name)?'image/heif':'image/heic');
    if(!/^data:image\//.test(d))d=d.replace(/^data:[^;]*;/,'data:'+mime+';');
    await api('/api/ref/images',{method:'POST',body:{folder_id:folder,filename:f.name,data:d,thumb:t.thumb,width:t.w,height:t.h}});}catch(e){fail++;console.error(e);}done++;upd();}}
  await Promise.all([worker(),worker()]);
  setTimeout(function(){box.remove();},1500);
  toast((done-fail)+(done-fail===1?' billede uploadet':' billeder uploadet')+(fail?', '+fail+' fejlede':''));
  await refresh();
}

// ── popup ──
var LB=null;
function openLb(i){closeLb();var el=document.createElement('div');el.className='ri-lb';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.innerHTML='<div class="ri-lb-top"><div class="t"></div><button class="ri-btn" data-l="dl">⬇ Download</button>'+(S.cur!=='all'&&S.cur!=='none'?'<button class="ri-btn" data-l="zip">⬇ Hele mappen</button>':'')+'<button class="ri-btn" data-l="x">✕ Luk</button></div>'+
   '<div class="ri-lb-mid"><button class="ri-nav l" data-l="p" aria-label="Forrige">‹</button><img alt=""><button class="ri-nav r" data-l="n" aria-label="Næste">›</button></div>'+
   '<div class="ri-strip">'+S.images.map(function(im,k){return '<img data-k="'+k+'" loading="lazy" src="'+esc(im.thumb)+'" alt="">';}).join('')+'</div>';
  document.body.appendChild(el);document.body.style.overflow='hidden';
  LB={el:el,i:i};
  el.querySelector('[data-l=x]').onclick=closeLb;
  el.querySelector('[data-l=p]').onclick=function(){showLb(LB.i-1);};
  el.querySelector('[data-l=n]').onclick=function(){showLb(LB.i+1);};
  el.querySelector('[data-l=dl]').onclick=function(){dlImg(S.images[LB.i]);};
  var z=el.querySelector('[data-l=zip]');if(z)z.onclick=function(){dl(zipUrl('folder_id='+S.cur));toast('Zip-filen hentes…');};
  el.querySelector('.ri-strip').onclick=function(e){var k=e.target.dataset&&e.target.dataset.k;if(k!=null)showLb(Number(k));};
  var mid=el.querySelector('.ri-lb-mid'),sx=null,sy=null;
  mid.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
  mid.addEventListener('touchend',function(e){if(sx==null)return;var dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))showLb(LB.i+(dx<0?1:-1));else if(dy>90)closeLb();sx=null;});
  mid.onclick=function(e){if(e.target===mid)closeLb();};
  document.addEventListener('keydown',lbKey,true);
  showLb(i);}
function showLb(i){if(!LB)return;var n=S.images.length;LB.i=(i+n)%n;var im=S.images[LB.i];var el=LB.el;
  var img=el.querySelector('.ri-lb-mid img');img.src=im.thumb;var full=new Image();full.onload=function(){if(LB&&S.images[LB.i]===im)img.src=im.url;};full.src=im.url;img.alt=im.filename;
  [1,-1].forEach(function(d){var nb=S.images[(LB.i+d+n)%n];if(nb){var p=new Image();p.src=nb.url;}});
  el.querySelector('.t').innerHTML=esc(curName())+' · '+(LB.i+1)+' af '+n+' · <span>'+esc(im.filename)+(im.size?' · '+fmtSize(im.size):'')+(im.width?' · '+im.width+'×'+im.height:'')+'</span>';
  el.querySelectorAll('.ri-strip img').forEach(function(t){t.classList.toggle('on',Number(t.dataset.k)===LB.i);});
  var on=el.querySelector('.ri-strip img.on');if(on)on.scrollIntoView({block:'nearest',inline:'center'});}
function lbKey(e){if(!LB||document.querySelector('.ri-mo'))return;if(e.key==='ArrowRight'){e.preventDefault();showLb(LB.i+1);}else if(e.key==='ArrowLeft'){e.preventDefault();showLb(LB.i-1);}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeLb();}}
function closeLb(){if(!LB)return;LB.el.remove();LB=null;document.body.style.overflow='';document.removeEventListener('keydown',lbKey,true);}

function injectCss(){if(document.getElementById('ri-css'))return;var s=document.createElement('style');s.id='ri-css';s.textContent=CSS;document.head.appendChild(s);}

window.REFIMG={open:async function(root){injectCss();S.root=root;
  if(!root.querySelector('.ri-host'))root.innerHTML='<div class="page-head"><div><div class="page-title">🖼️ Videnscenter — Referencebilleder</div><div class="page-sub">Billeder i mapper til inspiration, kundemøder og oplæring. Klik for at se i stort format.</div></div></div><div class="ri-host"></div>';
  S.root=root.querySelector('.ri-host');
  try{await loadFolders();await loadImages();}catch(e){toast(e.message);}render();}};
})();
