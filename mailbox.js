'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// (Porteret fra Arkitekt & Boligrenovering-portalen til Gulv Master, nov. 2026)
// FÆLLES INDBAKKE / SAMTALER (nov. 2026, Martin): "få alle mails fra A2 Hostings
// mailsystem ind i vores mailsystem … tråde med kunderne hvor man kan se alt der
// sendes til kunden og modtages … vi er flere brugere der skal følge med".
//
//  • Mailkonti (fx info@arkitektboligrenovering.dk hos A2 Hosting) forbindes med
//    IMAP + SMTP. Adgangskoden indtastes af en admin i portalen og gemmes krypteret
//    (AES-256-GCM, nøgle fra MAIL_ENC_KEY eller afledt af JWT_SECRET).
//  • Hvert 2. minut hentes nye mails fra Indbakke OG Sendt, så også mails sendt
//    fra telefonen/webmail kommer med. Gemmes i customer_emails (samme tabel som
//    resten af mailsystemet), kobles automatisk til kunde/lead/salg ud fra
//    adressen, og samles i tråde (Message-ID / In-Reply-To / References, ellers
//    samme emne + samme modpart).
//  • Svar sendes fra kontoens egen SMTP med korrekte tråd-headers og lægges
//    også i kontoens Sendt-mappe, så webmail/telefon viser det samme.
//  • Holdet kan tildele tråde, lukke/genåbne og skrive interne noter.
// ─────────────────────────────────────────────────────────────────────────────
const crypto = require('crypto');

