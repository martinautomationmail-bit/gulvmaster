// v3.34.0 — MARKETING (UI: marketing-ui.js)
// Martin: "Kan vi lave et Dashboard i mit program ... en ny side menu der hedder
// Marketing ... et fælles Dashboard på alle mine virksomheder og deres
// fortjenester med delt data fra mine programmet, google ads, Analytic, Search,
// Facebook Ads ... månedlig se hvad kampagner der kører, hvad der skal
// optimeres" → "Byg det ... Gør så jeg kan give Agency adgang".
//
// Hvor tallene kommer fra:
//  • Gulv Master (is_crm): leads, tilbud, vundne og omsætning regnes LIVE ud fra
//    CRM'et (crm_leads → crm_opportunities → quotes), pr. måned leadet kom ind.
//  • Annoncekroner, visninger, klik og besøg — og ALLE tal for de to andre
//    virksomheder — ligger i mkt_stats (indtastes/importeres under Opsætning;
//    samme tabel fyldes af API-koblingerne, når de kommer på).
//  • Kanalen for et lead afgøres af klik-id/UTM (gclid, fbclid, utm_*), som
//    lead-webhooken nu gemmer på leadet, ellers af leadets kilde-tekst.
//
// Adgang: panel-siden 'marketing' (se/indtaste). Omsætning og fortjeneste i kr
// kræver desuden 'marketing_money' — et bureau uden den ser leads, annoncekroner
// og antal vundne, men ingen omsætning.
module.exports = function (app, d) {
  const { pool, pgOne, auth, panelAccess, asyncRoute, computeUserPanelPages } = d;
  const access = panelAccess('marketing');
  const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const num = v => {
    if (v === null || v === undefined || v === '') return null;
    let s = String(v).trim().replace(/\s|kr\.?|%/gi, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,50 → 1234.50
    else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');                      // 1.234 → 1234
    const n = Number(s);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  };
  const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
  const CHANNELS = [
    { key: 'google_ads', label: 'Google Ads', paid: true },
    { key: 'facebook_ads', label: 'Facebook Ads', paid: true },
    { key: 'organic', label: 'Hjemmeside (søgning og direkte)', paid: false },
    { key: 'prisberegner', label: 'Prisberegner', paid: false },
    { key: '3byggetilbud', label: '3byggetilbud', paid: true },
    { key: 'referral', label: 'Anbefaling', paid: false },
    { key: 'phone_mail', label: 'Telefon og mail', paid: false },
    { key: 'other', label: 'Andet / ukendt', paid: false },
  ];
  const CH_KEYS = new Set(CHANNELS.map(c => c.key));
  const STATUSES = new Set(['', 'up', 'hold', 'adjust', 'stop']);
  const NOTE_KINDS = new Set(['todo', 'good', 'bad', 'summary']);

  async function initSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mkt_companies (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        short TEXT NOT NULL,
        color TEXT NOT NULL,
        is_crm BOOLEAN NOT NULL DEFAULT false,
        margin_pct NUMERIC,
        position INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS mkt_stats (
        id SERIAL PRIMARY KEY,
        company_id INTEGER NOT NULL REFERENCES mkt_companies(id) ON DELETE CASCADE,
        month TEXT NOT NULL,
        channel TEXT NOT NULL,
        campaign TEXT NOT NULL DEFAULT '',
        spend NUMERIC, impressions NUMERIC, clicks NUMERIC, visits NUMERIC,
        leads NUMERIC, quotes NUMERIC, won NUMERIC, revenue NUMERIC,
        status TEXT NOT NULL DEFAULT '', note TEXT,
        origin TEXT NOT NULL DEFAULT 'manual',
        updated_by INTEGER, updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (company_id, month, channel, campaign)
      );
      CREATE TABLE IF NOT EXISTS mkt_notes (
        id SERIAL PRIMARY KEY,
        company_id INTEGER REFERENCES mkt_companies(id) ON DELETE CASCADE,
        month TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'todo',
        title TEXT NOT NULL, body TEXT, effect TEXT,
        done BOOLEAN NOT NULL DEFAULT false,
        created_by INTEGER, created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS mkt_notes_month_idx ON mkt_notes(month);
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS gclid TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS gbraid TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS wbraid TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS fbclid TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS utm_source TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS utm_medium TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS utm_campaign TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS utm_term TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS utm_content TEXT;
      ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS landing_page TEXT;
    `);
    const seed = [['Gulv Master', 'Gulv Master', '#257de0', true, 0], ['Arkitekt & Boligrenovering', 'Arkitekt & Bolig', '#f47230', false, 1], ['Præsident Gulve', 'Præsident Gulve', '#00b894', false, 2]];
    for (const s of seed) await pool.query('INSERT INTO mkt_companies (name, short, color, is_crm, position) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (name) DO NOTHING', s);
    // Én færdig rolle til bureauet, så Martin kun skal vælge den på brugeren.
    // Oprettes én gang — sletter han den, kommer den ikke igen.
    const seeded = await pgOne("SELECT 1 FROM app_settings WHERE key='mkt_agency_role_seeded'").catch(() => null);
    if (!seeded) {
      try {
        const pos = await pgOne('SELECT COALESCE(MAX(position),-1)+1 AS pos FROM panel_roles');
        const r = await pgOne("INSERT INTO panel_roles (name, position) VALUES ('Bureau (kun Marketing)', $1) ON CONFLICT (name) DO NOTHING RETURNING id", [pos.pos]);
        if (r) await pool.query("INSERT INTO panel_role_pages (role_id, page_key) VALUES ($1,'marketing') ON CONFLICT DO NOTHING", [r.id]);
        await pool.query("INSERT INTO app_settings (key, value) VALUES ('mkt_agency_role_seeded','1') ON CONFLICT (key) DO NOTHING");
      } catch (e) { console.error('Marketing: kunne ikke oprette bureau-rollen:', e.message); }
    }
  }

  // Gemmer klik-id/UTM fra en indkommen lead-webhook. Kaldes EFTER leadet er
  // oprettet og må aldrig kunne vælte selve lead-oprettelsen.
  const TRACK_FIELDS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'landing_page'];
  async function saveLeadTracking(leadId, body) {
    try {
      if (!leadId || !body || typeof body !== 'object') return;
      const lower = {};
      for (const k of Object.keys(body)) lower[String(k).toLowerCase().replace(/[^a-z_]/g, '')] = body[k];
      const sets = [], vals = [];
      for (const f of TRACK_FIELDS) {
        const v = clip(lower[f], f === 'landing_page' ? 500 : 200);
        if (v) { vals.push(v); sets.push(f + '=$' + vals.length); }
      }
      if (!sets.length) return;
      vals.push(leadId);
      await pool.query('UPDATE crm_leads SET ' + sets.join(',') + ' WHERE id=$' + vals.length, vals);
    } catch (e) { console.error('Marketing: kunne ikke gemme sporing på lead #' + leadId + ':', e.message); }
  }

  function channelOf(l) {
    const src = String(l.source || '').toLowerCase();
    const us = String(l.utm_source || '').toLowerCase(), um = String(l.utm_medium || '').toLowerCase();
    const paid = /cpc|ppc|paid|ads?$|display|pmax/.test(um);
    if (l.gclid || l.gbraid || l.wbraid || (paid && /google|adwords|youtube/.test(us))) return 'google_ads';
    if (l.fbclid || (paid && /facebook|fb|instagram|ig|meta/.test(us)) || /facebook|instagram/.test(src)) return 'facebook_ads';
    if (/3byggetilbud/.test(src)) return '3byggetilbud';
    if (/prisberegner|configurator|konfigurator/.test(src)) return 'prisberegner';
    if (/elementor|website|hjemmeside|webhook/.test(src)) return 'organic';
    if (/anbefal/.test(src)) return 'referral';
    if (/mail|telefon|instantcall|opkald/.test(src)) return 'phone_mail';
    return 'other';
  }

  function monthsBack(month, n) {
    const out = []; let [y, m] = month.split('-').map(Number);
    for (let i = 0; i < n; i++) { out.unshift(y + '-' + String(m).padStart(2, '0')); m--; if (m < 1) { m = 12; y--; } }
    return out;
  }
  function nextMonth(month) { let [y, m] = month.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2, '0'); }
  function curMonth() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' }).slice(0, 7); }

  async function userCaps(req) {
    const u = await pgOne('SELECT id, role, active, is_finance_admin, panel_role_id FROM users WHERE id=$1', [req.user.id]);
    if (u && u.role === 'admin') return { money: true, admin: true };
    const pages = u ? await computeUserPanelPages(u) : [];
    return { money: pages.includes('marketing_money'), admin: false };
  }

  // CRM-tal pr. måned og kanal for Gulv Master. Måneden er den, leadet kom ind
  // (dansk tid), så et lead fra december, der vindes i januar, tæller i december.
  async function crmRows(months) {
    const from = prevDay(months[0]), to = nextMonth(months[months.length - 1]) + '-02 00:00:00';
    const rows = (await pool.query(`
      SELECT l.id, to_char((l.created_at::timestamp AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Copenhagen', 'YYYY-MM') AS m,
             l.source, l.gclid, l.gbraid, l.wbraid, l.fbclid, l.utm_source, l.utm_medium, l.utm_campaign,
             COALESCE(s.is_won, 0) AS is_won,
             COALESCE(q.sent, 0)::int AS quotes, COALESCE(q.won, 0)::int AS qwon, COALESCE(q.revenue, 0)::float AS revenue
      FROM crm_leads l
      LEFT JOIN crm_opportunities o ON o.id = l.converted_opportunity_id
      LEFT JOIN crm_stages s ON s.id = o.stage_id
      LEFT JOIN LATERAL (
        SELECT COUNT(*) FILTER (WHERE qq.status IN ('sent','accepted','converted')) AS sent,
               COUNT(*) FILTER (WHERE qq.status IN ('accepted','converted')) AS won,
               SUM(qq.subtotal) FILTER (WHERE qq.status IN ('accepted','converted')) AS revenue
        FROM quotes qq WHERE qq.crm_lead_id = l.id OR (l.converted_opportunity_id IS NOT NULL AND qq.crm_opportunity_id = l.converted_opportunity_id)
      ) q ON true
      WHERE l.created_at >= $1 AND l.created_at < $2
    `, [from, to])).rows;
    const agg = {}, camp = {};
    const mset = new Set(months);
    for (const r of rows) {
      if (!mset.has(r.m)) continue;
      const ch = channelOf(r), k = r.m + '|' + ch;
      const a = agg[k] || (agg[k] = { month: r.m, channel: ch, leads: 0, quotes: 0, won: 0, revenue: 0 });
      const won = r.is_won || r.qwon > 0;
      a.leads++; if (r.quotes > 0 || won) a.quotes++; if (won) a.won++; a.revenue += r.revenue || 0;
      const cn = clip(r.utm_campaign, 200);
      if (cn) {
        const ck = k + '|' + cn.toLowerCase();
        const c = camp[ck] || (camp[ck] = { month: r.m, channel: ch, campaign: cn, leads: 0, quotes: 0, won: 0, revenue: 0 });
        c.leads++; if (r.quotes > 0 || won) c.quotes++; if (won) c.won++; c.revenue += r.revenue || 0;
      }
    }
    return { channels: Object.values(agg), campaigns: Object.values(camp) };
  }
  // created_at er gemt som UTC-tekst; hent én dag ekstra i hver ende, og lad
  // den danske måned (kolonnen m) afgøre, hvad der tæller med.
  function prevDay(ym) { const d = new Date(ym + '-01T00:00:00Z'); d.setUTCDate(0); return d.toISOString().slice(0, 10) + ' 00:00:00'; }

  app.get('/api/mkt/data', auth, access, asyncRoute(async (req, res) => {
    const month = MONTH_RE.test(String(req.query.month || '')) ? String(req.query.month) : curMonth();
    const months = monthsBack(month, 6);
    const caps = await userCaps(req);
    const companies = (await pool.query('SELECT id, name, short, color, is_crm, margin_pct::float AS margin_pct FROM mkt_companies ORDER BY position, id')).rows;
    const stats = (await pool.query(`SELECT id, company_id, month, channel, campaign, spend::float, impressions::float, clicks::float, visits::float,
      leads::float, quotes::float, won::float, revenue::float, status, note, origin FROM mkt_stats WHERE month = ANY($1) ORDER BY month, channel, campaign`, [months])).rows;
    const crmCo = companies.find(c => c.is_crm);
    const crm = crmCo ? await crmRows(months) : { channels: [], campaigns: [] };
    const notes = (await pool.query(`SELECT n.id, n.company_id, n.month, n.kind, n.title, n.body, n.effect, n.done, n.created_at, u.name AS by_name
      FROM mkt_notes n LEFT JOIN users u ON u.id = n.created_by WHERE n.month = $1 OR (n.month = $2 AND n.kind = 'todo') ORDER BY n.done, n.id`, [month, months[months.length - 2]])).rows;
    const first = crmCo ? await pgOne("SELECT MIN(created_at) AS t FROM crm_leads WHERE gclid IS NOT NULL OR gbraid IS NOT NULL OR wbraid IS NOT NULL OR fbclid IS NOT NULL OR utm_source IS NOT NULL") : null;
    if (!caps.money) {
      stats.forEach(s => { s.revenue = null; });
      crm.channels.forEach(s => { s.revenue = null; }); crm.campaigns.forEach(s => { s.revenue = null; });
      companies.forEach(c => { c.margin_pct = null; });
    }
    res.json({ month, months, caps, channels: CHANNELS, companies, stats, crm: { company_id: crmCo ? crmCo.id : null, channels: crm.channels, campaigns: crm.campaigns, tracking_since: first && first.t ? String(first.t).slice(0, 10) : null }, notes });
  }));

  function statBody(b, caps) {
    const o = {
      company_id: parseInt(b.company_id, 10), month: clip(b.month, 7), channel: clip(b.channel, 40), campaign: clip(b.campaign, 200),
      spend: num(b.spend), impressions: num(b.impressions), clicks: num(b.clicks), visits: num(b.visits),
      leads: num(b.leads), quotes: num(b.quotes), won: num(b.won), revenue: caps.money ? num(b.revenue) : undefined,
      status: clip(b.status, 10), note: clip(b.note, 500) || null,
    };
    if (!Number.isInteger(o.company_id)) return { error: 'Vælg en virksomhed' };
    if (!MONTH_RE.test(o.month)) return { error: 'Måneden skal skrives som ÅÅÅÅ-MM' };
    if (!CH_KEYS.has(o.channel)) return { error: 'Ukendt kanal' };
    if (!STATUSES.has(o.status)) o.status = '';
    return o;
  }
  async function upsertStat(o, userId, origin) {
    const keepRev = o.revenue === undefined; // uden kr-adgang røres omsætningen ikke
    return pgOne(`
      INSERT INTO mkt_stats (company_id, month, channel, campaign, spend, impressions, clicks, visits, leads, quotes, won, revenue, status, note, origin, updated_by, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())
      ON CONFLICT (company_id, month, channel, campaign) DO UPDATE SET
        spend=EXCLUDED.spend, impressions=EXCLUDED.impressions, clicks=EXCLUDED.clicks, visits=EXCLUDED.visits,
        leads=EXCLUDED.leads, quotes=EXCLUDED.quotes, won=EXCLUDED.won,
        revenue=${keepRev ? 'mkt_stats.revenue' : 'EXCLUDED.revenue'},
        status=EXCLUDED.status, note=EXCLUDED.note, origin=EXCLUDED.origin, updated_by=EXCLUDED.updated_by, updated_at=NOW()
      RETURNING id`, [o.company_id, o.month, o.channel, o.campaign, o.spend, o.impressions, o.clicks, o.visits, o.leads, o.quotes, o.won, keepRev ? null : o.revenue, o.status, o.note, origin, userId]);
  }

  app.post('/api/mkt/stats', auth, access, asyncRoute(async (req, res) => {
    const caps = await userCaps(req);
    const o = statBody(req.body || {}, caps);
    if (o.error) return res.status(400).json({ error: o.error });
    if (!(await pgOne('SELECT 1 FROM mkt_companies WHERE id=$1', [o.company_id]))) return res.status(400).json({ error: 'Virksomheden findes ikke' });
    const id = parseInt((req.body || {}).id, 10);
    if (Number.isInteger(id)) {
      // Rettelse af en eksisterende række: flyt den, hvis nøglen er ændret.
      const clash = await pgOne('SELECT id FROM mkt_stats WHERE company_id=$1 AND month=$2 AND channel=$3 AND campaign=$4 AND id<>$5', [o.company_id, o.month, o.channel, o.campaign, id]);
      if (clash) return res.status(400).json({ error: 'Der findes allerede en række for den kanal og kampagne i måneden' });
      await pool.query('UPDATE mkt_stats SET company_id=$1, month=$2, channel=$3, campaign=$4 WHERE id=$5', [o.company_id, o.month, o.channel, o.campaign, id]);
    }
    const r = await upsertStat(o, req.user.id, 'manual');
    res.json({ ok: true, id: r.id });
  }));
  app.delete('/api/mkt/stats/:id', auth, access, asyncRoute(async (req, res) => {
    await pool.query('DELETE FROM mkt_stats WHERE id=$1', [parseInt(req.params.id, 10) || 0]);
    res.json({ ok: true });
  }));

  // Import: indsæt rækker kopieret fra Excel/Google Sheets eller en CSV-eksport.
  // Første linje er overskrifter; rækkefølgen er ligegyldig.
  const HEAD = [
    [/^(måned|maaned|month|md)$/, 'month'], [/^(kanal|channel|kilde|platform)$/, 'channel'], [/^(kampagne|campaign|kampagnenavn|campaign name)$/, 'campaign'],
    [/^(forbrug|annoncekroner|spend|cost|pris|omkostning(er)?|beløb brugt.*|amount spent.*)$/, 'spend'], [/^(visninger|impressions|eksponeringer|impr\.?)$/, 'impressions'],
    [/^(klik|clicks|linkklik|link clicks)$/, 'clicks'], [/^(besøg|sessions|sessioner|visits)$/, 'visits'], [/^(leads|konverteringer|conversions|resultater|results)$/, 'leads'],
    [/^(tilbud|quotes)$/, 'quotes'], [/^(vundet|vundne|won|ordrer|orders)$/, 'won'], [/^(omsætning|revenue|konverteringsværdi|conv\. value|purchase value)$/, 'revenue'],
  ];
  const CH_ALIAS = [[/google|adwords|pmax|youtube/, 'google_ads'], [/facebook|meta|instagram|\bfb\b|\big\b/, 'facebook_ads'], [/3bygge/, '3byggetilbud'], [/prisberegn|konfigurator/, 'prisberegner'], [/seo|organi|hjemmeside|søgning|direkte|website/, 'organic'], [/anbefal|referral/, 'referral'], [/telefon|mail/, 'phone_mail']];
  function parseTable(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n').filter(l => l.trim());
    if (lines.length < 2) return { error: 'Indsæt mindst en overskriftslinje og en række' };
    const sep = lines[0].includes('\t') ? '\t' : (lines[0].split(';').length >= lines[0].split(',').length ? ';' : ',');
    const split = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
    const cols = split(lines[0]).map(h => { const n = h.toLowerCase().trim(); const hit = HEAD.find(x => x[0].test(n)); return hit ? hit[1] : null; });
    if (!cols.includes('spend') && !cols.includes('leads') && !cols.includes('clicks')) return { error: 'Jeg kan ikke finde kolonner som Forbrug, Klik eller Leads i første linje' };
    return { rows: lines.slice(1).map(l => { const c = split(l), o = {}; cols.forEach((k, i) => { if (k) o[k] = c[i]; }); return o; }) };
  }
  app.post('/api/mkt/import', auth, access, asyncRoute(async (req, res) => {
    const caps = await userCaps(req), b = req.body || {};
    const p = parseTable(b.text);
    if (p.error) return res.status(400).json({ error: p.error });
    let added = 0; const errors = [];
    for (let i = 0; i < p.rows.length && i < 1000; i++) {
      const r = p.rows[i];
      let ch = clip(r.channel || b.channel, 60).toLowerCase();
      if (!CH_KEYS.has(ch)) { const a = CH_ALIAS.find(x => x[0].test(ch)); ch = a ? a[1] : ''; }
      const o = statBody({ ...r, company_id: b.company_id, month: clip(r.month, 7) || b.month, channel: ch }, caps);
      if (o.error) { errors.push('Linje ' + (i + 2) + ': ' + o.error); continue; }
      if (b.dry) { added++; continue; }
      await upsertStat(o, req.user.id, 'import'); added++;
    }
    res.json({ ok: true, added, errors: errors.slice(0, 20), dry: !!b.dry });
  }));

  app.post('/api/mkt/notes', auth, access, asyncRoute(async (req, res) => {
    const b = req.body || {};
    const kind = NOTE_KINDS.has(b.kind) ? b.kind : 'todo', title = clip(b.title, 300), month = clip(b.month, 7);
    if (!title) return res.status(400).json({ error: 'Skriv en overskrift' });
    if (!MONTH_RE.test(month)) return res.status(400).json({ error: 'Måned mangler' });
    const cid = parseInt(b.company_id, 10);
    const id = parseInt(b.id, 10);
    if (Number.isInteger(id)) {
      await pool.query('UPDATE mkt_notes SET company_id=$1, kind=$2, title=$3, body=$4, effect=$5 WHERE id=$6', [Number.isInteger(cid) ? cid : null, kind, title, clip(b.body, 2000) || null, clip(b.effect, 120) || null, id]);
      return res.json({ ok: true, id });
    }
    const r = await pgOne('INSERT INTO mkt_notes (company_id, month, kind, title, body, effect, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [Number.isInteger(cid) ? cid : null, month, kind, title, clip(b.body, 2000) || null, clip(b.effect, 120) || null, req.user.id]);
    res.json({ ok: true, id: r.id });
  }));
  app.post('/api/mkt/notes/:id/done', auth, access, asyncRoute(async (req, res) => {
    await pool.query('UPDATE mkt_notes SET done=$1 WHERE id=$2', [!!(req.body || {}).done, parseInt(req.params.id, 10) || 0]);
    res.json({ ok: true });
  }));
  app.delete('/api/mkt/notes/:id', auth, access, asyncRoute(async (req, res) => {
    await pool.query('DELETE FROM mkt_notes WHERE id=$1', [parseInt(req.params.id, 10) || 0]);
    res.json({ ok: true });
  }));

  // Dækningsgrad pr. virksomhed (bruges til "Fortjeneste (skøn)") — kun med kr-adgang.
  app.put('/api/mkt/companies/:id', auth, access, asyncRoute(async (req, res) => {
    const caps = await userCaps(req);
    if (!caps.money) return res.status(403).json({ error: 'Kræver adgang til omsætning og fortjeneste' });
    const m = num((req.body || {}).margin_pct);
    if (m !== null && (m < 0 || m > 100)) return res.status(400).json({ error: 'Dækningsgraden skal være mellem 0 og 100' });
    await pool.query('UPDATE mkt_companies SET margin_pct=$1 WHERE id=$2', [m, parseInt(req.params.id, 10) || 0]);
    res.json({ ok: true });
  }));

  // Bureauets egen side (/marketing): kun Marketing, ingen menu til resten af
  // programmet. Login sker på forsiden; uden login sendes man derhen.
  function standalonePage() {
    return `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Marketing · Gulv Master</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet">
<style>body{margin:0;background:#F4F3EE;font-family:"DM Sans",system-ui,sans-serif;color:#13211A}.mks-top{display:flex;align-items:center;gap:12px;background:#fff;border-bottom:1px solid #E7E4DB;padding:12px 32px;font-size:14px}.mks-top b{font-size:15px}.mks-top span{flex:1}.mks-top button{all:unset;cursor:pointer;font-size:13px;font-weight:600;padding:7px 12px;border:1px solid #E3E0D7;border-radius:8px}.mks-main{padding:24px 32px 48px}@media(max-width:700px){.mks-top{padding:10px 14px}.mks-main{padding:14px}}</style></head>
<body><div class="mks-top"><b>Gulv Master</b><span id="mks-user"></span><a href="/admin" id="mks-back" style="display:none;font-size:13px;font-weight:600;color:#003509">Til programmet</a><button id="mks-out">Log ud</button></div><div class="mks-main"><div id="mks-root"></div></div>
<script src="/marketing-ui.js"></script>
<script>(function(){
var t=localStorage.getItem('gm_token');if(!t){location.replace('/');return;}
function out(){localStorage.removeItem('gm_token');localStorage.removeItem('gm_user');location.replace('/');}
document.getElementById('mks-out').onclick=out;
var P=['mkt','mkt-tragt','mkt-rapport','mkt-setup'];
function go(){var h=location.hash.slice(1);MKT.open(document.getElementById('mks-root'),P.indexOf(h)>-1?h:'mkt');}
fetch('/api/auth/me',{headers:{Authorization:'Bearer '+t}}).then(function(r){if(r.status===401){out();return null;}return r.json();}).then(function(me){if(!me)return;
  document.getElementById('mks-user').textContent=me.name||'';
  var pp=(me.panel_pages||[]);if(me.role==='admin'||pp.some(function(k){return k!=='dashboard'&&k!=='marketing'&&k!=='marketing_money';}))document.getElementById('mks-back').style.display='';
  if(me.role!=='admin'&&pp.indexOf('marketing')<0){document.getElementById('mks-root').innerHTML='<p style="font-size:15px">Du har ikke adgang til Marketing.</p>';return;}
  go();window.addEventListener('hashchange',go);});
})();</script></body></html>`;
  }

  return { initSchema, saveLeadTracking, standalonePage, _test: { channelOf, parseTable, num, monthsBack } };
};
