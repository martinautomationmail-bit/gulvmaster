// v3.45.0 — Projektleder på hvert projekt ("line of command").
// Martin: hvert projekt har én projektleder (Martin eller Sophien), og Ahmed er
// altid teknisk ansvarlig. Vælges i en popup, når et projekt er oprettet.
// Medarbejderen ser begge med billede på sagen, og kunden ser projektlederen
// med telefon og arbejdstider på sin side.
//
// Tabeller: projects.pm_user_id (+ pm_set_at/pm_set_by) og pm_people
// (hvem der kan være projektleder, hvem der er teknisk ansvarlig, titel og arbejdstider).
'use strict';

module.exports = function (app, d) {
  const { pool, pgOne, auth, asyncRoute, computeUserPanelPages } = d;
  const CLOSED = ['faktureret', 'done', 'ikke_udfoert'];

  const ready = (async () => {
    await pool.query(`ALTER TABLE projects ADD COLUMN IF NOT EXISTS pm_user_id INTEGER`);
    await pool.query(`ALTER TABLE projects ADD COLUMN IF NOT EXISTS pm_set_at TIMESTAMPTZ`);
    await pool.query(`ALTER TABLE projects ADD COLUMN IF NOT EXISTS pm_set_by INTEGER`);
    await pool.query(`CREATE TABLE IF NOT EXISTS pm_people (
      user_id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,            -- 'manager' (kan vælges som projektleder) eller 'tech' (teknisk ansvarlig, altid med)
      title TEXT,
      hours TEXT,
      sort INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT now()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS pm_meta (id INTEGER PRIMARY KEY, since_id INTEGER NOT NULL DEFAULT 0)`);
    // "since_id" = højeste projekt-id, da funktionen blev slået til. Kun projekter oprettet derefter giver popup;
    // de ældre får projektleder fra oversigten, så der ikke kommer 27 popups på én gang.
    await pool.query(`INSERT INTO pm_meta (id, since_id) SELECT 1, COALESCE(max(id),0) FROM projects ON CONFLICT (id) DO NOTHING`);
    const n = await pgOne('SELECT count(*)::int n FROM pm_people');
    if (!n.n) {
      // Første opstart: Martin (ejerens primære login) og Sophien kan vælges, Ahmed er teknisk ansvarlig.
      const pick = async (sql) => (await pgOne(sql).catch(() => null));
      const martin = await pick(`SELECT id FROM users WHERE active=1 AND role='admin' AND lower(name) LIKE 'martin%' ORDER BY id LIMIT 1`);
      const sophien = await pick(`SELECT id FROM users WHERE active=1 AND lower(name) LIKE 'sophien%' ORDER BY id LIMIT 1`);
      const ahmed = await pick(`SELECT id FROM users WHERE active=1 AND lower(name) LIKE 'ahmed%' ORDER BY id LIMIT 1`);
      if (martin) await pool.query(`INSERT INTO pm_people (user_id,kind,title,sort) VALUES ($1,'manager','Direktør',1) ON CONFLICT DO NOTHING`, [martin.id]);
      if (sophien) await pool.query(`INSERT INTO pm_people (user_id,kind,title,sort) VALUES ($1,'manager','Projektleder og kunderådgiver',2) ON CONFLICT DO NOTHING`, [sophien.id]);
      if (ahmed) await pool.query(`INSERT INTO pm_people (user_id,kind,title,sort) VALUES ($1,'tech','Teknisk ansvarlig',3) ON CONFLICT DO NOTHING`, [ahmed.id]);
    }
    // v3.45.2 — akutnummer (uden for arbejdstid) og figur-billederne fra hjemmesiden som ansigter.
    await pool.query(`INSERT INTO app_settings (key,value) VALUES ('pm_emergency_phone','20 11 91 10') ON CONFLICT (key) DO NOTHING`);
    const seeded = await pgOne(`SELECT value FROM app_settings WHERE key='pm_avatars_seeded'`);
    if (!seeded) {
      for (const [first, file] of [['martin', '/team/martin.jpg'], ['ahmed', '/team/ahmed.jpg']]) {
        await pool.query(`UPDATE users SET avatar_url=$1 WHERE avatar_url IS NULL AND id IN (SELECT user_id FROM pm_people) AND lower(name) LIKE $2`, [file, first + '%']);
      }
      await pool.query(`INSERT INTO app_settings (key,value) VALUES ('pm_avatars_seeded','1') ON CONFLICT (key) DO NOTHING`);
    }
    // v3.46.4 — resten af figur-billederne fra hjemmesiden (Om os) på de medarbejdere, der har et.
    const seeded2 = await pgOne(`SELECT value FROM app_settings WHERE key='pm_avatars_seeded2'`);
    if (!seeded2) {
      for (const [id, like, file] of [[7, 'sarah%', 'sarah'], [3, 'adrian%', 'adrian'], [21, 'mihalo%', 'milo'], [6, 'martin rinik%', 'rinik'], [228, 'kelvin%', 'kelvin'], [1381, 'joris%', 'joris'], [11, 'mohammed%', 'mohammed'], [5, 'rafal%', 'rafal'], [1383, 'martin b%', 'martin']]) {
        await pool.query(`UPDATE users SET avatar_url=$1 WHERE avatar_url IS NULL AND id=$2 AND lower(name) LIKE $3`, ['/team/' + file + '.jpg', id, like]);
      }
      await pool.query(`INSERT INTO app_settings (key,value) VALUES ('pm_avatars_seeded2','1') ON CONFLICT (key) DO NOTHING`);
    }
  })().catch((e) => console.error('pm: opsætning fejlede:', e.message));
  async function emergency() {
    const r = await pgOne(`SELECT value FROM app_settings WHERE key='pm_emergency_phone'`).catch(() => null);
    return (r && r.value) || '';
  }

  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const initials = (u) => (u.initials || String(u.name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('')).toUpperCase();
  const person = (r) => r && ({
    id: r.id, name: r.name, first: firstName(r.name), initials: initials(r), color: r.color || '#003509',
    avatar: r.avatar_url || null, phone: r.phone || '', title: r.title || '', hours: r.hours || '', kind: r.kind
  });

  async function people() {
    await ready;
    const rows = (await pool.query(`SELECT u.id,u.name,u.initials,u.color,u.avatar_url,u.phone,pp.kind,pp.title,pp.hours
      FROM pm_people pp JOIN users u ON u.id=pp.user_id WHERE u.active=1 ORDER BY pp.sort,u.id`)).rows.map(person);
    return { managers: rows.filter((p) => p.kind === 'manager'), tech: rows.find((p) => p.kind === 'tech') || null };
  }

  // Må brugeren vælge projektleder? Admin, en af projektlederne selv, eller en med adgang til Projekter.
  async function canManage(userId) {
    const u = await pgOne('SELECT id, role, active, is_finance_admin, panel_role_id FROM users WHERE id=$1', [userId]);
    if (!u || !u.active) return false;
    if (u.role === 'admin') return true;
    const pp = await pgOne(`SELECT 1 ok FROM pm_people WHERE user_id=$1 AND kind='manager'`, [userId]);
    if (pp) return true;
    const pages = await computeUserPanelPages(u).catch(() => []);
    return pages.includes('projects');
  }
  const manageOnly = asyncRoute(async (req, res, next) => {
    if (!(await canManage(req.user.id))) return res.status(403).json({ error: 'Ingen adgang' });
    next();
  });

  // Oversigt: personerne, alle åbne projekter med projektleder, og de nye der mangler en.
  app.get('/api/pm/overview', auth, manageOnly, asyncRoute(async (req, res) => {
    const P = await people();
    const meta = await pgOne('SELECT since_id FROM pm_meta WHERE id=1');
    const rows = (await pool.query(`
      SELECT p.id,p.name,p.job_number,p.status,p.project_type,p.customer_address,p.start_date,p.customer_deadline,p.created_at,p.pm_user_id,
             c.name AS customer_name,
             (p.pm_user_id IS NULL AND p.id > $2) AS is_new
        FROM projects p LEFT JOIN customers c ON c.id=p.customer_id
       WHERE NOT (COALESCE(p.status,'') = ANY($1))
       ORDER BY p.created_at DESC`, [CLOSED, meta.since_id])).rows;
    const counts = {};
    rows.forEach((r) => { if (r.pm_user_id) counts[r.pm_user_id] = (counts[r.pm_user_id] || 0) + 1; });
    P.managers.forEach((m) => { m.count = counts[m.id] || 0; });
    const stages = (await pool.query(`SELECT key,label FROM project_stages ORDER BY position`).catch(() => ({ rows: [] }))).rows;
    res.json({ managers: P.managers, tech: P.tech, emergency: await emergency(), projects: rows, pending: rows.filter((r) => r.is_new).map((r) => r.id), stages });
  }));

  app.put('/api/pm/projects/:id', auth, manageOnly, asyncRoute(async (req, res) => {
    const id = Number(req.params.id), uid = req.body && req.body.pm_user_id ? Number(req.body.pm_user_id) : null;
    if (uid) {
      const ok = await pgOne(`SELECT 1 ok FROM pm_people pp JOIN users u ON u.id=pp.user_id WHERE pp.user_id=$1 AND pp.kind='manager' AND u.active=1`, [uid]);
      if (!ok) return res.status(400).json({ error: 'Den person kan ikke vælges som projektleder' });
    }
    const r = await pool.query(`UPDATE projects SET pm_user_id=$1, pm_set_at=now(), pm_set_by=$2 WHERE id=$3`, [uid, req.user.id, id]);
    if (!r.rowCount) return res.status(404).json({ error: 'Projektet findes ikke' });
    res.json({ ok: true });
  }));

  // Titel, telefon og arbejdstider pr. person (vises for medarbejdere og kunder).
  app.put('/api/pm/people/:userId', auth, manageOnly, asyncRoute(async (req, res) => {
    const b = req.body || {}, cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
    const r = await pool.query(`UPDATE pm_people SET title=$1, hours=$2 WHERE user_id=$3`, [cut(b.title, 80) || null, cut(b.hours, 120) || null, Number(req.params.userId)]);
    if (!r.rowCount) return res.status(404).json({ error: 'Personen findes ikke i listen' });
    if (b.phone !== undefined) await pool.query('UPDATE users SET phone=$1 WHERE id=$2', [cut(b.phone, 30) || null, Number(req.params.userId)]);
    res.json({ ok: true });
  }));

  app.put('/api/pm/emergency', auth, manageOnly, asyncRoute(async (req, res) => {
    const v = String((req.body && req.body.phone) || '').trim().slice(0, 30);
    await pool.query(`INSERT INTO app_settings (key,value) VALUES ('pm_emergency_phone',$1) ON CONFLICT (key) DO UPDATE SET value=$1`, [v]);
    res.json({ ok: true });
  }));

  // Til medarbejderens side: hvem leder disse projekter? Alle indloggede må se det.
  app.get('/api/pm/people', auth, asyncRoute(async (req, res) => {
    const ids = String(req.query.ids || '').split(',').map(Number).filter((x) => Number.isInteger(x) && x > 0).slice(0, 200);
    const P = await people();
    const out = {};
    if (ids.length) {
      const rows = (await pool.query('SELECT id, pm_user_id FROM projects WHERE id = ANY($1)', [ids])).rows;
      rows.forEach((r) => { out[r.id] = { pm: P.managers.find((m) => m.id === r.pm_user_id) || null }; });
    }
    res.json({ tech: P.tech, emergency: await emergency(), projects: out });
  }));

  // Til kundesiden: projektets projektleder (eller null, så den hidtidige kontaktperson bruges).
  async function managerForProject(projectId) {
    if (!projectId) return null;
    await ready;
    const r = await pgOne(`SELECT u.id,u.name,u.initials,u.color,u.avatar_url,u.phone,u.email,pp.kind,pp.title,pp.hours
      FROM projects p JOIN pm_people pp ON pp.user_id=p.pm_user_id AND pp.kind='manager' JOIN users u ON u.id=pp.user_id
      WHERE p.id=$1 AND u.active=1`, [projectId]).catch(() => null);
    return r ? Object.assign(person(r), { email: r.email || '', emergency: await emergency() }) : null;
  }

  return { ready, people, managerForProject };
};
