/* ============================================================
   SLAM — radio-sync.js
   "Most szól" + lejátszási előzmény RELÉ a rádiószerver felől.

   MIÉRT KELL? A listen2myradio Icecast-szerver mostantól küldi
   a szám-adatot (status.xsl "Current Song" mező), de a böngésző
   CORS-hiba miatt NEM tudja közvetlenül lekérdezni (nincs
   Access-Control-Allow-Origin fejléc, és https oldalról mixed
   content lenne). Ez a kis szkript helyben lekérdezi, és a
   webgyökérbe írja JSON-ban — az oldalak ugyanúgy lekérdezik,
   mint a korábbi mostszol.txt-t.

   MIT CSINÁL:
     • 10 másodpercenként lekéri a status.xsl-t, kinyeri a
       "Current Song" (Előadó - Cím) mezőt,
     • kiírja a webgyökérbe: mostszol.json  {title, artist}
     • a PlayIt Live playitlive.db PlayoutLogItems táblájából
       (mai zenék, pontos indítási időkkel) + az aktuális
       számból felépíti a playlist.json-t (ma játszott dalok
       legújabb elöl, a most szóló élő jelöléssel).

   INDÍTÁS:  node radio-sync.js     (a webgyökérből)
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const STATUS_URL = 'http://uk22freenew.listen2myradio.com:33152/status.xsl';
const DB_PATH    = 'C:/ProgramData/PlayIt Live/playitlive.db';
const OUT_DIR    = __dirname;              /* a webgyökér */
const POLL_MS    = 10000;                  /* status.xsl lekérdezés */
const MAX_ITEMS  = 120;                    /* ennyi legfrissebb szám marad a playlist.json-ban */

/* ---------- távoli frissítés (opcionális) --------------------------
   ALAPÉRTELMÉZETTEN KIKAPCSOLVA: helyi használatnál (node helyi-szerver.js)
   a relé közvetlenül a helyi fájlokba ír (mostszol.json, playlist.json),
   amiket a helyi szerver kiszolgál — nincs szükség push-ra.
   Vercel-oldalhoz: SLAM_PUSH_URL=https://slamradio.vercel.app/api/tarolo
   node radio-sync.js   (a Blob tárolóba tölt, ?f=mostszol / ?f=playlist).
   A titok ugyanaz, mint a weboldali slam-adatok.js-ben! */
const REMOTE_PUSH_URL    = process.env.SLAM_PUSH_URL || '';
const REMOTE_PUSH_SECRET = 'slam-7f3c9e21x5';

/* ---------- segédfüggvények ---------- */

function parseStatusHtml(html) {
  /* <td>Current Song:</td><td class="streamdata">Alesso - Upside Down</td> */
  const m = html.match(/Current Song:<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i);
  if (!m) return '';
  return m[1]
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/<[^>]+>/g, '')
    /* görbe idézőjelek → sima, hogy az iTunes-keresés is találjon */
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .trim();
}

/* A status.xsl kódolása szerverenként/változattól függően lehet
   UTF-8 (a jelenlegi: `charset=UTF-8`) vagy a régi windows-1252.
   Az ékezetes magyar címek ettől "DÃFÃ•R" alakban torzulnak, ha
   rosszul olvassuk — ezért AUTO-DETEKTÁLÁSSAL olvasunk: szigorú
   UTF-8-ként próbáljuk, és csak érvénytelen szekvencia esetén
   esünk vissza a windows-1252-re. Így mindkét esetben jó lesz. */
function decodeStatus(buf) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch (e) {
    return new TextDecoder('windows-1252').decode(buf);   /* régi szerverkódolás */
  }
}

function splitTrack(s) {
  s = (s || '').trim();
  if (!s || s === '-' || s === '–') return { artist: '', title: '' };   /* üres placeholder a szerveren */
  const i = s.indexOf(' - ');
  if (i > -1) {
    let artist = s.slice(0, i).trim();
    /* a YouTube-forrású tételeknél az "Előadó - Topic" alak jelenik
       meg — a "- Topic" csatorna-jelzést levágjuk */
    artist = artist.replace(/\s*-\s*Topic$/i, '');
    return { artist: artist, title: s.slice(i + 3).trim() };
  }
  return { artist: '', title: s };
}

/* A PlayIt Live "2026-10-10 19:35:07.4596309Z" alakú időbélyege
   VALÓDI UTC (ellenőrizve: a 21:05-kor helyben szólt szám sora
   19:05Z, a 23:22-kor indulóé 21:22Z). Ezért a Z-t MEGHAGYJUK,
   a Date pedig automatikusan a helyi időzónára konvertál — a
   fmtHM pedig már helyi órát/percet ad ki. */
function parseDbTime(s) {
  const iso = String(s).replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
  const d = new Date(iso);   /* Z → UTC-ként értelmezve, helyire konvertálva */
  return isNaN(d) ? null : d;
}

