/* =========================================================
   SLAM — összefűzött scriptek egyetlen fájlban
   Betöltési sorrend (a fájlok saját kommentjei alapján):
   1. slam-player-config.js
   2. slam-modern-nav.js
   3. slam-player-engine.js
   4. slam-player-minimal.js
   5. slam-mono-hero.js
   6. slam-live-hero.js
   7. slam-footer-reimagined.js
   8. slam-reorder.js
   9. slam-article.js
   10. slam-depth-background.js
   ========================================================= */


/* ===== slam-player-config.js ===== */
/* =========================================================
   SLAM — lejátszó-konfiguráció.

   EZT AZ EGY (aktív) SORT KELL CSERÉLNED, ha változik a
   rádió stream URL-je — máshol a kódban nem kell semmit
   keresgélni.

   FONTOS — https:// szükséges! Ha az oldal https-en fut
   (ez a legtöbb mai tárhelynél alapértelmezett), a stream
   URL-nek is https://-nek kell lennie, különben a böngésző
   némán letiltja a lejátszást ("mixed content" hiba — ez a
   Console-ban jelenik meg, F12). Ha a szolgáltatód csak
   http://-t ad, kérdezd meg náluk, van-e https változat
   (a legtöbb icecast/shoutcast szolgáltatónál van).
   ========================================================= */
window.SLAM_STREAM_URL = "http://uk22freenew.listen2myradio.com:33152/stream";

/* HTTPS proxy a stream elé (OPCIONÁLIS — a régi címet nem írja felül).
   A stream csak HTTP-n jön, ezért HTTPS-es oldalról a böngésző
   „mixed content" miatt nem indítja el. Ha van felügyelt Cloudflare
   Worker (lásd: cf-stream-proxy/ mappa), ide kerül a címe — akkor az
   elsődleges forrás a proxy lesz, és ha az nem válaszol, a lejátszó
   magától visszaesik a közvetlen HTTP streamre. Üresen hagyva minden
   a régi módon működik. */
window.SLAM_STREAM_PROXY = "";

/* ---------------------------------------------------------
   "Most szól" (cím / előadó) adat forrása.

   ELSŐDLEGES: api/tarolo?f=mostszol — a Vercel-oldalon ezt a
   /api/tarolo végpont szolgálja ki a Vercel Blob tárolóból;
   azt a radio-sync.js relé tölti fel a rádiószerver
   (listen2myradio Icecast) status.xsl "Current Song"
   mezőjéből 10 másodpercenként ({ "title", "artist" }).
   A böngésző CORS miatt nem kérdezheti le közvetlenül a
   szerverről, ezért ez a relé szkript kell hozzá
   (node radio-sync.js).

   TARTALÉK: mostszol.json — a helyi relé által írt statikus
   fájl (helyi fejlesztésnél ez az elsődleges), és ha a JSON
   hiányzik (pl. a relé nem fut), a PlayIt Live szövegfájlja
   (mostszol.txt) jön. Ha mindkettő üres, marad az alap felirat.
   --------------------------------------------------------- */
window.SLAM_NOWPLAYING_URL = "api/tarolo?f=mostszol";
window.SLAM_NOWPLAYING_FALLBACK = "mostszol.txt";


/* ===== slam-modern-nav.js ===== */
/* =========================================================
   SLAM — teljesen új navigáció felépítése (vanilla JS).
   A régi fejlécet, tabbar-t és oldalsáv-lejátszót a CSS
   elrejti; ez a script helyettük épít fel egy lebegő
   kapszula-fejlécet (csúszó aktív-jelzővel), egy lenyíló
   mobil menüt (staggerelt animációval), egy dokkoló alsó
   navigációt (csúszó jelölő-pillával) és egy teljes
   szélességű, sötét lejátszó-sávot (a referencia-dizájnhoz
   igazítva), ami a meglévő stream-lejátszóhoz (a box-player
   szkript `audio` objektumához) kapcsolódik.
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  var prefersReducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- base path automatikus felismerése ----
     Ha az oldal egy almappában van (pl. /artikelen/cikk.html,
     /shows/musor.html), a gyökérhez képesti relatív linkek és
     a logó-útvonal elé "../"-t kell tenni. A meglévő <link rel="canonical">
     tag-et használjuk referenciának: az ő href-je MINDIG a gyökérhez
     képesti útvonal (pl. "index.html" vagy "../index.html") — ebből
     számoljuk ki, hány szinttel vagyunk mélyebben a gyökérnél. */
  var BASE = (function () {
    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      var href = canonical.getAttribute('href') || '';
      var match = href.match(/^(\.\.\/)+/);
      if (match) return match[0];
    }
    /* tartalék: az URL mélysége alapján becslés (gyökér index.html
       kivételével minden .html fájl 1 mappa-szinttel mélyebbnek
       számít, ha a path 2+ szegmensből áll) */
    var segments = window.location.pathname.split('/').filter(Boolean);
    var depth = Math.max(0, segments.length - 1);
    return depth > 0 ? new Array(depth + 1).join('../') : '';
  })();

  /* A "Kapcsolat" link a lábléc(footer)ben már elérhető, ezért az új
     menüdizájn (uj-menu.html) mintáját követve itt csak a 3 fő pont
     szerepel a fejlécben/menüben. */
  var NAV_LINKS = [
    { href: BASE + 'index.html', label: 'Kezdőlap' },
    { href: BASE + 'blogs.html', label: 'Blogjaink' },
    { href: BASE + 'musorrend.html', label: 'Műsorrend' },
    { href: BASE + 'archivum.html', label: 'Archívum' },
    { href: BASE + 'kapcsolat.html', label: 'Kapcsolat' },
    { href: BASE + 'karrier.html', label: 'Karrier' }
  ];

  ready(function () {
    var path = window.location.pathname.split('/').slice(-1)[0] || 'index.html';
    if (window.location.pathname.indexOf('artikelen/') !== -1) {
      path = 'artikelen/' + path;
    }

    var navLinks = NAV_LINKS.slice(0, 4);

    function isActive(l) { return l.href === path; }

    function navLinksHtml(cls) {
      return navLinks.map(function (l) {
        return '<a href="' + l.href + '"' + (isActive(l) ? ' class="active"' : '') +
          (cls ? ' data-row="' + cls + '"' : '') + '>' + l.label + '</a>';
      }).join('');
    }

    var chevronSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

    var navWrap = document.createElement('div');
    navWrap.className = 'slam-nav-wrap';
    navWrap.innerHTML =
      '<nav class="slam-nav">' +
        '<div class="slam-nav-left">' +
          '<button class="slam-nav-burger" id="slamNavBurger" aria-label="Menü" aria-expanded="false"><span></span><span></span><span></span></button>' +
          '<div class="slam-nav-links">' + navLinksHtml() + '</div>' +
        '</div>' +
        '<a class="slam-nav-logo" href="' + BASE + 'index.html">' +
          '<img src="' + BASE + 'img/01/logos.png" alt="SLAM Rádió" class="logo-img">' +
        '</a>' +
        '<div class="slam-nav-right">' +
          '<button type="button" class="slam-nav-search" aria-label="Keresés">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>' +
            '<span class="label">Keresés</span>' +
          '</button>' +
          '<a class="slam-nav-account" href="#">' +
            '<span class="avatar"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4 0-9 2-9 6v2h18v-2c0-4-5-6-9-6Z"/></svg></span>' +
            '<span class="label">Fiókom</span>' +
          '</a>' +
        '</div>' +
      '</nav>' +
      '<div class="slam-nav-links-row2">' + navLinksHtml('row2') + '</div>';
    document.body.appendChild(navWrap);

    /* ---- 2) teljes képernyős lenyíló mobil/tablet menü (drawer) ---- */
    var backdrop = document.createElement('div');
    backdrop.className = 'slam-drawer-backdrop';
    document.body.appendChild(backdrop);

    var drawer = document.createElement('div');
    drawer.className = 'slam-drawer';
    var drawerLinksHtml = NAV_LINKS.map(function (l) {
      var active = isActive(l) ? ' class="active"' : '';
      return '<li><a href="' + l.href + '"' + active + '>' + l.label + chevronSvg + '</a></li>';
    }).join('');
    drawer.innerHTML =
      '<div class="slam-drawer-top">' +
        '<button class="slam-drawer-close" id="slamDrawerClose" aria-label="Bezárás">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
        '</button>' +
      '</div>' +
      '<ul class="slam-drawer-list">' +
        drawerLinksHtml +
        '<li><a href="https://www.twitch.tv/slamhu" target="_blank" rel="noopener">Webkamera' + chevronSvg + '</a></li>' +
      '</ul>' +
      '<div class="slam-drawer-social-label">Kövess minket</div>' +
      '<div class="slam-drawer-socials">' +
        '<a href="#" aria-label="Facebook"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.25-1.5 1.55-1.5H17V3.6C16.7 3.55 15.7 3.5 14.6 3.5c-2.3 0-3.9 1.4-3.9 4v2.4H8v3.1h2.7V21h2.8Z"/></svg></a>' +
        '<a href="#" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1"/></svg></a>' +
        '<a href="#" aria-label="YouTube"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2s-.2-1.5-.8-2.1c-.8-.8-1.7-.8-2.1-.9C15.9 4 12 4 12 4h0s-3.9 0-6.7.2c-.4 0-1.3.1-2.1.9-.6.6-.8 2.1-.8 2.1S2.2 9 2.2 10.7v1.6c0 1.8.2 3.5.2 3.5s.2 1.5.8 2.1c.8.8 1.8.8 2.3.9 1.7.1 6.5.2 6.5.2s3.9 0 6.7-.2c.4 0 1.3-.1 2.1-.9.6-.6.8-2.1.8-2.1s.2-1.7.2-3.5v-1.6c0-1.7-.2-3.5-.2-3.5ZM9.9 14.6V8.9l5.4 2.9-5.4 2.8Z"/></svg></a>' +
        '<a href="#" aria-label="TikTok"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.3 2 1.6 3.6 3.5 4v2.7c-1.4 0-2.7-.4-3.8-1.2v6.4c0 3.3-2.7 6-6 6a6 6 0 0 1-1.8-11.7v2.9a3 3 0 1 0 4 2.8V3h4.1Z"/></svg></a>' +
      '</div>' +
      '<div class="slam-drawer-brand">' +
        '<img src="' + BASE + 'img/01/logos.png" alt="SLAM Rádió" class="logo-img">' +
      '</div>';
    document.body.appendChild(drawer);

    var hamburger = document.getElementById('slamNavBurger');
    var drawerCloseBtn = document.getElementById('slamDrawerClose');

    function openMenu() {
      hamburger.classList.add('is-open');
      drawer.classList.add('is-open');
      backdrop.classList.add('is-open');
      hamburger.setAttribute('aria-expanded', 'true');
      document.body.classList.add('slam-nav-no-scroll');
    }

    function closeMenu() {
      hamburger.classList.remove('is-open');
      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      hamburger.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('slam-nav-no-scroll');
    }

    hamburger.addEventListener('click', function (e) {
      e.stopPropagation();
      if (drawer.classList.contains('is-open')) closeMenu();
      else openMenu();
    });
    drawerCloseBtn.addEventListener('click', closeMenu);
    backdrop.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });

    /* ---- MENÜ MODERNIZÁCIÓ (2026-10) ----
       • görgetéskor a fejléc üveges lesz és „rafagy” az oldalra
         (CSS: .slam-nav-wrap.is-scrolled + MENÜ MODERNIZÁCIÓ blokk)
       • a drawer tetejére ÉLŐ sor kerül: zöld pulzáló pont + a most szóló
         szám — ugyanazokból az adatokból, amik a mini lejátszóban vannak */
    var slamScrollTick = false;
    function slamSyncHeaderScroll() {
      if (slamScrollTick) return;
      slamScrollTick = true;
      requestAnimationFrame(function () {
        navWrap.classList.toggle('is-scrolled', (window.scrollY || window.pageYOffset || 0) > 24);
        slamScrollTick = false;
      });
    }
    window.addEventListener('scroll', slamSyncHeaderScroll, { passive: true });
    slamSyncHeaderScroll();

    var drawerLive = document.createElement('div');
    drawerLive.className = 'slam-drawer-live';
    drawerLive.innerHTML =
      '<span class="sdl-dot" aria-hidden="true"></span>' +
      '<span class="sdl-txt">' +
        '<b class="sdl-show">Élő adás</b>' +
        '<span class="sdl-track">SLAM — WE. LOVE. MUSIC</span>' +
      '</span>';
    drawer.insertBefore(drawerLive, drawer.querySelector('.slam-drawer-list'));

    var sdlShowEl = drawerLive.querySelector('.sdl-show');
    var sdlTrackEl = drawerLive.querySelector('.sdl-track');
    function syncDrawerLive(showName) {
      if (showName) sdlShowEl.textContent = showName;
      var trk = window.SLAM_TRACK || null;
      var miniTrack = document.querySelector('.slam-mini-player .slam-track');
      var miniArtist = document.querySelector('.slam-mini-player .slam-artist');
      var t = (trk && trk.title) || (miniTrack ? miniTrack.textContent : '') || '';
      var a = (trk && trk.artist) || (miniArtist ? miniArtist.textContent : '') || '';
      var line = ((a ? a + ' — ' : '') + t).replace(/\s*[—-]\s*$/, '').trim();
      sdlTrackEl.textContent = line || 'SLAM — WE. LOVE. MUSIC';
    }
    document.addEventListener('slam:now-playing', function (e) {
      var d = (e && e.detail) || {};
      syncDrawerLive(d.name ? (d.name + (d.dj ? ' · ' + d.dj : '')) : null);
    });
    hamburger.addEventListener('click', function () { syncDrawerLive(); });
    syncDrawerLive();

    /* ---- 3) dokkoló alsó navigáció — eltávolítva, nem kell mobilon sem ---- */

    /* ---- 4) sticky lejátszó-sáv, a referenciaképhez igazítva ---- */
    var miniPlayer = document.createElement('div');
    miniPlayer.className = 'slam-mini-player';
    miniPlayer.innerHTML =
      '<div class="slam-mini-main">' +
        '<div class="slam-mini-art">' +
          '<div class="slam-eq"><span></span><span></span><span></span><span></span></div>' +
        '</div>' +
        '<div class="slam-mini-info">' +
          '<span class="slam-live-badge"><span class="slam-live-dot"></span>ÉLŐ ADÁS</span>' +
          '<div class="slam-track">SLAM</div>' +
          '<div class="slam-artist">WE. LOVE. MUSIC</div>' +
        '</div>' +
        '<button class="slam-mini-play" type="button" aria-label="Lejátszás / Szünet">' +
          '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>' +
        '</button>' +
        '<div class="slam-mini-progress">' +
          '<svg class="slam-mini-vol-icon" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3z"></path><path d="M16 8a5 5 0 0 1 0 8"></path></svg>' +
          '<input type="range" class="slam-volume-slider" min="0" max="1" step="0.01" value="1" aria-label="Hangerő">' +
        '</div>' +
        '<button class="slam-mini-share" type="button" aria-label="Adás linkjének másolása">' +
          '<svg viewBox="0 0 24 24"><path d="M12 3v12"></path><path d="M7 8l5-5 5 5"></path><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"></path></svg>' +
        '</button>' +
      '</div>';
    document.body.appendChild(miniPlayer);

    var miniBtn = miniPlayer.querySelector('.slam-mini-play');
    var miniIcon = miniBtn.querySelector('svg');
    var volumeSlider = miniPlayer.querySelector('.slam-volume-slider');
    var shareBtn = miniPlayer.querySelector('.slam-mini-share');

    /* ---- KÜLÖN ABLAKOS PLAYER gomb (a megosztás mellé) ----
       A player-popup.html kis ablakban játszik tovább, így a látogató
       nyugodtan böngészhet — a hang nem áll meg. A két ablak
       BroadcastChannelon beszél, tehát a fő oldal gombjai is
       vezérlik, és sosem lesz két hang egyszerre. */
    (function () {
      /* A mini-lejátszó-sáv kétféle lehet a projekben: a régebbi
         `.slam-mini-*` (megosztás-gombbal) és az új `.slamp-*` (a
         slam-modern-nav.js építi). A gomb MINDKETTŐBE belekerül,
         és megvárja, amíg a sáv tényleg felépült. */
      function popupGombStilus() {
        if (document.getElementById('slam-popup-btn-css')) return;
        var st = document.createElement('style');
        st.id = 'slam-popup-btn-css';
        st.textContent = '.slam-mini-pop{width:3.8rem;height:3.8rem;flex-shrink:0;border-radius:50%;' +
          'border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:rgba(255,255,255,.75);' +
          'display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .25s ease,' +
          'border-color .25s ease,color .2s ease,transform .15s ease}.slam-mini-pop svg{width:1.7rem;height:1.7rem}' +
          '.slam-mini-pop:hover{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.26);color:#fff}' +
          '.slam-mini-pop:active{transform:scale(.9)}' +
          '@media (min-width:1000.02px){.slam-mini-pop{width:4.4rem;height:4.4rem}}';
        document.head.appendChild(st);
      }

      function popupGombEpit() {
        if (document.querySelector('.slam-mini-pop')) return true;
        popupGombStilus();
        var horgony = document.querySelector('.slam-mini-share') ||
                      document.querySelector('.slamp-play') ||
                      document.querySelector('.slam-mini-main');
        if (!horgony) return false;

        var popupBtn = document.createElement('button');
        popupBtn.className = 'slam-mini-pop';
        popupBtn.type = 'button';
        popupBtn.title = 'Lejátszó külön ablakban';
        popupBtn.setAttribute('aria-label', 'Lejátszó külön ablakban');
        popupBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
          'stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"></path><path d="M20 4l-8 8"></path>' +
          '<path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"></path></svg>';

        /* a megosztás elé, az új sávban pedig a play gomb mellé kerül */
        if (horgony.classList.contains('slamp-play')) {
          horgony.parentNode.insertBefore(popupBtn, horgony.nextSibling);
        } else {
          horgony.parentNode.insertBefore(popupBtn, horgony);
        }

        popupBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (typeof window.slamOpenPopup === 'function') window.slamOpenPopup();
          else window.open('player-popup.html', 'slamPlayer', 'width=380,height=640,menubar=no,toolbar=no,location=no,status=no');
        });
        return true;
      }

      (function varakozas(n) {
        if (!popupGombEpit() && n < 40) setTimeout(function () { varakozas(n + 1); }, 150);
      })(0);
    })();

    /* ---- 4a) teljes képernyős lejátszó (a mini-sávra kattintva nyílik) ---- */
    var fullBackdrop = document.createElement('div');
    fullBackdrop.className = 'slam-full-backdrop';

    var fullPlayer = document.createElement('div');
    fullPlayer.className = 'slam-full-player';
    fullPlayer.setAttribute('role', 'dialog');
    fullPlayer.setAttribute('aria-modal', 'true');
    fullPlayer.setAttribute('aria-label', 'SLAM lejátszó');
    fullPlayer.innerHTML =
      '<div class="slam-full-ambient" aria-hidden="true"></div>' +
      '<div class="slam-full-handle" aria-hidden="true"></div>' +
      '<div class="slam-full-topbar">' +
        '<button class="slam-full-close" type="button" aria-label="Bezárás">' +
          '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"></path></svg>' +
        '</button>' +
        '<button class="slam-full-share" type="button" aria-label="Adás linkjének másolása">' +
          '<svg viewBox="0 0 24 24"><path d="M12 3v12"></path><path d="M7 8l5-5 5 5"></path><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"></path></svg>' +
        '</button>' +
      '</div>' +
      '<div class="slam-full-columns">' +
        '<div class="slam-full-art">' +
          '<div class="slam-eq"><span></span><span></span><span></span><span></span></div>' +
          '<img class="slam-full-logo" src="./img/01/logos.png" alt="SLAM logó">' +
          '<img class="slam-full-photo" alt="" hidden>' +
          '<img class="slam-full-watermark" src="./img/01/logos.png" alt="" hidden aria-hidden="true">' +
        '</div>' +
        '<div class="slam-full-body">' +
          '<div class="slam-full-meta">' +
            '<span class="slam-full-badge"><span class="slam-live-dot"></span><span class="slam-full-badge-text">ÉLŐ ADÁS</span></span>' +
            '<div class="slam-full-track">SLAM</div>' +
            '<div class="slam-full-artist">WE. LOVE. MUSIC</div>' +
          '</div>' +
          '<div class="slam-full-seek" hidden>' +
            '<span class="slam-full-seek-now">0:00</span>' +
            '<input type="range" class="slam-full-seek-range" min="0" max="1000" step="1" value="0" aria-label="Pozíció a felvételben">' +
            '<span class="slam-full-seek-dur">0:00</span>' +
          '</div>' +
          '<div class="slam-full-volume">' +
            '<button type="button" class="slam-full-vol-icon" aria-label="Némítás">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l5 5V4L7 9H3z"></path><path d="M16 8a5 5 0 0 1 0 8"></path></svg>' +
            '</button>' +
            '<input type="range" class="slam-full-vol-range" min="0" max="1" step="0.01" value="1" aria-label="Hangerő">' +
            '<span class="slam-full-vol-icon slam-full-vol-icon--max" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l5 5V4L7 9H3z"></path><path d="M16 8a5 5 0 0 1 0 8"></path><path d="M19 5a9 9 0 0 1 0 14"></path></svg>' +
            '</span>' +
          '</div>' +
          '<div class="slam-full-progress" hidden>' +
            '<div class="slam-full-progress-track"><div class="slam-full-progress-fill"></div></div>' +
            '<div class="slam-full-progress-text"></div>' +
          '</div>' +
          '<div class="slam-full-next" hidden>' +
            '<svg class="slam-full-next-arrow" viewBox="0 0 24 24"><path d="M13 5l7 7-7 7M5 12h15"></path></svg>' +
            '<span class="slam-full-next-text"></span>' +
            '<button type="button" class="slam-full-remind" aria-label="Emlékeztess a következő műsorra">' +
              '<svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>' +
            '</button>' +
          '</div>' +
          '<div class="slam-full-actions">' +
            '<button type="button" data-action="playlist">' +
              '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h10"></path></svg>' +
              '<span>Playlist</span>' +
            '</button>' +
            '<button class="slam-full-play" type="button" aria-label="Lejátszás / Szünet">' +
              '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>' +
            '</button>' +
            '<div class="slam-full-vol-dock"></div>' +
            '<button type="button" data-action="live">' +
              '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2"></rect><path d="M16 10l6-4v12l-6-4"></path></svg>' +
              '<span>Nézd élőben</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="slam-full-schedule" hidden>' +
        '<div class="slam-full-schedule-title">Mai műsorrend</div>' +
        '<div class="slam-full-schedule-list"></div>' +
      '</div>';

    document.body.appendChild(fullBackdrop);
    document.body.appendChild(fullPlayer);

    var fullPlayBtn = fullPlayer.querySelector('.slam-full-play');
    var fullPlayIcon = fullPlayBtn.querySelector('svg');
    var fullTrackEl = fullPlayer.querySelector('.slam-full-track');
    var fullArtistEl = fullPlayer.querySelector('.slam-full-artist');
    var closeBtn = fullPlayer.querySelector('.slam-full-close');
    var fullShareBtn = fullPlayer.querySelector('.slam-full-share');
    var trackEl = miniPlayer.querySelector('.slam-track');
    var artistEl = miniPlayer.querySelector('.slam-artist');
    var miniArtEl = miniPlayer.querySelector('.slam-mini-art');
    var ambientEl = fullPlayer.querySelector('.slam-full-ambient');
    var fullLogoImg = fullPlayer.querySelector('.slam-full-logo');
    var fullPhotoImg = fullPlayer.querySelector('.slam-full-photo');
    var fullWatermarkImg = fullPlayer.querySelector('.slam-full-watermark');
    var badgeTextEl = fullPlayer.querySelector('.slam-full-badge-text');
    var progressWrap = fullPlayer.querySelector('.slam-full-progress');
    var progressFill = fullPlayer.querySelector('.slam-full-progress-fill');
    var progressText = fullPlayer.querySelector('.slam-full-progress-text');
    var nextWrap = fullPlayer.querySelector('.slam-full-next');
    var nextText = fullPlayer.querySelector('.slam-full-next-text');

    /* ---- SEEK idővonal a TELJES lejátszón (csak archív módban látszik)
       Az élő stream nem seekelhető; a SLAM_ARCHIVE.play()/live() a
       'slam:archive-state' eseménnyel jelzi a váltást, ezt figyeli ez is. ---- */
    var fullSeekWrap = fullPlayer.querySelector('.slam-full-seek');
    var fullSeekRange = fullSeekWrap && fullSeekWrap.querySelector('.slam-full-seek-range');
    var fullSeekNow = fullSeekWrap && fullSeekWrap.querySelector('.slam-full-seek-now');
    var fullSeekDur = fullSeekWrap && fullSeekWrap.querySelector('.slam-full-seek-dur');
    var fullSeekHuzza = false;
    function fullIdoFormaz(mp) {
      if (!isFinite(mp) || mp < 0) mp = 0;
      mp = Math.round(mp);
      return Math.floor(mp / 60) + ':' + (mp % 60 < 10 ? '0' : '') + (mp % 60);
    }
    if (fullSeekWrap && fullSeekRange) {
      var fullSeekSync = function () {
        fullSeekWrap.hidden = !document.body.classList.contains('slam-archive');
      };
      document.addEventListener('slam:archive-state', fullSeekSync);
      fullSeekSync();

      fullSeekRange.addEventListener('pointerdown', function () { fullSeekHuzza = true; });
      fullSeekRange.addEventListener('pointerup', function () { fullSeekHuzza = false; });
      fullSeekRange.addEventListener('input', function () {
        if (window.audio && isFinite(window.audio.duration) && window.audio.duration > 0) {
          fullSeekNow.textContent = fullIdoFormaz((Number(fullSeekRange.value) / 1000) * window.audio.duration);
        }
      });
      fullSeekRange.addEventListener('change', function () {
        if (window.audio && isFinite(window.audio.duration) && window.audio.duration > 0) {
          window.audio.currentTime = (Number(fullSeekRange.value) / 1000) * window.audio.duration;
        }
        fullSeekHuzza = false;
      });
      /* a window.audio-t a stream-motor később hozza létre — ugyanazzal
         a próbálkozós mintával kötjük, mint a mini sáv seekjét */
      var fullSeekKapcsol = function () {
        if (!window.audio) return false;
        window.audio.addEventListener('timeupdate', function () {
          if (fullSeekHuzza || fullSeekWrap.hidden) return;
          fullSeekNow.textContent = fullIdoFormaz(window.audio.currentTime);
          if (isFinite(window.audio.duration) && window.audio.duration > 0) {
            fullSeekRange.value = Math.round((window.audio.currentTime / window.audio.duration) * 1000);
          }
        });
        window.audio.addEventListener('loadedmetadata', function () {
          fullSeekDur.textContent = fullIdoFormaz(window.audio.duration);
        });
        if (window.audio.readyState >= 1 && isFinite(window.audio.duration)) {
          fullSeekDur.textContent = fullIdoFormaz(window.audio.duration);
        }
        return true;
      };
      if (!fullSeekKapcsol()) {
        var fullSeekTries = 0;
        var fullSeekIv = setInterval(function () {
          fullSeekTries += 1;
          if (fullSeekKapcsol() || fullSeekTries > 40) clearInterval(fullSeekIv);
        }, 250);
      }
    }

    /* a cím/előadó szinkronban tartása a mini-sávval (most és a jövőbeli
       "most szól" integrációval is működik, mert a DOM-változást figyeli) */
    function syncMeta() {
      var trk = window.SLAM_TRACK;
      fullTrackEl.textContent = (trk && trk.title) || trackEl.textContent;
      fullArtistEl.textContent = (trk && trk.artist) || artistEl.textContent;
    }
    syncMeta();
    if ('MutationObserver' in window) {
      var metaObserver = new MutationObserver(syncMeta);
      metaObserver.observe(trackEl, { childList: true, characterData: true, subtree: true });
      metaObserver.observe(artistEl, { childList: true, characterData: true, subtree: true });
    }

    /* ---- élő "most szól" adatok fogadása (slam-live-hero.js küldi) ----
       valódi műsorképet tesz a borító helyére, elmosott ambient hátteret
       ad a panel mögé, és megmutatja, hol tart a műsor / mi jön ezután */
    document.addEventListener('slam:now-playing', function (e) {
      var d = e.detail || {};
      var trk = window.SLAM_TRACK || null;

      trackEl.textContent = (trk && trk.title) || d.name || 'SLAM';
      artistEl.textContent = (trk && trk.artist) || d.dj || 'SLAM Radio';
      badgeTextEl.textContent = window.SLAM_ARCHIVE_ON ? 'ADÁSARCHÍVUM'
        : (d.current ? 'ÉLŐ ADÁS' : 'MOST SZÓL');

      /* archív módban SOSE a régi élő „most szól” borítót mutassa */
      var photo = window.SLAM_ARCHIVE_ON
        ? ((trk && trk.art) || d.photo || null)
        : ((trk && trk.art) || window.SLAM_TRACK_ART || d.photo);
      if (photo) {
        fullPhotoImg.src = photo;
        fullPhotoImg.hidden = false;
        fullLogoImg.hidden = true;
        if (fullWatermarkImg) fullWatermarkImg.hidden = false;
        ambientEl.style.backgroundImage = 'url("' + photo + '")';
        ambientEl.classList.add('visible');
        miniArtEl.style.backgroundImage =
          'linear-gradient(0deg, rgba(0,0,0,.15), rgba(0,0,0,.15)), url("' + photo + '")';
        miniArtEl.style.backgroundSize = 'cover';
        miniArtEl.style.backgroundPosition = 'center';
      } else {
        fullPhotoImg.hidden = true;
        fullLogoImg.hidden = false;
        if (fullWatermarkImg) fullWatermarkImg.hidden = true;
        ambientEl.classList.remove('visible');
        miniArtEl.style.backgroundImage = '';
      }

      if (d.progressPct != null) {
        progressWrap.hidden = false;
        progressFill.style.width = d.progressPct + '%';
        progressText.textContent = d.remainMin != null
          ? (d.remainMin <= 1 ? 'Mindjárt vége' : 'Még ' + d.remainMin + ' perc ebből a műsorból')
          : '';
      } else {
        progressWrap.hidden = true;
      }

      if (d.next && d.next.name) {
        nextWrap.hidden = false;
        nextText.textContent = 'Következik: ' + d.next.name +
          (d.next.time ? ' \u00b7 ' + d.next.time : '');
      } else {
        nextWrap.hidden = true;
      }
    });

    /* azonnali frissítés új számra (a percenkénti now-playing esemény
       mellett) + a szám borítóképe a nagy lejátszón is megjelenik */
    document.addEventListener('slam:track', function () { syncMeta(); });
    document.addEventListener('slam:track-art', function (e) {
      var url = e.detail && e.detail.url;
      if (!url) return;
      if (window.SLAM_ARCHIVE_ON) return;   /* archív borító nem cserélhető le élő száméra */
      fullPhotoImg.src = url;
      fullPhotoImg.hidden = false;
      fullLogoImg.hidden = true;
      if (fullWatermarkImg) fullWatermarkImg.hidden = false;
      ambientEl.style.backgroundImage = 'url("' + url + '")';
      ambientEl.classList.add('visible');
    });

    var fullPlayerOpen = false;
    function openFullPlayer() {
      if (fullPlayerOpen) return;
      fullPlayerOpen = true;
      syncMeta();
      fullBackdrop.classList.add('open');
      fullPlayer.classList.add('open');
      document.body.classList.add('slam-scroll-lock');
      closeBtn.focus();
    }
    function closeFullPlayer() {
      if (!fullPlayerOpen) return;
      fullPlayerOpen = false;
      fullBackdrop.classList.remove('open');
      fullPlayer.classList.remove('open');
      fullPlayer.style.transform = '';
      document.body.classList.remove('slam-scroll-lock');
      if (typeof window.__slamCloseSleepView === 'function') window.__slamCloseSleepView();
    }

    /* a mini-sáv fő területére kattintva nyílik meg — a gombokon/csúszkán
       történő kattintás nem indítja el (ott saját funkciójuk fut) */
    miniPlayer.querySelector('.slam-mini-main').addEventListener('click', function (e) {
      if (e.target.closest('.slam-mini-play, .slam-mini-share, .slam-mini-progress')) return;
      openFullPlayer();
    });

    closeBtn.addEventListener('click', closeFullPlayer);
    fullBackdrop.addEventListener('click', closeFullPlayer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && fullPlayerOpen) closeFullPlayer();
    });

    fullPlayBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (typeof window.playPause === 'function') {
        window.playPause();
      } else if (window.audio) {
        window.audio.paused ? window.audio.play() : window.audio.pause();
      }
    });

    fullShareBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      shareBtn.click();
      fullShareBtn.classList.add('copied');
      setTimeout(function () { fullShareBtn.classList.remove('copied'); }, 1800);
    });

    /* -- lehúzással bezárás (drag-to-dismiss) a felső fogantyún -- */
    var handle = fullPlayer.querySelector('.slam-full-handle');
    var dragStartY = null, dragCurrentY = 0, dragging = false;

    function onDragStart(e) {
      dragging = true;
      dragStartY = (e.touches ? e.touches[0].clientY : e.clientY);
      fullPlayer.style.transition = 'none';
    }
    function onDragMove(e) {
      if (!dragging) return;
      var y = (e.touches ? e.touches[0].clientY : e.clientY);
      dragCurrentY = Math.max(0, y - dragStartY);
      fullPlayer.style.transform = 'translateY(' + dragCurrentY + 'px)';
    }
    function onDragEnd() {
      if (!dragging) return;
      dragging = false;
      fullPlayer.style.transition = '';
      if (dragCurrentY > 120) {
        closeFullPlayer();
      } else {
        fullPlayer.style.transform = '';
      }
      dragCurrentY = 0;
    }
    handle.addEventListener('touchstart', onDragStart, { passive: true });
    handle.addEventListener('touchmove', onDragMove, { passive: true });
    handle.addEventListener('touchend', onDragEnd);
    handle.addEventListener('pointerdown', onDragStart);
    window.addEventListener('pointermove', function (e) { if (dragging) onDragMove(e); });
    window.addEventListener('pointerup', onDragEnd);

    /* -- alsó gombsor: playlisthez ugrás / élő videó (vizuális, logika később) -- */
    var playlistBtn = fullPlayer.querySelector('[data-action="playlist"]');

    playlistBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeFullPlayer();
      var target = document.querySelector('.playlist-detail') || document.querySelector('#slam-prog-track');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    function setIcon(playing) {
      var iconHtml = playing
        ? '<rect x="6" y="5" width="4" height="14"></rect><rect x="14" y="5" width="4" height="14"></rect>'
        : '<path d="M8 5v14l11-7z"></path>';
      miniIcon.innerHTML = iconHtml;
      fullPlayIcon.innerHTML = iconHtml;
      miniPlayer.classList.toggle('playing', playing);
      fullPlayer.classList.toggle('playing', playing);
    }

    /* a külön ablakos player innen vezérli a fő oldal kinézetét */
    window.slamSetPlayingUI = setIcon;

    miniBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (typeof window.playPause === 'function') {
        window.playPause();
      } else if (window.audio) {
        window.audio.paused ? window.audio.play() : window.audio.pause();
      }
    });

    volumeSlider.addEventListener('click', function (e) { e.stopPropagation(); });
    volumeSlider.addEventListener('input', function () {
      if (window.audio) {
        window.audio.volume = parseFloat(volumeSlider.value);
      }
      fullVolumeSlider.value = volumeSlider.value;
    });

    var fullVolumeSlider = fullPlayer.querySelector('.slam-full-vol-range');
    var fullVolIcon = fullPlayer.querySelector('.slam-full-vol-icon');
    var fullVolIconMax = fullPlayer.querySelector('.slam-full-vol-icon--max');

    /* a csúszka bal oldalát (a beállított hangerőig) világosabbra
       színezi, a jobb oldalát pedig sötétebben hagyja — ez adja a
       referenciaképen látható kétszínű sávot */
    function updateFullVolFill() {
      var pct = Math.round(parseFloat(fullVolumeSlider.value || 0) * 100);
      fullVolumeSlider.style.setProperty('--slamf-vol-fill', pct + '%');
      if (fullVolIconMax) fullVolIconMax.style.opacity = pct <= 1 ? '.4' : '1';
    }
    updateFullVolFill();

    fullVolumeSlider.addEventListener('click', function (e) { e.stopPropagation(); });
    fullVolumeSlider.addEventListener('input', function () {
      if (window.audio) {
        window.audio.volume = parseFloat(fullVolumeSlider.value);
        window.audio.muted = false;
      }
      volumeSlider.value = fullVolumeSlider.value;
      fullVolIcon.style.opacity = '1';
      updateFullVolFill();
    });
    fullVolIcon.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!window.audio) return;
      window.audio.muted = !window.audio.muted;
      fullVolIcon.style.opacity = window.audio.muted ? '.4' : '1';
    });

    /* extra funkció: az élő adás linkjének egy kattintással
       történő vágólapra másolása, gyors megosztáshoz */
    var shareResetTimer = null;
    shareBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var url = window.location.origin + window.location.pathname;
      function showCopied() {
        shareBtn.classList.add('copied');
        shareBtn.setAttribute('aria-label', 'Link másolva!');
        clearTimeout(shareResetTimer);
        shareResetTimer = setTimeout(function () {
          shareBtn.classList.remove('copied');
          shareBtn.setAttribute('aria-label', 'Adás linkjének másolása');
        }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(showCopied).catch(function () {});
      } else {
        var tmp = document.createElement('input');
        tmp.value = url;
        document.body.appendChild(tmp);
        tmp.select();
        try { document.execCommand('copy'); showCopied(); } catch (err) {}
        document.body.removeChild(tmp);
      }
    });

    function bindAudio() {
      if (!window.audio) return false;
      window.audio.addEventListener('play', function () { setIcon(true); });
      window.audio.addEventListener('pause', function () { setIcon(false); });
      setIcon(!window.audio.paused);
      volumeSlider.value = window.audio.volume;
      fullVolumeSlider.value = window.audio.volume;
      if (typeof updateFullVolFill === 'function') updateFullVolFill();
      return true;
    }

    if (!bindAudio()) {
      var tries = 0;
      var iv = setInterval(function () {
        tries += 1;
        if (bindAudio() || tries > 20) clearInterval(iv);
      }, 250);
    }

    /* megjelenés görgetésre */
    var lastShow = false;
    window.addEventListener('scroll', function () {
      var show = window.scrollY > 280;
      if (show !== lastShow) {
        miniPlayer.classList.toggle('visible', show);
        lastShow = show;
      }
    }, { passive: true });

    /* ---- 5) finom megjelenési animáció a tartalmi szekciókhoz ---- */
    if (!prefersReducedMotion && 'IntersectionObserver' in window) {
      var revealTargets = document.querySelectorAll(
        '.hero, .content > .section, .swimlane-module, footer.footer'
      );
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('slam-reveal-in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: .12, rootMargin: '0px 0px -8% 0px' });

      revealTargets.forEach(function (el, i) {
        el.classList.add('slam-reveal');
        el.style.transitionDelay = (Math.min(i, 4) * 60) + 'ms';
        io.observe(el);
      });
    }
  });
})();


