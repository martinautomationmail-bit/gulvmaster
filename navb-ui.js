// v3.3.0 — MENU B (Martin valgte design B: "ikon-rail med undermenu").
// Bygges som et nyt lag OVEN PÅ den eksisterende sidebar (#app-sidebar), som
// stadig ligger i DOM'en (skjult på computer). Alle klik sendes videre til de
// originale links/knapper, så routing (switchPage), rettigheder (.hidden pr.
// gruppe), badges og aktiv-markering virker uændret — B læser dem bare.
// Kun på skærme over 900 px; mobil beholder den kendte skuffe-menu.
(function(){
'use strict';
var MQ=window.matchMedia('(min-width:901px)');
var ICONS={
  brand:'<path d="M4 20V9l8-5 8 5v11"/><path d="M4 20h16"/><path d="M9 20v-6h6v6"/>',
  'crm-subdrop':'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.9-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.2.2 3.9 1.8 4.4 4.3"/>',
  'quotes-subdrop':'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 15.5h5"/>',
  'plan-subdrop':'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M9 3v4M15 3v4"/><path d="M8 13.5h2M8 16.5h2M12.5 13.5h3"/>',
  'projects-subdrop':'<path d="M4 20h16"/><path d="M6 20v-7l6-4 6 4v7"/><path d="M10 20v-4h4v4"/><path d="M12 9V4l4 2"/>',
  'finance-subdrop':'<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  'mail-subdrop':'<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  'knowledge-subdrop':'<path d="M5 4h5a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5z"/><path d="M19 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5z"/>',
  'mypage-subdrop':'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  logout:'<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  collapse:'<path d="M15 6l-6 6 6 6"/>',
  expand:'<path d="M9 6l6 6-6 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  bell:'<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  note:'<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4"/><path d="M8.5 12.5h7M8.5 16h5"/>',
  mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  bolt:'<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>'
};
function svg(k){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[k]||ICONS.brand)+'</svg>';}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function clean(t){return String(t||'').replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s+/g,' ').trim();}

