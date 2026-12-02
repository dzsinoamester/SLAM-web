#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   SLAM — BLOGCIKK-OLDAL GENERÁLÓ

   Mit csinál:
     1. lekéri a cikkeket ugyanabból a JSONBin-ből, amit az admin.html ír,
     2. minden cikkhez létrehoz egy önálló, teljes HTML-oldalt
        (saját fejléc, footer és lejátszó — ugyanaz, mint a többi oldalon),
     3. a fájl nevét a cím szlögjéből számolja: blogs/az-osszes-slam-musor.html
     4. az admin „Akciók” fülén felvett AKCIÓKHOZ is létrehoz egy-egy oldalt,
        a blogs/actions/ mappába: blogs/actions/hallgasd-nyaron-is.html

   Futtatás (a projekt gyökeréből):
       node blog-generalo.js

   Hol lesz a fájl?
     • nincs "Egyedi link" mező     → blogs/<szlög>.html
     • helyi .html link megadva     → ott (pl. artikelen/xxx.html) — így a
                                      régi, kézzel belinkelt cikkek is
                                      megkapják a saját oldalukat
     • külső (http/https) link      → kihagyva, a kártya oda mutat

   Akciók (blogs/actions/):
     • nincs "Link" megadva         → blogs/actions/<szlög>.html
     • bármilyen Link megadva       → kihagyva, a banner/kártya arra mutat
                                      (így a kézzel írt oldalakat sosem
                                      írja felül)

   További flag-ek:
       --torles    a törölt cikkekhez tartozó, itt generált fájlokat
                   is eltávolítja (alapból csak figyelmeztet rá)

   A blogkártyák linkelése (blogs.html / admin.html) UGYANEZZEL a
   slugify-al számol, így a kártya mindig a generált fájlra mutat.
   ══════════════════════════════════════════════════════════════════════ */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* A tároló HELYBEN van: a helyi-szerver.js szolgálja ki (node helyi-szerver.js)
   — GET nyilvános, a mentés az admin.html-ből megy ugyanoda.
   Felülírható: SLAM_ADATOK_URL környezeti változó (pl. a Vercel-oldal:
   https://slamradio.vercel.app/api/tarolo). */
const ADATOK_URL = process.env.SLAM_ADATOK_URL || 'http://127.0.0.1:8099/api/tarolo';

const ROOT = __dirname;
const GEN_DIR = 'blogs';               /* az új cikkek ide kerülnek */
const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június',
  'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];

/* ── kisegítők ─────────────────────────────────────────────────────── */

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/* AZONOS logika kell a blogs.html-ben és az admin.html-ben is! */
function slugify(str) {
  var s = String(str == null ? '' : str);
  if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); /* é, á, ó … */
  return s.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/, '');
}

