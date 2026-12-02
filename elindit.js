#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   SLAM — EGYETLEN PARANCSOS INDÍTÓ

       node elindit.js

   Egyszerre elindítja a három helyi szolgáltatást, egymás alá fűzött,
   színezett logokkal:

     • SZERVER — helyi-szerver.js → http://127.0.0.1:8099
                 (oldalak + /api/tarolo tároló)
     • BLOG    — blog-figyelo.js  → automatikus cikkgenerálás (5510)
     • RELÉ    — radio-sync.js    → most szól + playlist frissítés

   Leállítás: Ctrl+C (a három gyermekfolyamatot is bezárja).
   Ha valamelyik szolgáltatás véletlenül leáll, 3 másodperc múlva
   magától újraindul (alkalomanként max 10-szer).

   FONTOS: ezt a webgyökérből indítsd (oda, ahol ez a fájl van).
   ══════════════════════════════════════════════════════════════════════ */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const SZOLGALTATASOK = [
  { fajl: 'helyi-szerver.js', cimke: 'SZERVER', szin: '\x1b[36m' },   /* cián */
  { fajl: 'blog-figyelo.js',  cimke: 'BLOG',    szin: '\x1b[35m' },    /* lila */
  { fajl: 'radio-sync.js',    cimke: 'RELÉ',    szin: '\x1b[32m' }     /* zöld */
];
const SZIN_VEG = '\x1b[0m';
const PIROS = '\x1b[31m', SARGA = '\x1b[33m';
const UJRAINDITAS_VARAKOZAS = 3000;   /* ms */
const MAX_UJRAINDITAS = 10;

if (typeof fetch !== 'function') {
  console.error('✗ Ehhez Node.js 18 vagy újabb kell (a mostani: ' + process.version + ').');
  process.exit(1);
}

let hiba = false;
SZOLGALTATASOK.forEach(function (s) {
  if (!fs.existsSync(path.join(__dirname, s.fajl))) {
    console.error('✗ Hiányzó fájl: ' + s.fajl + ' — ezt a webgyökérből indítsd!');
    hiba = true;
  }
});
if (hiba) process.exit(1);

let leallas = false;
const folyamatok = [];

function log(cimke, szin, sor) {
  process.stdout.write(szin + '[' + cimke + ']' + SZIN_VEG + ' ' + sor + '\n');
}

function indit(sz) {
  const p = spawn(process.execPath, [sz.fajl], {
    cwd: __dirname,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  folyamatok.push(p);

  const csatorna = function (buf) {
    String(buf).split(/\r?\n/).forEach(function (sor) { if (sor) log(sz.cimke, sz.szin, sor); });
  };
  p.stdout.on('data', csatorna);
  p.stderr.on('data', csatorna);

  p.on('exit', function (kod) {
    if (leallas) return;
    log(sz.cimke, PIROS, 'leállt (kijárási kód: ' + kod + ')');
    sz.mentes = (sz.mentes || 0) + 1;
    if (sz.mentes > MAX_UJRAINDITAS) {
      log(sz.cimke, PIROS, 'túl sok újraindítás — ezt már nem próbálom (indítsd újra: node elindit.js)');
      return;
    }
    log(sz.cimke, SARGA, UJRAINDITAS_VARAKOZAS / 1000 + ' mp múlva újraindul…');
    setTimeout(function () { if (!leallas) indit(sz); }, UJRAINDITAS_VARAKOZAS);
  });
  p.on('error', function (e) { log(sz.cimke, PIROS, 'indítási hiba: ' + e.message); });
  return p;
}

console.log('SLAM helyi rendszer indítása… (leállítás: Ctrl+C)');
SZOLGALTATASOK.forEach(indit);

function stop() {
  if (leallas) return;
  leallas = true;
  console.log('\nLeállítás…');
  folyamatok.forEach(function (p) { try { p.kill(); } catch (e) {} });
  setTimeout(function () { process.exit(0); }, 500);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
