// v3.4.0 — LEVERANDØRFAKTURAER FRA debitor@gulvmaster.dk
// Martin: "Kan jeg få Leverandør faktura ind i systemet så den henter dem inde
// fra min mail automatisk og smider ind på sagen hvis det rigtige sags nummer
// er på sagen? ... eller at jeg manuelt har et sted jeg kan trykke ja ja ja" →
// "de kommer til debitor@gulvmaster.dk · Automatisk match og så kan jeg
// godkende det med et Ja · Fakturaer under drift og en kategori".
//
// Flow: IMAP-indbakken på debitor@ læses hvert 10. minut. Hver PDF i en mail
// gemmes i stored_files og læses af AI (leverandør, fakturanr., dato, beløb,
// sagsnummer/reference/leveringsadresse, linjer). Derefter matches den til en
// sag: 1) sagsnummer GM-ÅÅÅÅ-NNNN, 2) leveringsadresse = sagens adresse,
// 3) kundenavn i referencen. INTET bogføres automatisk — alt står som "Venter"
// til nogen trykker Ja (eller vælger anden sag / Drift + kategori / Ikke
// relevant). Ja = en udgift på sagens budget (project_subcontractor_costs,
// samme tabel som når man uploader en faktura på sagen i dag) med PDF'en og
// AI'ens fordeling på tilbudsposterne.
module.exports = function (app, d) {
  const { pool, pgOne, auth, panelAccess, asyncRoute, storedFileUrl, aiCallModelWithTools, projectQuotes, costAllocQuoteId, enc, dec } = d;
  const access = panelAccess('finance');
  const DEFAULT_CATS = ['Værktøj og maskiner', 'Bil og kørsel', 'Forbrugsmaterialer og lager', 'Kontor, IT og software', 'Husleje og lokaler', 'Telefon og internet', 'Forsikring', 'Reklame og markedsføring', 'Andet'];
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  const num = v => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };

  async function initSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS supinv_account (
        id INTEGER PRIMARY KEY DEFAULT 1,
        email TEXT, imap_host TEXT, imap_port INTEGER DEFAULT 993, username TEXT, password_enc TEXT,
        allow_bad_cert BOOLEAN DEFAULT false, enabled BOOLEAN DEFAULT true,
        state JSONB, last_sync_at TIMESTAMPTZ, last_error TEXT
      );
      ALTER TABLE supinv_account ADD COLUMN IF NOT EXISTS oauth_email TEXT;
      ALTER TABLE supinv_account ADD COLUMN IF NOT EXISTS oauth_refresh_enc TEXT;
      ALTER TABLE supinv_account ADD COLUMN IF NOT EXISTS oauth_access_enc TEXT;
      ALTER TABLE supinv_account ADD COLUMN IF NOT EXISTS oauth_expiry BIGINT;
      CREATE TABLE IF NOT EXISTS supplier_invoices (
        id SERIAL PRIMARY KEY,
        message_id TEXT NOT NULL,
        part_index INTEGER NOT NULL DEFAULT 0,
        from_email TEXT, from_name TEXT, subject TEXT, received_at TIMESTAMPTZ,
        file_id INTEGER, file_name TEXT,
        doc_type TEXT, supplier TEXT, invoice_number TEXT, invoice_date TEXT,
        amount_ex NUMERIC, amount_incl NUMERIC, kind TEXT DEFAULT 'material',
        reference TEXT, delivery_address TEXT, description TEXT, ai JSONB, ai_error TEXT,
        match_project_id INTEGER, match_reason TEXT, match_level INTEGER,
        allocations JSONB, allocations_project_id INTEGER,
        status TEXT NOT NULL DEFAULT 'pending',
        project_id INTEGER, cost_id INTEGER, category TEXT, note TEXT,
        decided_by INTEGER, decided_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (message_id, part_index)
      );
      CREATE INDEX IF NOT EXISTS supplier_invoices_status_idx ON supplier_invoices(status);
      -- v3.60.0 — kreditnotaer: er pengene kommet retur, og hvem uploadede den.
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS refund_received_at TIMESTAMPTZ;
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS refund_received_by INTEGER;
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS source_material_id INTEGER;
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS photo_url TEXT;
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS uploaded_by INTEGER;
    `);
  }
  async function getCats() {
    const r = await pgOne("SELECT value FROM app_settings WHERE key='supinv_categories'");
    try { const a = JSON.parse(r && r.value); if (Array.isArray(a) && a.length) return a; } catch (e) { /* */ }
    return DEFAULT_CATS;
  }

  // ── AI: læs én PDF ──
  async function readPdf(base64) {
    const tool = { name: 'faktura', description: 'Returnér felterne fra leverandørens dokument.', input_schema: { type: 'object', properties: {
      doc_type: { type: 'string', enum: ['faktura', 'kreditnota', 'ordrebekraeftelse', 'kontoudtog', 'rykker', 'foelgeseddel', 'andet'], description: 'Hvad slags dokument det er' },
      supplier: { type: 'string', description: 'Firmaet der har udstedt dokumentet (ikke Gulv Master)' },
      invoice_number: { type: 'string' }, invoice_date: { type: 'string', description: 'YYYY-MM-DD' },
      amount_ex_vat: { type: 'number', description: 'Samlet beløb EKSKL. moms i kr. Kreditnota = negativt tal.' },
      amount_incl_vat: { type: 'number', description: 'Samlet beløb inkl. moms i kr. Kreditnota = negativt tal.' },
      kind: { type: 'string', enum: ['material', 'sub'], description: 'material = varer/materialer (byggemarked, grossist, maling, lim, brædder). sub = en håndværker/underleverandør der har udført arbejde.' },
      case_numbers: { type: 'array', items: { type: 'string' }, description: 'ALLE tekster på dokumentet der ligner Gulv Masters sagsnummer, fx "GM-2026-0515", "GM 2026 515", "2026-0515". Tom liste hvis ingen.' },
      reference: { type: 'string', description: 'Rekvisition / ordrereference / "deres ref." / "att." / sag / projekt-tekst præcis som det står' },
      delivery_address: { type: 'string', description: 'Leverings- eller arbejdsadresse hvis den står der (gade + nr + postnr)' },
      description: { type: 'string', description: 'Kort dansk beskrivelse (max 80 tegn) af hvad dokumentet dækker' },
      lines: { type: 'array', description: 'Fakturaens linjer (max 40)', items: { type: 'object', properties: { text: { type: 'string' }, amount_ex_vat: { type: 'number' } } } }
    }, required: ['doc_type', 'supplier'] } };
    const system = 'Du læser danske leverandørdokumenter for Gulv Master Enterprise ApS (gulvfirma, sagsnumre som GM-2026-0515). Udfyld værktøjet "faktura". Beløb er tal i kr. Står der kun inkl. moms, så beregn ekskl. moms (25 %).';
    const out = await aiCallModelWithTools(system, [{ role: 'user', content: [
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64 } },
      { type: 'text', text: 'Udfyld værktøjet "faktura" ud fra dette dokument.' }] }], [tool], { type: 'tool', name: 'faktura' });
    const tu = (out.content || []).find(c => c.type === 'tool_use');
    if (!tu) throw new Error('AI kunne ikke læse dokumentet');
    return tu.input;
  }

  // ── match til sag ──
  function normAddr(s) { return String(s || '').toLowerCase().replace(/[.,]/g, ' ').replace(/\b(\d{4})\b.*$/, '').replace(/\s+/g, ' ').trim(); }
  function caseNos(texts) {
    const out = new Set();
    texts.filter(Boolean).forEach(t => {
      const re = /\bGM[\s\-_]*(\d{4})[\s\-_]*(\d{1,5})\b/gi; let m;
      while ((m = re.exec(String(t)))) out.add(`GM-${m[1]}-${String(m[2]).padStart(4, '0')}`);
      const re2 = /\b(20\d{2})-(\d{4})\b/g;
      while ((m = re2.exec(String(t)))) out.add(`GM-${m[1]}-${m[2]}`);
    });
    return [...out];
  }
  async function findMatch(x, mailText) {
    const nos = caseNos([].concat(x.case_numbers || [], x.reference, x.description, mailText));
    if (nos.length) {
      const p = await pgOne('SELECT id, job_number FROM projects WHERE upper(job_number) = ANY($1) ORDER BY id DESC LIMIT 1', [nos.map(n => n.toUpperCase())]);
      if (p) return { project_id: p.id, level: 3, reason: `Sagsnummer ${p.job_number} står på fakturaen` };
    }
    const addr = normAddr(x.delivery_address);
    if (addr.length >= 6) {
      const r = await pool.query(`SELECT id, name, customer_address FROM projects WHERE COALESCE(status,'') NOT IN ('archived') AND customer_address IS NOT NULL ORDER BY id DESC LIMIT 800`);
      const hit = r.rows.find(p => { const a = normAddr(p.customer_address); return a && (a.startsWith(addr) || addr.startsWith(a)); });
      if (hit) return { project_id: hit.id, level: 2, reason: `Leveringsadressen passer til sagen (${hit.customer_address})` };
    }
    const ref = String(x.reference || '').trim();
    if (ref.length >= 4) {
      const r = await pool.query(`SELECT p.id, p.name, c.name AS cname FROM projects p LEFT JOIN customers c ON c.id=p.customer_id
        WHERE COALESCE(p.status,'') NOT IN ('archived','done') ORDER BY p.id DESC LIMIT 800`);
      const words = ref.toLowerCase().split(/[^a-zæøå0-9]+/).filter(w => w.length >= 4);
      const hit = r.rows.find(p => { const hay = (String(p.name || '') + ' ' + String(p.cname || '')).toLowerCase(); return words.some(w => hay.split(/[^a-zæøå0-9]+/).includes(w)); });
      if (hit) return { project_id: hit.id, level: 1, reason: `Navnet i referencen "${clip(ref, 60)}" passer til sagen` };
    }
    return null;
  }

  // ── AI: fordel linjer på sagens tilbudsposter ──
  async function allocate(inv, projectId) {
    const project = await pgOne('SELECT * FROM projects WHERE id=$1', [projectId]);
    if (!project) return null;
    const pQuotes = await projectQuotes(project);
    if (!pQuotes.length || !(Number(inv.amount_ex) > 0)) return [];
    const lines = (await pool.query(`SELECT id, quote_id, description FROM quote_lines WHERE quote_id = ANY($1::int[]) AND COALESCE(line_type,'item')<>'text' ORDER BY quote_id, position, id`, [pQuotes.map(q => q.id)])).rows;
    if (!lines.length) return [];
    const ai = inv.ai || {};
    const tool = { name: 'fordeling', description: 'Fordel fakturaen på tilbudsposter', input_schema: { type: 'object', properties: { allocations: { type: 'array', items: { type: 'object', properties: { quote_line_id: { type: 'integer' }, amount: { type: 'number' }, reason: { type: 'string' } }, required: ['quote_line_id', 'amount'] } } }, required: ['allocations'] } };
    const txt = `Faktura fra ${inv.supplier || '?'} på ${inv.amount_ex} kr ekskl. moms. ${inv.description || ''}\nLinjer:\n` + (ai.lines || []).slice(0, 40).map(l => `- ${clip(l.text, 120)}: ${l.amount_ex_vat ?? '?'} kr`).join('\n')
      + '\n\nSagens tilbudsposter:\n' + lines.map(l => `post id=${l.id}: ${clip(l.description, 140)}`).join('\n').slice(0, 9000);
    try {
      const out = await aiCallModelWithTools('Du fordeler en dansk leverandørfaktura (beløb ekskl. moms) på et gulvfirmas tilbudsposter. Summen må højst være fakturaens beløb. Udelad poster du ikke er rimeligt sikker på. Ved én tydelig post: én allocation med hele beløbet.', [{ role: 'user', content: txt }], [tool], { type: 'tool', name: 'fordeling' });
      const tu = (out.content || []).find(c => c.type === 'tool_use');
      const al = (tu && tu.input.allocations) || [];
      return al.filter(a => lines.some(l => l.id === Number(a.quote_line_id)) && Number(a.amount) > 0)
        .map(a => ({ quote_line_id: Number(a.quote_line_id), amount: num(a.amount), reason: clip(a.reason, 120) })).slice(0, 20);
    } catch (e) { return []; }
  }

  // ── IMAP-synk ──
  function imapClient(acc) {
    const { ImapFlow } = require('imapflow');
    const client = new ImapFlow({ host: acc.imap_host, port: acc.imap_port || 993, secure: (acc.imap_port || 993) === 993,
      auth: { user: acc.username || acc.email, pass: dec(acc.password_enc) }, logger: false,
      tls: acc.allow_bad_cert ? { rejectUnauthorized: false } : undefined, socketTimeout: 60000, greetingTimeout: 20000 });
    // v3.52.1 — uden en lytter vælter en 'error'-hændelse fra mail-forbindelsen (fx afvist login, mens forbindelsen
    // lukkes) HELE programmet. Fejlen når stadig frem til den, der kalder connect(), og vises som postkassens fejl.
    client.on('error', (e) => console.warn('IMAP-fejl (leverandørfaktura-postkasse ' + (acc.email || acc.username || '') + '):', e && e.message));
    return client;
  }
  let syncing = false;
  async function processPdf(meta, idx, buf, fileName, mailText) {
    const exists = await pgOne('SELECT id FROM supplier_invoices WHERE message_id=$1 AND part_index=$2', [meta.message_id, idx]);
    if (exists) return false;
    const f = await pgOne('INSERT INTO stored_files (filename, mime, data, size) VALUES ($1,$2,$3,$4) RETURNING id', [fileName, 'application/pdf', buf, buf.length]);
    let x = {}, aiErr = null;
    try { x = await readPdf(buf.toString('base64')); } catch (e) { aiErr = clip(e.message, 300); }
    let ex = num(x.amount_ex_vat), incl = num(x.amount_incl_vat);
    if (ex == null && incl != null) ex = num(incl / 1.25);
    const docType = x.doc_type || (aiErr ? null : 'andet');
    // v3.60.0 — en kreditnota er penge retur, så den gemmes som minus.
    if (docType === 'kreditnota') { if (ex != null) ex = -Math.abs(ex); if (incl != null) incl = -Math.abs(incl); }
    let status = 'pending', note = null;
    if (docType && !['faktura', 'kreditnota'].includes(docType)) { status = 'ignored'; note = 'Ikke en faktura (' + docType + ')'; }
    if (status === 'pending' && x.invoice_number && x.supplier) {
      const dup = await pgOne(`SELECT id FROM supplier_invoices WHERE lower(supplier)=lower($1) AND invoice_number=$2 AND status<>'ignored' LIMIT 1`, [x.supplier, x.invoice_number]);
      if (dup) { status = 'ignored'; note = 'Dublet af en faktura der allerede er hentet'; }
    }
    const match = status === 'pending' && !aiErr ? await findMatch(x, mailText) : null;
    const row = await pgOne(`INSERT INTO supplier_invoices (message_id, part_index, from_email, from_name, subject, received_at, file_id, file_name, doc_type, supplier, invoice_number, invoice_date,
        amount_ex, amount_incl, kind, reference, delivery_address, description, ai, ai_error, match_project_id, match_reason, match_level, status, note)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) RETURNING *`,
      [meta.message_id, idx, meta.from_email, meta.from_name, meta.subject, meta.date, f.id, fileName, docType, clip(x.supplier || meta.from_name, 200), clip(x.invoice_number, 100),
        /^\d{4}-\d{2}-\d{2}$/.test(String(x.invoice_date || '')) ? x.invoice_date : null, ex, incl, x.kind === 'sub' ? 'sub' : 'material',
        clip(x.reference, 300), clip(x.delivery_address, 300), clip(x.description, 300), JSON.stringify(x), aiErr,
        match ? match.project_id : null, match ? match.reason : null, match ? match.level : 0, status, note]);
    if (match) {
      const al = await allocate(row, match.project_id);
      if (al) await pool.query('UPDATE supplier_invoices SET allocations=$1, allocations_project_id=$2 WHERE id=$3', [JSON.stringify(al), match.project_id, row.id]);
    }
    return true;
  }

  // v3.25.2 — "Log ind med Google": debitor@ er en alias-adresse på en Google
  // Workspace-konto. Programmet logger ind via Google (samme OAuth-app som
  // Gmail-integrationen, kun læseadgang) og henter KUN mails sendt til aliasset
  // via Gmail-søgningen to:<alias> has:attachment.
  async function googleToken(acc) {
    if (acc.oauth_access_enc && Number(acc.oauth_expiry) > Date.now() + 120000) return d.gDecrypt(acc.oauth_access_enc);
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: d.googleClientId(), client_secret: d.googleClientSecret(), refresh_token: d.gDecrypt(acc.oauth_refresh_enc), grant_type: 'refresh_token' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error('Google-adgangen er udløbet — log ind med Google igen (' + (j.error_description || j.error || r.status) + ')');
    await pool.query('UPDATE supinv_account SET oauth_access_enc=$1, oauth_expiry=$2 WHERE id=1', [d.gEncrypt(j.access_token), Date.now() + Number(j.expires_in || 3600) * 1000]);
    return j.access_token;
  }
  async function syncGmail(acc, opts) {
    if (syncing) return { skipped: true };
    syncing = true;
    const { simpleParser } = require('mailparser');
    let added = 0, seen = 0;
    try {
      const token = await googleToken(acc);
      const st = acc.state || {};
      const alias = String(acc.email || 'debitor@gulvmaster.dk').trim();
      const sinceSec = st.gmailAfter ? Number(st.gmailAfter) - 86400 : Math.floor(Date.now() / 1000) - 60 * 86400;
      const q = `to:${alias} has:attachment after:${sinceSec}`;
      const ids = []; let pageToken = '';
      for (let i = 0; i < 10; i++) {
        const u = 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=' + encodeURIComponent(q) + (pageToken ? '&pageToken=' + pageToken : '');
        const r = await fetch(u, { headers: { Authorization: 'Bearer ' + token } });
        const j = await r.json();
        if (!r.ok) throw new Error('Gmail: ' + ((j.error && j.error.message) || r.status));
        (j.messages || []).forEach(m => ids.push(m.id));
        if (!j.nextPageToken) break; pageToken = j.nextPageToken;
      }
      const MAX = (opts && opts.max) || 40;
      for (const id of ids.reverse()) {
        if (added >= MAX) break;
        const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '?format=raw', { headers: { Authorization: 'Bearer ' + token } });
        const j = await r.json(); seen++;
        if (!r.ok || !j.raw) continue;
        try {
          const p = await simpleParser(Buffer.from(j.raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
          const from = (p.from && p.from.value && p.from.value[0]) || {};
          const meta = { message_id: clip(p.messageId || ('gmail-' + id), 400), from_email: clip(from.address, 200), from_name: clip(from.name || from.address, 200), subject: clip(p.subject, 300), date: p.date || new Date() };
          const mailText = clip((p.subject || '') + '\n' + (p.text || ''), 4000);
          const pdfs = (p.attachments || []).filter(a => /pdf/i.test(a.contentType || '') || /\.pdf$/i.test(a.filename || ''));
          for (let i = 0; i < pdfs.length; i++) if (await processPdf(meta, i, pdfs[i].content, clip(pdfs[i].filename || 'faktura.pdf', 200), mailText)) added++;
        } catch (e) { console.error('Leverandørfaktura-mail kunne ikke læses:', id, e.message); }
      }
      const nextAfter = (added >= MAX) ? (st.gmailAfter || Math.floor(Date.now() / 1000) - 60 * 86400) : Math.floor(Date.now() / 1000);
      await pool.query('UPDATE supinv_account SET state=$1, last_sync_at=now(), last_error=NULL WHERE id=1', [JSON.stringify(Object.assign({}, st, { gmailAfter: nextAfter }))]);
      return { added, seen };
    } catch (e) {
      const msg = clip(e.message || e, 400);
      await pool.query('UPDATE supinv_account SET last_error=$1, last_sync_at=now() WHERE id=1', [msg]);
      throw new Error(msg);
    } finally { syncing = false; }
  }
  async function saveGoogle({ email, refresh, access, expiresIn }) {
    await pool.query(`INSERT INTO supinv_account (id, email, oauth_email, oauth_refresh_enc, oauth_access_enc, oauth_expiry, enabled, state)
      VALUES (1, COALESCE((SELECT email FROM supinv_account WHERE id=1), 'debitor@gulvmaster.dk'), $1, $2, $3, $4, true, '{}')
      ON CONFLICT (id) DO UPDATE SET oauth_email=$1, oauth_refresh_enc=$2, oauth_access_enc=$3, oauth_expiry=$4, enabled=true, last_error=NULL`,
      [email, d.gEncrypt(refresh), d.gEncrypt(access), Date.now() + Number(expiresIn || 3600) * 1000]);
    syncNow().catch(e => console.error('Leverandørfaktura-synk:', e.message));
  }

  async function syncNow(opts) {
    if (syncing) return { skipped: true };
    const acc = await pgOne('SELECT * FROM supinv_account WHERE id=1');
    if (acc && acc.oauth_refresh_enc && acc.enabled !== false) return syncGmail(acc, opts);
    if (!acc || !acc.password_enc || !acc.enabled) return { skipped: true, reason: 'not_configured' };
    syncing = true;
    const { simpleParser } = require('mailparser');
    const client = imapClient(acc); let added = 0, seen = 0;
    const MAX = (opts && opts.max) || 40;
    try {
      await client.connect();
      const lock = await client.getMailboxLock('INBOX');
      try {
        const mb = client.mailbox; const st = acc.state || {};
        if (st.uidValidity && String(st.uidValidity) !== String(mb.uidValidity)) st.lastUid = 0;
        let uids;
        if (st.lastUid) uids = await client.search({ uid: (Number(st.lastUid) + 1) + ':*' }, { uid: true });
        else uids = await client.search({ since: new Date(Date.now() - 60 * 86400000) }, { uid: true });
        uids = (uids || []).filter(u => Number(u) > (Number(st.lastUid) || 0)).sort((a, b) => a - b);
        let lastDone = Number(st.lastUid) || 0;
        for (const uid of uids) {
          if (added >= MAX) break;
          const m = await client.fetchOne(String(uid), { source: true }, { uid: true });
          seen++;
          if (m && m.source) {
            try {
              const p = await simpleParser(m.source);
              // v3.25.1 — debitor@ er en alias-adresse på en almindelig Google-konto:
              // programmet logger ind som kontoen, men tager KUN mails, der er sendt
              // til alias-adressen (To/Cc/Delivered-To/X-Original-To i headerne).
              if (acc.username && acc.email && acc.username.toLowerCase() !== acc.email.toLowerCase()) {
                const raw = m.source.toString('utf8');
                const hdr = raw.slice(0, Math.max(0, raw.search(/\r?\n\r?\n/)) || 20000).toLowerCase();
                if (!hdr.includes(acc.email.toLowerCase())) { lastDone = Number(uid); continue; }
              }
              const from = (p.from && p.from.value && p.from.value[0]) || {};
              const meta = { message_id: clip(p.messageId || ('uid-' + mb.uidValidity + '-' + uid), 400), from_email: clip(from.address, 200), from_name: clip(from.name || from.address, 200), subject: clip(p.subject, 300), date: p.date || new Date() };
              const mailText = clip((p.subject || '') + '\n' + (p.text || ''), 4000);
              const pdfs = (p.attachments || []).filter(a => /pdf/i.test(a.contentType || '') || /\.pdf$/i.test(a.filename || ''));
              for (let i = 0; i < pdfs.length; i++) {
                if (await processPdf(meta, i, pdfs[i].content, clip(pdfs[i].filename || 'faktura.pdf', 200), mailText)) added++;
              }
            } catch (e) { console.error('Leverandørfaktura-mail kunne ikke læses:', uid, e.message); }
          }
          lastDone = Number(uid);
        }
        await pool.query('UPDATE supinv_account SET state=$1, last_sync_at=now(), last_error=NULL WHERE id=1', [JSON.stringify({ uidValidity: String(mb.uidValidity), lastUid: lastDone || (Number(mb.uidNext || 1) - 1) })]);
        return { added, seen, more: uids.length > seen };
      } finally { lock.release(); }
    } catch (e) {
      const msg = clip(e.responseText || e.message || e, 400);
      await pool.query('UPDATE supinv_account SET last_error=$1, last_sync_at=now() WHERE id=1', [msg]);
      throw new Error(msg);
    } finally { syncing = false; try { await client.logout(); } catch (e) { /* */ } }
  }

  // ── API ──
  const accOut = a => a ? { email: a.email, imap_host: a.imap_host, imap_port: a.imap_port, username: a.username, has_password: !!(a.password_enc || a.oauth_refresh_enc), google: a.oauth_email || null, allow_bad_cert: a.allow_bad_cert, enabled: a.enabled, last_sync_at: a.last_sync_at, last_error: a.last_error } : null;
  app.get('/api/supinv/account', auth, access, asyncRoute(async (req, res) => {
    res.json({ account: accOut(await pgOne('SELECT * FROM supinv_account WHERE id=1')), categories: await getCats() });
  }));
  app.put('/api/supinv/alias', auth, access, asyncRoute(async (req, res) => {
    const email = clip((req.body || {}).email || '', 200).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Skriv mailadressen' });
    await pool.query("UPDATE supinv_account SET email=$1, state='{}' WHERE id=1", [email]);
    res.json({ ok: true }); syncNow().catch(() => {});
  }));
  app.post('/api/supinv/google-disconnect', auth, access, asyncRoute(async (req, res) => {
    await pool.query('UPDATE supinv_account SET oauth_email=NULL, oauth_refresh_enc=NULL, oauth_access_enc=NULL, oauth_expiry=NULL WHERE id=1');
    res.json({ ok: true });
  }));
  app.put('/api/supinv/account', auth, access, asyncRoute(async (req, res) => {
    const b = req.body || {}; const cur = await pgOne('SELECT * FROM supinv_account WHERE id=1');
    const email = clip(b.email || 'debitor@gulvmaster.dk', 200).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Skriv mailadressen' });
    if (!b.password && !(cur && cur.password_enc)) return res.status(400).json({ error: 'Skriv adgangskoden til mailkontoen' });
    const host = clip(b.imap_host || 'imap.gmail.com', 200).trim(), port = Number(b.imap_port) || 993;
    const pw = b.password ? enc(String(b.password).replace(/\s+/g, '')) : cur.password_enc;
    const test = { email, imap_host: host, imap_port: port, username: clip(String(b.username || '').trim().toLowerCase() || email, 200), password_enc: pw, allow_bad_cert: !!b.allow_bad_cert };
    try { const c = imapClient(test); await c.connect(); await c.status('INBOX', { messages: true }); await c.logout(); }
    catch (e) { return res.status(400).json({ error: 'Kunne ikke logge ind på mailen: ' + clip(e.responseText || e.message, 200) }); }
    await pool.query(`INSERT INTO supinv_account (id, email, imap_host, imap_port, username, password_enc, allow_bad_cert, enabled) VALUES (1,$1,$2,$3,$4,$5,$6,true)
      ON CONFLICT (id) DO UPDATE SET email=$1, imap_host=$2, imap_port=$3, username=$4, password_enc=$5, allow_bad_cert=$6, enabled=true, last_error=NULL`,
      [email, host, port, test.username, pw, test.allow_bad_cert]);
    res.json({ ok: true, account: accOut(await pgOne('SELECT * FROM supinv_account WHERE id=1')) });
    syncNow().catch(e => console.error('Leverandørfaktura-synk:', e.message));
  }));
  app.put('/api/supinv/categories', auth, access, asyncRoute(async (req, res) => {
    const cats = [...new Set((req.body.categories || []).map(c => clip(c, 80).trim()).filter(Boolean))].slice(0, 60);
    if (!cats.length) return res.status(400).json({ error: 'Mindst én kategori' });
    await pool.query("INSERT INTO app_settings (key, value) VALUES ('supinv_categories', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [JSON.stringify(cats)]);
    res.json({ categories: cats });
  }));
  app.post('/api/supinv/sync', auth, access, asyncRoute(async (req, res) => {
    try { res.json(await syncNow()); } catch (e) { res.status(400).json({ error: e.message }); }
  }));
  // manuel upload (til fakturaer der kommer ad andre veje)
  app.post('/api/supinv/upload', auth, access, asyncRoute(async (req, res) => {
    const m = /^data:application\/pdf;base64,(.+)$/s.exec(String((req.body || {}).data_uri || ''));
    if (!m) return res.status(400).json({ error: 'Upload en PDF' });
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length > 20 * 1024 * 1024) return res.status(400).json({ error: 'PDF\'en er for stor (max 20 MB)' });
    const meta = { message_id: 'upload-' + Date.now() + '-' + req.user.id, from_email: null, from_name: 'Uploadet manuelt', subject: clip(req.body.filename, 200), date: new Date() };
    await processPdf(meta, 0, buf, clip(req.body.filename || 'faktura.pdf', 200), '');
    res.json({ ok: true });
  }));
  app.get('/api/supinv', auth, access, asyncRoute(async (req, res) => {
    const st = ['pending', 'approved', 'drift', 'ignored'].includes(req.query.status) ? req.query.status : 'pending';
    // v3.60.0 — filter på type (faktura/kreditnota), dato og leverandør.
    const type = ['faktura', 'kreditnota'].includes(req.query.type) ? req.query.type : '';
    const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
    const DATE = "COALESCE(NULLIF(si.invoice_date,''), to_char(si.received_at AT TIME ZONE 'Europe/Copenhagen','YYYY-MM-DD'))";
    const vals = [], wh = [];
    if (type === 'kreditnota') wh.push("si.doc_type='kreditnota' AND si.status<>'ignored'");
    else { vals.push(st); wh.push('si.status=$' + vals.length); if (type === 'faktura') wh.push("COALESCE(si.doc_type,'')<>'kreditnota'"); }
    if (isDate(req.query.from)) { vals.push(req.query.from); wh.push(DATE + '>=$' + vals.length); }
    if (isDate(req.query.to)) { vals.push(req.query.to); wh.push(DATE + '<=$' + vals.length); }
    const sup = clip(req.query.supplier, 200).trim();
    if (sup) { vals.push(sup.toLowerCase()); wh.push('lower(si.supplier)=$' + vals.length); }
    const order = type === 'kreditnota' ? '(si.refund_received_at IS NOT NULL), ' + DATE + ' DESC' : st === 'pending' ? 'si.match_level DESC NULLS LAST, si.received_at DESC' : 'si.decided_at DESC NULLS LAST, si.received_at DESC';
    const r = await pool.query(`SELECT si.*, mp.job_number AS match_job_number, mp.name AS match_project_name, mp.customer_address AS match_address,
        pp.job_number AS project_job_number, pp.name AS project_name, u.name AS decided_by_name, uu.name AS uploaded_by_name, ru.name AS refund_by_name
      FROM supplier_invoices si
      LEFT JOIN projects mp ON mp.id = si.match_project_id
      LEFT JOIN projects pp ON pp.id = si.project_id
      LEFT JOIN users u ON u.id = si.decided_by
      LEFT JOIN users uu ON uu.id = si.uploaded_by
      LEFT JOIN users ru ON ru.id = si.refund_received_by
      WHERE ${wh.join(' AND ')} ORDER BY ${order} LIMIT 300`, vals);
    const counts = (await pool.query(`SELECT status, COUNT(*)::int n FROM supplier_invoices GROUP BY status`)).rows.reduce((o, x) => { o[x.status] = x.n; return o; }, {});
    const creditCount = (await pgOne(`SELECT COUNT(*)::int n FROM supplier_invoices WHERE doc_type='kreditnota' AND status<>'ignored' AND refund_received_at IS NULL`)).n;
    const suppliers = (await pool.query(`SELECT supplier FROM supplier_invoices WHERE supplier IS NOT NULL AND supplier<>'' AND status<>'ignored' GROUP BY supplier ORDER BY COUNT(*) DESC, supplier LIMIT 80`)).rows.map(x => x.supplier);
    const acc = await pgOne('SELECT * FROM supinv_account WHERE id=1');
    res.json({ items: r.rows.map(x => ({ ...x, ai: undefined, file_url: x.file_id ? storedFileUrl(x.file_id, x.file_name || 'faktura.pdf').replace(/^https?:\/\/[^/]+/, '') : (x.photo_url || null) })), counts, credit_open: creditCount, suppliers, account: accOut(acc), categories: await getCats() });
  }));
  // v3.60.0 — Martin: "så jeg kan følge op om vi får vores penge retur".
  app.post('/api/supinv/:id/refund', auth, access, asyncRoute(async (req, res) => {
    const on = !!(req.body && req.body.received);
    const r = await pool.query(`UPDATE supplier_invoices SET refund_received_at=${on ? 'now()' : 'NULL'}, refund_received_by=$2 WHERE id=$1 AND doc_type='kreditnota'`, [req.params.id, on ? req.user.id : null]);
    if (!r.rowCount) return res.status(400).json({ error: 'Kun kreditnotaer kan markeres' });
    res.json({ ok: true });
  }));
  // Ret typen, hvis programmet eller medarbejderen har valgt forkert.
  app.post('/api/supinv/:id/doctype', auth, access, asyncRoute(async (req, res) => {
    const t = (req.body || {}).doc_type === 'kreditnota' ? 'kreditnota' : 'faktura';
    const inv = await pgOne('SELECT * FROM supplier_invoices WHERE id=$1', [req.params.id]);
    if (!inv || inv.status !== 'pending') return res.status(400).json({ error: 'Kun fakturaer der venter kan rettes' });
    const sg = v => v == null ? null : (t === 'kreditnota' ? -Math.abs(Number(v)) : Math.abs(Number(v)));
    await pool.query('UPDATE supplier_invoices SET doc_type=$2, amount_ex=$3, amount_incl=$4, allocations=NULL WHERE id=$1', [inv.id, t, sg(inv.amount_ex), sg(inv.amount_incl)]);
    res.json({ ok: true });
  }));
  app.get('/api/supinv/projects', auth, access, asyncRoute(async (req, res) => {
    const q = clip(req.query.q, 80).trim();
    const like = '%' + q.replace(/[\\%_]/g, '\\$&') + '%';
    const r = await pool.query(`SELECT p.id, p.job_number, p.name, p.customer_address, p.status FROM projects p
      WHERE COALESCE(p.status,'') <> 'archived' AND ($1 = '' OR p.name ILIKE $2 OR COALESCE(p.job_number,'') ILIKE $2 OR COALESCE(p.customer_address,'') ILIKE $2)
      ORDER BY p.id DESC LIMIT 20`, [q, like]);
    res.json(r.rows);
  }));

  async function approveOne(id, projectId, userId) {
    const inv = await pgOne('SELECT * FROM supplier_invoices WHERE id=$1', [id]);
    if (!inv) throw new Error('Fakturaen findes ikke');
    if (inv.status !== 'pending') throw new Error('Fakturaen er allerede behandlet');
    const pid = Number(projectId || inv.match_project_id);
    if (!pid) throw new Error('Vælg hvilken sag fakturaen hører til');
    if (!(await pgOne('SELECT id FROM projects WHERE id=$1', [pid]))) throw new Error('Sagen findes ikke');
    if (!(Number(inv.amount_ex) !== 0 && inv.amount_ex != null)) throw new Error('Beløbet mangler — ret det før du godkender');
    let al = inv.allocations_project_id === pid ? inv.allocations : null;
    if (!al) al = await allocate(inv, pid);
    const allocs = Array.isArray(al) && al.length ? al : null;
    const quoteId = allocs ? await costAllocQuoteId(allocs) : null;
    const fileUrl = inv.file_id ? storedFileUrl(inv.file_id, inv.file_name || 'faktura.pdf') : null;
    const cost = await pgOne(`INSERT INTO project_subcontractor_costs (project_id, supplier, description, invoice_number, invoice_date, amount, created_by, quote_id, file_url, file_name, kind, allocations)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [pid, inv.supplier, inv.description || ('Faktura fra ' + (inv.supplier || 'leverandør')), inv.invoice_number, inv.invoice_date, inv.amount_ex, userId, quoteId, fileUrl, inv.file_name, inv.kind || 'material', allocs ? JSON.stringify(allocs) : null]);
    await pool.query(`UPDATE supplier_invoices SET status='approved', project_id=$2, cost_id=$3, decided_by=$4, decided_at=now() WHERE id=$1`, [id, pid, cost.id, userId]);
  }
  app.post('/api/supinv/:id/approve', auth, access, asyncRoute(async (req, res) => {
    try { await approveOne(Number(req.params.id), req.body && req.body.project_id, req.user.id); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: e.message }); }
  }));
  app.post('/api/supinv/approve-all', auth, access, asyncRoute(async (req, res) => {
    const rows = (await pool.query(`SELECT id FROM supplier_invoices WHERE status='pending' AND match_project_id IS NOT NULL AND amount_ex IS NOT NULL AND amount_ex <> 0 ${Array.isArray(req.body.ids) ? 'AND id = ANY($1)' : ''}`, Array.isArray(req.body.ids) ? [req.body.ids.map(Number)] : [])).rows;
    let ok = 0; const errors = [];
    for (const r of rows) { try { await approveOne(r.id, null, req.user.id); ok++; } catch (e) { errors.push({ id: r.id, error: e.message }); } }
    res.json({ ok, errors });
  }));
  app.post('/api/supinv/:id/drift', auth, access, asyncRoute(async (req, res) => {
    const cat = clip(req.body && req.body.category, 80).trim();
    if (!cat) return res.status(400).json({ error: 'Vælg en kategori' });
    const r = await pool.query(`UPDATE supplier_invoices SET status='drift', category=$2, project_id=NULL, decided_by=$3, decided_at=now() WHERE id=$1 AND status='pending'`, [req.params.id, cat, req.user.id]);
    if (!r.rowCount) return res.status(400).json({ error: 'Fakturaen er allerede behandlet' });
    const cats = await getCats();
    if (!cats.includes(cat)) await pool.query("INSERT INTO app_settings (key, value) VALUES ('supinv_categories', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [JSON.stringify(cats.concat(cat))]);
    res.json({ ok: true });
  }));
  app.post('/api/supinv/:id/ignore', auth, access, asyncRoute(async (req, res) => {
    await pool.query(`UPDATE supplier_invoices SET status='ignored', note=COALESCE($2, note), decided_by=$3, decided_at=now() WHERE id=$1 AND status='pending'`, [req.params.id, clip(req.body && req.body.note, 200) || 'Markeret som ikke relevant', req.user.id]);
    res.json({ ok: true });
  }));
  app.put('/api/supinv/:id', auth, access, asyncRoute(async (req, res) => {
    const b = req.body || {}; const inv = await pgOne('SELECT * FROM supplier_invoices WHERE id=$1', [req.params.id]);
    if (!inv || inv.status !== 'pending') return res.status(400).json({ error: 'Kun fakturaer der venter kan rettes' });
    let ex = b.amount_ex !== undefined ? num(String(b.amount_ex).replace(/\./g, '').replace(',', '.')) : inv.amount_ex;
    await pool.query(`UPDATE supplier_invoices SET supplier=$2, invoice_number=$3, amount_ex=$4, match_project_id=COALESCE($5, match_project_id),
        match_reason=CASE WHEN $5::int IS NOT NULL THEN 'Valgt manuelt' ELSE match_reason END, match_level=CASE WHEN $5::int IS NOT NULL THEN 3 ELSE match_level END,
        allocations=CASE WHEN $5::int IS NOT NULL THEN NULL ELSE allocations END WHERE id=$1`,
      [inv.id, clip(b.supplier != null ? b.supplier : inv.supplier, 200), clip(b.invoice_number != null ? b.invoice_number : inv.invoice_number, 100), ex, b.project_id ? Number(b.project_id) : null]);
    res.json({ ok: true });
  }));
  // v3.33.0 — Massehandling: samme handling på flere valgte fakturaer ad gangen.
  // Hver faktura behandles for sig, så én der fejler (fx manglende beløb) ikke
  // stopper resten; svaret fortæller hvor mange der lykkedes og hvilke der ikke gjorde.
  app.post('/api/supinv/bulk', auth, access, asyncRoute(async (req, res) => {
    const b = req.body || {};
    const ids = Array.from(new Set((Array.isArray(b.ids) ? b.ids : []).map(Number).filter(n => Number.isInteger(n) && n > 0))).slice(0, 500);
    if (!ids.length) return res.status(400).json({ error: 'Vælg mindst én faktura' });
    const action = String(b.action || '');
    let ok = 0; const errors = [];
    if (action === 'ignore') {
      const r = await pool.query(`UPDATE supplier_invoices SET status='ignored', note='Markeret som ikke relevant', decided_by=$2, decided_at=now() WHERE id = ANY($1) AND status='pending'`, [ids, req.user.id]);
      ok = r.rowCount;
    } else if (action === 'drift') {
      const cat = clip(b.category, 80).trim();
      if (!cat) return res.status(400).json({ error: 'Vælg en kategori' });
      const r = await pool.query(`UPDATE supplier_invoices SET status='drift', category=$2, project_id=NULL, decided_by=$3, decided_at=now() WHERE id = ANY($1) AND status='pending'`, [ids, cat, req.user.id]);
      ok = r.rowCount;
      const cats = await getCats();
      if (ok && !cats.includes(cat)) await pool.query("INSERT INTO app_settings (key, value) VALUES ('supinv_categories', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [JSON.stringify(cats.concat(cat))]);
    } else if (action === 'approve') {
      const pid = b.project_id ? Number(b.project_id) : null;
      for (const id of ids) { try { await approveOne(id, pid, req.user.id); ok++; } catch (e) { errors.push({ id, error: e.message }); } }
    } else if (action === 'undo') {
      for (const id of ids) { try { await undoOne(id); ok++; } catch (e) { errors.push({ id, error: e.message }); } }
    } else return res.status(400).json({ error: 'Ukendt handling' });
    res.json({ ok, errors, skipped: ids.length - ok - errors.length });
  }));
  async function undoOne(id) {
    const inv = await pgOne('SELECT * FROM supplier_invoices WHERE id=$1', [id]);
    if (!inv || inv.status === 'pending') throw new Error('Intet at fortryde');
    if (inv.cost_id) await pool.query('DELETE FROM project_subcontractor_costs WHERE id=$1', [inv.cost_id]);
    await pool.query(`UPDATE supplier_invoices SET status='pending', project_id=NULL, cost_id=NULL, category=NULL, decided_by=NULL, decided_at=NULL WHERE id=$1`, [inv.id]);
  }
  // Fortryd: tilbage til "Venter" (sletter udgiften på sagen igen)
  app.post('/api/supinv/:id/undo', auth, access, asyncRoute(async (req, res) => {
    try { await undoOne(Number(req.params.id)); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: e.message }); }
  }));

  function startJobs() {
    setTimeout(() => { syncNow().catch(() => {}); }, 45000);
    setInterval(() => { syncNow().catch(() => {}); }, 10 * 60 * 1000).unref();
  }
  return { initSchema, startJobs, saveGoogle, _test: { findMatch, caseNos, processPdf } };
};
