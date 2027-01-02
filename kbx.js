// v3.61.0 — Videnscenter › Værktøjsregister og Produktviden (UI: kbx-ui.js).
// Martin: "Opret et værktøjsregister ... til hver medarbejder der ansat" og
// "en side hvor vi beskriver vores almindelig Produkter og hvad man skal vide
// om dem når man skal ud og sælge produktet".
// Alle indloggede kan læse produktviden; kun brugere med 'knowledge' i deres
// panel-rolle kan rette. Værktøjsregistret kan kun ses og rettes med 'knowledge';
// en medarbejder kan hente sin egen liste (/api/kbx/tools/mine).
module.exports = function (app, d) {
  const { pool, pgOne, auth, panelAccess, asyncRoute } = d;
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n).trim();
  const dateOrNull = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
  const STATUS = ['udleveret', 'mangler', 'afleveret'];

  // Starttekster. Kun "Sildeben lamel" bygger på Martins egne tal; resten er
  // udkast ud fra almindelig fagviden og er markeret som udkast, til han har rettet dem.
  const P = (name, category, supplier, specs, points, alternative, mounting, good_for, watch_out, draft) =>
    ({ name, category, supplier, specs, points, alternative, mounting, good_for, watch_out, draft: draft === false ? 0 : 1 });
  const SEED = [
    P('Sildeben lamel, eg', 'Sildeben og chevron', 'Præsident Gulve',
      [['Tykkelse', '14 mm'], ['Stav', '70 × 490 mm'], ['Slidlag', '6 mm'], ['Overflade', 'Ubehandlet']],
      ['6 mm slidlag giver næsten lige så mange slibninger som et massivt gulv. Det er forklaringen på prisen.',
        'Velegnet til gulvvarme, fordi lamel bevæger sig mindre end massivt træ.',
        'Leveres ubehandlet, så vi lægger den sidste finish på stedet, og kunden vælger selv udtrykket.'],
      'Fås også med 4 mm og 3,8 mm slidlag. De er billigere og kommer færdigbehandlede, men kan slibes færre gange.',
      'Fuldlimes på gulvspånplade, beton eller andet fast og plant underlag. Kan ikke lægges direkte på strøer, og dette gulv kan ikke klikkes.',
      'Gulvvarme, lejligheder og kunder, der vil have et sildebensgulv, som kan holde i mange år.',
      'Underlaget skal være plant og tørt. Spørg altid, hvad der ligger under i dag.', false),
    P('Sildeben massiv, eg', 'Sildeben og chevron', '',
      [['Materiale', 'Massiv eg'], ['Størrelser', 'Udfyld de størrelser, vi fører'], ['Overflade', 'Ubehandlet']],
      ['Det klassiske sildebensgulv i massivt træ hele vejen igennem.',
        'Kan slibes mange gange og holder i generationer, hvis det passes.',
        'Behandles på stedet, så farve og finish kan vælges frit.'],
      'Lamel sildeben giver samme udtryk, bevæger sig mindre og er bedre over gulvvarme.',
      'Fuldlimes på fast og plant underlag som gulvspånplade eller beton. Kan ikke lægges direkte på strøer.',
      'Herskabslejligheder, villaer og kunder, der vil have det ægte massive gulv.',
      'Massivt træ arbejder mere med årstiderne. Vær forsigtig over gulvvarme, og tal om fuger om vinteren.'),
    P('Chevron', 'Sildeben og chevron', '',
      [['Mønster', 'Stave skåret i vinkel'], ['Typer', 'Lamel og massiv']],
      ['Stavene er skåret i vinkel, så de mødes i en skarp spids. Det giver et mere stramt og eksklusivt udtryk end sildeben.',
        'Fås som lamel, der egner sig til gulvvarme, og som massiv.'],
      'Sildeben giver et lignende udtryk og er ofte lidt billigere i materialer og arbejdstid.',
      'Fuldlimes på fast og plant underlag. Mønstret kræver en præcis opmåling og en midterlinje i rummet.',
      'Kunder, der vil have noget særligt i stue, entré eller hele lejligheden.',
      'Mere spild og mere arbejdstid end almindelige planker. Sig det, når du taler pris.'),
    P('3-stavs parket', 'Trægulve', '',
      [['Opbygning', 'Lamel'], ['Mønster', '3 stave pr. bræt'], ['Overflade', 'Typisk færdigbehandlet']],
      ['Et prisvenligt ægte trægulv med et livligt, klassisk udtryk.',
        'Hurtigt at lægge, så arbejdslønnen er lavere end ved planker og sildeben.'],
      'Lamelplank giver et roligere udtryk med ét bredt bræt i stedet for tre stave.',
      'Lægges typisk svømmende med klik på et plant underlag med underlag og fugtspærre. Kan også limes.',
      'Udlejning, værelser og kunder, der vil have ægte træ til en lav pris.',
      'Tyndere slidlag end vores sildeben på 6 mm, så det kan slibes færre gange.'),
    P('Fyrretræsgulv', 'Planker', '',
      [['Bredder', '132 og 180 mm'], ['Materiale', 'Massiv fyr'], ['Special', 'Andre mål kan bestilles']],
      ['Det klassiske danske plankegulv. Lyst, varmt og med synlige knaster.',
        'Vi har 132 og 180 mm i bredden og kan få andre mål som specialbestilling.',
        'Godt valg, når et gammelt fyrretræsgulv skal udskiftes eller suppleres, så det passer til huset.'],
      'Douglas giver bredere og længere planker. Eg er hårdere og tåler mere.',
      'Kan lægges direkte på strøer eller bjælker, eller limes og skrues på et fast underlag.',
      'Ældre huse og lejligheder, sommerhuse og kunder, der vil have det lyse nordiske udtryk.',
      'Fyr er en blød træsort og får mærker. Det gulner med tiden, medmindre det behandles med lud eller hvid olie.'),
    P('Douglas', 'Planker', '',
      [['Materiale', 'Massiv douglasgran'], ['Kendetegn', 'Meget brede og lange planker']],
      ['Brede, lange planker, der kan gå i ét stykke gennem hele rummet.',
        'Et roligt og eksklusivt udtryk, som mange kender fra arkitektboliger.'],
      'Brede egeplanker er hårdere og mere slidstærke, men fås ikke i samme længder.',
      'Lægges på strøer eller bjælker, eller limes og skrues på fast underlag. Plankerne skal akklimatiseres i rummet før lægning.',
      'Store åbne rum, hvor de lange planker kommer til deres ret.',
      'Blød træsort, der får mærker. Kræver et stabilt indeklima, ellers kommer der fuger. Behandles typisk med lud og sæbe eller olie.'),
    P('Massive egeplanker', 'Planker', '',
      [['Materiale', 'Massiv eg'], ['Overflade', 'Ubehandlet eller behandlet']],
      ['Hårdt og slidstærkt gulv i massivt træ hele vejen igennem.',
        'Kan slibes mange gange og holder i generationer.'],
      'Lamel egeplanker giver samme udtryk, er mere formstabile og bedre over gulvvarme.',
      'Kan lægges på strøer i den rigtige tykkelse, eller limes på fast underlag.',
      'Kunder, der vil have det ægte massive gulv og har et underlag, der passer til det.',
      'Massiv eg arbejder med luftfugtigheden. Vær forsigtig med gulvvarme.'),
    P('Lamel egeplanker', 'Planker', '',
      [['Opbygning', 'Lamel med slidlag i eg'], ['Overflade', 'Ubehandlet eller behandlet']],
      ['Ser ud som et massivt plankegulv, men bevæger sig langt mindre.',
        'Velegnet til gulvvarme.',
        'Slidlagets tykkelse afgør, hvor mange gange gulvet kan slibes. Brug det, når du forklarer prisen.'],
      'Et tyndere slidlag er billigere, men giver færre slibninger.',
      'Limes på fast underlag eller lægges svømmende, alt efter produktet.',
      'De fleste boliger, især nybyg og renoveringer med gulvvarme.',
      'Tjek altid slidlaget på det konkrete produkt, før du lover noget om slibninger.'),
    P('LVT sildeben', 'LVT og vinyl', '',
      [['Materiale', 'Vinyl (LVT)'], ['Mønster', 'Sildeben'], ['Tåler vand', 'Ja']],
      ['Sildebensmønster i et gulv, der tåler vand og er nemt at holde.',
        'Lav byggehøjde, så det kan lægges oven på meget, uden at døre skal kortes.',
        'Stille og behageligt at gå på.'],
      'Ægte sildeben i træ kan slibes og holder længere, men tåler ikke vand på samme måde.',
      'Limes på et helt plant og spartlet underlag, eller klikkes, alt efter produktet.',
      'Køkken, entré, bryggers, erhverv og udlejning.',
      'Underlaget skal være helt plant, ellers kan ujævnheder ses. Kan ikke slibes, så det skiftes, når det er slidt.'),
    P('LVT plankegulv', 'LVT og vinyl', '',
      [['Materiale', 'Vinyl (LVT)'], ['Montering', 'Klik eller lim'], ['Tåler vand', 'Ja']],
      ['Ligner træplanker, men tåler vand og hårdt slid.',
        'Hurtigt at lægge og nemt at gøre rent.',
        'Lav byggehøjde.'],
      'Lamelplank i eg er ægte træ og kan slibes, men er dyrere og mere sart.',
      'Klik lægges svømmende på plant underlag. Limet LVT kræver et spartlet underlag.',
      'Køkken, entré, kælder, erhverv og udlejning.',
      'Kan ikke slibes. Underlagets planhed er afgørende for resultatet.'),
    P('Tæpper, væg til væg', 'Tæpper og sisal', '',
      [['Typer', 'Uld og syntetisk'], ['Montering', 'Spændes eller limes']],
      ['Blødt, varmt og lyddæmpende. Mærkbar forskel i soveværelser og på kontorer.',
        'Uld er mest eksklusivt og holder sig pænt længe. Syntetisk er billigere og nemmere at rense.'],
      'Sisal giver et mere råt og naturligt udtryk.',
      'Spændes på sømlister med underlag, eller limes fast. Underlaget skal være plant.',
      'Soveværelser, trapper, kontorer og rum, hvor lyden skal dæmpes.',
      'Spørg til kæledyr, allergi og gulvvarme, før du anbefaler en kvalitet.'),
    P('Sisal', 'Tæpper og sisal', '',
      [['Materiale', 'Naturfiber'], ['Bruges til', 'Væg til væg og trapper']],
      ['Naturmateriale med et råt og eksklusivt udtryk.',
        'Meget slidstærkt og flot på trapper, både som løber og i fuld bredde.'],
      'Uldtæppe er blødere at gå på og tåler pletter bedre.',
      'Limes fast væg til væg. På trapper monteres det som løber eller fuldt beklædt trin.',
      'Trapper, gange, stuer og kunder, der vil have et naturligt materiale.',
      'Tåler ikke vand og får let pletter. Ikke til køkken, bad eller entré med våde sko. Føles hårdere under bare fødder.'),
    P('Trapper i træ', 'Trægulve', '',
      [['Arbejde', 'Slibning, behandling eller ny beklædning']],
      ['Trappen kan slibes og behandles, så den passer til det nye gulv.',
        'Trin kan også beklædes med træ, tæppe eller sisal.'],
      '',
      'Afhænger af trappens stand og opbygning. Se den altid selv, før du giver en pris.',
      'Kunder, der får nyt gulv eller gulvslibning og har en trappe i samme rum.',
      'Trapper tager lang tid pr. kvadratmeter. Regn i trin og ikke i kvadratmeter.'),
    P('Gulvslibning og finish', 'Behandling', '',
      [['Finish', 'Lak, olie, hårdvoksolie, lud og sæbe']],
      ['Lak er nemmest at holde og giver den stærkeste overflade.',
        'Olie giver et mat og naturligt udtryk og kan repareres lokalt, men skal plejes.',
        'Lud og sæbe holder fyr og douglas lyse, men kræver jævnlig sæbevask.'],
      '',
      'Vi sliber i flere omgange, spartler fuger efter aftale og lægger den valgte finish.',
      'Alle trægulve med nok slidlag tilbage.',
      'Mål slidlaget på lamelgulve, før du lover en slibning. Fortæl om tørretid, og hvornår møblerne må ind.'),
    P('Fodlister og afslutninger', 'Tilbehør', '',
      [['Typer', 'Fodlister, fejelister, overgangsskinner']],
      ['Nye lister gør det færdige resultat skarpere og er nemme at sælge med.',
        'Overgange mellem rum og gulvtyper skal aftales på forhånd.'],
      '',
      'Sømmes eller limes og fuges mod væggen. Males efter aftale.',
      'Næsten alle gulvopgaver.',
      'Spørg, om de gamle lister skal genbruges. De går ofte i stykker ved nedtagning.'),
    P('Undergulv og fugt', 'Tilbehør', '',
      [['Underlag', 'Gulvspånplade, beton, strøer']],
      ['Et godt gulv starter med underlaget. Det skal være plant, fast og tørt.',
        'Beton skal fugtmåles, før der limes træ på.'],
      '',
      'Opretning med spartel eller nye plader. Fugtspærre, hvor det er nødvendigt.',
      'Alle opgaver, hvor vi ikke kender underlaget på forhånd.',
      'Tag forbehold for underlaget i tilbuddet, hvis det ikke kan ses ved besigtigelsen.')
  ];

  async function initSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS kb_tools (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        name TEXT NOT NULL, model TEXT, serial TEXT,
        handed_at TEXT, value NUMERIC, condition TEXT,
        status TEXT NOT NULL DEFAULT 'udleveret', returned_at TEXT,
        note TEXT, photo_url TEXT,
        created_by INTEGER, created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS kb_tools_user_idx ON kb_tools(user_id);
      CREATE TABLE IF NOT EXISTS kb_tool_people (
        user_id INTEGER PRIMARY KEY, car TEXT, fuel_card TEXT,
        updated_by INTEGER, updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS kb_products (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL, category TEXT, supplier TEXT, image_url TEXT,
        specs JSONB NOT NULL DEFAULT '[]', points JSONB NOT NULL DEFAULT '[]',
        alternative TEXT, mounting TEXT, good_for TEXT, watch_out TEXT,
        draft INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0,
        updated_by INTEGER, updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    const seeded = await pgOne("SELECT value FROM app_settings WHERE key='kbx_products_seeded'");
    if (!seeded) {
      if (!(await pgOne('SELECT id FROM kb_products LIMIT 1'))) {
        for (let i = 0; i < SEED.length; i++) {
          const p = SEED[i];
          await pool.query(`INSERT INTO kb_products (name, category, supplier, specs, points, alternative, mounting, good_for, watch_out, draft, sort_order)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
            [p.name, p.category, p.supplier, JSON.stringify(p.specs.map(s => ({ label: s[0], value: s[1] }))), JSON.stringify(p.points), p.alternative, p.mounting, p.good_for, p.watch_out, p.draft, i + 1]);
        }
      }
      await pool.query("INSERT INTO app_settings (key,value) VALUES ('kbx_products_seeded','1') ON CONFLICT (key) DO NOTHING");
    }
  }

  // ── Værktøjsregister ──────────────────────────────────────────────────────
  const edit = panelAccess('knowledge');
  app.get('/api/kbx/tools', auth, edit, asyncRoute(async (req, res) => {
    const people = (await pool.query(`SELECT u.id, u.name, u.avatar_url, k.car, k.fuel_card FROM users u LEFT JOIN kb_tool_people k ON k.user_id=u.id WHERE u.active=1 AND COALESCE(u.worker_type,'employee')='employee' ORDER BY lower(u.name)`)).rows;
    const tools = (await pool.query(`SELECT t.*, u.name AS user_name FROM kb_tools t LEFT JOIN users u ON u.id=t.user_id ORDER BY (t.status='afleveret'), t.handed_at NULLS LAST, t.id`)).rows;
    // Værktøj hos en medarbejder, der ikke længere er aktiv, skal stadig kunne ses.
    const known = new Set(people.map(p => p.id));
    const gone = [];
    tools.forEach(t => { if (t.user_id && !known.has(t.user_id)) { known.add(t.user_id); gone.push({ id: t.user_id, name: t.user_name || 'Tidligere medarbejder', avatar_url: null, inactive: true }); } });
    res.json({ people: people.concat(gone), tools });
  }));
  // v3.63.0 — bil og benzinkort pr. medarbejder (Martin: "skrive hvad Bil og benzin kort de har i toppen af hver medarbejder").
  app.put('/api/kbx/people/:userId', auth, edit, asyncRoute(async (req, res) => {
    const u = await pgOne('SELECT id FROM users WHERE id=$1', [req.params.userId]);
    if (!u) return res.status(404).json({ error: 'Medarbejderen findes ikke' });
    const b = req.body || {};
    const old = (await pgOne('SELECT car, fuel_card FROM kb_tool_people WHERE user_id=$1', [u.id])) || {};
    const car = 'car' in b ? (clip(b.car, 120) || null) : (old.car || null);
    const fuel = 'fuel_card' in b ? (clip(b.fuel_card, 120) || null) : (old.fuel_card || null);
    res.json(await pgOne(`INSERT INTO kb_tool_people (user_id, car, fuel_card, updated_by) VALUES ($1,$2,$3,$4)
      ON CONFLICT (user_id) DO UPDATE SET car=EXCLUDED.car, fuel_card=EXCLUDED.fuel_card, updated_by=EXCLUDED.updated_by, updated_at=now() RETURNING user_id, car, fuel_card`, [u.id, car, fuel, req.user.id]));
  }));
  app.get('/api/kbx/tools/mine', auth, asyncRoute(async (req, res) => {
    const me = (await pgOne('SELECT car, fuel_card FROM kb_tool_people WHERE user_id=$1', [req.user.id])) || {};
    res.json({ car: me.car || null, fuel_card: me.fuel_card || null,
      tools: (await pool.query(`SELECT id, name, model, serial, handed_at, value, condition, status, returned_at, photo_url, note, (created_by=user_id) AS self_added FROM kb_tools WHERE user_id=$1 AND status<>'afleveret' ORDER BY handed_at NULLS LAST, id`, [req.user.id])).rows });
  }));
  // v3.63.0 — medarbejderen kan selv skrive værktøj på sin egen liste (Martin: "ved en knap kan
  // tilføje noget selv, han må dog ikke kunne slette"). Kun tilføje, altid på sig selv; ret og slet
  // sker stadig kun fra kontoret.
  app.post('/api/kbx/tools/mine', auth, asyncRoute(async (req, res) => {
    const b = req.body || {};
    const name = clip(b.name, 120);
    if (!name) return res.status(400).json({ error: 'Skriv hvad det er for et værktøj' });
    const n = (await pgOne(`SELECT count(*)::int AS n FROM kb_tools WHERE created_by=$1 AND user_id=$1 AND created_at > now() - interval '1 day'`, [req.user.id])).n;
    if (n >= 50) return res.status(429).json({ error: 'Du har tilføjet mange ting i dag. Sig det til kontoret, hvis der mangler mere.' });
    const photo = /^https:\/\//.test(String(b.photo_url || '')) ? clip(b.photo_url, 600) : null;
    res.json(await pgOne(`INSERT INTO kb_tools (user_id,name,model,serial,handed_at,status,note,photo_url,created_by)
      VALUES ($1,$2,$3,$4,$5,'udleveret',$6,$7,$1) RETURNING id, name, model, serial, handed_at, status, note, photo_url`,
      [req.user.id, name, clip(b.model, 120) || null, clip(b.serial, 80) || null, new Date().toISOString().slice(0, 10), clip(b.note, 500) || null, photo]));
  }));
  function toolBody(b) {
    const value = b.value === '' || b.value == null ? null : Number(String(b.value).replace(/\./g, '').replace(',', '.'));
    const status = STATUS.includes(b.status) ? b.status : 'udleveret';
    return { user_id: b.user_id ? Number(b.user_id) : null, name: clip(b.name, 120), model: clip(b.model, 120) || null, serial: clip(b.serial, 80) || null,
      handed_at: dateOrNull(b.handed_at), value: Number.isFinite(value) && value >= 0 ? value : null, condition: clip(b.condition, 120) || null, status,
      returned_at: status === 'afleveret' ? (dateOrNull(b.returned_at) || new Date().toISOString().slice(0, 10)) : null, note: clip(b.note, 500) || null, photo_url: clip(b.photo_url, 600) || null };
  }
  app.post('/api/kbx/tools', auth, edit, asyncRoute(async (req, res) => {
    const t = toolBody(req.body || {});
    if (!t.name) return res.status(400).json({ error: 'Skriv hvad det er for et værktøj' });
    if (t.user_id && !(await pgOne('SELECT id FROM users WHERE id=$1', [t.user_id]))) return res.status(400).json({ error: 'Medarbejderen findes ikke' });
    const r = await pgOne(`INSERT INTO kb_tools (user_id,name,model,serial,handed_at,value,condition,status,returned_at,note,photo_url,created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`, [t.user_id, t.name, t.model, t.serial, t.handed_at, t.value, t.condition, t.status, t.returned_at, t.note, t.photo_url, req.user.id]);
    res.json(r);
  }));
  app.put('/api/kbx/tools/:id', auth, edit, asyncRoute(async (req, res) => {
    const old = await pgOne('SELECT * FROM kb_tools WHERE id=$1', [req.params.id]);
    if (!old) return res.status(404).json({ error: 'Værktøjet findes ikke' });
    const t = toolBody({ ...old, ...(req.body || {}) });
    if (!t.name) return res.status(400).json({ error: 'Skriv hvad det er for et værktøj' });
    const r = await pgOne(`UPDATE kb_tools SET user_id=$2,name=$3,model=$4,serial=$5,handed_at=$6,value=$7,condition=$8,status=$9,returned_at=$10,note=$11,photo_url=$12 WHERE id=$1 RETURNING *`,
      [old.id, t.user_id, t.name, t.model, t.serial, t.handed_at, t.value, t.condition, t.status, t.returned_at, t.note, t.photo_url]);
    res.json(r);
  }));
  app.delete('/api/kbx/tools/:id', auth, edit, asyncRoute(async (req, res) => {
    await pool.query('DELETE FROM kb_tools WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  }));

  // ── Produktviden ──────────────────────────────────────────────────────────
  app.get('/api/kbx/products', auth, asyncRoute(async (req, res) => {
    res.json({ products: (await pool.query('SELECT * FROM kb_products ORDER BY sort_order, id')).rows });
  }));
  function prodBody(b) {
    const specs = (Array.isArray(b.specs) ? b.specs : []).map(s => ({ label: clip(s && s.label, 40), value: clip(s && s.value, 80) })).filter(s => s.label && s.value).slice(0, 8);
    const points = (Array.isArray(b.points) ? b.points : []).map(p => clip(p, 400)).filter(Boolean).slice(0, 10);
    return { name: clip(b.name, 120), category: clip(b.category, 60) || null, supplier: clip(b.supplier, 80) || null, image_url: clip(b.image_url, 600) || null, specs, points,
      alternative: clip(b.alternative, 800) || null, mounting: clip(b.mounting, 800) || null, good_for: clip(b.good_for, 500) || null, watch_out: clip(b.watch_out, 500) || null, draft: b.draft ? 1 : 0 };
  }
  app.post('/api/kbx/products', auth, edit, asyncRoute(async (req, res) => {
    const p = prodBody(req.body || {});
    if (!p.name) return res.status(400).json({ error: 'Produktet skal have et navn' });
    const so = (await pgOne('SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM kb_products')).n;
    res.json(await pgOne(`INSERT INTO kb_products (name,category,supplier,image_url,specs,points,alternative,mounting,good_for,watch_out,draft,sort_order,updated_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [p.name, p.category, p.supplier, p.image_url, JSON.stringify(p.specs), JSON.stringify(p.points), p.alternative, p.mounting, p.good_for, p.watch_out, p.draft, so, req.user.id]));
  }));
  app.put('/api/kbx/products/:id', auth, edit, asyncRoute(async (req, res) => {
    const old = await pgOne('SELECT * FROM kb_products WHERE id=$1', [req.params.id]);
    if (!old) return res.status(404).json({ error: 'Produktet findes ikke' });
    const p = prodBody({ ...old, ...(req.body || {}) });
    if (!p.name) return res.status(400).json({ error: 'Produktet skal have et navn' });
    res.json(await pgOne(`UPDATE kb_products SET name=$2,category=$3,supplier=$4,image_url=$5,specs=$6,points=$7,alternative=$8,mounting=$9,good_for=$10,watch_out=$11,draft=$12,updated_by=$13,updated_at=now() WHERE id=$1 RETURNING *`,
      [old.id, p.name, p.category, p.supplier, p.image_url, JSON.stringify(p.specs), JSON.stringify(p.points), p.alternative, p.mounting, p.good_for, p.watch_out, p.draft, req.user.id]));
  }));
  app.delete('/api/kbx/products/:id', auth, edit, asyncRoute(async (req, res) => {
    await pool.query('DELETE FROM kb_products WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  }));
  return { initSchema, _test: { SEED } };
};