function fmtHM(d) {
  if (!d) return '';
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function todayTracks() {
  try {
    const db = new DatabaseSync(DB_PATH, { readOnly: true });
    /* csak a legújabb ~400 tétel (≈20 óra) — a szűrés HELYI
       dátum szerint történik, mert a DB időbélyege UTC */
    const rows = db.prepare(
      'SELECT ActualStartTime, TrackDescription FROM PlayoutLogItems ' +
      'WHERE Type = 1 AND SoftDeleted = 0 ' +
      'ORDER BY ActualStartTime DESC LIMIT 400'
    ).all();
    db.close();

    const now = new Date();
    const todayKey = now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');

    return rows
      .map(function (r) {
        const d = parseDbTime(r.ActualStartTime);
        if (!d) return null;
        /* csak a MAI (helyi dátumú) számok maradjanak */
        const rowKey = d.getFullYear() + '-' +
          String(d.getMonth() + 1).padStart(2, '0') + '-' +
          String(d.getDate()).padStart(2, '0');
        if (rowKey !== todayKey) return null;
        const tr = splitTrack(r.TrackDescription);
        return { time: fmtHM(d), artist: tr.artist, title: tr.title };
      })
      .filter(function (x) { return x && !!x.title; });
  } catch (e) {
    console.warn('[radio-sync] PlayIt DB olvasási hiba:', e.message);
    return null;   /* null = nem sikerült, ne írjuk felül a korábbi playlistet */
  }
}

/* ---------- távoli feltöltés (csak ha változott) ---------- */

/* Az InfinityFree ingyenes tárhelyei "aes.js" anti-bot kihívással
   védik az oldalt: az első kérésre egy HTML-t kapsz, amiben három
   hex-blokk van (a=kulcs, b=IV, c=titkosított véletlen). A böngésző
   az aes.js-szel kiszámolja a __test cookie-t és újratölt — mi
   szerverről ugyanazt kiszámoljuk (AES-128-CBC) és a cookie-val
   megyünk tovább. A választ is ellenőrizzük: a kihívás is 200-as,
   ezért csak a {"ok":true} választ fogadjuk el sikernek. */
let botCookie = null;   /* érvényes __test cookie — ha van, az első próbát ezzel tesszük */

function solveAntiBot(html) {
  const pick = function (name) {
    const needle = name + '=toNumbers("';
    const i = html.indexOf(needle);
    if (i < 0) return null;
    const j = html.indexOf('"', i + needle.length);
    return j < 0 ? null : html.slice(i + needle.length, j);
  };
  const ha = pick('a'), hb = pick('b'), hc = pick('c');
  if (!ha || !hb || !hc) return null;
  const key = Buffer.from(ha, 'hex'), iv = Buffer.from(hb, 'hex'), ct = Buffer.from(hc, 'hex');
  try {
    const d = crypto.createDecipheriv('aes-128-cbc', key, iv);   /* PKCS7 kitöltés */
    return Buffer.concat([d.update(ct), d.final()]).toString('hex');
  } catch (e) {
    try {
      const d = crypto.createDecipheriv('aes-128-cbc', key, iv);
      d.setAutoPadding(false);                                    /* padding nélkül */
      return Buffer.concat([d.update(ct), d.final()]).toString('hex');
    } catch (e2) { return null; }
  }
}

async function pushOnce(file, txt, cookie) {
  /* Content-Type: text/plain — a Vercel Function nyers szövegként kapja
     a törzset (így a "null" = törlés is értelemszerűen átjön) */
  const headers = { 'Content-Type': 'text/plain', 'X-Slam-Secret': REMOTE_PUSH_SECRET };
  if (cookie) headers['Cookie'] = '__test=' + cookie;
  const res = await fetch(REMOTE_PUSH_URL + '?f=' + file, {
    method: 'POST', headers: headers, body: txt, signal: AbortSignal.timeout(15000)
  });
  const body = await res.text();
  return { ok: res.ok && body.indexOf('"ok":true') > -1, status: res.status, body: body };
}

const lastPushed = {};
async function pushIfChanged(file, dataOrNull) {
  if (!REMOTE_PUSH_URL) return;
  const txt = dataOrNull === null ? 'null' : JSON.stringify(dataOrNull);
  if (lastPushed[file] === txt) return;
  try {
    let r = await pushOnce(file, txt, botCookie);
    /* kihívás jött (anti-bot HTML) -> megfejtjük a cookie-t és újrapróbáljuk */
    if (!r.ok && r.body.indexOf('slowAES') > -1) {
      const home = await fetch(new URL(REMOTE_PUSH_URL).origin + '/', { signal: AbortSignal.timeout(15000) });
      botCookie = solveAntiBot(await home.text());
      if (botCookie) r = await pushOnce(file, txt, botCookie);
    }
    if (!r.ok) {
      delete lastPushed[file];           /* hiba -> a következő körben újrapróbáljuk */
      console.warn('[radio-sync] távoli push hiba (' + file + '): HTTP ' + r.status +
        ' | ' + String(r.body).slice(0, 100) +
        ' — az /api/tarolo fenn van a Vercel-oldalon, és a Blob tároló be van kötve?');
      return;
    }
    lastPushed[file] = txt;
    console.log('[radio-sync] ' + file + ' feltöltve: ' + new URL(REMOTE_PUSH_URL).host);
  } catch (e) {
    delete lastPushed[file];
    console.warn('[radio-sync] távoli push hiba (' + file + '):', e.message);
  }
}

/* ---------- fájl-írás csak ha változott ---------- */
const lastWritten = {};
/* Az időbélyeg (updated / updatedAt) ÖNMAGÁBAN nem számít változásnak.
   Ha igen, minden poll-ciklusban "új" a tartalom → felesleges lemezírás,
   felesleges távoli push, és — mert a böngésző live-reload-ja a
   fájlváltozást figyeli — 10 mpenként újratölti az admin/űrlap oldalakat,
   lemossa a félbehagyott beírásokat. Így a fájl csak akkor frissül (és az
   időbélyeg is csak akkor), ha a TÉNYLEGES adat megváltozott. */
function stabilTartalom(txt) {
  try {
    const o = JSON.parse(txt);
    delete o.updated;
    delete o.updatedAt;
    return JSON.stringify(o);
  } catch (e) { return String(txt); }
}
function writeIfChanged(file, obj) {
  const txt = JSON.stringify(obj);
  if (lastWritten[file] === txt) return;
  if (lastWritten[file] !== undefined && stabilTartalom(lastWritten[file]) === stabilTartalom(txt)) {
    lastWritten[file] = txt;        /* csak az időbélyeg mozdult → nincs írás */
    return;
  }
  const final = path.join(OUT_DIR, file);
  const tmp = final + '.tmp';
  fs.writeFileSync(tmp, txt, 'utf8');
  fs.renameSync(tmp, final);              /* atomikus csere — a böngésző sose lát félkész fájlt */
  lastWritten[file] = txt;
  console.log('[radio-sync] ' + file + ' frissítve (' + new Date().toLocaleTimeString('hu-HU') + ')');
  pushIfChanged(file, obj).catch(function () {});
}

/* ---------- fő ciklus ---------- */
let current = null;        /* { artist, title, since } — az éppen szóló szám */
let prevKey = '';

async function poll() {
  /* 1) rádiószerver: Current Song */
  let song = '';
  try {
    const res = await fetch(STATUS_URL, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      /* kódolás auto-detektálva (UTF-8 vagy a régi windows-1252) —
         így az ékezetes címek egyik kóddal sem torzulnak */
      const buf = Buffer.from(await res.arrayBuffer());
      song = parseStatusHtml(decodeStatus(buf));
    }
  } catch (e) {
    console.warn('[radio-sync] status.xsl hiba:', e.message);
  }

  const tr = splitTrack(song);
  const key = (tr.artist + '|' + tr.title).toLowerCase();
  if (tr.title && key !== prevKey) {
    prevKey = key;
    current = { artist: tr.artist, title: tr.title, since: new Date() };
    console.log('[radio-sync] MOST SZÓL: ' + current.artist + ' — ' + current.title);
  }

  /* 2) mostszol.json — a lejátszó-sávok és a visual-radio ezt kérdezik le */
  const npTitle  = tr.title  || (current && current.title)  || '';
  const npArtist = tr.artist || (current && current.artist) || '';
  if (npTitle) {
    writeIfChanged('mostszol.json', {
      title: npTitle,
      artist: npArtist,
      updatedAt: new Date().toISOString()
    });
  } else {
    /* nincs érvényes adat (szünet / üres placeholder) -> töröljük a
       régi fájlt, hogy az oldalak a fallback-re (vagy az alap
       feliratra) álljanak vissza, ne egy elavult számot mutassanak */
    try {
      fs.unlinkSync(path.join(OUT_DIR, 'mostszol.json'));
      delete lastWritten['mostszol.json'];
      console.log('[radio-sync] mostszol.json törölve (nincs adat a szerveren)');
    } catch (e) {} /* nem létezett -> semmi tennivaló */
    pushIfChanged('mostszol.json', null).catch(function () {}); /* a távolin is töröljük */
  }

  /* 3) playlist.json — mai előzmény a PlayIt naplóból + az aktuális szám */
  const items = todayTracks();
  if (items) {
    if (current) {
      const curKey = (current.artist + '|' + current.title).toLowerCase();
      if (!items.length || ((items[0].artist + '|' + items[0].title).toLowerCase() !== curKey)) {
        items.unshift({ time: fmtHM(current.since), artist: current.artist, title: current.title, live: true });
      } else {
        items[0].live = true;
      }
    }
    writeIfChanged('playlist.json', {
      updated: new Date().toISOString(),
      current: current ? { artist: current.artist, title: current.title } : null,
      items: items.slice(0, MAX_ITEMS)
    });
  }
}

(async function run() {
  for (;;) {
    try { await poll(); } catch (e) { console.warn('[radio-sync]', e.message); }
    await new Promise(function (r) { setTimeout(r, POLL_MS); });
  }
})();
