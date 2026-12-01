// v3.6.0 — FORSIDE 2.0 (Martin: "Byg C · Opgavekort med filter med toppen og
// backgrounds farve og søgefelt men med B Opgaveliste og kalender under").
// Ét kald samler alt det forsiden viser: dagens tal, "Venter på dig"-listen
// (opfølgninger, leverandørfakturaer, tilbud uden svar, nye leads, forfaldne
// fakturaer, sager over slutdato) og "I dag" fra dagsplanen. Hver kategori
// tages kun med, hvis brugeren har adgang til den side (samme panel-rettigheder
// som resten af programmet).
module.exports = function (app, d) {
  const { pool, pgOne, auth, asyncRoute, computeUserPanelPages } = d;
  const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  const firstLine = v => String(v == null ? '' : v).split('\n')[0].trim();

  app.get('/api/home', auth, asyncRoute(async (req, res) => {
    const u = await pgOne('SELECT id, name, role, active, is_finance_admin, panel_role_id FROM users WHERE id=$1', [req.user.id]);
    if (!u || !u.active) return res.status(403).json({ error: 'Ingen adgang' });
    const pages = u.role === 'admin' ? null : await computeUserPanelPages(u);
    const may = k => pages === null || pages.includes(k);
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
    const items = [];
    const q = (sql, p) => pool.query(sql, p).then(r => r.rows).catch(e => { console.error('Forside:', e.message); return []; });

    const [tasks, sup, quotes, leads, inv, late, cal, won, owed] = await Promise.all([
      (may('crmp_tasks') || may('crmp_leads') || may('crmp_sales')) ? q(`
        SELECT t.id, t.title, t.due_date, t.due_time, t.priority, t.entity_type, t.entity_id,
               COALESCE(l.name, o.name) AS entity_name, us.name AS assigned_name
          FROM crm_tasks t
          LEFT JOIN crm_leads l ON t.entity_type='lead' AND l.id=t.entity_id
          LEFT JOIN crm_opportunities o ON t.entity_type='opportunity' AND o.id=t.entity_id
          LEFT JOIN users us ON us.id=t.assigned_to
         WHERE COALESCE(t.done,0)=0 AND ((t.due_date IS NOT NULL AND t.due_date <= $1) OR t.priority=1)
         ORDER BY t.priority DESC NULLS LAST, t.due_date NULLS LAST LIMIT 12`, [today]) : [],
      may('finance') ? q(`SELECT COUNT(*)::int n, COUNT(*) FILTER (WHERE match_level=3)::int sure, COALESCE(SUM(amount_ex),0)::float sum FROM supplier_invoices WHERE status='pending'`) : [],
      may('quotes') ? q(`
        SELECT q.id, q.quote_number, COALESCE(NULLIF(q.quote_title,''), q.job_name) AS title, q.job_name, q.total::float total, q.updated_at
          FROM quotes q
         WHERE q.status='sent' AND q.updated_at IS NOT NULL
           AND q.updated_at::timestamptz < now() - interval '5 days' AND q.updated_at::timestamptz > now() - interval '45 days'
         ORDER BY q.total DESC NULLS LAST LIMIT 5`) : [],
      may('crmp_leads') ? q(`
        SELECT COUNT(*)::int n, MIN(l.created_at::timestamptz) oldest
          FROM crm_leads l JOIN crm_stages s ON s.id=l.stage_id
         WHERE COALESCE(s.is_won::int,0)=0 AND COALESCE(s.is_lost::int,0)=0
           AND s.position = (SELECT MIN(s2.position) FROM crm_stages s2 WHERE s2.pipeline_id=s.pipeline_id)`) : [],
      may('quotes') ? q(`
        SELECT COUNT(*)::int n, COALESCE(SUM(i.total - COALESCE((SELECT SUM(p.amount) FROM invoice_payments p WHERE p.invoice_id=i.id),0)),0)::float sum,
               MIN(i.due_date) oldest
          FROM invoices i WHERE i.status IN ('unpaid','partial') AND i.due_date IS NOT NULL AND i.due_date < $1`, [today]) : [],
      may('projects') ? q(`
        SELECT id, name, job_number, customer_deadline FROM projects
         WHERE status NOT IN ('done','faktureret','archived','ikke_udfoert','on_hold')
           AND (status='over_slutdato' OR (customer_deadline IS NOT NULL AND customer_deadline <> '' AND customer_deadline < $1))
         ORDER BY customer_deadline NULLS LAST LIMIT 4`, [today]) : [],
      may('plan') ? q(`
        SELECT b.start_time, b.task_id, u.name AS worker,
               COALESCE(jt.name, g.name) AS task, COALESCE(jt.job_name, g.job_name) AS job, COALESCE(g.project_id, NULL) AS project_id
          FROM planning_bookings b
          LEFT JOIN users u ON u.id=b.user_id
          LEFT JOIN jt_tasks jt ON jt.id=b.task_id
          LEFT JOIN gantt_tasks g ON g.id=b.task_id
         WHERE b.start_date <= $1 AND COALESCE(b.end_date, b.start_date) >= $1
           AND (b.done_dates IS NULL OR NOT (b.done_dates::text LIKE '%' || $1 || '%'))
         ORDER BY b.start_time NULLS LAST, job`, [today]) : [],
      may('quotes') ? q(`SELECT COALESCE(SUM(total),0)::float sum, COUNT(*)::int n FROM quotes
         WHERE status IN ('accepted','converted') AND signed_at IS NOT NULL AND signed_at <> '' AND left(signed_at,7) = left($1,7)`, [today]) : [],
      may('quotes') ? q(`SELECT COALESCE(SUM(i.total - COALESCE((SELECT SUM(p.amount) FROM invoice_payments p WHERE p.invoice_id=i.id),0)),0)::float sum
          FROM invoices i WHERE i.status IN ('unpaid','partial')`) : []
    ]);

    tasks.forEach(t => items.push({ cat: 'ring', key: 'task-' + t.id, title: t.entity_name || t.title || 'Opfølgning',
      sub: [clip(t.title, 90), t.due_date ? (t.due_date < today ? 'bagud' : t.due_date === today ? 'i dag' : '') : ''].filter(Boolean).join(' · '),
      flag: +t.priority === 1 ? 'Høj prioritet' : (t.due_date && t.due_date < today ? 'Bagud' : null),
      action: { type: 'crmp', entity: t.entity_type, id: t.entity_id }, button: 'Åbn' }));
    if (sup[0] && sup[0].n) items.push({ cat: 'godkend', key: 'supinv', title: `${sup[0].n} leverandørfaktura${sup[0].n === 1 ? '' : 'er'} venter`,
      sub: sup[0].sure ? `${sup[0].sure} med sikkert sagsmatch` : 'Vælg sag eller drift', action: { type: 'page', page: 'supinv' }, button: 'Godkend' });
    quotes.forEach(x => items.push({ cat: 'folgop', key: 'quote-' + x.id, title: `Tilbud til ${clip(x.job_name || x.title, 60)}`,
      sub: [x.total ? Math.round(x.total).toLocaleString('da-DK') + ' kr' : '', 'sendt for ' + Math.max(1, Math.round((Date.now() - new Date(x.updated_at)) / 86400000)) + ' dage siden · intet svar'].filter(Boolean).join(' · '),
      action: { type: 'quote', id: x.id }, button: 'Følg op' }));
    if (leads[0] && leads[0].n) {
      const h = leads[0].oldest ? Math.round((Date.now() - new Date(leads[0].oldest)) / 3600000) : null;
      items.push({ cat: 'leads', key: 'leads', title: `${leads[0].n} ny${leads[0].n === 1 ? 't lead' : 'e leads'} uden kontakt`,
        sub: h != null ? 'Ældste: ' + (h >= 48 ? Math.round(h / 24) + ' dage' : h + ' timer') : '', flag: h != null && h > 24 ? 'Over 24 timer' : null,
        action: { type: 'page', page: 'crmp/leads' }, button: 'Se leads' });
    }
    if (inv[0] && inv[0].n) items.push({ cat: 'penge', key: 'overdue', title: `${inv[0].n} forfaldn${inv[0].n === 1 ? 'en faktura' : 'e fakturaer'}`,
      sub: Math.round(inv[0].sum).toLocaleString('da-DK') + ' kr udestående', action: { type: 'page', page: 'qz-invoices' }, button: 'Rykker' });
    late.forEach(p => items.push({ cat: 'sager', key: 'proj-' + p.id, title: `${p.name} er over slutdato`,
      sub: [p.job_number, p.customer_deadline ? 'slutdato ' + p.customer_deadline.split('-').reverse().join('.') : ''].filter(Boolean).join(' · '),
      action: { type: 'project', id: p.id }, button: 'Åbn sag' }));

    // I dag: samlet pr. kunde/sag
    const byJob = new Map();
    cal.forEach(b => {
      const k = (b.job || b.task_id);
      if (!byJob.has(k)) byJob.set(k, { job: b.job || 'Opgave', task: clip(firstLine(b.task), 70), time: b.start_time || null, workers: [], visit: String(b.task_id).startsWith('visit-'), project_id: b.project_id || null });
      const e = byJob.get(k); if (b.worker && !e.workers.includes(b.worker)) e.workers.push(b.worker);
      if (b.start_time && (!e.time || b.start_time < e.time)) e.time = b.start_time;
    });
    const todayList = [...byJob.values()].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));

    res.json({
      name: u.name, today,
      stats: { waiting: items.length, visits: todayList.filter(x => x.visit).length, jobs_today: todayList.filter(x => !x.visit).length },
      kpi: { won_month: won[0] ? won[0].sum : null, won_count: won[0] ? won[0].n : null, owed: owed[0] ? owed[0].sum : null },
      items, today_list: todayList.slice(0, 14), today_more: Math.max(0, todayList.length - 14)
    });
  }));
};
