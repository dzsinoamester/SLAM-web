/* ============================================================
   SLAM — /api/tarolo  (Vercel Function)
   A régi adatok.php ÉS a save-np.php tárolók helyettesítője:
   a Vercel nem futtat PHP-t, ezért az adatok egy Vercel Blob
   tárolóban élnek, külön "fájlokként". Ugyanaz a HTTP-felület,
   mint a régi PHP-ban volt:

     GET  /api/tarolo?f=tarolo     → nyilvános olvasás (a JSON rekord)
     GET  /api/tarolo?f=mostszol   → "most szól" JSON (a relay írja)
     GET  /api/tarolo?f=playlist   → mai lejátszási lista (a relay írja)
     POST /api/tarolo?f=...        → írás, X-Slam-Secret fejléccel;
                                     "null" törli a fájlt (mostszol/playlist)
     OPTIONS                       → CORS előkérdezés

   A radio-sync.js (a gépeden futó relé) IDE küldi a mostszol.json
   és playlist.json adatokat; az oldalak innen olvassák őket
   (slam-adatok.js fallback-láncon keresztül).

   TITOK: ugyanaz, mint a régi PHP-ban (a kliens-oldali
   slam-adatok.js-ben és a radio-sync.js-ben is ez van) —
   személyes eszközhöz elég, nem helyettesít valódi
   jogosultság-kezelést.

   TELEPÍTÉS / BUILD:
     a) A meglévő api/tarolo.js EGYBUNDLIZOTT fájl — csak töltsd
        fel az oldallal együtt, a Vercel automatikusan üzembe helyezi.
     b) Ha módosítod ezt a forrást, építsd újra (a @vercel/blob
        csomag kell hozzá):
        npm install @vercel/blob esbuild
        npx esbuild build/tarolo-src.js --bundle --platform=node \
          --format=cjs --target=node18 --outfile=api/tarolo.js

   BEÁLLÍTÁS a Vercel dashboardban (egyszeri):
     Storage → Create Blob store (ajánlott: PRIVATE, frankfurti régió)
     → Connect to Project → slamradio (Production + Preview).
     Ez automatikusan hozzáadja a szükséges környezeti változókat
     (BLOB_STORE_ID + VERCEL_OIDC_TOKEN) — külön titok nem kell.
   ============================================================ */

const { get, put, del } = require('@vercel/blob');

/* a három "fájl" a tárolóban — a ?f= paraméter választja ki */
const FILES = {
  tarolo: 'tarolo.json',       /* posztok, akciók, műsorrend-felülírások */
  mostszol: 'mostszol.json',   /* most szóló szám (radio-sync.js) */
  playlist: 'playlist.json'    /* mai lejátszási lista (radio-sync.js) */
};
const SECRET = 'slam-7f3c9e21x5';
const MAX_BYTES = 2097152;        /* 2 MB felső határ, mint a PHP-ban */
const CACHE_MAX_AGE = 60;         /* másodperc — a Blob minimuma */

/* A tároló lehet private vagy public — a függvény az első sikeres
   műveletből megtanulja, és utána ahhoz ragaszkodik. */
let storeAccess = null;

function isNotFound(err) {
  return !!err && (err.name === 'BlobNotFoundError' ||
    (err.constructor && err.constructor.name === 'BlobNotFoundError'));
}

/* a relé "mostszol.json"-t küld (?f=mostszol.json) — levágjuk a toldalékot,
   akárcsak a régi save-np.php tette */
function fileKey(q) {
  const f = String(q && q.f ? q.f : 'tarolo').replace(/\.json$/, '');
  return Object.prototype.hasOwnProperty.call(FILES, f) ? f : null;
}

/* ---------- olvasás: a legfrissebb tartalom, CDN-gyorsítótár nélkül ---------- */
async function readStore(pathname) {
  const tries = storeAccess ? [storeAccess] : ['private', 'public'];
  let lastErr = null;
  for (const access of tries) {
    try {
      const got = await get(pathname, { access, useCache: false });
      storeAccess = access;
      if (!got || !got.stream) return null;
      return await new Response(got.stream).text();
    } catch (err) {
      if (isNotFound(err)) { storeAccess = access; return null; }  /* üres tároló */
      lastErr = err;
    }
  }
  throw lastErr;
}