/* ===== slam-player-engine.js ===== */
/* =========================================================
   SLAM — valódi audio-motor.

   Ez hozza létre a TÉNYLEGES <audio> lejátszót a
   slam-player-config.js-ben megadott stream URL-ből, és
   köti a globális window.audio / window.playPause hookokra
   — ezekre épül MINDEN meglévő UI-elem (a mini-lejátszó
   play-gombja, a hero nagy play-gombja stb.), tehát ennek
   a fájlnak a betöltésével AZONNAL életre kel az összes már
   megépített felület, kód-módosítás nélkül.

   Amit csinál:
   - valódi lejátszás/szünet (window.playPause)
   - automatikus ÚJRACSATLAKOZÁS, ha a stream megszakad
     (növekvő várakozási idővel, hogy ne "püföljön" egy rossz
     kapcsolatot)
   - hangerő megjegyzése (localStorage), alapérték 90%
   - Media Session API — zárolt telefon-képernyőn / böngésző-
     fülön is meg tudod állítani/indítani
   - szóköz billentyű = lejátszás/szünet (ha nem beviteli
     mezőben állsz)
   - (opcionális) "Most szól" cím/előadó lekérdezése, ha be
     van állítva a SLAM_NOWPLAYING_URL

   A slam-player-config.js UTÁN, a slam-modern-nav.js UTÁN,
   de a slam-player-minimal.js ELŐTT töltődik be (hogy mire
   az a felületet felépíti, már létezzen window.audio).
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  var STREAM_URL = window.SLAM_STREAM_URL || '';
  /* A lejátszó forrás-lánca: ha van HTTPS proxy, először azt próbáljuk
     (HTTPS oldalról ez az egyetlen, ami szól), és ha az nem válaszol,
     automatikusan a KÖZVETLEN streamre esik vissza. A régi cím tehát
     megmarad tartaléknak. */
  var STREAM_SOURCES = (function () {
    var list = [];
    if (window.SLAM_STREAM_PROXY) list.push(String(window.SLAM_STREAM_PROXY).trim());
    if (STREAM_URL) list.push(STREAM_URL);
    return list.filter(Boolean);
  })();
  var streamIdx = 0;
  function currentStreamSrc() { return STREAM_SOURCES[streamIdx] || STREAM_URL; }
  var NOWPLAYING_URL = window.SLAM_NOWPLAYING_URL || null;
  var NOWPLAYING_FALLBACK = window.SLAM_NOWPLAYING_FALLBACK || null;
  var VOLUME_KEY = 'slam_volume';
  var RECONNECT_DELAY_START = 3000;
  var RECONNECT_DELAY_MAX = 20000;

  ready(function () {
    if (!STREAM_SOURCES.length || currentStreamSrc().indexOf('ide-jon-a-te-stream-url') !== -1) {
      console.warn('[SLAM player] Nincs beállítva valódi stream URL a slam-player-config.js-ben (window.SLAM_STREAM_URL) — a lejátszó gombjai egyelőre nem fognak hangot adni.');
      return;
    }

    var audio = new Audio();
    audio.preload = 'none';
    audio.src = currentStreamSrc();

    /* hangerő visszaállítása / alapérték */
    var savedVolume = parseFloat(localStorage.getItem(VOLUME_KEY));
    audio.volume = isNaN(savedVolume) ? 0.9 : savedVolume;

    window.audio = audio;

    var reconnectTimer = null;
    var reconnectDelay = RECONNECT_DELAY_START;
    var userWantsPlaying = false;

    function setStatus(status) {
      /* status: 'connecting' | 'live' | 'offline' — más
         scriptek erre feliratkozhatnak, ha szükséges */
      document.dispatchEvent(new CustomEvent('slam:stream-status', { detail: { status: status } }));
      document.body.classList.remove('slam-stream-connecting', 'slam-stream-live', 'slam-stream-offline');
      document.body.classList.add('slam-stream-' + status);
    }

    function clearReconnect() {
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    }

    function scheduleReconnect() {
      if (window.SLAM_ARCHIVE_ON) return;   /* archív-felvétel játszik: NE kapcsoljon vissza streamre */
      if (!userWantsPlaying) return;
      clearReconnect();
      setStatus('connecting');
      reconnectTimer = setTimeout(function () {
        /* a src frissen való beállítása kényszeríti ki az
           icecast-kapcsolat valódi újraépítését (egy sima
           .play() sokszor nem elég egy megszakadt streamnél) */
        /* ha több forrás van (proxy → közvetlen), a következőt próbáljuk */
        if (streamIdx < STREAM_SOURCES.length - 1) streamIdx++;
        var s = currentStreamSrc();
        audio.src = s + (s.indexOf('?') > -1 ? '&' : '?') + '_r=' + Date.now();
        audio.load();
        audio.play().catch(function () { scheduleReconnect(); });
        reconnectDelay = Math.min(reconnectDelay * 1.5, RECONNECT_DELAY_MAX);
      }, reconnectDelay);
    }

    audio.addEventListener('playing', function () {
      reconnectDelay = RECONNECT_DELAY_START;
      clearReconnect();
      setStatus('live');
    });

    audio.addEventListener('waiting', function () { if (userWantsPlaying) setStatus('connecting'); });
    audio.addEventListener('stalled', function () { scheduleReconnect(); });
    audio.addEventListener('error', function () { scheduleReconnect(); });

    audio.addEventListener('pause', function () {
      if (!userWantsPlaying) setStatus('offline');
    });

    /* hangerő UI-szinkron: bármelyik csúszka vagy némítás-gomb hatására
       az ÖSSZES lejátszó-felület (mini sáv, teljes képernyős player)
       ugyanazt az állapotot mutatja — a `volumechange` esemény az
       egyetlen közös forrás, így nincs oda-vissza csúszka-loggerolás */
    function syncVolumeUI() {
      var v = audio.volume;
      var ranges = document.querySelectorAll('.slamp-vol-range, .slam-full-vol-range, .slam-volume-slider');
      for (var i = 0; i < ranges.length; i++) {
        if (Math.abs(parseFloat(ranges[i].value) - v) > 0.001) ranges[i].value = v;
      }
      var fullRange = document.querySelector('.slam-full-vol-range');
      if (fullRange) fullRange.style.setProperty('--slamf-vol-fill', Math.round(v * 100) + '%');
      var fullIcon = document.querySelector('.slam-full-vol-icon');
      if (fullIcon) fullIcon.style.opacity = audio.muted ? '.4' : '1';
      var miniIcon = document.querySelector('.slamp-vol-icon');
      if (miniIcon) miniIcon.style.opacity = audio.muted ? '.4' : '1';
    }
    window.syncVolumeUI = syncVolumeUI;

    audio.addEventListener('volumechange', function () {
      try { localStorage.setItem(VOLUME_KEY, audio.volume); } catch (e) {}
      syncVolumeUI();
    });

    window.playPause = function () {
      if (audio.paused) {
        userWantsPlaying = true;
        setStatus('connecting');
        audio.play().catch(function () { scheduleReconnect(); });
      } else {
        userWantsPlaying = false;
        clearReconnect();
        audio.pause();
      }
    };

    /* ---- Media Session API: zárolt képernyő / böngésző-fül ---- */
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'SLAM',
          artist: 'WE. LOVE. MUSIC',
          album: 'Élő adás'
        });
        navigator.mediaSession.setActionHandler('play', function () { window.playPause(); });
        navigator.mediaSession.setActionHandler('pause', function () { window.playPause(); });
      } catch (e) {}
    }

    /* ---- szóköz = lejátszás/szünet, ha nem beviteli mezőben állunk ---- */
    document.addEventListener('keydown', function (e) {
      if (e.code !== 'Space' && e.key !== ' ') return;
      var el = document.activeElement;
      var tag = el ? el.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (el && el.isContentEditable)) return;
      e.preventDefault();
      window.playPause();
    });

    /* ---- KÜLÖN ABLAKOS PLAYER (popup) ----
       A player-popup.html kis ablakban JÁTSZIK TOVÁBB, így a
       látogató nyugodtan böngészhet más oldalakon is — a hang nem
       áll meg. A két ablak BroadcastChannelon beszél: ha a popup
       játszik, a fő oldal lejátszója csendben marad (sosem lesz
       két hang), és a fő oldal gombjai is vezérlik. */
    var popupWin = null;
    var popupCh = ('BroadcastChannel' in window) ? new BroadcastChannel('slam-player') : null;

    function popupNyitva() { return !!(popupWin && !popupWin.closed); }

    window.slamOpenPopup = function () {
      if (popupNyitva()) { try { popupWin.focus(); } catch (e) {} return; }
      popupWin = window.open('player-popup.html', 'slamPlayer',
        'width=380,height=640,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=no');
      if (!popupWin) {
        try { window.slamToast('A böngésződ blokkolta a felugró ablakot — engedélyezd, hogy szólhasson külön is.'); } catch (e) {}
        return;
      }
      /* a fő oldal azonnal elhallgattatja a saját lejátszóját */
      userWantsPlaying = false;
      clearReconnect();
      if (!audio.paused) audio.pause();
      if (typeof window.slamSetPlayingUI === 'function') window.slamSetPlayingUI(false);
    };

    if (popupCh) {
      popupCh.onmessage = function (e) {
        var m = e.data || {};
        if (m.type === 'popup-open' || m.type === 'heartbeat' || m.type === 'state') {
          var jatszik = !!m.playing;
          if (jatszik && !audio.paused) { userWantsPlaying = false; clearReconnect(); audio.pause(); }
          if (typeof window.slamSetPlayingUI === 'function') window.slamSetPlayingUI(jatszik);
        } else if (m.type === 'popup-closed') {
          popupWin = null;
          if (typeof window.slamSetPlayingUI === 'function') window.slamSetPlayingUI(false);
        } else if (m.type === 'volume' && typeof m.value === 'number') {
          audio.volume = m.value;      /* a fő oldal csúszkái is követik */
        }
      };
      /* a popup hangerő-változását továbbítjuk, hogy ott is kövesse */
      audio.addEventListener('volumechange', function () {
        if (popupNyitva()) { try { popupCh.postMessage({ type: 'volume', value: audio.volume }); } catch (e) {} }
      });
    }

    /* ha a külön ablak játszik, a fő oldal gombjai ODA küldik az utasítást */
    var playPauseHelyi = window.playPause;
    window.playPause = function () {
      if (popupNyitva()) {
        if (popupCh) { try { popupCh.postMessage({ type: 'toggle' }); } catch (e) {} }
        return;
      }
      playPauseHelyi();
    };

    /* ---- "Most szól" cím/előadó lekérdezése ----
       Forrás: a PlayIt Live által a webgyökérbe írt mostszol.txt
       ("Előadó - Cím" szöveg). JSON-végpont is támogatott, ha a
       SLAM_NOWPLAYING_URL JSON-t ad meg. */
    function nowPlayingUrl() {
      if (/^(https?:)?\/\//.test(NOWPLAYING_URL) || NOWPLAYING_URL.charAt(0) === '/') return NOWPLAYING_URL;
      /* relatív útvonal: almappából (pl. blogs/) is a gyökérbe keressük */
      var canonical = document.querySelector('link[rel="canonical"]');
      var m = canonical && (canonical.getAttribute('href') || '').match(/^(\.\.\/)+/);
      return (m ? m[1] : '') + NOWPLAYING_URL;
    }

    var lastTrackKey = '';

    function updateNowPlaying() {
      if (window.SLAM_ARCHIVE_ON) return;    /* archív módban a mostszól NEM írja felül a felvétel címét */
      if (!NOWPLAYING_URL) return;
      /* Forrás-lánc: előbb a Vercel /api végpont (Blob tároló), aztán
         a helyi relé által írt statikus mostszol.json, végül a PlayIt
         Live szövegfájlja (mostszol.txt) — az első üresnél következik. */
      function eleres(u) {
        if (/^(https?:)?\/\//.test(u) || u.charAt(0) === '/') return u;
        /* relatív útvonal: almappából (pl. blogs/) is a gyökérbe keressük */
        var canonical = document.querySelector('link[rel="canonical"]');
        var m = canonical && (canonical.getAttribute('href') || '').match(/^(\.\.\/)+/);
        return (m ? m[1] : '') + u;
      }
      var forrasok = [eleres(NOWPLAYING_URL), eleres('mostszol.json')];
      if (NOWPLAYING_FALLBACK) forrasok.push(eleres(NOWPLAYING_FALLBACK));
      function lekerdez(i) {
        if (i >= forrasok.length) return Promise.resolve('');
        var u = forrasok[i];
        return fetch(u + (u.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.text() : ''; })
          .then(function (txt) { return (txt || '').trim() || lekerdez(i + 1); })
          .catch(function () { return lekerdez(i + 1); });
      }
      lekerdez(0)
        .then(function (txt) {
          txt = (txt || '').trim();
          return txt;
        })
        .then(function (txt) {
          txt = (txt || '').trim();
          var title = '', artist = '';
          if (txt.charAt(0) === '{') {
            try {
              var data = JSON.parse(txt);
              title = data.title || '';
              artist = data.artist || '';
            } catch (e) { return; }
          } else {
            var i = txt.indexOf(' - ');
            if (i > -1) { artist = txt.slice(0, i).trim(); title = txt.slice(i + 3).trim(); }
            else if (txt) { title = txt; }
          }
          if (!title && !artist) return;   /* üres (" - ") állapot: marad az alap felirat */
          if (!artist && (title === '-' || title === '—')) return;  /* üres placeholder: ne írja felül a címet */

          /* globális "most szól" állapot — ezt olvassák a lejátszó-sáv
             és a teljes képernyős player kezelői is */
          window.SLAM_TRACK = { title: title, artist: artist, art: window.SLAM_TRACK_ART || null };
          document.dispatchEvent(new CustomEvent('slam:track', { detail: window.SLAM_TRACK }));

          /* mini sáv: cím = szám címe, pirula = előadó */
          var titleEl = document.querySelector('.slamp-meta-title');
          var pillEl = document.querySelector('.slamp-status-label');
          if (title && titleEl) titleEl.textContent = title;
          if (artist && pillEl) pillEl.textContent = artist;

          /* index.html hero "MOST SZÓL" pirula is ugyanazt kapja */
          var heroTitle = document.getElementById('live-hero-track-title');
          var heroArtist = document.getElementById('live-hero-track-artist');
          if (heroTitle && title) heroTitle.textContent = title;
          if (heroArtist && artist) heroArtist.textContent = artist;

          /* borító frissítése csak szám-váltáskor (iTunes keresés,
             ugyanúgy, mint a visual-radio.html-n) */
          var trackKey = artist + '||' + title;
          if (trackKey !== lastTrackKey) {
            lastTrackKey = trackKey;
            fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(artist + ' ' + title) + '&media=music&limit=1')
              .then(function (r) { return r.json(); })
              .then(function (j) {
                var url = (j.results && j.results[0]) ? j.results[0].artworkUrl100.replace('100x100', '600x600') : '';
                if (!url) return;
                window.SLAM_TRACK_ART = url;
                if (window.SLAM_TRACK) window.SLAM_TRACK.art = url;
                document.dispatchEvent(new CustomEvent('slam:track-art', { detail: { url: url } }));
                var art = document.getElementById('live-hero-track-art');
                if (art) {
                  var im = art.querySelector('img') || document.createElement('img');
                  im.src = url; im.alt = '';
                  if (!im.parentNode) art.appendChild(im);
                  /* valódi borító -> a fekete keret padding-ja kikerül,
                     a kép kitölti a négyzetet (lásd slamcss-all.css) */
                  art.classList.add('has-cover');
                }
              })
              .catch(function () {});
          }
        })
        .catch(function () {});
    }
    if (NOWPLAYING_URL) {
      updateNowPlaying();
      setInterval(updateNowPlaying, 15000);
    }

    /* ============================================================
      ADÁSARCHÍVUM — a felvétel a NORMÁL (más oldalakon lévő)
      lejátszóban szól, az élő stream helyett:
        SLAM_ARCHIVE.play({ src, title, sub })  → mp3 + seek sáv
        SLAM_ARCHIVE.live()                    → vissza az élő adásra
      A stream-motor (reconnect, mostszól) archív módban kikapcsol,
      és a seek sáv (.slamp-seek) csak ilyenkor látszik.
    ============================================================ */
    window.SLAM_ARCHIVE_ON = null;
    window.SLAM_ARCHIVE = {
      play: function (adat) {
        if (!adat || !adat.src) return;
        clearReconnect();
        window.SLAM_ARCHIVE_ON = adat;
        document.body.classList.add('slam-archive');
        document.dispatchEvent(new CustomEvent('slam:archive-state'));
        try {
          var mp = document.querySelector('.slam-mini-player');
          if (mp) mp.classList.add('visible');   /* a player rögtön látszik, nem kell görgetni */
        } catch (e) {}
        /* a vízszintes hangerő-sáv a play gomb MELLÉ, kompakt
           függőleges csúszkaként kerül (a .slam-full-vol-dock-ba) —
           az elem átköltöztetése a meglévő hangerő-kötéseket
           (listener-ek) érintetlenül hagyja */
        try {
          var fpEl = document.querySelector('.slam-full-player');
          var volEl = fpEl && fpEl.querySelector('.slam-full-volume');
          var dockEl = fpEl && fpEl.querySelector('.slam-full-vol-dock');
          if (volEl && dockEl && volEl.parentNode !== dockEl) dockEl.appendChild(volEl);
        } catch (e) {}

        audio.pause();
        audio.src = adat.src;
        audio.load();

        /* mini sáv + teljes player feliratai */
        window.SLAM_TRACK = { title: adat.title || 'Archívum', artist: adat.sub || '', art: adat.art || null };
        var t = document.querySelector('.slamp-meta-title');
        var sub = document.querySelector('.slamp-meta-sub');
        var lab = document.querySelector('.slamp-status-label');
        if (t) t.textContent = adat.title || 'Archívum';
        if (sub) sub.textContent = adat.sub || '';
        if (lab) lab.textContent = 'Archívum';
        document.dispatchEvent(new CustomEvent('slam:track', { detail: window.SLAM_TRACK }));
        document.dispatchEvent(new CustomEvent('slam:now-playing', {
          detail: { name: adat.title || 'Archívum', dj: adat.sub || '', photo: adat.art || '', current: false }
        }));

        userWantsPlaying = true;
        setStatus('connecting');
        audio.play().then(function () {
          setStatus('live');
        }).catch(function () {
          /* automatikus lejátszás letiltva: a kártya újrakattintása indulít */
          userWantsPlaying = false;
        });
      },
      live: function (jatszik) {
        if (!window.SLAM_ARCHIVE_ON) return;
        window.SLAM_ARCHIVE_ON = null;
        document.body.classList.remove('slam-archive');
        document.dispatchEvent(new CustomEvent('slam:archive-state'));
        clearReconnect();
        /* hangerő-sáv visszahelyezése az eredeti helyére (a seek és a
           progress közé) — élő módban újra a régi vízszintes sorban van */
        try {
          var fpEl = document.querySelector('.slam-full-player');
          var volEl = fpEl && fpEl.querySelector('.slam-full-volume');
          var progEl = fpEl && fpEl.querySelector('.slam-full-progress');
          if (volEl && progEl && volEl.parentNode !== progEl.parentNode) {
            progEl.parentNode.insertBefore(volEl, progEl);
          }
        } catch (e) {}

        audio.pause();
        var s = currentStreamSrc();
        audio.src = s + (s.indexOf('?') > -1 ? '&' : '?') + '_r=' + Date.now();
        audio.load();

        window.SLAM_TRACK = null;
        var t = document.querySelector('.slamp-meta-title');
        var sub = document.querySelector('.slamp-meta-sub');
        var lab = document.querySelector('.slamp-status-label');
        if (t) t.textContent = 'SLAM';
        if (sub) sub.textContent = 'WE. LOVE. MUSIC';
        if (lab) lab.textContent = 'Élő adás';
        document.dispatchEvent(new CustomEvent('slam:now-playing', {
          detail: { name: 'SLAM', dj: 'WE. LOVE. MUSIC', current: true }
        }));
        if (jatszik !== false) {
          userWantsPlaying = true;
          setStatus('connecting');
          audio.play().then(function () { setStatus('live'); })
            .catch(function () { scheduleReconnect(); });
        } else {
          userWantsPlaying = false;
          setStatus('offline');
        }
      }
    };
  });
})();


/* ===== slam-player-minimal.js ===== */
/* =========================================================
   SLAM — minimál lejátszó-sáv felépítése.

   A slam-modern-nav.js már létrehozza a .slam-mini-player /
   .slam-mini-main vázat (és a görgetésre való meg-/eltűnés
   logikáját) — ez a script a BELSEJÉT cseréli le az új,
   letisztult (slamp-*) felületre, és a play/hangerő/megosztás
   interakciókat ÚJRA bekapcsolja (a régi belső elemekhez kötött
   eseménykezelők a csere után elárvulnának, hiszen a régi
   elemek kikerülnek a DOM-ból).

   A play/pause és a hangerő továbbra is ugyanazokra a globális
   hookokra épül, amiket a többi UI-elem (élő hero play-gombja
   stb.) is használ: window.audio / window.playPause — tehát
   amint elkészül a tényleges audio-motor (a stream URL-lel),
   ez a felület módosítás nélkül működni fog vele.

   A slam-modern-nav.js UTÁN töltődik be.
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  function init(attempt) {
    attempt = attempt || 0;
    var wrap = document.querySelector('.slam-mini-player');
    var main = wrap && wrap.querySelector('.slam-mini-main');
    if (!main) {
      if (attempt < 20) { setTimeout(function () { init(attempt + 1); }, 150); }
      return;
    }
    if (main.classList.contains('slamp-bar')) return; // idempotens védelem

    main.classList.add('slamp-bar');
    main.innerHTML =
      '<div class="slamp-art" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V6l11-2v12"></path><circle cx="6" cy="18" r="3"></circle><circle cx="17" cy="16" r="3"></circle></svg>' +
      '</div>' +
      '<div class="slamp-info">' +
        '<span class="slamp-status">' +
          '<span class="slamp-status-dot"></span>' +
          '<span class="slamp-status-label">Élő adás</span>' +
        '</span>' +
        '<span class="slamp-meta-title">SLAM</span>' +
        '<span class="slamp-meta-sub">WE. LOVE. SUMMER</span>' +
      '</div>' +
      '<div class="slamp-seek" hidden>' +
        '<span class="slamp-seek-now">0:00</span>' +
        '<input type="range" class="slamp-seek-range" min="0" max="1000" step="1" value="0" aria-label="Pozíció a felvételben">' +
        '<span class="slamp-seek-dur">0:00</span>' +
      '</div>' +
      '<button type="button" class="slamp-play" aria-label="Lejátszás / Szünet">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>' +
      '</button>' +
      '<div class="slamp-volume">' +
        '<button type="button" class="slamp-vol-icon" aria-label="Némítás">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l5 5V4L7 9H3z"></path><path d="M16 8a5 5 0 0 1 0 8"></path></svg>' +
        '</button>' +
        '<input type="range" class="slamp-vol-range" min="0" max="1" step="0.01" value="1" aria-label="Hangerő">' +
      '</div>';

    var playBtn = main.querySelector('.slamp-play');
    var playIcon = playBtn.querySelector('svg');
    var volRange = main.querySelector('.slamp-vol-range');
    var volIcon = main.querySelector('.slamp-vol-icon');

    function setIcon(playing) {
      playIcon.innerHTML = playing
        ? '<rect x="6" y="5" width="4" height="14"></rect><rect x="14" y="5" width="4" height="14"></rect>'
        : '<path d="M8 5v14l11-7z"></path>';
      wrap.classList.toggle('playing', playing);
    }

    playBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (typeof window.playPause === 'function') {
        window.playPause();
      } else if (window.audio) {
        window.audio.paused ? window.audio.play() : window.audio.pause();
      }
    });

    volRange.addEventListener('click', function (e) { e.stopPropagation(); });
    volRange.addEventListener('input', function () {
      if (window.audio) window.audio.volume = parseFloat(volRange.value);
    });

    volIcon.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!window.audio) return;
      window.audio.muted = !window.audio.muted;
      volIcon.style.opacity = window.audio.muted ? '.4' : '1';
    });

    /* ---- SEEK sáv (csak archív módban látszik, body.slam-archive) ----
       Az ÉLŐ stream nem seekelhető, ezért a csúszka alapból rejtett;
       a SLAM_ARCHIVE.play() teszi láthatóvá. */
    var seekWrap = main.querySelector('.slamp-seek');
    var seekRange = seekWrap && seekWrap.querySelector('.slamp-seek-range');
    var seekNow = seekWrap && seekWrap.querySelector('.slamp-seek-now');
    var seekDur = seekWrap && seekWrap.querySelector('.slamp-seek-dur');
    var seekHuzza = false;
    function idoFormaz(mp) {
      if (!isFinite(mp) || mp < 0) mp = 0;
      mp = Math.round(mp);
      return Math.floor(mp / 60) + ':' + (mp % 60 < 10 ? '0' : '') + (mp % 60);
    }
    if (seekWrap && seekRange) {
      function seekSync() {
        seekWrap.hidden = !document.body.classList.contains('slam-archive');
      }
      document.addEventListener('slam:archive-state', seekSync);
      seekSync();

      seekRange.addEventListener('pointerdown', function () { seekHuzza = true; });
      seekRange.addEventListener('pointerup', function () { seekHuzza = false; });
      seekRange.addEventListener('input', function () {
        if (window.audio && isFinite(window.audio.duration) && window.audio.duration > 0) {
          seekNow.textContent = idoFormaz((Number(seekRange.value) / 1000) * window.audio.duration);
        }
      });
      seekRange.addEventListener('change', function () {
        if (window.audio && isFinite(window.audio.duration) && window.audio.duration > 0) {
          window.audio.currentTime = (Number(seekRange.value) / 1000) * window.audio.duration;
        }
        seekHuzza = false;
      });
      /* a window.audio-t a stream-motor később hozza létre —
         ugyanazzal a próbálkozós mintával kötjük, mint a bindAudio */
      function seekKapcsol() {
        if (!window.audio) return false;
        window.audio.addEventListener('timeupdate', function () {
          if (seekHuzza || seekWrap.hidden) return;
          seekNow.textContent = idoFormaz(window.audio.currentTime);
          if (isFinite(window.audio.duration) && window.audio.duration > 0) {
            seekRange.value = Math.round((window.audio.currentTime / window.audio.duration) * 1000);
          }
        });
        window.audio.addEventListener('loadedmetadata', function () {
          seekDur.textContent = idoFormaz(window.audio.duration);
        });
        return true;
      }
      if (!seekKapcsol()) {
        var seekTries = 0;
        var seekIv = setInterval(function () {
          seekTries += 1;
          if (seekKapcsol() || seekTries > 40) clearInterval(seekIv);
        }, 250);
      }
    }

    function bindAudio() {
      if (!window.audio) return false;
      window.audio.addEventListener('play', function () { setIcon(true); });
      window.audio.addEventListener('pause', function () { setIcon(false); });
      setIcon(!window.audio.paused);
      volRange.value = window.audio.volume;
      return true;
    }
    if (!bindAudio()) {
      var tries = 0;
      var iv = setInterval(function () {
        tries += 1;
        if (bindAudio() || tries > 40) clearInterval(iv);
      }, 250);
    }
  }

  ready(function () { init(0); });
})();


