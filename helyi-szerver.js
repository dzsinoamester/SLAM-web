#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   SLAM — HELYI ÉLŐ SZERVER (127.0.0.1)

   Egyetlen parancs, ami MINDENT kiszolgál helyben — külső tárhely,
   Vercel és PHP nélkül:

     • statikus fájlokat (index.html, blogok, képek, stb.)
     • az /api/tarolo tárolót — ugyanazzal a felülettel, mint a
       Vercel Function (GET olvasás, POST mentés titkos fejléccel,
       "null" = törlés), csak helyben, JSON-fájlokban:
         ?f=tarolo    → adatok/tarolo.json   (posztok, akciók, műsorrend)
         ?f=mostszol  → mostszol.json        (most szóló szám)
         ?f=playlist  → playlist.json        (mai lejátszási lista)

   Ezért az oldalaknak SEMMIT nem kell állítani: a slam-adatok.js
   és a lejátszó elsőként az "api/tarolo"-t próbálja, ami itt
   helyben működik.

   INDÍTÁS:   node helyi-szerver.js          →  http://127.0.0.1:8099
   PORT:      SLAM_HELYI_PORT=5500 node helyi-szerver.js
   (A blogok automatikus generálásához a blog-figyelo.js külön fut,
    a szokásos 5510-es porton — a kettő egymás mellett él.)

   A mentés titka ugyanaz, mint a weboldalon (a slam-adatok.js-ben
   és a radio-sync.js-ben) — helyi használatra ez elég.
   ══════════════════════════════════════════════════════════════════════ */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ARCHIVUM_EPIT = require('./archivum-gen').epit;   /* adásarchívum index (musor/) */

const PORT = Number(process.env.SLAM_HELYI_PORT) || 8099;
const ROOT = __dirname;
const SECRET = 'slam-7f3c9e21x5';
const MAX_BYTES = 2097152;                       /* 2 MB, mint a Vercel-függvényben */

/* a három "fájl" — ugyanazok, amiket a Vercel Blob-ban is tárolunk */
const FILES = {
  tarolo: path.join('adatok', 'tarolo.json'),
  mostszol: 'mostszol.json',
  playlist: 'playlist.json'
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.php': 'text/plain; charset=utf-8',           /* nyers forrás — a lánc kihagyja */
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.aac': 'audio/aac', '.flac': 'audio/flac',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf'
};

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

/* ---------- /api/tarolo — a tároló helyben ---------- */

function fileKey(q) {
  const f = String(q.get('f') || 'tarolo').replace(/\.json$/, '');
  return Object.prototype.hasOwnProperty.call(FILES, f) ? f : null;
}