var CSS=''+
'body,.app-content,.main{background:#FBFAF7!important}'+
'#navb{display:none}'+
'@media(min-width:901px){'+
' body.navb-on #app-sidebar{display:none!important}'+
' body.navb-on #navb{display:flex;position:sticky;top:0;align-self:flex-start;height:100vh;z-index:95;flex:0 0 auto}'+
' body.navb-on .app-header-sticky .nav{display:flex!important;align-items:center;gap:10px;height:56px;padding:0 18px}'+
' body.navb-on .nav-center{order:0;flex:1 1 auto;min-width:0;display:flex}'+
' body.navb-on .nav-center #globalsearch{flex:1;max-width:620px}'+
' body.navb-on .nav-center #global-search-input{width:100%!important;max-width:none!important;border-radius:10px!important;padding:10px 14px!important;background:#F1F4F2!important}'+
' body.navb-on .nav-left{order:2;display:flex;align-items:center;gap:6px;margin-left:auto}'+
' body.navb-on .nav-right{order:3;display:flex;align-items:center;gap:6px}'+
' body.navb-on #navb-new-wrap{display:block}'+
'}'+
'#navb-new-wrap{display:none;position:relative;order:1}'+
'#navb-new{display:inline-flex;align-items:center;gap:6px;background:#003509;color:#fff;border:0;border-radius:9px;padding:9px 14px;font:700 13px "DM Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}#navb-new:hover{background:#0B4A17}'+
'#navb-new-menu{display:none;position:absolute;right:0;top:44px;background:#fff;border:1px solid #E3E8E4;border-radius:12px;box-shadow:0 14px 34px rgba(0,0,0,.14);padding:6px;min-width:190px;z-index:300}'+
'#navb-new-menu.open{display:block}#navb-new-menu a{display:block;padding:9px 12px;border-radius:8px;color:#13211A;text-decoration:none;font-size:14px}#navb-new-menu a:hover{background:#EEF5F0}'+
'.nb-rail{width:64px;background:#fff;border-right:1px solid #E6EBE7;display:flex;flex-direction:column;align-items:center;padding:12px 0 10px;gap:4px}'+
'.nb-logo{width:56px;height:56px;border-radius:12px;background:#003509;color:#fff;font:800 15px "Barlow Condensed",sans-serif;letter-spacing:.02em;display:flex;align-items:center;justify-content:center;border:0;cursor:pointer;margin-bottom:10px;overflow:hidden;padding:0}'+
'.nb-logo.img{background:transparent;border:0;padding:0}.nb-logo img{width:100%;height:100%;object-fit:contain;display:block}'+
'.nb-ic{position:relative;width:42px;height:42px;border-radius:11px;border:0;background:none;color:#5E6E62;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .12s,color .12s}'+
'.nb-ic:hover{background:#F1F5F2;color:#003509}.nb-ic.on{background:#EEF5F0;color:#003509}'+
'.nb-ic.on::before{content:"";position:absolute;left:-9px;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:#003509}'+
'.nb-dot{position:absolute;top:8px;right:8px;min-width:8px;height:8px;border-radius:8px;background:#E36A2B;border:2px solid #fff}'+
'.nb-tip{position:fixed;background:#13211A;color:#fff;font:600 12px "DM Sans",system-ui,sans-serif;padding:5px 9px;border-radius:7px;pointer-events:none;z-index:500;white-space:nowrap;opacity:0;transition:opacity .1s}'+
'.nb-sp{flex:1}'+
'.nb-panel{width:212px;background:#FAFBFA;border-right:1px solid #E6EBE7;display:flex;flex-direction:column;overflow:hidden;transition:width .15s ease}'+
'body.navb-collapsed .nb-panel,.nb-panel.empty{width:0;border-right:0}'+
'.nb-ph{display:flex;align-items:center;justify-content:space-between;padding:18px 12px 10px 18px;white-space:nowrap}'+
'.nb-ctx{position:fixed;z-index:10000;min-width:210px;max-width:300px;background:#fff;border:1px solid #E3E8E4;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.12);padding:6px;font:500 14px/1.3 "DM Sans",system-ui,sans-serif}'+
'.nb-ctx-h{padding:6px 10px 6px;font-size:12px;font-weight:600;color:#6F7785;text-transform:none}'+
'.nb-ctx-i{display:flex;align-items:center;gap:6px;width:100%;text-align:left;border:0;background:none;padding:9px 10px;border-radius:8px;cursor:pointer;color:#13211A;font:inherit}'+
'.nb-ctx-i:hover,.nb-ctx-i:focus{background:#F1F5F2;outline:0}.nb-ctx-i.on{background:#EEF5F0;color:#003509;font-weight:600}.nb-ctx-p{color:#6F7785;font-weight:400}.nb-ctx-i .nb-n{margin-left:auto}'+
'.nb-pt{font:600 15px/1.3 "DM Sans",system-ui,sans-serif;color:#13211A;letter-spacing:0}'+
'.nb-col{width:26px;height:26px;border:0;background:none;border-radius:7px;color:#7A8A7E;cursor:pointer;display:flex;align-items:center;justify-content:center}.nb-col:hover{background:#EEF2EF;color:#003509}.nb-col svg{width:16px;height:16px}'+
'.nb-list{padding:4px 10px;overflow-y:auto;flex:1}'+
'.nb-it{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;color:#2B3A2F;font:500 14px "DM Sans",system-ui,sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap}'+
'.nb-it:hover{background:#F0F4F1}.nb-it.on{background:#EEF5F0;color:#003509;font-weight:700}'+
'.nb-par{width:100%;border:0;background:none;text-align:left}.nb-car{margin-left:auto;color:#7A8A7E;transition:transform .15s}.nb-car.open{transform:rotate(180deg)}'+
'.nb-kids{margin:2px 0 4px 10px;padding-left:8px;border-left:1px solid #E3E8E4}.nb-it.sub{font-size:13.5px;padding:7px 10px}'+
'.nb-it .nb-n{margin-left:auto;font-size:11px;font-weight:700;background:#E36A2B;color:#fff;border-radius:999px;padding:1px 7px}'+
'.nb-pf{padding:10px 18px 14px;font-size:11px;color:#9AA89D;white-space:nowrap}'+
'.nb-expand{margin-top:4px}';


