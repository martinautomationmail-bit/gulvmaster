// v3.49.0 — Prisforespørgsel til underleverandører fra et tilbud.
// Martin (29. dec. 2026): vælg underleverandører, vælg hvilke linjer de skal se,
// UDEN priser og uden kundens navn/telefon. De svarer online med en samlet pris
// eller en pris pr. del. Billeder kan lægges ved. Standardmail med krav og
// oprydning, og vilkår som accepteres ved at afgive pris (ingen underskrift).
//
// Egne tabeller (subreq*), så den gamle token-RFQ (quote_requests) ikke røres.
// VIGTIGT: den offentlige side og mailen må aldrig vise salgs-/kostpriser,
// kundens navn, telefon eller mail. Kun "sted" (postnummer og by som standard).
'use strict';

module.exports = function (app, d) {
  const { pool, pgOne, auth, panelAccess, asyncRoute, sendMailUniversal, mailIsConfigured, getCompanyInfo,
    escPublic: esc, publicUrl, notFoundPage, customerFilesList, crypto } = d;

  const DEF = {
    subject: 'Prisforespørgsel: [opgave], [sted]',
    intro: 'Vi vil gerne have din pris på en opgave i [sted]. Du kan se opgaven, billeder og give din pris via linket herunder.',
    requirements: [
      'Gulve, inventar, trapper og fællesarealer afdækkes, før arbejdet begynder.',
      'Arbejdsstedet ryddes hver dag og afleveres rengjort.',
      'Eget affald og overskydende materialer tages med, uden ekstra betaling.',
      'Billeder før, under og efter arbejdet sendes til os, altid før noget dækkes til.',
      'Ændringer og ekstraarbejde aftales skriftligt med os, før de udføres.',
      'Al kontakt med kunden om pris, tid og ændringer går gennem os.',
      'Gyldig erhvervsansvarsforsikring og overholdelse af arbejdsmiljøreglerne.'
    ].join('\n'),
    terms: [
      'Vilkårene gælder mellem Gulv Master Enterprise ApS (hovedentreprenøren) og den virksomhed, der afgiver tilbud (underentreprenøren).',
      '1. Accept ved afgivelse af tilbud\nNår underentreprenøren afgiver en pris på en forespørgsel, accepterer underentreprenøren disse vilkår. Vilkårene gælder for opgaven, hvis hovedentreprenøren skriftligt accepterer tilbuddet. Der kræves ingen underskrift. Hovedentreprenøren gemmer tidspunkt, afsender og den version af vilkårene, der blev vist.',
      '2. Tilbud og pris\nTilbuddet er en fast pris ekskl. moms for den beskrevne opgave, medmindre andet står i tilbuddet. Prisen dækker arbejdsløn, værktøj, kørsel, parkering, afdækning, oprydning og bortskaffelse af eget affald. Materialer er kun med, hvis det står i forespørgslen. Forbehold skal stå i tilbuddet for at gælde. Tilbuddet er bindende i 30 dage.',
      '3. Lovgivning og faglig kvalitet\nAlt arbejde udføres håndværksmæssigt korrekt og efter gældende dansk lovgivning, bygningsreglementet, relevante faglige anvisninger, producenternes monteringsvejledninger og det aftalte projektmateriale. Underentreprenøren er ansvarlig for kvaliteten og kontrollen af eget arbejde.',
      '4. Ændringer og skriftlig godkendelse\nUnderentreprenøren må ikke ændre materialer, konstruktioner, arbejdsmetoder eller aftalte løsninger uden skriftlig godkendelse fra hovedentreprenøren på e-mail. Beskeder fra kunden eller andre håndværkere er ikke en godkendelse.',
      '5. Fejl, mangler og hindringer\nOpdager underentreprenøren fejl, mangler eller forhold i tidligere udført arbejde, der kan påvirke kvalitet, sikkerhed eller korrekt udførelse, standses arbejdet på den berørte del, og hovedentreprenøren orienteres straks skriftligt med billeder. Arbejdet fortsætter først efter skriftlig godkendelse. Tilsidesættes undersøgelses- eller advarselspligten, kan det medføre erstatningsansvar efter almindelige regler.',
      '6. Afdækning, oprydning og affald\nUnderentreprenøren afdækker og beskytter gulve, inventar, trapper og fællesarealer, før arbejdet begynder. Arbejdsstedet ryddes hver dag og afleveres rengjort og klar til brug. Eget affald og overskydende materialer fjernes af underentreprenøren uden ekstra betaling. Sker det ikke efter en skriftlig påmindelse, kan hovedentreprenøren lade det udføre og modregne den dokumenterede udgift.',
      '7. Ekstraarbejde\nEkstraarbejde, ændringer og merudgifter godkendes skriftligt af hovedentreprenøren på e-mail, før de udføres, med omfang og pris. Uden forudgående godkendelse er der som udgangspunkt ikke ret til ekstra betaling.',
      '8. Kundekontakt og loyalitet\nAl kontakt med kunden om pris, tid og ændringer går gennem hovedentreprenøren. Underentreprenøren må ikke love kunden ændringer, priser, rabatter eller tidsfrister på hovedentreprenørens vegne. Underentreprenøren må ikke tilbyde eller udføre arbejde direkte for kunden på samme adresse, mens opgaven løber og i 12 måneder efter, uden skriftlig aftale med hovedentreprenøren.',
      '9. Mangler, udbedring og ansvar\nUnderentreprenøren udbedrer mangler ved eget arbejde uden ekstra betaling inden for en rimelig, skriftligt fastsat frist. Sker det ikke, kan hovedentreprenøren efter skriftligt varsel lade andre udbedre manglerne og kræve de rimelige, dokumenterede udgifter dækket. Underentreprenøren hæfter for øvrige dokumenterede tab efter almindelige erstatningsregler.',
      '10. Fakturering og betaling\nUnderentreprenøren fakturerer, når opgaven er afleveret og godkendt af hovedentreprenøren. Fakturaen skal have sagsnummer, adresse og en beskrivelse af det udførte arbejde. Betaling sker efter kunden har godkendt arbejdet og betalt os. Det sker indenfor 2-3 dage efter modtagelse af beløbet fra kunden. Hovedentreprenøren kan tilbageholde et rimeligt beløb, indtil påviste mangler er udbedret.',
      '11. Fortrolighed\nPriser, kundeoplysninger, billeder og projektmateriale er fortrolige og må kun bruges til at løse opgaven. Billeder fra opgaven må kun offentliggøres efter skriftlig aftale med hovedentreprenøren.',
      '12. Dokumentation, tidsplan og forsikring\nUnderentreprenøren overholder den aftalte tidsplan, varsler forsinkelser straks og leverer billeddokumentation, altid før arbejde tildækkes. Underentreprenøren har gyldig erhvervsansvarsforsikring, overholder arbejdsmiljøreglerne og dokumenterer forsikringen på anmodning. Underentreprenøren svarer for sine egne ansatte og må ikke give opgaven videre til andre uden skriftlig godkendelse.',
      '13. Vilkårenes anvendelse\nVilkårene gælder for alle opgaver mellem parterne, medmindre andet aftales skriftligt. Pris, omfang og tidsplan aftales for den enkelte opgave. AB 18 gælder kun, hvis det aftales skriftligt. Ved modstrid går den skriftlige aftale om den enkelte opgave forud for disse vilkår.'
    ].join('\n\n')
  };
  const KEYS = { subject: 'subreq_mail_subject', intro: 'subreq_mail_intro', requirements: 'subreq_requirements', terms: 'subreq_terms' };
  const PLACEHOLDER = /\[xx\]/i;

  const ready = (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS subreq (
      id SERIAL PRIMARY KEY,
      quote_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      place TEXT,
      deadline TEXT,
      price_mode TEXT NOT NULL DEFAULT 'any',   -- any | total | lines
      note TEXT,
      photos JSONB NOT NULL DEFAULT '[]',
      requirements TEXT,
      terms TEXT,
      terms_version TEXT,
      created_by INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_subreq_quote ON subreq(quote_id)`);
    await pool.query(`CREATE TABLE IF NOT EXISTS subreq_lines (
      id SERIAL PRIMARY KEY,
      subreq_id INTEGER NOT NULL REFERENCES subreq(id) ON DELETE CASCADE,
      quote_line_id INTEGER,
      description TEXT NOT NULL,
      unit TEXT,
      quantity NUMERIC,
      position INTEGER NOT NULL DEFAULT 0
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS subreq_recipients (
      id SERIAL PRIMARY KEY,
      subreq_id INTEGER NOT NULL REFERENCES subreq(id) ON DELETE CASCADE,
      user_id INTEGER,
      name TEXT,
      email TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'sent',      -- sent | failed | opened | responded
      mail_error TEXT,
      opened_at TIMESTAMPTZ,
      response JSONB,
      responded_at TIMESTAMPTZ,
      responded_ip TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_subreq_rec_req ON subreq_recipients(subreq_id)`);
    // v3.50.0: emne og indledning gemmes, så den sendte mail kan vises igen.
    await pool.query(`ALTER TABLE subreq ADD COLUMN IF NOT EXISTS mail_subject TEXT`);
    await pool.query(`ALTER TABLE subreq ADD COLUMN IF NOT EXISTS mail_intro TEXT`);
  })().catch(e => console.error('subreq init fejlede:', e.message));

  async function templates() {
    const rows = (await pool.query('SELECT key,value FROM app_settings WHERE key = ANY($1)', [Object.values(KEYS)])).rows;
    const m = {}; rows.forEach(r => { m[r.key] = r.value; });
    const out = {};
    for (const k of Object.keys(KEYS)) out[k] = (m[KEYS[k]] != null && String(m[KEYS[k]]).trim()) ? m[KEYS[k]] : DEF[k];
    return out;
  }
  const termsVersion = (t) => crypto.createHash('sha1').update(String(t || '')).digest('hex').slice(0, 10);
  const plain = (s) => String(s == null ? '' : s).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  function placeFromAddress(a) {
    const m = String(a || '').match(/(\d{4})\s+([A-Za-zÆØÅæøåÉé.\- ]{2,40})/);
    return m ? (m[1] + ' ' + m[2].trim().replace(/\s+/g, ' ').replace(/[.\- ]+$/, '')) : '';
  }
  const num = (v) => { if (v === null || v === undefined || v === '') return null; let t = String(v).replace(/\s|kr\.?/gi, ''); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, ''); const n = Number(t.replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };
  const kr = (n) => (n === null || n === undefined || isNaN(Number(n))) ? '–' : Math.round(Number(n)).toLocaleString('da-DK') + ' kr.';
  const dkDate = (s) => { if (!s) return ''; const x = new Date(String(s).slice(0, 10) + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const fill = (t, v) => String(t || '').replace(/\[opgave\]/gi, v.title || '').replace(/\[sted\]/gi, v.place || '').replace(/\[navn\]/gi, v.name || '').replace(/\[frist\]/gi, v.deadline || '');
  const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
  const okUrl = (u) => /^https:\/\/[^\s"'<>]+$/i.test(String(u || ''));

  function termsHtml(t) {
    return String(t || '').split(/\n{2,}/).map(p => {
      const i = p.indexOf('\n');
      if (/^\d+\.\s/.test(p) && i > 0) return `<p style="margin:0 0 12px"><b>${esc(p.slice(0, i))}</b><br>${nl2br(p.slice(i + 1))}</p>`;
      return `<p style="margin:0 0 12px">${nl2br(p)}</p>`;
    }).join('');
  }

  async function listForQuote(quoteId) {
    const reqs = (await pool.query(`SELECT r.id,r.title,r.place,r.deadline,r.price_mode,r.note,r.photos,r.terms_version,r.created_at,u.name AS created_by_name
      FROM subreq r LEFT JOIN users u ON u.id=r.created_by WHERE r.quote_id=$1 ORDER BY r.created_at DESC`, [quoteId])).rows;
    for (const r of reqs) {
      r.lines = (await pool.query(`SELECT l.id,l.quote_line_id,l.description,l.unit,l.quantity,
          (SELECT ql.sell_price*ql.quantity FROM quote_lines ql WHERE ql.id=l.quote_line_id) AS own_sell,
          (SELECT ql.cost_price*ql.quantity FROM quote_lines ql WHERE ql.id=l.quote_line_id) AS own_cost
        FROM subreq_lines l WHERE l.subreq_id=$1 ORDER BY l.position,l.id`, [r.id])).rows;
      r.own_sell = r.lines.reduce((s, l) => s + (Number(l.own_sell) || 0), 0);
      r.own_cost = r.lines.reduce((s, l) => s + (Number(l.own_cost) || 0), 0);
      // token sendes bevidst IKKE til klienten: linket hører kun hjemme i mailen.
      r.recipients = (await pool.query(`SELECT id,user_id,name,email,status,mail_error,opened_at,response,responded_at FROM subreq_recipients WHERE subreq_id=$1 ORDER BY id`, [r.id])).rows;
      for (const x of r.recipients) {
        const resp = x.response || null;
        if (resp) {
          const sum = (resp.lines || []).reduce((s, l) => s + (Number(l.price) || 0), 0);
          x.total = resp.total != null ? Number(resp.total) : (sum || null);
        }
      }
    }
    return reqs;
  }

  // Alt panelet skal bruge, i ét kald.
  app.get('/api/quotes/:id/subreq/prepare', auth, panelAccess('quotes'), asyncRoute(async (req, res) => {
    await ready;
    const q = await pgOne('SELECT id,quote_number,job_name,quote_title,customer_address,customer_id FROM quotes WHERE id=$1', [req.params.id]);
    if (!q) return res.status(404).json({ error: 'Tilbuddet blev ikke fundet' });
    const lines = (await pool.query(`SELECT id,description,unit,quantity,product_type FROM quote_lines WHERE quote_id=$1 AND COALESCE(line_type,'item')='item' ORDER BY position,id`, [q.id])).rows
      .map(l => ({ id: l.id, description: plain(l.description), unit: l.unit || '', quantity: Number(l.quantity), product_type: l.product_type }));
    const vendors = (await pool.query(`SELECT id,name,COALESCE(NULLIF(personal_email,''),email) AS email,trade,vendor_group FROM users
      WHERE worker_type='vendor' AND active=1 AND COALESCE(NULLIF(personal_email,''),email) IS NOT NULL ORDER BY COALESCE(trade,''),name`)).rows;
    let photos = [];
    if (q.customer_id && customerFilesList) {
      try {
        const files = await customerFilesList(q.customer_id);
        photos = (Array.isArray(files) ? files : (files && files.files) || [])
          .filter(f => f && okUrl(f.direct_url) && /^image\//i.test(f.mimeType || '')).slice(0, 60)
          .map(f => ({ url: f.direct_url, name: f.filename || 'billede' }));
      } catch (e) { photos = []; }
    }
    res.json({
      quote: { id: q.id, number: q.quote_number, place: placeFromAddress(q.customer_address) },
      lines, vendors, photos, templates: await templates(), defaults: DEF,
      mail_ok: !!mailIsConfigured(), requests: await listForQuote(q.id)
    });
  }));

  app.get('/api/quotes/:id/subreq', auth, panelAccess('quotes'), asyncRoute(async (req, res) => {
    await ready; res.json(await listForQuote(req.params.id));
  }));

  // Gem standardmail, krav og vilkår (bruges af alle kommende forespørgsler).
  app.put('/api/subreq/templates', auth, panelAccess('quotes'), asyncRoute(async (req, res) => {
    const b = req.body || {};
    for (const k of Object.keys(KEYS)) {
      if (b[k] === undefined) continue;
      const v = String(b[k] || '').trim().slice(0, 20000);
      await pool.query(`INSERT INTO app_settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [KEYS[k], v]);
    }
    res.json({ ok: true, templates: await templates() });
  }));

  function mailFor(r, rec, company, sender, link) {
    const v = { title: r.title, place: r.place || '', name: rec.name || '', deadline: dkDate(r.deadline) };
    const subject = fill(r._subject, v).replace(/,\s*$/, '').trim() || ('Prisforespørgsel: ' + r.title);
    const intro = fill(r._intro, v);
    const reqs = String(r.requirements || '').split('\n').map(s => s.trim()).filter(Boolean);
    const how = r.price_mode === 'total' ? 'Giv én samlet pris ekskl. moms.' : r.price_mode === 'lines' ? 'Giv en pris pr. del ekskl. moms.' : 'Giv enten én samlet pris eller en pris pr. del, ekskl. moms.';
    const sign = [sender || '', company.name, company.phone].filter(Boolean);
    const text = [
      `Hej${rec.name ? ' ' + rec.name : ''}`, '', intro, '', 'Se opgaven og giv din pris her:', link, '',
      'Sådan svarer du:', '- ' + how, '- Skriv hvornår du kan starte, og hvor mange arbejdsdage det tager.', '- Skriv dine forbehold, hvis du har nogen.',
      r.deadline ? '- Svar senest ' + v.deadline + '.' : null, '',
      r.note ? r.note + '\n' : null,
      reqs.length ? 'Krav til opgaven:\n' + reqs.map(x => '- ' + x).join('\n') + '\n' : null,
      'Vilkår: Når du afgiver en pris, accepterer du vores vilkår for underentreprenører. Du skal ikke skrive under. Vilkårene står nederst i denne mail og på siden.', '',
      'Venlig hilsen', ...sign, '', '--------', 'Vilkår for underentreprenører', '', r.terms || ''
    ].filter(x => x !== null).join('\n');
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#17231A;max-width:620px">
<p>Hej${rec.name ? ' ' + esc(rec.name) : ''}</p><p>${nl2br(intro)}</p>
<p><a href="${link}" style="display:inline-block;background:#003509;color:#ffffff;text-decoration:none;font-weight:bold;border-radius:8px;padding:11px 18px">Se opgaven og giv din pris</a></p>
<p style="margin-bottom:4px"><b>Sådan svarer du</b></p><ul style="margin-top:0"><li>${esc(how)}</li><li>Skriv hvornår du kan starte, og hvor mange arbejdsdage det tager.</li><li>Skriv dine forbehold, hvis du har nogen.</li>${r.deadline ? `<li>Svar senest ${esc(v.deadline)}.</li>` : ''}</ul>
${r.note ? `<p>${nl2br(r.note)}</p>` : ''}
${reqs.length ? `<p style="margin-bottom:4px"><b>Krav til opgaven</b></p><ul style="margin-top:0">${reqs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<p><b>Vilkår</b><br>Når du afgiver en pris, accepterer du vores vilkår for underentreprenører. Du skal ikke skrive under. Vilkårene står nederst i denne mail og på siden.</p>
<p>Venlig hilsen<br>${sign.map(esc).join('<br>')}</p>
<hr style="border:0;border-top:1px solid #E3E0D7;margin:22px 0"><div style="font-size:12.5px;color:#4B5A50"><p style="margin:0 0 10px"><b>Vilkår for underentreprenører</b></p>${termsHtml(r.terms)}</div></div>`;
    return { subject, text, html };
  }

  // Opret og send.
  app.post('/api/quotes/:id/subreq', auth, panelAccess('quotes'), asyncRoute(async (req, res) => {
    await ready;
    const q = await pgOne('SELECT id,quote_number FROM quotes WHERE id=$1', [req.params.id]);
    if (!q) return res.status(404).json({ error: 'Tilbuddet blev ikke fundet' });
    const b = req.body || {};
    const title = String(b.title || '').trim().slice(0, 140);
    if (!title) return res.status(400).json({ error: 'Skriv en overskrift for opgaven' });
    const inLines = (Array.isArray(b.lines) ? b.lines : []).filter(l => l && String(l.description || '').trim()).slice(0, 200);
    if (!inLines.length) return res.status(400).json({ error: 'Vælg mindst én linje' });
    const seen = new Set();
    const recs = (Array.isArray(b.recipients) ? b.recipients : []).map(r => ({ user_id: Number(r && r.user_id) || null, name: String((r && r.name) || '').trim().slice(0, 120), email: String((r && r.email) || '').trim().toLowerCase() }))
      .filter(r => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email) && !seen.has(r.email) && seen.add(r.email)).slice(0, 20);
    if (!recs.length) return res.status(400).json({ error: 'Vælg mindst én underleverandør med e-mail' });
    if (!mailIsConfigured()) return res.status(400).json({ error: 'E-mail er ikke sat op på serveren' });
    const t = await templates();
    const terms = String(b.terms != null ? b.terms : t.terms).trim();
    const requirements = String(b.requirements != null ? b.requirements : t.requirements).trim();
    if (!terms) return res.status(400).json({ error: 'Vilkårene er tomme' });
    if (PLACEHOLDER.test(terms)) return res.status(400).json({ error: 'Vilkårene har stadig [xx] i punkt 10. Skriv betalingsfristen ind under "Ret mail og vilkår".' });
    const mode = ['any', 'total', 'lines'].includes(b.price_mode) ? b.price_mode : 'any';
    const deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(b.deadline || '')) ? b.deadline : null;
    const photos = (Array.isArray(b.photos) ? b.photos : []).map(p => ({ url: String((p && p.url) || p || ''), name: String((p && p.name) || '').slice(0, 120) })).filter(p => okUrl(p.url)).slice(0, 20);
    // Linjer: kun egne tilbudslinjer kan refereres; teksten må gerne være rettet i panelet.
    const own = new Set((await pool.query('SELECT id FROM quote_lines WHERE quote_id=$1', [q.id])).rows.map(r => r.id));
    const r = await pgOne(`INSERT INTO subreq (quote_id,title,place,deadline,price_mode,note,photos,requirements,terms,terms_version,created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [q.id, title, String(b.place || '').trim().slice(0, 140) || null, deadline, mode, String(b.note || '').trim().slice(0, 2000) || null,
        JSON.stringify(photos), requirements, terms, termsVersion(terms), req.user.id]);
    let pos = 0;
    for (const l of inLines) {
      const qlid = own.has(Number(l.quote_line_id)) ? Number(l.quote_line_id) : null;
      await pool.query('INSERT INTO subreq_lines (subreq_id,quote_line_id,description,unit,quantity,position) VALUES ($1,$2,$3,$4,$5,$6)',
        [r.id, qlid, plain(l.description).slice(0, 4000), String(l.unit || '').slice(0, 20) || null, num(l.quantity), pos++]);
    }
    r._subject = String(b.subject != null ? b.subject : t.subject).slice(0, 300);
    r._intro = String(b.intro != null ? b.intro : t.intro).slice(0, 4000);
    await pool.query('UPDATE subreq SET mail_subject=$1, mail_intro=$2 WHERE id=$3', [r._subject, r._intro, r.id]);
    const company = await getCompanyInfo();
    const me = await pgOne('SELECT name FROM users WHERE id=$1', [req.user.id]);
    const sent = [], failed = [];
    for (const rec of recs) {
      const token = crypto.randomBytes(24).toString('hex');
      const row = await pgOne('INSERT INTO subreq_recipients (subreq_id,user_id,name,email,token) VALUES ($1,$2,$3,$4,$5) RETURNING id', [r.id, rec.user_id, rec.name || null, rec.email, token]);
      try {
        const m = mailFor(r, rec, company, me && me.name, `${publicUrl}/underleverandoer/${token}`);
        await sendMailUniversal({ to: rec.email, subject: m.subject, text: m.text, html: m.html });
        sent.push(rec.email);
      } catch (e) {
        failed.push({ email: rec.email, error: e.message });
        await pool.query(`UPDATE subreq_recipients SET status='failed', mail_error=$1 WHERE id=$2`, [String(e.message || 'fejl').slice(0, 300), row.id]);
      }
    }
    res.json({ ok: true, id: r.id, sent, failed, requests: await listForQuote(q.id) });
  }));

  app.delete('/api/subreq/:id', auth, panelAccess('quotes'), asyncRoute(async (req, res) => {
    await pool.query('DELETE FROM subreq WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  }));

  // ── Underleverandørens side (offentlig, kun via token) ──
  async function byToken(token) {
    if (!/^[a-f0-9]{48}$/.test(String(token || ''))) return null;
    const rec = await pgOne('SELECT * FROM subreq_recipients WHERE token=$1', [token]);
    if (!rec) return null;
    const r = await pgOne('SELECT * FROM subreq WHERE id=$1', [rec.subreq_id]);
    if (!r) return null;
    const lines = (await pool.query('SELECT id,description,unit,quantity FROM subreq_lines WHERE subreq_id=$1 ORDER BY position,id', [r.id])).rows;
    return { rec, r, lines };
  }
  const qty = (l) => (l.quantity == null ? '' : (Number(l.quantity).toLocaleString('da-DK') + (l.unit ? ' ' + l.unit : '')));
  function lineHtml(l) {
    const d = String(l.description || ''); const i = d.indexOf('\n');
    const head = i > 0 ? d.slice(0, i) : d, rest = i > 0 ? d.slice(i + 1).trim() : '';
    return `<div class="lt"><b>${esc(head)}</b>${rest ? `<small>${nl2br(rest)}</small>` : ''}</div>`;
  }

  app.get('/underleverandoer/:token', asyncRoute(async (req, res) => {
    await ready;
    res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex, nofollow');
    const x = await byToken(req.params.token);
    if (!x) return res.status(404).send(notFoundPage());
    if (x.rec.status === 'sent' || x.rec.status === 'failed') await pool.query(`UPDATE subreq_recipients SET status='opened', opened_at=now() WHERE id=$1 AND status IN ('sent','failed')`, [x.rec.id]);
    res.send(pageHtml(x, await getCompanyInfo(), req.params.token, false));
  }));

  // Forhåndsvisning til os selv: den sendte mail og siden, som modtageren ser.
  // Linket (token) er taget ud, så visningen ikke kan bruges til at svare for dem,
  // og den tæller ikke som "åbnet".
  app.get('/api/subreq/recipients/:id/preview', auth, panelAccess('quotes'), asyncRoute(async (req, res) => {
    await ready;
    const rec = await pgOne('SELECT * FROM subreq_recipients WHERE id=$1', [req.params.id]);
    if (!rec) return res.status(404).json({ error: 'Modtageren blev ikke fundet' });
    const r = await pgOne('SELECT * FROM subreq WHERE id=$1', [rec.subreq_id]);
    if (!r) return res.status(404).json({ error: 'Forespørgslen blev ikke fundet' });
    const lines = (await pool.query('SELECT id,description,unit,quantity FROM subreq_lines WHERE subreq_id=$1 ORDER BY position,id', [r.id])).rows;
    const t = await templates();
    r._subject = r.mail_subject || t.subject; r._intro = r.mail_intro || t.intro;
    const company = await getCompanyInfo();
    const me = r.created_by ? await pgOne('SELECT name FROM users WHERE id=$1', [r.created_by]) : null;
    const m = mailFor(r, rec, company, me && me.name, '#');
    res.json({ to: rec.email, name: rec.name, subject: m.subject, sent_at: rec.created_at, mail_html: m.html, page_html: pageHtml({ rec, r, lines }, company, null, true) });
  }));

  function pageHtml(x, company, token, preview) {
    const { rec, r, lines } = x;
    const photos = (Array.isArray(r.photos) ? r.photos : []).filter(p => p && okUrl(p.url));
    const reqs = String(r.requirements || '').split('\n').map(s => s.trim()).filter(Boolean);
    const done = rec.status === 'responded';
    const resp = rec.response || {};
    const byId = {}; (resp.lines || []).forEach(l => { byId[l.line_id] = l.price; });
    const showLines = r.price_mode !== 'total', showTotal = r.price_mode !== 'lines';
    const rows = lines.map(l => `<div class="ln">${lineHtml(l)}<span class="q">${esc(qty(l))}</span>${showLines ? (done
      ? `<span class="pv">${byId[l.id] != null ? esc(kr(byId[l.id])) : '–'}</span>`
      : `<label class="pi"><input type="text" inputmode="decimal" class="lp" data-id="${l.id}" aria-label="Pris for ${esc(String(l.description).split('\n')[0])}"><i>kr.</i></label>`) : ''}</div>`).join('');
    const totalRow = showTotal ? `<div class="ln tot"><div class="lt"><b>${showLines ? 'Eller én samlet pris' : 'Samlet pris'}</b><small>${showLines ? 'Udfyld enten pris pr. del eller en samlet pris, ekskl. moms' : 'Ekskl. moms'}</small></div><span class="q"></span>${done
      ? `<span class="pv">${resp.total != null ? esc(kr(resp.total)) : '–'}</span>` : `<label class="pi"><input type="text" inputmode="decimal" id="tp" aria-label="Samlet pris"><i>kr.</i></label>`}</div>` : '';
    const body = `
${done ? `<div class="ok">Tak. Vi har modtaget din pris ${esc(new Date(rec.responded_at).toLocaleString('da-DK', { timeZone: 'Europe/Copenhagen', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}. Du hører fra os.</div>` : ''}
${photos.length ? `<h2>Billeder</h2><div class="ph">${photos.map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener"><img src="${esc(p.url)}" alt="${esc(p.name || 'Billede af opgaven')}" loading="lazy"></a>`).join('')}</div>` : ''}
${r.note ? `<h2>Besked fra os</h2><p class="note">${nl2br(r.note)}</p>` : ''}
<h2>Opgaven</h2><div class="lines">${rows}${totalRow}</div>
${done ? `<div class="g2"><div><h2>Kan starte</h2><p>${esc(dkDate(resp.start_date) || '–')}</p></div><div><h2>Arbejdsdage</h2><p>${esc(resp.days || '–')}</p></div></div>${resp.message ? `<h2>Forbehold og besked</h2><p class="note">${nl2br(resp.message)}</p>` : ''}<p class="by">Sendt af ${esc(resp.name || '')}</p>`
      : `<div class="g2"><div><label for="sd">Kan starte</label><input type="date" id="sd"></div><div><label for="dy">Arbejdsdage</label><input type="text" id="dy" inputmode="decimal" placeholder="fx 3"></div></div>
<label for="ms">Forbehold og besked</label><textarea id="ms" rows="3" placeholder="Fx materialer, adgang, parkering"></textarea>
<label for="nm">Dit navn</label><input type="text" id="nm" autocomplete="name" value="">`}
${reqs.length ? `<h2>Krav til opgaven</h2><ul class="rq">${reqs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<details class="tm"><summary>Vilkår for underentreprenører</summary><div class="tb">${termsHtml(r.terms)}</div></details>
${done ? '' : `<div class="acc">Når du trykker på "Send min pris", accepterer du vilkårene for underentreprenører ovenfor. Du skal ikke skrive under.</div>
<div id="er" class="er" role="alert" hidden></div><button type="button" id="sb" class="btn"${preview ? ' disabled' : ''}>Send min pris</button>`}`;
    return (`<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Prisforespørgsel · ${esc(company.name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;background:#FAF9F6;color:#17231A;font-family:'DM Sans',system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;line-height:1.5;padding:20px 14px 60px}
.w{max-width:720px;margin:0 auto}.card{background:#fff;border:1px solid #E8E6DF;border-radius:16px;padding:24px 22px;box-shadow:0 10px 30px rgba(15,25,18,.06)}
.co{display:flex;align-items:center;gap:10px;font-weight:700;margin-bottom:14px}.co img{width:38px;height:38px;border-radius:8px;object-fit:cover}.co small{display:block;font-weight:400;color:#6B7A6F;font-size:12.5px}
h1{font-size:22px;line-height:1.25;margin:0 0 4px;letter-spacing:-.01em}.sub{color:#5E6E62;font-size:14px;margin:0 0 6px}
h2,label{display:block;font-size:11.5px;font-weight:700;letter-spacing:.06em;color:#6B7A6F;text-transform:uppercase;margin:20px 0 7px}
.ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}.ph img{width:100%;height:84px;object-fit:cover;border-radius:10px;display:block;background:#EEE}
.ln{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-top:1px solid #F0EEE8}.ln:first-child{border-top:0}.lt{flex:1;min-width:0}.lt b{display:block}.lt small{display:block;color:#6B7A6F;font-size:13px;white-space:normal}
.q{white-space:nowrap;font-weight:600;color:#33423A;padding-top:1px}.tot{border-top:2px solid #E8E6DF;margin-top:4px}
.pi{display:flex;align-items:center;gap:5px;margin:0;text-transform:none;letter-spacing:0;font-weight:500;font-size:14px;color:#6B7A6F}.pi i{font-style:normal}
input,textarea{font:inherit;color:#17231A;border:1px solid #CFCBC0;border-radius:8px;padding:9px 11px;background:#fff;width:100%}.pi input{width:104px;text-align:right}
input:focus-visible,textarea:focus-visible,.btn:focus-visible,summary:focus-visible{outline:2px solid #257de0;outline-offset:2px}
.pv{font-weight:700;white-space:nowrap}.g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}.g2 p{margin:0;font-weight:600}
.note{margin:0;white-space:normal;background:#F6F5F0;border-radius:10px;padding:11px 13px}.rq{margin:0;padding-left:20px}.rq li{margin-bottom:3px}
.tm{margin-top:20px;border:1px solid #E8E6DF;border-radius:12px;background:#FCFBF8}.tm summary{cursor:pointer;padding:12px 14px;font-weight:700}.tb{padding:0 14px 6px;font-size:13.5px;color:#33423A}
.acc,.ok{background:#EAF3EC;border:1px solid #BFD9C4;color:#0F4A1B;border-radius:10px;padding:11px 13px;font-size:14px;margin-top:16px}.ok{margin:14px 0 0;font-weight:600}
.er{background:#FDECEC;border:1px solid #F2B8B5;color:#8A1C1C;border-radius:10px;padding:10px 13px;margin-top:12px;font-size:14px}
.btn{all:unset;box-sizing:border-box;display:block;width:100%;text-align:center;cursor:pointer;background:#003509;color:#fff;font-weight:700;border-radius:8px;padding:13px 16px;margin-top:14px}.btn:hover{background:#0B4A17}.btn[disabled]{opacity:.55;cursor:default}
.by{color:#6B7A6F;font-size:13px;margin:14px 0 0}.ft{color:#6B7A6F;font-size:12.5px;text-align:center;margin-top:16px}
@media(max-width:520px){.ln{flex-wrap:wrap}.lt{flex-basis:100%}.q{margin-left:0}.pi,.pv{margin-left:auto}.g2{grid-template-columns:1fr}}
</style></head><body><div class="w">${preview ? '<div class="acc" style="margin:0 0 12px">Forhåndsvisning. Sådan ser siden ud for modtageren. Der kan ikke sendes herfra.</div>' : ''}<div class="card">
<div class="co">${company.logoUrl ? `<img src="${esc(company.logoUrl)}" alt="">` : ''}<div>${esc(company.name)}<small>${[company.phone, company.email].filter(Boolean).map(esc).join(' · ')}</small></div></div>
<h1>Prisforespørgsel · ${esc(r.title)}${r.place ? ', ' + esc(r.place) : ''}</h1>
<p class="sub">${rec.name ? 'Til ' + esc(rec.name) + ' · ' : ''}${r.deadline ? 'Svar senest ' + esc(dkDate(r.deadline)) : 'Svar gerne hurtigst muligt'}</p>
${body}
</div><p class="ft">Spørgsmål? Ring ${esc(company.phone || '')} eller skriv til ${esc(company.email || '')}.</p></div>
${done || preview || !token ? '' : `<script>
(function(){var T=${JSON.stringify(token)};var sb=document.getElementById('sb'),er=document.getElementById('er');
function n(v){v=String(v||'').replace(/\\s|kr\\.?/gi,'');if(!v)return null;if(/^\\d{1,3}(\\.\\d{3})+(,\\d+)?$/.test(v))v=v.replace(/\\./g,'');v=v.replace(',','.');var x=Number(v);return isFinite(x)&&x>=0?x:NaN;}
function fail(m){er.textContent=m;er.hidden=false;sb.disabled=false;sb.textContent='Send min pris';}
sb.addEventListener('click',async function(){er.hidden=true;var lines=[],bad=false,any=false;
document.querySelectorAll('.lp').forEach(function(el){var x=n(el.value);if(x!==null&&isNaN(x))bad=true;if(x!==null&&!isNaN(x)){any=true;lines.push({line_id:Number(el.dataset.id),price:x});}});
var tp=document.getElementById('tp'),tot=tp?n(tp.value):null;if(tot!==null&&isNaN(tot))bad=true;
if(bad)return fail('En af priserne kan ikke læses. Skriv kun tal, fx 12500.');
if(tot===null&&!any)return fail('Skriv en pris, før du sender.');
var nm=document.getElementById('nm').value.trim();if(!nm)return fail('Skriv dit navn.');
sb.disabled=true;sb.textContent='Sender…';
try{var r=await fetch('/api/public/subreq/'+T+'/respond',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lines:lines,total:tot,start_date:document.getElementById('sd').value,days:document.getElementById('dy').value.trim(),message:document.getElementById('ms').value.trim(),name:nm,accept_terms:true})});
var d=await r.json().catch(function(){return{};});if(r.ok&&d.ok){location.reload();}else fail(d.error||'Der skete en fejl. Prøv igen.');}
catch(e){fail('Ingen forbindelse. Prøv igen.');}});})();
</script>`}
</body></html>`);
  }

  app.post('/api/public/subreq/:token/respond', asyncRoute(async (req, res) => {
    await ready;
    const x = await byToken(req.params.token);
    if (!x) return res.status(404).json({ error: 'Linket blev ikke fundet' });
    const { rec, r, lines } = x;
    if (rec.status === 'responded') return res.status(400).json({ error: 'Der er allerede sendt en pris via dette link' });
    const b = req.body || {};
    if (b.accept_terms !== true) return res.status(400).json({ error: 'Vilkårene skal accepteres for at afgive pris' });
    const name = String(b.name || '').trim().slice(0, 120);
    if (!name) return res.status(400).json({ error: 'Skriv dit navn' });
    const ids = new Set(lines.map(l => l.id));
    const outLines = r.price_mode === 'total' ? [] : (Array.isArray(b.lines) ? b.lines : []).map(l => ({ line_id: Number(l && l.line_id), price: num(l && l.price) })).filter(l => ids.has(l.line_id) && l.price !== null);
    const total = r.price_mode === 'lines' ? null : num(b.total);
    if (total === null && !outLines.length) return res.status(400).json({ error: 'Skriv en pris, før du sender' });
    const response = {
      lines: outLines, total, name,
      start_date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.start_date || '')) ? b.start_date : null,
      days: String(b.days || '').trim().slice(0, 40) || null,
      message: String(b.message || '').trim().slice(0, 3000) || null,
      accepted_terms: true, terms_version: r.terms_version
    };
    const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim().slice(0, 60);
    const up = await pool.query(`UPDATE subreq_recipients SET status='responded', response=$1, responded_at=now(), responded_ip=$2 WHERE id=$3 AND status<>'responded'`, [JSON.stringify(response), ip, rec.id]);
    if (!up.rowCount) return res.status(400).json({ error: 'Der er allerede sendt en pris via dette link' });
    res.json({ ok: true });
    // Besked til den, der sendte forespørgslen (intern mail, ingen kundeoplysninger).
    try {
      const u = r.created_by ? await pgOne('SELECT name,email FROM users WHERE id=$1 AND active=1', [r.created_by]) : null;
      const q = await pgOne('SELECT quote_number FROM quotes WHERE id=$1', [r.quote_id]);
      if (u && u.email && mailIsConfigured()) {
        const sum = total != null ? total : outLines.reduce((s, l) => s + l.price, 0);
        const who = rec.name || rec.email;
        await sendMailUniversal({
          to: u.email, subject: `${who} har givet pris: ${kr(sum)} (${r.title})`,
          text: `${who} har svaret på prisforespørgslen "${r.title}"${q ? ' på ' + q.quote_number : ''}.\n\nPris: ${kr(sum)} ekskl. moms\nKan starte: ${dkDate(response.start_date) || '–'}\nArbejdsdage: ${response.days || '–'}\n${response.message ? 'Besked: ' + response.message + '\n' : ''}\nSe alle svar på tilbuddet under Dokumenter, Send til underleverandør.`
        });
      }
    } catch (e) { console.error('subreq svar-mail fejlede:', e.message); }
  }));

  return { ready, DEF };
};