/* ===== slam-mono-hero.js ===== */
/* =========================================================
   SLAM — minimál, prémium hero-banner beszúrása.
   Lecseréli a régi, Svelte build-elt .hero.svelte-12521vr
   szekciót a "MONO AI"-stílusú minimál bannerre: badge, nagy
   "WE. LOVE. MUSIC." címsor dőlt kiemeléssel, alcím, két CTA
   gomb, és egy "Trusted by" stílusú sáv alul.
   A lebegő kapszula-navigáció (slam-header) ettől függetlenül
   változatlanul fent marad.
   ========================================================= */
// (function () {
//   function ready(fn) {
//     if (document.readyState !== 'loading') fn();
//     else document.addEventListener('DOMContentLoaded', fn);
//   }

//   /* ---- ide írd a saját szövegedet / linkjeidet, ha mást szeretnél ---- */
//   var BADGE_TEXT = 'Élő Adás';
//   var TITLE_PLAIN_1 = 'WE. LOVE.';
//   var TITLE_ACCENT = '';
//   var TITLE_PLAIN_2 = 'MUSIC.';
//   var SUBTITLE = 'A SLAM 7/24-ben szól: élő DJ-k, friss zenék, és egy közösség, ami egy hullámhosszon van veled.';
//   var CTA_PRIMARY_TEXT = 'Hallgasd élőben';
//   var CTA_PRIMARY_HREF = '#';
//   var CTA_SECONDARY_TEXT = 'Tovább a műsorrendhez';
//   var CTA_SECONDARY_HREF = 'programmering.html';
//   var TRUSTED_LABEL = '';
//   var TRUSTED_ITEMS = [''];

//   ready(function () {
//     var oldHero = document.querySelector('.hero');
//     if (!oldHero) return;
//     if (document.querySelector('.slam-mono-hero')) return;

//     var trustedHtml = TRUSTED_ITEMS.map(function (t) {
//       return '<span>' + t + '</span>';
//     }).join('');

//     var hero = document.createElement('div');
//     hero.className = 'slam-mono-hero';
//     hero.innerHTML =
//       '<div class="slam-mono-hero-content">' +
//         '<span class="slam-mono-hero-badge">' +
//           '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z"></path></svg>' +
//           BADGE_TEXT +
//         '</span>' +
//         '<h1 class="slam-mono-hero-title">' + TITLE_PLAIN_1 + ' <em>' + TITLE_ACCENT + '</em> ' + TITLE_PLAIN_2 + '</h1>' +
//         '<p class="slam-mono-hero-subtitle">' + SUBTITLE + '</p>' +
//         '<div class="slam-mono-hero-ctas">' +
//           '<a class="slam-mono-hero-cta primary" href="' + CTA_PRIMARY_HREF + '">' +
//             '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>' +
//             CTA_PRIMARY_TEXT +
//           '</a>' +
//           '<a class="slam-mono-hero-cta secondary" href="' + CTA_SECONDARY_HREF + '">' + CTA_SECONDARY_TEXT + '</a>' +
//         '</div>' +
//       '</div>' +
//       '<div class="slam-mono-hero-trusted">' +
//         '<span class="slam-mono-hero-trusted-label">' + TRUSTED_LABEL + '</span>' +
//         '<div class="slam-mono-hero-trusted-row">' + trustedHtml + '</div>' +
//       '</div>';

//     oldHero.replaceWith(hero);

//     /* ---- "Hallgasd élőben" gomb a meglévő stream-lejátszóhoz kötve ---- */
//     var primaryCta = hero.querySelector('.slam-mono-hero-cta.primary');
//     primaryCta.addEventListener('click', function (e) {
//       if (typeof window.playPause === 'function' || window.audio) {
//         e.preventDefault();
//         if (typeof window.playPause === 'function') {
//           window.playPause();
//         } else if (window.audio) {
//           window.audio.paused ? window.audio.play() : window.audio.pause();
//         }
//       }
//     });
//   });
// })();


/* ===== slam-live-hero.js ===== */
/* =========================================================
   SLAM — élő hero (újragondolt dizájn), vanilla JS.
   Nagy kártyás elrendezés: bal sötét panel (monogram/fotó
   + glow), jobb panel (Hackney cím, DJ, következő, play).
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }


  function toMins(t) {
    var p = t.split(':').map(Number); return p[0]*60 + p[1];
  }

  function findCurrentShow(shows) {
    var jsDay = new Date().getDay();
    var idx = jsDay === 0 ? 6 : jsDay - 1;
    var list = shows[idx] || [];
    var now = new Date();
    var nowM = now.getHours()*60 + now.getMinutes();
    for (var i=0; i<list.length; i++) {
      var s = list[i], start = toMins(s.time), end = toMins(s.end);
      if (end < start) end += 1440;
      var nowA = nowM;
      if (end > 1440 && nowM < start) nowA += 1440;
      if (nowA >= start && nowA < end) return s;
    }
    return null;
  }

  function findNextShow(shows) {
    var jsDay = new Date().getDay();
    var idx = jsDay === 0 ? 6 : jsDay - 1;
    var list = shows[idx] || [];
    var now = new Date();
    var nowM = now.getHours()*60 + now.getMinutes();
    for (var i=0; i<list.length; i++) {
      if (toMins(list[i].time) > nowM) return list[i];
    }
    return (shows[(idx+1)%7] || [])[0] || null;
  }

  function esc(str) {
    return String(str||'').replace(/[&<>"']/g, function(c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }

  ready(function () {
    var oldHero = document.querySelector('.hero, .slam-mono-hero');
    if (!oldHero) return;
    if (document.querySelector('.slam-live-hero')) return;

    var shows = window.SHOWS || FALLBACK_SHOWS;
    var current = findCurrentShow(shows);
    var next = findNextShow(shows);

    var name    = current ? current.name   : 'SLAM Non-Stop';
    var dj      = current && current.dj ? current.dj : 'SLAM Radio';
    var timeStr = current ? current.time + '–' + current.end : '';
    var photo   = current && current.photo;
    var initial = (current && current.initial) || name.charAt(0);

    /* ---- a most szóló műsor adatainak továbbadása a mini- és a
       teljes képernyős lejátszónak (slam-modern-nav.js hallgatja) ---- */
    (function broadcastNowPlaying() {
      var progressPct = null, remainMin = null;
      if (current) {
        var startM = toMins(current.time), endM = toMins(current.end);
        if (endM < startM) endM += 1440;
        var nowM = new Date().getHours() * 60 + new Date().getMinutes();
        if (endM > 1440 && nowM < startM) nowM += 1440;
        progressPct = Math.max(0, Math.min(100, ((nowM - startM) / (endM - startM)) * 100));
        remainMin = Math.max(0, Math.round(endM - nowM));
      }
      document.dispatchEvent(new CustomEvent('slam:now-playing', {
        detail: {
          current: !!current,
          name: name,
          dj: dj,
          photo: photo || null,
          initial: initial,
          progressPct: progressPct,
          remainMin: remainMin,
          next: next ? { name: next.name, dj: next.dj, time: next.time } : null
        }
      }));
    })();

    /* bal panel: fotó vagy monogram */
    var artHtml = photo
      ? '<img src="' + esc(photo) + '" alt="' + esc(dj) + '">'
      : '<div class="slam-live-monogram">' + esc(initial) + '</div>';

    /* DJ avatar monogram (első betű) */
    var djInitial = dj ? dj.charAt(0) : 'S';

    /* következő műsor */
    var nextHtml = '';
    if (next) {
      nextHtml =
        '<div class="slam-live-next-block">' +
          '<span class="slam-live-next-label">Következik</span>' +
          '<div class="slam-live-next-info">' +
            '<span class="slam-live-next-name">' + esc(next.name) + '</span>' +
            '<span class="slam-live-next-time">' +
              (next.dj ? esc(next.dj) + ' · ' : '') + esc(next.time) +
            '</span>' +
          '</div>' +
        '</div>';
    }

    var djRowHtml = dj
      ? '<div class="slam-live-dj-row">' +
          '<div class="slam-live-dj-avatar">' + esc(djInitial) + '</div>' +
          '<span class="slam-live-dj-name">' + esc(dj) + '</span>' +
        '</div>'
      : '';

    var timeHtml = timeStr
      ? '<span class="slam-live-time-pill">' + esc(timeStr) + '</span>'
      : '';

    var hero = document.createElement('div');
    hero.className = 'slam-live-hero' + (current ? '' : ' is-offline');
    hero.innerHTML =
      '<div class="slam-live-card">' +
        /* bal panel */
        '<div class="slam-live-left">' +
          '<span class="slam-live-badge">' +
            '<span class="slam-live-badge-dot"></span>' +
            (current ? 'Élőben' : 'Most szól') +
          '</span>' +
          '<div class="slam-live-art-wrap">' + artHtml + '</div>' +
        '</div>' +
        /* jobb panel */
        '<div class="slam-live-right">' +
          '<div class="slam-live-eyebrow">' +
            '<span class="slam-live-eyebrow-label">Most szól</span>' +
            timeHtml +
          '</div>' +
          '<h2 class="slam-live-show-title">' + esc(name) + '</h2>' +
          djRowHtml +
          '<div class="slam-live-sep"></div>' +
          '<div class="slam-live-track">' +
            '<span class="slam-live-track-label">Nu</span>' +
            '<div class="slam-live-track-art">' +
              '<span class="slam-live-track-art-placeholder">♪</span>' +
            '</div>' +
            '<div class="slam-live-track-info">' +
              '<span class="slam-live-track-title" id="slam-track-title">—</span>' +
              '<span class="slam-live-track-artist" id="slam-track-artist">SLAM Radio</span>' +
            '</div>' +
          '</div>' +
          '<div class="slam-live-bottom">' +
            nextHtml +
            '<div class="slam-live-actions">' +
              '<button type="button" class="slam-live-play" aria-label="Lejátszás / Szünet">' +
                '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>' +
              '</button>' +
              '<a class="slam-live-more" href="programmering.html">' +
                'Műsorrend' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"></path></svg>' +
              '</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    oldHero.replaceWith(hero);

    /* play/pause logika */
    var playBtn = hero.querySelector('.slam-live-play');
    var playIcon = playBtn.querySelector('svg');

    function setIcon(playing) {
      playIcon.innerHTML = playing
        ? '<rect x="6" y="5" width="4" height="14"></rect><rect x="14" y="5" width="4" height="14"></rect>'
        : '<path d="M8 5v14l11-7z"></path>';
      playBtn.classList.toggle('playing', playing);
    }

    playBtn.addEventListener('click', function() {
      if (typeof window.playPause === 'function') window.playPause();
      else if (window.audio) { window.audio.paused ? window.audio.play() : window.audio.pause(); }
    });

    function bindAudio() {
      if (!window.audio) return false;
      window.audio.addEventListener('play',  function() { setIcon(true); });
      window.audio.addEventListener('pause', function() { setIcon(false); });
      setIcon(!window.audio.paused);
      return true;
    }
    if (!bindAudio()) {
      var tries = 0;
      var iv = setInterval(function() { if (bindAudio() || ++tries > 20) clearInterval(iv); }, 250);
    }

    /* percenként auto-refresh sávváltásra */
    setInterval(function() {
      var fresh = findCurrentShow(shows);
      if (!fresh || !current) return;
      if (fresh.name === current.name && fresh.time === current.time) return;
      window.location.reload();
    }, 60000);
  });
})();


/* ===== slam-footer-reimagined.js ===== */
/* =========================================================
   SLAM — footer újragondolása: tartalmasabb, "teljes weboldalas"
   footer felépítése (vanilla JS).

   A statikus mentés footere csak két link-oszlopot és egy
   copyright-sort tartalmaz, miközben a build-elt CSS
   (0_b9ef364e.css) már kész, csak üresen maradt osztályokat is
   tartalmaz egy jogi-linksorhoz (.footer-legal / .link-legal-item)
   — ezeket itt töltjük fel valódi tartalommal, ahelyett hogy új,
   saját osztályokat találnánk ki rájuk (így automatikusan
   öröklik a már meglévő stílust).

   Emellett beszúr egy "signature" CTA/hírlevél-panelt a footer
   tetejére (a hero nagy, színes WE.LOVE.MUSIC-típusú tipográfiáját
   idézve), egy harmadik sitemap-oszlopot, és egy jogi linksort.

   A "vissza a tetejére" gomb NEM a footerhez van kötve — egy
   fix pozíciós, az egész oldalon (minden aloldalon, görgetési
   pozíciótól függetlenül felbukkanó) gomb, ezért a footertől
   függetlenül, a fájl elején jön létre.

   A slam-modern-nav.js UTÁN futhat le bármikor (nem függ tőle),
   de a footernek már a DOM-ban kell lennie a footer-specifikus
   résznél — ezért DOMContentLoaded után fut.
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  var prefersReducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  ready(function () {
    /* ---- globális "vissza a tetejére" gomb — minden aloldalon
       működik, görgetésre jelenik meg, nem köthető a footerhez ---- */
    if (!document.querySelector('.slam-backtotop')) {
      var backToTop = document.createElement('button');
      backToTop.type = 'button';
      backToTop.className = 'slam-backtotop';
      backToTop.setAttribute('aria-label', 'Vissza a tetejére');
      backToTop.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"></path><path d="M5 12l7-7 7 7"></path></svg>';
      document.body.appendChild(backToTop);

      backToTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      });

      var lastBackToTopState = false;
      function updateBackToTopVisibility() {
        var show = window.scrollY > 480;
        if (show !== lastBackToTopState) {
          backToTop.classList.toggle('visible', show);
          lastBackToTopState = show;
        }
      }
      window.addEventListener('scroll', updateBackToTopVisibility, { passive: true });
      updateBackToTopVisibility();
    }

    /* ---- footer-kiegészítés (CTA/hírlevél + extra oszlop + jogi linkek) ----
       FONTOS: a footer maga csak KÉSŐBB, JS-ből kerül be a DOM-ba
       (lásd a fájl végén a #slam-footer-mount-ot lecserélő kód) — ha ez
       a rész (ami DOMContentLoaded-re fut) HAMARABB lefut, mint ahogy a
       footer ténylegesen a DOM-ba kerül, a régi "if (!footer) return;"
       egyszeri próbálkozás után simán feladta, és a CTA-sáv sosem került
       be. Itt is ugyanaz az újrapróbálkozós mintát használjuk, mint a
       footer-mountolásnál: legfeljebb 30 × 200ms-enként (6 mp) újra
       megnézzük, amíg a footer meg nem jelenik. */
    function augmentFooter() {
      var footer = document.querySelector('.footer.svelte-tk8rio');
      if (!footer) return false;
      if (footer.querySelector('.slam-footer-cta')) return true; // idempotens védelem

      var footerMain = footer.querySelector('.footer-main.svelte-tk8rio');

      /* ---- 1) CTA / hírlevél panel a footer tetején ---- */
      var cta = document.createElement('div');
      cta.className = 'slam-footer-cta';
      cta.innerHTML =
        '<div class="slam-footer-cta-text">' +
          '<h2 class="slam-footer-cta-title">' +
            '<span class="blue">NE.</span> <span class="green">MARADJ.</span> <span>LE.</span>' +
          '</h2>' +
          '<p class="slam-footer-cta-subtitle">' +
            'Iratkozz fel a SLAM hírlevélre, és elsőként értesülsz az új ' +
            'műsorokról, élő eseményekről és DJ-felállásokról.' +
          '</p>' +
        '</div>' +
        '<form class="slam-footer-newsletter" novalidate>' +
          '<label class="slam-footer-newsletter-label" for="slam-footer-email">E-mail cím</label>' +
          '<div class="slam-footer-newsletter-field">' +
            '<input id="slam-footer-email" type="email" name="email" placeholder="te@email.hu" autocomplete="email" required>' +
            '<button type="submit">' +
              'Feliratkozom' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"></path><path d="M13 6l6 6-6 6"></path></svg>' +
            '</button>' +
          '</div>' +
          '<p class="slam-footer-newsletter-note" aria-live="polite"></p>' +
        '</form>';

      if (footerMain) {
        footer.insertBefore(cta, footerMain);
      } else {
        footer.insertBefore(cta, footer.firstChild);
      }

      /* ---- a feliratkozás-form kezelése ----
         MEGJEGYZÉS: itt nincs valódi hírlevél-backend, csak vizuális
         visszajelzést adunk. Cseréld le a saját hírlevél-szolgáltatód
         (pl. Mailchimp, Brevo, MailerLite) végpontjára / API-hívására. */
      var form = cta.querySelector('.slam-footer-newsletter');
      var note = form.querySelector('.slam-footer-newsletter-note');
      var emailInput = form.querySelector('input[type="email"]');

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!emailInput.value || !emailInput.checkValidity()) {
          note.textContent = 'Adj meg egy érvényes e-mail címet.';
          note.classList.remove('success');
          note.classList.add('error');
          return;
        }
        note.textContent = 'Köszönjük! Hamarosan jelentkezünk.';
        note.classList.remove('error');
        note.classList.add('success');
        form.reset();
      });

      /* ---- 2) harmadik sitemap-oszlop, a meglévő link-table
         osztályokkal (így automatikusan öröklik a meglévő stílust) ---- */
      var footerRight = footer.querySelector('.footer-right.svelte-tk8rio');
      if (footerRight) {
        var extraColumn = document.createElement('div');
        extraColumn.className = 'links-table svelte-tk8rio';
        extraColumn.innerHTML =
          '<div class="link-header svelte-tk8rio">Egyéb</div>' +
          '<a class="link-item svelte-tk8rio" href="karrier.html">Karrier</a>';
          ;
        footerRight.appendChild(extraColumn);
      }

      /* ---- 3) jogi linksor a footer alján, a build-ben már kész
         (de eddig üres) .footer-legal / .link-legal-item osztályokkal ---- */
      var footerBottom = footer.querySelector('.footer-bottom.svelte-tk8rio');
      if (footerBottom && !footerBottom.querySelector('.footer-legal')) {
        var legal = document.createElement('div');
        legal.className = 'footer-legal svelte-tk8rio';
        legal.innerHTML =
          '<a class="link-legal-item svelte-tk8rio" href="adatvedelem-aszf.html#adatvedelem">Adatvédelem</a>' +
          '<a class="link-legal-item svelte-tk8rio" href="adatvedelem-aszf.html#aszf">ÁSZF</a>' +
          '<a class="link-legal-item svelte-tk8rio" href="adatvedelem-aszf.html#sutik">Cookie-beállítások</a>';
        footerBottom.appendChild(legal);
      }
      return true;
    }

    if (!augmentFooter()) {
      var footerTries = 0;
      var footerIv = setInterval(function () {
        footerTries += 1;
        if (augmentFooter() || footerTries > 30) clearInterval(footerIv);
      }, 200);
    }
  });
})();


/* ===== slam-reorder.js ===== */
/* =========================================================
   SLAM — tartalom-átrendezési eszköztár (JS-es technikák).
   Ez a fájl a DOM-ban TÉNYLEGESEN mozgatja az elemeket
   (insertBefore / before / after), nem csak vizuálisan —
   ez a biztos megoldás akkor, ha a CSS "order" nem elég
   (pl. eltérő szülő, vagy a tabsorrendnek is követnie kell
   a vizuális sorrendet).

   A szekciókat NEM pozíció (nth-child), hanem a látható
   CÍMSZÖVEGÜK alapján azonosítja — így akkor is jól működik,
   ha a build változik és a sorrend/számuk módosul.

   A slam-modern-nav.js UTÁN töltődik be (a fejléc/dock/mini-player
   beszúrása után), hogy biztosan a végleges DOM-on dolgozzon.
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  /* ---------------------------------------------------------
     1) FŐ SZEKCIÓK SORRENDJE cím szerint
     Írd ide a kívánt sorrendet a szekciók látható
     cím-szövegével (ahogy a `<h2>`/`.title`-ben megjelenik) —
     pontos egyezés nem kell, kis/nagybetű és részleges
     egyezés is elég (pl. "műsor" megtalálja a "Műsorok"-at).
     --------------------------------------------------------- */
  var DESIRED_SECTION_ORDER = [
    'trending',   // "Trending" karuszel — legelöl
    'action',     // "Actions" — legelöl
    'műsor',      // "Műsorok"
    'dj',         // "DJ's"
    'állomás'     // "Állomások"
  ];

  /* NEM köti meg, melyik konkrét szülőben vannak a szekciók —
     bárhol megtalálja őket a dokumentumban, a tényleges közös
     szülőjük szerint csoportosítva rendezi át (úgy is működik,
     ha több, eltérő szülőjű csoport van a lapon). Ha a tartalom
     még nincs betöltve (késleltetett/CSR render), néhányszor
     újra próbálkozik. A konzolba kiírja, mit talált — ezzel
     könnyű ellenőrizni a böngésző DevTools-ában (F12 → Console),
     hogy a szelektorok illeszkednek-e. */
  function reorderSectionsByTitle(sectionSelector, titleSelector, order, attempt) {
    attempt = attempt || 0;
    var sections = Array.prototype.slice.call(
      document.querySelectorAll(sectionSelector)
    );

    if (!sections.length) {
      if (attempt < 20) {
        setTimeout(function () {
          reorderSectionsByTitle(sectionSelector, titleSelector, order, attempt + 1);
        }, 250);
      } else {
        console.warn('[slam-reorder] nem található szekció ezzel a szelektorral:', sectionSelector);
      }
      return;
    }

    var groups = [];
    sections.forEach(function (el) {
      var parent = el.parentElement;
      if (!parent) return;
      var group = groups.filter(function (g) { return g.parent === parent; })[0];
      if (!group) {
        group = { parent: parent, items: [] };
        groups.push(group);
      }
      group.items.push(el);
    });

    groups.forEach(function (group) {
      var ranked = group.items.map(function (el, i) {
        var titleEl = el.querySelector(titleSelector);
        var text = (titleEl ? titleEl.textContent : '').trim().toLowerCase();
        var r = order.length;
        for (var j = 0; j < order.length; j++) {
          if (text.indexOf(order[j].toLowerCase()) !== -1) { r = j; break; }
        }
        return { el: el, r: r, i: i, text: text };
      });

      console.log('[slam-reorder] talált szekciók (' + ranked.length + '):',
        ranked.map(function (item) { return '"' + item.text + '" -> rang ' + item.r; }));

      /* FIX: a szekciók a footer ELÉ kerüljenek, ne a szülő legvégére
         (az appendChild a footer mögé tolta őket). Horgony = az utolsó
         szekció utáni első nem-szekció elem (pl. footer). */
      var lastEl = group.items[group.items.length - 1];
      var anchor = lastEl.nextElementSibling;
      while (anchor && group.items.indexOf(anchor) !== -1) anchor = anchor.nextElementSibling;

      ranked.sort(function (a, b) { return a.r - b.r || a.i - b.i; });
      ranked.forEach(function (item) { group.parent.insertBefore(item.el, anchor); });
    });
  }

  /* ---------------------------------------------------------
     2) OLDALSÁV (cikk-lista) mozgatása mobilon a tartalom ELÉ
     --------------------------------------------------------- */
  function moveSidebarBeforeContentOnMobile() {
    var wrap = document.querySelector('.content-with-sidebar.svelte-g95ik7');
    if (!wrap) return;
    var main = wrap.querySelector('.content.svelte-g95ik7');
    var sidebar = wrap.querySelector('.sidebar.svelte-g95ik7');
    if (!main || !sidebar) return;

    function applyForViewport() {
      if (window.innerWidth <= 1200) {
        wrap.insertBefore(sidebar, main); // sidebar előre
      } else {
        wrap.insertBefore(main, sidebar); // visszaállítás desktopon
      }
    }
    applyForViewport();
    window.addEventListener('resize', applyForViewport);
  }

  /* ---------------------------------------------------------
     3) MOBIL DOKK / MENÜ LINKEK SORRENDJE
     A dokk és a lenyíló mobilmenü a slam-modern-nav.js-ben épül
     fel a NAV_LINKS tömbből — ha CSAK a sorrendet akarod
     módosítani, a legegyszerűbb ott a tömb átírása. Ha mégis
     futásidőben (ettől a fájltól) akarod átrendezni:
     --------------------------------------------------------- */
  function reorderNavLinksByHref(navSelector, linkSelector, hrefOrder) {
    var nav = document.querySelector(navSelector);
    if (!nav) return;
    var links = Array.prototype.slice.call(nav.querySelectorAll(linkSelector));
    links
      .map(function (a, i) {
        var idx = hrefOrder.indexOf(a.getAttribute('href'));
        return { el: a, r: idx === -1 ? hrefOrder.length : idx, i: i };
      })
      .sort(function (a, b) { return a.r - b.r || a.i - b.i; })
      .forEach(function (item) { nav.appendChild(item.el); });
  }

  /* ---------------------------------------------------------
     4) HERO MOZGATÁSA máshová (pl. az al-navigáció UTÁNRA)
     --------------------------------------------------------- */
  function moveHeroAfter(selector) {
    var hero = document.querySelector('.hero');
    var target = document.querySelector(selector);
    if (!hero || !target) return;
    target.insertAdjacentElement('afterend', hero);
  }

  ready(function () {
    /* --- kapcsold be / módosítsd azokat a sorokat, amikre szükséged van --- */

    reorderSectionsByTitle(
      '.section, .swimlane-module, .carousel-section, [class*="section"], [class*="swimlane"]',
      'h2, .title',
      DESIRED_SECTION_ORDER
    );

    moveSidebarBeforeContentOnMobile();

    // Példa: a "Kapcsolat" link kerüljön a dokkban előre
    // reorderNavLinksByHref('.slam-dock', 'a', [
    //   'artikelen/contact.html', 'index.html', 'ontdek.html', 'programmering.html'
    // ]);

    // Példa: a hero kerüljön az al-navigáció (subnavigation) UTÁN
    // moveHeroAfter('.subnavigation');
  });
})();


/* ===== slam-article.js ===== */
/* =========================================================
   SLAM — cikk-oldal: Spotify-embedek automatikus becsomagolása
   sorszámozott "track-row" konténerekbe (lásd slam-article.css).
   Mivel a statikus, Mirror-elt cikk-markup az iframe-eket
   közvetlenül a .prose div-be ágyazza (wrapper nélkül), ez a
   script fut le elsőként és csomagolja be őket — utána a CSS
   már csak a kész struktúrát stílusozza.
   A slam-modern-nav.js UTÁN bárhol betölthető.
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var prose = document.querySelector('.article .prose');
    if (!prose) return;
    if (prose.querySelector('.slam-track-row')) return; // idempotens védelem

    var iframes = Array.prototype.slice.call(
      prose.querySelectorAll('iframe[src*="open.spotify.com"]')
    );
    if (!iframes.length) return;

    iframes.forEach(function (iframe, i) {
      var row = document.createElement('div');
      row.className = 'slam-track-row';
      row.setAttribute('data-track-num', i + 1);
      iframe.parentNode.insertBefore(row, iframe);
      row.appendChild(iframe);
    });

    /* a régi <br> elválasztók már feleslegesek a sorközök
       miatt — eltávolítjuk a DOM-ból is, nem csak vizuálisan */
    prose.querySelectorAll('br').forEach(function (br) {
      br.remove();
    });
  });
})();


/* ===== slam-depth-background.js ===== */
/* =========================================================
   SLAM — aurora mesh-gradient háttérréteg beszúrása.
   A slam-depth-background.css ehhez az elemhez animálja a
   két konikus-gradiens "napot" és a rácsmintát.
   ========================================================= */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    if (document.querySelector('.slam-aurora')) return;
    var aurora = document.createElement('div');
    aurora.className = 'slam-aurora';
    aurora.setAttribute('aria-hidden', 'true');
    aurora.innerHTML = '<div class="slam-grid"></div>';
    document.body.insertBefore(aurora, document.body.firstChild);
  });
})();

