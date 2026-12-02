/* ============================================================
   SLAM — slam-adatok.js
   A közös adattároló (bejegyzések, akciók, műsorrend-felülírások)
   egységes elérése. A régi PHP-s tároló (adatok.php) megszűnt —
   a Vercel nem futtat PHP-t — ezért ez a segéd automatikusan a
   legjobban elérhető forrást választja ki, sorban próbálkozva:

     0. http://127.0.0.1:8099/api/tarolo
                             → HELYI szerver (node elindit.js) — CSAK akkor,
                               ha az oldalt NEM onnan szolgálják ki (pl. Five
                               Server a 2. porton, vagy file://). Ilyenkor ez
                               az egyetlen, ami olvasható ÉS írható is.
     1. api/tarolo           → Vercel Function + Vercel Blob (írás is!)
     2. adatok.php?f=tarolo  → régi PHP-s tárhely (ha valaha újra élne)
     3. adatok/tarolo.json   → statikus JSON fájl (olvasás tartalékként)

   HASZNÁLAT az oldalakon (schedule-data.js ELŐTT betölteni):
     <script src="slam-adatok.js"></script>
     SLAM_ADATOK.get().then(function (record) { ... });   // olvasás
     SLAM_ADATOK.put(record).then(function () { ... });   // mentés (admin)

   A window.SLAM_ADATOK_URL felülírhatja az elsődleges címet
   (pl. helyi fejlesztésnél), ilyenkor csak azt próbálja.
   ============================================================ */
(function () {
  'use strict';

  var SECRET = 'slam-7f3c9e21x5';
  var OVERRIDE = window.SLAM_ADATOK_URL || '';

  /* HELYI FEJLESZTÉS: statikus kiszolgálóról (Five Server / Live Server a
     saját portján, vagy file://) megnyitva a RELATÍV "api/tarolo" nem
     írható — a mentés mindig hibás, az adat sehol sem jelenik meg. Ilyenkor
     először a HELYI szervert próbáljuk teljes címen (CORS-szal kiszolgált):
     az olvasható ÉS írható. Ha nem fut, csendben a régi sorrendre esünk
     vissza, így az éles (https) oldal viselkedése NEM változik.
     Felülítható: window.SLAM_HELYI_API */
  var HELYI = window.SLAM_HELYI_API || 'http://127.0.0.1:8099/api/tarolo';
  function helyiCim() {
    try {
      if (OVERRIDE) return '';
      var h = String(location.hostname || '');
      var port = String(location.port || '');
      var lokal = location.protocol === 'file:' || h === 'localhost' ||
                  h === '127.0.0.1' || h === '::1' || h === '[::1]';
      if (!lokal) return '';              /* éles oldal: sosem próbálkozik */
      if (port === '8099') return '';     /* már a helyi szerveren vagyunk */
      return HELYI;
    } catch (e) { return ''; }
  }
  var ELSO = helyiCim();
  var GET_URLS = OVERRIDE ? [OVERRIDE]
    : (ELSO ? [ELSO, 'api/tarolo', 'adatok.php?f=tarolo', 'adatok/tarolo.json']
            : ['api/tarolo', 'adatok.php?f=tarolo', 'adatok/tarolo.json']);
  var PUT_URLS = OVERRIDE ? [OVERRIDE]
    : (ELSO ? [ELSO, 'api/tarolo', 'adatok.php?f=tarolo']
            : ['api/tarolo', 'adatok.php?f=tarolo']);
  var CACHE_KEY = 'slam_adatok_url';   /* utoljára bevált olvasáci cím (sessionStorage) */

  function cachedUrl() { try { return sessionStorage.getItem(CACHE_KEY) || ''; } catch (e) { return ''; } }
  function rememberUrl(u) { try { sessionStorage.setItem(CACHE_KEY, u); } catch (e) {} }

  /* válasz-szöveg → rekord; a PHP-forrást / HTML-t hibaként jelzi */
  function parseRecord(txt) {
    var s = String(txt == null ? '' : txt).replace(/^\uFEFF/, '').trim();
    if (!s) return {};
    if (s.indexOf('<?php') === 0) throw new Error('a szerver NEM futtatja a PHP-t — adatok.php forrásként jön vissza');
    if (/^<!doctype|^<html/i.test(s)) throw new Error('HTML válasz érkezett JSON helyett');
    var rec = JSON.parse(s);                        /* érvénytelen JSON → kivétel */
    if (rec && rec.ok === false) throw new Error('szerverhiba: ' + (rec.err || 'ismeretlen'));
    return rec;
  }

  /* végigpróbálja a címeket; az első sikeres válasz nyer.
     emlekezzen = false: a fájlcímeket NE jegyezze meg az adattároló
     helyett (a sessionStorage csak a fő tároló címét őrzi) */
  function sorozat(urls, mkFetch, emlekezzen) {
    var idx = 0;
    function next() {
      if (idx >= urls.length) {
        return Promise.reject(new Error('egyetlen adatforrás sem érhető el: ' + urls.join(' | ')));
      }
      var url = urls[idx++];
      return Promise.resolve()
        .then(function () { return mkFetch(url); })
        .then(function (rec) {
          if (emlekezzen !== false) { rememberUrl(url); SLAM_ADATOK.url = url; }
          return rec;
        })
        .catch(function (err) {
          if (window.console && console.debug) {
            console.debug('SLAM: ' + url + ' nem jó (' + (err && err.message || err) + ') — próbálom a következőt.');
          }
          return next();
        });
    }
    return next();
  }

  var SLAM_ADATOK = {
    url: '',     /* az utoljára bevált olvasási cím ( diagnosztikához ) */

    /* olvasás: teljes rekord { posts, actions, schedule } */
    get: function () {
      var elso = cachedUrl();
      var urls = (elso && GET_URLS.indexOf(elso) !== -1)
        ? [elso].concat(GET_URLS.filter(function (u) { return u !== elso; }))
        : GET_URLS.slice();
      return sorozat(urls, function (url) {
        return fetch(url, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.text();
        }).then(parseRecord);
      });
    },

    /* egyetlen JSON-fájl olvasása: előbb a Vercel /api végpontból
       (Blob tároló), aztán a helyi/statisikus fájlból — nyers szöveggel
       adja vissza (üres vagy hiányzó válasz → a következő forrás).
       pl.: SLAM_ADATOK.fajl('playlist', 'playlist.json') */
    fajl: function (nev, tartalek) {
      var urls = ['api/tarolo?f=' + nev].concat(tartalek ? [tartalek] : []);
      return sorozat(urls, function (url) {
        return fetch(url, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.text();
        }).then(function (txt) {
          var s = (txt == null ? '' : txt).trim();
          if (!s || s === 'null') throw new Error('üres válasz');
          if (s.indexOf('<?php') === 0) throw new Error('PHP forrás');
          return s;
        });
      }, false);
    },

    /* mentés: a teljes rekordot írja vissza (a statikus JSON-ba nem lehet) */
    put: function (record) {
      var body = JSON.stringify(record);
      return sorozat(PUT_URLS, function (url) {
        return fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain', 'X-Slam-Secret': SECRET },
          body: body,
          cache: 'no-store'
        }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status + (r.status === 403 ? ' (rossz titok)' : ''));
          return r.text();
        }).then(parseRecord);
      });
    }
  };

  window.SLAM_ADATOK = SLAM_ADATOK;
})();
