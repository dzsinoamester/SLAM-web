/* ══════════════════════════════════════════════════════════════
   SLAM — NON-STOP TOP 40 adatmotor (top40.html)
   ──────────────────────────────────────────────────────────────
   Forrás: a Spotify "NON-STOP TOP 40 - SLAM" playlist, amihez
   szerver NEM kell — a lekérdezés a nyilvános Spotify embed
   oldalról történik CORS-proxy-n keresztül (allorigins → jina →
   codetabs sorrendben, az első működő csatorna használata).

   FRISSÍTÉS (2026-10-08):
     • MINDEN lekérés cache-bustelt (_slamcb=timestamp) és
       cache:'no-store' — se a proxyk, se a böngésző ne
       gyorsítsák a régi listát
     • automata frissítés 10 percenként + fül-visszatéréskor
     • borítók nem véglegesek: 14 nap TTL, utána újra tölt
     • manuális frissítés gomb mindig kényszeríti a lekérést

   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var PLAYLIST_URL = 'https://open.spotify.com/playlist/3iZp5b2g7j0eZquxWmuQWr';
  var EMBED_URL = 'https://open.spotify.com/embed/playlist/3iZp5b2g7j0eZquxWmuQWr';
  var REFRESH_MS = 10 * 60 * 1000;   /* automata frissítés */
  var CACHE_MS = 10 * 60 * 1000;     /* cache élettartam */
  var COVER_TTL = 14 * 24 * 60 * 60 * 1000; /* borítók újratöltése */

  var LS_CACHE = 'slamTop40CacheV1';
  var LS_COVERS = 'slamTop40CoversV1';
  var LS_HIST = 'slamTop40HistoryV1';

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* cache-buster: egyedi query = minden gyorsítótár (proxy, böngésző,
     Spotify CDN) cache-MISS, mindig friss válasz */
  function busted(u) { return u + (u.indexOf('?') === -1 ? '?' : '&') + '_slamcb=' + Date.now() + '-' + Math.floor(Math.random() * 1e6); }

  /* ── ISO-hét azonosító (pl. 2026-W41) ── */
  function weekKey(d) {
    d = d || new Date();
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    var w = Math.ceil((((t - y0) / 86400000) + 1) / 7);
    return t.getUTCFullYear() + '-W' + (w < 10 ? '0' : '') + w;
  }

  /* ── embed oldal feldolgozása: __NEXT_DATA__ → track lista ── */
  function parseEmbed(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var el = doc.querySelector('#__NEXT_DATA__');
    if (!el || !el.textContent) return null;
    var data = JSON.parse(el.textContent);
    var st = data && data.props && data.props.pageProps && data.props.pageProps.state;
    var ent = st && st.data && st.data.entity;
    if (!ent || !ent.trackList || !ent.trackList.length) return null;
    return {
      name: ent.name || 'NON-STOP TOP 40',
      tracks: ent.trackList.map(function (t) {
        return {
          id: String(t.uri || '').split(':').pop(),
          uri: t.uri || '',
          title: t.title || '',
          artist: t.subtitle || '',
          preview: (t.audioPreview && t.audioPreview.url) || ''
        };
      })
    };
  }

  /* ── CORS-proxy csatornák (sorban próbálva, cache-bustelve) ── */
  var PROXIES = [
    function (u) { return { url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(busted(u)) }; },
    function (u) { return { url: busted('https://r.jina.ai/' + u), headers: { 'x-respond-with': 'html' } }; },
    function (u) { return { url: 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(busted(u)) }; }
  ];

  function fetchTimeout(url, headers, ms) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, ms);
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: headers || {}, cache: 'no-store' })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .catch(function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      });
  }

  function fetchTracks() {
    var i = 0;
    function next() {
      if (i >= PROXIES.length) {
        return Promise.reject(new Error('A Spotify-lista lekérése minden csatornán keresztül sikertelen.'));
      }
      var p = PROXIES[i++](EMBED_URL);
      return fetchTimeout(p.url, p.headers, 22000)
        .then(function (txt) {
          var d = parseEmbed(txt);
          if (!d) throw new Error('Értelmezhetetlen válasz');
          return d;
        })
        .catch(next);
    }
    return next();
  }

  /* ── heti előzmény → mozgás-számítás ── */
  function pushHistory(ids) {
    var h = lsGet(LS_HIST) || { weeks: [] };
    if (!h.weeks) h.weeks = [];
    var k = weekKey();
    var last = h.weeks[h.weeks.length - 1];
    if (!last || last.k !== k) h.weeks.push({ k: k, ids: ids.slice() });
    else last.ids = ids.slice();
    while (h.weeks.length > 26) h.weeks.shift();
    lsSet(LS_HIST, h);
    return h;
  }

  function movement(trackId, curIdx, h) {
    var weeks = h.weeks || [];
    var prev = weeks.length > 1 ? weeks[weeks.length - 2] : null;
    var charted = 0;
    for (var i = 0; i < weeks.length; i++) {
      if (weeks[i].ids && weeks[i].ids.indexOf(trackId) !== -1) charted++;
    }
    if (charted <= 1) return { type: 'new', weeks: Math.max(charted, 1) };
    var pi = prev ? prev.ids.indexOf(trackId) : -1;
    if (pi === -1) return { type: 'new', weeks: charted };
    var delta = pi - curIdx;
    if (delta === 0) return { type: 'same', weeks: charted };
    return { type: delta > 0 ? 'up' : 'down', delta: Math.abs(delta), weeks: charted };
  }

  /* ── borítók: időbélyeggel, TTL-lel (a rajzolt kép cseréje is
     megjelenik, mert lejárat után újratöltjük) ── */
  function coverUrl(covers, id) {
    var c = covers && covers[id];
    if (!c) return '';
    if (typeof c === 'string') return c;            /* örökölt régi formátum */
    return c.u || '';
  }
  function coverFresh(c) {
    if (typeof c === 'string') return false;        /* régi: lejárat nélkül → töltsük újra */
    return c && c.t && (Date.now() - c.t) < COVER_TTL;
  }
  function ensureCovers(ids) {
    var covers = lsGet(LS_COVERS) || {};
    var need = ids.filter(function (id) { return id && !coverFresh(covers[id]); });
    if (!need.length) return Promise.resolve(covers);
    var chain = Promise.resolve();
    need.slice(0, 8).forEach(function (id) {
      chain = chain.then(function () {
        return fetch(busted('https://open.spotify.com/oembed?url=spotify:track:' + encodeURIComponent(id)), { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { if (j && j.thumbnail_url) covers[id] = { t: Date.now(), u: j.thumbnail_url }; })
          .catch(function () {});
      });
    });
    return chain.then(function () { lsSet(LS_COVERS, covers); return covers; });
  }

  /* ── HTML segédek ── */
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* mozgás-chipek az5. kép szerint: függőleges vonal, rajta a szám,
     alatta tömör háromszög (▼/▲) vagy blokkos "HÉT" felirat */
  function moveHtml(m) {
    var g1;
    if (m.type === 'new') g1 = '<span class="t40-chip t40-chip-nw"><b>új</b><i class="t40-tri t40-tri-up" aria-hidden="true"></i></span>';
    else if (m.type === 'up') g1 = '<span class="t40-chip"><b>' + m.delta + '</b><i class="t40-tri t40-tri-up" aria-hidden="true"></i></span>';
    else if (m.type === 'down') g1 = '<span class="t40-chip"><b>' + m.delta + '</b><i class="t40-tri" aria-hidden="true"></i></span>';
    else g1 = '<span class="t40-chip"><b>–</b><i class="t40-tri" aria-hidden="true" style="visibility:hidden"></i></span>';
    return g1 +
      '<span class="t40-chip"><b>' + m.weeks + '</b><i class="t40-wk">hét</i></span>' +
      '<span class="t40-chip t40-chip-end" aria-hidden="true"></span>';
  }

  var PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.4 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4c.6-.4.6-1.4 0-1.8l-10-6.4c-.7-.4-1.6.1-1.6.9z"/></svg>';
  var PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/></svg>';

  /* ── 30 mp-es előnézet lejátszás (1 audio objektum) ── */
  var audio = null, playingId = '';

  function togglePlay(id, url) {
    if (!url) { window.open('https://open.spotify.com/track/' + id, '_blank', 'noopener'); return; }
    if (audio && playingId === id && !audio.paused) {
      audio.pause();
      setPlayingUI('');
      return;
    }
    if (!audio) audio = new Audio();
    playingId = id;
    audio.src = url;
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function () { window.open('https://open.spotify.com/track/' + id, '_blank', 'noopener'); });
    setPlayingUI(id);
    audio.onended = function () { setPlayingUI(''); };
  }
  function setPlayingUI(id) {
    playingId = id;
    var btns = document.querySelectorAll('.t40-play');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-id') === id;
      btns[i].classList.toggle('is-playing', on);
      btns[i].innerHTML = on ? PAUSE_SVG : PLAY_SVG;
    }
  }

  /* ══ RENDER ══ */
  function render(data, h, covers) {
    var root = document.getElementById('t40-list');
    var titleEl = document.getElementById('t40-plname');
    if (!root) return;
    if (titleEl && data.name) titleEl.textContent = data.name;

    var tracks = data.tracks.slice(0, 40);
    var html = '';

    /* ── 01 — HERO ── */
    var t1 = tracks[0];
    if (t1) {
      var img1 = coverUrl(covers, t1.id);
      html +=
        '<section class="t40-hero">' +
          '<div class="t40-hero-img">' +
            (img1 ? '<img src="' + esc(img1) + '" alt="" loading="lazy">' : '<span class="t40-hero-ph"></span>') +
            '<span class="t40-hero-num"><b>01</b></span>' +
          '</div>' +
          '<div class="t40-hero-bar">' +
            '<button type="button" class="t40-play t40-play-lg" data-id="' + esc(t1.id) + '" data-url="' + esc(t1.preview) + '" aria-label="Előnézet lejátszása">' + PLAY_SVG + '</button>' +
            '<span class="t40-hero-txt">' +
              '<span class="t40-hero-artist">' + esc(t1.artist) + '</span>' +
              '<span class="t40-hero-title">' + esc(t1.title) + '</span>' +
            '</span>' +
            '<span class="t40-move t40-move-hero">' + moveHtml(movement(t1.id, 0, h)) + '</span>' +
          '</div>' +
        '</section>';
    }

    /* ── 02–04 — KÁRTYÁK (a referenciához híven play gomb nélkül) ── */
    var stripColors = ['', 't40-strip-green', ''];
    html += '<section class="t40-cards">';
    for (var i = 1; i < Math.min(4, tracks.length); i++) {
      var t = tracks[i];
      var img = coverUrl(covers, t.id);
      html +=
        '<article class="t40-card">' +
          '<div class="t40-card-img">' +
            (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span class="t40-card-ph"></span>') +
          '</div>' +
          '<div class="t40-card-strip ' + stripColors[i - 1] + '">' +
            '<b class="t40-card-num">' + pad2(i + 1) + '</b>' +
            '<span class="t40-move">' + moveHtml(movement(t.id, i, h)) + '</span>' +
          '</div>' +
          '<div class="t40-card-body">' +
            '<span class="t40-card-artist">' + esc(t.artist) + '</span>' +
            '<h3 class="t40-card-title">' + esc(t.title) + '</h3>' +
          '</div>' +
        '</article>';
    }
    html += '</section>';

    /* ── 05–40 — SOROK (vastag fehér elválasztó vonalakkal) ── */
    html += '<section class="t40-rows">';
    for (var j = 4; j < tracks.length; j++) {
      var tr = tracks[j];
      html +=
        '<article class="t40-row">' +
          '<b class="t40-row-num">' + pad2(j + 1) + '</b>' +
          '<button type="button" class="t40-play t40-play-ghost" data-id="' + esc(tr.id) + '" data-url="' + esc(tr.preview) + '" aria-label="Előnézet lejátszása">' + PLAY_SVG + '</button>' +
          '<span class="t40-row-txt">' +
            '<span class="t40-row-artist">' + esc(tr.artist) + '</span>' +
            '<h3 class="t40-row-title">' + esc(tr.title) + '</h3>' +
          '</span>' +
          '<span class="t40-move">' + moveHtml(movement(tr.id, j, h)) + '</span>' +
        '</article>';
    }
    html += '</section>';

    root.innerHTML = html;
  }

  /* ── állapot-sor ── */
  function setNote(txt, isError) {
    var el = document.getElementById('t40-note');
    if (!el) return;
    el.textContent = txt;
    el.classList.toggle('t40-note-err', !!isError);
  }
  function setUpdated(d) {
    var el = document.getElementById('t40-updated');
    if (!el) return;
    el.textContent = d ? 'Utolsó frissítés: ' + d.toLocaleString('hu-HU', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }) : '';
  }
  function setBusy(on) {
    var btn = document.getElementById('t40-refresh');
    if (btn) btn.classList.toggle('is-busy', !!on);
  }

  /* ── proxy-kimaradás esetén hivatalos Spotify beágyazás ── */
  function showEmbedFallback() {
    var root = document.getElementById('t40-list');
    if (!root || root.querySelector('.t40-embedfb')) return;
    root.insertAdjacentHTML('afterbegin',
      '<div class="t40-embedfb">' +
        '<p>Nem sikerült lekérni a friss listát — itt a Spotify hivatalos lejátszója:</p>' +
        '<iframe style="border-radius:12px" src="https://open.spotify.com/embed/playlist/3iZp5b2g7j0eZquxWmuQWr?utm_source=generator" width="100%" height="420" frameborder="0" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>' +
      '</div>');
  }

  /* ── fő ciklus ── */
  function refresh(manual) {
    var cached = lsGet(LS_CACHE);
    /* cache-ből azonnal kirajzolás, ha van (frissítés közben se ugráljon) */
    if (cached && cached.data && !document.getElementById('t40-list').childNodes.length) {
      var h0 = pushHistory(cached.data.tracks.map(function (t) { return t.id; }));
      render(cached.data, h0, lsGet(LS_COVERS) || {});
      if (cached.ts) setUpdated(new Date(cached.ts));
    }
    if (manual) setNote('Frissítés a Spotify-listából…');
    setBusy(true);

    return fetchTracks()
      .then(function (data) {
        var ids = data.tracks.map(function (t) { return t.id; });
        var h = pushHistory(ids);
        lsSet(LS_CACHE, { ts: Date.now(), data: data });
        setNote('Adatok a Spotify-listából — minden frissítésnél élőben lekérve.');
        render(data, h, lsGet(LS_COVERS) || {});
        setUpdated(new Date());
        setBusy(false);
        /* borítók később töltődnek be, utána újra rajzoljuk a top 8-at */
        ensureCovers(ids.slice(0, 8)).then(function (covers) {
          render(data, h, covers);
        });
      })
      .catch(function () {
        setBusy(false);
        if (cached && cached.data) {
          setNote('A Spotify most nem elérhető — a(z) ' +
            new Date(cached.ts).toLocaleDateString('hu-HU') +
            '-i mentett lista jelenik meg.', true);
          showEmbedFallback();
        } else {
          setNote('A Spotify-lista jelenleg nem elérhető. Próbáld újra később!', true);
          showEmbedFallback();
        }
      });
  }

  function init() {
    if (!document.getElementById('t40-list')) return;

    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.t40-play');
      if (!btn) return;
      togglePlay(btn.getAttribute('data-id') || '', btn.getAttribute('data-url') || '');
    });

    var btn = document.getElementById('t40-refresh');
    if (btn) btn.addEventListener('click', function () { refresh(true); });

    refresh(false);
    setInterval(function () { refresh(false); }, REFRESH_MS);
    document.addEventListener('visibilitychange', function () {
      var cached = lsGet(LS_CACHE);
      if (!document.hidden && (!cached || Date.now() - cached.ts > CACHE_MS)) refresh(false);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* a hub oldal (toplistak.html) playlist-borítóját is innen kérjük */
  window.SLAM_TOP40 = {
    playlistCover: function (el) {
      fetch(busted('https://open.spotify.com/oembed?url=' + encodeURIComponent(PLAYLIST_URL)), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (j && j.thumbnail_url && el) {
            el.onerror = function () { el.onerror = null; el.src = j.thumbnail_url; };
            el.src = busted(j.thumbnail_url);
            el.classList.add('is-loaded');
          }
        })
        .catch(function () {});
    },

    /* ── Adatlekérés MÁS oldalaknak (visual-radio.html) ──
       Ugyanazt a listát adja, amit a top40.html használ:
       friss cache-ből azonnal, különben élő lekérés a Spotify
       embed oldalról (cache-bustelt, no-store). Ha minden csatorna
       hibázik, de van mentett lista, azt adja vissza (stale jelzéssel).
       Visszatérés: Promise<{ data, covers, ts, stale? }> */
    getData: function () {
      var cached = lsGet(LS_CACHE);
      var covers = lsGet(LS_COVERS) || {};
      var fresh = cached && cached.data && (Date.now() - cached.ts) < CACHE_MS;
      if (fresh) {
        return ensureCovers(cached.data.tracks.slice(0, 8).map(function (t) { return t.id; }))
          .then(function (cov) {
            return { data: cached.data, covers: cov, ts: cached.ts };
          });
      }
      return fetchTracks()
        .then(function (data) {
          var ids = data.tracks.map(function (t) { return t.id; });
          pushHistory(ids);
          lsSet(LS_CACHE, { ts: Date.now(), data: data });
          return ensureCovers(ids.slice(0, 8)).then(function (cov) {
            return { data: data, covers: cov, ts: Date.now() };
          });
        })
        .catch(function () {
          if (cached && cached.data) return { data: cached.data, covers: covers, ts: cached.ts, stale: true };
          return { data: null, covers: covers, ts: 0 };
        });
    },
    coverUrl: function (covers, id) { return coverUrl(covers, id); }
  };
})();
