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
  const enc = d.gEncrypt || (x => x), dec = d.gDecrypt || (x => x);
  const httpFetch = (...a) => (d.fetch || fetch)(...a); // kan udskiftes i test
  const GADS_VERSION = process.env.MKT_GADS_VERSION || 'v26', META_VERSION = process.env.MKT_META_VERSION || 'v24.0';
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
      -- v3.35.0 — direkte koblinger. Ét Google-login for alle virksomheder; hver
      -- virksomhed peger på sin egen Analytics-ejendom, Search Console-side,
      -- Google Ads-konto og Facebook-annoncekonto.
      CREATE TABLE IF NOT EXISTS mkt_connection (
        id INTEGER PRIMARY KEY DEFAULT 1,
        google_email TEXT, google_refresh_enc TEXT, google_access_enc TEXT, google_expiry BIGINT,
        gads_dev_token_enc TEXT, gads_login_customer TEXT, meta_token_enc TEXT,
        last_sync_at TIMESTAMPTZ, last_result JSONB
      );
      INSERT INTO mkt_connection (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
      ALTER TABLE mkt_connection ADD COLUMN IF NOT EXISTS analysis JSONB;
      ALTER TABLE mkt_connection ADD COLUMN IF NOT EXISTS analysis_at TIMESTAMPTZ;
      -- v3.37.0 — dagstal fra koblingerne, så Marketing kan vises pr. uge og for frie datointervaller.
      CREATE TABLE IF NOT EXISTS mkt_daily (
        company_id INTEGER NOT NULL REFERENCES mkt_companies(id) ON DELETE CASCADE,
        day DATE NOT NULL, channel TEXT NOT NULL, campaign TEXT NOT NULL DEFAULT '',
        spend NUMERIC, impressions NUMERIC, clicks NUMERIC, visits NUMERIC, leads NUMERIC,
        PRIMARY KEY (company_id, day, channel, campaign)
      );
      ALTER TABLE mkt_companies ADD COLUMN IF NOT EXISTS ga4_property TEXT;
      ALTER TABLE mkt_companies ADD COLUMN IF NOT EXISTS gsc_site TEXT;
      ALTER TABLE mkt_companies ADD COLUMN IF NOT EXISTS gads_customer TEXT;
      ALTER TABLE mkt_companies ADD COLUMN IF NOT EXISTS meta_account TEXT;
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
  const LEAD_SQL = `
      SELECT l.id, l.name, l.source, l.utm_campaign,
             to_char((l.created_at::timestamp AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Copenhagen', 'YYYY-MM-DD') AS day,
             l.gclid, l.gbraid, l.wbraid, l.fbclid, l.utm_source, l.utm_medium,
             COALESCE(s.is_won, 0) AS is_won, COALESCE(s.name, ls.name) AS stage,
             COALESCE(q.sent, 0)::int AS quotes, COALESCE(q.won, 0)::int AS qwon, COALESCE(q.revenue, 0)::float AS revenue,
             COALESCE(q.offered, 0)::float AS offered, q.numbers,
             (l.lost_at IS NOT NULL) AS lost,
             (SELECT v.value FROM crm_custom_field_values v JOIN crm_custom_fields f ON f.id = v.field_id AND f.key = 'projekt_type' AND f.entity_type = v.entity_type
               WHERE (v.entity_type = 'lead' AND v.entity_id = l.id) OR (v.entity_type = 'opportunity' AND v.entity_id = l.converted_opportunity_id)
               ORDER BY (v.entity_type = 'lead') DESC LIMIT 1) AS ptype
      FROM crm_leads l
      LEFT JOIN crm_opportunities o ON o.id = l.converted_opportunity_id
      LEFT JOIN crm_stages s ON s.id = o.stage_id
      LEFT JOIN crm_stages ls ON ls.id = l.stage_id
      LEFT JOIN LATERAL (
        SELECT COUNT(*) FILTER (WHERE qq.status IN ('sent','accepted','converted')) AS sent,
               COUNT(*) FILTER (WHERE qq.status IN ('accepted','converted')) AS won,
               SUM(qq.subtotal) FILTER (WHERE qq.status IN ('accepted','converted')) AS revenue,
               SUM(qq.subtotal) FILTER (WHERE qq.status IN ('sent','accepted','converted')) AS offered,
               json_agg(json_build_object('id', qq.id, 'no', qq.quote_number, 'status', qq.status, 'sum', qq.subtotal::float) ORDER BY qq.id)
                 FILTER (WHERE qq.status IN ('sent','accepted','converted')) AS numbers
        FROM quotes qq WHERE qq.crm_lead_id = l.id OR (l.converted_opportunity_id IS NOT NULL AND qq.crm_opportunity_id = l.converted_opportunity_id)
      ) q ON true
      WHERE l.created_at >= $1 AND l.created_at < $2`;
  // Henter leads med dansk dato (day). created_at er UTC-tekst, så der hentes
  // én dag ekstra i hver ende, og den danske dato afgør, hvad der tæller med.
  async function leadRows(fromDay, toDay) {
    return (await pool.query(LEAD_SQL, [addDays(fromDay, -1) + ' 00:00:00', addDays(toDay, 2) + ' 00:00:00'])).rows;
  }
  // v3.42.0 — filtre på leads til analysesiden: projekttype og hvor langt leadet er nået.
  // Status: won = vundet, lost = tabt/afvist, quote = har fået tilbud (ikke afgjort), open = intet tilbud endnu.
  function leadStatus(r) {
    if (r.is_won || r.qwon > 0) return 'won';
    if (r.lost || /tabt|afvist/i.test(String(r.stage || ''))) return 'lost';
    return r.quotes > 0 ? 'quote' : 'open';
  }
  function leadFilter(q) {
    const pt = clip(q.ptype, 80), st = ['open', 'quote', 'won', 'lost'].includes(String(q.lstatus || '')) ? String(q.lstatus) : '';
    if (!pt && !st) return null;
    const f = r => (!pt || (pt === '-' ? !r.ptype : String(r.ptype || '') === pt)) && (!st || leadStatus(r) === st);
    f.ptype = pt || ''; f.lstatus = st;
    return f;
  }
  // keysOf(dag) → de nøgler (måned, 'P', 'Q', søjle), leadet tæller under.
  function crmAgg(rows, keysOf) {
    const agg = {}, camp = {};
    for (const r of rows) {
      const ch = channelOf(r), won = r.is_won || r.qwon > 0, cn = clip(r.utm_campaign, 200);
      for (const key of keysOf(r.day)) {
        const k = key + '|' + ch;
        const a = agg[k] || (agg[k] = { month: key, channel: ch, leads: 0, quotes: 0, won: 0, revenue: 0 });
        a.leads++; if (r.quotes > 0 || won) a.quotes++; if (won) a.won++; a.revenue += r.revenue || 0;
        if (cn) {
          const ck = k + '|' + cn.toLowerCase();
          const c = camp[ck] || (camp[ck] = { month: key, channel: ch, campaign: cn, leads: 0, quotes: 0, won: 0, revenue: 0 });
          c.leads++; if (r.quotes > 0 || won) c.quotes++; if (won) c.won++; c.revenue += r.revenue || 0;
        }
      }
    }
    return { channels: Object.values(agg), campaigns: Object.values(camp) };
  }
  // CRM-tal pr. måned og kanal for Gulv Master. Måneden er den, leadet kom ind
  // (dansk tid), så et lead fra december, der vindes i januar, tæller i december.
  async function crmRows(months, lf) {
    const mset = new Set(months);
    let rows = await leadRows(months[0] + '-01', monthEnd(months[months.length - 1]));
    if (lf) rows = rows.filter(lf);
    return crmAgg(rows, day => mset.has(day.slice(0, 7)) ? [day.slice(0, 7)] : []);
  }
  const DAY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  function addDays(day, n) { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dayDiff(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5); }
  function monthEnd(ym) { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0'); }
  function isoWeek(day) { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((d - y0) / 864e5 + 1) / 7); }
  const MN3 = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  // Et frit datointerval: P = perioden, Q = lige så mange dage lige før, og
  // søjler (dage, uger eller måneder) til diagrammet.
  function periodOf(from, to, cfrom, cto) {
    const len = dayDiff(from, to) + 1, buckets = [];
    let prevTo = addDays(from, -1), prevFrom = addDays(prevTo, -(len - 1)), custom = false;
    // v3.42.0 — frit valgt sammenligningsperiode (skal ligge før perioden, højst to år lang).
    if (DAY_RE.test(String(cfrom || '')) && DAY_RE.test(String(cto || '')) && cfrom <= cto && cto < from && dayDiff(cfrom, cto) < 731 && dayDiff(cfrom, to) < 1500) { prevFrom = cfrom; prevTo = cto; custom = true; }
    if (len <= 31) for (let d = from; d <= to; d = addDays(d, 1)) buckets.push({ key: 'B' + buckets.length, from: d, to: d, label: String(+d.slice(8)) + '.' + (len > 14 ? '' : ' ' + MN3[+d.slice(5, 7) - 1]) });
    else if (len <= 123) for (let d = from; d <= to;) { const dow = new Date(d + 'T00:00:00Z').getUTCDay() || 7; let e = addDays(d, 7 - dow); if (e > to) e = to; buckets.push({ key: 'B' + buckets.length, from: d, to: e, label: 'uge ' + isoWeek(d) }); d = addDays(e, 1); }
    else for (let d = from; d <= to;) { let e = monthEnd(d.slice(0, 7)); if (e > to) e = to; buckets.push({ key: 'B' + buckets.length, from: d, to: e, label: MN3[+d.slice(5, 7) - 1] }); d = addDays(e, 1); }
    return { from, to, prevFrom, prevTo, days: len, prevDays: dayDiff(prevFrom, prevTo) + 1, customPrev: custom, buckets };
  }
  // Tal for et frit interval. Koblede kilder leverer dagstal (mkt_daily); tal,
  // der kun findes pr. måned (indtastede), fordeles ligeligt på månedens dage.
  async function rangeStats(P, series) {
    // v3.43.0 — med series=1 lægges tallene også ud pr. søjle (B0…), så grafen på Dashboard kan tegne annoncekroner og målte leads dag for dag.
    const B = series ? P.buckets : [];
    const out = {}, has = new Set(); let prorated = false;
    const put = (co, key, ch, camp, f, v) => { const k = co + '|' + key + '|' + ch + '|' + camp; const o = out[k] || (out[k] = { id: null, company_id: co, month: key, channel: ch, campaign: camp, status: '', note: null, origin: 'api' }); o[f] = (o[f] || 0) + v; };
    const daily = (await pool.query(`SELECT company_id, to_char(day,'YYYY-MM-DD') AS day, channel, campaign, spend::float, impressions::float, clicks::float, visits::float, leads::float
      FROM mkt_daily WHERE (day >= $1 AND day <= $2) OR (day >= $3 AND day <= $4)`, [P.from, P.to, P.prevFrom, P.prevTo])).rows;
    for (const r of daily) {
      const inP = r.day >= P.from && r.day <= P.to, key = inP ? 'P' : 'Q', bk = inP && B.length ? B.find(x => r.day >= x.from && r.day <= x.to) : null;
      for (const f of ['spend', 'impressions', 'clicks', 'visits', 'leads']) if (r[f] != null) { has.add(r.company_id + '|' + r.day.slice(0, 7) + '|' + r.channel + '|' + f); put(r.company_id, key, r.channel, r.campaign, f, r[f]); if (bk) put(r.company_id, bk.key, r.channel, r.campaign, f, r[f]); }
    }
    const months = []; for (let m = P.prevFrom.slice(0, 7); m <= P.to.slice(0, 7); m = nextMonth(m)) months.push(m);
    const monthly = (await pool.query(`SELECT company_id, month, channel, campaign, spend::float, impressions::float, clicks::float, visits::float,
      leads::float, quotes::float, won::float, revenue::float, status, note, origin FROM mkt_stats WHERE month = ANY($1)`, [months])).rows;
    for (const r of monthly) {
      for (const [key, a, b] of [['P', P.from, P.to], ['Q', P.prevFrom, P.prevTo]].concat(B.map(x => [x.key, x.from, x.to]))) {
        const ms = r.month + '-01', me = monthEnd(r.month), s0 = a > ms ? a : ms, e0 = b < me ? b : me;
        if (s0 > e0) continue;
        const frac = (dayDiff(s0, e0) + 1) / (dayDiff(ms, me) + 1);
        for (const f of ['spend', 'impressions', 'clicks', 'visits', 'leads', 'quotes', 'won', 'revenue']) {
          if (r[f] == null) continue;
          if (has.has(r.company_id + '|' + r.month + '|' + r.channel + '|' + f)) continue; // dagstallene dækker det felt
          put(r.company_id, key, r.channel, r.campaign, f, r[f] * frac); if (frac < 1 && r[f] && (key === 'P' || key === 'Q')) prorated = true;
        }
        if (key === 'P' && (r.status || r.note)) { const o = out[r.company_id + '|P|' + r.channel + '|' + r.campaign]; if (o) { o.status = r.status || o.status; o.note = r.note || o.note; } }
      }
    }
    const rows = Object.values(out);
    rows.forEach(o => ['spend', 'impressions', 'clicks', 'visits', 'leads', 'quotes', 'won', 'revenue'].forEach(f => { if (o[f] === undefined) o[f] = null; else o[f] = Math.round(o[f] * 100) / 100; }));
    return { rows, prorated };
  }
  // v3.46.3 — efterregistrering af klik-id/UTM på et eksisterende lead (kun admin).
  // Bruges når klik-id'et kendes fra fx notifikationsmailen, men leadet kom ind
  // før formularerne sendte det med. Overskriver kun de felter, der sendes.
  app.put('/api/mkt/leads/:id/tracking', auth, asyncRoute(async (req, res) => {
    if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Kun for administratorer' });
    const id = Number(req.params.id);
    const lead = id ? await pgOne('SELECT id FROM crm_leads WHERE id=$1', [id]) : null;
    if (!lead) return res.status(404).json({ error: 'Lead ikke fundet' });
    await saveLeadTracking(id, req.body || {});
    const row = await pgOne('SELECT id, gclid, gbraid, wbraid, fbclid, utm_source, utm_medium, utm_campaign, landing_page FROM crm_leads WHERE id=$1', [id]);
    res.json({ ok: true, lead: row });
  }));

  app.get('/api/mkt/data', auth, access, asyncRoute(async (req, res) => {
    const month = MONTH_RE.test(String(req.query.month || '')) ? String(req.query.month) : curMonth();
    const months = monthsBack(month, 6);
    const caps = await userCaps(req);
    const companies = (await pool.query('SELECT id, name, short, color, is_crm, margin_pct::float AS margin_pct FROM mkt_companies ORDER BY position, id')).rows;
    const stats = (await pool.query(`SELECT id, company_id, month, channel, campaign, spend::float, impressions::float, clicks::float, visits::float,
      leads::float, quotes::float, won::float, revenue::float, status, note, origin FROM mkt_stats WHERE month = ANY($1) ORDER BY month, channel, campaign`, [months])).rows;
    const crmCo = companies.find(c => c.is_crm);
    const lf = leadFilter(req.query);
    const crm = crmCo ? await crmRows(months, lf) : { channels: [], campaigns: [] };
    // v3.37.0 — frit interval (?from=&to=): samme form, men med nøglerne P (perioden), Q (perioden før) og B0… (diagrammets søjler).
    let period = null;
    const qf = String(req.query.from || ''), qt = String(req.query.to || '');
    if (DAY_RE.test(qf) && DAY_RE.test(qt) && qf <= qt && dayDiff(qf, qt) < 731) {
      period = periodOf(qf, qt, req.query.cfrom, req.query.cto);
      const rs = await rangeStats(period, req.query.series === '1'); period.prorated = rs.prorated;
      rs.rows.forEach(r => stats.push(r));
      if (crmCo) {
        let rows = await leadRows(period.prevFrom, period.to);
        if (lf) rows = rows.filter(lf);
        const agg = crmAgg(rows, day => {
          const keys = [];
          if (day >= period.from && day <= period.to) { keys.push('P'); const b = period.buckets.find(x => day >= x.from && day <= x.to); if (b) keys.push(b.key); }
          else if (day >= period.prevFrom && day <= period.prevTo) keys.push('Q');
          return keys;
        });
        agg.channels.forEach(x => crm.channels.push(x)); agg.campaigns.forEach(x => crm.campaigns.push(x));
      }
    }
    const notes = (await pool.query(`SELECT n.id, n.company_id, n.month, n.kind, n.title, n.body, n.effect, n.done, n.created_at, u.name AS by_name
      FROM mkt_notes n LEFT JOIN users u ON u.id = n.created_by WHERE n.month = $1 OR (n.month = $2 AND n.kind = 'todo') ORDER BY n.done, n.id`, [month, months[months.length - 2]])).rows;
    const first = crmCo ? await pgOne("SELECT MIN(created_at) AS t FROM crm_leads WHERE gclid IS NOT NULL OR gbraid IS NOT NULL OR wbraid IS NOT NULL OR fbclid IS NOT NULL OR utm_source IS NOT NULL") : null;
    if (!caps.money) {
      stats.forEach(s => { s.revenue = null; });
      crm.channels.forEach(s => { s.revenue = null; }); crm.campaigns.forEach(s => { s.revenue = null; });
      companies.forEach(c => { c.margin_pct = null; });
    }
    const cn = await getConn().catch(() => null);
    const linked = { google: !!(cn && cn.google_refresh_enc), gads: !!(cn && Array.isArray(cn.last_result) && cn.last_result.some(r => r.source === 'Google Ads' && r.ok)), meta: !!(cn && cn.meta_token_enc), last_sync_at: cn ? cn.last_sync_at : null };
    const ptf = crmCo ? await pgOne("SELECT options FROM crm_custom_fields WHERE entity_type = 'lead' AND key = 'projekt_type'") : null;
    const filters = { ptypes: ptf && Array.isArray(ptf.options) ? ptf.options.map(String) : [], ptype: lf ? lf.ptype : '', lstatus: lf ? lf.lstatus : '' };
    res.json({ month, months, period, caps, linked, filters, channels: CHANNELS, companies, stats, crm: { company_id: crmCo ? crmCo.id : null, channels: crm.channels, campaigns: crm.campaigns, tracking_since: first && first.t ? String(first.t).slice(0, 10) : null }, notes });
  }));

  // v3.52.0 — klik på telefonnummer og mailadresse fra annoncer (tabellen ad_clicks, se adclick.js) i perioden og
  // sammenligningsperioden. Ingen persondata: kun type, tidspunkt og side. Testklik (klik-ID begynder med TEST) mærkes.
  app.get('/api/mkt/adclicks', auth, access, asyncRoute(async (req, res) => {
    const q = req.query, ok = (v) => DAY_RE.test(String(v || ''));
    if (!ok(q.from) || !ok(q.to) || q.from > q.to) return res.status(400).json({ error: 'Ugyldig periode' });
    const pf = ok(q.pfrom) && ok(q.pto) && q.pfrom <= q.pto ? [q.pfrom, q.pto] : [q.from, q.to];
    let rows = [];
    try {
      rows = (await pool.query(`
        SELECT type, to_char(created_at AT TIME ZONE 'Europe/Copenhagen', 'YYYY-MM-DD') AS day,
               to_char(created_at AT TIME ZONE 'Europe/Copenhagen', 'HH24.MI') AS time,
               COALESCE(page, '') AS page, COALESCE(landing_page, '') AS landing,
               (click_key ~* '^test') AS test
          FROM ad_clicks
         WHERE ((created_at AT TIME ZONE 'Europe/Copenhagen')::date BETWEEN $1::date AND $2::date)
            OR ((created_at AT TIME ZONE 'Europe/Copenhagen')::date BETWEEN $3::date AND $4::date)
         ORDER BY created_at DESC LIMIT 5000`, [q.from, q.to, pf[0], pf[1]])).rows;
    } catch (e) { if (!/ad_clicks/.test(e.message)) throw e; }
    res.json({ rows });
  }));

  // v3.37.0 — posterne bag et tal: leads, sendte tilbud og vundne sager i et datointerval (Gulv Master, fra CRM'et).
  // Kundenavne vises kun for administratorer og brugere med adgang til omsætning; et bureau ser tallene, ikke navnene.
  app.get('/api/mkt/drill', auth, access, asyncRoute(async (req, res) => {
    const caps = await userCaps(req);
    if (!caps.money) return res.status(403).json({ error: 'Listen med kunder kræver adgang til omsætning i Marketing.' });
    const from = String(req.query.from || ''), to = String(req.query.to || ''), kind = String(req.query.kind || 'leads'), ch = String(req.query.channel || '');
    if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to || dayDiff(from, to) > 731) return res.status(400).json({ error: 'Ugyldig periode' });
    const lf = leadFilter(req.query);
    const rows = (await leadRows(from, to)).filter(r => r.day >= from && r.day <= to && (!lf || lf(r))).map(r => {
      const won = !!(r.is_won || r.qwon > 0);
      return { id: r.id, name: r.name, day: r.day, source: r.source || '', channel: channelOf(r), campaign: r.utm_campaign || '', stage: r.stage || '', quotes: r.quotes, won, revenue: r.revenue || 0, offered: r.offered || 0, numbers: r.numbers || [] };
    }).filter(r => (!ch || r.channel === ch) && (kind === 'quotes' ? (r.quotes > 0 || r.won) : kind === 'won' ? r.won : true));
    rows.sort((a, b) => kind === 'won' ? b.revenue - a.revenue : (a.day < b.day ? 1 : a.day > b.day ? -1 : b.id - a.id));
    res.json({ kind, from, to, channel: ch, rows: rows.slice(0, 1000), total: rows.length });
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

  // ══ DIREKTE KOBLINGER (v3.35.0) ═════════════════════════════════════════
  // Google (Analytics, Search Console, Google Ads) via programmets egen
  // Google-login-app; Facebook via en adgangsnøgle fra Business Manager. Alle
  // nøgler gemmes krypteret og sendes aldrig tilbage til browseren.
  const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/adwords https://www.googleapis.com/auth/userinfo.email';
  const digits = v => String(v == null ? '' : v).replace(/\D/g, '');
  const getConn = () => pgOne('SELECT * FROM mkt_connection WHERE id=1');
  async function adminOnly(req, res) {
    const caps = await userCaps(req);
    if (!caps.admin) { res.status(403).json({ error: 'Kun administratorer kan ændre koblingerne' }); return false; }
    return true;
  }
  async function saveGoogle({ email, refresh, access, expiresIn }) {
    await pool.query('UPDATE mkt_connection SET google_email=$1, google_refresh_enc=$2, google_access_enc=$3, google_expiry=$4 WHERE id=1',
      [email || null, enc(refresh), enc(access), Date.now() + Number(expiresIn || 3600) * 1000]);
  }
  async function googleToken(c) {
    if (!c || !c.google_refresh_enc) throw new Error('Google er ikke forbundet');
    if (c.google_access_enc && Number(c.google_expiry) > Date.now() + 120000) return dec(c.google_access_enc);
    const r = await httpFetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: d.googleClientId(), client_secret: d.googleClientSecret(), refresh_token: dec(c.google_refresh_enc), grant_type: 'refresh_token' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error('Google-adgangen er udløbet. Tryk "Forbind Google" igen (' + (j.error_description || j.error || r.status) + ')');
    c.google_access_enc = enc(j.access_token); c.google_expiry = Date.now() + Number(j.expires_in || 3600) * 1000;
    await pool.query('UPDATE mkt_connection SET google_access_enc=$1, google_expiry=$2 WHERE id=1', [c.google_access_enc, c.google_expiry]);
    return j.access_token;
  }
  // Ét kald med læsbar fejl. Googles og Metas fejl ligger i error.message.
  async function callJson(url, opt, what) {
    let r, j = null, txt = '';
    try { r = await httpFetch(url, opt); } catch (e) { throw new Error(what + ': ingen forbindelse (' + e.message + ')'); }
    try { txt = await r.text(); j = txt ? JSON.parse(txt) : {}; } catch (e) { j = null; }
    if (!r.ok) {
      const e0 = Array.isArray(j) ? (j[0] && j[0].error) : (j && j.error);
      let msg = (e0 && (e0.message || e0.error_user_msg)) || (typeof e0 === 'string' ? e0 : '') || txt.slice(0, 200) || ('HTTP ' + r.status);
      const det = e0 && e0.details && e0.details[0] && e0.details[0].errors && e0.details[0].errors[0];
      if (det && det.message) { const code = det.errorCode && Object.values(det.errorCode)[0]; msg = det.message + (code ? ' [' + code + ']' : ''); }
      throw new Error(what + ': ' + String(msg).slice(0, 300));
    }
    return j;
  }
  function monthRange(month) {
    const [y, m] = month.split('-').map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
    let end = month + '-' + String(last).padStart(2, '0');
    if (end > today) end = today;
    return { start: month + '-01', end, next: nextMonth(month) + '-01' };
  }
  // Skriver KUN de felter, kilden leverer — resten af rækken (fx en vurdering
  // eller en omsætning, Martin selv har skrevet) bliver stående.
  async function upsertApi(companyId, month, channel, campaign, fields) {
    const keys = Object.keys(fields).filter(k => ['spend', 'impressions', 'clicks', 'visits', 'leads'].includes(k));
    if (!keys.length) return;
    const vals = keys.map(k => fields[k]);
    await pool.query(`INSERT INTO mkt_stats (company_id, month, channel, campaign, ${keys.join(', ')}, origin, updated_at)
      VALUES ($1,$2,$3,$4,${keys.map((k, i) => '$' + (i + 5)).join(',')},'api',NOW())
      ON CONFLICT (company_id, month, channel, campaign) DO UPDATE SET ${keys.map(k => k + '=EXCLUDED.' + k).join(', ')}, origin='api', updated_at=NOW()`,
      [companyId, month, channel, clip(campaign, 200)].concat(vals));
  }
  // Dagstal fra en kilde. Alle rækker fra samme kilde har de samme felter; kun dem skrives, så to kilder kan dele en række.
  async function writeDaily(companyId, channel, rows, keys) {
    for (let i = 0; i < rows.length; i += 400) {
      const part = rows.slice(i, i + 400), vals = [], ph = [];
      part.forEach(r => { const b = vals.length; vals.push(companyId, r.day, channel, clip(r.campaign || '', 200)); keys.forEach(k => vals.push(r[k] == null ? null : r[k]));
        ph.push('(' + Array.from({ length: 4 + keys.length }, (x, n) => '$' + (b + n + 1)).join(',') + ')'); });
      await pool.query(`INSERT INTO mkt_daily (company_id, day, channel, campaign, ${keys.join(', ')}) VALUES ${ph.join(',')}
        ON CONFLICT (company_id, day, channel, campaign) DO UPDATE SET ${keys.map(k => k + '=EXCLUDED.' + k).join(', ')}`, vals);
    }
  }
  const GA_CHANNEL = g => /paid social/i.test(g) ? 'facebook_ads' : /paid|cross-network|display/i.test(g) ? 'google_ads' : 'organic';

  async function syncGa4(co, month, token) {
    const r = monthRange(month);
    const j = await callJson('https://analyticsdata.googleapis.com/v1beta/properties/' + digits(co.ga4_property) + ':runReport', { method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dateRanges: [{ startDate: r.start, endDate: r.end }], dimensions: [{ name: 'date' }, { name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], limit: 10000 }) }, 'Google Analytics');
    const sum = {}, days = {};
    (j.rows || []).forEach(row => { const dv = row.dimensionValues || [], ch = GA_CHANNEL((dv[1] && dv[1].value) || ''), v = Number(row.metricValues[0].value) || 0, d8 = String((dv[0] && dv[0].value) || '');
      sum[ch] = (sum[ch] || 0) + v;
      if (/^\d{8}$/.test(d8)) { const k = ch + '|' + d8.slice(0, 4) + '-' + d8.slice(4, 6) + '-' + d8.slice(6); days[k] = (days[k] || 0) + v; } });
    for (const ch of ['google_ads', 'facebook_ads', 'organic']) await writeDaily(co.id, ch, Object.keys(days).filter(k => k.startsWith(ch + '|')).map(k => ({ day: k.split('|')[1], visits: days[k] })), ['visits']);
    for (const ch of ['google_ads', 'facebook_ads', 'organic']) await upsertApi(co.id, month, ch, '', { visits: sum[ch] || 0 });
    return Object.values(sum).reduce((a, b) => a + b, 0) + ' besøg';
  }
  async function syncGsc(co, month, token) {
    const r = monthRange(month);
    const j = await callJson('https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(co.gsc_site) + '/searchAnalytics/query', { method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ startDate: r.start, endDate: r.end, dimensions: ['date'], rowLimit: 1000 }) }, 'Search Console');
    const row = { clicks: 0, impressions: 0 }, drows = [];
    (j.rows || []).forEach(x => { row.clicks += Number(x.clicks) || 0; row.impressions += Number(x.impressions) || 0;
      const d = x.keys && x.keys[0]; if (DAY_RE.test(String(d))) drows.push({ day: d, clicks: Math.round(x.clicks || 0), impressions: Math.round(x.impressions || 0) }); });
    await writeDaily(co.id, 'organic', drows, ['clicks', 'impressions']);
    await upsertApi(co.id, month, 'organic', '', { clicks: Math.round(row.clicks || 0), impressions: Math.round(row.impressions || 0) });
    return Math.round(row.clicks || 0) + ' klik fra Google-søgning';
  }
  function gadsHeaders(c, token) {
    // Siden sept. 2026 styres adgangsniveauet af Google Cloud-projektet; developer token er valgfrit og sendes kun, hvis der er gemt et.
    const h = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    if (c.gads_dev_token_enc) h['developer-token'] = dec(c.gads_dev_token_enc);
    if (digits(c.gads_login_customer)) h['login-customer-id'] = digits(c.gads_login_customer);
    return h;
  }
  async function syncGads(co, month, token, c) {
    const r = monthRange(month);
    const q = "SELECT campaign.name, segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions FROM campaign WHERE segments.date BETWEEN '" + r.start + "' AND '" + r.end + "' AND metrics.impressions > 0";
    let j;
    try { j = await callJson('https://googleads.googleapis.com/' + GADS_VERSION + '/customers/' + digits(co.gads_customer) + '/googleAds:searchStream', { method: 'POST', headers: gadsHeaders(c, token), body: JSON.stringify({ query: q }) }, 'Google Ads'); }
    catch (e) {
      if (/CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION|DEVELOPER_TOKEN_NOT_APPROVED|ACTION_NOT_PERMITTED/.test(String(e.message))) throw new Error('Google Ads: programmets Google Cloud-projekt er ikke godkendt til rigtige konti endnu. Der skal søges om Explorer-adgang under Google Ads API i Google Cloud. (' + String(e.message).slice(0, 160) + ')');
      throw e;
    }
    const by = {}, dd = {};
    (Array.isArray(j) ? j : [j]).forEach(chunk => (chunk.results || []).forEach(x => {
      const name = (x.campaign && x.campaign.name) || '(uden navn)', m = x.metrics || {}, a = by[name] || (by[name] = { spend: 0, impressions: 0, clicks: 0, leads: 0 });
      const v = { spend: (Number(m.costMicros) || 0) / 1e6, impressions: Number(m.impressions) || 0, clicks: Number(m.clicks) || 0, leads: Number(m.conversions) || 0 };
      a.spend += v.spend; a.impressions += v.impressions; a.clicks += v.clicks; a.leads += v.leads;
      const day = x.segments && x.segments.date;
      if (DAY_RE.test(String(day))) { const o = dd[name + '|' + day] || (dd[name + '|' + day] = { day, campaign: name, spend: 0, impressions: 0, clicks: 0, leads: 0 }); o.spend += v.spend; o.impressions += v.impressions; o.clicks += v.clicks; o.leads += v.leads; }
    }));
    await writeDaily(co.id, 'google_ads', Object.values(dd).map(o => Object.assign(o, { spend: Math.round(o.spend * 100) / 100, leads: Math.round(o.leads * 10) / 10 })), ['spend', 'impressions', 'clicks', 'leads']);
    let spend = 0;
    for (const name of Object.keys(by)) { const a = by[name]; spend += a.spend; await upsertApi(co.id, month, 'google_ads', name, { spend: Math.round(a.spend * 100) / 100, impressions: a.impressions, clicks: a.clicks, leads: Math.round(a.leads * 10) / 10 }); }
    return Object.keys(by).length + ' kampagner, ' + Math.round(spend) + ' kr';
  }
  async function syncMeta(co, month, c) {
    if (!c.meta_token_enc) throw new Error('Facebook: adgangsnøgle mangler');
    const r = monthRange(month), by = {}, dd = {};
    // Dagsrækker, så månedens grænser er entydige uanset hvordan "until" tolkes.
    let url = 'https://graph.facebook.com/' + META_VERSION + '/act_' + digits(co.meta_account) + '/insights?' + new URLSearchParams({ level: 'campaign', time_increment: '1',
      time_range: JSON.stringify({ since: r.start, until: r.end }), fields: 'campaign_name,spend,impressions,clicks,inline_link_clicks,actions', limit: '500', access_token: dec(c.meta_token_enc) });
    for (let page = 0; url && page < 40; page++) {
      const j = await callJson(url, {}, 'Facebook');
      (j.data || []).forEach(x => {
        if (!x.date_start || x.date_start < r.start || x.date_start > r.end) return;
        const a = by[x.campaign_name || '(uden navn)'] || (by[x.campaign_name || '(uden navn)'] = { spend: 0, impressions: 0, clicks: 0, leads: 0 });
        a.spend += Number(x.spend) || 0; a.impressions += Number(x.impressions) || 0; a.clicks += Number(x.inline_link_clicks != null ? x.inline_link_clicks : x.clicks) || 0;
        // "lead" er Metas samlede lead-tal (formular + pixel); findes den ikke, bruges den største af de enkelte lead-typer.
        const acts = x.actions || [], lead = acts.find(t => t.action_type === 'lead');
        const lv = lead ? Number(lead.value) || 0 : Math.max(0, ...acts.filter(t => /lead/i.test(t.action_type)).map(t => Number(t.value) || 0));
        a.leads += lv;
        const nm = x.campaign_name || '(uden navn)', o = dd[nm + '|' + x.date_start] || (dd[nm + '|' + x.date_start] = { day: x.date_start, campaign: nm, spend: 0, impressions: 0, clicks: 0, leads: 0 });
        o.spend += Number(x.spend) || 0; o.impressions += Number(x.impressions) || 0; o.clicks += Number(x.inline_link_clicks != null ? x.inline_link_clicks : x.clicks) || 0; o.leads += lv;
      });
      url = j.paging && j.paging.next ? j.paging.next : null;
    }
    await writeDaily(co.id, 'facebook_ads', Object.values(dd).map(o => Object.assign(o, { spend: Math.round(o.spend * 100) / 100 })), ['spend', 'impressions', 'clicks', 'leads']);
    let spend = 0;
    for (const name of Object.keys(by)) { const a = by[name]; spend += a.spend; await upsertApi(co.id, month, 'facebook_ads', name, { spend: Math.round(a.spend * 100) / 100, impressions: a.impressions, clicks: a.clicks, leads: a.leads }); }
    return Object.keys(by).length + ' kampagner, ' + Math.round(spend) + ' kr';
  }


  // ══ NIVEAUERNE UNDER EN KAMPAGNE + DAGLIG ANALYSE (v3.39.0) ═════════════
  // Facebook: annoncesæt og annoncer. Google: annoncegrupper (aktivgrupper i PMax),
  // annoncer og søgeord. Hentes direkte fra kontiene, når nogen åbner en kampagne
  // (gemmes 15 min i hukommelsen), og én gang i døgnet til analysen.
  const partsCache = new Map();
  const r2 = v => Math.round(v * 100) / 100;
  async function gadsRows(co, c, token, q) {
    const j = await callJson('https://googleads.googleapis.com/' + GADS_VERSION + '/customers/' + digits(co.gads_customer) + '/googleAds:searchStream', { method: 'POST', headers: gadsHeaders(c, token), body: JSON.stringify({ query: q }) }, 'Google Ads');
    const out = []; (Array.isArray(j) ? j : [j]).forEach(ch => (ch.results || []).forEach(x => out.push(x))); return out;
  }
  const gadsM = m => ({ spend: (Number((m || {}).costMicros) || 0) / 1e6, impressions: Number((m || {}).impressions) || 0, clicks: Number((m || {}).clicks) || 0, leads: Number((m || {}).conversions) || 0 });
  async function partsGads(co, from, to, c, token) {
    const W = " WHERE segments.date BETWEEN '" + from + "' AND '" + to + "' AND metrics.impressions > 0", M = 'metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions';
    const rows = [], warn = [];
    const run = async (label, q, map) => { try { (await gadsRows(co, c, token, q)).forEach(x => { const r = map(x); if (r) rows.push(Object.assign({ campaign: (x.campaign && x.campaign.name) || '(uden navn)' }, r, gadsM(x.metrics))); }); } catch (e) { warn.push(label + ': ' + String(e.message || e).slice(0, 220)); } };
    await run('Annoncegrupper', 'SELECT campaign.name, ad_group.name, ' + M + ' FROM ad_group' + W, x => ({ kind: 'group', gtype: 'Annoncegruppe', group: (x.adGroup && x.adGroup.name) || '(uden navn)', name: (x.adGroup && x.adGroup.name) || '(uden navn)' }));
    await run('Aktivgrupper', 'SELECT campaign.name, asset_group.name, ' + M + ' FROM asset_group' + W, x => ({ kind: 'group', gtype: 'Aktivgruppe', group: (x.assetGroup && x.assetGroup.name) || '(uden navn)', name: (x.assetGroup && x.assetGroup.name) || '(uden navn)' }));
    await run('Annoncer', 'SELECT campaign.name, ad_group.name, ad_group_ad.ad.id, ad_group_ad.ad.type, ad_group_ad.ad.name, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.final_urls, ' + M + ' FROM ad_group_ad' + W, x => {
      const ad = (x.adGroupAd && x.adGroupAd.ad) || {}, hl = ((ad.responsiveSearchAd && ad.responsiveSearchAd.headlines) || []).map(h => h.text).filter(Boolean).slice(0, 3).join(' | ');
      return { kind: 'ad', group: (x.adGroup && x.adGroup.name) || '(uden navn)', name: hl || ad.name || ('Annonce ' + (ad.id || '')), sub: ((ad.finalUrls || [])[0] || '').replace(/^https?:\/\/(www\.)?/, '').slice(0, 80) };
    });
    await run('Søgeord', 'SELECT campaign.name, ad_group.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ' + M + ' FROM keyword_view' + W, x => {
      const k = (x.adGroupCriterion && x.adGroupCriterion.keyword) || {}, mt = { EXACT: 'præcis', PHRASE: 'sætning', BROAD: 'bred' }[k.matchType] || '';
      return k.text ? { kind: 'keyword', group: (x.adGroup && x.adGroup.name) || '(uden navn)', name: k.text, sub: mt } : null;
    });
    return { rows, warn };
  }
  async function partsMeta(co, from, to, c) {
    if (!c.meta_token_enc) throw new Error('Facebook: adgangsnøgle mangler');
    const ads = {}, groups = {};
    let url = 'https://graph.facebook.com/' + META_VERSION + '/act_' + digits(co.meta_account) + '/insights?' + new URLSearchParams({ level: 'ad',
      time_range: JSON.stringify({ since: from, until: to }), fields: 'campaign_name,adset_name,ad_name,spend,impressions,clicks,inline_link_clicks,actions', limit: '500', access_token: dec(c.meta_token_enc) });
    for (let page = 0; url && page < 20; page++) {
      const j = await callJson(url, {}, 'Facebook');
      (j.data || []).forEach(x => {
        const acts = x.actions || [], lead = acts.find(t => t.action_type === 'lead');
        const v = { spend: Number(x.spend) || 0, impressions: Number(x.impressions) || 0, clicks: Number(x.inline_link_clicks != null ? x.inline_link_clicks : x.clicks) || 0,
          leads: lead ? Number(lead.value) || 0 : Math.max(0, ...acts.filter(t => /lead/i.test(t.action_type)).map(t => Number(t.value) || 0)) };
        const camp = x.campaign_name || '(uden navn)', set = x.adset_name || '(uden navn)', ad = x.ad_name || '(uden navn)';
        for (const [store, key, base] of [[ads, camp + '|' + set + '|' + ad, { campaign: camp, kind: 'ad', group: set, name: ad }], [groups, camp + '|' + set, { campaign: camp, kind: 'group', gtype: 'Annoncesæt', group: set, name: set }]]) {
          const o = store[key] || (store[key] = Object.assign(base, { spend: 0, impressions: 0, clicks: 0, leads: 0 }));
          o.spend += v.spend; o.impressions += v.impressions; o.clicks += v.clicks; o.leads += v.leads;
        }
      });
      url = j.paging && j.paging.next ? j.paging.next : null;
    }
    return { rows: Object.values(groups).concat(Object.values(ads)), warn: [] };
  }
  async function partsFor(co, channel, from, to, c) {
    const key = co.id + '|' + channel + '|' + from + '|' + to, hit = partsCache.get(key);
    if (hit && Date.now() - hit.t < 15 * 60000) return hit.v;
    let v;
    if (channel === 'google_ads') { if (!co.gads_customer) throw new Error('Der er ikke valgt en Google Ads-konto for ' + co.short); v = await partsGads(co, from, to, c, await googleToken(c)); }
    else if (channel === 'facebook_ads') { if (!co.meta_account) throw new Error('Der er ikke valgt en Facebook-annoncekonto for ' + co.short); v = await partsMeta(co, from, to, c); }
    else throw new Error('Kanalen har ingen niveauer under kampagnen');
    v.rows.forEach(r => { r.spend = r2(r.spend); r.leads = Math.round(r.leads * 10) / 10; });
    if (partsCache.size > 60) partsCache.clear();
    partsCache.set(key, { t: Date.now(), v });
    return v;
  }
  app.get('/api/mkt/parts', auth, access, asyncRoute(async (req, res) => {
    const from = String(req.query.from || ''), to = String(req.query.to || ''), channel = String(req.query.channel || '');
    if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to || dayDiff(from, to) > 730) return res.status(400).json({ error: 'Ugyldig periode' });
    const co = await pgOne('SELECT * FROM mkt_companies WHERE id=$1', [parseInt(req.query.company_id, 10) || 0]);
    if (!co) return res.status(404).json({ error: 'Virksomheden findes ikke' });
    try { const v = await partsFor(co, channel, from, to, await getConn()); res.json({ rows: v.rows, warnings: v.warn }); }
    catch (e) { res.status(502).json({ error: String(e.message || e).slice(0, 400) }); }
  }));

  // v3.43.0 — Report: hvad sker der på hjemmesiden for en kanal (Google Analytics, hentes direkte, gemmes ikke).
  const siteCache = new Map();
  const GA_PAID = 'paid|cross-network|display', GA_FB = 'paid social';
  function gaChannelFilter(channel) {
    const re = v => ({ filter: { fieldName: 'sessionDefaultChannelGroup', stringFilter: { matchType: 'PARTIAL_REGEXP', value: v, caseSensitive: false } } });
    if (channel === 'facebook_ads') return [re(GA_FB)];
    if (channel === 'google_ads') return [re(GA_PAID), { notExpression: re(GA_FB) }];
    if (channel === 'organic') return [{ notExpression: re(GA_PAID) }];
    return [];
  }
  async function siteFor(co, channel, device, from, to, c) {
    const key = [co.id, channel, device, from, to].join('|'), hit = siteCache.get(key);
    if (hit && Date.now() - hit.t < 15 * 60000) return hit.v;
    const token = await googleToken(c), url = 'https://analyticsdata.googleapis.com/v1beta/properties/' + digits(co.ga4_property) + ':runReport';
    const ex = gaChannelFilter(channel);
    if (device === 'mobile' || device === 'desktop') ex.push({ filter: { fieldName: 'deviceCategory', stringFilter: { matchType: 'EXACT', value: device } } });
    const run = (body, what) => callJson(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, what);
    const filt = list => list.length ? { dimensionFilter: { andGroup: { expressions: list } } } : {};
    const len = dayDiff(from, to) + 1, pTo = addDays(from, -1), pFrom = addDays(pTo, -(len - 1));
    const tot = await run(Object.assign({ dateRanges: [{ startDate: from, endDate: to, name: 'cur' }, { startDate: pFrom, endDate: pTo, name: 'prev' }],
      metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'userEngagementDuration' }] }, filt(ex)), 'Google Analytics');
    const pick = name => { const o = { sessions: 0, engaged: 0, seconds: 0 }; (tot.rows || []).forEach(r => { const dn = (r.dimensionValues || []).map(d => d.value); if (dn.length && dn[dn.length - 1] !== name) return; if (!dn.length && name !== 'cur') return;
      o.sessions += Number(r.metricValues[0].value) || 0; o.engaged += Number(r.metricValues[1].value) || 0; o.seconds += Number(r.metricValues[2].value) || 0; }); return o; };
    const v = { cur: pick('cur'), prev: pick('prev'), pages: [], devices: [], warn: [] };
    const pg = await run(Object.assign({ dateRanges: [{ startDate: from, endDate: to }], dimensions: [{ name: 'landingPage' }], metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 25 }, filt(ex)), 'Google Analytics');
    const pages = {}; (pg.rows || []).forEach(r => { const k = clip(r.dimensionValues[0].value || '(ukendt)', 200); pages[k] = { page: k, sessions: Number(r.metricValues[0].value) || 0, engaged: Number(r.metricValues[1].value) || 0, forms: null }; });
    try {
      const fm = await run(Object.assign({ dateRanges: [{ startDate: from, endDate: to }], dimensions: [{ name: 'landingPage' }], metrics: [{ name: 'eventCount' }], limit: 200 },
        filt(ex.concat([{ filter: { fieldName: 'eventName', stringFilter: { matchType: 'EXACT', value: 'Form' } } }]))), 'Google Analytics');
      Object.values(pages).forEach(x => { x.forms = 0; });
      (fm.rows || []).forEach(r => { const k = clip(r.dimensionValues[0].value || '(ukendt)', 200); if (pages[k]) pages[k].forms += Number(r.metricValues[0].value) || 0; });
    } catch (e) { v.warn.push('Formularer pr. side kunne ikke hentes: ' + String(e.message || e).slice(0, 160)); }
    v.pages = Object.values(pages);
    try {
      const dv = await run(Object.assign({ dateRanges: [{ startDate: from, endDate: to }], dimensions: [{ name: 'deviceCategory' }], metrics: [{ name: 'sessions' }] }, filt(gaChannelFilter(channel))), 'Google Analytics');
      v.devices = (dv.rows || []).map(r => ({ device: r.dimensionValues[0].value, sessions: Number(r.metricValues[0].value) || 0 }));
    } catch (e) { /* enhedsfordelingen er kun pynt */ }
    if (siteCache.size > 80) siteCache.clear();
    siteCache.set(key, { t: Date.now(), v });
    return v;
  }
  app.get('/api/mkt/site', auth, access, asyncRoute(async (req, res) => {
    const from = String(req.query.from || ''), to = String(req.query.to || ''), channel = String(req.query.channel || ''), device = String(req.query.device || '');
    if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to || dayDiff(from, to) > 730) return res.status(400).json({ error: 'Ugyldig periode' });
    if (channel && !['google_ads', 'facebook_ads', 'organic'].includes(channel)) return res.json({ none: true, reason: 'Google Analytics kan kun dele besøg op på Google Ads, Facebook Ads og Hjemmeside.' });
    const co = await pgOne('SELECT * FROM mkt_companies WHERE id=$1', [parseInt(req.query.company_id, 10) || 0]);
    if (!co) return res.status(404).json({ error: 'Virksomheden findes ikke' });
    if (!digits(co.ga4_property)) return res.json({ none: true, reason: 'Der er ikke valgt en Google Analytics-ejendom for ' + co.short + ' under Opsætning.' });
    const c = await getConn();
    if (!c || !c.google_refresh_enc) return res.json({ none: true, reason: 'Google er ikke forbundet under Opsætning.' });
    try { res.json(await siteFor(co, channel, device, from, to, c)); }
    catch (e) { res.status(502).json({ error: String(e.message || e).slice(0, 400) }); }
  }));

  // Daglig analyse: de sidste 30 dage mod de 30 før. Regler, ingen gætterier: hvert punkt siger hvad, hvorfor og hvad der bør gøres.
  const kr0 = v => Math.round(v).toLocaleString('da-DK') + ' kr';
  const cphToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
  const CH_NAME = k => (CHANNELS.find(x => x.key === k) || { label: k }).label;
  function analyzeCompany(co, cur, prev, parts) {
    const actions = [], best = [], worst = [], notes = [];
    const byCh = {}, pByCh = {}, pBy = {};
    const sum = (o, r) => { o.spend += r.spend; o.clicks += r.clicks; o.impressions += r.impressions; o.leads += r.leads; return o; };
    const z = () => ({ spend: 0, clicks: 0, impressions: 0, leads: 0 });
    cur.forEach(r => { (byCh[r.channel] = byCh[r.channel] || { tot: z(), rows: [] }); sum(byCh[r.channel].tot, r); byCh[r.channel].rows.push(r); });
    prev.forEach(r => { sum(pByCh[r.channel] = pByCh[r.channel] || z(), r); pBy[r.channel + '|' + r.campaign] = r; });
    const B = (v, u, sub) => ({ v, u, sub }), n0 = v => Math.round(v).toLocaleString('da-DK');
    const add = (level, channel, campaign, title, why, todo, weight, big) => actions.push({ level, channel, campaign: campaign || null, title, why, todo, w: weight || 0, spend: Math.round(weight || 0), big: big || null });
    Object.keys(byCh).forEach(ch => {
      const C = byCh[ch], T = C.tot, P = pByCh[ch] || z(), name = CH_NAME(ch), cpl = T.leads ? T.spend / T.leads : null, ctr = T.impressions ? T.clicks / T.impressions : null;
      let broken = false;
      if (T.spend >= 1000 && T.clicks >= 100 && T.leads < 1 && P.leads >= 5) {
        broken = true;
        add('high', ch, null, name + ' måler ingen leads', 'Der er brugt ' + kr0(T.spend) + ' og kommet ' + Math.round(T.clicks).toLocaleString('da-DK') + ' klik de sidste 30 dage uden et eneste lead. I de 30 dage før blev der målt ' + Math.round(P.leads) + ' leads.',
          'Få tjekket konverteringssporingen, før kampagnerne vurderes. Pris pr. lead kan ikke bruges, så længe der ikke måles leads.', T.spend, B('0', 'leads', 'mod ' + n0(P.leads) + ' i de 30 dage før'));
        notes.push(name + ' er ikke med i bedst og dårligst, fordi der ikke måles leads lige nu.');
      } else if (T.leads >= 1 && P.leads >= 8 && T.leads < P.leads * 0.4 && T.spend >= P.spend * 0.7) {
        add('med', ch, null, 'Leads fra ' + name + ' er faldet kraftigt', Math.round(T.leads) + ' leads de sidste 30 dage mod ' + Math.round(P.leads) + ' i de 30 dage før, selv om forbruget er næsten det samme (' + kr0(T.spend) + ' mod ' + kr0(P.spend) + ').',
          'Tjek først, om sporingen stadig tæller alle leads. Hvis den gør, så se på, hvilke kampagner der er faldet.', T.spend, B(n0(T.leads), 'leads', 'mod ' + n0(P.leads) + ' i de 30 dage før'));
      }
      if (broken || T.leads < 3) return;
      const rows = C.rows.map(r => Object.assign({}, r, { cpl: r.leads >= 1 ? r.spend / r.leads : null, ctr: r.impressions ? r.clicks / r.impressions : null, share: T.spend ? r.spend / T.spend : 0 }));
      const good = rows.filter(r => r.leads >= 2 && r.cpl != null).sort((a, b) => a.cpl - b.cpl);
      const topName = good.length ? good[0].campaign : null;
      rows.forEach(r => {
        const q = pBy[ch + '|' + r.campaign];
        if (r.leads < 1 && r.spend >= Math.max(500, cpl * 2)) add('med', ch, r.campaign, '"' + r.campaign + '" bruger penge uden leads', kr0(r.spend) + ' og ' + Math.round(r.clicks) + ' klik de sidste 30 dage uden et lead. Kanalens snit er ' + kr0(cpl) + ' pr. lead.',
          'Sæt den på pause, eller stram målretningen' + (topName && topName !== r.campaign ? ', og flyt budgettet til "' + topName + '"' : '') + '.', r.spend, B('0', 'leads', 'for ' + kr0(r.spend)));
        else if (r.leads >= 3 && r.cpl > cpl * 1.5) add('med', ch, r.campaign, '"' + r.campaign + '" er dyr', 'Et lead koster ' + kr0(r.cpl) + ', og kanalens snit er ' + kr0(cpl) + '.',
          (ch === 'google_ads' ? 'Ryd op i søgeordene og sænk budgettet' : 'Skift målgruppe eller annoncer og sænk budgettet') + (topName && topName !== r.campaign ? ', og flyt pengene til "' + topName + '"' : '') + '.', r.spend, B(n0(r.cpl), 'kr pr. lead', 'kanalens snit er ' + kr0(cpl)));
        else if (r.leads >= 3 && r.cpl < cpl * 0.7 && r.share < 0.6 && rows.length > 1) add('low', ch, r.campaign, '"' + r.campaign + '" giver de billigste leads', 'Et lead koster ' + kr0(r.cpl) + ' mod kanalens snit på ' + kr0(cpl) + ', men kampagnen får kun ' + Math.round(r.share * 100) + ' % af budgettet.',
          'Giv den mere budget, og se om prisen holder.', r.spend, B(n0(r.cpl), 'kr pr. lead', 'kanalens snit er ' + kr0(cpl)));
        if (q && q.leads >= 3 && r.leads >= 3 && r.cpl > (q.spend / q.leads) * 1.4) add('med', ch, r.campaign, 'Leadprisen stiger på "' + r.campaign + '"', kr0(r.cpl) + ' pr. lead de sidste 30 dage mod ' + kr0(q.spend / q.leads) + ' i de 30 dage før.',
          (ch === 'google_ads' ? 'Se på, om konkurrencen på søgeordene er steget, og om der er kommet dyre søgeord uden leads til.' : 'Se på, om annoncerne er slidt op, og prøv nye billeder eller en ny målgruppe.'), r.spend, B(n0(r.cpl), 'kr pr. lead', 'mod ' + kr0(q.spend / q.leads) + ' i de 30 dage før'));
      });
      good.slice(0, 3).forEach(r => { const why = ['Billigste lead på ' + name + ': ' + kr0(r.cpl) + (good.length > 1 || rows.length > 1 ? ' mod snittet på ' + kr0(cpl) : ''), Math.round(r.leads) + ' leads for ' + kr0(r.spend)];
        if (ctr && r.ctr && r.ctr > ctr * 1.3) why.push('klikraten er ' + (r.ctr * 100).toFixed(1).replace('.', ',') + ' % mod ' + (ctr * 100).toFixed(1).replace('.', ',') + ' % i snit');
        best.push({ channel: ch, campaign: r.campaign, cpl: r.cpl, leads: r.leads, spend: r.spend, share: r.share, avg: rows.length > 1 ? cpl : null, why: why.join(', ') + '.' }); });
      rows.filter(r => r.spend >= 200 && (r.leads < 1 || (r.leads >= 2 && r.cpl > cpl * 1.25))).sort((a, b) => (b.leads < 1 ? b.spend * 3 : b.cpl) - (a.leads < 1 ? a.spend * 3 : a.cpl)).slice(0, 3).forEach(r =>
        worst.push({ channel: ch, campaign: r.campaign, cpl: r.cpl, leads: r.leads, spend: r.spend, share: r.share, avg: cpl, why: r.leads < 1 ? kr0(r.spend) + ' brugt uden et lead.' : 'Dyreste lead på ' + name + ': ' + kr0(r.cpl) + ' mod snittet på ' + kr0(cpl) + '.' }));
      // Niveauerne under kampagnen: annoncesæt / annoncegrupper, annoncer og søgeord
      const P2 = (parts[ch] && parts[ch].rows) || [];
      rows.filter(r => r.leads >= 3).forEach(r => {
        const g = P2.filter(x => x.campaign === r.campaign && x.kind === 'group'), gt = g.length ? g[0].gtype.toLowerCase() : '';
        if (g.length >= 2) { const bestG = g.filter(x => x.leads >= 1).sort((a, b) => a.spend / a.leads - b.spend / b.leads)[0];
          g.filter(x => x.leads < 1 && x.spend >= Math.max(300, r.spend * 0.25)).forEach(x => add('med', ch, r.campaign, (gt === 'annoncesæt' ? 'Annoncesættet' : gt === 'aktivgruppe' ? 'Aktivgruppen' : 'Annoncegruppen') + ' "' + x.name + '" giver ingen leads',
            'Det har brugt ' + kr0(x.spend) + ' i kampagnen "' + r.campaign + '" uden et lead.', 'Sluk det' + (bestG ? ', og lad budgettet gå til "' + bestG.name + '"' : '') + '.', x.spend, B(n0(x.spend), 'kr', 'brugt uden et lead'))); }
        const ads = P2.filter(x => x.campaign === r.campaign && x.kind === 'ad');
        const byG = {}; ads.forEach(x => (byG[x.group] = byG[x.group] || []).push(x));
        Object.keys(byG).forEach(gn => { const L = byG[gn]; if (L.length < 2 || !L.some(x => x.leads >= 1)) return;
          L.filter(x => x.leads < 1 && x.spend >= Math.max(250, cpl * 1.5)).forEach(x => add('low', ch, r.campaign, 'Annoncen "' + x.name.slice(0, 60) + '" giver ingen leads', kr0(x.spend) + ' brugt i "' + gn + '" uden et lead, mens andre annoncer samme sted giver leads.', 'Sluk annoncen, eller skift billede og tekst.', x.spend, B(n0(x.spend), 'kr', 'brugt uden et lead'))); });
      });
      P2.filter(x => x.kind === 'keyword' && x.leads < 1 && x.spend >= Math.max(250, cpl * 1.5)).sort((a, b) => b.spend - a.spend).slice(0, 3).forEach(x =>
        add('low', ch, x.campaign, 'Søgeordet "' + x.name + '" koster uden at give leads', kr0(x.spend) + ' og ' + Math.round(x.clicks) + ' klik de sidste 30 dage uden et lead.', 'Sæt søgeordet på pause, eller gør det mere præcist.', x.spend, B(n0(x.spend), 'kr', 'brugt uden et lead')));
    });
    const rank = { high: 0, med: 1, low: 2 };
    actions.sort((a, b) => rank[a.level] - rank[b.level] || b.w - a.w);
    best.sort((a, b) => a.cpl - b.cpl); worst.sort((a, b) => (b.leads < 1 ? 1 : 0) - (a.leads < 1 ? 1 : 0) || b.spend - a.spend);
    return { total: Math.round(cur.reduce((a, r) => a + r.spend, 0)), actions: actions.slice(0, 8).map(a => { delete a.w; return a; }), best: best.slice(0, 3), worst: worst.slice(0, 3), notes };
  }
  let analyzing = null;
  async function runAnalysis() {
    if (analyzing) return analyzing;
    analyzing = (async () => {
      const to = addDays(cphToday(), -1), from = addDays(to, -29), pTo = addDays(from, -1), pFrom = addDays(pTo, -29);
      const rows = (await pool.query(`SELECT company_id, channel, campaign, (day >= $2)::boolean AS cur, SUM(COALESCE(spend,0))::float AS spend, SUM(COALESCE(clicks,0))::float AS clicks,
        SUM(COALESCE(impressions,0))::float AS impressions, SUM(COALESCE(leads,0))::float AS leads FROM mkt_daily
        WHERE day >= $1 AND day <= $3 AND campaign <> '' AND channel IN ('google_ads','facebook_ads') GROUP BY 1,2,3,4`, [pFrom, from, to])).rows;
      const cos = (await pool.query('SELECT * FROM mkt_companies ORDER BY position, id')).rows, c = await getConn(), out = { v: 2, from, to, companies: {}, errors: [] };
      for (const co of cos) {
        const cur = rows.filter(r => r.company_id === co.id && r.cur), prev = rows.filter(r => r.company_id === co.id && !r.cur);
        if (!cur.length) continue;
        const parts = {};
        for (const ch of ['google_ads', 'facebook_ads']) {
          if (!cur.some(r => r.channel === ch) || !(ch === 'google_ads' ? co.gads_customer : co.meta_account)) continue;
          try { parts[ch] = await partsFor(co, ch, from, to, c); (parts[ch].warn || []).forEach(w => out.errors.push(co.short + ', ' + w)); }
          catch (e) { out.errors.push(co.short + ', ' + CH_NAME(ch) + ': ' + String(e.message || e).slice(0, 220)); }
        }
        out.companies[co.id] = analyzeCompany(co, cur, prev, parts);
      }
      await pool.query('UPDATE mkt_connection SET analysis=$1, analysis_at=NOW() WHERE id=1', [JSON.stringify(out)]);
      return out;
    })();
    try { return await analyzing; } finally { analyzing = null; }
  }
  app.get('/api/mkt/analysis', auth, access, asyncRoute(async (req, res) => {
    let c = await getConn();
    const stale = !c || !c.analysis_at || !c.analysis || c.analysis.v !== 2 || new Date(c.analysis_at).toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' }) !== cphToday();
    if (stale) { try { await runAnalysis(); c = await getConn(); } catch (e) { console.error('Marketing-analyse:', e.message); } }
    const a = (c && c.analysis) || { companies: {}, errors: [] }, caps = await userCaps(req);
    res.json({ at: c ? c.analysis_at : null, from: a.from || null, to: a.to || null, companies: a.companies || {}, errors: caps.admin ? (a.errors || []) : [] });
  }));

  let syncing = false;
  async function syncAll(months) {
    if (syncing) return { skipped: true };
    syncing = true;
    const out = [];
    try {
      const c = await getConn();
      const cos = (await pool.query('SELECT * FROM mkt_companies ORDER BY position, id')).rows;
      let token = null, tokenErr = null;
      if (c.google_refresh_enc) { try { token = await googleToken(c); } catch (e) { tokenErr = e.message; } }
      for (const co of cos) for (const month of months) {
        const jobs = [];
        if (co.ga4_property) jobs.push(['Google Analytics', () => syncGa4(co, month, token), true]);
        if (co.gsc_site) jobs.push(['Search Console', () => syncGsc(co, month, token), true]);
        if (co.gads_customer) jobs.push(['Google Ads', () => syncGads(co, month, token, c), true]);
        if (co.meta_account) jobs.push(['Facebook Ads', () => syncMeta(co, month, c), false]);
        for (const [source, fn, needsGoogle] of jobs) {
          const row = { company: co.short, month, source };
          try {
            if (needsGoogle && !token) throw new Error(tokenErr || 'Google er ikke forbundet');
            row.ok = true; row.info = await fn();
          } catch (e) { row.ok = false; row.error = String(e.message || e).slice(0, 400); }
          out.push(row);
        }
      }
      await pool.query('UPDATE mkt_connection SET last_sync_at=NOW(), last_result=$1 WHERE id=1', [JSON.stringify(out)]);
    } finally { syncing = false; }
    return { results: out };
  }
  function startJobs(cron) {
    // Hver nat kl. 04:40 dansk tid: denne og forrige måned (sene konverteringer kommer med).
    cron.schedule('40 4 * * *', () => { const m = curMonth(); syncAll(monthsBack(m, 2)).catch(e => console.error('Marketing-synk:', e.message)).then(() => runAnalysis()).catch(e => console.error('Marketing-analyse:', e.message)); }, { timezone: 'Europe/Copenhagen' });
    // Dagens analyse lige efter opstart, hvis den ikke er lavet i dag (så den også findes efter en udgivelse).
    setTimeout(async () => { try { const c = await getConn(); if (!c || (!c.google_refresh_enc && !c.meta_token_enc)) return; if (c.analysis_at && c.analysis && c.analysis.v === 2 && new Date(c.analysis_at).toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' }) === cphToday()) return; await runAnalysis(); } catch (e) { console.error('Marketing-analyse:', e.message); } }, 90000);
    // Første gang efter v3.37.0: hent dagstal 12 måneder tilbage, så uger og frie datointervaller har noget at vise.
    setTimeout(async () => {
      try {
        const c = await getConn(); if (!c || (!c.google_refresh_enc && !c.meta_token_enc)) return;
        const n = await pgOne("SELECT COUNT(DISTINCT to_char(day,'YYYY-MM'))::int AS n FROM mkt_daily");
        if (n && n.n >= 6) return;
        await syncAll(monthsBack(curMonth(), 12));
      } catch (e) { console.error('Marketing: dagstal kunne ikke hentes:', e.message); }
    }, 45000);
  }

  app.get('/api/mkt/connections', auth, access, asyncRoute(async (req, res) => {
    if (!(await adminOnly(req, res))) return;
    const c = await getConn();
    const cos = (await pool.query('SELECT id, name, short, ga4_property, gsc_site, gads_customer, meta_account FROM mkt_companies ORDER BY position, id')).rows;
    res.json({ google: { configured: !!(d.googleClientId && d.googleClientId()), email: c.google_email, connected: !!c.google_refresh_enc }, gads: { dev_token: !!c.gads_dev_token_enc, login_customer: c.gads_login_customer || '' },
      meta: { token: !!c.meta_token_enc }, companies: cos, last_sync_at: c.last_sync_at, last_result: c.last_result || [] });
  }));
  app.put('/api/mkt/connections', auth, access, asyncRoute(async (req, res) => {
    if (!(await adminOnly(req, res))) return;
    const b = req.body || {};
    // Tomt felt = behold den gemte nøgle; "-" = fjern den.
    const secret = async (col, v) => { v = clip(v, 600); if (v === '-') await pool.query('UPDATE mkt_connection SET ' + col + '=NULL WHERE id=1'); else if (v) await pool.query('UPDATE mkt_connection SET ' + col + '=$1 WHERE id=1', [enc(v)]); };
    await secret('gads_dev_token_enc', b.gads_dev_token); await secret('meta_token_enc', b.meta_token);
    if (b.gads_login_customer !== undefined) await pool.query('UPDATE mkt_connection SET gads_login_customer=$1 WHERE id=1', [digits(b.gads_login_customer) || null]);
    for (const co of Array.isArray(b.companies) ? b.companies : []) {
      await pool.query('UPDATE mkt_companies SET ga4_property=$1, gsc_site=$2, gads_customer=$3, meta_account=$4 WHERE id=$5',
        [digits(co.ga4_property) || null, clip(co.gsc_site, 300) || null, digits(co.gads_customer) || null, digits(co.meta_account) || null, parseInt(co.id, 10) || 0]);
    }
    res.json({ ok: true });
  }));
  app.post('/api/mkt/google-disconnect', auth, access, asyncRoute(async (req, res) => {
    if (!(await adminOnly(req, res))) return;
    await pool.query('UPDATE mkt_connection SET google_email=NULL, google_refresh_enc=NULL, google_access_enc=NULL, google_expiry=NULL WHERE id=1');
    res.json({ ok: true });
  }));
  // Lister til valgfelterne: de ejendomme, sider og konti, Google-login'et kan se.
  app.get('/api/mkt/options', auth, access, asyncRoute(async (req, res) => {
    if (!(await adminOnly(req, res))) return;
    const c = await getConn(), out = { properties: [], sites: [], customers: [], adaccounts: [], errors: [] };
    let token = null;
    try { token = await googleToken(c); } catch (e) { if (c.google_refresh_enc) out.errors.push(e.message); }
    if (token) {
      const H = { headers: { Authorization: 'Bearer ' + token } };
      try { const j = await callJson('https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200', H, 'Google Analytics');
        (j.accountSummaries || []).forEach(a => (a.propertySummaries || []).forEach(p => out.properties.push({ id: digits(p.property), name: p.displayName + ' (' + a.displayName + ')' }))); } catch (e) { out.errors.push(e.message); }
      try { const j = await callJson('https://www.googleapis.com/webmasters/v3/sites', H, 'Search Console'); (j.siteEntry || []).forEach(s => out.sites.push({ id: s.siteUrl, name: s.siteUrl })); } catch (e) { out.errors.push(e.message); }
      try { const j = await callJson('https://googleads.googleapis.com/' + GADS_VERSION + '/customers:listAccessibleCustomers', { headers: gadsHeaders(c, token) }, 'Google Ads');
        (j.resourceNames || []).forEach(n => out.customers.push({ id: digits(n), name: digits(n) })); } catch (e) { out.errors.push(e.message); }
    }
    if (c.meta_token_enc) { try { const j = await callJson('https://graph.facebook.com/' + META_VERSION + '/me/adaccounts?' + new URLSearchParams({ fields: 'name,account_id', limit: '200', access_token: dec(c.meta_token_enc) }), {}, 'Facebook');
      (j.data || []).forEach(a => out.adaccounts.push({ id: a.account_id, name: a.name + ' (' + a.account_id + ')' })); } catch (e) { out.errors.push(e.message); } }
    res.json(out);
  }));
  app.post('/api/mkt/sync', auth, access, asyncRoute(async (req, res) => {
    if (!(await adminOnly(req, res))) return;
    const month = MONTH_RE.test(String((req.body || {}).month || '')) ? req.body.month : curMonth();
    const r = await syncAll(monthsBack(month, 2));
    if (r.skipped) return res.status(409).json({ error: 'En hentning er allerede i gang. Prøv igen om lidt.' });
    res.json(r);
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
var P=['mkt','mkt-tragt','mkt-kamp','mkt-rapport','mkt-setup'];
function go(){var h=location.hash.slice(1);MKT.open(document.getElementById('mks-root'),P.indexOf(h)>-1?h:'mkt');}
fetch('/api/auth/me',{headers:{Authorization:'Bearer '+t}}).then(function(r){if(r.status===401){out();return null;}return r.json();}).then(function(me){if(!me)return;
  document.getElementById('mks-user').textContent=me.name||'';
  var pp=(me.panel_pages||[]);if(me.role==='admin'||pp.some(function(k){return k!=='dashboard'&&k!=='marketing'&&k!=='marketing_money';}))document.getElementById('mks-back').style.display='';
  if(me.role!=='admin'&&pp.indexOf('marketing')<0){document.getElementById('mks-root').innerHTML='<p style="font-size:15px">Du har ikke adgang til Marketing.</p>';return;}
  go();window.addEventListener('hashchange',go);});
})();</script></body></html>`;
  }

  return { initSchema, saveLeadTracking, standalonePage, saveGoogle, startJobs, syncAll, GOOGLE_SCOPES, _test: { channelOf, parseTable, num, monthsBack } };
};