module.exports = function (app, deps) {
  const { pool, pgOne, auth, adminOnly, panelAccess, authOrQueryToken, asyncRoute, PUBLIC_APP_URL, storedFileUrl, storedFileIdFromUrl } = deps; // Gulv Master: filer i stored_files
  const BASE = PUBLIC_APP_URL.replace(/\/$/, '');
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  const lc = v => String(v || '').trim().toLowerCase();
  const mailAccess = panelAccess('mail');
  const d = deps;

  // ── kryptering af adgangskoder ──
  const KEY = crypto.createHash('sha256').update(String(process.env.MAIL_ENC_KEY || ('mailbox:' + (process.env.JWT_SECRET || 'dev')))).digest();
  function enc(plain) { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', KEY, iv); const e = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]); return [iv.toString('base64'), c.getAuthTag().toString('base64'), e.toString('base64')].join('.'); }
  function dec(s) { const [iv, tag, e] = String(s || '').split('.'); const d = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(iv, 'base64')); d.setAuthTag(Buffer.from(tag, 'base64')); return Buffer.concat([d.update(Buffer.from(e, 'base64')), d.final()]).toString('utf8'); }

  async function initSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mail_accounts (
        id SERIAL PRIMARY KEY, label TEXT, email TEXT NOT NULL, from_name TEXT,
        imap_host TEXT, imap_port INTEGER DEFAULT 993, smtp_host TEXT, smtp_port INTEGER DEFAULT 465,
        username TEXT, password_enc TEXT, allow_bad_cert BOOLEAN DEFAULT false, enabled BOOLEAN DEFAULT true,
        sync_days INTEGER DEFAULT 90, state JSONB DEFAULT '{}'::jsonb, last_sync_at TIMESTAMPTZ, last_error TEXT,
        created_by INTEGER, created_at TIMESTAMPTZ DEFAULT now());
      ALTER TABLE mail_accounts ADD COLUMN IF NOT EXISTS oauth_email TEXT;
      ALTER TABLE mail_accounts ADD COLUMN IF NOT EXISTS oauth_refresh_enc TEXT;
      ALTER TABLE mail_accounts ADD COLUMN IF NOT EXISTS oauth_access_enc TEXT;
      ALTER TABLE mail_accounts ADD COLUMN IF NOT EXISTS oauth_expiry BIGINT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS account_id INTEGER;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS rfc_message_id TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS in_reply_to TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS refs TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS thread_key TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS body_raw TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS body_text TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS imap_folder TEXT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS imap_uid BIGINT;
      ALTER TABLE customer_emails ADD COLUMN IF NOT EXISTS counterpart TEXT;
      CREATE INDEX IF NOT EXISTS idx_ce_rfc ON customer_emails(rfc_message_id);
      CREATE INDEX IF NOT EXISTS idx_ce_thread ON customer_emails(thread_key, internal_date);
      CREATE INDEX IF NOT EXISTS idx_ce_counterpart ON customer_emails(counterpart, internal_date DESC);
      CREATE TABLE IF NOT EXISTS mail_thread_meta (
        thread_key TEXT PRIMARY KEY, status TEXT DEFAULT 'open', assigned_to INTEGER, updated_at TIMESTAMPTZ DEFAULT now(),
        customer_id INTEGER, lead_id INTEGER, opportunity_id INTEGER);
      CREATE TABLE IF NOT EXISTS mail_thread_notes (
        id SERIAL PRIMARY KEY, thread_key TEXT NOT NULL, user_id INTEGER, body TEXT, created_at TIMESTAMPTZ DEFAULT now());
      CREATE INDEX IF NOT EXISTS idx_mtn_thread ON mail_thread_notes(thread_key);
      CREATE TABLE IF NOT EXISTS mail_thread_reads (thread_key TEXT, user_id INTEGER, read_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (thread_key, user_id));
    `);
  }

  // ── kunde-kobling ──
  async function resolveLinks(addr) {
    const out = { customerId: null, leadId: null, opportunityId: null };
    addr = lc(addr); if (!addr) return out;
    try {
      const c = await pgOne('SELECT id FROM customers WHERE lower(email)=$1 ORDER BY id DESC LIMIT 1', [addr]); if (c) out.customerId = c.id;
      const l = await pgOne('SELECT id FROM crm_leads WHERE lower(email)=$1 ORDER BY id DESC LIMIT 1', [addr]); if (l) out.leadId = l.id;
      const o = await pgOne('SELECT o.id FROM crm_opportunities o JOIN crm_contacts c ON c.id=o.contact_id WHERE lower(c.email)=$1 ORDER BY o.id DESC LIMIT 1', [addr]); if (o) out.opportunityId = o.id;
    } catch (e) { /* */ }
    return out;
  }

  // ── tråde ──
  const normSubj = s => String(s || '').replace(/^\s*((re|sv|aw|fw|fwd|vs|wg|tr)\s*(\[\d+\])?\s*:\s*)+/gi, '').trim().toLowerCase();
  const idList = s => (String(s || '').match(/<[^>]+>/g) || []).map(x => x.trim());
  async function findThreadKey({ inReplyTo, refs, subject, counterpart, date }) {
    const ids = [...idList(inReplyTo), ...idList(refs)];
    if (ids.length) {
      const r = await pgOne('SELECT thread_key FROM customer_emails WHERE rfc_message_id = ANY($1) AND thread_key IS NOT NULL ORDER BY internal_date DESC LIMIT 1', [ids]);
      if (r) return r.thread_key;
    }
    const ns = normSubj(subject);
    if (ns && counterpart) {
      const all = (await pool.query('SELECT thread_key, subject FROM customer_emails WHERE counterpart=$1 AND thread_key IS NOT NULL AND internal_date > $2 ORDER BY internal_date DESC LIMIT 40', [counterpart, (date || Date.now()) - 60 * 86400000])).rows;
      const hit = all.find(x => normSubj(x.subject) === ns); if (hit) return hit.thread_key;
    }
    return 't' + crypto.randomBytes(9).toString('hex');
  }

  // ── gem én mail ──
  function sanitize(html) {
    if (!html) return '';
    let s = String(html).replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '');
    s = s.replace(/<(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<(script|style|iframe|object|embed|form|meta|link|base)[^>]*\/?>/gi, '');
    s = s.replace(/\son\w+\s*=\s*"[^"]*"/gi, '').replace(/\son\w+\s*=\s*'[^']*'/gi, '');
    s = s.replace(/\s(href|src)\s*=\s*"([^"]*)"/gi, (m, a, v) => (/^(https?:|mailto:|cid:)/i.test(v.trim()) || (a.toLowerCase() === 'src' && /^data:image\//i.test(v.trim()))) ? ` ${a}="${v.trim()}"` : '');
    return s.trim();
  }
  // Rå HTML vises KUN i en sandboxed iframe uden scripts – her fjernes alligevel det farligste
  function rawSafe(html) {
    return String(html || '').replace(/<(script|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<(script|iframe|object|embed|base|meta\s+http-equiv)[^>]*\/?>/gi, '')
      .replace(/\son\w+\s*=\s*"[^"]*"/gi, '').replace(/\son\w+\s*=\s*'[^']*'/gi, '').replace(/javascript:/gi, '').slice(0, 1500000);
  }
  const textToHtml = t => '<div style="white-space:pre-wrap">' + String(t || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</div>';

  async function storeParsed(acc, parsed, folder, uid, flags, opts) {
    opts = opts || {};
    const mid = (parsed.messageId || '').trim() || ('<imap-' + acc.id + '-' + folder + '-' + uid + '@local>');
    const exists = await pgOne('SELECT id FROM customer_emails WHERE rfc_message_id=$1 LIMIT 1', [mid]);
    if (exists) {
      // samme mail igen (fx sendt fra portalen og nu set i Sendt-mappen) – notér bare IMAP-placeringen
      await pool.query('UPDATE customer_emails SET imap_folder=COALESCE(imap_folder,$2), imap_uid=COALESCE(imap_uid,$3), account_id=COALESCE(account_id,$4) WHERE id=$1', [exists.id, folder, uid, acc.id]);
      return null;
    }
    const me = lc(acc.email);
    const from = (parsed.from && parsed.from.value && parsed.from.value[0]) || {};
    const addrs = f => (f ? (Array.isArray(f) ? f : [f]).flatMap(x => x.value || []) : []);
    const to = addrs(parsed.to), cc = addrs(parsed.cc);
    const out = lc(from.address) === me || opts.sentFolder;
    const counterpart = lc(out ? ((to.find(a => lc(a.address) !== me) || to[0] || {}).address) : from.address);
    const date = parsed.date ? new Date(parsed.date).getTime() : Date.now();
    const inReplyTo = clip(parsed.inReplyTo || '', 1000), refs = clip(Array.isArray(parsed.references) ? parsed.references.join(' ') : (parsed.references || ''), 4000);
    const threadKey = await findThreadKey({ inReplyTo, refs, subject: parsed.subject, counterpart, date });
    const links = await resolveLinks(counterpart);
    let html = parsed.html || '';
    const text = parsed.text || '';
    // vedhæftninger (inkl. indlejrede billeder via cid:)
    const atts = [];
    for (const a of (parsed.attachments || []).slice(0, 25)) {
      if (!a.content || a.content.length > 15 * 1024 * 1024) continue;
      const name = clip((a.filename || (a.contentType || 'fil').replace('/', '.')).replace(/[\u0000-\u001f\/\\]/g, '-'), 180) || 'fil';
      const fr = await pgOne('INSERT INTO stored_files (filename,mime,data,size) VALUES ($1,$2,$3,$4) RETURNING id', [name, clip(a.contentType || 'application/octet-stream', 120), a.content, a.content.length]);
      const url = storedFileUrl(fr.id, name);
      if (a.cid && html) html = html.split('cid:' + a.cid).join(url);
      if (a.contentDisposition !== 'inline' || !a.cid) atts.push({ name, mime: a.contentType, size: a.content.length, url });
    }
    const bodyRaw = html ? rawSafe(html) : textToHtml(text);
    const seen = (flags && (flags.has ? flags.has('\\Seen') : [].concat(flags).includes('\\Seen')));
    const row = await pgOne(`INSERT INTO customer_emails (customer_id, lead_id, opportunity_id, gmail_message_id, subject, snippet, from_email, from_name, to_emails, cc_emails, direction, internal_date,
        body_html, body_raw, body_text, has_attachments, is_read, status, account_id, rfc_message_id, in_reply_to, refs, thread_key, imap_folder, imap_uid, counterpart, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'synced',$18,$19,$20,$21,$22,$23,$24,$25,$26) RETURNING id`,
      [links.customerId, links.leadId, links.opportunityId, 'imap:' + mid, clip(parsed.subject || '(intet emne)', 500), clip(text.replace(/\s+/g, ' ').trim(), 300),
        lc(from.address), clip(from.name || '', 200), to.map(a => a.address).join(', '), cc.map(a => a.address).join(', '), out ? 'out' : 'in', date,
        html ? sanitize(html) : textToHtml(text), bodyRaw, clip(text, 200000), atts.length ? 1 : 0, out || seen ? 1 : 0, acc.id, mid, inReplyTo, refs, threadKey, folder, uid, counterpart, opts.createdBy || null]);
    for (const a of atts) await pool.query('INSERT INTO mail_attachments (message_id, filename, content_type, size_bytes, url) VALUES ($1,$2,$3,$4,$5)', [row.id, a.name, a.mime, a.size, a.url]);
    if (links.customerId || links.leadId || links.opportunityId) {
      await pool.query(`INSERT INTO mail_thread_meta (thread_key, customer_id, lead_id, opportunity_id) VALUES ($1,$2,$3,$4)
        ON CONFLICT (thread_key) DO UPDATE SET customer_id=COALESCE(mail_thread_meta.customer_id,EXCLUDED.customer_id), lead_id=COALESCE(mail_thread_meta.lead_id,EXCLUDED.lead_id), opportunity_id=COALESCE(mail_thread_meta.opportunity_id,EXCLUDED.opportunity_id)`,
        [threadKey, links.customerId, links.leadId, links.opportunityId]);
    }
    // Kom et svar ind FØR den mail, det svarer på (fx Indbakke hentes før Sendt), flettes trådene sammen
    try {
      const orphans = (await pool.query("SELECT DISTINCT thread_key FROM customer_emails WHERE thread_key<>$1 AND (in_reply_to LIKE $2 OR refs LIKE $2)", [threadKey, '%' + mid + '%'])).rows.map(r => r.thread_key);
      for (const ok of orphans) {
        await pool.query('UPDATE customer_emails SET thread_key=$1 WHERE thread_key=$2', [threadKey, ok]);
        await pool.query('UPDATE mail_thread_notes SET thread_key=$1 WHERE thread_key=$2', [threadKey, ok]);
        await pool.query('DELETE FROM mail_thread_meta WHERE thread_key=$1 AND EXISTS (SELECT 1 FROM mail_thread_meta WHERE thread_key=$2)', [ok, threadKey]);
        await pool.query('UPDATE mail_thread_meta SET thread_key=$1 WHERE thread_key=$2', [threadKey, ok]);
      }
    } catch (e) { /* */ }
    // en ny indgående mail genåbner en lukket tråd
    if (!out) await pool.query("UPDATE mail_thread_meta SET status='open', updated_at=now() WHERE thread_key=$1 AND status='closed'", [threadKey]);
    return row.id;
  }

  // ── IMAP ──
  // v3.26.0 — "Log ind med Google": konti forbundet via Google OAuth (scope
  // https://mail.google.com/) bruger IMAP/SMTP med XOAUTH2-token i stedet for
  // adgangskode. Tokenet fornyes automatisk med refresh-tokenet.
  const isG = acc => !!(acc && acc.oauth_refresh_enc);
  async function prepAuth(acc) {
    if (!isG(acc)) return acc;
    if (acc.oauth_access_enc && Number(acc.oauth_expiry) > Date.now() + 120000) { acc._tok = d.gDecrypt(acc.oauth_access_enc); return acc; }
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: d.googleClientId(), client_secret: d.googleClientSecret(), refresh_token: d.gDecrypt(acc.oauth_refresh_enc), grant_type: 'refresh_token' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error('Google-adgangen er udløbet — log ind med Google igen under Mailkonti (' + (j.error_description || j.error || r.status) + ')');
    await pool.query('UPDATE mail_accounts SET oauth_access_enc=$2, oauth_expiry=$3 WHERE id=$1', [acc.id, d.gEncrypt(j.access_token), Date.now() + Number(j.expires_in || 3600) * 1000]);
    acc._tok = j.access_token; return acc;
  }
  const authFor = acc => isG(acc) ? { user: acc.email, accessToken: acc._tok } : { user: acc.username || acc.email, pass: dec(acc.password_enc) };
  const smtpAuthFor = acc => isG(acc) ? { type: 'OAuth2', user: acc.email, accessToken: acc._tok } : { user: acc.username || acc.email, pass: dec(acc.password_enc) };
  function imapClient(acc) {
    const { ImapFlow } = require('imapflow');
    const client = new ImapFlow({ host: acc.imap_host, port: acc.imap_port || 993, secure: (acc.imap_port || 993) === 993,
      auth: authFor(acc), logger: false,
      tls: acc.allow_bad_cert ? { rejectUnauthorized: false } : undefined, socketTimeout: 60000, greetingTimeout: 20000 });
    // v3.52.1 — uden en lytter vælter en 'error'-hændelse fra mail-forbindelsen (fx afvist login, mens forbindelsen
    // lukkes) HELE programmet. Fejlen når stadig frem til den, der kalder connect(), og vises som postkassens fejl.
    client.on('error', (e) => console.warn('IMAP-fejl (postkasse ' + (acc.email || acc.username || '') + '):', e && e.message));
    return client;
  }
  async function findSent(client) {
    const list = await client.list();
    const s = list.find(b => b.specialUse === '\\Sent') || list.find(b => /^(inbox\.)?(sent|sendt|sent items|sent messages)$/i.test(b.path));
    return s ? s.path : null;
  }
  const syncing = new Set();
  async function syncAccount(acc, opts) {
    if (syncing.has(acc.id)) return { skipped: true };
    syncing.add(acc.id);
    const { simpleParser } = require('mailparser');
    let client = null; let added = 0;
    try {
      await prepAuth(acc); client = imapClient(acc);
      await client.connect();
      const state = acc.state || {};
      const sent = await findSent(client);
      const folders = [['INBOX', false]].concat(sent ? [[sent, true]] : []);
      for (const [folder, isSent] of folders) {
        const lock = await client.getMailboxLock(folder);
        try {
          const mb = client.mailbox; const st = state[folder] || {};
          if (st.uidValidity && String(st.uidValidity) !== String(mb.uidValidity)) st.lastUid = 0;
          let range;
          if (st.lastUid) range = { uid: (Number(st.lastUid) + 1) + ':*' };
          else { const since = new Date(Date.now() - (acc.sync_days || 90) * 86400000); const uids = await client.search({ since }, { uid: true }); range = uids && uids.length ? { uid: uids.slice(-(opts && opts.max || 1500)).join(',') } : null; }
          let maxUid = Number(st.lastUid) || 0;
          if (range) {
            for await (const m of client.fetch(range.uid, { uid: true, flags: true, source: true }, { uid: true })) {
              if (Number(m.uid) <= (Number(st.lastUid) || 0)) continue;
              try { const parsed = await simpleParser(m.source); if (await storeParsed(acc, parsed, folder, m.uid, m.flags, { sentFolder: isSent })) added++; }
              catch (e) { console.error('Mail kunne ikke gemmes:', folder, m.uid, e.message); }
              if (Number(m.uid) > maxUid) maxUid = Number(m.uid);
            }
          }
          state[folder] = { uidValidity: String(mb.uidValidity), lastUid: maxUid || (Number(mb.uidNext || 1) - 1) };
        } finally { lock.release(); }
      }
      await pool.query('UPDATE mail_accounts SET state=$2, last_sync_at=now(), last_error=NULL WHERE id=$1', [acc.id, JSON.stringify(state)]);
      return { added };
    } catch (e) {
      const msg = String(e.responseText || e.message || e).slice(0, 400) + (/certificate|self.signed|altname/i.test(String(e.message)) ? ' – prøv at slå "Tillad servercertifikat" til, eller brug serverens eget navn (fx xxx.a2hosting.com) som server.' : '');
      await pool.query('UPDATE mail_accounts SET last_error=$2, last_sync_at=now() WHERE id=$1', [acc.id, msg]);
      throw new Error(msg);
    } finally { syncing.delete(acc.id); try { if (client) await client.logout(); } catch (e) { /* */ } }
  }
  async function syncAll() {
    const accs = (await pool.query('SELECT * FROM mail_accounts WHERE enabled AND (password_enc IS NOT NULL OR oauth_refresh_enc IS NOT NULL)')).rows;
    for (const a of accs) { try { await syncAccount(a); } catch (e) { /* gemt i last_error */ } }
  }

  // ── SMTP-afsendelse fra kontoen (+ kopi i Sendt via IMAP) ──
  async function sendFromAccount(acc, mail) {
    const nodemailer = require('nodemailer'); const MailComposer = require('nodemailer/lib/mail-composer');
    const port = acc.smtp_port || 465;
    await prepAuth(acc);
    const t = nodemailer.createTransport({ host: acc.smtp_host || acc.imap_host, port, secure: port === 465, auth: smtpAuthFor(acc), tls: acc.allow_bad_cert ? { rejectUnauthorized: false } : undefined });
    const raw = await new MailComposer(mail).compile().build();
    await t.sendMail({ envelope: { from: acc.email, to: [].concat(mail.to || [], mail.cc || []).flatMap(x => String(x).split(',')).map(s => s.trim()).filter(Boolean) }, raw });
    if (!isG(acc)) try { const c = imapClient(acc); await c.connect(); const sent = await findSent(c); if (sent) await c.append(sent, raw, ['\\Seen']); await c.logout(); } catch (e) { console.error('Kunne ikke lægge kopi i Sendt:', e.message); }
    return raw;
  }


  async function saveGoogle({ email, refresh, access, expiresIn, userId }) {
    email = String(email || '').toLowerCase();
    const enc2 = d.gEncrypt;
    const cur = await pgOne('SELECT id FROM mail_accounts WHERE lower(email)=$1 ORDER BY id LIMIT 1', [email]);
    const vals = [email, enc2(refresh), enc2(access), Date.now() + Number(expiresIn || 3600) * 1000];
    let id;
    if (cur) {
      await pool.query(`UPDATE mail_accounts SET oauth_email=$2, oauth_refresh_enc=$3, oauth_access_enc=$4, oauth_expiry=$5, imap_host='imap.gmail.com', imap_port=993, smtp_host='smtp.gmail.com', smtp_port=465, username=$2, allow_bad_cert=false, enabled=true, state='{}'::jsonb, last_error=NULL WHERE id=$1`, [cur.id].concat(vals));
      id = cur.id;
    } else {
      const r = await pgOne(`INSERT INTO mail_accounts (label,email,from_name,imap_host,imap_port,smtp_host,smtp_port,username,oauth_email,oauth_refresh_enc,oauth_access_enc,oauth_expiry,enabled,sync_days,created_by)
        VALUES ($1,$1,'Gulv Master','imap.gmail.com',993,'smtp.gmail.com',465,$1,$1,$2,$3,$4,true,90,$5) RETURNING id`, vals.concat([userId || null]));
      id = r.id;
    }
    const acc = await pgOne('SELECT * FROM mail_accounts WHERE id=$1', [id]);
    syncAccount(acc).catch(e => console.error('Mail-synk efter Google-login:', e.message));
    return id;
  }

  // ════════ API: konti ════════
  const accOut = a => ({ id: a.id, label: a.label, email: a.email, from_name: a.from_name, imap_host: a.imap_host, imap_port: a.imap_port, smtp_host: a.smtp_host, smtp_port: a.smtp_port,
    username: a.username, has_password: !!(a.password_enc || a.oauth_refresh_enc), google: a.oauth_email || null, allow_bad_cert: a.allow_bad_cert, enabled: a.enabled, sync_days: a.sync_days, last_sync_at: a.last_sync_at, last_error: a.last_error });
  app.get('/api/mailbox/accounts', auth, mailAccess, asyncRoute(async (req, res) => {
    res.json((await pool.query('SELECT * FROM mail_accounts ORDER BY id')).rows.map(accOut));
  }));
  function cleanAcc(b, cur) {
    const email = lc(b.email || (cur && cur.email));
    const dom = email.split('@')[1] || '';
    return { label: clip(b.label || email, 120), email, from_name: clip(b.from_name || 'Gulv Master', 120),
      imap_host: clip(b.imap_host || (cur && cur.imap_host) || ('mail.' + dom), 200).trim(), imap_port: Number(b.imap_port) || 993,
      smtp_host: clip(b.smtp_host || (cur && cur.smtp_host) || b.imap_host || ('mail.' + dom), 200).trim(), smtp_port: Number(b.smtp_port) || 465,
      username: clip(b.username || email, 200).trim(), allow_bad_cert: !!b.allow_bad_cert, enabled: b.enabled !== false, sync_days: Math.max(1, Math.min(3650, Number(b.sync_days) || 90)) };
  }
  app.post('/api/mailbox/accounts', auth, adminOnly, asyncRoute(async (req, res) => {
    const b = req.body || {}; const a = cleanAcc(b);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) return res.status(400).json({ error: 'Skriv mailadressen' });
    if (!b.password) return res.status(400).json({ error: 'Skriv adgangskoden til mailkontoen' });
    const r = await pgOne(`INSERT INTO mail_accounts (label,email,from_name,imap_host,imap_port,smtp_host,smtp_port,username,password_enc,allow_bad_cert,enabled,sync_days,created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`, [a.label, a.email, a.from_name, a.imap_host, a.imap_port, a.smtp_host, a.smtp_port, a.username, enc(b.password), a.allow_bad_cert, a.enabled, a.sync_days, req.user.id]);
    res.json(accOut(r));
  }));
  app.put('/api/mailbox/accounts/:id', auth, adminOnly, asyncRoute(async (req, res) => {
    const cur = await pgOne('SELECT * FROM mail_accounts WHERE id=$1', [req.params.id]); if (!cur) return res.status(404).json({ error: 'Findes ikke' });
    const b = req.body || {}; const a = cleanAcc(b, cur);
    const r = await pgOne(`UPDATE mail_accounts SET label=$2,email=$3,from_name=$4,imap_host=$5,imap_port=$6,smtp_host=$7,smtp_port=$8,username=$9,password_enc=COALESCE($10,password_enc),allow_bad_cert=$11,enabled=$12,sync_days=$13,last_error=NULL WHERE id=$1 RETURNING *`,
      [cur.id, a.label, a.email, a.from_name, a.imap_host, a.imap_port, a.smtp_host, a.smtp_port, a.username, b.password ? enc(b.password) : null, a.allow_bad_cert, a.enabled, a.sync_days]);
    res.json(accOut(r));
  }));
  app.delete('/api/mailbox/accounts/:id', auth, adminOnly, asyncRoute(async (req, res) => {
    await pool.query('DELETE FROM mail_accounts WHERE id=$1', [req.params.id]); res.json({ ok: true });
  }));
  app.post('/api/mailbox/accounts/:id/test', auth, adminOnly, asyncRoute(async (req, res) => {
    const a = await pgOne('SELECT * FROM mail_accounts WHERE id=$1', [req.params.id]); if (!a) return res.status(404).json({ error: 'Findes ikke' });
    const out = { imap: null, smtp: null };
    try { await prepAuth(a); const c = imapClient(a); await c.connect(); const st = await c.status('INBOX', { messages: true, unseen: true }); out.imap = { ok: true, messages: st.messages, unseen: st.unseen, sent: await findSent(c) }; await c.logout(); }
    catch (e) { out.imap = { ok: false, error: String(e.responseText || e.message).slice(0, 300) }; }
    try { const nodemailer = require('nodemailer'); const port = a.smtp_port || 465; const t = nodemailer.createTransport({ host: a.smtp_host || a.imap_host, port, secure: port === 465, auth: smtpAuthFor(a), tls: a.allow_bad_cert ? { rejectUnauthorized: false } : undefined }); await t.verify(); out.smtp = { ok: true }; }
    catch (e) { out.smtp = { ok: false, error: String(e.message).slice(0, 300) }; }
    res.json(out);
  }));
  app.post('/api/mailbox/accounts/:id/sync', auth, mailAccess, asyncRoute(async (req, res) => {
    const a = await pgOne('SELECT * FROM mail_accounts WHERE id=$1', [req.params.id]); if (!a) return res.status(404).json({ error: 'Findes ikke' });
    try { res.json(await syncAccount(a)); } catch (e) { res.status(400).json({ error: e.message }); }
  }));

  // ════════ API: tråde ════════
  app.get('/api/mailbox/threads', auth, mailAccess, asyncRoute(async (req, res) => {
    const f = String(req.query.filter || 'open'), q = String(req.query.q || '').trim();
    const where = ['e.thread_key IS NOT NULL'], args = [];
    if (req.query.account) { args.push(Number(req.query.account)); where.push('e.account_id=$' + args.length); }
    if (q) { args.push('%' + q.toLowerCase() + '%'); where.push(`(lower(e.subject) LIKE $${args.length} OR lower(e.counterpart) LIKE $${args.length} OR lower(e.from_name) LIKE $${args.length} OR lower(COALESCE(e.body_text,'')) LIKE $${args.length})`); }
    const rows = (await pool.query(`
      WITH t AS (
        SELECT e.thread_key, COUNT(*)::int AS n, MAX(e.internal_date) AS last_at, SUM(CASE WHEN e.direction='in' AND COALESCE(e.is_read,1)=0 THEN 1 ELSE 0 END)::int AS unread,
               BOOL_OR(e.has_attachments=1) AS att, BOOL_OR(e.customer_id IS NOT NULL OR e.lead_id IS NOT NULL OR e.opportunity_id IS NOT NULL) AS linked
        FROM customer_emails e WHERE ${where.join(' AND ')} GROUP BY e.thread_key)
      SELECT t.*, l.subject, l.snippet, l.direction AS last_dir, l.from_name AS last_from_name, l.counterpart, l.account_id,
             COALESCE(m.status,'open') AS status, m.assigned_to, u.name AS assigned_name,
             COALESCE(m.customer_id, l.customer_id) AS customer_id, COALESCE(m.lead_id, l.lead_id) AS lead_id, COALESCE(m.opportunity_id, l.opportunity_id) AS opportunity_id,
             cu.name AS customer_name, ld.name AS lead_name,
             (SELECT x.from_name FROM customer_emails x WHERE x.thread_key=t.thread_key AND x.direction='in' AND COALESCE(x.from_name,'')<>'' ORDER BY x.internal_date DESC LIMIT 1) AS their_name,
             (SELECT COUNT(*) FROM mail_thread_notes nn WHERE nn.thread_key=t.thread_key)::int AS notes
      FROM t
      JOIN LATERAL (SELECT * FROM customer_emails x WHERE x.thread_key=t.thread_key ORDER BY x.internal_date DESC LIMIT 1) l ON true
      LEFT JOIN mail_thread_meta m ON m.thread_key=t.thread_key
      LEFT JOIN users u ON u.id=m.assigned_to
      LEFT JOIN customers cu ON cu.id=COALESCE(m.customer_id, l.customer_id)
      LEFT JOIN crm_leads ld ON ld.id=COALESCE(m.lead_id, l.lead_id)
      ORDER BY t.last_at DESC LIMIT 400`, args)).rows;
    let list = rows;
    if (f === 'open') list = rows.filter(r => r.status !== 'closed');
    else if (f === 'closed') list = rows.filter(r => r.status === 'closed');
    else if (f === 'unread') list = rows.filter(r => r.unread > 0);
    else if (f === 'mine') list = rows.filter(r => r.assigned_to === req.user.id && r.status !== 'closed');
    else if (f === 'customers') list = rows.filter(r => r.linked || r.customer_id || r.lead_id || r.opportunity_id);
    else if (f === 'other') list = rows.filter(r => !(r.linked || r.customer_id || r.lead_id || r.opportunity_id));
    const counts = { open: rows.filter(r => r.status !== 'closed').length, unread: rows.filter(r => r.unread > 0).length, mine: rows.filter(r => r.assigned_to === req.user.id && r.status !== 'closed').length,
      customers: rows.filter(r => r.linked || r.customer_id || r.lead_id || r.opportunity_id).length };
    res.json({ threads: list.slice(0, 300), counts });
  }));
  app.get('/api/mailbox/threads/:key', auth, mailAccess, asyncRoute(async (req, res) => {
    const k = String(req.params.key);
    const msgs = (await pool.query(`SELECT e.id, e.subject, e.from_email, e.from_name, e.to_emails, e.cc_emails, e.direction, e.internal_date, e.body_raw, e.body_html, e.is_read, e.has_attachments, e.account_id, e.rfc_message_id, e.created_by, u.name AS created_by_name
      FROM customer_emails e LEFT JOIN users u ON u.id=e.created_by WHERE e.thread_key=$1 ORDER BY e.internal_date ASC`, [k])).rows;
    if (!msgs.length) return res.status(404).json({ error: 'Tråden findes ikke' });
    const atts = (await pool.query('SELECT message_id, filename, content_type, size_bytes, url FROM mail_attachments WHERE message_id = ANY($1)', [msgs.map(m => m.id)])).rows;
    msgs.forEach(m => { m.attachments = atts.filter(a => a.message_id === m.id); m.body = m.body_raw || m.body_html || ''; delete m.body_raw; delete m.body_html; });
    const notes = (await pool.query('SELECT n.id, n.body, n.created_at, n.user_id, u.name FROM mail_thread_notes n LEFT JOIN users u ON u.id=n.user_id WHERE n.thread_key=$1 ORDER BY n.created_at', [k])).rows;
    const meta = await pgOne('SELECT * FROM mail_thread_meta WHERE thread_key=$1', [k]) || {};
    const last = msgs[msgs.length - 1];
    const linkRow = await pgOne('SELECT customer_id, lead_id, opportunity_id, counterpart FROM customer_emails WHERE thread_key=$1 ORDER BY internal_date DESC LIMIT 1', [k]);
    const cid = meta.customer_id || linkRow.customer_id, lid = meta.lead_id || linkRow.lead_id, oid = meta.opportunity_id || linkRow.opportunity_id;
    const who = { email: linkRow.counterpart, customer: cid ? await pgOne('SELECT id, name, email, phone, address FROM customers WHERE id=$1', [cid]).catch(() => null) : null,
      lead: lid ? await pgOne('SELECT id, name, email, phone FROM crm_leads WHERE id=$1', [lid]).catch(() => null) : null, opportunity_id: oid || null };
    const others = who.email ? (await pool.query(`SELECT thread_key, MAX(subject) AS subject, MAX(internal_date) AS last_at, COUNT(*)::int AS n FROM customer_emails WHERE counterpart=$1 AND thread_key<>$2 AND thread_key IS NOT NULL GROUP BY thread_key ORDER BY MAX(internal_date) DESC LIMIT 8`, [who.email, k])).rows : [];
    res.json({ key: k, subject: last.subject, messages: msgs, notes, status: meta.status || 'open', assigned_to: meta.assigned_to || null, who, others });
  }));
  // ════════ v3.27.0 — AI: opsummér en samtale + "spørg mails" ════════
  // Martin: "en AI der kan opsummere samtalen i den chat man ønsker? Og en AI som
  // man kan spørge om noget og så finder den svaret og kører en op til det svar".
  const plain = s => String(s || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  // Fjern citeret historik ("Den ... skrev:", "On ... wrote:", ">"-linjer), så AI'en ser selve beskeden.
  const stripQuoted = s => { const i = s.search(/\n?\s*(Den .{5,80} skrev|On .{5,120} wrote|-----\s*Original|Fra:\s.*\nSendt:)/i); return (i > 40 ? s.slice(0, i) : s).split('\n').filter(l => !/^\s*>/.test(l)).join('\n').trim(); };
  const msgText = m => stripQuoted(plain(m.body_text || m.body_raw || m.body_html));
  const fmtDate = ms => { try { return new Date(Number(ms)).toLocaleString('da-DK', { timeZone: 'Europe/Copenhagen', dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };
  const toolOut = (data, name) => { const b = (data && data.content || []).find(c => c.type === 'tool_use' && c.name === name); return b ? b.input : null; };
  function aiNeeded() { if (typeof d.aiCall !== 'function') { const e = new Error('AI er ikke sat op på serveren'); throw e; } }

  app.post('/api/mailbox/threads/:key/summary', auth, mailAccess, asyncRoute(async (req, res) => {
    aiNeeded();
    const msgs = (await pool.query(`SELECT id, subject, from_email, from_name, to_emails, direction, internal_date, body_text, body_raw, body_html FROM customer_emails WHERE thread_key=$1 ORDER BY internal_date ASC`, [req.params.key])).rows;
    if (!msgs.length) return res.status(404).json({ error: 'Tråden findes ikke' });
    const notes = (await pool.query('SELECT n.body, n.created_at, u.name FROM mail_thread_notes n LEFT JOIN users u ON u.id=n.user_id WHERE n.thread_key=$1 ORDER BY n.created_at', [req.params.key])).rows;
    let budget = 60000; const parts = [];
    for (const m of msgs.slice().reverse()) { const txt = msgText(m).slice(0, 6000); budget -= txt.length; if (budget < 0 && parts.length) break; parts.unshift(`[${fmtDate(m.internal_date)}] ${m.direction === 'out' ? 'Gulv Master' : (m.from_name || m.from_email)} skrev:\n${txt}`); }
    notes.forEach(n => parts.push(`[Intern note, ${n.name || ''}] ${clip(n.body, 1500)}`));
    const sys = 'Du er assistent for Gulv Master Enterprise (gulv, slibning, maler, renovering). Opsummér mailsamtalen på dansk, kort og præcist, til en kollega der skal overtage den. Brug værktøjet.';
    const tools = [{ name: 'opsummering', description: 'Opsummering af mailsamtalen', input_schema: { type: 'object', properties: {
      resume: { type: 'string', description: '2-4 sætninger: hvad handler samtalen om, og hvor står den nu' },
      aftaler: { type: 'array', items: { type: 'string' }, description: 'Konkrete aftaler, datoer, tider, priser, adresser (tom liste hvis ingen)' },
      mangler: { type: 'array', items: { type: 'string' }, description: 'Hvad venter vi på / hvad skal vi gøre nu (tom liste hvis intet)' },
      stemning: { type: 'string', description: 'Ét ord om kundens stemning, fx tilfreds, utålmodig, utilfreds, neutral' } }, required: ['resume', 'aftaler', 'mangler'] } }];
    const data = await d.aiCall(sys, [{ role: 'user', content: 'Emne: ' + (msgs[msgs.length - 1].subject || '') + '\n\n' + parts.join('\n\n---\n\n') }], tools, { type: 'tool', name: 'opsummering' });
    const out = toolOut(data, 'opsummering');
    if (!out) return res.status(502).json({ error: 'AI gav intet svar — prøv igen' });
    res.json(out);
  }));

  app.post('/api/mailbox/ask', auth, mailAccess, asyncRoute(async (req, res) => {
    aiNeeded();
    const question = clip((req.body || {}).question, 500).trim();
    if (!question) return res.status(400).json({ error: 'Skriv et spørgsmål' });
    const today = new Date().toISOString().slice(0, 10);
    // 1) søgeord
    const kw = toolOut(await d.aiCall('Du laver søgeord til at finde mails i en dansk gulv-/renoveringsvirksomheds indbakke. Dags dato: ' + today + '. Brug værktøjet.',
      [{ role: 'user', content: question }],
      [{ name: 'soeg', description: 'Søgeord', input_schema: { type: 'object', properties: {
        ord: { type: 'array', items: { type: 'string' }, description: '3-10 korte søgeord/fraser (navne, adresser, sagsnumre, emner, synonymer og bøjninger), uden fyldord' },
        dage: { type: 'integer', description: 'Hvor mange dage tilbage der skal søges (fx 30, 365, 730)' } }, required: ['ord'] } }], { type: 'tool', name: 'soeg' }), 'soeg') || {};
    const words = [...new Set((kw.ord || []).map(w => String(w).toLowerCase().trim()).filter(w => w.length >= 2))].slice(0, 10);
    if (!words.length) words.push(...question.toLowerCase().split(/[^a-zæøå0-9@.-]+/).filter(w => w.length >= 4).slice(0, 8));
    const days = Math.max(14, Math.min(1095, Number(kw.dage) || 365));
    const since = Date.now() - days * 86400000;
    const args = [since]; const scoreParts = [];
    words.forEach(w => { args.push('%' + w + '%'); const p = '$' + args.length;
      scoreParts.push(`(CASE WHEN lower(COALESCE(subject,'')) LIKE ${p} THEN 4 ELSE 0 END + CASE WHEN lower(COALESCE(from_name,'')||' '||COALESCE(from_email,'')||' '||COALESCE(to_emails,'')) LIKE ${p} THEN 4 ELSE 0 END + CASE WHEN lower(COALESCE(body_text, body_raw, body_html, '')) LIKE ${p} THEN 1 ELSE 0 END)`); });
    const rows = (await pool.query(`SELECT * FROM (SELECT id, thread_key, subject, from_email, from_name, to_emails, direction, internal_date, body_text, body_raw, body_html, (${scoreParts.join(' + ')}) AS score
      FROM customer_emails WHERE thread_key IS NOT NULL AND internal_date >= $1) x WHERE score > 0 ORDER BY score DESC, internal_date DESC LIMIT 30`, args)).rows;
    if (!rows.length) return res.json({ answer: 'Jeg fandt ingen mails, der matcher (søgte efter: ' + words.join(', ') + ').', found: false, words });
    const ctx = rows.map(m => `<mail id="${m.id}" dato="${fmtDate(m.internal_date)}" fra="${m.direction === 'out' ? 'Gulv Master' : (m.from_name || m.from_email)}" til="${clip(m.to_emails, 120)}" emne="${clip(m.subject, 160)}">\n${msgText(m).slice(0, 2500)}\n</mail>`).join('\n\n');
    const sys2 = 'Du besvarer spørgsmål ud fra Gulv Master Enterprises mails. Dags dato: ' + today + '. Svar kort på dansk og KUN ud fra mailene herunder. Vælg den ene mail, der bedst indeholder svaret, og citér ordret et kort uddrag (maks 200 tegn, kopieret tegn for tegn fra mailens tekst). Står svaret ikke i mailene, så sig det ærligt og sæt mail_id til 0.';
    const ans = toolOut(await d.aiCall(sys2, [{ role: 'user', content: 'Spørgsmål: ' + question + '\n\nMails:\n' + ctx }],
      [{ name: 'svar', description: 'Svaret', input_schema: { type: 'object', properties: {
        svar: { type: 'string', description: 'Kort svar på dansk (1-4 sætninger)' },
        mail_id: { type: 'integer', description: 'id på mailen med svaret, 0 hvis intet' },
        citat: { type: 'string', description: 'Ordret uddrag fra mailen, maks 200 tegn' },
        andre_ids: { type: 'array', items: { type: 'integer' }, description: 'Op til 3 andre relevante mail-id' } }, required: ['svar', 'mail_id'] } }], { type: 'tool', name: 'svar' }), 'svar');
    if (!ans) return res.status(502).json({ error: 'AI gav intet svar — prøv igen' });
    const pick = id => rows.find(r => Number(r.id) === Number(id));
    const ref = m => m ? { id: m.id, thread_key: m.thread_key, subject: m.subject, from: m.direction === 'out' ? 'Gulv Master' : (m.from_name || m.from_email), date: Number(m.internal_date) } : null;
    res.json({ answer: ans.svar, found: !!pick(ans.mail_id), source: ref(pick(ans.mail_id)), quote: clip(ans.citat, 240), related: (ans.andre_ids || []).map(pick).filter(Boolean).slice(0, 3).map(ref), words });
  }));

  app.post('/api/mailbox/threads/:key/read', auth, mailAccess, asyncRoute(async (req, res) => {
    await pool.query("UPDATE customer_emails SET is_read=1 WHERE thread_key=$1 AND direction='in' AND COALESCE(is_read,1)=0", [req.params.key]);
    await pool.query('INSERT INTO mail_thread_reads (thread_key,user_id,read_at) VALUES ($1,$2,now()) ON CONFLICT (thread_key,user_id) DO UPDATE SET read_at=now()', [req.params.key, req.user.id]);
    res.json({ ok: true });
  }));
  app.post('/api/mailbox/threads/:key/unread', auth, mailAccess, asyncRoute(async (req, res) => {
    await pool.query("UPDATE customer_emails SET is_read=0 WHERE id=(SELECT id FROM customer_emails WHERE thread_key=$1 AND direction='in' ORDER BY internal_date DESC LIMIT 1)", [req.params.key]);
    res.json({ ok: true });
  }));
  app.put('/api/mailbox/threads/:key', auth, mailAccess, asyncRoute(async (req, res) => {
    const b = req.body || {}, k = String(req.params.key);
    await pool.query('INSERT INTO mail_thread_meta (thread_key) VALUES ($1) ON CONFLICT DO NOTHING', [k]);
    if (b.status === 'open' || b.status === 'closed') await pool.query('UPDATE mail_thread_meta SET status=$2, updated_at=now() WHERE thread_key=$1', [k, b.status]);
    if ('assigned_to' in b) await pool.query('UPDATE mail_thread_meta SET assigned_to=$2, updated_at=now() WHERE thread_key=$1', [k, Number(b.assigned_to) || null]);
    res.json({ ok: true });
  }));
  app.post('/api/mailbox/threads/:key/notes', auth, mailAccess, asyncRoute(async (req, res) => {
    const body = clip((req.body || {}).body, 5000).trim(); if (!body) return res.status(400).json({ error: 'Skriv en note' });
    const r = await pgOne('INSERT INTO mail_thread_notes (thread_key,user_id,body) VALUES ($1,$2,$3) RETURNING id, body, created_at, user_id', [req.params.key, req.user.id, body]);
    res.json({ ...r, name: req.user.name });
  }));
  app.get('/api/mailbox/users', auth, mailAccess, asyncRoute(async (req, res) => {
    res.json((await pool.query("SELECT id, name FROM users WHERE active=1 AND COALESCE(can_login,1)=1 AND COALESCE(role,'')<>'notes' ORDER BY name")).rows);
  }));

  // ── svar / ny mail ──
  async function sendAndStore(req, { acc, to, cc, subject, html, inReplyTo, refs, attachments }) {
    const user = await pgOne('SELECT name FROM users WHERE id=$1', [req.user.id]);
    const domain = (acc.email.split('@')[1] || 'local');
    const mid = '<' + crypto.randomBytes(12).toString('hex') + '@' + domain + '>';
    const atts = [];
    for (const a of (attachments || []).slice(0, 15)) {
      const sid = storedFileIdFromUrl(a.url);
      if (sid) { const f = await pgOne('SELECT filename, mime, data FROM stored_files WHERE id=$1', [sid]); if (f) atts.push({ filename: a.filename || f.filename, content: f.data, contentType: f.mime }); continue; }
      // Gulv Master uploader vedhæftninger til Cloudinary (POST /api/mail/upload-attachment) → hent filen
      if (/^https:\/\/res\.cloudinary\.com\//.test(String(a.url || ''))) {
        try { const r = await fetch(a.url); if (r.ok) atts.push({ filename: a.filename || decodeURIComponent(String(a.url).split('/').pop()), content: Buffer.from(await r.arrayBuffer()), contentType: a.content_type || r.headers.get('content-type') || undefined }); } catch (e) { /* */ }
      }
    }
    const text = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
    const mail = { from: { name: acc.from_name || 'Gulv Master', address: acc.email }, to, cc: cc && cc.length ? cc : undefined, subject, html, text, messageId: mid, attachments: atts,
      headers: inReplyTo ? { 'In-Reply-To': inReplyTo, References: (refs ? refs + ' ' : '') + inReplyTo } : undefined };
    await sendFromAccount(acc, mail);
    const { simpleParser } = require('mailparser');
    const MailComposer = require('nodemailer/lib/mail-composer');
    const parsed = await simpleParser(await new MailComposer(mail).compile().build());
    const id = await storeParsed(acc, parsed, null, null, ['\\Seen'], { sentFolder: true, createdBy: req.user.id });
    const row = await pgOne('SELECT thread_key FROM customer_emails WHERE rfc_message_id=$1', [mid]);
    return { id, thread_key: row && row.thread_key, by: user && user.name };
  }
  app.post('/api/mailbox/threads/:key/reply', auth, mailAccess, asyncRoute(async (req, res) => {
    const b = req.body || {}, k = String(req.params.key);
    const last = await pgOne("SELECT * FROM customer_emails WHERE thread_key=$1 ORDER BY (direction='in') DESC, internal_date DESC LIMIT 1", [k]);
    if (!last) return res.status(404).json({ error: 'Tråden findes ikke' });
    const acc = await pgOne('SELECT * FROM mail_accounts WHERE id=$1', [Number(b.account_id) || last.account_id]) || await pgOne('SELECT * FROM mail_accounts WHERE enabled ORDER BY id LIMIT 1');
    if (!acc) return res.status(400).json({ error: 'Der er ikke forbundet nogen mailkonto endnu' });
    const lastAny = await pgOne('SELECT rfc_message_id, refs FROM customer_emails WHERE thread_key=$1 AND rfc_message_id IS NOT NULL ORDER BY internal_date DESC LIMIT 1', [k]);
    const to = (b.to && String(b.to).trim()) ? String(b.to).split(',').map(s => s.trim()).filter(Boolean) : [last.direction === 'in' ? last.from_email : (last.counterpart || last.to_emails)];
    const cc = String(b.cc || '').split(',').map(s => s.trim()).filter(Boolean);
    const subj = clip(b.subject || (/^(re|sv)\s*:/i.test(last.subject || '') ? last.subject : 'Sv: ' + (last.subject || '')), 500);
    if (!String(b.html || '').replace(/<[^>]+>/g, '').trim()) return res.status(400).json({ error: 'Skriv en besked' });
    try { const r = await sendAndStore(req, { acc, to, cc, subject: subj, html: String(b.html), inReplyTo: lastAny && lastAny.rfc_message_id, refs: lastAny && lastAny.refs, attachments: b.attachments });
      res.json({ ok: true, ...r }); }
    catch (e) { res.status(400).json({ error: 'Mailen kunne ikke sendes: ' + String(e.message).slice(0, 300) }); }
  }));
  app.post('/api/mailbox/compose', auth, mailAccess, asyncRoute(async (req, res) => {
    const b = req.body || {};
    const acc = await pgOne('SELECT * FROM mail_accounts WHERE id=$1', [Number(b.account_id) || 0]) || await pgOne('SELECT * FROM mail_accounts WHERE enabled ORDER BY id LIMIT 1');
    if (!acc) return res.status(400).json({ error: 'Der er ikke forbundet nogen mailkonto endnu' });
    const to = String(b.to || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!to.length) return res.status(400).json({ error: 'Skriv en modtager' });
    if (!String(b.subject || '').trim()) return res.status(400).json({ error: 'Skriv et emne' });
    try { const r = await sendAndStore(req, { acc, to, cc: String(b.cc || '').split(',').map(s => s.trim()).filter(Boolean), subject: clip(b.subject, 500), html: String(b.html || ''), attachments: b.attachments });
      res.json({ ok: true, ...r }); }
    catch (e) { res.status(400).json({ error: 'Mailen kunne ikke sendes: ' + String(e.message).slice(0, 300) }); }
  }));

  function startJobs() {
    setTimeout(() => { syncAll().catch(() => {}); }, 20000);
    setInterval(() => { syncAll().catch(() => {}); }, 2 * 60 * 1000).unref();
  }
  return { initSchema, startJobs, saveGoogle, _test: { storeParsed, findThreadKey, enc, dec, syncAccount } };
};
