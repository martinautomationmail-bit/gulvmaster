// v3.14.0 — Ny kundeside (/kunde/:token), app-design med bundmenu:
// Hjem · Plan · Dokumenter · Profil (Martin valgte "4 · App med bundmenu").
// Den gamle side kan stadig ses med ?gammel=1.
'use strict';

module.exports = function (deps) {
  const { pool, pgOne, getCompanyInfo, portalNotFoundPage, managerForProject } = deps;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  const kr = (n) => Math.round(Number(n) || 0).toLocaleString('da-DK') + ' kr';
  const iso = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toISOString().slice(0, 10); };
  const day = (s) => String(s || '').slice(0, 10);
  const DAYS = ['søn', 'man', 'tir', 'ons', 'tor', 'fre', 'lør'];
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const dateObj = (s) => new Date(day(s) + 'T12:00:00');
  const fmtShort = (s) => { const d = dateObj(s); return d.getDate() + '. ' + MONTHS[d.getMonth()]; };
  const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const joinNames = (arr) => arr.length <= 1 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + ' og ' + arr[arr.length - 1];

  // Engelske/interne opgavenavne → kundevenligt dansk
  const NAME_MAP = [
    [/^demoli(sh|tion)/i, 'Nedrivning'], [/level+ing of floor|levelling|leveling/i, 'Opretning af gulv'],
    [/herringbone/i, 'Sildebensgulv'], [/spånplade|chipboard/i, 'Gulvspånplader'],
    [/^electric(ity)?$|^el$/i, 'El-arbejde'], [/plumber\s*&\s*elec?tric/i, 'VVS og el'],
    [/radiator/i, 'Radiatorer'], [/tiles?\s*&\s*brick/i, 'Fliser og murerarbejde'],
    [/sanding/i, 'Slibning og behandling'], [/carpe?n?ter|carpetner/i, 'Tømrerarbejde'],
    [/finish\s*&\s*foot ?panels?/i, 'Fodpaneler og finish'], [/painting|paint work/i, 'Malerarbejde'],
    [/^gipsloft$/i, 'Gipsloft'], [/puds/i, 'Pudsearbejde']
  ];
  function niceName(n) {
    const raw = String(n || '').trim();
    for (const [re, out] of NAME_MAP) {
      if (re.test(raw)) {
        const fase = raw.match(/fase\s*(\d+)/i);
        return out + (fase ? ', fase ' + fase[1] : '');
      }
    }
    return raw.replace(/^Installation of /i, 'Lægning af ');
  }

  async function contactPerson(company) {
    let u = null;
    const set = await pgOne("SELECT value FROM app_settings WHERE key='portal_contact_user_id'").catch(() => null);
    if (set && set.value) u = await pgOne('SELECT id,name,phone,email,avatar_url FROM users WHERE id=$1', [Number(set.value)]).catch(() => null);
    if (!u) u = await pgOne("SELECT id,name,phone,email,avatar_url FROM users WHERE lower(name)='sophien' LIMIT 1").catch(() => null);
    return {
      name: (u && u.name) || company.name,
      phone: (u && u.phone) || company.phone || '',
      email: (u && u.email) || company.email || '',
      avatar: u && u.avatar_url
    };
  }

  async function render(req, res, tokenRow) {
    res.set('Cache-Control', 'no-store');
    const token = req.params.token;
    const jn = tokenRow.job_name;
    const company = await getCompanyInfo();
    let contact = await contactPerson(company);
    const today = iso(new Date());

    // Sagen findes via navnet på linket; tilbud/fakturaer både via navn OG via sagen
    // (tilbud kan have et andet job_name end sagen, fx kundens rigtige navn).
    const project = await pgOne(
      `SELECT id,name,quote_id,customer_id,customer_address,customer_phone,customer_email,job_number,customer_deadline,start_date
         FROM projects WHERE lower(trim(name))=lower(trim($1)) ORDER BY created_at DESC LIMIT 1`, [jn]);
    const pid = project ? project.id : -1, pqid = project && project.quote_id ? project.quote_id : -1;
    // v3.45.0 — har sagen en projektleder, er det den person kunden ser (med telefon og arbejdstider).
    const pl = project && managerForProject ? await managerForProject(project.id).catch(() => null) : null;
    if (pl) contact = { name: pl.name, phone: pl.phone || contact.phone, email: pl.email || contact.email, avatar: pl.avatar, hours: pl.hours, emergency: pl.emergency, isPm: true };
    const quotes = (await pool.query(
      `SELECT id,quote_number,quote_title,status,total,accept_token,created_at,customer_id,customer_address,customer_phone,customer_email,job_number,end_date
         FROM quotes WHERE (lower(trim(job_name))=lower(trim($1)) OR project_id=$2 OR id=$3) AND status<>'draft' ORDER BY created_at DESC`, [jn, pid, pqid])).rows;
    const qids = quotes.map(q => q.id);
    const invoices = (await pool.query(
      `SELECT i.id,i.invoice_number,i.status,i.total,i.due_date,i.created_at,i.customer_id,i.notes,
              COALESCE((SELECT SUM(amount) FROM invoice_payments p WHERE p.invoice_id=i.id),0)::float AS paid,
              COALESCE((SELECT SUM(amount) FROM credit_notes c WHERE c.invoice_id=i.id),0)::float AS credited
         FROM invoices i WHERE (lower(trim(i.job_name))=lower(trim($1)) OR i.project_id=$2 OR i.quote_id = ANY($3::int[])) AND i.status<>'draft' ORDER BY i.created_at DESC`, [jn, pid, qids])).rows;
    const credits = invoices.length ? (await pool.query(
      `SELECT c.id,c.credit_note_number,c.amount,c.reason,c.created_at,i.invoice_number FROM credit_notes c JOIN invoices i ON i.id=c.invoice_id
        WHERE c.invoice_id = ANY($1::int[]) ORDER BY c.created_at DESC`, [invoices.map(i => i.id)])).rows : [];
    const customerId = (project && project.customer_id) || (quotes.find(q => q.customer_id) || {}).customer_id || (invoices.find(i => i.customer_id) || {}).customer_id || null;
    const customer = customerId ? await pgOne('SELECT name,email,phone,address FROM customers WHERE id=$1', [customerId]) : null;

    // Opgaver + bookinger
    let tasks = [], bookings = [];
    if (project) {
      tasks = (await pool.query(
        `SELECT id,name,status,start_date,end_date,is_group FROM gantt_tasks WHERE project_id=$1 ORDER BY position::int ASC, id ASC`, [project.id])).rows
        .filter(t => !t.is_group && !/^\s*🔧|fejl\s*&\s*mangler/i.test(String(t.name || '')));
      if (tasks.length) {
        bookings = (await pool.query(
          `SELECT b.task_id,b.start_date,b.end_date,b.start_time,b.completed_at,u.name AS user_name
             FROM planning_bookings b LEFT JOIN users u ON u.id=b.user_id
            WHERE b.task_id = ANY($1::text[]) AND COALESCE(b.planning_mode,'daily')='daily'`, [tasks.map(t => String(t.id))])).rows;
      }
    }
    const taskById = {}; tasks.forEach(t => { taskById[String(t.id)] = t; });
    const bkByTask = {}; bookings.forEach(b => { (bkByTask[b.task_id] = bkByTask[b.task_id] || []).push(b); });
    const isDone = (t) => t.status === 'done' || ((bkByTask[String(t.id)] || []).length > 0 && bkByTask[String(t.id)].every(b => b.completed_at));
    const doneN = tasks.filter(isDone).length;
    const pct = tasks.length ? Math.round(doneN / tasks.length * 100) : 0;

    // Dage frem: hvem kommer hvornår (de næste 14 dage)
    function onDay(d) {
      const rows = bookings.filter(b => day(b.start_date) <= d && day(b.end_date || b.start_date) >= d && taskById[b.task_id]);
      const byTask = {};
      rows.forEach(b => { const k = b.task_id; (byTask[k] = byTask[k] || { t: taskById[k], people: new Set(), time: null }); if (b.user_name) byTask[k].people.add(first(b.user_name)); if (b.start_time && (!byTask[k].time || b.start_time < byTask[k].time)) byTask[k].time = b.start_time; });
      return Object.values(byTask);
    }
    const days = [];
    for (let i = 0; i < 8 && days.length < 7; i++) { // v3.29.0 — kun den kommende uge
      const d = iso(new Date(Date.now() + i * 86400000));
      const w = dateObj(d).getDay();
      const items = onDay(d);
      if (!items.length && (w === 0 || w === 6)) continue;
      if (items.length || i === 0) days.push({ d, items });
    }
    const todayItems = onDay(today);
    const nextDay = days.find(x => x.d > today && x.items.length);
    const done = tasks.filter(isDone), nowT = tasks.filter(t => !isDone(t) && onDay(today).some(x => x.t.id === t.id));

    // Billeder
    let photos = [];
    if (project) photos = (await pool.query('SELECT url,created_at FROM project_photos WHERE project_id=$1 ORDER BY created_at DESC', [project.id]).catch(() => ({ rows: [] }))).rows.map(r => r.url);
    if (customerId) {
      const pr = (await pool.query('SELECT photo_urls FROM customer_photo_requests WHERE customer_id=$1 AND answered_at IS NOT NULL ORDER BY updated_at DESC NULLS LAST', [customerId]).catch(() => ({ rows: [] }))).rows;
      pr.forEach(r => (Array.isArray(r.photo_urls) ? r.photo_urls : []).forEach(u => photos.push(u)));
    }
    photos = photos.filter(u => typeof u === 'string' && !/\.(mp4|mov|webm)(\?|$)/i.test(u));

    // Økonomi
    const acceptedTotal = quotes.filter(q => ['accepted', 'converted'].includes(q.status)).reduce((a, q) => a + Number(q.total || 0), 0);
    const pendingQuote = quotes.find(q => q.status === 'sent');
    const openInv = invoices.map(i => ({ ...i, rest: Math.max(0, Number(i.total) - Number(i.paid) - Number(i.credited)) })).filter(i => i.rest > 0.5 && i.status !== 'paid');
    const toPay = openInv.reduce((a, i) => a + i.rest, 0);
    const paidSum = invoices.reduce((a, i) => a + Number(i.paid || 0), 0);

    const custName = (customer && customer.name) || jn;
    const hi = first(custName);
    const address = (project && project.customer_address) || (customer && customer.address) || (quotes[0] && quotes[0].customer_address) || '';
    const jobNo = (project && project.job_number) || (quotes.find(q => q.job_number) || {}).job_number || '';
    // v3.29.0 (Martin valgte løsning 1): kunden ser KUN den aftalte slutdato (tilbuddets
    // "Aftalt slutdato" / sagens kundefrist) — aldrig en slutdato udledt af den interne kalender.
    // Interne bookinger bruges kun til fremdrift og "hvem kommer de næste dage".
    const acceptedQ = quotes.filter(q => ['accepted', 'converted'].includes(q.status));
    const deadline = (acceptedQ.map(q => q.end_date).filter(Boolean).sort().slice(-1)[0]) || (project && project.customer_deadline) || null;
    const firstBk = bookings.map(b => day(b.start_date)).filter(Boolean).sort()[0] || null;
    const startDay = (project && project.start_date ? day(project.start_date) : null) || firstBk;

    // ── HTML-stykker ─────────────────────────────────────────────
    const I = {
      cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
      doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
      img: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-5-5-8 8"/>',
      rec: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
      home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
      phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
      msg: '<path d="M4 5h16v11H8l-4 4z"/>',
      chev: '<path d="M9 6l6 6-6 6"/>', check: '<path d="M5 12l5 5L20 7"/>'
    };
    const ic = (k, s = 22, c = 'currentColor', w = 1.8) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
    const ini = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const pill = (t, cls) => `<span class="pill ${cls}">${esc(t)}</span>`;
    const tel = contact.phone ? 'tel:' + String(contact.phone).replace(/\s+/g, '') : '';
    const mail = contact.email ? 'mailto:' + contact.email + '?subject=' + encodeURIComponent('Spørgsmål til min sag' + (jobNo ? ' ' + jobNo : '')) : '';

    function dayRows(list, max) {
      const rows = list.filter(x => x.items.length).slice(0, max);
      if (!rows.length) return '<div class="empty">Der er ikke planlagt noget de næste dage. Vi giver besked, så snart datoerne ligger fast.</div>';
      return rows.map(x => {
        const isT = x.d === today;
        const dd = dateObj(x.d);
        const what = joinNames(x.items.map(i => niceName(i.t.name)));
        const who = [...new Set(x.items.flatMap(i => [...i.people]))];
        const time = x.items.map(i => i.time).filter(Boolean).sort()[0];
        return `<div class="dayrow${isT ? ' today' : ''}"><div class="dd"><small>${isT ? 'I DAG' : DAYS[dd.getDay()].toUpperCase()}</small><b>${dd.getDate()}</b></div><div class="dw"><b>${esc(what)}</b><span>${esc([who.length ? joinNames(who) : '', time ? 'fra kl. ' + String(time).slice(0, 5) : ''].filter(Boolean).join(' · '))}</span></div></div>`;
      }).join('');
    }

    const nextTxt = todayItems.length
      ? { v: 'I dag', l: joinNames(todayItems.map(i => niceName(i.t.name))) + (todayItems.map(i => i.time).filter(Boolean).sort()[0] ? ' · fra ' + String(todayItems.map(i => i.time).filter(Boolean).sort()[0]).slice(0, 5) : '') }
      : nextDay ? { v: DAYS[dateObj(nextDay.d).getDay()].replace(/^./, c => c.toUpperCase()) + ' ' + fmtShort(nextDay.d), l: 'Næste besøg · ' + joinNames(nextDay.items.map(i => niceName(i.t.name))) }
        : { v: 'Ikke planlagt', l: 'Næste besøg' };

    const tiles = `<div class="tiles">
      <button type="button" class="tile" data-go="plan">${ic('cal', 22, '#003509')}<b>${esc(nextTxt.v)}</b><span>${esc(nextTxt.l)}</span></button>
      <button type="button" class="tile" data-go="dok">${ic('doc', 22, '#003509')}<b>${pendingQuote ? kr(pendingQuote.total) : (acceptedTotal ? kr(acceptedTotal) : '–')}</b><span>${pendingQuote ? 'Tilbud venter på dig' : (acceptedTotal ? 'Tilbud godkendt' : 'Tilbud')}</span></button>
      <button type="button" class="tile" data-go="photos">${ic('img', 22, '#003509')}<b>${photos.length}</b><span>Billeder</span></button>
      <button type="button" class="tile${toPay > 0 ? ' warn' : ''}" data-go="dok">${ic('rec', 22, toPay > 0 ? '#B4540A' : '#003509')}<b>${toPay > 0 ? kr(toPay) : (invoices.length ? 'Alt betalt' : '–')}</b><span>${toPay > 0 ? 'Til betaling' : 'Fakturaer'}</span></button>
    </div>`;

    const photosHtml = photos.length ? `<div class="sec"><div class="sh"><h2>Billeder</h2>${photos.length > 6 ? `<button type="button" class="lnk" id="ph-more">Se alle ${photos.length}</button>` : ''}</div>
      <div class="pgrid" id="pgrid">${photos.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener" class="ph${i >= 6 ? ' hid' : ''}"><img src="${esc(u)}" loading="lazy" alt=""></a>`).join('')}</div></div>` : '';

    const progress = tasks.length ? `<div class="card"><div class="prow"><b>${pct} % færdig</b><span>${doneN} af ${tasks.length} dele</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>` : '';
    const planDates = (startDay || deadline || tasks.length) ? `<div class="card pdates"><div><small>Opstart</small><b${startDay ? '' : ' class="m"'}>${startDay ? esc(fmtShort(startDay)) : 'Aftales'}</b></div><div><small>Aftalt færdig</small><b${deadline ? '' : ' class="m"'}>${deadline ? esc(fmtShort(deadline)) : 'Aftales med jer'}</b></div></div>` : '';

    // Plan-fanen: kommende dage + alle dele grupperet
    const groupsHtml = (() => {
      if (!tasks.length) return '';
      const now = tasks.filter(t => !isDone(t) && (bkByTask[String(t.id)] || []).some(b => day(b.start_date) <= today && day(b.end_date || b.start_date) >= today));
      const nowIds = new Set(now.map(t => t.id));
      const later = tasks.filter(t => !isDone(t) && !nowIds.has(t.id));
      const row = (t, st) => {
        const bk = bkByTask[String(t.id)] || [];
        const ds = bk.map(b => day(b.start_date)).sort()[0], de = bk.map(b => day(b.end_date || b.start_date)).sort().slice(-1)[0];
        const ppl = [...new Set(bk.map(b => first(b.user_name)).filter(Boolean))];
        const sub = [st === 'now' && ppl.length ? joinNames(ppl) : ''].filter(Boolean).join(' · '); // v3.29.0 — ingen interne datoer pr. del
        return `<div class="trow ${st}"><span class="dot">${st === 'done' ? ic('check', 13, '#fff', 3) : ''}</span><div><b>${esc(niceName(t.name))}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div></div>`;
      };
      const sect = (title, list, st) => list.length ? `<div class="tgroup"><div class="tgh ${st}">${title} · ${list.length}</div>${list.map(t => row(t, st)).join('')}</div>` : '';
      return `<div class="card">${sect('I gang nu', now, 'now')}${sect('Kommer senere', later, 'next')}${sect('Færdigt', tasks.filter(isDone), 'done')}</div>`;
    })();

    // Dokumenter
    const docRows = [];
    quotes.forEach(q => {
      const st = q.status === 'sent' ? pill('Venter på dig', 'amber') : ['accepted', 'converted'].includes(q.status) ? pill('Godkendt', 'green') : q.status === 'declined' ? pill('Afvist', 'grey') : '';
      const href = q.status === 'sent' && q.accept_token ? `/tilbud/${esc(q.accept_token)}` : `/kunde/${esc(token)}/tilbud/${q.id}/pdf`;
      docRows.push({ k: 'tilbud', t: q.created_at, h: `<a class="drow" href="${href}" ${q.status === 'sent' ? '' : 'target="_blank" rel="noopener"'}><div><b>Tilbud ${esc(q.quote_number || '')}</b><span>${esc(q.quote_title || fmtShort(q.created_at))}</span></div><div class="dr"><b>${kr(q.total)}</b>${st}</div></a>` });
    });
    invoices.forEach(i => {
      const rest = Math.max(0, Number(i.total) - Number(i.paid) - Number(i.credited));
      const st = rest <= 0.5 || i.status === 'paid' ? pill('Betalt', 'green') : (i.due_date && day(i.due_date) < today ? pill('Forfalden', 'red') : pill('Til betaling', 'amber'));
      docRows.push({ k: 'faktura', t: i.created_at, h: `<a class="drow" href="/kunde/${esc(token)}/faktura/${i.id}/pdf" target="_blank" rel="noopener"><div><b>Faktura ${esc(i.invoice_number || '')}</b><span>${i.due_date ? 'Forfald ' + esc(fmtShort(i.due_date)) : esc(fmtShort(i.created_at))}${rest > 0.5 && rest < Number(i.total) - 0.5 ? ' · rest ' + kr(rest) : ''}</span></div><div class="dr"><b>${kr(i.total)}</b>${st}</div></a>` });
    });
    credits.forEach(c => {
      docRows.push({ k: 'kredit', t: c.created_at, h: `<a class="drow" href="/kunde/${esc(token)}/kreditnota/${c.id}/pdf" target="_blank" rel="noopener"><div><b>Kreditnota ${esc(c.credit_note_number || '')}</b><span>${esc(c.reason || ('Til faktura ' + (c.invoice_number || '')))}</span></div><div class="dr"><b>−${kr(c.amount)}</b>${pill('Krediteret', 'grey')}</div></a>` });
    });
    docRows.sort((a, b) => String(b.t || '').localeCompare(String(a.t || '')));
    const cnt = (k) => docRows.filter(d => d.k === k).length;
    const docsHtml = docRows.length ? `<div class="chips" id="dchips"><button type="button" class="chip on" data-f="">Alle ${docRows.length}</button>${cnt('tilbud') ? `<button type="button" class="chip" data-f="tilbud">Tilbud ${cnt('tilbud')}</button>` : ''}${cnt('faktura') ? `<button type="button" class="chip" data-f="faktura">Fakturaer ${cnt('faktura')}</button>` : ''}${cnt('kredit') ? `<button type="button" class="chip" data-f="kredit">Kreditnotaer ${cnt('kredit')}</button>` : ''}</div>
      <div class="card list" id="dlist">${docRows.map(d => `<div data-k="${d.k}">${d.h}</div>`).join('')}</div>
      ${invoices.length ? `<div class="paidline"><span>Betalt indtil nu</span><b>${kr(paidSum)}${acceptedTotal ? ' af ' + kr(acceptedTotal) : ''}</b></div>` : ''}`
      : '<div class="empty">Her kommer dine tilbud, fakturaer og kreditnotaer.</div>';

    const contactCard = `<div class="card contact"><div class="cwho">${contact.avatar ? `<img class="av" src="${esc(contact.avatar)}" alt="">` : `<div class="av">${esc(ini(contact.name))}</div>`}<div><small>${contact.isPm ? 'Din projektleder' : 'Din kontaktperson'}</small><b>${esc(contact.name)}</b>${contact.phone ? `<span>${esc(contact.phone)}</span>` : ''}${contact.hours ? `<span>Træffes ${esc(contact.hours)}</span>` : ''}</div></div>${contact.isPm ? `<p class="cnote">${esc(first(contact.name))} står for din opgave fra start til slut. Ring eller skriv, hvis du har spørgsmål.${contact.emergency ? ` Er det akut uden for arbejdstiden, så ring på <a href="tel:${esc(String(contact.emergency).replace(/[^+\d]/g, ''))}">${esc(contact.emergency)}</a>.` : ''}</p>` : ''}
      <div class="cbtns">${tel ? `<a class="btn ghost" href="${tel}">${ic('phone', 18)}Ring</a>` : ''}${mail ? `<a class="btn" href="${mail}">${ic('msg', 18, '#fff')}Skriv</a>` : ''}</div></div>`;

    const infoRows = [['Navn', custName], ['Adresse', address], ['Telefon', (customer && customer.phone) || ''], ['E-mail', (customer && customer.email) || ''], ['Sagsnummer', jobNo]].filter(r => r[1]);
    const fixMail = contact.email ? 'mailto:' + contact.email + '?subject=' + encodeURIComponent('Ret mine oplysninger' + (jobNo ? ' (' + jobNo + ')' : '')) + '&body=' + encodeURIComponent('Hej ' + first(contact.name) + '\n\nKan I rette følgende:\n\n') : '';
    const infoCard = `<div class="card"><div class="sh"><h2>Dine oplysninger</h2>${fixMail ? `<a class="lnk" href="${fixMail}">Ret</a>` : ''}</div>${infoRows.map(r => `<div class="irow"><span>${r[0]}</span><b>${esc(r[1])}</b></div>`).join('')}</div>`;

    const nav = [['hjem', 'Hjem', 'home'], ['plan', 'Plan', 'cal'], ['dok', 'Dokumenter', 'doc'], ['profil', 'Profil', 'user']]
      .map(([k, l, i], n) => `<button type="button" data-tab="${k}"${n === 0 ? ' class="on"' : ''}>${ic(i, 23)}<span>${l}</span></button>`).join('');

    const html = `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Din side hos ${esc(company.name)}</title>
