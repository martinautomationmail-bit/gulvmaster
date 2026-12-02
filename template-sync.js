// SKABELONER ⇄ PRODUKTER (Martin, dec. 2026: "skabelonerne poster der valgt er
// ikke dynamisk med de produkter der faktisk er valgt … Kan du fikse det så
// alle de skabeloner der er retter sig? nu som i fremtiden? og hvis den mangler
// nogle produkter fordi de slettet så vælg det tætteste på").
//
// Princip: en skabelonlinje er et LINK til et produkt + skabelonens egne valg
// (antal, rabat, sumvisning). Navn/beskrivelse, enhed, kost- og salgspris og
// note hentes altid live fra produktet, når skabelonen læses. Peger linjen på
// et slettet (active=0) eller ukendt produkt — eller har den slet intet
// produkt — kobles den til det nærmeste aktive produkt, og koblingen gemmes,
// så skabelonen retter sig selv én gang for alle.

const STOP = new Set(['af', 'og', 'x', 'i', 'med', 'til', 'pr', 'inkl', 'inkluderer', 'the', 'a', 'paa', 'på', 'for', 'en', 'et']);

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\*\*/g, '')
    .replace(/&/g, ' og ')
    .replace(/m2|m²|kvm/g, ' m2 ')
    .replace(/[^a-z0-9æøåéü]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function stem(w) {
  if (/^\d/.test(w) || w.length < 5) return w;
  return w.replace(/(erne|ene|eren|erne|ning|ninger|er|en|et|e|s)$/, '');
}
function tokens(s) {
  return norm(s).split(' ').filter(w => w && !STOP.has(w)).map(stem);
}
function numbers(s) { return (norm(s).match(/\d+/g) || []).filter(n => n !== '2' || true); }
function trigrams(s) {
  const t = ' ' + norm(s).replace(/\s+/g, '') + ' ';
  const out = new Map();
  for (let i = 0; i < t.length - 2; i++) { const g = t.slice(i, i + 3); out.set(g, (out.get(g) || 0) + 1); }
  return out;
}
function dice(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0, na = 0, nb = 0;
  for (const v of a.values()) na += v;
  for (const v of b.values()) nb += v;
  for (const [k, v] of a) if (b.has(k)) inter += Math.min(v, b.get(k));
  return 2 * inter / (na + nb);
}
function tokenDice(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let i = 0; for (const x of A) if (B.has(x)) i++;
  return 2 * i / (A.size + B.size);
}
function unitKind(u) {
  const s = norm(u);
  if (/m2/.test(s)) return 'm2';
  if (/time|timepris/.test(s)) return 'time';
  if (/meter|lbm|^m$/.test(s)) return 'm';
  if (/stk|styk/.test(s)) return 'stk';
  return s;
}
function firstLine(desc) { return String(desc || '').split('\n')[0].replace(/\*\*/g, '').trim(); }

function score(query, product, unit) {
  const q = norm(query), p = norm(product.name);
  if (!q || !p) return 0;
  if (q === p) return 1;
  let s = 0.6 * tokenDice(tokens(query), tokens(product.name)) + 0.4 * dice(trigrams(query), trigrams(product.name));
  // Tal (22mm, 38mm, 420x70x15, 6,5) skal passe — ellers er det et andet produkt.
  const qn = numbers(query), pn = numbers(product.name);
  if (qn.length && pn.length) {
    const hit = qn.filter(n => pn.includes(n)).length;
    if (!hit) s -= 0.25; else s += 0.05 * Math.min(hit, 2);
  } else if (qn.length && !pn.length) s -= 0.05;
  if (unit && product.unit && unitKind(unit) === unitKind(product.unit)) s += 0.04;
  return Math.max(0, Math.min(0.99, s));
}

const THRESHOLD = 0.5;

function bestMatch(queries, unit, active) {
  let best = null, bestScore = 0;
  for (const p of active) {
    let sc = 0;
    for (const q of queries) if (q) sc = Math.max(sc, score(q, p, unit));
    // Ved lige score: foretræk produktet med pris > 0 og senest oprettet (højest id).
    if (sc > bestScore + 1e-9 || (best && Math.abs(sc - bestScore) < 1e-9 && ((Number(p.sell_price) > 0) - (Number(best.sell_price) > 0) || p.id - best.id) > 0)) {
      best = p; bestScore = sc;
    }
  }
  return bestScore >= THRESHOLD ? { product: best, score: bestScore } : null;
}

function productLineText(p) { return p.description ? p.name + '\n' + p.description : p.name; }

function applyProduct(line, p) {
  return Object.assign({}, line, {
    product_id: p.id,
    description: productLineText(p),
    unit: p.unit || line.unit || 'stk',
    cost_price: Number(p.cost_price) || 0,
    sell_price: Number(p.sell_price) || 0,
    product_type: p.product_type || line.product_type || null,
    note: p.note || ''
  });
}

// Løser én skabelons linjer. Returnerer { lines, changed, report[] }.
// changed = koblingen (product_id) er ændret og bør gemmes.
function resolveLines(lines, byId, active) {
  const out = [], report = [];
  let changed = false;
  for (const raw of (Array.isArray(lines) ? lines : [])) {
    const line = Object.assign({}, raw);
    delete line._unlinked; delete line._relinked_from;
    if (line.line_type === 'text') { out.push(line); continue; }
    const pid = line.product_id != null && line.product_id !== '' ? Number(line.product_id) : null;
    const linked = pid ? byId.get(pid) : null;
    if (linked && Number(linked.active) === 1) { out.push(applyProduct(line, linked)); continue; }
    const desc = firstLine(line.description);
    if (!desc && !linked) { out.push(line); continue; } // tom linje — lad være
    const m = bestMatch([linked && linked.name, desc], line.unit, active);
    if (m) {
      const nl = applyProduct(line, m.product);
      out.push(nl);
      changed = true;
      report.push({ from: desc || (linked && linked.name), old_product_id: pid, to: m.product.name, product_id: m.product.id, score: Math.round(m.score * 100) / 100 });
    } else {
      line._unlinked = true;
      if (pid) { line.product_id = null; changed = true; }
      out.push(line);
      report.push({ from: desc, old_product_id: pid, to: null });
    }
  }
  return { lines: out, changed, report };
}

function createTemplateSync({ pool }) {
  async function loadProducts() {
    const r = await pool.query('SELECT id,name,description,unit,cost_price,sell_price,product_type,note,active FROM products');
    const byId = new Map(r.rows.map(p => [Number(p.id), p]));
    const active = r.rows.filter(p => Number(p.active) === 1 && String(p.name || '').trim());
    return { byId, active };
  }
  function parseLines(v) { if (Array.isArray(v)) return v; try { return JSON.parse(v || '[]'); } catch (_) { return []; } }
  // Gemmer kun det, der skal huskes: koblingen. Tekst/priser hentes altid live,
  // men gemmes også, så en skabelon aldrig står med forældede tal i databasen.
  function storable(lines) { return lines.map(l => { const c = Object.assign({}, l); delete c._unlinked; return c; }); }

  async function resolveAll({ persist = true } = {}) {
    const { byId, active } = await loadProducts();
    const rows = (await pool.query('SELECT * FROM quote_templates ORDER BY name ASC')).rows;
    const report = [];
    for (const t of rows) {
      const before = JSON.stringify(parseLines(t.lines));
      const r = resolveLines(parseLines(t.lines), byId, active);
      t.lines = r.lines;
      if (r.report.length) report.push({ template_id: t.id, template: t.name, changes: r.report });
      if (persist && JSON.stringify(storable(r.lines)) !== before) {
        await pool.query('UPDATE quote_templates SET lines=$1 WHERE id=$2', [JSON.stringify(storable(r.lines)), t.id]);
      }
    }
    return { templates: rows, report };
  }
  async function resolveOne(lines) {
    const { byId, active } = await loadProducts();
    return resolveLines(parseLines(lines), byId, active);
  }
  return { resolveAll, resolveOne, _score: score, _bestMatch: bestMatch };
}

module.exports = { createTemplateSync, resolveLines, score, bestMatch };
