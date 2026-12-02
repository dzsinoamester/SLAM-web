/* ============================================================
   SLAM — "MOST SZÓLÓ MŰSOR" KÖZVETÍTÉS (mini- és teljes player)

   A slam-all.js lejátszó-sávja (műsornév, DJ, idősáv, borító-fotó)
   a 'slam:now-playing' eseményből dolgozik. Ezt az eseményt a
   slam-all.js csak akkor küldi magától, ha az oldalon van .hero
   elem, a többi oldal (blogs.html, djs.html, musorrend.html,
   index.html) pedig saját maga küldi el.

   Ez a FÁJL teszi ugyanezt bármelyik másik oldalon (kapcsolat,
   műsorok, generált blogcikkek) — egyetlen sor a bekötése:

       <script src="schedule-data.js"></script>
       <script src="slam-nowplaying.js"></script>

   (a schedule-data.js KÖTELEZŐ, ebből olvassuk a SHOWS /
    SLAM_SCHEDULE / DJ_PHOTOS adatokat)

   Mit csinál:
     • kiszámolja az éppen élő műsort a heti sablonból + a dátum
       szerinti felülírásokból (JSONBin),
     • elküldi a 'slam:now-playing' eseményt a megfelelő adatokkal,
     • a lejátszó-sáv DOM-ja kis késéssel épül fel, ezért többször
       újra küldi, majd percenként frissít (műsorváltásnál magától
       vált), és a JSONBin-felülírások betöltése után is.
   ============================================================ */
(function () {
  function toMins(t) {
    var p = String(t || '0:0').split(':').map(Number);
    return (p[0] || 0) * 60 + (p[1] || 0);
  }

  /* az adott nap műsorsora: dátum szerinti felülírás, ha van,
     különben a heti sablon (SHOWS) */
  function showsFor(date) {
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.getShowsFor) {
      try { return SLAM_SCHEDULE.getShowsFor(date) || []; } catch (e) {}
    }
    var idx = date.getDay() === 0 ? 6 : date.getDay() - 1;
    return (typeof SHOWS !== 'undefined' && SHOWS[idx]) || [];
  }

  function pick() {
    var now = new Date();
    var nowM = now.getHours() * 60 + now.getMinutes();
    var list = showsFor(now), current = null, next = null;

    for (var i = 0; i < list.length; i++) {
      var s = list[i], start = toMins(s.time), end = toMins(s.end);
      if (end <= start) end += 1440;                 /* éjfélt átnyúló sáv */
      var n = nowM;
      if (end > 1440 && nowM < start) n += 1440;
      if (n >= start && n < end) { current = s; break; }
    }
    for (var j = 0; j < list.length; j++) {
      if (toMins(list[j].time) > nowM) { next = list[j]; break; }
    }
    if (!next) {
      var t = new Date(now);
      t.setDate(t.getDate() + 1);
      next = showsFor(t)[0] || null;
    }
    return { current: current, next: next, nowM: nowM };
  }

  function broadcast() {
    var r = pick(), c = r.current, pct = null, remain = null;

    if (c) {
      var st = toMins(c.time), en = toMins(c.end), n = r.nowM;
      if (en <= st) en += 1440;
      if (en > 1440 && n < st) n += 1440;
      pct = Math.max(0, Math.min(100, (n - st) / (en - st) * 100));
      remain = Math.max(0, Math.round(en - n));
    }

    var photo = (c && (c.photo ||
      (c.dj && typeof DJ_PHOTOS !== 'undefined' && DJ_PHOTOS[c.dj]))) || null;

    document.dispatchEvent(new CustomEvent('slam:now-playing', {
      detail: {
        current: !!c,
        name: c ? c.name : 'SLAM Non-Stop',
        dj: (c && c.dj) || 'SLAM Radio',
        time: c ? c.time : null,
        end: c ? c.end : null,
        photo: photo,
        initial: (c && c.initial) || (c ? c.name.charAt(0) : 'S'),
        progressPct: pct,
        remainMin: remain,
        next: r.next ? { name: r.next.name, dj: r.next.dj, time: r.next.time } : null
      }
    }));
  }

  function start() {
    /* azonnal, majd a lejátszó-sáv DOM-ja megépülése után többször */
    broadcast();
    [300, 900, 2000, 4000].forEach(function (ms) { setTimeout(broadcast, ms); });
    /* a dátum szerinti felülírások (JSONBin) megérkezése után */
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.ready) {
      SLAM_SCHEDULE.ready.then(broadcast);
    }
    /* műsorváltás: percenként újraszámoljuk */
    setInterval(broadcast, 60000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
