/* ============================================================
   SLAM — archivum-gen.js
   Adásarchívum index: végigfut a musor/ mappa hangfájljain,
   összefűzi a kézzel szerkesztett musor/meta.json adataival,
   becsli a hosszt (MP3 fejléc + bitráta) és kiírja a
   musor/index.json fájlt.

   FUTTATÁS:  node archivum-gen.js
   MODUL:     const { epit } = require('./archivum-gen');
              epit(function (err, index) { ... });   // élő lekérdezéshez

   Az index szerkezete:
     { frissitve: ISO, tetelek: [
       { fajl, cim, musor, dj, datum, leiras, kep, hossz, meret }
     ]}   — hossz = másodperc (becslés, 0 = ismeretlen)
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const MAPPA = path.join(__dirname, 'musor');
const META   = path.join(MAPPA, 'meta.json');
const KIMENET_UT = path.join(MAPPA, 'index.json');

const HANG_KIEGESZITOK = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.aac', '.flac']);

/* ---------- ID3v2 + első MPEG-frame → bitrátás hosszbecslés ---------- */
function mp3Hossz(fajl, meret) {
  let fd;
  try {
    fd = fs.openSync(fajl, 'r');
    const fej = Buffer.alloc(10);
    if (fs.readSync(fd, fej, 0, 10, 0) < 10) return 0;
    let off = 0;
    if (fej.toString('latin1', 0, 3) === 'ID3') {
      const sz = ((fej[6] & 0x7f) << 21) | ((fej[7] & 0x7f) << 14) |
                 ((fej[8] & 0x7f) << 7)  | (fej[9] & 0x7f);
      off = 10 + sz + ((fej[5] & 0x10) ? 10 : 0);
    }
    const buf = Buffer.alloc(65536);
    const n = fs.readSync(fd, buf, 0, 65536, off);
    for (let i = 0; i < n - 4; i++) {
      if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) continue;
      const ver   = (buf[i + 1] >> 3) & 3;   /* 3=MPEG1 2=MPEG2 0=MPEG2.5 */
      const layer = (buf[i + 1] >> 1) & 3;   /* 1=Layer III */
      const bri   = (buf[i + 2] >> 4) & 15;
      const sri   = (buf[i + 2] >> 2) & 3;
      if (ver === 1 || layer === 0 || bri === 0 || bri === 15 || sri === 3) continue;
      const BIT = ver === 3
        ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
        : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
      const kbps = BIT[bri];
      if (!kbps) continue;
      const hangBajt = Math.max(0, meret - off);   /* ID3v1 (128 B) elhanyagolható */
      return Math.round((hangBajt * 8) / (kbps * 1000));
    }
  } catch (e) { /* nem MP3 / nem olvasható → 0 */ }
  finally { if (fd) { try { fs.closeSync(fd); } catch (e) {} } }
  return 0;
}

/* fájlnév → alapértelmezett cím (Lucas_Steve_Radio_173 → Lucas Steve Radio 173) */
function cimFajlnevbol(fajl) {
  return path.basename(fajl, path.extname(fajl)).replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/* ---------- index építése (aszcinkron) ---------- */
function epit(kesz) {
  fs.readdir(MAPPA, { withFileTypes: true }, function (err, bejegyzesek) {
    if (err) return kesz(err, null);
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(META, 'utf8')); } catch (e) { /* nincs/hibás meta → üres */ }

    const hangok = bejegyzesek.filter(function (d) {
      return d.isFile() && HANG_KIEGESZITOK.has(path.extname(d.name).toLowerCase());
    });
    if (!hangok.length) return kesz(null, { frissitve: new Date().toISOString(), tetelek: [] });

    const tetelek = hangok.map(function (d) {
      const ut = path.join(MAPPA, d.name);
      const st = fs.statSync(ut);
      const m = meta[d.name] || {};
      const ext = path.extname(d.name).toLowerCase();
      const hossz = (ext === '.mp3') ? mp3Hossz(ut, st.size) : 0;
      return {
        fajl:   d.name,
        cim:    m.cim    || cimFajlnevbol(d.name),
        musor:  m.musor  || '',
        dj:     m.dj     || '',
        datum:  m.datum  || st.mtime.toISOString().slice(0, 10),
        leiras: m.leiras || '',
        kep:    m.kep    || '',
        hossz:  hossz,
        meret:  st.size
      };
    });
    /* legújabb felvétel elöl */
    tetelek.sort(function (a, b) { return String(b.datum).localeCompare(String(a.datum)); });
    kesz(null, { frissitve: new Date().toISOString(), tetelek: tetelek });
  });
}

/* ---------- CLI ---------- */
if (require.main === module) {
  epit(function (err, index) {
    if (err) { console.error('Hiba:', err.message); process.exit(1); }
    fs.writeFileSync(KIMENET_UT, JSON.stringify(index, null, 2), 'utf8');
    console.log('Kész: musor/index.json — ' + index.tetelek.length + ' felvétel');
    index.tetelek.forEach(function (t) {
      const perc = t.hossz ? (Math.round(t.hossz / 60) + ' perc') : 'hossz: betöltéskor';
      console.log('  • ' + t.cim + ' (' + t.datum + ', ' + perc + ')');
    });
  });
}

module.exports = { epit: epit };
