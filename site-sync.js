// ══════════════════════════════════════════════════════════════════════════
// v3.22.0 — HANDLEN ER KILDEN TIL ADRESSE OG KONTAKT (Martin, dec. 2026)
//
// "Kundekort hvor den har adresse og kontakt informationer. Her kan den have
//  flere. Så oprettes der et lead med den adresse og det lead konverteres til
//  handel — her danner handelen oplysninger for resten af processerne."
//
// Problemet før: adressen lå kopieret mange steder (kunde, kontakt, projekt,
// opgaver i pool/plan/kapacitet/testplan, tilbud, faktura, kundebesøg) og
// blev kun delvist synket. En kunde med flere handler på forskellige adresser
// fik desuden ALLE sine sager overskrevet når kundekortet blev rettet.
//
// Nu: hver handel (crm_opportunities) har sine egne site_address/site_phone/
// site_email. Tomt felt = brug handlens kontaktperson (crm_contacts), så kunden.
// Alt der hører under handlen følger den automatisk:
//   handel → tilbud → projekt → sagens opgaver (jt_tasks = pool/plan/kapacitet,
//   gantt_tasks = Gantt/testplan) → ikke-udfyldte kundebesøg → ikke-sendte fakturaer
// Retter man adressen NEDE i kæden (på projektet, en opgave, booking-panelet
// eller tilbuddet), skrives den op på handlen og spredes derfra — så der kun
// findes ÉN sandhed pr. handel.
// ══════════════════════════════════════════════════════════════════════════
module.exports = function createSiteSync(ctx) {
  const { pool, pgOne, nowTextSQL } = ctx;
  const KEYS = ['address', 'phone', 'email'];
  const clean = v => { const s = v == null ? '' : String(v).trim(); return s || null; };

  // Sammenligning af adresser uden at snuble over formatering
  // ("Artillerivej 114, st. th., København" == "artillerivej 114 st th 2300 københavn, denmark")
  function streetKey(a) {
    const s = String(a || '').toLowerCase().replace(/,?\s*(denmark|danmark)\s*$/, '').replace(/[^a-z0-9æøåé]+/g, ' ').trim();
    const m = s.match(/^(\D+?)\s*(\d+\s?[a-z]?)\b/);
    return m ? (m[1].replace(/\s+/g, ' ').trim() + ' ' + m[2].replace(/\s/g, '')) : s;
  }
  function sameAddress(a, b) { return streetKey(a) === streetKey(b); }
  function sameVal(kind, a, b) {
    if (kind === 'address') return sameAddress(a, b);
    const n = v => String(v || '').toLowerCase().replace(kind === 'phone' ? /[^0-9]/g : /\s+/g, '').replace(/^45(\d{8})$/, '$1');
    return n(a) === n(b);
  }

  async function oppSite(oppId) {
    const o = await pgOne(`
      SELECT o.id, o.site_address, o.site_phone, o.site_email, o.contact_id,
             c.address AS c_address, c.phone AS c_phone, c.email AS c_email,
             cu.address AS cu_address, cu.phone AS cu_phone, cu.email AS cu_email
      FROM crm_opportunities o
      LEFT JOIN crm_contacts c ON c.id = o.contact_id
      LEFT JOIN customers cu ON cu.id = c.customer_id
      WHERE o.id = $1`, [oppId]);
    if (!o) return null;
    const out = {};
    KEYS.forEach(k => { out[k] = clean(o['site_' + k]) || clean(o['c_' + k]) || clean(o['cu_' + k]); });
    return out;
  }

  async function oppProjectIds(oppId) {
    const r = await pool.query(`
      SELECT id FROM projects
      WHERE opportunity_id = $1
         OR quote_id IN (SELECT id FROM quotes WHERE crm_opportunity_id = $1)
         OR id IN (SELECT project_id FROM quotes WHERE crm_opportunity_id = $1 AND project_id IS NOT NULL)`, [oppId]);
    return r.rows.map(x => x.id);
  }

  async function oppForProject(projectId) {
    const r = await pgOne(`
      SELECT COALESCE(
        p.opportunity_id,
        (SELECT q.crm_opportunity_id FROM quotes q WHERE (q.id = p.quote_id OR q.project_id = p.id) AND q.crm_opportunity_id IS NOT NULL ORDER BY (q.id = p.quote_id) DESC, q.id LIMIT 1),
        (SELECT l.converted_opportunity_id FROM quotes q JOIN crm_leads l ON l.id = q.crm_lead_id WHERE (q.id = p.quote_id OR q.project_id = p.id) AND l.converted_opportunity_id IS NOT NULL ORDER BY q.id LIMIT 1)
      ) AS opp FROM projects p WHERE p.id = $1`, [projectId]);
    return r && r.opp ? Number(r.opp) : null;
  }

  async function syncProjectToTasks(projectId) {
    const p = await pgOne('SELECT id, name, customer_address, customer_phone, customer_email FROM projects WHERE id=$1', [projectId]);
    if (!p) return;
    // Ændres adressen, nulstilles koordinaterne så vejr/kort/rute geokoder den nye adresse.
    await pool.query(`UPDATE jt_tasks SET job_name=$1,
        job_lat = CASE WHEN job_address IS DISTINCT FROM $2 THEN NULL ELSE job_lat END,
        job_lng = CASE WHEN job_address IS DISTINCT FROM $2 THEN NULL ELSE job_lng END,
        job_address=$2, customer_phone=$3, customer_email=$4
      WHERE project_id=$5`, [p.name, p.customer_address || null, p.customer_phone || null, p.customer_email || null, p.id]);
    await pool.query('UPDATE gantt_tasks SET job_name=$1, job_address=$2, job_phone=$3, job_email=$4 WHERE project_id=$5', [p.name, p.customer_address || null, p.customer_phone || null, p.customer_email || null, p.id]);
    await pool.query(`UPDATE customer_visits SET address=COALESCE($1,address), phone=COALESCE($2,phone), email=COALESCE($3,email), updated_at=${nowTextSQL()}
      WHERE submitted_at IS NULL AND task_id IN (SELECT id FROM jt_tasks WHERE project_id=$4)`, [p.customer_address || null, p.customer_phone || null, p.customer_email || null, p.id]);
  }

  // Spreder handlens adresse/telefon/mail ud på alt der hører til handlen.
  async function cascadeOpp(oppId) {
    if (!oppId) return;
    const s = await oppSite(oppId);
    if (!s) return;
    const a = s.address, ph = s.phone, em = s.email;
    await pool.query(`UPDATE quotes SET customer_address=COALESCE($2,customer_address), customer_phone=COALESCE($3,customer_phone), customer_email=COALESCE($4,customer_email) WHERE crm_opportunity_id=$1`, [oppId, a, ph, em]);
    const pids = await oppProjectIds(oppId);
    await pool.query(`UPDATE invoices SET customer_address=COALESCE($2,customer_address), customer_phone=COALESCE($3,customer_phone), customer_email=COALESCE($4,customer_email)
      WHERE sent_at IS NULL AND (crm_opportunity_id=$1 OR project_id = ANY($5::int[]))`, [oppId, a, ph, em, pids]);
    for (const pid of pids) {
      // v3.31.8 — sager med egen adresse (address_own) beholder den.
      await pool.query(`UPDATE projects SET customer_address=CASE WHEN COALESCE(address_own,FALSE) THEN customer_address ELSE COALESCE($2,customer_address) END, customer_phone=COALESCE($3,customer_phone), customer_email=COALESCE($4,customer_email),
          opportunity_id=COALESCE(opportunity_id,$5), updated_at=${nowTextSQL()}
        WHERE id=$1 AND status NOT IN ('archived','ikke_udfoert')`, [pid, a, ph, em, oppId]);
      await syncProjectToTasks(pid);
    }
    // Kundebesøg/opgaver der er booket direkte på handlen (før der er et projekt)
    await pool.query(`UPDATE jt_tasks SET
        job_lat = CASE WHEN $2::text IS NOT NULL AND job_address IS DISTINCT FROM $2 THEN NULL ELSE job_lat END,
        job_lng = CASE WHEN $2::text IS NOT NULL AND job_address IS DISTINCT FROM $2 THEN NULL ELSE job_lng END,
        job_address=COALESCE($2,job_address), customer_phone=COALESCE($3,customer_phone), customer_email=COALESCE($4,customer_email)
      WHERE opportunity_id=$1 AND project_id IS NULL`, [oppId, a, ph, em]);
    await pool.query(`UPDATE customer_visits SET address=COALESCE($2,address), phone=COALESCE($3,phone), email=COALESCE($4,email), updated_at=${nowTextSQL()}
      WHERE submitted_at IS NULL AND (opportunity_id=$1 OR quote_id IN (SELECT id FROM quotes WHERE crm_opportunity_id=$1))`, [oppId, a, ph, em]);
  }

  // Sæt handlens felter direkte (fra handlens eget panel) og spred dem.
  async function setOppSite(oppId, fields) {
    const sets = [], vals = [oppId];
    KEYS.forEach(k => { if (fields[k] !== undefined) { vals.push(clean(fields[k])); sets.push('site_' + k + '=$' + vals.length); } });
    if (sets.length) await pool.query(`UPDATE crm_opportunities SET ${sets.join(', ')}, updated_at=${nowTextSQL()} WHERE id=$1`, vals);
    await cascadeOpp(oppId);
  }

  // Rettet NEDE i kæden (projekt/opgave/tilbud/booking) → op på handlen → ud igen.
  // Returnerer handlens id, eller null hvis der ikke er nogen handel (kalderen
  // klarer så selv det lokale, som før).
  async function setFromBelow({ projectId, oppId, quoteId }, fields) {
    if (!oppId && quoteId) { const q = await pgOne('SELECT crm_opportunity_id, project_id FROM quotes WHERE id=$1', [quoteId]); oppId = q && q.crm_opportunity_id; if (!oppId && q && q.project_id) projectId = q.project_id; }
    if (!oppId && projectId) oppId = await oppForProject(projectId);
    if (!oppId) return null;
    const f = {};
    KEYS.forEach(k => { if (fields[k] !== undefined && clean(fields[k])) f[k] = fields[k]; });
    if (!Object.keys(f).length) return oppId;
    await setOppSite(oppId, f);
    return oppId;
  }

  // Kontaktperson/kunde rettet: handler der fulgte den GAMLE værdi (eller ingen
  // egen værdi har) følger med. Handler med deres egen, anden adresse røres ikke.
  async function afterContactChange(contactId, before, after) {
    if (!contactId) return;
    const opps = (await pool.query('SELECT id, site_address, site_phone, site_email FROM crm_opportunities WHERE contact_id=$1', [contactId])).rows;
    for (const o of opps) {
      const sets = [], vals = [o.id];
      KEYS.forEach(k => {
        if (after[k] === undefined) return;
        const cur = clean(o['site_' + k]);
        if (cur && before && sameVal(k, cur, before[k]) && !sameVal(k, cur, after[k])) { vals.push(clean(after[k])); sets.push('site_' + k + '=$' + vals.length); }
      });
      if (sets.length) await pool.query(`UPDATE crm_opportunities SET ${sets.join(', ')} WHERE id=$1`, vals);
      await cascadeOpp(o.id);
    }
  }
  async function afterCustomerChange(customerId, before, after) {
    const opps = (await pool.query(`SELECT o.id, o.site_address, o.site_phone, o.site_email FROM crm_opportunities o JOIN crm_contacts c ON c.id=o.contact_id WHERE c.customer_id=$1`, [customerId])).rows;
    for (const o of opps) {
      const sets = [], vals = [o.id];
      KEYS.forEach(k => {
        if (after[k] === undefined) return;
        const cur = clean(o['site_' + k]);
        if (cur && before && sameVal(k, cur, before[k]) && !sameVal(k, cur, after[k])) { vals.push(clean(after[k])); sets.push('site_' + k + '=$' + vals.length); }
      });
      if (sets.length) { await pool.query(`UPDATE crm_opportunities SET ${sets.join(', ')} WHERE id=$1`, vals); await cascadeOpp(o.id); }
    }
    return opps.map(o => o.id);
  }

  // Engangs-migrering: projekter kobles til deres handel, og handlen får den
  // adresse projektet bruger i dag (så intet flytter sig af sig selv). Telefon
  // og mail lades tomme = følger kontaktpersonen.
  async function backfill() {
    await pool.query(`UPDATE projects p SET opportunity_id = q.crm_opportunity_id FROM quotes q
      WHERE p.opportunity_id IS NULL AND q.crm_opportunity_id IS NOT NULL AND (q.id = p.quote_id OR q.project_id = p.id)`);
    await pool.query(`UPDATE projects p SET opportunity_id = l.converted_opportunity_id FROM quotes q JOIN crm_leads l ON l.id=q.crm_lead_id
      WHERE p.opportunity_id IS NULL AND l.converted_opportunity_id IS NOT NULL AND (q.id = p.quote_id OR q.project_id = p.id)`);
    await pool.query(`UPDATE crm_opportunities o SET site_address = x.addr FROM (
        SELECT DISTINCT ON (opportunity_id) opportunity_id, customer_address AS addr FROM projects
        WHERE opportunity_id IS NOT NULL AND COALESCE(TRIM(customer_address),'') <> '' AND status NOT IN ('archived','ikke_udfoert')
        ORDER BY opportunity_id, id DESC) x
      WHERE o.id = x.opportunity_id AND o.site_address IS NULL`);
    for (const k of ['phone', 'email']) {
      await pool.query(`UPDATE crm_opportunities o SET site_${k} = x.v FROM (
          SELECT DISTINCT ON (opportunity_id) opportunity_id, customer_${k} AS v FROM projects
          WHERE opportunity_id IS NOT NULL AND COALESCE(TRIM(customer_${k}),'') <> '' AND status NOT IN ('archived','ikke_udfoert')
          ORDER BY opportunity_id, id DESC) x
        WHERE o.id = x.opportunity_id AND o.site_${k} IS NULL`);
    }
    await pool.query(`UPDATE crm_opportunities o SET site_address = c.address FROM crm_contacts c
      WHERE c.id = o.contact_id AND o.site_address IS NULL AND COALESCE(TRIM(c.address),'') <> ''`);
  }

  // v3.23.0 (Martin: "Den skal bare selv udfylde dette med den standard
  // information der er i kundens kontaktkort, men hvis vi manuelt retter det
  // til skal den pr. handel og alt tilkoblet bruge den adresse"): tomme felter
  // på handlen udfyldes med kontaktkortets (ellers kundens) oplysninger og
  // gemmes. Rettes kontaktkortet senere, følger handlen kun med, hvis feltet
  // stadig er lig den gamle værdi (afterContactChange) — en manuel rettelse på
  // handlen bliver altså stående.
  async function fillDefaults(oppId) {
    const ids = [];
    for (const k of KEYS) {
      const r = await pool.query(`UPDATE crm_opportunities o SET site_${k} = COALESCE(NULLIF(TRIM(c.${k}),''), NULLIF(TRIM(cu.${k}),''))
        FROM crm_contacts c LEFT JOIN customers cu ON cu.id = c.customer_id
        WHERE c.id = o.contact_id AND COALESCE(TRIM(o.site_${k}),'') = ''
          AND COALESCE(NULLIF(TRIM(c.${k}),''), NULLIF(TRIM(cu.${k}),'')) IS NOT NULL
          ${oppId ? 'AND o.id = $1' : ''} RETURNING o.id`, oppId ? [oppId] : []);
      r.rows.forEach(x => { if (!ids.includes(x.id)) ids.push(x.id); });
    }
    return ids;
  }

  // Adresse-tjek: aktive sager hvor handlens adresse, projektets, opgavernes,
  // kontaktpersonens eller kundens adresse ikke peger på samme sted.
  async function mismatches() {
    const rows = (await pool.query(`
      SELECT p.id AS project_id, p.name, p.job_number, p.status, p.customer_address AS project_address, p.opportunity_id,
             o.name AS opp_name, o.site_address,
             c.address AS contact_address, cu.address AS customer_address, cu.id AS customer_id,
             (SELECT COUNT(*) FROM crm_opportunities o2 JOIN crm_contacts c2 ON c2.id=o2.contact_id WHERE c2.customer_id=cu.id) AS opp_count,
             (SELECT array_agg(DISTINCT t.job_address) FROM jt_tasks t WHERE t.project_id=p.id AND COALESCE(TRIM(t.job_address),'')<>'') AS task_addresses,
             (SELECT MAX(b.end_date) FROM planning_bookings b JOIN jt_tasks t ON t.id=b.task_id WHERE t.project_id=p.id) AS last_booking
      FROM projects p
      JOIN crm_opportunities o ON o.id = p.opportunity_id
      LEFT JOIN crm_contacts c ON c.id = o.contact_id
      LEFT JOIN customers cu ON cu.id = c.customer_id
      WHERE p.status NOT IN ('archived','ikke_udfoert','done')
      ORDER BY p.id DESC`)).rows;
    const today = new Date().toISOString().slice(0, 10);
    let dismissed = {};
    try { const d = await pgOne("SELECT value FROM app_settings WHERE key='site_check_dismissed'"); dismissed = d ? JSON.parse(d.value) || {} : {}; } catch (_) {}
    const out = [];
    for (const r of rows) {
      if (r.status === 'faktureret' && !(r.last_booking && String(r.last_booking).slice(0, 10) >= today)) continue;
      const cands = [];
      const add = (src, v) => { if (!clean(v)) return; if (!cands.some(c => sameAddress(c.address, v))) cands.push({ address: String(v).trim(), sources: [src] }); else cands.find(c => sameAddress(c.address, v)).sources.push(src); };
      add('handel', r.site_address); add('projekt', r.project_address);
      (r.task_addresses || []).forEach(a => add('opgaver', a));
      // Kontakt/kunde tælles kun med når kunden har ÉN handel — har kunden flere
      // handler, må de gerne ligge på andre adresser end kundekortet.
      if (Number(r.opp_count || 0) <= 1) { add('kontakt', r.contact_address); add('kunde', r.customer_address); }
      const sig = cands.map(c => streetKey(c.address)).sort().join('|');
      if (cands.length > 1 && dismissed[r.project_id] !== sig) out.push({ project_id: r.project_id, opportunity_id: r.opportunity_id, customer_id: r.customer_id, name: r.name, job_number: r.job_number, candidates: cands, sig });
    }
    return out;
  }

  async function dismiss(projectId, sig) {
    let d = {};
    try { const r = await pgOne("SELECT value FROM app_settings WHERE key='site_check_dismissed'"); d = r ? JSON.parse(r.value) || {} : {}; } catch (_) {}
    d[projectId] = sig;
    await pool.query("INSERT INTO app_settings (key, value) VALUES ('site_check_dismissed', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(d)]);
  }
  return { dismiss, fillDefaults, oppSite, cascadeOpp, setOppSite, setFromBelow, oppForProject, afterContactChange, afterCustomerChange, backfill, mismatches, sameAddress, syncProjectToTasks };
};