<meta name="theme-color" content="#FBFAF7">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800;900&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;background:#FBFAF7;color:#13211A;font-family:'DM Sans',-apple-system,Segoe UI,Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased}
.app{max-width:560px;margin:0 auto;padding:0 20px calc(96px + env(safe-area-inset-bottom))}
.top{display:flex;align-items:center;justify-content:space-between;padding:20px 0 8px}.top img{max-height:34px;max-width:170px;object-fit:contain;mix-blend-mode:multiply;background:transparent}.top .wm{font-family:'Barlow Condensed',sans-serif;font-weight:900;font-size:22px}.top small{font-size:12px;color:#5F6B62}
h1{font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:36px;line-height:1.02;margin:6px 0 4px}.tab>div:first-child>h1,.tab>h1{margin-top:28px}.lead{font-size:14px;color:#5F6B62;margin:0 0 18px}
h2{font-size:17px;font-weight:700;margin:0;letter-spacing:-.01em}
.tab{display:none;flex-direction:column;gap:18px}.tab.on{display:flex}
.card{background:#fff;border:1px solid #ECE8DF;border-radius:16px;padding:16px}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.tile{background:#fff;border:1px solid #ECE8DF;border-radius:16px;padding:14px;text-align:left;font-family:inherit;color:#13211A;cursor:pointer;display:flex;flex-direction:column;gap:2px}
.tile b{font-size:17px;margin-top:10px;line-height:1.2}.tile span{font-size:12.5px;color:#5F6B62;line-height:1.35}.tile.warn span{color:#B4540A;font-weight:600}
.tile:active{transform:scale(.98)}
.sh{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}.lnk{font:600 13.5px inherit;font-family:inherit;color:#003509;background:none;border:0;padding:0;cursor:pointer;text-decoration:none}
.pdates{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pdates small{display:block;font-size:12px;color:#5F6B62;font-weight:600}.pdates b{display:block;font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:24px;margin-top:2px}.pdates b.m{font-family:inherit;font-weight:600;font-size:15px;color:#5F6B62;margin-top:6px}
.dayrow{display:flex;gap:14px;align-items:center;padding:10px 12px;border-radius:14px}.dayrow.today{background:#EEF5F0}
.dd{width:42px;text-align:center;flex-shrink:0}.dd small{display:block;font-size:10.5px;font-weight:700;color:#5F6B62;letter-spacing:.04em}.dayrow.today .dd small{color:#003509}.dd b{font-size:21px}
.dw b{display:block;font-size:15px;line-height:1.3}.dw span{display:block;font-size:12.5px;color:#5F6B62;margin-top:2px}
.pgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ph{display:block;aspect-ratio:1/1;border-radius:10px;overflow:hidden;background:#E5E1D8}.ph img{width:100%;height:100%;object-fit:cover;display:block}.ph.hid{display:none}.pgrid.all .ph.hid{display:block}
.prow{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:8px}.prow span{color:#5F6B62}.bar{height:8px;border-radius:4px;background:#E5E1D8;overflow:hidden}.bar i{display:block;height:100%;background:#003509;border-radius:4px}
.tgroup+.tgroup{margin-top:14px}.tgh{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:2px}.tgh.now{color:#B4540A}.tgh.next{color:#13211A}.tgh.done{color:#003509}
.trow{display:flex;gap:12px;align-items:center;padding:9px 0;border-top:1px solid #F0EDE6}.trow b{display:block;font-size:14.5px;font-weight:600}.trow span{display:block;font-size:12.5px;color:#5F6B62}
.dot{width:22px;height:22px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;border:2px solid #D9D2C3}.trow.done .dot{background:#003509;border-color:#003509}.trow.now .dot{border:3px solid #E36A2B}.trow.done b{color:#5F6B62}
.chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.chip{height:36px;border-radius:999px;padding:0 13px;font:600 13px inherit;font-family:inherit;background:#fff;color:#13211A;border:1px solid #E5E1D8;white-space:nowrap;cursor:pointer}.chip.on{background:#003509;color:#fff;border-color:#003509}
.list{padding:4px 16px}.drow{display:flex;align-items:center;gap:12px;padding:12px 0;text-decoration:none;color:#13211A}.list>div+div .drow{border-top:1px solid #F0EDE6}
.drow>div:first-child{flex:1;min-width:0}.drow b{display:block;font-size:14px;font-weight:600}.drow span{display:block;font-size:12.5px;color:#5F6B62;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dr{display:flex;flex-direction:column;align-items:flex-end;gap:4px}.dr b{font-weight:700;white-space:nowrap}
.pill{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;white-space:nowrap}.pill.green{background:#E3F2E8;color:#1C6B33}.pill.amber{background:#FFF1DF;color:#8A4B00}.pill.red{background:#FDECEC;color:#A32D2D}.pill.grey{background:#F1EFE8;color:#5F5E5A}
.paidline{display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:0 4px}.paidline span{color:#5F6B62}
.contact{display:flex;flex-direction:column;gap:12px}.cwho{display:flex;gap:12px;align-items:center}.cwho small{display:block;font-size:12px;color:#5F6B62}.cwho b{display:block;font-size:16px}.cwho span{display:block;font-size:13px;color:#5F6B62}
.cnote{margin:0;font-size:13px;color:#5F6B62;line-height:1.45}.cnote a{color:#003509;font-weight:600;white-space:nowrap}
.av{width:48px;height:48px;border-radius:50%;background:#003509;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px;flex-shrink:0;object-fit:cover}
.cbtns{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px}.btn{height:50px;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:600;font-size:15.5px;text-decoration:none;background:#003509;color:#fff}.btn.ghost{background:#fff;color:#13211A;border:1px solid #E5E1D8}
.irow{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-top:1px solid #F0EDE6;font-size:14px}.irow span{color:#5F6B62}.irow b{font-weight:600;text-align:right;word-break:break-word}
.empty{color:#5F6B62;font-size:14px;line-height:1.5;padding:4px 2px}
.banner{display:flex;gap:12px;align-items:center;background:#003509;color:#fff;border-radius:16px;padding:16px;text-decoration:none}.banner b{display:block;font-size:15.5px}.banner span{display:block;font-size:13px;color:#CFE3D4}.banner .go{margin-left:auto;background:#fff;color:#003509;font-weight:700;font-size:14px;border-radius:10px;padding:10px 14px;white-space:nowrap}
nav.bn{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #ECE8DF;padding:6px 0 calc(8px + env(safe-area-inset-bottom));z-index:10}
nav.bn .in{max-width:560px;margin:0 auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
nav.bn button{background:none;border:0;font:600 11.5px inherit;font-family:inherit;color:#5F6B62;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 0;cursor:pointer}nav.bn button.on{color:#003509}
.foot{text-align:center;font-size:12px;color:#8A9A8E;margin-top:8px}
</style></head><body><div class="app">
<div class="top">${company.logoUrl ? `<img src="${esc(company.logoUrl)}" alt="${esc(company.name)}">` : `<span class="wm">${esc(company.name)}</span>`}${jobNo ? `<small>${esc(jobNo)}</small>` : ''}</div>

<section class="tab on" data-pane="hjem">
  <div><h1>Hej ${esc(hi)}</h1><p class="lead">${esc(contact.isPm ? 'Din projektleder er ' + contact.name : contact.name !== company.name ? 'Din kontaktperson er ' + contact.name : 'Alt om din opgave samlet ét sted')}</p></div>
  ${pendingQuote && pendingQuote.accept_token ? `<a class="banner" href="/tilbud/${esc(pendingQuote.accept_token)}"><div><b>Dit tilbud er klar</b><span>${esc(pendingQuote.quote_number || '')} · ${kr(pendingQuote.total)}</span></div><span class="go">Se og godkend</span></a>` : ''}
  ${tiles}
  ${planDates}
  <div><div class="sh"><h2>De næste dage</h2><button type="button" class="lnk" data-go="plan">Hele planen</button></div>${dayRows(days, 4)}</div>
  ${photosHtml}
</section>

<section class="tab" data-pane="plan">
  <h1>Plan</h1>
  ${planDates}
  ${progress}
  <div><div class="sh"><h2>Det sker hos dig</h2></div>${dayRows(days, 7)}</div>
  ${groupsHtml}
</section>

<section class="tab" data-pane="dok">
  <h1>Dokumenter</h1>
  ${docsHtml}
</section>

<section class="tab" data-pane="profil">
  <h1>Profil</h1>
  ${contactCard}
  ${infoCard}
  <div class="foot">${esc(company.name)}${company.cvr ? ' · CVR ' + esc(company.cvr) : ''}</div>
</section>
</div>
<nav class="bn"><div class="in">${nav}</div></nav>
<script>
(function(){
  var tabs=document.querySelectorAll('nav.bn button'),panes=document.querySelectorAll('.tab');
  function go(k,scroll){tabs.forEach(function(b){b.classList.toggle('on',b.dataset.tab===k);});panes.forEach(function(p){p.classList.toggle('on',p.dataset.pane===k);});if(scroll!==false)window.scrollTo(0,0);try{history.replaceState(null,'','#'+k);}catch(e){}}
  tabs.forEach(function(b){b.addEventListener('click',function(){go(b.dataset.tab);});});
  document.querySelectorAll('[data-go]').forEach(function(b){b.addEventListener('click',function(){var g=b.dataset.go;if(g==='photos'){var el=document.getElementById('pgrid');if(el){el.classList.add('all');el.scrollIntoView({behavior:'smooth',block:'start'});}return;}go(g);});});
  var more=document.getElementById('ph-more');if(more)more.addEventListener('click',function(){document.getElementById('pgrid').classList.add('all');more.remove();});
  var ch=document.getElementById('dchips');if(ch)ch.addEventListener('click',function(e){var b=e.target.closest('.chip');if(!b)return;ch.querySelectorAll('.chip').forEach(function(x){x.classList.toggle('on',x===b);});var f=b.dataset.f;document.querySelectorAll('#dlist>div').forEach(function(r){r.style.display=!f||r.dataset.k===f?'':'none';});});
  var h=(location.hash||'').slice(1);if(['plan','dok','profil'].indexOf(h)>-1)go(h,false);
})();
</script>
</body></html>`;
    res.send(html);
  }

  return { render };
};
