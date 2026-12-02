/* ============================================================
   SLAM — slam-reszlet.js
   A két GENERIKUS aloldal közös logikája:
     • musor-reszlet.html?nev=<műsor-szlög>   → egy műsor aloldala
     • dj-reszlet.html?nev=<dj-szlög>         → egy műsorvezető/DJ aloldala

   MINDEN adat a schedule-data.js-ből jön (SHOWS / DJ_PHOTOS /
   SLAM_SCHEDULE — az adattárolóból betöltött dátum szerinti
   felülírások), ezért új műsor vagy új műsorvezető felvétele után
   ezek az oldalak is maguktól frissülnek: külön szerkeszteni nem
   kell őket.

   A szlög-szabály ugyanaz, mint amit a musorrend.html, a musorok.html
   és a slam-all.js keresője használ:
   kisbetűsítés → ékezet-mentesítés → minden nem betű/jegy → kötőjel.
   ============================================================ */
window.SLAM_RESZLET = (function () {
  'use strict';

  /* ---- alap segédek ---- */

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s;
  }

  function slug(s) {
    return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  /* pl. ?nev=slam-afternoon → 'slam-afternoon' */
  function param(name) {
    try {
      var v = new URLSearchParams(window.location.search).get(name);
      return v == null ? '' : String(v).trim();
    } catch (e) { return ''; }
  }

  function toMins(t) {
    var p = String(t || '0:0').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  /* a schedule-data.js „url" mezője: üres / '.' / '#' nem valódi link */
  function realUrl(u) {
    u = String(u == null ? '' : u).trim();
    return (!u || u === '.' || u === '#') ? '' : u;
  }

  function hostNames() {
    return window.SLAM_HOST_NAMES || ['Kalla Dzsínó', 'Rázga Zsombor'];
  }

  /* ---- műsoradat-olvasás ---- */

  function showsFor(date) {
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.getShowsFor) {
      try { return SLAM_SCHEDULE.getShowsFor(date) || []; } catch (e) {}
    }
    var idx = date.getDay() === 0 ? 6 : date.getDay() - 1;
    return (typeof SHOWS !== 'undefined' && SHOWS[idx]) || [];
  }

  function weekdayIdx(d) {
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.weekdayIdx) {
      return SLAM_SCHEDULE.weekdayIdx(d);
    }
    return d.getDay() === 0 ? 6 : d.getDay() - 1;
  }

  /* ma + offset nap 00:00 órakor */
  function dateAt(offset) {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  }

  /* az összes EGYEDI műsor (heti sablon + a következő `days` nap
     dátum szerinti felülírásai), név szerint összefűzve */
  function collectShows(days) {
    days = days || 60;
    var out = [], seen = {};

    function add(s) {
      if (!s || !s.name) return;
      var k = slug(s.name);
      if (!k) return;
      var dj = (s.dj && s.dj !== '.') ? s.dj : '';
      var url = realUrl(s.url);
      if (!seen[k]) {
        seen[k] = {
          name: String(s.name), slug: k, dj: dj,
          desc: s.desc || '', genre: s.genre || '', initial: s.initial || '',
          photo: s.photo || '', url: url, event: s.event || ''
        };
        out.push(seen[k]);
        return;
      }
      var it = seen[k];
      if (!it.desc && s.desc) it.desc = s.desc;
      if (!it.dj && dj) it.dj = dj;
      if (!it.photo && s.photo) it.photo = s.photo;
      if (!it.url && url) it.url = url;
      if (!it.genre && s.genre) it.genre = s.genre;
    }

    if (typeof SHOWS !== 'undefined') {
      Object.keys(SHOWS).forEach(function (d) { (SHOWS[d] || []).forEach(add); });
    }
    for (var i = 0; i < days; i++) showsFor(dateAt(i)).forEach(add);

    /* admin katalógus (admin.html → "Műsorok" fül): ha a rekordban van musorok
       kulcs, ez a lista a hatályos — felülírja a mezőket és a hiányzókat
       hozzáadja. Az esemény-műsorok (SLAM DANCE 1000 stb.) a műsorrendből
       automatikusan megmaradnak. */
    var adminShows = (window.SLAM_RECORD && Array.isArray(window.SLAM_RECORD.musorok))
      ? window.SLAM_RECORD.musorok : null;
    if (adminShows) {
      var byKey = {};
      out.forEach(function (it) { byKey[it.slug] = it; });
      var result = [], taken = {};
      adminShows.forEach(function (a) {
        if (!a || !a.name) return;
        var k = slug(a.name);
        if (!k || taken[k]) return;
        taken[k] = true;
        var old = byKey[k];
        result.push({
          name: String(a.name), slug: k,
          dj: (a.dj && a.dj !== '.') ? a.dj : '',
          desc: a.desc || '', genre: a.genre || '',
          initial: (old && old.initial) || (String(a.name).trim().charAt(0) || 'S').toUpperCase(),
          photo: a.photo || '', url: realUrl(a.url)
        });
      });
      /* a műsorrend-esemény-műsorok megmaradnak, ha nincsenek a katalógusban */
      out.forEach(function (it) {
        if (it.event && !taken[it.slug]) { taken[it.slug] = true; result.push(it); }
      });
      return result;
    }
    return out;
  }

  /* az adott műsor adásai a következő `days` napban — napra bontva,
     egymásba érő sávok egyetlen időtartammá fűzve
     (pl. WEEKENDER: „01:00 – 06:00, 13:00 – 18:00") */
  function weekSlots(name, days) {
    days = days || 7;
    var target = slug(name), rows = [];
    if (!target) return rows;

    for (var off = 0; off < days; off++) {
      var date = dateAt(off), ranges = [];
      showsFor(date).forEach(function (s) {
        if (!s || !s.name || slug(s.name) !== target) return;
        var st = toMins(s.time), en = toMins(s.end);
        if (en <= st) en += 1440;                      /* éjfélt átnyúló sáv */
        ranges.push({ st: st, en: en, time: s.time, end: s.end });
      });
      if (!ranges.length) continue;

      ranges.sort(function (a, b) { return a.st - b.st; });
      var merged = [];
      ranges.forEach(function (r) {
        var last = merged[merged.length - 1];
        if (last && r.st <= last.en) { last.en = Math.max(last.en, r.en); last.end = r.end; }
        else merged.push({ st: r.st, en: r.en, time: r.time, end: r.end });
      });

      var wd = weekdayIdx(date);
      rows.push({
        offset: off,
        dayIdx: wd,
        label: off === 0 ? 'MA' : (off === 1 ? 'HOLNAP' : (typeof DAYS_FULL !== 'undefined' ? DAYS_FULL[wd] : String(wd + 1))),
        text: merged.map(function (m) { return m.time + ' – ' + m.end; }).join(', ')
      });
    }
    return rows;
  }

  /* most szól-e éppen ez a műsor? → { live, pct, remain, show } */
  function liveInfo(name) {
    var target = slug(name);
    var now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    var list = showsFor(now), today = null;

    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || !s.name || slug(s.name) !== target) continue;
      today = today || s;
      var st = toMins(s.time), en = toMins(s.end);
      if (en <= st) en += 1440;
      var n = nowM;
      if (en > 1440 && nowM < st) n += 1440;
      if (n >= st && n < en) {
        return {
          live: true, show: s,
          pct: Math.max(0, Math.min(100, (n - st) / (en - st) * 100)),
          remain: Math.max(0, Math.round(en - n))
        };
      }
    }
    return { live: false, show: today };
  }

  /* a következő 3 napból a többi műsor (kizárva az aktuálisat) */
  function relatedShows(name, limit) {
    var target = slug(name), out = [], seen = {};
    limit = limit || 4;
    for (var off = 0; off < 3 && out.length < limit; off++) {
      var list = showsFor(dateAt(off));
      for (var i = 0; i < list.length && out.length < limit; i++) {
        var s = list[i];
        if (!s || !s.name) continue;
        var k = slug(s.name);
        if (!k || k === target || seen[k]) continue;
        seen[k] = 1;
        out.push({
          name: String(s.name), slug: k, url: realUrl(s.url),
          time: s.time, end: s.end,
          dj: (s.dj && s.dj !== '.') ? s.dj : '',
          photo: s.photo || '', initial: s.initial || ''
        });
      }
    }
    return out;
  }

  /* műsor-hivatkozás: egyedi url (schedule-data.js), különben a generikus sablon */
  function showHref(s) {
    if (!s) return 'musorok.html';
    return realUrl(s.url) || ('musor-reszlet.html?nev=' + encodeURIComponent(slug(s.name)));
  }

  /* ---- műsorvezetők / DJ-k ---- */

  var FALLBACK_PHOTOS = { 'Club Vibes Radio': 'img/01/cvr.png' };

  function collectPeople(days) {
    days = days || 60;
    var out = [], seen = {}, hosts = hostNames();

    function add(name, photo, show) {
      name = String(name == null ? '' : name).trim();
      if (!name || name === '.') return;
      var k = slug(name);
      if (!k) return;

      var p = seen[k];
      if (!p) {
        p = seen[k] = {
          name: name, slug: k, photo: photo || '',
          role: hosts.indexOf(name) > -1 ? 'host' : 'dj',
          shows: []
        };
        out.push(p);
      }
      if (photo && !p.photo) p.photo = photo;

      if (show && show.name) {
        var sk = slug(show.name);
        var dup = p.shows.some(function (x) { return x.slug === sk; });
        if (!dup) p.shows.push({ name: String(show.name), slug: sk, url: realUrl(show.url) });
      }
    }

    /* 1) DJ_PHOTOS — a fájlbeli sorrendben (nevek + fotók) */
    if (typeof DJ_PHOTOS !== 'undefined') {
      Object.keys(DJ_PHOTOS).forEach(function (n) { add(n, DJ_PHOTOS[n]); });
    }

    /* 2) minden műsorban megnevezett műsorvezető/DJ (sablon + felülírások) */
    function scan(list) {
      (list || []).forEach(function (s) {
        if (s && s.dj && s.dj !== '.') add(s.dj, s.photo || '', { name: s.name, url: s.url });
      });
    }
    if (typeof SHOWS !== 'undefined') {
      Object.keys(SHOWS).forEach(function (k) { scan(SHOWS[k]); });
    }
    for (var i = 0; i < days; i++) scan(showsFor(dateAt(i)));

    /* 3) tartalék fotó, ha a schedule-data.js-ben nincs */
    out.forEach(function (p) { if (!p.photo) p.photo = FALLBACK_PHOTOS[p.name] || ''; });

    /* admin lista (admin.html → "Műsorvezetők" fül): ha a rekordban van
       musorvezetok kulcs, ez a lista a hatályos (a felvétel sorrendjében) */
    var adminPeople = (window.SLAM_RECORD && Array.isArray(window.SLAM_RECORD.musorvezetok))
      ? window.SLAM_RECORD.musorvezetok : null;
    if (adminPeople) {
      var byKey2 = {};
      out.forEach(function (p) { byKey2[p.slug] = p; });
      var res2 = [], taken2 = {};
      adminPeople.forEach(function (p) {
        if (!p || !p.name) return;
        var k = slug(p.name);
        if (!k || taken2[k]) return;
        taken2[k] = true;
        var old = byKey2[k];
        res2.push({
          name: String(p.name), slug: k,
          photo: p.photo || '',
          role: p.role === 'host' ? 'host' : 'dj',
          shows: old ? old.shows : []
        });
      });
      return res2;
    }

    /* műsorvezetők előre (HOST_NAMES sorrendben), utánuk a DJ-k */
    out.sort(function (a, b) {
      if (a.role !== b.role) return a.role === 'host' ? -1 : 1;
      if (a.role === 'host') return hosts.indexOf(a.name) - hosts.indexOf(b.name);
      return 0;
    });
    return out;
  }

  function findPerson(query) {
    if (!query) return null;
    var people = collectPeople(60), i;
    var q = slug(query);
    for (i = 0; i < people.length; i++) if (people[i].slug === q) return people[i];
    var n = norm(query);
    for (i = 0; i < people.length; i++) if (norm(people[i].name) === n) return people[i];
    return null;
  }

  function djHref(name) {
    return 'dj-reszlet.html?nev=' + encodeURIComponent(slug(name));
  }

  function photoFor(name) {
    return (typeof DJ_PHOTOS !== 'undefined' && DJ_PHOTOS[name]) || '';
  }

  /* ---- fejléc-adatok + megosztás ---- */

  function setMeta(title, desc) {
    if (title) {
      document.title = title + ' — SLAM';
      var og = document.getElementById('rz-og-title');
      if (og) og.setAttribute('content', title + ' — SLAM');
    }
    if (desc) {
      var d = document.getElementById('rz-meta-desc');
      if (d) d.setAttribute('content', desc);
      var od = document.getElementById('rz-og-desc');
      if (od) od.setAttribute('content', desc);
    }
  }

  /* a Megosztás gombok (rz-share-fb / -x / -wa / -copy) bekötése */
  function wireShare(title) {
    var url = window.location.href;
    var fb = document.getElementById('rz-share-fb');
    var x  = document.getElementById('rz-share-x');
    var wa = document.getElementById('rz-share-wa');
    var cp = document.getElementById('rz-share-copy');

    if (fb) fb.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
    if (x)  x.href  = 'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url) +
                     '&text=' + encodeURIComponent(title + ' — SLAM');
    if (wa) wa.href = 'https://wa.me/?text=' + encodeURIComponent(title + ' — SLAM ' + url);
    if (cp) {
      cp.addEventListener('click', function () {
        var ok = function () {
          cp.classList.add('copied');
          cp.lastChild.textContent = ' Link másolva!';
          setTimeout(function () {
            cp.classList.remove('copied');
            cp.lastChild.textContent = ' Link másolása';
          }, 2000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(ok, ok);
        } else { ok(); }
      });
    }
  }

  /* ha a schedule-data.js-ben nincs leírás a műsorhoz, a heti
     adásidőkből írunk egy rövidet, hogy az oldal ne maradjon üres */
  function autoDesc(name, slots) {
    if (!slots || !slots.length) return 'A(z) ' + name + ' a SLAM műsorai közé tartozik.';
    var times = slots.map(function (r) {
      var when = r.label === 'MA' ? 'ma' : (r.label === 'HOLNAP' ? 'holnap' : r.label.toLowerCase());
      return when + ' ' + r.text;
    }).join(', ');
    return 'A(z) ' + name + ' a SLAM műsora. Adásai: ' + times + '.';
  }

  /* a hero-ba való EGY mondatos változat (ne a hosszú leírás ismétlődjön
     a fejlécben és az „A műsorról" blokkban is) */
  function shortDesc(name, slots, liveRange) {
    if (liveRange) return 'A SLAM műsora — most szól: ' + liveRange + '.';
    if (!slots || !slots.length) return 'A SLAM műsorai közé tartozik.';
    var first = slots[0];
    var when = first.label === 'MA' ? 'ma' : (first.label === 'HOLNAP' ? 'holnap' : first.label.toLowerCase());
    return 'A SLAM műsora — legközelebb: ' + when + ' ' + first.text + '.';
  }

  return {
    esc: esc, norm: norm, slug: slug, param: param,
    toMins: toMins, realUrl: realUrl,
    collectShows: collectShows, weekSlots: weekSlots,
    liveInfo: liveInfo, relatedShows: relatedShows, showHref: showHref,
    collectPeople: collectPeople, findPerson: findPerson,
    djHref: djHref, photoFor: photoFor, hostNames: hostNames,
    setMeta: setMeta, wireShare: wireShare, autoDesc: autoDesc, shortDesc: shortDesc
  };
})();