(function () {
  'use strict';

  /* =========================================================
     SLAM — ÚJ FEJLÉC (2026-12)

     Felépítés (a beküldött referenciák szerint):
       • felül egy „lebegő" üveges pirula: logó, menüpontok
         (Kezdőlap / Blogjaink / Rádió / Toplisták / Kapcsolat),
         jobbra kör alakú kereső / fiók / menü gombok
       • a nyilas menüpontok alatt legördülő, üveges panel
         (ikon + cím + leírás, két oszlopban)
       • hamburgerre teljes képernyős kék menü: nagy tipográfiás
         lista (+/- nyitható almenükkel), MOST SZÓL kártya,
         Fiókom + kereső, közösségi ikonok; mobilon alul
         lejátszó-sáv + Fiókom/közösségi sor

     A fejléc a body legelejére, a normál folyásba kerül (mint
     eddig), így nem takarja el a tartalmat és nem kell a
     body-nak felső paddingot adni.
     ========================================================= */

  var GREEN = '#11e281';

  var ICON = {
    wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="6" height="6" rx="1.8"/><rect x="14" y="4" width="6" height="6" rx="1.8"/><rect x="4" y="14" width="6" height="6" rx="1.8"/><rect x="14" y="14" width="6" height="6" rx="1.8"/></svg>',
    person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 17l-5.2 2.8 1-5.9-4.3-4.2 5.9-.8z"/></svg>',
    headphones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13.5" width="4.5" height="7" rx="2.2"/><rect x="17" y="13.5" width="4.5" height="7" rx="2.2"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 20V11M12 20V5M19 20v-6"/></svg>',
    article: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>'
  };

  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var USER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/></svg>';
  var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var PLUS = '<svg class="snx-ic-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var MINUS = '<svg class="snx-ic-minus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7"/></svg>';
  var BARS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="10" width="2.6" height="8" rx="1.3"/><rect x="7.8" y="6" width="2.6" height="12" rx="1.3"/><rect x="12.6" y="3" width="2.6" height="15" rx="1.3"/><rect x="17.4" y="8" width="2.6" height="10" rx="1.3"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>';

  var SOCIALS = [
    { label: 'Facebook', href: 'https://www.facebook.com/slamwelovemusic', icon: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.25-1.5 1.55-1.5H17V3.6C16.7 3.55 15.7 3.5 14.6 3.5c-2.3 0-3.9 1.4-3.9 4v2.4H8v3.1h2.7V21h2.8Z"/></svg>' },
    { label: 'Instagram', href: 'https://www.instagram.com/slamwelovemusic/', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>' },
    { label: 'YouTube', href: 'https://www.youtube.com/@slamhu', icon: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.6 7.2s-.2-1.5-.8-2.1c-.8-.8-1.7-.8-2.1-.9C15.9 4 12 4 12 4s-3.9 0-6.7.2c-.4 0-1.3.1-2.1.9-.6.6-.8 2.1-.8 2.1S2.2 9 2.2 10.7v1.6c0 1.8.2 3.5.2 3.5s.2 1.5.8 2.1c.8.8 1.8.8 2.3.9 1.7.1 6.5.2 6.5.2s3.9 0 6.7-.2c.4 0 1.3-.1 2.1-.9.6-.6.8-2.1.8-2.1s.2-1.7.2-3.5v-1.6c0-1.7-.2-3.5-.2-3.5ZM9.9 14.6V8.9l5.4 2.9-5.4 2.8Z"/></svg>' }
  ];

  /* ---------------------------------------------------------
     MENÜSZERKEZET — itt szerkeszd a menüpontokat.
     • children: almenük (legördülő panel + teljes képernyős lista)
     • chips:    a teljes képernyős menüben megjelenő pirulák
                 (ha nincs, a children jelenik meg)
     --------------------------------------------------------- */
  var NAV = [
    { label: 'Kezdőlap', href: 'index.html' },
    {
      label: 'Blogjaink', children: [
        { label: 'Blog', href: 'blogs.html', desc: 'A legfrissebb cikkek és hírek', icon: 'article' },
        { label: 'Akciók', href: 'action.html', desc: 'Nyereményjátékok és események', icon: 'star' }
      ]
    },
    {
      label: 'Rádió', children: [
        { label: 'Műsorrend', href: 'musorrend.html', desc: 'Mi szól ma, és mi jön holnap', icon: 'calendar' },
        { label: 'Műsorok', href: 'musorok.html', desc: 'Minden műsorunk egy helyen', icon: 'grid' },
        { label: 'Műsorvezetők', href: 'djs.html', desc: 'Ismerd meg a DJ-ket', icon: 'person' },
        { label: 'Állomásaink', href: 'hallgatas.html', desc: 'Válassz a SLAM csatornák közül', icon: 'headphones' }
      ],
      chips: [
        { label: 'Élő adás', href: 'index.html' },
        { label: 'Műsorrend', href: 'musorrend.html' },
        { label: 'Műsorok', href: 'musorok.html' },
        { label: 'Műsorvezetők', href: 'djs.html' },
        { label: 'Akcióink', href: 'action.html' },
        { label: 'Archívum', href: 'archivum.html' },
        { label: 'Eddig szóltak', href: 'playlist.html' }
      ]
    },
    {
      label: 'Toplisták', children: [
        { label: 'Összes toplista', href: 'toplistak.html', desc: 'Minden listánk egy helyen', icon: 'chart' },
        { label: 'NON-STOP TOP 40', href: 'top40.html', desc: 'A 40 legnagyobb sláger', icon: 'star' }
      ]
    },
    { label: 'Karrier', href: 'karrier.html', top: false },
    { label: 'Kapcsolat', href: 'kapcsolat.html' }
  ];

  var CSS = `#slam-custom-header{position:relative;z-index:1150;background:var(--slam-blue,#0260f0);font-family:'Inter',var(--font-primary,sans-serif);}
#slam-custom-header *,#slam-custom-header *::before,#slam-custom-header *::after{box-sizing:border-box;}
/* A kör-dísz EGYETLEN elem: a hero .slam-sl-rings-e, ami a slider teteje fölé is
   kilóg (overflow-clip-margin), így nem két külön kör találkozik a fejléc aljánál,
   tehát illesztési hiba nem lehetséges. A fejléc ezért dísz nélküli és áttetsző:
   alatta látszik ugyanaz az egy kör. */
.snx-ringclip{display:none !important;}
#slam-custom-header.snx-with-rings{background:transparent;}
.slam-slider .slam-sl-rings{background:radial-gradient(circle closest-side,
  #2f8cf1 0 40.84%,#2374c6 40.84% 61.71%,#1e63a8 61.71% 80.63%,#1b5590 80.63% 100%);}
.snx-shell{position:relative;padding:1.2rem clamp(1.2rem,2.6vw,3.2rem) 1rem;}
.snx-bar{position:relative;display:flex;align-items:center;gap:clamp(1.2rem,1.8vw,2.8rem);
  height:clamp(5.2rem,4.45vw,7.2rem);
  padding:0 clamp(1rem,1vw,1.4rem) 0 clamp(1.5rem,1.8vw,2.4rem);
  border-radius:999px;color:#fff;overflow:hidden;
  border:1px solid rgba(255,255,255,.5);
  background:
    linear-gradient(140deg,rgba(255,255,255,.18) 0%,rgba(255,255,255,.05) 36%,rgba(255,255,255,.02) 64%,rgba(255,255,255,.12) 100%),
    linear-gradient(140deg,#3f83ee 0%,#2a6ce4 38%,#1f60dc 66%,#3678ea 100%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.9),
    inset 0 -.1rem 0 rgba(255,255,255,.3),
    inset 0 0 2.6rem rgba(255,255,255,.16),
    0 1.6rem 3.4rem -1.6rem rgba(0,22,90,.55);}
.snx-bar::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:
    radial-gradient(120% 170% at 10% -30%,rgba(255,255,255,.26) 0%,rgba(255,255,255,0) 46%),
    radial-gradient(55% 150% at 92% 135%,rgba(255,255,255,.14) 0%,rgba(255,255,255,0) 58%);}
.snx-bar>*{position:relative;z-index:1;}
/* A logomenuhoz.png körül nagy átlátszó margó van, ezért a képet egy
   pontosan a szóra méretezett, vágott dobozba tesszük (nem lóg ki a
   sávból, és nem kerül rá szűrő — az a backdrop-filter alatt csúnya
   téglalapot rajzolt nagyításnál). */
.snx-logo,.snx-ov-logo{position:relative;display:block;flex:none;overflow:hidden;
  text-decoration:none;color:#fff;line-height:1;
  width:calc(var(--lh) * 2.152 + .3rem);height:calc(var(--lh) * .3244 + .3rem);}
.snx-logo{--lh:clamp(4.4rem,4.6vw,6.6rem);}
.snx-logo-img{position:absolute;display:block;height:var(--lh);width:auto;max-width:none;
  top:calc(var(--lh) * -.3244 + .15rem);left:calc(var(--lh) * -.4127 + .15rem);}
.snx-links{display:flex;align-items:center;gap:clamp(.1rem,.25vw,.4rem);}
.snx-link{display:inline-flex;align-items:center;gap:.55rem;padding:.95rem clamp(1.1rem,1.1vw,1.6rem);border-radius:999px;
  border:1px solid transparent;background:none;cursor:pointer;text-decoration:none;color:rgba(255,255,255,.96);
  font:800 clamp(1.05rem,.98vw,1.45rem)/1 'Inter',sans-serif;letter-spacing:.045em;text-transform:uppercase;
  white-space:nowrap;text-shadow:0 1px 2px rgba(0,26,86,.28);
  transition:background-color .22s ease,border-color .22s ease,color .22s ease;}
.snx-link:hover{background:rgba(255,255,255,.16);color:#fff;}
.snx-link svg{width:1.15rem;height:1.15rem;opacity:.85;transition:transform .3s cubic-bezier(.16,1,.3,1);}
.snx-link[aria-expanded="true"]{background:rgba(255,255,255,.26);border-color:rgba(255,255,255,.62);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 .6rem 1.6rem -1rem rgba(0,20,80,.5);}
.snx-link[aria-expanded="true"] svg{transform:rotate(180deg);}
.snx-link.is-current{color:#fff;background:rgba(255,255,255,.22);border-color:rgba(255,255,255,.62);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 .6rem 1.6rem -1rem rgba(0,20,80,.45);}
#slam-custom-header .snx-right{display:flex;align-items:center;gap:clamp(.9rem,1vw,1.3rem);margin-left:auto;flex:none;}
.snx-ico{width:clamp(3.4rem,2.8vw,4.4rem);height:clamp(3.4rem,2.8vw,4.4rem);border-radius:50%;padding:0;
  display:inline-flex;align-items:center;justify-content:center;flex:none;cursor:pointer;
  border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;text-decoration:none;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 .6rem 1.4rem -1rem rgba(0,20,80,.45);
  transition:background-color .2s ease,transform .18s ease;}
.snx-ico:hover{background:rgba(255,255,255,.28);}
.snx-ico:active{transform:scale(.94);}
.snx-ico svg{width:1.75rem;height:1.75rem;}
/* a más modulok által beszúrt kereső gomb (.slam-nav-searchbtn) */
.snx-right .slam-nav-searchbtn{width:clamp(3.4rem,2.8vw,4.4rem);height:clamp(3.4rem,2.8vw,4.4rem);margin:0;padding:0;
  display:inline-flex;align-items:center;justify-content:center;flex:none;border-radius:50%;
  border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;cursor:pointer;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 .6rem 1.4rem -1rem rgba(0,20,80,.45);
  transition:background-color .2s ease,transform .18s ease;}
.snx-right .slam-nav-searchbtn span{display:none;}
.snx-right .slam-nav-searchbtn svg{width:1.75rem;height:1.75rem;flex:none;transition:none;}
.snx-right .slam-nav-searchbtn:hover{background:rgba(255,255,255,.28);}
.snx-right .slam-nav-searchbtn:active{transform:scale(.94);}
.snx-right .slam-nav-searchbtn[aria-expanded="true"]{background:#11e281;color:#06230f;border-color:rgba(255,255,255,.5);}
/* fiók gomb: a meglévő .slam-nav-account osztály marad (a fiók-overlay ezt figyeli) */
.snx-right .slam-nav-account{width:clamp(3.4rem,2.8vw,4.4rem);height:clamp(3.4rem,2.8vw,4.4rem);margin:0;padding:0;
  border-radius:50%;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;
  display:inline-flex;align-items:center;justify-content:center;gap:0;flex:none;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 .6rem 1.4rem -1rem rgba(0,20,80,.45);
  transition:background-color .2s ease,transform .18s ease;}
.snx-right .slam-nav-account:hover{background:rgba(255,255,255,.28);filter:none;}
.snx-right .slam-nav-account:active{transform:scale(.94);}
.snx-right .slam-nav-account .avatar{width:1.8rem;height:1.8rem;padding:0;background:none;border-radius:0;filter:none;display:flex;align-items:center;justify-content:center;}
.snx-right .slam-nav-account .avatar svg{display:block;width:100%;height:100%;color:#fff;}
.snx-right .slam-nav-account .label{display:none;}
.snx-burger{flex-direction:column;gap:.38rem;}
.snx-burger span{display:block;width:1.7rem;height:.18rem;border-radius:999px;background:#fff;transition:transform .3s cubic-bezier(.16,1,.3,1),opacity .2s ease;}
.snx-burger.is-open span:nth-child(1){transform:translateY(.56rem) rotate(45deg);}
.snx-burger.is-open span:nth-child(2){opacity:0;}
.snx-burger.is-open span:nth-child(3){transform:translateY(-.56rem) rotate(-45deg);}

/* ---------- legördülő panel (ugyanaz az üveganyag) ---------- */
.snx-panel{position:absolute;top:calc(100% - .2rem);left:2rem;z-index:6;
  width:min(52rem,calc(100vw - 3.2rem));padding:1rem;
  display:grid;grid-template-columns:1fr 1fr;gap:.2rem;
  border-radius:2.2rem;border:1px solid rgba(255,255,255,.48);
  background:linear-gradient(150deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,.07) 45%,rgba(255,255,255,.05) 70%,rgba(255,255,255,.13) 100%),rgba(7,44,150,.5);
  -webkit-backdrop-filter:blur(28px) saturate(190%);
  backdrop-filter:blur(28px) saturate(190%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.9),
    inset 0 -.1rem 0 rgba(255,255,255,.28),
    inset 0 0 3rem rgba(255,255,255,.14),
    0 3rem 6rem -2.4rem rgba(0,16,70,.6);
  opacity:0;visibility:hidden;transform:translateY(-1.2rem) scale(.98);transform-origin:top left;filter:blur(8px);
  transition:opacity .26s ease,transform .42s cubic-bezier(.16,1,.3,1),filter .3s ease,visibility 0s linear .42s;}
.snx-panel::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:radial-gradient(110% 150% at 8% -20%,rgba(255,255,255,.4) 0%,rgba(255,255,255,0) 52%);}
.snx-panel.is-open{opacity:1;visibility:visible;transform:none;filter:none;transition-delay:0s;}
.snx-pi{position:relative;display:flex;align-items:center;gap:1.2rem;padding:1.05rem 1.2rem;border-radius:1.6rem;
  text-decoration:none;color:#fff;text-shadow:0 1px 3px rgba(0,24,80,.3);
  transition:background-color .2s ease;}
.snx-panel.is-open .snx-pi{animation:snxPanelIn .45s cubic-bezier(.16,1,.3,1) both;}
.snx-panel.is-open .snx-pi:nth-child(2){animation-delay:.045s;}
.snx-panel.is-open .snx-pi:nth-child(3){animation-delay:.09s;}
.snx-panel.is-open .snx-pi:nth-child(4){animation-delay:.135s;}
@keyframes snxPanelIn{from{opacity:0;transform:translateY(1rem);}to{opacity:1;transform:none;}}
.snx-pi:hover,.snx-pi:focus-visible,.snx-pi.is-current{background:rgba(255,255,255,.22);}
.snx-pi.is-current{box-shadow:inset 0 0 0 1px rgba(255,255,255,.55);}
.snx-pi-ico{width:3.6rem;height:3.6rem;flex:none;border-radius:50%;
  display:flex;align-items:center;justify-content:center;
  background:rgba(255,255,255,.24);border:1px solid rgba(255,255,255,.45);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.6);}
.snx-pi-ico svg{width:1.7rem;height:1.7rem;}
.snx-pi-txt{display:flex;flex-direction:column;gap:.35rem;min-width:0;}
.snx-pi-txt strong{font:800 1.5rem/1.15 'Inter',sans-serif;letter-spacing:-.01em;}
.snx-pi-txt em{font-style:normal;font:500 1.2rem/1.35 'Inter',sans-serif;color:rgba(255,255,255,.82);}

/* ---------- teljes képernyős menü ---------- */
.snx-ov{position:fixed;inset:0;z-index:1400;display:flex;flex-direction:column;overflow-y:auto;overflow-x:hidden;
  overscroll-behavior:contain;color:#fff;
  padding:clamp(1.6rem,2.2vw,2.6rem) clamp(1.6rem,3.6vw,4.4rem) clamp(1.8rem,2.6vw,3.2rem);
  background:
    radial-gradient(95% 70% at 0% 0%,rgba(4,22,86,.9) 0%,rgba(4,22,86,0) 62%),
    radial-gradient(115% 90% at 92% 116%,rgba(17,226,129,.5) 0%,rgba(17,226,129,0) 58%),
    linear-gradient(158deg,#0a46d8 0%,#0b3fc9 45%,#0836b4 100%);
  opacity:0;visibility:hidden;transform:translateY(-2%) scale(.99);
  transition:opacity .32s ease,transform .5s cubic-bezier(.16,1,.3,1),visibility 0s linear .42s;}
.snx-ov.is-open{opacity:1;visibility:visible;transform:none;transition-delay:0s;}
.snx-ov-bg{position:absolute;inset:0;overflow:hidden;pointer-events:none;}
.snx-ov-bg::before{content:'';position:absolute;right:-16vw;bottom:-30vw;width:58vw;height:58vw;border-radius:50%;
  background:radial-gradient(circle closest-side,#31f5a2 0 30%,#1ce28c 30% 50%,#12c474 50% 68%,#0a9a5c 68% 100%);
  opacity:.6;}
.snx-ov-bg::after{content:'';position:absolute;left:-12vw;top:-26vw;width:46vw;height:46vw;border-radius:50%;
  background:radial-gradient(circle closest-side,#2079f7 0 46%,#165ccc 46% 74%,#0d3f9c 74% 100%);
  opacity:.5;}
.snx-ov-top{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:2rem;}
.snx-ov-logo{--lh:clamp(5.8rem,5.8vw,8.6rem);}
.snx-ov-close{display:inline-flex;align-items:center;gap:1rem;padding:.7rem .7rem .7rem 1.9rem;cursor:pointer;
  border-radius:999px;border:1px solid rgba(255,255,255,.42);background:rgba(255,255,255,.14);color:#fff;
  font:800 1.3rem/1 'Inter',sans-serif;letter-spacing:.06em;text-transform:uppercase;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.45);
  transition:background-color .2s ease,transform .2s ease;}
.snx-ov-close:hover{background:rgba(255,255,255,.24);}
.snx-ov-close:active{transform:scale(.97);}
.snx-ov-close-txt{white-space:nowrap;}
.snx-ov-close .x{width:3.6rem;height:3.6rem;border-radius:50%;background:#fff;color:#0b3fc9;display:flex;align-items:center;justify-content:center;}
.snx-ov-close .x svg{width:1.7rem;height:1.7rem;}
.snx-ov-body{position:relative;z-index:2;flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.58fr);
  gap:clamp(2.4rem,4.4vw,6rem);align-content:center;align-items:start;
  padding:clamp(1.6rem,3.4vh,3.4rem) 0 clamp(.8rem,1.6vh,1.6rem);}
.snx-ov-left{min-width:0;}
.snx-big{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:clamp(.1rem,.7vh,.8rem);}
.snx-item{padding:0;}
.snx-brow{display:flex;align-items:center;gap:1.4rem;}
.snx-biglink{display:inline-flex;align-items:center;gap:1.2rem;padding:0;margin:0;border:0;background:none;
  font:800 clamp(2.5rem,3.9vw,6rem)/1.05 'Inter',sans-serif;letter-spacing:-.04em;text-align:left;
  color:rgba(255,255,255,.62);text-decoration:none;cursor:pointer;transition:color .22s ease;}
.snx-item.is-current .snx-biglink,.snx-item.is-open .snx-biglink,.snx-biglink:hover,.snx-biglink:focus-visible{color:#fff;}
.snx-bdot{width:.8rem;height:.8rem;flex:none;border-radius:50%;background:#11e281;box-shadow:0 0 1.2rem rgba(17,226,129,.9);}
.snx-btoggle{flex:none;width:clamp(3.2rem,2.6vw,4.2rem);height:clamp(3.2rem,2.6vw,4.2rem);padding:0;cursor:pointer;
  border-radius:50%;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.1);color:#fff;
  display:inline-flex;align-items:center;justify-content:center;
  transition:background-color .2s ease,transform .2s ease;}
.snx-btoggle:hover{background:rgba(255,255,255,.2);}
.snx-btoggle:active{transform:scale(.94);}
.snx-btoggle svg{width:44%;height:44%;}
.snx-btoggle .snx-ic-minus{display:none;}
.snx-item.is-open .snx-btoggle .snx-ic-plus{display:none;}
.snx-item.is-open .snx-btoggle .snx-ic-minus{display:block;}
.snx-barrow{flex:none;width:clamp(3.2rem,2.6vw,4.2rem);height:clamp(3.2rem,2.6vw,4.2rem);border-radius:50%;
  display:inline-flex;align-items:center;justify-content:center;background:#11e281;color:#06230f;
  box-shadow:0 0 2rem rgba(17,226,129,.5);}
.snx-barrow svg{width:44%;height:44%;}
.snx-subs{display:flex;flex-wrap:wrap;gap:.8rem;max-height:0;overflow:hidden;opacity:0;margin:0;
  padding-left:.2rem;transition:max-height .4s cubic-bezier(.16,1,.3,1),opacity .26s ease,margin .35s ease;}
.snx-item.is-open .snx-subs{max-height:26rem;opacity:1;margin:1.1rem 0 1.4rem;}
.snx-chip{display:inline-block;padding:1.1rem 1.9rem;border-radius:999px;text-decoration:none;color:#fff;
  border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.13);
  font:600 1.3rem/1 'Inter',sans-serif;transition:background-color .2s ease,transform .18s ease;}
.snx-chip:hover{background:rgba(255,255,255,.26);transform:translateY(-2px);}
.snx-social{display:flex;align-items:center;gap:.9rem;margin-top:clamp(1.6rem,3vh,2.8rem);}
.snx-social>span{font:800 1.05rem/1 'Inter',sans-serif;letter-spacing:.16em;text-transform:uppercase;
  color:rgba(255,255,255,.75);margin-right:.5rem;}
.snx-social a{width:3.8rem;height:3.8rem;flex:none;border-radius:50%;background:#fff;color:#0b3fc9;
  display:inline-flex;align-items:center;justify-content:center;text-decoration:none;
  transition:transform .2s ease,background-color .2s ease;}
.snx-social a:hover{transform:translateY(-3px);background:#e8eff9;}
.snx-social a svg{width:1.6rem;height:1.6rem;}

/* animáció megnyitáskor: a lista pontjai egymás után úsznak be */
.snx-ov.is-open .snx-item{animation:snxListIn .55s cubic-bezier(.16,1,.3,1) both;}
.snx-ov.is-open .snx-item:nth-child(1){animation-delay:.05s;}
.snx-ov.is-open .snx-item:nth-child(2){animation-delay:.095s;}
.snx-ov.is-open .snx-item:nth-child(3){animation-delay:.14s;}
.snx-ov.is-open .snx-item:nth-child(4){animation-delay:.185s;}
.snx-ov.is-open .snx-item:nth-child(5){animation-delay:.23s;}
.snx-ov.is-open .snx-item:nth-child(6){animation-delay:.275s;}
.snx-ov.is-open .snx-ov-left>.snx-social{animation:snxListIn .5s cubic-bezier(.16,1,.3,1) .3s both;}
.snx-ov.is-open .snx-ov-right{animation:snxCardIn .6s cubic-bezier(.16,1,.3,1) .12s both;}
@keyframes snxListIn{from{opacity:0;transform:translateY(1.8rem);}to{opacity:1;transform:none;}}
@keyframes snxCardIn{from{opacity:0;transform:translateY(1.4rem) scale(.97);}to{opacity:1;transform:none;}}

/* ---------- jobb oszlop: MOST SZÓL kártya (liquid glass) ---------- */
.snx-ov-right{width:100%;max-width:34rem;justify-self:end;display:flex;flex-direction:column;gap:1.1rem;}
.snx-np{position:relative;overflow:hidden;padding:clamp(1.6rem,1.7vw,2.2rem);border-radius:2.4rem;
  border:1px solid rgba(255,255,255,.46);
  background:linear-gradient(150deg,rgba(255,255,255,.3) 0%,rgba(255,255,255,.13) 45%,rgba(255,255,255,.09) 70%,rgba(255,255,255,.2) 100%);
  -webkit-backdrop-filter:blur(24px) saturate(180%) brightness(1.06);
  backdrop-filter:blur(24px) saturate(180%) brightness(1.06);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.85),inset 0 -.1rem 0 rgba(255,255,255,.26),0 2.4rem 5rem -2.2rem rgba(0,12,60,.6);
  display:flex;flex-direction:column;gap:.9rem;}
.snx-np::before{content:'';position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(110% 140% at 6% -20%,rgba(255,255,255,.5) 0%,rgba(255,255,255,0) 55%);}
.snx-np>*{position:relative;z-index:1;}
.snx-np-lab{display:flex;align-items:center;gap:.8rem;color:#0b3fc9;
  font:800 1.08rem/1 'Inter',sans-serif;letter-spacing:.18em;text-transform:uppercase;}
.snx-np-lab svg{width:1.7rem;height:1.7rem;}
.snx-np-title{margin:.4rem 0 0;font:800 clamp(1.9rem,1.7vw,2.5rem)/1.15 'Inter',sans-serif;letter-spacing:-.02em;color:#fff;
  text-shadow:0 1px 3px rgba(0,24,80,.3);
  overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
.snx-np-artist{font:500 1.35rem/1.35 'Inter',sans-serif;color:rgba(255,255,255,.86);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.snx-np-play{display:flex;align-items:center;justify-content:space-between;gap:1.2rem;width:100%;
  margin-top:.9rem;padding:.8rem .8rem .8rem 2.1rem;border:0;border-radius:999px;cursor:pointer;
  background:linear-gradient(100deg,#33f392 0%,#11cf6e 100%);color:#04331f;
  font:900 1.35rem/1 'Inter',sans-serif;letter-spacing:.06em;text-transform:uppercase;
  box-shadow:0 1.2rem 2.6rem -1rem rgba(10,200,110,.7);
  transition:filter .2s ease,transform .18s ease;}
.snx-np-play:hover{filter:brightness(1.05);}
.snx-np-play:active{transform:scale(.985);}
.snx-np-pp{width:3.9rem;height:3.9rem;flex:none;border-radius:50%;background:#062a1a;color:#fff;
  display:flex;align-items:center;justify-content:center;}
.snx-np-pp svg{width:1.7rem;height:1.7rem;}
.snx-np-row{display:flex;align-items:center;gap:.9rem;}
.snx-np-fio{flex:1;height:4.8rem;border-radius:999px;cursor:pointer;
  border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.16);color:#fff;
  font:800 1.25rem/1 'Inter',sans-serif;letter-spacing:.06em;text-transform:uppercase;
  display:flex;align-items:center;justify-content:center;gap:.9rem;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.6);
  transition:background-color .2s ease,transform .18s ease;}
.snx-np-fio:hover{background:rgba(255,255,255,.26);}
.snx-np-fio:active{transform:scale(.98);}
.snx-np-fio svg{width:1.8rem;height:1.8rem;}
.snx-np-search{width:4.8rem;height:4.8rem;flex:none;border-radius:50%;cursor:pointer;
  border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.16);color:#fff;
  display:flex;align-items:center;justify-content:center;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.6);
  transition:background-color .2s ease,transform .18s ease;}
.snx-np-search:hover{background:rgba(255,255,255,.26);}
.snx-np-search:active{transform:scale(.94);}
.snx-np-search svg{width:1.9rem;height:1.9rem;}

/* ---------- mobil alsó sáv (csak telefonon/tableten) ---------- */
.snx-mbar{display:none;}

body.no-scroll{overflow:hidden !important;}
#slam-custom-header :focus-visible{outline:2px solid #fff;outline-offset:3px;}

@media (max-width:1200px){
  .snx-links{display:none;}
  .snx-bar{padding-left:1.8rem;}
}
@media (max-width:900px){
  .snx-ov{padding:1.6rem 1.6rem 15rem;}
  .snx-ov-body{grid-template-columns:1fr;align-items:start;padding:2.4rem 0 0;}
  .snx-ov-right{display:none;}
  .snx-ov-left>.snx-social{display:none;}
  .snx-biglink{font-size:clamp(2.4rem,7.4vw,3.8rem);}
  .snx-btoggle,.snx-barrow{width:3.6rem;height:3.6rem;}
  .snx-ov-close{padding:.8rem;border-radius:50%;background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.34);}
  .snx-ov-close-txt{display:none;}
  .snx-ov-close .x{width:4rem;height:4rem;background:transparent;color:#fff;}
  .snx-ov-close .x svg{width:2rem;height:2rem;}
  .snx-chip{padding:1.1rem 1.8rem;font-size:1.3rem;}
  .snx-social a{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.3);}
  .snx-social a:hover{background:rgba(255,255,255,.24);}

  .snx-mbar{position:fixed;z-index:3;left:1.2rem;right:1.2rem;
    bottom:calc(1.2rem + env(safe-area-inset-bottom,0px));
    display:flex;flex-direction:column;gap:1rem;
    animation:snxListIn .5s cubic-bezier(.16,1,.3,1) .2s both;}
  .snx-mnp{display:flex;align-items:center;gap:1.1rem;padding:.9rem .9rem .9rem 2.1rem;
    border-radius:999px;border:1px solid rgba(255,255,255,.42);
    background:linear-gradient(140deg,rgba(255,255,255,.28) 0%,rgba(255,255,255,.12) 50%,rgba(46,220,160,.22) 100%);
    -webkit-backdrop-filter:blur(20px) saturate(180%) brightness(1.05);
    backdrop-filter:blur(20px) saturate(180%) brightness(1.05);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 1.6rem 3rem -1.6rem rgba(0,10,50,.7);}
  .snx-mnp-txt{min-width:0;display:flex;flex-direction:column;gap:.4rem;}
  .snx-mnp-lab{font:800 1rem/1 'Inter',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#0b3fc9;}
  .snx-mnp-title{font:700 1.3rem/1.2 'Inter',sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    text-shadow:0 1px 2px rgba(0,24,80,.3);}
  .snx-mplay{margin-left:auto;width:4.8rem;height:4.8rem;flex:none;border-radius:50%;border:0;cursor:pointer;
    background:linear-gradient(140deg,#33f392,#11cf6e);color:#04331f;
    display:flex;align-items:center;justify-content:center;box-shadow:0 0 2rem rgba(17,226,129,.5);
    transition:transform .18s ease;}
  .snx-mplay:active{transform:scale(.94);}
  .snx-mplay svg{width:2.1rem;height:2.1rem;}
  .snx-mrow{display:flex;align-items:center;gap:.9rem;}
  .snx-mfio{flex:1;height:5.2rem;border-radius:999px;cursor:pointer;
    border:1px solid rgba(255,255,255,.42);background:rgba(255,255,255,.14);color:#fff;
    font:800 1.4rem/1 'Inter',sans-serif;letter-spacing:.06em;text-transform:uppercase;
    display:flex;align-items:center;justify-content:center;gap:.9rem;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.5);}
  .snx-mfio svg{width:1.9rem;height:1.9rem;}
  .snx-mrow .snx-social{margin:0;gap:.8rem;}
  .snx-mrow .snx-social>span{display:none;}
  .snx-mrow .snx-social a{width:5.2rem;height:5.2rem;}
  .snx-mrow .snx-social a svg{width:2rem;height:2rem;}
}
@media (max-width:560px){
  .snx-shell{padding:.9rem 1rem;}
  .snx-bar{height:5rem;padding:0 .8rem 0 1.5rem;gap:.8rem;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 -.1rem 0 rgba(255,255,255,.3),inset 0 0 2rem rgba(255,255,255,.14),
      0 .7rem 1.8rem -.7rem rgba(0,22,90,.45);}
  .snx-ico,.snx-right .slam-nav-searchbtn,.snx-right .slam-nav-account{width:3.6rem;height:3.6rem;}
  .snx-ico svg,.snx-right .slam-nav-searchbtn svg,.snx-right .slam-nav-account .avatar{width:1.7rem;height:1.7rem;}
  #slam-custom-header .snx-right{gap:.7rem;}
  .snx-burger span{width:1.6rem;}
}
@media (prefers-reduced-motion:reduce){
  .snx-panel,.snx-ov,.snx-subs,.snx-link,.snx-ico,.snx-pi,.snx-item,.snx-chip{transition:none !important;animation:none !important;}
}
`;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fileOf(url) {
    var path = String(url || '').split('#')[0].split('?')[0];
    var name = path.split('/').filter(Boolean).pop() || '';
    return (name || 'index.html').toLowerCase();
  }

  var currentFile = (function () {
    var f = fileOf(window.location.pathname);
    if (f.indexOf('.') === -1) f += '.html';
    return f;
  })();

  function itemContains(it, file) {
    if (it.href && fileOf(it.href) === file) return true;
    if (!it.children) return false;
    return it.children.some(function (c) { return fileOf(c.href) === file; });
  }

  function isCurrent(item) {
    if (item.href) return fileOf(item.href) === currentFile;
    return !!(item.children && item.children.some(function (c) { return fileOf(c.href) === currentFile; }));
  }

  function socialsHtml(cls) {
    return '<div class="snx-social' + (cls ? ' ' + cls : '') + '">' +
      '<span>Kövess minket</span>' +
      SOCIALS.map(function (s) {
        return '<a href="' + s.href + '" aria-label="' + esc(s.label) + '" target="_blank" rel="noopener">' + s.icon + '</a>';
      }).join('') +
      '</div>';
  }

  function linksHtml() {
    return NAV.map(function (it, i) {
      if (it.top === false) return ''; // csak a teljes képernyős menüben szerepel
      if (it.children) {
        return '<button type="button" class="snx-link snx-has" data-panel="' + i + '"' +
          ' aria-expanded="false" aria-controls="snx-panel-' + i + '"><span>' + esc(it.label) + '</span>' + CHEV + '</button>';
      }
      return '<a class="snx-link" href="' + esc(it.href) + '">' + esc(it.label) + '</a>';
    }).join('');
  }

  function panelsHtml() {
    return NAV.map(function (it, i) {
      if (!it.children) return '';
      return '<div class="snx-panel" id="snx-panel-' + i + '" data-panel-for="' + i + '">' +
        it.children.map(function (c) {
          return '<a class="snx-pi" href="' + esc(c.href) + '">' +
            '<span class="snx-pi-ico">' + (ICON[c.icon] || ICON.article) + '</span>' +
            '<span class="snx-pi-txt"><strong>' + esc(c.label) + '</strong><em>' + esc(c.desc || '') + '</em></span>' +
            '</a>';
        }).join('') +
        '</div>';
    }).join('');
  }

  function bigListHtml() {
    return NAV.map(function (it, i) {
      var cur = isCurrent(it);
      var out = '<li class="snx-item' + (cur ? ' is-current' : '') + '" data-item="' + i + '">' +
        '<div class="snx-brow">';

      if (it.children) {
        out += '<button type="button" class="snx-biglink" data-sub="' + i + '" aria-expanded="false">' +
          esc(it.label) + '</button>' +
          '<button type="button" class="snx-btoggle" data-sub="' + i + '" aria-label="' + esc(it.label) + ' almenü" aria-expanded="false">' +
          PLUS + MINUS + '</button>';
      } else {
        out += '<a class="snx-biglink" href="' + esc(it.href) + '">' + esc(it.label) +
          (cur ? '<span class="snx-bdot" aria-hidden="true"></span>' : '') + '</a>' +
          (cur ? '<span class="snx-barrow" aria-hidden="true">' + ARROW + '</span>' : '');
      }

      out += '</div>';

      if (it.children) {
        var chips = it.chips || it.children;
        out += '<div class="snx-subs">' + chips.map(function (c) {
          return '<a class="snx-chip" href="' + esc(c.href) + '">' + esc(c.label) + '</a>';
        }).join('') + '</div>';
      }

      return out + '</li>';
    }).join('');
  }

  var LOGO_IMG = '<img class="snx-logo-img" src="img/01/logomenuhoz.png" alt="SLAM" aria-hidden="true">';

  var HTML =
    '<div class="snx-ringclip" aria-hidden="true"><span class="snx-rings"></span></div>' +
    '<div class="snx-shell">' +
      '<nav class="snx-bar" aria-label="Főmenü">' +
        '<a class="snx-logo" href="index.html" aria-label="SLAM — főoldal">' + LOGO_IMG + '</a>' +
        '<div class="snx-links">' + linksHtml() + '</div>' +
        '<div class="snx-right slam-nav-right">' +
          '<a class="snx-ico slam-nav-account" href="#" aria-label="Fiókom">' +
            '<span class="avatar">' + USER + '</span><span class="label">Fiókom</span>' +
          '</a>' +
          '<button type="button" class="snx-ico snx-burger" id="scBurgerBtn" aria-label="Menü"' +
            ' aria-expanded="false" aria-controls="scDrawer"><span></span><span></span><span></span></button>' +
        '</div>' +
      '</nav>' +
      panelsHtml() +
    '</div>' +
    '<div class="snx-ov" id="scDrawer" role="dialog" aria-modal="true" aria-label="Menü" aria-hidden="true">' +
      '<div class="snx-ov-bg" aria-hidden="true"></div>' +
      '<div class="snx-ov-top">' +
        '<a class="snx-ov-logo" href="index.html" aria-label="SLAM — főoldal">' + LOGO_IMG + '</a>' +
        '<button type="button" class="snx-ov-close" id="scDrawerClose" aria-label="Bezárás">' +
          '<span class="snx-ov-close-txt">Bezár</span><span class="x">' + CLOSE + '</span>' +
        '</button>' +
      '</div>' +
      '<div class="snx-ov-body">' +
        '<div class="snx-ov-left">' +
          '<ul class="snx-big">' + bigListHtml() + '</ul>' +
          socialsHtml() +
        '</div>' +
        '<div class="snx-ov-right">' +
          '<div class="snx-np">' +
            '<div class="snx-np-lab">' + BARS + 'Most szól</div>' +
            '<div class="snx-np-title" id="snx-np-title">Zene címe</div>' +
            '<div class="snx-np-artist" id="snx-np-artist">Zene előadója</div>' +
            '<button type="button" class="snx-np-play" data-snx-play aria-label="Élő adás indítása">' +
              '<span>Élő adás</span>' +
              '<span class="snx-np-pp" data-snx-play-ico>' + PLAY + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="snx-np-row">' +
            '<button type="button" class="snx-np-fio" aria-label="Fiókom">' + USER + '<span>Fiókom</span></button>' +
            '<button type="button" class="snx-np-search" data-snx-search aria-label="Keresés">' + SEARCH + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="snx-mbar">' +
        '<div class="snx-mnp">' +
          '<div class="snx-mnp-txt">' +
            '<span class="snx-mnp-lab">Most szól</span>' +
            '<span class="snx-mnp-title" id="snx-mnp-title">Zene címe · Zene előadója</span>' +
          '</div>' +
          '<button type="button" class="snx-mplay" data-snx-play aria-label="Lejátszás" data-snx-play-ico>' + PLAY + '</button>' +
        '</div>' +
        '<div class="snx-mrow">' +
          '<button type="button" class="snx-mfio" aria-label="Fiókom">' + USER + '<span>Fiókom</span></button>' +
          socialsHtml() +
        '</div>' +
      '</div>' +
    '</div>';

  /* ---------------- legördülő panelek ---------------- */
  function wirePanels(wrap) {
    var shell = wrap.querySelector('.snx-shell');
    if (!shell) return;
    var panels = wrap.querySelectorAll('.snx-panel');
    var btns = wrap.querySelectorAll('.snx-link[data-panel]');

    function closeAll(except) {
      Array.prototype.forEach.call(panels, function (p) {
        if (p !== except) p.classList.remove('is-open');
      });
      Array.prototype.forEach.call(btns, function (b) {
        var target = wrap.querySelector('#snx-panel-' + b.getAttribute('data-panel'));
        if (target !== except) b.setAttribute('aria-expanded', 'false');
      });
    }

    function open(btn) {
      var panel = wrap.querySelector('#snx-panel-' + btn.getAttribute('data-panel'));
      if (!panel) return;
      closeAll(panel);
      panel.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');

      var sr = shell.getBoundingClientRect();
      var br = btn.getBoundingClientRect();
      var w = panel.offsetWidth || 0;
      var left = Math.max(12, Math.min(br.left - sr.left, sr.width - w - 12));
      panel.style.left = left + 'px';
    }

    Array.prototype.forEach.call(btns, function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var panel = wrap.querySelector('#snx-panel-' + btn.getAttribute('data-panel'));
        if (btn.getAttribute('aria-expanded') === 'true' && panel && panel.classList.contains('is-open')) {
          closeAll(null);
        } else {
          open(btn);
        }
      });

      btn.addEventListener('mouseenter', function () {
        if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) open(btn);
      });

      btn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          open(btn);
          var first = wrap.querySelector('#snx-panel-' + btn.getAttribute('data-panel') + ' .snx-pi');
          if (first) first.focus();
        }
      });
    });

    shell.addEventListener('mouseleave', function () { closeAll(null); });
    document.addEventListener('click', function (e) {
      if (!shell.contains(e.target)) closeAll(null);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAll(null);
    });
  }

  /* ---------------- teljes képernyős menü ---------------- */
  function wireOverlay(wrap) {
    var ov = wrap.querySelector('#scDrawer');
    var burger = wrap.querySelector('#scBurgerBtn');
    var closeBtn = wrap.querySelector('#scDrawerClose');
    if (!ov || !burger) return;

    function setSub(key, on) {
      var li = ov.querySelector('[data-item="' + key + '"]');
      if (!li) return;
      li.classList.toggle('is-open', on);
      Array.prototype.forEach.call(li.querySelectorAll('[data-sub]'), function (b) {
        b.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
    }

    function open() {
      ov.classList.add('is-open');
      ov.setAttribute('aria-hidden', 'false');
      burger.classList.add('is-open');
      burger.setAttribute('aria-expanded', 'true');
      document.body.classList.add('no-scroll');
    }

    function close() {
      ov.classList.remove('is-open');
      ov.setAttribute('aria-hidden', 'true');
      burger.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('no-scroll');
    }

    burger.addEventListener('click', function () {
      if (ov.classList.contains('is-open')) close(); else open();
    });
    if (closeBtn) closeBtn.addEventListener('click', close);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ov.classList.contains('is-open')) close();
    });

    /* +/- almenük: egyszerre csak egy szekció lehet nyitva */
    ov.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-sub]') : null;
      if (t) {
        var key = t.getAttribute('data-sub');
        var li = ov.querySelector('[data-item="' + key + '"]');
        var willOpen = li && !li.classList.contains('is-open');
        Array.prototype.forEach.call(ov.querySelectorAll('.snx-item.is-open'), function (el) {
          if (el !== li) setSub(el.getAttribute('data-item'), false);
        });
        setSub(key, !!willOpen);
        return;
      }

      if (e.target.closest && e.target.closest('[data-snx-search]')) {
        var sb = wrap.querySelector('.slam-nav-searchbtn');
        close();
        if (sb) sb.click();
        return;
      }

      /* navigáció: a menü bezárul, a Fiókom gombra a fiók-overlay nyílik */
      var a = e.target.closest ? e.target.closest('a.snx-chip, a.snx-biglink, a.snx-ov-logo') : null;
      if (a) close();
      var fio = e.target.closest ? e.target.closest('[aria-label="Fiókom"]') : null;
      if (fio && ov.contains(fio)) close();
    });

    /* az aktuális oldal szekciója nyitva indul */
    Array.prototype.forEach.call(ov.querySelectorAll('.snx-item.is-current'), function (li) {
      if (li.querySelector('[data-sub]')) setSub(li.getAttribute('data-item'), true);
    });
  }

  /* ---------------- aktív menüpont ---------------- */
  function markCurrent(wrap) {
    Array.prototype.forEach.call(wrap.querySelectorAll('.snx-link'), function (a) {
      var href = a.getAttribute('href');
      if (href && fileOf(href) === currentFile) a.classList.add('is-current');
    });
    Array.prototype.forEach.call(wrap.querySelectorAll('.snx-pi'), function (a) {
      var href = a.getAttribute('href');
      if (href && fileOf(href) === currentFile) a.classList.add('is-current');
    });
    /* a nyilas menüpontok csak akkor kapnak aktív-jelzést, ha az oldal
       nincs közvetlenül a felső listában (pl. djs.html -> Műsorvezetők) */
    var direct = wrap.querySelector('.snx-link.is-current');
    if (direct) return;
    Array.prototype.forEach.call(wrap.querySelectorAll('.snx-link[data-panel]'), function (b) {
      var idx = Number(b.getAttribute('data-panel'));
      var it = NAV[idx];
      if (it && itemContains(it, currentFile)) b.classList.add('is-current');
    });
  }

  /* ---------------- MOST SZÓL ---------------- */
  function wireNowPlaying(wrap) {
    var titleEl = wrap.querySelector('#snx-np-title');
    var artistEl = wrap.querySelector('#snx-np-artist');
    var mEl = wrap.querySelector('#snx-mnp-title');

    function apply(t) {
      if (!t) return;
      var title = t.title || '';
      var artist = t.artist || '';
      if (title && titleEl) titleEl.textContent = title;
      if (artist && artistEl) artistEl.textContent = artist;
      if (mEl) {
        var parts = [title || 'Zene címe', artist].filter(Boolean);
        mEl.textContent = parts.join(' · ');
      }
    }

    document.addEventListener('slam:track', function (e) { apply(e.detail); });
    if (window.SLAM_TRACK) apply(window.SLAM_TRACK);

    function setPlaying(on) {
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-snx-play-ico]'), function (el) {
        el.innerHTML = on ? PAUSE : PLAY;
      });
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-snx-play]'), function (b) {
        b.classList.toggle('is-playing', on);
        if (b.classList.contains('snx-mplay')) b.setAttribute('aria-label', on ? 'Szünet' : 'Lejátszás');
      });
    }

    function togglePlay() {
      if (typeof window.playPause === 'function') { window.playPause(); return; }
      if (window.audio) {
        if (window.audio.paused) window.audio.play(); else window.audio.pause();
      }
    }

    Array.prototype.forEach.call(wrap.querySelectorAll('[data-snx-play]'), function (b) {
      b.addEventListener('click', togglePlay);
    });

    function bindAudio() {
      if (!window.audio) return false;
      window.audio.addEventListener('play', function () { setPlaying(true); });
      window.audio.addEventListener('pause', function () { setPlaying(false); });
      setPlaying(!window.audio.paused);
      return true;
    }
    if (!bindAudio()) {
      var tries = 0;
      var iv = setInterval(function () { if (bindAudio() || ++tries > 20) clearInterval(iv); }, 300);
    }
  }

  /* ---------------- beszúrás ---------------- */
  function inject() {
    if (document.getElementById('slam-custom-header')) return; // ne szúrja be kétszer

    if (!document.querySelector('link[href*="family=Inter"]')) {
      var font = document.createElement('link');
      font.rel = 'stylesheet';
      font.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap';
      document.head.appendChild(font);
    }

    var style = document.createElement('style');
    style.id = 'slam-custom-header-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var wrap = document.createElement('div');
    wrap.id = 'slam-custom-header';
    wrap.innerHTML = HTML;
    /* ahol a hero saját koncentrikus gyűrű-díszt rajzol (főoldal), ott a fejléc
       alá is átnyúlik ugyanaz a kör, így nem szakad meg a minta */
    if (document.querySelector('.slam-sl-rings')) wrap.classList.add('snx-with-rings');

    /* a body legelejére, a Svelte-app DOM-fáján KÍVÜLRE kerül, hogy az
       app újrarenderelése ne tudja eltávolítani */
    document.body.insertBefore(wrap, document.body.firstChild);

    wirePanels(wrap);
    wireOverlay(wrap);
    markCurrent(wrap);
    wireNowPlaying(wrap);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }

})();