var CSS2=''+
'.tb-kbd,.tb-q,.tb-avwrap,.tb-spacer{display:none}'+
'@media(max-width:900px){#notifdrop-btn svg,#note-widget-btn svg,#mail-quota-btn svg{width:16px;height:16px;vertical-align:-3px}}'+
'@media(min-width:901px){'+
' body.navb-on .tb-q,body.navb-on .tb-avwrap{display:block}body.navb-on .tb-kbd{display:inline-block}'+
' body.navb-on .app-header-sticky{background:transparent!important;box-shadow:none!important;transition:background .2s,box-shadow .2s}'+
' body.navb-on .app-header-sticky.tb-scrolled{background:rgba(255,255,255,.86)!important;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 1px 0 rgba(0,0,0,.06)!important}'+
' body.navb-on .main{padding-left:clamp(24px,4vw,64px)!important;padding-right:clamp(24px,4vw,64px)!important}'+
' body.navb-on .main{padding-top:40px!important}body.navb-on.hm-page .main{padding-top:12px!important}'+
' body.navb-on .app-header-sticky .nav{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,720px) minmax(0,1fr);grid-template-rows:auto auto;align-items:center;row-gap:8px;column-gap:16px;height:auto!important;padding:14px clamp(24px,4vw,64px) 10px!important;background:transparent!important;border:0!important;box-shadow:none!important}'+
' body.navb-on .nav-center{grid-column:2;grid-row:1;flex:none!important}'+
' body.navb-on .nav-left{display:none!important}'+
' body.navb-on .nav-right{grid-column:3;grid-row:1;justify-self:end}'+
' body.navb-on .nav-right #mail-quota-btn{order:1}body.navb-on #navb-new-wrap{order:2}body.navb-on .tb-avwrap{order:3}'+
' body.navb-on #global-search-results{left:50%!important;right:auto!important;transform:translateX(-50%);top:calc(100% + 8px)!important}'+
' body.navb-on .nav-center #global-search-input{height:46px;font-size:15px!important;background:#fff!important;border:1px solid #E2E7E2!important;box-shadow:0 6px 18px -8px rgba(0,53,9,.18)!important}'+
' body.navb-on #globalsearch{position:relative}'+
' body.navb-on .nav-center #global-search-input{padding-right:46px!important}'+
' body.navb-on .tb-kbd{position:absolute;right:10px;top:50%;transform:translateY(-50%);font:600 11px "DM Sans",system-ui,sans-serif;color:#7A8A7E;border:1px solid #CFD8D1;border-radius:5px;padding:1px 5px;pointer-events:none;background:#fff}'+
' body.navb-on #globalsearch:focus-within .tb-kbd{display:none}'+
' body.navb-on .tb-spacer{display:none!important}'+
' body.navb-on .nav-left{order:2;margin-left:0!important;gap:2px!important}'+
' body.navb-on .nav-left .ab-lang{display:none!important}'+
' body.navb-on #mail-quota-btn{order:1}body.navb-on #note-widget-btn{order:2}body.navb-on #notifdrop{order:3}'+
' body.navb-on .tb-ic,body.navb-on #notifdrop-btn,body.navb-on #note-widget-btn,body.navb-on #mail-quota-btn{position:relative;background:none!important;border:0!important;box-shadow:none!important;height:38px;min-width:38px;padding:0 8px!important;border-radius:9px!important;color:#3D5A44!important;display:inline-flex!important;align-items:center;justify-content:center;gap:5px;cursor:pointer;font:600 12px "DM Sans",system-ui,sans-serif}'+
' body.navb-on #notifdrop-btn:hover,body.navb-on #note-widget-btn:hover,body.navb-on #mail-quota-btn:hover{background:#F1F5F2!important;color:#003509!important}'+
' body.navb-on #note-widget-btn .nb-label,body.navb-on #mail-quota-label{display:none!important}'+
' body.navb-on .tb-q{font-size:11px;color:#6B7C6F;font-weight:600}'+
' body.navb-on #notif-badge{position:absolute!important;top:1px;left:21px;right:auto;min-width:15px;height:16px;line-height:16px;padding:0 4px;border-radius:9px;background:#E36A2B!important;color:#fff!important;font-size:10px!important;border:2px solid #fff;box-sizing:content-box}'+
' body.navb-on .nav-right{order:3;gap:8px!important}'+
' body.navb-on .tb-av{width:36px;height:36px;border-radius:50%;background:#E3ECE5;color:#003509;border:0;font:700 12px "DM Sans",system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center}'+
' body.navb-on .tb-av:hover{background:#D5E3D8}'+
' body.navb-on .nav #note-widget-btn,body.navb-on .nav #notifdrop{display:none!important}'+
' body.navb-on .nav #dash-priority-banner{grid-column:2;grid-row:2;justify-self:center;max-width:100%;min-width:0;background:#FFF4E5!important;border-radius:999px;margin:0;overflow:hidden}'+
' body.navb-on .nav #dash-priority-banner[hidden]{display:none}'+
' body.navb-on .nav .dash-priority-banner-inner{padding:6px 12px!important;gap:6px!important}'+
' body.navb-on .nav .dash-priority-banner-inner:hover{background:#FFE9CC!important}'+
' body.navb-on .nav .dash-priority-banner-title{font-size:0!important;width:14px;height:14px;flex:none;background:no-repeat center/14px url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23B45309%27 stroke-width=%272%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M13 3 5 14h6l-1 7 8-11h-6z%27/%3E%3C/svg%3E")}'+
' body.navb-on .nav .dash-priority-row{display:flex;gap:6px;min-width:0;align-items:baseline}'+
' body.navb-on .nav .dash-priority-row-title{color:#7A3E00!important;font-size:12.5px!important;font-weight:700!important;white-space:nowrap}'+
' body.navb-on .nav .dash-priority-row-sub{color:#8A4B00!important;font-size:12px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}'+
' body.navb-on .nav .dash-priority-dots{display:none!important}'+
' body.navb-on .nav .dash-priority-banner-count{background:#FFE2BD!important;color:#7A3E00!important}'+
' body.navb-on .nav .dash-priority-banner-inner>*:not(.dash-priority-banner-title):not(.dash-priority-row):not(.dash-priority-banner-count){display:none!important}'+
'}'+
'.tb-menu{display:none;position:absolute;right:0;top:46px;background:#fff;border:1px solid #E3E8E4;border-radius:12px;box-shadow:0 14px 34px rgba(0,0,0,.14);padding:6px;min-width:230px;z-index:300}'+
'.tb-menu.open{display:block}.tb-menu .h{padding:10px 12px 8px;border-bottom:1px solid #EEF2EF;margin-bottom:4px}.tb-menu .h b{display:block;font-size:14px;color:#13211A}.tb-menu .h span{font-size:12px;color:#6B7C6F}'+
'.tb-menu a{display:flex;align-items:center;gap:9px;padding:9px 12px;border-radius:8px;color:#13211A;text-decoration:none;font-size:14px;cursor:pointer}.tb-menu a:hover{background:#EEF5F0}.tb-menu a svg{width:17px;height:17px;color:#5E6E62}'+
'.tb-lang{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;font-size:14px;color:#13211A}.tb-lang div{display:flex;background:#EEF2EF;border-radius:8px;padding:2px}.tb-lang button{border:0;background:none;padding:4px 10px;border-radius:6px;font:600 12px "DM Sans";cursor:pointer;color:#5E6E62}.tb-lang button.on{background:#fff;color:#003509;box-shadow:0 1px 2px rgba(0,0,0,.08)}';