function apiHandler(req, res, q) {
  res.setHeader('Cache-Control', 'no-store');

  const key = fileKey(q);
  if (!key) { sendJson(res, 400, { ok: false, err: 'f' }); return; }
  const target = path.join(ROOT, FILES[key]);

  /* ---------- olvasás ---------- */
  if (req.method === 'GET') {
    fs.readFile(target, 'utf8', function (err, data) {
      if (err) {
        /* üres tároló: tarolónál {} jön (mint a Vercel-függvénynél),
           a mostszol/playlist hiányzik → 404, hogy a tartalékra essenek */
        if (key === 'tarolo') { sendJson(res, 200, {}); return; }
        res.statusCode = 404;
        res.end('');
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(data);
    });
    return;
  }

  /* ---------- írás ---------- */
  if (req.method === 'POST') {
    if ((req.headers['x-slam-secret'] || '') !== SECRET) {
      sendJson(res, 403, { ok: false, err: 'titok' }); return;
    }
    const chunks = [];
    let size = 0, over = false;
    req.on('data', function (c) {
      size += c.length;
      if (size > MAX_BYTES) { over = true; req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', function () {
      if (over) { sendJson(res, 413, { ok: false, err: 'meret' }); return; }
      const raw = Buffer.concat(chunks).toString('utf8');
      let decoded = null;
      if (raw.trim()) {
        try { decoded = JSON.parse(raw); }
        catch (e) { sendJson(res, 400, { ok: false, err: 'json' }); return; }
      }
      if (decoded === null) {
        /* "null" = nincs adat → töröljük a régi fájlt (relé jelzése) */
        if (key === 'tarolo') { sendJson(res, 400, { ok: false, err: 'json' }); return; }
        fs.unlink(target, function () {           /* nem létezett → semmi gond */
          sendJson(res, 200, { ok: true, deleted: true });
        });
        return;
      }
      /* atomikus csere: előbb .tmp, majd átnevezés */
      const tmp = target + '.tmp';
      fs.writeFile(tmp, raw, 'utf8', function (werr) {
        if (werr) { sendJson(res, 500, { ok: false, err: 'write' }); return; }
        fs.rename(tmp, target, function (rerr) {
          if (rerr) { try { fs.unlinkSync(tmp); } catch (e) {} sendJson(res, 500, { ok: false, err: 'rename' }); return; }
          sendJson(res, 200, { ok: true });
        });
      });
    });
    return;
  }

  sendJson(res, 405, { ok: false, err: 'method' });
}

/* ---------- /api/fiok — a fiok.php HELYI tükörképe ----------
   Ugyanazok a VIPONTOK és JSON-válaszok, hogy a Fiókom overlay
   (slam-all.js) helyben is teljes értékűn működjön:
     GET  /api/fiok?m=me              → { ok, user }
     POST /api/fiok?m=regisztracio    → { nev, email, jelszo }
     POST /api/fiok?m=bejelentkezes   → { email, jelszo, remember }
     POST /api/fiok?m=kijelentkezes   → kijelentkeztet
     POST /api/fiok?m=mentes          → { kedvencek?, beallitasok? }
   Az adatok ugyanabban az adatok/fiokok.json-ban laknak, mint a
   PHP verziónál; a jelszó itt scrypt-tel hash-elődik (helyi
   fejlesztésre — az éles PHP-s bcrypt fiókokkal NEM keveredik).
   A session helyben memóriában él (szerverújraindítás = kilépés). */

const FIOK_FILE = path.join(ROOT, 'adatok', 'fiokok.json');
const FIOK_SESSIONS = new Map();                 /* token → email */
const FIOK_MIN_JELSZO = 8;

function fiokScrypt(jelszo) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(jelszo), salt, 32);
  return 'scrypt$' + salt.toString('hex') + '$' + hash.toString('hex');
}

function fiokEllenoriz(jelszo, tarolt) {
  try {
    const p = String(tarolt).split('$');
    if (p[0] !== 'scrypt') return false;
    const hash = crypto.scryptSync(String(jelszo), Buffer.from(p[1], 'hex'), 32);
    const taroltBuf = Buffer.from(p[2], 'hex');
    return hash.length === taroltBuf.length && crypto.timingSafeEqual(hash, taroltBuf);
  } catch (e) { return false; }
}

function fiokBetolt(cb) {
  fs.readFile(FIOK_FILE, 'utf8', function (err, data) {
    if (err) return cb(null, { felhasznalok: [] });
    try {
      const d = JSON.parse(data);
      if (!d || !Array.isArray(d.felhasznalok)) return cb(null, { felhasznalok: [] });
      cb(null, d);
    } catch (e) { cb(e); }
  });
}

function fiokMent(d, cb) {
  fs.mkdir(path.dirname(FIOK_FILE), { recursive: true }, function () {
    const tmp = FIOK_FILE + '.tmp';
    fs.writeFile(tmp, JSON.stringify(d, null, 2), 'utf8', function (werr) {
      if (werr) return cb(werr);
      fs.rename(tmp, FIOK_FILE, cb);
    });
  });
}

function fiokPublikus(u) {
  return {
    nev: u.nev,
    email: u.email,
    letrehozas: u.letrehozas,
    kedvencek: u.kedvencek || [],
    beallitasok: u.beallitasok || {}
  };
}

