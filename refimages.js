// v3.1.0 — Videnscenter › Referencebilleder (design B: mappeliste til venstre).
// Mapper (med undermapper) og billeder. Selve billed-bytes ligger i stored_files
// (original + lille JPEG-miniature lavet i browseren), så alt bor i programmets
// egen database. Adgang: GET for alle med login, skriv kræver panelAccess('knowledge').
// Hele mapper/valgte billeder hentes som .zip (store-only zip, ingen ekstra pakker).
const zlib = require('zlib');
let CRC_T = null;
function crc32(buf) {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
  if (!CRC_T) { CRC_T = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c; } }
  let c = -1; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

module.exports = function (app, ctx) {
  const { pool, pgOne, auth, panelAccess, authOrQueryToken, asyncRoute, storedFileUrl } = ctx;

  async function initSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ref_folders (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        parent_id INTEGER REFERENCES ref_folders(id) ON DELETE CASCADE,
        sort_order INTEGER DEFAULT 0,
        created_by INTEGER,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS ref_images (
        id SERIAL PRIMARY KEY,
        folder_id INTEGER REFERENCES ref_folders(id) ON DELETE CASCADE,
        file_id INTEGER NOT NULL,
        thumb_id INTEGER,
        filename TEXT NOT NULL,
        mime TEXT,
        size INTEGER,
        width INTEGER,
        height INTEGER,
        created_by INTEGER,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS ref_images_folder_idx ON ref_images(folder_id);
    `);
  }

  const rel = u => String(u).replace(/^https?:\/\/[^/]+/, '');
  const imgOut = r => ({
    id: r.id, folder_id: r.folder_id, filename: r.filename, mime: r.mime, size: r.size,
    width: r.width, height: r.height, created_at: r.created_at, created_by_name: r.created_by_name || null,
    url: rel(storedFileUrl(r.file_id, r.filename)),
    thumb: rel(r.thumb_id ? storedFileUrl(r.thumb_id, 'thumb.jpg') : storedFileUrl(r.file_id, r.filename))
  });

  async function descendantIds(rootId) {
    const r = await pool.query(`WITH RECURSIVE t AS (SELECT id FROM ref_folders WHERE id=$1 UNION ALL SELECT f.id FROM ref_folders f JOIN t ON f.parent_id=t.id) SELECT id FROM t`, [rootId]);
    return r.rows.map(x => x.id);
  }
  function cleanName(s) { return String(s || '').replace(/[\/\\]/g, '-').trim().slice(0, 120); }

  // ── MAPPER ──
  app.get('/api/ref/folders', auth, asyncRoute(async (req, res) => {
    const f = await pool.query('SELECT id, name, parent_id, sort_order FROM ref_folders ORDER BY sort_order, lower(name)');
    const c = await pool.query('SELECT folder_id, COUNT(*)::int n FROM ref_images GROUP BY folder_id');
    const cnt = {}; c.rows.forEach(r => { cnt[r.folder_id == null ? 'none' : r.folder_id] = r.n; });
    const total = c.rows.reduce((s, r) => s + r.n, 0);
    res.json({ folders: f.rows.map(r => ({ ...r, count: cnt[r.id] || 0 })), total, unsorted: cnt.none || 0 });
  }));
  app.post('/api/ref/folders', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const name = cleanName(req.body && req.body.name);
    if (!name) return res.status(400).json({ error: 'Giv mappen et navn' });
    const parent = req.body.parent_id ? Number(req.body.parent_id) : null;
    if (parent && !(await pgOne('SELECT id FROM ref_folders WHERE id=$1', [parent]))) return res.status(400).json({ error: 'Overmappen findes ikke' });
    const r = await pgOne('INSERT INTO ref_folders (name, parent_id, created_by) VALUES ($1,$2,$3) RETURNING *', [name, parent, req.user.id]);
    res.json(r);
  }));
  app.put('/api/ref/folders/:id', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const cur = await pgOne('SELECT * FROM ref_folders WHERE id=$1', [id]);
    if (!cur) return res.status(404).json({ error: 'Mappen findes ikke' });
    const b = req.body || {};
    const name = b.name !== undefined ? cleanName(b.name) : cur.name;
    if (!name) return res.status(400).json({ error: 'Giv mappen et navn' });
    let parent = cur.parent_id;
    if (b.parent_id !== undefined) {
      parent = b.parent_id ? Number(b.parent_id) : null;
      if (parent && (await descendantIds(id)).includes(parent)) return res.status(400).json({ error: 'En mappe kan ikke flyttes ind i sig selv' });
    }
    const r = await pgOne('UPDATE ref_folders SET name=$1, parent_id=$2 WHERE id=$3 RETURNING *', [name, parent, id]);
    res.json(r);
  }));
  app.delete('/api/ref/folders/:id', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const ids = await descendantIds(Number(req.params.id));
    if (!ids.length) return res.status(404).json({ error: 'Mappen findes ikke' });
    const imgs = await pool.query('SELECT file_id, thumb_id FROM ref_images WHERE folder_id = ANY($1)', [ids]);
    const fileIds = imgs.rows.flatMap(r => [r.file_id, r.thumb_id]).filter(Boolean);
    await pool.query('DELETE FROM ref_images WHERE folder_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM ref_folders WHERE id = ANY($1)', [ids]);
    if (fileIds.length) await pool.query('DELETE FROM stored_files WHERE id = ANY($1)', [fileIds]);
    res.json({ ok: true, deleted_images: imgs.rows.length });
  }));

  // ── BILLEDER ──
  app.get('/api/ref/images', auth, asyncRoute(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const params = []; const where = [];
    if (req.query.folder_id === 'none') where.push('i.folder_id IS NULL');
    else if (req.query.folder_id) {
      const ids = req.query.deep === '1' ? await descendantIds(Number(req.query.folder_id)) : [Number(req.query.folder_id)];
      params.push(ids); where.push(`i.folder_id = ANY($${params.length})`);
    }
    if (q) { params.push('%' + q + '%'); where.push(`i.filename ILIKE $${params.length}`); }
    const r = await pool.query(`SELECT i.*, u.name AS created_by_name FROM ref_images i LEFT JOIN users u ON u.id=i.created_by
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY i.created_at DESC, i.id DESC LIMIT 2000`, params);
    res.json(r.rows.map(imgOut));
  }));

  function parseDataUrl(s) {
    const m = String(s || '').match(/^data:([^;,]+);base64,(.+)$/);
    return m ? { mime: m[1].toLowerCase(), buf: Buffer.from(m[2], 'base64') } : null;
  }
  app.post('/api/ref/images', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const b = req.body || {};
    const main = parseDataUrl(b.data);
    if (!main) return res.status(400).json({ error: 'Ingen fil modtaget' });
    if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(main.mime)) return res.status(400).json({ error: 'Kun billeder (JPG, PNG, WEBP, GIF, HEIC) kan uploades' });
    if (main.buf.length > 25 * 1024 * 1024) return res.status(400).json({ error: 'Billedet er for stort (max 25 MB)' });
    const folder = b.folder_id ? Number(b.folder_id) : null;
    if (folder && !(await pgOne('SELECT id FROM ref_folders WHERE id=$1', [folder]))) return res.status(400).json({ error: 'Mappen findes ikke længere' });
    const filename = cleanName(b.filename) || 'billede.jpg';
    const f = await pgOne('INSERT INTO stored_files (filename, mime, data, size, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id', [filename, main.mime, main.buf, main.buf.length, req.user.id]);
    let thumbId = null;
    const th = parseDataUrl(b.thumb);
    if (th && th.mime === 'image/jpeg' && th.buf.length < 600 * 1024) {
      thumbId = (await pgOne('INSERT INTO stored_files (filename, mime, data, size, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id', ['thumb.jpg', 'image/jpeg', th.buf, th.buf.length, req.user.id])).id;
    }
    const r = await pgOne(`INSERT INTO ref_images (folder_id, file_id, thumb_id, filename, mime, size, width, height, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, [folder, f.id, thumbId, filename, main.mime, main.buf.length, Number(b.width) || null, Number(b.height) || null, req.user.id]);
    res.json(imgOut(r));
  }));
  app.put('/api/ref/images/:id', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const name = cleanName(req.body && req.body.filename);
    if (!name) return res.status(400).json({ error: 'Navnet må ikke være tomt' });
    const r = await pgOne('UPDATE ref_images SET filename=$1 WHERE id=$2 RETURNING *', [name, Number(req.params.id)]);
    if (!r) return res.status(404).json({ error: 'Billedet findes ikke' });
    await pool.query('UPDATE stored_files SET filename=$1 WHERE id=$2', [name, r.file_id]);
    res.json(imgOut(r));
  }));
  app.post('/api/ref/images/move', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const ids = (req.body.ids || []).map(Number).filter(Boolean);
    const folder = req.body.folder_id ? Number(req.body.folder_id) : null;
    if (!ids.length) return res.status(400).json({ error: 'Ingen billeder valgt' });
    await pool.query('UPDATE ref_images SET folder_id=$1 WHERE id = ANY($2)', [folder, ids]);
    res.json({ ok: true, moved: ids.length });
  }));
  app.post('/api/ref/images/delete', auth, panelAccess('knowledge'), asyncRoute(async (req, res) => {
    const ids = (req.body.ids || []).map(Number).filter(Boolean);
    if (!ids.length) return res.status(400).json({ error: 'Ingen billeder valgt' });
    const r = await pool.query('DELETE FROM ref_images WHERE id = ANY($1) RETURNING file_id, thumb_id', [ids]);
    const fileIds = r.rows.flatMap(x => [x.file_id, x.thumb_id]).filter(Boolean);
    if (fileIds.length) await pool.query('DELETE FROM stored_files WHERE id = ANY($1)', [fileIds]);
    res.json({ ok: true, deleted: r.rows.length });
  }));

  // ── ZIP-DOWNLOAD (store-only; billeder er allerede komprimerede) ──
  function dosTime(d) {
    return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  function buildZip(entries) {
    const parts = []; const central = []; let offset = 0;
    const { time, date } = dosTime(new Date());
    for (const e of entries) {
      const name = Buffer.from(e.name, 'utf8');
      const crc = crc32(e.data);
      const lh = Buffer.alloc(30);
      lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
      lh.writeUInt16LE(time, 10); lh.writeUInt16LE(date, 12); lh.writeUInt32LE(crc, 14);
      lh.writeUInt32LE(e.data.length, 18); lh.writeUInt32LE(e.data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
      parts.push(lh, name, e.data);
      const ch = Buffer.alloc(46);
      ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(0, 10);
      ch.writeUInt16LE(time, 12); ch.writeUInt16LE(date, 14); ch.writeUInt32LE(crc, 16);
      ch.writeUInt32LE(e.data.length, 20); ch.writeUInt32LE(e.data.length, 24); ch.writeUInt16LE(name.length, 28);
      ch.writeUInt32LE(offset, 42);
      central.push(ch, name);
      offset += 30 + name.length + e.data.length;
    }
    const cd = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, cd, end]);
  }
  app.get('/api/ref/zip', authOrQueryToken, asyncRoute(async (req, res) => {
    const all = await pool.query('SELECT id, name, parent_id FROM ref_folders');
    const byId = {}; all.rows.forEach(f => { byId[f.id] = f; });
    const pathOf = (id, stopAt) => { const p = []; let cur = byId[id]; while (cur && cur.id !== stopAt) { p.unshift(cur.name); cur = byId[cur.parent_id]; } return p; };
    let rows, root = null, zipName = 'Referencebilleder';
    if (req.query.ids) {
      const ids = String(req.query.ids).split(',').map(Number).filter(Boolean);
      rows = (await pool.query('SELECT i.id, i.folder_id, i.filename, s.data FROM ref_images i JOIN stored_files s ON s.id=i.file_id WHERE i.id = ANY($1)', [ids])).rows;
      zipName = 'Referencebilleder-valgte';
    } else if (req.query.folder_id) {
      root = Number(req.query.folder_id);
      if (!byId[root]) return res.status(404).send('Mappen findes ikke');
      const ids = await descendantIds(root);
      rows = (await pool.query('SELECT i.id, i.folder_id, i.filename, s.data FROM ref_images i JOIN stored_files s ON s.id=i.file_id WHERE i.folder_id = ANY($1)', [ids])).rows;
      zipName = byId[root].name;
    } else {
      rows = (await pool.query('SELECT i.id, i.folder_id, i.filename, s.data FROM ref_images i JOIN stored_files s ON s.id=i.file_id')).rows;
    }
    if (!rows.length) return res.status(404).send('Ingen billeder at hente');
    const used = new Set();
    const entries = rows.map(r => {
      const dir = req.query.ids ? [] : (r.folder_id ? pathOf(r.folder_id, root == null ? undefined : byId[root].parent_id) : ['Uden mappe']);
      let base = [...dir, r.filename].join('/');
      let name = base, n = 1;
      while (used.has(name.toLowerCase())) { const dot = base.lastIndexOf('.'); name = dot > 0 ? `${base.slice(0, dot)} (${++n})${base.slice(dot)}` : `${base} (${++n})`; }
      used.add(name.toLowerCase());
      return { name, data: r.data };
    });
    const buf = buildZip(entries);
    const safe = zipName.replace(/[^\wæøåÆØÅ .-]/g, '_');
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="${safe.replace(/[^\x20-\x7e]/g, '_')}.zip"; filename*=UTF-8''${encodeURIComponent(safe)}.zip`);
    res.send(buf);
  }));

  return { initSchema };
};