/* =========================================================
   SLAM — TELJES KÉPERNYŐS LEJÁTSZÓ: ÚJ BŐR (skin)

   A slam-all.js-ben lévő .slam-full-player panelt öltözteti át
   a referencia-képek alapján:

     - az eredeti kék player-bg.png HÁTTÉR MARAD (ezt nem
       vesszük ki, csak a felette lévő elemeket öltöztetjük)
     - a teljes tartalom (borító + szöveg + hangerő + gombsor +
       alsó két kör gomb) EGYBEN, kompaktan van középre igazítva,
       nincs nagy üres hely a hangerő-sáv és a Playlist/Play/Nézd
       élőben sor között
     - nagy, négyzetes borító lágy árnyékkal, középen
     - nagy zöld kör play-gomb alul
     - fent két szürke kör gomb, ÁTHELYEZVE alulra: bezárás
       (chevron) és Alvásidő (hold ikon) — az Alvásidő gombot
       ez a script teszi be, a megosztás gomb mellé; kattintásra
       egy kis felugró panelt nyit (15 / 30 / 45 / 60 perc /
       kikapcsolva), a kiválasztott idő lejártakor megállítja
       a lejátszást
     - a badge ("ÉLŐ ADÁS"), a haladás-sáv, a "Következik" sor
       és a Playlist / Nézd élőben gombok EL VANNAK REJTVE, hogy
       a felület a referenciának megfelelően letisztult legyen
       (csak borító + cím/alcím + hangerő + play gomb marad)

   A DOM-ot csak az Alvásidő gombbal és a hozzá tartozó panellel
   egészíti ki. Az audio motorhoz csak a lejátszás megállításához
   nyúl az időzítő lejártakor (window.playPause / window.audio).

   Beillesztés az index.html-be, a slam-all.js UTÁN:

       <script src="_app/immutable/entry/slam-all.js"></script>
       <script src="slam-full-player-skin.js"></script>

   FONTOS: a korábbi slam-player-cover.js-t vedd ki, mert az
   elrejti az alsó mini sávot és egy másik lejátszót rajzol.
   ========================================================= */
(function () {
  'use strict';

  var CSS = [
    /* ---------- színek ----------
       a háttér (player-bg.png) MARAD, ezért a szöveg és a vezérlők
       világos színt kapnak, függetlenül a sötét/világos kapcsolótól */
    ':root{',
    '  --slamf-ink:#ffffff;',
    '  --slamf-muted:rgba(255,255,255,.62);',
    '  --slamf-line:rgba(255,255,255,.22);',
    '  --slamf-round:rgba(30,36,50,.55);',
    '  --slamf-green:#23d05f;',
    '  --slamf-green-ink:#06230f;',
    '  --slamf-art-shadow:0 4rem 8rem -3rem rgba(3,8,25,.55);',
    '}',

    /* ---------- panel: az eredeti player-bg.png HÁTTÉR MARAD,
       csak a benne lévő elemeket öltöztetjük át ---------- */
    '.slam-full-player{',
    '  padding:calc(2rem + env(safe-area-inset-top,0px)) 2.4rem calc(3.2rem + env(safe-area-inset-bottom,0px)) !important;',
    '  justify-content:center !important;',
    '}',
    '.slam-full-ambient{display:none !important;}',
    '.slam-full-handle{display:none !important;}',
    /* a borító+szöveg+gombok blokk ne nyúljon szét a teljes
       magasságra — csak annyi helyet foglaljon, amennyi kell,
       hogy a fenti gombsor és a Playlist/Play/Nézd élőben sor
       között ne maradjon nagy üres tér */
    '.slam-full-columns,',
    '.slam-full-body{',
    '  flex:0 0 auto !important;',
    '}',

    /* ---------- felesleges elemek elrejtése: a megosztás gombot
       elrejtjük, a Playlist / Nézd élőben gombok viszont MOST
       LÁTHATÓK (2. referenciakép szerint) ---------- */
    '.slam-full-badge,',
    '.slam-full-progress,',
    '.slam-full-next,',
    '.slam-full-share,',
    '.slam-full-schedule{',
    '  display:none !important;',
    '}',

    /* ---------- alsó gombsor: Playlist — Play — Nézd élőben,
       egyenletesen szétosztva, a Playlist/Live gombok ikon+felirat
       formában ---------- */
    '.slam-full-actions{',
    '  display:flex !important;',
    '  align-items:center !important;',
    '  justify-content:space-between !important;',
    '  gap:2rem !important;',
    '  width:100% !important;',
    '  max-width:38rem !important;',
    '  margin-top:2.2rem !important;',
    '  padding-top:0 !important;',
    '}',
    '.slam-full-actions [data-action]{',
    '  display:flex !important;',
    '  flex-direction:column;',
    '  align-items:center;',
    '  gap:.6rem;',
    '  background:none !important;',
    '  border:none !important;',
    '  color:var(--slamf-muted) !important;',
    '  font:800 1.05rem/1 var(--font-primary,sans-serif);',
    '  letter-spacing:.05em;',
    '  text-transform:uppercase;',
    '  cursor:pointer;',
    '  transition:color .18s ease,transform .18s ease;',
    '}',
    '.slam-full-actions [data-action]:hover{color:var(--slamf-ink) !important;transform:translateY(-2px);}',
    '.slam-full-actions [data-action] svg{',
    '  width:2.4rem;height:2.4rem;',
    '  stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;',
    '}',

    /* ---------- fejléc: két szürke kör gomb — ÁTHELYEZVE a panel
       ALJÁRA (a 2. referenciakép szerint a bezárás/chevron és az
       Alvásidő gomb alul, középen van, a megosztás gomb rejtve) ---------- */
    '.slam-full-topbar{',
    '  max-width:none !important;',
    '  margin:2.2rem 0 0 !important;',
    '  justify-content:center !important;',
    '  gap:1.2rem !important;',
    '  order:99;',
    '}',
    '.slam-full-close,.slam-full-share,.slam-full-sleep{',
    '  width:4.6rem !important;height:4.6rem !important;',
    '  border:none !important;',
    '  border-radius:50% !important;',
    '  background:var(--slamf-round) !important;',
    '  color:#fff !important;',
    '  display:flex;align-items:center;justify-content:center;',
    '  cursor:pointer;',
    '  transition:transform .18s ease,filter .18s ease,background .18s ease;',
    '}',
    '.slam-full-close:hover,.slam-full-share:hover,.slam-full-sleep:hover{filter:brightness(1.12);transform:scale(1.05);}',
    '.slam-full-close:active,.slam-full-share:active,.slam-full-sleep:active{transform:scale(.93);}',
    '.slam-full-close svg,.slam-full-share svg,.slam-full-sleep svg{',
    '  width:2.2rem;height:2.2rem;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;',
    '}',
    '.slam-full-sleep.active{background:rgba(35,208,95,.32) !important;}',
    '.slam-full-sleep{position:relative;}',
    '.slam-full-sleep-badge{',
    '  position:absolute;top:-.2rem;right:-.2rem;z-index:2;',
    '  min-width:1.7rem;height:1.7rem;padding:0 .3rem;',
    '  border-radius:1rem;background:var(--slamf-green);color:#06230f;',
    '  font:800 .76rem/1.7rem var(--font-primary,sans-serif);text-align:center;',
    '  box-shadow:0 2px 6px rgba(0,0,0,.4);',
    '}',
    '.slam-full-topbar-right{position:relative;display:flex;align-items:center;gap:1rem;}',

    /* ---------- Alvásidő: külön, teljes képernyős nézet a hold
       gombra kattintva — cím + leírás, nagy kör alakú kijelző,
       húzható/kattintható perc-vonalzó és egy nagy indító gomb ---------- */
    '.slam-sleep-backdrop{',
    '  position:fixed;inset:0;z-index:259;',
    '  background:rgba(3,5,14,.6);opacity:0;pointer-events:none;',
    '  transition:opacity .3s ease;',
    '}',
    '.slam-sleep-backdrop.open{opacity:1;pointer-events:auto;}',
    '.slam-sleep-view{',
    '  position:fixed;inset:0;z-index:260;',
    '  display:flex;flex-direction:column;align-items:center;justify-content:center;',
    '  padding:calc(2.2rem + env(safe-area-inset-top,0px)) 2.4rem calc(2.8rem + env(safe-area-inset-bottom,0px));',
    '  background-color:#0a1f5c;',
    '  background-image:',
    '    radial-gradient(120% 85% at 50% -12%,rgba(60,120,255,.55) 0%,rgba(20,60,180,0) 60%),',
    '    radial-gradient(140% 110% at 8% 108%,rgba(15,45,150,.9) 0%,rgba(10,25,90,0) 55%),',
    '    linear-gradient(160deg,#123a9e 0%,#0a1f5c 55%,#050e30 100%);',
    '  color:#fff;overflow-y:auto;text-align:center;',
    '  transform:translateY(100%);',
    '  transition:transform .38s cubic-bezier(.32,.9,.35,1);',
    '  pointer-events:none;',
    '}',
    '.slam-sleep-view.open{transform:translateY(0);pointer-events:auto;}',
    '.slam-sleep-close{',
    '  align-self:center;flex-shrink:0;',
    '  width:4.6rem;height:4.6rem;margin-bottom:1.2rem;',
    '  border:none;border-radius:50%;background:var(--slamf-round);color:#fff;',
    '  display:flex;align-items:center;justify-content:center;cursor:pointer;',
    '  transition:transform .15s ease,filter .15s ease;',
    '}',
    '.slam-sleep-close:hover{filter:brightness(1.12);}',
    '.slam-sleep-close:active{transform:scale(.92);}',
    '.slam-sleep-close svg{width:2rem;height:2rem;stroke:currentColor;fill:none;stroke-width:2;}',
    '.slam-sleep-title{',
    '  margin:0;font:900 2.6rem/1.2 var(--font-primary,sans-serif);',
    '  letter-spacing:.01em;text-transform:uppercase;',
    '}',
    '.slam-sleep-desc{',
    '  max-width:38rem;margin:1rem auto 0;color:var(--slamf-muted);',
    '  font:600 1.2rem/1.55 var(--font-primary,sans-serif);',
    '}',
    '.slam-sleep-clock{',
    '  position:relative;flex-shrink:0;',
    '  width:min(26rem,64vw);aspect-ratio:1/1;margin:3rem auto 3.2rem;',
    '  border-radius:50%;',
    '  box-shadow:0 0 3.2rem rgba(35,208,95,.35);',
    '  display:flex;align-items:center;justify-content:center;',
    '  transition:box-shadow .3s ease;',
    '}',
    '.slam-sleep-view.is-running .slam-sleep-clock{box-shadow:0 0 3.2rem rgba(46,139,255,.35);}',
    '.slam-sleep-clock svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);}',
    '.slam-sleep-clock .track{fill:none;stroke:rgba(255,255,255,.14);stroke-width:4.5;}',
    '.slam-sleep-clock .ring{',
    '  fill:none;stroke:var(--slamf-green);stroke-width:4.5;stroke-linecap:round;',
    '  transition:stroke-dashoffset .4s ease,stroke .25s ease;',
    '}',
    '.slam-sleep-view.is-running .slam-sleep-clock .ring{stroke:#2e8bff;}',
    '.slam-sleep-time{font:900 4rem/1 var(--font-primary,sans-serif);letter-spacing:.01em;}',
    '.slam-sleep-bottom{',
    '  width:100%;max-width:40rem;margin-top:2.2rem;',
    '  display:flex;flex-direction:column;align-items:center;gap:2.6rem;',
    '}',
    '.slam-sleep-ruler-wrap{width:100%;position:relative;padding-top:2.8rem;}',
    '.slam-sleep-ruler-label{',
    '  position:absolute;top:0;left:0;transform:translateX(-50%);',
    '  font:800 1.25rem/1.2 var(--font-primary,sans-serif);color:var(--slamf-green);',
    '  white-space:nowrap;transition:left .15s ease;',
    '}',
    '.slam-sleep-ruler{',
    '  position:relative;display:flex;align-items:flex-end;justify-content:space-between;',
    '  height:3.4rem;padding:0 .2rem;touch-action:pan-y;cursor:pointer;',
    '}',
    '.slam-sleep-tick{',
    '  position:relative;flex:1 1 0;height:100%;',
    '  display:flex;align-items:flex-end;justify-content:center;',
    '  background:none;border:none;padding:0;cursor:pointer;',
    '}',
    '.slam-sleep-tick::before{',
    '  content:"";display:block;width:3px;height:1.4rem;border-radius:2px;',
    '  background:rgba(255,255,255,.3);transition:height .15s ease,background .15s ease;',
    '}',
    '.slam-sleep-tick.selected::before{height:2.3rem;background:var(--slamf-green);box-shadow:0 0 .8rem rgba(35,208,95,.7);}',
    '.slam-sleep-tick-num{',
    '  position:absolute;top:calc(100% + .7rem);left:50%;transform:translateX(-50%);',
    '  font:700 .92rem/1 var(--font-primary,sans-serif);color:var(--slamf-muted);white-space:nowrap;',
    '}',
    '.slam-sleep-cta{',
    '  width:100%;padding:1.6rem 1.8rem;border:none;border-radius:1.8rem;',
    '  background:var(--slamf-green);color:#06230f;',
    '  font:800 1.25rem/1 var(--font-primary,sans-serif);letter-spacing:.04em;text-transform:uppercase;',
    '  cursor:pointer;box-shadow:0 1.4rem 3rem -1rem rgba(35,208,95,.6);',
    '  transition:transform .15s ease,background .18s ease,box-shadow .18s ease;',
    '}',
    '.slam-sleep-cta:hover{transform:translateY(-2px);}',
    '.slam-sleep-cta:active{transform:scale(.98);}',
    '.slam-sleep-view.is-running .slam-sleep-cta{',
    '  background:rgba(255,255,255,.1);color:#fff;',
    '  box-shadow:none;border:1px solid rgba(255,255,255,.18);',
    '}',
    '.slam-sleep-view.is-running .slam-sleep-ruler-wrap{opacity:.35;filter:grayscale(.4);pointer-events:none;}',

    /* ---------- borító ---------- */
    '.slam-full-art{',
    '  width:min(42rem,78vw) !important;',
    '  margin:1.2rem 0 2.8rem !important;',
    '  border:none !important;',
    '  border-radius:2rem !important;',
    '  background:#0b1220 !important;',
    '  backdrop-filter:none !important;-webkit-backdrop-filter:none !important;',
    '  box-shadow:var(--slamf-art-shadow) !important;',
    '}',
    '.slam-full-player.playing .slam-full-art{animation:none !important;box-shadow:var(--slamf-art-shadow) !important;}',
    '.slam-full-logo{max-width:52%;opacity:.95;}',
    '.slam-full-watermark{',
    '  position:absolute;top:1.4rem;right:1.4rem;z-index:2;',
    '  width:2.8rem;height:auto;opacity:.9;',
    '  filter:drop-shadow(0 2px 8px rgba(0,0,0,.45));',
    '}',

    /* ---------- szöveg ---------- */
    '.slam-full-meta{align-items:center;text-align:center;gap:.4rem !important;}',
    '.slam-full-track{color:var(--slamf-ink) !important;letter-spacing:-.01em !important;}',
    '.slam-full-artist{color:var(--slamf-muted) !important;}',

    /* ---------- hangerő ---------- */
    '.slam-full-volume{max-width:34rem;}',
    '.slam-full-vol-icon{color:var(--slamf-muted) !important;opacity:.6;transition:opacity .18s ease,color .18s ease;}',
    '.slam-full-vol-icon:hover{color:var(--slamf-ink) !important;}',
    '.slam-full-vol-icon--max{pointer-events:none;cursor:default;opacity:1;}',
    '.slam-full-vol-range{',
    '  --slamf-vol-fill:100%;',
    '  background:linear-gradient(to right,var(--slamf-ink) 0%,var(--slamf-ink) var(--slamf-vol-fill),var(--slamf-line) var(--slamf-vol-fill),var(--slamf-line) 100%) !important;',
    '}',
    '.slam-full-vol-range::-webkit-slider-thumb{background:var(--slamf-ink) !important;border:none !important;box-shadow:0 0 0 4px rgba(255,255,255,.18) !important;}',
    '.slam-full-vol-range::-moz-range-thumb{background:var(--slamf-ink) !important;border:none !important;}',
    '.slam-full-vol-range::-moz-range-progress{background:var(--slamf-ink) !important;}',

    /* ---------- play gomb ---------- */
    '.slam-full-play,.slam-full-actions .slam-full-play{',
    '  width:8.8rem !important;height:8.8rem !important;',
    '  background:var(--slamf-green) !important;',
    '  color:#0a0d12 !important;',
    '  border:none !important;',
    '  box-shadow:0 1.6rem 3.6rem -1rem rgba(35,208,95,.6) !important;',
    '  transition:transform .22s cubic-bezier(.34,1.56,.64,1) !important;',
    '}',
    '.slam-full-play:hover{transform:scale(1.05) !important;}',
    '.slam-full-play:active{transform:scale(.94) !important;}',
    '.slam-full-play svg{width:3.4rem !important;height:3.4rem !important;fill:currentColor !important;stroke:none !important;}',
    '.slam-full-player.playing .slam-full-play{background:var(--slamf-green) !important;color:#0a0d12 !important;}',

    '.slam-full-player :focus-visible{outline:3px solid var(--slamf-green);outline-offset:3px;}',

    '@media (min-width:700.02px){',
    '  .slam-full-art{width:min(38rem,42vh) !important;}',
    '  .slam-full-play,.slam-full-actions .slam-full-play{width:9.6rem !important;height:9.6rem !important;}',
    '  .slam-sleep-title{font-size:3.2rem;}',
    '  .slam-sleep-desc{font-size:1.3rem;max-width:44rem;}',
    '  .slam-sleep-clock{width:min(30rem,40vh);}',
    '  .slam-sleep-time{font-size:4.6rem;}',
    '  .slam-sleep-bottom{max-width:46rem;}',
    '}'
  ].join('\n');

  var ICON_MOON = '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"></path></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"></path></svg>';

  /* 5 perctől 180 percig — a rövidebb idejéknél sűrűbb, hosszabbnál
     ritkább lépésekkel, ahogy a legtöbb alvásidő-időzítőnél szokás */
  var TICK_MINS = [5, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180];
  /* csak minden másodikra kerül szám alá, hogy ne legyen zsúfolt */
  var LABEL_MINS = [5, 30, 60, 90, 120, 150, 180];

  var RING_R = 54; /* a kör alakú kijelző SVG-jében használt sugár */
  var RING_CIRC = 2 * Math.PI * RING_R;

  function injectStyle() {
    if (document.getElementById('slam-full-player-skin')) return;
    var style = document.createElement('style');
    style.id = 'slam-full-player-skin';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  /* ==============================================================
     Alvásidő (sleep timer): a hold gombra kattintva egy önálló,
     teljes képernyős nézet nyílik (cím + leírás, nagy kör kijelző,
     húzható perc-vonalzó, nagy indító gomb) — a kiválasztott idő
     lejártakor automatikusan megáll a lejátszás.
     Nem localStorage-ol semmit — minden lejátszás-indításkor
     nulláról indul, ahogy egy hagyományos rádió-alvásidő is szokott.
     ============================================================== */
  var sleepTimeoutId = null;
  var badgeTickId = null;
  var viewTickId = null;
  var sleepEndsAt = 0;   /* !=0, amíg fut az időzítő */
  var sleepMins = 0;     /* az elindított időtartam, percben */
  var selectedMins = 30; /* a vonalzón kiválasztott, még el nem indított érték */

  var sleepBtn = null;
  var sleepBackdrop = null;
  var sleepView = null;
  var sleepTimeEl = null;
  var sleepRingEl = null;
  var sleepRulerEl = null;
  var sleepRulerLabelEl = null;
  var sleepCtaBtn = null;

  function formatClock(ms) {
    var totalSec = Math.max(0, Math.round(ms / 1000));
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function stopPlaybackForSleep() {
    if (window.audio && !window.audio.paused) {
      if (typeof window.playPause === 'function') window.playPause();
      else window.audio.pause();
    }
  }

  function clearSleepTimer() {
    if (sleepTimeoutId) { clearTimeout(sleepTimeoutId); sleepTimeoutId = null; }
    if (badgeTickId) { clearInterval(badgeTickId); badgeTickId = null; }
    stopViewTicking();
    sleepRestoreVol();
    sleepEndsAt = 0;
    sleepMins = 0;
  }

  /* ---- halk kifutás: az utolsó 30 másodpercben a hangerő fokozatosan
     0-ra csökken, így nem kattan be a csend, hanem elhalványul ---- */
  var SLEEP_FADE_SEC = 30;
  var sleepVolBackup = null;

  function sleepFade(remainMs) {
    var a = window.audio;
    if (!a) return;
    if (sleepVolBackup == null) sleepVolBackup = a.volume;
    var ratio = Math.max(0, Math.min(1, remainMs / (SLEEP_FADE_SEC * 1000)));
    try { a.volume = Math.max(0, Math.min(1, sleepVolBackup * ratio)); } catch (e) {}
  }
  function sleepRestoreVol() {
    if (sleepVolBackup != null && window.audio) {
      try { window.audio.volume = sleepVolBackup; } catch (e) {}
    }
    sleepVolBackup = null;
  }

  /* ---- látható visszaszámláló a nagy nézetben (nem elrejtett ikon):
     "Alvásidő 24:31" pirula a fejléc alatt, kattintásra az
     alvásidő-nézet, a × gombbal azonnal törölhető ---- */
  var sleepPillEl = null, sleepPillTimeEl = null;

  function ensureSleepPillCss() {
    if (document.getElementById('slam-sleep-pill-css')) return;
    var st = document.createElement('style');
    st.id = 'slam-sleep-pill-css';
    st.textContent = [
      '.slam-sleep-pill{position:fixed;right:max(2.4rem,env(safe-area-inset-right,0px));bottom:calc(2.4rem + env(safe-area-inset-bottom,0px));z-index:260;display:flex;align-items:center;gap:1.1rem;margin:0;padding:.7rem .8rem .7rem 1.5rem;border-radius:100px;background:var(--slamf-round,rgba(30,36,50,.55));border:none;color:#fff;font:800 1.3rem/1 var(--font-primary,sans-serif);box-shadow:0 20px 44px -20px rgba(0,0,0,.8);cursor:pointer;transition:filter .2s ease,box-shadow .25s ease;}',
      '.slam-sleep-pill:hover{filter:brightness(1.14);}',
      '.slam-sleep-pill[hidden]{display:none !important;}',
      '.slam-sleep-pill svg{width:2.4rem;height:2.4rem;flex:none;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}',
      '.slam-sleep-pill .ssp-time{font:800 1.9rem/1 var(--font-primary,sans-serif);font-variant-numeric:tabular-nums;letter-spacing:.02em;color:#fff;padding-right:.3rem;}',
      '.slam-sleep-pill .ssp-cancel{width:3.4rem;height:3.4rem;border:none;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font:700 1.9rem/1 var(--font-primary,sans-serif);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .2s ease,transform .15s ease;}',
      '.slam-sleep-pill .ssp-cancel:hover{background:rgba(255,255,255,.28);}',
      '.slam-sleep-pill .ssp-cancel:active{transform:scale(.92);}',
      '.slam-sleep-pill.is-fading{box-shadow:0 20px 44px -20px rgba(0,0,0,.8),0 0 0 2px rgba(255,192,86,.55);}',
      '.slam-sleep-pill.is-fading .ssp-time{color:#ffe0b0;}',
      '.slam-sleep-pill.is-fading svg{stroke:#ffd9a1;}',
      '@media (max-width:600px){.slam-sleep-pill{right:max(1.2rem,env(safe-area-inset-right,0px));bottom:calc(1.2rem + env(safe-area-inset-bottom,0px));gap:.8rem;padding:.6rem .7rem .6rem 1.2rem;}.slam-sleep-pill svg{width:2.1rem;height:2.1rem;}.slam-sleep-pill .ssp-time{font-size:1.7rem;}.slam-sleep-pill .ssp-cancel{width:3rem;height:3rem;font-size:1.7rem;}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function ensureSleepPill() {
    if (sleepPillEl && document.body.contains(sleepPillEl)) return sleepPillEl;
    var player = document.querySelector('.slam-full-player');
    if (!player) return null;
    ensureSleepPillCss();

    var pill = document.createElement('div');
    pill.className = 'slam-sleep-pill';
    pill.hidden = true;
    pill.setAttribute('role', 'button');
    pill.setAttribute('tabindex', '0');
    pill.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"></path></svg>' +
      '<span class="ssp-time">00:00</span>' +
      '<button class="ssp-cancel" type="button" aria-label="Alvásidő törlése">×</button>';

    pill.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target.closest && e.target.closest('.ssp-cancel')) {
        cancelSleepTimer();
        return;
      }
      if (sleepBtn) sleepBtn.click();
    });
    pill.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (sleepBtn) sleepBtn.click();
      }
    });

    var head = player.querySelector('.slam-fp-head');
    if (head && head.nextSibling) player.insertBefore(pill, head.nextSibling);
    else if (head) head.parentNode.insertBefore(pill, head.nextSibling);
    else player.appendChild(pill);

    sleepPillEl = pill;
    sleepPillTimeEl = pill.querySelector('.ssp-time');
    return pill;
  }

  function updateSleepPill() {
    var pill = ensureSleepPill();
    if (!pill) return;
    if (!sleepEndsAt) {
      pill.hidden = true;
      pill.classList.remove('is-fading');
      return;
    }
    var remainMs = Math.max(0, sleepEndsAt - Date.now());
    pill.hidden = false;
    if (sleepPillTimeEl) sleepPillTimeEl.textContent = formatClock(remainMs);
    var fading = remainMs <= SLEEP_FADE_SEC * 1000;
    pill.classList.toggle('is-fading', fading);
    pill.setAttribute('aria-label', 'Alvásidő: még ' + formatClock(remainMs) + ' – koppints a módosításhoz');
  }

  /* ---- kis jelvény a hold gombon, amíg fut az időzítő (akkor is
     látszik, ha a nagy nézet be van csukva) ---- */
  function updateSleepBadge() {
    if (!sleepBtn) return;
    var badge = sleepBtn.querySelector('.slam-full-sleep-badge');
    if (!sleepEndsAt) {
      updateSleepPill();
      sleepBtn.classList.remove('active');
      sleepBtn.removeAttribute('aria-pressed');
      sleepBtn.setAttribute('aria-label', 'Alvásidő beállítása');
      if (badge) badge.remove();
      return;
    }
    updateSleepPill();
    sleepBtn.classList.add('active');
    sleepBtn.setAttribute('aria-pressed', 'true');
    var minsLeft = Math.max(1, Math.ceil((sleepEndsAt - Date.now()) / 60000));
    sleepBtn.setAttribute('aria-label', 'Alvásidő: még ' + minsLeft + ' perc, koppints a módosításhoz');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'slam-full-sleep-badge';
      sleepBtn.appendChild(badge);
    }
    badge.textContent = minsLeft;
  }

  function startSleepTimer(mins) {
    clearSleepTimer();
    sleepMins = mins;
    sleepEndsAt = Date.now() + mins * 60000;
    sleepTimeoutId = setTimeout(function () {
      stopPlaybackForSleep();
      clearSleepTimer();
      updateSleepBadge();
      renderSleepView();
    }, mins * 60000);
    /* másodpercenkénti frissítés: visszaszámláló + az utolsó 30 mp halk kifutása */
    badgeTickId = setInterval(function () {
      var remain = sleepEndsAt ? (sleepEndsAt - Date.now()) : 0;
      if (remain > 0 && remain <= SLEEP_FADE_SEC * 1000) sleepFade(remain);
      updateSleepBadge();
    }, 1000);
    updateSleepBadge();
    startViewTicking();
    renderSleepView();
  }

  function cancelSleepTimer() {
    clearSleepTimer();
    updateSleepBadge();
    renderSleepView();
  }

  function startViewTicking() {
    stopViewTicking();
    if (!sleepView || !sleepView.classList.contains('open')) return;
    viewTickId = setInterval(renderSleepView, 1000);
  }
  function stopViewTicking() {
    if (viewTickId) { clearInterval(viewTickId); viewTickId = null; }
  }

  /* ---- vonalzó felépítése (5–90 perc, 5 perces lépésekben),
     kattintással VAGY húzással is választható ---- */
  function buildRuler() {
    var wrap = document.createElement('div');
    wrap.className = 'slam-sleep-ruler';
    wrap.setAttribute('role', 'slider');
    wrap.setAttribute('aria-label', 'Alvásidő hossza percben');
    wrap.setAttribute('aria-valuemin', '5');
    wrap.setAttribute('aria-valuemax', '180');

    TICK_MINS.forEach(function (mins) {
      var tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'slam-sleep-tick';
      tick.setAttribute('data-mins', mins);
      tick.setAttribute('aria-label', mins + ' perc');
      if (LABEL_MINS.indexOf(mins) !== -1) {
        var num = document.createElement('span');
        num.className = 'slam-sleep-tick-num';
        num.textContent = mins;
        tick.appendChild(num);
      }
      tick.addEventListener('click', function (e) {
        e.stopPropagation();
        if (sleepEndsAt) return; /* futó időzítőnél a vonalzó inaktív */
        selectedMins = mins;
        renderSleepView();
      });
      wrap.appendChild(tick);
    });

    function pickFromClientX(clientX) {
      if (sleepEndsAt) return;
      var rect = wrap.getBoundingClientRect();
      if (!rect.width) return;
      var ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      var idx = Math.round(ratio * (TICK_MINS.length - 1));
      selectedMins = TICK_MINS[idx];
      renderSleepView();
    }

    var dragging = false;
    wrap.addEventListener('pointerdown', function (e) {
      if (sleepEndsAt) return;
      dragging = true;
      if (wrap.setPointerCapture) { try { wrap.setPointerCapture(e.pointerId); } catch (err) {} }
      pickFromClientX(e.clientX);
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      pickFromClientX(e.clientX);
    });
    wrap.addEventListener('pointerup', function () { dragging = false; });
    wrap.addEventListener('pointercancel', function () { dragging = false; });

    return wrap;
  }

  /* ---- a nézet aktuális állapotának (választás vagy visszaszámlálás)
     megjelenítése: kijelző, vonalzó, gomb felirata ---- */
  function renderSleepView() {
    if (!sleepView) return;
    var running = !!sleepEndsAt;
    sleepView.classList.toggle('is-running', running);

    var activeMins = running ? sleepMins : selectedMins;
    var remainMs = running ? Math.max(0, sleepEndsAt - Date.now()) : selectedMins * 60000;

    if (sleepTimeEl) sleepTimeEl.textContent = formatClock(remainMs);
    if (sleepCtaBtn) sleepCtaBtn.textContent = running ? 'Alvásidő leállítása' : 'Indítás';

    if (sleepRingEl) {
      var totalMs = running ? sleepMins * 60000 : selectedMins * 60000;
      var fraction = totalMs > 0 ? Math.max(0, Math.min(1, remainMs / totalMs)) : 1;
      sleepRingEl.style.strokeDasharray = RING_CIRC.toFixed(1);
      sleepRingEl.style.strokeDashoffset = (RING_CIRC * (1 - fraction)).toFixed(1);
    }

    if (sleepRulerEl) {
      var ticks = sleepRulerEl.querySelectorAll('.slam-sleep-tick');
      var activeTick = null;
      for (var i = 0; i < ticks.length; i++) {
        var m = parseInt(ticks[i].getAttribute('data-mins'), 10);
        var isSel = m === activeMins;
        ticks[i].classList.toggle('selected', isSel);
        if (isSel) activeTick = ticks[i];
      }
      if (sleepRulerLabelEl) {
        sleepRulerLabelEl.textContent = activeMins + ' perc';
        if (activeTick) {
          var wrapRect = sleepRulerEl.getBoundingClientRect();
          var tickRect = activeTick.getBoundingClientRect();
          if (wrapRect.width) {
            var centerX = tickRect.left + tickRect.width / 2 - wrapRect.left;
            sleepRulerLabelEl.style.left = Math.round(centerX) + 'px';
          }
        }
      }
    }
    wrapAriaValue(activeMins);
  }

  function wrapAriaValue(mins) {
    if (sleepRulerEl) sleepRulerEl.setAttribute('aria-valuenow', mins);
  }

  /* ---- a teljes képernyős Alvásidő nézet felépítése (egyszer,
     az első megnyitáskor) ---- */
  function buildSleepView() {
    sleepBackdrop = document.createElement('div');
    sleepBackdrop.className = 'slam-sleep-backdrop';

    sleepView = document.createElement('div');
    sleepView.className = 'slam-sleep-view';
    sleepView.setAttribute('role', 'dialog');
    sleepView.setAttribute('aria-modal', 'true');
    sleepView.setAttribute('aria-label', 'Alvásidő');

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'slam-sleep-close';
    closeBtn.setAttribute('aria-label', 'Bezárás');
    closeBtn.innerHTML = ICON_X;
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeSleepView();
    });

    var title = document.createElement('h2');
    title.className = 'slam-sleep-title';
    title.textContent = 'Alvásidő';

    var desc = document.createElement('p');
    desc.className = 'slam-sleep-desc';
    desc.textContent = 'Nyugodtan elalvás közben? Állítsd be az időzítőt, és a rádió automatikusan leáll, amikor letelik.';

    var clock = document.createElement('div');
    clock.className = 'slam-sleep-clock';
    clock.innerHTML =
      '<svg viewBox="0 0 120 120">' +
        '<circle class="track" cx="60" cy="60" r="' + RING_R + '"></circle>' +
        '<circle class="ring" cx="60" cy="60" r="' + RING_R + '"></circle>' +
      '</svg>' +
      '<div class="slam-sleep-time">05:00</div>';
    sleepTimeEl = clock.querySelector('.slam-sleep-time');
    sleepRingEl = clock.querySelector('.ring');

    var bottom = document.createElement('div');
    bottom.className = 'slam-sleep-bottom';

    var rulerWrap = document.createElement('div');
    rulerWrap.className = 'slam-sleep-ruler-wrap';

    sleepRulerLabelEl = document.createElement('div');
    sleepRulerLabelEl.className = 'slam-sleep-ruler-label';
    sleepRulerLabelEl.textContent = selectedMins + ' perc';

    sleepRulerEl = buildRuler();

    rulerWrap.appendChild(sleepRulerLabelEl);
    rulerWrap.appendChild(sleepRulerEl);

    sleepCtaBtn = document.createElement('button');
    sleepCtaBtn.type = 'button';
    sleepCtaBtn.className = 'slam-sleep-cta';
    sleepCtaBtn.textContent = 'Indítás';
    sleepCtaBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (sleepEndsAt) {
        cancelSleepTimer();
      } else {
        startSleepTimer(selectedMins);
      }
    });

    bottom.appendChild(rulerWrap);
    bottom.appendChild(sleepCtaBtn);

    sleepView.appendChild(closeBtn);
    sleepView.appendChild(title);
    sleepView.appendChild(desc);
    sleepView.appendChild(clock);
    sleepView.appendChild(bottom);

    sleepBackdrop.addEventListener('click', closeSleepView);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sleepView.classList.contains('open')) closeSleepView();
    });

    document.body.appendChild(sleepBackdrop);
    document.body.appendChild(sleepView);
  }

  function openSleepView() {
    if (!sleepView) buildSleepView();
    renderSleepView();
    sleepBackdrop.classList.add('open');
    sleepView.classList.add('open');
    if (sleepEndsAt) startViewTicking();
  }

  function closeSleepView() {
    if (!sleepView) return;
    sleepBackdrop.classList.remove('open');
    sleepView.classList.remove('open');
    stopViewTicking();
  }
  window.__slamCloseSleepView = closeSleepView;

  /* a hold gomb (Alvásidő) beszúrása a fejlécbe, a megosztás mellé */
  function addSleepButton(attempt) {
    attempt = attempt || 0;
    var topbar = document.querySelector('.slam-full-player .slam-full-topbar');
    if (!topbar) {
      if (attempt < 30) setTimeout(function () { addSleepButton(attempt + 1); }, 150);
      return;
    }
    if (topbar.querySelector('.slam-full-sleep')) return;

    var share = topbar.querySelector('.slam-full-share');
    var right = document.createElement('div');
    right.className = 'slam-full-topbar-right';

    sleepBtn = document.createElement('button');
    sleepBtn.type = 'button';
    sleepBtn.className = 'slam-full-sleep';
    sleepBtn.innerHTML = ICON_MOON;
    sleepBtn.setAttribute('aria-haspopup', 'dialog');
    sleepBtn.setAttribute('aria-label', 'Alvásidő beállítása');

    if (share && share.parentNode === topbar) {
      topbar.replaceChild(right, share);
      right.appendChild(sleepBtn);
      right.appendChild(share);
    } else {
      topbar.appendChild(right);
      right.appendChild(sleepBtn);
    }

    sleepBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      openSleepView();
    });
  }

  injectStyle();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { addSleepButton(0); });
  } else {
    addSleepButton(0);
  }
})();