var groups=[],state={active:null,shown:null},side=null,root=null,tip=null;

function groupLabel(g){var l=g.querySelector('.stab-row .stab-label');return clean(l?l.textContent:g.id);}
function readGroups(){
  side=document.getElementById('app-sidebar');if(!side)return [];
  return [].slice.call(side.querySelectorAll('.tab-navdrop')).filter(function(g){return g.id&&!g.classList.contains('hidden');}).map(function(g){
    var main=g.querySelector('.stab-row a.tab');
    var items=[].slice.call(g.querySelectorAll('.navdrop-menu .navdrop-item')).filter(function(a){return !a.classList.contains('hidden')&&a.style.display!=='none';});
    var list=items.map(function(a){var b=a.querySelector('.tab-badge');return {el:a,parent:a.dataset.navParent||null,label:clean(a.childNodes.length?[].slice.call(a.childNodes).filter(function(n){return !(n.classList&&n.classList.contains('tab-badge'));}).map(function(n){return n.textContent;}).join(''):a.textContent),href:a.getAttribute('href')||'',badge:b&&!b.classList.contains('hidden')?b.textContent.trim():''};});
    if(main){var mh=main.getAttribute('href')||'';if(!list.some(function(x){return x.href===mh;})){var mb=main.querySelector('.tab-badge');list.unshift({el:main,label:main.dataset.navLabel||groupLabel(g),href:mh,badge:mb&&!mb.classList.contains('hidden')?mb.textContent.trim():''});}}
    var mainBadge=main&&main.querySelector('.tab-badge');
    var badge=(mainBadge&&!mainBadge.classList.contains('hidden')&&mainBadge.textContent.trim())||list.reduce(function(s,x){return s||x.badge;},'');
    return {id:g.id,label:groupLabel(g),main:main,items:list,bottom:!!g.closest('.sidebar-bottom'),badge:badge};
  });
}
function hashOf(h){return String(h||'').replace(/^#/,'');}
function findActive(){
  var cur=hashOf(location.hash)||'plan';
  var best=null,bestLen=-1;
  groups.forEach(function(g){g.items.forEach(function(it){var h=hashOf(it.href);if(!h||h.charAt(0)==='/')return;
    if((cur===h||cur.indexOf(h+'/')===0)&&h.length>bestLen){best={g:g.id,href:it.href};bestLen=h.length;}});});
  if(!best){ // fx kundekort/sagskort: behold den gruppe der sidst var aktiv
    var map={'mail':'mail-subdrop','customer-detail':'crm-subdrop','crmp-detail':'crm-subdrop','project-detail':'projects-subdrop','quote-edit':'quotes-subdrop','qe':'quotes-subdrop'};
    var k=Object.keys(map).find(function(x){return cur.indexOf(x)===0;});
    if(k)best={g:map[k],href:null};
  }
  return best;
}
function render(){
  if(!root)return;
  groups=readGroups();
  var act=findActive();
  if(act){if(act.g!==state.active)state.shown=act.g;state.active=act.g;state.activeHref=act.href;}
  if(!state.shown||!groups.some(function(g){return g.id===state.shown;}))state.shown=state.active||(groups[0]&&groups[0].id);
  var top=groups.filter(function(g){return !g.bottom;}),bot=groups.filter(function(g){return g.bottom;});
  var ic=function(g){return '<button class="nb-ic'+(g.id===state.active?' on':'')+'" data-g="'+g.id+'" data-tip="'+esc(g.label)+'" aria-label="'+esc(g.label)+'">'+svg(g.id)+(g.badge?'<span class="nb-dot"></span>':'')+'</button>';};
  var collapsed=document.body.classList.contains('navb-collapsed');
  var logoImg=document.querySelector('#nav-logo img');
  var rail='<button class="nb-logo'+(logoImg?' img':'')+'" data-act="home" data-tip="Forside" aria-label="Forside">'+(logoImg?'<img src="'+esc(logoImg.getAttribute('src'))+'" alt="Gulv Master">':'GM')+'</button>'
    +top.map(ic).join('')+'<div class="nb-sp"></div>'
    +(collapsed?'<button class="nb-ic nb-expand" data-act="expand" data-tip="Vis undermenu" aria-label="Vis undermenu">'+svg('expand')+'</button>':'')
    +bot.map(ic).join('')
    +'<button class="nb-ic" data-act="logout" data-tip="Log ud" aria-label="Log ud">'+svg('logout')+'</button>';
  var g=groups.find(function(x){return x.id===state.shown;});
  var single=!g||g.items.length<=1;
  var panel=g&&!single?'<div class="nb-ph"><span class="nb-pt">'+esc(g.label)+'</span><button class="nb-col" data-act="collapse" title="Skjul undermenu" aria-label="Skjul undermenu">'+svg('collapse')+'</button></div>'
    +'<div class="nb-list">'+listHtml(g)+'</div>'
    +'<div class="nb-pf">'+esc((document.querySelector('.sidebar-foot span')||{}).textContent||'')+'</div>':'';
  root.innerHTML='<div class="nb-rail">'+rail+'</div><div class="nb-panel'+(single?' empty':'')+'">'+panel+'</div>';
  var w=64+((single||collapsed)?0:213);
  document.documentElement.style.setProperty('--sidebar-w',w+'px');
  bind(g);
}
// v3.7.0 — undermenu-punkter med samme data-nav-parent (fx "Besøg") samles i en
// fold-ud-række (Kundebesøg + Fejl & mangler). Åben når et af punkterne er aktivt.
state.openParents=state.openParents||{};
function listHtml(g){
  var out='',done={};
  g.items.forEach(function(it,i){
    var item=function(x,j,sub){var on=state.activeHref&&x.href===state.activeHref;return '<a class="nb-it'+(sub?' sub':'')+(on?' on':'')+'" href="'+esc(x.href)+'" data-i="'+j+'">'+esc(x.label)+(x.badge&&x.badge!=='0'?'<span class="nb-n">'+esc(x.badge)+'</span>':'')+'</a>';};
    if(!it.parent){out+=item(it,i,false);return;}
    if(done[it.parent])return;done[it.parent]=1;
    var kids=g.items.map(function(x,j){return {x:x,j:j};}).filter(function(o){return o.x.parent===it.parent;});
    var act=kids.some(function(o){return state.activeHref&&o.x.href===state.activeHref;});
    var open=state.openParents[it.parent]!=null?state.openParents[it.parent]:act;
    out+='<button type="button" class="nb-it nb-par'+(act&&!open?' on':'')+'" data-par="'+esc(it.parent)+'" aria-expanded="'+(open?'true':'false')+'">'+esc(it.parent)+'<svg class="nb-car'+(open?' open':'')+'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>';
    if(open)out+='<div class="nb-kids">'+kids.map(function(o){return item(o.x,o.j,true);}).join('')+'</div>';
  });
  return out;
}
function bind(g){
  root.querySelectorAll('.nb-ic[data-g]').forEach(function(b){
    b.onclick=function(){var gr=groups.find(function(x){return x.id===b.dataset.g;});if(!gr)return;
      state.shown=gr.id;
      if(gr.id==='mypage-subdrop'){document.body.classList.remove('navb-collapsed');render();return;} // Min side: vis kun menuen
      var t=gr.main||(gr.items[0]&&gr.items[0].el);if(t)t.click();setTimeout(render,30);};
    // v3.27.1 (Martin): højreklik på et ikon → vælg hvilken underside der skal åbnes.
    b.oncontextmenu=function(e){e.preventDefault();var gr=groups.find(function(x){return x.id===b.dataset.g;});if(gr)ctxOpen(gr,b);};
  });
  root.querySelectorAll('.nb-par').forEach(function(b){b.onclick=function(){var p=b.dataset.par;var cur=b.getAttribute('aria-expanded')==='true';state.openParents[p]=!cur;render();};});
  root.querySelectorAll('a.nb-it').forEach(function(a){
    a.onclick=function(e){if(e.metaKey||e.ctrlKey)return;e.preventDefault();var it=g.items[Number(a.dataset.i)];if(it&&it.el){it.el.click();setTimeout(render,30);}};
  });
  var act={home:function(){var b=document.querySelector('#app-sidebar [data-action="brand-home"]');if(b)b.click();setTimeout(render,30);},
    logout:function(){var b=document.getElementById('logout-btn');if(b)b.click();},
    collapse:function(){document.body.classList.add('navb-collapsed');render();},
    expand:function(){document.body.classList.remove('navb-collapsed');render();}};
  root.querySelectorAll('[data-act]').forEach(function(b){b.onclick=function(){act[b.dataset.act]();};});
  root.querySelectorAll('[data-tip]').forEach(function(b){
    b.onmouseenter=function(){var r=b.getBoundingClientRect();tip.textContent=b.dataset.tip;tip.style.left=(r.right+10)+'px';tip.style.top=(r.top+r.height/2-13)+'px';tip.style.opacity='1';};
    b.onmouseleave=function(){tip.style.opacity='0';};
  });
}
var ctxEl=null;
function ctxClose(){if(ctxEl){ctxEl.remove();ctxEl=null;}}
function ctxOpen(gr,btn){
  ctxClose();tip.style.opacity='0';
  var items=gr.items.length?gr.items:(gr.main?[{label:gr.label,el:gr.main}]:[]);
  ctxEl=document.createElement('div');ctxEl.className='nb-ctx';ctxEl.setAttribute('role','menu');
  ctxEl.innerHTML='<div class="nb-ctx-h">'+esc(gr.label)+' · åbn i ny fane</div>'+items.map(function(it,i){var on=state.activeHref&&it.href===state.activeHref;
    return '<button type="button" role="menuitem" class="nb-ctx-i'+(on?' on':'')+'" data-i="'+i+'">'+(it.parent?'<span class="nb-ctx-p">'+esc(it.parent)+' · </span>':'')+esc(it.label)+(it.badge&&it.badge!=='0'?'<span class="nb-n">'+esc(it.badge)+'</span>':'')+'</button>';}).join('');
  document.body.appendChild(ctxEl);
  var r=btn.getBoundingClientRect(),h=ctxEl.offsetHeight;
  ctxEl.style.left=(r.right+8)+'px';ctxEl.style.top=Math.max(8,Math.min(r.top,window.innerHeight-h-8))+'px';
  // v3.27.2 (Martin): "Når jeg højreklikker skal den åbne i ny fane — det er hele idéen".
  ctxEl.querySelectorAll('.nb-ctx-i').forEach(function(x){x.onclick=function(){var it=items[Number(x.dataset.i)];ctxClose();if(!it)return;
    var h=it.href||(it.el&&it.el.getAttribute&&it.el.getAttribute('href'))||'';
    if(h&&h.charAt(0)==='#')window.open(location.pathname+h,'_blank');
    else if(h)window.open(h,'_blank');
    else{state.shown=gr.id;if(it.el)it.el.click();setTimeout(render,30);}};});
  var f=ctxEl.querySelector('.nb-ctx-i');if(f)f.focus();
}
document.addEventListener('mousedown',function(e){if(ctxEl&&!ctxEl.contains(e.target))ctxClose();},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape')ctxClose();});
window.addEventListener('blur',ctxClose);window.addEventListener('resize',ctxClose);
function buildNew(){
  var right=document.querySelector('.app-header-sticky .nav-right');if(!right||document.getElementById('navb-new-wrap'))return;
  var w=document.createElement('div');w.id='navb-new-wrap';
  w.innerHTML='<button id="navb-new" type="button">'+svg('plus').replace('width="20" height="20"','width="16" height="16"')+'Ny</button><div id="navb-new-menu"></div>';
  right.insertBefore(w,right.firstChild);
  var menu=w.querySelector('#navb-new-menu');
  w.querySelector('#navb-new').onclick=function(e){e.stopPropagation();
    var src=[].slice.call(document.querySelectorAll('#sidebar-newshortcut-menu a')).filter(function(a){return !a.classList.contains('hidden')&&a.style.display!=='none';});
    menu.innerHTML=src.map(function(a,i){return '<a href="#" data-i="'+i+'">'+esc(a.textContent.trim())+'</a>';}).join('');
    menu.querySelectorAll('a').forEach(function(x){x.onclick=function(ev){ev.preventDefault();menu.classList.remove('open');src[Number(x.dataset.i)].click();};});
    menu.classList.toggle('open');};
  document.addEventListener('click',function(e){if(!w.contains(e.target))menu.classList.remove('open');});
}

// v3.5.0 — TOPBAR A "ren og rolig" (Martin valgte A): søgning til venstre med ⌘K,
// prioritet som orange pille, kun ikoner til højre (mail-tæller, note, klokke),
// + Ny og en avatar-menu med Min side, Indstillinger, sprog og Log ud.
function swapIcon(btn,key){if(!btn||btn.dataset.tbIcon)return;btn.dataset.tbIcon='1';
  [].slice.call(btn.childNodes).forEach(function(n){if(n.nodeType===3&&n.textContent.trim())n.textContent='';});
  btn.insertAdjacentHTML('afterbegin',svg(key));}
function buildTopbar(){
  var nav=document.querySelector('.app-header-sticky .nav');if(!nav||nav.dataset.tb)return;nav.dataset.tb='1';
  var st=document.createElement('style');st.id='navb-css2';st.textContent=CSS2;document.head.appendChild(st);
  var gs=document.getElementById('globalsearch');
  if(gs){var k=document.createElement('span');k.className='tb-kbd';k.textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘K':'Ctrl K';gs.appendChild(k);}
  document.addEventListener('keydown',function(e){if((e.metaKey||e.ctrlKey)&&(e.key==='k'||e.key==='K')&&MQ.matches){var i=document.getElementById('global-search-input');if(i){e.preventDefault();i.focus();i.select();}}});
  var sp=document.createElement('div');sp.className='tb-spacer';nav.appendChild(sp);
  swapIcon(document.getElementById('notifdrop-btn'),'bell');
  swapIcon(document.getElementById('note-widget-btn'),'note');
  var qb=document.getElementById('mail-quota-btn');
  if(qb){swapIcon(qb,'mail');var q=document.createElement('span');q.className='tb-q';qb.appendChild(q);
    var lab=document.getElementById('mail-quota-label');
    var upd=function(){var m=/(\d+)\s*\/\s*(\d+)/.exec(lab?lab.textContent:'');q.textContent=m?m[1]+'/'+m[2]:'';qb.title=(lab?lab.textContent:'')+' — klik for at ændre grænsen';};
    if(lab){upd();new MutationObserver(upd).observe(lab,{childList:true,characterData:true,subtree:true});}}
  var note=document.getElementById('note-widget-btn');if(note)note.title='Note';
  var bell=document.getElementById('notifdrop-btn');if(bell)bell.title='Notifikationer';
  // avatar-menu
  var right=nav.querySelector('.nav-right');
  if(right){
    var u={};try{u=JSON.parse(localStorage.getItem('gm_user')||'{}');}catch(e){}
    var ini=String(u.name||'?').trim().split(/\s+/).map(function(w){return w[0];}).slice(0,2).join('').toUpperCase();
    var w=document.createElement('div');w.style.position='relative';w.className='tb-avwrap';
    w.innerHTML='<button class="tb-av" type="button" title="'+esc(u.name||'Min konto')+'">'+esc(ini)+'</button><div class="tb-menu"><div class="h"><b>'+esc(u.name||'')+'</b><span>'+esc(u.email||'')+'</span></div>'+
      '<a data-tb="me">'+svg('mypage-subdrop')+'Min side</a><a data-tb="settings">'+svg('gear')+'Indstillinger</a>'+
      '<div class="tb-lang">Sprog<div><button type="button" data-l="da">DA</button><button type="button" data-l="en">EN</button></div></div>'+
      '<a data-tb="logout">'+svg('logout')+'Log ud</a></div>';
    right.appendChild(w);
    var menu=w.querySelector('.tb-menu');
    var paintLang=function(){var cur=window.abLang?window.abLang():'da';w.querySelectorAll('[data-l]').forEach(function(b){b.classList.toggle('on',b.dataset.l===cur);});};
    w.querySelector('.tb-av').onclick=function(e){e.stopPropagation();paintLang();menu.classList.toggle('open');};
    w.querySelectorAll('[data-l]').forEach(function(b){b.onclick=function(){if(window.abSetLang)window.abSetLang(b.dataset.l);paintLang();};});
    w.querySelector('[data-tb=me]').onclick=function(){menu.classList.remove('open');var a=document.getElementById('mypage-main-tab-btn');if(a)a.click();};
    w.querySelector('[data-tb=settings]').onclick=function(){menu.classList.remove('open');var a=document.querySelector('#app-sidebar a[data-page="notif-settings"]');if(a)a.click();};
    w.querySelector('[data-tb=logout]').onclick=function(){var b=document.getElementById('logout-btn');if(b)b.click();};
    document.addEventListener('click',function(e){if(!w.contains(e.target))menu.classList.remove('open');});
  }
}
// Prioritets-banneret flyttes op i topbaren på computer og tilbage på mobil.
// v3.6.1 — mail-tælleren flyttes ligeledes over til højre side (ved + Ny).
function placeQuota(){
  var q=document.getElementById('mail-quota-btn'),right=document.querySelector('.app-header-sticky .nav-right');if(!q||!right)return;
  if(!q._home){q._home=q.parentNode;q._next=q.nextSibling;}
  if(MQ.matches){if(q.parentNode!==right)right.insertBefore(q,right.firstChild);}
  else if(q.parentNode!==q._home)q._home.insertBefore(q,q._next&&q._next.parentNode===q._home?q._next:null);
}
function placeBanner(){placeQuota();
  var b=document.getElementById('dash-priority-banner'),nav=document.querySelector('.app-header-sticky .nav');if(!b||!nav)return;
  if(!b._home){b._home=b.parentNode;b._next=b.nextSibling;}
  if(MQ.matches){var c=nav.querySelector('.nav-center');if(c&&b.previousSibling!==c)c.insertAdjacentElement('afterend',b);}
  else if(b.parentNode!==b._home){b._home.insertBefore(b,b._next);}
}
var tmr=null;function soon(){clearTimeout(tmr);tmr=setTimeout(render,60);}
function init(){
  if(root)return;
  var sb=document.getElementById('app-sidebar');if(!sb){setTimeout(init,100);return;}
  var st=document.createElement('style');st.id='navb-css';st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('aside');root.id='navb';root.setAttribute('aria-label','Hovedmenu');
  sb.parentNode.insertBefore(root,sb);
  tip=document.createElement('div');tip.className='nb-tip';document.body.appendChild(tip);
  try{localStorage.removeItem('navb_collapsed');}catch(e){} // menuen starter altid åben (Martin)
  function apply(){document.body.classList.toggle('navb-on',MQ.matches);placeBanner();if(!MQ.matches)document.documentElement.style.removeProperty('--sidebar-w');else render();}
  if(MQ.addEventListener)MQ.addEventListener('change',apply);else MQ.addListener(apply);
  buildNew();
  buildTopbar();
  apply();
  document.documentElement.classList.remove('navb-pending');
  new MutationObserver(soon).observe(sb,{subtree:true,attributes:true,attributeFilter:['class','style'],childList:true,characterData:true});
  window.addEventListener('hashchange',soon);
  var hdr=document.querySelector('.app-header-sticky');
  if(hdr){var onS=function(){hdr.classList.toggle('tb-scrolled',window.scrollY>4);};window.addEventListener('scroll',onS,{passive:true});onS();}
  window.NAVB={render:render};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