/* ---------- írás: felülírás engedélyezve, rövid CDN-élettartammal ---------- */
async function writeStore(pathname, raw) {
  const tries = storeAccess ? [storeAccess] : ['private', 'public'];
  let lastErr = null;
  for (const access of tries) {
    try {
      const res = await put(pathname, raw, {
        access,
        allowOverwrite: true,
        cacheControlMaxAge: CACHE_MAX_AGE
      });
      storeAccess = access;
      return res;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

/* ---------- törlés (a relé "null"-t küld, ha nincs adat) ---------- */
async function deleteStore(pathname) {
  const tries = storeAccess ? [storeAccess] : ['private', 'public'];
  let lastErr = null;
  for (const access of tries) {
    try {
      await del(pathname);
      storeAccess = access;
      return true;
    } catch (err) {
      if (isNotFound(err)) { storeAccess = access; return true; }  /* már nem létezett */
      lastErr = err;
    }
  }
  throw lastErr;
}

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

module.exports = async function handler(req, res) {
  /* a böngészős admin / a helyi relé (radio-sync.js) is erről olvas/ír */
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Slam-Secret');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }

  res.setHeader('Cache-Control', 'no-store');

  const key = fileKey(req.query);
  if (!key) { sendJson(res, 400, { ok: false, err: 'f' }); return; }
  const pathname = FILES[key];

  try {
    /* ---------- olvasás: bárki, kulcs nélkül ---------- */
    if (req.method === 'GET') {
      const raw = await readStore(pathname);
      if (raw == null) {
        /* az adattároló üres esetén {} jön (mint a régi adatok.php);
           a mostszol/playlist hiányzik → sima 404, hogy az olvasók
           a tartalékra (helyi fájl / alapfelirat) állhassanak vissza */
        if (key === 'tarolo') { sendJson(res, 200, {}); return; }
        res.statusCode = 404;
        res.end('');
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(raw);
      return;
    }

    /* ---------- írás: titkos fejléc kell ---------- */
    if (req.method === 'POST') {
      const given = req.headers['x-slam-secret'] || '';
      if (given !== SECRET) { sendJson(res, 403, { ok: false, err: 'titok' }); return; }

      const body = req.body;
      let raw;
      if (typeof body === 'string') raw = body;
      else if (Buffer.isBuffer(body)) raw = body.toString('utf8');
      else raw = body == null ? '' : JSON.stringify(body);

      if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) {
        sendJson(res, 413, { ok: false, err: 'meret' }); return;
      }

      let decoded = null;
      if (raw.trim()) {
        try { decoded = JSON.parse(raw); }                  /* csak JSON (vagy "null") mehet */
        catch (e) { sendJson(res, 400, { ok: false, err: 'json' }); return; }
      }

      if (decoded === null) {
        /* nincs érvényes adat -> töröljük a régi fájlt is, hogy ne egy
           elavult számot mutasson az oldal (a relé így jelez) */
        if (key === 'tarolo') { sendJson(res, 400, { ok: false, err: 'json' }); return; }
        await deleteStore(pathname);
        sendJson(res, 200, { ok: true, deleted: true });
        return;
      }

      await writeStore(pathname, raw);
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 405, { ok: false, err: 'method' });
  } catch (err) {
    const msg = String((err && err.message) || err);
    /* a "nincs bekötve" hibát érthető magyar üzenettel jelezzük,
       hogy az admin pontosan tudja, mi a teendő */
    const nincsKonfig = /BLOB|OIDC|token|store|credential|config/i.test(msg);
    sendJson(res, 503, {
      ok: false,
      err: nincsKonfig
        ? 'a Vercel Blob tároló nincs bekötve — a dashboardban: Storage → Connect to Project, majd töltsd fel újra az oldalt'
        : msg
    });
  }
};