/* KERESÉS gomb a Fiókom elé + teljes képernyős kereső (Radio 538 "Zoeken" minta).
      A menüt a slam-all.js építi, ezért megvárjuk. Az overlay az első megnyitáskor
      épül fel, és ekkor olvassa be az adatot:
        - GYORS ELÉRÉS: a schedule-data.js DJ_PHOTOS + SHOWS változóiból (DJ → műsora)
        - TRENDING: az oldalon lévő .slam-trending-grid cikk-kártyákból */
    (function () {
      var ARROW = '<svg viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M28.5 13H2M12.5 2.5L2 13l10.5 10.5"/></svg>';
      var LENS  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4.2-4.2"/></svg>';
      /* a kereső IIFE nem látja a menü BASE változóját — itt számoljuk
         újra (a blog-aloldalakról pl. '../' kell a gyökérhez) */
      var BASE = (function () {
        var canonical = document.querySelector('link[rel="canonical"]');
        if (canonical) {
          var href = canonical.getAttribute('href') || '';
          var match = href.match(/^(\.\.\/)+/);
          if (match) return match[0];
        }
        var segments = window.location.pathname.split('/').filter(Boolean);
        var depth = Math.max(0, segments.length - 1);
        return depth > 0 ? new Array(depth + 1).join('../') : '';
      })();

      var btn, overlay, input, body, secDj, gridDj, secArt, gridArt, emptyEl, DJS, ARTS;
      var secMus, gridMus, secArc, gridArc, MUSOROK = [], ARCHIVUM = [], CIKKEK = [];

      function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      }
      /* ékezet- és kisbetű-független összehasonlításhoz */
      function norm(s) {
        return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      }
      /* műsor-slug a musor-reszlet.html?nev=... linkhez */
      function slug(s) {
        return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      }

      function collectDjs() {
        var out = [];
        var photos = (typeof DJ_PHOTOS !== 'undefined') ? DJ_PHOTOS : {};
        var shows  = (typeof SHOWS !== 'undefined') ? SHOWS : {};
        Object.keys(photos).forEach(function (name) {
          var photo = photos[name];
          if (!name || name === '.' || name === 'SLAM' || !photo) return; /* nem DJ / nincs fotó */
          var names = [];
          Object.keys(shows).forEach(function (d) {
            (shows[d] || []).forEach(function (s) {
              if (s.dj !== name) return;
              if (names.indexOf(s.name) < 0) names.push(s.name);
            });
          });
          /* a találat a személy SAJÁT aloldalára visz (dj-reszlet.html?nev=...),
             a műsorok csak a kártyán jelennek meg */
          out.push({ name: name, photo: photo, shows: names,
                     href: 'dj-reszlet.html?nev=' + encodeURIComponent(slug(name)) });
        });
        return out;
      }

      function collectArticles() {
        var out = [];
        var list = document.querySelectorAll('.slam-trending-grid a.teaser');
        for (var i = 0; i < list.length; i++) {
          var a = list[i];
          var img = a.querySelector('img');
          var t = a.querySelector('.body .title, h3');
          var c = a.querySelector('.category-phone, .badge');
          if (!t) continue;
          out.push({
            href: a.getAttribute('href') || '#',
            img: img ? img.getAttribute('src') : '',
            cat: c ? c.textContent.trim() : '',
            title: t.textContent.replace(/\s+/g, ' ').trim()
          });
        }
        return out;
      }

      /* ---------- dinamikus betöltés: schedule-data / slam-adatok ----------
         A kereső minden oldalon fut (slam-all.js), de a SHOWS és a
         cikkadatbázis csak néhány lapon van betöltve — szükség
         esetén behívjuk őket, és frissítjük a találati listát. */
      function scriptBetolt(src, kesz) {
        if (kesz()) return Promise.resolve();
        return new Promise(function (resolve, reject) {
          var s = document.createElement('script');
          s.src = src;
          s.onload = function () { resolve(); };
          s.onerror = function () { reject(new Error('nem tölthető: ' + src)); };
          document.head.appendChild(s);
        });
      }

      function collectMusorok() {
        var out = [], latott = {};
        var shows = (typeof SHOWS !== 'undefined') ? SHOWS : {};
        Object.keys(shows).forEach(function (nap) {
          (shows[nap] || []).forEach(function (s) {
            if (!s || !s.name || latott[s.name]) return;
            latott[s.name] = true;
            out.push({
              nev: s.name,
              sub: [s.dj || '', s.time || ''].filter(Boolean).join(' · '),
              href: (s.url && s.url !== '.' && s.url !== '#')
                ? s.url
                : BASE + 'musor-reszlet.html?nev=' + encodeURIComponent(slug(s.name))
            });
          });
        });
        return out;
      }

      function collectArchivum(index) {
        return ((index && index.tetelek) || []).map(function (t) {
          return {
            nev: t.cim,
            sub: [t.musor, t.dj, t.datum].filter(Boolean).join(' · '),
            href: BASE + 'archivum.html?felvetel=' + encodeURIComponent(t.fajl)
          };
        });
      }

      function archivumLekerdez() {
        var lokal = false;
        try {
          var h = location.hostname;
          lokal = location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '::1';
        } catch (e) {}
        var sor = (lokal && location.port !== '8099')
          ? ['http://127.0.0.1:8099/api/archivum', BASE + 'musor/index.json']
          : [BASE + 'musor/index.json', 'http://127.0.0.1:8099/api/archivum'];
        var i = 0;
        function next() {
          if (i >= sor.length) return Promise.reject(new Error('nincs archívum-forrás'));
          return fetch(sor[i++], { cache: 'no-store' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          }).catch(next);
        }
        return next();
      }

      /* cikkek: előbb a teljes adatbázis (slam-adatok), aztán a lapon
         lévő .slam-trending-grid kártyák (statikus/tartalék forrás) */
      function cikkekLaprol() { return collectArticles(); }
      function cikkekBetolt() {
        function posztok(rec) {
          var posts = (rec && rec.posts) || [];
          if (!posts.length) return cikkekLaprol();
          return posts.map(function (p) {
            return {
              href: p.link || (BASE + 'blogs/' + slug(p.cim || '') + '.html'),
              img: p.kep || '',
              cat: p.kategoria || '',
              title: String(p.cim || '').replace(/\s+/g, ' ').trim()
            };
          }).filter(function (a) { return a.title; });
        }
        if (typeof SLAM_ADATOK === 'undefined') {
          return scriptBetolt(BASE + 'slam-adatok.js', function () { return typeof SLAM_ADATOK !== 'undefined'; })
            .then(function () { return SLAM_ADATOK.get(); })
            .then(posztok)
            .catch(function () { return cikkekLaprol(); });
        }
        return SLAM_ADATOK.get().then(posztok).catch(function () { return cikkekLaprol(); });
      }

      function sorHuz(lista) {
        return lista.map(function (x) {
          return '<a class="slam-so-row" href="' + esc(x.href) + '">' +
            (x.ido ? '<span class="slam-so-row-ido">' + esc(x.ido) + '</span>' : '') +
            '<span class="slam-so-row-torzs"><b>' + esc(x.nev) + '</b>' +
            (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span>' +
            '<span class="slam-so-row-nyil" aria-hidden="true">→</span></a>';
        }).join('');
      }

      function render(q) {
        q = norm(q).trim();
        var djs  = DJS.filter(function (d) { return !q || norm(d.name + ' ' + d.shows.join(' ')).indexOf(q) > -1; });
        var arts = (CIKKEK.length ? CIKKEK : ARTS)
          .filter(function (a) { return !q || norm(a.title + ' ' + a.cat).indexOf(q) > -1; });
        var mus  = MUSOROK.filter(function (m) { return !q || norm(m.nev + ' ' + (m.sub || '')).indexOf(q) > -1; });
        var arc  = ARCHIVUM.filter(function (a) { return !q || norm(a.nev + ' ' + (a.sub || '')).indexOf(q) > -1; });

        gridDj.innerHTML = djs.map(function (d) {
          return '<a class="slam-so-dj" href="' + esc(d.href) + '"><img src="' + esc(d.photo) + '" alt="" loading="lazy"><span>' + esc(d.name) + '</span></a>';
        }).join('');
        gridArt.innerHTML = arts.map(function (a) {
          return '<a class="slam-so-art" href="' + esc(a.href) + '"><span class="slam-so-art-img">' +
            (a.img ? '<img src="' + esc(a.img) + '" alt="" loading="lazy">' : '') + '</span>' +
            (a.cat ? '<span class="slam-so-art-cat">' + esc(a.cat) + '</span>' : '') +
            '<span class="slam-so-art-title">' + esc(a.title) + '</span></a>';
        }).join('');
        gridMus.innerHTML = sorHuz(mus);
        gridArc.innerHTML = sorHuz(arc);

        secMus.hidden = !mus.length;
        secDj.hidden  = !djs.length;
        secArc.hidden = !arc.length;
        secArt.hidden = !arts.length;
        emptyEl.hidden = !!(mus.length || djs.length || arc.length || arts.length);
      }

      function ensureOverlay() {
        if (overlay) return;
        overlay = document.createElement('div');
        overlay.className = 'slam-so';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Keresés');
        overlay.innerHTML =
          '<div class="slam-so-bar"><div class="slam-so-in">' +
            '<button type="button" class="slam-so-back" aria-label="Vissza">' + ARROW + '</button>' +
            '<label class="slam-so-field">' + LENS +
              '<input type="search" placeholder="Keresés" aria-label="Keresés" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
            '</label>' +
          '</div></div>' +
          '<div class="slam-so-body"><div class="slam-so-wrap">' +
            '<section class="slam-so-sec" data-sec="musor"><h2 class="slam-so-h">MŰSOROK</h2><div class="slam-so-rows"></div></section>' +
            '<section class="slam-so-sec" data-sec="dj"><h2 class="slam-so-h">MŰSORVEZETŐINK / DJ-INK</h2><div class="slam-so-grid4"></div></section>' +
            '<section class="slam-so-sec" data-sec="cikk"><h2 class="slam-so-h">CIKKEK</h2><div class="slam-so-grid3"></div></section>' +
            '<section class="slam-so-sec" data-sec="arc"><h2 class="slam-so-h">ADÁSARCHÍVUM</h2><div class="slam-so-rows"></div></section>' +
            '<p class="slam-so-empty" hidden>Nincs találat</p>' +
          '</div></div>';
        document.body.appendChild(overlay);

        input   = overlay.querySelector('input');
        body    = overlay.querySelector('.slam-so-body');
        secMus = overlay.querySelector('[data-sec="musor"]');
        secDj  = overlay.querySelector('[data-sec="dj"]');
        secArt = overlay.querySelector('[data-sec="cikk"]');
        secArc = overlay.querySelector('[data-sec="arc"]');
        gridDj = secDj.querySelector('.slam-so-grid4');
        gridArt = secArt.querySelector('.slam-so-grid3');
        gridMus = secMus.querySelector('.slam-so-rows');
        gridArc = secArc.querySelector('.slam-so-rows');
        emptyEl = overlay.querySelector('.slam-so-empty');

        DJS = collectDjs();
        ARTS = collectArticles();

        /* azonnal frissülő találatok: műsorok, cikkek, archívum
           (a betöltés aszinkron, érkezéskor újrarajzolunk) */
        function ujraRender() { if (overlay) render(input.value || ''); }
        scriptBetolt(BASE + 'schedule-data.js', function () { return typeof SHOWS !== 'undefined'; })
          .then(function () {
            MUSOROK = collectMusorok();
            DJS = collectDjs();          /* a DJ_PHOTOS is most érkezett meg */
            ujraRender();
          })
          .catch(function () {});
        cikkekBetolt().then(function (c) { CIKKEK = c; ujraRender(); }).catch(function () {});
        archivumLekerdez().then(function (idx) { ARCHIVUM = collectArchivum(idx); ujraRender(); }).catch(function () {});

        overlay.querySelector('.slam-so-back').addEventListener('click', function () { toggle(false); });
        input.addEventListener('input', function () { render(input.value); body.scrollTop = 0; });
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
        /* ha egy fotó nem töltődik be, marad a kártya háttere */
        gridDj.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.style.display = 'none'; }, true);
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
      }

      function toggle(open) {
        if (open) {
          ensureOverlay();
          input.value = '';
          render('');
          body.scrollTop = 0;
          overlay.classList.add('is-open');
          document.body.classList.add('slam-so-lock');
          btn.setAttribute('aria-expanded', 'true');
          setTimeout(function () { input.focus(); }, 30);
        } else if (overlay && overlay.classList.contains('is-open')) {
          overlay.classList.remove('is-open');
          document.body.classList.remove('slam-so-lock');
          btn.setAttribute('aria-expanded', 'false');
          btn.focus();
        }
      }

      function build() {
        var right = document.querySelector('#slam-custom-header .slam-nav-right');
        if (!right || right.querySelector('.slam-nav-searchbtn')) return !!right;
        btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'slam-nav-searchbtn';
        btn.setAttribute('aria-label', 'Keresés'); btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.35-4.35"></path></svg><span>Keresés</span>';
        right.insertBefore(btn, right.firstChild);
        btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(true); });
        return true;
      }
      function start() {
        if (build()) return;
        var mo = new MutationObserver(function () { if (build()) mo.disconnect(); });
        mo.observe(document.body, { childList: true, subtree: true });
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    })();

    /* FIÓKOM gomb → teljes képernyős bejelentkezés/regisztráció overlay,
      pontosan a KERESÉS overlay (.slam-so) mintájára építve: ugyanaz a
      nyitás/zárás animáció, bar + görgethető body szerkezet, ESC-cel és
      a vissza-nyíllal zárható. A Fiókom gombot a custom-header.js építi
      be (#slam-custom-header .slam-nav-account), ezért — ugyanúgy, mint
      a keresés gombnál — MutationObserver-rel várjuk meg, amíg megjelenik. */
    (function () {
      var ARROW = '<svg viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M28.5 13H2M12.5 2.5L2 13l10.5 10.5"/></svg>';

      var EMAIL_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m3 6.5 9 6.2 9-6.2"/></svg>';
      var LOCK_ICO  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M7.5 10.5V7.8a4.5 4.5 0 0 1 9 0v2.7"/></svg>';
      var USER_ICO  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/></svg>';
      var GO_ICO    = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
      var OUT_ICO   = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>';
      var STAR_ICO  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1-5.5-2.9L6.5 20l1-6.1L3 9.5l6.3-.9z"/></svg>';
      var VOL_ICO   = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
      var BELL_ICO  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
      var DOWN_ICO  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>';
      var TRASH_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

      var link, overlay, tabs, tabIndicator, forms, formsWrap, switches;

      /* ---------- VALÓDI fiók-backend (2026-10)
        Ugyanaz a "sorban próbálkozó" minta, mint a slam-adatok.js-nél:
          1. http://127.0.0.1:8099/api/fiok  → HELYI szerver tükör
             (csak ha lokális fájlszerverről nyitod meg az oldalt)
          2. fiok.php                         → a saját PHP tárhelyeden
          3. api/fiok                         → tartalék
        Az első érdemi választ adó cím nyer; a 404/405 (nincs ilyen
        végpont) a következő címet jelenti. Minden hívás küldi a
        sütiket (credentials), hogy a session utazhasson. ---------- */
      var FIOK_HELYI = window.SLAM_FIOK_HELYI || 'http://127.0.0.1:8099/api/fiok';
      function fiokCimek() {
        try {
          if (window.SLAM_FIOK_URL) return [window.SLAM_FIOK_URL];
          var h = String(location.hostname || '');
          var port = String(location.port || '');
          var lokal = location.protocol === 'file:' || h === 'localhost' ||
                      h === '127.0.0.1' || h === '::1' || h === '[::1]';
          /* magáról a helyi szerverről (8099) a relatív címek a jók,
             máshonnan (Five Server, file://) előbb a helyi szervert próbáljuk */
          if (lokal && port !== '8099') return [FIOK_HELYI, 'fiok.php', 'api/fiok'];
        } catch (e) {}
        return ['fiok.php', 'api/fiok'];
      }

      function fiokHivas(m, method, data) {
        var cimek = fiokCimek(), i = 0;
        function next() {
          if (i >= cimek.length) {
            return Promise.reject(new Error('A fiók-szolgáltatás most nem elérhető — próbáld újra később!'));
          }
          var base = cimek[i++];
          var url = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'm=' + encodeURIComponent(m);
          return fetch(url, {
            method: method,
            credentials: 'include',
            headers: data ? { 'Content-Type': 'application/json' } : undefined,
            body: data ? JSON.stringify(data) : undefined
          }).then(function (r) {
            /* 404/405 = nincs ilyen végpont ezen a szerveren → a következő */
            if (r.status === 404 || r.status === 405) return next();
            return r.text().then(function (txt) {
              var j = null;
              try { j = JSON.parse(String(txt || '').replace(/^\uFEFF/, '').trim()); } catch (e) {}
              /* nem JSON (pl. a PHP forrásként jön vissza) → a következő cím */
              if (!j || typeof j.ok === 'undefined') return next();
              return j;
            });
          }, function () { return next(); });
        }
        return next();
      }

      var FELHASZNALO = null;   /* betöltött fiók (vagy null = nincs belépve) */
      var FIOK_BETOLTVE = false;

      function biztonsagos(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      }

      /* a fejléc FIÓKOM pirula felirata = a bejelentkezett felhasználó keresztneve */
      function pillFrissit() {
        var lbl = document.querySelector('#slam-custom-header .slam-nav-account .label');
        if (!lbl) return;
        var nev = FELHASZNALO && String(FELHASZNALO.nev || '').trim();
        lbl.textContent = nev ? nev.split(/\s+/)[0] : 'Fiókom';
      }

      /* három nézet a kártyán belül: tölt / belepes / profil */
      function nezet(micsoda) {
        if (!overlay) return;
        ['tolt', 'belepes', 'profil'].forEach(function (n) {
          var el = overlay.querySelector('[data-nz="' + n + '"]');
          if (el) el.hidden = (n !== micsoda);
        });
        if (micsoda === 'belepes') {
          /* kijelentkezés / első megnyitás után mindig a Bejelentkezés fül
             aktív, és ne maradjon ott egy korábbi hibaüzenet */
          activate('login', false);
          hibaMegjelenit('');
          setFormsHeight(false);
        }
      }

      function hibaMegjelenit(msg) {
        var e = overlay && overlay.querySelector('.slam-ao-err');
        if (!e) return;
        e.textContent = msg || '';
        e.hidden = !msg;
      }

      function gombVar(b, igen) {
        if (!b) return;
        var span = b.querySelector('span');
        if (igen) {
          b.dataset.szoveg = span ? span.textContent : '';
          if (span) span.textContent = 'Kérlek várj…';
          b.disabled = true;
        } else {
          b.disabled = false;
          if (span && b.dataset.szoveg) span.textContent = b.dataset.szoveg;
        }
      }

      function belepve(j) {
        FELHASZNALO = j.user || null;
        FIOK_BETOLTVE = true;
        pillFrissit();
        /* a kártyákon lévő csillagok is a belépéshez kötöttek:
           belépéskor megjelennek, kijelentkezéskor/törléskor azonnal leszedjük */
        try { kedvencKartyakFeldolgoz(); } catch (e) {}
        if (FELHASZNALO) { renderProfil(); nezet('profil'); }
        else nezet('belepes');
      }

      /* ---------- profilnézet ---------- */
      function renderProfil() {
        var card = overlay && overlay.querySelector('[data-nz="profil"]');
        if (!card || !FELHASZNALO) return;

        var kezdo = String(FELHASZNALO.nev || '?').trim().charAt(0).toUpperCase() || '?';
        var honap = 1;
        try {
          var ms = Date.now() - new Date(FELHASZNALO.letrehozas).getTime();
          if (ms > 0) honap = Math.max(1, Math.round(ms / 2629800000));
        } catch (e) {}
        var kedv = (FELHASZNALO.kedvencek || []).length;
        var vol = 90;
        try {
          var v = parseFloat(localStorage.getItem('slam_volume'));
          if (!isNaN(v)) vol = Math.round(v * 100);
        } catch (e) {}

        /* ---------- Kedvenceim lista (a kártyákon csillagozott tételek) ---------- */
        var kl = (FELHASZNALO.kedvencek || []);
        var kedvListaHtml = kl.length
          ? '<div class="slam-ao-kedvlist">' + kl.map(function (k, i) {
              var tipusCimke = { musor: 'Műsor', dj: 'DJ', cikk: 'Cikk' }[k.tipus] || k.tipus;
              var ertesitheto = k.tipus === 'musor';   /* csak műsornál van értelme az értesítésnek */
              var ertKulcs = 'ert_' + k.azonosito;
              var ertBe = !!(FELHASZNALO.beallitasok && FELHASZNALO.beallitasok[ertKulcs]);
              var engedelyKesz = (typeof Notification !== 'undefined') && Notification.permission === 'granted';
              var ertGomb = ertesitheto
                ? '<button type="button" class="slam-ao-bell' + (ertBe && engedelyKesz ? ' is-on' : '') + '"' +
                    ' data-ert="' + biztonsagos(k.azonosito) + '"' +
                    ' aria-pressed="' + (ertBe && engedelyKesz ? 'true' : 'false') + '"' +
                    ' title="Szólj, ha kezdődik!" aria-label="Értesítés: ' + biztonsagos(k.nev) + '">' + BELL_ICO + '</button>'
                : '';
              return '<div class="slam-ao-kedv">' +
                '<span class="slam-ao-kedv-tipus">' + tipusCimke + '</span>' +
                (k.link
                  ? '<a class="slam-ao-kedv-nev" href="' + biztonsagos(k.link) + '">' + biztonsagos(k.nev) + '</a>'
                  : '<span class="slam-ao-kedv-nev">' + biztonsagos(k.nev) + '</span>') +
                ertGomb +
                '<button type="button" class="slam-ao-kedv-x" data-del="' + i + '" aria-label="Eltávolítás: ' + biztonsagos(k.nev) + '">✕</button>' +
              '</div>';
            }).join('') + '</div>'
          : '<p class="slam-ao-kedvures">Még nincs kedvenced — a műsoroknál, DJ-knél és cikkeknél a <b>csillaggal</b> jelölheted meg őket.</p>';

        card.innerHTML =
          '<div class="slam-ao-prof-head">' +
            '<span class="slam-ao-av">' + biztonsagos(kezdo) + '</span>' +
            '<span class="slam-ao-prof-who">' +
              '<b>' + biztonsagos(FELHASZNALO.nev) + '</b>' +
              '<small>' + biztonsagos(FELHASZNALO.email) + '</small>' +
            '</span>' +
          '</div>' +
          '<div class="slam-ao-stats">' +
            '<span class="slam-ao-stat"><b>' + kedv + '</b>kedvenc</span>' +
            '<span class="slam-ao-stat"><b>' + honap + ' hó</b>tagság</span>' +
            '<span class="slam-ao-stat"><b>' + vol + '%</b>hangerő</span>' +
          '</div>' +
          '<h3 class="slam-ao-subh">' + STAR_ICO + ' Kedvenceim</h3>' +
          kedvListaHtml +
          '<div class="slam-ao-rows">' +
            '<div class="slam-ao-rowitem">' + VOL_ICO +
              '<span class="sl-rl"><b>Alapértelmezett hangerő</b><small>Indításkor erre az értékre áll be a lejátszó</small></span>' +
              '<input type="range" class="slam-ao-vol" min="0" max="100" value="' + vol + '" aria-label="Alapértelmezett hangerő">' +
              '<span class="slam-ao-volval">' + vol + '%</span>' +
            '</div>' +
          '</div>' +
          '<h3 class="slam-ao-subh">' + LOCK_ICO + ' Adatvédelem (GDPR)</h3>' +
          '<div class="slam-ao-gdpr">' +
            '<button type="button" class="slam-ao-gdpr-gomb" data-gdpr="export">' + DOWN_ICO + ' Adataim letöltése</button>' +
            '<button type="button" class="slam-ao-gdpr-gomb is-merge" data-gdpr="torles">' + TRASH_ICO + ' Fiókom törlése</button>' +
          '</div>' +
          '<div class="slam-ao-torles-kerdo" hidden>' +
            '<p>A törlés <b>visszavonhatatlan</b> — minden adatod (kedvencek, beállítások) törlődik. Add meg a jelszavad a megerősítéshez.</p>' +
            '<input type="password" class="slam-ao-torles-jelszo" placeholder="Jelszavad" autocomplete="current-password">' +
            '<div class="slam-ao-torles-gombok">' +
              '<button type="button" class="slam-ao-torles-megse">Mégse</button>' +
              '<button type="button" class="slam-ao-torles-vegleges">Végleg törlöm</button>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="slam-ao-logout">' + OUT_ICO + ' Kijelentkezés</button>' +
          '<p class="slam-ao-note">A fiókod adatai a saját szervereden, biztonságos jelszó-hash-ként tárolódnak.</p>';

        var volEl = card.querySelector('.slam-ao-vol');
        volEl.addEventListener('input', function () {
          card.querySelector('.slam-ao-volval').textContent = volEl.value + '%';
          var f = (parseInt(volEl.value, 10) || 0) / 100;
          try { localStorage.setItem('slam_volume', f); } catch (e) {}
          if (window.audio) window.audio.volume = f;
          Array.prototype.forEach.call(
            document.querySelectorAll('.slamp-vol-range, .slam-full-vol-range, .slam-volume-slider'),
            function (m) { m.value = f; }
          );
        });

        card.querySelector('.slam-ao-logout').addEventListener('click', function () {
          var b = this;
          b.disabled = true;
          fiokHivas('kijelentkezes', 'POST', {}).then(function () {
            belepve({ user: null });
          }, function () { b.disabled = false; });
        });

        /* ---------- Kedvenceim: eltávolítás ---------- */
        Array.prototype.forEach.call(card.querySelectorAll('.slam-ao-kedv-x'), function (x) {
          x.addEventListener('click', function () {
            var lista = (FELHASZNALO.kedvencek || []).slice();
            lista.splice(parseInt(x.dataset.del, 10) || 0, 1);
            FELHASZNALO.kedvencek = lista;
            renderProfil();               /* a lista a helyén frissül */
            kedvencCsillagokFrissit();    /* az oldali csillagok is */
            fiokHivas('mentes', 'POST', { kedvencek: lista });
          });
        });

        /* ---------- Harang: „Szólj, ha kezdődik!" műsoronként ---------- */
        Array.prototype.forEach.call(card.querySelectorAll('.slam-ao-bell'), function (bell) {
          bell.addEventListener('click', function () {
            var kulcs = 'ert_' + bell.dataset.ert;
            var be = !(FELHASZNALO.beallitasok && FELHASZNALO.beallitasok[kulcs]);
            function allit(engedely) {
              if (be && engedely !== 'granted') {
                bell.title = engedely === 'denied'
                  ? 'A böngésző letiltotta az értesítéseket — engedélyezd az oldal ikonjánál'
                  : 'Az értesítéshez a böngésző engedélye szükséges';
                bell.classList.add('is-blocked');
                setTimeout(function () { bell.classList.remove('is-blocked'); }, 1200);
                return;
              }
              FELHASZNALO.beallitasok = FELHASZNALO.beallitasok || {};
              FELHASZNALO.beallitasok[kulcs] = !!(be && engedely === 'granted');
              bell.classList.toggle('is-on', !!FELHASZNALO.beallitasok[kulcs]);
              bell.setAttribute('aria-pressed', FELHASZNALO.beallitasok[kulcs] ? 'true' : 'false');
              fiokHivas('mentes', 'POST', { beallitasok: FELHASZNALO.beallitasok });
              ertesitesFigyel();           /* azonnali próba: épp most kezdődik? */
            }
            if (be) ertesitesEngedelyKer().then(allit); else allit('granted');
          });
        });

        /* ---------- GDPR: adatok letöltése ---------- */
        function gdprUzenet(szoveg) {
          var regi = card.querySelector('.slam-ao-gdpr-uzenet');
          if (regi) regi.remove();
          var p = document.createElement('p');
          p.className = 'slam-ao-gdpr-uzenet';
          p.textContent = szoveg;
          var doboz = card.querySelector('.slam-ao-gdpr');
          if (doboz && doboz.parentNode) doboz.parentNode.insertBefore(p, doboz.nextSibling);
          setTimeout(function () { if (p.parentNode) p.remove(); }, 5000);
        }
        var expGomb = card.querySelector('[data-gdpr="export"]');
        if (expGomb) expGomb.addEventListener('click', function () {
          expGomb.disabled = true;
          fiokHivas('export', 'GET').then(function (j) {
            expGomb.disabled = false;
            if (!j || !j.ok) { gdprUzenet((j && j.err) || 'Nem sikerült az export.'); return; }
            var blob = new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'slam-fiok-adataim.json';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
            gdprUzenet('Adataid letöltve (slam-fiok-adataim.json).');
          }, function (e) { expGomb.disabled = false; gdprUzenet(e.message); });
        });

        /* ---------- GDPR: fiók törlése (jelszó-megerősítéssel) ---------- */
        var torGomb = card.querySelector('[data-gdpr="torles"]');
        var kerdo   = card.querySelector('.slam-ao-torles-kerdo');
        if (torGomb && kerdo) {
          var torlesErr = document.createElement('p');
          torlesErr.className = 'slam-ao-torles-err';
          torlesErr.hidden = true;
          kerdo.appendChild(torlesErr);
          torGomb.addEventListener('click', function () {
            kerdo.hidden = false;
            torlesErr.hidden = true;
            kerdo.querySelector('.slam-ao-torles-jelszo').focus();
          });
          kerdo.querySelector('.slam-ao-torles-megse').addEventListener('click', function () {
            kerdo.hidden = true;
            torlesErr.hidden = true;
            kerdo.querySelector('.slam-ao-torles-jelszo').value = '';
          });
          kerdo.querySelector('.slam-ao-torles-vegleges').addEventListener('click', function () {
            var jelszo = kerdo.querySelector('.slam-ao-torles-jelszo').value;
            if (!jelszo) { torlesErr.textContent = 'Adj meg a jelszavad a megerősítéshez.'; torlesErr.hidden = false; return; }
            var vb = this;
            vb.disabled = true;
            fiokHivas('torles', 'POST', { jelszo: jelszo }).then(function (j) {
              vb.disabled = false;
              if (!j.ok) { torlesErr.textContent = j.err || 'Nem sikerült törölni.'; torlesErr.hidden = false; return; }
              FELHASZNALO = null;
              FIOK_BETOLTVE = false;
              toggle(false);
              kedvencKartyakFeldolgoz();   /* a kártyákon lévő csillagok is eltűnnek */
              setTimeout(function () { alert('A fiókod törölve. Köszönjük, hogy a SLAM-et hallgattad!'); }, 80);
            }, function (e) { vb.disabled = false; torlesErr.textContent = e.message; torlesErr.hidden = false; });
          });
        }
      }

      function setFormsHeight(animate) {
        var active = overlay.querySelector('.slam-ao-form.is-active');
        if (!active) return;
        var h = active.scrollHeight;
        if (!animate) formsWrap.style.transition = 'none';
        formsWrap.style.height = h + 'px';
        if (!animate) {
          /* force reflow, majd visszakapcsoljuk az átmenetet a következő váltáshoz */
          void formsWrap.offsetHeight;
          formsWrap.style.transition = '';
        }
      }

      function activate(name, animateHeight) {
        tabs.forEach(function (t) { t.classList.toggle('is-active', t.dataset.tab === name); });
        tabIndicator.style.transform = 'translateX(' + (name === 'register' ? '100%' : '0') + ')';
        forms.forEach(function (f) {
          var on = f.dataset.form === name;
          f.classList.toggle('is-active', on);
          f.setAttribute('aria-hidden', on ? 'false' : 'true');
        });
        switches.forEach(function (s) { s.hidden = s.dataset.switch !== name; });
        setFormsHeight(animateHeight !== false);
      }

      function ensureOverlay() {
        if (overlay) return;
        overlay = document.createElement('div');
        overlay.className = 'slam-ao';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Fiókom');
        overlay.innerHTML =
          '<div class="slam-ao-bar"><div class="slam-ao-in">' +
            '<button type="button" class="slam-ao-back" aria-label="Vissza">' + ARROW + '</button>' +
            '<span class="slam-ao-bar-title">Fiókom</span>' +
          '</div></div>' +
          '<div class="slam-ao-body">' +
            '<div class="slam-ao-card" data-nz="tolt" hidden>' +
              '<p class="slam-ao-tolt">Fiók lekérdezése</p>' +
            '</div>' +
            '<div class="slam-ao-card" data-nz="belepes">' +
              '<p class="slam-ao-eyebrow">SLAM FióKOM</p>' +
              '<h2 class="slam-ao-heading">Üdvözlünk a <span>SLAM</span>-en!</h2>' +
              '<div class="slam-ao-err" hidden></div>' +
              '<div class="slam-ao-tabs">' +
                '<span class="slam-ao-tab-indicator"></span>' +
                '<button type="button" class="slam-ao-tab is-active" data-tab="login">Bejelentkezés</button>' +
                '<button type="button" class="slam-ao-tab" data-tab="register">Regisztráció</button>' +
              '</div>' +
              '<div class="slam-ao-forms">' +
                '<form class="slam-ao-form is-active" data-form="login">' +
                  '<label class="slam-ao-field"><span>E-mail cím</span><span class="slam-ao-input-wrap">' + EMAIL_ICO + '<input type="email" name="email" autocomplete="email" placeholder="nev@example.com" required></span></label>' +
                  '<label class="slam-ao-field"><span>Jelszó</span><span class="slam-ao-input-wrap">' + LOCK_ICO + '<input type="password" name="password" autocomplete="current-password" placeholder="••••••••" required></span></label>' +
                  '<div class="slam-ao-row">' +
                    '<label class="slam-ao-check"><input type="checkbox" name="remember"><span>Emlékezz rám</span></label>' +
                    '<a href="#" class="slam-ao-link">Elfelejtett jelszó?</a>' +
                  '</div>' +
                  '<button type="submit" class="slam-ao-submit"><span>Bejelentkezés</span>' + GO_ICO + '</button>' +
                '</form>' +
                '<form class="slam-ao-form" data-form="register" aria-hidden="true">' +
                  '<label class="slam-ao-field"><span>Teljes név</span><span class="slam-ao-input-wrap">' + USER_ICO + '<input type="text" name="name" autocomplete="name" placeholder="Kovács Anna" required></span></label>' +
                  '<label class="slam-ao-field"><span>E-mail cím</span><span class="slam-ao-input-wrap">' + EMAIL_ICO + '<input type="email" name="email" autocomplete="email" placeholder="nev@example.com" required></span></label>' +
                  '<label class="slam-ao-field"><span>Jelszó</span><span class="slam-ao-input-wrap">' + LOCK_ICO + '<input type="password" name="password" autocomplete="new-password" placeholder="••••••••" required></span></label>' +
                  '<label class="slam-ao-field"><span>Jelszó megerősítése</span><span class="slam-ao-input-wrap">' + LOCK_ICO + '<input type="password" name="password2" autocomplete="new-password" placeholder="••••••••" required></span></label>' +
                  '<button type="submit" class="slam-ao-submit"><span>Fiók létrehozása</span>' + GO_ICO + '</button>' +
                '</form>' +
              '</div>' +
              '<p class="slam-ao-switch" data-switch="login">Még nincs fiókod?<button type="button" data-goto="register">Regisztrálj</button></p>' +
              '<p class="slam-ao-switch" data-switch="register" hidden>Már van fiókod?<button type="button" data-goto="login">Jelentkezz be</button></p>' +
            '</div>' +
            '<div class="slam-ao-card" data-nz="profil" hidden></div>' +
          '</div>';
        document.body.appendChild(overlay);

        tabs = Array.prototype.slice.call(overlay.querySelectorAll('.slam-ao-tab'));
        tabIndicator = overlay.querySelector('.slam-ao-tab-indicator');
        forms = Array.prototype.slice.call(overlay.querySelectorAll('.slam-ao-form'));
        formsWrap = overlay.querySelector('.slam-ao-forms');
        switches = Array.prototype.slice.call(overlay.querySelectorAll('.slam-ao-switch'));

        tabs.forEach(function (t) { t.addEventListener('click', function () { activate(t.dataset.tab); }); });
        overlay.querySelectorAll('[data-goto]').forEach(function (b) {
          b.addEventListener('click', function () { activate(b.dataset.goto); });
        });
        /* ---------- VALÓDI űrlapkezelés ---------- */
        var loginForm = overlay.querySelector('.slam-ao-form[data-form="login"]');
        var regForm   = overlay.querySelector('.slam-ao-form[data-form="register"]');

        loginForm.addEventListener('submit', function (e) {
          e.preventDefault();
          hibaMegjelenit('');
          var btn = loginForm.querySelector('.slam-ao-submit');
          gombVar(btn, true);
          fiokHivas('bejelentkezes', 'POST', {
            email: loginForm.elements.email.value.trim(),
            jelszo: loginForm.elements.password.value,
            remember: loginForm.elements.remember.checked
          }).then(function (j) {
            gombVar(btn, false);
            if (!j.ok) { hibaMegjelenit(j.err || 'Sikertelen belépés.'); return; }
            loginForm.elements.password.value = '';
            belepve(j);
          }, function (err) { gombVar(btn, false); hibaMegjelenit(err.message); });
        });

        regForm.addEventListener('submit', function (e) {
          e.preventDefault();
          hibaMegjelenit('');
          var p1 = regForm.elements.password.value, p2 = regForm.elements.password2.value;
          if (p1.length < 8) { hibaMegjelenit('A jelszó legalább 8 karakter legyen.'); regForm.elements.password.focus(); return; }
          if (p1 !== p2) { hibaMegjelenit('A két jelszó nem egyezik.'); regForm.elements.password2.focus(); return; }
          var btn = regForm.querySelector('.slam-ao-submit');
          gombVar(btn, true);
          fiokHivas('regisztracio', 'POST', {
            nev: regForm.elements.name.value.trim(),
            email: regForm.elements.email.value.trim(),
            jelszo: p1
          }).then(function (j) {
            gombVar(btn, false);
            if (!j.ok) { hibaMegjelenit(j.err || 'Nem sikerült a regisztráció.'); return; }
            belepve(j);
          }, function (err) { gombVar(btn, false); hibaMegjelenit(err.message); });
        });

        overlay.querySelector('.slam-ao-back').addEventListener('click', function () { toggle(false); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
        window.addEventListener('resize', function () { if (overlay.classList.contains('is-open')) setFormsHeight(false); });

        activate('login', false);
      }

      function toggle(open) {
        if (open) {
          ensureOverlay();
          overlay.classList.add('is-open');
          document.body.classList.add('slam-so-lock');
          hibaMegjelenit('');

          function fokusz() {
            setTimeout(function () {
              var first = FELHASZNALO
                ? overlay.querySelector('.slam-ao-logout')
                : overlay.querySelector('[data-nz="belepes"] .slam-ao-form.is-active input');
              if (first) first.focus();
            }, 30);
          }

          if (!FIOK_BETOLTVE) {
            nezet('tolt');
            fiokHivas('me', 'GET').then(function (j) {
              belepve({ user: (j.ok && j.user) ? j.user : null });
              fokusz();
            }, function () {
              /* nincs backend (pl. statikus tárhely): ne blokkoljuk —
                 a bejelentkezés a hibát maga fogja megmutatni */
              FELHASZNALO = null;
              nezet('belepes');
              fokusz();
            });
          } else {
            nezet(FELHASZNALO ? 'profil' : 'belepes');
            /* a munkamenet-ellenőrzés az oldal betöltésekor fut (overlay
               még nincs), ezért a profilkártya csak itt, a első megnyitás
               töltődik ki — utána minden megnyitás frissül */
            if (FELHASZNALO) renderProfil();
            fokusz();
          }
        } else if (overlay && overlay.classList.contains('is-open')) {
          overlay.classList.remove('is-open');
          document.body.classList.remove('slam-so-lock');
          if (link) link.focus();
        }
      }

      /* A gombot esemény-delegálással kapjuk el a document-en, capture
        fázisban — ez attól függetlenül működik, hogy a Fiókom gombot
        pontosan melyik szelektor/osztály építi fel, és akkor is, ha a
        SvelteKit router újra lerendereli az elemet. A capture fázis
        biztosítja, hogy a mi kezelőnk fusson le előbb, mint a keret
        saját (nem-capture) navigációs kattintás-figyelője. */
      document.addEventListener('click', function (e) {
        if (e.target.closest('.slam-ao')) return; /* a felugró ablakon belüli kattintásokat a saját gombjai kezelik */
        var el = e.target.closest(
          '#slam-custom-header .slam-nav-account, .slamp-account-pill, [aria-label="Fiókom"], [aria-label="Fiók"], [aria-label="fiókom"]'
        );
        if (!el) {
          /* utolsó mentsvár: ha a fenti szelektorok egyike sem talál (pl. a
            custom-header.js más osztálynevet/struktúrát épít), próbáljuk
            a látható "Fiókom" feliratú gomb/link szövege alapján. */
          var cand = e.target.closest('a, button');
          if (cand && cand.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'fiókom') el = cand;
        }
        if (!el) return;
        console.log('[SLAM fiókom-overlay] gombra kattintva, overlay nyitása:', el);
        e.preventDefault();
        e.stopPropagation();
        link = el;
        toggle(true);
      }, true);
      /* =========================================================
        KEDVENCEK + ÉRTESÍTÉSEK (2026-10)
        • csillag a műsor/DJ/cikk kártyákon → mentés a fiókba
        • harang a profilban: „Szólj, ha kezdődik!" (Notification)
        • az értesítés-ütemező a műsorrendből (SLAM_SCHEDULE/SHOWS)
          számolja a kezdést, és kedvencenként 1 értesítés/nap
      ========================================================= */
      var KEDV_STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1-5.5-2.9L6.5 20l1-6.1L3 9.5l6.3-.9z"/></svg>';

      function kedvencSlug(s) {
        return String(s == null ? '' : s).toLowerCase()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      }

      function kedvencIndex(azon) {
        var l = (FELHASZNALO && FELHASZNALO.kedvencek) || [];
        for (var i = 0; i < l.length; i++) if (l[i].azonosito === azon) return i;
        return -1;
      }

      function kedvencMent() {
        if (!FELHASZNALO) return;
        fiokHivas('mentes', 'POST', { kedvencek: FELHASZNALO.kedvencek || [] }).then(function (j) {
          if (j && j.ok && j.user) FELHASZNALO = j.user;
        });
      }

      function kedvencCsillagokFrissit() {
        Array.prototype.forEach.call(document.querySelectorAll('.slam-kedv-csillag'), function (b) {
          var on = kedvencIndex(b.dataset.kedvAzon) >= 0;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      function kedvencKattint(adat) {
        if (!FELHASZNALO) {
          /* nincs bejelentkezve → felajánljuk a belépést */
          toggle(true);
          setTimeout(function () { hibaMegjelenit('Jelentkezz be, hogy elmented a kedvenceidet!'); }, 150);
          return;
        }
        var i = kedvencIndex(adat.azonosito);
        if (i >= 0) FELHASZNALO.kedvencek.splice(i, 1);
        else (FELHASZNALO.kedvencek = FELHASZNALO.kedvencek || []).push(adat);
        kedvencCsillagokFrissit();
        kedvencMent();
        var prof = overlay && overlay.querySelector('[data-nz="profil"]');
        if (prof && !prof.hasAttribute('hidden')) renderProfil();
      }

      /* ---------- csillag-beszúrás a kártyákra ----------
        A listák JS-ből épülnek (musorrend/musorok/djs/blogs), ezért
        a kártyák megjelenése UTÁN szúrjuk be a csillagokat, és
        MutationObserver-rel figyeljük az újabb tartalmat. */
      var KEDV_KARTYAK = [
        { szelektor: '.show-row', tipus: 'musor', cim: '.show-row-name' },
        { szelektor: '.ms-card',  tipus: 'musor', cim: '.ms-card-title' },
        { szelektor: '.djk-card', tipus: 'dj',    cim: '.djk-card-name' },
        { szelektor: '.blg-card', tipus: 'cikk',  cim: '.blg-card-title' }
      ];

      function kedvencKartyakFeldolgoz() {
        /* bejelentkezés NÉLKÜL nincsenek csillagok — a korábban
           beszúrtakat is leszedjük (kijelentkezés, fióktörlés) */
        if (!FELHASZNALO) {
          Array.prototype.forEach.call(document.querySelectorAll('.slam-kedv-csillag'), function (b) {
            if (b.parentNode) b.parentNode.removeChild(b);
          });
          return;
        }
        KEDV_KARTYAK.forEach(function (hely) {
          Array.prototype.forEach.call(document.querySelectorAll(hely.szelektor), function (kartya) {
            if (kartya.querySelector('.slam-kedv-csillag')) return;
            var cimEl = hely.cim ? kartya.querySelector(hely.cim) : null;
            var nev = (cimEl ? cimEl.textContent : (kartya.textContent || ''))
              .replace(/\s+/g, ' ').trim();
            if (!nev) return;
            var azon = kedvencSlug(nev);
            if (!azon) return;
            /* a kártya maga a link (a), különben az első belső link */
            var link = '';
            if (kartya.tagName === 'A') link = kartya.getAttribute('href') || '';
            else { var belso = kartya.querySelector('a'); if (belso) link = belso.getAttribute('href') || ''; }

            /* a csillag abszolút pozícióban ül a kártyán — a static
               szülőhöz (pl. .blg-card) adjunk relatív alapot */
            if (getComputedStyle(kartya).position === 'static') kartya.style.position = 'relative';

            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'slam-kedv-csillag';
            b.innerHTML = KEDV_STAR;
            b.dataset.kedvAzon = azon;
            b.title = 'Kedvenc: ' + nev;
            b.setAttribute('aria-label', 'Kedvenc jelölés: ' + nev);
            b.addEventListener('click', function (e) {
              e.preventDefault();
              e.stopPropagation();
              kedvencKattint({ tipus: hely.tipus, azonosito: azon, nev: nev, link: link });
            });
            kartya.appendChild(b);
          });
        });
        kedvencCsillagokFrissit();
      }

      (function () {
        var varo = null;
        function ujra() {
          if (varo) clearTimeout(varo);
          varo = setTimeout(kedvencKartyakFeldolgoz, 150);
        }
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', kedvencKartyakFeldolgoz);
        } else {
          kedvencKartyakFeldolgoz();
        }
        try {
          new MutationObserver(ujra).observe(document.documentElement, { childList: true, subtree: true });
        } catch (e) {}
      })();

      /* ---------- ÉRTESÍTÉSEK ---------- */
      function ertesitesEngedelyKer() {
        if (typeof Notification === 'undefined') return Promise.resolve('unsupported');
        if (Notification.permission === 'granted') return Promise.resolve('granted');
        if (Notification.permission === 'denied') return Promise.resolve('denied');
        try { return Notification.requestPermission(); }
        catch (e) { return Promise.resolve('denied'); }
      }

      /* megnézi: van-e olyan KEDVENC műsor, aminek most (vagy az
        elmúlt 1 percben) kezdődött az adása, és az értesítés be van
        kapcsolva — ilyenkor 1 Notification / műsor / nap */
      function ertesitesFigyel() {
        if (!FELHASZNALO) return;
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
        var bs = FELHASZNALO.beallitasok || {};
        var jelolt = (FELHASZNALO.kedvencek || []).filter(function (k) {
          return k.tipus === 'musor' && bs['ert_' + k.azonosito];
        });
        if (!jelolt.length) return;

        /* mai műsorrend — az admin-felületről frissülő SLAM_SCHEDULE
          az elsődleges, a heti SHOWS-sablon a tartalék */
        var lista = null;
        try {
          if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE && SLAM_SCHEDULE.getShowsFor) {
            lista = SLAM_SCHEDULE.getShowsFor(new Date());
          } else if (typeof SHOWS !== 'undefined' && SHOWS) {
            lista = SHOWS[(new Date().getDay() + 6) % 7];
          }
        } catch (e) { return; }
        if (!lista || !lista.length) return;

        var most = new Date();
        var mostP = most.getHours() * 60 + most.getMinutes();
        var nap = most.getFullYear() + '-' + (most.getMonth() + 1) + '-' + most.getDate();

        jelolt.forEach(function (k) {
          for (var i = 0; i < lista.length; i++) {
            var s = lista[i];
            if (!s || !s.time || (s.name && kedvencSlug(s.name) !== k.azonosito)) continue;
            var p = String(s.time).split(':');
            var kezdet = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
            var delta = mostP - kezdet;
            if (delta < 0 || delta > 1) continue;   /* még nem, vagy már régen kezdődött */
            var kulcs = 'slam_ert_' + k.azonosito + '_' + nap;
            try { if (localStorage.getItem(kulcs)) return; localStorage.setItem(kulcs, String(Date.now())); }
            catch (e) {}
            try {
              var n = new Notification('Most kezdődik: ' + k.nev, {
                body: s.time + (s.end ? ' – ' + s.end : '') + ' · SLAM Rádió',
                icon: 'img/01/logomenuhoz.png',
                tag: 'slam-ert-' + k.azonosito
              });
              n.onclick = function () { window.focus(); };
            } catch (e) {}
            break;
          }
        });
      }

      /* percenként + az oldal megnyitásakor is ellenőrzünk */
      setInterval(function () { try { ertesitesFigyel(); } catch (e) {} }, 60000);
      setTimeout(function () { try { ertesitesFigyel(); } catch (e) {} }, 5000);

      /* A csillagok (és a profilbeli funkciók) csak bejelentkezve jelenhetnek
         meg, ezért NEM a Fiókom megnyitásakor, hanem az oldal betöltésekor
         lekérdezzük a munkamenetet — így a belépett hallgató rögtön látja a
         csillagokat, aki pedig nincs belépve, az egyáltalán nem. (Statikus
         tárhelyen, ahol nincs fiók-backend, egyszerűen nem lesz csillag.) */
      if (!FIOK_BETOLTVE) {
        fiokHivas('me', 'GET').then(function (j) {
          belepve({ user: (j.ok && j.user) ? j.user : null });
        }, function () { /* nincs backend → kijelentkezve marad, nincs csillag */ });
      }

      console.log('[SLAM fiókom-overlay] script betöltve és figyel a kattintásra');
    })();

  /* =========================================================
    SLAM — a mini lejátszó borítójának összekötése a most szóló
    műsorral.

    Az oldal maga ('updateLiveHero') már kibocsát egy
    'slam:now-playing' eseményt a mai műsorrend (SHOWS/DJ_PHOTOS)
    alapján — ebben benne van a most élő műsor fotója is
    (d.photo), ha van neki. Ezt eddig csak a TELJES képernyős
    lejátszó használta fel; ez a script ugyanezt köti be az ÚJ
    (slamp-*) mini-sávba is:

      - ha van fotó a mai műsorhoz (pl. PROTOKOL BY WEEKENDER
        DJ-fotója) -> az jelenik meg a borító-négyzetben, kitöltve
      - ha nincs   -> a nagy, a sáv teteje fölé kilógó SLAM-logó
        (img/01/logos.png, a két pöttyös verzió)

    Az esemény percenként újra lefut, tehát műsorváltáskor a
    borító is automatikusan frissül/vált.
    ========================================================= */
  (function () {
    var FALLBACK_ART = '/img/01/logos.png';
    var lastPhoto = null;

    function applyArt(photoUrl) {
      var artEl = document.querySelector('.slamp-art');
      if (!artEl) return false;

      var img = artEl.querySelector('img.slamp-art-img');
      if (!img) {
        artEl.innerHTML = '';
        img = document.createElement('img');
        img.className = 'slamp-art-img';
        img.alt = '';
        artEl.appendChild(img);
      }

      var src = photoUrl || FALLBACK_ART;
      if (img.getAttribute('src') !== src) img.src = src;
      artEl.classList.toggle('has-photo', !!photoUrl);
      artEl.classList.toggle('has-logo', !photoUrl);
      return true;
    }

    document.addEventListener('slam:now-playing', function (e) {
      var d = e.detail || {};
      var trk = window.SLAM_TRACK || null;
      /* archív módban a felvétel borítója kell — a régi élő szám képe nem */
      lastPhoto = window.SLAM_ARCHIVE_ON
        ? ((trk && trk.art) || d.photo || null)
        : ((trk && trk.art) || window.SLAM_TRACK_ART || d.photo || null);
      applyArt(lastPhoto);

      var titleEl = document.querySelector('.slamp-meta-title');
      var subEl = document.querySelector('.slamp-meta-sub');
      var statusEl = document.querySelector('.slamp-status-label');
      if (titleEl) titleEl.textContent = (trk && trk.title) || d.name || 'SLAM';
      if (subEl) subEl.textContent = d.dj || 'Élő adás';
      if (statusEl) {
        statusEl.textContent = (trk && trk.artist)
          ? trk.artist
          : ((d.time && d.end)
            ? (d.time + ' - ' + d.end)
            : (d.current ? 'Élő adás' : 'Most szól'));
      }
    });

    /* új szám borítója azonnal megjelenik a mini sávon is */
    document.addEventListener('slam:track-art', function (e) {
      var url = e.detail && e.detail.url;
      if (!url) return;
      if (window.SLAM_ARCHIVE_ON) return;   /* archív borító nem cserélhető le élő száméra */
      lastPhoto = url;
      applyArt(url);
    });

    /* a slamp-art elem (és az első 'slam:now-playing' esemény) csak
      kis késéssel épül fel/fut le -> néhányszor újrapróbáljuk, hogy
      biztosan legyen kép (valódi fotó VAGY a logó-fallback) akkor is,
      ha ez a script hamarabb töltődött be, mint a lejátszó DOM-ja */
    var tries = 0;
    var iv = setInterval(function () {
      tries += 1;
      if (applyArt(lastPhoto) || tries > 30) clearInterval(iv);
    }, 200);
  })();

  /* =========================================================
    SLAM — a hangerő-ikon most már követi a csúszka állását:
    néma / halk / hangos ikon a slamp-vol-range értéke (és a
    némítás gomb) alapján, ugyanazon a slamp-vol-icon SVG-n belül.
    ========================================================= */
  (function () {
    var ICONS = {
      muted: '<path d="M3 9v6h4l5 5V4L7 9H3z"></path>' +
            '<line x1="22" y1="9" x2="16" y2="15"></line>' +
            '<line x1="16" y1="9" x2="22" y2="15"></line>',
      low:   '<path d="M3 9v6h4l5 5V4L7 9H3z"></path>' +
            '<path d="M16 8a5 5 0 0 1 0 8"></path>',
      high:  '<path d="M3 9v6h4l5 5V4L7 9H3z"></path>' +
            '<path d="M16 8a5 5 0 0 1 0 8"></path>' +
            '<path d="M19.5 5a9 9 0 0 1 0 14"></path>'
    };

    function wire() {
      var range = document.querySelector('.slamp-vol-range');
      var icon = document.querySelector('.slamp-vol-icon');
      var svg = icon && icon.querySelector('svg');
      if (!range || !icon || !svg) return false;
      if (icon.dataset.iconSynced) return true; /* ne kössük be kétszer */
      icon.dataset.iconSynced = '1';

      function update() {
        var muted = !!(window.audio && window.audio.muted);
        var vol = parseFloat(range.value);
        var key = (muted || vol <= 0) ? 'muted' : (vol <= 0.5 ? 'low' : 'high');
        if (svg.getAttribute('data-state') !== key) {
          svg.setAttribute('data-state', key);
          svg.innerHTML = ICONS[key];
        }
      }

      range.addEventListener('input', update);
      icon.addEventListener('click', function () {
        /* a meglévő némítás-kapcsoló után frissítjük az ikont */
        setTimeout(update, 0);
      });
      if (window.audio) {
        window.audio.addEventListener('volumechange', update);
      }
      update();
      return true;
    }

    if (!wire()) {
      var t = 0;
      var iv2 = setInterval(function () {
        t += 1;
        if (wire() || t > 40) clearInterval(iv2);
      }, 200);
    }
  })();


/* ============================================================
  SLAM — közös FOOTER injektálása minden oldalon.
  A footer HTML-je (index.html-ről emelve ki) itt van EGY helyen;
  minden oldal csak egy <div id="slam-footer-mount"></div> elemet
  tesz ki magának, ide kerül be ugyanaz a footer.
  ============================================================ */
(function () {
  var FOOTER_HTML = `            <footer class="footer svelte-tk8rio">
              <div class="footer-main svelte-tk8rio">
                <div class="footer-left svelte-tk8rio">
                  <!-- <div style="display: contents; --width:6.5rem;"><img
                      class="umbraco-image svelte-1k6vkv6" alt="SLAM! Logo RGB Wit"
                      src="slam/slam-logo.png"
                      loading="lazy"></div> -->
                  <div style="display: contents; --width:35rem;"><img
                      class="umbraco-image svelte-1k6vkv6" alt="SLAM! We. Love. Music." sizes="2000px" src="/img/01/logo.png"
                      loading="lazy" style=""></div>
                  <div class="socials svelte-tk8rio">
                    <div class="socials-title svelte-tk8rio" data-svelte-h="svelte-qyha62">Kövess minket a neten!</div>
                    <div class="socials-list svelte-tk8rio"> <a class="button rounded   svelte-3awqp0"
                        data-variant="primary" href="https://www.instagram.com/slamwelovemusic/"
                        target="_blank" type="button">
                        <div class="social-icon svelte-tk8rio">
                          <div style="display: contents; --size:2rem;"><svg
                              style="width: var(--size, 2.4rem); height: var(--size, 2.4rem)"
                              viewBox="0 0 17 16" fill="none">
                              <path
                                d="M8.71158 2.53448C10.4917 2.53448 10.7025 2.54125 11.4055 2.57333C12.0555 2.60299 12.4085 2.7116 12.6434 2.80287C12.9546 2.92381 13.1767 3.0683 13.4099 3.30157C13.6432 3.53485 13.7877 3.75695 13.9086 4.06811C13.9999 4.30305 14.1085 4.65605 14.1382 5.30601C14.1703 6.00901 14.177 6.21985 14.177 7.99993C14.177 9.78002 14.1703 9.99085 14.1382 10.6938C14.1085 11.3438 13.9999 11.6968 13.9086 11.9318C13.7877 12.2429 13.6432 12.465 13.4099 12.6983C13.1767 12.9316 12.9546 13.0761 12.6434 13.197C12.4085 13.2883 12.0555 13.3969 11.4055 13.4265C10.7026 13.4586 10.4918 13.4654 8.71158 13.4654C6.93138 13.4654 6.72055 13.4586 6.01768 13.4265C5.36769 13.3969 5.01469 13.2883 4.77978 13.197C4.4686 13.0761 4.24649 12.9316 4.01321 12.6983C3.77994 12.465 3.63545 12.2429 3.51454 11.9318C3.42324 11.6968 3.31463 11.3438 3.28497 10.6939C3.2529 9.99085 3.24612 9.78002 3.24612 7.99993C3.24612 6.21985 3.2529 6.00901 3.28497 5.30604C3.31463 4.65605 3.42324 4.30305 3.51454 4.06811C3.63545 3.75695 3.77994 3.53485 4.01321 3.30157C4.24649 3.0683 4.4686 2.92381 4.77978 2.80287C5.01469 2.7116 5.36769 2.60299 6.01766 2.57333C6.72066 2.54125 6.93149 2.53448 8.71158 2.53448ZM8.71158 1.33325C6.901 1.33325 6.674 1.34093 5.96293 1.37337C5.25331 1.40576 4.76872 1.51844 4.34464 1.68326C3.90625 1.85363 3.53447 2.08158 3.16385 2.4522C2.79323 2.82282 2.56527 3.19461 2.3949 3.633C2.23009 4.05707 2.11741 4.54167 2.08501 5.25129C2.05257 5.96233 2.04492 6.18936 2.04492 7.99993C2.04492 9.8105 2.05257 10.0375 2.08501 10.7486C2.11741 11.4582 2.23009 11.9428 2.3949 12.3669C2.56527 12.8052 2.79323 13.177 3.16385 13.5477C3.53447 13.9183 3.90625 14.1462 4.34464 14.3166C4.76872 14.4814 5.25331 14.5941 5.96293 14.6265C6.674 14.6589 6.901 14.6666 8.71158 14.6666C10.5221 14.6666 10.7492 14.6589 11.4602 14.6265C12.1698 14.5941 12.6544 14.4814 13.0785 14.3166C13.5169 14.1462 13.8887 13.9183 14.2593 13.5477C14.6299 13.177 14.8579 12.8053 15.0283 12.3669C15.1931 11.9428 15.3057 11.4582 15.3381 10.7486C15.3706 10.0375 15.3783 9.8105 15.3783 7.99993C15.3783 6.18936 15.3706 5.96233 15.3381 5.25129C15.3057 4.54167 15.1931 4.05707 15.0283 3.633C14.8579 3.19461 14.6299 2.82282 14.2593 2.4522C13.8887 2.08158 13.5169 1.85363 13.0785 1.68326C12.6544 1.51844 12.1698 1.40576 11.4602 1.37337C10.7492 1.34093 10.5221 1.33325 8.71158 1.33325ZM8.71158 4.5765C6.82087 4.5765 5.28814 6.10923 5.28814 7.99993C5.28814 9.89063 6.82087 11.4234 8.71158 11.4234C10.6023 11.4234 12.135 9.89063 12.135 7.99993C12.135 6.10923 10.6023 4.5765 8.71158 4.5765ZM8.71158 10.2222C7.48428 10.2222 6.48934 9.22722 6.48934 7.99993C6.48934 6.77264 7.48428 5.7777 8.71158 5.7777C9.93887 5.7777 10.9338 6.77264 10.9338 7.99993C10.9338 9.22722 9.93887 10.2222 8.71158 10.2222ZM13.0703 4.44124C13.0703 4.88308 12.7121 5.24126 12.2703 5.24126C11.8284 5.24126 11.4703 4.88308 11.4703 4.44124C11.4703 3.99941 11.8284 3.64126 12.2703 3.64126C12.7121 3.64126 13.0703 3.99941 13.0703 4.44124Z"
                                fill="currentColor"></path>
                            </svg></div>
                        </div>
                      </a> <a class="button rounded   svelte-3awqp0" data-variant="primary"
                        href="https://www.facebook.com/slamwelovemusic/" target="_blank" type="button">
                        <div class="social-icon svelte-tk8rio">
                          <div style="display: contents; --size:2rem;"><svg
                              style="width: var(--size, 2.4rem); height: var(--size, 2.4rem)"
                              viewBox="0 0 24 24" fill="none">
                              <path
                                d="M13.4186 22V13.0697H16.2326L16.8081 9.58706H13.4186V7.16169C13.4186 6.16667 13.8023 5.4204 15.3372 5.4204H17V2.24876C16.1047 2.12438 15.0814 2 14.186 2C11.2442 2 9.19767 3.74129 9.19767 6.85075V9.58706H6V13.0697H9.19767V22H13.4186Z"
                                fill="currentColor"></path>
                            </svg></div>
                        </div>
                      </a> <a class="button rounded   svelte-3awqp0" data-variant="primary"
                        href="https://www.youtube.com/@slamhu" target="_blank" type="button">
                        <div class="social-icon svelte-tk8rio">
                          <div style="display: contents; --size:2rem;"><svg
                              style="width: var(--size, 2.4rem); height: var(--size, 2.4rem)"
                              viewBox="0 0 17 16" fill="none">
                              <path fill-rule="evenodd" clip-rule="evenodd"
                                d="M14.1032 2.96546C14.7183 3.13011 15.2017 3.61347 15.3663 4.22854C15.6638 5.34225 15.665 7.66729 15.665 7.66729C15.665 7.66729 15.665 9.99234 15.3663 11.1061C15.2017 11.7211 14.7183 12.2045 14.1032 12.3691C12.9895 12.6678 8.52169 12.6678 8.52169 12.6678C8.52169 12.6678 4.05392 12.6678 2.9402 12.3691C2.32514 12.2045 1.84178 11.7211 1.67713 11.1061C1.37842 9.99234 1.37842 7.66729 1.37842 7.66729C1.37842 7.66729 1.37842 5.34225 1.67713 4.22854C1.84178 3.61347 2.32514 3.13011 2.9402 2.96546C4.05392 2.66675 8.52169 2.66675 8.52169 2.66675C8.52169 2.66675 12.9895 2.66675 14.1032 2.96546ZM10.8033 7.66751L7.09169 9.81024V5.52474L10.8033 7.66751Z"
                                fill="currentColor"></path>
                            </svg></div>
                        </div>
                      </a></div>
                  </div>
                </div>
                <div class="footer-right svelte-tk8rio">
                  <div class="links-table svelte-tk8rio">
                    <div class="link-header svelte-tk8rio">SLAM!</div> <a
                      class="link-item svelte-tk8rio" href="index.html">Kezdőlap</a> <a
                      class="link-item svelte-tk8rio" href="musorrend.html">Műsorrend</a> <a
                      class="link-item svelte-tk8rio" href="ontdek.html">Blog</a> <a
                      class="link-item svelte-tk8rio" href="esemenyek.html">Események</a>
                  </div>
                  <div class="links-table svelte-tk8rio">
                    <div class="link-header svelte-tk8rio">Általános linkek</div> <a
                      class="link-item svelte-tk8rio" href="hallgatas.html">Hallgatás</a> <a
                      class="link-item svelte-tk8rio" href="musorok.html">Műsorok</a> <a
                      class="link-item svelte-tk8rio" href="djs.html">DJ's</a> <a
                      class="link-item svelte-tk8rio" href="kapcsolat.html">Kapcsolat</a>
                  </div>
                </div>
              </div>
              <div class="footer-bottom svelte-tk8rio">
                <p>© SLAM 2026 - Minden jog fenntartva!</p>
              </div>
            </footer>`;

  function mountFooter() {
    var mount = document.getElementById('slam-footer-mount');
    if (!mount) return false;
    mount.outerHTML = FOOTER_HTML;
    return true;
  }

  if (!mountFooter()) {
    var tries = 0;
    var iv = setInterval(function () {
      tries += 1;
      if (mountFooter() || tries > 30) clearInterval(iv);
    }, 200);
  }
})();

/* ══ Teljes képernyős lejátszó: fejléc + alvásidőzítő cím (index.html-ből áthozva) ══ */
/* ── Teljes képernyős lejátszó: fejléc (logó, élő műsor, piros "Nézd élőben" gomb,
   haladás-sáv) + a referenciaképen látott ikonok. A műsor adatait a
   'slam:now-playing' eseményből, ennek hiányában a schedule-data.js-ből veszi. ── */
(function () {
  var TWITCH_URL = 'https://www.twitch.tv/slamhu';
  var PLAYLIST_URL = 'playlist.html';
  var ICONS = {
    muted: '<svg viewBox="0 0 24 24"><path d="M3.5 9.5h3.2l4.6-4v13l-4.6-4H3.5z"/><path d="M15.2 9.6l5.2 4.8M20.4 9.6l-5.2 4.8"/></svg>',
    loud: '<svg viewBox="0 0 24 24"><path d="M3.5 9.5h3.2l4.6-4v13l-4.6-4H3.5z"/><path d="M15 9.3a4 4 0 0 1 0 5.4"/><path d="M17.7 6.7a7.6 7.6 0 0 1 0 10.6"/></svg>',
    playlist: '<svg viewBox="70 118 390 290"><path d="M92 130c-8-4-14 2-14 11v103c0 9 6 15 14 11l84-50c10-6 10-24 0-30z"/><rect x="215" y="138" width="235" height="30" rx="15"/><rect x="215" y="215" width="235" height="30" rx="15"/><rect x="88" y="292" width="362" height="30" rx="15"/><rect x="88" y="369" width="362" height="30" rx="15"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M2 6.5h12.5a1.5 1.5 0 0 1 1.5 1.5v2.6l5.2-3.4a.3.3 0 0 1 .5.3v9.1a.3.3 0 0 1-.5.3L16 13.4V16a1.5 1.5 0 0 1-1.5 1.5H2A1.5 1.5 0 0 1 .5 16V8A1.5 1.5 0 0 1 2 6.5z"/></svg>'
  };

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toMins(t) { var p = String(t).split(':').map(Number); return p[0] * 60 + p[1]; }

  function showsFor(date) {
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.getShowsFor) {
      try { return SLAM_SCHEDULE.getShowsFor(date) || []; } catch (e) {}
    }
    var idx = date.getDay() === 0 ? 6 : date.getDay() - 1;
    return (typeof SHOWS !== 'undefined' && SHOWS[idx]) || [];
  }

  /* az éppen élő műsor (név, DJ, idősáv, fotó, haladás %) a műsorrendből */
  function scheduleNow() {
    var now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), list = showsFor(now);
    for (var i = 0; i < list.length; i++) {
      var s = list[i], st = toMins(s.time), en = toMins(s.end), n = nowM;
      if (en <= st) en += 1440;
      if (en > 1440 && nowM < st) n += 1440;
      if (n >= st && n < en) {
        return { name: s.name, dj: s.dj, time: s.time, end: s.end, photo: s.photo || '',
                 pct: Math.max(0, Math.min(100, (n - st) / (en - st) * 100)) };
      }
    }
    return null;
  }

  function init(player) {
    if (player.querySelector('.slam-fp-head')) return;

    /* ikonok cseréje a referencia szerinti (kitöltött) változatra */
    var vi = player.querySelectorAll('.slam-full-vol-icon');
    if (vi[0]) vi[0].innerHTML = ICONS.muted;
    if (vi[1]) vi[1].innerHTML = ICONS.loud;
    var pl = player.querySelector('[data-action="playlist"] svg');
    var lv = player.querySelector('[data-action="live"] svg');
    if (pl) pl.outerHTML = ICONS.playlist;
    if (lv) lv.outerHTML = ICONS.camera;

    var head = document.createElement('div');
    head.className = 'slam-fp-head';
    head.innerHTML =
      '<div class="slam-fp-logo" aria-hidden="true"><i></i><i></i></div>' +
      '<div class="slam-fp-show">' +
        '<span class="slam-fp-show-photo"></span>' +
        '<div class="slam-fp-show-text"><div class="slam-fp-show-name">SLAM</div><span class="slam-fp-show-time" hidden></span></div>' +
      '</div>' +
      '<a class="slam-fp-live" href="' + TWITCH_URL + '" target="_blank" rel="noopener noreferrer" aria-label="Nézd élőben a Twitch-en">' + ICONS.camera + '<span>Nézd élőben</span></a>' +
      '<div class="slam-fp-bar" aria-hidden="true"><i></i></div>';
    player.insertBefore(head, player.firstChild);

    /* A logos.png körül átlátszó üres szegély lehet, ezért apró pontokat mutatna.
       Betöltés után körbevágjuk a látható részre (canvas), így a pontok a
       referencia méretében jelennek meg. Ha ez nem sikerül (pl. file:// vagy hiányzó
       kép), a CSS-pontok maradnak. */
    (function () {
      var holder = head.querySelector('.slam-fp-logo');
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) return;
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var x = c.getContext('2d'); x.drawImage(img, 0, 0);
          var d = x.getImageData(0, 0, w, h).data, minX = w, minY = h, maxX = -1, maxY = -1, X, Y;
          for (Y = 0; Y < h; Y++) for (X = 0; X < w; X++) {
            if (d[(Y * w + X) * 4 + 3] > 12) {
              if (X < minX) minX = X; if (X > maxX) maxX = X;
              if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
            }
          }
          if (maxX < 0) return;
          var cw = maxX - minX + 1, ch = maxY - minY + 1;
          var o = document.createElement('canvas'); o.width = cw; o.height = ch;
          o.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
          holder.innerHTML = '<img src="' + o.toDataURL('image/png') + '" alt="">';
        } catch (e) { /* marad a CSS-pont változat */ }
      };
      img.src = 'img/01/logos.png';
    })();

    var nameEl = head.querySelector('.slam-fp-show-name');
    var timeEl = head.querySelector('.slam-fp-show-time');
    var photoEl = head.querySelector('.slam-fp-show-photo');
    var barEl = head.querySelector('.slam-fp-bar i');

    /* a PLAYLIST gomb a playlist.html oldalra visz (a slam-all.js saját "görgess a
       playlisthez" kezelője előtt, capture fázisban elkapjuk a kattintást) */
    player.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-action="playlist"]');
      if (!b || !player.contains(b)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.location.href = PLAYLIST_URL;
    }, true);

    /* az alsó "Nézd élőben" gomb ugyanarra a Twitch-csatornára visz */
    var liveBtn = player.querySelector('[data-action="live"]');
    if (liveBtn) {
      liveBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        window.open(TWITCH_URL, '_blank', 'noopener');
      });
    }

    function render(d) {
      nameEl.textContent = d.name || 'SLAM';
      if (d.time && d.end) { timeEl.textContent = d.time + ' - ' + d.end; timeEl.hidden = false; }
      else { timeEl.hidden = true; }
      var photo = d.photo || (d.dj && typeof DJ_PHOTOS !== 'undefined' && DJ_PHOTOS[d.dj]) || '';
      photoEl.innerHTML = photo ? '<img src="' + esc(photo) + '" alt="" onerror="this.remove()">' : '';
    }

    function refresh(evDetail) {
      /* archív felvétel szól: a fejléc a FELVÉTEL adatait mutatja,
         a 30 másodpercenkénti élő-frissítés nem írja felül */
      if (window.SLAM_ARCHIVE_ON) {
        var a = window.SLAM_ARCHIVE_ON;
        nameEl.textContent = a.title || 'Archívum';
        if (a.info) { timeEl.textContent = a.info; timeEl.hidden = false; }
        else { timeEl.hidden = true; }
        /* csak akkor épül újra a kép, ha még nincs vagy másik borító kell —
           így a 30 mp-enkénti frissítés nem tölti le újra minden alkalommal */
        var fpImg = photoEl.querySelector('img');
        if (a.art) {
          if (!fpImg || fpImg.getAttribute('src') !== a.art) {
            photoEl.innerHTML = '<img src="' + String(a.art).replace(/"/g, '&quot;') + '" alt="" onerror="this.remove()">';
          }
        } else if (fpImg) {
          photoEl.innerHTML = '';
        }
        return;
      }
      var s = scheduleNow(), d = evDetail || {};
      var out = {
        name: d.name || (s && s.name) || 'SLAM',
        dj: d.dj || (s && s.dj) || '',
        time: d.time || (s && s.name === (d.name || s.name) ? s.time : null),
        end: d.end || (s && s.name === (d.name || s.name) ? s.end : null),
        photo: d.photo || (s && s.name === (d.name || s.name) ? s.photo : ''),
        pct: d.progressPct != null ? d.progressPct : (s ? s.pct : null)
      };
      render(out);
    }

    document.addEventListener('slam:now-playing', function (e) { refresh(e.detail || {}); });
    refresh(null);
    setInterval(function () { refresh(null); }, 30000);
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.ready) SLAM_SCHEDULE.ready.then(function () { refresh(null); });
  }

  (function wait(n) {
    var p = document.querySelector('.slam-full-player');
    if (p) return init(p);
    if (n < 60) setTimeout(function () { wait(n + 1); }, 150);
  })(0);
})();