function cookieKiolvas(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(function (part) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function sutiKuld(res, token, remember) {
  const maxAge = remember ? 60 * 60 * 24 * 30 : 0;   /* 0 = munkameneti süti */
  let c = 'slam_fiok=' + encodeURIComponent(token) + '; Path=/; HttpOnly; SameSite=Lax';
  if (maxAge) c += '; Max-Age=' + maxAge;
  res.setHeader('Set-Cookie', c);
}

function bodyOlvass(req, cb) {
  const chunks = [];
  let size = 0, over = false;
  req.on('data', function (c) {
    size += c.length;
    if (size > 16384) { over = true; req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', function () {
    if (over) return cb(new Error('túl nagy'));
    try { cb(null, JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
    catch (e) { cb(e); }
  });
}

function fiokHandler(req, res, q) {
  res.setHeader('Cache-Control', 'no-store');
  const m = String(q.get('m') || '');
  const ck = cookieKiolvas(req);
  const token = ck['slam_fiok'] || '';

  function aktualis(d) {
    const email = FIOK_SESSIONS.get(token);
    if (!email) return null;
    return d.felhasznalok.find(function (u) { return u.email === email; }) || null;
  }

  if (m === 'me') {
    return fiokBetolt(function (err, d) {
      if (err) return sendJson(res, 500, { ok: false, err: 'olvasási hiba' });
      const u = aktualis(d);
      sendJson(res, 200, { ok: true, user: u ? fiokPublikus(u) : null });
    });
  }

  /* GET végpont — a POST-ellenőrzés ELŐTT, hogy lehessen kérni */
  if (m === 'export') {
    return fiokBetolt(function (err, d) {
      if (err) return sendJson(res, 500, { ok: false, err: 'olvasási hiba' });
      const u = aktualis(d);
      if (!u) return sendJson(res, 401, { ok: false, err: 'Nincs bejelentkezve.' });
      sendJson(res, 200, {
        ok: true,
        exportalas: new Date().toISOString(),
        adatok: fiokPublikus(u)
      });
    });
  }

  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, err: 'method' });

  bodyOlvass(req, function (err, inb) {
    if (err) return sendJson(res, 400, { ok: false, err: 'hibás JSON' });

    if (m === 'regisztracio') {
      const email = String(inb.email || '').trim().toLowerCase();
      const nev = String(inb.nev || '').trim();
      const jelszo = String(inb.jelszo || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { ok: false, err: 'Érvénytelen e-mail cím.' });
      if (nev.length < 2) return sendJson(res, 400, { ok: false, err: 'A név legalább 2 karakter legyen.' });
      if (jelszo.length < FIOK_MIN_JELSZO) return sendJson(res, 400, { ok: false, err: 'A jelszó legalább 8 karakter legyen.' });
      return fiokBetolt(function (e2, d) {
        if (e2) return sendJson(res, 500, { ok: false, err: 'olvasási hiba' });
        if (d.felhasznalok.some(function (u) { return u.email === email; })) {
          return sendJson(res, 409, { ok: false, err: 'Ez az e-mail cím már foglalt. Jelentkezz be inkább!' });
        }
        const u = { email: email, nev: nev, hash: fiokScrypt(jelszo), letrehozas: new Date().toISOString(), kedvencek: [], beallitasok: {} };
        d.felhasznalok.push(u);
        fiokMent(d, function (werr) {
          if (werr) return sendJson(res, 500, { ok: false, err: 'Nem sikerült menteni — próbáld újra.' });
          const t = crypto.randomBytes(24).toString('hex');
          FIOK_SESSIONS.set(t, email);
          sutiKuld(res, t, false);
          sendJson(res, 200, { ok: true, user: fiokPublikus(u) });
        });
      });
    }

    if (m === 'bejelentkezes') {
      const email = String(inb.email || '').trim().toLowerCase();
      const jelszo = String(inb.jelszo || '');
      return fiokBetolt(function (e2, d) {
        if (e2) return sendJson(res, 500, { ok: false, err: 'olvasási hiba' });
        const u = d.felhasznalok.find(function (x) { return x.email === email; });
        /* idő-kiegyenlítés: hiányzó felhasználónál is fut egy ellenőrzés */
        const ok = u ? fiokEllenoriz(jelszo, u.hash)
                     : (fiokEllenoriz(jelszo, fiokScrypt('tartalek-jo-hosszusu-jelszo')) && false);
        if (!ok) return sendJson(res, 401, { ok: false, err: 'Hibás e-mail cím vagy jelszó.' });
        const t = crypto.randomBytes(24).toString('hex');
        FIOK_SESSIONS.set(t, email);
        sutiKuld(res, t, !!inb.remember);
        sendJson(res, 200, { ok: true, user: fiokPublikus(u) });
      });
    }

    if (m === 'kijelentkezes') {
      FIOK_SESSIONS.delete(token);
      res.setHeader('Set-Cookie', 'slam_fiok=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      return sendJson(res, 200, { ok: true });
    }

    if (m === 'mentes') {
      return fiokBetolt(function (e2, d) {
        if (e2) return sendJson(res, 500, { ok: false, err: 'olvasási hiba' });
        const u = aktualis(d);
        if (!u) return sendJson(res, 401, { ok: false, err: 'Nincs bejelentkezve.' });
        if (Array.isArray(inb.kedvencek)) u.kedvencek = inb.kedvencek;
        if (inb.beallitasok && typeof inb.beallitasok === 'object') u.beallitasok = inb.beallitasok;
        fiokMent(d, function (werr) {
          if (werr) return sendJson(res, 500, { ok: false, err: 'Nem sikerült menteni.' });
          sendJson(res, 200, { ok: true, user: fiokPublikus(u) });
        });
      });
    }

    if (m === 'torles') {
      const jelszo = String(inb.jelszo || '');
      return fiokBetolt(function (e2, d) {
        if (e2) return sendJson(res, 500, { ok: false, err: 'olvasási hiba' });
        const u = aktualis(d);
        if (!u) return sendJson(res, 401, { ok: false, err: 'Nincs bejelentkezve.' });
        if (!fiokEllenoriz(jelszo, u.hash)) {
          return sendJson(res, 401, { ok: false, err: 'Hibás jelszó — a törléshez a saját jelszavad kell.' });
        }
        d.felhasznalok = d.felhasznalok.filter(function (x) { return x.email !== u.email; });
        fiokMent(d, function (werr) {
          if (werr) return sendJson(res, 500, { ok: false, err: 'Nem sikerült törölni — próbáld újra.' });
          FIOK_SESSIONS.delete(token);
          res.setHeader('Set-Cookie', 'slam_fiok=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
          sendJson(res, 200, { ok: true });
        });
      });
    }

    sendJson(res, 400, { ok: false, err: 'ismeretlen művelet' });
  });
}

/* ---------- statikus fájlok ----------
   Ugyanaz a viselkedés, mint a .htaccess-ben a szerveren:
     • /musorok.html → 301 → /musorok      (`.html` levágása az URL-ről)
     • /musorok      → a musorok.html szolgálja ki
     • nem található → a 404.html oldal, 404-es státusszal               */

function send404Page(res, rel) {
  fs.readFile(path.join(ROOT, '404.html'), 'utf8', function (e, html) {
    if (e) {                                     /* nincs 404-oldal → régi szöveges válasz */
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('404 — nincs ilyen fájl: ' + rel);
      return;
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(html);
  });
}

function staticHandler(req, res, pathname, marIde) {
  /* 1) `*.html` az URL-ből lemetszve (a .htaccess 301-je helyi tükörképe).
        A marIde jelzi, hogy belső .html-újraírásból jöttünk — arra nem megy
        újra az átirányítás (külében végtelen körben forogna). */
  if (!marIde && pathname.endsWith('.html')) {
    const relHtml = path.normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
    const targetHtml = path.join(ROOT, relHtml);
    if (targetHtml.startsWith(ROOT) && fs.existsSync(targetHtml) && fs.statSync(targetHtml).isFile()) {
      /* a query string megmarad (pl. ?nev=...) — a .htaccess is automatikusan
         hozzáfűzi az eredetit, ha az új útvonalban nincs kérdőjel */
      const qIdx = req.url.indexOf('?');
      const query = qIdx === -1 ? '' : req.url.slice(qIdx);
      const dest = (relHtml === 'index.html' ? '/' : pathname.slice(0, -5)) + query;
      res.statusCode = 301;
      res.setHeader('Location', dest);
      res.setHeader('Cache-Control', 'no-store');   /* fejlesztés: ne ragadjon be a böngészőbe */
      return res.end('Átirányítás → ' + dest);
    }
    /* nem létező `.html` → essen végig a normál úton, a végén a 404-oldal jön */
  }

  if (pathname === '/') pathname = '/index.html';
  const rel = path.normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
  const target = path.join(ROOT, rel);
  /* biztonság: ne lehessen kitörni a webgyökérből */
  if (!target.startsWith(ROOT)) { res.statusCode = 403; return res.end('403'); }

  fs.stat(target, function (err, st) {
    if (err || !st.isFile()) {
      /* 2) kiterjesztés nélküli kérés → próbáljuk `.html`-ben (belső újraírás) */
      if (!path.extname(rel)) {
        const alt = target + '.html';
        if (alt.startsWith(ROOT) && fs.existsSync(alt) && fs.statSync(alt).isFile()) {
          return staticHandler(req, res, pathname + '.html', true);
        }
      }
      /* 3) nem található → a 404-oldal */
      return send404Page(res, rel);
    }
    const mime = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'no-store');    /* fejlesztés: mindig friss */
    res.setHeader('Accept-Ranges', 'bytes');

    /* ---------- RANGE (206) — a böngésző így tud seekelni a nagy
       hang/videó fájlokon (pl. 57 MB-os archívum-felvétel) ---------- */
    const kor = req.headers.range;
    if (kor && /^bytes=/.test(kor)) {
      const resz = kor.slice(6).split(',')[0].split('-');
      let start = resz[0] === '' ? null : parseInt(resz[0], 10);
      let end   = resz[1] === '' ? null : parseInt(resz[1], 10);
      if (start === null && end !== null) {           /* pl. bytes=-500 (utolsó N bajt) */
        start = Math.max(0, st.size - end);
        end = st.size - 1;
      } else {
        if (end === null || end >= st.size) end = st.size - 1;
        if (start === null || isNaN(start)) start = 0;
      }
      if (isNaN(start) || start > end || start >= st.size) {
        res.statusCode = 416;
        res.setHeader('Content-Range', 'bytes */' + st.size);
        return res.end();
      }
      res.statusCode = 206;
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + st.size);
      res.setHeader('Content-Length', end - start + 1);
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(target, { start: start, end: end }).pipe(res);
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', st.size);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(target).pipe(res);
  });
}

/* ---------- szerver ---------- */

const server = http.createServer(function (req, res) {
  const u = new URL(req.url, 'http://127.0.0.1');
  /* CORS — a fiók-végpont credentiales fetch-szel hívódik
     (credentials: 'include', hogy a session-süti utazhasson). A böngésző
     ilyenkor NEM fogadja el a '*' wildcardot: pontos Origin-ekot kell
     visszaküldeni, ÉS ott kell lennie az Allow-Credentials: true-nek.
     Ezért a kérés Origin-fejlécét tükrözzük vissza (ha van), különben
     file://-ről, másik portról (Five Server, Live Server) vagy a
     távoli gépről megnyitva a böngésző letiltaná a választ — ez okozta
     a "fiók-szolgáltatás most nem elérhető" hibát. */
  const origin = req.headers.origin;
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');   /* kell a wildcard NÉLKÜLI Origin mellé */
  if (origin) res.setHeader('Vary', 'Origin');                 /* proxik/gyorsítótár: ne keverje az originöket */
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Slam-Secret');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }

  if (u.pathname === '/api/tarolo') { apiHandler(req, res, u.searchParams); return; }
  if (u.pathname === '/api/fiok') { fiokHandler(req, res, u.searchParams); return; }
  /* adásarchívum: élő szken a musor/ mappából (nincs szükség kézi generálásra) */
  if (u.pathname === '/api/archivum') {
    return ARCHIVUM_EPIT(function (err, index) {
      if (err) return sendJson(res, 500, { ok: false, err: 'archívum-olvasási hiba' });
      sendJson(res, 200, index);
    });
  }
  if (u.pathname.startsWith('/api/')) { sendJson(res, 404, { ok: false, err: 'nincs ilyen api' }); return; }
  staticHandler(req, res, u.pathname);
});

server.listen(PORT, '127.0.0.1', function () {
  console.log('SLAM helyi élő szerver: http://127.0.0.1:' + PORT);
  console.log('  • oldalak:     http://127.0.0.1:' + PORT + '/  (az .html nélküli URL-ek is mennek)');
  console.log('  • tároló:      http://127.0.0.1:' + PORT + '/api/tarolo?f=tarolo');
  console.log('  • fiók:        http://127.0.0.1:' + PORT + '/api/fiok?m=me');
  console.log('  • blogok:      node blog-figyelo.js   (külön ablak, 5510)');
  console.log('  • relé:        node radio-sync.js     (külön ablak)');
});
