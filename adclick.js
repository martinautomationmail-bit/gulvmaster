// v3.51.0 — klik på telefonnummer og mailadresse på gulvmaster.dk fra en annonce (Google Ads klik-ID).
// Hjemmesiden kalder POST /api/integrations/ad-click fra den besøgendes browser, når der er givet
// samtykke til marketing. Der kan ikke være en hemmelig nøgle (kaldet kommer fra browseren), så
// modtageren beskyttes sådan:
//   - kun kald med Origin fra gulvmaster.dk
//   - krav om et klik-ID i gyldigt format
//   - højst ét gemt klik pr. klik-ID pr. type pr. døgn
//   - en grænse pr. IP (kun i hukommelsen; IP gemmes ALDRIG)
// Der gemmes ingen persondata, oprettes ingen leads og sendes ingen SMS/mails.
module.exports = function (app, deps) {
  const { pool, pgOne, auth, asyncRoute, express } = deps;
  const ORIGINS = ['https://www.gulvmaster.dk', 'https://gulvmaster.dk'];
  const ID_RE = /^[A-Za-z0-9_-]{20,255}$/;
  const PER_IP_HOUR = 30;
  const hits = new Map(); // ip -> [tidsstempler]

  const ready = pool.query(`
    CREATE TABLE IF NOT EXISTS ad_clicks (
      id SERIAL PRIMARY KEY,
      type TEXT NOT NULL,
      click_key TEXT NOT NULL,
      gclid TEXT, gbraid TEXT, wbraid TEXT,
      landing_page TEXT, page TEXT,
      day DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Copenhagen')::date),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS ad_clicks_once_per_day ON ad_clicks(type, click_key, day);
  `).catch((e) => console.error('ad_clicks tabel fejlede:', e.message));

  function limited(ip) {
    const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 3600000);
    if (list.length >= PER_IP_HOUR) { hits.set(ip, list); return true; }
    list.push(now); hits.set(ip, list);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 3600000) hits.delete(k);
    return false;
  }
  const cut = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').slice(0, n);
  // Kun sti, aldrig ?… (kan indeholde alt muligt) — og kun vores eget domæne.
  function pathOnly(v) {
    try { const u = new URL(String(v || ''), 'https://www.gulvmaster.dk'); return /(^|\.)gulvmaster\.dk$/.test(u.hostname) ? cut(u.pathname, 300) : ''; } catch (e) { return ''; }
  }
  function cors(req, res) {
    const o = req.get('Origin') || '';
    if (!ORIGINS.includes(o)) return false;
    res.set({ 'Access-Control-Allow-Origin': o, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' });
    return true;
  }

  app.options('/api/integrations/ad-click', (req, res) => { if (!cors(req, res)) return res.status(403).end(); res.status(204).end(); });
  // sendBeacon sender text/plain; fetch kan sende application/json (allerede læst af den globale parser).
  app.post('/api/integrations/ad-click', express.text({ type: ['text/plain', 'text/*'], limit: '4kb' }), asyncRoute(async (req, res) => {
    if (!cors(req, res)) return res.status(403).json({ error: 'forbidden' });
    res.set('Cache-Control', 'no-store');
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ error: 'bad request' });
    const type = String(b.type || '').toLowerCase();
    if (type !== 'phone' && type !== 'email') return res.status(400).json({ error: 'type' });
    const id = (k) => { const v = String(b[k] == null ? '' : b[k]).trim(); return ID_RE.test(v) ? v : ''; };
    const gclid = id('gclid'), gbraid = id('gbraid'), wbraid = id('wbraid');
    const key = gclid || gbraid || wbraid;
    if (!key) return res.status(400).json({ error: 'click id' });
    const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
    if (limited(ip)) return res.status(429).json({ error: 'too many' });
    await ready;
    const r = await pool.query(
      `INSERT INTO ad_clicks (type, click_key, gclid, gbraid, wbraid, landing_page, page)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (type, click_key, day) DO NOTHING RETURNING id`,
      [type, key, gclid || null, gbraid || null, wbraid || null, pathOnly(b.landing_page) || null, pathOnly(b.side || b.page) || null]);
    res.json({ ok: true, saved: r.rowCount === 1 });
  }));

  // Rækkerne kommer først med i listen til Google Ads, når konverteringerne findes dér
  // (ukendte konverteringsnavne giver fejl i importen). Slås til af en admin.
  async function exportOn() { const r = await pgOne("SELECT value FROM app_settings WHERE key='gads_adclick_export'"); return !!(r && r.value === '1'); }
  app.get('/api/integrations/ad-click/status', auth, asyncRoute(async (req, res) => {
    if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Kun admin' });
    await ready;
    const rows = (await pool.query(`SELECT type, count(*)::int n, count(gclid)::int with_gclid, max(created_at) last FROM ad_clicks GROUP BY type ORDER BY type`)).rows;
    res.json({ export_on: await exportOn(), types: rows });
  }));
  app.put('/api/integrations/ad-click/export', auth, asyncRoute(async (req, res) => {
    if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Kun admin' });
    const on = req.body && req.body.on ? '1' : '0';
    await pool.query("INSERT INTO app_settings (key,value) VALUES ('gads_adclick_export',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [on]);
    res.json({ ok: true, export_on: on === '1' });
  }));

  // Rækker til Google Ads-listen: kun klik med gclid (listen har kun kolonnen "Google Click ID").
  async function exportRows() {
    if (!(await exportOn())) return [];
    await ready;
    return (await pool.query(`
      SELECT gclid, type,
             to_char(created_at AT TIME ZONE 'Europe/Copenhagen', 'YYYY-MM-DD HH24:MI:SS') AS t,
             to_char((created_at AT TIME ZONE 'Europe/Copenhagen') - (created_at AT TIME ZONE 'UTC'), 'HH24:MI') AS off
        FROM ad_clicks
       WHERE gclid IS NOT NULL AND created_at >= now() - interval '90 days'
       ORDER BY created_at`)).rows.map((r) => ({ gclid: r.gclid, name: r.type === 'phone' ? 'Telefonklik fra CRM' : 'Mailklik fra CRM', t: r.t, off: r.off }));
  }
  return { exportRows, ready };
};