/* Az alvásidő-nézet címe: ALVÁSIDŐZÍTŐ (a slam-all.js által felépített elemet írjuk át). */
(function () {
  function fix() {
    var t = document.querySelector('.slam-sleep-title');
    var v = document.querySelector('.slam-sleep-view');
    if (!t && !v) return false;
    if (t) t.textContent = 'Alvásidőzítő';
    if (v) v.setAttribute('aria-label', 'Alvásidőzítő');
    return !!t;
  }
  (function wait(n) { if (!fix() && n < 80) setTimeout(function () { wait(n + 1); }, 250); })(0);
})();

/* ===== slam-gordules.js ===== */
/* ============================================================
   SLAM — gördülékeny oldalváltás

   Két dolog teszi észrevétlenné a váltást:
     1) ELŐRE-TÖLTÉS (prefetch): ha az egeret egy link fölé húzod,
        vagy a link csak megjelenik a képernyőn, lekérjük az oldalt
        — a böngésző HTTP-gyorsítótárába kerül, így a kattintás után
        NINCS betöltés, csak a megjelenés.
     2) VIEW TRANSITIONS: ahol a böngésző támogatja (Chrome, Edge,
        Safari 18+, Firefox), az oldalak közti váltás lágyan
        átúszik — nem „villan egyet és kész".
   Mindkettő önműködő; a lassú interneten is csak akkor indul, amikor
   van szabad sáv, és a prefers-reduced-motion beállítást tiszteli. ============ */