function isExternal(link) { return /^https?:\/\//i.test(String(link || '').trim()); }
function isLocalHtml(link) {
  var l = String(link || '').trim();
  return !!l && !isExternal(l) && !/^[.#]/.test(l) && /\.html?$/i.test(l);
}

/* egy cikk fájljának helye a projektben (relatív útvonal, / -re bontva) */
function targetPath(p) {
  if (isLocalHtml(p.link)) return String(p.link).trim().replace(/\\/g, '/');
  var slug = slugify(p.cim) || slugify(p.id) || ('cikk-' + String(p.id || ''));
  return GEN_DIR + '/' + slug + '.html';
}

/* ── akciók: AZONOS logika, mint az index.html-ben és az admin.html-ben ── */
function actionHasPage(a) { return !String((a && a.link) || '').trim(); }
function actionTarget(a) {
  var slug = slugify(a.cim) || slugify(a.id) || ('akcio-' + String(a.id || ''));
  return GEN_DIR + '/actions/' + slug + '.html';
}
function actionHref(a) { return actionHasPage(a) ? actionTarget(a) : String(a.link).trim(); }
function postHref(p) { return isExternal(p.link) ? String(p.link).trim() : targetPath(p); }

var POST_OPTS = {
  backHref: 'blogs.html', backLabel: 'Vissza a bloghoz', endLabel: 'Összes cikk',
  relatedTitle: 'További cikkek', kategoria: '', hrefFor: postHref
};
var ACTION_OPTS = {
  backHref: 'index.html', backLabel: 'Vissza az akciókhoz', endLabel: 'Összes akció',
  relatedTitle: 'További akciók', kategoria: 'Akció', hrefFor: actionHref
};

function fmtDate(raw) {
  if (!raw) return '';
  var d = new Date(String(raw).replace(' ', 'T'));
  if (isNaN(d.getTime())) return '';
  return d.getFullYear() + '. ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + '.';
}
function isoDate(raw) {
  if (!raw) return '';
  var d = new Date(String(raw).replace(' ', 'T'));
  if (isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');
}

/* ── adatbetöltés ──────────────────────────────────────────────────── */

/* anti-bot kihívás megfejtése (ugyanaz, mint a radio-sync.js-ben):
   a szerver HTML-ben küldi a kulcs/IV/titkosított hármasát, a
   __test cookie értéke = az AES-128-CBC dekódolt tartalom hex formája */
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
  try {
    const d = crypto.createDecipheriv('aes-128-cbc', Buffer.from(ha, 'hex'), Buffer.from(hb, 'hex'));
    return Buffer.concat([d.update(Buffer.from(hc, 'hex')), d.final()]).toString('hex');
  } catch (e) { return null; }
}

let botCookie = null;

async function fetchAdatok() {
  let res = await fetch(ADATOK_URL, {
    headers: botCookie ? { 'Cookie': '__test=' + botCookie } : {}
  });
  let body = await res.text();
  /* anti-bot kihívás jött (HTML a JSON helyett) -> megfejtjük, újrapróbáljuk */
  if (body.indexOf('slowAES') > -1) {
    const home = await fetch(new URL(ADATOK_URL).origin + '/');
    botCookie = solveAntiBot(await home.text());
    if (!botCookie) throw new Error('anti-bot kihívás megfejtése sikertelen');
    res = await fetch(ADATOK_URL, { headers: { 'Cookie': '__test=' + botCookie } });
    body = await res.text();
  }
  if (!res.ok) throw new Error('adatok GET ' + res.status);
  return JSON.parse(body);
}

async function loadRecord() {
  var rec = await fetchAdatok();
  if (Array.isArray(rec)) return { posts: rec, actions: [] };
  return {
    posts: (rec && Array.isArray(rec.posts)) ? rec.posts : [],
    actions: (rec && Array.isArray(rec.actions)) ? rec.actions : []
  };
}

/* ── az oldal-sablon ───────────────────────────────────────────────── */

function articleHtml(p, all, target, opts) {
  opts = opts || POST_OPTS;
  /* Az oldal a blogs/ (vagy artikelen/) mappában lesz, a közös fejléc,
     footer és lejátszó viszont a gyökérből linkel RELATÍV útvonalakkal
     (index.html, musorrend.html, img/01/…). Ezt egyetlen <base> tag
     oldja meg: minden relatív hivatkozás a gyökérből oldódik, így a
     slam-all.js is működik. */
  var depth = target.split('/').length - 1;      /* blogs/x.html → 1 */
  var baseTag = depth > 0 ? '<base href="' + '../'.repeat(depth) + '">' : '';
  var cim = p.cim || 'Cím nélküli cikk';
  var leiras = p.leiras || '';
  var kep = p.kep || '';
  var tartalom = String(p.tartalom || '').trim() || ('<p>' + esc(leiras || 'Hamarosan.') + '</p>');
  var datum = fmtDate(p.datum);
  var kategoria = opts.kategoria || p.kategoria || '';

  /* a <base> miatt minden linket a gyökérhez képesten írunk ki */
  var blogsHref = opts.backHref;

  var others = all
    .filter(function (o) { return o && o.id !== p.id; })
    .sort(function (a, b) { return String(b.datum || '').localeCompare(String(a.datum || '')); })
    .slice(0, 3);

  var relatedHtml = others.map(function (o) {
    var href = opts.hrefFor(o);
    return '' +
      '<a class="art-rel-card" href="' + esc(href) + '">' +
        '<span class="art-rel-media">' +
          (o.kep ? '<img src="' + esc(o.kep) + '" alt="" loading="lazy" onerror="this.remove()">'
                 : '<span class="art-rel-media-empty"></span>') +
        '</span>' +
        '<span class="art-rel-title">' + esc(o.cim || '') + '</span>' +
      '</a>';
  }).join('');

  return `<!doctype html>
<html lang="hu">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(cim)} — SLAM</title>
  <link rel="shortcut icon" href="/img/ooslam-removebg-preview.png">
  <link rel="canonical" href="${esc(target)}">
  ${baseTag}
  <meta name="description" content="${esc(leiras || cim)}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(cim)}">
  <meta property="og:description" content="${esc(leiras || cim)}">
  ${kep ? `<meta property="og:image" content="${esc(kep)}">` : ''}

  <!-- Közös fejléc / footer / lejátszó: ugyanazok a fájlok, mint a kezdő oldalon
       (a <base> miatt relatív útvonalak is a gyökérből oldódnak) -->
  <link href="_app/immutable/assets/0.b9ef364e.css" rel="stylesheet">
  <link rel="stylesheet" href="_app/immutable/assets/slamcss-all.css?v=20261025a">
  <script src="_app/immutable/entry/slam-all.js?v=20261025a"></script>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap">

  <style>
    *, *::before, *::after { box-sizing: border-box; }

    :root {
      --art-gut: clamp(1.6rem, 4vw, 3.2rem);
      --art-green: #11e281;
      --art-col: 84rem;
    }

    .art-page { display: block; width: 100%; overflow-x: clip; }

    /* ---------- FEJLÉC: tömör kék sáv a cikk címével ---------- */
    .art-hero {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      background: linear-gradient(180deg, #0062f2 0%, #0545a8 100%);
      color: #fff;
      padding: clamp(3.2rem, 5vw, 5.6rem) 0 clamp(2.8rem, 4vw, 4.8rem);
    }
    .art-hero-rings {
      position: absolute;
      z-index: 1;
      right: -6%;
      top: -70%;
      width: 42%;
      aspect-ratio: 1 / 1;
      border-radius: 50%;
      background: radial-gradient(circle closest-side,
        rgba(255,255,255,.16) 0 40.84%,
        rgba(255,255,255,.11) 40.84% 61.71%,
        rgba(255,255,255,.07) 61.71% 80.63%,
        rgba(255,255,255,.04) 80.63% 100%);
      pointer-events: none;
    }
    .art-hero-inner {
      position: relative;
      z-index: 2;
      max-width: var(--art-col);
      margin: 0 auto;
      padding: 0 var(--art-gut);
    }
    .art-back {
      display: inline-flex;
      align-items: center;
      gap: .7rem;
      margin-bottom: clamp(1.6rem, 2.4vw, 2.4rem);
      font: 800 1.3rem/1 'Inter', var(--font-primary, sans-serif);
      letter-spacing: .06em;
      text-transform: uppercase;
      color: #fff;
      text-decoration: none;
      opacity: .9;
      transition: opacity .2s ease, gap .2s ease;
    }
    .art-back:hover { opacity: 1; gap: 1.1rem; }
    .art-back svg { width: 1.6rem; height: 1.6rem; }

    .art-kicker {
      display: flex;
      align-items: center;
      gap: 1.2rem;
      flex-wrap: wrap;
      margin-bottom: clamp(1rem, 1.6vw, 1.4rem);
    }
    .art-cat {
      display: inline-flex;
      align-items: center;
      height: max(26px, 2.4rem);
      padding: 0 1.3rem;
      background: #0b2a66;
      color: #fff;
      font: 800 max(12px, 1.15rem)/1 'Inter', var(--font-primary, sans-serif);
      letter-spacing: .01em;
      text-transform: uppercase;
      white-space: nowrap;
      border-radius: 999px;
      box-shadow:
        0 3px 4px -1px rgba(255, 255, 255, .65),
        0 0 5px rgba(255, 255, 255, .35);
      text-shadow: 0 2px 3px rgba(0, 0, 0, .25);
    }
    .art-date {
      font: 600 1.4rem/1 'Inter', var(--font-primary, sans-serif);
      color: rgba(255, 255, 255, .82);
    }

    .art-title {
      margin: 0;
      font: 800 clamp(2.4rem, 4.4vw, 4.6rem)/1.1 'Inter', var(--font-primary, sans-serif);
      letter-spacing: -.01em;
      text-transform: uppercase;
      color: #fff;
      text-shadow: 0 .2em .4em rgba(0, 28, 110, .4);
      max-width: 22ch;
    }
    .art-title::after {
      content: '';
      display: block;
      width: 3.2rem;
      height: .3rem;
      margin-top: 1.4rem;
      border-radius: 1rem;
      background: var(--art-green);
    }

    /* ---------- CIKK-TÖRZS ---------- */
    .art-main {
      max-width: var(--art-col);
      margin: 0 auto;
      padding: clamp(2.8rem, 4vw, 4.4rem) var(--art-gut) clamp(3.2rem, 5vw, 5rem);
    }

    .art-cover {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: clamp(1.6rem, 2vw, 2.4rem);
      margin-bottom: clamp(2.4rem, 3.4vw, 3.6rem);
      box-shadow: 0 24px 48px -24px rgba(0, 0, 0, .7);
      background: linear-gradient(165deg, #0260f0 0%, #0645a8 100%);
    }

    .art-content {
      max-width: var(--art-col);
      font: 400 clamp(1.6rem, 1.15vw, 1.8rem)/1.75 'Inter', var(--font-primary, sans-serif);
      color: rgba(255, 255, 255, .88);
    }
    .art-content > *:first-child { margin-top: 0; }
    .art-content p { margin: 0 0 1.6em; }
    .art-content a { color: var(--art-green); text-underline-offset: .2em; }
    .art-content h2,
    .art-content h3,
    .art-content h4 {
      margin: 2em 0 .7em;
      font: 800 clamp(2rem, 2.4vw, 2.6rem)/1.2 'Inter', var(--font-primary, sans-serif);
      text-transform: uppercase;
      color: #fff;
    }
    .art-content h3 { font-size: clamp(1.8rem, 2vw, 2.2rem); }
    .art-content h4 { font-size: clamp(1.6rem, 1.7vw, 1.9rem); }
    .art-content strong, .art-content b { color: #fff; }
    .art-content ul, .art-content ol { margin: 0 0 1.6em; padding-left: 1.6em; }
    .art-content li { margin: .4em 0; }
    .art-content img, .art-content video {
      display: block;
      max-width: 100%;
      height: auto;
      border-radius: 1.6rem;
      margin: 2rem 0;
    }
    .art-content figure { margin: 2rem 0; }
    .art-content figcaption {
      margin-top: .8rem;
      font-size: 1.4rem;
      color: rgba(255, 255, 255, .55);
      text-align: center;
    }
    .art-content blockquote {
      margin: 2rem 0;
      padding: .4rem 0 .4rem 2rem;
      border-left: .4rem solid var(--art-green);
      font-style: italic;
      color: #fff;
    }
    .art-content hr { border: 0; border-top: 1px solid rgba(255,255,255,.14); margin: 2.4rem 0; }
    .art-content code {
      padding: .2em .45em;
      border-radius: .5rem;
      background: rgba(255, 255, 255, .12);
      font-size: .92em;
    }
    .art-content pre {
      overflow: auto;
      padding: 1.6rem;
      border-radius: 1.4rem;
      background: #0c0f10;
      border: 1px solid rgba(255, 255, 255, .1);
    }
    .art-content pre code { padding: 0; background: none; }
    .art-content iframe {
      max-width: 100%;
      border: 0;
      border-radius: 1.6rem;
      margin: 2rem 0;
    }
    .art-content table {
      display: block;
      width: 100%;
      overflow-x: auto;
      border-collapse: collapse;
      margin: 0 0 1.6em;
    }
    .art-content th, .art-content td {
      padding: .8rem 1.2rem;
      border: 1px solid rgba(255, 255, 255, .14);
      text-align: left;
    }

    .art-end {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.6rem;
      flex-wrap: wrap;
      margin-top: clamp(2.8rem, 4vw, 4rem);
      padding-top: clamp(2rem, 3vw, 2.8rem);
      border-top: 1px solid rgba(255, 255, 255, .14);
    }
    .art-end a {
      display: inline-flex;
      align-items: center;
      gap: .8rem;
      padding: 1.2rem 2.4rem;
      border-radius: 999px;
      background: var(--art-green);
      color: #04210f;
      font: 800 1.4rem/1 'Inter', var(--font-primary, sans-serif);
      letter-spacing: .04em;
      text-transform: uppercase;
      text-decoration: none;
      box-shadow:
        inset 0 .2em .3em rgba(255, 255, 255, .6),
        0 .45em .9em rgba(0, 40, 125, .4);
      transition: transform .2s ease, filter .2s ease;
    }
    .art-end a:hover { filter: brightness(1.08); transform: translateY(-2px); }
    .art-end svg { width: 1.6rem; height: 1.6rem; }

    /* ---------- TOVÁBBI CIKKEK ---------- */
    .art-related { margin-top: clamp(3.6rem, 6vw, 6rem); }
    .art-related h2 {
      margin: 0 0 clamp(1.6rem, 2.4vw, 2.4rem);
      font: 800 clamp(2rem, 3vw, 2.8rem)/1.15 'Inter', var(--font-primary, sans-serif);
      text-transform: uppercase;
      color: #fff;
    }
    .art-related h2::after {
      content: '';
      display: block;
      width: 3.2rem;
      height: .3rem;
      margin-top: .9rem;
      border-radius: 1rem;
      background: var(--art-green);
    }
    .art-rel-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
      gap: clamp(1.4rem, 2.4vw, 2.4rem);
    }
    .art-rel-card {
      display: block;
      border-radius: 1.8rem;
      overflow: hidden;
      background: rgba(255, 255, 255, .05);
      border: 1px solid rgba(255, 255, 255, .1);
      text-decoration: none;
      transition: transform .3s cubic-bezier(.16, 1, .3, 1), box-shadow .3s ease;
    }
    .art-rel-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 22px 44px -22px rgba(0, 0, 0, .7), 0 0 24px 2px rgba(2, 96, 240, .45);
    }
    .art-rel-media, .art-rel-media-empty {
      display: block;
      aspect-ratio: 16 / 9;
      background: linear-gradient(165deg, #0260f0 0%, #0645a8 100%);
    }
    .art-rel-media img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .art-rel-title {
      display: block;
      padding: 1.4rem 1.6rem 1.8rem;
      font: 800 clamp(1.5rem, 1.4vw, 1.8rem)/1.25 'Inter', var(--font-primary, sans-serif);
      text-transform: uppercase;
      color: #fff;
    }

    @media (max-width: 700px) {
      .art-title { max-width: none; }
      .art-cover { aspect-ratio: 4 / 3; }
    }
    @media (prefers-reduced-motion: reduce) {
      .art-rel-card, .art-end a, .art-back { transition: none; }
    }
  </style>
</head>
<body>

<main class="art-page">

  <section class="art-hero">
    <div class="art-hero-rings" aria-hidden="true"></div>
    <div class="art-hero-inner">
      <a class="art-back" href="${esc(blogsHref)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
        ${esc(opts.backLabel)}
      </a>
      <div class="art-kicker">
        ${kategoria ? `<span class="art-cat">${esc(kategoria)}</span>` : ''}
        ${datum ? `<time class="art-date" datetime="${esc(isoDate(p.datum))}">${esc(datum)}</time>` : ''}
      </div>
      <h1 class="art-title">${esc(cim)}</h1>
    </div>
  </section>

  <div class="art-main">
    ${kep ? `<img class="art-cover" src="${esc(kep)}" alt="${esc(cim)}" onerror="this.remove()">` : ''}

    <article class="art-content">
${tartalom}
    </article>

    <div class="art-end">
      <a href="${esc(blogsHref)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
        ${esc(opts.endLabel)}
      </a>
    </div>

    ${relatedHtml ? `
    <nav class="art-related" aria-label="${esc(opts.relatedTitle)}">
      <h2>${esc(opts.relatedTitle)}</h2>
      <div class="art-rel-grid">
${relatedHtml}
      </div>
    </nav>` : ''}
  </div>

</main>

<!-- Közös footer — ugyanaz a script tölti be, mint a kezdő oldalon -->
<div id="slam-footer-mount"></div>

<!-- a most szóló műsor adatai a lejátszó-sávnak (schedule-data.js KÖTELEZŐ előtte) -->
<script src="schedule-data.js"></script>
<script src="slam-nowplaying.js"></script>

</body>
</html>
`;
}

/* ── főprogram ─────────────────────────────────────────────────────── */

/* A blog-figyelo.js is ezt hívja (opts.quiet = nem ír a konzolra, csak visszaadja az eredményt). */
async function main(opts) {
  opts = opts || {};
  var log = opts.quiet ? function () {} : function () { console.log.apply(console, arguments); };
  var deleteOrphans = !!opts.deleteOrphans;

  log('SLAM blogcikk- és akció-oldal generáló');
  log('──────────────────────────────────────────────');
  log('Kimeneti mappa: ' + ROOT);
  log('  (a blogs/ és blogs/actions/ mappák ide készülnek — ennek a Live Server gyökerének kell lennie)');

  var rec;
  try {
    rec = await loadRecord();
  } catch (err) {
    throw new Error('Nem sikerült lekérni az adatokat a JSONBin-ből: ' + err.message);
  }
  var posts = rec.posts, actions = rec.actions;

  log('Az adatbázisban: ' + posts.length + ' bejegyzés, ' + actions.length + ' akció');
  if (!actions.length) {
    log('  (!) Akció nincs az adatbázisban — az admin „Akciók” fülén vedd fel / importáld,');
    log('      és győződj meg róla, hogy az ÚJ admin.html van feltöltve (a régi nem menti az akciókat).');
  }
  log('');

  var result = { created: [], updated: [], unchanged: 0, external: [], collisions: [], orphans: [], removed: [] };
  if (!posts.length && !actions.length) {
    log('Nincs egyetlen cikk és akció sem az adatbázisban — nincs mit generálni.');
    return result;
  }

  var created = result.created, updated = result.updated, external = result.external,
      collisions = result.collisions, written = {};

  /* Két elem ugyanarra a fájlra menne (ugyanaz a cím) — a második rövid
     id-utótagot kap, különben felülírná az elsőt. Visszaadja a végleges útvonalat. */
  function claim(target, p, custom, label) {
    if (written[target] && written[target] !== String(p.id || p.cim)) {
      if (custom) {
        collisions.push('EGYEDI LINK ÜTKÖZÉS: ' + label + '„' + p.cim + '” → ' + target +
          ' — ez a fájlnév már foglalt, adj meg egy másikat az "Egyedi link" mezőben.');
      } else {
        var renamed = target.replace(/\.html?$/i, '-' + slugify(p.id).slice(0, 6) + '.html');
        collisions.push('NÉVÜTKÖZÉS: ' + label + '„' + p.cim + '” → ' + target + ' (foglalt) — generálva: ' + renamed +
          ' A linkhez add meg saját címet, majd futtasd újra.');
        target = renamed;
      }
    }
    written[target] = String(p.id || p.cim);
    return target;
  }

  /* Csak akkor ír a lemezre, ha a tartalom tényleg változott — így a Live Server
     sem tölti újra feleslegesen az oldalakat. */
  function emit(p, all, target, opts2) {
    var abs = path.join(ROOT, target);
    var html = articleHtml(p, all, target, opts2);
    var existed = fs.existsSync(abs);
    if (existed && fs.readFileSync(abs, 'utf8') === html) { result.unchanged++; return; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, html, 'utf8');
    (existed ? updated : created).push(target);
  }

  /* ── blogcikkek ── */
  posts.forEach(function (p) {
    if (!p || !p.cim) return;
    if (isExternal(p.link)) {
      external.push(p.cim + '  →  ' + p.link);
      return;
    }
    var target = claim(targetPath(p), p, isLocalHtml(p.link), '');
    emit(p, posts, target, POST_OPTS);
  });

  /* ── akciók → blogs/actions/ ── */
  var validActions = actions.filter(function (a) { return a && a.cim; });
  validActions.forEach(function (a) {
    if (!actionHasPage(a)) {
      external.push('[akció] ' + a.cim + '  →  ' + a.link +
        '   (nincs oldal: az "Egyedi link" mező ki van töltve — ürítsd ki, ha generált oldalt szeretnél)');
      return;
    }
    var target = claim(actionTarget(a), a, false, '[akció] ');
    emit(a, validActions, target, ACTION_OPTS);
  });

  /* generált, de már nem létező cikkhez / akcióhoz tartozó fájlok */
  var orphans = result.orphans;
  [GEN_DIR, GEN_DIR + '/actions'].forEach(function (dir) {
    var abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) return;
    fs.readdirSync(abs).forEach(function (f) {
      if (!/\.html?$/i.test(f)) return;
      var rel = dir + '/' + f;
      if (!written[rel]) orphans.push(rel);
    });
  });

  log('✓ Új fájlok:   ' + created.length);
  created.forEach(function (f) { log('    + ' + f); });
  log('✓ Frissítette: ' + updated.length + (result.unchanged ? '   (változatlan: ' + result.unchanged + ')' : ''));
  updated.forEach(function (f) { log('    ~ ' + f); });

  if (external.length) {
    log('• Saját/külső link miatt kihagyva: ' + external.length);
    external.forEach(function (l) { log('    → ' + l); });
  }
  if (collisions.length) {
    log('⚠ FIGYELMEZTETÉS: ' + collisions.length);
    collisions.forEach(function (c) { log('    ! ' + c); });
  }
  if (orphans.length) {
    log('• Elavult fájl (már nincs az adatbázisban): ' + orphans.length);
    orphans.forEach(function (f) { log('    ! ' + f); });
    if (deleteOrphans) {
      orphans.forEach(function (f) { fs.unlinkSync(path.join(ROOT, f)); result.removed.push(f); });
      log('  – törölve (--torles)');
    } else {
      log('  – törléshez futtasd:  node blog-generalo.js --torles');
    }
  }

  log('──────────────────────────────────────────────');
  log('Kész. A blogkártyák és az akció-bannerek ezekre a fájlokra mutatnak.');
  return result;
}

module.exports = { main: main, ROOT: ROOT };

/* Közvetlen futtatás:  node blog-generalo.js  [--torles] */
if (require.main === module) {
  if (typeof fetch !== 'function') {
    console.error('✗ Ehhez Node.js 18 vagy újabb kell (a mostani: ' + process.version + ').');
    console.error('  Töltsd le az újat: https://nodejs.org');
    process.exit(1);
  }
  main({ deleteOrphans: process.argv.indexOf('--torles') !== -1 }).catch(function (err) {
    console.error('✗ ' + (err && err.message ? err.message : err));
    process.exit(1);
  });
}