(function () {
  'use strict';
  if (!window.fetch || !document.addEventListener) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- 1) View Transitions (átúszás váltáskor) ---- */
  var css = [
    '@view-transition { navigation: auto; }',
    reduced ? '' : '::view-transition-old(root) { animation: slam-nav-out .16s ease both; }',
    reduced ? '' : '::view-transition-new(root) { animation: slam-nav-in .28s ease both; }',
    reduced ? '' : '@keyframes slam-nav-out { to { opacity: 0; transform: scale(.996); } }',
    reduced ? '' : '@keyframes slam-nav-in { from { opacity: 0; transform: scale(1.004); } }',
    '@media (prefers-reduced-motion: reduce) {' +
      ' ::view-transition-old(root), ::view-transition-new(root) { animation: none !important; } }'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---- 2) előre-töltés ---- */
  var done = Object.create(null);        /* url → már lekértük */
  var active = 0, MAX_ACTIVE = 3;
  var queue = [];

  function sameOrigin(url) {
    try { return new URL(url, location.href).origin === location.origin; } catch (e) { return false; }
  }

  function wanted(a) {
    if (!a || !a.href) return null;
    if (a.target === '_blank' || a.hasAttribute('download')) return null;
    if (a.hasAttribute('data-slam-no-prefetch')) return null;
    var href = a.href;
    if (!sameOrigin(href)) return null;
    var clean = href.split('#')[0].split('?')[0];
    if (!/\.html?$/.test(clean) && clean.slice(-1) !== '/') return null;
    if (done[href]) return null;
    return href;
  }

  function pump() {
    while (active < MAX_ACTIVE && queue.length) {
      var url = queue.shift();
      if (done[url]) continue;
      done[url] = true;
      active++;
      fetch(url, { credentials: 'same-origin' })
        .catch(function () {})
        .then(function () { active--; pump(); });
    }
  }
  function enqueue(url) { if (url && !done[url]) { queue.push(url); pump(); } }

  /* hover: azonnal, de rövid késleltetéssel (hogy a gyors görgetés
     ne indítson felesleges lekéréseket) */
  var hoverTimer = null;
  document.addEventListener('pointerover', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function () { enqueue(wanted(a)); }, 60);
  }, true);

  document.addEventListener('touchstart', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) enqueue(wanted(a));
  }, { passive: true, capture: true });

  /* a látható linkek előre, soron kívül — így a következő oldal
     többnyire már a zsebedben van, mielőtt kattintanál */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        enqueue(wanted(en.target));
        io.unobserve(en.target);
      });
    }, { rootMargin: '500px' });
    var obsAll = function () {
      var list = document.querySelectorAll('a[href]');
      for (var i = 0; i < list.length; i++) io.observe(list[i]);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', obsAll);
    else obsAll();
  }
})();

/* =========================================================
   ESEMÉNY-PLAYER POPUP (SLAM DANCE 1000 / HOUSE TOP 1000).
   Amikor a <html> megkapja a .slam-event osztályt (a
   schedule-data.js applyEventTheme-je teszi rá, amíg az esemény
   szól), a player popup a referencia szerint jelenik meg:
     • felső badge: műsorvezető-fotó + műsornév + idő-pirula +
       zöld haladás-sáv (.slam-evpopup-*),
     • jobb oldalon az esemény sávai pill-sorokban
       (.slam-full-schedule, amit a skin amúgy elrejt),
     • alul-jobbra az esemény logója (.slam-evpopup-logo).
   A MEGJELENÉST a slamcss-all.css esemény-téma rétege vezérli
   (oda vannak a szabályok), ez a blokk csak a TARTALOMAT tölti
   meg és percenként frissíti.
   ========================================================= */
(function () {
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toMins(t) {
    var p = String(t || '0:0').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  function ensure() {
    var fp = document.querySelector('.slam-full-player');
    if (!fp) return null;
    var cols = fp.querySelector('.slam-full-columns');
    if (cols) {
      /* BAL oldal: a player (borító + szöveg + hangerő + gombok) egy
         csoportban, mint a referencián. A felső műsor-badge-et a popup
         SAJÁT fejléce (.slam-fp-head) jeleníti meg — külön badge-t nem
         teszünk alá, az duplikátum lenne */
      if (!fp.querySelector('.slam-evpopup-left')) {
        var left = document.createElement('div');
        left.className = 'slam-evpopup-left';
        var art = cols.querySelector('.slam-full-art');
        var body = cols.querySelector('.slam-full-body');
        if (art) left.appendChild(art);
        if (body) left.appendChild(body);
        cols.insertBefore(left, cols.firstChild);
      }
      if (!fp.querySelector('.slam-evpopup-right')) {
        /* JOBB oszlop: a dal-lista + alatta a DANCE logó (1. referencia) */
        var right = document.createElement('div');
        right.className = 'slam-evpopup-right';
        var tl = document.createElement('div');
        tl.className = 'slam-evpopup-list';
        right.appendChild(tl);
        cols.appendChild(right);
      }
    }
    /* DANCE logó a jobb oszlopba, a lista ALÁ középre (nem a sarokba) */
    var logo = fp.querySelector('.slam-evpopup-logo');
    if (!logo) {
      logo = document.createElement('img');
      logo.className = 'slam-evpopup-logo';
      logo.alt = '';
    }
    var rightCol = fp.querySelector('.slam-evpopup-right');
    if (rightCol && logo.parentNode !== rightCol) rightCol.appendChild(logo);
    return fp;
  }

  function refresh() {
    var fp = ensure();
    if (!fp || typeof SLAM_SCHEDULE === 'undefined' || !SLAM_SCHEDULE.getShowsFor) return;
    var now = new Date();
    var nowM = now.getHours() * 60 + now.getMinutes();
    var list = [];
    try { list = SLAM_SCHEDULE.getShowsFor(now) || []; } catch (e) { return; }
    var cur = null, i, s, st, en, n;
    for (i = 0; i < list.length; i++) {
      s = list[i]; st = toMins(s.time); en = toMins(s.end);
      if (en <= st) en += 1440;
      n = nowM; if (en > 1440 && nowM < st) n += 1440;
      if (n >= st && n < en) { cur = { row: s, st: st, en: en, n: n }; break; }
    }
    var evId = cur && cur.row && cur.row.event;
    var ev = (evId && typeof SLAM_EVENTS !== 'undefined' && SLAM_EVENTS[evId]) ? SLAM_EVENTS[evId] : null;

    var logoEl = fp.querySelector('.slam-evpopup-logo');

    if (!ev) {
      /* nincs élő esemény: a CSS amúgy is rejt mindent */
      return;
    }
    /* a műsor-badge-et a popup saját fejléce (.slam-fp-head) jeleníti meg
       (fotó + név + idő-pirula + zöld haladás-sáv) — nem teszünk másodiket */
    if (logoEl && ev.logo) logoEl.src = ev.logo;
    loadTracks(fp);
  }

  /* az éppen szóló dal + két előző a playlist.json-ból (a radio-sync.js
     írja: items = [{time, artist, title, live}], legfrissebb elöl) */
  function loadTracks(fp) {
    var listEl = fp.querySelector('.slam-evpopup-list');
    if (!listEl) return;
    var p = (window.SLAM_ADATOK && SLAM_ADATOK.fajl)
      ? SLAM_ADATOK.fajl('playlist', 'playlist.json').then(JSON.parse)
      : fetch('playlist.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); });
    p.then(function (data) {
      var items = ((data && data.items) || []).slice(0, 3); /* éppen szóló + két előző */
      if (!items.length && data && data.current && data.current.title) items = [data.current];
      listEl.innerHTML = items.map(function (t, i) {
        /* DANCE 1000 — visszaszámlálás 1000-től, játszási sorrendben:
           a legfrissebb szám = 1000, alatta 999, 998 … mint a referencián */
        return '<div class="slam-ev-row">' +
          '<span class="slam-ev-num">' + (1000 - i) + '</span>' +
          '<span class="slam-ev-row-dots"><i></i><i></i></span>' +
          '<span class="slam-ev-row-name">' +
            '<span class="slam-ev-row-title">' + esc(t.title || '') + '</span>' +
            '<span class="slam-ev-row-dj">' + esc(t.artist || '') + '</span>' +
          '</span>' +
        '</div>';
      }).join('');
    }).catch(function () { /* nincs playlist-adat: csendesen üres marad */ });
  }

  function start() {
    refresh();
    document.addEventListener('slam:now-playing', refresh);
    [500, 1500, 3000].forEach(function (ms) { setTimeout(refresh, ms); });
    if (typeof SLAM_SCHEDULE !== 'undefined' && SLAM_SCHEDULE.ready) SLAM_SCHEDULE.ready.then(refresh);
    setInterval(refresh, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
